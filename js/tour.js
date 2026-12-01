// Guía interactiva por capítulos: recorre TODA la app paso a paso, resaltando cada parte.
// La primera vez que alguien entra arranca sola con «Primeros pasos»; con «?» o desde Más se elige capítulo
// o el recorrido completo. Cada capítulo se adapta al rol de quien la usa.
import { h, setHTML, store } from './util.js';
import { state, esStaff, enVistaLector, oficinaActiva, editaOf, rolOficina, eventosVisibles, gruposVisibles, puedeEditar, puedeEditarAlgo, directorioActivo } from './db.js';

const clave = () => 'tour:' + state.email;
export const tourPendiente = () => !!state.email && !window.__spSinTour && !store.get(clave(), false);

// ---------- Capítulos ----------
function capitulos() {
  const of = oficinaActiva();
  const oficina = esStaff() && !enVistaLector();
  const edita = !!(oficina && of && editaOf(of.id));
  const resp = !!(oficina && of && ['admin', 'responsable'].includes(rolOficina(of.id)));
  const hoy = new Date().toISOString().slice(0, 10);
  const evs = eventosVisibles();
  const ev = evs.find((e) => e.fecha >= hoy) || evs[0];
  const g = gruposVisibles()[0];
  const dir = oficina ? directorioActivo()[0] : null;
  const veh = oficina && of ? (state.vehiculos?.[of.id] || [])[0] : null;
  const nombre = state.nombre ? state.nombre.split(' ')[0] : '';
  const C = [];
  const cap = (id, titulo, desc) => { const c = { id, titulo, desc, pasos: [] }; C.push(c); return (ruta, sel, t, texto) => { c.pasos.push({ ruta, sel, titulo: t, texto }); }; };

  // 1. Primeros pasos
  let p = cap('inicio', 'Primeros pasos', 'Cómo se organiza la app y cómo moverte por ella');
  p('/eventos', null, `Hola${nombre ? ', ' + nombre : ''}`, 'Stage Pilot reúne toda la gira en un solo sitio: hojas de ruta, bandas, viajes, contactos, vehículos y material. Te enseño cómo funciona. Puedes salir cuando quieras y volver a esta guía con el botón «?».');
  if (oficina) p('/eventos', '#cab-sub', 'La oficina en la que trabajas', state.esSuper || Object.keys(state.oficinas).length > 1
    ? 'Con este selector cambias de oficina. Todo lo que ves (bandas, fechas, directorio, vehículos) es de la oficina elegida. Cada oficina tiene su propia imagen.'
    : 'Aquí ves la oficina en la que trabajas. Todo lo que hay en la app pertenece a esta oficina.');
  p('/eventos', '#cab-usuario', 'Tu rol', oficina
    ? 'Tu rol decide lo que puedes hacer. El responsable gestiona todo y a su equipo, el editor crea y edita, y la consulta solo mira.'
    : 'Eres miembro de una banda: ves sus fechas. Si la oficina te hace editor de banda, también podrás editarlas.');
  p('/eventos', '.nav', 'El menú', oficina
    ? 'Abajo en el móvil, a la izquierda en el ordenador: bandas, hojas de ruta, viajes, directorio, lugares y «Más».'
    : 'Abajo en el móvil, a la izquierda en el ordenador: tu banda, hojas de ruta, viajes, lugares y «Más».');
  p('/eventos', '#cab-ayuda', 'La ayuda, siempre a mano', 'Pulsa «?» cuando quieras para repetir esta guía o elegir un capítulo concreto.');
  p('/mas', '.menu-lista', 'Más opciones', oficina
    ? 'Aquí están la oficina y su equipo, vehículos y material, el resumen económico, Gmail, los ajustes, esta guía y el cierre de sesión.'
    : 'Aquí están los ajustes, esta guía y el cierre de sesión.');

  // 2. Hojas de ruta
  p = cap('hojas', 'Hojas de ruta', 'Ver, crear y compartir cada fecha de la gira');
  p('/eventos', '.nav a[data-nav="eventos"]', 'Todas las fechas', 'Cada concierto, festival, día de viaje, ensayo o día libre es una hoja de ruta. Aquí ves las próximas, ordenadas por fecha.');
  p('/eventos', '#f-vista', 'Lista o calendario', '«Lista» enseña las próximas fechas una debajo de otra. «Calendario» enseña el mes entero; pulsa un día para ver su hoja.');
  p('/eventos', '.filtros', 'Buscar y filtrar', 'Busca por ciudad, sala o banda y filtra por tipo, estado (confirmado, provisional, cancelado) o banda. «Ver pasados» enseña también las fechas que ya pasaron.');
  if (ev) p('/eventos', '.tarjeta', 'Cada tarjeta', 'Fecha, tipo, estado, título, sala y la etiqueta de color de la banda. «Nueva» o «Actualizada» avisan de los cambios desde tu última visita. Las oficinas ven también el avance de la preproducción.');
  if (edita) p('/eventos', '.titulo-fila a[href="#/evento/nuevo"]', 'Crear una hoja de ruta', 'Pulsa «Nuevo» para crear una fecha. Te enseño el formulario en un momento.');
  if (ev) {
    p(`/evento/${ev.id}`, '.ficha-cab', 'La hoja de ruta', 'Arriba están la fecha, el tipo, el estado y la cuenta atrás. Si la fecha es dentro de 15 días o menos, también la previsión del tiempo en la sala.');
    p(`/evento/${ev.id}`, '.acciones', 'Compartir, imprimir y calendario', '«Compartir» manda la hoja como texto (WhatsApp, correo). «PDF / Imprimir» la deja lista para imprimir. «Calendario» la añade a tu móvil. Con permiso, también puedes editar, duplicar o borrar.');
    if (ev.horario?.length) p(`/evento/${ev.id}?tab=hoja`, '.c-horario', 'El horario del día', 'Como un setlist: horas grandes y el show resaltado con la cinta. Arriba de la lista sale la próxima actividad del día.');
    if (ev.vehiculos?.length || ev.material?.length) p(`/evento/${ev.id}?tab=hoja`, '#rec-hoja', 'Vehículos y lista de carga', 'Qué vehículos van y qué material se carga, agrupado por flight case. Marca lo que ya va en la furgoneta; se recuerda en tu dispositivo.');
    if (oficina) p(`/evento/${ev.id}?tab=pre`, '#preproduccion', 'Preproducción (solo la oficina)', 'La primera pestaña del evento, antes de la hoja de ruta: todo lo que hay que cerrar por fases (contratación, técnica, logística, hospitality, promoción y cierre). Cada tarea tiene responsable, fecha límite (en rojo si se pasa) y notas. Crea el checklist completo con un toque y añade las tuyas. El avance se ve en la lista de hojas.');
    if (oficina && edita) p(`/evento/${ev.id}?tab=hoja`, '#finanzas', 'Finanzas y liquidación (solo la oficina)', 'Caché, entradas, precio, porcentaje de taquilla, merchandising y gastos. La liquidación calcula sola lo que cobra la banda. Los músicos nunca ven esta parte.');
  }
  if (edita) {
    p('/evento/nuevo', '#f-ev fieldset', 'El formulario: lo general', 'Elige la banda, el título, la fecha, el tipo y el estado. Solo la banda elegida (y su oficina) verá esta hoja.');
    p('/evento/nuevo', '[data-dir="venue"]', 'Recinto en un toque', '«Del directorio» copia la sala o el festival guardado: dirección, aforo, contacto y carga. «Localizar» la sitúa en el mapa.');
    p('/evento/nuevo', '#b-plantilla', 'Horario con plantilla', 'Rellena el horario típico de un concierto (carga, prueba, cena, puertas, show, curfew) y ajusta las horas.');
    p('/evento/nuevo', '[data-dir="hotel"]', 'Hotel y habitaciones', 'Elige el hotel del directorio y apunta el localizador, el check-in y la rooming list.');
    p('/evento/nuevo', '#rec-form', 'Vehículos y material de la fecha', 'Marca qué vehículos van y qué material se lleva, con cantidades. Si algo choca con otra fecha del mismo día, te avisa.');
    p('/evento/nuevo', '.barra-guardar', 'Guardar', 'Al guardar, los miembros de la banda la ven al momento con la etiqueta «Nueva». Sin cobertura se guarda en el dispositivo y se envía al volver la señal.');
  }

  // 3. Bandas
  p = cap('bandas', oficina ? 'Bandas' : 'Tu banda', oficina ? 'Crear bandas, su imagen, invitar a los músicos y sus roles' : 'La ficha de tu banda');
  p('/grupos', '.nav a[data-nav="grupos"]', oficina ? 'Las bandas de la oficina' : 'Tu banda', oficina ? 'Cada banda tiene su ficha, sus fechas, su enlace de invitación y su propia imagen.' : 'Aquí está tu banda, con su logo y sus próximas fechas.');
  if (edita) p('/grupos', '.titulo-fila a[href="#/grupo/nuevo"]', 'Nueva banda', 'Crea una banda con su nombre, estilo, color, componentes, rider, hospitality y documentos.');
  if (g) {
    p(`/grupo/${g.id}`, '.ficha-cab', 'La ficha de la banda', 'Portada, logo, estilo y oficina. Debajo: próximas fechas con los kilómetros de la gira, componentes con teléfono y dieta, rider y documentos.');
    p(`/grupo/${g.id}`, '#b-tourbook', 'Tour book y calendario', '«Tour book» imprime todas las próximas fechas, una por página, con portada. «Fechas al calendario» las mete todas en el calendario del móvil.');
    if (oficina && edita) {
      p(`/grupo/${g.id}`, '#invitacion', 'El enlace secreto de la banda', 'Mándalo solo a sus miembros. Cada uno entra con su Google y queda como lector de esta banda, sin ver otras bandas ni las finanzas. El enlace caduca (7, 30 o 90 días) y «Cambiar enlace» anula el anterior.');
      p(`/grupo/${g.id}`, '#miembros', 'Miembros y roles', 'Aquí ves quién se ha unido. Hazle «Editor de banda» para que pueda editar las hojas, o quítale el acceso.');
      p(`/grupo/${g.id}`, '#permisos-banda', 'Qué datos económicos ve la banda', 'Por defecto la banda no ve nada de dinero. El responsable marca lo que quiere enseñar en sus hojas: caché, entradas vendidas, precio, porcentaje, taquilla, merchandising, gastos o resultado.');
    }
    if (puedeEditar(g)) p(`/grupo/${g.id}/editar`, '#em-gr', 'Imagen corporativa de la banda', 'Sube su logo y su portada (por ejemplo, el cartel de la gira) y elige su estética y color. Sus miembros verán la app con esta imagen.');
  }

  // 4. Directorio
  if (oficina) {
    p = cap('directorio', 'Directorio', 'Hoteles, salas, festivales, locales de ensayo y restaurantes');
    p('/directorio', '.nav a[data-nav="directorio"]', 'Tu agenda de lugares', 'Cada ficha guarda dirección, contacto, aforo, precio, valoración, etiquetas y notas con fecha y autor.');
    p('/directorio', '#d-cats', 'Por categoría', 'Filtra por salas, festivales, hoteles, locales de ensayo o restaurantes. El buscador también mira dentro de las notas.');
    if (edita) p('/directorio', 'a[href="#/directorio/importar"]', 'Importar de Google Maps', 'Trae tus listas guardadas de Google Maps (Takeout: CSV o GeoJSON), mapas en KML o una lista de enlaces. Detecta los duplicados.');
    if (dir) p(`/directorio/${dir.id}`, '.ficha-cab', 'Una ficha', 'Desde aquí abres el lugar en Google Maps, creas una hoja de ruta con él y añades notas. Las notas guardan quién las escribió y cuándo.');
  }

  // 5. Vehículos y material
  if (oficina) {
    p = cap('recursos', 'Vehículos y material', 'La flota y el inventario de la oficina');
    p('/recursos?t=vehiculos', '#r-tipo', 'Dos bases de datos', '«Vehículos» guarda furgonetas, coches, camiones y remolques. «Material» guarda el inventario: sonido, luces, backline, vídeo, cableado o merchandising.');
    p('/recursos?t=vehiculos', '.avisos-rec', 'Avisos de ITV y seguro', 'Si la ITV, el seguro o la revisión caducan en menos de 30 días (o ya caducaron), se avisa aquí y en la ficha.');
    if (edita) p('/recursos?t=vehiculos', '.titulo-fila a.btn.primary', 'Añadir un vehículo', 'Matrícula, plazas, carga, consumo, combustible, si es propio o de alquiler y las fechas de ITV, seguro y revisión.');
    if (veh) p(`/recurso/vehiculos/${veh.id}`, '.rejilla', 'La ficha del vehículo', 'Datos, propiedad y documentación, y en qué fechas está asignado. «Calcular un viaje» abre la calculadora con su consumo y sus plazas.');
    p('/recursos?t=material', '#r-tipo', 'El inventario de material', 'Cada ficha guarda marca, modelo, número de serie, cantidad, flight case, peso, valor, ubicación y estado (operativo, revisar, averiado, prestado). Abajo ves el valor total del inventario.');
    p('/recursos?t=material', '#r-csv', 'Exportar', 'Descarga vehículos o material en CSV para Excel, el seguro o un carnet ATA.');
  }

  // 6. Viajes
  p = cap('viajes', 'Viajes', 'Kilómetros, tiempo y coste de cada desplazamiento');
  p('/viajes', '#puntos', 'Origen, paradas y destino', 'Escribe ciudades o direcciones. Puedes añadir paradas, invertir la ruta o usar el recinto de una hoja de ruta.');
  p('/viajes', '#v-factor', 'Vehículo y costes', oficina ? 'Elige un vehículo de la oficina y se rellenan su consumo y sus plazas. Añade el precio del combustible, los peajes, las dietas y las personas para ver el coste por persona.' : 'Elige el tipo de vehículo, el consumo, el combustible, los peajes y las personas para ver el coste por persona.');
  p('/viajes', '#b-calcular', 'Calcular', 'Calcula la distancia y el tiempo por carretera (más lento con furgoneta o camión). Puedes abrir la ruta en Google Maps' + (edita ? ', guardarla para repetirla o añadirla como tramo a una hoja de ruta.' : '.'));

  // 7. Lugares
  p = cap('lugares', 'Lugares', 'Qué hay cerca de la sala o del hotel');
  p('/lugares', '#l-ev', 'Cerca de una fecha', 'Elige una hoja de ruta y busca alrededor del recinto o del hotel. También puedes escribir una dirección o usar tu ubicación.');
  p('/lugares', '#l-cats', 'Qué buscar', 'Restaurantes, cafés, farmacias, gasolineras, supermercados, tiendas de música, hospitales… con el radio que quieras.');
  p('/lugares', '#b-buscar', 'Resultados', 'Cada resultado abre Google Maps para ir hasta allí' + (edita ? ' y se puede guardar en la hoja de ruta.' : '.'));

  // 8. Gmail
  if (puedeEditarAlgo()) {
    p = cap('gmail', 'Gmail', 'Rellenar hojas de ruta con tus correos de reservas');
    p('/gmail', '#g-q', 'Busca en tu correo', 'Conecta tu Gmail (solo lectura) y busca confirmaciones de vuelos, trenes, hoteles o contrataciones.');
    p('/gmail', '#g-res', 'Rellena la hoja', 'Abre un correo: la app detecta localizadores, horarios, hoteles y direcciones. Elige qué se copia a la hoja de ruta. Tus correos nunca se guardan.');
  }

  // 9. Oficina y equipo
  if (oficina) {
    p = cap('oficina', 'Oficina y equipo', 'Compañeros, roles e imagen de la oficina' + (state.esSuper ? ', y solicitudes' : ''));
    if (state.esSuper) p('/oficina', '#solicitudes', 'Solicitudes de oficina', 'Cuando alguien sin acceso pide una oficina, aparece aquí con su nota. «Aprobar» la crea y la nombra responsable; «Rechazar» le deja un motivo.');
    p('/oficina', '#staff', 'El equipo', 'Las personas de la oficina y su rol. ' + (resp ? 'Como responsable puedes cambiar sus roles y quitarlas.' : 'Solo el responsable cambia los roles.'));
    if (resp) p('/oficina', '#f-staff', 'Añadir un compañero', 'Escribe su correo de Google, su nombre y su rol. Desde ese momento puede entrar y ver la oficina.');
    if (resp) p('/oficina', '#marca-of', 'Imagen de la oficina', 'Logo, estética (Gira, Neón, Festival, Clásico, Bosque, Hielo, Directo o Minimal), color y tipografía. Cambia toda la app y las hojas impresas.');
    if (resp) p('/oficina', '#actividad', 'Actividad reciente', 'Queda apuntado quién cambia roles, permisos o enlaces y quién borra bandas, hojas o fichas. Nadie puede editar ni borrar este registro.');
    if (resp) p('/oficina', '#b-copia', 'Copia de seguridad', 'Descarga todos los datos de la oficina en un archivo. Guárdalo en un sitio seguro.');
    if (state.esSuper) p('/usuarios', '#u-lista', 'Usuarios y roles', 'Todas las personas de la app, con sus oficinas y bandas. Como administrador cambias cualquier rol desde aquí.');
    if (edita) p('/finanzas', '#r-calcular', 'Resumen económico', 'Suma las liquidaciones por banda y periodo, con gráfico, y lo exporta a CSV.');
  }

  // 10. Ajustes y seguridad
  p = cap('ajustes', 'Ajustes y seguridad', 'Biometría, tema, instalación y cuenta');
  p('/ajustes', '#seguridad', 'Bloqueo con huella o cara', 'Actívalo en cada dispositivo: la app pide Face ID, Touch ID, huella o Windows Hello al abrirse y tras unos minutos sin usarla. Tu huella no sale del móvil.');
  p('/ajustes', '#privacidad', 'Privacidad y tus datos', 'Qué se guarda, quién lo ve y tus derechos. Puedes descargar tus datos, darte de baja o marcar el dispositivo como compartido para que no se guarde nada en él.');
  p('/ajustes', '#a-tema', 'Claro u oscuro', 'Elige el tema o deja que siga al de tu móvil.');
  p('/ajustes', '#a-salir', 'Cerrar sesión', 'Cierra la sesión y borra los datos guardados en el dispositivo. Úsalo en ordenadores compartidos.');
  p('/eventos', null, '¡Listo!', 'Ya conoces Stage Pilot. Toda la banda, en una mano. Si dudas en algo, pulsa «?».');

  // Mismo orden que el menú: bandas antes que hojas de ruta
  const orden = ['inicio', 'bandas', 'hojas', 'viajes', 'directorio', 'recursos', 'lugares', 'gmail', 'oficina', 'ajustes'];
  return C.filter((c) => c.pasos.length).sort((a, b) => orden.indexOf(a.id) - orden.indexOf(b.id));
}

