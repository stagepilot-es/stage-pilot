// Bloqueo de la app con biometría del dispositivo (Face ID, Touch ID, huella de Android, Windows Hello).
// Usa WebAuthn con el autenticador del propio dispositivo: la huella o la cara nunca salen del móvil
// y la app no las ve; solo recibe un «sí» firmado por el dispositivo.
// Es una capa extra sobre la sesión de Google: protege si alguien coge el móvil o el ordenador desbloqueado.
import { h, setHTML, store, toast } from './util.js';

const CLAVE = 'bloqueo';            // { id, email, minutos }
const ULTIMA = 'sp.actividad';      // sessionStorage: última actividad
let activo = false, vigilando = false, temporizador = null, alDesbloquear = null, alSalir = null;

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const deB64 = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/')), (c) => c.charCodeAt(0));
const azar = (n) => crypto.getRandomValues(new Uint8Array(n));

export const config = () => store.get(CLAVE, null);
export const activado = (email) => { const c = config(); return !!c?.id && (!email || c.email === email); };

export async function disponible() {
  if (window.__SP_DEMO) return false;
  try { return !!window.PublicKeyCredential && await PublicKeyCredential.isUserVerifyingPlatformAuthenticatorAvailable(); }
  catch { return false; }
}

// Registra la huella / cara de ESTE dispositivo para esta cuenta
export async function activar(email, nombre, minutos = 5) {
  const cred = await navigator.credentials.create({ publicKey: {
    challenge: azar(32),
    rp: { name: 'Stage Pilot', id: location.hostname },
    user: { id: azar(16), name: email, displayName: nombre || email },
    pubKeyCredParams: [{ type: 'public-key', alg: -7 }, { type: 'public-key', alg: -257 }],
    authenticatorSelection: { authenticatorAttachment: 'platform', userVerification: 'required', residentKey: 'discouraged' },
    timeout: 60000, attestation: 'none'
  } });
  if (!cred) throw new Error('No se completó el registro');
  store.set(CLAVE, { id: b64(cred.rawId), email, minutos });
  marcarActividad();
}
export function desactivar() { store.set(CLAVE, null); quitarPantalla(); }
export function cambiarMinutos(minutos) { const c = config(); if (c) store.set(CLAVE, { ...c, minutos }); }

async function verificar() {
  const c = config();
  const r = await navigator.credentials.get({ publicKey: {
    challenge: azar(32),
    allowCredentials: [{ type: 'public-key', id: deB64(c.id), transports: ['internal', 'hybrid'] }],
    userVerification: 'required', timeout: 60000, rpId: location.hostname
  } });
  if (!r || b64(r.rawId) !== c.id) throw new Error('No coincide');
}

// ---------- Pantalla de bloqueo ----------
function quitarPantalla() {
  document.getElementById('bloqueo')?.remove();
  document.documentElement.classList.remove('bloqueada');
  activo = false;
}
export function bloquear() {
  if (!activado() || activo) return;
  activo = true;
  document.documentElement.classList.add('bloqueada');
  const d = document.createElement('div');
  d.id = 'bloqueo';
  d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true'); d.setAttribute('aria-label', 'App bloqueada');
  setHTML(d, h`<div class="laminado">
      <div class="laminado-cab"><span class="marca">Stage Pilot</span><small>Bloqueada</small></div>
      <div class="laminado-cuerpo">
        <p class="acceso">Acceso protegido</p>
        <p>Desbloquea con la huella, la cara o el PIN de este dispositivo.</p>
        <button class="btn primary grande" type="button" id="b-desbloquear">Desbloquear</button>
        <p class="mini muted" id="bloqueo-error" aria-live="polite"></p>
        <button class="btn ghost" type="button" id="b-bloqueo-salir">Cerrar sesión y entrar con Google</button>
      </div></div>`);
  document.body.appendChild(d);
  const err = d.querySelector('#bloqueo-error');
  d.querySelector('#b-desbloquear').onclick = async (e) => {
    e.target.closest('button').disabled = true; err.textContent = '';
    try { await verificar(); quitarPantalla(); marcarActividad(); alDesbloquear?.(); }
    catch (er) {
      err.textContent = er.name === 'NotAllowedError' ? 'Cancelado o no reconocido. Inténtalo otra vez.' : 'No se pudo comprobar la biometría en este dispositivo.';
      e.target.closest('button').disabled = false;
    }
  };
  d.querySelector('#b-bloqueo-salir').onclick = () => { store.set(CLAVE, null); alSalir?.(); };
  d.querySelector('#b-desbloquear').focus();
}

// inicio.js oculta la app antes de pintar nada si toca bloquear; esto la vuelve a mostrar
export function liberar() { if (!activo) document.documentElement.classList.remove('bloqueada'); }

// ---------- Inactividad ----------
function marcarActividad() { try { sessionStorage.setItem(ULTIMA, String(Date.now())); } catch { /* */ } }
function inactivoDemasiado() {
  const c = config(); if (!c) return false;
  const t = +(sessionStorage.getItem(ULTIMA) || 0);
  return !t || Date.now() - t > (c.minutos || 5) * 60000;
}
function reiniciarTemporizador() {
  clearTimeout(temporizador);
  const c = config(); if (!c || activo) return;
  temporizador = setTimeout(bloquear, (c.minutos || 5) * 60000);
}

// Se llama al entrar en la app. Bloquea al abrir (si hace rato que no se usa), tras X minutos sin tocarla
// y al volver a la app después de X minutos en segundo plano.
export function vigilar(email, { onUnlock, onSalir } = {}) {
  alDesbloquear = onUnlock; alSalir = onSalir;
  if (!activado(email)) { if (activado()) store.set(CLAVE, null); liberar(); return; } // registrado por otra cuenta: se descarta
  if (inactivoDemasiado()) bloquear(); else { marcarActividad(); liberar(); }
  if (vigilando) { reiniciarTemporizador(); return; }
  vigilando = true;
  let ultimo = 0;
  const actividad = () => { if (activo) return; const n = Date.now(); if (n - ultimo > 5000) { ultimo = n; marcarActividad(); reiniciarTemporizador(); } };
  ['pointerdown', 'keydown', 'scroll', 'touchstart'].forEach((ev) => addEventListener(ev, actividad, { passive: true }));
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && inactivoDemasiado()) bloquear();
    else if (document.visibilityState === 'visible') reiniciarTemporizador();
  });
  reiniciarTemporizador();
}

export function avisoNoDisponible() { toast('Este dispositivo o navegador no ofrece huella, cara o Windows Hello', 'error'); }
