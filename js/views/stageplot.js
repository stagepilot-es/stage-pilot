// Stage plot: catálogo de elementos, dibujo en SVG (con estilos en línea para imprimir y exportar a PNG)
// y editor a pantalla completa (paleta con buscador, propiedades, deshacer, zoom, rejilla, plantillas, leyenda).
import { h, raw, setHTML, $, $$, toast, uid, confirmar } from '../util.js';

// ---------- Catálogo ----------
// forma: cómo se dibuja · w/h en metros · c: color · s: texto corto dentro · n: nº de altavoces/piezas
const C = { piel: '#d9dbe0', plato: '#e8c85a', madera: '#b07a45', metal: '#9aa3b2', negro: '#3a3e48', amp: '#4a4f5c', azul: '#2f7de1', rojo: '#c0392b', verde: '#1f9d55', luz: '#f4c430', violeta: '#7b5cd6', naranja: '#ff7a1a' };
export const CATEGORIAS_PLOT = {
  bateria: 'Batería y percusión', cuerdas: 'Guitarras, bajo y cuerdas', teclados: 'Teclados', viento: 'Viento', voz: 'Micros, DI y voces',
  monitor: 'Monitores y P.A.', escenario: 'Escenario y escenografía', luces: 'Iluminación y efectos', energia: 'Corriente y cableado', personas: 'Personas', formas: 'Formas y texto'
};
export const ELEMENTOS = {
  // Batería y percusión
  bateria: { t: 'Batería', cat: 'bateria', forma: 'kit', w: 2.2, h: 2 },
  bateriaZurda: { t: 'Batería (zurdo)', cat: 'bateria', forma: 'kit', w: 2.2, h: 2, flip: true },
  bateriaE: { t: 'Batería electrónica', cat: 'bateria', forma: 'kitE', w: 1.6, h: 1.4 },
  bombo: { t: 'Bombo', cat: 'bateria', forma: 'tambor', w: 0.6, h: 0.6, c: C.piel },
  caja: { t: 'Caja', cat: 'bateria', forma: 'tambor', w: 0.36, h: 0.36, c: C.piel },
  tom: { t: 'Tom / timbal', cat: 'bateria', forma: 'tambor', w: 0.4, h: 0.4, c: C.piel },
  plato: { t: 'Plato', cat: 'bateria', forma: 'tambor', w: 0.45, h: 0.45, c: C.plato },
  charles: { t: 'Charles', cat: 'bateria', forma: 'tambor', w: 0.36, h: 0.36, c: C.plato, s: 'HH' },
  cajon: { t: 'Cajón', cat: 'bateria', forma: 'caja', w: 0.35, h: 0.35, c: C.madera, s: 'Cj' },
  congas: { t: 'Congas', cat: 'bateria', forma: 'grupo', w: 0.9, h: 0.5, c: C.madera, n: 3 },
  bongos: { t: 'Bongós', cat: 'bateria', forma: 'grupo', w: 0.45, h: 0.25, c: C.madera, n: 2 },
  timbalesLatinos: { t: 'Timbales latinos', cat: 'bateria', forma: 'grupo', w: 0.8, h: 0.4, c: C.metal, n: 2 },
  percusion: { t: 'Set de percusión', cat: 'bateria', forma: 'mesa', w: 1.2, h: 0.6, c: C.madera, s: 'Perc' },
  padE: { t: 'Pad electrónico', cat: 'bateria', forma: 'caja', w: 0.4, h: 0.3, c: C.negro, s: 'Pad' },
  marimba: { t: 'Marimba / vibráfono', cat: 'bateria', forma: 'teclado', w: 2, h: 0.8, c: C.madera },
  gong: { t: 'Gong', cat: 'bateria', forma: 'tambor', w: 0.8, h: 0.8, c: C.plato },
  timbalesSinf: { t: 'Timbales sinfónicos', cat: 'bateria', forma: 'grupo', w: 1.4, h: 0.7, c: C.metal, n: 3 },
  // Cuerdas
  ampliGt: { t: 'Ampli guitarra (combo)', cat: 'cuerdas', forma: 'ampli', w: 0.7, h: 0.3, n: 2 },
  cabezalGt: { t: 'Cabezal + pantalla 4×12', cat: 'cuerdas', forma: 'ampli', w: 0.8, h: 0.4, n: 4, s: '4×12' },
  ampliBajo: { t: 'Ampli bajo', cat: 'cuerdas', forma: 'ampli', w: 0.7, h: 0.5, n: 4, s: 'Bajo' },
  ampliBajo810: { t: 'Pantalla bajo 8×10', cat: 'cuerdas', forma: 'ampli', w: 0.6, h: 0.45, n: 8, s: '8×10' },
  modelador: { t: 'Modelador / pedalera', cat: 'cuerdas', forma: 'pedalera', w: 0.7, h: 0.3 },
  pedalera: { t: 'Pedalera', cat: 'cuerdas', forma: 'pedalera', w: 0.6, h: 0.3 },
  guitarraSoporte: { t: 'Soporte de guitarra', cat: 'cuerdas', forma: 'guitarra', w: 0.35, h: 0.8 },
  acustica: { t: 'Guitarra acústica', cat: 'cuerdas', forma: 'guitarra', w: 0.4, h: 0.9, c: C.madera },
  contrabajo: { t: 'Contrabajo', cat: 'cuerdas', forma: 'arco', w: 0.6, h: 1.6, c: C.madera },
  violin: { t: 'Violín / viola', cat: 'cuerdas', forma: 'arco', w: 0.25, h: 0.6, c: C.madera },
  cello: { t: 'Violonchelo', cat: 'cuerdas', forma: 'arco', w: 0.45, h: 1.1, c: C.madera },
  arpa: { t: 'Arpa', cat: 'cuerdas', forma: 'arpa', w: 0.8, h: 1.3, c: C.madera },
  ukelele: { t: 'Ukelele / banjo / mandolina', cat: 'cuerdas', forma: 'guitarra', w: 0.25, h: 0.55, c: C.madera },
  // Teclados
  teclado: { t: 'Teclado', cat: 'teclados', forma: 'teclado', w: 1.4, h: 0.5 },
  tecladoDoble: { t: 'Teclado doble (soporte en X)', cat: 'teclados', forma: 'teclado', w: 1.4, h: 0.8, n: 2 },
  sinte: { t: 'Sintetizador', cat: 'teclados', forma: 'teclado', w: 1, h: 0.4, c: C.violeta },
  piano: { t: 'Piano de cola', cat: 'teclados', forma: 'piano', w: 1.5, h: 2 },
  pianoVertical: { t: 'Piano vertical', cat: 'teclados', forma: 'teclado', w: 1.5, h: 0.6, c: C.madera },
  organo: { t: 'Órgano Hammond', cat: 'teclados', forma: 'teclado', w: 1.3, h: 0.7, c: C.madera, s: 'B3' },
  leslie: { t: 'Leslie', cat: 'teclados', forma: 'ampli', w: 0.6, h: 0.5, c: C.madera, n: 1 },
  controlador: { t: 'Controlador MIDI', cat: 'teclados', forma: 'teclado', w: 0.7, h: 0.3, c: C.negro },
  portatil: { t: 'Portátil / secuencias', cat: 'teclados', forma: 'portatil', w: 0.4, h: 0.3 },
  dj: { t: 'Cabina DJ', cat: 'teclados', forma: 'dj', w: 1.6, h: 0.7 },
  // Viento
  saxo: { t: 'Saxo', cat: 'viento', forma: 'viento', w: 0.45, h: 0.45, c: C.plato, s: 'Sx' },
  trompeta: { t: 'Trompeta', cat: 'viento', forma: 'viento', w: 0.45, h: 0.45, c: C.plato, s: 'Tp' },
  trombon: { t: 'Trombón', cat: 'viento', forma: 'viento', w: 0.45, h: 0.45, c: C.plato, s: 'Tb' },
  tuba: { t: 'Tuba / sousáfono', cat: 'viento', forma: 'viento', w: 0.6, h: 0.6, c: C.plato, s: 'Tu' },
  clarinete: { t: 'Clarinete', cat: 'viento', forma: 'viento', w: 0.4, h: 0.4, c: C.negro, s: 'Cl' },
  flauta: { t: 'Flauta', cat: 'viento', forma: 'viento', w: 0.4, h: 0.4, c: C.metal, s: 'Fl' },
  gaita: { t: 'Gaita', cat: 'viento', forma: 'viento', w: 0.5, h: 0.5, c: C.rojo, s: 'Gt' },
  acordeon: { t: 'Acordeón', cat: 'viento', forma: 'caja', w: 0.5, h: 0.4, c: C.rojo, s: 'Acc' },
  armonica: { t: 'Armónica', cat: 'viento', forma: 'caja', w: 0.3, h: 0.15, c: C.metal, s: 'Hca' },
  // Micros y DI
  voz: { t: 'Micro de voz (pie recto)', cat: 'voz', forma: 'mic', w: 0.45, h: 0.45 },
  vozJirafa: { t: 'Micro de voz (jirafa)', cat: 'voz', forma: 'mic', w: 0.45, h: 0.45, n: 1 },
  vozInal: { t: 'Micro inalámbrico', cat: 'voz', forma: 'micInal', w: 0.45, h: 0.45 },
  pie: { t: 'Pie de micro', cat: 'voz', forma: 'mic', w: 0.4, h: 0.4, n: 1 },
  pieCorto: { t: 'Pie corto (instrumento)', cat: 'voz', forma: 'mic', w: 0.3, h: 0.3, n: 1 },
  overhead: { t: 'Micro overhead', cat: 'voz', forma: 'mic', w: 0.35, h: 0.35, n: 1, c: C.azul },
  ambiente: { t: 'Micro de ambiente', cat: 'voz', forma: 'mic', w: 0.35, h: 0.35, c: C.verde },
  di: { t: 'Caja DI', cat: 'voz', forma: 'caja', w: 0.3, h: 0.2, c: '#6b7280', s: 'DI' },
  diEstereo: { t: 'DI estéreo', cat: 'voz', forma: 'caja', w: 0.35, h: 0.2, c: '#6b7280', s: 'DI·2' },
  cajetin: { t: 'Cajetín de escenario', cat: 'voz', forma: 'cajetin', w: 0.5, h: 0.3 },
  splitter: { t: 'Splitter', cat: 'voz', forma: 'rack', w: 0.6, h: 0.5, s: 'Split' },
  rack: { t: 'Rack', cat: 'voz', forma: 'rack', w: 0.7, h: 0.7 },
  mesaMon: { t: 'Mesa de monitores', cat: 'voz', forma: 'mesaSonido', w: 1.2, h: 0.8 },
  iemTx: { t: 'Transmisor IEM', cat: 'voz', forma: 'rack', w: 0.5, h: 0.4, c: C.azul, s: 'IEM' },
  iem: { t: 'IEM / pala', cat: 'voz', forma: 'iem', w: 0.4, h: 0.4 },
  // Monitores y P.A.
  cuna: { t: 'Monitor (cuña)', cat: 'monitor', forma: 'cuna', w: 0.7, h: 0.5 },
  cunaDoble: { t: 'Cuña doble', cat: 'monitor', forma: 'cunaDoble', w: 1.3, h: 0.5 },
  sidefill: { t: 'Sidefill', cat: 'monitor', forma: 'altavoz', w: 0.8, h: 0.8, n: 2 },
  drumfill: { t: 'Drumfill (sub + top)', cat: 'monitor', forma: 'altavoz', w: 0.8, h: 0.8, n: 2, s: 'DF' },
  sub: { t: 'Subgrave', cat: 'monitor', forma: 'altavoz', w: 1, h: 0.7, n: 1, s: 'SUB' },
  paL: { t: 'P.A. izquierda', cat: 'monitor', forma: 'altavoz', w: 1.2, h: 1, n: 2, s: 'PA L' },
  paR: { t: 'P.A. derecha', cat: 'monitor', forma: 'altavoz', w: 1.2, h: 1, n: 2, s: 'PA R' },
  frontfill: { t: 'Frontfill', cat: 'monitor', forma: 'altavoz', w: 0.5, h: 0.35, n: 1, s: 'FF' },
  // Escenario
  tarima: { t: 'Tarima / riser 2×2', cat: 'escenario', forma: 'tarima', w: 2, h: 2 },
  tarima21: { t: 'Tarima 2×1', cat: 'escenario', forma: 'tarima', w: 2, h: 1 },
  tarimaRuedas: { t: 'Riser con ruedas', cat: 'escenario', forma: 'tarima', w: 2.4, h: 2, n: 1 },
  escalera: { t: 'Escalera', cat: 'escenario', forma: 'escalera', w: 0.8, h: 0.6 },
  rampa: { t: 'Rampa', cat: 'escenario', forma: 'rampa', w: 1, h: 1.5 },
  telon: { t: 'Telón / backdrop', cat: 'escenario', forma: 'telon', w: 3, h: 0.15, c: '#8b1e2d' },
  pantalla: { t: 'Pantalla LED', cat: 'escenario', forma: 'pantalla', w: 4, h: 0.3 },
  proyector: { t: 'Proyector', cat: 'escenario', forma: 'camara', w: 0.4, h: 0.3 },
  camara: { t: 'Cámara', cat: 'escenario', forma: 'camara', w: 0.35, h: 0.25 },
  truss: { t: 'Truss', cat: 'escenario', forma: 'truss', w: 6, h: 0.3 },
  barricada: { t: 'Barricada / valla', cat: 'escenario', forma: 'barricada', w: 4, h: 0.3 },
  mesa: { t: 'Mesa', cat: 'escenario', forma: 'mesa', w: 1.2, h: 0.6, c: C.negro },
  silla: { t: 'Silla', cat: 'escenario', forma: 'silla', w: 0.45, h: 0.45 },
  taburete: { t: 'Taburete', cat: 'escenario', forma: 'tambor', w: 0.4, h: 0.4, c: C.negro },
  atril: { t: 'Atril', cat: 'escenario', forma: 'atril', w: 0.45, h: 0.3 },
  setlist: { t: 'Setlist', cat: 'escenario', forma: 'caja', w: 0.3, h: 0.21, c: '#f2f2f2', s: 'Set' },
  agua: { t: 'Agua / toalla', cat: 'escenario', forma: 'tambor', w: 0.18, h: 0.18, c: C.azul },
  ventilador: { t: 'Ventilador', cat: 'escenario', forma: 'ventilador', w: 0.5, h: 0.5 },
  merch: { t: 'Mesa de merch', cat: 'escenario', forma: 'mesa', w: 1.8, h: 0.7, c: C.naranja, s: 'Merch' },
  foh: { t: 'Control (F.O.H.)', cat: 'escenario', forma: 'mesaSonido', w: 2, h: 1 },
  // Iluminación y efectos
  par: { t: 'Foco PAR', cat: 'luces', forma: 'foco', w: 0.35, h: 0.35 },
  movil: { t: 'Cabeza móvil', cat: 'luces', forma: 'movil', w: 0.45, h: 0.45 },
  barraLed: { t: 'Barra LED', cat: 'luces', forma: 'barraLed', w: 1, h: 0.15 },
  blinder: { t: 'Cegadora / blinder', cat: 'luces', forma: 'blinder', w: 0.6, h: 0.3 },
  strobe: { t: 'Estrobo', cat: 'luces', forma: 'caja', w: 0.5, h: 0.2, c: '#f2f2f2', s: '⚡' },
  seguidor: { t: 'Cañón seguidor', cat: 'luces', forma: 'seguidor', w: 0.5, h: 0.5 },
  hazer: { t: 'Máquina de humo / hazer', cat: 'luces', forma: 'maquina', w: 0.5, h: 0.4 },
  co2: { t: 'CO₂ / chorro', cat: 'luces', forma: 'caja', w: 0.35, h: 0.35, c: '#cfe8ff', s: 'CO₂' },
  confeti: { t: 'Cañón de confeti', cat: 'luces', forma: 'caja', w: 0.3, h: 0.3, c: '#ff3fa4', s: '✶' },
  pirotecnia: { t: 'Pirotecnia / llama', cat: 'luces', forma: 'caja', w: 0.35, h: 0.35, c: C.rojo, s: '🔥' },
  // Corriente y cableado
  corriente: { t: 'Toma 220 V', cat: 'energia', forma: 'toma', w: 0.35, h: 0.35 },
  regleta: { t: 'Regleta', cat: 'energia', forma: 'regleta', w: 0.6, h: 0.15 },
  cuadro: { t: 'Cuadro eléctrico', cat: 'energia', forma: 'caja', w: 0.6, h: 0.4, c: C.luz, s: 'PWR' },
  trifasica: { t: 'Toma trifásica', cat: 'energia', forma: 'caja', w: 0.35, h: 0.35, c: C.rojo, s: '3~' },
  manguera: { t: 'Manguera / cable', cat: 'energia', forma: 'linea', w: 3, h: 0.05, c: '#ffb020' },
  // Personas
  musico: { t: 'Músico', cat: 'personas', forma: 'persona', w: 0.6, h: 0.6 },
  cantante: { t: 'Cantante', cat: 'personas', forma: 'persona', w: 0.6, h: 0.6, c: '#ff3fa4' },
  tecnico: { t: 'Técnico / backliner', cat: 'personas', forma: 'persona', w: 0.55, h: 0.55, c: C.azul },
  bailarin: { t: 'Bailarín / invitado', cat: 'personas', forma: 'persona', w: 0.55, h: 0.55, c: C.verde },
  // Formas
  texto: { t: 'Texto', cat: 'formas', forma: 'texto', w: 1.5, h: 0.4 },
  rect: { t: 'Rectángulo', cat: 'formas', forma: 'rect', w: 1, h: 0.6, c: '#5a6070' },
  circulo: { t: 'Círculo', cat: 'formas', forma: 'circulo', w: 0.6, h: 0.6, c: '#5a6070' },
  zona: { t: 'Zona (área)', cat: 'formas', forma: 'zona', w: 2, h: 1.5, c: C.azul },
  linea: { t: 'Línea', cat: 'formas', forma: 'linea', w: 2, h: 0.05, c: '#cfd3dc' },
  flecha: { t: 'Flecha', cat: 'formas', forma: 'flecha', w: 1.2, h: 0.3, c: '#ffb020' }
};
// Compatibilidad con planos antiguos
const ALIAS = { teclado: 'teclado' };
export const elemento = (tipo) => ELEMENTOS[tipo] || ELEMENTOS[ALIAS[tipo]] || ELEMENTOS.rect;
export const COLORES_PLOT = ['', '#e8e8e8', '#3a3e48', '#c0392b', '#ff7a1a', '#f4c430', '#1f9d55', '#2f7de1', '#7b5cd6', '#ff3fa4', '#b07a45', '#9aa3b2'];

