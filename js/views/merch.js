// Merchandising de cada banda: productos, tallas o variantes con su stock, precio de venta, aviso de stock bajo y foto.
// Lo ve quien tenga permiso de verlo (oficina, «merch» o «merchVer»); lo cambia la oficina y quien tenga «merch».
// El coste, el proveedor y los pedidos solo los ven la oficina y quien lo gestiona
// (firestore.rules → /merch, /merch/{id}/privado/coste, /pedidosMerch y /ventasMerch).
import { h, setHTML, $, $$, toast, confirmar, ir, store, compartirArchivo, normaliza, todayISO } from '../util.js';
import { ico } from '../iconos.js';
import { state, interno, veOficina, gestionaMerch, veMerch, verOfS } from '../db.js';
import { pestanasRecursos, bandasMerch } from './recursos.js';
import { campo, lista as listaEd, activarListas, leerFormulario, añadirFilas } from '../form.js';
import { CAT_MERCH, TALLAS_CAMISETA } from '../catalogos.js';

const F = () => interno.F;
const col = (g) => F().collection(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'merch');
const refItem = (g, mid) => F().doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'merch', mid);
const refCoste = (g, mid) => F().doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'merch', mid, 'privado', 'coste');
export const editaMerch = (g) => !!g && gestionaMerch(g.oficinaId, g.id);
export const veCoste = (g) => !!g && (verOfS(g.oficinaId, 'merch') || gestionaMerch(g.oficinaId, g.id));
export const puedeVerMerch = (g) => !!g && veMerch(g.oficinaId, g.id);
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
  if (!puedeVerMerch(g)) return '';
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
let volverA = '';
const volver = (g) => (volverA === '/merch' ? '/merch' : `/grupo/${g.id}/merch`);
// Pestaña «Merchandising» junto a Vehículos y Material: elige banda y muestra su merch
export function portada(params = {}, __, main = $('#vista')) {
  const bandas = bandasMerch();
  if (!bandas.length) { setHTML(main, h`<div class="pagina"><h1 class="titulo">Merchandising</h1>${pestanasRecursos('merch')}<div class="vacio">${state.listo ? 'No tienes ninguna banda cuyo merchandising puedas ver. La oficina puede darte permiso en la ficha de la banda → Miembros.' : 'Cargando…'}</div></div>`); return; }
  let gid = params.b || store.get('merchBanda', '');
  if (!bandas.some((g) => g.id === gid)) gid = bandas[0].id;
  store.set('merchBanda', gid);
  return lista(gid, main, { portada: true, bandas });
}
const cabecera = (g, op) => (op.portada
  ? h`<h1 class="titulo">Merchandising</h1>${pestanasRecursos('merch')}
    ${op.bandas.length > 1 ? h`<div class="chips desliza" id="m-bandas" aria-label="Banda">${op.bandas.map((b) => h`<a class="chip-btn ${b.id === g.id ? 'on' : ''}" href="#/merch?b=${b.id}">${b.nombre}</a>`)}</div>` : ''}`
  : h`<a href="#/grupo/${g.id}" class="volver">${ico('atras')} ${g.nombre}</a><h1 class="titulo">Merchandising</h1>`);
