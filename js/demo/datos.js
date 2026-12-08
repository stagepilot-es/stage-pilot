// MODO DEMO: datos de ejemplo (inventados) para ver la app funcionando.
import { LOGO_ACOPLES, PORTADA_ACOPLES } from './imagenes.js';
const dia = (n) => { const d = new Date(); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
const t = { seconds: Math.floor(Date.now() / 1000) };
const firma = { updatedAt: t, updatedBy: 'admin@demo.stagepilot' };

export function semilla() {
  const MT = 'o_mt', NO = 'o_norte', A = 'g_acoples', P = 'g_patio', N = 'g_niebla';
  const ofMT = { oficinaNombre: 'MT. Cultura y Música', oficinaContacto: '600 123 456 · produccion@mt.demo', oficinaLogo: '' };
  const d = {
    [`oficinas/${MT}`]: { nombre: 'MT. Cultura y Música', contacto: '600 123 456 · produccion@mt.demo', ...firma },
    [`oficinas/${NO}`]: { nombre: 'Oficina Norte', contacto: '611 000 222', ...firma },
    // Equipo de las oficinas
    [`oficinas/${MT}/staff/resp@mt.demo`]: { email: 'resp@mt.demo', nombre: 'Marta', rol: 'responsable', ...firma },
    [`oficinas/${MT}/staff/editor@mt.demo`]: { email: 'editor@mt.demo', nombre: 'Javi', rol: 'editor', ...firma },
    [`oficinas/${MT}/staff/consulta@mt.demo`]: { email: 'consulta@mt.demo', nombre: 'Sara', rol: 'editor', permisos: { hojas: false, hojasVer: true, riders: false, ridersVer: true, banda: false, recursos: false, recursosVer: true, presskit: false, presskitVer: true, merch: false, merchVer: true, dni: false, dniVer: true, viajes: false, viajesVer: true, directorio: false, directorioVer: true, finanzas: false, finanzasVer: false }, ...firma },
    [`oficinas/${NO}/staff/jefa@norte.demo`]: { email: 'jefa@norte.demo', nombre: 'Lucía', rol: 'responsable', ...firma },
    'staffIdx/resp@mt.demo__o_mt': { email: 'resp@mt.demo', oficina: MT, rol: 'responsable' },
    'staffIdx/editor@mt.demo__o_mt': { email: 'editor@mt.demo', oficina: MT, rol: 'editor' },
    'staffIdx/consulta@mt.demo__o_mt': { email: 'consulta@mt.demo', oficina: MT, rol: 'editor' },
    'staffIdx/jefa@norte.demo__o_norte': { email: 'jefa@norte.demo', oficina: NO, rol: 'responsable' },
    // Bandas
    [`oficinas/${MT}/grupos/${A}`]: {
      oficinaId: MT, ...ofMT, nombre: 'Los Acoples', estilo: 'Rock', color: '#ff5a1f',
      logo: LOGO_ACOPLES, portada: PORTADA_ACOPLES, marca: { estetica: 'directo', acento: '#ff5a1f', titulos: 'cartel' },
      contacto: 'Tour manager: Pedro · 622 333 444',
      miembros: [
        { id: 'mana0001', nombre: 'Ana', funcion: 'Voz', telefono: '600 111 001', dieta: 'Vegetariana' },
        { id: 'mluis001', nombre: 'Luis', funcion: 'Batería', telefono: '600 111 002', dieta: '' },
        { id: 'mrober01', nombre: 'Rober', funcion: 'Guitarra', telefono: '600 111 003', dieta: 'Sin gluten' },
        { id: 'mguille1', nombre: 'Guille', funcion: 'Técnico de sonido', telefono: '600 111 004', dieta: '' }
      ],
      rider: '16 canales. Batería microfoneada completa. 4 monitores de cuña + IEM para voz.',
      hospitality: 'Agua, fruta, 2 cajas de cerveza, cena caliente para 6.',
      enlaces: [{ titulo: 'Rider técnico (PDF)', url: 'https://drive.google.com' }], ...firma
    },
    [`oficinas/${MT}/grupos/${P}`]: { oficinaId: MT, ...ofMT, nombre: 'La Banda del Patio', estilo: 'Pop folk', color: '#2f8cff', ...firma },
    [`oficinas/${NO}/grupos/${N}`]: { oficinaId: NO, oficinaNombre: 'Oficina Norte', nombre: 'Niebla del Norte', estilo: 'Indie', color: '#19a463', ...firma },
    [`oficinas/${MT}/grupos/${A}/privado/invitacion`]: { token: 'demo-acoples-123' },
    [`oficinas/${MT}/grupos/${P}/privado/invitacion`]: { token: 'demo-patio-456' },
    // Miembros de banda
    [`oficinas/${MT}/grupos/${A}/lectores/ana@banda.demo`]: { email: 'ana@banda.demo', nombre: 'Ana', token: 'demo-acoples-123', rol: 'lector', permisos: { hojas: true, hojasVer: true, riders: true, ridersVer: true, banda: true, recursos: true, recursosVer: true, presskit: true, presskitVer: true, merch: true, merchVer: true, dni: true, dniVer: true, economia: true }, unidoEn: t },
    [`oficinas/${MT}/grupos/${A}/lectores/luis@banda.demo`]: { email: 'luis@banda.demo', nombre: 'Luis', token: 'demo-acoples-123', unidoEn: t },
    'usuarios/ana@banda.demo': { bandas: [`${MT}/${A}`] },
    'usuarios/luis@banda.demo': { bandas: [`${MT}/${A}`] },
    // Rider de ejemplo (v3.0)
    [`oficinas/${MT}/grupos/${A}/riders/r1`]: {
      nombre: 'Rider técnico Los Acoples 2026', version: '2026–2027', intro: 'Gracias a todo el equipo que hace posible cada concierto.',
      tiempos: { descarga: '30', montaje: '45', prueba: '45', show: '75', desmontaje: '30', notas: 'Viajamos con backline propio. Se agradecen 2 hands para carga y descarga.' },
      secciones: [
        { id: 's1', titulo: 'Sistema de audio', texto: 'Line array que cubra todo el recinto a 105 dB sin distorsión. Frontfill si la boca supera 8 m. Limitadores solo con conocimiento de nuestro técnico.' },
        { id: 's2', titulo: 'Control (F.O.H.)', texto: 'Centrado y vallado. Mesas aceptadas: Yamaha CL/QL, DiGiCo SD, Allen & Heath dLive/SQ, Midas M32.\nNO aceptadas: Yamaha TF1, Soundcraft Ui16.' },
        { id: 's3', titulo: 'Monitores / IEM', texto: '4 cuñas en 4 envíos + IEM estéreo para voz (Sennheiser G4, rango G). Escaneo previo de frecuencias.' },
        { id: 's4', titulo: 'Hospitality: catering y camerino', texto: 'Viajamos 6 personas. Camerino con espejo, sillas y luz. Agua durante todo el día, fruta, 24 cervezas, 1 menú sin gluten.' }
      ],
      canales: [
        { canal: '1', instrumento: 'Bombo', micro: 'Shure Beta 91A', posicion: 'Batería', soporte: '—', notas: '' },
        { canal: '2', instrumento: 'Caja', micro: 'Shure SM57', posicion: 'Batería', soporte: 'Corto', notas: '' },
        { canal: '3', instrumento: 'Charles', micro: 'AKG C451', posicion: 'Batería', soporte: 'Corto', notas: '' },
        { canal: '4', instrumento: 'OH L', micro: 'AKG C414', posicion: 'Batería', soporte: 'Alto jirafa', notas: '' },
        { canal: '5', instrumento: 'OH R', micro: 'AKG C414', posicion: 'Batería', soporte: 'Alto jirafa', notas: '' },
        { canal: '6', instrumento: 'Bajo', micro: 'DI', posicion: 'Izquierda', soporte: '—', notas: '' },
        { canal: '7', instrumento: 'Guitarra', micro: 'Sennheiser e906', posicion: 'Derecha', soporte: 'Corto', notas: '' },
        { canal: '8', instrumento: 'Voz principal', micro: 'Shure SM58', posicion: 'Centro', soporte: 'Alto recto', notas: 'Inalámbrico' }
      ],
      plot: { ancho: 10, fondo: 7, items: [
        { id: 'p1', tipo: 'bateria', x: 5, y: 2, r: 0, w: 2.2, h: 2, label: 'Batería – Rober' },
        { id: 'p2', tipo: 'ampliBajo', x: 2, y: 2.5, r: 0, w: 0.9, h: 0.6, label: 'Bajo' },
        { id: 'p3', tipo: 'ampliGt', x: 8, y: 2.5, r: 0, w: 0.8, h: 0.45, label: 'Guitarra' },
        { id: 'p4', tipo: 'voz', x: 5, y: 5.3, r: 0, w: 0.45, h: 0.45, label: 'Ana – voz' },
        { id: 'p5', tipo: 'cuna', x: 5, y: 6.3, r: 0, w: 0.7, h: 0.5, label: '' },
        { id: 'p6', tipo: 'corriente', x: 2.6, y: 3.6, r: 0, w: 0.4, h: 0.4, label: '' }
      ] },
      miembros: [{ nombre: 'Ana', funcion: 'Voz' }, { nombre: 'Luis', funcion: 'Bajo' }, { nombre: 'Rober', funcion: 'Batería' }],
      contactos: [{ funcion: 'Técnico de sonido', nombre: 'Guille', telefono: '600 111 004', email: 'sonido@acoples.demo' }],
      pdf: null, ...firma
    },
    // Hojas de ruta
    [`oficinas/${MT}/grupos/${A}/eventos/e1`]: {
      oficinaId: MT, grupoId: A, titulo: 'Gira «Ruido Blanco» — Sala Porta Caeli', fecha: dia(3), ciudad: 'Valladolid', tipo: 'concierto', estado: 'confirmado',
      venue: { nombre: 'Sala Porta Caeli', direccion: 'Calle Mayor 12, Valladolid', aforo: '450', contacto: 'Nacho (sala) 633 222 111', carga: 'Muelle por la calle trasera, 16:00–17:00', parking: 'Furgoneta en el patio interior', wifi: 'PortaCaeli_Bandas / rock2026', lat: 41.6523, lng: -4.7245 },
      promotor: { nombre: 'Producciones Duero', telefono: '644 555 666', email: 'booking@duero.demo' },
      horario: [
        { hora: '12:30', actividad: 'Salida desde Palencia (local de ensayo)' }, { hora: '13:30', actividad: 'Llegada al hotel y comida' },
        { hora: '16:00', actividad: 'Carga / descarga' }, { hora: '16:30', actividad: 'Montaje' }, { hora: '18:00', actividad: 'Prueba de sonido' },
        { hora: '19:30', actividad: 'Cena / catering' }, { hora: '20:30', actividad: 'Apertura de puertas' }, { hora: '21:15', actividad: 'Telonero: Los Tímidos' },
        { hora: '22:00', actividad: 'SHOW' }, { hora: '23:30', actividad: 'Curfew' }, { hora: '23:45', actividad: 'Desmontaje y carga' }
      ],
      viajes: [{ tipo: 'furgoneta', fecha: dia(3), origen: 'Palencia', destino: 'Valladolid', salida: '12:30', llegada: '13:20', numero: '', localizador: '', pasajeros: 'Ana, Luis, Rober, Guille', km: 50, duracion: '50 min', notas: 'Furgoneta 9 plazas, matrícula 1234 ABC' }],
      hotel: { nombre: 'Hotel Imperial', direccion: 'Calle del Peso 4, Valladolid', telefono: '983 000 111', localizador: 'HX55821', checkin: '14:00', checkout: '12:00' },
      habitaciones: [{ tipo: 'Doble', nombre: 'Ana y Luis' }, { tipo: 'Doble', nombre: 'Rober y Guille' }],
      catering: 'Cena caliente para 6 a las 19:30. Ana vegetariana, Rober sin gluten.', backline: 'Amplificador de bajo de la sala (Ampeg SVT).', merch: 'Mesa junto a la barra. Camisetas 20 €.',
      invitados: [{ nombre: 'Familia de Luis', plazas: 3 }, { nombre: 'Radio Valladolid', plazas: 2 }],
      contactos: [{ nombre: 'Nacho', funcion: 'Jefe de sala', telefono: '633 222 111', email: '' }, { nombre: 'Pedro', funcion: 'Tour manager', telefono: '622 333 444', email: 'pedro@mt.demo' }],
      lugares: [{ nombre: 'Bar La Sepia', categoria: 'Restaurantes', direccion: 'Calle Jesús 5', url: '' }],
      notas: 'Llevar acreditaciones impresas. Prueba de sonido corta: hay telonero.', avance: { hechos: 7, total: 11 },
      vehiculos: [{ id: 'v1', nombre: 'Furgoneta grande', matricula: '1234 ABC', plazas: 9 }],
      material: [{ id: 'm1', nombre: 'Mesa de mezclas digital', cantidad: 1, flightcase: 'Case 1', categoria: 'sonido' }, { id: 'm2', nombre: 'Monitor de escenario', cantidad: 4, flightcase: 'Case 2', categoria: 'sonido' }, { id: 'm3', nombre: 'Micrófono dinámico', cantidad: 6, flightcase: 'Case 3', categoria: 'sonido' }, { id: 'm7', nombre: 'Camisetas gira «Ruido Blanco»', cantidad: 60, flightcase: '', categoria: 'merch' }],
      documentos: [{ titulo: 'Contrato firmado (PDF)', url: 'https://drive.google.com' }, { titulo: 'Setlist', url: 'https://docs.google.com' }], ...firma, createdAt: t, createdBy: 'resp@mt.demo'
    },
    [`oficinas/${MT}/grupos/${A}/eventos/e1/privado/produccion`]: { items: [
      { texto: 'Contrato firmado', hecho: true }, { texto: 'Rider técnico enviado', hecho: true }, { texto: 'Input list y plano de escenario enviados', hecho: true },
      { texto: 'Rider de hospitality enviado', hecho: true }, { texto: 'Dirección, acceso de carga y parking confirmados', hecho: true },
      { texto: 'Horarios confirmados (carga, prueba, puertas, show, curfew)', hecho: false }, { texto: 'Backline y escenario confirmados', hecho: false },
      { texto: 'Catering y dietas confirmados', hecho: true }, { texto: 'Lista de invitados enviada', hecho: false }, { texto: 'Hotel reservado', hecho: true },
      { texto: 'Hoja de ruta enviada a la banda', hecho: false }], ...firma },
    [`oficinas/${MT}/grupos/${A}/eventos/e1/privado/finanzas`]: { cache: 1500, entradas: 380, precio: 15, porcentaje: 30, merch: 640, condiciones: 'Fijo + 70 % de taquilla a partir de 300 entradas', gastos: [{ concepto: 'Gasoil', importe: 45 }, { concepto: 'Hotel', importe: 160 }, { concepto: 'Dietas', importe: 80 }], notas: 'Factura a Producciones Duero a 30 días.', ...firma },
    [`oficinas/${MT}/grupos/${A}/eventos/e2`]: {
      oficinaId: MT, grupoId: A, titulo: 'Festival Sonorama — escenario Ribera', fecha: dia(10), ciudad: 'Aranda de Duero', tipo: 'festival', estado: 'provisional',
      venue: { nombre: 'Recinto Sonorama', direccion: 'Aranda de Duero', lat: 41.6704, lng: -3.6892 },
      horario: [{ hora: '15:00', actividad: 'Acreditaciones' }, { hora: '19:40', actividad: 'Line check' }, { hora: '20:00', actividad: 'SHOW (50 min)' }], ...firma
    },
    [`oficinas/${MT}/grupos/${A}/eventos/e3`]: { oficinaId: MT, grupoId: A, titulo: 'Fiestas de San Antolín', fecha: dia(-6), ciudad: 'Palencia', tipo: 'concierto', estado: 'confirmado', ...firma },
    [`oficinas/${MT}/grupos/${P}/eventos/e4`]: {
      oficinaId: MT, grupoId: P, titulo: 'Teatro Principal', fecha: dia(5), ciudad: 'Burgos', tipo: 'concierto', estado: 'confirmado',
      venue: { nombre: 'Teatro Principal', direccion: 'Paseo del Espolón, Burgos', lat: 42.3406, lng: -3.7026 },
      horario: [{ hora: '17:00', actividad: 'Carga' }, { hora: '19:00', actividad: 'Prueba' }, { hora: '21:00', actividad: 'SHOW' }], ...firma
    },
    [`oficinas/${MT}/grupos/${P}/eventos/e4/privado/finanzas`]: { cache: 2200, gastos: [{ concepto: 'Técnico de luces', importe: 250 }], ...firma },
    // Vehículos y material de MT
    [`oficinas/${MT}/vehiculos/v1`]: { nombre: 'Furgoneta grande', categoria: 'furgoneta', estado: 'disponible', matricula: '1234 ABC', plazas: 9, cargaKg: 1100, volumen: 6, consumo: 9.8, alto: 2.55, ancho: 2.4, largo: 5.98, mma: 3500, combustible: 'Gasóleo', propiedad: 'propio', itv: dia(18), seguro: dia(200), revision: dia(90), notas: 'Enganche para remolque. Llave de repuesto en la oficina.', ...firma },
    [`oficinas/${MT}/vehiculos/v2`]: { nombre: 'Coche de producción', categoria: 'coche', estado: 'disponible', matricula: '5678 DEF', plazas: 5, consumo: 6.2, alto: 1.48, ancho: 2.0, largo: 4.6, mma: 1900, combustible: 'Híbrido', propiedad: 'propio', itv: dia(300), seguro: dia(-3), ...firma },
    [`oficinas/${MT}/vehiculos/v3`]: { nombre: 'Camión 7,5 t', categoria: 'camion', estado: 'disponible', plazas: 3, cargaKg: 3500, volumen: 30, consumo: 18, alto: 3.4, ancho: 2.55, largo: 8.2, mma: 7500, combustible: 'Gasóleo', propiedad: 'alquiler', proveedor: 'Alquileres Duero', telefono: '983 444 555', ...firma },
    [`oficinas/${MT}/material/m1`]: { nombre: 'Mesa de mezclas digital', categoria: 'sonido', estado: 'ok', marca: 'Behringer', modelo: 'X32 Compact', serie: 'S1803-0042', cantidad: 1, flightcase: 'Case 1', peso: 21, valor: 1900, ubicacion: 'Local La Nave', propiedad: 'propio', ...firma },
    [`oficinas/${MT}/material/m2`]: { nombre: 'Monitor de escenario', categoria: 'sonido', estado: 'ok', marca: 'RCF', modelo: 'TT 25-CXA', cantidad: 4, flightcase: 'Case 2', peso: 22, valor: 850, ubicacion: 'Local La Nave', propiedad: 'propio', ...firma },
    [`oficinas/${MT}/material/m3`]: { nombre: 'Micrófono dinámico', categoria: 'sonido', estado: 'ok', marca: 'Shure', modelo: 'SM58', cantidad: 8, flightcase: 'Case 3', valor: 110, propiedad: 'propio', ...firma },
    [`oficinas/${MT}/material/m4`]: { nombre: 'Foco LED wash', categoria: 'iluminacion', estado: 'revisar', marca: 'Chauvet', modelo: 'Rogue R1 Wash', cantidad: 6, flightcase: 'Case 4', peso: 9, valor: 690, propiedad: 'propio', notas: 'Uno parpadea: revisar fuente.', ...firma },
    [`oficinas/${MT}/grupos/${A}/material/m5`]: { nombre: 'Amplificador de bajo', categoria: 'backline', estado: 'ok', marca: 'Ampeg', modelo: 'PF-500', cantidad: 1, propiedad: 'propio', valor: 450, ...firma },
    [`sistema/espacio`]: { bytes: 41943040, datos: 32263877, docs: 1834, limite: 1073741824, porcentaje: 3.9, medido: { seconds: Math.floor(Date.now() / 1000) - 2 * 86400, nanoseconds: 0 },
      porTipo: { 'DNI': 14200000, 'Documentos y adjuntos': 9100000, 'Bandas (logos y portadas)': 4100000, 'Riders': 2200000, 'Hojas de ruta': 1600000, 'Directorio': 600000, 'Personas': 300000 },
      copia: { hecha: true, docs: 1834, comprimido: 21000000, fecha: { seconds: Math.floor(Date.now() / 1000) - 2 * 86400, nanoseconds: 0 } } },
    [`oficinas/${MT}/grupos/${A}/vehiculos/vb1`]: { nombre: 'Furgoneta de Los Acoples', categoria: 'furgoneta', estado: 'disponible', matricula: '4321 KLM', plazas: 6, consumo: 8.5, propiedad: 'propio', itv: '2027-09-30', notas: 'La del batería. Solo para la banda.', ...firma },
    [`oficinas/${MT}/material/m6`]: { nombre: 'Manguera multipar 16/4', categoria: 'cableado', estado: 'ok', cantidad: 1, flightcase: 'Case 3', peso: 14, valor: 380, propiedad: 'propio', ...firma },
    [`oficinas/${MT}/material/m7`]: { nombre: 'Camisetas gira «Ruido Blanco»', categoria: 'merch', estado: 'ok', cantidad: 120, ubicacion: 'Oficina', valor: 6, propiedad: 'banda', banda: A, ...firma },
    // Directorio de MT
    [`oficinas/${MT}/directorio/d1`]: { nombre: 'Sala Porta Caeli', categoria: 'sala', ciudad: 'Valladolid', direccion: 'Calle Mayor 12', contacto: 'Nacho (jefe de sala)', telefono: '633 222 111', aforo: '450', valoracion: 5, etiquetas: ['muelle de carga', 'buen técnico'], tecnica: 'PA L-Acoustics, mesa Midas M32. Carga por la calle trasera 16:00–17:00. 2 camerinos.', notas: '', lat: 41.6523, lng: -4.7245,
      notasLog: [{ id: 'n1', fecha: '2026-10-02T10:00:00.000Z', autor: 'Marta', email: 'resp@mt.demo', texto: 'Pagan a 30 días. Pedir factura a nombre de Producciones Duero.' }], ...firma },
    [`oficinas/${MT}/directorio/d2`]: { nombre: 'Hotel Imperial', categoria: 'hotel', ciudad: 'Valladolid', direccion: 'Calle del Peso 4', telefono: '983 000 111', precio: '75 €/noche doble', valoracion: 4, etiquetas: ['parking furgo'], tecnica: 'Parking concertado para la furgoneta a 2 calles. Desayuno desde las 7:00.', lat: 41.6519, lng: -4.7286, notasLog: [], ...firma },
    [`oficinas/${MT}/directorio/d3`]: { nombre: 'Festival Sonorama Ribera', categoria: 'festival', ciudad: 'Aranda de Duero', fechas: '2.ª semana de agosto', contacto: 'Producción artística', email: 'produccion@sonorama.demo', aforo: '30.000', valoracion: 5, lat: 41.6704, lng: -3.6892, notasLog: [], ...firma },
    [`oficinas/${MT}/directorio/d4`]: { nombre: 'Local de ensayo La Nave', categoria: 'ensayo', ciudad: 'Palencia', direccion: 'Calle Industria 3', telefono: '979 000 222', precio: '12 €/hora', valoracion: 4, tecnica: 'Sala 2 con batería y backline completo.', lat: 42.0096, lng: -4.5288, notasLog: [], ...firma },
    [`oficinas/${MT}/directorio/d5`]: { nombre: 'Mesón El Cordero', categoria: 'restaurante', ciudad: 'Palencia', direccion: 'Calle Mayor 40', telefono: '979 111 333', valoracion: 4, etiquetas: ['menú grupos', 'abre tarde'], notas: 'Cocina abierta hasta las 0:30 los fines de semana.', notasLog: [], ...firma },
    [`oficinas/${MT}/directorio/d6`]: { nombre: 'Teatro Principal de Burgos', categoria: 'sala', ciudad: 'Burgos', direccion: 'Paseo del Espolón', aforo: '800', valoracion: 4, lat: 42.3406, lng: -3.7026, notasLog: [], ...firma },
    [`oficinas/${NO}/grupos/${N}/eventos/e5`]: { oficinaId: NO, grupoId: N, titulo: 'Sala BBK', fecha: dia(8), ciudad: 'Bilbao', tipo: 'concierto', estado: 'confirmado', ...firma }
  };
  return d;
}