// ---------- Motor ----------
let activo = null;

function esperar(sel, ms = 2500) {
  return new Promise((res) => {
    if (!sel) return res(null);
    const t0 = Date.now();
    const mirar = () => {
      const el = document.querySelector(sel);
      // Si lo que hay que enseñar está en una sección plegada, se abre
      const fs = el?.closest('.plegado[data-plegable]');
      if (fs && fs !== el) { fs.classList.remove('plegado'); fs.querySelector(':scope > .bloque-tit')?.setAttribute('aria-expanded', 'true'); }
      if (el && el.getClientRects().length) return res(el);
      if (Date.now() - t0 > ms) return res(null);
      setTimeout(mirar, 80);
    };
    mirar();
  });
}

function colocar() {
  if (!activo) return;
  const { raiz, el } = activo;
  const foco = raiz.querySelector('.tour-foco'), tarj = raiz.querySelector('.tour-tarjeta');
  const vw = innerWidth, vh = innerHeight, m = 12;
  const tw = tarj.offsetWidth, th = tarj.offsetHeight;
  if (!el || !el.isConnected) {
    foco.classList.add('sin');
    tarj.style.left = Math.max(m, (vw - tw) / 2) + 'px'; tarj.style.top = Math.max(m, (vh - th) / 2) + 'px';
    return;
  }
  foco.classList.remove('sin');
  const r = el.getBoundingClientRect(), pad = 6;
  // Elementos más altos que la pantalla: se resalta solo la parte visible
  const top0 = Math.max(r.top, 0), bot0 = Math.min(r.bottom, vh);
  Object.assign(foco.style, { left: r.left - pad + 'px', top: top0 - pad + 'px', width: r.width + pad * 2 + 'px', height: Math.max(0, bot0 - top0) + pad * 2 + 'px' });
  let top;
  if (bot0 + pad + th + m <= vh) top = bot0 + pad + 10;
  else if (top0 - pad - th - m >= 0) top = top0 - pad - th - 10;
  else top = Math.max(m, vh - th - m);
  let left = Math.min(Math.max(m, r.left + r.width / 2 - tw / 2), vw - tw - m);
  if (vw >= 900 && r.right < 160) { left = r.right + pad + 14; top = Math.max(m, Math.min(vh - th - m, r.top - 20)); } // menú lateral en escritorio
  tarj.style.top = top + 'px'; tarj.style.left = left + 'px';
}

