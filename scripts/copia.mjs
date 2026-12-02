// Copias de seguridad de Stage Pilot (GitHub Actions, gratis) y medidor de espacio.
//   COPIA_MODO=copia      → lee TODA la base de datos (con subcolecciones), mide lo que ocupa (sistema/espacio)
//                           y, si existe el secreto COPIA_CLAVE, guarda una copia cifrada en ./copia.spbak
//   COPIA_MODO=restaurar  → descifra ./copia.spbak y vuelve a escribir los documentos.
//                           COPIA_RESTAURAR=faltan (de serie): solo crea lo que se haya borrado, sin tocar lo que existe.
//                           COPIA_RESTAURAR=todo: además sobrescribe lo que exista con lo de la copia.
// Cifrado: AES-256-GCM con una clave derivada de COPIA_CLAVE (scrypt). Sin la contraseña la copia no se puede leer,
// aunque el repositorio sea público. La contraseña solo la conoce Guille (secreto de GitHub y su gestor de contraseñas).
import { Firestore, Timestamp, GeoPoint } from '@google-cloud/firestore';
import { gzipSync, gunzipSync } from 'node:zlib';
import { randomBytes, scryptSync, createCipheriv, createDecipheriv } from 'node:crypto';
import { writeFileSync, readFileSync, existsSync, appendFileSync } from 'node:fs';

const PROYECTO = 'stage-pilot-91387';
const LIMITE = 1024 ** 3; // 1 GiB gratis (plan Spark)
const MODO = process.env.COPIA_MODO || 'copia';
const CLAVE = process.env.COPIA_CLAVE || '';
const MAGIA = Buffer.from('SPCOPIA1');
const resumen = (t) => { console.log(t); if (process.env.GITHUB_STEP_SUMMARY) appendFileSync(process.env.GITHUB_STEP_SUMMARY, t + '\n'); };

const sa = JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT || '{}');
const opciones = sa.client_email ? { projectId: PROYECTO, credentials: { client_email: sa.client_email, private_key: sa.private_key } } : { projectId: PROYECTO };
if (!sa.client_email && !process.env.GOOGLE_APPLICATION_CREDENTIALS) { resumen('Sin credenciales: no se hace nada.'); process.exit(0); }
const db = new Firestore(opciones);

// ---------- Serializar tipos de Firestore a JSON y volver ----------
function aJSON(v) {
  if (v instanceof Timestamp) return { __ts: [v.seconds, v.nanoseconds] };
  if (v instanceof GeoPoint) return { __geo: [v.latitude, v.longitude] };
  if (v && typeof v === 'object' && typeof v.path === 'string' && typeof v.firestore === 'object') return { __ref: v.path };
  if (Buffer.isBuffer(v) || v instanceof Uint8Array) return { __bin: Buffer.from(v).toString('base64') };
  if (Array.isArray(v)) return v.map(aJSON);
  if (v && typeof v === 'object') return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, aJSON(x)]));
  return v;
}
function deJSON(v) {
  if (Array.isArray(v)) return v.map(deJSON);
  if (v && typeof v === 'object') {
    if (v.__ts) return new Timestamp(v.__ts[0], v.__ts[1]);
    if (v.__geo) return new GeoPoint(v.__geo[0], v.__geo[1]);
    if (v.__ref) return db.doc(v.__ref);
    if (v.__bin) return Buffer.from(v.__bin, 'base64');
    return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, deJSON(x)]));
  }
  return v;
}

