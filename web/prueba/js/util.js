// Utilidades comunes: plantillas HTML seguras (anti-XSS), fechas, avisos y diálogos.

// ---------- Plantillas seguras ----------
// h`...` escapa TODO lo que se interpola, salvo lo marcado con raw() o devuelto por otro h``.
class Raw { constructor(s) { this.s = s; } toString() { return this.s; } }
export const raw = (s) => new Raw(String(s ?? ''));

export function esc(v) {
  return String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}
function renderVal(v) {
  if (v instanceof Raw) return v.s;
  if (Array.isArray(v)) return v.map(renderVal).join('');
  if (v === false || v === null || v === undefined) return '';
  return esc(v);
}
export function h(strings, ...vals) {
  let out = strings[0];
  vals.forEach((v, i) => { out += renderVal(v) + strings[i + 1]; });
  return new Raw(out);
}
export function setHTML(el, content) { el.innerHTML = renderVal(content); }

export const ir = (ruta) => { location.hash = '#' + ruta; };

export const $ = (s, r = document) => r.querySelector(s);
export const $$ = (s, r = document) => [...r.querySelectorAll(s)];

// Solo permitimos enlaces http(s), tel: y mailto: (evita javascript: en enlaces guardados)
export function safeUrl(u) {
  const s = String(u || '').trim();
  if (/^(https?:|tel:|mailto:)/i.test(s)) return s;
  if (/^www\./i.test(s)) return 'https://' + s;
  return '';
}
export const telHref = (t) => 'tel:' + String(t || '').replace(/[^\d+]/g, '');

// ---------- Fechas (se guardan como 'AAAA-MM-DD' para evitar líos de zona horaria) ----------
export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}
function parseISO(iso) { return new Date(String(iso) + 'T12:00:00'); }
export function fmtFecha(iso, opts = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }) {
  if (!iso) return '';
  const d = parseISO(iso);
  if (isNaN(d)) return iso;
  return new Intl.DateTimeFormat('es-ES', opts).format(d);
}
export function fmtMes(iso) {
  const s = fmtFecha(iso, { month: 'long', year: 'numeric' });
  return s.charAt(0).toUpperCase() + s.slice(1);
}
export function diaSemana(iso) { return fmtFecha(iso, { weekday: 'short' }); }
export function diaNum(iso) { return fmtFecha(iso, { day: 'numeric' }); }
export function mesCorto(iso) { return fmtFecha(iso, { month: 'short' }); }
export function estadoTemporal(iso) {
  const t = todayISO();
  if (!iso) return 'proximo';
  return iso < t ? 'pasado' : iso === t ? 'hoy' : 'proximo';
}
export function fmtDuracion(seg) {
  const m = Math.round(seg / 60);
  const hh = Math.floor(m / 60), mm = m % 60;
  return hh ? `${hh} h ${String(mm).padStart(2, '0')} min` : `${mm} min`;
}
export const fmtEuro = (n) => new Intl.NumberFormat('es-ES', { style: 'currency', currency: 'EUR' }).format(Number(n) || 0);
export const fmtNum = (n, d = 0) => new Intl.NumberFormat('es-ES', { maximumFractionDigits: d }).format(Number(n) || 0);

