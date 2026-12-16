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
import * as CONFIG from './config.js';
import { toast, store } from './util.js';
import { liquidar } from './liquidacion.js';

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
const RES = DEMO ? undefined : A.browserPopupRedirectResolver; // ventanas y redirecciones de Google (solo al entrar)
if (configurado) {
  app = initializeApp(firebaseConfig);
  // App Check: cada petición a la base de datos lleva una prueba de que viene de la app de verdad (reCAPTCHA invisible)
  if (!DEMO && CONFIG.APPCHECK_KEY) {
    try { const AC = await import(fuente('app-check')); AC.initializeAppCheck(app, { provider: new AC.ReCaptchaEnterpriseProvider(CONFIG.APPCHECK_KEY), isTokenAutoRefreshEnabled: true }); }
    catch (e) { console.warn('App Check no disponible', e); }
  }
  // Dispositivo compartido: nada se guarda en el dispositivo (ni la sesión ni la copia de la base de datos)
  const compartido = !DEMO && store.get('dispositivoCompartido', false);
  // v3.58: sin el «resolvedor» de ventanas de Google al arrancar. getAuth() lo carga siempre en móviles y Safari
  // (scripts de apis.google.com) y, sin cobertura, la sesión tardaba hasta 1–2 minutos en abrir.
  // Ahora solo se usa al pulsar «Entrar con Google» o al volver de una redirección (RES en cada llamada).
  auth = DEMO ? A.getAuth(app) : A.initializeAuth(app, { persistence: compartido ? A.browserSessionPersistence : [A.indexedDBLocalPersistence, A.browserLocalPersistence, A.browserSessionPersistence] });
  auth.languageCode = 'es';
  try {
    db = F.initializeFirestore(app, { localCache: compartido ? F.memoryLocalCache() : F.persistentLocalCache({ tabManager: F.persistentMultipleTabManager() }) });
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
  permBanda: {},           // gid -> { rol, permisos } (mi ficha de miembro en cada banda)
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
  recBanda: { vehiculos: {}, material: {} }, // gid -> [vehículos/material de uso exclusivo de la banda]
  dirBanda: {},            // gid -> [fichas del directorio de sitios de la banda]
  formularios: {},          // oid -> [formularios enviados a promotores]
  vista: '',               // oid de la oficina activa, o '__lector'
  listo: false
};
// ---------- «Ver como» (solo el administrador, para probar la app con cada rol) ----------
// Mientras está activo, los permisos de la interfaz son los del perfil elegido. Lo que se guarda
// sigue yendo con la cuenta del administrador.
const real = { esSuper: false, staffDe: [], rolIdx: {}, rolBanda: {}, permBanda: {}, bandasLector: [] };
let simCache = null;
function simulado(k) {
  const c = state.como;
  if (!simCache || simCache.c !== c) {
    const of = c.tipo === 'oficina', ba = c.tipo === 'banda';
    simCache = { c, esSuper: false, staffDe: of ? [c.oid] : [], rolIdx: of ? { [c.oid]: c.rol } : {}, rolBanda: ba ? { [c.gid]: c.rol } : {},
      permBanda: ba ? { [c.gid]: { rol: c.rol, permisos: c.permisos || {} } } : {}, bandasLector: ba ? [`${c.oid}/${c.gid}`] : [] };
  }
  return simCache[k];
}
state.como = null;
for (const k of Object.keys(real)) {
  delete state[k];
  Object.defineProperty(state, k, { enumerable: true, configurable: true, get: () => (state.como ? simulado(k) : real[k]), set: (v) => { real[k] = v; } });
}
Object.defineProperty(state, 'esAdmin', { enumerable: false, get: () => real.esSuper });
const COMO = 'sp.como';
export function verComo(c) {
  if (!real.esSuper) return;
  try { if (c) sessionStorage.setItem(COMO, JSON.stringify(c)); else sessionStorage.removeItem(COMO); } catch { /* sin almacenamiento */ }
  if (c) store.set('vistaAntesDeComo', state.vista); else if (store.get('vistaAntesDeComo', '')) store.set('vista', store.get('vistaAntesDeComo', ''));
  location.reload();
}
function comoGuardado() {
  try { const c = JSON.parse(sessionStorage.getItem(COMO) || 'null'); return c && ['oficina', 'banda'].includes(c.tipo) && c.oid ? c : null; } catch { return null; }
}

const eventosPor = {};     // gid -> [eventos]
const listeners = new Set();
export function onChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function emit(qué) { listeners.forEach((fn) => fn(qué)); }

// ---------- Permisos (en la interfaz; la seguridad real está en firestore.rules) ----------
export const ROLES_OFICINA = { responsable: 'Responsable de oficina', editor: 'Editor de oficina' };
export const ROLES_BANDA = { lector: 'Integrante de banda' };
// «consulta» (oficina) y «editor» (banda) ya no se ofrecen; si quedan en datos antiguos se muestran con el nombre nuevo
export const nombreRolOf = (r) => ROLES_OFICINA[r] || (r === 'consulta' ? 'Editor de oficina' : r || '');
export function rolOficina(oid) {
  if (state.como) return state.como.tipo === 'oficina' && state.como.oid === oid ? state.como.rol : null;
  if (state.esSuper) return 'admin';
  const yo = (state.staff[oid] || []).find((s) => s.id === state.email);
  return yo?.rol || state.rolIdx[oid] || null;
}
export const veOficina = (oid) => state.esSuper || state.staffDe.includes(oid);
export const editaOf = (oid) => ['admin', 'responsable', 'editor'].includes(rolOficina(oid));
export const respOf = (oid) => ['admin', 'responsable'].includes(rolOficina(oid));

// ---- Apartados: el responsable decide por persona qué VE y qué EDITA en cada uno.
// Clave guardada: «<apartado>» = puede editarlo · «<apartado>Ver» = puede verlo. La ficha de la banda («banda») siempre se ve.
export const APARTADOS = {
  hojas:      { t: 'Hojas de ruta y preproducción', of: true, ba: true },
  riders:     { t: 'Riders y stage plots', of: true, ba: true },
  banda:      { t: 'Ficha de la banda (datos, logo, estética)', tOf: 'Bandas: crear, editar la ficha, miembros e invitaciones', of: true, ba: true, sinVer: true },
  recursos:   { t: 'Vehículos y material', of: true, ba: true },
  presskit:   { t: 'Presskit', of: true, ba: true },
  merch:      { t: 'Merchandising', of: true, ba: true },
  dni:        { t: 'DNI de los miembros', of: true, ba: true },
  viajes:     { t: 'Viajes y rutas', of: true, ba: false },
  directorio: { t: 'Directorio de sitios', of: true, ba: true },
  finanzas:   { t: 'Finanzas y resumen económico', of: true, ba: false },
  economia:   { t: 'Datos económicos que comparte la oficina', of: false, ba: true, soloVer: true }
};
export const APARTADOS_OF = Object.keys(APARTADOS).filter((k) => APARTADOS[k].of);
export const APARTADOS_BA = Object.keys(APARTADOS).filter((k) => APARTADOS[k].ba);
const clavesPermisos = (lista) => lista.flatMap((k) => (APARTADOS[k].soloVer || APARTADOS[k].sinVer ? [k] : [k, k + 'Ver']));
export const CLAVES_PERMISOS_OF = clavesPermisos(APARTADOS_OF);
export const CLAVES_PERMISOS_BA = clavesPermisos(APARTADOS_BA);

function permsOf(oid) {
  if (state.como) return state.como.permisos || {};
  return (state.staff[oid] || []).find((x) => x.id === state.email)?.permisos || {};
}
export function verOfS(oid, s) {
  const r = rolOficina(oid);
  if (r === 'admin' || r === 'responsable') return true;
  if (r !== 'editor' && r !== 'consulta') return false;
  return permsOf(oid)[s + 'Ver'] !== false;
}
export function editaOfS(oid, s) {
  const r = rolOficina(oid);
  if (r === 'admin' || r === 'responsable') return true;
  if (r !== 'editor') return false;
  const p = permsOf(oid);
  return p[s] !== false && p[s + 'Ver'] !== false;
}
// Por defecto un integrante de banda ve todo menos el DNI y el presskit, y solo edita el directorio de sitios de su banda (el rol antiguo «editor de banda» conserva lo que tenía)
export function permisosPorRol(rol) {
  const ed = rol === 'editor', o = { economia: true };
  APARTADOS_BA.filter((k) => !APARTADOS[k].soloVer).forEach((k) => { o[k] = ed || k === 'directorio'; if (!APARTADOS[k].sinVer) o[k + 'Ver'] = !['dni', 'presskit'].includes(k) || ed; });
  return o;
}
export function permisosOfDe(st) { return { ...Object.fromEntries(CLAVES_PERMISOS_OF.map((k) => [k, true])), ...(st?.permisos || {}) }; }
export function permisosDe(m) { return { ...permisosPorRol(m?.rol || 'lector'), ...(m?.permisos || {}) }; }
const verM = (gid, s) => { const m = state.permBanda[gid]; return !!m && permisosDe(m)[s + 'Ver'] !== false; };
const editaM = (gid, s) => { const m = state.permBanda[gid]; if (!m) return false; const p = permisosDe(m); return !!p[s] && p[s + 'Ver'] !== false; };
export const permisoBanda = (oid, gid, p) => editaOfS(oid, p) || editaM(gid, p);
export const verSec = (oid, gid, s) => verOfS(oid, s) || verM(gid, s);
export const editaBanda = (oid, gid) => permisoBanda(oid, gid, 'banda');
export const veEconomia = (oid, gid) => (verOfS(oid, 'finanzas') && rolOficina(oid) !== 'consulta') || !!(state.permBanda[gid] && permisosDe(state.permBanda[gid]).economia);
export const gestionaMerch = (oid, gid) => permisoBanda(oid, gid, 'merch');
export const veMerch = (oid, gid) => verSec(oid, gid, 'merch') || gestionaMerch(oid, gid);
export const esStaffDe = veOficina;
export const esStaff = () => state.esSuper || state.staffDe.length > 0;
// Para eventos (oficinaId + grupoId) y para bandas (oficinaId + id)
export const puedeEditar = (item) => !!item && (item.grupoId ? permisoBanda(item.oficinaId, item.grupoId, 'hojas') : editaBanda(item.oficinaId, item.id));
// Invitar a una banda (enlace o correo): el responsable, o un editor con permiso de bandas que vea todo lo que vería
// un integrante nuevo. Así nadie se salta sus propios límites invitando a una segunda cuenta suya (igual que invitaOf en firestore.rules).
export const invitaBanda = (oid) => { const r = rolOficina(oid); if (r === 'admin' || r === 'responsable') return true;
  return r === 'editor' && editaOfS(oid, 'banda') && editaOfS(oid, 'directorio') && ['hojas', 'riders', 'recursos', 'merch', 'finanzas'].every((s) => verOfS(oid, s)); };
export const gestiona = (item) => !!item && editaOfS(item.oficinaId, item.grupoId ? 'hojas' : 'banda');   // preproducción y enlaces de una hoja; miembros y borrar una banda
export const puedeEditarAlgo = () => state.esSuper || state.staffDe.some((o) => editaOfS(o, 'hojas')) || Object.keys(state.permBanda).some((g) => editaM(g, 'hojas'));
export const enVistaLector = () => state.vista === '__lector';
// Apariencia personal del integrante de banda (colores, letra, alineación). null = la de la oficina.
// Se guarda en su ficha de usuario (usuarios/{correo}), así le sigue en todos sus dispositivos.
export async function guardarApariencia(m) {
  if (state.como) throw new Error('No se puede cambiar mientras ves la app como otra persona.');
  await F.setDoc(F.doc(db, 'usuarios', state.email), { apariencia: m || null }, { merge: true });
  state.apariencia = m || null;
  emit('apariencia');
}
// Apartados según la oficina que se está viendo
const ofActual = () => state.vista || state.staffDe[0] || '';
export const veApart = (s) => !enVistaLector() && !!ofActual() && verOfS(ofActual(), s);
export const editaApart = (s) => !enVistaLector() && !!ofActual() && editaOfS(ofActual(), s);
export const veFinanzas = () => veApart('finanzas') && rolOficina(ofActual()) !== 'consulta';
export const veApartado = (s) => (esStaff() && !enVistaLector() ? veApart(s) : Object.keys(state.permBanda).some((g) => verM(g, s)));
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
  const op = Object.values(state.oficinas).filter((o) => veOficina(o.id)).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '')).map((o) => [o.id, o.nombre || 'Oficina']);
  const soloLector = state.bandasLector.some((k) => !esStaffDe(k.split('/')[0]));
  if (soloLector) op.push(['__lector', 'Mis bandas']);
  return op;
}
export function cambiarVista(v) { state.vista = v; store.set('vista', v); suscribirRutas(); emit('vista'); }