const rutaActual = () => location.hash.replace(/^#/, '');

async function mostrar(i) {
  if (!activo || !activo.pasos.length) return;
  const L = activo.pasos;
  activo.i = i = Math.max(0, Math.min(i, L.length - 1));
  const paso = L[i];
  if (paso.ruta && rutaActual() !== paso.ruta) location.hash = '#' + paso.ruta;
  const el = await esperar(paso.sel);
  if (!activo || activo.i !== i) return;
  if (el) el.scrollIntoView({ block: el.offsetHeight > innerHeight * 0.6 ? 'start' : 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  activo.el = el;
  const ultimo = i === L.length - 1;
  setHTML(activo.raiz.querySelector('.tour-tarjeta'), h`
    <div class="tour-cab"><span>${activo.capDe[i]} · ${i + 1} de ${L.length}</span><button class="tour-saltar" type="button" data-t="cerrar">Salir de la guía</button></div>
    <div class="tour-cuerpo"><h3 id="tour-tit">${paso.titulo}</h3><p>${paso.texto}</p></div>
    <div class="tour-pie">
      <button class="btn ghost sm" type="button" data-t="capitulos">Capítulos</button>
      <div class="fila-btn sin-margen">${i ? h`<button class="btn ghost sm" type="button" data-t="atras">Atrás</button>` : ''}
        ${ultimo && activo.ofrecerCompleta ? h`<button class="btn ghost sm" type="button" data-t="completa">Guía completa</button>` : ''}
        <button class="btn primary sm" type="button" data-t="${ultimo ? 'fin' : 'sig'}">${ultimo ? 'Terminar' : 'Siguiente'}</button></div>
    </div>
    <div class="tour-barra" aria-hidden="true"><i style="width:${Math.round(((i + 1) / L.length) * 100)}%"></i></div>`);
  setTimeout(colocar, 30); setTimeout(colocar, 420);
  activo.raiz.querySelector('[data-t="sig"], [data-t="fin"]').focus({ preventScroll: true });
}

// Índice: elegir capítulo o el recorrido completo
function indice() {
  if (!activo) return;
  activo.el = null; activo.pasos = [];
  activo.raiz.querySelector('.tour-foco').classList.add('sin');
  const C = activo.caps;
  const total = C.reduce((s, c) => s + c.pasos.length, 0);
  setHTML(activo.raiz.querySelector('.tour-tarjeta'), h`
    <div class="tour-cab"><span>Guía de Stage Pilot</span><button class="tour-saltar" type="button" data-t="cerrar">Cerrar</button></div>
    <div class="tour-cuerpo"><h3 id="tour-tit">¿Qué quieres ver?</h3>
      <button class="tour-cap destacado" type="button" data-cap="*"><strong>Recorrido completo</strong><small>Toda la app, ${total} pasos</small></button>
      <div class="tour-caps">${C.map((c, k) => h`<button class="tour-cap" type="button" data-cap="${k}"><strong>${k + 1}. ${c.titulo}</strong><small>${c.desc} · ${c.pasos.length} pasos</small></button>`)}</div>
    </div>`);
  setTimeout(colocar, 30);
  activo.raiz.querySelector('[data-cap="*"]').focus({ preventScroll: true });
}

function cargar(caps, ofrecerCompleta = false) {
  activo.pasos = caps.flatMap((c) => c.pasos);
  activo.capDe = caps.flatMap((c) => c.pasos.map(() => c.titulo));
  activo.ofrecerCompleta = ofrecerCompleta;
  mostrar(0);
}

export function cerrarTour(completada = true) {
  if (!activo) return;
  removeEventListener('resize', colocar); removeEventListener('scroll', colocar, true); removeEventListener('keydown', teclas);
  activo.raiz.remove(); activo = null;
  if (completada) store.set(clave(), true);
}
function teclas(e) {
  if (!activo) return;
  if (e.key === 'Escape') cerrarTour();
  else if (e.key === 'ArrowRight' && activo.pasos.length) mostrar(activo.i + 1);
  else if (e.key === 'ArrowLeft' && activo.pasos.length) mostrar(activo.i - 1);
}

// manual = abierta con «?» o desde Más (muestra el índice de capítulos).
// La primera vez arranca sola con «Primeros pasos» y al final ofrece la guía completa.
export function iniciarTour(manual = false, capitulo = null) {
  if (activo) return;
  if (!manual && !tourPendiente()) return;
  document.querySelector('.modal-wrap')?.remove();
  const raiz = document.createElement('div');
  raiz.id = 'tour';
  raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-modal', 'false'); raiz.setAttribute('aria-labelledby', 'tour-tit');
  setHTML(raiz, h`<div class="tour-foco sin"></div><div class="tour-tarjeta" aria-live="polite"></div>`);
  document.body.appendChild(raiz);
  activo = { raiz, caps: capitulos(), pasos: [], capDe: [], i: 0, el: null };
  raiz.addEventListener('click', (e) => {
    const c = e.target.closest('[data-cap]');
    if (c) { cargar(c.dataset.cap === '*' ? activo.caps : [activo.caps[+c.dataset.cap]]); return; }
    const b = e.target.closest('[data-t]'); if (!b) return;
    const t = b.dataset.t;
    if (t === 'sig') mostrar(activo.i + 1);
    else if (t === 'atras') mostrar(activo.i - 1);
    else if (t === 'capitulos') indice();
    else if (t === 'completa') cargar(activo.caps.slice(1));
    else if (t === 'fin') { cerrarTour(); location.hash = '#/eventos'; }
    else if (t === 'cerrar') cerrarTour();
  });
  addEventListener('resize', colocar); addEventListener('scroll', colocar, true); addEventListener('keydown', teclas);
  if (capitulo) { const c = activo.caps.find((x) => x.id === capitulo); if (c) return cargar([c]); }
  if (manual) indice(); else cargar([activo.caps[0]], true);
}
