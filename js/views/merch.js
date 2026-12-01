// Merchandising de cada banda: productos, tallas o variantes con su stock, precio de venta, aviso de stock bajo y foto.
// Lo ve toda la banda; lo cambia quien edita la banda. El coste y el proveedor solo los ven la oficina y los editores
// (firestore.rules → /merch y /merch/{id}/privado/coste).
import { h, setHTML, $, $$, toast, confirmar, ir, store, compartirArchivo, normaliza } from '../util.js';
import { ico } from '../iconos.js';
import { state, interno, veOficina, editaBanda } from '../db.js';
import { campo, lista as listaEd, activarListas, leerFormulario, añadirFilas } from '../form.js';
import { CAT_MERCH, TALLAS_CAMISETA } from '../catalogos.js';

const F = () => interno.F;
const col = (g) => F().collection(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'merch');
const refItem = (g, mid) => F().doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'merch', mid);
const refCoste = (g, mid) => F().doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'merch', mid, 'privado', 'coste');
export const editaMerch = (g) => !!g && editaBanda(g.oficinaId, g.id);
export const veCoste = (g) => !!g && (veOficina(g.oficinaId) || editaBanda(g.oficinaId, g.id));
const eur = (n) => (Number(n) || 0).toLocaleString('es-ES', { style: 'currency', currency: 'EUR' });
const stockDe = (it) => (it.variantes || []).reduce((s, v) => s + (Number(v.stock) || 0), 0);
const umbralDe = (it) => (it.umbral === '' || it.umbral == null ? 3 : Number(it.umbral));
const bajos = (it) => (it.variantes || []).filter((v) => (Number(v.stock) || 0) <= umbralDe(it));

export async function leerMerch(g, conCoste = veCoste(g)) {
  const s = await F().getDocs(col(g));
  const items = s.docs.map((d) => ({ id: d.id, ...d.data() }));
  if (conCoste) await Promise.all(items.map(async (it) => { try { const c = await F().getDoc(refCoste(g, it.id)); it.priv = c.data() || {}; } catch { it.priv = {}; } }));
  return items.sort((a, b) => (a.categoria || '').localeCompare(b.categoria || '') || a.nombre.localeCompare(b.nombre));
}

// Resumen para la ficha de la banda
export function bloqueMerch(g) {
  return h`<section class="caja" id="merch-banda"><h2>Merchandising</h2><div data-merch-resumen><p class="muted">Cargando…</p></div>
    <div class="fila-btn"><a class="btn sm" href="#/grupo/${g.id}/merch">${ico('material')} Abrir merchandising</a>
    ${editaMerch(g) ? h`<a class="btn sm" href="#/grupo/${g.id}/merch/nuevo">${ico('mas1')} Nuevo producto</a>` : ''}</div></section>`;
}
export async function montarResumenMerch(caja, g) {
  const box = caja?.querySelector('[data-merch-resumen]'); if (!box) return;
  try {
    const items = await leerMerch(g, false);
    const avisos = items.filter((it) => bajos(it).length);
    setHTML(box, items.length ? h`<p>${items.length} producto${items.length === 1 ? '' : 's'} · ${items.reduce((s, it) => s + stockDe(it), 0)} unidades en stock</p>
      ${avisos.length ? h`<p class="mini merch-aviso">⚠ Stock bajo en ${avisos.slice(0, 3).map((x) => x.nombre).join(', ')}${avisos.length > 3 ? ` y ${avisos.length - 3} más` : ''}</p>` : ''}`
      : h`<p class="muted">Todavía no hay productos.</p>`);
  } catch (e) { setHTML(box, h`<p class="muted">No se pudo cargar: ${e.message}</p>`); }
}

