// SIMULACIÓN «BANDA COMPLETA» (solo administrador): una oficina y una banda ficticias con TODOS los campos
// de la app rellenos, para ver cómo queda cada pantalla. Va marcada como simulación (oficina «SIM ·»,
// correos @simulacion.invalid) y se borra con «Borrar la simulación».
import { state, interno, datosCompartidos } from './db.js';
import { PLANTILLA_PRE } from './views/preproduccion.js';

const DOM = '@simulacion.invalid';
const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return d.toISOString().slice(0, 10); };
const COLOR = '#ff6b2c';
export const hayCompleta = () => Object.values(state.oficinas).some((o) => o.simulacion && o.completa);

// ---------- Imágenes y PDF generados en el dispositivo ----------
function lienzo(w, hh) { const c = document.createElement('canvas'); c.width = w; c.height = hh; return [c, c.getContext('2d')]; }
const aImagen = (c, q) => { const d = c.toDataURL('image/webp', q); return d.startsWith('data:image/webp') ? d : c.toDataURL('image/jpeg', q); };
function logoFaro(color) {
  const [c, x] = lienzo(256, 256);
  x.fillStyle = '#101216'; x.beginPath(); x.arc(128, 128, 122, 0, Math.PI * 2); x.fill();
  x.fillStyle = color; x.globalAlpha = 0.35; x.beginPath(); x.moveTo(128, 92); x.lineTo(256, 40); x.lineTo(256, 140); x.fill(); x.beginPath(); x.moveTo(128, 92); x.lineTo(0, 40); x.lineTo(0, 140); x.fill();
  x.globalAlpha = 1; x.fillStyle = '#f2f2f2'; x.beginPath(); x.moveTo(108, 210); x.lineTo(116, 96); x.lineTo(140, 96); x.lineTo(148, 210); x.fill();
  x.fillStyle = color; x.fillRect(112, 130, 32, 14); x.fillRect(110, 170, 36, 14); x.beginPath(); x.arc(128, 86, 16, 0, Math.PI * 2); x.fill();
  x.strokeStyle = color; x.lineWidth = 10; x.beginPath(); x.arc(128, 128, 116, 0, Math.PI * 2); x.stroke();
  return aImagen(c, 0.85);
}
function portadaFaro(color) {
  const [c, x] = lienzo(1200, 480);
  const g = x.createLinearGradient(0, 0, 0, 480); g.addColorStop(0, '#07090c'); g.addColorStop(1, '#2a1208'); x.fillStyle = g; x.fillRect(0, 0, 1200, 480);
  x.fillStyle = color; x.globalAlpha = 0.22; x.beginPath(); x.moveTo(930, 150); x.lineTo(0, 0); x.lineTo(0, 330); x.fill(); x.globalAlpha = 1;
  x.fillStyle = '#e9e9e9'; x.beginPath(); x.moveTo(905, 470); x.lineTo(915, 170); x.lineTo(945, 170); x.lineTo(955, 470); x.fill(); x.fillStyle = color; x.beginPath(); x.arc(930, 160, 22, 0, Math.PI * 2); x.fill();
  x.fillStyle = '#fff'; x.font = 'bold 96px sans-serif'; x.textBaseline = 'middle'; x.fillText('LOS FAROS DEL SUR', 60, 230);
  x.fillStyle = color; x.font = 'bold 34px sans-serif'; x.fillText('GIRA «MAREA ALTA» 2026–2027', 64, 316);
  return aImagen(c, 0.7);
}
function logoOficina() {
  const [c, x] = lienzo(256, 256);
  x.fillStyle = '#0f1a24'; x.fillRect(0, 0, 256, 256); x.strokeStyle = '#4fc3f7'; x.lineWidth = 12; x.strokeRect(22, 22, 212, 212);
  x.fillStyle = '#fff'; x.font = 'bold 110px sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('FP', 128, 136);
  return aImagen(c, 0.85);
}
// PDF de 1 página hecho a mano (con su tabla xref), para probar el «PDF original» del rider
function pdfRider() {
  const lineas = ['RIDER TECNICO - LOS FAROS DEL SUR (SIMULACION)', 'Gira Marea Alta 2026-2027', '', '1. Montaje, prueba y show: 30 + 45 + 45 min. Show 80 min.', '2. Sistema de audio: line array, 105 dB, frontfill si boca > 8 m.',
    '3. FOH: Yamaha CL/QL, DiGiCo SD, Allen & Heath dLive. NO: TF1, Ui16.', '4. Monitores: rack propio, 2 IEM Sennheiser G4 (rango G).', '5. Luces: tecnica propia, Avolites T3, Art-Net, hazer base agua.',
    '6. Escenario: tarimas 2x2 a 40 cm con ruedas, 3 telones.', '7. Lista de canales: 32 canales (ver la app).', '8. Hospitality: 8 personas, 1 menu vegetariano.', '', 'Documento ficticio generado por la simulacion de Stage Pilot.'];
  const txt = 'BT /F1 13 Tf 50 790 Td 17 TL ' + lineas.map((l) => `(${l.replace(/[()\\]/g, '')}) Tj T*`).join(' ') + ' ET';
  const objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
    '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Resources << /Font << /F1 4 0 R >> >> /Contents 5 0 R >>',
    '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>', `<< /Length ${txt.length} >>\nstream\n${txt}\nendstream`];
  let s = '%PDF-1.4\n'; const off = [];
  objs.forEach((o, i) => { off.push(s.length); s += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = s.length;
  s += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n` + off.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('') + `trailer\n<< /Size ${objs.length + 1} /Root 1 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  return { b64: btoa(s), bytes: s.length };
}

// Plano de iluminación ficticio dibujado en el dispositivo (para probar los adjuntos del rider)
function planoLuces() {
  const [c, x] = lienzo(1400, 900);
  x.fillStyle = '#ffffff'; x.fillRect(0, 0, 1400, 900);
  x.strokeStyle = '#999'; x.lineWidth = 1; for (let i = 0; i <= 14; i++) { x.beginPath(); x.moveTo(100 + i * 85, 120); x.lineTo(100 + i * 85, 780); x.stroke(); }
  x.fillStyle = '#111'; x.font = 'bold 34px sans-serif'; x.fillText('PLANO DE ILUMINACIÓN · LOS FAROS DEL SUR (SIMULACIÓN)', 60, 70);
  x.font = '20px sans-serif'; x.fillText('Mesa Avolites T3 · Art-Net · 4 universos + 1 de la banda · hazer base agua', 60, 100);
  const truss = (y, txt) => { x.strokeStyle = '#333'; x.lineWidth = 14; x.beginPath(); x.moveTo(140, y); x.lineTo(1260, y); x.stroke(); x.fillStyle = '#333'; x.font = 'bold 18px sans-serif'; x.fillText(txt, 1275, y + 6); };
  truss(200, 'TRUSS TRASERO'); truss(430, 'TRUSS MEDIO'); truss(640, 'TRUSS FRONTAL');
  const fijo = (cx, cy, color, n) => { x.fillStyle = color; x.beginPath(); x.arc(cx, cy, 20, 0, Math.PI * 2); x.fill(); x.strokeStyle = '#000'; x.lineWidth = 2; x.stroke(); x.fillStyle = '#000'; x.font = 'bold 14px sans-serif'; x.textAlign = 'center'; x.fillText(String(n), cx, cy + 40); x.textAlign = 'left'; };
  let n = 1; [260, 420, 580, 820, 980, 1140].forEach((cx) => fijo(cx, 200, '#ff3fa4', n++));
  [300, 500, 700, 900, 1100].forEach((cx) => fijo(cx, 430, '#2f7de1', n++));
  [220, 360, 500, 640, 780, 920, 1060, 1200].forEach((cx) => fijo(cx, 640, '#f4c430', n++));
  x.fillStyle = '#111'; x.font = '18px sans-serif';
  [['#ff3fa4', 'Cabeza móvil spot (1–6)'], ['#2f7de1', 'Wash LED (7–11)'], ['#f4c430', 'PAR LED frontal (12–19)']].forEach(([col, t], i) => { x.fillStyle = col; x.fillRect(80 + i * 420, 830, 26, 26); x.fillStyle = '#111'; x.fillText(t, 116 + i * 420, 850); });
  return c.toDataURL('image/png');
}

// ---------- Contenido ----------
const MIEMBROS = [
  { nombre: 'Berta Llorente', funcion: 'Voz', telefono: '600 210 001', dieta: 'Vegetariana', email: 'berta' + DOM, emergencia: 'Marta (hermana) · 600 999 001' },
  { nombre: 'Pol Arnau', funcion: 'Bajo', telefono: '600 210 002', dieta: '' },
  { nombre: 'Climent Ros', funcion: 'Guitarra', telefono: '600 210 003', dieta: 'Sin gluten' },
  { nombre: 'Quel Vidal', funcion: 'Batería', telefono: '600 210 004', dieta: '' },
  { nombre: 'Pep Soler', funcion: 'Guitarra y coros', telefono: '600 210 005', dieta: 'Alergia a frutos secos' },
  { nombre: 'Nuria Gil', funcion: 'Técnica de luces', telefono: '600 210 006', dieta: 'Vegana' },
  { nombre: 'Marcos Peña', funcion: 'Técnico de sonido', telefono: '600 210 007', dieta: '' },
  { nombre: 'Elena Bravo', funcion: 'Tour manager', telefono: '600 210 008', dieta: '' }
];
const CANALES = [
  ['1', 'Bombo IN', 'Shure Beta 91A', 'Batería', '—', ''], ['2', 'Bombo OUT', 'Shure Beta 52', 'Batería', 'Corto', ''], ['3', 'Caja arriba', 'Shure SM57', 'Batería', 'Corto', ''],
  ['4', 'Caja abajo', 'Sennheiser e904', 'Batería', 'Corto', 'Fase invertida'], ['5', 'Charles', 'Neumann KM184', 'Batería', 'Corto', ''], ['6', 'Tom', 'Sennheiser e904', 'Batería', 'Clip', ''],
  ['7', 'Base', 'Sennheiser MD421', 'Batería', 'Mediano', ''], ['8', 'OH L', 'AKG C414', 'Batería', 'Alto jirafa', ''], ['9', 'OH R', 'AKG C414', 'Batería', 'Alto jirafa', ''],
  ['10', 'Bajo DI', 'XLR (rack)', 'Izquierda', '—', 'Sale de nuestro rack'], ['11', 'Bajo micro', 'Sennheiser e602', 'Izquierda', 'Corto', ''], ['12', 'Synth L', 'XLR', 'Trasera centro', '—', ''],
  ['13', 'Synth R', 'XLR', 'Trasera centro', '—', ''], ['14', 'Guitarra L', 'XLR', 'Izquierda', '—', 'Modelador'], ['15', 'Guitarra C', 'Sennheiser e906', 'Centro', 'Corto', ''],
  ['16', 'Guitarra R', 'XLR', 'Derecha', '—', 'Modelador'], ['17', 'Acústica', 'DI activa', 'Centro', '—', 'Solo en 3 temas'], ['18', 'Voz L', 'Shure SM58', 'Izquierda', 'Alto jirafa', 'No inalámbrico'],
  ['19', 'Voz principal', 'Shure SM58 inalámbrico', 'Centro', 'Alto recto', 'Banda G'], ['20', 'Voz R', 'Shure SM58', 'Derecha', 'Alto jirafa', 'No inalámbrico'], ['21', 'Voz spare', 'Shure SM58 inalámbrico', 'Centro', 'Alto recto', ''],
  ['22', 'Secuencias rítmica L', '—', 'Rack', '—', 'Entra directo a nuestro rack'], ['23', 'Secuencias rítmica R', '—', 'Rack', '—', 'Entra directo a nuestro rack'], ['24', 'Secuencias armonía L', '—', 'Rack', '—', ''],
  ['25', 'Secuencias armonía R', '—', 'Rack', '—', ''], ['26', 'Coros pregrabados L', '—', 'Rack', '—', ''], ['27', 'Coros pregrabados R', '—', 'Rack', '—', ''],
  ['28', 'Click', '—', 'Rack', '—', 'No sale a P.A.'], ['29', 'MIDI synth', 'XLR', 'Trasera centro', '—', 'Solo MIDI'], ['30', 'MIDI guitarra', 'XLR', 'Izquierda', '—', 'Solo MIDI'],
  ['31', 'Ambiente público L', 'Condensador', 'Junto a monitores', 'Corto', 'Marcado AMB L'], ['32', 'Ambiente público R', 'Condensador', 'Junto a monitores', 'Corto', 'Marcado AMB R']
].map(([canal, instrumento, micro, posicion, soporte, notas]) => ({ canal, instrumento, micro, posicion, soporte, notas }));
const PLOT = { ancho: 12, fondo: 8, items: [
  ['t1', 'tarima', 6, 2.2, 0, 2, 2, 'Tarima batería 2×2 a 40 cm'], ['b1', 'bateria', 6, 2.2, 0, 2.2, 2, 'Batería – Quel'], ['m1', 'cuna', 6, 3.6, 180, 0.7, 0.5, 'Cuña batería'],
  ['t2', 'tarima', 3, 2.2, 0, 2, 2, 'Tarima synth'], ['k1', 'teclado', 3, 2.2, 0, 1.4, 0.5, 'Synth – Pep'], ['t3', 'tarima', 9, 2.2, 0, 2, 2, 'Tarima rack'], ['r1', 'rack', 9, 2.2, 0, 0.7, 0.7, 'Rack monitores e IEM'],
  ['a1', 'ampliBajo', 1.3, 4.2, 0, 0.9, 0.6, 'Bajo – Pol'], ['a2', 'ampliGt', 10.7, 4.2, 0, 0.8, 0.45, 'Guitarra – Climent'],
  ['v1', 'voz', 2.6, 6, 0, 0.45, 0.45, 'Voz L – Pol'], ['v2', 'voz', 6, 6.4, 0, 0.45, 0.45, 'Voz principal – Berta'], ['v3', 'voz', 9.4, 6, 0, 0.45, 0.45, 'Voz R – Climent'],
  ['i1', 'iem', 6.8, 6.4, 0, 0.4, 0.4, 'Pala IEM'], ['c1', 'cuna', 2.6, 7.2, 0, 0.7, 0.5, ''], ['c2', 'cuna', 9.4, 7.2, 0, 0.7, 0.5, ''],
  ['p1', 'corriente', 1.3, 3.2, 0, 0.4, 0.4, '220 V'], ['p2', 'corriente', 10.7, 3.2, 0, 0.4, 0.4, '220 V'], ['p3', 'corriente', 6, 1, 0, 0.4, 0.4, '220 V'],
  ['d1', 'di', 4.5, 5.2, 0, 0.3, 0.3, 'DI acústica'], ['s1', 'sidefill', 0.6, 6.8, 0, 0.9, 0.9, 'Sidefill L'], ['s2', 'sidefill', 11.4, 6.8, 0, 0.9, 0.9, 'Sidefill R'],
  ['tl1', 'telon', 3, 0.3, 0, 1.5, 0.15, 'Telón izq.'], ['tl2', 'telon', 6, 0.3, 0, 1.5, 0.15, 'Telón centro'], ['tl3', 'telon', 9, 0.3, 0, 1.5, 0.15, 'Telón der.'],
  ['x1', 'texto', 6, 4.6, 0, 1.2, 0.4, 'Zona de paso libre']
].map(([id, tipo, x, y, r, w, hh, label]) => ({ id, tipo, x, y, r, w, h: hh, label })), leyenda: true, titulo: 'LOS FAROS DEL SUR · STAGE PLOT 2026' };
const SECCIONES = [
  ['Sistema de audio', 'El sistema debe cubrir todo el recinto de forma homogénea a 105–108 dB sin distorsión.\nLine array obligatorio. Marcas por orden de preferencia: L-Acoustics, d&b, Adamson, Meyer, Nexo, RCF.\nFrontfill alineado con el sistema principal cuando la boca supere 8 m.\nNo se insertan limitadores sin conocimiento de nuestro técnico.'],
  ['Control (F.O.H.)', 'Centrado, en triángulo con el sistema y vallado. En exteriores de día, con carpa.\nMesas aceptadas: Yamaha Rivage/CL/QL, DiGiCo Quantum/SD, Allen & Heath dLive, Midas M32.\nNO aceptadas: Yamaha TF1, Soundcraft Ui16, DiGiCo S21.\nAsistente del proveedor durante prueba y show.'],
  ['Monitores / IEM', 'Viajamos con rack propio con splitter, a menos de 8 m del patch local. Entregamos 3 mangueras de 8 canales.\n2 sistemas IEM Sennheiser G4 en rango G: escaneo previo, 2 frecuencias principales y 2 de backup.\n2 sidefills top + sub, si es posible.'],
  ['Iluminación', 'Viajamos con técnica de luces. Rider de iluminación, patch y plano 2 semanas antes.\nMesa Avolites T3, Art-Net o sACN, máximo 4 universos + 1 extra para nuestro material.\nHazer con ventilador y líquido de base agua. Nada de humo de glicol o aceite.\nOscuridad total durante el show.'],
  ['Escenario', 'Set de tarimas 2×2 m con ruedas a 40 cm.\n3 telones de 1,5 × 6 m sobre fondo negro, en barra o truss a motor independiente.\nRegleta de 6 tomas de 220 V en el puesto de cada músico.\nAcceso al escenario solo crew y técnicos locales. Vestimenta negra en escenario.'],
  ['Requisitos especiales', 'Microfonía de batería de uso exclusivo para la banda, si es posible.\nLas líneas MIDI pueden pasar por cajetín de escenario.\nPlano de escenario exclusivo: ninguna otra banda del mismo día con la misma disposición.'],
  ['Hospitality: catering y camerino', 'Viajamos 8 personas (banda + sonido + luces + tour manager).\nCamerino limpio con espejo, sillas, sofá, luz y salida directa a escenario.\nCatering sólido: tortilla casera, embutido, pan de barra, tomates naturales, hummus, fruta y frutos secos (OJO: alergia a frutos secos, servirlos aparte).\nLíquido: 48 cervezas, zumos, refrescos, bebida energética, agua en todo momento.\n1 menú vegetariano, 1 vegano y 1 sin gluten.\nMesa con luz y corriente para el merchandising.'],
  ['Alojamiento y parking', 'Hotel privado y exclusivo, mínimo 3 estrellas.\n2 habitaciones dobles, 1 triple y 1 individual.\n2 plazas de aparcamiento para furgonetas junto a la carga.']
].map(([titulo, texto], i) => ({ id: 'sec' + i, titulo, texto }));
const CONTACTOS = [
  { funcion: 'Management y booking', nombre: 'Elena Bravo', telefono: '+34 600 210 008', email: 'elena.bravo' + DOM },
  { funcion: 'Producción técnica', nombre: 'Sergio Marín', telefono: '+34 600 210 009', email: 'produccion.faros' + DOM },
  { funcion: 'Técnico de sonido', nombre: 'Marcos Peña', telefono: '+34 600 210 007', email: 'sonido.faros' + DOM },
  { funcion: 'Técnica de luces', nombre: 'Nuria Gil', telefono: '+34 600 210 006', email: 'luces.faros' + DOM }
];

export async function crearBandaCompleta(alAvanzar = () => {}) {
  if (!state.esSuper) throw new Error('Solo el administrador puede crear la simulación');
  if (hayCompleta()) throw new Error('Ya existe la banda completa. Borra la simulación antes de crear otra.');
  const { F, db, firma, escribir } = interno;
  const yo = firma(); const meta = { createdAt: F.serverTimestamp(), createdBy: state.email };
  let b = F.writeBatch(db), n = 0, total = 0;
  const flush = async () => { if (n) { await escribir(b.commit()); total += n; } b = F.writeBatch(db); n = 0; };
  const set = async (ref, data) => { b.set(ref, data); if (++n >= 400) await flush(); };
  const nuevo = (...p) => F.doc(F.collection(db, ...p));

  alAvanzar('Creando la oficina…');
  const of = nuevo('oficinas'); const oid = of.id;
  const logoOf = logoOficina(); const marcaOf = { estetica: 'hielo', acento: '#4fc3f7', titulos: 'cartel' };
  const contactoOf = '911 222 333 · oficina@faro.simulacion.invalid';
  await set(of, { nombre: 'SIM · Faro Producciones (banda completa)', contacto: contactoOf, placesKey: '', simulacion: true, completa: true, logoUrl: logoOf, marca: marcaOf, ...yo });
  const equipo = [['responsable', 'Irene Faro'], ['editor', 'Hugo Montes'], ['editor', 'Sergio Marín'], ['consulta', 'Clara Ruiz']];
  for (const [k, [rol, nom]] of equipo.entries()) {
    const email = `${nom.toLowerCase().normalize('NFD').replace(/[^a-z ]/g, '').replace(' ', '.')}.${k}${DOM}`;
    await set(F.doc(db, 'oficinas', oid, 'staff', email), { email, nombre: nom, rol, ...yo });
    await set(F.doc(db, 'staffIdx', `${email}__${oid}`), { email, oficina: oid, rol, ...yo });
  }
  await set(F.doc(db, 'oficinas', oid, 'ajustes', 'autorrelleno'), {
    correos: ['booking@faro.simulacion.invalid', 'produccion@faro.simulacion.invalid'], busqueda: 'from:(promotor OR sala OR festival) newer_than:90d',
    mapa: { 'persona de contacto': 'venue.contacto', 'hora de llegada': '@horario', 'jefe de produccion': '@contacto', 'hotel asignado': 'hotel.nombre', 'n de habitaciones': '@notas', 'catering banda': 'catering' }, ...yo
  });

  // Directorio: una ficha de cada tipo, con todo
  alAvanzar('Directorio, vehículos y material…');
  const nota = (texto, d) => ({ id: 'n' + Math.random().toString(36).slice(2, 7), fecha: new Date(Date.now() - d * 864e5).toISOString(), autor: 'Irene Faro', email: 'irene' + DOM, texto });
  const dir = {
    sala: { nombre: 'Sala Tribeca (sim)', categoria: 'sala', ciudad: 'Oviedo', direccion: 'Calle Ficticia del Puerto 12, 33001 Oviedo', aforo: '650', contacto: 'Elías (jefe de sala)', telefono: '699 000 485', email: 'sala.tribeca' + DOM,
      web: 'https://example.com/sala', url: 'https://maps.google.com/?q=Oviedo', tecnica: 'Muelle por la calle trasera, puerta de 2,4 m. P.A. d&b Y-series, mesa Yamaha CL5. Escenario 9 × 6 m.', precio: 'Alquiler 1.200 € o 70/30 de taquilla',
      etiquetas: ['muelle de carga', 'buen técnico', 'camerino amplio'], valoracion: 5, notas: 'Pagan a 15 días. Piden la lista de invitados 48 h antes.', lat: 43.3614, lng: -5.8493,
      notasLog: [nota('Prueba de sonido puntual, el técnico (Elías) es muy bueno.', 40), nota('Ojo: curfew estricto a las 00:30 por vecinos.', 12)] },
    festival: { nombre: 'Festival Marea Alta (sim)', categoria: 'festival', ciudad: 'Gijón', direccion: 'Recinto Ferial ficticio, Gijón', aforo: '18000', fechas: 'Primer fin de semana de julio', contacto: 'Ana Prieto (producción)', telefono: '688 111 222',
      email: 'festival.marea' + DOM, web: 'https://example.com/festival', tecnica: 'Escenario 16 × 12 m. Acreditaciones en la puerta norte. Backline compartido.', precio: 'Caché cerrado', etiquetas: ['festival grande', 'backline compartido'], valoracion: 5, lat: 43.5322, lng: -5.6611, notas: '', notasLog: [nota('Muy buena hospitality, catering de 12:00 a 02:00.', 200)] },
    hotel: { nombre: 'Hotel Faro Azul (sim)', categoria: 'hotel', ciudad: 'Oviedo', direccion: 'Avenida Ficticia 4, 33003 Oviedo', contacto: 'Recepción', telefono: '985 000 111', email: 'reservas.faroazul' + DOM, web: 'https://example.com/hotel',
      precio: '78 €/noche doble con desayuno', etiquetas: ['parking furgo', 'desayuno temprano'], valoracion: 4, lat: 43.3625, lng: -5.8445, tecnica: 'Parking cubierto con altura 2,3 m: la furgo grande va al parking público de enfrente.', notas: 'Tarifa de banda pidiendo por Irene.', notasLog: [] },
    ensayo: { nombre: 'Local La Nave (sim)', categoria: 'ensayo', ciudad: 'Madrid', direccion: 'Polígono ficticio, nave 7, Madrid', contacto: 'Toni', telefono: '611 222 333', precio: '14 €/hora o 250 €/mes', etiquetas: ['24 h'], valoracion: 4, lat: 40.39, lng: -3.69, notas: 'Llave en el bar de al lado.', notasLog: [] },
    restaurante: { nombre: 'Sidrería El Muelle (sim)', categoria: 'restaurante', ciudad: 'Oviedo', direccion: 'Calle Ficticia 30, Oviedo', telefono: '985 333 444', precio: 'Menú banda 18 €', etiquetas: ['abre tarde', 'opción vegana'], valoracion: 5, lat: 43.3609, lng: -5.8470, notas: 'Cocina hasta la 01:00 si avisas.', notasLog: [] },
    otro: { nombre: 'Tienda de cuerdas Rock&Co (sim)', categoria: 'otro', ciudad: 'Oviedo', direccion: 'Calle Ficticia 2, Oviedo', telefono: '985 555 666', web: 'https://example.com/tienda', etiquetas: ['cuerdas', 'baquetas'], valoracion: 4, notas: 'Abren sábados por la mañana.', notasLog: [] }
  };
  const dirIds = {};
  for (const [k, f] of Object.entries(dir)) { const r = nuevo('oficinas', oid, 'directorio'); dirIds[k] = r.id; await set(r, { ...f, simulacion: true, ...meta, ...yo }); }

  // Vehículos y material
  const vehs = [
    { nombre: 'Furgoneta Faro 1', categoria: 'furgoneta', matricula: '1234 LMN', marca: 'Ford', modelo: 'Transit 9 plazas', plazas: 9, cargaKg: 1100, volumen: 6.5, consumo: 9.5, alto: 2.7, ancho: 2.47, largo: 5.98, mma: 3500, combustible: 'Gasóleo', propiedad: 'propio', itv: dia(18), seguro: dia(140), revision: dia(45), estado: 'disponible', notas: 'Bola de remolque. Rueda de repuesto revisada.' },
    { nombre: 'Camión backline', categoria: 'camion', matricula: '5678 KJH', marca: 'Iveco', modelo: 'Daily 7,5 t', plazas: 3, cargaKg: 3500, volumen: 32, consumo: 17, alto: 3.45, ancho: 2.55, largo: 8.4, mma: 7500, combustible: 'Gasóleo', propiedad: 'alquiler', proveedor: 'Alquileres Ruta (sim)', telefono: '900 000 111', itv: dia(200), seguro: dia(-3), revision: dia(10), estado: 'disponible', notas: 'Seguro caducado: renovar (aviso de prueba).' },
    { nombre: 'Coche de producción', categoria: 'coche', matricula: '9012 HGF', marca: 'Toyota', modelo: 'Corolla híbrido', plazas: 5, consumo: 4.8, alto: 1.44, ancho: 2.05, largo: 4.37, mma: 1800, combustible: 'Híbrido', propiedad: 'propio', itv: dia(320), seguro: dia(90), revision: dia(150), estado: 'taller', notas: 'En el taller hasta el lunes.' }
  ].map((v) => ({ ...v, simulacion: true }));
  const vIds = [];
  for (const v of vehs) { const r = nuevo('oficinas', oid, 'vehiculos'); vIds.push({ id: r.id, ...v }); await set(r, { ...v, ...meta, ...yo }); }
  const grupoRef = nuevo('oficinas', oid, 'grupos'); const gid = grupoRef.id;
  const mats = [
    ['Mesa de mezclas digital', 'sonido', 'Yamaha', 'QL1', 1, 'Case FOH', 11, 7800, 'propio'], ['Rack de monitores con splitter', 'sonido', 'Midas', 'M32R + DL16', 1, 'Case RACK', 28, 4200, 'banda'],
    ['Sistema IEM', 'sonido', 'Sennheiser', 'EW IEM G4', 2, 'Case RACK', 3, 1100, 'banda'], ['Micrófono inalámbrico', 'sonido', 'Shure', 'SLXD24/SM58', 2, 'Case MICROS', 1, 650, 'banda'],
    ['Micrófono dinámico', 'sonido', 'Shure', 'SM58', 6, 'Case MICROS', 0.3, 110, 'propio'], ['Micrófono de batería (kit)', 'sonido', 'Audix', 'DP7', 1, 'Case MICROS', 6, 900, 'propio'],
    ['Caja DI activa', 'sonido', 'Radial', 'J48', 4, 'Case MICROS', 0.9, 190, 'propio'], ['Cabeza móvil', 'iluminacion', 'Robe', 'LEDBeam 150', 4, 'Case LUCES 1', 7, 2400, 'propio'],
    ['Barra LED', 'iluminacion', 'Chauvet', 'COLORband Pix', 6, 'Case LUCES 2', 4, 380, 'propio'], ['Hazer', 'iluminacion', 'Look Solutions', 'Unique 2.1', 1, 'Case LUCES 2', 12, 1100, 'propio'],
    ['Batería completa', 'backline', 'Gretsch', 'Catalina Club', 1, 'Cases BATERÍA', 45, 1400, 'banda'], ['Amplificador de bajo', 'backline', 'Ampeg', 'PF-800 + PF-410', 1, 'Case BAJO', 38, 1300, 'banda'],
    ['Telones escenografía', 'escenografia', '', '1,5 × 6 m', 3, 'Bolsa TELONES', 9, 600, 'banda'], ['Tarima con ruedas 2×2', 'escenario', 'Prolyte', 'StageDex', 3, '', 40, 520, 'propio'],
    ['Manguera multipar 8 canales', 'cableado', '', '10 m', 3, 'Case CABLES', 6, 140, 'banda'], ['Regleta 6 tomas', 'energia', '', '', 8, 'Case CABLES', 0.8, 18, 'propio'],
    ['Camisetas «Marea Alta»', 'merch', '', 'Tallas S–XXL', 220, 'Cajas MERCH', 0.2, 7, 'banda'], ['Vinilo «Marea Alta»', 'merch', '', 'LP 180 g', 80, 'Cajas MERCH', 0.3, 9, 'banda']
  ];
  const matIds = [];
  for (const [nombre, categoria, marca, modelo, cantidad, flightcase, peso, valor, propiedad] of mats) {
    const r = nuevo('oficinas', oid, 'material');
    const m = { nombre, categoria, marca, modelo, cantidad, flightcase, peso, valor, propiedad, banda: propiedad === 'banda' ? gid : '', serie: marca ? `SIM-${Math.floor(1000 + Math.random() * 9000)}` : '', ubicacion: 'Almacén Madrid (sim)', estado: nombre === 'Hazer' ? 'revisar' : 'ok', notas: nombre === 'Hazer' ? 'Revisar bomba: hace ruido.' : '', simulacion: true };
    matIds.push({ id: r.id, ...m }); await set(r, { ...m, ...meta, ...yo });
  }
  for (const r of [{ nombre: 'Madrid → Oviedo por Palencia', km: 470, puntos: [{ texto: 'Madrid', lat: 40.4168, lng: -3.7038 }, { texto: 'Palencia', lat: 42.0096, lng: -4.5288 }, { texto: 'Oviedo', lat: 43.3614, lng: -5.8493 }] },
    { nombre: 'Oviedo → Gijón (festival)', km: 29, puntos: [{ texto: 'Oviedo', lat: 43.3614, lng: -5.8493 }, { texto: 'Gijón', lat: 43.5322, lng: -5.6611 }] }]) await set(nuevo('oficinas', oid, 'rutas'), { ...r, simulacion: true, ...yo });

  // Banda
  alAvanzar('Creando la banda completa…');
  const compartir = Object.fromEntries(['cache', 'entradas', 'precio', 'porcentaje', 'taquilla', 'merch', 'gastos', 'resultado', 'condiciones'].map((k) => [k, true]));
  await set(grupoRef, {
    nombre: 'Los Faros del Sur', estilo: 'Indie rock con electrónica', color: COLOR, oficinaId: oid, oficinaNombre: 'SIM · Faro Producciones (banda completa)', oficinaContacto: contactoOf, oficinaLogo: logoOf, oficinaMarca: marcaOf,
    logo: logoFaro(COLOR), portada: portadaFaro(COLOR), marca: { estetica: 'gira', acento: COLOR, titulos: 'cartel' },
    contacto: 'Tour manager: Elena Bravo · 600 210 008 · elena.bravo' + DOM, miembros: MIEMBROS,
    rooming: [{ tipo: 'individual', ocupantes: 'Berta Llorente', notas: 'Lejos del ascensor' }, { tipo: 'twin', ocupantes: 'Pol Arnau y Climent Ros', notas: '' }, { tipo: 'doble', ocupantes: 'Elena Bravo', notas: 'Tour manager' }],
    rider: '32 canales con rack de monitores propio, 2 IEM en rango G, técnico de luces propio. Ver el rider completo en «Riders».',
    hospitality: '8 personas. Camerino con espejo y sofá, catering sólido y líquido, 1 vegetariano, 1 vegano, 1 sin gluten, alergia a frutos secos.',
    enlaces: [{ titulo: 'Dossier de prensa (ficticio)', url: 'https://example.com/dossier' }, { titulo: 'Input list (ficticia)', url: 'https://example.com/input' }, { titulo: 'Fotos promo', url: 'https://example.com/fotos' }],
    notas: 'Banda de la simulación completa: todos los campos de la app rellenos para revisar cada pantalla.\nNo usar datos reales.', compartir, simulacion: true, ...yo
  });
  await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'privado', 'invitacion'), { token: 'sim-completa-' + gid, caduca: F.Timestamp.fromMillis(Date.now() + 30 * 864e5), ...yo });
  const lectores = [
    ['berta', 'Berta Llorente', 'editor', { hojas: true, banda: true, riders: true, economia: true }], ['pol', 'Pol Arnau', 'lector', { hojas: false, banda: false, riders: false, economia: true }],
    ['climent', 'Climent Ros', 'lector', { hojas: true, banda: false, riders: false, economia: false }], ['marcos', 'Marcos Peña', 'lector', { hojas: false, banda: false, riders: true, economia: false }],
    ['elena', 'Elena Bravo', 'editor', { hojas: true, banda: true, riders: true, economia: true }]
  ];
  for (const [u, nombre, rol, permisos] of lectores) { const email = `${u}.faros${DOM}`; await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'lectores', email), { email, nombre, rol, permisos, token: 'sim-completa-' + gid, unidoEn: F.serverTimestamp() }); }

  // Riders (con PDF)
  alAvanzar('Riders y stage plot…');
  const pdf = pdfRider();
  const luces = planoLuces();
  await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'riders', 'rider-completo'), {
    nombre: 'Rider técnico Los Faros del Sur', version: '2026–2027', intro: 'En primer lugar, gracias a todas las personas que hacen que cada concierto salga adelante. Cualquier duda, llamad a producción técnica.',
    tiempos: { descarga: '30', montaje: '45', prueba: '45', show: '80', desmontaje: '30', notas: 'Viajamos con backline completo propio de uso exclusivo. Se agradecen 2 hands para descarga, montaje, desmontaje y carga.' },
    secciones: SECCIONES, canales: CANALES, plot: PLOT, miembros: MIEMBROS.slice(0, 5).map((m) => ({ nombre: m.nombre, funcion: m.funcion })), contactos: CONTACTOS,
    pdf: { nombre: 'rider-faros-del-sur-2026.pdf', bytes: pdf.bytes, partes: 1 },
    adjuntos: [{ id: 'lucessim', tipo: 'luces', nombre: 'plano-iluminacion-faros.png', mime: 'image/png', bytes: Math.round(luces.length * 0.75), partes: 1 }], ...yo
  });
  await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'riders', 'rider-completo', 'adjuntos', 'lucessim-0'), { datos: luces, ...yo });
  await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'riders', 'rider-completo', 'pdf', 'p0'), { datos: pdf.b64, ...yo });
  await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'riders', 'rider-acustico'), {
    nombre: 'Rider formato acústico', version: '2026', intro: 'Formato reducido para promos, radios y salas pequeñas.',
    tiempos: { descarga: '15', montaje: '20', prueba: '30', show: '45', desmontaje: '15', notas: 'Solo tres músicos.' },
    secciones: [{ id: 'a1', titulo: 'Sonido', texto: 'P.A. de sala suficiente. Mesa digital de al menos 12 canales.' }, { id: 'a2', titulo: 'Hospitality', texto: 'Agua, café y algo de fruta para 4 personas.' }],
    canales: [['1', 'Voz Berta', 'Shure SM58', 'Centro', 'Alto recto', ''], ['2', 'Voz Pep', 'Shure SM58', 'Derecha', 'Alto jirafa', ''], ['3', 'Acústica Climent', 'DI activa', 'Izquierda', '—', ''], ['4', 'Acústica Pep', 'DI activa', 'Derecha', '—', ''], ['5', 'Cajón', 'Shure Beta 91A', 'Centro', '—', 'Dentro del cajón']].map(([canal, instrumento, micro, posicion, soporte, notas]) => ({ canal, instrumento, micro, posicion, soporte, notas })),
    plot: { ancho: 6, fondo: 4, items: [{ id: 'q1', tipo: 'musico', x: 1.5, y: 2, r: 0, w: 0.6, h: 0.6, label: 'Climent' }, { id: 'q2', tipo: 'voz', x: 3, y: 2.6, r: 0, w: 0.45, h: 0.45, label: 'Berta' }, { id: 'q3', tipo: 'musico', x: 4.5, y: 2, r: 0, w: 0.6, h: 0.6, label: 'Pep' }, { id: 'q4', tipo: 'cuna', x: 3, y: 3.5, r: 0, w: 0.7, h: 0.5, label: '' }] },
    miembros: [{ nombre: 'Berta Llorente', funcion: 'Voz' }, { nombre: 'Climent Ros', funcion: 'Guitarra acústica' }, { nombre: 'Pep Soler', funcion: 'Guitarra y cajón' }], contactos: CONTACTOS.slice(0, 2), pdf: null, ...yo
  });

  // Hojas de ruta
  alAvanzar('Hojas de ruta con todos los campos…');
  const v1 = vIds[0], v2 = vIds[1];
  const veh = (v) => ({ id: v.id, nombre: v.nombre, matricula: v.matricula || '', plazas: v.plazas || '' });
  const mat = (nombres) => matIds.filter((m) => nombres.includes(m.nombre)).map((m) => ({ id: m.id, nombre: m.nombre, cantidad: Math.min(m.cantidad, m.categoria === 'merch' ? 60 : m.cantidad), flightcase: m.flightcase, categoria: m.categoria }));
  const todoMat = matIds.map((m) => m.nombre).filter((x) => !['Tarima con ruedas 2×2'].includes(x));
  const rooming = [{ tipo: 'Doble', nombre: 'Berta Llorente y Nuria Gil' }, { tipo: 'Doble', nombre: 'Pol Arnau y Quel Vidal' }, { tipo: 'Triple', nombre: 'Climent Ros, Pep Soler y Marcos Peña' }, { tipo: 'Individual', nombre: 'Elena Bravo' }];
  const pasajeros = MIEMBROS.map((m) => m.nombre.split(' ')[0]).join(', ');
  const hotelOviedo = { nombre: 'Hotel Faro Azul (sim)', direccion: 'Avenida Ficticia 4, 33003 Oviedo', telefono: '985 000 111', localizador: 'FAZ-48211', checkin: '14:00', checkout: '12:00', web: 'https://example.com/hotel', precio: '312 € (4 habitaciones)', pago: 'promotor', reserva: 'Elena Bravo / Los Faros del Sur', recepcion: '24 horas', desayuno: 'incluido', parking: 'Parking público de enfrente (altura 2,1 m): la furgo grande va al de la estación, 8 €/día.', trayecto: '1,2 km · 4 min en furgo · 15 min a pie', dirId: dirIds.hotel };
  const base = (extra) => ({ oficinaId: oid, grupoId: gid, simulacion: true, ...meta, ...yo, ...extra });
  const conciertoOviedo = base({
    titulo: 'Gira «Marea Alta» — Sala Tribeca', fecha: dia(5), ciudad: 'Oviedo', tipo: 'concierto', estado: 'confirmado', riderId: 'rider-completo',
    venue: { nombre: 'Sala Tribeca (sim)', direccion: 'Calle Ficticia del Puerto 12, 33001 Oviedo', aforo: '650', contacto: 'Elías (jefe de sala) 699 000 485', carga: 'Muelle por la calle trasera de 16:00 a 16:30. Puerta de 2,4 m de alto.', descarga: 'Calle Ficticia de Atrás 3 (portón negro)', parking: '2 plazas para furgonetas reservadas en el patio', wifi: 'Tribeca_Artistas / marea2026',
      tipo: 'sala', personalCarga: '2 personas de la sala de 16:00 a 17:00 y de 00:30 a 01:30', acceso: 'rampa', controlAccesos: 'Taquilla abre a las 20:30. Lista de invitados en taquilla a nombre de la banda. Pulseras de staff en producción.',
      cubierto: 'si', boca: 9, fondo: 6, altura: 1.1, clearance: 5.5, telon: 'Cámara negra completa y truss trasero a motor para los 3 telones', corriente: 'Trifásica 32 A CEE en escenario izquierdo + 2 monofásicas de 16 A', limiteDb: '100 dB(A) en FOH (limitador de la sala)', foh: 'Centro de pista, a 16 m del escenario', sonido: 'P.A. d&b V-Series, mesa FOH DiGiCo SD12, 8 monitores M4, micros Shure', luces: '24 Robe LEDWash, 8 Spot, mesa grandMA3 onPC, pantalla LED de 4 × 2 m', efectos: 'Haze sí; pirotecnia y confeti no', seguridad: 'Foso con vallas y 6 vigilantes', fichaTecnica: 'https://example.com/ficha-tecnica-sala.pdf', lat: 43.3614, lng: -5.8493, dirId: dirIds.sala },
    promotor: { nombre: 'Producciones Cantábrico (sim)', telefono: '644 555 666', email: 'promotor.cantabrico' + DOM },
    horario: [['10:00', 'Salida desde Madrid', '15:00'], ['15:30', 'Llegada al hotel', ''], ['16:00', 'Carga / descarga', '16:30'], ['16:30', 'Montaje', '17:15'], ['17:15', 'Line check', '17:45'], ['17:45', 'Prueba de sonido', '18:30'],
      ['18:45', 'Prueba telonero (Niebla Baja)', '19:15'], ['19:30', 'Cena en Sidrería El Muelle', '20:30'], ['20:30', 'Apertura de puertas', ''], ['21:15', 'Telonero', '21:55'], ['21:55', 'Cambio de escenario', '22:15'], ['22:15', 'SHOW', '23:35'], ['00:30', 'Curfew', ''], ['00:30', 'Desmontaje y carga', '01:15'], ['01:30', 'Vuelta al hotel', '']]
      .map(([hora, actividad, fin]) => ({ hora, actividad, fin })),
    cartel: [{ banda: 'Niebla Baja (telonero)', citacion: '18:30', prueba: '18:45', finPrueba: '19:15', show: '21:15', finShow: '21:55', paTec: 'local', paMesa: 'local', monTec: 'local', monMesa: 'local', lucTec: 'local', lucMesa: 'local', backline: 'Usa la batería de Los Faros (sin plato ride)', tarimas: 'No' },
      { banda: 'Los Faros del Sur', citacion: '16:00', prueba: '17:45', finPrueba: '18:30', show: '22:15', finShow: '23:35', paTec: 'banda', paMesa: 'local', monTec: 'banda', monMesa: 'banda', lucTec: 'banda', lucMesa: 'banda', backline: 'Completo propio', tarimas: '3 × 2×2 a 40 cm' }],
    cartelNotas: 'El telonero monta delante de nuestras tarimas, sin moverlas. Cambio de escenario de 20 minutos.',
    viajes: [{ tipo: 'furgoneta', fecha: dia(5), origen: 'Madrid', destino: 'Oviedo', salida: '10:00', llegada: '15:00', numero: '', localizador: '', pasajeros, km: 470, duracion: '5 h (parada en Palencia)', notas: 'Conduce Marcos hasta Palencia y Elena hasta Oviedo.' },
      { tipo: 'avion', fecha: dia(5), origen: 'Barcelona (BCN)', destino: 'Asturias (OVD)', salida: '12:05', llegada: '13:35', numero: 'VY 1424', localizador: 'K7XQ2P', pasajeros: 'Nuria (luces)', km: '', duracion: '1 h 30', notas: 'La recoge Elena en el aeropuerto.' },
      { tipo: 'tren', fecha: dia(6), origen: 'Oviedo', destino: 'Madrid-Chamartín', salida: '07:50', llegada: '12:15', numero: 'ALVIA 4074', localizador: 'Q4FT9R', pasajeros: 'Berta', km: 450, duracion: '4 h 25', notas: 'Tiene promo en Madrid al día siguiente.' }],
    hotel: hotelOviedo, habitaciones: rooming,
    entradas: { anticipada: '16 €', taquilla: '20 €', puntosVenta: 'https://example.com/entradas', vendidas: 512, fechaReporte: dia(-1), invitaciones: '20 (10 banda, 10 promotor). Pedir a Elena antes del jueves.', acreditaciones: '8 pulseras de staff + 2 de prensa' },
    hosp: { camerino: 'Camerino propio con espejo, sofá, ducha y salida directa al escenario', duchas: '2 duchas en camerino, 12 toallas', buyout: '18 € por persona si no hay cena', cena: 'Sidrería El Muelle a las 19:30 (menú banda, 1 vegano, 1 vegetariano, 1 sin gluten)', bebida: '2 tickets de barra por persona + catering líquido en camerino', otros: 'Toallas negras para el escenario y 12 botellas de agua en escenario.' },
    catering: 'Catering sólido a las 16:00 para 8 personas: tortilla, embutido, pan de barra, tomates, hummus, fruta.\nFrutos secos APARTE (alergia de Pep).\nCena: 1 vegetariana (Berta), 1 vegana (Nuria), 1 sin gluten (Climent).',
    backline: 'La banda lleva todo el backline. La sala pone pies de micro y tarimas.', merch: 'Mesa junto a la barra con luz y corriente. Camisetas 20 €, vinilo 25 €. La sala se queda el 10 %. Cuadre con Elena al final.',
    show: { duracion: '80 min + 2 bises', bases: 'Intro por QLab desde FOH; click solo al batería', setlist: 'Intro\nMarea alta\nFaro azul\nCuarenta inviernos\nLa costa\nBis: Norte' },
    prensa: '18:00 entrevista con Radio Marea en el camerino (15 min)\n00:15 meet & greet con 20 fans en el vestíbulo',
    emergencias: { hospital: 'Hospital Universitario Central de Asturias (HUCA), Av. de Roma, Oviedo', responsable: 'Iván (jefe de seguridad) · 600 000 111', notas: 'Salidas a ambos lados del escenario. Punto de encuentro: plaza de la entrada.' },
    merchDet: { vende: 'banda', comision: '0 %', puesto: 'Vestíbulo, mesa de 2 m con luz y enchufe; datáfono propio' },
    invitados: [{ nombre: 'Familia de Berta', plazas: 3, pase: 'guest', pide: 'Berta' }, { nombre: 'Radio Marea (prensa)', plazas: 2, pase: 'prensa', pide: 'Oficina' }, { nombre: 'Promotor de Gijón', plazas: 2 }, { nombre: 'Fotógrafa: Lucía Mar', plazas: 1 }],
    contactos: [{ nombre: 'Elías', funcion: 'Jefe de sala', telefono: '699 000 485', email: 'sala.tribeca' + DOM }, { nombre: 'Rosa', funcion: 'Técnica de sonido local', telefono: '622 333 444', email: '' }, { nombre: 'Andrés', funcion: 'Promotor', telefono: '644 555 666', email: 'promotor.cantabrico' + DOM }, { nombre: 'Elena Bravo', funcion: 'Tour manager', telefono: '600 210 008', email: 'elena.bravo' + DOM }],
    lugares: [{ nombre: 'Sidrería El Muelle (sim)', categoria: 'Restaurante', direccion: 'Calle Ficticia 30, Oviedo', url: 'https://maps.google.com/?q=Oviedo' }, { nombre: 'Farmacia de guardia (sim)', categoria: 'Farmacia', direccion: 'Plaza Ficticia 1, Oviedo', url: 'https://maps.google.com/?q=farmacia+Oviedo' }, { nombre: 'Gasolinera 24 h (sim)', categoria: 'Gasolinera', direccion: 'Ronda Ficticia km 3', url: 'https://maps.google.com/?q=gasolinera+Oviedo' }],
    documentos: [{ titulo: 'Contrato firmado (ficticio)', url: 'https://example.com/contrato' }, { titulo: 'Setlist', url: 'https://example.com/setlist' }, { titulo: 'Plano de la sala', url: 'https://example.com/plano' }],
    notas: 'Prensa: entrevista en Radio Marea a las 13:00 (Berta y Pol, por teléfono).\nTraer las camisetas nuevas de la caja 3.\nCumpleaños de Quel: tarta después del show.',
    vehiculos: [veh(v1)], material: mat(todoMat)
  });
  const festival = base({
    titulo: 'Festival Marea Alta (sim) — escenario Faro', fecha: dia(19), ciudad: 'Gijón', tipo: 'festival', estado: 'confirmado', riderId: 'rider-completo',
    venue: { nombre: 'Festival Marea Alta (sim)', direccion: 'Recinto Ferial ficticio, Gijón', aforo: '18000', contacto: 'Ana Prieto (producción) 688 111 222', carga: 'Acceso de vehículos por la puerta norte con acreditación, de 12:00 a 14:00', descarga: 'Puerta norte, muelle 2', parking: 'Parking de artistas P3', wifi: 'Marea_Artistas',
      tipo: 'festival', personalCarga: '4 stage hands del festival', acceso: 'rampa', controlAccesos: 'Acreditaciones en la carpa de producción (puerta norte) desde las 11:00. Pulsera + tarjeta de vehículo.', cubierto: 'no', boca: 16, fondo: 12, altura: 1.8, clearance: 10, telon: 'Truss de escenografía a motor (compartido)', lat: 43.5322, lng: -5.6611, dirId: dirIds.festival },
    promotor: { nombre: 'Marea Alta Festival S.L. (sim)', telefono: '688 111 222', email: 'festival.marea' + DOM },
    horario: [['11:00', 'Acreditaciones', '11:30'], ['12:00', 'Entrada de vehículos', '14:00'], ['14:00', 'Montaje en riser rodante', '15:30'], ['18:20', 'Line check', '18:50'], ['19:10', 'SHOW', '20:10'], ['20:10', 'Desmontaje', '20:40'], ['21:00', 'Firma de discos', '21:45']].map(([hora, actividad, fin]) => ({ hora, actividad, fin })),
    cartel: [['Banda Local (sim)', '15:00', '', '', '17:30', '18:10', 'local', 'local', 'local', 'local', 'local', 'local', 'Compartido', 'No'], ['Los Faros del Sur', '12:00', '18:20', '18:50', '19:10', '20:10', 'banda', 'banda', 'banda', 'banda', 'banda', 'local', 'Propio', '3 risers rodantes'],
      ['Cabeza de cartel (sim)', '10:00', '13:00', '14:30', '22:30', '00:00', 'banda', 'banda', 'banda', 'banda', 'banda', 'banda', 'Propio', 'Propias'], ['DJ de cierre (sim)', '23:30', '', '', '00:15', '02:00', 'banda', 'local', '', '', 'local', 'local', 'CDJ del festival', 'No']]
      .map(([banda, citacion, prueba, finPrueba, show, finShow, paTec, paMesa, monTec, monMesa, lucTec, lucMesa, backline, tarimas]) => ({ banda, citacion, prueba, finPrueba, show, finShow, paTec, paMesa, monTec, monMesa, lucTec, lucMesa, backline, tarimas })),
    cartelNotas: 'Cambios de escenario de 20 min con risers rodantes. Monitores en la mesa del festival para las bandas locales.',
    viajes: [{ tipo: 'furgoneta', fecha: dia(19), origen: 'Oviedo', destino: 'Gijón', salida: '10:30', llegada: '11:10', numero: '', localizador: '', pasajeros, km: 29, duracion: '35 min', notas: 'Camión de backline sale a las 10:00.' }],
    hotel: { ...hotelOviedo, localizador: 'FAZ-50190', precio: 'Lo paga el festival' }, habitaciones: rooming,
    entradas: { anticipada: 'Abono 65 €', taquilla: 'Día 40 €', puntosVenta: 'https://example.com/festival', vendidas: 15400, fechaReporte: dia(-2), invitaciones: '6 pases de invitado', acreditaciones: '10 pulseras de artista, 2 de prensa, 2 tarjetas de vehículo' },
    hosp: { camerino: 'Camerino prefabricado n.º 4 compartido con la banda local', cena: 'Catering del festival de 12:00 a 02:00', bebida: 'Barra libre en zona de artistas', otros: 'Zona de artistas con sombra.' },
    catering: 'Catering del festival. Avisar de 1 vegano, 1 vegetariano, 1 sin gluten y alergia a frutos secos.', backline: 'Batería del festival disponible (Pearl Masters), usamos la nuestra.', merch: 'Carpa de merch común del festival (comisión 15 %).',
    invitados: [{ nombre: 'Familia de Pol', plazas: 2 }, { nombre: 'Sello discográfico', plazas: 2 }], contactos: [{ nombre: 'Ana Prieto', funcion: 'Producción del festival', telefono: '688 111 222', email: 'festival.marea' + DOM }, { nombre: 'Jefe de escenario', funcion: 'Stage manager', telefono: '688 111 333', email: '' }],
    lugares: [{ nombre: 'Playa de San Lorenzo', categoria: 'Punto de interés', direccion: 'Gijón', url: 'https://maps.google.com/?q=Playa+San+Lorenzo' }], documentos: [{ titulo: 'Guía de artistas del festival (ficticia)', url: 'https://example.com/guia' }],
    notas: 'Entrevista con la tele local en la carpa de prensa a las 17:00.', vehiculos: [veh(v1), veh(v2)], material: mat(todoMat)
  });
  const otras = [
    base({ titulo: 'Día de viaje a Galicia', fecha: dia(6), ciudad: 'Santiago de Compostela', tipo: 'viaje', estado: 'confirmado', venue: {}, promotor: {}, horario: [{ hora: '11:00', actividad: 'Salida del hotel', fin: '' }, { hora: '14:30', actividad: 'Comida en ruta', fin: '15:30' }, { hora: '18:00', actividad: 'Llegada', fin: '' }],
      viajes: [{ tipo: 'furgoneta', fecha: dia(6), origen: 'Oviedo', destino: 'Santiago de Compostela', salida: '11:00', llegada: '18:00', numero: '', localizador: '', pasajeros, km: 290, duracion: '4 h + paradas', notas: '' }], hotel: { nombre: 'Hostal Camino (sim)', direccion: 'Rúa Ficticia 8, Santiago', telefono: '981 000 222', localizador: 'HC-7781', checkin: '15:00', checkout: '11:00', desayuno: 'no', pago: 'oficina', precio: '210 €' }, habitaciones: rooming, notas: 'Tarde libre.', vehiculos: [veh(v1)], material: [] }),
    base({ titulo: 'Día libre en Santiago', fecha: dia(7), ciudad: 'Santiago de Compostela', tipo: 'libre', estado: 'confirmado', venue: {}, promotor: {}, horario: [], notas: 'Lavandería a las 11:00. Cena de equipo a las 21:00.' }),
    base({ titulo: 'Promo en Radio Marea', fecha: dia(9), ciudad: 'Madrid', tipo: 'promo', estado: 'confirmado', venue: { nombre: 'Radio Marea (sim)', direccion: 'Gran Vía ficticia 50, Madrid' }, promotor: {}, horario: [{ hora: '12:00', actividad: 'Llegada a la radio', fin: '' }, { hora: '12:30', actividad: 'Entrevista y acústico', fin: '13:15' }], contactos: [{ nombre: 'Laura', funcion: 'Productora del programa', telefono: '600 777 888', email: '' }], riderId: 'rider-acustico', notas: 'Formato acústico: Berta, Climent y Pep.' }),
    base({ titulo: 'Ensayo general', fecha: dia(3), ciudad: 'Madrid', tipo: 'ensayo', estado: 'confirmado', venue: { nombre: 'Local La Nave (sim)', direccion: 'Polígono ficticio, nave 7, Madrid', dirId: dirIds.ensayo }, promotor: {}, horario: [{ hora: '17:00', actividad: 'Montaje', fin: '18:00' }, { hora: '18:00', actividad: 'Ensayo del show completo', fin: '21:30' }, { hora: '21:30', actividad: 'Cargar la furgo', fin: '22:00' }], notas: 'Probar las secuencias nuevas y el cambio de guitarra del tema 7.', material: mat(['Rack de monitores con splitter', 'Sistema IEM']) }),
    base({ titulo: 'Gira «Marea Alta» — Sala de Burgos (aplazado)', fecha: dia(33), ciudad: 'Burgos', tipo: 'concierto', estado: 'cancelado', venue: { nombre: 'Sala Hangar (sim)', direccion: 'Calle Ficticia 9, Burgos', aforo: '500' }, promotor: { nombre: 'Promotora Castilla (sim)', telefono: '666 000 111', email: '' }, horario: [], notas: 'Cancelado por obras en la sala. Se busca nueva fecha.' }),
    base({ titulo: 'Gira «Marea Alta» — Teatro de Palencia', fecha: dia(48), ciudad: 'Palencia', tipo: 'concierto', estado: 'provisional', riderId: 'rider-completo', venue: { nombre: 'Teatro Ortega (sim)', direccion: 'Calle Ficticia Mayor 1, Palencia', aforo: '700', tipo: 'teatro', acceso: 'montacargas', cubierto: 'si', boca: 10, fondo: 8, altura: 0.9 }, promotor: { nombre: 'Ayuntamiento (sim)', telefono: '979 000 000', email: '' },
      horario: [{ hora: '16:00', actividad: 'Carga / descarga', fin: '16:30' }, { hora: '20:30', actividad: 'SHOW', fin: '21:50' }], entradas: { anticipada: '15 €', taquilla: '18 €', puntosVenta: '', vendidas: 140, fechaReporte: dia(-3), invitaciones: '', acreditaciones: '' }, notas: 'Pendiente de confirmar fecha con el teatro.' }),
    base({ titulo: 'Gira «Marea Alta» — Sala de Valladolid', fecha: dia(-12), ciudad: 'Valladolid', tipo: 'concierto', estado: 'confirmado', riderId: 'rider-completo',
      venue: { nombre: 'Sala Porta Caeli (sim)', direccion: 'Calle Ficticia 12, Valladolid', aforo: '450', contacto: 'Nacho 633 222 111', carga: 'Muelle trasero', parking: 'Patio interior', tipo: 'sala', acceso: 'calle', cubierto: 'si', lat: 41.6523, lng: -4.7245 }, promotor: { nombre: 'Producciones Duero (sim)', telefono: '644 000 777', email: '' },
      horario: [{ hora: '16:00', actividad: 'Carga', fin: '16:30' }, { hora: '18:00', actividad: 'Prueba de sonido', fin: '18:45' }, { hora: '22:00', actividad: 'SHOW', fin: '23:20' }], hotel: { nombre: 'Hotel Imperial (sim)', direccion: 'Calle Ficticia del Peso 4, Valladolid', checkin: '14:00', checkout: '12:00' }, habitaciones: rooming,
      entradas: { anticipada: '15 €', taquilla: '18 €', puntosVenta: '', vendidas: 431, fechaReporte: dia(-12), invitaciones: '12', acreditaciones: '' }, notas: 'Sold out casi completo. Buen merch.', vehiculos: [veh(v1)], material: mat(todoMat) })
  ];
  const resp = ['Irene Faro', 'Hugo Montes', 'Sergio Marín', 'Elena Bravo'];
  const notasPre = { 'Contrato firmado': 'Firmado por las dos partes, en Drive.', 'Rider técnico enviado': 'Enviado a Elías (sala) y a Rosa (técnica).', 'Hotel reservado y rooming list enviada': 'Rooming enviada al hotel.', 'Liquidación cobrada': 'Transferencia a 15 días.' };
  const fzBase = { cache: 2500, entradas: 512, precio: 16, porcentaje: 70, merch: 1840, condiciones: '2.500 € de garantía + 70 % de la taquilla neta a partir de 400 entradas. Pago a 15 días por transferencia.', notas: 'Factura a Producciones Cantábrico S.L. (ficticia).',
    gastos: [{ concepto: 'Gasoil Madrid–Oviedo–Madrid', importe: 210 }, { concepto: 'Peajes', importe: 38 }, { concepto: 'Vuelo Nuria', importe: 96 }, { concepto: 'Dietas (8 × 25 €)', importe: 200 }, { concepto: 'Técnico de luces', importe: 250 }, { concepto: 'Alquiler hazer', importe: 60 }] };
  const todas = [[conciertoOviedo, 5, fzBase], [festival, 19, { cache: 6000, condiciones: 'Caché cerrado. 50 % a la firma, 50 % tras el show.', notas: '', gastos: [{ concepto: 'Gasoil', importe: 30 }, { concepto: 'Camión backline', importe: 320 }, { concepto: 'Dietas', importe: 200 }] }]]
    .concat(otras.map((e) => [e, Math.round((new Date(e.fecha) - new Date(dia(0))) / 864e5), e.tipo === 'concierto' && e.estado !== 'cancelado' ? { ...fzBase, cache: 1500, entradas: e.entradas?.vendidas || 0, precio: 15, porcentaje: 60, merch: 950, gastos: fzBase.gastos.slice(0, 3) } : null]));
  for (const [ev, d, fz] of todas) {
    const ref = nuevo('oficinas', oid, 'grupos', gid, 'eventos');
    const conPre = ['concierto', 'festival'].includes(ev.tipo) && ev.estado !== 'cancelado';
    const items = conPre ? PLANTILLA_PRE.map(([fase, texto], k) => ({ fase, texto, hecho: d < 0 || k < 18 + (d < 10 ? 6 : 0), responsable: resp[k % resp.length], fecha: dia(d - 28 + k), notas: notasPre[texto] || (k === 20 ? 'Esperando respuesta del promotor.' : '') })) : [];
    if (conPre) items.push({ fase: 'general', texto: 'Confirmar entrevista de radio', hecho: false, responsable: 'Elena Bravo', fecha: dia(d - 2), notas: 'Tarea propia añadida a mano.' });
    await set(ref, items.length ? { ...ev, avance: { hechos: items.filter((i) => i.hecho).length, total: items.length } } : ev);
    if (items.length) await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'eventos', ref.id, 'privado', 'produccion'), { items, ...yo });
    if (fz) {
      await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'eventos', ref.id, 'privado', 'finanzas'), { ...fz, ...yo });
      const comp = datosCompartidos(fz, compartir); if (comp) await set(F.doc(db, 'oficinas', oid, 'grupos', gid, 'eventos', ref.id, 'compartido', 'economia'), { ...comp, ...yo });
    }
  }
  for (const det of ['Banda completa creada para revisar la app', 'Berta Llorente: permisos de hojas, ficha, riders y economía', 'Climent Ros: puede editar hojas, sin economía', 'Enlace de invitación cambiado (caduca en 30 días)'])
    await set(nuevo('oficinas', oid, 'registro'), { accion: 'simulacion', detalle: det, por: state.email, nombre: state.nombre || '', fecha: F.serverTimestamp() });
  await flush();
  alAvanzar('Banda completa lista');
  return { total, oid, gid };
}
