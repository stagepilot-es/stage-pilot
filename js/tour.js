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
  // Si aún no hay hojas, bandas, fichas o vehículos, el paso se explica igual (sin señalar) desde la lista
  const con = (dato, fallback) => (ruta, sel, t, texto) => p(dato ? ruta : fallback, dato ? sel : null, t, texto);
  const cap = (id, titulo, desc) => { const c = { id, titulo, desc, pasos: [] }; C.push(c); return (ruta, sel, t, texto) => { c.pasos.push({ ruta, sel, titulo: t, texto }); }; };

  // 1. Primeros pasos
  let p = cap('inicio', 'Primeros pasos', 'Cómo se organiza la app y cómo moverte por ella');
  p('/eventos', null, `Hola${nombre ? ', ' + nombre : ''}`, `${(oficinaActiva()?.nombre || gruposVisibles()[0]?.oficinaNombre) ? 'La app de ' + (oficinaActiva()?.nombre || gruposVisibles()[0]?.oficinaNombre) : 'Esta app'} reúne toda la gira en un solo sitio: hojas de ruta, bandas, viajes, contactos, vehículos y material. Te enseño cómo funciona. Puedes salir cuando quieras y volver a esta guía con el botón «?».`);
  if (oficina) p('/eventos', '#cab-sub', 'La oficina en la que trabajas', state.esSuper || Object.keys(state.oficinas).length > 1
    ? 'Con este selector cambias de oficina. Todo lo que ves (bandas, fechas, directorio, vehículos) es de la oficina elegida. Cada oficina tiene su propia imagen: arriba, en la pestaña y en los colores salen su nombre y su logo.'
    : 'Aquí ves la oficina en la que trabajas. La app lleva su nombre, su logo y sus colores, y todo lo que hay en ella pertenece a esta oficina.');
  p('/eventos', '#cab-usuario', 'Tu rol', oficina
    ? 'Tu rol decide lo que puedes hacer. El responsable gestiona todo y decide qué ve y qué edita cada persona; el editor de oficina, por defecto, ve y edita todo salvo lo que el responsable le quite.'
    : 'Eres integrante de una banda: ves sus fechas. Si el responsable de la oficina te da permiso en un apartado, también podrás editarlo.');
  p('/eventos', '.nav', 'El menú', oficina
    ? 'Abajo en el móvil, a la izquierda en el ordenador: bandas, hojas de ruta, viajes, directorio, lugares y «Más».'
    : 'Abajo en el móvil, a la izquierda en el ordenador: tu banda, hojas de ruta, viajes, lugares y «Más».');
  p('/eventos', null, 'Bloques plegados', 'Todas las pantallas están ordenadas en bloques que salen plegados. Toca el título de un bloque para abrirlo y otra vez para cerrarlo. Así ves solo lo que necesitas.');
  p('/eventos', null, 'Sin cobertura también funciona', 'Lo que ya has abierto se queda guardado en el dispositivo. Si guardas algo sin señal, se envía solo cuando vuelve la conexión. Cuando hay una versión nueva de la app, sale el aviso «Hay una versión nueva»: tócalo para actualizar.');
  p('/eventos', '#cab-ayuda', 'La ayuda, siempre a mano', 'Pulsa «?» cuando quieras para repetir esta guía o elegir un capítulo concreto. El botón del bocadillo, a su lado, abre «Pregunta»: un chat donde escribes, por ejemplo, «¿a qué hora es el concierto mañana?» y te contesta con el dato y un enlace a la hoja.');
  p('/mas', '.menu-lista', 'Más opciones', oficina
    ? 'Aquí están la oficina y su equipo, vehículos y material, el resumen económico, autocompletar viajes y billetes, los ajustes, esta guía y el cierre de sesión.'
    : 'Aquí están los ajustes, esta guía y el cierre de sesión.');

  // 2. Hojas de ruta
  p = cap('hojas', 'Hojas de ruta', 'Ver, crear y compartir cada fecha de la gira');
  p('/eventos', '.nav a[data-nav="eventos"]', 'Todas las fechas', 'Cada concierto, festival, día de viaje, ensayo o día libre es una hoja de ruta. Aquí ves las próximas, ordenadas por fecha.');
  p('/eventos', '#f-vista', 'Lista o calendario', '«Lista» enseña las próximas fechas una debajo de otra. «Calendario» enseña el mes entero; pulsa un día para ver su hoja.');
  p('/eventos', '.filtros', 'Buscar y filtrar', 'Busca por ciudad, sala o banda y filtra por tipo, estado (confirmado, provisional, cancelado) o banda. «Ver pasados» enseña también las fechas que ya pasaron.');
  p('/eventos', ev ? '.tarjeta' : null, 'Cada tarjeta', 'Fecha, tipo, estado, título, sala y la etiqueta de color de la banda. «Nueva» o «Actualizada» avisan de los cambios desde tu última visita. Las oficinas ven también el avance de la preproducción.');
  if (edita) p('/eventos', '.titulo-fila a[href="#/evento/nuevo"]', 'Crear una hoja de ruta', 'Pulsa «Nuevo» para crear una fecha. Te enseño el formulario en un momento.');
  {
    const pE = con(ev, '/eventos');
    pE(`/evento/${ev?.id}`, '.ficha-cab', 'La hoja de ruta', 'Arriba están la fecha, el tipo, el estado y la cuenta atrás. Si la fecha es dentro de 15 días o menos, también la previsión del tiempo en la sala.');
    pE(`/evento/${ev?.id}`, '.acciones:has([data-acc="compartir"])', 'Compartir, imprimir y calendario', '«Compartir» manda la hoja como texto (WhatsApp, correo). «PDF / Imprimir» la deja lista para imprimir. «Calendario» la añade a tu móvil. Con permiso, también puedes editar, duplicar o borrar.');
    if (ev ? puedeEditar(state.grupos[ev.grupoId]) : edita) pE(`/evento/${ev?.id}`, '[data-acc="duplicar"]', 'Editar, duplicar y borrar', '«Editar» abre el formulario. «Duplicar» crea una hoja nueva con los mismos datos para cambiar la fecha o la banda (útil en festivales y giras con días parecidos). «Borrar» la elimina tras pedirte confirmación.');
    pE(`/evento/${ev?.id}?tab=hoja`, '#panel-hoja', 'La hoja de ruta, por bloques', 'Recinto, técnica del recinto, show y setlist, horario, cartel, viajes, hotel, entradas, hospitality, merch, invitados, contactos, prensa, seguridad y emergencias, documentos y notas. Toca cada título para abrirlo.');
    pE(`/evento/${ev?.id}?tab=hoja`, null, 'Ventas de merch', 'Si la banda tiene merch, la hoja de ruta tiene el bloque «Ventas de merch». Con «Apuntar ventas» pones cuántas unidades de cada talla se han vendido esa noche y se descuentan solas del stock. Si te equivocas, corriges la cantidad y solo se ajusta la diferencia.');
    pE(`/evento/${ev?.id}?tab=hoja`, ev?.horario?.length ? '.c-horario' : null, 'El horario del día', 'Como un setlist: horas grandes y el show resaltado con la cinta. Arriba de la lista sale la próxima actividad del día.');
    if (oficina || ev?.vehiculos?.length || ev?.material?.length) pE(`/evento/${ev?.id}?tab=hoja`, ev?.vehiculos?.length || ev?.material?.length ? '#rec-hoja' : null, 'Vehículos y lista de carga', 'Qué vehículos van y qué material se carga, agrupado por flight case. Marca lo que ya va en la furgoneta; se recuerda en tu dispositivo.');
    if (oficina) pE(`/evento/${ev?.id}?tab=pre`, '#preproduccion', 'Preproducción (solo la oficina)', 'La primera pestaña del evento, antes de la hoja de ruta: todo lo que hay que cerrar por fases (contratación, técnica, logística, hospitality, promoción y cierre). Cada tarea tiene responsable, fecha límite (en rojo si se pasa) y notas. Crea el checklist completo con un toque y añade las tuyas. El avance se ve en la lista de hojas.');
    if (oficina && edita) pE(`/evento/${ev?.id}?tab=hoja`, '#finanzas', 'Finanzas y liquidación (solo la oficina)', 'Caché, entradas, precio, porcentaje de taquilla, merchandising y gastos. La liquidación calcula sola lo que cobra la banda. Los músicos nunca ven esta parte.');
  }
  if (edita) {
    p('/evento/nuevo', '#f-ev fieldset', 'El formulario por bloques', 'Cada bloque sale plegado: toca su título para abrirlo. El tick verde dice que el bloque está completo y el amarillo que falta algo. Es solo informativo: puedes guardar igualmente. Si un bloque ya está bien aunque no lo rellenes entero, toca el tick para marcarlo a mano como completo (sale con un aro); vuelve a tocarlo para que lo calcule la app.');
    p('/evento/nuevo', '#autorrelleno', 'Pegar texto y autorrellenar', 'Pega un correo, un WhatsApp o un PDF copiado de la sala y pulsa «Analizar»: la app reconoce horarios, direcciones, contactos, hotel, corriente, límite de sonido… Elige qué se copia. Aprende las palabras de cada oficina.');
    p('/evento/nuevo', '#f-ev fieldset:has([name="grupoId"])', 'General', 'La banda y la fecha son lo único obligatorio. El título se pone solo si lo dejas vacío. Tipo de día (concierto, festival, viaje, ensayo, día libre…) y estado (confirmado, provisional, cancelado). Solo esa banda y su oficina verán la hoja.');
    p('/evento/nuevo', '[data-dir="venue"]', 'Recinto en un toque', '«Elegir del directorio» copia la sala o el festival guardado: dirección, aforo, contacto y carga. «Localizar» la sitúa en el mapa. Apunta también descarga, parking, wifi, acceso al escenario y medidas (boca, fondo, altura, clearance).');
    p('/evento/nuevo', '#f-ev fieldset:has([name="venue.corriente"])', 'Técnica del recinto', 'Corriente disponible, límite de sonido, posición del FOH, equipo de sonido y de luces/vídeo que pone el recinto, efectos permitidos (humo, pirotecnia, confeti), seguridad, enlace a su ficha técnica y el contra rider de la sala o del festival en PDF.');
    p('/evento/nuevo', '#f-ev fieldset:has([name="promotor.nombre"])', 'Promotor', 'Quién organiza: nombre, teléfono y correo. En la ficha se llama o se escribe con un toque.');
    p('/evento/nuevo', '#b-plantilla', 'Horario con plantilla', 'Rellena el horario típico de un concierto (carga, prueba, cena, puertas, show, curfew) y ajusta las horas. Con la hora de fin se calcula la duración.');
    p('/evento/nuevo', '#f-ev fieldset:has([name="show.duracion"])', 'Show y setlist', 'Duración del set, intro, bases o click, y el setlist (una canción por línea). En la ficha y en el PDF sale numerado.');
    p('/evento/nuevo', '#f-ev fieldset:has([name="cartelNotas"])', 'Cartel, técnicos y backline', 'Una fila por banda del cartel: citación, prueba, concierto, quién lleva cada mesa (banda o local), backline compartido y tarimas.');
    p('/evento/nuevo', '#f-ev fieldset:has([data-lista="viajes"])', 'Viajes', 'Cada tramo: furgoneta, avión, tren, bus… con horas, número de vuelo, localizador, pasajeros y kilómetros. Se pueden añadir desde «Viajes» o con «Autocompletar viajes y billetes» (billetes en PDF o Gmail).');
    p('/evento/nuevo', '[data-dir="hotel"]', 'Hotel y habitaciones', 'Elige el hotel del directorio y apunta localizador, check-in, check-out, desayuno, parking y trayecto al recinto. «Copiar rooming de la banda» rellena las habitaciones con el rooming fijo de la banda.');
    p('/evento/nuevo', '#f-ev fieldset:has([name="entradas.anticipada"])', 'Entradas y acreditaciones', 'Precios, puntos de venta, reporte de venta e instrucciones de invitaciones y acreditaciones. Lo ve la banda.');
    p('/evento/nuevo', '#f-ev fieldset:has([name="hosp.camerino"])', 'Hospitality', 'Camerino, cena, bebida, duchas y toallas, y dietas si no hay cena.');
    p('/evento/nuevo', '#f-rider', 'Producción y merch', 'El rider de la banda para esta fecha, catering, backline y merchandising: quién vende, comisión de la sala y cómo es el puesto.');
    p('/evento/nuevo', '#rec-form', 'Vehículos y material de la fecha', 'Marca qué vehículos van y qué material se lleva, con cantidades. Si algo choca con otra fecha del mismo día, te avisa.');
    p('/evento/nuevo', '#f-ev fieldset:has([data-lista="invitados"])', 'Invitados', 'Nombre, plazas, tipo de pase (invitación, acreditación, backstage, prensa, foto, +1) y quién lo pide.');
    p('/evento/nuevo', '#f-ev fieldset:has([data-lista="contactos"])', 'Contactos, lugares y documentos', 'Las personas del día con su teléfono, los sitios guardados desde «Lugares» y enlaces a contratos, planos o setlists en Drive o Dropbox.');
    p('/evento/nuevo', '#f-ev fieldset:has([name="prensa"])', 'Prensa y promoción', 'Entrevistas, meet & greet, firmas o sesiones de fotos, con su hora.');
    p('/evento/nuevo', '#f-ev fieldset:has([name="emergencias.hospital"])', 'Seguridad y emergencias', 'Hospital más cercano, responsable de seguridad y plan de evacuación. La ficha enseña siempre el 112 y un botón para buscar urgencias cerca del recinto.');
    if (oficina) p('/evento/nuevo', '#f-ev fieldset.privado', 'Finanzas (solo la oficina)', 'Caché, condiciones, entradas, porcentaje, merch, gastos y notas privadas. La banda no lo ve salvo lo que el responsable decida compartir.');
    p('/evento/nuevo', '.barra-guardar', 'Guardar', 'Se guarda aunque falten datos: un aviso te dice qué bloques quedan en amarillo. Los miembros de la banda la ven al momento con la etiqueta «Nueva». Sin cobertura se guarda en el dispositivo y se envía al volver la señal.');
  }

  if (oficina) {
    p = cap('pre', 'Preproducción', 'La lista de tareas de cada fecha, por fases (solo la oficina)');
    const pP = con(ev, '/eventos');
    pP(`/evento/${ev?.id}?tab=pre`, '#t-pre', 'La pestaña de preproducción', 'Cada fecha tiene su lista de tareas para cerrarla bien: contratación, técnica, logística y viaje, hospitality, promoción y venta, y día del show y cierre. La banda no la ve.');
    pP(`/evento/${ev?.id}?tab=pre`, '#pre-plantilla', 'Empezar con una plantilla', 'Carga las tareas típicas de una fecha y adáptalas. Abajo puedes añadir las tuyas en la fase que quieras.');
    pP(`/evento/${ev?.id}?tab=pre`, '.pre-fase', 'Cada tarea', 'Márcala como hecha, ponle responsable, fecha límite y notas. Las vencidas se marcan y, si activas las notificaciones, te avisa de las que vencen hoy o mañana.');
    pP(`/evento/${ev?.id}?tab=pre`, '.pre-total', 'El avance', 'El porcentaje de tareas hechas se ve aquí y en la tarjeta de la fecha, en la lista de hojas de ruta.');
  }

  // 3. Bandas
  p = cap('bandas', oficina ? 'Bandas' : 'Tu banda', oficina ? 'Crear bandas, su imagen, invitar a los músicos y sus roles' : 'La ficha de tu banda');
  p('/grupos', '.nav a[data-nav="grupos"]', oficina ? 'Las bandas de la oficina' : 'Tu banda', oficina ? 'Cada banda tiene su ficha, sus fechas, su enlace de invitación y su propia imagen.' : 'Aquí está tu banda, con su logo y sus próximas fechas.');
  if (edita) p('/grupos', '.titulo-fila a[href="#/grupo/nuevo"]', 'Nueva banda', 'Crea una banda con su nombre, estilo, color, componentes, rider, hospitality y documentos.');
  {
    const pG = con(g, '/grupos');
    pG(`/grupo/${g?.id}`, '.ficha-cab', 'La ficha de la banda', 'Portada, logo, estilo y oficina. Debajo: próximas fechas con los kilómetros de la gira, componentes con teléfono y dieta, rider y documentos.');
    pG(`/grupo/${g?.id}`, '#b-tourbook', 'Tour book y calendario', '«Tour book» imprime todas las próximas fechas, una por página, con portada. «Fechas al calendario» las mete todas en el calendario del móvil.');
    if (oficina && edita) {
      pG(`/grupo/${g?.id}`, '#invitacion', 'El enlace secreto de la banda', 'Mándalo solo a sus miembros. Cada uno entra con su Google y queda como lector de esta banda, sin ver otras bandas ni las finanzas. El enlace caduca (7, 30 o 90 días) y «Cambiar enlace» anula el anterior.');
      pG(`/grupo/${g?.id}`, '#miembros', 'Miembros y roles', 'Aquí ves quién se ha unido. En «Qué ve y qué edita» (solo el responsable de la oficina) marcas, apartado por apartado, qué ve y qué puede editar cada persona; o quítale el acceso.');
      pG(`/grupo/${g?.id}`, '#permisos-banda', 'Qué datos económicos ve la banda', 'Por defecto la banda no ve nada de dinero. El responsable marca lo que quiere enseñar en sus hojas: caché, entradas vendidas, precio, porcentaje, taquilla, merchandising, gastos o resultado.');
    }
    pG(`/grupo/${g?.id}`, '#merch-banda', 'Merchandising', 'El resumen del merch de la banda: productos, unidades en stock y avisos de stock bajo. «Abrir merchandising» lleva al inventario completo.');
    pG(`/grupo/${g?.id}/merch`, '.titulo-fila', 'El inventario de merch', 'Cada producto con su foto, precio y stock por talla o variante, por categorías (camisetas, sudaderas, vinilos, CD…). Las tallas con poco stock se marcan en amarillo. Arriba, las unidades y el valor del stock' + (oficina ? ' y, solo para la oficina y los editores, el coste y el margen' : '') + '. «⋯» lo exporta a CSV.');
    if (g ? puedeEditar(g) : edita) pG(`/grupo/${g?.id}/editar`, '#f-gr fieldset:has([data-lista="rooming"])', 'Rooming de la banda', 'Quién duerme con quién normalmente: individual, doble, twin o triple, con notas. En cada hoja de ruta, «Copiar rooming de la banda» lo pasa al hotel con un toque.');
    if (oficina || (g && puedeEditar(g))) pG(`/grupo/${g?.id}`, '#dni-banda', 'DNI de los miembros', 'Número, caducidad y foto de las dos caras del DNI, NIE o pasaporte de cada persona. Solo lo ven la oficina y quien edita la banda; los miembros de la banda no. Toca una miniatura para verla en grande.');
    if (g ? puedeEditar(g) : edita) pG(`/grupo/${g?.id}/editar`, '#em-gr', 'Imagen corporativa de la banda', 'Sube su logo y su portada (por ejemplo, el cartel de la gira) y elige su estética y color. Sus miembros verán la app con esta imagen.');
  }

  // Riders y stage plot
  p = cap('riders', 'Riders y stage plot', 'El rider técnico y de hospitality de cada banda, con canales, plano de escenario y PDF');
  p('/riders', '#rep-riders', 'Todos los riders', 'Cada banda puede tener varios riders (gira grande, acústico, festival…). Desde aquí los abres, los imprimes o creas uno nuevo. En cada hoja de ruta eliges el rider de esa fecha.');
  if (edita || (g && puedeEditar(g))) {
    const pR = con(g, '/riders');
    pR(`/rider/${g?.id}/nuevo`, '#r-nombre', 'El formulario del rider', 'Nombre y versión, introducción, y los tiempos de montaje, prueba y show. Todos los bloques salen plegados, como en el resto de la app.');
    pR(`/rider/${g?.id}/nuevo`, '.r-fam-ed[data-fam="sonido"]', 'Familias del rider', 'Primero van los contactos y los horarios (montaje, prueba y show). Después, cinco familias: sonido (con la lista de canales y el stage plot), luces, vídeo, hospitality y general. Dentro de cada una, sus apartados: cámbiales el nombre, pásalos a otra familia con su selector o añade los tuyos con «+ Añadir apartado». En «Datos del rider» eliges también el tipo de letra del rider.');
    pR(`/rider/${g?.id}/nuevo`, '#r-canales', 'Lista de canales', 'Canal, instrumento, micro, posición, soporte y notas. Puedes pegarla desde Excel. Hasta 32 canales caben en una hoja al imprimir.');
    pR(`/rider/${g?.id}/nuevo`, '#r-plot-abrir', 'Stage plot a pantalla completa', 'Dibuja el escenario con 117 elementos (batería, amplis, micros, monitores, tarimas, luces, personas…). Gira, cambia el tamaño, colorea y etiqueta cada pieza (la etiqueta gira con ella), elige el color del escenario y el número de cada elemento en la leyenda, usa plantillas y descárgalo en PNG o SVG. Funciona con el dedo y con el ratón.');
    pR(`/rider/${g?.id}/nuevo`, '#f-rider fieldset:has(#r-orden)', 'Orden de los apartados', 'Elige en qué orden salen los apartados dentro de cada familia, con las flechas. Así salen en el rider y al imprimirlo.');
    pR(`/rider/${g?.id}/nuevo`, '#r-adj', 'Plano de luces y otros adjuntos', 'Sube el plano de iluminación, el plano de escenario, el patch o cualquier documento en imagen o PDF. Salen dentro del rider impreso.');
    pR(`/rider/${g?.id}/nuevo`, '#r-pdf', 'Rider en PDF', 'Si ya tienes el rider en PDF, súbelo y quedará junto al de la app.');
    pR(`/rider/${g?.id}/nuevo`, null, 'Enlace para el técnico de la sala', 'En la ficha de cada rider, «Crear enlace para el técnico» genera un enlace que se abre sin cuenta, como en la app y solo para leer, con la imagen de tu oficina. Se actualiza solo cada vez que guardas el rider y lo puedes desactivar o cambiar por uno nuevo.');
  }

  // 4. Directorio
  if (oficina) {
    p = cap('directorio', 'Directorio', 'Hoteles, salas, festivales, locales de ensayo y restaurantes');
    p('/directorio', '.nav a[data-nav="directorio"]', 'Tu agenda de lugares', 'Cada ficha guarda dirección, contacto, aforo, precio, valoración, etiquetas y notas con fecha y autor.');
    p('/directorio', '#d-cats', 'Por categoría', 'Filtra por salas, festivales, hoteles, locales de ensayo o restaurantes. El buscador también mira dentro de las notas.');
    if (edita) p('/directorio', '.titulo-fila a.btn.primary', 'Nueva ficha', 'Crea una ficha con categoría, dirección, contacto, aforo, precio, valoración de 1 a 5 estrellas y etiquetas.');
    p('/directorio', '.menu-acc', 'Más opciones (⋯)', (edita ? '«Importar de Google Maps» trae tus listas guardadas (Takeout: CSV o GeoJSON), mapas en KML o una lista de enlaces, y detecta duplicados. ' : '') + '«Exportar CSV» descarga el directorio para Excel.');
    con(dir, '/directorio')(`/directorio/${dir?.id}`, '.ficha-cab', 'Una ficha', 'Desde aquí abres el lugar en Google Maps, creas una hoja de ruta con él y añades notas. Las notas guardan quién las escribió y cuándo.');
  }

  // 4b. Preproducción y formulario del promotor (responsable y editores)
  if (edita) {
    p = cap('preproduccion', 'Preproducción', 'Todas las fechas por cerrar y el formulario que rellena el promotor');
    p('/preproduccion', '#pp-filtro', 'La pestaña Preproducción', 'Ocupa el sitio de «Lugares» (que pasa a Más) y solo la ven el responsable y los editores. Cada fecha con su checklist, el contacto del promotor y en qué punto está su formulario. «Por revisar» junta las respuestas nuevas.');
    p('/formulario-promotor', '#f-plantilla', 'Formulario del promotor', 'La plantilla de la oficina, igual para todos los eventos: en cada dato de la hoja eliges «No», «Solo ver» o «Pedir»; qué tareas de la preproducción se le preguntan; preguntas propias y el texto del correo. Nunca se incluye nada de dinero.');
    con(ev, '/preproduccion')(`/evento/${ev?.id}?tab=pre`, '#pre-form', 'Pedir los datos', 'En cada fecha escribes el correo del promotor y pulsas «Crear enlace y enviar por Gmail»: sale desde tu Gmail y queda un hilo. El promotor rellena sin registrarse; cuando contesta te avisa, ves lo que propone al lado de lo que hay, marcas lo que quieres y se pasa a la hoja y a la preproducción. Puedes mandarle la copia de lo que rellenó en el mismo hilo.');
  }

  // 5. Vehículos y material
  if (oficina) {
    p = cap('recursos', 'Vehículos y material', 'Dos bases de datos: de la oficina y de cada banda');
    p('/vehiculos', '.r-intro', 'Vehículos', 'Furgonetas, coches, camiones y remolques. Tiene su propia entrada en «Más», y «Material» la suya. Cada ficha es de la oficina (la usan todas sus bandas) o de uso exclusivo de una banda: esa solo la ven la banda y la oficina. Los botones de arriba filtran por dueño.');
    p('/vehiculos', '.avisos-rec', 'Avisos de ITV y seguro', 'Si la ITV, el seguro o la revisión caducan en menos de 30 días (o ya caducaron), se avisa aquí y en la ficha.');
    if (edita) p('/vehiculos', '.titulo-fila a.btn.primary', 'Añadir un vehículo', 'Primero eliges de quién es: la oficina o «Solo» una banda. Después matrícula, plazas, carga, consumo, combustible, si es propio o de alquiler y las fechas de ITV, seguro y revisión.');
    con(veh, '/vehiculos')(`/recurso/vehiculos/${veh?.id}`, '.rejilla', 'La ficha del vehículo', 'Datos, de quién es, documentación y en qué fechas está asignado. «Calcular un viaje» abre la calculadora con su consumo y sus plazas.');
    p('/material', '.r-intro', 'El inventario de material', 'Igual que los vehículos: de la oficina o exclusivo de una banda. Cada ficha guarda marca, modelo, número de serie, cantidad, flight case, peso, valor, ubicación y estado. Arriba ves el valor total. En la hoja de ruta solo se puede elegir lo de la oficina y lo de esa banda.');
    p('/material', '#r-csv', 'Exportar', 'Descarga vehículos o material en CSV para Excel, el seguro o un carnet ATA. Incluye una columna con el dueño.');
  }

  // 6. Viajes
  p = cap('viajes', 'Viajes', 'Kilómetros, tiempo y coste de cada desplazamiento');
  p('/viajes', '#puntos', 'Origen, paradas y destino', 'Escribe ciudades o direcciones. Al salir del campo, la app comprueba que el sitio existe y lo confirma en verde con su nombre completo; si no lo encuentra, avisa en amarillo. Puedes añadir paradas, invertir la ruta o usar el recinto de una hoja de ruta.');
  p('/viajes', '#v-factor', 'Vehículo y costes', oficina ? 'Elige un vehículo de la oficina y se rellenan su consumo y sus plazas. Añade el precio del combustible, los peajes, las dietas y las personas para ver el coste por persona.' : 'Elige el tipo de vehículo, el consumo, el combustible, los peajes y las personas para ver el coste por persona.');
  p('/viajes', '#b-calcular', 'Calcular', 'Calcula la distancia y el tiempo por carretera (más lento con furgoneta o camión). Puedes abrir la ruta en Google Maps' + (edita ? ', guardarla para repetirla o añadirla como tramo a una hoja de ruta.' : '.'));

  if (edita) p('/viajes', '#rutas-g', 'Rutas guardadas', 'Las rutas que repites (local de ensayo → sala, base → aeropuerto…) quedan aquí para cargarlas con un toque.');

  // 7. Lugares
  p = cap('lugares', 'Lugares', 'Qué hay cerca de la sala o del hotel');
  p('/lugares', '#l-ev', 'Cerca de una fecha', 'Elige una hoja de ruta y busca alrededor del recinto o del hotel. También puedes escribir una dirección o usar tu ubicación.');
  p('/lugares', '#l-cats', 'Qué buscar', 'Restaurantes, cafés, farmacias, gasolineras, supermercados, tiendas de música, hospitales… con el radio que quieras.');
  p('/lugares', '#l-fuente', 'Google Maps u OpenStreetMap', 'Por defecto busca en Google Maps, gratis y sin clave, con valoraciones, horarios y fotos. OpenStreetMap da una lista con distancias.');
  p('/lugares', '#l-cats', 'Parkings para tu vehículo', 'Al elegir «Parkings», indica las medidas y el peso del vehículo: la app avisa de los que tienen altura, anchura o peso máximo que no os valen.');
  p('/lugares', '#b-buscar', 'Resultados', 'Cada resultado abre Google Maps para ir hasta allí' + (edita ? ' y se puede guardar en la hoja de ruta.' : '.'));

  // 8. Gmail
  if (puedeEditarAlgo()) {
    p = cap('gmail', 'Autocompletar viajes y billetes', 'Rellenar hojas de ruta con billetes en PDF y correos de reservas');
    p('/gmail', '#b-pdf', 'Billetes en PDF', 'Sube billetes de avión, tren o autobús o reservas de hotel en PDF: la app los lee en tu dispositivo y te propone el tramo o el hotel.');
    p('/gmail', '#g-q', 'Busca en tu correo', 'Conecta tu Gmail (solo lectura) y busca confirmaciones de vuelos, trenes, hoteles o contrataciones.');
    p('/gmail', '#g-res', 'Rellena la hoja', 'Abre un correo: la app detecta localizadores, horarios, hoteles y direcciones. Elige qué se copia a la hoja de ruta. Tus correos nunca se guardan.');
  }

  // 9. Oficina y equipo
  if (oficina) {
    p = cap('oficina', 'Oficina y equipo', 'Compañeros, roles e imagen de la oficina' + (state.esSuper ? ', y solicitudes' : ''));
    if (state.esSuper) p('/oficina', '#solicitudes', 'Solicitudes de oficina', 'Cuando alguien sin acceso pide una oficina, aparece aquí con su nota. «Aprobar» la crea y la nombra responsable; «Rechazar» le deja un motivo.');
    p('/oficina', '#staff', 'El equipo', 'Las personas de la oficina y su rol. ' + (resp ? 'Como responsable puedes cambiar sus roles y quitarlas.' : 'Solo el responsable cambia los roles.'));
    if (resp) p('/oficina', '#f-staff', 'Añadir un compañero', 'Escribe su correo de Google, su nombre y su rol. Desde ese momento puede entrar y ver la oficina.');
    if (resp) p('/oficina', '#marca-of', 'Imagen de la oficina', 'Logo, portada (sale en la cabecera grande de Bandas y Hojas de ruta), estética (Gira, Neón, Festival, Clásico, Bosque, Hielo, Directo o Minimal), color y tipografía. Cambia toda la app y las hojas impresas.');
    if (resp) p('/oficina', '#actividad', 'Actividad reciente', 'Queda apuntado quién cambia roles, permisos o enlaces y quién borra bandas, hojas o fichas. Nadie puede editar ni borrar este registro.');
    if (edita) p('/oficina', '#autorrelleno-of', 'Autorrelleno de la oficina', 'Lo que la app aprende al pegar correos (cómo llama cada sala a la carga, a la prueba…) se guarda para toda la oficina. Aquí lo revisas o lo olvidas, y eliges qué correos de Gmail se miran.');
    if (state.esSuper) p('/oficina', '#simulacion', 'Simulación (solo el administrador)', 'Crea oficinas, bandas y fechas ficticias para probar la app sin tocar datos reales. «Banda completa» rellena todos los campos. Se borran con su botón.');
    if (resp) p('/oficina', '#b-copia', 'Copia de seguridad', 'Descarga todos los datos de la oficina en un archivo. Guárdalo en un sitio seguro.');
    if (state.esSuper) p('/usuarios', '#u-lista', 'Usuarios y roles', 'Todas las personas de la app, con sus oficinas y bandas. Como administrador cambias cualquier rol desde aquí.');
    if (edita) p('/finanzas', '#r-calcular', 'Resumen económico', 'Suma las liquidaciones por banda y periodo, con gráfico, y lo exporta a CSV.');
  }

  // 10. Ajustes y seguridad
  p = cap('ajustes', 'Ajustes y seguridad', 'Biometría, tema, instalación y cuenta');
  p('/ajustes', '#notificaciones', 'Notificaciones', 'Actívalas en cada dispositivo y elige qué recibes: hojas nuevas o cambiadas, recordatorio del bolo (la víspera y el mismo día)' + (oficina ? ', tareas de preproducción que vencen, ITV y seguro de los vehículos' : '') + (state.esSuper ? ' y solicitudes de oficina' : '') + '. En iPhone y iPad hay que instalar antes la app en la pantalla de inicio.');
  p('/ajustes', '.caja:has(#a-instalar)', 'Instalar la app', 'Instálala como una app más: en Android y en el ordenador con el botón «Instalar»; en iPhone y iPad, desde Safari con «Compartir» → «Añadir a pantalla de inicio».');
  p('/ajustes', '.caja:has(#a-veh)', 'Valores de los viajes', 'El consumo y el precio del combustible que usa la calculadora de viajes por defecto en este dispositivo.');
  p('/ajustes', '#seguridad', 'Bloqueo con huella o cara', 'Actívalo en cada dispositivo: la app pide Face ID, Touch ID, huella o Windows Hello al abrirse y tras unos minutos sin usarla. Tu huella no sale del móvil.');
  p('/ajustes', '#privacidad', 'Privacidad y tus datos', 'Qué se guarda, quién lo ve y tus derechos. Puedes descargar tus datos, darte de baja o marcar el dispositivo como compartido para que no se guarde nada en él.');
  p('/ajustes', '#a-tema', 'Claro u oscuro', 'Elige el tema o deja que siga al de tu móvil.');
  p('/ajustes', '#a-salir', 'Cerrar sesión', 'Cierra la sesión y borra los datos guardados en el dispositivo. Úsalo en ordenadores compartidos.');
  p('/eventos', null, '¡Listo!', 'Ya conoces Stage Pilot. Toda la banda, en una mano. Si dudas en algo, pulsa «?».');

  // Mismo orden que el menú: bandas antes que hojas de ruta
  const orden = ['inicio', 'bandas', 'hojas', 'pre', 'riders', 'viajes', 'directorio', 'preproduccion', 'recursos', 'lugares', 'gmail', 'oficina', 'ajustes'];
  return C.filter((c) => c.pasos.length).sort((a, b) => orden.indexOf(a.id) - orden.indexOf(b.id));
}

// ---------- Motor ----------
let activo = null;

function esperar(sel, ms = 2500) {
  return new Promise((res) => {
    if (!sel) return res(null);
    const t0 = Date.now();
    const mirar = () => {
      let el = null; try { el = document.querySelector(sel); } catch { return res(null); }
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
  if (paso.ruta && rutaActual() !== paso.ruta) { location.hash = '#' + paso.ruta; await new Promise((r) => setTimeout(r, 180)); } // deja que la pantalla se pinte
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