const TEMAS = {
  oscuro: { num: '#ffb020', numTxt: '#111111', rejF: 'rgba(255,255,255,.16)', fondo: '#1d1f24', suelo: '#24272e', rej: 'rgba(255,255,255,.08)', txt: '#f2f2f2', sombra: 'rgba(0,0,0,.65)', trazo: '#c9ccd4', publico: '#111317', cota: 'rgba(255,255,255,.6)', amp: C.amp, pieza: C.piel, tarima: '#3a3e48' },
  // Plano técnico (por defecto, también al imprimir): papel blanco, contorno oscuro y rellenos suaves
  claro: { fondo: '#ffffff', suelo: '#fcfcfb', rej: 'rgba(25,35,55,.06)', rejF: 'rgba(25,35,55,.13)', txt: '#111111', sombra: '#ffffff', trazo: '#1f2328', publico: '#eef0f3', cota: '#4b5361', amp: '#e7e9ee', pieza: '#f5f5f4', tarima: '#eff1f4', num: '#1f2328', numTxt: '#ffffff', tinte: true }
};
// En el plano técnico, los rellenos de las piezas se aclaran (color suave con contorno oscuro), como en un plano de CAD
function tinte(hex, k = 0.72) {
  let c = hex.slice(1); if (c.length === 3 || c.length === 4) c = c.slice(0, 3).split('').map((x) => x + x).join(''); c = c.slice(0, 6);
  if (!/^[0-9a-f]{6}$/i.test(c)) return hex;
  const v = [0, 2, 4].map((i) => Math.round(parseInt(c.slice(i, i + 2), 16) * (1 - k) + 255 * k));
  return '#' + v.map((x) => x.toString(16).padStart(2, '0')).join('');
}
const tintar = (svg) => svg.replace(/<(rect|circle|ellipse|path|polygon)\b[^>]*>/g, (tag) => tag.replace(/fill="(#[0-9a-fA-F]{3,8})"/, (m, c) => `fill="${tinte(c)}"`));
const metros = (n) => (Math.round(n * 100) / 100).toLocaleString('es-ES', { minimumFractionDigits: 2, maximumFractionDigits: 2 }) + ' m';
const esc$ = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