// =================== LISTA ===================
const filtros = store.get('filtrosMerch', { cat: '', texto: '' });
export async function lista(gid, main = $('#vista')) {
  const g = state.grupos[gid];
  if (!g) { setHTML(main, h`<div class="vacio">Cargando…</div>`); return; }
  setHTML(main, h`<div class="pagina"><a href="#/grupo/${g.id}" class="volver">${ico('atras')} ${g.nombre}</a><h1 class="titulo">Merchandising</h1><div class="vacio">Cargando…</div></div>`);
  let items;
  try { items = await leerMerch(g); } catch (e) { setHTML($('.vacio', main), h`No se pudo cargar: ${e.message}`); return; }
  const coste = veCoste(g), edita = editaMerch(g);
  const pintar = () => {
    const t = normaliza(filtros.texto);
    const vis = items.filter((it) => (!filtros.cat || it.categoria === filtros.cat) && (!t || normaliza([it.nombre, it.notas, CAT_MERCH[it.categoria], ...(it.variantes || []).map((v) => v.talla)].join(' ')).includes(t)));
    const uds = items.reduce((s, it) => s + stockDe(it), 0);
    const valor = items.reduce((s, it) => s + stockDe(it) * (Number(it.precio) || 0), 0);
    const valorCoste = items.reduce((s, it) => s + stockDe(it) * (Number(it.priv?.coste) || 0), 0);
    const cuenta = (k) => items.filter((it) => it.categoria === k).length;
    setHTML(main, h`<div class="pagina">
      <a href="#/grupo/${g.id}" class="volver">${ico('atras')} ${g.nombre}</a>
      <div class="titulo-fila"><h1 class="titulo">Merchandising</h1>
        <div class="fila-btn sin-margen">
          ${items.length ? h`<details class="menu-acc"><summary class="btn" aria-label="Más opciones" title="Más opciones">⋯</summary><div class="menu-acc-lista">
            <button type="button" id="m-csv">${ico('compartir')}<span>Exportar CSV (inventario)</span></button></div></details>` : ''}
          ${edita ? h`<a class="btn primary" href="#/grupo/${g.id}/merch/nuevo">${ico('mas1')}<span>Nuevo</span></a>` : ''}
        </div></div>
      ${items.length ? h`<div class="kpis merch-kpis">
        <div class="kpi"><span>Productos</span><strong>${items.length}</strong></div>
        <div class="kpi"><span>Unidades</span><strong>${uds}</strong></div>
        <div class="kpi"><span>Valor a precio de venta</span><strong>${eur(valor)}</strong></div>
        ${coste ? h`<div class="kpi"><span>Coste del stock</span><strong>${eur(valorCoste)}</strong>${valorCoste ? h`<small>Margen ${eur(valor - valorCoste)}</small>` : ''}</div>` : ''}
      </div>
      <div class="chips desliza" id="m-cats"><button type="button" class="chip-btn ${!filtros.cat ? 'on' : ''}" data-cat="">Todo (${items.length})</button>
        ${Object.entries(CAT_MERCH).filter(([k]) => cuenta(k)).map(([k, v]) => h`<button type="button" class="chip-btn ${filtros.cat === k ? 'on' : ''}" data-cat="${k}">${v} (${cuenta(k)})</button>`)}</div>
      <div class="filtros"><label class="buscador">${ico('buscar')}<input id="m-texto" type="search" placeholder="Buscar producto, talla, notas…" value="${filtros.texto}"></label></div>` : ''}
      ${!items.length ? h`<div class="vacio">${ico('material', 'xl')}<p>Todavía no hay productos de ${g.nombre}.</p>${edita ? h`<p><a class="btn primary" href="#/grupo/${g.id}/merch/nuevo">Añadir el primero</a></p>` : ''}</div>`
        : !vis.length ? h`<div class="vacio"><p>No hay resultados con esos filtros.</p></div>`
        : h`<div class="tarjetas grid merch-lista">${vis.map((it) => {
          const bj = bajos(it);
          return h`<${edita ? 'a' : 'div'} class="tarjeta merch-item" ${edita ? h`href="#/grupo/${g.id}/merch/${it.id}"` : ''}>
            ${it.foto ? h`<img class="merch-foto" src="${it.foto}" alt="">` : h`<div class="merch-foto vacia">${ico('material')}</div>`}
            <div class="merch-cuerpo">
              <span class="badge">${CAT_MERCH[it.categoria] || 'Otros'}</span>
              <h3>${it.nombre}</h3>
              <p class="merch-precio"><strong>${eur(it.precio)}</strong>${coste && it.priv?.coste ? h` <span class="muted mini">· coste ${eur(it.priv.coste)}</span>` : ''}</p>
              <div class="merch-tallas">${(it.variantes || []).map((v) => h`<span class="merch-talla ${(Number(v.stock) || 0) <= umbralDe(it) ? 'bajo' : ''}" title="${v.talla}: ${v.stock || 0}"><b>${v.talla || '—'}</b> ${Number(v.stock) || 0}</span>`)}</div>
              <p class="mini muted">${stockDe(it)} en stock${bj.length ? h` · <span class="merch-aviso">⚠ stock bajo</span>` : ''}</p>
            </div></${edita ? 'a' : 'div'}>`;
        })}</div>`}
    </div>`);
    $('#m-cats')?.addEventListener('click', (e) => { const b = e.target.closest('[data-cat]'); if (b) { filtros.cat = b.dataset.cat; store.set('filtrosMerch', filtros); pintar(); } });
    $('#m-texto')?.addEventListener('input', (e) => { filtros.texto = e.target.value; store.set('filtrosMerch', filtros); clearTimeout(pintar._t); pintar._t = setTimeout(() => { pintar(); const i = $('#m-texto'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); });
    $('#m-csv')?.addEventListener('click', () => exportar(g, items, coste));
  };
  pintar();
}
function exportar(g, items, coste) {
  const q = (v) => `"${String(v ?? '').replace(/"/g, '""')}"`;
  const cab = ['Categoría', 'Producto', 'Talla / variante', 'Stock', 'Precio venta (€)', ...(coste ? ['Coste (€)', 'Proveedor'] : []), 'Notas'];
  const filas = items.flatMap((it) => (it.variantes?.length ? it.variantes : [{ talla: '', stock: '' }]).map((v) =>
    [CAT_MERCH[it.categoria] || '', it.nombre, v.talla, v.stock, it.precio, ...(coste ? [it.priv?.coste ?? '', it.priv?.proveedor || ''] : []), it.notas || '']));
  const csv = '﻿' + [cab, ...filas].map((f) => f.map(q).join(';')).join('\r\n');
  compartirArchivo(`merch-${normaliza(g.nombre).replace(/[^a-z0-9]+/g, '-')}.csv`, csv, 'text/csv');
}

// =================== FORMULARIO ===================
async function fotoPequeña(archivo) {
  if (!/^image\//.test(archivo.type)) throw new Error('Tiene que ser una imagen');
  const url = URL.createObjectURL(archivo); const img = new Image();
  try { await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('No se pudo leer la imagen')); img.src = url; }); } finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  for (const [lado, q] of [[600, 0.8], [450, 0.72], [320, 0.65]]) {
    const f = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * f); cv.height = Math.round(img.naturalHeight * f);
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
    const d = cv.toDataURL('image/jpeg', q); if (d.length <= 240000) return d;
  }
  throw new Error('La imagen es demasiado grande');
}
export async function editar(gid, mid, main = $('#vista')) {
  const g = state.grupos[gid];
  if (!g) { setHTML(main, h`<div class="vacio">Cargando…</div>`); return; }
  if (!editaMerch(g)) { setHTML(main, h`<div class="pagina"><div class="vacio">No tienes permiso para editar el merchandising de esta banda.</div></div>`); return; }
  let it = { nombre: '', categoria: 'camiseta', precio: '', variantes: [], umbral: 3, notas: '', foto: '' }, priv = {};
  if (mid) {
    setHTML(main, h`<div class="vacio">Cargando…</div>`);
    try { const s = await F().getDoc(refItem(g, mid)); if (!s.exists()) throw new Error('Este producto ya no existe'); it = { ...it, ...s.data() }; priv = (await F().getDoc(refCoste(g, mid)).catch(() => null))?.data() || {}; }
    catch (e) { setHTML(main, h`<div class="pagina"><div class="vacio">${e.message}</div></div>`); return; }
  }
  let foto = it.foto || '';
  setHTML(main, h`<div class="pagina">
    <a href="#/grupo/${g.id}/merch" class="volver">${ico('atras')} Cancelar</a>
    <h1 class="titulo">${mid ? 'Editar producto' : 'Nuevo producto'} · ${g.nombre}</h1>
    <form id="f-merch" class="form" novalidate>
      <fieldset><legend>Producto</legend><div class="campos">
        ${campo('Nombre *', 'nombre', it.nombre, { full: true, ph: 'p. ej. Camiseta gira 2026 negra' })}
        ${campo('Categoría', 'categoria', it.categoria, { type: 'select', opts: CAT_MERCH })}
        ${campo('Precio de venta (€)', 'precio', it.precio, { type: 'number' })}
        ${campo('Avisar con stock de', 'umbral', it.umbral, { type: 'number', ph: '3' })}
        ${campo('Notas', 'notas', it.notas, { type: 'textarea', full: true, rows: 2, ph: 'Colores, material, dónde está guardado…' })}
      </div></fieldset>
      <fieldset><legend>Tallas, variantes y stock</legend>
        ${listaEd('variantesMerch', it.variantes || [], '+ Añadir talla o variante')}
        <button type="button" class="btn ghost sm" id="m-tallas">Tallas de camiseta (${TALLAS_CAMISETA.join(', ')})</button>
        <p class="muted mini">Para vinilos, CD o gorras pon una sola variante (p. ej. «Única», «Negro», «Vinilo rojo»).</p>
      </fieldset>
      <fieldset data-sin-estado><legend>Foto</legend>
        <div class="merch-foto-form"><div id="m-foto-prev">${foto ? h`<img src="${foto}" alt="">` : h`<span class="muted mini">Sin foto</span>`}</div>
          <div class="fila-btn sin-margen"><label class="btn sm">Elegir foto<input type="file" accept="image/*" id="m-foto" hidden></label>
          <button type="button" class="btn sm ghost danger" id="m-foto-quitar" ${foto ? '' : 'hidden'}>Quitar</button></div></div>
      </fieldset>
      <fieldset class="privado"><legend>🔒 Coste y proveedor (solo oficina y editores)</legend><div class="campos">
        ${campo('Coste por unidad (€)', 'priv.coste', priv.coste ?? '', { type: 'number' })}
        ${campo('Proveedor', 'priv.proveedor', priv.proveedor)}
        ${campo('Notas privadas', 'priv.notas', priv.notas, { type: 'textarea', full: true, rows: 2, ph: 'Pedido mínimo, plazos, contacto…' })}
      </div><p class="muted mini">La banda ve el producto, el precio y el stock, pero no esto.</p></fieldset>
      ${mid ? h`<button type="button" class="btn danger sm" id="m-borrar">${ico('borrar')} Borrar producto</button>` : ''}
      <div class="barra-guardar"><a class="btn ghost" href="#/grupo/${g.id}/merch">Cancelar</a><button class="btn primary" type="submit">${ico('guardar')}<span>Guardar</span></button></div>
    </form></div>`);
  const form = $('#f-merch');
  activarListas(form);
  $('#m-tallas').onclick = () => {
    const ya = new Set($$('[data-lista="variantesMerch"] [data-f="talla"]', form).map((i) => i.value.trim().toUpperCase()));
    añadirFilas(form, 'variantesMerch', TALLAS_CAMISETA.filter((t) => !ya.has(t)).map((talla) => ({ talla, stock: '' })));
  };
  $('#m-foto').onchange = async (e) => {
    const a = e.target.files?.[0]; if (!a) return;
    try { foto = await fotoPequeña(a); setHTML($('#m-foto-prev'), h`<img src="${foto}" alt="">`); $('#m-foto-quitar').hidden = false; } catch (er) { toast(er.message, 'error'); }
  };
  $('#m-foto-quitar').onclick = () => { foto = ''; setHTML($('#m-foto-prev'), h`<span class="muted mini">Sin foto</span>`); $('#m-foto-quitar').hidden = true; };
  $('#m-borrar')?.addEventListener('click', async () => {
    if (!await confirmar('Borrar producto', `Se borrará «${it.nombre}» y su stock. No se puede deshacer.`, 'Borrar', 'danger')) return;
    try { await interno.escribir(F().deleteDoc(refCoste(g, mid))).catch(() => {}); await interno.escribir(F().deleteDoc(refItem(g, mid))); toast('Producto borrado'); ir(`/grupo/${g.id}/merch`); }
    catch (er) { toast('No se pudo borrar: ' + er.message, 'error'); }
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const d = leerFormulario(form);
    const nombre = (d.nombre || '').slice(0, 120);
    if (!nombre) return toast('Pon el nombre del producto', 'error');
    const num = (v) => (v === '' || v == null || isNaN(Number(v)) ? '' : Math.max(0, Number(v)));
    const datos = {
      nombre, categoria: CAT_MERCH[d.categoria] ? d.categoria : 'otro', precio: num(d.precio), umbral: num(d.umbral),
      notas: (d.notas || '').slice(0, 2000), foto,
      variantes: (d.variantesMerch || []).filter((v) => v.talla || v.stock !== '').slice(0, 40).map((v) => ({ talla: String(v.talla || '').slice(0, 40), stock: Math.max(0, Math.round(Number(v.stock) || 0)) }))
    };
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try {
      const ref = mid ? refItem(g, mid) : F().doc(col(g));
      await interno.escribir(F().setDoc(ref, { ...datos, ...interno.firma() }));
      const p = d.priv || {};
      await interno.escribir(F().setDoc(refCoste(g, ref.id), { coste: num(p.coste), proveedor: String(p.proveedor || '').slice(0, 200), notas: String(p.notas || '').slice(0, 2000), ...interno.firma() }));
      toast('Producto guardado'); ir(`/grupo/${g.id}/merch`);
    } catch (er) { toast('No se pudo guardar: ' + er.message, 'error'); btn.disabled = false; }
  };
}
