// SIMULACIÓN (solo administrador): rellena la app con oficinas, bandas, hojas de ruta, finanzas, advance,
// directorio, vehículos y material FICTICIOS para probarla como si estuviera en uso.
// · Todo va marcado con simulacion:true y las oficinas empiezan por «SIM ·».
// · Las personas usan correos @simulacion.invalid (dominio reservado: nadie puede entrar con ellos),
//   así que solo el administrador ve la simulación.
// · «Borrar simulación» lo elimina todo sin tocar los datos reales.
import { state, interno, borrarOficina, datosCompartidos } from './db.js';
import { PLANTILLA_PRE } from './views/preproduccion.js';

const DOM = '@simulacion.invalid';
const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const azar = (() => { let x = 20261201; return () => ((x = (x * 1103515245 + 12345) % 2147483648) / 2147483648); })();
const elige = (a) => a[Math.floor(azar() * a.length)];
const entre = (a, b) => Math.round(a + azar() * (b - a));
const slug = (t) => t.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^a-z0-9]+/g, '.').replace(/^\.|\.$/g, '');

// ---------- Imágenes generadas en el dispositivo ----------
function logo(texto, color, fondo = '#16181b') {
  const c = document.createElement('canvas'); c.width = c.height = 256;
  const x = c.getContext('2d');
  x.fillStyle = fondo; x.beginPath(); x.arc(128, 128, 120, 0, Math.PI * 2); x.fill();
  x.strokeStyle = color; x.lineWidth = 14; x.beginPath(); x.arc(128, 128, 112, 0, Math.PI * 2); x.stroke();
  x.fillStyle = '#fff'; x.font = 'bold 92px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle';
  x.fillText(texto.split(' ').filter((p) => p.length > 2 || texto.split(' ').length === 1).map((p) => p[0]).join('').slice(0, 2).toUpperCase(), 128, 136);
  const d = c.toDataURL('image/webp', 0.85);
  return d.startsWith('data:image/webp') ? d : c.toDataURL('image/png');
}
function portada(nombre, lema, color) {
  const c = document.createElement('canvas'); c.width = 1200; c.height = 480;
  const x = c.getContext('2d');
  const g = x.createLinearGradient(0, 0, 0, 480); g.addColorStop(0, '#0d0f12'); g.addColorStop(1, color);
  x.fillStyle = g; x.fillRect(0, 0, 1200, 480);
  x.globalAlpha = 0.18; x.fillStyle = '#fff';
  [180, 420, 780, 1020].forEach((cx) => { x.beginPath(); x.moveTo(cx, 0); x.lineTo(cx - 170, 480); x.lineTo(cx + 170, 480); x.fill(); });
  x.globalAlpha = 1; x.fillStyle = '#fff'; x.font = 'bold 104px sans-serif'; x.textBaseline = 'middle';
  x.fillText(nombre.toUpperCase(), 60, 240);
  x.fillStyle = '#F4C430'; x.font = 'bold 34px sans-serif'; x.fillText(lema.toUpperCase(), 64, 330);
  const d = c.toDataURL('image/webp', 0.7);
  return d.startsWith('data:image/webp') ? d : c.toDataURL('image/jpeg', 0.7);
}

// ---------- Catálogo ficticio ----------
const CIUDADES = [
  ['Madrid', 40.4168, -3.7038, ['Sala But', 'La Riviera', 'Sala Clamores']], ['Barcelona', 41.3874, 2.1686, ['Sala Apolo', 'Razzmatazz 2', 'Sala Upload']],
  ['Valencia', 39.4699, -0.3763, ['Sala Moon', 'Loco Club']], ['Sevilla', 37.3891, -5.9845, ['Sala X', 'Fun Club']], ['Bilbao', 43.263, -2.935, ['Sala BBK', 'Kafe Antzokia']],
  ['Valladolid', 41.6523, -4.7245, ['Sala Porta Caeli', 'Sala Lava']], ['Zaragoza', 41.6488, -0.8891, ['Sala López', 'Las Armas']], ['Málaga', 36.7213, -4.4214, ['Sala Paris 15', 'Sala Velvet']],
  ['Granada', 37.1773, -3.5986, ['Sala Planta Baja', 'Industrial Copera']], ['Santiago de Compostela', 42.8782, -8.5448, ['Sala Capitol', 'Sala Moon Santiago']],
  ['Palencia', 42.0096, -4.5288, ['Sala Gamma', 'Teatro Ortega']], ['Burgos', 42.3406, -3.7026, ['Hangar', 'Teatro Principal']], ['Oviedo', 43.3614, -5.8493, ['Sala Tribeca', 'Lata de Zinc']],
  ['Salamanca', 40.9701, -5.6635, ['Sala Garufa', 'Camelot']], ['Murcia', 37.9922, -1.1307, ['Sala Gamma Murcia', 'Garaje Beat Club']]
];
const FESTIVALES = [['Festival Sonorama Ribera', 'Aranda de Duero', 41.6704, -3.6892], ['BBK Live (simulado)', 'Bilbao', 43.2627, -2.9493], ['Low Festival (simulado)', 'Benidorm', 38.5411, -0.1225],
  ['Resurrection Fest (simulado)', 'Viveiro', 43.6614, -7.5947], ['Tachurock (simulado)', 'Palencia', 42.0096, -4.5288], ['Granada Sound (simulado)', 'Granada', 37.1773, -3.5986]];
