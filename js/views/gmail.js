// Autocompletar hojas de ruta desde Gmail (solo admin/editor, permiso de solo lectura)
import { h, setHTML, $, toast, fmtFecha, todayISO, ir } from '../util.js';
import { ico } from '../iconos.js';
import { state, tokenGmail, olvidarGmail, actualizarEvento, eventosVisibles, puedeEditar, oficinaActiva, veOficina } from '../db.js';
import { leerAjustes } from '../autorrelleno.js';
import { buscarCorreos, leerCorreo, analizar } from '../gmail.js';
import { TIPOS_VIAJE } from '../catalogos.js';

const ATAJOS = {
  'Vuelos': '(vuelo OR flight OR "tarjeta de embarque" OR "boarding pass") newer_than:120d',
  'Trenes': '(renfe OR iryo OR ouigo OR "billete de tren") newer_than:120d',
  'Hoteles': '(hotel OR booking OR "check-in" OR alojamiento OR reserva) newer_than:120d',
  'Bolos': '(concierto OR bolo OR "prueba de sonido" OR rider OR "hoja de ruta") newer_than:120d'
};
let correos = [];
let ultimaQ = ATAJOS.Vuelos;
let cuenta = '';

export function vista(_, __, main) {
  setHTML(main, h`<div class="pagina">
    <h1 class="titulo">Autocompletar con Gmail</h1>
    <section class="caja">
      <p>Busca correos de reservas y la app detecta localizadores, vuelos, trenes, hoteles, fechas, horas, direcciones y teléfonos. Tú eliges qué se añade a cada hoja de ruta.</p>
      <p class="muted mini">Permiso de <strong>solo lectura</strong>. No se guarda ningún correo ni el acceso: todo ocurre en este dispositivo y el permiso caduca en 1 hora.</p>
      <label class="campo full"><span>Buzón</span><select id="g-cuenta"><option value="">Mi cuenta (${state.email})</option></select>
        <small class="muted">Tu oficina puede añadir sus buzones (booking, producción…) en «Mi oficina → Autorrelleno». Google te pedirá entrar en ese buzón y dar permiso de solo lectura.</small></label>
      <div class="chips">${Object.keys(ATAJOS).map((k) => h`<button type="button" class="chip-btn" data-q="${k}">${k}</button>`)}</div>
      <label class="campo full"><span>Búsqueda (mismo formato que el buscador de Gmail)</span>
        <div class="con-btn"><input id="g-q" type="search" value="${ultimaQ}"><button class="btn primary" id="g-buscar" type="button">${ico('buscar')} Buscar</button></div></label>
      <button class="btn ghost sm" type="button" id="g-olvidar">Desconectar Gmail en este dispositivo</button>
    </section>
    <div id="g-res"></div><div id="g-det"></div>
  </div>`);

  main.querySelector('.chips').onclick = (e) => { const b = e.target.closest('[data-q]'); if (b) { $('#g-q').value = ATAJOS[b.dataset.q]; buscar(); } };
  $('#g-buscar').onclick = buscar;
  const oid = oficinaActiva()?.id || state.staffDe[0];
  if (oid && veOficina(oid)) leerAjustes(oid).then((aj) => {
    const sel = $('#g-cuenta'); if (!sel) return;
    (aj.correos || []).filter((c) => c !== state.email).forEach((c) => sel.insertAdjacentHTML('beforeend', String(h`<option value="${c}">${c}</option>`)));
    sel.value = cuenta; if (aj.busqueda && !correos.length && ultimaQ === ATAJOS.Vuelos) { ATAJOS['De la oficina'] = aj.busqueda; main.querySelector('.chips').insertAdjacentHTML('beforeend', String(h`<button type="button" class="chip-btn" data-q="De la oficina">De la oficina</button>`)); }
  });
  $('#g-cuenta').onchange = (e) => { cuenta = e.target.value; correos = []; setHTML($('#g-res'), ''); setHTML($('#g-det'), ''); };
  $('#g-q').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); buscar(); } });
  $('#g-olvidar').onclick = () => { olvidarGmail(); toast('Gmail desconectado'); };
  if (correos.length) pintarLista();
}

async function conToken(fn) {
  try { return await fn(await tokenGmail(false, cuenta)); }
  catch (e) {
    if (e.caducado) { return fn(await tokenGmail(true, cuenta)); }
    throw e;
  }
}

