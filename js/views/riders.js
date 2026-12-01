// Repositorio de riders de cada banda: rider técnico y de hospitality totalmente personalizable
// (secciones libres), lista de canales, stage plot dibujado a mano, contactos, miembros y el rider en PDF.
// Datos: oficinas/{oid}/grupos/{gid}/riders/{rid}  (+ /pdf/p0…pN con el PDF en base64 por trozos)
import { h, raw, setHTML, $, $$, toast, confirmar, ir, uid, telHref } from '../util.js';
import { ico } from '../iconos.js';
import { state, interno, gruposVisibles, permisoBanda, registrar } from '../db.js';
import { estiloInline, imgSrc, SIMBOLO } from '../marca.js';
import { lanzarImpresion } from '../export.js';

const { F } = interno;
const colRiders = (g) => F.collection(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'riders');
const refRider = (g, rid) => F.doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'riders', rid);
const refParte = (g, rid, i) => F.doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'riders', rid, 'pdf', 'p' + i);
const TROZO = 800000;          // caracteres base64 por documento (< 1 MiB)
const MAX_PDF = 5 * 1024 * 1024; // 5 MB

export const puedeRiders = (g) => !!g && permisoBanda(g.oficinaId, g.id, 'riders');

// ---------- Plantilla (inspirada en un rider real de gira) ----------
export const SECCIONES_BASE = [
  ['Sistema de audio', 'P. ej. Line array que cubra todo el recinto de forma homogénea a 105–108 dB sin distorsión. Marcas aceptadas por orden de preferencia… Frontfill si la boca supera 8 m. Limitadores solo con conocimiento del técnico.'],
  ['Control (F.O.H.)', 'Posición centrada y vallada, con carpa en exteriores de día. Mesas aceptadas: … NO aceptadas: … Asistente del proveedor durante prueba y show.'],
  ['Monitores / IEM', 'Rack propio, splitter, IEM (modelo y rango de frecuencias), frecuencias principales y de backup, sidefills…'],
  ['Iluminación', 'Técnico propio o local, mesa, Art-Net/sACN, universos, tomas de corriente extra, hazer de base agua (sin humo de glicol/aceite)…'],
  ['Escenario', 'Tarimas (medidas y altura), telones y su anclaje, puntos de corriente por músico, acceso al escenario, código de vestimenta…'],
  ['Requisitos especiales', ''],
  ['Hospitality: catering y camerino', 'Personas que viajan, catering sólido y líquido, menús especiales, agua, camerino, mesa de merch con luz y corriente…'],
  ['Alojamiento y parking', 'Tipo de alojamiento, distribución de habitaciones, plazas de parking para furgonetas…']
];
export const TIPOS_PLOT = {
  bateria: { t: 'Batería', w: 2.2, h: 2, forma: 'bateria' },
  tarima: { t: 'Tarima', w: 2, h: 2, forma: 'tarima' },
  ampliGt: { t: 'Ampli guitarra', w: 0.8, h: 0.45, forma: 'caja' },
  ampliBajo: { t: 'Ampli bajo', w: 0.9, h: 0.6, forma: 'caja' },
  teclado: { t: 'Teclado', w: 1.4, h: 0.5, forma: 'teclado' },
  voz: { t: 'Voz', w: 0.45, h: 0.45, forma: 'mic' },
  pie: { t: 'Pie de micro', w: 0.4, h: 0.4, forma: 'mic' },
  cuna: { t: 'Monitor (cuña)', w: 0.7, h: 0.5, forma: 'cuna' },
  iem: { t: 'IEM / pala', w: 0.4, h: 0.4, forma: 'iem' },
  sidefill: { t: 'Sidefill', w: 0.9, h: 0.9, forma: 'caja' },
  rack: { t: 'Rack', w: 0.7, h: 0.7, forma: 'caja' },
  di: { t: 'DI / caja', w: 0.3, h: 0.3, forma: 'di' },
  corriente: { t: '220 V', w: 0.4, h: 0.4, forma: 'corriente' },
  musico: { t: 'Músico', w: 0.6, h: 0.6, forma: 'musico' },
  telon: { t: 'Telón', w: 1.5, h: 0.15, forma: 'telon' },
  texto: { t: 'Texto', w: 1.2, h: 0.4, forma: 'texto' }
};
export function riderVacio(g) {
  return {
    nombre: `Rider ${g?.nombre || ''} ${new Date().getFullYear()}`.trim(), version: '', intro: '',
    tiempos: { descarga: '', montaje: '', prueba: '', show: '', desmontaje: '', notas: '' },
    secciones: SECCIONES_BASE.map(([titulo, ayuda]) => ({ id: uid(), titulo, texto: '', ayuda })),
    canales: [], plot: { ancho: 10, fondo: 8, items: [] }, contactos: [], miembros: [], pdf: null
  };
}

