// Capa de datos de Stage Pilot: Firebase Auth + Firestore, roles por oficina y banda, suscripciones en tiempo real.
//
// Estructura (todo cuelga de la oficina, así las reglas de seguridad son sencillas y seguras):
//   oficinas/{oid}                               datos de la oficina (nombre, contacto, logo, clave Places)
//   oficinas/{oid}/staff/{email}                 personal de la oficina (editores)
//   oficinas/{oid}/rutas/{rid}                   rutas guardadas de la calculadora
//   oficinas/{oid}/directorio/{id}               directorio: hoteles, salas, festivales, locales de ensayo, restaurantes
//   oficinas/{oid}/vehiculos/{id}                vehículos (furgonetas, coches, camiones…)
//   oficinas/{oid}/material/{id}                 inventario de material (sonido, luces, backline…)
//   oficinas/{oid}/grupos/{gid}                  bandas
//   oficinas/{oid}/grupos/{gid}/privado/invitacion   token secreto del enlace de invitación
//   oficinas/{oid}/grupos/{gid}/lectores/{email}     miembros de la banda (solo lectura)
//   oficinas/{oid}/grupos/{gid}/eventos/{eid}        hojas de ruta  (+ /privado/finanzas)
//   staffIdx/{email}__{oid}   { email, oficina, rol }   índice para saber a qué oficinas entra alguien
//   usuarios/{email}   { bandas: ["oid/gid"] }   índice de bandas a las que se ha unido alguien
//   solicitudes/{email}  { oficina, nombre, nota, estado }   petición de oficina nueva (la aprueba el administrador)
import { firebaseConfig, ADMIN_EMAILS } from './config.js';
import { toast, store } from './util.js';

// MODO DEMO (vista previa con datos de ejemplo, sin Firebase): lo activa js/demo-flag.js
export const DEMO = !!window.__SP_DEMO;
const V = '10.14.1';
const fuente = (m) => (DEMO ? `./demo/firebase-${m}.js` : `https://www.gstatic.com/firebasejs/${V}/firebase-${m}.js`);
const { initializeApp } = await import(fuente('app'));
const A = await import(fuente('auth'));
const F = await import(fuente('firestore'));
const ADMINS = DEMO ? ['admin@demo.stagepilot'] : ADMIN_EMAILS;
export const adminEmails = () => ADMINS;

export const configurado = DEMO || !String(firebaseConfig.apiKey).startsWith('PON_');

let app, auth, db;
if (configurado) {
  app = initializeApp(firebaseConfig);
  auth = A.getAuth(app);
  auth.languageCode = 'es';
  try {
    db = F.initializeFirestore(app, { localCache: F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
  } catch (e) {
    console.warn('Caché persistente no disponible, uso memoria', e);
    db = F.getFirestore(app);
  }
}

// ---------- Estado global ----------
export const state = {
  user: null, email: '', nombre: '',
  esSuper: false,          // administrador general (Guille)
  staffDe: [],             // oids donde es personal de oficina
  rolIdx: {},              // oid -> rol según el índice (hasta que carga la lista de personal)
  rolBanda: {},            // gid -> 'lector' | 'editor' (rol propio en bandas donde es miembro)
  bandasLector: [],        // ["oid/gid"] a las que se ha unido
  oficinas: {},            // oid -> oficina (solo las que gestiona)
  staff: {},               // oid -> [ {id: email, ...} ]
  grupos: {},              // gid -> banda {id, oficinaId, ...}
  eventos: [],             // todas las hojas visibles {id, oficinaId, grupoId, ...}
  rutas: [],               // rutas de la oficina activa
  directorio: {},          // oid -> [fichas del directorio]
  solicitudes: [],         // solicitudes de oficina pendientes (solo administrador)
  vehiculos: {},           // oid -> [vehículos]
  material: {},            // oid -> [material]
  vista: '',               // oid de la oficina activa, o '__lector'
  listo: false
};
const eventosPor = {};     // gid -> [eventos]
const listeners = new Set();
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(qué) { listeners.forEach((fn) => fn(qué)); }

// ---------- Permisos (en la interfaz; la seguridad real está en firestore.rules) ----------
export const ROLES_OFICINA = { responsable: 'Responsable', editor: 'Editor', consulta: 'Consulta' };
export const ROLES_BANDA = { lector: 'Lector', editor: 'Editor de banda' };
export function rolOficina(oid) {
  if (state.esSuper) return 'admin';
  const yo = (state.staff[oid] || []).find((s) => s.id === state.email);
  return yo?.rol || state.rolIdx[oid] || null;
}
export const veOficina = (oid) => state.esSuper || state.staffDe.includes(oid);
export const editaOf = (oid) => ['admin', 'responsable', 'editor'].includes(rolOficina(oid));
export const respOf = (oid) => ['admin', 'responsable'].includes(rolOficina(oid));
export const editaBanda = (oid, gid) => editaOf(oid) || state.rolBanda[gid] === 'editor';
export const esStaffDe = veOficina;
export const esStaff = () => state.esSuper || state.staffDe.length > 0;
// Para eventos (oficinaId + grupoId) y para bandas (oficinaId + id)
export const puedeEditar = (item) => !!item && editaBanda(item.oficinaId, item.grupoId || item.id);
export const gestiona = (item) => !!item && editaOf(item.oficinaId);          // finanzas, enlaces, miembros, borrar bandas
export const puedeEditarAlgo = () => esStaff() || Object.values(state.rolBanda).includes('editor');
export const enVistaLector = () => state.vista === '__lector';
// Lo que se ve en pantalla según la oficina activa
export function gruposVisibles() {
  return Object.values(state.grupos)
    .filter((g) => (enVistaLector() ? state.bandasLector.includes(`${g.oficinaId}/${g.id}`) : g.oficinaId === state.vista))
    .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
}
export function eventosVisibles() {
  const ids = new Set(gruposVisibles().map((g) => g.id));
  return state.eventos.filter((e) => ids.has(e.grupoId));
}
export const oficinaActiva = () => (enVistaLector() ? null : state.oficinas[state.vista] || null);
export function opcionesVista() {
  const op = Object.values(state.oficinas).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '')).map((o) => [o.id, o.nombre || 'Oficina']);
  const soloLector = state.bandasLector.some((k) => !esStaffDe(k.split('/')[0]));
  if (soloLector) op.push(['__lector', 'Mis bandas']);
  return op;
}
export function cambiarVista(v) { state.vista = v; store.set('vista', v); suscribirRutas(); emit('vista'); }