async function buscar() {
  ultimaQ = $('#g-q').value.trim();
  if (!ultimaQ) return;
  setHTML($('#g-res'), h`<div class="vacio">Conectando con Gmail…</div>`); setHTML($('#g-det'), '');
  try {
    correos = await conToken((t) => buscarCorreos(t, ultimaQ));
    pintarLista();
  } catch (e) {
    console.error(e);
    const msg = e.code === 'auth/popup-blocked' ? 'El navegador bloqueó la ventana de Google. Permite ventanas emergentes y vuelve a intentarlo.' : e.message;
    setHTML($('#g-res'), h`<div class="vacio">${msg}</div>`);
  }
}

function pintarLista() {
  setHTML($('#g-res'), !correos.length ? h`<div class="vacio">No hay correos con esa búsqueda.</div>` : h`<section class="caja"><h2>Correos (${correos.length})</h2>
    <ul class="correos">${correos.map((c, i) => h`<li><button type="button" data-i="${i}"><strong>${c.asunto}</strong><small>${c.de} · ${c.fecha}</small><span>${c.resumen}</span></button></li>`)}</ul></section>`);
  $('#g-res').onclick = (e) => { const b = e.target.closest('[data-i]'); if (b) abrir(correos[+b.dataset.i]); };
}

async function abrir(c) {
  const det = $('#g-det');
  setHTML(det, h`<div class="vacio">Analizando…</div>`);
  det.scrollIntoView({ behavior: 'smooth' });
  try {
    const m = await conToken((t) => leerCorreo(t, c.id));
    const d = analizar(m);
    const evs = eventosVisibles().filter(puedeEditar).filter((e) => e.fecha >= todayISO() || d.fechas.includes(e.fecha)).slice(0, 80);
    const sugerido = evs.find((e) => d.fechas.includes(e.fecha));
    const tipoTramo = ['avion', 'tren', 'bus'].includes(d.tipo) ? d.tipo : 'otro';
    const vuelta = (arr) => arr.join(', ');
    setHTML(det, h`<section class="caja"><h2>Datos detectados</h2>
      <p class="muted">${m.asunto}</p>
      <form id="g-form" class="form">
      <div class="campos">
        <label class="campo"><span>Tipo detectado</span><select name="tipo">
          <option value="viaje" ${['avion', 'tren', 'bus'].includes(d.tipo) ? 'selected' : ''}>Tramo de viaje</option>
          <option value="hotel" ${d.tipo === 'hotel' ? 'selected' : ''}>Hotel</option>
          <option value="notas" ${['bolo', 'otro'].includes(d.tipo) ? 'selected' : ''}>Añadir a notas</option></select></label>
        <label class="campo"><span>Hoja de ruta</span><select name="ev">${evs.map((e) => h`<option value="${e.id}" ${sugerido?.id === e.id ? 'selected' : ''}>${fmtFecha(e.fecha, { day: 'numeric', month: 'short' })} · ${state.grupos[e.grupoId]?.nombre || ''} · ${e.titulo}</option>`)}</select></label>
      </div>
      <div class="campos" data-bloque="viaje">
        <label class="campo"><span>Medio</span><select name="v.tipo">${Object.entries(TIPOS_VIAJE).map(([k, v]) => h`<option value="${k}" ${k === tipoTramo ? 'selected' : ''}>${v}</option>`)}</select></label>
        <label class="campo"><span>Fecha</span><select name="v.fecha"><option value="">—</option>${d.fechas.map((f) => h`<option value="${f}">${fmtFecha(f)}</option>`)}</select></label>
        <label class="campo"><span>Origen</span><input name="v.origen" value="${d.aeropuertos[0] || ''}"></label>
        <label class="campo"><span>Destino</span><input name="v.destino" value="${d.aeropuertos[1] || ''}"></label>
        <label class="campo"><span>Salida</span><input name="v.salida" type="time" value="${d.horas[0] || ''}"></label>
        <label class="campo"><span>Llegada</span><input name="v.llegada" type="time" value="${d.horas[1] || ''}"></label>
        <label class="campo"><span>Nº vuelo / tren</span><input name="v.numero" value="${d.vuelos[0] || d.trenes[0] || ''}"></label>
        <label class="campo"><span>Localizador</span><input name="v.localizador" value="${d.localizador}"></label>
      </div>
      <div class="campos" data-bloque="hotel">
        <label class="campo"><span>Hotel</span><input name="h.nombre" value="${d.hotel}"></label>
        <label class="campo full"><span>Dirección</span><input name="h.direccion" value="${d.direcciones[0] || ''}"></label>
        <label class="campo"><span>Teléfono</span><input name="h.telefono" value="${d.telefonos[0] || ''}"></label>
        <label class="campo"><span>Localizador</span><input name="h.localizador" value="${d.localizador}"></label>
        <label class="campo"><span>Check-in</span><input name="h.checkin" value="${d.checkin}"></label>
        <label class="campo"><span>Check-out</span><input name="h.checkout" value="${d.checkout}"></label>
      </div>
      <div data-bloque="notas"><label class="campo full"><span>Texto para notas</span><textarea name="n.texto" rows="5">${[
        'Del correo: ' + m.asunto,
        d.localizador && 'Localizador: ' + d.localizador,
        d.fechas.length && 'Fechas: ' + d.fechas.map((f) => fmtFecha(f)).join(', '),
        d.horas.length && 'Horas: ' + vuelta(d.horas),
        d.direcciones.length && 'Direcciones: ' + vuelta(d.direcciones),
        d.telefonos.length && 'Teléfonos: ' + vuelta(d.telefonos),
        d.emails.length && 'Emails: ' + vuelta(d.emails)
      ].filter(Boolean).join('\n')}</textarea></label></div>
      <p class="fila-btn"><button type="button" class="btn sm" id="g-auto">✨ Autorrellenar la hoja elegida con este correo</button>
        <small class="muted">Abre el formulario de la hoja con el texto del correo ya analizado (usa lo aprendido por tu oficina).</small></p>
      <details><summary>Ver todo lo detectado</summary><pre class="mini">${JSON.stringify(d, null, 2)}</pre></details>
      <div class="barra-guardar"><button class="btn primary" type="submit">${ico('guardar')}<span>Aplicar a la hoja de ruta</span></button></div>
      </form></section>`);
    const form = $('#g-form');
    const vis = () => form.querySelectorAll('[data-bloque]').forEach((b) => { b.hidden = b.dataset.bloque !== form.elements.tipo.value; });
    form.elements.tipo.onchange = vis; vis();
    $('#g-auto').onclick = () => {
      const id = form.elements.ev.value;
      sessionStorage.setItem('sp.autorrelleno', `${m.asunto}\n${m.texto}`.slice(0, 20000));
      ir(id ? `/evento/${id}/editar` : '/evento/nuevo');
    };
    if (d.fechas.length && sugerido) form.elements['v.fecha'].value = sugerido.fecha;
    form.onsubmit = async (e) => {
      e.preventDefault();
      const ev = state.eventos.find((x) => x.id === form.elements.ev.value);
      if (!ev) return toast('Elige una hoja de ruta', 'error');
      const val = (n) => form.elements[n].value.trim();
      let parcial;
      if (form.elements.tipo.value === 'viaje') {
        parcial = { viajes: [...(ev.viajes || []), { tipo: val('v.tipo'), fecha: val('v.fecha'), origen: val('v.origen'), destino: val('v.destino'), salida: val('v.salida'), llegada: val('v.llegada'), numero: val('v.numero'), localizador: val('v.localizador'), pasajeros: '', km: '', duracion: '', notas: 'Importado de Gmail' }] };
      } else if (form.elements.tipo.value === 'hotel') {
        parcial = { hotel: { ...(ev.hotel || {}), ...Object.fromEntries(['nombre', 'direccion', 'telefono', 'localizador', 'checkin', 'checkout'].map((k) => [k, val('h.' + k) || ev.hotel?.[k] || ''])) } };
      } else {
        parcial = { notas: [ev.notas, val('n.texto')].filter(Boolean).join('\n\n') };
      }
      try { await actualizarEvento(ev, parcial); toast('Aplicado a «' + ev.titulo + '»'); ir('/evento/' + ev.id); }
      catch (er) { toast(er.message, 'error'); }
    };
  } catch (e) { setHTML(det, h`<div class="vacio">${e.message}</div>`); }
}
