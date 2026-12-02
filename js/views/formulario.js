// Formulario del promotor (lado de la oficina) y pantalla de Preproducción.
// - Más → «Formulario del promotor»: plantilla de la oficina, igual para todos los eventos (qué se enseña y qué se pide).
// - En cada fecha (pestaña Preproducción): crear el enlace, enviarlo por Gmail (hilo), revisar lo que contesta y aplicarlo.
// - #/preproduccion: todas las fechas próximas con su avance y el estado del formulario.
// Nunca hay dinero: el catálogo (js/formcampos.js) no lo incluye.
import { state, onChange, editaOf, enVistaLector, oficinaActiva, eventosVisibles, leerPlantillaForm, guardarPlantillaForm, crearFormulario, actualizarFormulario,
  borrarFormulario, urlFormulario, caducaEn, tokenGmail, actualizarEvento, leerProduccion, guardarProduccion } from '../db.js';
import { h, raw, setHTML, $, $$, toast, confirmar, modal, fmtFecha, todayISO, ir } from '../util.js';
import { CAMPOS_FORM, CAMPO, MODOS, plantillaCompleta, leer, vacio, mismo, textoValor, rellenar, limpiarValor } from '../formcampos.js';
import { PLANTILLA_PRE as PRE_TODAS, FASES } from './preproduccion.js';
// Las tareas de dinero (condiciones, anticipo, liquidación…) nunca se preguntan al promotor
const PLANTILLA_PRE = PRE_TODAS.filter(([, t]) => !/econ[oó]m|factura|anticipo|liquidaci|cach[eé]|cobr|pago/i.test(t));
import { marcaHoja } from '../export.js';
import { enviarCorreo, urlRedactarGmail, correoValido } from '../gmail.js';
import { ico } from '../iconos.js';
const nombresGrupos = (ev) => state.grupos[ev.grupoId]?.nombre || '';

export const puedePre = () => !enVistaLector() && !!state.vista && !!oficinaActiva() && editaOf(state.vista);
const ESTADOS = { enviado: 'Enviado, sin respuesta', respondido: 'Ha contestado: revisar', revisado: 'Revisado' };
const fechaLarga = (f) => fmtFecha(f, { weekday: 'long', day: 'numeric', month: 'long' });
const segs = (t) => (t?.seconds ? t.seconds * 1000 : t?.toDate ? +t.toDate() : t ? +new Date(t) : 0);
const caducado = (f) => segs(f.caduca) && segs(f.caduca) < Date.now();
export const formulariosDe = (ev) => (state.formularios[ev.oficinaId] || []).filter((f) => f.eventoId === ev.id).sort((a, b) => segs(b.createdAt) - segs(a.createdAt));