const HOTELES = ['Hotel Imperial', 'Hotel Plaza', 'NH Centro', 'Hostal La Estación', 'Hotel Gran Vía', 'Apartamentos Centro', 'B&B Hotel'];
const NOMBRES = ['Ana', 'Luis', 'Marta', 'Javi', 'Sara', 'Rober', 'Lucía', 'Pablo', 'Irene', 'Dani', 'Nerea', 'Álex', 'Clara', 'Hugo', 'Noa', 'Iker', 'Paula', 'Óscar', 'Elena', 'Raúl'];
const FUNCIONES = ['Voz', 'Guitarra', 'Bajo', 'Batería', 'Teclados', 'Técnico de sonido', 'Técnico de luces', 'Tour manager', 'Backliner', 'Trompeta', 'Saxo'];
const DIETAS = ['', '', '', 'Vegetariana', 'Sin gluten', 'Vegana', ''];

const OFICINAS = [
  { nombre: 'SIM · Norte Booking', estetica: 'hielo', contacto: '600 100 200 · booking@norte.simulacion.invalid', bandas: [
    { nombre: 'Niebla del Norte', estilo: 'Indie rock', color: '#19a463', lema: 'Gira «Faros» 2026', compartir: { cache: true, entradas: true } },
    { nombre: 'Ruido de Fondo', estilo: 'Punk rock', color: '#e53935', lema: 'Gira «Sin frenos»' },
    { nombre: 'La Trova Nueva', estilo: 'Folk', color: '#e0a100', lema: 'Canciones de camino', compartir: { entradas: true, merch: true, resultado: true } }] },
  { nombre: 'SIM · Sur Producciones', estetica: 'festival', contacto: '611 300 400 · produccion@sur.simulacion.invalid', bandas: [
    { nombre: 'Calima', estilo: 'Flamenco fusión', color: '#ff8a1f', lema: 'Viento del sur', compartir: { cache: true } },
    { nombre: 'Los del Puerto', estilo: 'Rumba', color: '#2f8cff', lema: 'Verano 2026' }] },
  { nombre: 'SIM · Meseta Live', estetica: 'directo', contacto: '622 500 600 · live@meseta.simulacion.invalid', bandas: [
    { nombre: 'Hormigón', estilo: 'Rock', color: '#8a8f9c', lema: 'Gira «Cemento»', compartir: { entradas: true, precio: true, taquilla: true } },
    { nombre: 'Lúa', estilo: 'Pop', color: '#ff3fa4', lema: 'Gira «Mareas»' },
    { nombre: 'Brass Pilot', estilo: 'Charanga', color: '#d4af37', lema: 'Fanfarria en ruta' }] }
];