// ---------- Datos ----------
export async function leerRiders(g) {
  const qs = await F.getDocs(colRiders(g));
  return qs.docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
}
async function leerRider(g, rid) { const s = await F.getDoc(refRider(g, rid)); return s.exists() ? { id: s.id, ...s.data() } : null; }
async function guardarRider(g, rid, datos) {
  const ref = rid ? refRider(g, rid) : F.doc(colRiders(g));
  const { id, updatedAt, updatedBy, ayudaOculta, ...limpio } = datos;
  limpio.secciones = (limpio.secciones || []).map(({ ayuda, ...s }) => s);
  await interno.escribir(F.setDoc(ref, { ...limpio, ...interno.firma() }));
  registrar(g.oficinaId, rid ? 'editar-rider' : 'crear-rider', `${limpio.nombre} (${g.nombre})`);
  return ref.id;
}
async function borrarRider(g, r) {
  const partes = r.pdf?.partes || 0;
  for (let i = 0; i < partes; i++) await interno.escribir(F.deleteDoc(refParte(g, r.id, i)));
  await interno.escribir(F.deleteDoc(refRider(g, r.id)));
  registrar(g.oficinaId, 'borrar-rider', `${r.nombre} (${g.nombre})`);
}
async function subirPdf(g, rid, archivo, anterior) {
  const b64 = await new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = rej; fr.readAsDataURL(archivo); });
  const partes = Math.ceil(b64.length / TROZO);
  for (let i = 0; i < partes; i++) await interno.escribir(F.setDoc(refParte(g, rid, i), { datos: b64.slice(i * TROZO, (i + 1) * TROZO), ...interno.firma() }));
  for (let i = partes; i < (anterior?.partes || 0); i++) await interno.escribir(F.deleteDoc(refParte(g, rid, i)));
  return { nombre: archivo.name.slice(0, 120), bytes: archivo.size, partes };
}
async function abrirPdf(g, r) {
  toast('Abriendo PDF…');
  let b64 = '';
  for (let i = 0; i < r.pdf.partes; i++) { const s = await F.getDoc(refParte(g, r.id, i)); b64 += s.data()?.datos || ''; }
  const bin = atob(b64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: 'application/pdf' }));
  const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.download = r.pdf.nombre || 'rider.pdf';
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}

// ---------- Stage plot (SVG) ----------
function forma(it, esc) {
  const w = it.w * esc, hh = it.h * esc;
  switch (TIPOS_PLOT[it.tipo]?.forma) {
    case 'bateria': return raw(`<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" rx="6" class="pl-tarima"/><circle r="${hh * 0.26}" cy="${hh * 0.12}" class="pl-pieza"/><circle r="${hh * 0.14}" cx="${-w * 0.27}" cy="${-hh * 0.15}" class="pl-pieza"/><circle r="${hh * 0.14}" cx="${w * 0.27}" cy="${-hh * 0.15}" class="pl-pieza"/><circle r="${hh * 0.11}" cx="${w * 0.36}" cy="${hh * 0.25}" class="pl-pieza"/><circle r="${hh * 0.12}" cx="${-w * 0.36}" cy="${hh * 0.22}" class="pl-plato"/>`);
    case 'tarima': return raw(`<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" class="pl-tarima" stroke-dasharray="6 4"/>`);
    case 'mic': return raw(`<circle r="${Math.min(w, hh) / 2}" class="pl-mic"/><line x1="0" y1="0" x2="0" y2="${-Math.min(w, hh) * 0.9}" class="pl-linea"/>`);
    case 'cuna': return raw(`<path d="M${-w / 2},${hh / 2} L${-w * 0.35},${-hh / 2} L${w * 0.35},${-hh / 2} L${w / 2},${hh / 2} Z" class="pl-caja"/>`);
    case 'iem': return raw(`<circle r="${Math.min(w, hh) / 2}" class="pl-iem"/><text class="pl-mini" dy="4">IEM</text>`);
    case 'teclado': return raw(`<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" class="pl-caja"/>${Array.from({ length: 9 }, (_, i) => `<line x1="${-w / 2 + (i + 1) * w / 10}" y1="${-hh / 2}" x2="${-w / 2 + (i + 1) * w / 10}" y2="${hh * 0.15}" class="pl-linea"/>`).join('')}`);
    case 'di': return raw(`<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" class="pl-di"/>`);
    case 'corriente': return raw(`<circle r="${Math.min(w, hh) / 2}" class="pl-corriente"/><path d="M${-w * 0.08},${-hh * 0.28} L${w * 0.1},${-hh * 0.02} L${-w * 0.04},${hh * 0.02} L${w * 0.08},${hh * 0.3}" class="pl-rayo"/>`);
    case 'musico': return raw(`<circle r="${Math.min(w, hh) / 2}" class="pl-musico"/>`);
    case 'telon': return raw(`<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${Math.max(hh, 6)}" class="pl-telon"/>`);
    case 'texto': return '';
    default: return raw(`<rect x="${-w / 2}" y="${-hh / 2}" width="${w}" height="${hh}" rx="3" class="pl-caja"/>`);
  }
}
export function svgPlot(plot, { editable = false, sel = null, ancho = 900 } = {}) {
  const A = +plot?.ancho || 10, Fo = +plot?.fondo || 8;
  const esc = ancho / A, alto = Fo * esc, pie = 34;
  const rej = [];
  for (let x = 1; x < A; x++) rej.push(`<line x1="${x * esc}" y1="0" x2="${x * esc}" y2="${alto}"/>`);
  for (let y = 1; y < Fo; y++) rej.push(`<line x1="0" y1="${y * esc}" x2="${ancho}" y2="${y * esc}"/>`);
  return h`<svg class="plot ${editable ? 'editable' : ''}" viewBox="0 0 ${ancho} ${alto + pie}" role="img" aria-label="Plano de escenario ${A} × ${Fo} m" data-esc="${esc}">
    <rect width="${ancho}" height="${alto}" class="pl-suelo"/><g class="pl-rejilla">${raw(rej.join(''))}</g>
    <text x="${ancho / 2}" y="16" class="pl-cota">FONDO · ${A} × ${Fo} m</text>
    ${(plot?.items || []).map((it) => h`<g class="pl-item ${sel === it.id ? 'sel' : ''}" data-id="${it.id}" transform="translate(${it.x * esc} ${it.y * esc}) rotate(${it.r || 0})">
      ${forma(it, esc)}<text class="pl-txt" y="${(it.h * esc) / 2 + 14}" transform="rotate(${-(it.r || 0)} 0 0)">${it.label || TIPOS_PLOT[it.tipo]?.t || ''}</text></g>`)}
    <rect y="${alto}" width="${ancho}" height="${pie}" class="pl-publico"/><text x="${ancho / 2}" y="${alto + 22}" class="pl-cota claro">PÚBLICO · BOCA DE ESCENARIO</text>
  </svg>`;
}