// ---------- Plantilla (Más → Formulario del promotor) ----------
export async function vistaPlantilla(_, __, main) {
  if (!puedePre()) return ir('/mas');
  const oid = state.vista;
  setHTML(main, h`<div class="pagina"><div class="vacio">Cargando…</div></div>`);
  const p = plantillaCompleta(await leerPlantillaForm(oid) || {});
  if (!location.hash.startsWith('#/formulario-promotor')) return;
  const grupos = [...new Set(CAMPOS_FORM.map((c) => c.g))];
  setHTML(main, h`<div class="pagina form-plantilla">
    <a href="#/mas" class="volver">${ico('atras')} Más</a>
    <h1 class="titulo">Formulario del promotor</h1>
    <p class="muted">Lo que se le enseña y lo que se le pide al promotor en el enlace que le mandas desde cada fecha. Vale para todos los eventos de la oficina. <strong>Nunca se incluye nada de dinero.</strong></p>
    <form id="f-plantilla" class="form" novalidate>
      <fieldset data-sin-estado><legend>Datos de la hoja de ruta</legend>
        <p class="muted mini">«Solo ver»: lo ve pero no lo cambia. «Pedir»: lo ve (si ya hay algo) y puede rellenarlo o corregirlo. Lo que conteste no entra en la hoja hasta que lo revises.</p>
        <div class="fp-atajos"><button type="button" class="btn sm ghost" data-todo="pedir">Pedir todo</button><button type="button" class="btn sm ghost" data-todo="ver">Todo solo ver</button><button type="button" class="btn sm ghost" data-todo="no">Nada</button></div>
        ${grupos.map((g) => h`<div class="fp-grupo"><div class="fp-gcab"><h3 class="sub3">${g}</h3><span class="fp-gbotones" aria-label="Todo el bloque ${g}">${Object.entries(MODOS).map(([m, t]) => h`<button type="button" class="btn sm ghost" data-grupo="${g}" data-m="${m}">Todo: ${t}</button>`)}</span></div>
          ${CAMPOS_FORM.filter((c) => c.g === g).map((c) => h`<div class="fp-fila"><span>${c.l}</span>
            <div class="segmentado fp-modo" role="radiogroup" aria-label="${c.l}">${Object.entries(MODOS).map(([m, t]) => h`<label class="${p.campos[c.k] === m ? 'on' : ''}"><input type="radio" name="c:${c.k}" value="${m}" ${p.campos[c.k] === m ? 'checked' : ''}>${t}</label>`)}</div></div>`)}</div>`)}
      </fieldset>
      <fieldset data-sin-estado><legend>Preguntas de la preproducción</legend>
        <p class="muted mini">Tareas del checklist que le preguntas («sí / no» y un comentario). Al aceptar su respuesta, la tarea se marca hecha y su comentario va a las notas.</p>
        ${Object.entries(FASES).filter(([f]) => PLANTILLA_PRE.some(([x]) => x === f)).map(([f, nombre]) => h`<div class="fp-grupo"><h3 class="sub3">${nombre}</h3>
          ${PLANTILLA_PRE.filter(([x]) => x === f).map(([, t]) => h`<label class="chk fp-pre"><input type="checkbox" name="pre" value="${t}" ${p.pre.includes(t) ? 'checked' : ''}> <span>${t}</span></label>`)}</div>`)}
      </fieldset>
      <fieldset data-sin-estado><legend>Preguntas propias</legend>
        <p class="muted mini">Lo que quieras preguntar con tus palabras (una por línea). Las respuestas se guardan en la preproducción.</p>
        <label class="campo full"><span>Preguntas</span><textarea name="preguntas" rows="4" placeholder="¿Hay restricción de horario para la prueba?&#10;¿Quién recibe a la banda?">${p.preguntas.join('\n')}</textarea></label>
      </fieldset>
      <fieldset data-sin-estado><legend>Desde qué correo se envía</legend>
        <label class="campo full"><span>Cuenta de Gmail de la oficina</span><input type="email" name="remitente" value="${p.remitente || ''}" placeholder="Vacío = desde el Gmail de quien lo envía" autocomplete="off"></label>
        <p class="muted mini">Así el promotor ve el correo de la oficina y no el personal de cada uno. La primera vez Google pedirá entrar en esa cuenta y dar permiso para enviar. Las respuestas del promotor llegan a esa cuenta.</p>
      </fieldset>
      <fieldset data-sin-estado><legend>Mensajes</legend>
        <label class="campo full"><span>Texto de bienvenida en el formulario</span><textarea name="intro" rows="3">${p.intro}</textarea></label>
        <label class="campo full"><span>Asunto del correo</span><input name="asunto" value="${p.asunto}"></label>
        <label class="campo full"><span>Texto del correo</span><textarea name="cuerpo" rows="8">${p.cuerpo}</textarea>
          <small class="muted">Se cambian solos: {banda} {fecha} {ciudad} {recinto} {promotor} {enlace} {caduca} {oficina}</small></label>
        <label class="campo"><span>El enlace caduca a los (días)</span><input name="dias" type="number" min="1" max="120" value="${p.dias}"></label>
      </fieldset>
      <div class="barra-guardar"><a class="btn ghost" href="#/mas">Cancelar</a><button class="btn primary" type="submit">${ico('guardar')}<span>Guardar plantilla</span></button></div>
    </form></div>`);
  const form = $('#f-plantilla');
  form.addEventListener('change', (e) => { const r = e.target.closest('.fp-modo input'); if (r) $$('label', r.closest('.fp-modo')).forEach((l) => l.classList.toggle('on', l.contains(r))); });
  form.addEventListener('click', (e) => {
    const gb = e.target.closest('[data-grupo]');
    if (gb) { CAMPOS_FORM.filter((c) => c.g === gb.dataset.grupo).forEach((c) => { const r = form.querySelector(`input[name="c:${c.k}"][value="${gb.dataset.m}"]`); if (r) { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); } }); return; }
    const b = e.target.closest('[data-todo]'); if (!b) return;
    $$(`.fp-modo input[value="${b.dataset.todo}"]`, form).forEach((r) => { r.checked = true; r.dispatchEvent(new Event('change', { bubbles: true })); });
  });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const fd = new FormData(form);
    const campos = Object.fromEntries(CAMPOS_FORM.map((c) => [c.k, MODOS[fd.get('c:' + c.k)] ? fd.get('c:' + c.k) : 'no']));
    const datos = { campos, pre: fd.getAll('pre').filter((t) => PLANTILLA_PRE.some(([, x]) => x === t)),
      preguntas: String(fd.get('preguntas') || '').split('\n').map((x) => x.trim().slice(0, 300)).filter(Boolean).slice(0, 30),
      intro: String(fd.get('intro') || '').slice(0, 1500), asunto: String(fd.get('asunto') || '').slice(0, 200), cuerpo: String(fd.get('cuerpo') || '').slice(0, 4000),
      dias: Math.min(Math.max(parseInt(fd.get('dias'), 10) || 30, 1), 120),
      remitente: String(fd.get('remitente') || '').trim().toLowerCase().slice(0, 120) };
    if (datos.remitente && !correoValido(datos.remitente)) { toast('El correo de la oficina no es válido', 'error'); return; }
    try {
      await guardarPlantillaForm(oid, datos);
      // Los enlaces ya enviados (sin revisar ni caducar) pasan a usar la plantilla nueva
      const p = plantillaCompleta(datos);
      const abiertos = (state.formularios[oid] || []).filter((f) => f.estado !== 'revisado' && !caducado(f));
      let n = 0;
      for (const f of abiertos) {
        const ev = state.eventos.find((x) => x.id === f.eventoId); if (!ev) continue;
        const d = contenidoFormulario(ev, p, f.ocultasHorario || []);
        await actualizarFormulario(f, { campos: d.campos, pre: d.pre, preguntas: d.preguntas, intro: d.intro }); n++;
      }
      toast(n ? `Plantilla guardada. ${n === 1 ? 'El enlace abierto ya la usa' : `Los ${n} enlaces abiertos ya la usan`}.` : 'Plantilla guardada');
    } catch (er) { toast(er.message, 'error'); }
  };
}

