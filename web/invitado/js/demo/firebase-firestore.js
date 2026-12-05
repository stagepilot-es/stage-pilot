// MODO DEMO: base de datos simulada en el navegador, con las MISMAS reglas de permisos que firestore.rules
// (versión simplificada) para que cada rol vea y pueda hacer exactamente lo que verá en la app real.
import { semilla } from './datos.js';

const KEY = 'sp.demo.db', KEY_VER = 'sp.demo.ver', VER_DATOS = '3.4';
function cargar() {
  try {
    const t = localStorage.getItem(KEY);
    if (t) {
      const m = new Map(Object.entries(JSON.parse(t)));
      // Nueva versión de la demo: se añaden los datos de ejemplo nuevos sin tocar lo que ya hayas cambiado
      if (localStorage.getItem(KEY_VER) !== VER_DATOS) {
        Object.entries(semilla()).forEach(([k, v]) => {
          if (!m.has(k)) m.set(k, v);
          // v2.7: imagen y estética de ejemplo para bandas que ya existían
          else if (/\/grupos\/[^/]+$/.test(k) && v.marca && !m.get(k).marca) m.set(k, { ...m.get(k), logo: v.logo, portada: v.portada, marca: v.marca });
          // v2.8: vehículos y material de ejemplo en la hoja e1
          // v3.1: medidas de los vehículos de ejemplo
          else if (/\/vehiculos\/v\d$/.test(k) && v.alto && !m.get(k).alto) m.set(k, { ...m.get(k), alto: v.alto, ancho: v.ancho, largo: v.largo, mma: v.mma });
          else if (/\/eventos\/e1$/.test(k) && v.vehiculos && !m.get(k).vehiculos) m.set(k, { ...m.get(k), vehiculos: v.vehiculos, material: v.material });
        });
        localStorage.setItem(KEY_VER, VER_DATOS);
        localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(m)));
      }
      return m;
    }
    localStorage.setItem(KEY_VER, VER_DATOS);
  } catch { /* sin almacenamiento */ }
  return new Map(Object.entries(semilla()));
}
const S = window.__db ||= cargar();
function persistir() { try { localStorage.setItem(KEY, JSON.stringify(Object.fromEntries(S))); } catch { /* sin almacenamiento */ } }
export function reiniciarDemo() { try { ['sp.demo.db', 'sp.demo.user', 'mt.invitacion'].forEach((k) => localStorage.removeItem(k)); } catch { /* */ } location.reload(); }
window.__spReiniciar = reiniciarDemo;

const subs = new Set();
let n = 0;
const SUPER = ['admin@demo.stagepilot'];
const yo = () => (window.__auth?.currentUser?.email || '').toLowerCase();
const denied = () => Object.assign(new Error('Missing or insufficient permissions.'), { code: 'permission-denied' });