// ---------- Varios ----------
export function debounce(fn, ms) {
  let t; return (...a) => { clearTimeout(t); t = setTimeout(() => fn(...a), ms); };
}
// Color de texto legible sobre un color de fondo (para las cintas de banda)
export function tintaSobre(hex) {
  const m = String(hex || '').replace('#', '').match(/^([0-9a-f]{2})([0-9a-f]{2})([0-9a-f]{2})$/i);
  if (!m) return '#ffffff';
  const [r, g, b] = m.slice(1).map((x) => parseInt(x, 16) / 255).map((c) => (c <= 0.03928 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.42 ? '#24282D' : '#ffffff';
}
export function uid() { return Math.random().toString(36).slice(2, 10); }
export function normaliza(s) { return String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, ''); }

export const store = {
  get(k, def) { try { const v = localStorage.getItem('mt.' + k); return v === null ? def : JSON.parse(v); } catch { return def; } },
  set(k, v) { try { localStorage.setItem('mt.' + k, JSON.stringify(v)); } catch { /* modo privado */ } }
};

// ---------- Avisos ----------
// Aviso que se enseña justo después del siguiente «guardado» correcto (p. ej. qué bloques quedan incompletos)
let avisoPendiente = null;
export function avisarTrasGuardar(texto) { avisoPendiente = texto ? { texto, hasta: Date.now() + 8000 } : null; }
export function toast(msg, tipo = 'ok', ms = 3200) {
  if (tipo === 'error') avisoPendiente = null;
  if (tipo === 'ok' && avisoPendiente) {
    const a = avisoPendiente; avisoPendiente = null;
    if (Date.now() < a.hasta) setTimeout(() => toast(a.texto, 'aviso', 6000), 150);
  }
  const box = $('#toasts');
  while (box.children.length >= 3) box.firstElementChild.remove(); // máximo 3 avisos a la vez
  const el = document.createElement('div');
  el.className = 'toast ' + tipo;
  el.textContent = msg;
  box.appendChild(el);
  setTimeout(() => el.classList.add('out'), ms);
  setTimeout(() => el.remove(), ms + 500);
}

// ---------- Diálogo modal (compatible con todos los navegadores) ----------
export function modal({ titulo, cuerpo, botones = [{ txt: 'Cerrar', val: null }] }) {
  return new Promise((resolve) => {
    const wrap = document.createElement('div');
    wrap.className = 'modal-wrap';
    setHTML(wrap, h`<div class="modal" role="dialog" aria-modal="true">
      <h3>${titulo}</h3><div class="modal-body">${cuerpo}</div>
      <div class="modal-actions">${botones.map((b, i) => h`<button type="button" class="btn ${b.cls || (i === botones.length - 1 ? 'primary' : 'ghost')}" data-i="${i}">${b.txt}</button>`)}</div>
    </div>`);
    const close = (v) => { wrap.remove(); resolve(v); };
    wrap.addEventListener('click', (e) => {
      if (e.target === wrap) return close(null);
      const b = e.target.closest('[data-i]');
      if (!b) return;
      const def = botones[+b.dataset.i];
      close(typeof def.val === 'function' ? def.val(wrap) : def.val);
    });
    document.body.appendChild(wrap);
    const first = wrap.querySelector('input,select,textarea');
    if (first) setTimeout(() => first.focus(), 50);
  });
}
export const confirmar = (titulo, texto, txtOk = 'Aceptar', cls = 'primary') =>
  modal({ titulo, cuerpo: h`<p>${texto}</p>`, botones: [{ txt: 'Cancelar', val: false }, { txt: txtOk, val: true, cls }] });

// Compartir texto: menú nativo (móvil/Mac/Windows) o copiar al portapapeles
export async function compartirTexto(titulo, texto) {
  if (navigator.share) {
    try { await navigator.share({ title: titulo, text: texto }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  try { await navigator.clipboard.writeText(texto); toast('Copiado al portapapeles'); }
  catch { window.open('https://wa.me/?text=' + encodeURIComponent(texto), '_blank', 'noopener'); }
}

// Descargar / compartir un archivo (p. ej. .ics)
export async function compartirArchivo(nombre, contenido, mime) {
  const blob = new Blob([contenido], { type: mime });
  try {
    const file = new File([blob], nombre, { type: mime });
    if (navigator.canShare && navigator.canShare({ files: [file] })) { await navigator.share({ files: [file], title: nombre }); return; }
  } catch (e) { if (e.name === 'AbortError') return; }
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url; a.download = nombre; document.body.appendChild(a); a.click(); a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 4000);
}