// ---------- Contenido del enlace para una fecha ----------
// Horario: filas que el promotor no ve (salida de la banda, viajes…). Se guardan como «hora|actividad».
const claveFila = (x) => `${x?.hora || ''}|${x?.actividad || ''}`;
const PRIVADAS = /salida|sale la banda|viaje|regreso|vuelta|vuelo|tren|aeropuerto|estaci[oó]n|furgo|recogida|desayuno|check-?out|hotel/i;
export const filasOcultasDeSerie = (ev) => (ev.horario || []).filter((x) => PRIVADAS.test(x.actividad || '')).map(claveFila);
const horarioVisible = (ev, ocultas) => (ev.horario || []).filter((x) => !ocultas.includes(claveFila(x)));
function contenidoFormulario(ev, p, ocultas = []) {
  const mh = marcaHoja(ev);
  const valorDe = (c) => (c.k === 'horario' ? horarioVisible(ev, ocultas) : leer(ev, c.k));
  const campos = CAMPOS_FORM.filter((c) => p.campos[c.k] && p.campos[c.k] !== 'no').map((c) => ({ k: c.k, modo: p.campos[c.k], valor: limpiarValor(c, valorDe(c) ?? '') }))
    .filter((c) => c.modo === 'pedir' || !vacio(c.valor));
  return {
    oficinaId: ev.oficinaId, grupoId: ev.grupoId, eventoId: ev.id,
    marca: { nombre: String(mh.nombre || oficinaActiva()?.nombre || '').slice(0, 120), contacto: String(mh.contacto || '').slice(0, 200), acento: /^#[0-9a-f]{3,8}$/i.test(mh.m?.acento || '') ? mh.m.acento : '',
      logo: typeof mh.logoOf === 'string' && mh.logoOf.startsWith('data:image/') && mh.logoOf.length < 250000 ? mh.logoOf : '' },
    evento: { fecha: ev.fecha || '', ciudad: String(ev.ciudad || '').slice(0, 120), banda: String(nombresGrupos(ev) || '').slice(0, 200), recinto: String(ev.venue?.nombre || '').slice(0, 200) },
    intro: p.intro, campos, pre: p.pre.slice(0, 60), preguntas: p.preguntas.slice(0, 30)
  };
}
function datosCorreo(ev, f) {
  const mh = marcaHoja(ev);
  return { banda: f.evento?.banda || nombresGrupos(ev), fecha: fechaLarga(ev.fecha), ciudad: ev.ciudad || '', recinto: ev.venue?.nombre || '', promotor: ev.promotor?.nombre ? ' ' + ev.promotor.nombre : '',
    enlace: urlFormulario(f.id), caduca: f.caduca ? fmtFecha(new Date(segs(f.caduca)).toISOString().slice(0, 10), { day: 'numeric', month: 'long' }) : '', oficina: mh.nombre || oficinaActiva()?.nombre || '' };
}
// cuenta = Gmail desde el que se envía (el de la oficina si está en la plantilla; si no, el de quien pulsa)
async function conGmail(fn, cuenta = '') {
  try { return await fn(await tokenGmail(false, cuenta, true)); }
  catch (e) { if (e.caducado) return fn(await tokenGmail(true, cuenta, true)); throw e; }
}