// ---------- Autenticación ----------
const proveedor = () => { const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; };

export async function entrar() {
  try {
    await A.signInWithPopup(auth, proveedor());
  } catch (e) {
    // iPhone/iPad en modo app o navegadores que bloquean ventanas: redirección
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) {
      await A.signInWithRedirect(auth, proveedor());
    } else if (e.code !== 'auth/popup-closed-by-user') throw e;
  }
}
// Cerrar sesión borra TODO lo guardado en el dispositivo: caché de la base de datos, ajustes, bloqueo biométrico.
// Así otra persona que use el mismo móvil u ordenador no ve nada de la sesión anterior.
export async function salir() {
  olvidarGmail();
  try { await A.signOut(auth); } catch (e) { console.warn(e); }
  if (DEMO) return;
  try {
    const tema = localStorage.getItem('mt.tema');
    localStorage.clear(); sessionStorage.clear();
    if (tema) localStorage.setItem('mt.tema', tema);
  } catch { /* modo privado */ }
  try { await F.terminate(db); await F.clearIndexedDbPersistence(db); } catch (e) { console.warn('caché', e); }
  location.reload();
}

// Token de Gmail (solo lectura). Se pide al usuario y se guarda SOLO en memoria.
let gmailToken = null, gmailExpira = 0;
export async function tokenGmail(forzar = false) {
  if (DEMO) return 'demo';
  if (!forzar && gmailToken && Date.now() < gmailExpira) return gmailToken;
  const p = proveedor();
  p.addScope('https://www.googleapis.com/auth/gmail.readonly');
  p.setCustomParameters({ login_hint: state.email, prompt: 'consent' });
  const res = await A.reauthenticateWithPopup(auth.currentUser, p);
  const cred = A.GoogleAuthProvider.credentialFromResult(res);
  if (!cred?.accessToken) throw new Error('Google no devolvió permiso de Gmail');
  gmailToken = cred.accessToken;
  gmailExpira = Date.now() + 55 * 60 * 1000;
  return gmailToken;
}
export function olvidarGmail() { gmailToken = null; gmailExpira = 0; }

// ---------- Invitación pendiente (enlace abierto antes de iniciar sesión) ----------
export const invitacionPendiente = () => store.get('invitacion', null);
export const guardarInvitacion = (inv) => store.set('invitacion', inv);
const borrarInvitacion = () => store.set('invitacion', null);