function editorPlot(box, plot, alCambiar) {
  let sel = null;
  const pintar = () => {
    const it = plot.items.find((x) => x.id === sel);
    setHTML(box, h`<div class="plot-barra">
        <label class="mini">Ancho (m) <input type="number" min="3" max="40" step="0.5" data-pl="ancho" value="${plot.ancho}"></label>
        <label class="mini">Fondo (m) <input type="number" min="2" max="30" step="0.5" data-pl="fondo" value="${plot.fondo}"></label>
        <span class="muted mini">Toca un elemento para añadirlo al centro; arrástralo para moverlo.</span></div>
      <div class="plot-paleta">${Object.entries(TIPOS_PLOT).map(([k, t]) => h`<button type="button" class="chip-btn" data-add="${k}">${t.t}</button>`)}</div>
      <div class="plot-lienzo">${svgPlot(plot, { editable: true, sel })}</div>
      ${it ? h`<div class="plot-sel">
        <input data-sel="label" value="${it.label || ''}" placeholder="${TIPOS_PLOT[it.tipo]?.t}" aria-label="Etiqueta">
        <button type="button" class="btn sm" data-acc="rot">↻ 45°</button>
        <button type="button" class="btn sm" data-acc="menos">−</button><button type="button" class="btn sm" data-acc="mas">+</button>
        <button type="button" class="btn sm" data-acc="dup">Duplicar</button>
        <button type="button" class="btn sm danger" data-acc="borrar">Quitar</button></div>` : h`<p class="muted mini">Selecciona un elemento para ponerle nombre (p. ej. «Berta – voz»), girarlo o cambiar su tamaño.</p>`}`);
  };
  const cambio = () => { alCambiar(); pintar(); };
  box.onclick = (e) => {
    const add = e.target.closest('[data-add]');
    if (add) { const t = TIPOS_PLOT[add.dataset.add]; const it = { id: uid(), tipo: add.dataset.add, x: plot.ancho / 2, y: plot.fondo / 2, r: 0, w: t.w, h: t.h, label: '' }; if (plot.items.length >= 150) return toast('Máximo 150 elementos', 'error'); plot.items.push(it); sel = it.id; cambio(); return; }
    const acc = e.target.closest('[data-acc]')?.dataset.acc; const it = plot.items.find((x) => x.id === sel);
    if (acc && it) {
      if (acc === 'rot') it.r = ((it.r || 0) + 45) % 360;
      if (acc === 'mas' || acc === 'menos') { const f = acc === 'mas' ? 1.15 : 1 / 1.15; it.w = +(it.w * f).toFixed(2); it.h = +(it.h * f).toFixed(2); }
      if (acc === 'dup') { const c = { ...it, id: uid(), x: Math.min(plot.ancho, it.x + 0.6), y: Math.min(plot.fondo, it.y + 0.6) }; plot.items.push(c); sel = c.id; }
      if (acc === 'borrar') { plot.items = plot.items.filter((x) => x !== it); sel = null; }
      cambio();
    }
  };
  box.onchange = (e) => {
    const pl = e.target.dataset.pl; if (pl) { const v = Math.min(40, Math.max(2, +e.target.value || 0)); plot[pl] = v; plot.items.forEach((i) => { i.x = Math.min(i.x, plot.ancho); i.y = Math.min(i.y, plot.fondo); }); cambio(); }
    if (e.target.dataset.sel === 'label') { const it = plot.items.find((x) => x.id === sel); if (it) { it.label = e.target.value.slice(0, 60); cambio(); } }
  };
  // Arrastrar (ratón, dedo o lápiz)
  let arr = null;
  box.addEventListener('pointerdown', (e) => {
    const g = e.target.closest('.pl-item'); const svg = e.target.closest('svg.plot'); if (!svg) return;
    if (!g) { if (sel) { sel = null; pintar(); } return; }
    sel = g.dataset.id; const it = plot.items.find((x) => x.id === sel);
    const pt = svg.createSVGPoint(); const m = svg.getScreenCTM().inverse(); const esc = +svg.dataset.esc;
    const pos = (ev) => { pt.x = ev.clientX; pt.y = ev.clientY; const p = pt.matrixTransform(m); return { x: p.x / esc, y: p.y / esc }; };
    const p0 = pos(e); arr = { it, dx: it.x - p0.x, dy: it.y - p0.y, pos, g, esc, movido: false };
    svg.querySelectorAll('.pl-item.sel').forEach((n) => n.classList.remove('sel')); g.classList.add('sel');
    g.setPointerCapture?.(e.pointerId); e.preventDefault();
  });
  box.addEventListener('pointermove', (e) => {
    if (!arr) return;
    const p = arr.pos(e); const paso = 0.1;
    arr.it.x = Math.min(plot.ancho, Math.max(0, Math.round((p.x + arr.dx) / paso) * paso));
    arr.it.y = Math.min(plot.fondo, Math.max(0, Math.round((p.y + arr.dy) / paso) * paso));
    arr.g.setAttribute('transform', `translate(${arr.it.x * arr.esc} ${arr.it.y * arr.esc}) rotate(${arr.it.r || 0})`); arr.movido = true;
  });
  const soltar = () => { if (!arr) return; const m = arr.movido; arr = null; if (m) alCambiar(); pintar(); };
  box.addEventListener('pointerup', soltar); box.addEventListener('pointercancel', soltar);
  pintar();
}