// Dibujo de una forma centrada en (0,0) de W×H píxeles
function dibujo(it, W, H, T) {
  const e = elemento(it.tipo), c = it.color || e.c || T.amp, k = T.trazo, n = it.n ?? e.n;
  const R = (x, y, w, hh, f, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${hh}" fill="${f}" stroke="${k}" stroke-width="1.5" ${extra}/>`;
  const Ci = (x, y, r, f, extra = '') => `<circle cx="${x}" cy="${y}" r="${Math.max(1, r)}" fill="${f}" stroke="${k}" stroke-width="1.5" ${extra}/>`;
  const sim = (txt, fs = Math.min(W, H) * 0.32) => txt ? `<text x="0" y="${fs * 0.35}" font-size="${Math.max(7, Math.min(fs, 22))}" font-weight="700" text-anchor="middle" fill="${T.txt === '#111111' ? '#111' : '#fff'}" font-family="system-ui,sans-serif">${esc$(txt)}</text>` : '';
  const w2 = W / 2, h2 = H / 2;
  switch (e.forma) {
    case 'kit': return R(-w2, -h2, W, H, T.tarima, 'rx="6" stroke-dasharray="5 3"') + Ci(0, H * 0.12, H * 0.26, it.color || T.pieza) + Ci(-W * 0.27, -H * 0.14, H * 0.13, T.pieza) + Ci(W * 0.27, -H * 0.14, H * 0.13, T.pieza) + Ci(W * 0.33, H * 0.28, H * 0.12, T.pieza) + Ci(-W * 0.34, H * 0.22, H * 0.11, C.plato) + Ci(-W * 0.36, -H * 0.36, H * 0.12, C.plato) + Ci(W * 0.38, -H * 0.36, H * 0.13, C.plato);
    case 'kitE': return R(-w2, -h2, W, H, T.tarima, 'rx="6"') + [[-0.3, -0.25], [0, -0.3], [0.3, -0.25], [-0.32, 0.2], [0.32, 0.2]].map(([x, y]) => R(x * W - W * 0.1, y * H - H * 0.1, W * 0.2, H * 0.2, '#222', 'rx="3"')).join('') + Ci(0, H * 0.18, H * 0.16, '#222');
    case 'tambor': return Ci(0, 0, Math.min(W, H) / 2, c) + `<circle cx="0" cy="0" r="${Math.min(W, H) * 0.36}" fill="none" stroke="${k}" stroke-width="1" opacity=".5"/>` + sim(e.s || '');
    case 'grupo': { const m = n || 2, r = Math.min(W / m, H) / 2 * 0.92; return Array.from({ length: m }, (_, i) => Ci(-w2 + r + i * ((W - 2 * r) / Math.max(1, m - 1)), 0, r, c)).join(''); }
    case 'caja': return R(-w2, -h2, W, H, c, 'rx="3"') + sim(it.sim || e.s || '');
    case 'ampli': { const m = n || 2, cols = m > 2 ? 2 : m, rows = Math.ceil(m / cols), r = Math.min(W / cols, H / rows) * 0.36; let s = R(-w2, -h2, W, H, c, 'rx="3"'); for (let i = 0; i < m; i++) { const cx = -w2 + (i % cols + 0.5) * (W / cols), cy = -h2 + (Math.floor(i / cols) + 0.5) * (H / rows); s += `<circle cx="${cx}" cy="${cy}" r="${r}" fill="#222" stroke="#777" stroke-width="1"/>`; } return s + (e.s && W > 30 ? `<text x="0" y="${-h2 - 3}" font-size="9" text-anchor="middle" fill="${T.cota}" font-family="system-ui">${esc$(e.s)}</text>` : ''); }
    case 'pedalera': return R(-w2, -h2, W, H, c || '#2a2d34', 'rx="3"') + Array.from({ length: 4 }, (_, i) => `<circle cx="${-w2 + (i + 0.5) * W / 4}" cy="${H * 0.15}" r="${Math.min(W / 12, H / 4)}" fill="#999"/>`).join('');
    case 'guitarra': return `<path d="M0 ${-h2} L0 ${-H * 0.05}" stroke="${k}" stroke-width="${Math.max(2, W * 0.14)}"/>` + `<ellipse cx="0" cy="${H * 0.08}" rx="${W * 0.36}" ry="${H * 0.14}" fill="${c}" stroke="${k}" stroke-width="1.5"/><ellipse cx="0" cy="${H * 0.3}" rx="${w2 * 0.98}" ry="${H * 0.19}" fill="${c}" stroke="${k}" stroke-width="1.5"/>`;
    case 'arco': return `<path d="M0 ${-h2} L0 ${-H * 0.1}" stroke="${k}" stroke-width="${Math.max(2, W * 0.1)}"/><path d="M${-w2 * 0.7} ${-H * 0.1} Q${-w2} ${H * 0.1} ${-w2 * 0.8} ${H * 0.2} Q${-w2 * 1.05} ${H * 0.42} 0 ${h2} Q${w2 * 1.05} ${H * 0.42} ${w2 * 0.8} ${H * 0.2} Q${w2} ${H * 0.1} ${w2 * 0.7} ${-H * 0.1} Z" fill="${c}" stroke="${k}" stroke-width="1.5"/>`;
    case 'arpa': return `<path d="M${-w2} ${h2} L${-w2 * 0.6} ${-h2} Q${w2} ${-h2 * 0.6} ${w2} ${h2} Z" fill="${c}" stroke="${k}" stroke-width="1.5" fill-opacity=".85"/>` + Array.from({ length: 5 }, (_, i) => `<line x1="${-w2 * 0.55 + i * W * 0.16}" y1="${-h2 * 0.7 + i * H * 0.08}" x2="${-w2 * 0.55 + i * W * 0.16}" y2="${h2}" stroke="#fff" stroke-width=".8" opacity=".6"/>`).join('');
    case 'teclado': { const m = n || 1; let s = ''; for (let j = 0; j < m; j++) { const y0 = -h2 + j * H / m, hh = H / m * 0.9; s += R(-w2, y0, W, hh, it.color || e.c || '#2a2d34', 'rx="2"'); for (let i = 1; i < 14; i++) s += `<line x1="${-w2 + i * W / 14}" y1="${y0 + hh * 0.35}" x2="${-w2 + i * W / 14}" y2="${y0 + hh}" stroke="#ddd" stroke-width=".8"/>`; s += `<rect x="${-w2 + 2}" y="${y0 + hh * 0.35}" width="${W - 4}" height="${hh * 0.6}" fill="#f5f5f5" opacity=".25"/>`; } return s + sim(e.s || '', H * 0.3); }
    case 'piano': return `<path d="M${-w2} ${-h2} H${w2} V${H * 0.05} Q${w2} ${h2} ${w2 * 0.2} ${h2} Q${-w2 * 0.3} ${h2} ${-w2 * 0.4} ${H * 0.15} Q${-w2} ${H * 0.1} ${-w2} ${-H * 0.1} Z" fill="${c === T.amp ? '#15161a' : c}" stroke="${k}" stroke-width="1.5"/><rect x="${-w2}" y="${-h2}" width="${W}" height="${H * 0.12}" fill="#f5f5f5" stroke="${k}"/>`;
    case 'portatil': return R(-w2, -h2, W, H * 0.6, '#2a2d34', 'rx="2"') + R(-w2, H * 0.1 - h2 + H * 0.5, W, H * 0.4, '#555', 'rx="2"');
    case 'dj': return R(-w2, -h2, W, H, '#2a2d34', 'rx="4"') + Ci(-W * 0.3, 0, H * 0.32, '#111') + Ci(W * 0.3, 0, H * 0.32, '#111') + R(-W * 0.1, -H * 0.3, W * 0.2, H * 0.6, '#444');
    case 'viento': return Ci(0, 0, Math.min(W, H) / 2, c) + `<path d="M${-w2 * 0.2} ${-h2 * 0.9} L${w2 * 0.9} ${-h2 * 0.2}" stroke="${k}" stroke-width="2"/>` + sim(it.sim || e.s || '', Math.min(W, H) * 0.38);
    case 'mic': { const r = Math.min(W, H) / 2; return Ci(0, 0, r, it.color || e.c || '#e8e8e8') + `<line x1="0" y1="0" x2="${n ? r * 1.7 : 0}" y2="${-r * 1.7}" stroke="${k}" stroke-width="2"/>` + `<circle cx="${n ? r * 1.7 : 0}" cy="${-r * 1.7}" r="${r * 0.28}" fill="#333"/>`; }
    case 'micInal': { const r = Math.min(W, H) / 2; return Ci(0, 0, r, it.color || '#e8e8e8') + `<path d="M${r * 0.3} ${-r * 0.3} L${r * 1.2} ${-r * 1.4}" stroke="${k}" stroke-width="2"/><path d="M${r * 0.9} ${-r * 1.7} q${r * 0.3} ${r * 0.3} 0 ${r * 0.6} M${r * 1.25} ${-r * 1.9} q${r * 0.5} ${r * 0.5} 0 ${r * 1}" stroke="${k}" fill="none" stroke-width="1.2"/>`; }
    case 'cajetin': return R(-w2, -h2, W, H, '#2a2d34', 'rx="3"') + Array.from({ length: 8 }, (_, i) => `<circle cx="${-w2 + (i % 4 + 0.5) * W / 4}" cy="${-h2 + (Math.floor(i / 4) + 0.5) * H / 2}" r="${Math.min(W / 10, H / 5)}" fill="#999"/>`).join('');
    case 'rack': return R(-w2, -h2, W, H, it.color || e.c || '#2a2d34', 'rx="2"') + Array.from({ length: 4 }, (_, i) => `<line x1="${-w2 + 3}" y1="${-h2 + (i + 1) * H / 5}" x2="${w2 - 3}" y2="${-h2 + (i + 1) * H / 5}" stroke="#888" stroke-width="1"/>`).join('') + sim(e.s || '', Math.min(W, H) * 0.28);
    case 'mesaSonido': return R(-w2, -h2, W, H, '#2a2d34', 'rx="3"') + Array.from({ length: 10 }, (_, i) => `<line x1="${-w2 + (i + 0.7) * W / 11}" y1="${-h2 + H * 0.35}" x2="${-w2 + (i + 0.7) * W / 11}" y2="${h2 - 4}" stroke="#aaa" stroke-width="1.2"/>`).join('') + `<rect x="${-w2 + 4}" y="${-h2 + 4}" width="${W * 0.4}" height="${H * 0.22}" fill="#3d6ea5"/>`;
    case 'iem': return Ci(0, 0, Math.min(W, H) / 2, C.azul) + `<text x="0" y="3" font-size="${Math.max(7, Math.min(W, H) * 0.26)}" font-weight="700" text-anchor="middle" fill="#fff" font-family="system-ui">IEM</text>`;
    case 'cuna': return `<path d="M${-w2} ${h2} L${-W * 0.35} ${-h2} L${W * 0.35} ${-h2} L${w2} ${h2} Z" fill="${c}" stroke="${k}" stroke-width="1.5"/>`;
    case 'cunaDoble': return `<path d="M${-w2} ${h2} L${-w2 + W * 0.08} ${-h2} L${-W * 0.03} ${-h2} L${-W * 0.03} ${h2} Z M${W * 0.03} ${h2} L${W * 0.03} ${-h2} L${w2 - W * 0.08} ${-h2} L${w2} ${h2} Z" fill="${c}" stroke="${k}" stroke-width="1.5"/>`;
    case 'altavoz': { const m = n || 1; let s = R(-w2, -h2, W, H, c, 'rx="3"'); const r = Math.min(W, H / m) * 0.34; for (let i = 0; i < m; i++) s += `<circle cx="0" cy="${-h2 + (i + 0.5) * H / m}" r="${r}" fill="#222" stroke="#777"/>`; return s + (e.s ? `<text x="0" y="${-h2 - 3}" font-size="9" text-anchor="middle" fill="${T.cota}" font-family="system-ui">${esc$(e.s)}</text>` : ''); }
    case 'tarima': return R(-w2, -h2, W, H, it.color || T.tarima, 'stroke-dasharray="6 4"') + (it.alto ? `<text x="${w2 - 4}" y="${h2 - 5}" font-size="10" text-anchor="end" fill="${T.cota}" font-family="system-ui">↑ ${esc$(it.alto)}</text>` : '') + (n ? [[-1, 1], [1, 1], [-1, -1], [1, -1]].map(([a, b]) => `<circle cx="${a * (w2 - 6)}" cy="${b * (h2 - 6)}" r="3" fill="${k}"/>`).join('') : '');
    case 'escalera': return R(-w2, -h2, W, H, T.tarima) + Array.from({ length: 4 }, (_, i) => `<line x1="${-w2}" y1="${-h2 + (i + 1) * H / 5}" x2="${w2}" y2="${-h2 + (i + 1) * H / 5}" stroke="${k}"/>`).join('');
    case 'rampa': return R(-w2, -h2, W, H, T.tarima) + Array.from({ length: 6 }, (_, i) => `<line x1="${-w2}" y1="${-h2 + i * H / 5}" x2="${w2}" y2="${-h2 + i * H / 5 + H / 5}" stroke="${k}" opacity=".5"/>`).join('');
    case 'telon': return R(-w2, -Math.max(h2, 3), W, Math.max(H, 6), c) + Array.from({ length: Math.max(2, Math.round(W / 14)) }, (_, i) => `<line x1="${-w2 + (i + 0.5) * W / Math.max(2, Math.round(W / 14))}" y1="${-Math.max(h2, 3)}" x2="${-w2 + (i + 0.5) * W / Math.max(2, Math.round(W / 14))}" y2="${Math.max(h2, 3)}" stroke="#000" opacity=".3"/>`).join('');
    case 'pantalla': return R(-w2, -h2, W, H, '#1b3a5c') + `<line x1="${-w2}" y1="0" x2="${w2}" y2="0" stroke="#5aa0e0" stroke-dasharray="4 3"/>`;
    case 'camara': return R(-w2, -h2, W * 0.75, H, '#2a2d34', 'rx="3"') + `<path d="M${W * 0.25} ${-h2 * 0.6} L${w2} ${-h2} L${w2} ${h2} L${W * 0.25} ${h2 * 0.6} Z" fill="#555" stroke="${k}"/>`;
    case 'truss': { let s = R(-w2, -h2, W, H, 'none'); const m = Math.max(2, Math.round(W / Math.max(H, 6))); for (let i = 0; i < m; i++) s += `<line x1="${-w2 + i * W / m}" y1="${i % 2 ? h2 : -h2}" x2="${-w2 + (i + 1) * W / m}" y2="${i % 2 ? -h2 : h2}" stroke="${T.trazo}" stroke-width="1.2"/>`; return s; }
    case 'barricada': return R(-w2, -h2, W, H, '#5a6070') + Array.from({ length: Math.max(2, Math.round(W / 12)) }, (_, i) => `<line x1="${-w2 + i * 12}" y1="${-h2}" x2="${-w2 + i * 12}" y2="${h2}" stroke="#ccc" opacity=".6"/>`).join('');
    case 'mesa': return R(-w2, -h2, W, H, c, 'rx="3"') + sim(e.s || '', H * 0.35);
    case 'silla': return R(-w2, -h2 + H * 0.15, W, H * 0.85, c === T.amp ? '#5a6070' : c, 'rx="4"') + R(-w2, -h2, W, H * 0.18, '#333');
    case 'atril': return `<path d="M${-w2} ${-h2} L${w2} ${-h2} L${w2 * 0.8} ${h2} L${-w2 * 0.8} ${h2} Z" fill="#2a2d34" stroke="${k}"/>`;
    case 'ventilador': { const r = Math.min(W, H) / 2; return Ci(0, 0, r, '#2a2d34') + [0, 120, 240].map((a) => `<ellipse cx="0" cy="${-r * 0.45}" rx="${r * 0.2}" ry="${r * 0.42}" fill="#aaa" transform="rotate(${a})"/>`).join(''); }
    case 'maquina': return R(-w2, -h2, W, H * 0.7, '#2a2d34', 'rx="3"') + Ci(-W * 0.15, h2 * 0.6, H * 0.18, '#ddd', 'opacity=".7"') + Ci(W * 0.15, h2 * 0.75, H * 0.14, '#ddd', 'opacity=".5"');
    case 'foco': { const r = Math.min(W, H) / 2; return `<path d="M0 0 L${-r * 1.6} ${r * 3} L${r * 1.6} ${r * 3} Z" fill="${it.color || C.luz}" opacity=".25"/>` + Ci(0, 0, r, it.color || C.luz); }
    case 'movil': { const r = Math.min(W, H) / 2; return Ci(0, 0, r, '#2a2d34') + R(-r * 0.5, -r * 0.5, r, r, it.color || C.luz, 'rx="2"'); }
    case 'barraLed': return R(-w2, -h2, W, Math.max(H, 6), '#2a2d34', 'rx="2"') + Array.from({ length: 8 }, (_, i) => `<circle cx="${-w2 + (i + 0.5) * W / 8}" cy="0" r="${Math.max(1.5, Math.min(W / 22, H / 3))}" fill="${it.color || C.luz}"/>`).join('');
    case 'blinder': return R(-w2, -h2, W, H, '#2a2d34', 'rx="3"') + [-1, 1].map((a) => Ci(a * W / 4, 0, Math.min(W / 5, H * 0.38), it.color || C.luz)).join('');
    case 'seguidor': { const r = Math.min(W, H) / 2; return `<path d="M0 0 L${-r} ${-r * 6} L${r} ${-r * 6} Z" fill="${it.color || C.luz}" opacity=".18"/>` + Ci(0, 0, r, '#2a2d34') + Ci(0, -r * 0.4, r * 0.35, it.color || C.luz); }
    case 'toma': { const r = Math.min(W, H) / 2; return Ci(0, 0, r, it.color || C.luz) + `<path d="M${-r * 0.15} ${-r * 0.6} L${r * 0.2} ${-r * 0.05} L${-r * 0.08} ${r * 0.05} L${r * 0.15} ${r * 0.6}" fill="none" stroke="#222" stroke-width="2"/>`; }
    case 'regleta': return R(-w2, -Math.max(h2, 4), W, Math.max(H, 8), '#e8e8e8', 'rx="2"') + Array.from({ length: 6 }, (_, i) => `<circle cx="${-w2 + (i + 0.5) * W / 6}" cy="0" r="${Math.max(1.4, Math.min(W / 18, H / 3))}" fill="#333"/>`).join('');
    case 'persona': { const r = Math.min(W, H) / 2; return `<circle cx="0" cy="0" r="${r}" fill="none" stroke="${it.color || e.c || C.luz}" stroke-width="2.5" stroke-dasharray="5 3"/><circle cx="0" cy="${-r * 0.25}" r="${r * 0.25}" fill="${it.color || e.c || C.luz}" opacity=".7"/><path d="M${-r * 0.45} ${r * 0.55} Q0 ${r * 0.05} ${r * 0.45} ${r * 0.55}" fill="${it.color || e.c || C.luz}" opacity=".7"/>`; }
    case 'texto': return '';
    case 'rect': return R(-w2, -h2, W, H, c, 'rx="2"');
    case 'circulo': return `<ellipse cx="0" cy="0" rx="${w2}" ry="${h2}" fill="${c}" stroke="${k}" stroke-width="1.5"/>`;
    case 'zona': return R(-w2, -h2, W, H, c, `fill-opacity=".18" stroke="${c}" stroke-dasharray="8 4" stroke-width="2"`);
    case 'linea': return `<line x1="${-w2}" y1="0" x2="${w2}" y2="0" stroke="${c}" stroke-width="${Math.max(2, H)}" stroke-linecap="round"/>`;
    case 'flecha': return `<line x1="${-w2}" y1="0" x2="${w2 - H}" y2="0" stroke="${c}" stroke-width="${Math.max(2, H * 0.3)}"/><path d="M${w2} 0 L${w2 - H} ${-h2} L${w2 - H} ${h2} Z" fill="${c}"/>`;
    default: return R(-w2, -h2, W, H, c, 'rx="3"');
  }
}

// Numeración de la leyenda: elementos con etiqueta o nota (sin formas sueltas)
export const numLeyenda = (v) => String(v ?? '').replace(/[^\w.\-ºª]/g, '').slice(0, 4);
export function leyendaDe(plot) {
  const lista = (plot?.items || []).filter((it) => elemento(it.tipo).cat !== 'formas' && (it.label || it.sub || it.nota || numLeyenda(it.num)));
  const usados = new Set(lista.map((it) => numLeyenda(it.num)).filter(Boolean));
  let n = 0;
  const out = lista.map((it) => { let k = numLeyenda(it.num); if (!k) { do { n++; } while (usados.has(String(n))); k = String(n); } return { n: k, it }; });
  // Orden natural: 1, 2, 3… 10 (los textos detrás)
  return out.sort((a, b) => { const x = parseFloat(a.n), y = parseFloat(b.n); return (isNaN(x) ? 1e9 : x) - (isNaN(y) ? 1e9 : y) || String(a.n).localeCompare(String(b.n)); });
}

// SVG completo del plano. editable: añade clases y asas para el editor
export function svgPlot(plot, { editable = false, sel = new Set(), ancho = 1000, tema, rejilla = true, impresion = false } = {}) {
  const T = TEMAS[tema || plot?.tema || 'claro'] || TEMAS.claro;
  const A = +plot?.ancho || 10, Fo = +plot?.fondo || 8;
  const esc = ancho / A, alto = Fo * esc, pie = plot?.publico === false ? 0 : 40;
  const ley = plot?.leyenda ? leyendaDe(plot) : [];
  const numDe = new Map(ley.map((x) => [x.it.id, x.n]));
  const filasLey = Math.ceil(ley.length / 2), altoLey = ley.length ? 40 + filasLey * 21 : 0;
  // Márgenes para las cotas (arriba el ancho, a la izquierda el fondo) y el pie con la escala
  const ML = 46, MR = 22, MT = 58, escala = 34;
  const totalW = ML + ancho + MR, totalH = MT + alto + pie + escala + altoLey;
  const F = 'system-ui,-apple-system,Segoe UI,Roboto,sans-serif';
  let s = `<svg xmlns="http://www.w3.org/2000/svg" class="plot ${editable ? 'editable' : ''}" viewBox="0 0 ${totalW} ${totalH}" width="100%" role="img" aria-label="Stage plot ${A} × ${Fo} m" data-esc="${esc}" data-ox="${ML}" data-oy="${MT}" font-family="${F}">`;
  s += `<rect width="${totalW}" height="${totalH}" fill="${T.fondo}"/>`;
  // Cabecera: título y medidas
  s += `<text x="${ML}" y="22" font-size="15" font-weight="800" fill="${T.txt}" letter-spacing=".4">${esc$((plot?.titulo || 'Stage plot').toUpperCase())}</text>`;
  s += `<text x="${ML + ancho}" y="22" font-size="11" font-weight="600" text-anchor="end" fill="${T.cota}">${esc$(String(A).replace('.', ','))} × ${esc$(String(Fo).replace('.', ','))} m · vista desde el público</text>`;
  // Cota del ancho
  const yc = MT - 14, tick = (x1, y1, x2, y2) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${T.cota}" stroke-width="1"/>`;
  s += `<g>${tick(ML, yc, ML + ancho, yc)}${tick(ML, yc - 5, ML, yc + 5)}${tick(ML + ancho, yc - 5, ML + ancho, yc + 5)}${tick(ML, yc, ML + 7, yc - 3)}${tick(ML, yc, ML + 7, yc + 3)}${tick(ML + ancho, yc, ML + ancho - 7, yc - 3)}${tick(ML + ancho, yc, ML + ancho - 7, yc + 3)}`
    + `<rect x="${ML + ancho / 2 - 34}" y="${yc - 8}" width="68" height="15" fill="${T.fondo}"/><text x="${ML + ancho / 2}" y="${yc + 4}" font-size="11" font-weight="700" text-anchor="middle" fill="${T.cota}">${metros(A)}</text></g>`;
  // Cota del fondo
  const xc = ML - 18;
  s += `<g>${tick(xc, MT, xc, MT + alto)}${tick(xc - 5, MT, xc + 5, MT)}${tick(xc - 5, MT + alto, xc + 5, MT + alto)}${tick(xc, MT, xc - 3, MT + 7)}${tick(xc, MT, xc + 3, MT + 7)}${tick(xc, MT + alto, xc - 3, MT + alto - 7)}${tick(xc, MT + alto, xc + 3, MT + alto - 7)}`
    + `<rect x="${xc - 8}" y="${MT + alto / 2 - 34}" width="16" height="68" fill="${T.fondo}"/><text transform="translate(${xc + 4} ${MT + alto / 2}) rotate(-90)" font-size="11" font-weight="700" text-anchor="middle" fill="${T.cota}">${metros(Fo)}</text></g>`;
  // Escenario (todo lo que va dentro se dibuja en metros × esc desde su esquina)
  s += `<g transform="translate(${ML} ${MT})">`;
  const suelo = /^#[0-9a-f]{3,8}$/i.test(plot?.colorFondo || '') ? plot.colorFondo : T.suelo;
  s += `<rect width="${ancho}" height="${alto}" fill="${suelo}"/>`;
  if (rejilla) {
    let g = '';
    for (let x = 0.5; x < A; x += 0.5) g += `<line x1="${x * esc}" y1="0" x2="${x * esc}" y2="${alto}" stroke="${Number.isInteger(x) ? T.rejF : T.rej}" stroke-width="1"${Number.isInteger(x) ? '' : ' stroke-dasharray="2 4"'}/>`;
    for (let y = 0.5; y < Fo; y += 0.5) g += `<line x1="0" y1="${y * esc}" x2="${ancho}" y2="${y * esc}" stroke="${Number.isInteger(y) ? T.rejF : T.rej}" stroke-width="1"${Number.isInteger(y) ? '' : ' stroke-dasharray="2 4"'}/>`;
    s += `<g pointer-events="none">${g}</g>`;
  }
  s += `<rect width="${ancho}" height="${alto}" fill="none" stroke="${T.trazo}" stroke-width="2"/>`;
  s += `<line x1="0" y1="${alto}" x2="${ancho}" y2="${alto}" stroke="${T.trazo}" stroke-width="4"/>`;
  s += `<text x="${ancho / 2}" y="16" font-size="10" font-weight="700" text-anchor="middle" fill="${T.cota}" letter-spacing="2" pointer-events="none">FONDO DEL ESCENARIO</text>`;
  for (const bruto of plot?.items || []) {
    // Datos que vienen de la base de datos: solo números, colores #hex y textos escapados
    const it = { ...bruto, id: String(bruto.id || '').replace(/[^\w-]/g, ''), x: +bruto.x || 0, y: +bruto.y || 0, w: Math.max(0.02, +bruto.w || 0.5), h: Math.max(0.02, +bruto.h || 0.5),
      r: +bruto.r || 0, ts: Math.min(40, Math.max(6, +bruto.ts || 12)), n: bruto.n == null ? undefined : Math.min(12, Math.max(1, Math.round(+bruto.n) || 1)),
      color: /^#[0-9a-f]{3,8}$/i.test(bruto.color || '') ? bruto.color : undefined, lp: ['abajo', 'arriba', 'dentro', 'oculta'].includes(bruto.lp) ? bruto.lp : undefined };
    const W = Math.max(4, it.w * esc), H = Math.max(2, it.h * esc), r = +it.r || 0;
    const ts = it.ts || 12, lp = it.lp || (elemento(it.tipo).forma === 'texto' ? 'dentro' : 'abajo');
    const rad = r * Math.PI / 180, hb = (Math.abs(W * Math.sin(rad)) + Math.abs(H * Math.cos(rad))) / 2;
    const flip = (it.flip ? !elemento(it.tipo).flip : elemento(it.tipo).flip) ? ' scale(-1 1)' : '';
    const etiqueta = it.label ?? '';
    const lineas = [etiqueta || (elemento(it.tipo).forma === 'texto' ? 'Texto' : ''), it.sub || ''].filter(Boolean);
    // La etiqueta gira con el elemento (en su sistema de coordenadas); si quedaría boca abajo, se da la vuelta para que se lea
    const h2 = H / 2, alrev = (((r % 360) + 360) % 360) > 90 && (((r % 360) + 360) % 360) < 270;
    let yTxt = lp === 'arriba' ? -h2 - 6 - (lineas.length - 1) * (ts * 0.95) : lp === 'dentro' ? ts * 0.35 - (lineas.length - 1) * ts * 0.45 : h2 + ts + 2;
    const yC = yTxt + (lineas.length - 1) * ts * 0.525 - ts * 0.35;
    const txt = lp === 'oculta' ? '' : `<g transform="rotate(${r})${alrev ? ` rotate(180 0 ${yC})` : ''}">` + lineas.map((l, i) => `<text x="0" y="${yTxt + i * ts * 1.05}" font-size="${i ? ts * 0.8 : ts}" font-weight="${i ? 500 : 700}" text-anchor="middle" fill="${T.txt}" stroke="${T.sombra}" stroke-width="3" paint-order="stroke">${esc$(l)}</text>`).join('') + '</g>';
    const num = numDe.get(it.id);
    s += `<g class="pl-item${sel.has(it.id) ? ' sel' : ''}${it.lock ? ' bloqueado' : ''}" data-id="${it.id}" transform="translate(${it.x * esc} ${it.y * esc})">`
      + `<g transform="rotate(${r})${flip}">${T.tinte ? tintar(dibujo(it, W, H, T)) : dibujo(it, W, H, T)}</g>${txt}`
      + (num ? `<g transform="translate(${-W / 2 - 2} ${-H / 2 - 2})"><circle r="${String(num).length > 2 ? 12 : 9}" fill="${T.num}" stroke="${T.fondo}" stroke-width="1.5"/><text y="3.5" font-size="${String(num).length > 2 ? 8.5 : 10}" font-weight="800" text-anchor="middle" fill="${T.numTxt}">${esc$(num)}</text></g>` : '')
      + (editable && sel.has(it.id) ? `<g transform="rotate(${r})" class="pl-asas"><rect x="${-W / 2 - 4}" y="${-H / 2 - 4}" width="${W + 8}" height="${H + 8}" fill="none" stroke="#ffb020" stroke-width="2" stroke-dasharray="5 3"/>${sel.size === 1 && !it.lock ? `<line x1="0" y1="${-H / 2 - 4}" x2="0" y2="${-H / 2 - 26}" stroke="#ffb020" stroke-width="2"/><circle class="asa-rot" cx="0" cy="${-H / 2 - 30}" r="9" fill="#ffb020" stroke="#000"/><rect class="asa-tam" x="${W / 2 - 4}" y="${H / 2 - 4}" width="16" height="16" fill="#ffb020" stroke="#000"/>` : ''}</g>` : '')
      + '</g>';
  }
  s += '</g>';
  if (pie) {
    const y = MT + alto;
    s += `<rect x="${ML}" y="${y + 4}" width="${ancho}" height="${pie - 4}" fill="${T.publico}"/>`;
    s += `<text x="${ML + 12}" y="${y + 27}" font-size="11" font-weight="700" fill="${T.cota}" letter-spacing="1">◀ IZQUIERDA</text>`;
    s += `<text x="${ML + ancho - 12}" y="${y + 27}" font-size="11" font-weight="700" text-anchor="end" fill="${T.cota}" letter-spacing="1">DERECHA ▶</text>`;
    s += `<text x="${ML + ancho / 2}" y="${y + 27}" font-size="13" font-weight="800" text-anchor="middle" fill="${T.txt}" letter-spacing="3">${esc$((plot?.textoPublico || 'PÚBLICO').toUpperCase())}</text>`;
  }
  // Escala gráfica (2 m)
  {
    const y = MT + alto + pie + 18, m = Math.min(2, A), L = m * esc;
    s += `<g font-size="10" fill="${T.cota}"><rect x="${ML}" y="${y - 5}" width="${L / 2}" height="5" fill="${T.trazo}"/><rect x="${ML + L / 2}" y="${y - 5}" width="${L / 2}" height="5" fill="${T.fondo}" stroke="${T.trazo}" stroke-width="1"/>`
      + `<text x="${ML}" y="${y + 9}">0</text><text x="${ML + L / 2}" y="${y + 9}" text-anchor="middle">${m / 2} m</text><text x="${ML + L}" y="${y + 9}" text-anchor="middle">${m} m</text></g>`;
    s += `<text x="${ML + ancho}" y="${y + 4}" font-size="9" text-anchor="end" fill="${T.cota}" opacity=".7">Stage Pilot</text>`;
  }
  if (ley.length) {
    const y0 = MT + alto + pie + escala + 18;
    s += `<line x1="${ML}" y1="${y0 - 14}" x2="${ML + ancho}" y2="${y0 - 14}" stroke="${T.rejF}" stroke-width="1"/>`;
    s += `<text x="${ML}" y="${y0 + 2}" font-size="12" font-weight="800" fill="${T.txt}" letter-spacing="1">LEYENDA</text>`;
    ley.forEach(({ n, it }, i) => {
      const x = ML + (i % 2) * (ancho / 2), y = y0 + 22 + Math.floor(i / 2) * 21;
      s += `<circle cx="${x + 9}" cy="${y - 4}" r="${String(n).length > 2 ? 11 : 9}" fill="${T.num}"/><text x="${x + 9}" y="${y - 0.5}" font-size="${String(n).length > 2 ? 8 : 9.5}" font-weight="800" text-anchor="middle" fill="${T.numTxt}">${esc$(n)}</text>`
        + `<text x="${x + 25}" y="${y}" font-size="12" fill="${T.txt}"><tspan font-weight="700">${esc$(it.label || elemento(it.tipo).t)}</tspan>${it.sub ? ` · ${esc$(it.sub)}` : ''}${it.nota ? ` — ${esc$(it.nota)}` : ''}</text>`;
    });
  }
  return raw(s + '</svg>');
}

// ---------- Plantillas ----------
const P = (tipo, x, y, label = '', extra = {}) => ({ id: uid(), tipo, x, y, r: 0, w: elemento(tipo).w, h: elemento(tipo).h, label, ...extra });
export const PLANTILLAS = {
  rock: ['Cuarteto rock', () => ({ ancho: 10, fondo: 7, items: [P('tarima', 5, 2), P('bateria', 5, 2, 'Batería'), P('cuna', 5, 3.5, '', { r: 180 }), P('ampliBajo', 2, 2.4, 'Bajo'), P('ampliGt', 8, 2.4, 'Guitarra'), P('vozJirafa', 2.4, 5.2, 'Bajo – coros'), P('voz', 5, 5.6, 'Voz principal'), P('vozJirafa', 7.6, 5.2, 'Guitarra – coros'), P('cuna', 2.4, 6.3), P('cuna', 5, 6.5), P('cuna', 7.6, 6.3), P('corriente', 2, 3.3), P('corriente', 8, 3.3), P('corriente', 5, 0.8)] })],
  acustico: ['Trío acústico', () => ({ ancho: 6, fondo: 4, items: [P('silla', 1.5, 2, 'Guitarra'), P('acustica', 1.1, 2.3), P('di', 1.9, 2.6), P('voz', 3, 2.8, 'Voz'), P('cajon', 4.5, 2, 'Cajón'), P('pieCorto', 4.5, 2.6), P('cuna', 1.5, 3.5), P('cuna', 3, 3.6), P('cuna', 4.5, 3.5), P('corriente', 3, 0.5)] })],
  vientos: ['Banda con vientos', () => ({ ancho: 12, fondo: 8, items: [P('tarima', 6, 2), P('bateria', 6, 2, 'Batería'), P('tarima', 9.5, 2), P('saxo', 9, 2, 'Saxo'), P('trompeta', 9.8, 1.6, 'Trompeta'), P('trombon', 10.4, 2.3, 'Trombón'), P('ampliBajo', 2.5, 2.4, 'Bajo'), P('teclado', 3, 4.2, 'Teclados'), P('ampliGt', 8.5, 4.5, 'Guitarra'), P('voz', 6, 6.4, 'Voz'), P('cuna', 6, 7.3), P('cuna', 3, 5.3), P('cuna', 8.5, 5.6), P('cunaDoble', 9.7, 3.4)] })],
  dj: ['DJ + voz', () => ({ ancho: 8, fondo: 5, items: [P('tarima', 4, 1.8, '', { w: 3, h: 1.5 }), P('dj', 4, 1.8, 'DJ'), P('vozInal', 4, 3.8, 'MC / voz'), P('sidefill', 1, 1.5), P('sidefill', 7, 1.5), P('cuna', 4, 4.6), P('pantalla', 4, 0.4, 'Pantalla LED')] })],
  orquesta: ['Formación grande', () => ({ ancho: 14, fondo: 9, items: [P('tarima', 7, 1.8, '', { w: 4, h: 2 }), P('bateria', 7, 1.8, 'Batería'), P('percusion', 10, 2, 'Percusión'), P('piano', 3, 3, 'Piano'), P('contrabajo', 5, 3.8, 'Contrabajo'), P('violin', 8, 4.5, 'Violín'), P('cello', 9.5, 4.8, 'Chelo'), P('saxo', 11.5, 4.5, 'Saxo'), P('voz', 7, 7.2, 'Voz'), P('cuna', 7, 8.2), P('cuna', 4, 6), P('cuna', 10, 6.5)] })]
};

// ---------- Editor a pantalla completa ----------
export function abrirEditorPlot(plotInicial, alGuardar) {
  let plot = JSON.parse(JSON.stringify({ ancho: 10, fondo: 8, items: [], tema: 'oscuro', leyenda: false, ...plotInicial }));
  plot.items = (plot.items || []).map((i) => ({ ...i, id: i.id || uid() }));
  let sel = new Set(), zoom = 1, rejilla = true, paso = 0.1, panel = 'paleta', filtro = '', copia = [];
  const pasado = [], futuro = [];
  const foto = () => JSON.stringify(plot);
  const guardarHist = () => { pasado.push(foto()); if (pasado.length > 80) pasado.shift(); futuro.length = 0; };
  const capa = document.createElement('div'); capa.className = 'sp-editor'; capa.setAttribute('role', 'dialog'); capa.setAttribute('aria-label', 'Editor de stage plot');
  document.body.appendChild(capa); document.documentElement.classList.add('sp-abierto');
  const elegidos = () => plot.items.filter((i) => sel.has(i.id));

  const paleta = () => {
    const f = filtro.trim().toLowerCase();
    return h`<div class="sp-buscar"><input type="search" id="sp-buscar" placeholder="Buscar elemento (saxo, cuña, foco…)" value="${filtro}" aria-label="Buscar elemento"></div>
      ${Object.entries(CATEGORIAS_PLOT).map(([cat, nombre]) => {
        const items = Object.entries(ELEMENTOS).filter(([k, e]) => e.cat === cat && (!f || e.t.toLowerCase().includes(f) || k.toLowerCase().includes(f)));
        if (!items.length) return '';
        return h`<details class="sp-cat" ${f || cat === 'bateria' || cat === 'cuerdas' || cat === 'voz' ? 'open' : ''}><summary>${nombre} <small>${items.length}</small></summary>
          <div class="sp-elems">${items.map(([k, e]) => h`<button type="button" class="sp-elem" data-add="${k}" title="${e.t}">${raw(`<svg viewBox="-24 -24 48 48" width="40" height="40">${tintar(dibujo({ tipo: k }, Math.min(40, e.w / Math.max(e.w, e.h) * 40), Math.min(40, e.h / Math.max(e.w, e.h) * 40), TEMAS.claro))}</svg>`)}<span>${e.t}</span></button>`)}</div></details>`;
      })}`;
  };
  const props = () => {
    const els = elegidos();
    if (!els.length) return h`<h3>Escenario</h3>
      <div class="sp-campos">
        <label>Ancho (m)<input type="number" min="2" max="40" step="0.5" data-pl="ancho" value="${plot.ancho}"></label>
        <label>Fondo (m)<input type="number" min="2" max="30" step="0.5" data-pl="fondo" value="${plot.fondo}"></label>
        <label class="ancho">Título del plano<input data-pl="titulo" value="${plot.titulo || ''}" placeholder="p. ej. Gira 2026 · formato completo"></label>
        <label class="ancho">Texto del público<input data-pl="textoPublico" value="${plot.textoPublico || ''}" placeholder="PÚBLICO"></label>
        <label>Estilo<select data-pl="tema"><option value="claro" ${plot.tema !== 'oscuro' ? 'selected' : ''}>Plano técnico (recomendado)</option><option value="oscuro" ${plot.tema === 'oscuro' ? 'selected' : ''}>Oscuro (pantalla)</option></select></label>
        <div class="ancho"><span class="sp-etq">Color del escenario</span><div class="sp-colores">${['', '#ffffff', '#f3efe6', '#e9edf2', '#d9dde3', '#2b2f36', '#1b1d22', '#3b2a1e', '#16324f'].map((c) => h`<button type="button" class="sp-color ${(plot.colorFondo || '') === c ? 'on' : ''}" data-fondo="${c}" style="background:${c || 'transparent'}" aria-label="${c ? 'Escenario ' + c : 'Color del estilo'}">${c ? '' : '↺'}</button>`)}
          <label class="sp-color sp-color-libre" title="Otro color"><input type="color" data-pl="colorFondo" value="${/^#[0-9a-f]{6}$/i.test(plot.colorFondo || '') ? plot.colorFondo : '#ffffff'}" aria-label="Otro color del escenario"></label></div></div>
        <label class="chk"><input type="checkbox" data-pl="leyenda" ${plot.leyenda ? 'checked' : ''}> Leyenda numerada</label>
        <label class="chk"><input type="checkbox" data-pl="publico" ${plot.publico !== false ? 'checked' : ''}> Mostrar zona de público</label>
      </div>
      <h3>Plantillas</h3><div class="sp-plantillas">${Object.entries(PLANTILLAS).map(([k, [t]]) => h`<button type="button" class="btn sm" data-plantilla="${k}">${t}</button>`)}</div>
      <p class="muted mini">Toca un elemento de la paleta para añadirlo. Arrastra para moverlo; con el asa amarilla redonda lo giras y con la cuadrada cambias su tamaño. Mayúsculas + clic para elegir varios.</p>
      <p class="muted mini">Atajos: flechas para mover (Mayús = 50 cm) · Supr para borrar · Ctrl+Z / Ctrl+Y · Ctrl+D duplicar · Ctrl+C / Ctrl+V.</p>`;
    if (els.length > 1) return h`<h3>${els.length} elementos</h3>
      <div class="sp-botones"><button type="button" class="btn sm" data-acc="dup">Duplicar</button><button type="button" class="btn sm" data-acc="alinH">Alinear en fila</button><button type="button" class="btn sm" data-acc="alinV">Alinear en columna</button><button type="button" class="btn sm" data-acc="repartir">Repartir</button><button type="button" class="btn sm danger" data-acc="borrar">Quitar</button></div>
      <h3>Color</h3><div class="sp-colores">${COLORES_PLOT.map((c) => h`<button type="button" class="sp-color" data-color="${c}" style="background:${c || 'transparent'}" aria-label="${c || 'Color original'}">${c ? '' : '↺'}</button>`)}</div>`;
    const it = els[0], e = elemento(it.tipo);
    return h`<h3>${e.t}</h3>
      <div class="sp-campos">
        <label class="ancho">Etiqueta<input data-p="label" value="${it.label || ''}" placeholder="p. ej. Berta – voz" maxlength="60"></label>
        <label class="ancho">Segunda línea<input data-p="sub" value="${it.sub || ''}" placeholder="p. ej. Ch 16 · SM58 · IEM 1" maxlength="60"></label>
        <label class="ancho">Nota (sale en la leyenda)<input data-p="nota" value="${it.nota || ''}" placeholder="p. ej. 2 tomas de 220 V" maxlength="120"></label>
        <label>Nº en la leyenda<input data-p="num" value="${numLeyenda(it.num)}" placeholder="Automático" maxlength="4" inputmode="text"></label>
        ${['caja', 'viento'].includes(e.forma) ? h`<label>Texto dentro<input data-p="sim" value="${it.sim ?? e.s ?? ''}" maxlength="6"></label>` : ''}
        ${e.forma === 'tarima' ? h`<label>Altura<input data-p="alto" value="${it.alto || ''}" placeholder="40 cm"></label>` : ''}
        ${['ampli', 'altavoz', 'grupo', 'teclado'].includes(e.forma) ? h`<label>Piezas<input type="number" min="1" max="8" data-p="n" value="${it.n ?? e.n ?? 1}"></label>` : ''}
        <label>Ancho (m)<input type="number" min="0.05" max="40" step="0.05" data-p="w" value="${it.w}"></label>
        <label>Fondo (m)<input type="number" min="0.05" max="30" step="0.05" data-p="h" value="${it.h}"></label>
        <label>X (m)<input type="number" step="0.05" data-p="x" value="${(+it.x).toFixed(2)}"></label>
        <label>Y (m)<input type="number" step="0.05" data-p="y" value="${(+it.y).toFixed(2)}"></label>
        <label class="ancho">Giro <output>${it.r || 0}°</output><input type="range" min="0" max="359" step="1" data-p="r" value="${it.r || 0}"></label>
        <label>Texto<select data-p="lp">${[['abajo', 'Debajo'], ['arriba', 'Encima'], ['dentro', 'Dentro'], ['oculta', 'Oculto']].map(([v, t]) => h`<option value="${v}" ${(it.lp || (e.forma === 'texto' ? 'dentro' : 'abajo')) === v ? 'selected' : ''}>${t}</option>`)}</select></label>
        <label>Tamaño texto<input type="number" min="8" max="40" data-p="ts" value="${it.ts || 12}"></label>
      </div>
      <h3>Color</h3><div class="sp-colores">${COLORES_PLOT.map((c) => h`<button type="button" class="sp-color ${(it.color || '') === c ? 'on' : ''}" data-color="${c}" style="background:${c || 'transparent'}" aria-label="${c || 'Color original'}">${c ? '' : '↺'}</button>`)}<input type="color" data-p="color" value="${it.color || '#888888'}" aria-label="Otro color"></div>
      <div class="sp-botones">
        <button type="button" class="btn sm" data-acc="rot-">↺ 15°</button><button type="button" class="btn sm" data-acc="rot+">↻ 15°</button><button type="button" class="btn sm" data-acc="rot90">↻ 90°</button>
        <button type="button" class="btn sm" data-acc="flip">Voltear</button><button type="button" class="btn sm" data-acc="menos">− Tamaño</button><button type="button" class="btn sm" data-acc="mas">+ Tamaño</button>
        <button type="button" class="btn sm" data-acc="delante">Traer delante</button><button type="button" class="btn sm" data-acc="detras">Enviar detrás</button>
        <button type="button" class="btn sm" data-acc="lock">${it.lock ? '🔓 Desbloquear' : '🔒 Bloquear'}</button>
        <button type="button" class="btn sm" data-acc="dup">Duplicar</button><button type="button" class="btn sm danger" data-acc="borrar">Quitar</button>
      </div>`;
  };
  const pintarLienzo = () => {
    const box = capa.querySelector('.sp-lienzo-interior'); if (!box) return;
    setHTML(box, svgPlot(plot, { editable: true, sel, rejilla, ancho: 1000 }));
    // Tamaño: «Ajustar» = todo el escenario a la vista (en vertical, en horizontal y en ordenador)
    const cont = capa.querySelector('.sp-lienzo'), svg = box.querySelector('svg');
    const vb = svg?.viewBox?.baseVal, cs = getComputedStyle(cont);
    const dispW = cont.clientWidth - parseFloat(cs.paddingLeft) - parseFloat(cs.paddingRight);
    const dispH = cont.clientHeight - parseFloat(cs.paddingTop) - parseFloat(cs.paddingBottom);
    const ajuste = vb && dispH > 80 ? Math.min(dispW, dispH * vb.width / vb.height) : dispW;
    box.style.width = Math.max(160, ajuste * zoom) + 'px';
    capa.querySelector('#sp-zoom').textContent = Math.round(zoom * 100) + '%';
    capa.querySelector('#sp-deshacer').disabled = !pasado.length; capa.querySelector('#sp-rehacer').disabled = !futuro.length;
    capa.querySelector('#sp-cuenta').textContent = `${plot.items.length} elementos`;
  };
  const pintarPanel = () => { setHTML(capa.querySelector('.sp-props'), props()); };
  const pintarTodo = () => {
    setHTML(capa, h`<header class="sp-barra">
        <strong class="sp-titulo">Stage plot</strong>
        <div class="sp-grupo"><button type="button" class="btn sm" id="sp-deshacer" title="Deshacer (Ctrl+Z)">↶</button><button type="button" class="btn sm" id="sp-rehacer" title="Rehacer (Ctrl+Y)">↷</button></div>
        <div class="sp-grupo"><button type="button" class="btn sm" id="sp-menos" aria-label="Alejar">−</button><span id="sp-zoom">100%</span><button type="button" class="btn sm" id="sp-mas" aria-label="Acercar">+</button><button type="button" class="btn sm" id="sp-ajustar">Ajustar</button></div>
        <div class="sp-grupo"><label class="chk mini"><input type="checkbox" id="sp-rejilla" ${rejilla ? 'checked' : ''}> Rejilla</label>
          <label class="mini">Imán <select id="sp-paso"><option value="0">No</option><option value="0.05">5 cm</option><option value="0.1" selected>10 cm</option><option value="0.25">25 cm</option><option value="0.5">50 cm</option></select></label></div>
        <span class="muted mini" id="sp-cuenta"></span>
        <div class="sp-grupo sp-dcha"><button type="button" class="btn sm" id="sp-png" title="Descargar como imagen PNG">PNG</button><button type="button" class="btn sm" id="sp-svg">SVG</button><button type="button" class="btn sm ghost" id="sp-cancelar">Cancelar</button><button type="button" class="btn sm primary" id="sp-listo">Listo</button></div>
      </header>
      <div class="sp-pestanas"><button type="button" data-panel="paleta" class="${panel === 'paleta' ? 'on' : ''}">＋ Añadir</button><button type="button" data-panel="props" class="${panel === 'props' ? 'on' : ''}">⚙ Editar</button></div>
      <aside class="sp-paleta ${panel === 'paleta' ? 'on' : ''}">${paleta()}</aside>
      <main class="sp-lienzo"><div class="sp-lienzo-interior"></div></main>
      <aside class="sp-props ${panel === 'props' ? 'on' : ''}"></aside>`);
    capa.querySelector('#sp-paso').value = String(paso);
    pintarLienzo(); pintarPanel();
  };
  const cambio = (repintarPanel = true) => { pintarLienzo(); if (repintarPanel) pintarPanel(); };
  const seleccionar = (ids, añadir = false) => { if (!añadir) sel = new Set(); ids.forEach((id) => sel.add(id)); cambio(); if (sel.size && getComputedStyle(capa.querySelector('.sp-pestanas')).display !== 'none') { panel = 'props'; capa.querySelectorAll('[data-panel]').forEach((b) => b.classList.toggle('on', b.dataset.panel === panel)); capa.querySelector('.sp-paleta').classList.remove('on'); capa.querySelector('.sp-props').classList.add('on'); } };
  const ajustarPaso = (v) => (paso ? Math.round(v / paso) * paso : v);
  const lim = (it) => { it.x = Math.min(plot.ancho, Math.max(0, +(+it.x).toFixed(3))); it.y = Math.min(plot.fondo, Math.max(0, +(+it.y).toFixed(3))); };
  const añadir = (tipo) => {
    if (plot.items.length >= 400) return toast('Máximo 400 elementos', 'error');
    guardarHist();
    const e = elemento(tipo); let x = plot.ancho / 2, y = plot.fondo / 2;
    while (plot.items.some((i) => Math.abs(i.x - x) < 0.2 && Math.abs(i.y - y) < 0.2)) { x += 0.4; y += 0.3; if (x > plot.ancho) x = 0.5; if (y > plot.fondo) y = 0.5; }
    const it = { id: uid(), tipo, x, y, r: 0, w: e.w, h: e.h, label: '' };
    plot.items.push(it); seleccionar([it.id]);
  };
  const deshacer = () => { if (!pasado.length) return; futuro.push(foto()); plot = JSON.parse(pasado.pop()); sel = new Set([...sel].filter((id) => plot.items.some((i) => i.id === id))); cambio(); };
  const rehacer = () => { if (!futuro.length) return; pasado.push(foto()); plot = JSON.parse(futuro.pop()); cambio(); };
  const accion = (acc) => {
    const els = elegidos(); if (!els.length) return;
    guardarHist();
    if (acc === 'borrar') { plot.items = plot.items.filter((i) => !sel.has(i.id)); sel = new Set(); }
    if (acc === 'dup') { const nuevos = els.map((i) => ({ ...i, id: uid(), x: i.x + 0.4, y: i.y + 0.4, lock: false })); nuevos.forEach(lim); plot.items.push(...nuevos); sel = new Set(nuevos.map((i) => i.id)); }
    for (const it of els) {
      if (acc === 'rot+') it.r = ((+it.r || 0) + 15) % 360;
      if (acc === 'rot-') it.r = ((+it.r || 0) + 345) % 360;
      if (acc === 'rot90') it.r = ((+it.r || 0) + 90) % 360;
      if (acc === 'flip') it.flip = !it.flip;
      if (acc === 'mas' || acc === 'menos') { const f = acc === 'mas' ? 1.15 : 1 / 1.15; it.w = +(it.w * f).toFixed(2); it.h = +(it.h * f).toFixed(2); }
      if (acc === 'lock') it.lock = !it.lock;
    }
    if (acc === 'delante') { plot.items = plot.items.filter((i) => !sel.has(i.id)).concat(els); }
    if (acc === 'detras') { plot.items = els.concat(plot.items.filter((i) => !sel.has(i.id))); }
    if (acc === 'alinH') { const y = els[0].y; els.forEach((i) => { i.y = y; }); }
    if (acc === 'alinV') { const x = els[0].x; els.forEach((i) => { i.x = x; }); }
    if (acc === 'repartir' && els.length > 2) { const o = [...els].sort((a, b) => a.x - b.x), x0 = o[0].x, x1 = o.at(-1).x; o.forEach((i, k) => { i.x = +(x0 + (x1 - x0) * k / (o.length - 1)).toFixed(2); }); }
    cambio();
  };
  let tRes = 0; const alRedimensionar = () => { clearTimeout(tRes); tRes = setTimeout(() => capa.isConnected && pintarLienzo(), 120); };
  window.addEventListener('resize', alRedimensionar); window.addEventListener('orientationchange', alRedimensionar);
  const cerrar = () => { capa.remove(); document.documentElement.classList.remove('sp-abierto'); document.removeEventListener('keydown', teclas); window.removeEventListener('resize', alRedimensionar); window.removeEventListener('orientationchange', alRedimensionar); };
  const exportar = async (formato) => {
    const base = String(svgPlot(plot, { tema: plot.tema === 'oscuro' ? 'oscuro' : 'claro', ancho: 1600, rejilla }));
    const svg = base.replace('width="100%"', `width="${(base.match(/viewBox="0 0 (\d+(?:\.\d+)?)/) || [0, 1700])[1]}"`);
    const nombre = (plot.titulo || 'stage-plot').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'stage-plot';
    const descargar = (url, ext) => { const a = document.createElement('a'); a.href = url; a.download = `${nombre}.${ext}`; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 30000); };
    const blobSvg = new Blob([svg], { type: 'image/svg+xml' });
    if (formato === 'svg') return descargar(URL.createObjectURL(blobSvg), 'svg');
    const img = new Image(); const url = URL.createObjectURL(blobSvg);
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const vb = svg.match(/viewBox="0 0 (\d+(?:\.\d+)?) (\d+(?:\.\d+)?)"/);
    const cv = document.createElement('canvas'); cv.width = +vb[1]; cv.height = Math.round(+vb[2]);
    const cx = cv.getContext('2d'); cx.fillStyle = plot.tema === 'oscuro' ? '#1d1f24' : '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
    URL.revokeObjectURL(url);
    cv.toBlob((b) => descargar(URL.createObjectURL(b), 'png'), 'image/png');
  };
  function teclas(e) {
    if (!capa.isConnected) return;
    const enCampo = /INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName);
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'z' && !enCampo) { e.preventDefault(); e.shiftKey ? rehacer() : deshacer(); return; }
    if (mod && e.key.toLowerCase() === 'y' && !enCampo) { e.preventDefault(); rehacer(); return; }
    if (enCampo) return;
    if (e.key === 'Escape') { if (sel.size) { sel = new Set(); cambio(); } return; }
    if (!sel.size) return;
    if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); accion('borrar'); return; }
    if (mod && e.key.toLowerCase() === 'd') { e.preventDefault(); accion('dup'); return; }
    if (mod && e.key.toLowerCase() === 'c') { copia = elegidos().map((i) => ({ ...i })); toast(`${copia.length} copiado(s)`); return; }
    if (mod && e.key.toLowerCase() === 'v' && copia.length) { guardarHist(); const n = copia.map((i) => ({ ...i, id: uid(), x: i.x + 0.5, y: i.y + 0.5 })); n.forEach(lim); plot.items.push(...n); sel = new Set(n.map((i) => i.id)); cambio(); return; }
    const d = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] }[e.key];
    if (d) { e.preventDefault(); guardarHist(); const m = e.shiftKey ? 0.5 : (paso || 0.05); elegidos().filter((i) => !i.lock).forEach((i) => { i.x += d[0] * m; i.y += d[1] * m; lim(i); }); cambio(false); }
  }
  document.addEventListener('keydown', teclas);

  capa.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.add) return añadir(b.dataset.add);
    if (b.dataset.panel) { panel = b.dataset.panel; capa.querySelectorAll('[data-panel]').forEach((x) => x.classList.toggle('on', x === b)); capa.querySelector('.sp-paleta').classList.toggle('on', panel === 'paleta'); capa.querySelector('.sp-props').classList.toggle('on', panel === 'props'); pintarLienzo(); return; }
    if (b.dataset.acc) return accion(b.dataset.acc);
    if ('fondo' in b.dataset) { guardarHist(); if (b.dataset.fondo) plot.colorFondo = b.dataset.fondo; else delete plot.colorFondo; return cambio(); }
    if ('color' in b.dataset) { guardarHist(); elegidos().forEach((i) => { if (b.dataset.color) i.color = b.dataset.color; else delete i.color; }); return cambio(); }
    if (b.dataset.plantilla) {
      if (plot.items.length && !await confirmar('Usar plantilla', 'Se sustituye el plano actual por la plantilla (puedes deshacerlo).', 'Usar plantilla')) return;
      guardarHist(); const t = PLANTILLAS[b.dataset.plantilla][1](); plot = { ...plot, ...t }; sel = new Set(); return cambio();
    }
    switch (b.id) {
      case 'sp-deshacer': return deshacer();
      case 'sp-rehacer': return rehacer();
      case 'sp-mas': zoom = Math.min(4, zoom * 1.25); return pintarLienzo();
      case 'sp-menos': zoom = Math.max(0.4, zoom / 1.25); return pintarLienzo();
      case 'sp-ajustar': zoom = 1; return pintarLienzo();
      case 'sp-png': try { await exportar('png'); } catch (er) { toast('No se pudo exportar: ' + er.message, 'error'); } return;
      case 'sp-svg': return exportar('svg');
      case 'sp-cancelar': if (pasado.length && !await confirmar('Salir sin guardar', 'Perderás los cambios del stage plot.', 'Salir', 'danger')) return; return cerrar();
      case 'sp-listo': plot.items.forEach(lim); alGuardar(JSON.parse(foto())); return cerrar();
    }
  });
  capa.addEventListener('input', (e) => {
    const t = e.target;
    if (t.id === 'sp-buscar') { filtro = t.value; setHTML(capa.querySelector('.sp-paleta'), paleta()); const i = capa.querySelector('#sp-buscar'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); return; }
    if (t.dataset.p === 'r') { const it = elegidos()[0]; if (it) { it.r = +t.value; t.previousElementSibling.textContent = it.r + '°'; pintarLienzo(); } }
  });
  capa.addEventListener('change', (e) => {
    const t = e.target;
    if (t.id === 'sp-rejilla') { rejilla = t.checked; return pintarLienzo(); }
    if (t.id === 'sp-paso') { paso = +t.value; return; }
    if (t.dataset.pl) {
      guardarHist(); const k = t.dataset.pl;
      if (k === 'ancho' || k === 'fondo') { plot[k] = Math.min(k === 'ancho' ? 40 : 30, Math.max(2, +t.value || 2)); plot.items.forEach(lim); }
      else if (k === 'leyenda') plot.leyenda = t.checked; else if (k === 'publico') plot.publico = t.checked; else if (k === 'colorFondo') { if (/^#[0-9a-f]{6}$/i.test(t.value)) plot.colorFondo = t.value; } else plot[k] = t.value.slice(0, 60);
      return cambio();
    }
    if (t.dataset.p) {
      const it = elegidos()[0]; if (!it) return; guardarHist(); const k = t.dataset.p;
      if (['w', 'h'].includes(k)) it[k] = Math.max(0.05, Math.min(40, +t.value || 0.1));
      else if (['x', 'y'].includes(k)) { it[k] = +t.value || 0; lim(it); }
      else if (['ts', 'n', 'r'].includes(k)) it[k] = +t.value;
      else if (k === 'color') it.color = t.value;
      else if (k === 'num') { const v = numLeyenda(t.value); if (v) it.num = v; else delete it.num; if (v && !plot.leyenda) plot.leyenda = true; }
      else it[k] = t.value.slice(0, k === 'nota' ? 120 : 60);
      return cambio(k !== 'label' && k !== 'sub' && k !== 'nota' && k !== 'sim' && k !== 'alto');
    }
  });

  // Arrastrar, girar y cambiar tamaño (ratón, dedo o lápiz)
  let arr = null;
  const punto = (svg, ev) => { const pt = svg.createSVGPoint(); pt.x = ev.clientX; pt.y = ev.clientY; const p = pt.matrixTransform(svg.getScreenCTM().inverse()); const esc = +svg.dataset.esc, ox = +svg.dataset.ox || 0, oy = +svg.dataset.oy || 0; return { x: (p.x - ox) / esc, y: (p.y - oy) / esc }; };
  capa.addEventListener('pointerdown', (e) => {
    const svg = e.target.closest('svg.plot.editable'); if (!svg) return;
    const g = e.target.closest('.pl-item');
    if (!g) { if (sel.size) { sel = new Set(); cambio(); } return; }
    const id = g.dataset.id, it = plot.items.find((i) => i.id === id); if (!it) return;
    const p = punto(svg, e);
    if (e.target.closest('.asa-rot')) arr = { modo: 'rot', it, svg, antes: foto() };
    else if (e.target.closest('.asa-tam')) arr = { modo: 'tam', it, svg, antes: foto() };
    else {
      if (e.shiftKey) { sel.has(id) ? sel.delete(id) : sel.add(id); cambio(); return; }
      if (!sel.has(id)) { sel = new Set([id]); cambio(); }
      const mover = elegidos().filter((i) => !i.lock);
      arr = { modo: 'mover', svg, p0: p, ini: mover.map((i) => ({ i, x: i.x, y: i.y })), antes: foto() };
    }
    capa.setPointerCapture?.(e.pointerId); e.preventDefault();
  });
  capa.addEventListener('pointermove', (e) => {
    if (!arr) return;
    // El lienzo se vuelve a dibujar en cada movimiento: se mide siempre sobre el dibujo que está en pantalla
    const svgActual = capa.querySelector('.sp-lienzo-interior svg.plot') || arr.svg;
    const p = punto(svgActual, e);
    if (arr.modo === 'mover') { arr.ini.forEach(({ i, x, y }) => { i.x = ajustarPaso(x + p.x - arr.p0.x); i.y = ajustarPaso(y + p.y - arr.p0.y); lim(i); }); }
    if (arr.modo === 'rot') { let a = Math.atan2(p.y - arr.it.y, p.x - arr.it.x) * 180 / Math.PI + 90; a = (a + 360) % 360; arr.it.r = e.shiftKey ? Math.round(a) : Math.round(a / 15) * 15 % 360; }
    if (arr.modo === 'tam') { const rad = -(arr.it.r || 0) * Math.PI / 180, dx = p.x - arr.it.x, dy = p.y - arr.it.y; const lx = dx * Math.cos(rad) - dy * Math.sin(rad), ly = dx * Math.sin(rad) + dy * Math.cos(rad); arr.it.w = Math.max(0.05, +(Math.abs(lx) * 2).toFixed(2)); arr.it.h = Math.max(0.05, +(Math.abs(ly) * 2).toFixed(2)); }
    arr.movido = true; pintarLienzo();
  });
  const soltar = () => { if (!arr) return; if (arr.movido) { pasado.push(arr.antes); futuro.length = 0; pintarPanel(); } arr = null; pintarLienzo(); };
  capa.addEventListener('pointerup', soltar); capa.addEventListener('pointercancel', soltar);
  // Zoom con la rueda (Ctrl) o pellizco del trackpad
  capa.addEventListener('wheel', (e) => { if (!e.ctrlKey || !e.target.closest('.sp-lienzo')) return; e.preventDefault(); zoom = Math.min(4, Math.max(0.4, zoom * (e.deltaY < 0 ? 1.1 : 1 / 1.1))); pintarLienzo(); }, { passive: false });

  pintarTodo();
  return { cerrar };
}
