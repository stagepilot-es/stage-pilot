// Tour party de la banda: quién viaja (componentes, técnicos y acompañantes), en PDF y por correo.
// Se guarda en la banda como { ids: [personas de «Componentes y equipo»], extra: [otras personas] }.
// Cada hoja de ruta puede cargarla y añadir o quitar gente solo para esa fecha.
import { state, guardarGrupo, editaBanda } from './db.js';
import { h, setHTML, toast, $, $$, uid, compartirArchivo, store } from './util.js';
import { pdfTabla } from './pdfsimple.js';
import { nombrePdf as nombreDoc } from './impresion.js';
import { revisarYEnviar, remitenteOficina } from './correo.js';
import { veDni, leerDnis } from './dni.js';

export const CAMPOS_TP = { contacto: 'Teléfono y email', dieta: 'Dieta / alergias', dni: 'DNI y caducidad' };
const limpio = (x) => String(x ?? '').trim().slice(0, 200);
const persona = (m) => ({ id: limpio(m.id) || uid(), miembroId: limpio(m.miembroId || ''), nombre: limpio(m.nombre), funcion: limpio(m.funcion), telefono: limpio(m.telefono), email: limpio(m.email), dieta: limpio(m.dieta) });

// Personas de la tour party de una banda (en orden)
export function personasTP(g) {
  const tp = g.tourParty || {}, ms = g.miembros || [];
  const ids = Array.isArray(tp.ids) ? tp.ids : ms.map((m) => m.id); // sin tour party guardada: toda la banda
  const deBanda = ids.map((id) => ms.find((m) => m.id === id)).filter((m) => m && m.nombre).map((m) => persona({ ...m, miembroId: m.id }));
  return [...deBanda, ...(Array.isArray(tp.extra) ? tp.extra : []).filter((x) => x.nombre).map(persona)];
}
// Todas las personas que se pueden añadir (banda + extra)
export const candidatosTP = (g) => [...(g.miembros || []).filter((m) => m.nombre).map((m) => persona({ ...m, miembroId: m.id })), ...((g.tourParty?.extra) || []).filter((x) => x.nombre).map(persona)];

// ---------- PDF ----------
export async function pdfTourParty(g, personas, campos = {}, { titulo = '', fecha = '' } = {}) {
  let dnis = {};
  if (campos.dni && veDni(g)) dnis = await leerDnis(g).catch(() => ({}));
  const columnas = [{ t: 'Nombre', w: 2 }, { t: 'Función', w: 1.5 }];
  if (campos.contacto) columnas.push({ t: 'Teléfono', w: 1.3 }, { t: 'Email', w: 2.2 });
  if (campos.dieta) columnas.push({ t: 'Dieta / alergias', w: 1.7 });
  if (campos.dni && veDni(g)) columnas.push({ t: 'DNI / pasaporte', w: 1.4 }, { t: 'Caduca', w: 0.9 });
  const fCad = (c) => (/^\d{4}-\d{2}-\d{2}$/.test(c || '') ? c.split('-').reverse().join('/') : c || '');
  const filas = personas.map((p) => {
    const f = [p.nombre, p.funcion];
    if (campos.contacto) f.push(p.telefono, p.email);
    if (campos.dieta) f.push(p.dieta);
    if (campos.dni && veDni(g)) { const d = dnis[p.miembroId] || {}; f.push(d.numero || '', fCad(d.caducidad)); }
    return f;
  });
  const hoy = new Date().toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' });
  return pdfTabla({
    titulo: titulo || `Tour party · ${g.nombre}`,
    subtitulo: [g.oficinaNombre || state.oficinas[g.oficinaId]?.nombre || '', fecha, `${personas.length} persona${personas.length === 1 ? '' : 's'}`, `actualizado el ${hoy}`].filter(Boolean).join(' · '),
    columnas, filas, pie: [g.nombre, g.oficinaNombre || state.oficinas[g.oficinaId]?.nombre].filter(Boolean).join(' · '), acento: g.marca?.acento || g.oficinaMarca?.acento || '#F4C430', horizontal: columnas.length > 5
  });
}
// Mismo orden que los demás PDF: qué es, la banda y la fecha de exportación
export const nombrePdf = (g) => nombreDoc('Tour party', g.nombre) + '.pdf';

