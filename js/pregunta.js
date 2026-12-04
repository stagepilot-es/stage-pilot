// Asistente «Pregunta»: entiende preguntas en lenguaje normal y contesta con los datos que el
// usuario ya puede ver (hojas de ruta, bandas, vehículos, material y directorio de su oficina).
// Todo ocurre en el navegador, sin IA ni servicios externos: los permisos se respetan solos
// porque solo se busca en lo que ya ha cargado la app.
import { normaliza, todayISO, fmtFecha } from './util.js';
import { state, eventosVisibles, gruposVisibles, directorioActivo, enVistaLector } from './db.js';

// ---------- Texto ----------
const limpia = (s) => ' ' + normaliza(s).replace(/[¿?¡!,;:()«»"“”]/g, ' ').replace(/\.(?!\d)/g, ' ').replace(/\s+/g, ' ').trim() + ' ';
const VACIAS = new Set(['los', 'las', 'la', 'el', 'del', 'de', 'banda', 'grupo', 'sala', 'teatro', 'festival', 'gira', 'escenario', 'concierto', 'recinto', 'hotel', 'auditorio', 'fiestas', 'para', 'con', 'una', 'por', 'calle', 'plaza', 'show', 'club']);
const palabras = (s) => normaliza(s).replace(/[^a-z0-9ñ ]/g, ' ').split(/\s+/).filter((w) => w.length >= 4 && !VACIAS.has(w));
const tiene = (q, w) => q.includes(' ' + w + ' ');
// Singular sencillo para comparar «micrófonos» con «micrófono»
const raiz = (w) => w.replace(/(es|s)$/, '');

// ---------- Fechas ----------
const iso = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const fecha = (s) => new Date(s + 'T12:00:00');
const suma = (s, n) => { const d = fecha(s); d.setDate(d.getDate() + n); return iso(d); };
const DIAS = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
const largo = (s) => fmtFecha(s, { weekday: 'long', day: 'numeric', month: 'long' });

// Devuelve { desde, hasta, txt } o null. «hoy» se puede pasar para las pruebas.
export function leerFecha(q, hoy = todayISO()) {
  const uno = (d, txt) => ({ desde: d, hasta: d, txt });
  // «por la mañana» no es «mañana»
  const s = q.replace(/ (por|de|esta|a) la manana /g, ' ');
  if (/ pasado manana /.test(s)) return uno(suma(hoy, 2), 'pasado mañana');
  if (/ manana /.test(s)) return uno(suma(hoy, 1), 'mañana');
  if (/ (hoy|esta noche|esta tarde) /.test(s)) return uno(hoy, 'hoy');
  if (/ anteayer /.test(s)) return uno(suma(hoy, -2), 'anteayer');
  if (/ ayer /.test(s)) return uno(suma(hoy, -1), 'ayer');
  const dow = fecha(hoy).getDay();
  if (/ (este )?fin de semana /.test(s)) {
    const sig = / (proximo|siguiente) fin de semana | fin de semana que viene /.test(s);
    let vie = suma(hoy, (5 - dow + 7) % 7);
    if (dow === 6) vie = suma(hoy, -1); else if (dow === 0) vie = suma(hoy, -2);
    if (sig) vie = suma(vie, 7);
    return { desde: vie < hoy ? hoy : vie, hasta: suma(vie, 2), txt: sig ? 'el próximo fin de semana' : 'este fin de semana' };
  }
  if (/ (semana que viene|proxima semana|siguiente semana) /.test(s)) {
    const lun = suma(hoy, ((8 - dow) % 7) || 7);
    return { desde: lun, hasta: suma(lun, 6), txt: 'la semana que viene' };
  }
  if (/ esta semana /.test(s)) return { desde: hoy, hasta: suma(hoy, (7 - dow) % 7), txt: 'esta semana' };
  // «12 de diciembre», «el 12», «día 12», «12/12», «12-12-2026»
  let m = s.match(/ (\d{1,2}) de (enero|febrero|marzo|abril|mayo|junio|julio|agosto|septiembre|setiembre|octubre|noviembre|diciembre)(?: de (\d{4}))? /);
  if (m) {
    const mes = m[2] === 'setiembre' ? 8 : MESES.indexOf(m[2]);
    let año = m[3] ? +m[3] : fecha(hoy).getFullYear();
    let d = iso(new Date(año, mes, +m[1], 12));
    if (!m[3] && d < suma(hoy, -60)) d = iso(new Date(año + 1, mes, +m[1], 12));
    return uno(d, 'el ' + largo(d));
  }
  m = s.match(/ (\d{1,2})[/-](\d{1,2})(?:[/-](\d{2,4}))? /);
  if (m && +m[2] >= 1 && +m[2] <= 12) {
    let año = m[3] ? (m[3].length === 2 ? 2000 + +m[3] : +m[3]) : fecha(hoy).getFullYear();
    let d = iso(new Date(año, +m[2] - 1, +m[1], 12));
    if (!m[3] && d < suma(hoy, -60)) d = iso(new Date(año + 1, +m[2] - 1, +m[1], 12));
    return uno(d, 'el ' + largo(d));
  }
  m = s.match(/ (?:el|dia) (\d{1,2}) /);
  if (m && +m[1] >= 1 && +m[1] <= 31) {
    const h = fecha(hoy);
    let d = new Date(h.getFullYear(), h.getMonth(), +m[1], 12);
    if (iso(d) < hoy) d = new Date(h.getFullYear(), h.getMonth() + 1, +m[1], 12);
    return uno(iso(d), 'el ' + largo(iso(d)));
  }
  // Día de la semana: el próximo (o hoy); con «pasado», el anterior
  for (let i = 0; i < 7; i++) {
    if (!tiene(s, DIAS[i])) continue;
    if (new RegExp(` ${DIAS[i]} pasado | pasado ${DIAS[i]} `).test(s)) { const n = ((dow - i + 7) % 7) || 7; return uno(suma(hoy, -n), 'el ' + DIAS[i] + ' pasado'); }
    let n = (i - dow + 7) % 7;
    if (n === 0 && / (que viene|proximo|siguiente) /.test(s)) n = 7;
    const d = suma(hoy, n);
    return uno(d, 'el ' + largo(d));
  }
  // Mes suelto: «en diciembre», «este mes», «el mes que viene»
  const h = fecha(hoy);
  const rangoMes = (a, mes, txt) => ({ desde: iso(new Date(a, mes, 1, 12)), hasta: iso(new Date(a, mes + 1, 0, 12)), txt });
  if (/ (mes que viene|proximo mes|siguiente mes) /.test(s)) return rangoMes(h.getFullYear(), h.getMonth() + 1, 'el mes que viene');
  if (/ este mes /.test(s)) return { ...rangoMes(h.getFullYear(), h.getMonth(), 'este mes'), desde: hoy };
  for (let i = 0; i < 12; i++) {
    if (!tiene(s, MESES[i])) continue;
    const a = i < h.getMonth() ? h.getFullYear() + 1 : h.getFullYear();
    return rangoMes(a, i, 'en ' + MESES[i]);
  }
  return null;
}

// ---------- Temas ----------
// Cada tema: palabras que lo activan y cómo sacar el dato de una hoja de ruta.
// Las respuestas son listas de [etiqueta, valor, tipo] (tipo: 'tel' | 'mapa' | 'url' | undefined).
const horas = (ev, re) => (ev.horario || []).filter((x) => re.test(normaliza(x.actividad))).map((x) => [x.hora || '—', x.actividad]);
const val = (et, v, tipo) => (v ? [[et, String(v), tipo]] : []);
const TEMAS = [
  { id: 'prueba', re: / (prueba|pruebas|soundcheck|sound check|line ?check) /, titulo: 'Prueba de sonido',
    saca: (ev) => horas(ev, /prueba|sound|line ?check/) },
  { id: 'carga', re: / (carga|cargar|descarga|descargar|montaje|montar|muelle) /, titulo: 'Carga y montaje',
    saca: (ev) => [...horas(ev, /carga|descarga|montaje/), ...val('Acceso de carga', ev.venue?.carga)] },
  { id: 'puertas', re: / (puertas|apertura|abren) /, titulo: 'Apertura de puertas', saca: (ev) => horas(ev, /puerta|apertura/) },
  { id: 'telonero', re: / (telonero|teloneros|telonera) /, titulo: 'Teloneros', saca: (ev) => horas(ev, /telon/) },
  { id: 'fin', re: / (curfew|desmontaje|desmontar|termina|terminamos|acaba|acabamos) /, titulo: 'Fin y desmontaje', saca: (ev) => horas(ev, /curfew|desmontaje|fin /) },
  { id: 'comida', re: / (catering|cena|cenar|cenamos|comida|comer|comemos|desayuno|dietas?|buyout|vegetarian[oa]s?|alergias?) /, titulo: 'Comida y catering',
    saca: (ev) => [...horas(ev, /cena|comida|catering|desayuno/), ...val('Catering', ev.catering), ...val('Cena', ev.hosp?.cena), ...val('Dietas / buyout', ev.hosp?.buyout)] },
  { id: 'hotel', re: / (hotel|hoteles|habitacion|habitaciones|check ?in|check ?out|dormir|dormimos|duermo|alojamiento|localizador del hotel) /, titulo: 'Hotel',
    saca: (ev) => {
      const ho = ev.hotel || {};
      return [...val('Hotel', ho.nombre), ...val('Dirección', ho.direccion, 'mapa'), ...val('Teléfono', ho.telefono, 'tel'), ...val('Entrada (check-in)', ho.checkin), ...val('Salida (check-out)', ho.checkout), ...val('Localizador', ho.localizador),
        ...(ev.habitaciones || []).map((x) => ['Habitación ' + (x.tipo || ''), x.nombre || ''])];
    } },
  { id: 'viaje', re: / (salida|salimos|sale|salen|llegada|llegamos|llega|llegan|vuelo|vuelos|tren|trenes|avion|viaje|viajes|viajamos|desplazamiento|recogida|recogen|furgo|furgoneta|como vamos|como llegamos) /, titulo: 'Viaje',
    saca: (ev) => [
      ...horas(ev, /salida|llegada|recogida/),
      ...(ev.viajes || []).flatMap((v) => [[`${v.tipo ? v.tipo[0].toUpperCase() + v.tipo.slice(1) : 'Viaje'}${v.fecha && v.fecha !== ev.fecha ? ' · ' + fmtFecha(v.fecha, { day: 'numeric', month: 'short' }) : ''}`,
        [v.origen && v.destino ? `${v.origen} → ${v.destino}` : v.origen || v.destino, v.salida && 'sale ' + v.salida, v.llegada && 'llega ' + v.llegada, v.numero, v.localizador && 'loc. ' + v.localizador, v.pasajeros && '(' + v.pasajeros + ')', v.notas].filter(Boolean).join(' · ')]]),
      ...(ev.vehiculos || []).map((v) => ['Vehículo', [v.nombre, v.matricula, v.plazas && v.plazas + ' plazas'].filter(Boolean).join(' · ')])
    ] },
  { id: 'direccion', re: / (direccion|donde|ubicacion|mapa|como llegar|sitio|lugar|recinto|venue) /, titulo: 'Dónde es',
    saca: (ev) => [...val('Lugar', [ev.venue?.nombre, ev.ciudad].filter(Boolean).join(', ')), ...val('Dirección', ev.venue?.direccion || (ev.venue?.nombre && [ev.venue.nombre, ev.ciudad].filter(Boolean).join(', ')), 'mapa')] },
  { id: 'parking', re: / (parking|aparcar|aparcamos|aparcamiento) /, titulo: 'Parking', saca: (ev) => val('Parking', ev.venue?.parking) },
  { id: 'wifi', re: / (wifi|wi fi|internet|red) /, titulo: 'Wifi', saca: (ev) => val('Wifi', ev.venue?.wifi) },
  { id: 'aforo', re: / (aforo|capacidad|entradas|vendidas|taquilla|cuanta gente) /, titulo: 'Aforo y entradas',
    saca: (ev) => [...val('Aforo', ev.venue?.aforo), ...val('Entradas vendidas', ev.entradas?.vendidas), ...val('Anticipada', ev.entradas?.anticipada), ...val('Taquilla', ev.entradas?.taquilla)] },
  { id: 'contacto', re: / (contacto|contactos|telefono|telefonos|movil|llamar|llamo|promotor|promotora|jefe|responsable|tour manager|quien (es|lleva|me atiende)) /, titulo: 'Contactos',
    saca: (ev) => [
      ...(ev.contactos || []).map((c) => [[c.nombre, c.funcion && '(' + c.funcion + ')'].filter(Boolean).join(' '), c.telefono || c.email || '', c.telefono ? 'tel' : undefined]),
      ...(ev.promotor?.nombre || ev.promotor?.telefono ? [['Promotor' + (ev.promotor.nombre ? ': ' + ev.promotor.nombre : ''), ev.promotor.telefono || ev.promotor.email || '', ev.promotor.telefono ? 'tel' : undefined]] : []),
      ...val('Contacto de la sala', ev.venue?.contacto)
    ] },
  { id: 'backline', re: / (backline|amplificador|amplificadores|ampli|bateria de la sala|equipo de la sala) /, titulo: 'Backline', saca: (ev) => val('Backline', ev.backline) },
  { id: 'merch', re: / (merch|merchandising|camisetas|mesa de merch) /, titulo: 'Merchandising', saca: (ev) => val('Merch', ev.merch) },
  { id: 'invitados', re: / (invitado|invitados|invitaciones|lista|acreditacion|acreditaciones) /, titulo: 'Invitados',
    saca: (ev) => (ev.invitados || []).map((x) => [x.nombre || '', x.plazas ? x.plazas + (x.plazas == 1 ? ' plaza' : ' plazas') : '']) },
  { id: 'setlist', re: / (setlist|repertorio|canciones|duracion|dura|cuanto dura) /, titulo: 'Setlist y duración',
    saca: (ev) => [...val('Duración del set', ev.show?.duracion), ...horas(ev, /show|concierto|actuacion/).filter((x) => /\d+ ?min/.test(x[1])), ...val('Setlist', ev.show?.setlist && ev.show.setlist.split('\n').map((x) => x.trim()).filter(Boolean).join(' · '))] },
  { id: 'camerino', re: / (camerino|camerinos|duchas|toallas|bebida|bebidas|hospitality) /, titulo: 'Hospitality',
    saca: (ev) => [...val('Camerino', ev.hosp?.camerino), ...val('Bebida', ev.hosp?.bebida), ...val('Duchas y toallas', ev.hosp?.duchas), ...val('Otros', ev.hosp?.otros)] },
  { id: 'emergencias', re: / (hospital|urgencias|emergencia|emergencias|evacuacion|seguridad|medico) /, titulo: 'Seguridad y emergencias',
    saca: (ev) => [...val('Hospital / urgencias', ev.emergencias?.hospital, 'mapa'), ...val('Responsable de seguridad', ev.emergencias?.responsable), ...val('Evacuación', ev.emergencias?.notas)] },
  { id: 'notas', re: / (notas|nota|observaciones|importante|recordar|avisos) /, titulo: 'Notas', saca: (ev) => val('Notas', ev.notas) },
  { id: 'horario', re: / (horario|horarios|programa|planning|timing|agenda del dia|todo el dia|plan del dia) /, titulo: 'Horario del día',
    saca: (ev) => (ev.horario || []).map((x) => [x.hora || '—', x.actividad || '']) },
  // Por defecto: «¿a qué hora es el concierto?»
  { id: 'show', re: / (hora|horas|cuando|concierto|show|actuacion|actuamos|actua|actuan|tocamos|toca|tocan|bolo|empieza|empezamos|salimos al escenario) /, titulo: 'Hora del concierto',
    saca: (ev) => { const r = horas(ev, /show|concierto|actuacion|bolo/); return r.length ? r : (ev.horario || []).map((x) => [x.hora || '—', x.actividad || '']); } }
];

// ---------- Búsqueda de hojas ----------
function puntuar(ev, q) {
  let p = 0;
  const g = state.grupos[ev.grupoId];
  if (g && grupoNombrado(g, q)) p += 3;
  if (ev.ciudad && q.includes(' ' + normaliza(ev.ciudad).trim() + ' ')) p += 2;
  const txt = palabras([ev.titulo, ev.venue?.nombre, ev.hotel?.nombre].join(' '));
  for (const w of new Set(txt)) if (tiene(q, w)) p += 1;
  return p;
}
function grupoNombrado(g, q) {
  const n = limpia(g.nombre);
  if (q.includes(n)) return true;
  return palabras(g.nombre).some((w) => tiene(q, w));
}
const NO_NOMBRE = new Set([...DIAS, ...MESES, 'total', 'general', 'concreto', 'directo', 'punto', 'casa', 'serio', 'principio', 'realidad', 'cuanto', 'donde', 'cuando', 'stage', 'pilot', 'pregunta', 'hoja', 'hojas']);
function desconocidos(original, q) {
  const cands = [];
  // Palabras con mayúscula que no van al principio (los móviles solo ponen mayúscula a la primera)
  String(original).replace(/[¿?¡!,.;:()«»"]/g, ' ').split(/\s+/).filter(Boolean).slice(1)
    .forEach((w) => { if (/^[A-ZÁÉÍÓÚÑ][a-záéíóúñü]{2,}$/.test(w)) cands.push(w); });
  // «en Burgos», «en zaragoza»
  for (const m of q.matchAll(/ en ([a-z0-9ñ]{4,}) /g)) cands.push(m[1]);
  const fuera = cands.find((w) => { const n = normaliza(w); return !NO_NOMBRE.has(n) && !VACIAS.has(n) && !TEMAS.some((t) => t.re.test(' ' + n + ' ')); });
  return fuera || '';
}
const nombreGrupo = (ev) => state.grupos[ev.grupoId]?.nombre || '';

// ---------- Respuesta ----------
// Devuelve { texto, bloques: [{ ev?, titulo, href?, filas: [[et, valor, tipo]] }], sugerir?: bool }
export function responder(pregunta, hoy = todayISO()) {
  const q = limpia(pregunta);
  if (q.trim().length < 2) return ayuda('Escribe tu pregunta.');
  if (/^ (hola|buenas|buenos dias|buenas tardes|buenas noches|hey|ey) ?$/.test(q) || /^ (hola|buenas) /.test(q) && q.split(' ').length < 5) return ayuda('¡Hola! Pregúntame lo que necesites de tus conciertos.');
  if (/ (gracias|genial|perfecto) /.test(q) && q.split(' ').length < 6) return { texto: '¡De nada! Aquí estoy para lo que necesites.', bloques: [] };

  const evs = [...eventosVisibles()].sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
  const rango = leerFecha(q, hoy);

  // Miembros de la banda
  if (/ (miembros|integrantes|formacion|quienes son|quien toca (el|la) |quien canta|bajista|baterista|guitarrista|cantante) /.test(q)) {
    const gs = gruposVisibles().filter((g) => grupoNombrado(g, q));
    const lista = (gs.length ? gs : gruposVisibles()).filter((g) => (g.miembros || []).length).slice(0, 4);
    if (lista.length) return { texto: lista.length === 1 ? `Así está formada la banda ${lista[0].nombre}:` : 'Así están formadas tus bandas:', bloques: lista.map((g) => ({ titulo: g.nombre, href: '#/grupo/' + g.id, filas: g.miembros.map((m) => [m.funcion || 'Miembro', m.nombre || '']) })) };
  }

  // Vehículos: ITV, seguro, matrícula
  if (/ (itv|seguro|seguros|matricula|matriculas|vehiculos|caduca|caducan) /.test(q) && !rango) {
    const vs = vehiculos();
    if (vs.length) {
      const nom = vs.filter((v) => palabras(v.nombre).some((w) => tiene(q, w) || tiene(q, raiz(w))) || (v.matricula && q.includes(normaliza(v.matricula))));
      const lista = (nom.length ? nom : vs).slice(0, 8);
      return { texto: lista.length === 1 ? 'Esto es lo que tengo de ese vehículo:' : 'Estos son tus vehículos:', bloques: lista.map((v) => ({ titulo: v.nombre || 'Vehículo', href: `#/recurso/vehiculos/${v.id}`,
        filas: [...val('Matrícula', v.matricula), ...val('ITV', v.itv && fmtFecha(v.itv)), ...val('Seguro', v.seguro && fmtFecha(v.seguro)), ...val('Plazas', v.plazas), ...val('Estado', v.estado)] })) };
    }
  }

  const tema = TEMAS.find((t) => t.re.test(q));
  // Directorio: «teléfono del Mesón El Cordero»
  const dir = (!tema || ['contacto', 'direccion', 'hotel', 'parking'].includes(tema.id)) && directorioActivo().filter((d) => d.nombre && (q.includes(limpia(d.nombre)) || (palabras(d.nombre).length && palabras(d.nombre).every((w) => tiene(q, w)))));
  if (dir && dir.length && !rango) {
    return { texto: dir.length === 1 ? 'Lo tengo en el directorio:' : 'Esto es lo que hay en el directorio:', bloques: dir.slice(0, 4).map((d) => ({ titulo: d.nombre, href: '#/directorio/' + d.id,
      filas: [...val('Tipo', d.categoria), ...val('Contacto', d.contacto), ...val('Teléfono', d.telefono, 'tel'), ...val('Correo', d.email), ...val('Dirección', [d.direccion, d.ciudad].filter(Boolean).join(', '), 'mapa'), ...val('Precio', d.precio), ...val('Notas', d.notas)] })) };
  }

  // Material: «¿cuántos micrófonos tenemos?»
  if (/ (cuantos|cuantas|tenemos|hay|material|inventario|flight ?case|donde esta|donde estan) /.test(q) && !rango && !/ (concierto|conciertos|bolo|bolos|show|fechas) /.test(q)) {
    const mat = material().filter((m) => palabras(m.nombre).some((w) => tiene(q, w) || tiene(q, raiz(w)) || q.includes(' ' + raiz(w))));
    if (mat.length) return { texto: 'Esto es lo que hay en el inventario:', bloques: mat.slice(0, 6).map((m) => ({ titulo: m.nombre, href: `#/recurso/material/${m.id}`,
      filas: [...val('Cantidad', m.cantidad), ...val('Flightcase', m.flightcase), ...val('Dónde está', m.ubicacion), ...val('Estado', m.estado), ...val('Marca y modelo', [m.marca, m.modelo].filter(Boolean).join(' ')), ...val('Notas', m.notas)] })) };
  }

  if (!evs.length) return ayuda('Todavía no veo ninguna hoja de ruta. Cuando haya conciertos podrás preguntarme por ellos.');

  // Filtro por banda, ciudad o recinto
  const conPuntos = evs.map((ev) => [ev, puntuar(ev, q)]);
  const max = Math.max(...conPuntos.map((x) => x[1]));
  // Nombres que no encajan con nada («¿cuándo tocamos en Burgos?» sin hoja en Burgos): mejor decirlo
  if (max === 0) {
    const raro = desconocidos(pregunta, q);
    if (raro) return ayuda(`No encuentro nada sobre «${raro}» en lo que puedes ver.`);
  }
  let cand = max > 0 ? conPuntos.filter((x) => x[1] === max).map((x) => x[0]) : evs;
  if (rango) cand = cand.filter((ev) => ev.fecha >= rango.desde && ev.fecha <= rango.hasta);

  const lista =/ (proximos|proximas|que conciertos|que bolos|que fechas|que hay|que tenemos|cuantos conciertos|cuantos bolos|calendario|agenda|conciertos|bolos|fechas) /.test(q) && (!tema || tema.id === 'show') && !/ hora /.test(q);
  const preguntaDia = / (que dia|cuando es|cuando son|cuando tocamos|cuando toca|cuando tocan|cuando actuamos|en que fecha|que fecha) /.test(q);

  if (rango && !cand.length) {
    const sig = evs.find((ev) => ev.fecha > rango.hasta);
    return { texto: `No hay ningún concierto ${rango.txt}${max > 0 ? ' que encaje con lo que preguntas' : ''}.`, bloques: sig ? [bloqueEv(sig, 'El siguiente es:', [])] : [] };
  }

  // Lista de conciertos
  if (lista || (rango && rango.desde !== rango.hasta && !tema) || (!tema && !preguntaDia && max === 0 && !rango)) {
    if (!lista && !rango && !tema && max === 0) return ayuda('No he entendido la pregunta.');
    let r = rango ? cand : cand.filter((ev) => (ev.fecha || '') >= hoy);
    if (!r.length) return { texto: 'No hay conciertos próximos' + (max > 0 ? ' que encajen con lo que preguntas.' : '.'), bloques: [] };
    const total = r.length; r = r.slice(0, 8);
    return { texto: `${total === 1 ? 'Hay 1 concierto' : `Hay ${total} conciertos`}${rango ? ' ' + rango.txt : ' por delante'}${total > r.length ? '; te enseño los primeros:' : ':'}`,
      bloques: r.map((ev) => bloqueEv(ev, null, [])) };
  }

  // Una hoja concreta: la del día pedido o, si no, la próxima
  let elegidos = cand;
  if (!rango) {
    const fut = cand.filter((ev) => (ev.fecha || '') >= hoy);
    elegidos = fut.length ? [fut[0]] : cand.slice(-1);
  }
  elegidos = elegidos.slice(0, 3);

  if (preguntaDia && (!tema || tema.id === 'show')) {
    return { texto: elegidos.length === 1 ? `${frase(elegidos[0], hoy)}.` : 'Estos son los que encajan:', bloques: elegidos.map((ev) => bloqueEv(ev, null, horas(ev, /show|concierto|actuacion/))) };
  }
  const t = tema || TEMAS.find((x) => x.id === 'show');
  const bloques = elegidos.map((ev) => {
    const filas = t.saca(ev).filter((f) => f[1]);
    return bloqueEv(ev, filas.length ? t.titulo : `En esta hoja no está apuntado: ${t.titulo.toLowerCase()}.`, filas);
  });
  const intro = elegidos.length > 1 ? `Hay ${elegidos.length} conciertos ${rango ? rango.txt : ''}:`.replace(' :', ':')
    : rango ? `${cap(rango.txt)}: ${nombreCorto(elegidos[0])}.` : `${(elegidos[0].fecha || '') >= hoy ? 'El próximo es' : 'El último fue'} ${frase(elegidos[0], hoy).replace(/^Es /, '')}.`;
  return { texto: intro, bloques };
}

const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);
const nombreCorto = (ev) => [nombreGrupo(ev), ev.venue?.nombre || ev.titulo, ev.ciudad].filter(Boolean).join(' · ');
function frase(ev, hoy) {
  const cuando = ev.fecha === hoy ? 'hoy' : ev.fecha === suma(hoy, 1) ? 'mañana' : 'el ' + largo(ev.fecha);
  return `Es ${cuando}: ${nombreCorto(ev)}`;
}
function bloqueEv(ev, sub, filas) {
  return { ev, titulo: `${fmtFecha(ev.fecha, { weekday: 'short', day: 'numeric', month: 'short' })} · ${nombreCorto(ev)}`, sub, href: '#/evento/' + ev.id, filas };
}
function vehiculos() {
  const ofi = enVistaLector() ? [] : state.vehiculos[state.vista] || [];
  const banda = gruposVisibles().flatMap((g) => state.recBanda?.vehiculos?.[g.id] || []);
  return [...ofi, ...banda];
}
function material() {
  const ofi = enVistaLector() ? [] : state.material[state.vista] || [];
  const banda = gruposVisibles().flatMap((g) => state.recBanda?.material?.[g.id] || []);
  return [...ofi, ...banda];
}

// Ejemplos adaptados a los datos de cada uno
export function ejemplos(hoy = todayISO()) {
  const ev = [...eventosVisibles()].filter((e) => (e.fecha || '') >= hoy).sort((a, b) => a.fecha.localeCompare(b.fecha))[0];
  const ej = ['¿A qué hora es el concierto mañana?', '¿Cuáles son los próximos conciertos?'];
  if (ev) {
    const d = ev.fecha === hoy ? 'hoy' : ev.fecha === suma(hoy, 1) ? 'mañana' : ev.fecha <= suma(hoy, 6) ? 'el ' + DIAS[fecha(ev.fecha).getDay()].replace('miercoles', 'miércoles').replace('sabado', 'sábado') : 'el ' + fecha(ev.fecha).getDate();
    ej.push(`¿A qué hora es la prueba de sonido ${d}?`, `¿Cuál es el hotel ${d}?`);
    if (ev.ciudad) ej.push(`¿Cuándo tocamos en ${ev.ciudad}?`);
  }
  ej.push('¿Qué hay este fin de semana?');
  return ej.slice(0, 6);
}
function ayuda(texto) { return { texto: texto + ' Prueba con algo como:', bloques: [], sugerir: true }; }