// ---------- Arranque ----------
let unsubs = [];
const subsDin = new Map(); // suscripciones que van y vienen (bandas, eventos, staff)
function limpiarSubs() { unsubs.forEach((u) => u()); unsubs = []; subsDin.forEach((u) => u()); subsDin.clear(); }
function sub(clave, fn) { if (!subsDin.has(clave)) subsDin.set(clave, fn()); }
function unsub(clave) { subsDin.get(clave)?.(); subsDin.delete(clave); }

export function iniciar(onAuth) {
  if (!configurado) { onAuth('sin-config'); return; }
  A.getRedirectResult(auth).catch((e) => console.warn(e));
  A.onAuthStateChanged(auth, async (user) => {
    limpiarSubs();
    Object.keys(eventosPor).forEach((k) => delete eventosPor[k]);
    Object.assign(state, { user, email: user?.email?.toLowerCase() || '', nombre: user?.displayName || '', esSuper: false, staffDe: [], rolIdx: {}, rolBanda: {}, bandasLector: [], directorio: {},
      oficinas: {}, staff: {}, grupos: {}, eventos: [], rutas: [], solicitudes: [], vehiculos: {}, material: {}, vista: '', listo: false });
    if (!user) return onAuth('fuera');
    try {
      state.esSuper = ADMINS.map((x) => x.toLowerCase()).includes(state.email);
      // 1) ¿Viene de un enlace de invitación? Se une a la banda antes de nada
      const inv = invitacionPendiente();
      let unida = null;
      if (inv) {
        try { unida = await unirse(inv.o, inv.g, inv.t); }
        catch (e) { console.warn(e); onAuth('invitacion-invalida'); borrarInvitacion(); return; }
        borrarInvitacion();
      }
      // 2) Índices de acceso
      const [si, ui] = await Promise.all([
        F.getDocs(F.query(F.collection(db, 'staffIdx'), F.where('email', '==', state.email))).catch((e) => { console.warn(e); return { docs: [] }; }),
        F.getDoc(F.doc(db, 'usuarios', state.email)).catch(() => null)
      ]);
      si.docs.forEach((d) => { const x = d.data(); if (x.oficina) { state.staffDe.push(x.oficina); state.rolIdx[x.oficina] = x.rol; } });
      state.bandasLector = ui?.exists() ? (ui.data().bandas || []) : [];
      if (!state.esSuper && !state.staffDe.length && !state.bandasLector.length) return onAuth('sin-acceso', await miSolicitud());
      // 3) Oficina activa
      const guardada = store.get('vista', '');
      state.vista = unida ? '__lector' : guardada;
      suscribir();
      onAuth('dentro', unida);
    } catch (e) {
      console.error(e);
      onAuth(e.code === 'permission-denied' ? 'sin-acceso' : 'error', e);
    }
  });
}

const err = (qué) => (e) => { console.warn(qué, e); if (e.code !== 'permission-denied') emit('error'); };

function juntarEventos() {
  state.eventos = Object.values(eventosPor).flat()
    .sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '') || (a.titulo || '').localeCompare(b.titulo || ''));
}

// Escucha las hojas de ruta de una banda
function suscribirEventos(oid, gid) {
  sub('ev:' + gid, () => F.onSnapshot(F.collection(db, 'oficinas', oid, 'grupos', gid, 'eventos'), (qs) => {
    eventosPor[gid] = qs.docs.map((d) => ({ id: d.id, ...d.data(), oficinaId: oid, grupoId: gid }));
    juntarEventos(); state.listo = true; emit('eventos');
  }, (e) => { err('eventos ' + gid)(e); state.listo = true; emit('eventos'); }));
}
function quitarBanda(gid) {
  unsub('ev:' + gid); unsub('g:' + gid); unsub('r:' + gid); delete state.rolBanda[gid];
  delete eventosPor[gid]; delete state.grupos[gid]; juntarEventos();
}

