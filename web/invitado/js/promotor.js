// Página pública del formulario del promotor (formulario.html#TOKEN).
// No hay sesión: el enlace (id aleatorio de 32 caracteres) es la llave. Las reglas solo le dejan leer ese formulario
// y escribir su respuesta mientras no caduque ni esté revisado. Lo que escribe NO toca la hoja de ruta:
// la oficina lo revisa y decide qué aplicar.
import { firebaseConfig } from './config.js';
import * as CONFIG from './config.js';
import { h, setHTML, $, $$ } from './util.js';
import { CAMPO, textoValor, vacio, limpiarValor, MAX_TXT } from './formcampos.js';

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
const segs = (t) => (t?.seconds ? t.seconds * 1000 : t?.toDate ? +t.toDate() : 0);
const fechaLarga = (f) => { const d = new Date(f + 'T12:00:00'); return isNaN(d) ? f : d.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }); };

async function iniciar() {
  if (!/^[A-Za-z0-9_-]{24,64}$/.test(token)) return aviso('Enlace no válido', 'Revisa que has abierto el enlace completo del correo.');
  const [{ initializeApp }, F] = await Promise.all([import(fuente('app')), import(fuente('firestore'))]);
  const app = initializeApp(firebaseConfig);
  if (!DEMO && CONFIG.APPCHECK_KEY) {
    try { const AC = await import(fuente('app-check')); AC.initializeAppCheck(app, { provider: new AC.ReCaptchaEnterpriseProvider(CONFIG.APPCHECK_KEY), isTokenAutoRefreshEnabled: false }); }
    catch (e) { console.warn('App Check no disponible', e); }
  }
  const db = F.getFirestore(app);
  const ref = F.doc(db, 'formularios', token);
  let f;
  try { const s = await F.getDoc(ref); if (!s.exists()) return aviso('Enlace no válido', 'Este enlace ya no existe. Pide uno nuevo a quien te lo mandó.'); f = s.data(); }
  catch { return aviso('Enlace caducado', 'Este enlace ya no está disponible. Pide uno nuevo a quien te lo mandó.'); }
  const cerrado = f.estado === 'revisado' || (segs(f.caduca) && segs(f.caduca) < Date.now());
  pintar(f, cerrado, async (respuesta) => {
    await F.updateDoc(ref, { respuesta, respondidoAt: F.serverTimestamp(), estado: 'respondido' });
  });
}

