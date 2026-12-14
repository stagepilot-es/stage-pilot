// Notificaciones en el móvil y el ordenador.
// · Con la app abierta o en segundo plano: avisos locales (cambios en hojas, recordatorios del día, tareas de
//   preproducción, ITV/seguro, solicitudes) mostrados por el service worker.
// · Con la app cerrada: notificaciones push (Firebase Cloud Messaging). El dispositivo guarda su token en
//   avisos_tokens/{id} y un proceso programado (GitHub Actions, scripts/avisos.mjs) envía los avisos.
import { VAPID_KEY, firebaseConfig } from './config.js';
import { store, todayISO, fmtFecha } from './util.js';
import { state, onChange, interno, gestiona, editaOf, DEMO, editaOfS } from './db.js';

export const TIPOS_AVISO = {
  cambios: ['Hojas de ruta nuevas o cambiadas', 'Cuando alguien crea o cambia una hoja de tus bandas'],
  recordatorios: ['Recordatorio del bolo', 'La víspera a las 20:00 y el mismo día a las 9:00, con la hora de citación'],
  preproduccion: ['Preproducción y promotores', 'Tareas que vencen hoy o mañana y cuando un promotor envía sus datos (solo oficina)'],
  vehiculos: ['ITV, seguro y revisión', 'A 30, 7 y 1 días de que caduquen (solo oficina)'],
  solicitudes: ['Solicitudes de oficina', 'Cuando alguien pide crear una oficina (solo administrador)']
};
const DEF = { cambios: true, recordatorios: true, preproduccion: true, vehiculos: true, solicitudes: true };
export const prefsAvisos = () => ({ ...DEF, ...store.get('avisosPrefs', {}) });
export const avisosActivos = () => store.get('avisosOn', false) && soportado() && Notification.permission === 'granted';
export const soportado = () => 'Notification' in window && 'serviceWorker' in navigator;
export const pushPosible = () => !!VAPID_KEY && 'PushManager' in window && !DEMO;
export const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
export const instalada = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;

// ---------- Mostrar ----------
const vistos = () => new Set(store.get('avisosVistos', []));
function marcar(clave) { const s = [...vistos(), clave].slice(-400); store.set('avisosVistos', s); }
export async function mostrar({ titulo, cuerpo, url = '#/eventos', tag, clave }) {
  if (!avisosActivos()) return false;
  if (clave) { if (vistos().has(clave)) return false; marcar(clave); }
  const opciones = { body: cuerpo, tag: tag || clave || undefined, icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url }, renotify: !!tag };
  try {
    const reg = await navigator.serviceWorker?.getRegistration();
    if (reg) { await reg.showNotification(titulo, opciones); return true; }
    new Notification(titulo, opciones); return true;
  } catch (e) { console.warn('aviso', e); return false; }
}

// ---------- Activar / desactivar ----------
export async function activarAvisos() {
  if (!soportado()) throw new Error(esIOS() && !instalada() ? 'En iPhone y iPad primero instala la app (Compartir → Añadir a pantalla de inicio) y ábrela desde el icono.' : 'Este navegador no admite notificaciones.');
  const p = await Notification.requestPermission();
  if (p !== 'granted') throw new Error(p === 'denied' ? 'Las notificaciones están bloqueadas para esta app. Actívalas en los ajustes del navegador o del móvil.' : 'No has dado permiso.');
  store.set('avisosOn', true);
  let push = false;
  if (pushPosible()) { try { await registrarPush(); push = true; } catch (e) { console.warn('push', e); } }
  await mostrar({ titulo: 'Stage Pilot', cuerpo: push ? 'Notificaciones activadas. Te llegarán aunque la app esté cerrada.' : 'Notificaciones activadas.', url: '#/ajustes', tag: 'activadas' });
  revisar();
  return push;
}
export async function desactivarAvisos() {
  store.set('avisosOn', false);
  const id = store.get('avisosTokenId', '');
  if (id && !DEMO) { try { await interno.F.deleteDoc(interno.F.doc(interno.db, 'avisos_tokens', id)); } catch { /* sin conexión */ } }
  store.set('avisosTokenId', '');
}
export function guardarPrefs(p) { store.set('avisosPrefs', p); if (store.get('avisosTokenId', '')) registrarPush().catch(() => {}); }