// ---------- Bloque dentro de la pestaña Preproducción de una fecha ----------
export function pintarBloqueForm(box, ev, alAplicar) {
  if (!box || !editaOf(ev.oficinaId)) return;
  let plantilla = null, abierta = false;
  const pintar = () => {
    const f = formulariosDe(ev)[0];
    const r = f?.respuesta || {};
    const cambios = f ? listaCambios(ev, f) : [];
    const resp = f ? respuestasPre(f) : [];
    const para = f?.gmail?.para || ev.promotor?.email || '';
    setHTML(box, h`<section class="pf-caja ${f?.estado === 'respondido' ? 'pf-nuevo' : ''}">
      <div class="pf-cab"><div><h3>📨 Formulario del promotor</h3>
        <p class="muted mini">${f ? h`${ESTADOS[f.estado] || f.estado}${caducado(f) ? ' · enlace caducado' : f.caduca ? ` · caduca el ${fmtFecha(new Date(segs(f.caduca)).toISOString().slice(0, 10), { day: 'numeric', month: 'short' })}` : ''}${f.gmail?.threadId ? ' · enviado por Gmail' : ''}` : 'Manda al promotor un enlace para que rellene los datos de esta fecha. Lo que se enseña y lo que se pide se decide en Más → Formulario del promotor.'}</p></div>
        <a class="btn sm ghost" href="#/formulario-promotor">Plantilla</a></div>
      ${!f ? h`${opcionesEnlace(null)}<div class="pf-envio">
          <label class="campo"><span>Correo del promotor</span><input type="email" id="pf-para" value="${para}" placeholder="promotor@ejemplo.com" autocomplete="off"></label>
          <button type="button" class="btn primary" id="pf-crear">${ico('mail')}<span>Crear enlace y enviar por Gmail</span></button>
          <button type="button" class="btn" id="pf-solo">Solo crear el enlace</button></div>`
      : h`<div class="pf-enlace"><input readonly value="${urlFormulario(f.id)}" aria-label="Enlace del formulario" id="pf-url">
          <button type="button" class="btn sm" id="pf-copiar">${ico('copiar')}<span>Copiar</span></button>
          <a class="btn sm ghost" href="${urlFormulario(f.id)}" target="_blank" rel="noopener">Ver como el promotor</a></div>
        <div class="pf-envio">
          <label class="campo"><span>Correo del promotor</span><input type="email" id="pf-para" value="${para}" autocomplete="off"></label>
          <button type="button" class="btn ${f.gmail?.threadId ? '' : 'primary'}" id="pf-enviar">${ico('mail')}<span>${f.gmail?.threadId ? 'Reenviar en el mismo hilo' : 'Enviar por Gmail'}</span></button>
          <button type="button" class="btn ghost" id="pf-redactar">Abrir en Gmail para escribirlo yo</button></div>
        ${f.estado !== 'enviado' ? h`<div class="pf-resp">
          <h4>Lo que ha contestado${r.nombre ? ` · ${r.nombre}` : ''}${f.respondidoAt ? h` <small class="muted">${new Date(segs(f.respondidoAt)).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })}</small>` : ''}</h4>
          ${cambios.length || resp.length || r.comentario ? h`
            ${cambios.length ? h`<p class="muted mini">Marca lo que quieres pasar a la hoja de ruta. A la izquierda lo que hay ahora; a la derecha lo que propone.</p>
            <div class="pf-cambios">${cambios.map((c, i) => h`<label class="pf-cambio"><input type="checkbox" data-cambio="${i}" ${f.estado === 'revisado' ? '' : 'checked'}>
              <div><strong>${c.c.l}</strong><div class="pf-antes">${textoValor(c.c, c.antes) || '—'}</div><div class="pf-ahora">${textoValor(c.c, c.nuevo)}</div></div></label>`)}</div>` : h`<p class="muted mini">No cambia ningún dato de la hoja de ruta.</p>`}
            ${resp.length ? h`<h4 class="sub3">Preproducción</h4><ul class="pf-pre">${resp.map((x) => h`<li><strong>${x.pregunta}</strong> <span class="badge ${x.r === 'si' ? 'b-ok' : x.r === 'no' ? 'b-no' : ''}">${x.r === 'si' ? 'Sí' : x.r === 'no' ? 'No' : 'Respuesta'}</span>${x.nota ? h`<div>${x.nota}</div>` : ''}</li>`)}</ul>` : ''}
            ${r.comentario ? h`<h4 class="sub3">Comentario</h4><p class="pre">${r.comentario}</p>` : ''}
            <div class="acciones">
              <button type="button" class="btn primary" id="pf-aplicar">${f.estado === 'revisado' ? 'Volver a aplicar lo marcado' : 'Aplicar a la hoja y a la preproducción'}</button>
              <button type="button" class="btn" id="pf-copia">${ico('mail')}<span>Mandarle copia de lo que rellenó</span></button>
            </div>` : h`<p class="muted">Lo ha enviado vacío.</p>`}</div>` : ''}
        <details class="pf-mas" ${abierta ? 'open' : ''}><summary>Más opciones</summary>
          ${opcionesEnlace(f)}
          <div class="acciones">
          <button type="button" class="btn sm primary" id="pf-actualizar">Guardar cambios del enlace</button>
          <button type="button" class="btn sm" id="pf-nuevo">Hacer un enlace nuevo</button>
          <button type="button" class="btn sm danger" id="pf-borrar">Borrar el enlace</button></div></details>`}
    </section>`);
  };
  // Caducidad y filas del horario que verá el promotor (al crear el enlace y en «Más opciones»)
  const isoEn = (dias) => { const d = new Date(); d.setDate(d.getDate() + dias); return d.toISOString().slice(0, 10); };
  function opcionesEnlace(f) {
    const evA = evActual();
    const ocultas = f ? (f.ocultasHorario || []) : filasOcultasDeSerie(evA);
    const caduca = f?.caduca ? new Date(segs(f.caduca)).toISOString().slice(0, 10) : isoEn(plantilla?.dias || 30);
    const verHorario = (plantilla?.campos?.horario || 'pedir') !== 'no' && (evA.horario || []).length;
    return h`<div class="pf-opciones">
      <label class="campo pf-caduca"><span>El enlace caduca el</span><input type="date" id="pf-caduca" value="${caduca}" min="${isoEn(1)}" max="${isoEn(120)}"></label>
      ${verHorario ? h`<fieldset class="pf-horario" data-sin-estado><legend>Horario que verá el promotor</legend>
        <p class="muted mini">Quita lo que no le incumbe, como la salida de la banda o los viajes. Lo que quites no se toca cuando apliques sus cambios.</p>
        ${(evA.horario || []).map((x) => h`<label class="chk"><input type="checkbox" data-fila="${claveFila(x)}" ${ocultas.includes(claveFila(x)) ? '' : 'checked'}> <span><strong>${x.hora || '—'}</strong> ${x.actividad || ''}</span></label>`)}
      </fieldset>` : ''}</div>`;
  }
  const leerOpciones = () => {
    const iso = $('#pf-caduca', box)?.value || isoEn(plantilla?.dias || 30);
    const dias = Math.min(Math.max(Math.round((new Date(iso + 'T23:59:00') - Date.now()) / 864e5), 1), 120);
    return { ocultas: $$('[data-fila]', box).filter((x) => !x.checked).map((x) => x.dataset.fila), dias, caducaIso: iso };
  };
  const plant = async () => (plantilla ||= plantillaCompleta(await leerPlantillaForm(ev.oficinaId) || {}));
  const evActual = () => state.eventos.find((x) => x.id === ev.id) || ev;
  const crear = async (op = leerOpciones()) => {
    const p = await plant(); const datos = { ...contenidoFormulario(evActual(), p, op.ocultas), ocultasHorario: op.ocultas };
    const id = await crearFormulario({ ...datos, dias: op.dias, caducaIso: op.caducaIso }); return { id, ...datos, caduca: caducaEn(op.dias) };
  };
  // Antes de enviar se enseña el correo para cambiar lo que haga falta (destinatario, asunto y texto)
  const revisarCorreo = (titulo, datos) => modal({ titulo, cuerpo: h`<div class="form pf-correo">
      <p class="muted mini">Desde: <strong>${datos.desde || state.email}</strong></p>
      <label class="campo full"><span>Para</span><input type="email" id="mc-para" value="${datos.para}" autocomplete="off"></label>
      <label class="campo full"><span>Asunto</span><input id="mc-asunto" value="${datos.asunto}" maxlength="200"></label>
      <label class="campo full"><span>Mensaje</span><textarea id="mc-texto" rows="12">${datos.texto}</textarea></label>
      ${datos.enlace ? h`<p class="muted mini">Deja el enlace en el mensaje: es por donde entra el promotor.</p>` : ''}</div>`,
    botones: [{ txt: 'Cancelar', val: null }, { txt: 'Enviar por Gmail', val: (w) => ({ para: w.querySelector('#mc-para').value.trim(), asunto: w.querySelector('#mc-asunto').value.trim().slice(0, 200), texto: w.querySelector('#mc-texto').value.slice(0, 20000) }) }] });
  const enviar = async (f, para, respuesta = null) => {
    const p = await plant(); const dc = datosCorreo(evActual(), f);
    const asunto0 = respuesta ? 'Re: ' + rellenar(p.asunto, dc) : (f.gmail?.threadId ? 'Re: ' : '') + rellenar(p.asunto, dc);
    // El hilo sigue en la cuenta desde la que se envió la primera vez
    const desde = f.gmail?.threadId ? (f.gmail.desde || '') : (p.remitente || '');
    const elegido = await revisarCorreo(respuesta ? 'Copia para el promotor' : 'Correo para el promotor', { para, desde, asunto: asunto0, texto: respuesta || rellenar(p.cuerpo, dc), enlace: !respuesta && dc.enlace });
    if (!elegido) return false;
    if (!correoValido(elegido.para)) { toast('Escribe un correo válido del promotor', 'error'); return false; }
    if (!respuesta && !elegido.texto.includes(dc.enlace) && !await confirmar('El mensaje no lleva el enlace', 'Sin el enlace el promotor no podrá rellenar el formulario. ¿Enviar igualmente?', 'Enviar')) return false;
    para = elegido.para; const asunto = elegido.asunto, texto = elegido.texto;
    const res = await conGmail((t) => enviarCorreo(t, { para, asunto, texto, threadId: f.gmail?.threadId || '' }), desde);
    await actualizarFormulario(f, { gmail: { threadId: res.threadId || f.gmail?.threadId || '', para, desde, enviado: new Date().toISOString(), veces: (f.gmail?.veces || 0) + 1 } });
    return true;
  };
  const ocupado = async (btn, fn) => { if (btn) btn.disabled = true; try { await fn(); } catch (e) { toast(e.message || 'No se pudo', 'error'); } finally { if (btn) btn.disabled = false; } };
  box.onclick = (e) => {
    const f = formulariosDe(ev)[0]; const b = e.target.closest('button'); if (!b) return;
    const para = () => ($('#pf-para')?.value || '').trim();
    if (b.id === 'pf-crear') ocupado(b, async () => {
      const destino = para(); const op = leerOpciones();
      const nf = await crear(op); if (await enviar(nf, destino)) toast('Enlace enviado por Gmail'); else toast('Enlace creado sin enviar. Puedes enviarlo cuando quieras.');
    });
    if (b.id === 'pf-solo') ocupado(b, async () => { await crear(); toast('Enlace creado'); });
    if (b.id === 'pf-copiar') { navigator.clipboard?.writeText(urlFormulario(f.id)).then(() => toast('Enlace copiado'), () => { $('#pf-url').select(); }); }
    if (b.id === 'pf-enviar') { const destino = para(); ocupado(b, async () => { if (await enviar(f, destino)) toast('Enviado por Gmail'); }); }
    if (b.id === 'pf-redactar') ocupado(b, async () => {
      const p = await plant(); const dc = datosCorreo(evActual(), f);
      window.open(urlRedactarGmail({ para: para(), asunto: rellenar(p.asunto, dc), texto: rellenar(p.cuerpo, dc) }), '_blank', 'noopener');
      if (correoValido(para())) await actualizarFormulario(f, { gmail: { ...(f.gmail || {}), para } });
    });
    if (b.id === 'pf-copia') { const destino = para(); ocupado(b, async () => { if (await enviar(f, destino, textoCopia(evActual(), f))) toast('Copia enviada en el mismo hilo'); }); }
    if (b.id === 'pf-aplicar') ocupado(b, async () => {
      const marcados = $$('[data-cambio]:checked', box).map((x) => +x.dataset.cambio);
      await aplicar(evActual(), f, marcados); toast('Aplicado'); alAplicar && alAplicar();
    });
    if (b.id === 'pf-actualizar') ocupado(b, async () => {
      const op = leerOpciones(); plantilla = null; const p = await plant(); const d = contenidoFormulario(evActual(), p, op.ocultas);
      const alarga = caducaEn(op.dias);
      await actualizarFormulario(f, { marca: d.marca, evento: d.evento, intro: d.intro, campos: d.campos, pre: d.pre, preguntas: d.preguntas, ocultasHorario: op.ocultas, caduca: alarga,
        ...(f.estado === 'revisado' && segs(alarga) > segs(f.caduca) && caducado(f) ? { estado: 'respondido' } : {}) });
      toast('Enlace actualizado');
    });
    if (b.id === 'pf-nuevo') ocupado(b, async () => { if (!await confirmar('Enlace nuevo', 'El enlace anterior deja de funcionar y se pierde su respuesta (lo ya aplicado se queda).', 'Hacer enlace nuevo')) return; await borrarFormulario(f); await crear(); toast('Enlace nuevo creado. Recuerda enviarlo.'); });
    if (b.id === 'pf-borrar') ocupado(b, async () => { if (!await confirmar('Borrar el enlace', 'El promotor ya no podrá abrirlo y se pierde su respuesta (lo ya aplicado se queda en la hoja).', 'Borrar', 'danger')) return; await borrarFormulario(f); toast('Enlace borrado'); });
  };
  box.addEventListener('toggle', (e) => { if (e.target.matches('.pf-mas')) abierta = e.target.open; }, true);
  plant().then(() => pintar());
  pintar();
  // Se repinta solo cuando llega una respuesta (sin pisar lo que se está escribiendo en el correo)
  let firma = '';
  const quitar = onChange((q) => {
    if (!box.isConnected) { quitar(); return; }
    if (q !== 'formularios') return;
    const f = formulariosDe(ev)[0]; const nueva = JSON.stringify([f?.id, f?.estado, f?.respondidoAt, f?.gmail?.threadId, f?.caduca, f?.ocultasHorario]);
    if (nueva !== firma) { firma = nueva; const para = $('#pf-para')?.value; pintar(); if (para && $('#pf-para')) $('#pf-para').value = para; }
  });
}