// ---------- Vistas ----------
const bandasRider = () => [...gruposVisibles()].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));

export async function repositorio(params, _, main = $('#vista')) {
  const bandas = params.grupo ? bandasRider().filter((g) => g.id === params.grupo) : bandasRider();
  setHTML(main, h`<div class="pagina"><h1 class="titulo">Riders</h1>
    <p class="muted">Rider técnico y de hospitality de cada banda: secciones a tu medida, lista de canales, stage plot y el PDF original. Puedes vincular un rider a cada hoja de ruta.</p>
    <div id="rep-riders">${bandas.length ? '' : h`<div class="vacio">No hay bandas.</div>`}${bandas.map((g) => h`<section class="caja" data-banda="${g.id}" style="${g.marca?.estetica ? estiloInline(g.marca) : ''}">
      <h2>${imgSrc(g.logo) ? h`<img class="mini-logo" src="${imgSrc(g.logo)}" alt="">` : ''}${g.nombre}</h2><div class="r-lista"><p class="muted">Cargando…</p></div>
      ${puedeRiders(g) ? h`<a class="btn sm primary" href="#/rider/${g.id}/nuevo">${ico('mas1')} Nuevo rider</a>` : ''}</section>`)}</div></div>`);
  for (const g of bandas) {
    const box = main.querySelector(`[data-banda="${g.id}"] .r-lista`);
    try {
      const rs = await leerRiders(g);
      if (!box.isConnected) return;
      setHTML(box, rs.length ? h`<ul class="lista-riders">${rs.map((r) => h`<li><a href="#/rider/${g.id}/${r.id}"><strong>${r.nombre}</strong>
        <small>${[r.version, r.canales?.length ? r.canales.length + ' canales' : '', r.plot?.items?.length ? 'stage plot' : '', r.pdf ? 'PDF' : ''].filter(Boolean).join(' · ') || 'Sin contenido aún'}</small></a></li>`)}</ul>`
        : h`<p class="muted">Sin riders todavía.</p>`);
    } catch (e) { setHTML(box, h`<p class="muted">No se pudieron cargar: ${e.code || e.message}</p>`); }
  }
}

