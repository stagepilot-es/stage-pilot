// Ayudantes de formularios: campos, listas editables (añadir, subir, bajar, borrar) y lectura de datos.
import { h, $$, uid } from './util.js';
import { LISTAS } from './catalogos.js';

// Campo simple. name admite rutas tipo "venue.nombre"
export function campo(label, name, valor = '', { type = 'text', opts = null, full = false, rows = 3, ph = '', attrs = '', lugar = '', rellena = null } = {}) {
  let control;
  if (type === 'select') {
    control = h`<select name="${name}">${Object.entries(opts).map(([k, v]) => h`<option value="${k}" ${String(valor) === k ? 'selected' : ''}>${v}</option>`)}</select>`;
  } else if (type === 'textarea') {
    control = h`<textarea name="${name}" rows="${rows}" placeholder="${ph}">${valor}</textarea>`;
  } else {
    // lugar: buscador de direcciones (ver buscalugar.js); rellena: otros campos que se completan al elegir
    control = lugar
      ? h`<input name="${name}" type="text" value="${valor}" placeholder="${ph}" autocomplete="off" data-lugar="${lugar}" data-lugar-rellena="${JSON.stringify(rellena || {})}">`
      : h`<input name="${name}" type="${type}" value="${valor}" placeholder="${ph}" ${type === 'number' ? 'inputmode=decimal step=any' : ''} ${type === 'tel' ? 'inputmode=tel' : ''} autocomplete="off">`;
  }
  return h`<label class="campo ${full ? 'full' : ''}"><span>${label}</span>${control}</label>`;
}

function filaLista(key, item = {}) {
  const fields = LISTAS[key];
  return h`<div class="lrow">
    <div class="lfields">${fields.map((f) => {
      const v = item[f.k] ?? '';
      if (f.type === 'hidden') return h`<input type="hidden" data-f="${f.k}" value="${v || uid()}">`;
      const control = f.type === 'select'
        ? h`<select data-f="${f.k}">${Object.entries(f.opts).map(([k, t]) => h`<option value="${k}" ${String(v) === k ? 'selected' : ''}>${t}</option>`)}</select>`
        : f.lugar ? h`<input data-f="${f.k}" type="text" value="${v}" autocomplete="off" data-lugar="${f.lugar}">`
        : h`<input data-f="${f.k}" type="${f.type || 'text'}" value="${v}" ${f.type === 'number' ? 'inputmode=decimal step=any' : ''} autocomplete="off">`;
      return h`<label class="lf w-${f.w || 'md'}"><span>${f.label}</span>${control}</label>`;
    })}</div>
    <div class="lctl">
      <button type="button" class="ico-btn" data-mv="-1" aria-label="Subir">▲</button>
      <button type="button" class="ico-btn" data-mv="1" aria-label="Bajar">▼</button>
      <button type="button" class="ico-btn danger" data-del aria-label="Quitar">✕</button>
    </div>
  </div>`;
}

export function lista(key, items = [], txtAdd = '+ Añadir') {
  return h`<div class="lista" data-lista="${key}">
    <div class="lrows">${items.map((it) => filaLista(key, it))}</div>
    <button type="button" class="btn ghost sm" data-add>${txtAdd}</button>
  </div>`;
}

// Conecta los botones de todas las listas dentro de root (delegación de eventos)
export function activarListas(root) {
  root.addEventListener('click', (e) => {
    const box = e.target.closest('.lista'); if (!box) return;
    const rows = box.querySelector('.lrows');
    if (e.target.closest('[data-add]')) {
      rows.insertAdjacentHTML('beforeend', String(filaLista(box.dataset.lista)));
      rows.lastElementChild.querySelector('input,select')?.focus();
      return;
    }
    const row = e.target.closest('.lrow'); if (!row) return;
    if (e.target.closest('[data-del]')) row.remove();
    const mv = e.target.closest('[data-mv]');
    if (mv) {
      if (mv.dataset.mv === '-1' && row.previousElementSibling) rows.insertBefore(row, row.previousElementSibling);
      if (mv.dataset.mv === '1' && row.nextElementSibling) rows.insertBefore(row.nextElementSibling, row);
    }
  });
}

export function añadirFilas(root, key, items) {
  const rows = root.querySelector(`.lista[data-lista="${key}"] .lrows`);
  items.forEach((it) => rows.insertAdjacentHTML('beforeend', String(filaLista(key, it))));
}

// Lee el formulario completo como objeto (con rutas "a.b") + listas
export function leerFormulario(form) {
  const out = {};
  $$('[name]', form).forEach((el) => {
    if (el.closest('.lista')) return;
    if (el.type === 'checkbox') return; // se leen aparte
    const path = el.name.split('.');
    let o = out;
    path.slice(0, -1).forEach((p) => { o[p] = o[p] || {}; o = o[p]; });
    o[path.at(-1)] = el.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value.trim();
  });
  $$('.lista', form).forEach((box) => {
    const key = box.dataset.lista;
    out[key] = $$('.lrow', box).map((row) => {
      const it = {};
      $$('[data-f]', row).forEach((el) => { it[el.dataset.f] = el.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value.trim(); });
      return it;
    }).filter((it) => Object.entries(it).some(([k, v]) => v !== '' && !['select', 'hidden'].includes(LISTAS[key].find((f) => f.k === k)?.type)));
  });
  return out;
}
export const checks = (form, name) => $$(`input[type=checkbox][name="${name}"]:checked`, form).map((c) => c.value);

// Marcas a mano de los ticks (campo oculto «bloquesOk»): { nombre del bloque: true | false }, limpio y acotado
export function leerMarcas(txt) {
  let o = {}; try { o = typeof txt === 'string' ? JSON.parse(txt || '{}') : (txt || {}); } catch { o = {}; }
  return Object.fromEntries(Object.entries(o || {}).filter(([k, v]) => typeof v === 'boolean' && k.length <= 80).slice(0, 40));
}
export const campoMarcas = (m) => h`<input type="hidden" name="bloquesOk" value="${JSON.stringify(leerMarcas(m))}">`;