function listaCambios(ev, f) {
  const rc = f.respuesta?.campos || {};
  return (f.campos || []).filter((x) => x.modo === 'pedir' && CAMPO[x.k]).map((x) => ({ c: CAMPO[x.k], k: x.k, antes: x.k === 'horario' ? limpiarValor(CAMPO.horario, horarioVisible(ev, f.ocultasHorario || [])) : leer(ev, x.k), nuevo: limpiarValor(CAMPO[x.k], rc[x.k]) }))
    .filter((x) => !vacio(x.nuevo) && !mismo(x.nuevo, x.antes));
}
function respuestasPre(f) {
  const r = f.respuesta || {};
  const a = (f.pre || []).map((t, i) => ({ pregunta: t, tipo: 'pre', r: r.pre?.[i]?.r || '', nota: String(r.pre?.[i]?.nota || '').slice(0, 1000) })).filter((x) => x.r || x.nota);
  const b = (f.preguntas || []).map((t, i) => ({ pregunta: t, tipo: 'pregunta', r: '', nota: String(r.preguntas?.[i] || '').slice(0, 1000) })).filter((x) => x.nota);
  return [...a, ...b];
}
function textoCopia(ev, f) {
  const r = f.respuesta || {}, L = [];
  L.push(`Hola${r.nombre ? ' ' + r.nombre : ''}:`, '', `Esto es lo que nos has enviado para ${f.evento?.banda || ''} el ${fechaLarga(ev.fecha)}${ev.ciudad ? ' en ' + ev.ciudad : ''}:`, '');
  (f.campos || []).filter((x) => x.modo === 'pedir').forEach((x) => { const c = CAMPO[x.k]; const v = textoValor(c, limpiarValor(c, r.campos?.[x.k])); if (v) L.push(`${c.l}: ${v.includes('\n') ? '\n  ' + v.replace(/\n/g, '\n  ') : v}`); });
  respuestasPre(f).forEach((x) => L.push(`${x.pregunta}: ${x.r === 'si' ? 'Sí' : x.r === 'no' ? 'No' : ''}${x.nota ? (x.r ? ' — ' : '') + x.nota : ''}`));
  if (r.comentario) L.push('', 'Comentario: ' + r.comentario);
  L.push('', 'Si algo no está bien, puedes cambiarlo en el mismo enlace mientras no caduque:', urlFormulario(f.id), '', 'Gracias,', marcaHoja(ev).nombre || '');
  return L.join('\n');
}
const NUMEROS = new Set(['venue.aforo', 'venue.boca', 'venue.fondo', 'venue.altura']);
async function aplicar(ev, f, marcados) {
  const cambios = listaCambios(ev, f).filter((_, i) => marcados.includes(i));
  // Se fusiona por bloques (venue, hotel…) para no pisar lo que no se toca
  const parcial = {};
  for (const c of cambios) {
    const [a, b] = c.k.split('.');
    let v = c.nuevo; if (NUMEROS.has(c.k) && v !== '' && !isNaN(+String(v).replace(',', '.'))) v = +String(v).replace(',', '.');
    // Horario: lo que no vio el promotor se mantiene y todo se ordena por hora
    if (c.k === 'horario') { const ocultas = f.ocultasHorario || []; v = [...v, ...(ev.horario || []).filter((x) => ocultas.includes(claveFila(x)))].sort((a, b) => String(a.hora || '99').localeCompare(String(b.hora || '99'))); }
    if (b) parcial[a] = { ...(parcial[a] || ev[a] || {}), [b]: v }; else parcial[a] = v;
  }
  if (Object.keys(parcial).length) await actualizarEvento(ev, parcial);
  // Preproducción: tareas preguntadas y preguntas propias
  const resp = respuestasPre(f);
  if (resp.length) {
    const prod = await leerProduccion(ev);
    const items = (prod?.items || []).map((i) => ({ fase: 'general', responsable: '', fecha: '', notas: '', ...i }));
    for (const x of resp) {
      let it = items.find((i) => i.texto === x.pregunta);
      if (!it) { it = { fase: x.tipo === 'pre' ? (PLANTILLA_PRE.find(([, t]) => t === x.pregunta)?.[0] || 'general') : 'general', texto: x.pregunta.slice(0, 200), hecho: false, responsable: '', fecha: '', notas: '' }; items.push(it); }
      const nota = `Promotor: ${x.r === 'si' ? 'sí' : x.r === 'no' ? 'no' : ''}${x.nota ? (x.r ? ' — ' : '') + x.nota : ''}`.slice(0, 300);
      it.notas = nota;
      if (x.r === 'si' || x.tipo === 'pregunta') it.hecho = true;
    }
    await guardarProduccion(ev, items);
  }
  await actualizarFormulario(f, { estado: 'revisado', revisadoAt: new Date().toISOString() });
}

