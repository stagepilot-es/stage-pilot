// Repositorio de riders de cada banda: rider técnico y de hospitality totalmente personalizable
// (secciones libres), lista de canales, stage plot dibujado a mano, contactos, miembros y el rider en PDF.
// Datos: oficinas/{oid}/grupos/{gid}/riders/{rid}  (+ /pdf/p0…pN con el PDF en base64 por trozos)
import { h, raw, setHTML, $, $$, toast, confirmar, ir, uid, telHref } from '../util.js';
import { ico } from '../iconos.js';
import { state, interno, gruposVisibles, permisoBanda, registrar } from '../db.js';
import { estiloInline, imgSrc, opcionesLista, letraOk, alinearOk } from '../marca.js';
import { lanzarImpresion, marcaHoja } from '../export.js';
import { nombrePdf } from '../impresion.js';
import { svgPlot, abrirEditorPlot, ELEMENTOS } from './stageplot.js';
import { SECCIONES_BASE, TIPOS_ADJUNTO, FIJOS_RIDER, FAMILIAS, LETRAS, ALINEAR, letraRider, alinearRider, FAM_FIJO, familiaSeccion, familiaAdjunto, ordenRider, cuerpoRider, riderImpreso, DISENO, disenoRider, esPortada, portadaDe, pieRider } from '../rider-cuerpo.js';
import { montarPrevia } from '../rider-previa.js';
export { SECCIONES_BASE, TIPOS_ADJUNTO, FIJOS_RIDER, ordenRider, cuerpoRider };
import { montarCajaTecnico, publicarTecnico, borrarCopia } from '../rider-enlace.js';
export { svgPlot };

const { F } = interno;
const colRiders = (g) => F.collection(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'riders');
const refRider = (g, rid) => F.doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'riders', rid);
const refParte = (g, rid, i) => F.doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'riders', rid, 'pdf', 'p' + i);
const TROZO = 800000;          // caracteres base64 por documento (< 1 MiB)
const MAX_PDF = 5 * 1024 * 1024; // 5 MB

export const puedeRiders = (g) => !!g && permisoBanda(g.oficinaId, g.id, 'riders');

