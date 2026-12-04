// Página pública del presskit (presskit.html#TOKEN). No hay sesión: el enlace es la llave.
// Las reglas solo dejan leer ESE presskit y sus archivos mientras el enlace esté activo.
import { firebaseConfig } from './config.js';
import * as CONFIG from './config.js';
import { h, setHTML, $, safeUrl, telHref } from './util.js';
import { crearZip, nombresUnicos } from './zip.js';

const V = '10.14.1';
const DEMO = !!window.__SP_DEMO;
const fuente = (m) => (DEMO ? `./demo/firebase-${m}.js` : `https://www.gstatic.com/firebasejs/${V}/firebase-${m}.js`);
const main = $('#pm');
let temaGuardado = 'auto'; try { temaGuardado = JSON.parse(localStorage.getItem('mt.tema') || '"auto"'); } catch { /* */ }
const oscuro = temaGuardado === 'oscuro' || (temaGuardado !== 'claro' && matchMedia('(prefers-color-scheme: dark)').matches);
document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
try { if (window.top !== window.self && !DEMO) { document.documentElement.style.display = 'none'; window.top.location = location.href; } } catch { document.documentElement.style.display = 'none'; }

const token = location.hash.replace(/^#/, '').trim();
const aviso = (titulo, texto) => setHTML(main, h`<div class="pm-aviso"><h1>${titulo}</h1><p>${texto}</p></div>`);
const mb = (n) => (n >= 1048576 ? `${(n / 1048576).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
let F, db;

async function bajar(a) {
  const partes = await Promise.all(Array.from({ length: a.partes || 0 }, (_, i) => F.getDoc(F.doc(db, 'presskits', token, 'trozos', `${a.id}-${i}`)).then((s) => s.data()?.d || '')));
  const bin = atob(partes.join('')); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}
function guardar(nombre, blob) {
  const url = URL.createObjectURL(blob), a = document.createElement('a');
  a.href = url; a.download = nombre; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

async function iniciar() {
  if (!/^[A-Za-z0-9_-]{24,64}$/.test(token)) return aviso('Enlace no válido', 'Revisa que has abierto el enlace completo del correo.');
  const [{ initializeApp }, Fm] = await Promise.all([import(fuente('app')), import(fuente('firestore'))]);
  F = Fm;
  const app = initializeApp(firebaseConfig);
  if (!DEMO && CONFIG.APPCHECK_KEY) {
    try { const AC = await import(fuente('app-check')); AC.initializeAppCheck(app, { provider: new AC.ReCaptchaEnterpriseProvider(CONFIG.APPCHECK_KEY), isTokenAutoRefreshEnabled: false }); }
    catch (e) { console.warn('App Check no disponible', e); }
  }
  db = F.getFirestore(app);
  let pk;
  try { const s = await F.getDoc(F.doc(db, 'presskits', token)); if (!s.exists()) return aviso('Enlace no válido', 'Este presskit ya no existe. Pide el enlace nuevo a quien te lo mandó.'); pk = s.data(); }
  catch { return aviso('Enlace no disponible', 'Este presskit ya no está disponible. Pide el enlace nuevo a quien te lo mandó.'); }
  pintar(pk);
}

function pintar(pk) {
  if (/^#[0-9a-f]{3,8}$/i.test(pk.acento || '')) document.documentElement.style.setProperty('--pm-acento', pk.acento);
  document.title = `Presskit · ${pk.titulo || ''}`;
  const archivos = pk.archivos || [], fotos = archivos.filter((a) => a.foto), docs = archivos.filter((a) => !a.foto);
  const total = archivos.reduce((s, a) => s + (a.tam || 0), 0);
  const c = pk.contacto || {};
  const logo = /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(pk.logo || '') ? pk.logo : '';
  setHTML(main, h`
    <header class="pk-cab">${logo ? h`<img src="${logo}" alt="" class="pm-logo">` : ''}
      <div><p class="pm-eyebrow">Presskit</p><h1>${pk.titulo || 'Presskit'}</h1>${pk.subtitulo ? h`<p class="pk-sub">${pk.subtitulo}</p>` : ''}</div></header>
    ${archivos.length ? h`<div class="pk-todo"><button type="button" class="btn primary" id="pk-zip">Descargar todo (${mb(total)})</button><span class="mini muted" id="pk-estado" aria-live="polite"></span></div>` : ''}
    ${pk.bio ? h`<section class="pk-bloque"><h2>Biografía</h2><div class="pk-bio">${pk.bio}</div></section>` : ''}
    ${fotos.length ? h`<section class="pk-bloque"><h2>Fotos</h2><ul class="pk-galeria">${fotos.map((a) => h`<li>
      <button type="button" class="pk-foto" data-aid="${a.id}" aria-label="Descargar ${a.nombre}">${a.mini ? h`<img src="${a.mini}" alt="${a.nombre}" loading="lazy">` : h`<span>${a.nombre}</span>`}</button>
      <small>${a.nombre}<br><span class="muted">${a.ancho ? `${a.ancho} × ${a.alto} px · ` : ''}${mb(a.tam || 0)}</span></small></li>`)}</ul></section>` : ''}
    ${docs.length ? h`<section class="pk-bloque"><h2>Archivos</h2><ul class="pk-docs">${docs.map((a) => h`<li>
      <span class="pk-ext">${(a.nombre.split('.').pop() || '').slice(0, 4).toUpperCase()}</span><span class="pk-doc-txt">${a.nombre}<small class="muted">${mb(a.tam || 0)}</small></span>
      <button type="button" class="btn sm" data-aid="${a.id}">Descargar</button></li>`)}</ul></section>` : ''}
    ${(pk.enlaces || []).length ? h`<section class="pk-bloque"><h2>Enlaces</h2><ul class="pk-enlaces">${pk.enlaces.map((e) => h`<li><a href="${safeUrl(e.url)}" target="_blank" rel="noopener nofollow">${e.titulo || e.url}</a></li>`)}</ul></section>` : ''}
    ${c.nombre || c.email || c.telefono ? h`<section class="pk-bloque"><h2>Contacto</h2><p>${c.nombre ? h`<strong>${c.nombre}</strong><br>` : ''}
      ${c.email ? h`<a href="mailto:${c.email}">${c.email}</a><br>` : ''}${c.telefono ? h`<a href="${telHref(c.telefono)}">${c.telefono}</a>` : ''}</p></section>` : ''}
    <footer class="pm-pie">Presskit preparado con Stage Pilot.<br><span class="aviso-recaptcha">Protegido por reCAPTCHA: se aplican la <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Política de privacidad</a> y las <a href="https://policies.google.com/terms" target="_blank" rel="noopener">Condiciones</a> de Google.</span></footer>`);

  main.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-aid]'); if (!b || b.disabled) return;
    const a = archivos.find((x) => x.id === b.dataset.aid); if (!a) return;
    b.disabled = true; const txt = b.innerHTML;
    if (!b.classList.contains('pk-foto')) b.textContent = 'Bajando…';
    try { guardar(a.nombre, new Blob([await bajar(a)], { type: a.tipo || 'application/octet-stream' })); }
    catch { alert('No se pudo descargar. Prueba otra vez.'); }
    finally { b.disabled = false; if (!b.classList.contains('pk-foto')) b.innerHTML = txt; }
  });
  $('#pk-zip')?.addEventListener('click', async (e) => {
    const b = e.currentTarget, est = $('#pk-estado'); b.disabled = true;
    try {
      const nombres = nombresUnicos(archivos.map((a) => a.nombre)), lista = [];
      for (let i = 0; i < archivos.length; i++) { est.textContent = `Bajando ${i + 1} de ${archivos.length}…`; lista.push({ nombre: nombres[i], bytes: await bajar(archivos[i]) }); }
      guardar(`Presskit ${(pk.titulo || '').replace(/[\\/:*?"<>|]+/g, ' ').trim() || 'Stage Pilot'}.zip`, crearZip(lista));
      est.textContent = 'Listo.';
    } catch { est.textContent = 'No se pudo descargar todo. Prueba otra vez o baja los archivos uno a uno.'; }
    finally { b.disabled = false; }
  });
}

iniciar();