// Escucha una oficina completa (personal de oficina / administrador)
function suscribirOficina(oid) {
  sub('of:' + oid, () => F.onSnapshot(F.doc(db, 'oficinas', oid), (s) => {
    if (s.exists()) state.oficinas[oid] = { id: oid, ...s.data() }; else delete state.oficinas[oid];
    elegirVistaSiFalta(); emit('oficinas');
  }, err('oficina')));
  sub('st:' + oid, () => F.onSnapshot(F.collection(db, 'oficinas', oid, 'staff'), (qs) => {
    state.staff[oid] = qs.docs.map((d) => ({ id: d.id, ...d.data() })); emit('staff');
  }, err('staff')));
  sub('dir:' + oid, () => F.onSnapshot(F.collection(db, 'oficinas', oid, 'directorio'), (qs) => {
    state.directorio[oid] = qs.docs.map((d) => ({ id: d.id, ...d.data(), oficinaId: oid })).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
    emit('directorio');
  }, err('directorio')));
  ['vehiculos', 'material'].forEach((tipo) => sub(tipo + ':' + oid, () => F.onSnapshot(F.collection(db, 'oficinas', oid, tipo), (qs) => {
    state[tipo][oid] = qs.docs.map((d) => ({ id: d.id, ...d.data(), oficinaId: oid })).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
    emit(tipo);
  }, err(tipo))));
  sub('gs:' + oid, () => F.onSnapshot(F.collection(db, 'oficinas', oid, 'grupos'), (qs) => {
    const vivos = new Set();
    qs.docs.forEach((d) => { vivos.add(d.id); state.grupos[d.id] = { id: d.id, ...d.data(), oficinaId: oid }; suscribirEventos(oid, d.id); });
    Object.values(state.grupos).filter((g) => g.oficinaId === oid && !vivos.has(g.id)).forEach((g) => quitarBanda(g.id));
    if (!qs.docs.length) state.listo = true;
    emit('grupos');
  }, err('grupos')));
}

function suscribir() {
  if (state.esSuper) {
    unsubs.push(F.onSnapshot(F.query(F.collection(db, 'solicitudes'), F.where('estado', '==', 'pendiente')), (qs) => {
      state.solicitudes = qs.docs.map((d) => ({ id: d.id, ...d.data() }))
        .sort((a, b) => (a.creadaEn?.seconds || 0) - (b.creadaEn?.seconds || 0));
      emit('solicitudes');
    }, err('solicitudes')));
    unsubs.push(F.onSnapshot(F.collection(db, 'oficinas'), (qs) => {
      const vivas = new Set(qs.docs.map((d) => d.id));
      qs.docs.forEach((d) => { state.oficinas[d.id] = { id: d.id, ...d.data() }; suscribirOficina(d.id); });
      Object.keys(state.oficinas).filter((o) => !vivas.has(o)).forEach((o) => { delete state.oficinas[o]; delete state.directorio[o]; delete state.vehiculos[o]; delete state.material[o]; ['of:', 'st:', 'gs:', 'dir:', 'vehiculos:', 'material:'].forEach((p) => unsub(p + o)); });
      if (!qs.docs.length) state.listo = true;
      elegirVistaSiFalta(); emit('oficinas');
    }, err('oficinas')));
  }
  state.staffDe.forEach(suscribirOficina);
  // Bandas en las que es lector (de oficinas que no gestiona)
  state.bandasLector.forEach((k) => {
    const [oid, gid] = k.split('/');
    if (esStaffDe(oid)) return;
    sub('r:' + gid, () => F.onSnapshot(F.doc(db, 'oficinas', oid, 'grupos', gid, 'lectores', state.email), (s) => {
      state.rolBanda[gid] = s.exists() ? (s.data().rol || 'lector') : null; emit('roles');
    }, () => {}));
    sub('g:' + gid, () => F.onSnapshot(F.doc(db, 'oficinas', oid, 'grupos', gid), (s) => {
      if (s.exists()) { state.grupos[gid] = { id: gid, ...s.data(), oficinaId: oid }; suscribirEventos(oid, gid); }
      else quitarBanda(gid);
      emit('grupos');
    }, (e) => { console.warn('banda sin acceso', k, e.code); quitarBanda(gid); state.bandasLector = state.bandasLector.filter((x) => x !== k); state.listo = true; emit('grupos'); }));
  });
  if (!state.esSuper && !state.staffDe.length && !state.bandasLector.length) state.listo = true;
  elegirVistaSiFalta();
  suscribirRutas();
}

function elegirVistaSiFalta() {
  const ops = opcionesVista().map(([k]) => k);
  if (!ops.length) { state.vista = esStaff() ? '' : '__lector'; return; }
  if (!ops.includes(state.vista)) {
    // Mientras cargan las oficinas, no cambiamos una vista guardada válida
    if (state.vista && state.vista !== '__lector' && (state.esSuper || state.staffDe.includes(state.vista)) && !state.oficinas[state.vista]) return;
    state.vista = ops[0];
    suscribirRutas();
  }
}

let rutasVista = null;
function suscribirRutas() {
  const oid = enVistaLector() ? null : state.vista;
  if (rutasVista === oid) return;
  unsub('rutas'); rutasVista = oid; state.rutas = [];
  if (!oid || !esStaffDe(oid)) return;
  sub('rutas', () => F.onSnapshot(F.collection(db, 'oficinas', oid, 'rutas'), (qs) => {
    state.rutas = qs.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '')); emit('rutas');
  }, err('rutas')));
}