function puede(op, path, data) {
  const e = yo(), sup = SUPER.includes(e), p = path.split('/');
  const rolOf = (o) => S.get(`oficinas/${o}/staff/${e}`)?.rol;
  const veOf = (o) => sup || S.has(`oficinas/${o}/staff/${e}`);
  const editaOf = (o) => sup || ['responsable', 'editor'].includes(rolOf(o));
  const respOf = (o) => sup || rolOf(o) === 'responsable';
  const enBanda = (o, g) => S.has(`oficinas/${o}/grupos/${g}/lectores/${e}`);
  const miembro = (o, g) => S.get(`oficinas/${o}/grupos/${g}/lectores/${e}`);
  const permiso = (o, g, k) => editaOf(o) || (!!miembro(o, g) && (miembro(o, g).permisos?.[k] ?? (miembro(o, g).rol === 'editor')));
  const editaBanda = (o, g) => permiso(o, g, 'banda');
  const gestionaMerch = (o, g) => permiso(o, g, 'merch');
  const veMerch = (o, g) => veOf(o) || permiso(o, g, 'merch') || (!!miembro(o, g) && miembro(o, g).permisos?.merchVer !== false);
  const lee = op === 'read', okRolOf = (r) => ['responsable', 'editor', 'consulta'].includes(r);
  if (p[0] === 'staffIdx') {
    if (lee) return sup || p.length === 1 || S.get(path)?.email === e;
    if (op === 'delete') return respOf(S.get(path)?.oficina) || S.get(path)?.email === e;
    return respOf(data.oficina) && p[1] === `${data.email}__${data.oficina}` && okRolOf(data.rol);
  }
  if (p[0] === 'sugerencias') {
    if (lee || op === 'delete') return sup;
    if (op === 'update') { const prev = S.get(path) || {}; return sup && Object.keys({ ...prev, ...data }).every((k) => k === 'estado' || JSON.stringify(prev[k]) === JSON.stringify(data[k])); }
    return data.email === e && data.estado === 'nueva' && typeof data.texto === 'string' && data.texto.length >= 3 && data.texto.length <= 2000 && ['sugerencia', 'fallo', 'otra'].includes(data.tipo);
  }
  if (p[0] === 'bandasIdx') {
    if (lee) return sup || p.length === 1 || S.get(path)?.email === e;
    if (op === 'delete') return editaOf(S.get(path)?.oficina) || S.get(path)?.email === e;
    return editaOf(data.oficina) && data.updatedBy === e && p[1] === `${data.email}__${data.oficina}__${data.grupo}` && Object.keys(data).every((k) => ['email', 'oficina', 'grupo', 'updatedAt', 'updatedBy'].includes(k));
  }
  if (p[0] === 'avisos_tokens') return lee || op === 'delete' ? (sup || S.get(path)?.email === e) : data?.email === e;
  if (p[0] === 'usuarios') return lee ? (sup || p[1] === e) : p[1] === e;
  if (p[0] === 'registro') return lee ? sup : op === 'create' && data?.por === e;
  if (p[0] === 'solicitudes') {
    if (lee) return sup || p[1] === e;
    if (sup) return true;
    const prev = S.get(path);
    if (p[1] !== e || prev?.estado === 'aprobada') return false;
    if (op === 'delete') return true;
    const ok = ['email', 'nombre', 'oficina', 'nota', 'estado', 'creadaEn'];
    return Object.keys(data).every((k) => ok.includes(k)) && data.email === e && data.estado === 'pendiente'
      && typeof data.oficina === 'string' && data.oficina.length >= 2 && data.oficina.length <= 120 && (data.nota || '').length <= 1000;
  }
  if (p[0] === 'sistema') return lee && sup && p[1] === 'espacio';
  if (p[0] === 'formularios') {
    const prev = S.get(path);
    if (lee) return p.length === 1 ? false : !!prev && (editaOf(prev.oficinaId) || ((prev.caduca?.seconds || 0) * 1000 > Date.now() && prev.estado !== 'revisado'));
    if (op === 'delete') return editaOf(prev?.oficinaId);
    if (op === 'create') return editaOf(data.oficinaId) && data.updatedBy === e && p[1].length >= 24 && data.estado === 'enviado' && !data.respuesta && Array.isArray(data.campos);
    if (editaOf(prev.oficinaId) && data.updatedBy === e && data.oficinaId === prev.oficinaId) return true;
    const cambia = Object.keys({ ...prev, ...data }).filter((k) => JSON.stringify(prev[k]) !== JSON.stringify(data[k]));
    const r = data.respuesta || {};
    return (prev.caduca?.seconds || 0) * 1000 > Date.now() && ['enviado', 'respondido'].includes(prev.estado) && cambia.every((k) => ['respuesta', 'respondidoAt', 'estado'].includes(k))
      && data.estado === 'respondido' && Object.keys(r).every((k) => ['nombre', 'comentario', 'campos', 'pre', 'preguntas'].includes(k)) && String(r.comentario || '').length <= 1000;
  }
  if (p[0] === 'presskits') {
    const pkPuede = (d) => !!d && (d.grupoId === '' ? editaOf(d.oficinaId) : editaBanda(d.oficinaId, d.grupoId));
    const pkVe = (d) => !!d && (veOf(d.oficinaId) || (d.grupoId !== '' && enBanda(d.oficinaId, d.grupoId)));
    const padre = S.get(`presskits/${p[1]}`);
    if (p.length === 2) {
      if (lee) return !!padre && (padre.publico === true || pkVe(padre));
      if (op === 'delete') return pkPuede(padre);
      const ok = (d) => typeof d.oficinaId === 'string' && typeof d.grupoId === 'string' && typeof d.titulo === 'string' && d.titulo.length <= 200
        && String(d.bio || '').length <= 8000 && typeof d.publico === 'boolean' && Array.isArray(d.archivos) && d.archivos.length <= 60 && (d.enlaces || []).length <= 20
        && (!d.logo || d.logo.length <= 200000) && d.updatedBy === e;
      if (op === 'create') return p[1].length >= 24 && pkPuede(data) && ok(data);
      return pkPuede(padre) && ok(data) && data.oficinaId === padre.oficinaId && data.grupoId === padre.grupoId;
    }
    if (p[2] === 'trozos') {
      if (lee) return !!padre && (padre.publico === true || pkVe(padre));
      if (op === 'delete') return pkPuede(padre);
      return pkPuede(padre) && data.updatedBy === e && typeof data.d === 'string' && data.d.length <= 800000;
    }
    return false;
  }
  // Rider para el técnico de la sala (como en firestore.rules: riders_publicos)
  if (p[0] === 'riders_publicos') {
    const rpPuede = (d) => !!d && permiso(d.oficinaId, d.grupoId, 'riders');
    const rpVe = (d) => !!d && (veOf(d.oficinaId) || enBanda(d.oficinaId, d.grupoId));
    const padre = S.get(`riders_publicos/${p[1]}`);
    if (p.length === 2) {
      if (lee) return !!padre && (padre.publico === true || rpVe(padre));
      if (op === 'delete') return rpPuede(padre);
      const ok = (d) => typeof d.oficinaId === 'string' && typeof d.grupoId === 'string' && typeof d.riderId === 'string' && typeof d.publico === 'boolean'
        && !!d.rider && typeof d.rider === 'object' && d.updatedBy === e && (!d.oficina?.logo || d.oficina.logo.length <= 200000);
      if (op === 'create') return p[1].length >= 24 && rpPuede(data) && ok(data);
      return rpPuede(padre) && ok(data) && data.oficinaId === padre.oficinaId && data.grupoId === padre.grupoId && data.riderId === padre.riderId;
    }
    if (p[2] === 'trozos') {
      if (lee) return !!padre && (padre.publico === true || rpVe(padre));
      if (op === 'delete') return rpPuede(padre);
      return rpPuede(padre) && data.updatedBy === e && typeof data.d === 'string' && data.d.length <= 900000;
    }
    return false;
  }
  if (p[0] !== 'oficinas') return false;
  const o = p[1];
  if (p.length <= 2) return lee ? (p.length === 1 ? sup : veOf(o)) : (op === 'update' ? respOf(o) : sup);
  if (p[2] === 'staff') return lee ? veOf(o) : op === 'delete' ? respOf(o) || p[3] === e : respOf(o) && okRolOf(data.rol) && data.email === p[3];
  if (p[2] === 'registro') return lee ? respOf(o) : op === 'delete' ? sup : op === 'create' && veOf(o) && data?.por === e;
  if (['rutas', 'directorio', 'vehiculos', 'material'].includes(p[2])) return lee ? veOf(o) : editaOf(o);
  if (p[2] === 'ajustes') return lee ? veOf(o) : op === 'delete' ? respOf(o) : editaOf(o) && data?.updatedBy === e && ['autorrelleno', 'formulario'].includes(p[3]);
  if (p[2] === 'grupos') {
    const g = p[3];
    if (p.length <= 4) return lee ? (p.length === 3 ? veOf(o) : veOf(o) || enBanda(o, g)) : op === 'update' ? editaBanda(o, g) && data.oficinaId === o : editaOf(o);
    if (p[4] === 'privado') return editaOf(o);
    if (p[4] === 'lectores') {
      if (lee) return veOf(o) || p[5] === e;
      if (op === 'delete') return editaOf(o) || p[5] === e;
      if (op === 'update' && p[5] === e && !editaOf(o)) { const prev = S.get(path) || {}; return Object.keys({ ...prev, ...data }).every((k) => k === 'entroEn' || JSON.stringify(prev[k]) === JSON.stringify(data[k])); }
      if (op === 'update') return editaOf(o) && (!data.rol || ['lector', 'editor'].includes(data.rol)) && (!data.permisos || Object.keys(data.permisos).every((k) => ['hojas', 'banda', 'riders', 'economia', 'merch', 'merchVer'].includes(k)));
      const inv = S.get(`oficinas/${o}/grupos/${g}/privado/invitacion`);
      if (sup) return true;
      if (editaOf(o) && data?.email === p[5] && data.updatedBy === e && ['lector', 'editor'].includes(data.rol)
        && Object.keys(data).every((k) => ['email', 'nombre', 'rol', 'permisos', 'miembroId', 'invitadoEn', 'invitadoPor', 'updatedAt', 'updatedBy'].includes(k))) return true;
      return p[5] === e && !!inv && data?.token === inv.token && (!inv.caduca || inv.caduca.seconds * 1000 > Date.now());
    }
    if (p[4] === 'vehiculos' || p[4] === 'material') return lee ? (veOf(o) || enBanda(o, g)) : op === 'delete' ? editaBanda(o, g) : editaBanda(o, g) && typeof data.nombre === 'string' && data.nombre.length > 0 && data.nombre.length <= 200;
    if (p[4] === 'ventasMerch') return lee ? veMerch(o, g) : op === 'delete' ? gestionaMerch(o, g) : gestionaMerch(o, g) && Array.isArray(data.lineas) && data.lineas.length <= 400 && data.eventoId === p[5];
    if (p[4] === 'pedidosMerch') return lee ? (veOf(o) || gestionaMerch(o, g)) : op === 'delete' ? gestionaMerch(o, g) : gestionaMerch(o, g) && data.updatedBy === e && typeof data.proveedor === 'string' && data.proveedor.length <= 200 && ['pedido', 'recibido', 'cancelado'].includes(data.estado) && Array.isArray(data.lineas) && data.lineas.length <= 200;
    if (p[4] === 'merch') {
      if (p.length <= 6) {
        if (lee) return veMerch(o, g);
        if (op === 'delete') return gestionaMerch(o, g);
        return gestionaMerch(o, g) && typeof data.nombre === 'string' && data.nombre.length > 0 && data.nombre.length <= 120 && Object.keys(data).every((k) => ['nombre', 'categoria', 'precio', 'variantes', 'umbral', 'notas', 'foto', 'updatedAt', 'updatedBy'].includes(k)) && (!data.variantes || data.variantes.length <= 40) && (!data.foto || data.foto.length <= 250000);
      }
      return lee ? (veOf(o) || gestionaMerch(o, g)) : gestionaMerch(o, g) && p[7] === 'coste';
    }
    if (p[4] === 'dni') {
      if (lee) return veOf(o) || editaBanda(o, g);
      if (op === 'delete') return editaBanda(o, g);
      if (p.length === 6) return editaBanda(o, g) && /^[a-z0-9]{4,20}$/.test(p[5]) && Object.keys(data).every((k) => ['nombre', 'numero', 'caducidad', 'anverso', 'reverso', 'updatedAt', 'updatedBy'].includes(k)) && String(data.numero || '').length <= 30;
      return editaBanda(o, g) && ['anverso', 'reverso'].includes(p[7]) && typeof data.datos === 'string' && data.datos.length <= 900000 && /^data:image\/(jpeg|png|webp);base64,/.test(data.datos);
    }
    if (p[4] === 'riders') return lee ? (veOf(o) || enBanda(o, g)) : permiso(o, g, 'riders');
    if (p[4] === 'eventos') {
      if (p.length <= 6) return lee ? (veOf(o) || enBanda(o, g)) : permiso(o, g, 'hojas');
      if (p[6] === 'compartido') return lee ? (veOf(o) || (enBanda(o, g) && miembro(o, g).permisos?.economia !== false)) : editaOf(o);
      return editaOf(o);
    }
  }
  return false;
}

