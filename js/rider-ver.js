// Página pública del rider para el técnico de la sala (rider.html#TOKEN). Sin sesión: el enlace es la llave.
// Se ve como la app, con el nombre, el logo y los colores de la oficina, y solo para leer.
// Las reglas solo dejan leer ESA copia y sus planos mientras el enlace esté activo (firestore.rules → riders_publicos).
import { firebaseConfig } from './config.js';
import * as CONFIG from './config.js';
import { h, setHTML, $ } from './util.js';
import { variables, cssColores, imgSrc, resolver } from './marca.js';
import { cuerpoRider, riderImpreso, TIPOS_ADJUNTO } from './rider-cuerpo.js';
import { marcaImpresion, lanzarImpresion, nombrePdf } from './impresion.js';
import { sinPieNativo, paginar } from './paginar.js';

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
let F, db;

async function leerAdjunto(a) {
  let d = '';
  for (let i = 0; i < (a.partes || 0); i++) { const s = await F.getDoc(F.doc(db, 'riders_publicos', token, 'trozos', `${a.id}-${i}`)); d += s.data()?.d || ''; }
  if (!/^data:(image\/(png|jpeg|webp|gif)|application\/pdf);base64,/.test(d)) throw new Error('No se pudo abrir este plano');
  return d;
}
function abrirDataURL(d, nombre) {
  const [cab, b64] = d.split(','); const bin = atob(b64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: cab.slice(5, cab.indexOf(';')) }));
  const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.download = nombre || 'plano'; document.body.append(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60000);
}

async function iniciar() {
  if (!/^[A-Za-z0-9_-]{24,64}$/.test(token)) return aviso('Enlace no válido', 'Revisa que has abierto el enlace completo que te mandaron.');
  const [{ initializeApp }, Fm] = await Promise.all([import(fuente('app')), import(fuente('firestore'))]);
  F = Fm;
  const app = initializeApp(firebaseConfig);
  if (!DEMO && CONFIG.APPCHECK_KEY) {
    try { const AC = await import(fuente('app-check')); AC.initializeAppCheck(app, { provider: new AC.ReCaptchaEnterpriseProvider(CONFIG.APPCHECK_KEY), isTokenAutoRefreshEnabled: false }); }
    catch (e) { console.warn('App Check no disponible', e); }
  }
  db = F.getFirestore(app);
  let d;
  try { const s = await F.getDoc(F.doc(db, 'riders_publicos', token)); if (!s.exists()) return aviso('Enlace no válido', 'Este rider ya no existe. Pide el enlace nuevo a quien te lo mandó.'); d = s.data(); }
  catch { return aviso('Enlace no disponible', 'Este rider ya no está disponible. Pide el enlace nuevo a quien te lo mandó.'); }
  pintar(d);
}

// Bloques desplegables, como en la app (v3.37): salen plegados y se abren tocando el título. Al imprimir sale todo.
function plegables(raiz) {
  if (!raiz) return;
  raiz.querySelectorAll('.caja > h2:first-child').forEach((tit) => {
    const bl = tit.parentElement;
    bl.dataset.plegable = '1'; bl.classList.add('plegado');
    tit.classList.add('bloque-tit'); tit.setAttribute('role', 'button'); tit.tabIndex = 0; tit.setAttribute('aria-expanded', 'false');
  });
  const alternar = (tit) => { const bl = tit.parentElement; const abrir = bl.classList.contains('plegado'); bl.classList.toggle('plegado', !abrir); tit.setAttribute('aria-expanded', String(abrir)); };
  raiz.addEventListener('click', (e) => { const t = e.target.closest('.bloque-tit'); if (t && raiz.contains(t)) alternar(t); });
  raiz.addEventListener('keydown', (e) => { const t = e.target.closest?.('.bloque-tit'); if (t && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); alternar(t); } });
}