// ---------- Escritura ----------
// Sin cobertura, Firestore guarda en el dispositivo pero la promesa no termina hasta sincronizar.
// escribir() espera como mucho 2,5 s: si no hay respuesta, sigue (el cambio ya está en local).
async function escribir(p) {
  let terminado = false;
  p.then(() => {}, (e) => { if (terminado) toast('Un cambio no se pudo sincronizar: ' + (e.code || e.message), 'error'); });
  const r = await Promise.race([p.then(() => 'ok'), new Promise((res) => setTimeout(() => res('pendiente'), 2500))]);
  terminado = true;
  if (r === 'pendiente' && !navigator.onLine) toast('Sin conexión: guardado en el dispositivo. Se sincronizará al volver la cobertura.', 'aviso');
  return r;
}
const firma = () => ({ updatedAt: F.serverTimestamp(), updatedBy: state.email });
const refGrupo = (oid, gid) => F.doc(db, 'oficinas', oid, 'grupos', gid);
const refEvento = (oid, gid, eid) => F.doc(db, 'oficinas', oid, 'grupos', gid, 'eventos', eid);
const refFinanzas = (oid, gid, eid) => F.doc(db, 'oficinas', oid, 'grupos', gid, 'eventos', eid, 'privado', 'finanzas');

// Guarda una hoja de ruta. Si cambia de banda, se mueve (se crea en la nueva y se borra de la antigua).
export async function guardarEvento(prev, gid, datos, finanzas) {
  const g = state.grupos[gid];
  if (!g) throw new Error('Elige una banda');
  const oid = g.oficinaId;
  const data = { ...datos, oficinaId: oid, grupoId: gid, ...firma() };
  const mismo = prev && prev.grupoId === gid;
  const ref = mismo ? refEvento(oid, gid, prev.id) : F.doc(F.collection(db, 'oficinas', oid, 'grupos', gid, 'eventos'));
  if (prev?.createdAt) { data.createdAt = prev.createdAt; data.createdBy = prev.createdBy || ''; }
  else { data.createdAt = F.serverTimestamp(); data.createdBy = state.email; }
  const ps = [F.setDoc(ref, data)];
  if (finanzas && editaOf(oid)) ps.push(F.setDoc(refFinanzas(oid, gid, ref.id), { ...finanzas, ...firma() }));
  if (prev && !mismo) { if (editaOf(prev.oficinaId)) ps.push(F.deleteDoc(refFinanzas(prev.oficinaId, prev.grupoId, prev.id))); ps.push(F.deleteDoc(refEvento(prev.oficinaId, prev.grupoId, prev.id))); }
  await escribir(Promise.all(ps));
  return ref.id;
}
export async function actualizarEvento(ev, parcial) {
  await escribir(F.updateDoc(refEvento(ev.oficinaId, ev.grupoId, ev.id), { ...parcial, ...firma() }));
}
export async function borrarEvento(ev) {
  const ps = [F.deleteDoc(refEvento(ev.oficinaId, ev.grupoId, ev.id))];
  if (editaOf(ev.oficinaId)) ps.push(F.deleteDoc(refFinanzas(ev.oficinaId, ev.grupoId, ev.id)), F.deleteDoc(F.doc(db, 'oficinas', ev.oficinaId, 'grupos', ev.grupoId, 'eventos', ev.id, 'privado', 'produccion')));
  await escribir(Promise.all(ps));
}
// Advance (checklist de producción): detalle privado + resumen visible en la hoja
export async function leerProduccion(ev) {
  if (!gestiona(ev) || !ev.id) return null;
  try { const s = await F.getDoc(F.doc(db, 'oficinas', ev.oficinaId, 'grupos', ev.grupoId, 'eventos', ev.id, 'privado', 'produccion')); return s.exists() ? s.data() : null; }
  catch (e) { console.warn('produccion', e); return null; }
}
export async function guardarProduccion(ev, items) {
  const hechos = items.filter((i) => i.hecho).length;
  await escribir(Promise.all([
    F.setDoc(F.doc(db, 'oficinas', ev.oficinaId, 'grupos', ev.grupoId, 'eventos', ev.id, 'privado', 'produccion'), { items, ...firma() }),
    F.updateDoc(refEvento(ev.oficinaId, ev.grupoId, ev.id), { avance: { hechos, total: items.length }, ...firma() })
  ]));
}
export async function leerFinanzas(ev) {
  if (!gestiona(ev) || !ev.id) return null;
  try {
    const s = await F.getDoc(refFinanzas(ev.oficinaId, ev.grupoId, ev.id));
    return s.exists() ? s.data() : null;
  } catch (e) { console.warn('finanzas', e); return null; }
}