export async function detalle(_, m, main = $('#vista')) {
  const g = state.grupos[m[1]]; if (!g) { setHTML(main, h`<div class="vacio">${state.listo ? 'Banda no encontrada.' : 'Cargando…'}</div>`); return; }
  setHTML(main, h`<div class="vacio">Cargando rider…</div>`);
  const r = await leerRider(g, m[2]).catch(() => null);
  if (!location.hash.includes(m[2])) return;
  if (!r) { setHTML(main, h`<div class="vacio">Rider no encontrado. <a href="#/riders">Volver</a></div>`); return; }
  const t = r.tiempos || {};
  setHTML(main, h`<div class="pagina ficha rider" style="--gc:${g.color || '#F4C430'};${g.marca?.estetica ? estiloInline(g.marca) : ''}">
    <a href="#/riders?grupo=${g.id}" class="volver">${ico('atras')} Riders</a>
    <header class="ficha-cab">${imgSrc(g.logo) ? h`<img class="rider-logo" src="${imgSrc(g.logo)}" alt="">` : ''}<div><h1>${r.nombre}</h1><p class="sub">${[g.nombre, r.version].filter(Boolean).join(' · ')}</p></div></header>
    <div class="acciones">
      ${puedeRiders(g) ? h`<a class="btn primary" href="#/rider/${g.id}/${r.id}/editar">${ico('editar')}<span>Editar</span></a>` : ''}
      <button class="btn" type="button" data-acc="imprimir">${ico('imprimir')}<span>PDF / Imprimir</span></button>
      ${r.pdf ? h`<button class="btn" type="button" data-acc="pdf">📎 <span>Abrir PDF original</span></button>` : ''}
      ${puedeRiders(g) ? h`<button class="btn" type="button" data-acc="duplicar">${ico('copiar')}<span>Duplicar</span></button>
        <button class="btn danger" type="button" data-acc="borrar">${ico('borrar')}<span>Borrar</span></button>` : ''}
    </div>
    <div class="rider-cuerpo">${cuerpoRider(r, g)}</div>
  </div>`);
  main.querySelector('.acciones').onclick = async (e) => {
    const a = e.target.closest('[data-acc]')?.dataset.acc; if (!a) return;
    if (a === 'imprimir') imprimirRider(r, g);
    if (a === 'pdf') abrirPdf(g, r).catch((er) => toast(er.message, 'error'));
    if (a === 'duplicar') { const { id, pdf, ...resto } = r; try { const nid = await guardarRider(g, null, { ...resto, nombre: r.nombre + ' (copia)', pdf: null }); toast('Rider duplicado'); ir(`/rider/${g.id}/${nid}/editar`); } catch (er) { toast(er.message, 'error'); } }
    if (a === 'borrar' && await confirmar('Borrar rider', `¿Borrar «${r.nombre}»? No se puede deshacer.`, 'Borrar', 'danger')) {
      try { await borrarRider(g, r); toast('Rider borrado'); ir('/riders?grupo=' + g.id); } catch (er) { toast(er.message, 'error'); }
    }
  };
}

export function cuerpoRider(r, g) {
  const t = r.tiempos || {};
  const tiempos = [['Descarga', t.descarga], ['Montaje', t.montaje], ['Prueba de sonido', t.prueba], ['Show', t.show], ['Desmontaje', t.desmontaje]].filter(([, v]) => v);
  return h`
    ${r.intro ? h`<p class="pre rider-intro">${r.intro}</p>` : ''}
    ${tiempos.length || t.notas ? h`<section class="caja"><h2>Montaje, prueba y show</h2><div class="r-tiempos">${tiempos.map(([k, v]) => h`<div><strong>${v}${/^\d+$/.test(String(v)) ? ' min' : ''}</strong><span>${k}</span></div>`)}</div>${t.notas ? h`<p class="pre">${t.notas}</p>` : ''}</section>` : ''}
    ${(r.secciones || []).filter((s) => s.texto).map((s) => h`<section class="caja"><h2>${s.titulo}</h2><p class="pre">${s.texto}</p></section>`)}
    ${r.canales?.length ? h`<section class="caja ancha"><h2>Lista de canales</h2><div class="tabla-scroll"><table class="tabla canales"><thead><tr><th>Canal</th><th>Instrumento</th><th>Micro</th><th>Posición</th><th>Soporte</th><th>Notas</th></tr></thead>
      <tbody>${r.canales.map((c) => h`<tr><td class="num">${c.canal}</td><td><strong>${c.instrumento}</strong></td><td>${c.micro}</td><td>${c.posicion}</td><td>${c.soporte}</td><td>${c.notas}</td></tr>`)}</tbody></table></div></section>` : ''}
    ${r.plot?.items?.length ? h`<section class="caja ancha"><h2>Stage plot</h2>${svgPlot(r.plot)}</section>` : ''}
    ${r.miembros?.length ? h`<section class="caja"><h2>${g.nombre} son</h2><ul class="simple">${r.miembros.map((x) => h`<li><strong>${x.nombre}</strong> ${x.funcion ? h`<span class="muted">${x.funcion}</span>` : ''}</li>`)}</ul></section>` : ''}
    ${r.contactos?.length ? h`<section class="caja"><h2>Contacto</h2><ul class="contactos">${r.contactos.map((c) => h`<li><strong>${c.funcion}</strong> ${c.nombre}<div>${c.telefono ? h`<a class="link-ico" href="${telHref(c.telefono)}">${ico('tel')}${c.telefono}</a>` : ''} ${c.email ? h`<a class="link-ico" href="mailto:${c.email}">${ico('mail')}${c.email}</a>` : ''}</div></li>`)}</ul></section>` : ''}`;
}

