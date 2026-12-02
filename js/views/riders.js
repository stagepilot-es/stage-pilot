// Repositorio de riders de cada banda: rider técnico y de hospitality totalmente personalizable
// (secciones libres), lista de canales, stage plot dibujado a mano, contactos, miembros y el rider en PDF.
// Datos: oficinas/{oid}/grupos/{gid}/riders/{rid}  (+ /pdf/p0…pN con el PDF en base64 por trozos)
import { h, raw, setHTML, $, $$, toast, confirmar, ir, uid, telHref } from '../util.js';
import { ico } from '../iconos.js';
import { state, interno, gruposVisibles, permisoBanda, registrar } from '../db.js';
import { estiloInline, imgSrc, SIMBOLO } from '../marca.js';
import { lanzarImpresion, cabeceraOficinaPrint, estiloImpresion } from '../export.js';
import { svgPlot, abrirEditorPlot, ELEMENTOS } from './stageplot.js';
export { svgPlot };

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
export const TIPOS_PLOT = ELEMENTOS; // compatibilidad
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
  for (const a of r.adjuntos || []) await borrarAdjunto(g, r.id, a);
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
// ---------- Adjuntos (plano de iluminación, planos, input list…) ----------
export const TIPOS_ADJUNTO = { luces: 'Plano de iluminación', escenario: 'Plano de escenario', input: 'Input list', patch: 'Patch / DMX', otro: 'Otro documento' };
const refAdj = (g, rid, aid, i) => F.doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'riders', rid, 'adjuntos', `${aid}-${i}`);
const MAX_ADJ = 5 * 1024 * 1024;
async function aDataURL(archivo) {
  const leer = (f) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result)); fr.onerror = rej; fr.readAsDataURL(f); });
  // Fotos grandes: se reducen a 2400 px para que ocupen menos (los PDF y las imágenes pequeñas van tal cual)
  if (/^image\/(jpeg|png|webp)$/.test(archivo.type) && archivo.size > 1.5 * 1024 * 1024) {
    const url = URL.createObjectURL(archivo); const img = new Image();
    await new Promise((res, rej) => { img.onload = res; img.onerror = rej; img.src = url; });
    const f = Math.min(1, 2400 / Math.max(img.width, img.height)); const cv = document.createElement('canvas'); cv.width = Math.round(img.width * f); cv.height = Math.round(img.height * f);
    cv.getContext('2d').drawImage(img, 0, 0, cv.width, cv.height); URL.revokeObjectURL(url);
    return cv.toDataURL('image/jpeg', 0.85);
  }
  return leer(archivo);
}
async function subirAdjunto(g, rid, { archivo, tipo }) {
  const datos = await aDataURL(archivo);
  const aid = Math.random().toString(36).slice(2, 10);
  const partes = Math.ceil(datos.length / TROZO);
  for (let i = 0; i < partes; i++) await interno.escribir(F.setDoc(refAdj(g, rid, aid, i), { datos: datos.slice(i * TROZO, (i + 1) * TROZO), ...interno.firma() }));
  return { id: aid, tipo, nombre: archivo.name.slice(0, 120), mime: datos.slice(5, datos.indexOf(';')).slice(0, 60), bytes: Math.round(datos.length * 0.75), partes };
}
async function borrarAdjunto(g, rid, a) { for (let i = 0; i < (a.partes || 0); i++) await interno.escribir(F.deleteDoc(refAdj(g, rid, a.id, i))); }
const cacheAdj = new Map();
export async function leerAdjunto(g, rid, a) {
  const k = `${rid}/${a.id}`; if (cacheAdj.has(k)) return cacheAdj.get(k);
  let d = ''; for (let i = 0; i < a.partes; i++) { const s = await F.getDoc(refAdj(g, rid, a.id, i)); d += s.data()?.datos || ''; }
  if (!/^data:(image\/(png|jpeg|webp|gif)|application\/pdf);base64,/.test(d)) throw new Error('Adjunto dañado o de un tipo no admitido');
  cacheAdj.set(k, d); return d;
}
function abrirDataURL(d, nombre) {
  const [cab, b64] = d.split(','); const bin = atob(b64); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  const url = URL.createObjectURL(new Blob([bytes], { type: cab.slice(5, cab.indexOf(';')) }));
  const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; a.download = nombre || 'adjunto'; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(url), 60000);
}
// Pinta las imágenes de los adjuntos dentro de un contenedor (vista y vista de impresión)
async function cargarImagenesAdjuntos(root, g, r) {
  for (const a of (r.adjuntos || []).filter((x) => /^image\//.test(x.mime))) {
    const box = root.querySelector(`[data-adj-img="${a.id}"]`); if (!box) continue;
    try { const d = await leerAdjunto(g, r.id, a); setHTML(box, h`<img src="${d}" alt="${TIPOS_ADJUNTO[a.tipo] || a.nombre}" class="adj-img">`); } catch (e) { setHTML(box, h`<p class="muted">${e.message}</p>`); }
  }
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
  cargarImagenesAdjuntos(main, g, r);
  main.querySelector('.rider-cuerpo').onclick = async (e) => {
    const b = e.target.closest('[data-adj-abrir]'); if (!b) return;
    const a = r.adjuntos.find((x) => x.id === b.dataset.adjAbrir);
    try { abrirDataURL(await leerAdjunto(g, r.id, a), a.nombre); } catch (er) { toast(er.message, 'error'); }
  };
  main.querySelector('.acciones').onclick = async (e) => {
    const a = e.target.closest('[data-acc]')?.dataset.acc; if (!a) return;
    if (a === 'imprimir') imprimirRider(r, g);
    if (a === 'pdf') abrirPdf(g, r).catch((er) => toast(er.message, 'error'));
    if (a === 'duplicar') { const { id, pdf, adjuntos: _adj, ...resto } = r; try { const nid = await guardarRider(g, null, { ...resto, nombre: r.nombre + ' (copia)', pdf: null, adjuntos: [] }); toast('Rider duplicado'); ir(`/rider/${g.id}/${nid}/editar`); } catch (er) { toast(er.message, 'error'); } }
    if (a === 'borrar' && await confirmar('Borrar rider', `¿Borrar «${r.nombre}»? No se puede deshacer.`, 'Borrar', 'danger')) {
      try { await borrarRider(g, r); toast('Rider borrado'); ir('/riders?grupo=' + g.id); } catch (er) { toast(er.message, 'error'); }
    }
  };
}

export function cuerpoRider(r, g, opc = {}) {
  const t = r.tiempos || {};
  const tiempos = [['Descarga', t.descarga], ['Montaje', t.montaje], ['Prueba de sonido', t.prueba], ['Show', t.show], ['Desmontaje', t.desmontaje]].filter(([, v]) => v);
  const vacio = !r.intro && !tiempos.length && !t.notas && !(r.secciones || []).some((x) => x.texto) && !r.canales?.length && !r.plot?.items?.length && !r.adjuntos?.length && !r.miembros?.length && !r.contactos?.length;
  const apartados = {
    tiempos: tiempos.length || t.notas ? h`<section class="caja"><h2>Montaje, prueba y show</h2><div class="r-tiempos">${tiempos.map(([k, v]) => h`<div><strong>${v}${/^\d+$/.test(String(v)) ? ' min' : ''}</strong><span>${k}</span></div>`)}</div>${t.notas ? h`<p class="pre">${t.notas}</p>` : ''}</section>` : '',
    ...Object.fromEntries((r.secciones || []).filter((x) => x.texto).map((x) => ['sec:' + x.id, h`<section class="caja"><h2>${x.titulo}</h2><p class="pre">${x.texto}</p></section>`])),
    canales: r.canales?.length ? h`<section class="caja ancha ${r.canales.length > 32 ? 'canales-larga' : ''}"><h2>Lista de canales</h2><div class="tabla-scroll"><table class="tabla canales"><thead><tr><th>Canal</th><th>Instrumento</th><th>Micro</th><th>Posición</th><th>Soporte</th><th>Notas</th></tr></thead>
      <tbody>${r.canales.map((c) => h`<tr><td class="num">${c.canal}</td><td><strong>${c.instrumento}</strong></td><td>${c.micro}</td><td>${c.posicion}</td><td>${c.soporte}</td><td>${c.notas}</td></tr>`)}</tbody></table></div></section>` : '',
    plot: r.plot?.items?.length ? h`<section class="caja ancha sp-vista"><h2>Stage plot</h2>${svgPlot(r.plot, { tema: opc.tema })}</section>` : '',
    adjuntos: h`${(r.adjuntos || []).map((a) => h`<section class="caja ancha adj-sec"><h2>${TIPOS_ADJUNTO[a.tipo] || 'Adjunto'}</h2>
      ${/^image\//.test(a.mime) ? h`<div data-adj-img="${a.id}" class="adj-marco"><p class="muted">Cargando imagen…</p></div>` : h`<p>📎 ${a.nombre} <span class="muted">(${Math.round(a.bytes / 1024)} KB)</span></p>`}
      <p class="no-print"><button type="button" class="btn sm" data-adj-abrir="${a.id}">${/^image\//.test(a.mime) ? 'Ver a tamaño completo' : 'Abrir PDF'}</button></p></section>`)}`,
    miembros: r.miembros?.length ? h`<section class="caja"><h2>${g.nombre} son</h2><ul class="simple">${r.miembros.map((x) => h`<li><strong>${x.nombre}</strong> ${x.funcion ? h`<span class="muted">${x.funcion}</span>` : ''}</li>`)}</ul></section>` : '',
    contactos: r.contactos?.length ? h`<section class="caja"><h2>Contacto</h2><ul class="contactos">${r.contactos.map((c) => h`<li><strong>${c.funcion}</strong> ${c.nombre}<div>${c.telefono ? h`<a class="link-ico" href="${telHref(c.telefono)}">${ico('tel')}${c.telefono}</a>` : ''} ${c.email ? h`<a class="link-ico" href="mailto:${c.email}">${ico('mail')}${c.email}</a>` : ''}</div></li>`)}</ul></section>` : ''
  };
  return h`
    ${vacio ? h`<p class="vacio">Este rider aún está vacío. Pulsa «Editar» para añadir secciones, canales, el stage plot o el plano de iluminación.</p>` : ''}
    ${r.intro ? h`<p class="pre rider-intro">${r.intro}</p>` : ''}
    ${ordenRider(r).map((k) => apartados[k] || '')}`;
}

// ---------- Orden de los apartados (lo elige quien edita el rider) ----------
export const FIJOS_RIDER = { tiempos: 'Montaje, prueba y show', canales: 'Lista de canales', plot: 'Stage plot', adjuntos: 'Plano de iluminación y adjuntos', miembros: 'Miembros', contactos: 'Contacto' };
export function ordenRider(r, secciones = r.secciones || []) {
  const base = ['tiempos', ...secciones.map((x) => 'sec:' + x.id), 'canales', 'plot', 'adjuntos', 'miembros', 'contactos'];
  const validas = new Set(base);
  const elegido = (Array.isArray(r.orden) ? r.orden : []).filter((k, i, a) => validas.has(k) && a.indexOf(k) === i);
  // Lo que no estaba en el orden guardado (p. ej. una sección nueva) va detrás de su vecino anterior
  for (const k of base) if (!elegido.includes(k)) { const prev = base[base.indexOf(k) - 1]; const i = prev ? elegido.indexOf(prev) : -1; elegido.splice(i + 1, 0, k); }
  return elegido;
}

export async function imprimirRider(r, g) {
  const ei = estiloImpresion(g.id);
  setHTML($('#print'), h`<div class="p-hoja p-rider ${ei.clase}" style="${ei.estilo}">
    ${cabeceraOficinaPrint(g.id, 'Rider técnico')}
    <div class="p-cab">${imgSrc(g.logo) ? h`<img src="${imgSrc(g.logo)}" alt="" class="p-logo">` : h`<div class="p-mt">${SIMBOLO}</div>`}<div><h1>${r.nombre}</h1><p>${[g.nombre, r.version].filter(Boolean).join(' · ')}</p></div></div>
    ${cuerpoRider(r, g, { tema: 'claro' })}</div>`);
  if ((r.adjuntos || []).some((a) => /^image\//.test(a.mime))) { toast('Preparando los planos…'); await cargarImagenesAdjuntos($('#print'), g, r); }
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
  let adjuntos = [...(r.adjuntos || [])], adjNuevos = [], adjQuitar = [];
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
      <fieldset><legend>Stage plot</legend>
        <div id="r-plot-prev" class="sp-previa"></div>
        <div class="fila-btn"><button type="button" class="btn primary" id="r-plot-abrir">🎛 Abrir el editor de stage plot (pantalla completa)</button></div>
        <p class="muted mini">Más de 100 instrumentos y elementos, etiquetas de dos líneas, colores, giro libre, tarimas con altura, leyenda numerada, plantillas y descarga en PNG.</p></fieldset>
      <fieldset><legend>Miembros</legend><div class="lista" id="r-miembros"><div class="lrows">${r.miembros.map((x) => filaPar('miembros', x))}</div></div><button type="button" class="btn ghost sm" data-add-par="miembros">+ Añadir miembro</button></fieldset>
      <fieldset><legend>Contactos</legend><div class="lista" id="r-contactos"><div class="lrows">${r.contactos.map((x) => filaPar('contactos', x))}</div></div><button type="button" class="btn ghost sm" data-add-par="contactos">+ Añadir contacto</button></fieldset>
      <fieldset><legend>Plano de iluminación y otros adjuntos</legend>
        <ul class="adj-lista" id="r-adj-lista"></ul>
        <div class="campos"><label class="campo"><span>Tipo</span><select id="r-adj-tipo">${Object.entries(TIPOS_ADJUNTO).map(([k, t]) => h`<option value="${k}">${t}</option>`)}</select></label>
          <label class="campo"><span>Archivo</span><label class="btn sm"><input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" id="r-adj" hidden> 📎 Adjuntar imagen o PDF</label></label>
          <p class="medidas campo full">📐 Imagen JPG, PNG o WebP (hasta 25 MB; si pasa de 1,5 MB se reduce a 2400 px) o PDF de hasta 5 MB. Máximo 8 adjuntos. Los planos se imprimen mejor en horizontal (A4 apaisado, 3508 × 2480 px).</p></div>
        <p class="muted mini">Imagen (JPG, PNG) o PDF de hasta 5 MB. Las imágenes salen dentro del rider y en la versión para imprimir.</p></fieldset>
      <fieldset data-sin-estado><legend>Orden de los apartados</legend>
        <p class="muted mini">Así salen en el rider y al imprimirlo. Usa las flechas para subir o bajar cada apartado.</p>
        <ol class="r-orden" id="r-orden"></ol></fieldset>
      <fieldset><legend>Rider en PDF</legend>
        <p id="r-pdf-estado">${r.pdf ? h`Adjunto: <strong>${r.pdf.nombre}</strong> (${Math.round(r.pdf.bytes / 1024)} KB) <button type="button" class="btn sm ghost danger" id="r-pdf-quitar">Quitar</button>` : h`<span class="muted">Sin PDF adjunto.</span>`}</p>
        <label class="btn sm"><input type="file" accept="application/pdf" id="r-pdf" hidden> 📎 ${r.pdf ? 'Cambiar PDF' : 'Adjuntar PDF'}</label>
        <p class="medidas">📐 PDF de hasta 5 MB.</p>
        <p class="muted mini">Máximo 5 MB. Lo podrá abrir cualquiera de la banda y de la oficina.</p></fieldset>
      <div class="barra-guardar"><button class="btn primary" type="submit">${ico('guardar')}<span>Guardar rider</span></button></div>
    </form></div>`);
  const form = $('#f-rider');
  const marcar = () => form.setAttribute('data-cambiado', '1');
  const previa = () => setHTML($('#r-plot-prev'), r.plot.items.length ? svgPlot(r.plot) : h`<p class="vacio">Aún no hay stage plot. Ábrelo y empieza con una plantilla o añadiendo instrumentos.</p>`);
  previa();
  $('#r-plot-abrir').onclick = () => abrirEditorPlot(r.plot, (nuevo) => { r.plot = nuevo; previa(); marcar(); });
  $('#r-plot-prev').onclick = () => $('#r-plot-abrir').click();
  // Orden de los apartados: se sincroniza con las secciones (añadir, quitar o moverlas con sus flechas)
  let orden = ordenRider(r);
  const secsDom = () => $$('.r-seccion', form).map((x) => ({ id: x.dataset.sec, titulo: $('[data-s="titulo"]', x).value.trim() || 'Sección' }));
  const sincronizarOrden = () => {
    // Los huecos que ocupaban las secciones se rellenan en el orden de la lista de secciones;
    // las nuevas van detrás de la última sección y las quitadas desaparecen
    const ids = secsDom().map((x) => 'sec:' + x.id);
    const pos = orden.map((k, i) => (k.startsWith('sec:') ? i : -1)).filter((i) => i >= 0);
    const out = orden.slice();
    pos.forEach((p, j) => { out[p] = ids[j] || null; });
    const res = out.filter(Boolean), extra = ids.slice(pos.length);
    if (extra.length) { const tras = pos.length ? res.indexOf(ids[pos.length - 1]) : res.indexOf('tiempos'); res.splice(tras + 1, 0, ...extra); }
    orden = res;
  };
  const pintarOrden = () => {
    const tit = Object.fromEntries(secsDom().map((x) => ['sec:' + x.id, x.titulo]));
    orden = orden.filter((k) => !k.startsWith('sec:') || tit[k]);
    setHTML($('#r-orden'), h`${orden.map((k, i) => h`<li data-k="${k}"><span>${tit[k] || FIJOS_RIDER[k] || k}</span>
      <button type="button" class="ico-btn" data-ord="-1" aria-label="Subir" ${i ? '' : 'disabled'}>↑</button><button type="button" class="ico-btn" data-ord="1" aria-label="Bajar" ${i < orden.length - 1 ? '' : 'disabled'}>↓</button></li>`)}`);
  };
  pintarOrden();
  $('#r-orden').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ord]'); if (!b) return;
    const k = b.closest('li').dataset.k, i = orden.indexOf(k), j = i + Number(b.dataset.ord);
    if (j < 0 || j >= orden.length) return;
    [orden[i], orden[j]] = [orden[j], orden[i]];
    // Si se cruzan dos secciones, se mueven también en la lista de secciones (así todo queda igual)
    if (k.startsWith('sec:') && orden[i].startsWith('sec:')) {
      const a = $(`.r-seccion[data-sec="${k.slice(4)}"]`, form), o = $(`.r-seccion[data-sec="${orden[i].slice(4)}"]`, form);
      if (a && o) { if (j > i) o.after(a); else o.before(a); }
    }
    marcar(); pintarOrden();
  });
  $('#r-secciones').addEventListener('input', (e) => { if (e.target.matches('[data-s="titulo"]')) pintarOrden(); });
  form.addEventListener('input', marcar);
  form.addEventListener('click', (e) => {
    if (e.target.closest('#r-add-sec, [data-del-sec], .r-seccion [data-mv]')) setTimeout(() => { sincronizarOrden(); pintarOrden(); }, 0);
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
  const pintarAdj = () => setHTML($('#r-adj-lista'), [...adjuntos.map((a) => ({ ...a, guardado: true })), ...adjNuevos.map((a, i) => ({ id: 'n' + i, tipo: a.tipo, nombre: a.archivo.name, bytes: a.archivo.size, nuevo: true }))].map((a) => h`<li>
    <strong>${TIPOS_ADJUNTO[a.tipo] || 'Adjunto'}</strong> · ${a.nombre} <span class="muted">(${Math.round(a.bytes / 1024)} KB)${a.nuevo ? ' · se subirá al guardar' : ''}</span>
    <button type="button" class="ico-btn danger" data-adj-quitar="${a.id}" aria-label="Quitar ${a.nombre}">✕</button></li>`));
  pintarAdj();
  $('#r-adj-lista').onclick = (e) => {
    const b = e.target.closest('[data-adj-quitar]'); if (!b) return;
    const id = b.dataset.adjQuitar;
    if (id.startsWith('n') && !adjuntos.some((a) => a.id === id)) adjNuevos.splice(+id.slice(1), 1); else { adjQuitar.push(adjuntos.find((a) => a.id === id)); adjuntos = adjuntos.filter((a) => a.id !== id); }
    pintarAdj(); marcar();
  };
  $('#r-adj').onchange = (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!/^(image\/(png|jpeg|webp)|application\/pdf)$/.test(f.type)) return toast('Tiene que ser una imagen JPG, PNG o WebP, o un PDF', 'error');
    if (f.size > MAX_ADJ && f.type === 'application/pdf') return toast('El PDF pesa más de 5 MB. Comprímelo y vuelve a intentarlo.', 'error');
    if (f.size > 25 * 1024 * 1024) return toast('La imagen es demasiado grande (máx. 25 MB; se reduce al subirla)', 'error');
    if (adjuntos.length + adjNuevos.length >= 8) return toast('Máximo 8 adjuntos por rider', 'error');
    adjNuevos.push({ archivo: f, tipo: $('#r-adj-tipo').value }); pintarAdj(); marcar();
  };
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
      plot: { ...r.plot, items: r.plot.items.map((i) => ({ ...i, x: +(+i.x).toFixed(2), y: +(+i.y).toFixed(2) })) },
      miembros: $$('#r-miembros .lrow').map(leer).filter((x) => x.nombre).slice(0, 40),
      contactos: $$('#r-contactos .lrow').map(leer).filter((x) => x.nombre || x.funcion).slice(0, 40),
      pdf: quitarPdf ? null : (r.pdf || null), adjuntos,
      orden: ordenRider({ orden }, $$('.r-seccion', form).map((x) => ({ id: x.dataset.sec })))
    };
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try {
      const id = await guardarRider(g, rid, datos);
      if (pdfNuevo) { toast('Subiendo PDF…'); const info = await subirPdf(g, id, pdfNuevo, r.pdf); await interno.escribir(F.updateDoc(refRider(g, id), { pdf: info, ...interno.firma() })); }
      if (adjNuevos.length || adjQuitar.length) {
        for (const a of adjQuitar) await borrarAdjunto(g, id, a).catch(() => {});
        const subidos = [];
        for (const [i, a] of adjNuevos.entries()) { toast(`Subiendo adjunto ${i + 1} de ${adjNuevos.length}…`); subidos.push(await subirAdjunto(g, id, a)); }
        await interno.escribir(F.updateDoc(refRider(g, id), { adjuntos: [...adjuntos, ...subidos], ...interno.firma() }));
      }
      if (quitarPdf && r.pdf) for (let i = 0; i < r.pdf.partes; i++) await interno.escribir(F.deleteDoc(refParte(g, id, i)));
      form.removeAttribute('data-cambiado'); toast('Rider guardado'); ir(`/rider/${g.id}/${id}`);
    } catch (er) { btn.disabled = false; toast('No se pudo guardar: ' + (er.code || er.message), 'error'); }
  };
}