// ---------- Bandas ----------
export async function guardarGrupo(oid, gid, datos) {
  const of = state.oficinas[oid];
  const ref = gid ? refGrupo(oid, gid) : F.doc(F.collection(db, 'oficinas', oid, 'grupos'));
  // Se copian nombre y contacto de la oficina: los miembros de la banda no pueden leer la oficina
  const extra = of ? { oficinaNombre: of.nombre || '', oficinaContacto: of.contacto || '', oficinaLogo: of.logoUrl || '', oficinaMarca: of.marca || {} } : {};
  await escribir(F.setDoc(ref, { ...datos, oficinaId: oid, ...extra, ...firma() }, { merge: !!gid }));
  return ref.id;
}
export async function borrarGrupo(g) {
  const oid = g.oficinaId, gid = g.id;
  const evs = state.eventos.filter((e) => e.grupoId === gid);
  const lectores = await F.getDocs(F.collection(db, 'oficinas', oid, 'grupos', gid, 'lectores')).catch(() => ({ docs: [] }));
  const ps = [
    ...evs.flatMap((e) => [F.deleteDoc(refFinanzas(oid, gid, e.id)), F.deleteDoc(refEvento(oid, gid, e.id))]),
    ...lectores.docs.map((d) => F.deleteDoc(d.ref)),
    F.deleteDoc(F.doc(db, 'oficinas', oid, 'grupos', gid, 'privado', 'invitacion')),
    F.deleteDoc(refGrupo(oid, gid))
  ];
  await escribir(Promise.all(ps));
}

// ---------- Enlaces de invitación ----------
function tokenAleatorio() {
  const b = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function urlInvitacion(oid, gid, token) {
  const base = location.href.split('#')[0].split('?')[0];
  return `${base}#/unirse?o=${encodeURIComponent(oid)}&g=${encodeURIComponent(gid)}&t=${encodeURIComponent(token)}`;
}
export async function enlaceInvitacion(g, regenerar = false) {
  const ref = F.doc(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'privado', 'invitacion');
  let token = null;
  if (!regenerar) { const s = await F.getDoc(ref).catch(() => null); token = s?.exists() ? s.data().token : null; }
  if (!token) { token = tokenAleatorio(); await escribir(F.setDoc(ref, { token, ...firma() })); }
  return urlInvitacion(g.oficinaId, g.id, token);
}
// El usuario se une a la banda con el token del enlace (las reglas comprueban que el token es correcto)
export async function unirse(oid, gid, token) {
  const yaDentro = await F.getDoc(F.doc(db, 'oficinas', oid, 'grupos', gid, 'lectores', state.email)).then((s) => s.exists()).catch(() => false);
  if (!yaDentro) await F.setDoc(F.doc(db, 'oficinas', oid, 'grupos', gid, 'lectores', state.email),
    { email: state.email, nombre: state.nombre, token, unidoEn: F.serverTimestamp() });
  await F.setDoc(F.doc(db, 'usuarios', state.email), { bandas: F.arrayUnion(`${oid}/${gid}`) }, { merge: true });
  const s = await F.getDoc(refGrupo(oid, gid));
  return { oid, gid, nombre: s.exists() ? s.data().nombre : '' };
}
export async function miembrosBanda(g) {
  const qs = await F.getDocs(F.collection(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'lectores'));
  return qs.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.nombre || a.id).localeCompare(b.nombre || b.id));
}
export const cambiarRolMiembro = (g, email, rol) => escribir(F.updateDoc(F.doc(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'lectores', email), { rol }));
export const quitarMiembro = (g, email) => escribir(F.deleteDoc(F.doc(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'lectores', email)));
export async function salirDeBanda(g) {
  await escribir(Promise.all([
    F.deleteDoc(F.doc(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'lectores', state.email)),
    F.setDoc(F.doc(db, 'usuarios', state.email), { bandas: F.arrayRemove(`${g.oficinaId}/${g.id}`) }, { merge: true })
  ]));
}