export function imprimirRider(r, g) {
  setHTML($('#print'), h`<div class="p-hoja p-rider">
    <div class="p-cab">${imgSrc(g.logo) ? h`<img src="${imgSrc(g.logo)}" alt="" class="p-logo">` : h`<div class="p-mt">${SIMBOLO}</div>`}<div><h1>${r.nombre}</h1><p>${[g.nombre, r.version].filter(Boolean).join(' · ')}</p></div></div>
    ${cuerpoRider(r, g)}</div>`);
  lanzarImpresion();
}

// ---------- Editor ----------
const filaCanal = (c = {}) => h`<tr><td><input data-c="canal" value="${c.canal ?? ''}" class="corto" aria-label="Canal"></td><td><input data-c="instrumento" value="${c.instrumento || ''}" aria-label="Instrumento"></td>
  <td><input data-c="micro" value="${c.micro || ''}" aria-label="Micro"></td><td><input data-c="posicion" value="${c.posicion || ''}" aria-label="Posición"></td>
  <td><input data-c="soporte" value="${c.soporte || ''}" list="soportes" aria-label="Soporte"></td><td><input data-c="notas" value="${c.notas || ''}" aria-label="Notas"></td>
  <td class="no-print"><button type="button" class="ico-btn danger" data-del-fila aria-label="Quitar">✕</button></td></tr>`;
const filaPar = (tipo, a = {}) => h`<div class="lrow r-par" data-par="${tipo}">${tipo === 'contactos'
  ? h`<input data-c="funcion" value="${a.funcion || ''}" placeholder="Función (p. ej. Técnico de sonido)"><input data-c="nombre" value="${a.nombre || ''}" placeholder="Nombre"><input data-c="telefono" value="${a.telefono || ''}" placeholder="Teléfono" type="tel"><input data-c="email" value="${a.email || ''}" placeholder="Email" type="email">`
  : h`<input data-c="nombre" value="${a.nombre || ''}" placeholder="Nombre"><input data-c="funcion" value="${a.funcion || ''}" placeholder="Instrumento / función">`}
  <button type="button" class="ico-btn danger" data-del-fila aria-label="Quitar">✕</button></div>`;
const bloqueSeccion = (s) => h`<div class="r-seccion" data-sec="${s.id}">
  <div class="con-btn"><input data-s="titulo" value="${s.titulo}" aria-label="Título de la sección" class="r-sec-tit">
    <button type="button" class="ico-btn" data-mv="-1" aria-label="Subir">↑</button><button type="button" class="ico-btn" data-mv="1" aria-label="Bajar">↓</button>
    <button type="button" class="ico-btn danger" data-del-sec aria-label="Quitar sección">✕</button></div>
  <textarea data-s="texto" rows="4" placeholder="${s.ayuda || 'Escribe lo que necesitas…'}">${s.texto || ''}</textarea></div>`;

