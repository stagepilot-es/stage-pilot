// Contra rider de la sala o del festival (PDF) adjunto a una hoja de ruta.
// Datos: en la hoja, contraRider = { nombre, bytes, partes }
//        oficinas/{oid}/grupos/{gid}/eventos/{eid}/contrarider/p0…pN  con el PDF en base64 por trozos
import { interno } from './db.js';

const { F } = interno;
export const MAX_CR = 10 * 1024 * 1024;   // 10 MB
const TROZO = 800000;                     // caracteres base64 por documento (< 1 MiB)
const ref = (oid, gid, eid, i) => F.doc(interno.db, 'oficinas', oid, 'grupos', gid, 'eventos', eid, 'contrarider', 'p' + i);

export const esPdf = (f) => !!f && (f.type === 'application/pdf' || (!f.type && /\.pdf$/i.test(f.name)));

export async function subirContraRider(oid, gid, eid, archivo, anterior) {
  const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = rej; fr.readAsDataURL(archivo); });
  if (!b64.startsWith('JVBER')) throw new Error('El archivo no parece un PDF');
  const partes = Math.ceil(b64.length / TROZO);
  for (let i = 0; i < partes; i++) await interno.escribir(F.setDoc(ref(oid, gid, eid, i), { datos: b64.slice(i * TROZO, (i + 1) * TROZO), ...interno.firma() }));
  for (let i = partes; i < (anterior?.partes || 0); i++) await interno.escribir(F.deleteDoc(ref(oid, gid, eid, i))).catch(() => {});
  return { nombre: archivo.name.slice(0, 120), bytes: archivo.size, partes };
}

async function leerB64(oid, gid, eid, cr) {
  let d = '';
  for (let i = 0; i < (cr?.partes || 0); i++) { const s = await F.getDoc(ref(oid, gid, eid, i)); d += s.data()?.datos || ''; }
  if (!d.startsWith('JVBER')) throw new Error('No se pudo leer el contra rider');
  return d;
}

export async function bytesContraRider(ev) {
  const bin = atob(await leerB64(ev.oficinaId, ev.grupoId, ev.id, ev.contraRider));
  const b = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) b[i] = bin.charCodeAt(i);
  return b;
}

export async function borrarContraRider(oid, gid, eid, cr) {
  for (let i = 0; i < (cr?.partes || 0); i++) await interno.escribir(F.deleteDoc(ref(oid, gid, eid, i))).catch(() => {});
}

// Copia el PDF a otra hoja (al duplicarla) o lo mueve (si la hoja cambia de banda)
export async function copiarContraRider(prev, gid, eid, { mover = false } = {}) {
  const d = await leerB64(prev.oficinaId, prev.grupoId, prev.id, prev.contraRider);
  const partes = Math.ceil(d.length / TROZO);
  for (let i = 0; i < partes; i++) await interno.escribir(F.setDoc(ref(prev.oficinaId, gid, eid, i), { datos: d.slice(i * TROZO, (i + 1) * TROZO), ...interno.firma() }));
  if (mover) await borrarContraRider(prev.oficinaId, prev.grupoId, prev.id, prev.contraRider);
  return { ...prev.contraRider, partes };
}

export const nombreArchivoCR = (ev) => {
  const n = String(ev.contraRider?.nombre || '').replace(/[^\p{L}\p{N} ._-]+/gu, '').trim();
  return /\.pdf$/i.test(n) ? n : `Contra rider ${(ev.venue?.nombre || ev.titulo || '').replace(/[^\p{L}\p{N} ._-]+/gu, '')} ${ev.fecha || ''}`.trim() + '.pdf';
};