export async function lista(gid, main = $('#vista'), op = {}) {
  const g = state.grupos[gid];
  if (!g) { setHTML(main, h`<div class="vacio">${state.listo ? 'No encontrado o sin permiso para verlo.' : 'Cargando…'} <a href="#/grupos">Volver</a></div>`); return; }
  if (!puedeVerMerch(g)) { setHTML(main, h`<div class="pagina">${cabecera(g, op)}<div class="vacio">No tienes permiso para ver el merchandising de ${g.nombre}. Pídeselo a la oficina.</div></div>`); return; }
  setHTML(main, h`<div class="pagina">${cabecera(g, op)}<div class="vacio">Cargando…</div></div>`);
  let items, pedidos = [];
  try { items = await leerMerch(g); } catch (e) { setHTML($('.vacio', main), h`No se pudo cargar: ${e.message}`); return; }
  if (veCoste(g)) pedidos = await leerPedidos(g).catch(() => []);
  volverA = op.portada ? '/merch' : `/grupo/${g.id}/merch`;
  const vendido = new Map(); let vendidoEur = 0, vendidoUds = 0;
  try { for (const v of await leerVentas(g)) for (const l of v.lineas || []) { vendido.set(l.mid, (vendido.get(l.mid) || 0) + (Number(l.cantidad) || 0)); vendidoUds += Number(l.cantidad) || 0; vendidoEur += (Number(l.cantidad) || 0) * (Number(l.precio) || 0); } } catch { /* sin ventas */ }
  const coste = veCoste(g), edita = editaMerch(g);
  const pintar = () => {
    const t = normaliza(filtros.texto);
    const vis = items.filter((it) => (!filtros.cat || it.categoria === filtros.cat) && (!t || normaliza([it.nombre, it.notas, CAT_MERCH[it.categoria], ...(it.variantes || []).map((v) => v.talla)].join(' ')).includes(t)));
    const uds = items.reduce((s, it) => s + stockDe(it), 0);
    const valor = items.reduce((s, it) => s + stockDe(it) * (Number(it.precio) || 0), 0);
    const valorCoste = items.reduce((s, it) => s + stockDe(it) * (Number(it.priv?.coste) || 0), 0);
    const cuenta = (k) => items.filter((it) => it.categoria === k).length;
    setHTML(main, h`<div class="pagina">
      ${op.portada ? cabecera(g, op) : h`<a href="#/grupo/${g.id}" class="volver">${ico('atras')} ${g.nombre}</a>`}
      <div class="titulo-fila">${op.portada ? h`<h2 class="sub-titulo">${g.nombre}</h2>` : h`<h1 class="titulo">Merchandising</h1>`}
        <div class="fila-btn sin-margen">
          ${items.length ? h`<details class="menu-acc"><summary class="btn" aria-label="Más opciones" title="Más opciones">⋯</summary><div class="menu-acc-lista">
            <button type="button" id="m-csv">${ico('compartir')}<span>Exportar CSV (inventario)</span></button></div></details>` : ''}
          ${edita ? h`<a class="btn primary" href="#/grupo/${g.id}/merch/nuevo">${ico('mas1')}<span>Nuevo</span></a>` : ''}
        </div></div>
      ${items.length ? h`<div class="kpis merch-kpis">
        <div class="kpi"><span>Productos</span><strong>${items.length}</strong></div>
        <div class="kpi"><span>Unidades</span><strong>${uds}</strong></div>
        <div class="kpi"><span>Valor a precio de venta</span><strong>${eur(valor)}</strong></div>
        ${vendidoUds ? h`<div class="kpi"><span>Vendido en conciertos</span><strong>${eur(vendidoEur)}</strong><small>${vendidoUds} uds</small></div>` : ''}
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
              <p class="mini muted">${stockDe(it)} en stock${vendido.get(it.id) ? ` · ${vendido.get(it.id)} vendidas` : ''}${bj.length ? h` · <span class="merch-aviso">⚠ stock bajo</span>` : ''}</p>
            </div></${edita ? 'a' : 'div'}>`;
        })}</div>`}
      ${veCoste(g) ? bloquePedidos(g, pedidos, edita) : ''}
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
  if (!g) { setHTML(main, h`<div class="vacio">${state.listo ? 'No encontrado o sin permiso para verlo.' : 'Cargando…'} <a href="#/grupos">Volver</a></div>`); return; }
  if (!editaMerch(g)) { setHTML(main, h`<div class="pagina"><div class="vacio">No tienes permiso para editar el merchandising de esta banda.</div></div>`); return; }
  let it = { nombre: '', categoria: 'camiseta', precio: '', variantes: [], umbral: 3, notas: '', foto: '' }, priv = {};
  if (mid) {
    setHTML(main, h`<div class="vacio">Cargando…</div>`);
    try { const s = await F().getDoc(refItem(g, mid)); if (!s.exists()) throw new Error('Este producto ya no existe'); it = { ...it, ...s.data() }; priv = (await F().getDoc(refCoste(g, mid)).catch(() => null))?.data() || {}; }
    catch (e) { setHTML(main, h`<div class="pagina"><div class="vacio">${e.message}</div></div>`); return; }
  }
  let foto = it.foto || '';
  setHTML(main, h`<div class="pagina">
    <a href="#${volver(g)}" class="volver">${ico('atras')} Cancelar</a>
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
        <p class="medidas">📐 Cuadrada, ideal 800 × 800 px, con fondo liso. JPG o PNG. Se reduce sola a 600 px.</p>
      </fieldset>
      <fieldset class="privado"><legend>🔒 Coste y proveedor (solo oficina y editores)</legend><div class="campos">
        ${campo('Coste por unidad (€)', 'priv.coste', priv.coste ?? '', { type: 'number' })}
        ${campo('Proveedor', 'priv.proveedor', priv.proveedor)}
        ${campo('Notas privadas', 'priv.notas', priv.notas, { type: 'textarea', full: true, rows: 2, ph: 'Pedido mínimo, plazos, contacto…' })}
      </div><p class="muted mini">La banda ve el producto, el precio y el stock, pero no esto.</p></fieldset>
      ${mid ? h`<button type="button" class="btn danger sm" id="m-borrar">${ico('borrar')} Borrar producto</button>` : ''}
      <div class="barra-guardar"><a class="btn ghost" href="#${volver(g)}">Cancelar</a><button class="btn primary" type="submit">${ico('guardar')}<span>Guardar</span></button></div>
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
    try { await interno.escribir(F().deleteDoc(refCoste(g, mid))).catch(() => {}); await interno.escribir(F().deleteDoc(refItem(g, mid))); toast('Producto borrado'); ir(volver(g)); }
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
      toast('Producto guardado'); ir(volver(g));
    } catch (er) { toast('No se pudo guardar: ' + er.message, 'error'); btn.disabled = false; }
  };
}

// =================== VENTAS POR CONCIERTO ===================
// Una ficha por hoja de ruta (grupos/{gid}/ventasMerch/{eid}) con lo vendido de cada talla.
// Al guardar se descuenta del stock solo la diferencia con lo apuntado antes, así se puede corregir sin descuadrar.
const colVentas = (g) => F().collection(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'ventasMerch');
const refVenta = (g, eid) => F().doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'ventasMerch', eid);
const clave = (mid, talla) => `${mid}\u0001${talla || ''}`;
export async function leerVentas(g) { const s = await F().getDocs(colVentas(g)); return s.docs.map((d) => ({ id: d.id, ...d.data() })); }
const totales = (lineas = []) => ({ uds: lineas.reduce((s, l) => s + (Number(l.cantidad) || 0), 0), eur: lineas.reduce((s, l) => s + (Number(l.cantidad) || 0) * (Number(l.precio) || 0), 0) });

// Bloque en la ficha de la hoja de ruta
export function bloqueVentas(ev) {
  return h`<section class="caja" id="ventas-merch" hidden><h2>Ventas de merch</h2><div data-ventas><p class="muted">Cargando…</p></div></section>`;
}
export async function montarVentas(caja, ev) {
  const g = state.grupos[ev.grupoId]; if (!caja || !g || !puedeVerMerch(g)) return;
  try {
    const [items, venta] = await Promise.all([leerMerch(g, false), F().getDoc(refVenta(g, ev.id)).then((s) => s.data()).catch(() => null)]);
    if (!items.length && !venta) return; // la banda no tiene merch: no se enseña nada
    caja.hidden = false;
    const t = totales(venta?.lineas);
    setHTML(caja.querySelector('[data-ventas]'), h`${venta?.lineas?.length
      ? h`<p><strong>${t.uds}</strong> unidades vendidas · <strong>${eur(t.eur)}</strong></p>
        <ul class="simple mini">${venta.lineas.filter((l) => l.cantidad).map((l) => h`<li>${l.nombre}${l.talla ? h` · ${l.talla}` : ''}: <strong>${l.cantidad}</strong></li>`)}</ul>`
      : h`<p class="muted">Todavía no se han apuntado ventas de esta fecha.</p>`}
      <div class="fila-btn"><a class="btn sm ${editaMerch(g) && !venta?.lineas?.length ? 'primary' : ''}" href="#/evento/${ev.id}/merch">${ico('material')} ${editaMerch(g) ? (venta?.lineas?.length ? 'Corregir ventas' : 'Apuntar ventas') : 'Ver ventas'}</a></div>`);
  } catch (e) { caja.hidden = false; setHTML(caja.querySelector('[data-ventas]'), h`<p class="muted">No se pudo cargar: ${e.message}</p>`); }
}

export async function ventas(eid, main = $('#vista')) {
  const ev = state.eventos.find((e) => e.id === eid); const g = ev && state.grupos[ev.grupoId];
  if (!ev || !g) { setHTML(main, h`<div class="vacio">${state.listo ? 'No encontrado o sin permiso para verlo.' : 'Cargando…'} <a href="#/grupos">Volver</a></div>`); return; }
  setHTML(main, h`<div class="pagina"><div class="vacio">Cargando…</div></div>`);
  let items, venta;
  try { [items, venta] = await Promise.all([leerMerch(g, false), F().getDoc(refVenta(g, eid)).then((s) => s.data() || null)]); }
  catch (e) { setHTML(main, h`<div class="pagina"><div class="vacio">No se pudo cargar: ${e.message}</div></div>`); return; }
  const puede = editaMerch(g);
  const antes = new Map((venta?.lineas || []).map((l) => [clave(l.mid, l.talla), Number(l.cantidad) || 0]));
  const filas = items.flatMap((it) => (it.variantes?.length ? it.variantes : [{ talla: '', stock: 0 }]).map((v) => ({ it, v, k: clave(it.id, v.talla), vendidas: antes.get(clave(it.id, v.talla)) || 0 })));
  setHTML(main, h`<div class="pagina">
    <a href="#/evento/${eid}" class="volver">${ico('atras')} ${ev.titulo}</a>
    <h1 class="titulo">Ventas de merch</h1>
    <p class="muted">${g.nombre} · ${ev.fecha.split('-').reverse().join('/')}${ev.ciudad ? ' · ' + ev.ciudad : ''}</p>
    ${!items.length ? h`<div class="vacio"><p>${g.nombre} no tiene productos de merch.</p>${puede ? h`<p><a class="btn primary" href="#/grupo/${g.id}/merch/nuevo">Añadir productos</a></p>` : ''}</div>` : h`
    <form id="f-ventas" class="form" novalidate>
      <section class="caja ancha" data-abierto><div class="tabla-scroll"><table class="tabla ventas-merch">
        <thead><tr><th>Producto</th><th>Talla</th><th class="num">Precio</th><th class="num">En stock</th><th class="num">Vendidas</th></tr></thead>
        <tbody>${filas.map(({ it, v, k, vendidas }) => h`<tr data-k="${k}" data-mid="${it.id}" data-talla="${v.talla || ''}" data-precio="${Number(it.precio) || 0}">
          <td>${it.nombre}</td><td>${v.talla || '—'}</td><td class="num">${eur(it.precio)}</td>
          <td class="num" data-stock="${(Number(v.stock) || 0) + vendidas}">${Number(v.stock) || 0}</td>
          <td class="num">${puede ? h`<input type="number" inputmode="numeric" min="0" step="1" class="corto" data-vendidas value="${vendidas || ''}" aria-label="Vendidas de ${it.nombre} ${v.talla || ''}">` : vendidas}</td></tr>`)}</tbody>
        <tfoot><tr><th colspan="4">Total</th><th class="num" id="v-total"></th></tr></tfoot>
      </table></div>
      <p class="muted mini">«En stock» es lo que queda tras estas ventas. Si corriges una cantidad, solo se ajusta la diferencia.</p></section>
      ${puede ? h`<div class="barra-guardar"><a class="btn ghost" href="#/evento/${eid}">Cancelar</a><button class="btn primary" type="submit">${ico('guardar')}<span>Guardar ventas</span></button></div>` : ''}
    </form>`}
  </div>`);
  const form = $('#f-ventas'); if (!form) return;
  const recalcular = () => {
    let uds = 0, total = 0;
    $$('tbody tr', form).forEach((tr) => {
      const n = Math.max(0, Math.round(Number(tr.querySelector('[data-vendidas]')?.value ?? (antes.get(tr.dataset.k) || 0)) || 0));
      const base = Number(tr.querySelector('[data-stock]').dataset.stock);
      tr.querySelector('[data-stock]').textContent = base - n; tr.classList.toggle('sin-stock', base - n < 0);
      uds += n; total += n * Number(tr.dataset.precio);
    });
    setHTML($('#v-total'), h`${uds} uds · ${eur(total)}`);
  };
  form.addEventListener('input', recalcular); recalcular();
  form.onsubmit = async (e) => {
    e.preventDefault(); if (!puede) return;
    const lineas = $$('tbody tr', form).map((tr) => {
      const it = items.find((x) => x.id === tr.dataset.mid);
      return { mid: tr.dataset.mid, nombre: it?.nombre || '', talla: tr.dataset.talla, precio: Number(tr.dataset.precio) || 0, cantidad: Math.max(0, Math.round(Number(tr.querySelector('[data-vendidas]').value) || 0)) };
    }).filter((l) => l.cantidad > 0);
    const nuevo = new Map(lineas.map((l) => [clave(l.mid, l.talla), l.cantidad]));
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try {
      // Stock: se descuenta la diferencia con lo apuntado antes, leyendo cada producto en el momento
      let negativos = 0;
      for (const it of items) {
        const cambia = (it.variantes || []).some((v) => (nuevo.get(clave(it.id, v.talla)) || 0) !== (antes.get(clave(it.id, v.talla)) || 0));
        if (!cambia) continue;
        const s = await F().getDoc(refItem(g, it.id)); if (!s.exists()) continue;
        const actual = s.data();
        const variantes = (actual.variantes || []).map((v) => {
          const delta = (nuevo.get(clave(it.id, v.talla)) || 0) - (antes.get(clave(it.id, v.talla)) || 0);
          const st = (Number(v.stock) || 0) - delta; if (st < 0) negativos++;
          return { ...v, stock: Math.max(0, st) };
        });
        await interno.escribir(F().setDoc(refItem(g, it.id), { ...actual, variantes, ...interno.firma() }));
      }
      const t = totales(lineas);
      await interno.escribir(F().setDoc(refVenta(g, eid), { eventoId: eid, fecha: ev.fecha, titulo: (ev.titulo || '').slice(0, 200), lineas, uds: t.uds, total: t.eur, ...interno.firma() }));
      toast(negativos ? 'Ventas guardadas. Ojo: alguna talla se ha quedado sin stock (se deja en 0).' : `Ventas guardadas: ${t.uds} uds · ${eur(t.eur)}`, negativos ? 'aviso' : 'ok');
      ir('/evento/' + eid);
    } catch (er) { toast('No se pudo guardar: ' + er.message, 'error'); btn.disabled = false; }
  };
}

// =================== PEDIDOS AL PROVEEDOR ===================
// grupos/{gid}/pedidosMerch/{pid}: proveedor, fechas, líneas (producto, talla, cantidad, coste por unidad) y estado.
// Al marcarlo «Recibido» se suma al stock (y se guarda qué se sumó en «sumado»); si se deshace, se resta lo mismo.
const colPedidos = (g) => F().collection(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'pedidosMerch');
const refPedido = (g, pid) => F().doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'pedidosMerch', pid);
export const ESTADO_PEDIDO = { pedido: 'Pedido', recibido: 'Recibido', cancelado: 'Cancelado' };
const COLOR_PEDIDO = { pedido: 'b-provisional', recibido: 'b-confirmado', cancelado: 'b-cancelado' };
export async function leerPedidos(g) {
  const s = await F().getDocs(colPedidos(g));
  return s.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || ''));
}
const fechaCorta = (f) => (f ? f.split('-').reverse().join('/') : '');
const udsPedido = (p) => (p.lineas || []).reduce((s, l) => s + (Number(l.cantidad) || 0), 0);
const totalPedido = (p) => (p.lineas || []).reduce((s, l) => s + (Number(l.cantidad) || 0) * (Number(l.coste) || 0), 0);

function bloquePedidos(g, pedidos, edita) {
  const pendientes = pedidos.filter((p) => p.estado === 'pedido');
  return h`<section class="caja merch-pedidos" id="m-pedidos">
    <div class="titulo-fila"><h2>🔒 Pedidos al proveedor${pendientes.length ? h` <span class="contador">${pendientes.length}</span>` : ''}</h2>
      ${edita ? h`<a class="btn sm" href="#/grupo/${g.id}/merch-pedido/nuevo">${ico('mas1')} Nuevo pedido</a>` : ''}</div>
    <p class="muted mini">Solo los ven la oficina y quien gestiona el merch. Al marcar un pedido como recibido, las unidades se suman solas al stock.</p>
    ${!pedidos.length ? h`<p class="muted">Todavía no hay pedidos.</p>` : h`<ul class="simple">${pedidos.map((p) => h`<li><div class="ped-fila">
      <div><strong>${p.proveedor || 'Sin proveedor'}</strong> <span class="badge ${COLOR_PEDIDO[p.estado] || ''}">${ESTADO_PEDIDO[p.estado] || p.estado}</span><br>
        <span class="mini muted">${[p.fecha && `Pedido ${fechaCorta(p.fecha)}`, p.estado === 'pedido' && p.llegada && `llega ${fechaCorta(p.llegada)}`, `${udsPedido(p)} uds`, totalPedido(p) ? eur(totalPedido(p)) : ''].filter(Boolean).join(' · ')}</span></div>
      ${edita ? h`<a class="btn sm ghost" href="#/grupo/${g.id}/merch-pedido/${p.id}">${p.estado === 'pedido' ? 'Abrir' : 'Ver'}</a>` : ''}</div></li>`)}</ul>`}
  </section>`;
}

// Suma (signo +1) o resta (signo −1) unas líneas al stock, leyendo cada producto en el momento. Crea la talla si no existe.
async function moverStock(g, lineas, signo) {
  const porProducto = new Map();
  for (const l of lineas) { if (!l.mid || !(Number(l.cantidad) > 0)) continue; if (!porProducto.has(l.mid)) porProducto.set(l.mid, []); porProducto.get(l.mid).push(l); }
  for (const [mid, ls] of porProducto) {
    const s = await F().getDoc(refItem(g, mid)); if (!s.exists()) continue;
    const actual = s.data(); const variantes = (actual.variantes || []).map((v) => ({ ...v }));
    for (const l of ls) {
      let v = variantes.find((x) => (x.talla || '') === (l.talla || ''));
      if (!v) { if (signo < 0 || variantes.length >= 40) continue; v = { talla: String(l.talla || '').slice(0, 40), stock: 0 }; variantes.push(v); }
      v.stock = Math.max(0, (Number(v.stock) || 0) + signo * Math.round(Number(l.cantidad) || 0));
    }
    await interno.escribir(F().setDoc(refItem(g, mid), { ...actual, variantes, ...interno.firma() }));
  }
}

export async function editarPedido(gid, pid, main = $('#vista')) {
  const g = state.grupos[gid];
  if (!g) { setHTML(main, h`<div class="vacio">${state.listo ? 'No encontrado o sin permiso para verlo.' : 'Cargando…'} <a href="#/grupos">Volver</a></div>`); return; }
  if (!editaMerch(g)) { setHTML(main, h`<div class="pagina"><div class="vacio">No tienes permiso para gestionar el merchandising de esta banda.</div></div>`); return; }
  setHTML(main, h`<div class="pagina"><div class="vacio">Cargando…</div></div>`);
  let items, p = { proveedor: '', fecha: todayISO(), llegada: '', estado: 'pedido', lineas: [], notas: '' };
  try {
    items = await leerMerch(g);
    if (pid) { const s = await F().getDoc(refPedido(g, pid)); if (!s.exists()) throw new Error('Este pedido ya no existe'); p = { ...p, ...s.data() }; }
  } catch (e) { setHTML(main, h`<div class="pagina"><div class="vacio">${e.message} <a href="#${volver(g)}">Volver</a></div></div>`); return; }
  const recibido = p.estado === 'recibido';
  const provs = [...new Set(items.map((it) => it.priv?.proveedor).filter(Boolean))];
  const opcionesProducto = (sel) => h`<option value="">— Producto —</option>${items.map((it) => h`<option value="${it.id}" ${it.id === sel ? 'selected' : ''}>${it.nombre}</option>`)}`;
  const opcionesTalla = (mid, sel) => { const it = items.find((x) => x.id === mid); const ts = (it?.variantes || []).map((v) => v.talla || ''); if (sel && !ts.includes(sel)) ts.push(sel); return h`${(ts.length ? ts : ['']).map((t) => h`<option value="${t}" ${t === (sel || '') ? 'selected' : ''}>${t || 'Única'}</option>`)}`; };
  const fila = (l = {}) => h`<tr data-linea>
    <td><select data-l="mid" ${recibido ? 'disabled' : ''} aria-label="Producto">${opcionesProducto(l.mid)}</select></td>
    <td><select data-l="talla" ${recibido ? 'disabled' : ''} aria-label="Talla">${opcionesTalla(l.mid, l.talla)}</select></td>
    <td class="num"><input type="number" min="0" step="1" inputmode="numeric" class="corto" data-l="cantidad" value="${l.cantidad ?? ''}" ${recibido ? 'disabled' : ''} aria-label="Cantidad"></td>
    <td class="num"><input type="number" min="0" step="0.01" inputmode="decimal" class="corto" data-l="coste" value="${l.coste ?? ''}" ${recibido ? 'disabled' : ''} aria-label="Coste por unidad"></td>
    <td>${recibido ? '' : h`<button type="button" class="btn sm ghost" data-quitar aria-label="Quitar línea">✕</button>`}</td></tr>`;
  setHTML(main, h`<div class="pagina">
    <a href="#${volver(g)}" class="volver">${ico('atras')} Merchandising de ${g.nombre}</a>
    <h1 class="titulo">${pid ? 'Pedido' : 'Nuevo pedido'} · ${g.nombre}</h1>
    ${!items.length ? h`<div class="vacio"><p>Primero añade los productos de merch.</p><p><a class="btn primary" href="#/grupo/${g.id}/merch/nuevo">Añadir producto</a></p></div>` : h`
    <form id="f-pedido" class="form" novalidate>
      <fieldset data-sin-estado><legend>Pedido</legend><div class="campos">
        <label class="campo"><span>Proveedor *</span><input name="proveedor" list="m-provs" maxlength="200" value="${p.proveedor}" ${recibido ? 'disabled' : ''}><datalist id="m-provs">${provs.map((x) => h`<option value="${x}">`)}</datalist></label>
        <label class="campo"><span>Estado</span><select name="estado">${Object.entries(ESTADO_PEDIDO).map(([k, v]) => h`<option value="${k}" ${p.estado === k ? 'selected' : ''}>${v}</option>`)}</select></label>
        <label class="campo"><span>Fecha del pedido</span><input type="date" name="fecha" value="${p.fecha || ''}"></label>
        <label class="campo"><span>Llegada prevista</span><input type="date" name="llegada" value="${p.llegada || ''}"></label>
        <label class="campo full"><span>Notas</span><textarea name="notas" rows="2" maxlength="2000" placeholder="N.º de pedido, forma de pago, contacto…">${p.notas || ''}</textarea></label>
      </div></fieldset>
      <fieldset data-sin-estado><legend>Qué se pide</legend>
        <div class="tabla-scroll"><table class="tabla"><thead><tr><th>Producto</th><th>Talla</th><th class="num">Cantidad</th><th class="num">Coste / ud (€)</th><th></th></tr></thead>
          <tbody id="p-lineas">${(p.lineas.length ? p.lineas : [{}]).map(fila)}</tbody>
          <tfoot><tr><th colspan="2">Total</th><th class="num" id="p-uds"></th><th class="num" id="p-total"></th><th></th></tr></tfoot></table></div>
        ${recibido ? h`<p class="muted mini">Este pedido ya se sumó al stock. Para cambiar las líneas, pásalo antes a «Pedido» (se restará lo sumado).</p>` : h`<button type="button" class="btn ghost sm" id="p-mas">+ Añadir línea</button>`}
      </fieldset>
      ${pid ? h`<button type="button" class="btn danger sm" id="p-borrar">${ico('borrar')} Borrar pedido</button>` : ''}
      <div class="barra-guardar"><a class="btn ghost" href="#${volver(g)}">Cancelar</a><button class="btn primary" type="submit">${ico('guardar')}<span>Guardar pedido</span></button></div>
    </form>`}
  </div>`);
  const form = $('#f-pedido'); if (!form) return;
  const tbody = $('#p-lineas');
  const recalcular = () => {
    let uds = 0, total = 0;
    $$('[data-linea]', tbody).forEach((tr) => { const c = Number(tr.querySelector('[data-l=cantidad]').value) || 0; uds += c; total += c * (Number(tr.querySelector('[data-l=coste]').value) || 0); });
    $('#p-uds').textContent = `${uds} uds`; $('#p-total').textContent = eur(total);
  };
  tbody.addEventListener('change', (e) => {
    const sel = e.target.closest('[data-l=mid]'); if (!sel) return;
    const tr = sel.closest('tr'); setHTML(tr.querySelector('[data-l=talla]'), opcionesTalla(sel.value, ''));
    const it = items.find((x) => x.id === sel.value); const coste = tr.querySelector('[data-l=coste]');
    if (it?.priv?.coste && !coste.value) coste.value = it.priv.coste;
    recalcular();
  });
  tbody.addEventListener('input', recalcular);
  tbody.addEventListener('click', (e) => { if (e.target.closest('[data-quitar]')) { e.target.closest('tr').remove(); if (!tbody.children.length) tbody.insertAdjacentHTML('beforeend', String(fila())); recalcular(); } });
  $('#p-mas')?.addEventListener('click', () => { tbody.insertAdjacentHTML('beforeend', String(fila())); });
  recalcular();
  $('#p-borrar')?.addEventListener('click', async () => {
    if (!await confirmar('Borrar pedido', recibido ? 'Se borrará el pedido y se restará del stock lo que se sumó al recibirlo. No se puede deshacer.' : 'Se borrará el pedido. No se puede deshacer.', 'Borrar', 'danger')) return;
    try { if (recibido) await moverStock(g, p.sumado || [], -1); await interno.escribir(F().deleteDoc(refPedido(g, pid))); toast('Pedido borrado'); ir(volver(g)); }
    catch (er) { toast('No se pudo borrar: ' + er.message, 'error'); }
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const val = (n) => form.elements[n]?.value ?? '';
    const proveedor = val('proveedor').trim().slice(0, 200);
    const estado = ESTADO_PEDIDO[val('estado')] ? val('estado') : 'pedido';
    if (!proveedor) return toast('Pon el proveedor', 'error');
    const lineas = recibido ? p.lineas : $$('[data-linea]', tbody).map((tr) => {
      const mid = tr.querySelector('[data-l=mid]').value; const it = items.find((x) => x.id === mid);
      return { mid, nombre: (it?.nombre || '').slice(0, 120), talla: String(tr.querySelector('[data-l=talla]').value || '').slice(0, 40),
        cantidad: Math.max(0, Math.round(Number(tr.querySelector('[data-l=cantidad]').value) || 0)), coste: Math.max(0, Number(tr.querySelector('[data-l=coste]').value) || 0) };
    }).filter((l) => l.mid && l.cantidad > 0).slice(0, 200);
    if (!lineas.length) return toast('Añade al menos un producto con cantidad', 'error');
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try {
      let sumado = p.sumado || [];
      if (estado === 'recibido' && !recibido) { await moverStock(g, lineas, +1); sumado = lineas.map(({ mid, talla, cantidad }) => ({ mid, talla, cantidad })); }
      if (estado !== 'recibido' && recibido) { await moverStock(g, sumado, -1); sumado = []; }
      const ref = pid ? refPedido(g, pid) : F().doc(colPedidos(g));
      await interno.escribir(F().setDoc(ref, { proveedor, estado, fecha: val('fecha'), llegada: val('llegada'), notas: val('notas').slice(0, 2000), lineas, sumado,
        uds: lineas.reduce((s, l) => s + l.cantidad, 0), total: Math.round(lineas.reduce((s, l) => s + l.cantidad * l.coste, 0) * 100) / 100,
        recibidoEn: estado === 'recibido' ? (p.recibidoEn || todayISO()) : '', ...interno.firma() }));
      toast(estado === 'recibido' && !recibido ? 'Pedido recibido: sumado al stock' : estado !== 'recibido' && recibido ? 'Pedido guardado: se ha restado del stock' : 'Pedido guardado');
      ir(volver(g));
    } catch (er) { toast('No se pudo guardar: ' + er.message, 'error'); btn.disabled = false; }
  };
}
