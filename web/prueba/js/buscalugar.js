// Buscador de direcciones y lugares para toda la app.
// Cualquier campo con data-lugar="direccion" | "ciudad" | "sitio" sugiere sitios reales mientras se escribe
// y, al elegir uno o al salir del campo, confirma que existe («✓ nombre completo») o avisa si no lo encuentra.
// Opcional: data-lugar-rellena='{"direccion":"venue.direccion","ciudad":"ciudad","lat":"venue.lat","lng":"venue.lng"}'
// rellena otros campos del mismo formulario al elegir (dirección y ciudad solo si están vacíos; coordenadas siempre).
import { buscarLugares, geocodificar } from './geo.js';

const SEL = 'input[data-lugar], textarea[data-lugar]';
let caja = null, activo = null, res = [], marcado = -1, tempo = 0, pedido = 0;

function confirmacion(input) {
  let c = input.nextElementSibling;
  if (!c || !c.classList?.contains('lugar-ok')) { c = document.createElement('small'); c.className = 'lugar-ok'; c.setAttribute('aria-live', 'polite'); input.after(c); }
  return c;
}
function marcar(input, clase, texto) { const c = confirmacion(input); c.className = 'lugar-ok ' + clase; c.textContent = texto; input.dataset.lugarEstado = clase; }

function texto(r, modo) {
  if (modo === 'ciudad') return r.ciudad || r.corto || r.nombre;
  if (modo === 'sitio') return r.sitio || r.corto || r.nombre;
  if (modo === 'lugar') return r.corto || r.nombre;
  const dir = [r.calle, [r.cp, r.ciudad].filter(Boolean).join(' ')].filter(Boolean).join(', ');
  return (r.sitio && !r.calle ? [r.sitio, dir].filter(Boolean).join(', ') : dir) || r.nombre;
}
function rellenar(input, r) {
  let mapa = {}; try { mapa = JSON.parse(input.dataset.lugarRellena || '{}'); } catch { /* sin relleno */ }
  const form = input.closest('form') || document;
  const campo = (n) => n && form.querySelector(`[name="${CSS.escape(n)}"]`);
  const poner = (n, v, siVacio) => { const el = campo(n); if (el && v != null && v !== '' && (!siVacio || !el.value.trim())) { el.value = v; el.dispatchEvent(new Event('input', { bubbles: true })); } };
  poner(mapa.direccion, texto(r, 'direccion'), true);
  poner(mapa.ciudad, r.ciudad, true);
  poner(mapa.lat, isFinite(r.lat) ? String(r.lat) : '', false);
  poner(mapa.lng, isFinite(r.lng) ? String(r.lng) : '', false);
}
function elegir(input, r) {
  input.value = texto(r, input.dataset.lugar);
  input.dataset.lugarValor = input.value;
  marcar(input, 'si', '✓ ' + r.nombre);
  rellenar(input, r);
  input.dispatchEvent(new Event('input', { bubbles: true }));
  cerrar();
}
function cerrar() { if (caja) caja.hidden = true; res = []; marcado = -1; }
function colocar() {
  if (!caja || !activo || caja.hidden) return;
  const b = activo.getBoundingClientRect();
  Object.assign(caja.style, { left: Math.max(4, b.left) + 'px', top: b.bottom + 2 + 'px', width: Math.max(220, b.width) + 'px' });
}
function pintar() {
  if (!caja) { caja = document.createElement('div'); caja.className = 'lugar-sug'; caja.setAttribute('role', 'listbox'); document.body.appendChild(caja);
    // pointerdown con preventDefault: el campo no pierde el foco y se elige la sugerencia tocada
    caja.addEventListener('pointerdown', (e) => e.preventDefault()); caja.addEventListener('mousedown', (e) => e.preventDefault());
    caja.addEventListener('click', (e) => { const b = e.target.closest('[data-i]'); if (b && activo) elegir(activo, res[+b.dataset.i]); });
  }
  caja.replaceChildren(...(res.length ? res.map((r, i) => {
    const b = document.createElement('button'); b.type = 'button'; b.dataset.i = i; b.setAttribute('role', 'option'); if (i === marcado) b.classList.add('on');
    const t = document.createElement('strong'); t.textContent = r.corto || r.nombre; const s = document.createElement('span'); s.textContent = r.nombre;
    b.append(t, s); return b;
  }) : [Object.assign(document.createElement('p'), { textContent: 'Sin resultados. Prueba con la ciudad o la provincia.' })]));
  caja.hidden = false; colocar();
}
async function sugerir(input) {
  const q = input.value.trim(), n = ++pedido;
  if (q.length < 3) return cerrar();
  try { const r = await buscarLugares(q); if (n !== pedido || activo !== input || input.value.trim() !== q) return; res = r; marcado = -1; pintar(); }
  catch (e) { if (e.name !== 'AbortError') cerrar(); }
}
async function comprobar(input) {
  const q = input.value.trim();
  if (!q) { const c = input.nextElementSibling; if (c?.classList?.contains('lugar-ok')) c.textContent = ''; return; }
  if (input.dataset.lugarValor === q) return; // ya confirmado al elegir
  if (q.length < 3) return marcar(input, 'no', '⚠ Escribe un poco más para poder comprobarlo');
  marcar(input, 'buscando', 'Comprobando…');
  try {
    const r = (await geocodificar(q, 1))[0] || (await buscarLugares(q, 1).catch(() => []))[0];
    if (input.value.trim() !== q) return;
    if (r) { input.dataset.lugarValor = q; marcar(input, 'si', '✓ ' + r.nombre); rellenar(input, r); }
    else marcar(input, 'no', `⚠ No encuentro «${q}». Revisa el nombre o añade la ciudad o la provincia.`);
  } catch (e) { marcar(input, 'no', '⚠ No se pudo comprobar ahora (sin conexión). Se puede guardar igualmente.'); }
}

document.addEventListener('input', (e) => {
  const t = e.target; if (!t.matches?.(SEL) || !e.isTrusted) return;
  activo = t; delete t.dataset.lugarValor;
  const c = t.nextElementSibling; if (c?.classList?.contains('lugar-ok')) { c.textContent = ''; c.className = 'lugar-ok'; }
  clearTimeout(tempo); tempo = setTimeout(() => sugerir(t), 450);
});
document.addEventListener('focusin', (e) => { if (e.target.matches?.(SEL)) { activo = e.target; e.target.setAttribute('autocomplete', 'off'); } });
document.addEventListener('focusout', (e) => {
  const t = e.target; if (!t.matches?.(SEL)) return;
  clearTimeout(tempo); setTimeout(() => { if (document.activeElement !== t) { cerrar(); comprobar(t); } }, 120);
});
document.addEventListener('keydown', (e) => {
  if (!activo || e.target !== activo || !caja || caja.hidden || !res.length) return;
  if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); marcado = (marcado + (e.key === 'ArrowDown' ? 1 : -1) + res.length) % res.length; pintar(); }
  else if (e.key === 'Enter' && marcado >= 0) { e.preventDefault(); elegir(activo, res[marcado]); }
  else if (e.key === 'Escape') cerrar();
});
window.addEventListener('scroll', colocar, true); window.addEventListener('resize', colocar);
window.addEventListener('hashchange', cerrar);