// ---------- Solicitudes de oficina nueva ----------
const refSolicitud = (email) => F.doc(db, 'solicitudes', email);
export async function miSolicitud() {
  try { const s = await F.getDoc(refSolicitud(state.email)); return s.exists() ? { id: s.id, ...s.data() } : null; }
  catch (e) { console.warn('solicitud', e); return null; }
}
export async function enviarSolicitud({ oficina, nombre, nota }) {
  oficina = (oficina || '').trim(); nombre = (nombre || '').trim(); nota = (nota || '').trim();
  if (oficina.length < 2) throw new Error('Escribe el nombre de la oficina');
  if (oficina.length > 120 || nombre.length > 120 || nota.length > 1000) throw new Error('El texto es demasiado largo');
  await F.setDoc(refSolicitud(state.email), { email: state.email, nombre: nombre || state.nombre || '', oficina, nota, estado: 'pendiente', creadaEn: F.serverTimestamp() });
}
export const cancelarSolicitud = () => F.deleteDoc(refSolicitud(state.email));
// La persona que espera se entera al momento de la respuesta
export function escucharMiSolicitud(cb) {
  return F.onSnapshot(refSolicitud(state.email), (s) => cb(s.exists() ? { id: s.id, ...s.data() } : null), () => {});
}
// Aprobar: crea la oficina y nombra responsable a quien la pidió, todo de una vez
export async function aprobarSolicitud(sol, nombreOficina) {
  if (!state.esSuper) throw new Error('Solo el administrador aprueba oficinas');
  const email = sol.email.toLowerCase();
  const of = F.doc(F.collection(db, 'oficinas'));
  const b = F.writeBatch(db);
  b.set(of, { nombre: (nombreOficina || sol.oficina).trim(), contacto: email, ...firma() });
  b.set(F.doc(db, 'oficinas', of.id, 'staff', email), { email, nombre: sol.nombre || '', rol: 'responsable', ...firma() });
  b.set(F.doc(db, 'staffIdx', `${email}__${of.id}`), { email, oficina: of.id, rol: 'responsable', ...firma() });
  b.update(refSolicitud(email), { estado: 'aprobada', oficinaId: of.id, resueltaPor: state.email, resueltaEn: F.serverTimestamp() });
  await escribir(b.commit());
  return of.id;
}
export async function rechazarSolicitud(sol, motivo = '') {
  if (!state.esSuper) throw new Error('Solo el administrador rechaza solicitudes');
  await escribir(F.updateDoc(refSolicitud(sol.email), { estado: 'rechazada', motivo: motivo.slice(0, 500), resueltaPor: state.email, resueltaEn: F.serverTimestamp() }));
}

// ---------- Oficinas y personal ----------
export async function crearOficina(nombre) {
  const ref = F.doc(F.collection(db, 'oficinas'));
  await escribir(F.setDoc(ref, { nombre, ...firma() }));
  return ref.id;
}
export async function guardarOficina(oid, datos) {
  await escribir(F.setDoc(F.doc(db, 'oficinas', oid), { ...datos, ...firma() }, { merge: true }));
  // Actualiza la copia de los datos de la oficina en sus bandas
  const gs = Object.values(state.grupos).filter((g) => g.oficinaId === oid);
  if (gs.length && ('nombre' in datos || 'contacto' in datos || 'logoUrl' in datos || 'marca' in datos)) {
    const b = F.writeBatch(db);
    gs.forEach((g) => b.update(refGrupo(oid, g.id), { oficinaNombre: datos.nombre ?? g.oficinaNombre ?? '', oficinaContacto: datos.contacto ?? g.oficinaContacto ?? '', oficinaLogo: datos.logoUrl ?? g.oficinaLogo ?? '', oficinaMarca: datos.marca ?? g.oficinaMarca ?? {}, ...firma() }));
    await escribir(b.commit());
  }
}
export async function borrarOficina(oid) {
  const gs = Object.values(state.grupos).filter((g) => g.oficinaId === oid);
  for (const g of gs) await borrarGrupo(g);
  for (const s of state.staff[oid] || []) await quitarStaff(oid, s.id);
  await escribir(F.deleteDoc(F.doc(db, 'oficinas', oid)));
}
export async function añadirStaff(oid, email, nombre, rol = 'editor') {
  email = email.toLowerCase();
  await escribir(Promise.all([
    F.setDoc(F.doc(db, 'oficinas', oid, 'staff', email), { email, nombre, rol, ...firma() }),
    F.setDoc(F.doc(db, 'staffIdx', `${email}__${oid}`), { email, oficina: oid, rol, ...firma() })
  ]));
}
export async function cambiarRolStaff(oid, email, rol) {
  await escribir(Promise.all([
    F.updateDoc(F.doc(db, 'oficinas', oid, 'staff', email), { email, rol, ...firma() }),
    F.setDoc(F.doc(db, 'staffIdx', `${email}__${oid}`), { email, oficina: oid, rol, ...firma() })
  ]));
}
export async function quitarStaff(oid, email) {
  await escribir(Promise.all([
    F.deleteDoc(F.doc(db, 'oficinas', oid, 'staff', email)),
    F.deleteDoc(F.doc(db, 'staffIdx', `${email}__${oid}`))
  ]));
}
// Vista general para el administrador: todas las personas con sus oficinas y bandas
export async function todosLosUsuarios() {
  const personas = {};
  const p = (email) => (personas[email] ||= { email, nombre: '', oficinas: [], bandas: [] });
  for (const [oid, lista] of Object.entries(state.staff)) lista.forEach((s) => { const x = p(s.id); x.nombre ||= s.nombre || ''; x.oficinas.push({ oid, rol: s.rol }); });
  for (const g of Object.values(state.grupos)) {
    const ms = await miembrosBanda(g).catch(() => []);
    ms.forEach((m) => { const x = p(m.id); x.nombre ||= m.nombre || ''; x.bandas.push({ g, rol: m.rol || 'lector' }); });
  }
  return Object.values(personas).sort((a, b) => (a.nombre || a.email).localeCompare(b.nombre || b.email));
}

