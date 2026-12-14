// Formulario del promotor: catálogo de datos de la hoja de ruta que se le pueden ENSEÑAR o PEDIR.
// Sin nada de dinero: caché, precios de entradas, comisiones, dietas y precio del hotel no están aquí a propósito.
// Lo usan la oficina (js/views/formulario.js) y la página pública del promotor (js/promotor.js), así que no importa db.js.

// t: text | area | num | hora | sino | lista ; cols para las listas
export const CAMPOS_FORM = [
  { k: 'venue.nombre', g: 'Recinto', l: 'Nombre del recinto' },
  { k: 'venue.direccion', g: 'Recinto', l: 'Dirección' },
  { k: 'venue.descarga', g: 'Recinto', l: 'Dirección de carga y descarga' },
  { k: 'venue.carga', g: 'Recinto', l: 'Carga y descarga: horario e indicaciones', t: 'area' },
  { k: 'venue.personalCarga', g: 'Recinto', l: 'Personal de carga' },
  { k: 'venue.parking', g: 'Recinto', l: 'Parking para vehículos', t: 'area' },
  { k: 'venue.aforo', g: 'Recinto', l: 'Aforo', t: 'num' },
  { k: 'venue.cubierto', g: 'Recinto', l: '¿Escenario cubierto?', t: 'sino' },
  { k: 'venue.boca', g: 'Recinto', l: 'Boca del escenario (m)', t: 'num' },
  { k: 'venue.fondo', g: 'Recinto', l: 'Fondo del escenario (m)', t: 'num' },
  { k: 'venue.altura', g: 'Recinto', l: 'Altura del escenario (m)', t: 'num' },
  { k: 'venue.telon', g: 'Recinto', l: 'Telón' },
  { k: 'venue.controlAccesos', g: 'Recinto', l: 'Control de accesos' },
  { k: 'venue.wifi', g: 'Recinto', l: 'Wifi (red y clave)' },
  { k: 'venue.contacto', g: 'Recinto', l: 'Contacto en el recinto el día del show' },
  { k: 'venue.corriente', g: 'Técnica', l: 'Corriente disponible' },
  { k: 'venue.limiteDb', g: 'Técnica', l: 'Límite de sonido' },
  { k: 'venue.foh', g: 'Técnica', l: 'Posición del control (FOH)' },
  { k: 'venue.mesaSonido', g: 'Técnica', l: 'Mesa de sonido' },
  { k: 'venue.mesaLuces', g: 'Técnica', l: 'Mesa de luces' },
  { k: 'venue.sonido', g: 'Técnica', l: 'Equipo de sonido', t: 'area' },
  { k: 'venue.luces', g: 'Técnica', l: 'Luces y vídeo', t: 'area' },
  { k: 'venue.efectos', g: 'Técnica', l: 'Efectos' },
  { k: 'venue.seguridad', g: 'Técnica', l: 'Seguridad en escenario' },
  { k: 'backline', g: 'Técnica', l: 'Backline que pone la organización', t: 'area' },
  { k: 'horario', g: 'Horario', l: 'Horario del día', t: 'lista', cols: [['hora', 'Hora', 'hora'], ['actividad', 'Actividad'], ['fin', 'Hasta', 'hora']] },
  { k: 'promotor.nombre', g: 'Promotor', l: 'Nombre del promotor' },
  { k: 'promotor.telefono', g: 'Promotor', l: 'Teléfono' },
  { k: 'promotor.email', g: 'Promotor', l: 'Email' },
  { k: 'hotel.nombre', g: 'Hotel', l: 'Hotel' },
  { k: 'hotel.direccion', g: 'Hotel', l: 'Dirección del hotel' },
  { k: 'hotel.telefono', g: 'Hotel', l: 'Teléfono del hotel' },
  { k: 'hotel.checkin', g: 'Hotel', l: 'Check-in', t: 'hora' },
  { k: 'hotel.checkout', g: 'Hotel', l: 'Check-out', t: 'hora' },
  { k: 'hotel.reserva', g: 'Hotel', l: 'Reserva a nombre de' },
  { k: 'hotel.localizador', g: 'Hotel', l: 'Localizador' },
  { k: 'hotel.parking', g: 'Hotel', l: 'Parking del hotel' },
  { k: 'hosp.camerino', g: 'Hospitality', l: 'Camerino' },
  { k: 'hosp.cena', g: 'Hospitality', l: 'Cena (sitio y hora)' },
  { k: 'hosp.bebida', g: 'Hospitality', l: 'Bebida' },
  { k: 'hosp.duchas', g: 'Hospitality', l: 'Duchas y toallas' },
  { k: 'catering', g: 'Hospitality', l: 'Catering', t: 'area' },
  { k: 'entradas.invitaciones', g: 'Entradas', l: 'Invitaciones para la banda' },
  { k: 'entradas.acreditaciones', g: 'Entradas', l: 'Acreditaciones' },
  { k: 'merchDet.puesto', g: 'Merchandising', l: 'Puesto de merchandising (sitio, mesa, luz)' },
  { k: 'contactos', g: 'Contactos', l: 'Contactos del día', t: 'lista', cols: [['nombre', 'Nombre'], ['funcion', 'Función'], ['telefono', 'Teléfono'], ['email', 'Email']] },
  { k: 'emergencias.hospital', g: 'Seguridad', l: 'Hospital o urgencias más cercanas' },
  { k: 'emergencias.responsable', g: 'Seguridad', l: 'Responsable de seguridad' },
  { k: 'emergencias.notas', g: 'Seguridad', l: 'Plan de evacuación y avisos', t: 'area' },
  { k: 'prensa', g: 'Prensa', l: 'Prensa y promoción', t: 'area' }
];
export const CAMPO = Object.fromEntries(CAMPOS_FORM.map((c) => [c.k, c]));
export const MODOS = { no: 'No', ver: 'Solo ver', pedir: 'Pedir' };