// Opciones del PDF (se recuerdan en el dispositivo)
export function opcionesPdf(g, id = 'tp-op') {
  const guard = store.get('tpCampos', { contacto: true, dieta: true, dni: false });
  return h`<fieldset class="tp-opciones" id="${id}"><legend>Qué datos lleva el PDF</legend>
    <label class="chk"><input type="checkbox" checked disabled> Nombre y función</label>
    ${Object.entries(CAMPOS_TP).filter(([k]) => k !== 'dni' || veDni(g)).map(([k, t]) => h`<label class="chk"><input type="checkbox" data-tpc="${k}" ${guard[k] ? 'checked' : ''}> ${t}</label>`)}
    ${veDni(g) ? '' : h`<p class="muted mini">El DNI solo lo pueden añadir la oficina y quien edita la banda.</p>`}</fieldset>`;
}
export function leerOpciones(raiz) {
  const c = Object.fromEntries($$('[data-tpc]', raiz).map((x) => [x.dataset.tpc, x.checked]));
  store.set('tpCampos', { ...store.get('tpCampos', {}), ...c });
  return c;
}
export async function enviarPdfTP(g, personas, campos, { asunto, texto, adjunto }) {
  const bytes = adjunto || await pdfTourParty(g, personas, campos);
  const desde = await remitenteOficina(g.oficinaId);
  const para = personas.map((p) => p.email).filter((e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e)).join(', ');
  return revisarYEnviar({ titulo: 'Enviar tour party', para, desde, varios: true, asunto, texto,
    adjuntos: [{ nombre: nombrePdf(g), tipo: 'application/pdf', bytes }],
    aviso: campos.dni ? '⚠️ El PDF lleva números de DNI: mándalo solo a quien lo necesite (hotel, promotor, vuelos).' : 'Para mandarlo al hotel o al promotor, cambia el destinatario.' });
}

// ---------- Bloque en la ficha de la banda ----------
export function bloqueTourParty(g) {
  const ps = personasTP(g), ed = editaBanda(g.oficinaId, g.id);
  return h`<section class="caja ancha" id="tour-party"><h2>🧳 Tour party <small class="muted">${ps.length} persona${ps.length === 1 ? '' : 's'}</small></h2>
    <div id="tp-vista">${ps.length ? h`<ul class="tp-lista">${ps.map((p) => h`<li><strong>${p.nombre}</strong> <span class="muted">${p.funcion}</span></li>`)}</ul>`
      : h`<p class="muted">${(g.miembros || []).length ? 'Nadie en la tour party.' : 'Añade primero a las personas en «Editar banda → Componentes y equipo técnico».'}</p>`}</div>
    ${ps.length ? opcionesPdf(g) : ''}
    <div class="fila-btn">${ps.length ? h`<button class="btn sm" type="button" id="tp-pdf">Descargar PDF</button>
      <button class="btn sm primary" type="button" id="tp-correo">Enviar por correo</button>` : ''}
      ${ed ? h`<button class="btn sm ghost" type="button" id="tp-editar">Elegir quién va</button>` : ''}</div>
    <div id="tp-editor" hidden></div>
    <p class="muted mini">En cada hoja de ruta puedes cargar esta tour party y añadir o quitar gente solo para esa fecha.</p></section>`;
}

export function montarTourParty(g) {
  const caja = $('#tour-party'); if (!caja) return;
  const campos = () => leerOpciones(caja);
  $('#tp-pdf')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try { await compartirArchivo(nombrePdf(g), await pdfTourParty(g, personasTP(g), campos()), 'application/pdf'); } catch (er) { toast(er.message, 'error'); } finally { e.target.disabled = false; }
  });
  $('#tp-correo')?.addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      const r = await enviarPdfTP(g, personasTP(g), campos(), { asunto: `Tour party · ${g.nombre}`, texto: `Hola:\n\nOs mando la tour party de ${g.nombre} en PDF.\n\nUn saludo,\n${state.nombre || ''}` });
      if (r && !r.manual) toast('Tour party enviada');
    } catch (er) { toast(er.message || 'No se pudo enviar', 'error'); } finally { e.target.disabled = false; }
  });
  $('#tp-editar')?.addEventListener('click', () => editor(g));
}

