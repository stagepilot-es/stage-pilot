// Ataques contra las reglas de Firestore en el emulador local (gratis, sin tocar la base real).
// Cada línea intenta algo que un atacante haría (debe denegarse) o un uso normal (debe permitirse).
// Uso (una vez: npm i firebase-tools @firebase/rules-unit-testing firebase en una carpeta aparte, con Java instalado):
//   RULES=/ruta/a/firestore.rules npx firebase emulators:exec --only firestore --project demo-sp "node ataque.mjs"
// Debe terminar en «TODO BIEN». Con VER=1 enseña por qué se deniega cada cosa.
import { initializeTestEnvironment, assertFails, assertSucceeds } from '@firebase/rules-unit-testing';
import { doc, getDoc, setDoc, updateDoc, deleteDoc, serverTimestamp, Timestamp } from 'firebase/firestore';
import { readFileSync } from 'node:fs';
const env = await initializeTestEnvironment({ projectId: 'demo-sp', firestore: { rules: readFileSync(process.env.RULES, 'utf8'), host: '127.0.0.1', port: 8080 } });
const O = 'oficinas/o1', G = O + '/grupos/g1';
const yo = (e, extra = {}) => env.authenticatedContext(e, { email: e, email_verified: true, ...extra }).firestore();
const f = (e) => ({ updatedBy: e, updatedAt: serverTimestamp() });
await env.withSecurityRulesDisabled(async (c) => {
  const d = c.firestore(); const s = (p, v) => setDoc(doc(d, p), v);
  await s(O, { nombre: 'Of', simulacion: false });
  await s(O + '/staff/resp@x.es', { email: 'resp@x.es', rol: 'responsable' });
  await s(O + '/staff/ed@x.es', { email: 'ed@x.es', rol: 'editor', permisos: { dni: false, dniVer: false, hojas: false, hojasVer: false, banda: true } });
  await s(O + '/staff/ed2@x.es', { email: 'ed2@x.es', rol: 'editor' });
  await s(G, { nombre: 'Banda', oficinaId: 'o1' });
  await s(G + '/privado/invitacion', { token: 'TOKEN123', caduca: null });
  await s(G + '/lectores/lec@x.es', { email: 'lec@x.es', rol: 'lector' });
  await s(G + '/dni/abcd1', { nombre: 'Persona', numero: '12345678Z' });
  await s(G + '/eventos/e1', { titulo: 'Bolo', fecha: '2027-01-01', oficinaId: 'o1', grupoId: 'g1' });
  await s(G + '/eventos/e1/privado/caja', { cache: 1000 });
  await s('formularios/' + 'f'.repeat(32), { oficinaId: 'o1', estado: 'enviado', caduca: Timestamp.fromMillis(Date.now() + 864e5), eventoId: 'e1', grupoId: 'g1', campos: [] });
  await s('riders_publicos/' + 'r'.repeat(24), { oficinaId: 'o1', grupoId: 'g1', riderId: 'r1', publico: false, rider: {} });
  await s('avisos_tokens/t1', { email: 'lec@x.es', token: 'abc' });
});
const R = [];
const prueba = async (nombre, esperado, fn) => {
  let ok; try { await fn(); ok = true; } catch (e) { ok = false; if (process.env.VER) console.log(nombre, "→", String(e.message).slice(0, 300)); }
  R.push([ok === esperado ? 'OK ' : 'MAL', nombre, ok ? 'permitido' : 'denegado']);
};
const P = true, N = false; // P = debe permitirse, N = debe denegarse
const big = 'x'.repeat(900000);
// --- Ataques (deben denegarse) ---
await prueba('Extraño lee la oficina', N, () => getDoc(doc(yo('malo@x.es'), O)));
await prueba('Extraño lee un DNI', N, () => getDoc(doc(yo('malo@x.es'), G + '/dni/abcd1')));
await prueba('Correo sin verificar (admin falso) lee la oficina', N, () => getDoc(doc(yo('stagepilot.produccion@gmail.com', { email_verified: false }), O)));
await prueba('Extraño se une a la banda sin token', N, () => setDoc(doc(yo('malo@x.es'), G + '/lectores/malo@x.es'), { email: 'malo@x.es', nombre: 'M', token: 'MAL', unidoEn: serverTimestamp() }));
await prueba('Extraño se une con rol editor', N, () => setDoc(doc(yo('malo@x.es'), G + '/lectores/malo@x.es'), { email: 'malo@x.es', rol: 'editor', token: 'TOKEN123' }));
await prueba('Extraño se apunta como responsable', N, () => setDoc(doc(yo('malo@x.es'), O + '/staff/malo@x.es'), { email: 'malo@x.es', rol: 'responsable', ...f('malo@x.es') }));
await prueba('Editor se sube a responsable', N, () => updateDoc(doc(yo('ed@x.es'), O + '/staff/ed@x.es'), { rol: 'responsable', ...f('ed@x.es') }));
await prueba('Editor se quita sus límites', N, () => updateDoc(doc(yo('ed@x.es'), O + '/staff/ed@x.es'), { permisos: {}, ...f('ed@x.es') }));
await prueba('Integrante se da permisos', N, () => updateDoc(doc(yo('lec@x.es'), G + '/lectores/lec@x.es'), { permisos: { dniVer: true, dni: true } }));
await prueba('Integrante se pone rol editor', N, () => updateDoc(doc(yo('lec@x.es'), G + '/lectores/lec@x.es'), { rol: 'editor' }));
await prueba('Integrante lee DNI', N, () => getDoc(doc(yo('lec@x.es'), G + '/dni/abcd1')));
await prueba('Integrante lee finanzas', N, () => getDoc(doc(yo('lec@x.es'), G + '/eventos/e1/privado/caja')));
await prueba('Integrante lee el token de invitación', N, () => getDoc(doc(yo('lec@x.es'), G + '/privado/invitacion')));
await prueba('Integrante edita la hoja', N, () => updateDoc(doc(yo('lec@x.es'), G + '/eventos/e1'), { titulo: 'X', ...f('lec@x.es') }));
await prueba('Editor con DNI prohibido lee DNI', N, () => getDoc(doc(yo('ed@x.es'), G + '/dni/abcd1')));
await prueba('Editor sin DNI se añade a la banda como «editor» (escalada)', N, () => setDoc(doc(yo('ed@x.es'), G + '/lectores/ed@x.es'), { email: 'ed@x.es', nombre: '', rol: 'editor', ...f('ed@x.es') }));
await prueba('Editor sin límites se añade a sí mismo', N, () => setDoc(doc(yo('ed2@x.es'), G + '/lectores/ed2@x.es'), { email: 'ed2@x.es', nombre: '', rol: 'lector', ...f('ed2@x.es') }));
await prueba('Responsable se añade a sí mismo', P, () => setDoc(doc(yo('resp@x.es'), G + '/lectores/resp@x.es'), { email: 'resp@x.es', nombre: '', rol: 'lector', ...f('resp@x.es') }));
await prueba('Escritura sin firma', N, () => updateDoc(doc(yo('resp@x.es'), G + '/eventos/e1'), { titulo: 'X', updatedBy: 'otro@x.es' }));
await prueba('Promotor cambia la oficina del formulario', N, () => updateDoc(doc(env.unauthenticatedContext().firestore(), 'formularios/' + 'f'.repeat(32)), { oficinaId: 'o2' }));
await prueba('Sin sesión lee rider no público', N, () => getDoc(doc(env.unauthenticatedContext().firestore(), 'riders_publicos/' + 'r'.repeat(24))));
await prueba('Robar el token de avisos de otro', N, () => setDoc(doc(yo('malo@x.es'), 'avisos_tokens/t1'), { email: 'malo@x.es', token: 'x', ...f('malo@x.es') }));
await prueba('Extraño llena la base con el registro (900 KB)', N, () => setDoc(doc(yo('malo@x.es'), 'registro/r1'), { accion: big, detalle: '', oficina: '', por: 'malo@x.es', nombre: '', fecha: serverTimestamp() }));
await prueba('Extraño llena la base con avisos_tokens (900 KB)', N, () => setDoc(doc(yo('malo@x.es'), 'avisos_tokens/t9'), { email: 'malo@x.es', token: 'x', zona: big, ...f('malo@x.es') }));
await prueba('Responsable marca su oficina como simulación', N, () => updateDoc(doc(yo('resp@x.es'), O), { simulacion: true, ...f('resp@x.es') }));
await prueba('Editor con límites lee el enlace de invitación', N, () => getDoc(doc(yo('ed@x.es'), G + '/privado/invitacion')));
await prueba('Editor con límites cambia el enlace de invitación', N, () => setDoc(doc(yo('ed@x.es'), G + '/privado/invitacion'), { token: 'MIO', caduca: null, ...f('ed@x.es') }));
await prueba('Editor con límites invita a otra cuenta suya', N, () => setDoc(doc(yo('ed@x.es'), G + '/lectores/ed.otra@x.es'), { email: 'ed.otra@x.es', nombre: '', rol: 'lector', ...f('ed@x.es') }));
// --- Usos normales (deben seguir funcionando) ---
await prueba('Responsable lee DNI', P, () => getDoc(doc(yo('resp@x.es'), G + '/dni/abcd1')));
await prueba('Responsable cambia la oficina', P, () => updateDoc(doc(yo('resp@x.es'), O), { nombre: 'Of 2', ...f('resp@x.es') }));
await prueba('Responsable invita como editor', P, () => setDoc(doc(yo('resp@x.es'), G + '/lectores/nuevo@x.es'), { email: 'nuevo@x.es', nombre: '', rol: 'editor', ...f('resp@x.es') }));
await prueba('Editor invita como lector', P, () => setDoc(doc(yo('ed2@x.es'), G + '/lectores/otro@x.es'), { email: 'otro@x.es', nombre: '', rol: 'lector', invitadoEn: serverTimestamp(), invitadoPor: 'ed2@x.es', ...f('ed2@x.es') }));
await prueba('Editor reenvía invitación (merge, sin tocar rol)', P, () => setDoc(doc(yo('ed2@x.es'), G + '/lectores/nuevo@x.es'), { email: 'nuevo@x.es', nombre: 'N', invitadoEn: serverTimestamp(), invitadoPor: 'ed2@x.es', ...f('ed2@x.es') }, { merge: true }));
await prueba('Persona se une con el token', P, () => setDoc(doc(yo('fan@x.es'), G + '/lectores/fan@x.es'), { email: 'fan@x.es', nombre: 'F', token: 'TOKEN123', unidoEn: serverTimestamp() }));
await prueba('Integrante lee la hoja', P, () => getDoc(doc(yo('lec@x.es'), G + '/eventos/e1')));
await prueba('Registro normal', P, () => setDoc(doc(yo('malo@x.es'), 'registro/r2'), { accion: 'baja', detalle: 'Se da de baja', oficina: 'o1', por: 'malo@x.es', nombre: 'M', fecha: serverTimestamp() }));
await prueba('Registro de oficina normal', P, () => setDoc(doc(yo('ed2@x.es'), O + '/registro/r3'), { accion: 'rol', detalle: 'x', por: 'ed2@x.es', nombre: 'E', fecha: serverTimestamp() }));
await prueba('Activar avisos normal', P, () => setDoc(doc(yo('lec@x.es'), 'avisos_tokens/t2'), { email: 'lec@x.es', token: 'tok', plataforma: 'Android', prefs: { cambios: true, recordatorios: true }, zona: 'Europe/Madrid', proyecto: 'stage-pilot-91387', ...f('lec@x.es') }));
await prueba('Promotor responde', P, () => updateDoc(doc(env.unauthenticatedContext().firestore(), 'formularios/' + 'f'.repeat(32)), { respuesta: { nombre: 'P', campos: { a: 'b' } }, estado: 'respondido', respondidoAt: serverTimestamp() }));
await prueba('Admin marca simulación', P, () => updateDoc(doc(yo('stagepilot.produccion@gmail.com'), O), { simulacion: true, ...f('stagepilot.produccion@gmail.com') }));
await prueba('Editor sin límites lee el enlace de invitación', P, () => getDoc(doc(yo('ed2@x.es'), G + '/privado/invitacion')));
await prueba('Editor con límites borra la banda (incluido el enlace)', P, () => deleteDoc(doc(yo('ed@x.es'), G + '/privado/invitacion')));
// v3.50.2: 8 planos + la portada (9 adjuntos) sí; 10 no
const adjs = (n) => Array.from({ length: n }, (_, i) => ({ id: 'a' + i, tipo: i ? 'otro' : 'portada', partes: 1 }));
await prueba('Responsable guarda rider con 8 planos y portada', P, () => setDoc(doc(yo('resp@x.es'), G + '/riders/rp'), { nombre: 'R', adjuntos: adjs(9), ...f('resp@x.es') }));
await prueba('Rider con 10 adjuntos', N, () => setDoc(doc(yo('resp@x.es'), G + '/riders/rp2'), { nombre: 'R', adjuntos: adjs(10), ...f('resp@x.es') }));
for (const r of R) console.log(r.join(' | '));
console.log(R.some((r) => r[0] === 'MAL') ? 'HAY FALLOS' : 'TODO BIEN');
await env.cleanup();