function pintar(d) {
  const of = d.oficina || {}, banda = d.banda || {}, r = d.rider || {};
  // Imagen de la oficina: colores, título de la pestaña y barra del móvil
  const marca = of.marca || {};
  Object.entries(variables(marca)).forEach(([k, v]) => document.documentElement.style.setProperty(k, v));
  document.documentElement.classList.toggle('titulos-sobrios', resolver(marca).titulos === 'sobria');
  const st = document.createElement('style'); st.textContent = cssColores(marca); document.head.appendChild(st);
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', resolver(marca).cab);
  document.title = `${r.nombre || 'Rider'} · ${of.nombre || banda.nombre || ''}`;
  const logoOf = imgSrc(of.logo || ''), logoBanda = imgSrc(banda.logo || '');
  if (logoOf) document.querySelectorAll('link[rel="icon"]').forEach((l) => { l.href = logoOf; l.removeAttribute('type'); });
  setHTML($('#tec-cab'), h`<header class="cab tec-barra">
      <span class="logo ${logoOf ? 'con-img' : ''}">${logoOf ? h`<img src="${logoOf}" alt="">` : h`<span class="tec-ini">${(of.nombre || '?').trim().slice(0, 2).toUpperCase()}</span>`}</span>
      <div class="cab-txt"><strong class="${(of.nombre || '').length > 16 ? 'largo' : ''}">${of.nombre || banda.nombre || 'Rider'}</strong><div id="cab-sub"><small>Rider técnico · solo lectura</small></div></div>
    </header>`);
  setHTML(main, h`<div class="ficha rider">
    <header class="ficha-cab">${logoBanda ? h`<img class="rider-logo" src="${logoBanda}" alt="">` : ''}<div><h1>${r.nombre || 'Rider'}</h1><p class="sub">${[banda.nombre, r.version].filter(Boolean).join(' · ')}</p></div></header>
    <div class="acciones no-print"><button class="btn" type="button" id="tec-imprimir">Imprimir / PDF</button></div>
    <div class="rider-cuerpo tec-cuerpo">${cuerpoRider(r, banda)}</div>
    <footer class="pm-pie">${of.nombre ? h`${of.nombre}${of.contacto ? ' · ' + of.contacto : ''}<br>` : ''}<span class="muted">con Stage Pilot</span><br><span class="aviso-recaptcha">Protegido por reCAPTCHA: se aplican la <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Política de privacidad</a> y las <a href="https://policies.google.com/terms" target="_blank" rel="noopener">Condiciones</a> de Google.</span></footer>
  </div>`);
  // PDF: la MISMA plantilla que en la app (riderImpreso), ya preparada para el botón y para «Imprimir» del navegador
  const mh = marcaImpresion({ marca, nombre: of.nombre || '', contacto: of.contacto || '', logoOf, logoBanda });
  setHTML($('#print'), riderImpreso(r, banda, mh));
  $('#tec-imprimir').onclick = () => lanzarImpresion(nombrePdf('Rider', banda.nombre));
  plegables(main.querySelector('.tec-cuerpo'));
  // Planos: las imágenes se pintan dentro (en pantalla y en el PDF); «Ver a tamaño completo» o «Abrir PDF» los abre
  // Si el técnico imprime con el menú del navegador (Safari, Firefox), las hojas ya van numeradas
  const cargas = [];
  for (const a of (r.adjuntos || []).filter((x) => /^image\//.test(x.mime))) {
    const cajas = [main, $('#print')].map((raiz) => raiz.querySelector(`[data-adj-img="${a.id}"]`)).filter(Boolean); if (!cajas.length) continue;
    cargas.push(leerAdjunto(a).then((u) => cajas.forEach((box) => setHTML(box, h`<img src="${u}" alt="${TIPOS_ADJUNTO[a.tipo] || a.nombre}" class="adj-img">`)), (e) => cajas.forEach((box) => setHTML(box, h`<p class="muted">${e.message}</p>`))));
  }
  if (sinPieNativo()) Promise.all(cargas).then(() => paginar($('#print'))).catch(() => {});
  main.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-adj-abrir]'); if (!b) return;
    const a = (r.adjuntos || []).find((x) => x.id === b.dataset.adjAbrir); if (!a) return;
    b.disabled = true;
    try { abrirDataURL(await leerAdjunto(a), a.nombre); } catch (er) { alert(er.message); } finally { b.disabled = false; }
  });
}

iniciar();