export async function editar(_, m, main = $('#vista')) {
  const g = state.grupos[m[1]]; if (!g) { setHTML(main, h`<div class="vacio">${state.listo ? 'Banda no encontrada.' : 'Cargando…'}</div>`); return; }
  if (!puedeRiders(g)) { ir('/riders?grupo=' + g.id); return; }
  const rid = m[2] && m[2] !== 'nuevo' ? m[2] : null;
  let r = rid ? await leerRider(g, rid).catch(() => null) : riderVacio(g);
  if (!r) { setHTML(main, h`<div class="vacio">Rider no encontrado.</div>`); return; }
  const ayudas = Object.fromEntries(SECCIONES_BASE);
  r = { ...riderVacio(g), ...r }; r.secciones = (r.secciones || []).map((s) => ({ id: s.id || uid(), ...s, ayuda: ayudas[s.titulo] || '' }));
  r.plot = { ancho: 10, fondo: 8, items: [], ...(r.plot || {}) };
  let pdfNuevo = null, quitarPdf = false;
  const t = r.tiempos || {};
  setHTML(main, h`<div class="pagina rider-editor" style="${g.marca?.estetica ? estiloInline(g.marca) : ''}">
    <a href="#/riders?grupo=${g.id}" class="volver">${ico('atras')} Riders</a>
    <h1 class="titulo">${rid ? 'Editar rider' : 'Nuevo rider'} · ${g.nombre}</h1>
    <form id="f-rider" class="form" novalidate>
      <fieldset><legend>General</legend><div class="campos">
        <label class="campo full"><span>Nombre del rider *</span><input id="r-nombre" value="${r.nombre}" maxlength="200" required></label>
        <label class="campo"><span>Versión / temporada</span><input id="r-version" value="${r.version || ''}" placeholder="p. ej. 2026–2027"></label>
        <label class="campo full"><span>Introducción</span><textarea id="r-intro" rows="2" placeholder="Un saludo y agradecimiento al equipo local…">${r.intro || ''}</textarea></label>
      </div></fieldset>
      <fieldset><legend>Montaje, prueba y show</legend><div class="campos">
        ${[['descarga', 'Descarga (min)'], ['montaje', 'Montaje (min)'], ['prueba', 'Prueba de sonido (min)'], ['show', 'Show (min)'], ['desmontaje', 'Desmontaje (min)']].map(([k, l]) => h`<label class="campo"><span>${l}</span><input data-t="${k}" value="${t[k] || ''}" inputmode="numeric"></label>`)}
        <label class="campo full"><span>Notas (backline propio, hands…)</span><textarea data-t="notas" rows="2">${t.notas || ''}</textarea></label>
      </div></fieldset>
      <fieldset><legend>Secciones del rider</legend><p class="muted mini">Cámbiales el nombre, ordénalas, quita las que no uses o añade las tuyas. Las vacías no se imprimen.</p>
        <div id="r-secciones">${r.secciones.map(bloqueSeccion)}</div>
        <button type="button" class="btn ghost sm" id="r-add-sec">+ Añadir sección</button></fieldset>
      <fieldset><legend>Lista de canales</legend>
        <datalist id="soportes"><option value="Corto"><option value="Mediano"><option value="Alto jirafa"><option value="Alto recto"><option value="Clip"><option value="—"></datalist>
        <div class="tabla-scroll"><table class="tabla canales editable"><thead><tr><th>Canal</th><th>Instrumento</th><th>Micro</th><th>Posición</th><th>Soporte</th><th>Notas</th><th></th></tr></thead>
        <tbody id="r-canales">${r.canales.map(filaCanal)}</tbody></table></div>
        <div class="fila-btn"><button type="button" class="btn ghost sm" id="r-add-canal">+ Añadir canal</button>
          <button type="button" class="btn ghost sm" id="r-pegar-canales">Pegar lista de canales</button></div>
        <div id="r-pegar" hidden><textarea rows="5" id="r-pegar-txt" placeholder="Una línea por canal, columnas separadas por tabulador o ; (canal; instrumento; micro; posición; soporte; notas). Sirve copiar desde Excel."></textarea>
          <button type="button" class="btn sm" id="r-pegar-ok">Añadir canales</button></div></fieldset>
      <fieldset><legend>Stage plot</legend><div id="r-plot"></div></fieldset>
      <fieldset><legend>Miembros</legend><div class="lista" id="r-miembros"><div class="lrows">${r.miembros.map((x) => filaPar('miembros', x))}</div></div><button type="button" class="btn ghost sm" data-add-par="miembros">+ Añadir miembro</button></fieldset>
      <fieldset><legend>Contactos</legend><div class="lista" id="r-contactos"><div class="lrows">${r.contactos.map((x) => filaPar('contactos', x))}</div></div><button type="button" class="btn ghost sm" data-add-par="contactos">+ Añadir contacto</button></fieldset>
      <fieldset><legend>Rider en PDF</legend>
        <p id="r-pdf-estado">${r.pdf ? h`Adjunto: <strong>${r.pdf.nombre}</strong> (${Math.round(r.pdf.bytes / 1024)} KB) <button type="button" class="btn sm ghost danger" id="r-pdf-quitar">Quitar</button>` : h`<span class="muted">Sin PDF adjunto.</span>`}</p>
        <label class="btn sm"><input type="file" accept="application/pdf" id="r-pdf" hidden> 📎 ${r.pdf ? 'Cambiar PDF' : 'Adjuntar PDF'}</label>
        <p class="muted mini">Máximo 5 MB. Lo podrá abrir cualquiera de la banda y de la oficina.</p></fieldset>
      <div class="barra-guardar"><button class="btn primary" type="submit">${ico('guardar')}<span>Guardar rider</span></button></div>
    </form></div>`);
  const form = $('#f-rider');
  const marcar = () => form.setAttribute('data-cambiado', '1');
  editorPlot($('#r-plot'), r.plot, marcar);
  form.addEventListener('input', marcar);
  form.addEventListener('click', (e) => {
    if (e.target.closest('#r-add-sec')) { const s = { id: uid(), titulo: 'Nueva sección', texto: '' }; $('#r-secciones').insertAdjacentHTML('beforeend', String(bloqueSeccion(s))); $('#r-secciones').lastElementChild.querySelector('input').select(); marcar(); }
    if (e.target.closest('[data-del-sec]')) { e.target.closest('.r-seccion').remove(); marcar(); }
    const mv = e.target.closest('.r-seccion [data-mv]');
    if (mv) { const s = mv.closest('.r-seccion'); if (mv.dataset.mv === '-1' && s.previousElementSibling) s.parentNode.insertBefore(s, s.previousElementSibling); if (mv.dataset.mv === '1' && s.nextElementSibling) s.parentNode.insertBefore(s.nextElementSibling, s); marcar(); }
    if (e.target.closest('#r-add-canal')) { const n = $$('#r-canales tr').length + 1; $('#r-canales').insertAdjacentHTML('beforeend', String(filaCanal({ canal: n }))); $('#r-canales').lastElementChild.querySelector('[data-c="instrumento"]').focus(); marcar(); }
    if (e.target.closest('[data-del-fila]')) { e.target.closest('tr, .lrow').remove(); marcar(); }
    const ap = e.target.closest('[data-add-par]'); if (ap) { $(`#r-${ap.dataset.addPar} .lrows`).insertAdjacentHTML('beforeend', String(filaPar(ap.dataset.addPar))); marcar(); }
    if (e.target.closest('#r-pegar-canales')) $('#r-pegar').hidden = !$('#r-pegar').hidden;
    if (e.target.closest('#r-pegar-ok')) {
      const filas = $('#r-pegar-txt').value.split('\n').map((l) => l.split(/\t|;/).map((x) => x.trim())).filter((c) => c.some(Boolean));
      filas.forEach((c) => { const num = /^\d+([-–/]\d+)?$/.test(c[0]); const [canal, instrumento, micro, posicion, soporte, notas] = num ? c : [$$('#r-canales tr').length + 1, ...c]; $('#r-canales').insertAdjacentHTML('beforeend', String(filaCanal({ canal, instrumento, micro, posicion, soporte, notas }))); });
      $('#r-pegar-txt').value = ''; $('#r-pegar').hidden = true; marcar(); toast(`${filas.length} canales añadidos`);
    }
    if (e.target.closest('#r-pdf-quitar')) { quitarPdf = true; pdfNuevo = null; setHTML($('#r-pdf-estado'), h`<span class="muted">El PDF se quitará al guardar.</span>`); marcar(); }
  });
  $('#r-pdf').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) return toast('Tiene que ser un PDF', 'error');
    if (f.size > MAX_PDF) return toast('El PDF pesa más de 5 MB. Comprímelo y vuelve a intentarlo.', 'error');
    pdfNuevo = f; quitarPdf = false; setHTML($('#r-pdf-estado'), h`Se adjuntará: <strong>${f.name}</strong> (${Math.round(f.size / 1024)} KB)`); marcar();
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const nombre = $('#r-nombre').value.trim(); if (!nombre) { $('#r-nombre').focus(); return toast('Ponle nombre al rider', 'error'); }
    const leer = (row) => Object.fromEntries($$('[data-c]', row).map((i) => [i.dataset.c, i.value.trim().slice(0, 300)]));
    const datos = {
      nombre: nombre.slice(0, 200), version: $('#r-version').value.trim().slice(0, 60), intro: $('#r-intro').value.trim().slice(0, 3000),
      tiempos: Object.fromEntries($$('[data-t]', form).map((i) => [i.dataset.t, i.value.trim().slice(0, 1000)])),
      secciones: $$('.r-seccion', form).map((s) => ({ id: s.dataset.sec, titulo: $('[data-s="titulo"]', s).value.trim().slice(0, 120) || 'Sección', texto: $('[data-s="texto"]', s).value.trim().slice(0, 8000) })),
      canales: $$('#r-canales tr').map(leer).filter((c) => c.instrumento || c.micro).slice(0, 128),
      plot: { ancho: r.plot.ancho, fondo: r.plot.fondo, items: r.plot.items.map((i) => ({ ...i, x: +(+i.x).toFixed(2), y: +(+i.y).toFixed(2) })) },
      miembros: $$('#r-miembros .lrow').map(leer).filter((x) => x.nombre).slice(0, 40),
      contactos: $$('#r-contactos .lrow').map(leer).filter((x) => x.nombre || x.funcion).slice(0, 40),
      pdf: quitarPdf ? null : (r.pdf || null)
    };
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try {
      const id = await guardarRider(g, rid, datos);
      if (pdfNuevo) { toast('Subiendo PDF…'); const info = await subirPdf(g, id, pdfNuevo, r.pdf); await interno.escribir(F.updateDoc(refRider(g, id), { pdf: info, ...interno.firma() })); }
      if (quitarPdf && r.pdf) for (let i = 0; i < r.pdf.partes; i++) await interno.escribir(F.deleteDoc(refParte(g, id, i)));
      form.removeAttribute('data-cambiado'); toast('Rider guardado'); ir(`/rider/${g.id}/${id}`);
    } catch (er) { btn.disabled = false; toast('No se pudo guardar: ' + (er.code || er.message), 'error'); }
  };
}