function horario(tipo) {
  if (tipo === 'festival') return [['13:00', 'Acreditaciones'], ['18:30', 'Line check'], ['19:10', 'SHOW (50 min)'], ['20:15', 'Desmontaje y carga']].map(([hora, actividad]) => ({ hora, actividad }));
  if (tipo === 'viaje') return [['09:00', 'Salida'], ['14:00', 'Comida en ruta'], ['19:00', 'Llegada al hotel']].map(([hora, actividad]) => ({ hora, actividad }));
  if (tipo === 'ensayo') return [['17:00', 'Montaje en el local'], ['18:00', 'Ensayo'], ['21:00', 'Recoger']].map(([hora, actividad]) => ({ hora, actividad }));
  const show = elige(['21:30', '22:00', '22:30']);
  return [['15:30', 'Carga / descarga'], ['16:00', 'Montaje'], ['18:00', 'Prueba de sonido'], ['19:30', 'Cena / catering'], ['20:30', 'Apertura de puertas'], [show, 'SHOW'], ['00:00', 'Curfew'], ['00:15', 'Desmontaje y carga']].map(([hora, actividad]) => ({ hora, actividad }));
}

export const haySimulacion = () => Object.values(state.oficinas).some((o) => o.simulacion);

export async function crearSimulacion(alAvanzar = () => {}) {
  if (!state.esSuper) throw new Error('Solo el administrador puede crear la simulación');
  if (haySimulacion()) throw new Error('Ya hay una simulación. Bórrala antes de crear otra.');
  const { F, db, firma, escribir } = interno;
  const yo = firma();
  let total = 0;
  for (const [io, O] of OFICINAS.entries()) {
    alAvanzar(`Creando ${O.nombre}…`);
    let b = F.writeBatch(db), n = 0;
    const flush = async () => { if (n) { await escribir(b.commit()); total += n; } b = F.writeBatch(db); n = 0; };
    const set = async (ref, data) => { b.set(ref, data); if (++n >= 400) await flush(); };
    const of = F.doc(F.collection(db, 'oficinas'));
    const oid = of.id;
    const logoOf = logo(O.nombre.replace('SIM · ', ''), '#F4C430');
    await set(of, { nombre: O.nombre, contacto: O.contacto, simulacion: true, logoUrl: logoOf, marca: { estetica: O.estetica, acento: '', titulos: 'cartel' }, ...yo });
    // Equipo ficticio
    const equipo = [['responsable', elige(NOMBRES)], ['editor', elige(NOMBRES)], ['consulta', elige(NOMBRES)]];
    for (const [rol, nom] of equipo) {
      const email = `${slug(nom)}.${rol}.${io}${DOM}`;
      await set(F.doc(db, 'oficinas', oid, 'staff', email), { email, nombre: `${nom} (${rol})`, rol, ...yo });
      await set(F.doc(db, 'staffIdx', `${email}__${oid}`), { email, oficina: oid, rol, ...yo });
    }
    // Directorio
    const usadas = CIUDADES.slice(io * 4, io * 4 + 6).concat(CIUDADES.slice(0, 2));
    const fichasDir = [];
    for (const [ciudad, lat, lng, salas] of usadas.slice(0, 6)) {
      const sala = salas[0];
      const ref = F.doc(F.collection(db, 'oficinas', oid, 'directorio'));
      fichasDir.push({ id: ref.id, nombre: sala, ciudad, lat, lng });
      await set(ref, { nombre: sala, categoria: 'sala', ciudad, direccion: `Calle Mayor ${entre(2, 90)}`, aforo: String(elige([300, 450, 600, 900, 1200])), contacto: `${elige(NOMBRES)} (jefe de sala)`, telefono: `6${entre(10000000, 99999999)}`,
        valoracion: entre(3, 5), etiquetas: [elige(['muelle de carga', 'buen técnico', 'camerino amplio', 'parking furgo'])], lat, lng, simulacion: true,
        notasLog: [{ id: 'n1', fecha: new Date().toISOString(), autor: equipo[0][1], email: 'sim' + DOM, texto: elige(['Pagan a 30 días.', 'Prueba de sonido puntual, el técnico es muy bueno.', 'Carga por la puerta trasera.']) }],
        createdAt: F.serverTimestamp(), createdBy: state.email, ...yo });
    }
    for (const [k, hn] of [HOTELES[io], HOTELES[io + 2]].entries()) {
      const [ciudad, lat, lng] = usadas[k];
      await set(F.doc(F.collection(db, 'oficinas', oid, 'directorio')), { nombre: `${hn} ${ciudad}`, categoria: 'hotel', ciudad, direccion: `Avenida ${elige(['de la Constitución', 'del Puerto', 'Principal'])} ${entre(1, 40)}`, precio: `${entre(55, 95)} €/noche doble`, valoracion: entre(3, 5), lat, lng, simulacion: true, notasLog: [], createdAt: F.serverTimestamp(), createdBy: state.email, ...yo });
    }
    await set(F.doc(F.collection(db, 'oficinas', oid, 'directorio')), { nombre: 'Local de ensayo La Nave (sim)', categoria: 'ensayo', ciudad: usadas[0][0], precio: '12 €/hora', valoracion: 4, simulacion: true, notasLog: [], createdAt: F.serverTimestamp(), createdBy: state.email, ...yo });
    const fes = FESTIVALES[io * 2], fes2 = FESTIVALES[io * 2 + 1];
    for (const [fn, fc, flat, flng] of [fes, fes2]) await set(F.doc(F.collection(db, 'oficinas', oid, 'directorio')), { nombre: fn, categoria: 'festival', ciudad: fc, fechas: elige(['Julio', 'Agosto', 'Junio']), aforo: String(elige([8000, 15000, 30000])), valoracion: 5, lat: flat, lng: flng, simulacion: true, notasLog: [], createdAt: F.serverTimestamp(), createdBy: state.email, ...yo });
    // Vehículos y material
    const vehs = [
      { nombre: 'Furgoneta grande', categoria: 'furgoneta', matricula: `${entre(1000, 9999)} ${elige(['KLM', 'LBN', 'MCD'])}`, plazas: 9, cargaKg: 1100, volumen: 6, consumo: 9.8, alto: 2.55, ancho: 2.4, largo: 5.9, mma: 3500, combustible: 'Gasóleo', propiedad: 'propio', itv: dia(entre(-5, 25)), seguro: dia(entre(60, 300)), revision: dia(entre(20, 120)) },
      { nombre: 'Coche de producción', categoria: 'coche', matricula: `${entre(1000, 9999)} ${elige(['JFK', 'HGT'])}`, plazas: 5, consumo: 6.1, alto: 1.47, ancho: 2.0, largo: 4.5, mma: 1900, combustible: 'Híbrido', propiedad: 'propio', itv: dia(entre(100, 400)), seguro: dia(entre(-10, 200)) },
      { nombre: 'Camión 7,5 t', categoria: 'camion', plazas: 3, cargaKg: 3500, volumen: 30, consumo: 18, alto: 3.4, ancho: 2.55, largo: 8.2, mma: 7500, combustible: 'Gasóleo', propiedad: 'alquiler', proveedor: 'Alquileres Ruta (sim)', telefono: '900 000 000' }
    ].map((v) => ({ ...v, estado: 'disponible', simulacion: true }));
    const vehIds = [];
    for (const v of vehs) { const ref = F.doc(F.collection(db, 'oficinas', oid, 'vehiculos')); vehIds.push({ id: ref.id, ...v }); await set(ref, { ...v, createdAt: F.serverTimestamp(), createdBy: state.email, ...yo }); }
    const mats = [
      ['Mesa de mezclas digital', 'sonido', 'Behringer', 'X32 Compact', 1, 'Case 1', 1900], ['Monitor de escenario', 'sonido', 'RCF', 'TT 25-CXA', 6, 'Case 2', 850],
      ['Micrófono dinámico', 'sonido', 'Shure', 'SM58', 10, 'Case 3', 110], ['Micrófono de instrumento', 'sonido', 'Shure', 'SM57', 6, 'Case 3', 105],
      ['Caja DI activa', 'sonido', 'Radial', 'J48', 6, 'Case 3', 190], ['Foco LED wash', 'iluminacion', 'Chauvet', 'Rogue R1 Wash', 8, 'Case 4', 690],
      ['Cabeza móvil spot', 'iluminacion', 'Robe', 'LEDBeam 150', 4, 'Case 5', 2400], ['Máquina de humo', 'iluminacion', 'Look', 'Unique 2.1', 1, 'Case 5', 1100],
      ['Amplificador de bajo', 'backline', 'Ampeg', 'PF-500', 1, '', 450], ['Batería completa', 'backline', 'Pearl', 'Export', 1, 'Case 6', 900],
      ['Manguera multipar 16/4', 'cableado', '', '', 1, 'Case 3', 380], ['Regleta y cuadro de corriente', 'energia', '', '', 2, 'Case 7', 220],
      ['Camisetas de gira', 'merch', '', '', 150, '', 6], ['Pantalla LED de fondo', 'video', 'Absen', 'PL3.9', 1, 'Case 8', 6500]
    ];
    const matIds = [];
    for (const [nombre, categoria, marca, modelo, cantidad, flightcase, valor] of mats) {
      const ref = F.doc(F.collection(db, 'oficinas', oid, 'material'));
      const m = { nombre, categoria, marca, modelo, cantidad, flightcase, valor, estado: azar() < 0.15 ? 'revisar' : 'ok', propiedad: 'propio', ubicacion: 'Almacén (sim)', serie: marca ? `SIM-${entre(1000, 9999)}` : '', simulacion: true };
      matIds.push({ id: ref.id, ...m });
      await set(ref, { ...m, createdAt: F.serverTimestamp(), createdBy: state.email, ...yo });
    }
    // Bandas
    for (const [ib, B] of O.bandas.entries()) {
      alAvanzar(`Creando ${B.nombre}…`);
      const g = F.doc(F.collection(db, 'oficinas', oid, 'grupos'));
      const gid = g.id;
      const miembros = Array.from({ length: entre(4, 6) }, (_, k) => { const nom = elige(NOMBRES); return { nombre: nom, funcion: FUNCIONES[k] || elige(FUNCIONES), telefono: `6${entre(10000000, 99999999)}`, dieta: elige(DIETAS) }; });
      const compartir = Object.fromEntries(['cache', 'entradas', 'precio', 'porcentaje', 'taquilla', 'merch', 'gastos', 'resultado', 'condiciones'].map((k) => [k, !!B.compartir?.[k]]));
      await set(g, { nombre: B.nombre, estilo: B.estilo, color: B.color, oficinaId: oid, oficinaNombre: O.nombre, oficinaContacto: O.contacto, oficinaLogo: logoOf, oficinaMarca: { estetica: O.estetica, acento: '', titulos: 'cartel' },
        logo: logo(B.nombre, B.color), portada: portada(B.nombre, B.lema, B.color), marca: ib === 0 ? {} : { estetica: elige(['gira', 'neon', 'bosque', 'clasico']), acento: B.color, titulos: elige(['cartel', 'sobria']) },
        contacto: `Tour manager: ${elige(NOMBRES)} · 6${entre(10000000, 99999999)}`, miembros, rider: `${entre(12, 32)} canales. ${entre(4, 8)} monitores de cuña. IEM para voz.`, hospitality: 'Agua, fruta, cerveza y cena caliente.',
        enlaces: [{ titulo: 'Rider técnico (simulado)', url: 'https://drive.google.com' }], compartir, simulacion: true, ...yo });
      await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'riders', 'rider-sim'), {
        nombre: `Rider ${B.nombre} 2026`, version: '2026–2027', intro: 'Gracias a todo el equipo local.',
        tiempos: { descarga: '30', montaje: '45', prueba: '60', show: String(elige([60, 75, 90])), desmontaje: '30', notas: 'Backline propio.' },
        secciones: [{ id: 's1', titulo: 'Sistema de audio', texto: 'Line array a 105 dB en todo el recinto.' }, { id: 's2', titulo: 'Control (F.O.H.)', texto: 'Yamaha CL/QL, DiGiCo SD, Allen & Heath dLive.' }, { id: 's3', titulo: 'Hospitality: catering y camerino', texto: 'Agua, fruta y cena caliente.' }],
        canales: ['Bombo', 'Caja', 'Charles', 'OH L', 'OH R', 'Bajo', 'Guitarra', 'Voz'].map((ins, i) => ({ canal: String(i + 1), instrumento: ins, micro: elige(['SM57', 'SM58', 'DI', 'e906', 'C414']), posicion: i < 5 ? 'Batería' : elige(['Izquierda', 'Centro', 'Derecha']), soporte: elige(['Corto', 'Alto jirafa', '—']), notas: '' })),
        plot: { ancho: 10, fondo: 7, items: [{ id: 'a', tipo: 'bateria', x: 5, y: 2, r: 0, w: 2.2, h: 2, label: 'Batería' }, { id: 'b', tipo: 'voz', x: 5, y: 5.3, r: 0, w: 0.45, h: 0.45, label: 'Voz' }, { id: 'c', tipo: 'ampliGt', x: 8, y: 2.5, r: 0, w: 0.8, h: 0.45, label: 'Guitarra' }, { id: 'd', tipo: 'ampliBajo', x: 2, y: 2.5, r: 0, w: 0.9, h: 0.6, label: 'Bajo' }] },
        miembros: [], contactos: [], pdf: null, ...yo });
      await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'privado', 'invitacion'), { token: `sim-${gid}`, caduca: null, ...yo });
      for (let k = 0; k < entre(2, 4); k++) {
        const nom = elige(NOMBRES), email = `${slug(nom)}.${slug(B.nombre)}.${k}${DOM}`;
        const rolM = k === 0 ? 'editor' : 'lector';
        await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'lectores', email), { email, nombre: nom, rol: rolM, permisos: { hojas: rolM === 'editor', banda: rolM === 'editor', riders: rolM === 'editor' || k === 1, economia: k !== 2 } });
      }
      // Hojas de ruta: pasadas y futuras
      const fechas = [entre(-40, -25), entre(-20, -5), entre(1, 6), entre(8, 14), entre(16, 25), entre(28, 40), entre(45, 70), entre(75, 110)];
      for (const [k, d] of fechas.entries()) {
        const tipo = k === 3 || k === 6 ? 'festival' : k === 5 && azar() < 0.5 ? 'viaje' : k === 7 && azar() < 0.3 ? 'ensayo' : 'concierto';
        const [ciudad, lat, lng, salas] = tipo === 'festival' ? [fes[1], fes[2], fes[3], [fes[0]]] : elige(CIUDADES);
        const sala = salas[0] || 'Sala';
        const fecha = dia(d);
        const ev = F.doc(F.collection(db, 'oficinas', oid, 'grupos', gid, 'eventos'));
        const usaVeh = tipo !== 'ensayo' && azar() < 0.8;
        const material = tipo === 'concierto' ? matIds.filter(() => azar() < 0.45).map((m) => ({ id: m.id, nombre: m.nombre, cantidad: Math.max(1, Math.min(m.cantidad, entre(1, m.cantidad))), flightcase: m.flightcase, categoria: m.categoria })) : [];
        const estado = d < 0 ? 'confirmado' : elige(['confirmado', 'confirmado', 'provisional', d > 60 ? 'provisional' : 'confirmado']);
        const datos = {
          oficinaId: oid, grupoId: gid, titulo: tipo === 'festival' ? `${fes[0]} — escenario ${elige(['principal', 'Ribera', 'Sur'])}` : tipo === 'viaje' ? `Viaje a ${ciudad}` : tipo === 'ensayo' ? 'Ensayo general' : `${B.lema.replace(/«|»/g, '')} — ${sala}`,
          fecha, ciudad, tipo, estado, riderId: (tipo === "concierto" || tipo === "festival") ? "rider-sim" : "",
          hosp: { camerino: "Camerino con espejo y WC", cena: "Restaurante a 5 min", bebida: "2 tickets por persona", otros: "" }, entradas: { anticipada: "15 €", taquilla: "18 €", puntosVenta: "", vendidas: "", fechaReporte: "", invitaciones: "10", acreditaciones: "" },
          venue: tipo === 'viaje' ? {} : { nombre: tipo === 'ensayo' ? 'Local de ensayo La Nave (sim)' : sala, direccion: `Calle ${elige(['Mayor', 'Real', 'del Teatro', 'Industria'])} ${entre(1, 80)}, ${ciudad}`, aforo: String(elige([350, 500, 800, 1200])), contacto: `${elige(NOMBRES)} (sala) 6${entre(10000000, 99999999)}`, carga: 'Muelle por la calle trasera', parking: 'Furgoneta en el patio', lat, lng },
          promotor: tipo === 'concierto' ? { nombre: elige(['Producciones Duero (sim)', 'Live Nation (simulado)', 'Promotora Local (sim)']), telefono: `6${entre(10000000, 99999999)}`, email: 'promotor' + DOM } : {},
          horario: horario(tipo),
          viajes: usaVeh ? [{ tipo: 'furgoneta', fecha, origen: elige(['Palencia', 'Madrid', 'Valladolid']), destino: ciudad, salida: '10:00', llegada: '14:30', pasajeros: miembros.map((m) => m.nombre).join(', '), km: entre(120, 650), duracion: `${entre(2, 7)} h`, notas: '' }] : [],
          hotel: tipo !== 'ensayo' ? { nombre: `${elige(HOTELES)} ${ciudad}`, direccion: `Calle ${elige(['Real', 'Nueva'])} ${entre(1, 50)}`, telefono: `9${entre(10000000, 99999999)}`, localizador: `SIM${entre(10000, 99999)}`, checkin: '14:00', checkout: '12:00' } : {},
          habitaciones: tipo !== 'ensayo' ? [{ tipo: 'Doble', nombre: `${miembros[0].nombre} y ${miembros[1].nombre}` }, { tipo: 'Doble', nombre: `${miembros[2].nombre} y ${miembros[3].nombre}` }] : [],
          catering: `Cena caliente para ${miembros.length + 1}. ${miembros.filter((m) => m.dieta).map((m) => `${m.nombre}: ${m.dieta.toLowerCase()}`).join(', ')}`.trim(),
          backline: elige(['Amplificador de bajo de la sala.', 'La banda lleva todo el backline.', '']), merch: 'Mesa junto a la barra. Camisetas 20 €.',
          invitados: [{ nombre: 'Familia', plazas: entre(1, 4) }, { nombre: 'Prensa local', plazas: 2 }],
          contactos: [{ nombre: elige(NOMBRES), funcion: 'Jefe de sala', telefono: `6${entre(10000000, 99999999)}`, email: '' }],
          lugares: [], documentos: [{ titulo: 'Contrato (simulado)', url: 'https://drive.google.com' }], notas: 'Hoja de ruta de la simulación.',
          vehiculos: usaVeh ? [vehIds[tipo === 'festival' ? 2 : 0]].map((v) => ({ id: v.id, nombre: v.nombre, matricula: v.matricula || '', plazas: v.plazas })) : [],
          material, simulacion: true,
          createdAt: F.serverTimestamp(), createdBy: state.email, ...yo
        };
        const resp = ['Producción', 'Management', 'Road manager', 'Técnico de sonido'];
        const items = PLANTILLA_PRE.map(([fase, texto], k) => { const hecho = d < 0 || azar() < Math.max(0.15, 1 - d / 60); return { fase, texto, hecho, responsable: elige(resp), fecha: dia(Math.min(d - 1, k - 25 + d)), notas: '' }; });
        datos.avance = { hechos: items.filter((i) => i.hecho).length, total: items.length };
        await set(ev, datos);
        await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'eventos', ev.id, 'privado', 'produccion'), { items, ...yo });
        if (tipo === 'concierto' || tipo === 'festival') {
          const fz = tipo === 'festival' ? { cache: entre(3, 12) * 500, condiciones: 'Caché cerrado', gastos: [{ concepto: 'Gasoil', importe: entre(80, 220) }, { concepto: 'Dietas', importe: entre(100, 300) }] }
            : { cache: entre(2, 8) * 250, entradas: entre(150, 900), precio: elige([12, 15, 18, 20, 25]), porcentaje: elige([0, 50, 70, 80]), merch: entre(150, 1400), condiciones: 'Fijo + porcentaje de taquilla a partir de 300 entradas',
              gastos: [{ concepto: 'Gasoil', importe: entre(40, 180) }, { concepto: 'Hotel', importe: entre(120, 320) }, { concepto: 'Dietas', importe: entre(60, 200) }] };
          await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'eventos', ev.id, 'privado', 'finanzas'), { ...fz, ...yo });
          const comp = datosCompartidos(fz, compartir);
          if (comp) await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'eventos', ev.id, 'compartido', 'economia'), { ...comp, ...yo });
        }
      }
    }
    // Actividad de ejemplo
    for (const det of ['Simulación creada', `${equipo[1][1]} añadido como editor`, 'Enlace de invitación cambiado']) {
      await set(F.doc(F.collection(db, 'oficinas', oid, 'registro')), { accion: 'simulacion', detalle: det, por: state.email, nombre: state.nombre || '', fecha: F.serverTimestamp() });
    }
    await flush();
  }
  alAvanzar('Simulación lista');
  return total;
}

export async function borrarSimulacion(alAvanzar = () => {}) {
  if (!state.esSuper) throw new Error('Solo el administrador puede borrar la simulación');
  const sims = Object.values(state.oficinas).filter((o) => o.simulacion);
  for (const [k, o] of sims.entries()) { alAvanzar(`Borrando ${o.nombre} (${k + 1}/${sims.length})…`); await borrarOficina(o.id); }
  return sims.length;
}