// ---------- Cifrado ----------
function cifrar(datos, clave) {
  const sal = randomBytes(16), iv = randomBytes(12);
  const k = scryptSync(clave, sal, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const c = createCipheriv('aes-256-gcm', k, iv);
  const cuerpo = Buffer.concat([c.update(datos), c.final()]);
  return Buffer.concat([MAGIA, sal, iv, c.getAuthTag(), cuerpo]);
}
function descifrar(buf, clave) {
  if (!buf.subarray(0, 8).equals(MAGIA)) throw new Error('El archivo no es una copia de Stage Pilot');
  const sal = buf.subarray(8, 24), iv = buf.subarray(24, 36), tag = buf.subarray(36, 52);
  const k = scryptSync(clave, sal, 32, { N: 2 ** 15, r: 8, p: 1, maxmem: 64 * 1024 * 1024 });
  const d = createDecipheriv('aes-256-gcm', k, iv); d.setAuthTag(tag);
  try { return Buffer.concat([d.update(buf.subarray(52)), d.final()]); }
  catch { throw new Error('Contraseña incorrecta o copia dañada'); }
}

// ---------- Copia y medida ----------
// Tamaño aproximado de un documento según cómo lo cuenta Firestore (ruta + campos + 32 bytes)
const tamDoc = (ruta, json) => Buffer.byteLength(ruta) + Buffer.byteLength(JSON.stringify(json)) + 32;
// Tipo para el medidor: último nombre de colección, con nombres claros
const NOMBRES = { eventos: 'Hojas de ruta', dni: 'DNI', anverso: 'DNI', reverso: 'DNI', riders: 'Riders', directorio: 'Directorio', merch: 'Merchandising', ventasMerch: 'Merchandising',
  vehiculos: 'Vehículos', material: 'Material', grupos: 'Bandas (logos y portadas)', oficinas: 'Oficinas (logos y portadas)', privado: 'Finanzas y preproducción', formularios: 'Formularios de promotores',
  staff: 'Personas', lectores: 'Personas', staffIdx: 'Personas', usuarios: 'Personas', avisos_tokens: 'Dispositivos', registro: 'Registro de cambios', rutas: 'Rutas', ajustes: 'Ajustes' };
function tipoDe(ruta) {
  const partes = ruta.split('/');
  const cols = partes.filter((_, i) => i % 2 === 0);
  // Los documentos grandes van en trozos dentro de subcolecciones: cuentan para su dueño
  for (let i = cols.length - 1; i >= 0; i--) if (NOMBRES[cols[i]]) return NOMBRES[cols[i]];
  return 'Documentos y adjuntos';
}

async function copiar() {
  const lineas = []; const porTipo = {}; let bytes = 0, docs = 0;
  async function recorrer(col) {
    const snap = await col.get();
    for (const d of snap.docs) {
      if (d.ref.path === 'sistema/espacio') continue;
      const json = aJSON(d.data());
      const t = tamDoc(d.ref.path, json);
      bytes += t; docs++; const tipo = tipoDe(d.ref.path); porTipo[tipo] = (porTipo[tipo] || 0) + t;
      lineas.push(JSON.stringify({ p: d.ref.path, d: json }));
      for (const sub of await d.ref.listCollections()) await recorrer(sub);
    }
    // Documentos «fantasma» (sin datos pero con subcolecciones): también se recorren
    const vistos = new Set(snap.docs.map((d) => d.id));
    for (const r of await col.listDocuments()) {
      if (vistos.has(r.id)) continue;
      for (const sub of await r.listCollections()) await recorrer(sub);
    }
  }
  for (const col of await db.listCollections()) await recorrer(col);
  // Índices: Firestore guarda además índices automáticos; se estima un 30 % extra para no quedarse corto
  const estimado = Math.round(bytes * 1.3);
  const pct = Math.round(estimado / LIMITE * 1000) / 10;
  const espacio = { bytes: estimado, datos: bytes, docs, limite: LIMITE, porcentaje: pct, porTipo: Object.fromEntries(Object.entries(porTipo).sort((a, b) => b[1] - a[1])), medido: Timestamp.now() };
  let copia = { hecha: false, motivo: 'Falta el secreto COPIA_CLAVE en GitHub' };
  if (CLAVE.length >= 12) {
    const datos = gzipSync(Buffer.from(lineas.join('\n')));
    writeFileSync('copia.spbak', cifrar(datos, CLAVE));
    copia = { hecha: true, docs, comprimido: datos.length, fecha: Timestamp.now(), ejecucion: process.env.GITHUB_RUN_ID || '' };
  } else if (CLAVE) copia = { hecha: false, motivo: 'La contraseña COPIA_CLAVE es demasiado corta (mínimo 12 caracteres)' };
  const prev = (await db.doc('sistema/espacio').get()).data() || {};
  await db.doc('sistema/espacio').set({ ...espacio, copia: copia.hecha ? copia : { ...(prev.copia?.hecha ? prev.copia : {}), aviso: copia.motivo } });
  resumen(`## Stage Pilot · copia de seguridad\n- Documentos: ${docs}\n- Espacio estimado: ${(estimado / 1024 / 1024).toFixed(1)} MB de 1024 MB (${pct} %)\n- Copia: ${copia.hecha ? `guardada y cifrada (${(copia.comprimido / 1024 / 1024).toFixed(1)} MB comprimida)` : 'NO — ' + copia.motivo}`);
}

async function restaurar() {
  if (!CLAVE) throw new Error('Falta el secreto COPIA_CLAVE');
  if (!existsSync('copia.spbak')) throw new Error('No se encuentra la copia (copia.spbak)');
  const todo = process.env.COPIA_RESTAURAR === 'todo';
  const lineas = gunzipSync(descifrar(readFileSync('copia.spbak'), CLAVE)).toString().split('\n').filter(Boolean);
  let creados = 0, sobrescritos = 0, iguales = 0;
  let lote = db.batch(), enLote = 0;
  for (const l of lineas) {
    const { p, d } = JSON.parse(l);
    if (p.startsWith('sistema/')) continue;
    const ref = db.doc(p);
    const existe = (await ref.get()).exists;
    if (existe && !todo) { iguales++; continue; }
    lote.set(ref, deJSON(d)); enLote++; existe ? sobrescritos++ : creados++;
    if (enLote >= 400) { await lote.commit(); lote = db.batch(); enLote = 0; }
  }
  if (enLote) await lote.commit();
  resumen(`## Stage Pilot · restauración (${todo ? 'todo' : 'solo lo que faltaba'})\n- Recuperados: ${creados}\n- Sobrescritos: ${sobrescritos}\n- Sin tocar (ya existían): ${iguales}`);
}

try { if (MODO === 'restaurar') await restaurar(); else await copiar(); process.exit(0); }
catch (e) { resumen('ERROR: ' + e.message); process.exit(1); }