function editor(g) {
  const box = $('#tp-editor'); box.hidden = false; $('#tp-editar').hidden = true;
  const tp = g.tourParty || {};
  const ids = new Set(Array.isArray(tp.ids) ? tp.ids : (g.miembros || []).map((m) => m.id));
  let extra = (Array.isArray(tp.extra) ? tp.extra : []).map(persona);
  const ms = (g.miembros || []).filter((m) => m.nombre);
  const fila = (x, i) => h`<li class="tp-extra" data-x="${i}"><input aria-label="Nombre" placeholder="Nombre" data-k="nombre" value="${x.nombre}" maxlength="120">
    <input aria-label="Función" placeholder="Función (chófer, tour manager…)" data-k="funcion" value="${x.funcion}" maxlength="120">
    <input aria-label="Teléfono" placeholder="Teléfono" type="tel" data-k="telefono" value="${x.telefono}" maxlength="40">
    <input aria-label="Email" placeholder="Email" type="email" data-k="email" value="${x.email}" maxlength="120">
    <input aria-label="Dieta" placeholder="Dieta / alergias" data-k="dieta" value="${x.dieta}" maxlength="120">
    <button type="button" class="ico-btn danger" data-quitar-x="${i}" aria-label="Quitar">✕</button></li>`;
  const pintar = () => setHTML(box, h`<div class="tp-edit"><h3>De la banda</h3>
    ${ms.length ? h`<div class="tp-checks">${ms.map((m) => h`<label class="chk"><input type="checkbox" data-tpid="${m.id}" ${ids.has(m.id) ? 'checked' : ''}> ${m.nombre} <span class="muted">${m.funcion || ''}</span></label>`)}</div>` : h`<p class="muted mini">La banda no tiene componentes.</p>`}
    <h3>Otras personas</h3><p class="muted mini">Gente que viaja pero no está en «Componentes y equipo»: chófer, tour manager, merch, fotógrafo…</p>
    <ul class="tp-extras">${extra.map(fila)}</ul>
    <button type="button" class="btn sm ghost" id="tp-mas">+ Añadir persona</button>
    <div class="fila-btn"><button type="button" class="btn primary" id="tp-guardar">Guardar tour party</button><button type="button" class="btn ghost" id="tp-cancelar">Cancelar</button></div></div>`);
  const leerExtra = () => { extra = $$('.tp-extra', box).map((li) => persona({ id: extra[+li.dataset.x]?.id, ...Object.fromEntries($$('[data-k]', li).map((i) => [i.dataset.k, i.value])) })); };
  pintar();
  box.onchange = (e) => { const c = e.target.closest('[data-tpid]'); if (c) { if (c.checked) ids.add(c.dataset.tpid); else ids.delete(c.dataset.tpid); } };
  box.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'tp-mas') { leerExtra(); extra.push(persona({})); pintar(); $$('.tp-extra input', box).slice(-5)[0]?.focus(); }
    if (b.dataset.quitarX !== undefined) { leerExtra(); extra.splice(+b.dataset.quitarX, 1); pintar(); }
    if (b.id === 'tp-cancelar') { box.hidden = true; box.innerHTML = ''; $('#tp-editar').hidden = false; }
    if (b.id === 'tp-guardar') {
      leerExtra();
      const orden = ms.map((m) => m.id).filter((id) => ids.has(id));
      const tpN = { ids: orden, extra: extra.filter((x) => x.nombre).slice(0, 60).map(({ miembroId, ...x }) => x) };
      b.disabled = true;
      try { await guardarGrupo(g.oficinaId, g.id, { tourParty: tpN }); toast('Tour party guardada'); }
      catch (er) { toast(er.message, 'error'); b.disabled = false; }
    }
  };
}