function pintar(f, cerrado, guardar) {
  const m = f.marca || {}, ev = f.evento || {}, prev = f.respuesta || {};
  const borrador = (() => { try { return JSON.parse(localStorage.getItem('sp.form.' + token) || 'null'); } catch { return null; } })();
  const r = borrador || prev;
  const campos = (f.campos || []).filter((c) => CAMPO[c.k]);
  const grupos = [...new Set(campos.map((c) => CAMPO[c.k].g))];
  if (/^#[0-9a-f]{3,8}$/i.test(m.acento || '')) document.documentElement.style.setProperty('--pm-acento', m.acento);
  const valorDe = (c) => (r.campos && c.k in r.campos ? r.campos[c.k] : c.valor);
  const entrada = (c) => {
    const d = CAMPO[c.k], v = valorDe(c), id = 'c-' + c.k.replace(/\./g, '-'), dis = cerrado ? 'disabled' : '';
    if (d.t === 'lista') {
      const filas = (Array.isArray(v) && v.length ? v : [{}]);
      return h`<div class="pm-lista" data-k="${c.k}"><div class="pm-filas">${filas.map((fi) => filaLista(d, fi, cerrado))}</div>
        ${cerrado ? '' : h`<button type="button" class="btn sm ghost pm-mas" data-k="${c.k}">+ Añadir fila</button>`}</div>`;
    }
    if (d.t === 'area') return h`<textarea id="${id}" data-k="${c.k}" rows="3" maxlength="${MAX_TXT}" ${dis}>${v || ''}</textarea>`;
    if (d.t === 'sino') return h`<select id="${id}" data-k="${c.k}" ${dis}><option value="">—</option><option value="si" ${v === 'si' ? 'selected' : ''}>Sí</option><option value="no" ${v === 'no' ? 'selected' : ''}>No</option></select>`;
    return h`<input id="${id}" data-k="${c.k}" type="${d.t === 'hora' ? 'time' : 'text'}" ${d.t === 'num' ? 'inputmode="decimal"' : ''} maxlength="${MAX_TXT}" value="${v ?? ''}" ${dis}>`;
  };
  setHTML(main, h`
    <header class="pm-cab">${m.logo ? h`<img src="${m.logo}" alt="" class="pm-logo">` : ''}<div><strong>${m.nombre || 'Producción'}</strong>${m.contacto ? h`<small>${m.contacto}</small>` : ''}</div></header>
    <section class="pm-evento"><div class="pm-eyebrow">Datos para la hoja de ruta</div><h1>${ev.banda || ''}</h1>
      <p class="pm-fecha">${fechaLarga(ev.fecha)}${ev.ciudad ? ' · ' + ev.ciudad : ''}${ev.recinto ? ' · ' + ev.recinto : ''}</p></section>
    ${cerrado ? h`<div class="pm-cerrado">${f.estado === 'revisado' ? 'Ya hemos recibido y revisado estos datos. ¡Gracias! Si necesitas cambiar algo, contesta al correo.' : 'Este enlace ha caducado. Si necesitas cambiar algo, contesta al correo.'}</div>`
      : f.estado === 'respondido' ? h`<div class="pm-ok">Ya nos enviaste tus datos. Puedes cambiarlos y volver a enviarlos hasta que los revisemos.</div>` : ''}
    ${f.intro ? h`<p class="pm-intro">${f.intro}</p>` : ''}
    <form id="pm-form" class="form pm-form" novalidate>
      ${grupos.map((g) => h`<fieldset data-sin-estado><legend>${g}</legend><div class="pm-campos">
        ${campos.filter((c) => CAMPO[c.k].g === g).map((c) => c.modo === 'ver'
          ? h`<div class="pm-ver ${CAMPO[c.k].t === 'lista' || CAMPO[c.k].t === 'area' ? 'full' : ''}"><span>${CAMPO[c.k].l}</span><div class="pre">${textoValor(CAMPO[c.k], c.valor) || '—'}</div></div>`
          : h`<label class="campo ${CAMPO[c.k].t === 'lista' || CAMPO[c.k].t === 'area' ? 'full' : ''}"><span>${CAMPO[c.k].l}</span>${entrada(c)}</label>`)}</div></fieldset>`)}
      ${(f.pre || []).length ? h`<fieldset data-sin-estado><legend>Preguntas</legend><div class="pm-preguntas">
        ${f.pre.map((t, i) => { const x = r.pre?.[i] || {}; return h`<div class="pm-pre" data-pre="${i}"><span>${t}</span>
          <div class="segmentado pm-sino" role="radiogroup" aria-label="${t}"><label class="${x.r === 'si' ? 'on' : ''}"><input type="radio" name="pre-${i}" value="si" ${x.r === 'si' ? 'checked' : ''} ${cerrado ? 'disabled' : ''}>Sí</label><label class="${x.r === 'no' ? 'on' : ''}"><input type="radio" name="pre-${i}" value="no" ${x.r === 'no' ? 'checked' : ''} ${cerrado ? 'disabled' : ''}>No</label></div>
          <input class="pm-nota" maxlength="${MAX_TXT}" placeholder="Comentario (opcional)" aria-label="Comentario sobre ${t}" value="${x.nota || ''}" ${cerrado ? 'disabled' : ''}></div>`; })}</div></fieldset>` : ''}
      ${(f.preguntas || []).length ? h`<fieldset data-sin-estado><legend>${(f.pre || []).length ? 'Más preguntas' : 'Preguntas'}</legend><div class="pm-campos">
        ${f.preguntas.map((t, i) => h`<label class="campo full"><span>${t}</span><textarea data-preg="${i}" rows="2" maxlength="${MAX_TXT}" ${cerrado ? 'disabled' : ''}>${r.preguntas?.[i] || ''}</textarea></label>`)}</div></fieldset>` : ''}
      <fieldset data-sin-estado><legend>Para terminar</legend><div class="pm-campos">
        <label class="campo"><span>Tu nombre</span><input id="pm-nombre" maxlength="120" value="${r.nombre || ''}" autocomplete="name" ${cerrado ? 'disabled' : ''}></label>
        <label class="campo full"><span>Algo más que debamos saber</span><textarea id="pm-comentario" rows="3" maxlength="${MAX_TXT}" ${cerrado ? 'disabled' : ''}>${r.comentario || ''}</textarea></label></div></fieldset>
      ${cerrado ? '' : h`<div class="pm-enviar"><button type="submit" class="btn primary">${f.estado === 'respondido' ? 'Volver a enviar' : 'Enviar datos'}</button>
        <small class="muted">No hace falta rellenarlo todo. Se guarda en este dispositivo mientras escribes.</small></div>`}
    </form>
    <footer class="pm-pie">Formulario enviado con Stage Pilot · solo se comparte con ${m.nombre || 'la oficina'} · <a href="privacidad.html" target="_blank" rel="noopener">Privacidad</a><br><span class="aviso-recaptcha">Protegido por reCAPTCHA: se aplican la <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Política de privacidad</a> y las <a href="https://policies.google.com/terms" target="_blank" rel="noopener">Condiciones</a> de Google.</span></footer>`);
  if (cerrado) return;
  const form = $('#pm-form');
  const recoger = () => {
    const out = { nombre: $('#pm-nombre').value.trim().slice(0, 120), comentario: $('#pm-comentario').value.trim().slice(0, MAX_TXT), campos: {}, pre: {}, preguntas: {} };
    campos.filter((c) => c.modo === 'pedir').forEach((c) => {
      const d = CAMPO[c.k];
      if (d.t === 'lista') out.campos[c.k] = limpiarValor(d, $$(`.pm-lista[data-k="${c.k}"] .pm-fila`, form).map((fila) => Object.fromEntries($$('input', fila).map((i) => [i.dataset.col, i.value]))));
      else { const el = form.querySelector(`[data-k="${c.k}"]`); if (el) out.campos[c.k] = limpiarValor(d, el.value); }
    });
    $$('[data-pre]', form).forEach((b) => { const i = b.dataset.pre; const rr = b.querySelector('input[type=radio]:checked')?.value || ''; const nota = b.querySelector('.pm-nota').value.trim().slice(0, MAX_TXT); if (rr || nota) out.pre[i] = { r: rr, nota }; });
    $$('[data-preg]', form).forEach((t) => { const v = t.value.trim().slice(0, MAX_TXT); if (v) out.preguntas[t.dataset.preg] = v; });
    return out;
  };
  const guardarBorrador = () => { try { localStorage.setItem('sp.form.' + token, JSON.stringify(recoger())); } catch { /* sin espacio */ } };
  form.addEventListener('input', guardarBorrador);
  form.addEventListener('change', (e) => { const rr = e.target.closest('.pm-sino input'); if (rr) $$('label', rr.closest('.pm-sino')).forEach((l) => l.classList.toggle('on', l.contains(rr))); guardarBorrador(); });
  form.addEventListener('click', (e) => {
    const mas = e.target.closest('.pm-mas');
    if (mas) { const d = CAMPO[mas.dataset.k]; const cont = mas.closest('.pm-lista').querySelector('.pm-filas'); if (cont.children.length < 40) { cont.insertAdjacentHTML('beforeend', String(filaLista(d, {}, false))); cont.lastElementChild.querySelector('input')?.focus(); } }
    const q = e.target.closest('.pm-quitar'); if (q) { const fila = q.closest('.pm-fila'); if (fila.parentElement.children.length > 1) fila.remove(); else $$('input', fila).forEach((i) => { i.value = ''; }); guardarBorrador(); }
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const b = form.querySelector('[type=submit]'); b.disabled = true; b.textContent = 'Enviando…';
    try {
      await guardar(recoger());
      try { localStorage.removeItem('sp.form.' + token); } catch { /* */ }
      setHTML(main, h`<div class="pm-aviso pm-gracias"><div class="pm-check">✓</div><h1>¡Recibido, gracias!</h1><p>${m.nombre || 'La oficina'} revisará tus datos. Puedes volver a este enlace si necesitas cambiar algo mientras no lo hayamos revisado.</p>
        <p><a class="btn" href="${location.href}" id="pm-volver">Ver o cambiar mis datos</a></p></div>`);
      $('#pm-volver').onclick = (ev2) => { ev2.preventDefault(); location.reload(); };
    } catch (er) {
      b.disabled = false; b.textContent = 'Enviar datos';
      alertaError(er.code === 'permission-denied' ? 'El enlace ya no admite cambios (ha caducado o ya está revisado).' : 'No se ha podido enviar. Revisa la conexión y vuelve a intentarlo.');
    }
  };
}
function filaLista(d, fi, cerrado) {
  return h`<div class="pm-fila">${(d.cols || []).map(([k, l, t]) => h`<input data-col="${k}" type="${t === 'hora' ? 'time' : 'text'}" placeholder="${l}" aria-label="${l}" maxlength="300" value="${fi?.[k] || ''}" ${cerrado ? 'disabled' : ''}>`)}
    ${cerrado ? '' : h`<button type="button" class="ico-btn pm-quitar" aria-label="Quitar fila">✕</button>`}</div>`;
}
function alertaError(txt) {
  let el = $('.pm-error'); if (!el) { el = document.createElement('p'); el.className = 'pm-error'; el.setAttribute('role', 'alert'); $('.pm-enviar')?.prepend(el); }
  el.textContent = txt;
}
iniciar().catch(() => aviso('No se ha podido abrir', 'Revisa la conexión y vuelve a cargar la página.'));