// ---------- Plantilla (inspirada en un rider real de gira) ----------
export const TIPOS_PLOT = ELEMENTOS; // compatibilidad
export function riderVacio(g) {
  return {
    nombre: `Rider ${g?.nombre || ''} ${new Date().getFullYear()}`.trim(), version: '', intro: '',
    tiempos: { descarga: '', montaje: '', prueba: '', show: '', desmontaje: '', notas: '' },
    secciones: SECCIONES_BASE.map(([titulo, ayuda, familia]) => ({ id: uid(), titulo, texto: '', ayuda, familia })),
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
  if (r.tecnico) await borrarCopia(r.tecnico); // el enlace del técnico deja de funcionar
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
    <header class="ficha-cab">${imgSrc(g.logo) ? h`<img class="rider-logo" src="${imgSrc(g.logo)}" alt="">` : ''}<div><h1>${r.nombre}</h1><p class="sub">${[r.titulo && r.titulo !== r.nombre ? r.titulo : '', g.nombre, r.version].filter(Boolean).join(' · ')}</p></div></header>
    <div class="acciones">
      ${puedeRiders(g) ? h`<a class="btn primary" href="#/rider/${g.id}/${r.id}/editar">${ico('editar')}<span>Editar</span></a>` : ''}
      <button class="btn" type="button" data-acc="imprimir">${ico('imprimir')}<span>PDF / Imprimir</span></button>
      ${r.pdf ? h`<button class="btn" type="button" data-acc="pdf">📎 <span>Abrir PDF original</span></button>` : ''}
      ${puedeRiders(g) ? h`<button class="btn" type="button" data-acc="duplicar">${ico('copiar')}<span>Duplicar</span></button>
        <button class="btn danger" type="button" data-acc="borrar">${ico('borrar')}<span>Borrar</span></button>` : ''}
    </div>
    ${puedeRiders(g) ? h`<section class="caja" id="caja-tecnico"><h2>Enlace para el técnico de la sala</h2><div id="tec-cuerpo"><p class="muted">Cargando…</p></div></section>` : ''}
    <div class="rider-cuerpo">${cuerpoRider(r, g)}</div>
  </div>`);
  if (puedeRiders(g)) montarCajaTecnico($('#tec-cuerpo'), g, r).catch(() => {});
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
    if (a === 'duplicar') { const { id, pdf, adjuntos: _adj, tecnico: _tec, ...resto } = r; try { const nid = await guardarRider(g, null, { ...resto, nombre: r.nombre + ' (copia)', pdf: null, adjuntos: [] }); toast('Rider duplicado'); ir(`/rider/${g.id}/${nid}/editar`); } catch (er) { toast(er.message, 'error'); } }
    if (a === 'borrar' && await confirmar('Borrar rider', `¿Borrar «${r.nombre}»? No se puede deshacer.`, 'Borrar', 'danger')) {
      try { await borrarRider(g, r); toast('Rider borrado'); ir('/riders?grupo=' + g.id); } catch (er) { toast(er.message, 'error'); }
    }
  };
}

export async function imprimirRider(r, g) {
  setHTML($('#print'), riderImpreso(r, g, marcaHoja({ grupoId: g.id })));
  if ((r.adjuntos || []).some((a) => /^image\//.test(a.mime))) { toast('Preparando los planos…'); await cargarImagenesAdjuntos($('#print'), g, r); }
  lanzarImpresion(nombrePdf('Rider', g.nombre));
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
  <div class="con-btn"><input data-s="titulo" value="${s.titulo}" aria-label="Título del apartado" class="r-sec-tit">
    <select data-s="familia" aria-label="Familia del apartado" title="Mover a otra familia">${Object.entries(FAMILIAS).map(([k, t]) => h`<option value="${k}" ${familiaSeccion(s) === k ? 'selected' : ''}>${t}</option>`)}</select>
    <button type="button" class="ico-btn danger" data-del-sec aria-label="Quitar apartado">✕</button></div>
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
  let adjuntos = (r.adjuntos || []).filter((a) => !esPortada(a)), adjNuevos = [], adjQuitar = [];
  // Portada (v3.50): la guardada, la nueva elegida (se sube al guardar) y si se quita
  let portada = portadaDe(r), portadaNueva = null;
  const pdfOcultos = new Set(Array.isArray(r.pdfOcultos) ? r.pdfOcultos : []);
  const dis = disenoRider(r);
  const opcDis = (k) => Object.entries(DISENO[k]).map(([v, t]) => h`<option value="${v}" ${dis[k] === v ? 'selected' : ''}>${t}</option>`);
  const MAX_ARCH = 8; // entre planos y portada (lo limitan las reglas)
  const nArch = () => adjuntos.length + adjNuevos.length + (portada || portadaNueva ? 1 : 0);
  const t = r.tiempos || {};
  setHTML(main, h`<div class="pagina rider-editor con-previa" style="${g.marca?.estetica ? estiloInline(g.marca) : ''}">
    <a href="#/riders?grupo=${g.id}" class="volver">${ico('atras')} Riders</a>
    <h1 class="titulo">${rid ? 'Editar rider' : 'Nuevo rider'} · ${g.nombre}</h1>
    <div class="pestanas r-ed-pestanas" role="tablist"><button type="button" class="activa" data-ver="editar" role="tab" aria-selected="true">Editar</button><button type="button" data-ver="previa" role="tab" aria-selected="false">Vista previa</button></div>
    <div class="r-ed-rejilla" data-ver="editar">
    <form id="f-rider" class="form" novalidate>
      <fieldset><legend>Datos del rider</legend><div class="campos">
        <label class="campo full"><span>Nombre del rider *</span><input id="r-nombre" value="${r.nombre}" maxlength="200" required></label>
        <label class="campo full"><span>Título del rider (portada y PDF)</span><input id="r-titulo" value="${r.titulo || ''}" maxlength="120" placeholder="${r.nombre}"></label>
        <label class="campo"><span>Subtítulo</span><input id="r-subtitulo" value="${r.subtitulo || ''}" maxlength="120" placeholder="p. ej. Gira de salas"></label>
        <label class="campo"><span>Versión / temporada</span><input id="r-version" value="${r.version || ''}" placeholder="p. ej. 2026–2027"></label>
        <label class="campo"><span>Tipo de letra</span><select id="r-letra">${opcionesLista(LETRAS, letraRider(r), 'La de la oficina')}</select></label>
        <label class="campo"><span>Alineación del texto</span><select id="r-alinear">${opcionesLista(ALINEAR, alinearRider(r), 'La de la oficina')}</select></label>
        <label class="campo full"><span>Introducción</span><textarea id="r-intro" rows="2" placeholder="Un saludo y agradecimiento al equipo local…">${r.intro || ''}</textarea></label>
      </div></fieldset>
      <fieldset id="r-ed-diseno"><legend>Portada y diseño del PDF</legend>
        <p class="muted mini">Mira el resultado en la vista previa. Cada página lleva abajo su número, la banda y la oficina.</p>
        <div class="campos">
          <label class="campo"><span>Portada</span><select id="r-d-portada">${opcDis('portada')}</select></label>
          <label class="campo"><span>Imagen de portada</span><span class="fila-btn"><label class="btn sm"><input type="file" accept="image/png,image/jpeg,image/webp" id="r-portada" hidden> ${ico('mas1')} <span id="r-portada-txt">${portada ? 'Cambiar imagen' : 'Elegir imagen'}</span></label>
            <button type="button" class="btn sm ghost danger" id="r-portada-quitar" ${portada ? '' : 'hidden'}>Quitar</button></span></label>
          <div class="campo full" id="r-portada-estado"></div>
          <label class="campo"><span>Imagen</span><select id="r-d-ajuste">${opcDis('ajuste')}</select></label>
          <label class="campo"><span>Posición del título</span><select id="r-d-posTitulo">${opcDis('posTitulo')}</select></label>
          <label class="campo"><span>Tamaño de letra</span><select id="r-d-tamano">${opcDis('tamano')}</select></label>
          <label class="campo"><span>Estilo de títulos y tablas</span><select id="r-d-estilo">${opcDis('estilo')}</select></label>
          <label class="campo"><span>Cabecera</span><select id="r-d-cabecera">${opcDis('cabecera')}</select></label>
          <label class="campo"><span>Familias</span><select id="r-d-familias">${opcDis('familias')}</select></label>
          <p class="medidas campo full">📐 Portada: imagen JPG, PNG o WebP en vertical (A4, 2480 × 3508 px). Hasta 25 MB; si pasa de 1,5 MB se reduce al subirla. Cuenta como uno de los 8 archivos del rider.</p>
        </div></fieldset>
      <fieldset id="r-ed-contactos"><legend>Contactos</legend><div class="lista" id="r-contactos"><div class="lrows">${r.contactos.map((x) => filaPar('contactos', x))}</div></div><button type="button" class="btn ghost sm" data-add-par="contactos">+ Añadir contacto</button></fieldset>
      <fieldset id="r-ed-tiempos"><legend>Montaje, prueba y show</legend><div class="campos">
        ${[['descarga', 'Descarga (min)'], ['montaje', 'Montaje (min)'], ['prueba', 'Prueba de sonido (min)'], ['show', 'Show (min)'], ['desmontaje', 'Desmontaje (min)']].map(([k, l]) => h`<label class="campo"><span>${l}</span><input data-t="${k}" value="${t[k] || ''}" inputmode="numeric"></label>`)}
        <label class="campo full"><span>Notas (backline propio, hands…)</span><textarea data-t="notas" rows="2">${t.notas || ''}</textarea></label>
      </div></fieldset>
      <p class="muted mini">Los contactos y los horarios salen los primeros. Después, el rider va por familias (sonido, luces, vídeo, hospitality y general) con sus apartados dentro. Cambia el nombre de un apartado, pásalo a otra familia, quítalo o añade los tuyos. Los vacíos no se imprimen.</p>
      ${Object.keys(FAMILIAS).map((fam) => h`<fieldset class="r-fam-ed" data-fam="${fam}" data-sin-tick><legend>${FAMILIAS[fam]}</legend>
        <div class="r-secciones" data-fam-secs="${fam}">${r.secciones.filter((s) => familiaSeccion(s) === fam).map(bloqueSeccion)}</div>
        <button type="button" class="btn ghost sm" data-add-sec="${fam}">+ Añadir apartado de ${FAMILIAS[fam].toLowerCase()}</button>
      ${fam === 'sonido' ? h`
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
      ` : ''}
      ${fam === 'general' ? h`
      <fieldset><legend>Miembros</legend><div class="lista" id="r-miembros"><div class="lrows">${r.miembros.map((x) => filaPar('miembros', x))}</div></div><button type="button" class="btn ghost sm" data-add-par="miembros">+ Añadir miembro</button></fieldset>
      ` : ''}
      </fieldset>`)}
      <fieldset><legend>Planos y adjuntos</legend><p class="muted mini">Cada plano sale en su familia: el de iluminación y el patch en luces, el de escenario y la input list en sonido, el de vídeo en vídeo.</p>
        <ul class="adj-lista" id="r-adj-lista"></ul>
        <div class="campos"><label class="campo"><span>Tipo</span><select id="r-adj-tipo">${Object.entries(TIPOS_ADJUNTO).map(([k, t]) => h`<option value="${k}">${t}</option>`)}</select></label>
          <label class="campo"><span>Archivo</span><label class="btn sm"><input type="file" accept="image/png,image/jpeg,image/webp,application/pdf" id="r-adj" hidden> 📎 Adjuntar imagen o PDF</label></label>
          <p class="medidas campo full">📐 Imagen JPG, PNG o WebP (hasta 25 MB; si pasa de 1,5 MB se reduce a 2400 px) o PDF de hasta 5 MB. Máximo 8 adjuntos. Los planos se imprimen mejor en horizontal (A4 apaisado, 3508 × 2480 px).</p></div>
        <p class="muted mini">Imagen (JPG, PNG) o PDF de hasta 5 MB. Las imágenes salen dentro del rider y en la versión para imprimir.</p></fieldset>
      <fieldset data-sin-estado><legend>Orden de los apartados</legend>
        <p class="muted mini">Así salen dentro de cada familia en el rider y al imprimirlo. Usa las flechas para subir o bajar cada apartado. Quita «PDF» a lo que no quieras en el PDF (en la app sigue saliendo).</p>
        <div class="r-orden" id="r-orden"></div></fieldset>
      <fieldset><legend>Rider en PDF</legend>
        <p id="r-pdf-estado">${r.pdf ? h`Adjunto: <strong>${r.pdf.nombre}</strong> (${Math.round(r.pdf.bytes / 1024)} KB) <button type="button" class="btn sm ghost danger" id="r-pdf-quitar">Quitar</button>` : h`<span class="muted">Sin PDF adjunto.</span>`}</p>
        <label class="btn sm"><input type="file" accept="application/pdf" id="r-pdf" hidden> 📎 ${r.pdf ? 'Cambiar PDF' : 'Adjuntar PDF'}</label>
        <p class="medidas">📐 PDF de hasta 5 MB.</p>
        <p class="muted mini">Máximo 5 MB. Lo podrá abrir cualquiera de la banda y de la oficina.</p></fieldset>
      <div class="barra-guardar"><button class="btn primary" type="submit">${ico('guardar')}<span>Guardar rider</span></button></div>
    </form>
    <section class="caja r-previa-caja" aria-label="Vista previa del PDF"><div class="r-previa-cab"><h2>Vista previa del PDF</h2><span class="muted mini" id="r-previa-pie"></span></div>
      <p class="muted mini">Así saldrá el PDF. Los saltos de página exactos se ven al descargarlo.</p>
      <div class="r-previa-marco" id="r-previa"></div></section>
    </div></div>`);
  const form = $('#f-rider');
  let refrescarPrevia = () => {};
  const marcar = () => { form.setAttribute('data-cambiado', '1'); refrescarPrevia(); };
  const previaPlot = () => setHTML($('#r-plot-prev'), r.plot.items.length ? svgPlot(r.plot) : h`<p class="vacio">Aún no hay stage plot. Ábrelo y empieza con una plantilla o añadiendo instrumentos.</p>`);
  previaPlot();
  $('#r-plot-abrir').onclick = () => abrirEditorPlot(r.plot, (nuevo) => { r.plot = nuevo; previaPlot(); marcar(); });
  $('#r-plot-prev').onclick = () => $('#r-plot-abrir').click();
  // Orden de los apartados, dentro de cada familia. «orden» es una sola lista; cada familia enseña los suyos.
  let orden = ordenRider(r);
  const secsDom = () => $$('.r-seccion', form).map((x) => ({ id: x.dataset.sec, titulo: $('[data-s="titulo"]', x).value.trim() || 'Apartado', familia: $('[data-s="familia"]', x).value }));
  const famsAdj = () => new Set([...adjuntos, ...adjNuevos].map(familiaAdjunto));
  const famDe = (k, secs) => (k.startsWith('sec:') ? secs.find((x) => 'sec:' + x.id === k)?.familia : FAM_FIJO[k]);
  const sincronizarOrden = () => {
    const secs = secsDom(), ids = secs.map((x) => 'sec:' + x.id);
    orden = orden.filter((k) => !k.startsWith('sec:') || ids.includes(k));
    // Las nuevas van detrás del último apartado de su familia
    for (const s of secs) {
      const k = 'sec:' + s.id; if (orden.includes(k)) continue;
      let i = -1; orden.forEach((o, j) => { if (famDe(o, secs) === s.familia) i = j; });
      orden.splice(i >= 0 ? i + 1 : orden.length, 0, k);
    }
  };
  const pintarOrden = () => {
    sincronizarOrden();
    const secs = secsDom(), tit = Object.fromEntries(secs.map((x) => ['sec:' + x.id, x.titulo])), fa = famsAdj();
    const deFam = (fam) => orden.filter((k) => (k === 'adjuntos' ? fa.has(fam) : famDe(k, secs) === fam));
    setHTML($('#r-orden'), h`${Object.keys(FAMILIAS).map((fam) => { const ks = deFam(fam); return ks.length ? h`<h4>${FAMILIAS[fam]}</h4><ol class="r-orden-lista" data-fam="${fam}">${ks.map((k, i) => h`<li data-k="${k}"><span>${tit[k] || FIJOS_RIDER[k] || k}</span>
      <label class="r-ord-pdf"><input type="checkbox" data-pdf-ver="${k}" ${pdfOcultos.has(k) ? '' : 'checked'}> PDF</label>
      <button type="button" class="ico-btn" data-ord="-1" aria-label="Subir" ${i ? '' : 'disabled'}>↑</button><button type="button" class="ico-btn" data-ord="1" aria-label="Bajar" ${i < ks.length - 1 ? '' : 'disabled'}>↓</button></li>`)}</ol>` : ''; })}`);
  };
  $('#r-orden').addEventListener('change', (e) => {
    const c = e.target.closest('[data-pdf-ver]'); if (!c) return;
    if (c.checked) pdfOcultos.delete(c.dataset.pdfVer); else pdfOcultos.add(c.dataset.pdfVer);
    marcar();
  });
  $('#r-orden').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ord]'); if (!b) return;
    // Se cambia con el vecino de la misma familia
    const vecinos = $$('li', b.closest('ol')).map((li) => li.dataset.k);
    const k = b.closest('li').dataset.k, p = vecinos.indexOf(k), otro = vecinos[p + Number(b.dataset.ord)];
    if (!otro) return;
    const i = orden.indexOf(k), j = orden.indexOf(otro);
    [orden[i], orden[j]] = [orden[j], orden[i]];
    // Si son dos apartados, también se mueven en el formulario (así todo queda igual)
    if (k.startsWith('sec:') && otro.startsWith('sec:')) {
      const a = $(`.r-seccion[data-sec="${k.slice(4)}"]`, form), o = $(`.r-seccion[data-sec="${otro.slice(4)}"]`, form);
      if (a && o && a.parentNode === o.parentNode) { if (Number(b.dataset.ord) > 0) o.after(a); else o.before(a); }
    }
    marcar(); pintarOrden();
  });
  pintarOrden();
  form.addEventListener('input', (e) => { if (e.target.matches('.r-seccion [data-s="titulo"]')) pintarOrden(); });
  // Pasar un apartado a otra familia
  form.addEventListener('change', (e) => {
    const sel = e.target.closest('.r-seccion [data-s="familia"]'); if (!sel) return;
    const s = sel.closest('.r-seccion'), destino = $(`[data-fam-secs="${sel.value}"]`, form);
    if (destino) { destino.appendChild(s); const k = 'sec:' + s.dataset.sec; orden = orden.filter((x) => x !== k); }
    marcar(); pintarOrden(); toast(`Pasado a ${FAMILIAS[sel.value]}`);
  });
  form.addEventListener('input', marcar);
  form.addEventListener('change', marcar);
  form.addEventListener('click', (e) => {
    const add = e.target.closest('[data-add-sec]');
    if (add) {
      const fam = add.dataset.addSec, s = { id: uid(), titulo: 'Nuevo apartado', texto: '', familia: fam };
      const cont = $(`[data-fam-secs="${fam}"]`, form); cont.insertAdjacentHTML('beforeend', String(bloqueSeccion(s)));
      cont.lastElementChild.querySelector('input').select(); marcar(); pintarOrden();
    }
    if (e.target.closest('[data-del-sec]')) { e.target.closest('.r-seccion').remove(); marcar(); pintarOrden(); }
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
    pintarAdj(); pintarOrden(); marcar();
  };
  $('#r-adj').onchange = (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!/^(image\/(png|jpeg|webp)|application\/pdf)$/.test(f.type)) return toast('Tiene que ser una imagen JPG, PNG o WebP, o un PDF', 'error');
    if (f.size > MAX_ADJ && f.type === 'application/pdf') return toast('El PDF pesa más de 5 MB. Comprímelo y vuelve a intentarlo.', 'error');
    if (f.size > 25 * 1024 * 1024) return toast('La imagen es demasiado grande (máx. 25 MB; se reduce al subirla)', 'error');
    if (nArch() >= MAX_ARCH) return toast('Máximo 8 archivos por rider, contando la portada', 'error');
    adjNuevos.push({ archivo: f, tipo: $('#r-adj-tipo').value }); pintarAdj(); pintarOrden(); marcar();
  };
  $('#r-pdf').onchange = (e) => {
    const f = e.target.files[0]; if (!f) return;
    if (f.type !== 'application/pdf' && !/\.pdf$/i.test(f.name)) return toast('Tiene que ser un PDF', 'error');
    if (f.size > MAX_PDF) return toast('El PDF pesa más de 5 MB. Comprímelo y vuelve a intentarlo.', 'error');
    pdfNuevo = f; quitarPdf = false; setHTML($('#r-pdf-estado'), h`Se adjuntará: <strong>${f.name}</strong> (${Math.round(f.size / 1024)} KB)`); marcar();
  };
  // ---------- Portada (v3.50) ----------
  const cacheLocal = new Map(); // archivo elegido → dataURL (para verlo antes de subirlo)
  const urlLocal = (f) => { if (!cacheLocal.has(f)) cacheLocal.set(f, aDataURL(f)); return cacheLocal.get(f); };
  const pintarPortada = async () => {
    const hay = !!(portada || portadaNueva);
    $('#r-portada-quitar').hidden = !hay; $('#r-portada-txt').textContent = hay ? 'Cambiar imagen' : 'Elegir imagen';
    const est = $('#r-portada-estado');
    if (!hay) return setHTML(est, h`<span class="muted mini">Sin imagen, la portada sale con el color de la oficina.</span>`);
    try {
      const u = portadaNueva ? await urlLocal(portadaNueva.archivo) : await leerAdjunto(g, rid, portada);
      setHTML(est, h`<img class="portada-mini" src="${u}" alt="Imagen de portada">${portadaNueva ? h`<span class="muted mini">Se subirá al guardar.</span>` : ''}`);
    } catch (er) { setHTML(est, h`<span class="muted mini">${er.message}</span>`); }
  };
  pintarPortada();
  $('#r-portada').onchange = (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!/^image\/(png|jpeg|webp)$/.test(f.type)) return toast('Tiene que ser una imagen JPG, PNG o WebP', 'error');
    if (f.size > 25 * 1024 * 1024) return toast('La imagen es demasiado grande (máx. 25 MB; se reduce al subirla)', 'error');
    if (!portada && !portadaNueva && nArch() >= MAX_ARCH) return toast('Máximo 8 archivos por rider, contando la portada', 'error');
    if (portada) { adjQuitar.push(portada); portada = null; }
    portadaNueva = { archivo: f };
    if ($('#r-d-portada').value === 'no') $('#r-d-portada').value = 'si';
    pintarPortada(); marcar();
  };
  $('#r-portada-quitar').onclick = () => { if (portada) adjQuitar.push(portada); portada = null; portadaNueva = null; pintarPortada(); marcar(); };

  // Lo que hay ahora en el formulario (para guardar y para la vista previa)
  const leerDatos = () => {
    const nombre = $('#r-nombre').value.trim();
    const leer = (row) => Object.fromEntries($$('[data-c]', row).map((i) => [i.dataset.c, i.value.trim().slice(0, 300)]));
    return {
      nombre: nombre.slice(0, 200), titulo: $('#r-titulo').value.trim().slice(0, 120), subtitulo: $('#r-subtitulo').value.trim().slice(0, 120),
      diseno: Object.fromEntries(Object.keys(DISENO).map((k) => [k, Object.hasOwn(DISENO[k], $('#r-d-' + k).value) ? $('#r-d-' + k).value : Object.keys(DISENO[k])[0]])),
      pdfOcultos: [...pdfOcultos].filter((k) => orden.includes(k)).slice(0, 200),
      version: $('#r-version').value.trim().slice(0, 60), intro: $('#r-intro').value.trim().slice(0, 3000),
      letra: letraOk($('#r-letra').value), alinear: alinearOk($('#r-alinear').value),
      tiempos: Object.fromEntries($$('[data-t]', form).map((i) => [i.dataset.t, i.value.trim().slice(0, 1000)])),
      secciones: $$('.r-seccion', form).map((s) => ({ id: s.dataset.sec, titulo: $('[data-s="titulo"]', s).value.trim().slice(0, 120) || 'Apartado', familia: FAMILIAS[$('[data-s="familia"]', s).value] ? $('[data-s="familia"]', s).value : 'general', texto: $('[data-s="texto"]', s).value.trim().slice(0, 8000) })),
      canales: $$('#r-canales tr').map(leer).filter((c) => c.instrumento || c.micro).slice(0, 128),
      plot: { ...r.plot, items: r.plot.items.map((i) => ({ ...i, x: +(+i.x).toFixed(2), y: +(+i.y).toFixed(2) })) },
      miembros: $$('#r-miembros .lrow').map(leer).filter((x) => x.nombre).slice(0, 40),
      contactos: $$('#r-contactos .lrow').map(leer).filter((x) => x.nombre || x.funcion).slice(0, 40),
      pdf: quitarPdf ? null : (r.pdf || null), adjuntos: [...adjuntos, ...(portada ? [portada] : [])], ...(r.tecnico ? { tecnico: r.tecnico } : {}),
      orden: ordenRider({ orden }, $$('.r-seccion', form).map((x) => ({ id: x.dataset.sec })))
    };
  };
  // ---------- Vista previa del PDF (v3.50): la misma plantilla que el PDF, al lado (o en su pestaña en el móvil) ----------
  const mh = marcaHoja({ grupoId: g.id });
  let previa = null, tPrev = 0;
  const pintarPrevia = async () => {
    if (!previa) return;
    const d = leerDatos();
    const locales = [...adjNuevos.map((a, i) => ({ id: 'nuevo' + i, tipo: a.tipo, nombre: a.archivo.name, mime: a.archivo.type, bytes: a.archivo.size, _f: a.archivo })),
      ...(portadaNueva ? [{ id: 'nuevaportada', tipo: 'portada', nombre: portadaNueva.archivo.name, mime: portadaNueva.archivo.type, _f: portadaNueva.archivo }] : [])];
    const rp = { ...r, ...d, adjuntos: [...d.adjuntos, ...locales] };
    previa.pintar(riderImpreso(rp, g, mh, { previa: true }));
    $('#r-previa-pie').textContent = 'Pie de cada página: Página 1 de N' + pieRider(g, mh);
    for (const a of rp.adjuntos.filter((x) => /^image\//.test(x.mime || ''))) {
      const box = previa.raiz.querySelector(`[data-adj-img="${a.id}"]`); if (!box) continue;
      try { const u = a._f ? await urlLocal(a._f) : await leerAdjunto(g, rid, a); setHTML(box, h`<img src="${u}" alt="" class="adj-img">`); } catch { setHTML(box, ''); }
    }
  };
  refrescarPrevia = () => { clearTimeout(tPrev); tPrev = setTimeout(() => pintarPrevia().catch(() => {}), 300); };
  montarPrevia($('#r-previa')).then((p) => { previa = p; return pintarPrevia(); }).catch(() => setHTML($('#r-previa'), h`<p class="muted">No se pudo preparar la vista previa.</p>`));
  main.querySelector('.r-ed-pestanas').onclick = (e) => {
    const b = e.target.closest('[data-ver]'); if (!b) return;
    main.querySelector('.r-ed-rejilla').dataset.ver = b.dataset.ver;
    $$('.r-ed-pestanas [data-ver]', main).forEach((x) => { x.classList.toggle('activa', x === b); x.setAttribute('aria-selected', String(x === b)); });
    if (b.dataset.ver === 'previa') { previa?.ajustar(); window.scrollTo(0, 0); }
  };

  form.onsubmit = async (e) => {
    e.preventDefault();
    const datos = leerDatos();
    if (!datos.nombre) { $('#r-nombre').focus(); return toast('Ponle nombre al rider', 'error'); }
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try {
      const id = await guardarRider(g, rid, datos);
      if (pdfNuevo) { toast('Subiendo PDF…'); const info = await subirPdf(g, id, pdfNuevo, r.pdf); await interno.escribir(F.updateDoc(refRider(g, id), { pdf: info, ...interno.firma() })); }
      if (adjNuevos.length || adjQuitar.length || portadaNueva) {
        for (const a of adjQuitar) await borrarAdjunto(g, id, a).catch(() => {});
        const subidos = [];
        for (const [i, a] of adjNuevos.entries()) { toast(`Subiendo adjunto ${i + 1} de ${adjNuevos.length}…`); subidos.push(await subirAdjunto(g, id, a)); }
        if (portadaNueva) { toast('Subiendo la portada…'); portada = await subirAdjunto(g, id, { archivo: portadaNueva.archivo, tipo: 'portada' }); }
        await interno.escribir(F.updateDoc(refRider(g, id), { adjuntos: [...adjuntos, ...subidos, ...(portada ? [portada] : [])], ...interno.firma() }));
      }
      if (quitarPdf && r.pdf) for (let i = 0; i < r.pdf.partes; i++) await interno.escribir(F.deleteDoc(refParte(g, id, i)));
      // El enlace del técnico (si lo hay) se pone al día con lo que se acaba de guardar
      if (r.tecnico) {
        try { const nuevoR = await leerRider(g, id); if (nuevoR) await publicarTecnico(g, nuevoR); }
        catch (er) { toast('Rider guardado, pero el enlace del técnico no se pudo actualizar: ' + (er.code || er.message), 'aviso'); }
      }
      form.removeAttribute('data-cambiado'); toast('Rider guardado'); ir(`/rider/${g.id}/${id}`);
    } catch (er) { btn.disabled = false; toast('No se pudo guardar: ' + (er.code || er.message), 'error'); }
  };
}