// ---------- Autenticación ----------
const proveedor = () => { const p = new A.GoogleAuthProvider(); p.setCustomParameters({ prompt: 'select_account' }); return p; };

export async function entrar() {
  try {
    await A.signInWithPopup(auth, proveedor(), RES);
  } catch (e) {
    // iPhone/iPad en modo app o navegadores que bloquean ventanas: redirección
    if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) {
      try { sessionStorage.setItem('sp.redireccion', '1'); } catch { /* sin almacenamiento */ }
      await A.signInWithRedirect(auth, proveedor(), RES);
    } else if (e.code !== 'auth/popup-closed-by-user') throw e;
  }
}
// Cerrar sesión borra TODO lo guardado en el dispositivo: caché de la base de datos, ajustes, bloqueo biométrico.
// Así otra persona que use el mismo móvil u ordenador no ve nada de la sesión anterior.
export async function salir() {
  olvidarGmail();
  // Este dispositivo deja de recibir notificaciones push de esta cuenta
  const tokenId = store.get('avisosTokenId', '');
  if (tokenId && !DEMO) { try { await Promise.race([F.deleteDoc(F.doc(db, 'avisos_tokens', tokenId)), new Promise((r) => setTimeout(r, 2500))]); } catch { /* sin conexión */ } }
  try { navigator.serviceWorker?.getRegistration().then((r) => r?.pushManager?.getSubscription()).then((sub) => sub?.unsubscribe()).catch(() => {}); } catch { /* sin push */ }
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

export const dispositivoCompartido = () => store.get('dispositivoCompartido', false);
export function setDispositivoCompartido(v) { store.set('dispositivoCompartido', !!v); }

// ---------- Derechos sobre tus datos (RGPD) ----------
// Descargar lo que la app guarda de ti (acceso y portabilidad, arts. 15 y 20 RGPD)
export async function misDatos() {
  const out = { app: 'Stage Pilot', generado: new Date().toISOString(), cuenta: { email: state.email, nombre: state.nombre }, oficinas: [], bandas: [], solicitud: null };
  for (const oid of state.staffDe) {
    const s = await F.getDoc(F.doc(db, 'oficinas', oid, 'staff', state.email)).catch(() => null);
    out.oficinas.push({ oficina: state.oficinas[oid]?.nombre || oid, ...(s?.exists() ? s.data() : { rol: state.rolIdx[oid] }) });
  }
  for (const k of state.bandasLector) {
    const [oid, gid] = k.split('/');
    const s = await F.getDoc(F.doc(db, 'oficinas', oid, 'grupos', gid, 'lectores', state.email)).catch(() => null);
    const m = s?.exists() ? { ...s.data() } : {}; delete m.token;
    out.bandas.push({ banda: state.grupos[gid]?.nombre || gid, rol: m.rol || 'lector', unidoEn: m.unidoEn?.toDate ? m.unidoEn.toDate().toISOString() : '' });
  }
  const sol = await miSolicitud(); if (sol) { delete sol.id; out.solicitud = { ...sol, creadaEn: sol.creadaEn?.toDate ? sol.creadaEn.toDate().toISOString() : '' }; }
  const comp = Object.values(state.grupos).flatMap((g) => (g.miembros || []).filter((m) => m.email === state.email || (state.nombre && m.nombre === state.nombre)).map((m) => ({ banda: g.nombre, ...m })));
  if (comp.length) out.fichaComoComponente = comp;
  return out;
}
// Darse de baja (supresión, art. 17 RGPD): sale de todas sus bandas y oficinas, borra su índice y su cuenta
export async function darmeDeBaja() {
  if (state.esSuper) throw new Error('El administrador no puede darse de baja desde la app');
  const ps = [];
  for (const k of state.bandasLector) { const [oid, gid] = k.split('/'); ps.push(F.deleteDoc(F.doc(db, 'oficinas', oid, 'grupos', gid, 'lectores', state.email)).catch(() => {})); }
  for (const oid of state.staffDe) {
    ps.push(F.deleteDoc(F.doc(db, 'oficinas', oid, 'staff', state.email)).catch(() => {}), F.deleteDoc(F.doc(db, 'staffIdx', `${state.email}__${oid}`)).catch(() => {}));
    registrar(oid, 'baja', `${state.email} se ha dado de baja de la app`);
  }
  ps.push(F.deleteDoc(F.doc(db, 'usuarios', state.email)).catch(() => {}), F.deleteDoc(F.doc(db, 'solicitudes', state.email)).catch(() => {}));
  await Promise.all(ps);
  if (!DEMO && auth.currentUser) {
    try { await A.deleteUser(auth.currentUser); }
    catch (e) {
      if (e.code === 'auth/requires-recent-login') { await A.reauthenticateWithPopup(auth.currentUser, proveedor(), RES); await A.deleteUser(auth.currentUser); }
      else console.warn('baja', e);
    }
  }
  await salir();
}

// Token de Gmail (solo lectura). Se pide al usuario y se guarda SOLO en memoria.
// Gmail de solo lectura. Con «cuenta» distinta de la tuya (el buzón de la oficina) se abre una sesión
// aparte, solo para pedir el permiso: no cambia tu sesión en la app y el permiso no se guarda en ningún sitio.
const tokensGmail = {};
let appGmail = null;
// enviar = true pide también permiso para ENVIAR correos desde esa cuenta (formulario del promotor)
export async function tokenGmail(forzar = false, cuenta = '', enviar = false) {
  if (DEMO) return 'demo';
  const correoCuenta = (cuenta || state.email).toLowerCase();
  const clave = correoCuenta + (enviar ? '+enviar' : '');
  const t = tokensGmail[clave];
  if (!forzar && t && Date.now() < t.expira) return t.token;
  const p = new A.GoogleAuthProvider();
  p.addScope('https://www.googleapis.com/auth/gmail.readonly');
  if (enviar) p.addScope('https://www.googleapis.com/auth/gmail.send');
  p.setCustomParameters({ login_hint: correoCuenta, prompt: 'consent' });
  let res;
  if (correoCuenta === state.email) res = await A.reauthenticateWithPopup(auth.currentUser, p, RES);
  else {
    appGmail ||= initializeApp(firebaseConfig, 'gmail-oficina');
    const authG = A.getAuth(appGmail);
    await A.setPersistence(authG, A.inMemoryPersistence).catch(() => {});
    res = await A.signInWithPopup(authG, p, RES);
    const real = res.user?.email?.toLowerCase();
    A.signOut(authG).catch(() => {});
    if (real !== correoCuenta) throw new Error(`Has elegido ${real}, no ${correoCuenta}. Vuelve a intentarlo con la cuenta correcta.`);
  }
  const cred = A.GoogleAuthProvider.credentialFromResult(res);
  if (!cred?.accessToken) throw new Error('Google no devolvió permiso de Gmail');
  tokensGmail[clave] = { token: cred.accessToken, expira: Date.now() + 55 * 60 * 1000 };
  return cred.accessToken;
}
export function olvidarGmail() { Object.keys(tokensGmail).forEach((k) => delete tokensGmail[k]); }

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

// Lectura del arranque: con cobertura va a la red, pero si no hay conexión o tarda más de 4 s se usa lo guardado en
// el dispositivo (antes la app esperaba a la red y, sin cobertura, tardaba mucho o no llegaba a abrirse)
async function leerRapido(red, cache, alUsarCache) {
  if (DEMO) return red();
  const usarCache = () => { alUsarCache(); return cache(); };
  if (navigator.onLine === false) return usarCache();
  const TIEMPO = {};
  const r = await Promise.race([red().then((x) => ({ x }), (e) => ({ e })), new Promise((ok) => setTimeout(() => ok(TIEMPO), 4000))]);
  if (r === TIEMPO) return usarCache();
  if (r.e && r.e.code !== 'permission-denied') { try { return await usarCache(); } catch { throw r.e; } }
  if (r.e) throw r.e;
  return r.x;
}

export function iniciar(onAuth) {
  if (!configurado) { onAuth('sin-config'); return; }
  // Vuelta de «Entrar con Google» por redirección (iPhone/iPad en modo app): solo entonces se carga lo de Google
  let redir = false; try { redir = !!sessionStorage.getItem('sp.redireccion'); } catch { /* */ }
  if (redir) A.getRedirectResult(auth, RES).catch((e) => console.warn(e)).finally(() => { try { sessionStorage.removeItem('sp.redireccion'); } catch { /* */ } });
  A.onAuthStateChanged(auth, async (user) => {
    limpiarSubs();
    Object.keys(eventosPor).forEach((k) => delete eventosPor[k]); Object.keys(dirOfPor).forEach((k) => delete dirOfPor[k]);
    Object.assign(state, { user, email: user?.email?.toLowerCase() || '', nombre: user?.displayName || '', esSuper: false, staffDe: [], rolIdx: {}, rolBanda: {}, permBanda: {}, bandasLector: [], directorio: {},
      oficinas: {}, staff: {}, grupos: {}, eventos: [], rutas: [], solicitudes: [], vehiculos: {}, material: {}, recBanda: { vehiculos: {}, material: {} }, dirBanda: {}, formularios: {}, vista: '', listo: false });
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
      // 2) Índices de acceso (sin cobertura salen de lo guardado en el dispositivo, sin esperar a la red)
      const qSt = F.query(F.collection(db, 'staffIdx'), F.where('email', '==', state.email));
      const rUs = F.doc(db, 'usuarios', state.email);
      const qBa = F.query(F.collection(db, 'bandasIdx'), F.where('email', '==', state.email));
      let sinRed = false;
      const rapido = (red, cache) => leerRapido(red, cache, () => { sinRed = true; });
      const [si, ui, bi] = await Promise.all([
        rapido(() => F.getDocs(qSt), () => F.getDocsFromCache(qSt)).catch((e) => { console.warn(e); return { docs: [] }; }),
        rapido(() => F.getDoc(rUs), () => F.getDocFromCache(rUs)).catch(() => null),
        rapido(() => F.getDocs(qBa), () => F.getDocsFromCache(qBa)).catch(() => ({ docs: [] }))
      ]);
      si.docs.forEach((d) => { const x = d.data(); if (x.oficina) { state.staffDe.push(x.oficina); state.rolIdx[x.oficina] = x.rol; } });
      state.bandasLector = ui?.exists() ? (ui.data().bandas || []) : [];
      state.apariencia = ui?.exists() ? (ui.data().apariencia || null) : null;
      // Bandas a las que le ha invitado la oficina por correo (ya tiene su rol puesto)
      bi.docs.forEach((d) => { const x = d.data(), k = `${x.oficina}/${x.grupo}`; if (x.oficina && x.grupo && !state.bandasLector.includes(k)) state.bandasLector.push(k); });
      // Sin cobertura y sin nada en la caché: se usa el último acceso conocido de este dispositivo
      const clAcceso = 'accesoGuardado:' + state.email;
      if (sinRed && !state.staffDe.length && !state.bandasLector.length) {
        const g = store.get(clAcceso, null);
        if (g) { state.staffDe = [...(g.staffDe || [])]; state.rolIdx = { ...(g.rolIdx || {}) }; state.bandasLector = [...(g.bandasLector || [])]; }
      } else if (!sinRed && !DEMO && !store.get('dispositivoCompartido', false)) {
        store.set(clAcceso, { staffDe: [...state.staffDe], rolIdx: { ...state.rolIdx }, bandasLector: [...state.bandasLector] });
      }
      if (!state.esSuper && !state.staffDe.length && !state.bandasLector.length) return onAuth('sin-acceso', sinRed ? null : await miSolicitud());
      // 3) Oficina activa
      const guardada = store.get('vista', '');
      state.vista = unida ? '__lector' : guardada;
      suscribir();
      // «Ver como» de una sesión anterior (solo el administrador; se quita al cerrar la pestaña)
      const como = state.esSuper ? comoGuardado() : null;
      if (como) { state.como = como; state.vista = como.tipo === 'oficina' ? como.oid : '__lector'; }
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
const entroAnotado = new Set();
// Directorio de la oficina compartido con la banda (solo lectura): el integrante se apunta en dirAcceso y lo escucha
const dirOfPor = {};   // oid -> gid por la que lo ve
function dirOficinaCompartido(oid, gid) {
  if (esStaffDe(oid)) return;
  const g = state.grupos[gid];
  if (!g?.dirOficina) {
    if (dirOfPor[oid] === gid) { delete dirOfPor[oid]; unsub('dirof:' + oid); delete state.directorio[oid]; emit('directorio'); }
    return;
  }
  if (dirOfPor[oid]) return;
  dirOfPor[oid] = gid;
  F.setDoc(F.doc(db, 'oficinas', oid, 'dirAcceso', state.email), { gid, ...firma() })
    .then(() => sub('dirof:' + oid, () => F.onSnapshot(F.collection(db, 'oficinas', oid, 'directorio'), (qs) => {
      state.directorio[oid] = qs.docs.map((d) => ({ id: d.id, ...d.data(), oficinaId: oid, compartido: true })).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
      emit('directorio');
    }, () => { delete state.directorio[oid]; emit('directorio'); })))
    .catch(() => { delete dirOfPor[oid]; });
}
// Integrantes que ven el directorio de la oficina (de la banda por la que lo comparten)
export const dirOficinaVisible = (oid) => !esStaffDe(oid) && !!dirOfPor[oid] && Array.isArray(state.directorio[oid]);
// La oficina lo comparte o deja de compartirlo con una banda
export async function compartirDirOficina(gid, on) {
  const g = state.grupos[gid];
  if (!g || !editaOfS(g.oficinaId, 'directorio')) throw new Error('No tienes permiso para compartir el directorio');
  await escribir(F.updateDoc(F.doc(db, 'oficinas', g.oficinaId, 'grupos', gid), { dirOficina: !!on, ...firma() }));
}
function suscribirEventos(oid, gid) {
  sub('ev:' + gid, () => F.onSnapshot(F.collection(db, 'oficinas', oid, 'grupos', gid, 'eventos'), (qs) => {
    eventosPor[gid] = qs.docs.map((d) => ({ id: d.id, ...d.data(), oficinaId: oid, grupoId: gid }));
    juntarEventos(); state.listo = true; emit('eventos');
  }, (e) => { err('eventos ' + gid)(e); state.listo = true; emit('eventos'); }));
  // Vehículos y material de uso exclusivo de la banda
  ['vehiculos', 'material'].forEach((tipo) => sub(`rb:${tipo}:${gid}`, () => F.onSnapshot(F.collection(db, 'oficinas', oid, 'grupos', gid, tipo), (qs) => {
    state.recBanda[tipo][gid] = qs.docs.map((d) => ({ id: d.id, ...d.data(), oficinaId: oid, grupoId: gid })).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
    emit(tipo);
  }, () => { delete state.recBanda[tipo][gid]; })));
  // Directorio de sitios de la banda
  sub('db:' + gid, () => F.onSnapshot(F.collection(db, 'oficinas', oid, 'grupos', gid, 'directorio'), (qs) => {
    state.dirBanda[gid] = qs.docs.map((d) => ({ id: d.id, ...d.data(), oficinaId: oid, grupoId: gid })).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
    emit('directorio');
  }, () => { delete state.dirBanda[gid]; }));
}
function quitarBanda(gid) {
  unsub('ev:' + gid); unsub('g:' + gid); unsub('r:' + gid); unsub('rb:vehiculos:' + gid); unsub('rb:material:' + gid); unsub('db:' + gid);
  delete state.recBanda.vehiculos[gid]; delete state.recBanda.material[gid]; delete state.dirBanda[gid]; delete state.rolBanda[gid]; delete state.permBanda[gid];
  Object.keys(dirOfPor).filter((o) => dirOfPor[o] === gid).forEach((o) => { delete dirOfPor[o]; unsub('dirof:' + o); delete state.directorio[o]; });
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
    if (state.staff[oid].some((x) => x.rol === 'consulta')) pasarConsultaAEditor(oid);
  }, err('staff')));
  sub('dir:' + oid, () => F.onSnapshot(F.collection(db, 'oficinas', oid, 'directorio'), (qs) => {
    state.directorio[oid] = qs.docs.map((d) => ({ id: d.id, ...d.data(), oficinaId: oid })).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
    emit('directorio');
  }, err('directorio')));
  ['vehiculos', 'material'].forEach((tipo) => sub(tipo + ':' + oid, () => F.onSnapshot(F.collection(db, 'oficinas', oid, tipo), (qs) => {
    state[tipo][oid] = qs.docs.map((d) => ({ id: d.id, ...d.data(), oficinaId: oid })).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
    emit(tipo);
  }, err(tipo))));
  // Formularios de promotores (solo responsable y editores; para el resto las reglas lo niegan y no pasa nada)
  sub('fm:' + oid, () => F.onSnapshot(F.query(F.collection(db, 'formularios'), F.where('oficinaId', '==', oid)), (qs) => {
    state.formularios[oid] = qs.docs.map((d) => ({ id: d.id, ...d.data() })); emit('formularios');
  }, () => { delete state.formularios[oid]; }));
  sub('gs:' + oid, () => F.onSnapshot(F.collection(db, 'oficinas', oid, 'grupos'), (qs) => {
    const vivos = new Set();
    qs.docs.forEach((d) => { vivos.add(d.id); state.grupos[d.id] = grupoLimpio(d.id, d.data(), oid); suscribirEventos(oid, d.id); });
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
      state.rolBanda[gid] = s.exists() ? (s.data().rol || 'lector') : null;
      if (s.exists()) state.permBanda[gid] = { rol: s.data().rol || 'lector', permisos: s.data().permisos || {} }; else delete state.permBanda[gid];
      // Primera vez que entra tras una invitación: queda anotado para que la oficina lo vea
      // (una sola vez por banda y sesión: si no, cada respuesta de la base de datos volvía a escribir y repintaba la pantalla sin parar)
      if (s.exists() && !s.data().entroEn && !s.metadata?.hasPendingWrites && !state.como && !entroAnotado.has(gid)) { entroAnotado.add(gid); F.updateDoc(s.ref, { entroEn: F.serverTimestamp() }).catch(() => {}); }
      emit('roles');
    }, () => {}));
    sub('g:' + gid, () => F.onSnapshot(F.doc(db, 'oficinas', oid, 'grupos', gid), (s) => {
      if (s.exists()) { state.grupos[gid] = grupoLimpio(gid, s.data(), oid); suscribirEventos(oid, gid); dirOficinaCompartido(oid, gid); }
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
// Para el generador de la simulación (solo administrador)
export const interno = { F, get db() { return db; }, firma, escribir };
const refGrupo = (oid, gid) => F.doc(db, 'oficinas', oid, 'grupos', gid);
const refEvento = (oid, gid, eid) => F.doc(db, 'oficinas', oid, 'grupos', gid, 'eventos', eid);
const refFinanzas = (oid, gid, eid) => F.doc(db, 'oficinas', oid, 'grupos', gid, 'eventos', eid, 'privado', 'finanzas');
const refCompartido = (oid, gid, eid) => F.doc(db, 'oficinas', oid, 'grupos', gid, 'eventos', eid, 'compartido', 'economia');

// ---------- Datos económicos que la oficina decide enseñar a la banda ----------
// La banda NUNCA lee privado/finanzas. La oficina publica una copia con solo los campos permitidos
// en eventos/{eid}/compartido/economia, según lo que el responsable marque en la banda.
export const CAMPOS_COMPARTIBLES = {
  cache: 'Caché', entradas: 'Entradas vendidas', precio: 'Precio de la entrada', porcentaje: '% de taquilla',
  taquilla: 'Taquilla para la banda', merch: 'Merchandising', gastos: 'Gastos', resultado: 'Resultado de la liquidación', condiciones: 'Condiciones del contrato'
};
export function datosCompartidos(fz, permisos = {}) {
  if (!fz) return null;
  const l = liquidar(fz), out = {};
  if (permisos.cache) out.cache = l.cache;
  if (permisos.entradas && fz.entradas !== '' && fz.entradas != null) out.entradas = Number(fz.entradas) || 0;
  if (permisos.precio && fz.precio !== '' && fz.precio != null) out.precio = Number(fz.precio) || 0;
  if (permisos.porcentaje && fz.porcentaje !== '' && fz.porcentaje != null) out.porcentaje = Number(fz.porcentaje) || 0;
  if (permisos.taquilla) out.taquilla = l.taquilla;
  if (permisos.merch) out.merch = l.merch;
  if (permisos.gastos) out.gastos = (fz.gastos || []).map((g) => ({ concepto: String(g.concepto || '').slice(0, 120), importe: Number(g.importe) || 0 }));
  if (permisos.resultado) out.resultado = l.resultado;
  if (permisos.condiciones && fz.condiciones) out.condiciones = String(fz.condiciones).slice(0, 1000);
  return Object.keys(out).length ? out : null;
}
async function publicarCompartido(oid, gid, eid, fz) {
  const g = state.grupos[gid];
  const datos = datosCompartidos(fz, g?.compartir || {});
  if (datos) await F.setDoc(refCompartido(oid, gid, eid), { ...datos, ...firma() });
  else await F.deleteDoc(refCompartido(oid, gid, eid)).catch(() => {});
}
export async function leerCompartido(ev) {
  try { const s = await F.getDoc(refCompartido(ev.oficinaId, ev.grupoId, ev.id)); return s.exists() ? s.data() : null; }
  catch (e) { console.warn('compartido', e.code); return null; }
}
// El responsable cambia lo que ve la banda: se vuelven a publicar todas sus hojas
export async function guardarPermisosBanda(g, permisos) {
  if (!respOf(g.oficinaId)) throw new Error('Solo el responsable de la oficina decide qué datos ve la banda');
  const limpio = Object.fromEntries(Object.keys(CAMPOS_COMPARTIBLES).map((k) => [k, !!permisos[k]]));
  await escribir(F.updateDoc(refGrupo(g.oficinaId, g.id), { compartir: limpio, ...firma() }));
  state.grupos[g.id] = { ...state.grupos[g.id], compartir: limpio };
  const evs = state.eventos.filter((e) => e.grupoId === g.id);
  for (const e of evs) { const fz = await leerFinanzas(e); await publicarCompartido(g.oficinaId, g.id, e.id, fz); }
  registrar(g.oficinaId, 'permisos-banda', `Datos económicos visibles para ${g.nombre}: ${Object.keys(limpio).filter((k) => limpio[k]).map((k) => CAMPOS_COMPARTIBLES[k]).join(', ') || 'ninguno'}`);
}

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
  if (finanzas && editaOfS(oid, 'finanzas')) {
    ps.push(F.setDoc(refFinanzas(oid, gid, ref.id), { ...finanzas, ...firma() }));
    ps.push(publicarCompartido(oid, gid, ref.id, finanzas));
  }
  if (prev && !mismo) {
    if (editaOfS(prev.oficinaId, 'finanzas')) ps.push(F.deleteDoc(refFinanzas(prev.oficinaId, prev.grupoId, prev.id)), F.deleteDoc(refCompartido(prev.oficinaId, prev.grupoId, prev.id)));
    ps.push(F.deleteDoc(refEvento(prev.oficinaId, prev.grupoId, prev.id)));
  }
  await escribir(Promise.all(ps));
  return ref.id;
}
export async function actualizarEvento(ev, parcial) {
  await escribir(F.updateDoc(refEvento(ev.oficinaId, ev.grupoId, ev.id), { ...parcial, ...firma() }));
}
export async function borrarEvento(ev) {
  registrar(ev.oficinaId, 'borrar-hoja', `Hoja borrada: ${ev.titulo || ev.id} (${ev.fecha})`);
  const ps = [F.deleteDoc(refEvento(ev.oficinaId, ev.grupoId, ev.id))];
  if (editaOfS(ev.oficinaId, 'finanzas')) ps.push(F.deleteDoc(refFinanzas(ev.oficinaId, ev.grupoId, ev.id)), F.deleteDoc(refCompartido(ev.oficinaId, ev.grupoId, ev.id)));
  if (editaOfS(ev.oficinaId, 'hojas')) ps.push(F.deleteDoc(F.doc(db, 'oficinas', ev.oficinaId, 'grupos', ev.grupoId, 'eventos', ev.id, 'privado', 'produccion')));
  for (let i = 0; i < (ev.contraRider?.partes || 0); i++) ps.push(F.deleteDoc(F.doc(db, 'oficinas', ev.oficinaId, 'grupos', ev.grupoId, 'eventos', ev.id, 'contrarider', 'p' + i)));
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
  if (!verOfS(ev.oficinaId, 'finanzas') || rolOficina(ev.oficinaId) === 'consulta' || !ev.id) return null;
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
// Borra muchos documentos en lotes (una sola actualización de pantalla por lote, y mucho más rápido)
async function borrarRefs(refs) {
  for (let i = 0; i < refs.length; i += 400) {
    const b = F.writeBatch(db);
    refs.slice(i, i + 400).forEach((r) => b.delete(r));
    await escribir(b.commit());
  }
}
// Presskits de una banda (gid) o de toda la oficina (gid = null), con sus archivos en trozos
async function borrarPresskits(oid, gid = null) {
  const filtros = [F.where('oficinaId', '==', oid), ...(gid == null ? [] : [F.where('grupoId', '==', gid)])];
  const s = await F.getDocs(F.query(F.collection(db, 'presskits'), ...filtros)).catch(() => ({ docs: [] }));
  for (const d of s.docs) {
    await borrarRefs([...(d.data().archivos || []).flatMap((a) => Array.from({ length: a.partes || 0 }, (_, i) => F.doc(db, 'presskits', d.id, 'trozos', `${a.id}-${i}`))), d.ref]).catch(() => {});
  }
}
export async function borrarGrupo(g, { registro = true } = {}) {
  const oid = g.oficinaId, gid = g.id;
  // Se leen las hojas de la base de datos (no solo las cargadas) para no dejar nada huérfano
  const evs = await F.getDocs(F.collection(db, 'oficinas', oid, 'grupos', gid, 'eventos')).catch(() => ({ docs: [] }));
  const lectores = await F.getDocs(F.collection(db, 'oficinas', oid, 'grupos', gid, 'lectores')).catch(() => ({ docs: [] }));
  const riders = await F.getDocs(F.collection(db, 'oficinas', oid, 'grupos', gid, 'riders')).catch(() => ({ docs: [] }));
  const dnis = await F.getDocs(F.collection(db, 'oficinas', oid, 'grupos', gid, 'dni')).catch(() => ({ docs: [] }));
  const merch = await F.getDocs(F.collection(db, 'oficinas', oid, 'grupos', gid, 'merch')).catch(() => ({ docs: [] }));
  const ventasM = await F.getDocs(F.collection(db, 'oficinas', oid, 'grupos', gid, 'ventasMerch')).catch(() => ({ docs: [] }));
  const pedidosM = await F.getDocs(F.collection(db, 'oficinas', oid, 'grupos', gid, 'pedidosMerch')).catch(() => ({ docs: [] }));
  const recs = [];
  for (const t of ['vehiculos', 'material']) recs.push(...(await F.getDocs(F.collection(db, 'oficinas', oid, 'grupos', gid, t)).catch(() => ({ docs: [] }))).docs);
  await borrarRefs([
    ...riders.docs.flatMap((d) => [...Array.from({ length: d.data().pdf?.partes || 0 }, (_, i) => F.doc(db, 'oficinas', oid, 'grupos', gid, 'riders', d.id, 'pdf', 'p' + i)),
      ...(d.data().adjuntos || []).flatMap((a) => Array.from({ length: a.partes || 0 }, (_, i) => F.doc(db, 'oficinas', oid, 'grupos', gid, 'riders', d.id, 'adjuntos', `${a.id}-${i}`))), d.ref]),
    ...evs.docs.flatMap((d) => [refFinanzas(oid, gid, d.id), refCompartido(oid, gid, d.id), F.doc(db, 'oficinas', oid, 'grupos', gid, 'eventos', d.id, 'privado', 'produccion'), d.ref]),
    ...lectores.docs.map((d) => d.ref),
    ...ventasM.docs.map((d) => d.ref),
    ...pedidosM.docs.map((d) => d.ref),
    ...recs.map((d) => d.ref),
    ...merch.docs.flatMap((d) => [F.doc(db, 'oficinas', oid, 'grupos', gid, 'merch', d.id, 'privado', 'coste'), d.ref]),
    ...dnis.docs.flatMap((d) => ['anverso', 'reverso'].map((l) => F.doc(db, 'oficinas', oid, 'grupos', gid, 'dni', d.id, 'caras', l)).concat(d.ref)),
    F.doc(db, 'oficinas', oid, 'grupos', gid, 'privado', 'invitacion'),
    refGrupo(oid, gid)
  ]);
  await borrarPresskits(oid, gid);
  if (registro) registrar(oid, 'borrar-banda', `Banda borrada: ${g.nombre || gid} (${evs.docs.length} hojas)`);
}

// Banda leída de la base de datos: el color va a estilos (style="--gc:…"), así que solo se acepta un #hex
const COLOR_OK = /^#[0-9a-f]{3,8}$/i;
function grupoLimpio(id, datos, oid) {
  const g = { id, ...datos, oficinaId: oid };
  if (g.color != null && !COLOR_OK.test(String(g.color))) delete g.color;
  return g;
}

// ---------- Registro de actividad ----------
// Cada oficina guarda quién hizo los cambios importantes (roles, borrados, permisos). Solo se puede añadir:
// nadie puede editar ni borrar entradas (salvo el administrador). El registro general guarda lo que afecta
// a oficinas enteras (crear, aprobar, borrar) y solo lo lee el administrador.
export function registrar(oid, accion, detalle) {
  if (DEMO && !db) return;
  const e = { accion, detalle: String(detalle || '').slice(0, 500), por: state.email, nombre: state.nombre || '', fecha: F.serverTimestamp() };
  const ref = oid ? F.doc(F.collection(db, 'oficinas', oid, 'registro')) : F.doc(F.collection(db, 'registro'));
  F.setDoc(ref, oid ? e : { ...e, oficina: '' }).catch((er) => console.warn('registro', er.code));
}
function registrarGlobal(accion, detalle, oid = '') {
  F.setDoc(F.doc(F.collection(db, 'registro')), { accion, detalle: String(detalle || '').slice(0, 500), oficina: oid, por: state.email, nombre: state.nombre || '', fecha: F.serverTimestamp() })
    .catch((er) => console.warn('registro', er.code));
}
export async function leerRegistro(oid, n = 60) {
  const col = oid ? F.collection(db, 'oficinas', oid, 'registro') : F.collection(db, 'registro');
  const qs = await F.getDocs(F.query(col, F.orderBy('fecha', 'desc'), F.limit(n)));
  return qs.docs.map((d) => ({ id: d.id, ...d.data() }));
}

// ---------- Formulario del promotor ----------
// Plantilla de la oficina: oficinas/{oid}/ajustes/formulario. Enlaces: formularios/{token} (el id aleatorio es la llave).
// Medidor de espacio y estado de la copia semanal (lo escribe scripts/copia.mjs; solo lo lee el administrador)
export async function leerEspacio() {
  if (!state.esSuper) return null;
  try { const s = await F.getDoc(F.doc(db, 'sistema', 'espacio')); return s.exists() ? s.data() : null; } catch { return null; }
}
export async function leerPlantillaForm(oid) {
  try { const s = await F.getDoc(F.doc(db, 'oficinas', oid, 'ajustes', 'formulario')); return s.exists() ? s.data() : null; } catch { return null; }
}
export async function guardarPlantillaForm(oid, p) {
  if (!editaOfS(oid, 'hojas')) throw new Error('No tienes permiso');
  const { campos, pre, preguntas, intro, asunto, cuerpo, dias, remitente = '' } = p;
  await escribir(F.setDoc(F.doc(db, 'oficinas', oid, 'ajustes', 'formulario'), { campos, pre, preguntas, intro, asunto, cuerpo, dias, remitente, ...firma() }));
}
export async function crearFormulario(datos) {
  if (!editaOfS(datos.oficinaId, 'hojas')) throw new Error('No tienes permiso');
  const id = tokenAleatorio() + tokenAleatorio().slice(0, 8);
  // Caduca al final del día elegido (o a los N días); nunca más de 120 días
  const finDia = datos.caducaIso ? new Date(datos.caducaIso + 'T23:59:00').getTime() : NaN;
  const ms = Math.min(isNaN(finDia) ? Date.now() + (Math.min(Math.max(+datos.dias || 30, 1), 120)) * 864e5 : finDia, Date.now() + 120 * 864e5);
  const caduca = F.Timestamp.fromMillis(Math.max(ms, Date.now() + 3600e3));
  const { dias, caducaIso, ...resto } = datos;
  await escribir(F.setDoc(F.doc(db, 'formularios', id), { ...resto, caduca, estado: 'enviado', createdAt: F.serverTimestamp(), creadoPor: state.email, ...firma() }));
  return id;
}
export async function actualizarFormulario(f, parcial) {
  if (!editaOfS(f.oficinaId, 'hojas')) throw new Error('No tienes permiso');
  await escribir(F.updateDoc(F.doc(db, 'formularios', f.id), { ...parcial, ...firma() }));
}
export async function borrarFormulario(f) { await escribir(F.deleteDoc(F.doc(db, 'formularios', f.id))); }
export const caducaEn = (dias) => F.Timestamp.fromMillis(Math.min(Date.now() + dias * 864e5, Date.now() + 120 * 864e5));
export function urlFormulario(id) { return location.href.split('#')[0].split('?')[0].replace(/[^/]*$/, '') + 'formulario.html#' + id; }

// ---------- Enlaces de invitación ----------
function tokenAleatorio() {
  const b = crypto.getRandomValues(new Uint8Array(18));
  return btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}
export function urlInvitacion(oid, gid, token) {
  const base = location.href.split('#')[0].split('?')[0];
  return `${base}#/unirse?o=${encodeURIComponent(oid)}&g=${encodeURIComponent(gid)}&t=${encodeURIComponent(token)}`;
}
// dias: el enlace caduca tras N días (0 = no caduca). Un enlace caducado no deja entrar a nadie nuevo.
export async function enlaceInvitacion(g, regenerar = false, dias = null) {
  const ref = F.doc(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'privado', 'invitacion');
  let token = null, caduca = null;
  if (!regenerar) {
    const s = await F.getDoc(ref).catch(() => null);
    if (s?.exists()) { token = s.data().token; caduca = s.data().caduca || null; }
    if (caduca && caduca.seconds * 1000 < Date.now()) token = null; // caducado: se crea uno nuevo
  }
  if (!token) {
    token = tokenAleatorio();
    const d = dias ?? store.get('diasInvitacion', 30);
    caduca = d ? F.Timestamp.fromMillis(Date.now() + d * 864e5) : null;
    await escribir(F.setDoc(ref, { token, caduca, ...firma() }));
    if (regenerar) registrar(g.oficinaId, 'enlace-banda', `Enlace de invitación de ${g.nombre} cambiado${d ? ` (caduca en ${d} días)` : ' (sin caducidad)'}`);
  }
  return { url: urlInvitacion(g.oficinaId, g.id, token), caduca: caduca ? new Date(caduca.seconds * 1000) : null };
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
export async function cambiarRolMiembro(g, email, rol) {
  await escribir(F.updateDoc(F.doc(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'lectores', email), { rol: rol === 'editor' ? 'editor' : 'lector' }));
}
// Solo el responsable de la oficina decide qué ve y qué edita cada persona
export async function guardarPermisosMiembro(g, email, permisos) {
  if (!respOf(g.oficinaId)) throw new Error('Solo el responsable de la oficina decide qué ve y qué edita cada persona');
  const limpio = Object.fromEntries(CLAVES_PERMISOS_BA.map((k) => [k, !!permisos[k]]));
  APARTADOS_BA.forEach((k) => { if (!APARTADOS[k].sinVer && !APARTADOS[k].soloVer && !limpio[k + 'Ver']) limpio[k] = false; });
  await escribir(F.updateDoc(F.doc(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'lectores', email), { permisos: limpio, rol: 'lector' }));
  registrar(g.oficinaId, 'permisos-miembro', `${email} en ${g.nombre}: ${resumenPermisos(limpio)}`);
}
export function resumenPermisos(p) {
  const ed = Object.keys(APARTADOS).filter((k) => !APARTADOS[k].soloVer && p[k]).map((k) => (APARTADOS[k].tOf ? 'bandas' : APARTADOS[k].t.toLowerCase()));
  const sin = Object.keys(APARTADOS).filter((k) => !APARTADOS[k].sinVer && !APARTADOS[k].soloVer && p[k + 'Ver'] === false).map((k) => APARTADOS[k].t.toLowerCase());
  return `${ed.length ? 'edita: ' + ed.join(', ') : 'solo ve'}${sin.length ? ' · no ve: ' + sin.join(', ') : ''}`;
}
export async function quitarMiembro(g, email) {
  await escribir(Promise.all([F.deleteDoc(F.doc(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'lectores', email)), F.deleteDoc(refBandaIdx(email, g)).catch(() => {})]));
  registrar(g.oficinaId, 'quitar-miembro', `${email} ya no está en ${g.nombre}`);
}
export async function salirDeBanda(g) {
  await escribir(Promise.all([
    F.deleteDoc(F.doc(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'lectores', state.email)),
    F.setDoc(F.doc(db, 'usuarios', state.email), { bandas: F.arrayRemove(`${g.oficinaId}/${g.id}`) }, { merge: true }),
    F.deleteDoc(refBandaIdx(state.email, g)).catch(() => {})
  ]));
}

// ---------- Invitaciones personales por correo ----------
// La oficina deja preparado el acceso con el rol y los permisos; la persona solo tiene que entrar
// con su cuenta de Google de ESE correo. Si entra con otro correo, no ve nada.
const refBandaIdx = (email, g) => F.doc(db, 'bandasIdx', `${email}__${g.oficinaId}__${g.id}`);
export const urlApp = () => location.href.split('#')[0].split('?')[0];
export async function invitarMiembro(g, { email, nombre = '', miembroId = '', permisos = null }) {
  if (!invitaBanda(g.oficinaId)) throw new Error('Invitar a la banda lo hace el responsable de la oficina');
  email = String(email || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) throw new Error('Correo no válido');
  const refL = F.doc(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'lectores', email);
  const existe = await F.getDoc(refL).then((x) => x.exists()).catch(() => false);
  const datos = { email, nombre: String(nombre).slice(0, 120), invitadoEn: F.serverTimestamp(), invitadoPor: state.email, ...firma() };
  if (!existe) datos.rol = 'lector';   // si ya estaba, no se tocan su rol ni sus permisos
  if (permisos && respOf(g.oficinaId)) datos.permisos = Object.fromEntries(CLAVES_PERMISOS_BA.map((k) => [k, !!permisos[k]]));
  if (miembroId) datos.miembroId = String(miembroId).slice(0, 40);
  await escribir(Promise.all([
    F.setDoc(refL, datos, { merge: true }),
    F.setDoc(refBandaIdx(email, g), { email, oficina: g.oficinaId, grupo: g.id, ...firma() })
  ]));
  registrar(g.oficinaId, 'invitar-miembro', `${email} invitado a ${g.nombre} como integrante de banda`);
}
// Une una cuenta con su nombre en «Componentes y equipo» de la banda
export async function vincularMiembro(g, email, miembroId) {
  await escribir(F.updateDoc(F.doc(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'lectores', email), { email, miembroId: String(miembroId || '').slice(0, 40), ...firma() }));
}
export async function marcarInvitadoStaff(oid, email) {
  const s = (state.staff[oid] || []).find((x) => x.id === email);
  await escribir(F.updateDoc(F.doc(db, 'oficinas', oid, 'staff', email), { email, rol: s?.rol || 'editor', invitadoEn: F.serverTimestamp(), invitadoPor: state.email, ...firma() }));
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
  registrarGlobal('aprobar-oficina', `Oficina aprobada: ${(nombreOficina || sol.oficina).trim()} para ${email}`, of.id);
  return of.id;
}
export async function rechazarSolicitud(sol, motivo = '') {
  if (!state.esSuper) throw new Error('Solo el administrador rechaza solicitudes');
  await escribir(F.updateDoc(refSolicitud(sol.email), { estado: 'rechazada', motivo: motivo.slice(0, 500), resueltaPor: state.email, resueltaEn: F.serverTimestamp() }));
  registrarGlobal('rechazar-oficina', `Solicitud rechazada: ${sol.oficina} de ${sol.email}`);
}

// ---------- Oficinas y personal ----------
export async function crearOficina(nombre, extra = {}) {
  const ref = F.doc(F.collection(db, 'oficinas'));
  await escribir(F.setDoc(ref, { nombre, ...extra, ...firma() }));
  if (!extra.simulacion) registrarGlobal('crear-oficina', `Oficina creada: ${nombre}`, ref.id);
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
// Borra la oficina ENTERA: bandas (con hojas, finanzas, miembros), equipo, directorio, vehículos, material,
// rutas y registro. Queda constancia en el registro general (solo lo lee el administrador).
export async function borrarOficina(oid, alAvanzar) {
  if (!state.esSuper) throw new Error('Solo el administrador puede borrar oficinas');
  const nombre = state.oficinas[oid]?.nombre || oid;
  registrarGlobal('borrar-oficina', `Oficina borrada: ${nombre}`, oid);
  const gs = await F.getDocs(F.collection(db, 'oficinas', oid, 'grupos'));
  let k = 0;
  for (const d of gs.docs) { await borrarGrupo({ id: d.id, oficinaId: oid, nombre: d.data().nombre }, { registro: false }); alAvanzar && alAvanzar(++k, gs.size); }
  await borrarPresskits(oid);
  const staff = await F.getDocs(F.collection(db, 'oficinas', oid, 'staff'));
  const refs = staff.docs.flatMap((d) => [d.ref, F.doc(db, 'staffIdx', `${d.id}__${oid}`)]);
  for (const sub of ['directorio', 'vehiculos', 'material', 'rutas', 'ajustes', 'registro']) {
    const qs = await F.getDocs(F.collection(db, 'oficinas', oid, sub)).catch(() => ({ docs: [] }));
    refs.push(...qs.docs.map((d) => d.ref));
  }
  refs.push(F.doc(db, 'oficinas', oid));
  await borrarRefs(refs);
}
const rolOfValido = (r) => (r === 'responsable' ? 'responsable' : 'editor');
function limpiarPermisosOf(permisos) {
  const limpio = Object.fromEntries(CLAVES_PERMISOS_OF.map((k) => [k, !!permisos[k]]));
  APARTADOS_OF.forEach((k) => { if (!APARTADOS[k].sinVer && !limpio[k + 'Ver']) limpio[k] = false; });
  return limpio;
}
export async function añadirStaff(oid, email, nombre, rol = 'editor', permisos = null) {
  email = email.toLowerCase(); rol = rolOfValido(rol);
  const doc = { email, nombre, rol, ...firma() };
  if (rol === 'editor' && permisos) doc.permisos = limpiarPermisosOf(permisos);
  await escribir(Promise.all([
    F.setDoc(F.doc(db, 'oficinas', oid, 'staff', email), doc),
    F.setDoc(F.doc(db, 'staffIdx', `${email}__${oid}`), { email, oficina: oid, rol, ...firma() })
  ]));
  registrar(oid, 'añadir-persona', `${email} añadido como ${ROLES_OFICINA[rol]}`);
}
export async function cambiarRolStaff(oid, email, rol) {
  rol = rolOfValido(rol);
  await escribir(Promise.all([
    F.updateDoc(F.doc(db, 'oficinas', oid, 'staff', email), { email, rol, ...firma() }),
    F.setDoc(F.doc(db, 'staffIdx', `${email}__${oid}`), { email, oficina: oid, rol, ...firma() })
  ]));
  registrar(oid, 'cambiar-rol', `${email} pasa a ${ROLES_OFICINA[rol]}`);
}
export async function guardarPermisosStaff(oid, email, permisos) {
  if (!respOf(oid)) throw new Error('Solo el responsable de la oficina decide qué ve y qué edita cada persona');
  const limpio = limpiarPermisosOf(permisos);
  await escribir(F.updateDoc(F.doc(db, 'oficinas', oid, 'staff', email), { permisos: limpio, ...firma() }));
  registrar(oid, 'permisos-persona', `${email}: ${resumenPermisos(limpio)}`);
}
// El rol antiguo «consulta» ya no existe: pasa a «Editor de oficina» con todo en «solo ver» (ve lo mismo que antes, sin finanzas)
const consultaPasadas = new Set();
export async function pasarConsultaAEditor(oid) {
  if (!respOf(oid) || state.como) return;
  for (const p of (state.staff[oid] || []).filter((x) => x.rol === 'consulta' && !consultaPasadas.has(oid + '/' + x.id))) {
    consultaPasadas.add(oid + '/' + p.id);
    const permisos = {};
    APARTADOS_OF.forEach((k) => { permisos[k] = false; if (!APARTADOS[k].sinVer) permisos[k + 'Ver'] = k !== 'finanzas'; });
    try {
      await F.updateDoc(F.doc(db, 'oficinas', oid, 'staff', p.id), { email: p.id, rol: 'editor', permisos, ...firma() });
      await F.setDoc(F.doc(db, 'staffIdx', `${p.id}__${oid}`), { email: p.id, oficina: oid, rol: 'editor', ...firma() });
    } catch (e) { console.warn('consulta→editor', p.id, e.code || e); }
  }
}
export async function quitarStaff(oid, email) {
  await escribir(Promise.all([
    F.deleteDoc(F.doc(db, 'oficinas', oid, 'staff', email)),
    F.deleteDoc(F.doc(db, 'staffIdx', `${email}__${oid}`))
  ]));
  registrar(oid, 'quitar-persona', `${email} ya no está en la oficina`);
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

// ---------- Directorio de sitios: de la oficina o de una banda (gid) ----------
const colDir = (oid, gid = '') => (gid ? F.collection(db, 'oficinas', oid, 'grupos', gid, 'directorio') : F.collection(db, 'oficinas', oid, 'directorio'));
const refDir = (oid, id, gid = '') => (gid ? F.doc(db, 'oficinas', oid, 'grupos', gid, 'directorio', id) : F.doc(db, 'oficinas', oid, 'directorio', id));
export const directorioActivo = () => (enVistaLector() ? [] : state.directorio[state.vista] || []);
export const directorioDe = (oid, gid = '') => (gid ? state.dirBanda[gid] : state.directorio[oid]) || [];
// Quién ve y quién edita el directorio de una banda: la oficina (con permiso de directorio) y sus integrantes (por defecto sí)
export const veDirBanda = (gid) => { const g = state.grupos[gid]; return !!g && verSec(g.oficinaId, gid, 'directorio'); };
export const editaDirBanda = (gid) => { const g = state.grupos[gid]; return !!g && permisoBanda(g.oficinaId, gid, 'directorio'); };
export async function guardarFichaDir(oid, id, datos, gid = '') {
  if (gid ? !editaDirBanda(gid) : !editaOfS(oid, 'directorio')) throw new Error('No tienes permiso para editar este directorio');
  const ref = id ? refDir(oid, id, gid) : F.doc(colDir(oid, gid));
  const prev = id ? directorioDe(oid, gid).find((x) => x.id === id) : null;
  const extra = prev ? { createdAt: prev.createdAt || null, createdBy: prev.createdBy || '' } : { createdAt: F.serverTimestamp(), createdBy: state.email };
  const { grupoId, oficinaId, ...limpio } = datos;
  await escribir(F.setDoc(ref, { ...limpio, ...extra, ...firma() }));
  return ref.id;
}
export async function notaDir(ficha, texto) {
  const nota = { id: Date.now().toString(36), fecha: new Date().toISOString(), autor: state.nombre || state.email, email: state.email, texto };
  await escribir(F.updateDoc(refDir(ficha.oficinaId, ficha.id, ficha.grupoId), { notasLog: [nota, ...(ficha.notasLog || [])], ...firma() }));
}
export async function borrarNotaDir(ficha, idNota) {
  await escribir(F.updateDoc(refDir(ficha.oficinaId, ficha.id, ficha.grupoId), { notasLog: (ficha.notasLog || []).filter((n) => n.id !== idNota), ...firma() }));
}
export async function borrarFichaDir(ficha) {
  await escribir(F.deleteDoc(refDir(ficha.oficinaId, ficha.id, ficha.grupoId)));
  if (!ficha.grupoId) registrar(ficha.oficinaId, 'borrar-directorio', `Ficha del directorio borrada: ${ficha.nombre}`);
}
export async function importarDirectorio(oid, fichas, alAvanzar, gid = '') {
  let hechas = 0;
  for (let i = 0; i < fichas.length; i += 50) {
    const lote = fichas.slice(i, i + 50);
    await escribir(Promise.all(lote.map((f) => F.setDoc(F.doc(colDir(oid, gid)),
      { ...f, origen: 'Google Maps', createdAt: F.serverTimestamp(), createdBy: state.email, ...firma() }))));
    hechas += lote.length; alAvanzar && alAvanzar(hechas);
  }
  return hechas;
}

// ---------- Vehículos y material: de la oficina o de uso exclusivo de una banda (gid) ----------
const refRecurso = (oid, gid, tipo, id) => (gid ? F.doc(db, 'oficinas', oid, 'grupos', gid, tipo, id) : F.doc(db, 'oficinas', oid, tipo, id));
const listaRecurso = (oid, gid, tipo) => (gid ? state.recBanda[tipo][gid] : state[tipo][oid]) || [];
// antes = { gid } del sitio donde estaba la ficha (si se cambia de dueño se mueve con el mismo id)
export async function guardarRecurso(oid, tipo, id, datos, gid = '', antes = null) {
  if (!['vehiculos', 'material'].includes(tipo)) throw new Error('Tipo no válido');
  if (gid ? !permisoBanda(oid, gid, 'recursos') : !editaOfS(oid, 'recursos')) throw new Error('No tienes permiso para editar estos recursos');
  const deAntes = antes && id ? (antes.gid || '') : gid;
  if (deAntes !== gid && (deAntes ? !permisoBanda(oid, deAntes, 'recursos') : !editaOfS(oid, 'recursos'))) throw new Error('No tienes permiso para cambiarlo de dueño');
  const nid = id || F.doc(F.collection(db, 'oficinas', oid, tipo)).id;
  const prev = id ? listaRecurso(oid, deAntes, tipo).find((x) => x.id === id) : null;
  const extra = prev ? { createdAt: prev.createdAt || null, createdBy: prev.createdBy || '' } : { createdAt: F.serverTimestamp(), createdBy: state.email };
  const { grupoId, oficinaId, ...limpio } = datos;
  await escribir(F.setDoc(refRecurso(oid, gid, tipo, nid), { ...limpio, ...extra, ...firma() }));
  if (id && deAntes !== gid) await escribir(F.deleteDoc(refRecurso(oid, deAntes, tipo, id)));
  return nid;
}
export async function borrarRecurso(oid, tipo, id, gid = '') {
  const f = listaRecurso(oid, gid, tipo).find((x) => x.id === id);
  await escribir(F.deleteDoc(refRecurso(oid, gid, tipo, id)));
  registrar(oid, 'borrar-' + tipo, `${tipo === 'vehiculos' ? 'Vehículo' : 'Material'} borrado: ${f?.nombre || id}${gid ? ` (${state.grupos[gid]?.nombre || 'banda'})` : ''}`);
}

// ---------- Rutas guardadas (por oficina) ----------
export async function guardarRuta(datos) {
  const oid = state.vista;
  if (!editaOfS(oid, 'viajes')) throw new Error('No tienes permiso para guardar rutas en esta oficina');
  await escribir(F.setDoc(F.doc(F.collection(db, 'oficinas', oid, 'rutas')), { ...datos, ...firma() }));
}
export const borrarRuta = (id) => escribir(F.deleteDoc(F.doc(db, 'oficinas', state.vista, 'rutas', id)));