// ---------- Directorio de la oficina ----------
const refDir = (oid, id) => F.doc(db, 'oficinas', oid, 'directorio', id);
export const directorioActivo = () => (enVistaLector() ? [] : state.directorio[state.vista] || []);
export async function guardarFichaDir(oid, id, datos) {
  const ref = id ? refDir(oid, id) : F.doc(F.collection(db, 'oficinas', oid, 'directorio'));
  const prev = id ? (state.directorio[oid] || []).find((x) => x.id === id) : null;
  const extra = prev ? { createdAt: prev.createdAt || null, createdBy: prev.createdBy || '' } : { createdAt: F.serverTimestamp(), createdBy: state.email };
  await escribir(F.setDoc(ref, { ...datos, ...extra, ...firma() }));
  return ref.id;
}
export async function notaDir(ficha, texto) {
  const nota = { id: Date.now().toString(36), fecha: new Date().toISOString(), autor: state.nombre || state.email, email: state.email, texto };
  await escribir(F.updateDoc(refDir(ficha.oficinaId, ficha.id), { notasLog: [nota, ...(ficha.notasLog || [])], ...firma() }));
}
export async function borrarNotaDir(ficha, idNota) {
  await escribir(F.updateDoc(refDir(ficha.oficinaId, ficha.id), { notasLog: (ficha.notasLog || []).filter((n) => n.id !== idNota), ...firma() }));
}
export const borrarFichaDir = (ficha) => escribir(F.deleteDoc(refDir(ficha.oficinaId, ficha.id)));
export async function importarDirectorio(oid, fichas, alAvanzar) {
  let hechas = 0;
  for (let i = 0; i < fichas.length; i += 50) {
    const lote = fichas.slice(i, i + 50);
    await escribir(Promise.all(lote.map((f) => F.setDoc(F.doc(F.collection(db, 'oficinas', oid, 'directorio')),
      { ...f, origen: 'Google Maps', createdAt: F.serverTimestamp(), createdBy: state.email, ...firma() }))));
    hechas += lote.length; alAvanzar && alAvanzar(hechas);
  }
  return hechas;
}

// ---------- Vehículos y material (por oficina) ----------
export async function guardarRecurso(oid, tipo, id, datos) {
  if (!['vehiculos', 'material'].includes(tipo)) throw new Error('Tipo no válido');
  if (!editaOf(oid)) throw new Error('No tienes permiso para editar los recursos de esta oficina');
  const ref = id ? F.doc(db, 'oficinas', oid, tipo, id) : F.doc(F.collection(db, 'oficinas', oid, tipo));
  const prev = id ? (state[tipo][oid] || []).find((x) => x.id === id) : null;
  const extra = prev ? { createdAt: prev.createdAt || null, createdBy: prev.createdBy || '' } : { createdAt: F.serverTimestamp(), createdBy: state.email };
  await escribir(F.setDoc(ref, { ...datos, ...extra, ...firma() }));
  return ref.id;
}
export const borrarRecurso = (oid, tipo, id) => escribir(F.deleteDoc(F.doc(db, 'oficinas', oid, tipo, id)));

// ---------- Rutas guardadas (por oficina) ----------
export async function guardarRuta(datos) {
  const oid = state.vista;
  if (!editaOf(oid)) throw new Error('No tienes permiso para guardar rutas en esta oficina');
  await escribir(F.setDoc(F.doc(F.collection(db, 'oficinas', oid, 'rutas')), { ...datos, ...firma() }));
}
export const borrarRuta = (id) => escribir(F.deleteDoc(F.doc(db, 'oficinas', state.vista, 'rutas', id)));
