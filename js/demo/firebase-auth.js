// MODO DEMO: inicio de sesión simulado. Se elige una persona de ejemplo para ver la app con su rol.
export const PERSONAS = [
  { email: 'admin@demo.stagepilot', displayName: 'Guille (administrador)', rol: 'Administrador', desc: 'Puede hacerlo todo y decide los roles' },
  { email: 'resp@mt.demo', displayName: 'Marta (responsable)', rol: 'Responsable de MT', desc: 'Gestiona su oficina y a su equipo' },
  { email: 'editor@mt.demo', displayName: 'Javi (editor)', rol: 'Editor de MT', desc: 'Bandas, hojas, finanzas y enlaces' },
  { email: 'consulta@mt.demo', displayName: 'Sara (consulta)', rol: 'Consulta en MT', desc: 'Solo ve lo de la oficina' },
  { email: 'ana@banda.demo', displayName: 'Ana (Los Acoples)', rol: 'Editora de banda', desc: 'Edita las hojas de su banda' },
  { email: 'luis@banda.demo', displayName: 'Luis (Los Acoples)', rol: 'Lector de banda', desc: 'Solo lee lo de su banda' }
];
const KEY = 'sp.demo.user';
const leer = () => { try { return JSON.parse(localStorage.getItem(KEY) || 'null'); } catch { return window.__spUser || null; } };
const guardar = (u) => { window.__spUser = u; try { localStorage.setItem(KEY, JSON.stringify(u)); } catch { /* sin almacenamiento */ } };
const oyentes = new Set();
const avisar = (a) => { a.currentUser = leer(); oyentes.forEach((cb) => cb(a.currentUser)); };

export function getAuth() { return window.__auth ||= { currentUser: leer() }; }
export class GoogleAuthProvider { setCustomParameters() {} addScope() {} static credentialFromResult() { return { accessToken: 'demo' }; } }
export async function signInWithPopup(a) {
  const p = PERSONAS.find((x) => x.email === window.__spPersona) || PERSONAS[0];
  guardar({ email: p.email, displayName: p.displayName });
  avisar(a);
}
export async function signInWithRedirect(a) { return signInWithPopup(a); }
export async function getRedirectResult() { return null; }
export async function reauthenticateWithPopup() { return {}; }
export function onAuthStateChanged(a, cb) { oyentes.add(cb); setTimeout(() => cb(leer()), 0); return () => oyentes.delete(cb); }
export async function signOut(a) { guardar(null); avisar(a); }
export const browserSessionPersistence = {};
export async function setPersistence() {}
export async function deleteUser() {}