export const initializeFirestore = () => ({});
export const getFirestore = () => ({});
export const persistentLocalCache = () => ({});
export const persistentMultipleTabManager = () => ({});
export const memoryLocalCache = () => ({});
export const Timestamp = { fromMillis: (ms) => ({ seconds: Math.floor(ms / 1000), nanoseconds: 0 }) };
export const orderBy = (f, dir = 'asc') => ({ f, orden: dir });
export const limit = (n) => ({ limite: n });
export const serverTimestamp = () => { const t = Date.now(); return { seconds: Math.floor(t / 1000), nanoseconds: (t % 1000) * 1e6 }; };
export const arrayUnion = (...v) => ({ __union: v });
export const arrayRemove = (...v) => ({ __remove: v });
export function collection(db, ...p) { return { kind: 'col', path: p.join('/') }; }
export function doc(a, ...p) {
  if (a && a.kind === 'col') { const path = a.path + '/' + ('d' + Date.now().toString(36) + (++n)); return { kind: 'doc', path, id: path.split('/').pop() }; }
  const path = p.join('/');
  return { kind: 'doc', path, id: path.split('/').pop() };
}
export function where(f, op, v) { return { f, op, v }; }
export function query(col, ...w) { return { kind: 'q', path: col.path, w }; }
const ts = (v) => (v && typeof v === 'object' && 'seconds' in v ? { ...v, toDate: () => new Date(v.seconds * 1000) } : v);
const snapDoc = (path) => ({
  id: path.split('/').pop(), ref: { kind: 'doc', path, id: path.split('/').pop() }, exists: () => S.has(path),
  data: () => { if (!S.has(path)) return undefined; const d = structuredClone(S.get(path)); d.updatedAt = ts(d.updatedAt); return d; }
});
function docsOf(t) {
  const pre = t.path + '/';
  let ds = [...S.keys()].filter((k) => k.startsWith(pre) && !k.slice(pre.length).includes('/')).map(snapDoc);
  (t.w || []).forEach((w) => { if (w.op === '==') ds = ds.filter((d) => d.data()[w.f] === w.v); });
  (t.w || []).forEach((w) => {
    if (w.orden) { const v = (d) => { const x = d.data()[w.f]; return x?.seconds !== undefined ? x.seconds * 1e9 + (x.nanoseconds || 0) : x; }; ds.sort((a, b) => (v(a) > v(b) ? 1 : -1) * (w.orden === 'desc' ? -1 : 1)); }
    if (w.limite) ds = ds.slice(0, w.limite);
  });
  return { docs: ds };
}
function fire() { persistir(); subs.forEach((s) => s()); }
// Lista de formularios: solo con filtro por oficina y si la persona edita esa oficina (como en las reglas)
const listaForm = (t) => t.kind === 'q' && t.path === 'formularios' && (t.w || []).some((w) => w.f === 'oficinaId' && w.op === '==' && (SUPER.includes(yo()) || ['responsable', 'editor'].includes(S.get(`oficinas/${w.v}/staff/${yo()}`)?.rol)));
export function onSnapshot(t, cb, onErr) {
  const run = () => {
    if (!listaForm(t) && !puede('read', t.kind === 'doc' ? t.path : t.path)) { subs.delete(run); onErr && onErr(denied()); return; }
    cb(t.kind === 'doc' ? snapDoc(t.path) : docsOf(t));
  };
  subs.add(run); setTimeout(run, 5); return () => subs.delete(run);
}
export async function getDoc(r) { if (!puede('read', r.path)) throw denied(); return snapDoc(r.path); }
export async function getDocs(c) {
  if (c.kind === 'q' && (c.path === 'staffIdx' || c.path === 'bandasIdx')) {
    if (!(SUPER.includes(yo()) || c.w.some((w) => w.f === 'email' && w.v === yo()))) throw denied();
    return docsOf(c);
  }
  if (c.kind === 'q' && c.path === 'presskits') {
    // Como en las reglas (list → vePK): solo vale si todo lo que devuelve es de una oficina o banda que la persona ve
    const e2 = yo(), ve = (x) => SUPER.includes(e2) || S.has(`oficinas/${x.oficinaId}/staff/${e2}`) || (x.grupoId !== '' && S.has(`oficinas/${x.oficinaId}/grupos/${x.grupoId}/lectores/${e2}`));
    const r = docsOf(c);
    if (r.docs.some((d) => !ve(d.data()))) throw denied();
    return r;
  }
  if (!puede('read', c.path)) throw denied();
  return docsOf(c);
}
function aplicar(prev, d) {
  const out = { ...(prev || {}) };
  for (const [k, v] of Object.entries(d)) {
    if (v && v.__union) out[k] = [...new Set([...(out[k] || []), ...v.__union])];
    else if (v && v.__remove) out[k] = (out[k] || []).filter((x) => !v.__remove.includes(x));
    else if (v && typeof v === 'object' && 'toDate' in v) out[k] = { seconds: v.seconds, nanoseconds: v.nanoseconds || 0 };
    else out[k] = v;
  }
  return out;
}
export async function setDoc(r, d, o) {
  const op = S.has(r.path) ? 'update' : 'create';
  const nuevo = o?.merge ? aplicar(S.get(r.path), d) : aplicar({}, d);
  if (!puede(op, r.path, nuevo)) throw denied();
  S.set(r.path, nuevo); fire();
}
export async function updateDoc(r, d) {
  if (!S.has(r.path)) throw Object.assign(new Error('No existe'), { code: 'not-found' });
  const nuevo = aplicar(S.get(r.path), d);
  if (!puede('update', r.path, nuevo)) throw denied();
  S.set(r.path, nuevo); fire();
}
export async function deleteDoc(r) { if (!S.has(r.path)) return; if (!puede('delete', r.path)) throw denied(); S.delete(r.path); fire(); }
export function writeBatch() {
  const ops = [];
  // [ref, datos, base]: update parte del documento actual; set parte de vacío
  const nuevoDe = ([r, d, set]) => aplicar(set ? {} : S.get(r.path), d);
  return {
    update: (r, d) => { ops.push([r, d, false]); },
    set: (r, d) => { ops.push([r, d, true]); },
    delete: (r) => { ops.push([r, null, 'del']); },
    commit: async () => {
      for (const o of ops) {
        if (o[2] === 'del') { if (S.has(o[0].path) && !puede('delete', o[0].path)) throw denied(); continue; }
        if (!puede(o[2] && !S.has(o[0].path) ? 'create' : 'update', o[0].path, nuevoDe(o))) throw denied();
      }
      for (const o of ops) { if (o[2] === 'del') S.delete(o[0].path); else S.set(o[0].path, nuevoDe(o)); }
      fire();
    }
  };
}