// ---------- Pantalla Preproducción ----------
const filtroPre = { ver: 'proximas' };
export function vistaPreproduccion(_, __, main) {
  if (!puedePre()) return ir('/eventos');
  const oid = state.vista, hoy = todayISO();
  const todos = eventosVisibles().filter((e) => e.oficinaId === oid && e.estado !== 'cancelado');
  const fs = (ev) => formulariosDe(ev)[0];
  const proximas = todos.filter((e) => (e.fecha || '') >= hoy).sort((a, b) => (a.fecha || '').localeCompare(b.fecha || ''));
  const grupos = {
    proximas: proximas,
    revisar: todos.filter((e) => fs(e)?.estado === 'respondido').sort((a, b) => (a.fecha || '').localeCompare(b.fecha || '')),
    sinEnviar: proximas.filter((e) => !fs(e)),
    pasadas: todos.filter((e) => (e.fecha || '') < hoy).sort((a, b) => (b.fecha || '').localeCompare(a.fecha || '')).slice(0, 40)
  };
  if (!grupos[filtroPre.ver]) filtroPre.ver = 'proximas';
  const lista = grupos[filtroPre.ver];
  const NOMBRES = { proximas: 'Próximas', revisar: 'Por revisar', sinEnviar: 'Sin formulario', pasadas: 'Pasadas' };
  setHTML(main, h`<div class="pagina preprod">
    <div class="titulo-fila"><h1 class="titulo">Preproducción</h1><a class="btn ghost" href="#/formulario-promotor">${ico('ajustes')}<span>Formulario del promotor</span></a></div>
    <p class="muted mini">Solo responsable y editores de la oficina. Cada fecha con su checklist, sus contactos y el formulario que rellena el promotor.</p>
    <div class="chips" id="pp-filtro">${Object.entries(NOMBRES).map(([k, t]) => h`<button type="button" class="chip-btn ${filtroPre.ver === k ? 'on' : ''}" data-ver="${k}">${t} (${grupos[k].length})</button>`)}</div>
    ${lista.length ? h`<div class="pp-lista">${lista.map((ev) => {
      const f = fs(ev), av = ev.avance || {}, pct = av.total ? Math.round(av.hechos / av.total * 100) : 0;
      const dias = Math.round((new Date(ev.fecha + 'T12:00') - new Date(hoy + 'T12:00')) / 864e5);
      const pr = ev.promotor || {};
      return h`<article class="pp-item ${f?.estado === 'respondido' ? 'pp-nuevo' : ''}">
        <a class="pp-fecha" href="#/evento/${ev.id}?tab=pre"><strong>${fmtFecha(ev.fecha, { day: 'numeric' })}</strong><span>${fmtFecha(ev.fecha, { month: 'short' })}</span></a>
        <div class="pp-cuerpo">
          <a href="#/evento/${ev.id}?tab=pre" class="pp-tit"><strong>${nombresGrupos(ev)}</strong> <span class="muted">· ${[ev.ciudad, ev.venue?.nombre].filter(Boolean).join(' · ') || ev.titulo}</span></a>
          <div class="pp-meta">
            <span class="pp-avance" title="Checklist"><span class="barra-progreso"><span style="width:${pct}%"></span></span>${av.total ? `${av.hechos}/${av.total}` : 'Sin checklist'}</span>
            <span class="badge ${f ? (f.estado === 'respondido' ? 'b-aviso' : f.estado === 'revisado' ? 'b-ok' : '') : 'b-no'}">${f ? (ESTADOS[f.estado] || f.estado) + (f.estado === 'enviado' && caducado(f) ? ' · caducado' : '') : 'Formulario sin enviar'}</span>
            ${dias >= 0 && dias <= 14 ? h`<span class="badge b-aviso">${dias === 0 ? 'Hoy' : dias === 1 ? 'Mañana' : `En ${dias} días`}</span>` : ''}
          </div>
          ${pr.nombre || pr.telefono || pr.email ? h`<div class="pp-contacto"><span>${pr.nombre || 'Promotor'}</span>
            ${pr.telefono ? h`<a href="tel:${String(pr.telefono).replace(/[^\d+]/g, '')}" class="ico-btn" aria-label="Llamar a ${pr.nombre || 'promotor'}">${ico('tel')}</a>` : ''}
            ${pr.email ? h`<a href="mailto:${pr.email}" class="ico-btn" aria-label="Escribir a ${pr.nombre || 'promotor'}">${ico('mail')}</a>` : ''}</div>` : ''}
        </div></article>`;
    })}</div>` : h`<div class="vacio">${filtroPre.ver === 'revisar' ? 'No hay respuestas pendientes de revisar.' : filtroPre.ver === 'sinEnviar' ? 'Todas las próximas fechas tienen formulario.' : 'No hay fechas.'}</div>`}
  </div>`);
  $('#pp-filtro').onclick = (e) => { const b = e.target.closest('[data-ver]'); if (b) { filtroPre.ver = b.dataset.ver; vistaPreproduccion(_, __, main); } };
}
export const pendientesRevisar = () => (puedePre() ? (state.formularios[state.vista] || []).filter((f) => f.estado === 'respondido').length : 0);