// Plantilla de serie (la oficina la cambia en Más → Formulario del promotor)
const VER = ['venue.nombre', 'promotor.nombre'];
const NO = ['venue.efectos', 'venue.telon', 'venue.controlAccesos', 'prensa', 'entradas.acreditaciones', 'backline'];
export const PLANTILLA_FORM = {
  campos: Object.fromEntries(CAMPOS_FORM.map((c) => [c.k, NO.includes(c.k) ? 'no' : VER.includes(c.k) ? 'ver' : 'pedir'])),
  pre: ['Rider aceptado por la sala / proveedor', 'Backline confirmado: qué pone cada banda', 'Catering, cena y dietas confirmados', 'Evento publicado y venta abierta'],
  preguntas: [],
  intro: 'Hola. Para preparar la hoja de ruta de este concierto necesitamos estos datos. Rellena lo que sepas; puedes volver al enlace y cambiarlo hasta que lo revisemos. Gracias.',
  asunto: '{banda} · {fecha} · {ciudad} — datos para la hoja de ruta',
  cuerpo: 'Hola{promotor}:\n\nPara preparar la hoja de ruta de {banda} el {fecha} en {ciudad} necesitamos algunos datos. Puedes rellenarlos aquí, sin registrarte:\n\n{enlace}\n\nEl enlace caduca el {caduca}.\n\nGracias,\n{oficina}',
  dias: 30,
  remitente: ''
};
export function plantillaCompleta(p = {}) {
  const base = structuredClone(PLANTILLA_FORM);
  return { ...base, ...p, campos: { ...base.campos, ...(p.campos || {}) },
    pre: Array.isArray(p.pre) ? p.pre : base.pre, preguntas: Array.isArray(p.preguntas) ? p.preguntas : base.preguntas };
}

// Leer y escribir rutas tipo 'venue.nombre'
export const leer = (o, k) => k.split('.').reduce((a, x) => (a == null ? a : a[x]), o);
export function vacio(v) { return v == null || v === '' || (Array.isArray(v) && !v.filter((f) => Object.values(f || {}).some((x) => String(x || '').trim())).length); }
export function mismo(a, b) {
  if (vacio(a) && vacio(b)) return true;
  if (Array.isArray(a) || Array.isArray(b)) return JSON.stringify(a || []) === JSON.stringify(b || []);
  return String(a ?? '').trim() === String(b ?? '').trim();
}
// Texto corto de un valor (para el correo y la revisión)
export function textoValor(c, v) {
  if (vacio(v)) return '';
  if (c?.t === 'lista') return (v || []).map((f) => (c.cols || []).map(([k]) => f?.[k]).filter(Boolean).join(' · ')).filter(Boolean).join('\n');
  if (c?.t === 'sino') return v === 'si' ? 'Sí' : v === 'no' ? 'No' : String(v);
  return String(v);
}
// Sustituye {banda}, {fecha}… en el asunto y el cuerpo del correo
export const rellenar = (txt, datos) => String(txt || '').replace(/\{(\w+)\}/g, (m, k) => (k in datos ? datos[k] : m));

// Límites (iguales que en las reglas): textos ≤ 1000, listas ≤ 40 filas
export const MAX_TXT = 1000, MAX_FILAS = 40;
export function limpiarValor(c, v) {
  if (c.t === 'lista') return (Array.isArray(v) ? v : []).slice(0, MAX_FILAS).map((f) => Object.fromEntries((c.cols || []).map(([k]) => [k, String(f?.[k] ?? '').trim().slice(0, 300)])))
    .filter((f) => Object.values(f).some(Boolean));
  if (c.t === 'sino') return ['si', 'no'].includes(v) ? v : '';
  return String(v ?? '').trim().slice(0, MAX_TXT);
}