// ---------- Push (FCM) ----------
async function sha(t) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join('').slice(0, 40); }
export async function registrarPush() {
  if (!pushPosible()) return null;
  const M = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging.js');
  const { getApp } = await import('https://www.gstatic.com/firebasejs/10.14.1/firebase-app.js');
  if (!(await M.isSupported())) throw new Error('Este navegador no admite notificaciones push');
  const reg = await navigator.serviceWorker.ready;
  const token = await M.getToken(M.getMessaging(getApp()), { vapidKey: VAPID_KEY, serviceWorkerRegistration: reg });
  if (!token) throw new Error('No se pudo obtener el permiso de push');
  const id = await sha(token);
  const plataforma = esIOS() ? 'iOS' : /Android/i.test(navigator.userAgent) ? 'Android' : /Mac/.test(navigator.platform) ? 'Mac' : /Win/.test(navigator.platform) ? 'Windows' : 'Otro';
  await interno.escribir(interno.F.setDoc(interno.F.doc(interno.db, 'avisos_tokens', id), {
    email: state.email, token, plataforma, prefs: prefsAvisos(), zona: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid', proyecto: firebaseConfig.projectId,
    ...interno.firma()
  }));
  store.set('avisosTokenId', id);
  return id;
}

// ---------- Avisos locales (app abierta o en segundo plano) ----------
const firmaEv = (e) => `${e.id}:${e.updatedAt?.seconds || e.updatedAt?.toMillis?.() || ''}`;
let conocidos = null;
function revisarCambios() {
  if (!prefsAvisos().cambios) return;
  const actuales = new Map(state.eventos.map((e) => [e.id, e]));
  if (!conocidos) { conocidos = new Map([...actuales].map(([id, e]) => [id, firmaEv(e)])); return; } // primera carga: no avisar de todo
  for (const [id, e] of actuales) {
    const antes = conocidos.get(id), ahora = firmaEv(e);
    if (antes === ahora || !e.updatedAt?.seconds) continue;
    conocidos.set(id, ahora);
    if (!e.updatedBy || e.updatedBy === state.email || e.fecha < todayISO()) continue;
    const banda = state.grupos[e.grupoId]?.nombre || '';
    mostrar({ titulo: antes ? `Hoja cambiada · ${banda}` : `Hoja nueva · ${banda}`, cuerpo: `${e.titulo || 'Evento'} — ${fmtFecha(e.fecha, { weekday: 'short', day: 'numeric', month: 'short' })}${e.ciudad ? ', ' + e.ciudad : ''}. Por ${e.updatedBy}.`, url: `#/evento/${id}`, tag: 'ev-' + id, clave: 'cambio-' + ahora });
  }
}
const manana = () => { const d = new Date(); d.setDate(d.getDate() + 1); return d.toISOString().slice(0, 10); };
export function horaClave(e) {
  const h = (e.horario || []).filter((x) => x.hora);
  const cita = h.find((x) => /citaci|llegada|carga|salida/i.test(x.actividad || '')) || h[0];
  const show = h.find((x) => /show|concierto|actuaci/i.test(x.actividad || ''));
  return [cita && `${cita.actividad} ${cita.hora}`, show && show !== cita && `show ${show.hora}`].filter(Boolean).join(' · ');
}
function revisarRecordatorios() {
  if (!prefsAvisos().recordatorios) return;
  const ahora = new Date(), hora = ahora.getHours(), hoy = todayISO();
  for (const e of state.eventos) {
    if (e.estado === 'cancelado' || ['libre'].includes(e.tipo)) continue;
    const det = [horaClave(e), e.venue?.nombre || e.ciudad].filter(Boolean).join(' · ');
    if (e.fecha === manana() && hora >= 20) mostrar({ titulo: `Mañana: ${e.titulo || 'evento'}`, cuerpo: det || 'Revisa la hoja de ruta.', url: `#/evento/${e.id}`, clave: `vispera-${e.id}-${e.fecha}` });
    if (e.fecha === hoy && hora >= 9) mostrar({ titulo: `Hoy: ${e.titulo || 'evento'}`, cuerpo: det || 'Revisa la hoja de ruta.', url: `#/evento/${e.id}`, clave: `hoy-${e.id}-${e.fecha}` });
  }
}
async function revisarPreproduccion() {
  if (!prefsAvisos().preproduccion) return;
  const hoy = todayISO(), lim = manana();
  const hasta = new Date(); hasta.setDate(hasta.getDate() + 45); const h45 = hasta.toISOString().slice(0, 10);
  const evs = state.eventos.filter((e) => gestiona(e) && e.fecha >= hoy && e.fecha <= h45 && e.avance && e.avance.hechos < e.avance.total).slice(0, 20);
  for (const e of evs) {
    try {
      const s = await interno.F.getDoc(interno.F.doc(interno.db, 'oficinas', e.oficinaId, 'grupos', e.grupoId, 'eventos', e.id, 'privado', 'produccion'));
      const items = (s.data()?.items || []).filter((i) => !i.hecho && i.fecha && i.fecha <= lim);
      if (!items.length) continue;
      const vencidas = items.filter((i) => i.fecha < hoy).length;
      mostrar({ titulo: `Preproducción · ${e.titulo || 'evento'}`, cuerpo: `${items.length} tarea(s) ${vencidas ? `(${vencidas} vencidas)` : 'para hoy o mañana'}: ${items.slice(0, 3).map((i) => i.texto).join(', ')}${items.length > 3 ? '…' : ''}`, url: `#/evento/${e.id}?tab=pre`, clave: `pre-${e.id}-${hoy}-${items.length}` });
    } catch { /* sin permiso o sin conexión */ }
  }
}
function revisarVehiculos() {
  if (!prefsAvisos().vehiculos) return;
  const hoy = new Date(todayISO() + 'T12:00:00');
  for (const [oid, vs] of Object.entries(state.vehiculos || {})) {
    if (!editaOfS(oid, 'recursos')) continue;
    for (const v of vs) for (const [k, n] of [['itv', 'ITV'], ['seguro', 'Seguro'], ['revision', 'Revisión']]) {
      if (!v[k]) continue;
      const d = Math.round((new Date(v[k] + 'T12:00:00') - hoy) / 864e5);
      const tramo = d < 0 ? 'caducado' : d <= 1 ? '1' : d <= 7 ? '7' : d <= 30 ? '30' : null;
      if (!tramo) continue;
      mostrar({ titulo: `${n} · ${v.nombre}`, cuerpo: d < 0 ? `Caducó el ${fmtFecha(v[k], { day: 'numeric', month: 'long' })}.` : d === 0 ? 'Caduca hoy.' : `Caduca en ${d} día(s), el ${fmtFecha(v[k], { day: 'numeric', month: 'long' })}.`, url: `#/recurso/vehiculos/${v.id}`, clave: `veh-${v.id}-${k}-${v[k]}-${tramo}` });
    }
  }
}
function revisarSolicitudes() {
  if (!prefsAvisos().solicitudes || !state.esSuper) return;
  for (const s of state.solicitudes || []) mostrar({ titulo: 'Solicitud de oficina', cuerpo: `${s.nombre || s.email} pide crear «${s.oficina}».`, url: '#/oficina', clave: 'sol-' + s.id + '-' + (s.creadaEn?.seconds || '') });
}
let ultimaRevision = 0;
export function revisar(forzar = false) {
  if (!avisosActivos() || !state.user) return;
  revisarCambios(); revisarSolicitudes();
  if (!forzar && Date.now() - ultimaRevision < 10 * 60 * 1000) return;
  ultimaRevision = Date.now();
  revisarRecordatorios(); revisarVehiculos(); revisarPreproduccion();
}
export function iniciarAvisos() {
  onChange(() => { if (state.listo) revisar(); });
  setInterval(() => { ultimaRevision = 0; revisar(); }, 15 * 60 * 1000);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { ultimaRevision = 0; revisar(); } });
  // Renueva el token de push de vez en cuando (los navegadores lo cambian)
  if (avisosActivos() && pushPosible() && Date.now() - store.get('avisosTokenFecha', 0) > 7 * 864e5) {
    navigator.serviceWorker?.ready.then(() => registrarPush()).then(() => store.set('avisosTokenFecha', Date.now())).catch(() => {});
  }
}
