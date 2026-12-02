// Buscador de restaurantes, hoteles y puntos de interés cerca del recinto, del hotel o de cualquier dirección.
import { h, setHTML, $, toast, modal, ir, fmtNum, fmtFecha, todayISO, safeUrl, telHref, normaliza, store } from '../util.js';
import { ico } from '../iconos.js';
import { state, puedeEditarAlgo, eventosVisibles, puedeEditar, oficinaActiva, actualizarEvento, editaOf, enVistaLector } from '../db.js';
const CAT_A_DIR = { restaurantes: 'restaurante', cafeterias: 'restaurante', bares: 'restaurante', hoteles: 'hotel' };
const puedeGuardar = () => eventosVisibles().some(puedeEditar) || puedeEditarAlgo();
import { CATEGORIAS, lugaresOSM, lugaresGoogle, geocodificar, gmapsLugar, cabeEnParking, TIPOS_PARKING, gmapsBuscar, gmapsEmbedBusqueda } from '../geo.js';
import { recursosDe } from './recursos.js';

let centro = null;      // {lat, lng, texto}
let resultados = [];
let cat = store.get('lugaresCat', 'restaurantes');
let radio = store.get('lugaresRadio', 1500);
let vehiculo = store.get('lugaresVehiculo', { id: '', alto: '', ancho: '', largo: '', mma: '' });
let ocultarNoCaben = store.get('lugaresOcultar', false);
let fuente = store.get('lugaresFuente', 'gmaps');
const ZOOM = { 500: 16, 1000: 15, 1500: 15, 3000: 14, 5000: 13, 10000: 12 };
// Texto de búsqueda para Google Maps: categoría (+ filtro) cerca del punto elegido
function textoGoogle() {
  const f = $('#l-filtro')?.value.trim();
  const m = medidas();
  let que = CATEGORIAS[cat].g;
  if (cat === 'parking' && (m.alto > 2.1 || m.largo > 6 || m.mma > 3500)) que = m.mma > 3500 || m.largo > 7.5 ? 'parking para camiones y autocaravanas' : 'parking para furgonetas';
  const donde = centro.texto && centro.texto !== 'Mi ubicación' ? centro.texto : `${centro.lat.toFixed(5)},${centro.lng.toFixed(5)}`;
  return `${f ? f + ' ' : ''}${que} cerca de ${donde}`;
}
// Vehículos disponibles: los de la oficina y los asignados a las hojas que ve la persona
function vehiculosDisponibles() {
  const out = new Map();
  Object.keys(state.oficinas || {}).forEach((oid) => recursosDe(oid, 'vehiculos').filter((v) => v.estado !== 'baja').forEach((v) => out.set(v.id, v)));
  eventosVisibles().forEach((e) => (e.vehiculos || []).forEach((v) => { if (!out.has(v.id)) out.set(v.id, v); }));
  return [...out.values()].sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
}
const num = (v) => { const n = parseFloat(String(v ?? '').replace(',', '.')); return Number.isFinite(n) && n > 0 ? n : 0; };
const medidas = () => ({ alto: num(vehiculo.alto), ancho: num(vehiculo.ancho), largo: num(vehiculo.largo), mma: num(vehiculo.mma) });

export function vista(params, __, main) {
  const evs = eventosVisibles().filter((e) => e.fecha >= todayISO() || e.id === params.ev).slice(0, 60);
  const evSel = params.ev ? state.eventos.find((e) => e.id === params.ev) : null;
  const clave = oficinaActiva()?.placesKey || '';
  setHTML(main, h`<div class="pagina">
    <h1 class="titulo">Lugares cercanos</h1>
    <section class="caja">
      <div class="campos">
        <label class="campo"><span>Cerca de una hoja de ruta</span><select id="l-ev"><option value="">— Elegir —</option>
          ${evs.map((e) => h`<option value="${e.id}" ${evSel?.id === e.id ? 'selected' : ''}>${fmtFecha(e.fecha, { day: 'numeric', month: 'short' })} · ${e.venue?.nombre || e.titulo} ${e.ciudad ? '(' + e.ciudad + ')' : ''}</option>`)}</select></label>
        <label class="campo"><span>Punto de referencia</span><select id="l-ref"><option value="venue">Recinto</option><option value="hotel">Hotel</option></select></label>
        <label class="campo full"><span>…o una dirección / ciudad</span><div class="con-btn"><input id="l-dir" type="search" placeholder="p. ej. Plaza Mayor, Salamanca" data-lugar="lugar" autocomplete="off"><button class="btn" type="button" id="b-dir" aria-label="Buscar esta dirección">${ico('buscar')}</button><button class="btn" type="button" id="b-gps" aria-label="Mi ubicación">${ico('ubicacion')}</button></div></label>
      </div>
      <p id="l-centro" class="muted">${centro ? '📍 ' + centro.texto : 'Elige una hoja de ruta, una dirección o tu ubicación.'}</p>
      <div class="chips desliza" id="l-cats">${Object.entries(CATEGORIAS).map(([k, c]) => h`<button type="button" class="chip-btn ${k === cat ? 'on' : ''}" data-cat="${k}">${c.txt}</button>`)}</div>
      <div class="campos">
        <label class="campo"><span>Radio</span><select id="l-radio">${[500, 1000, 1500, 3000, 5000, 10000].map((r) => h`<option value="${r}" ${r === radio ? 'selected' : ''}>${r < 1000 ? r + ' m' : r / 1000 + ' km'}</option>`)}</select></label>
        <label class="campo"><span>Fuente</span><select id="l-fuente"><option value="gmaps" ${fuente === 'gmaps' ? 'selected' : ''}>Google Maps (gratis)</option><option value="osm" ${fuente === 'osm' ? 'selected' : ''}>Solo lista (OpenStreetMap)</option>${clave ? h`<option value="google" ${fuente === 'google' ? 'selected' : ''}>Google Places (lista con valoraciones)</option>` : ''}</select></label>
        <label class="campo"><span>Filtrar por nombre / tipo</span><input id="l-filtro" type="search" placeholder="pizza, vegano, 24h…"></label>
      </div>
      <div id="l-vehiculo" class="caja-vehiculo" ${cat === 'parking' ? '' : 'hidden'}>
        <p class="mini"><strong>¿Con qué vehículo?</strong> Se comprueba la altura, la anchura, la longitud y el peso que admite cada parking.</p>
        <div class="campos">
          <label class="campo"><span>Vehículo</span><select id="l-veh"><option value="">Medidas a mano</option>${vehiculosDisponibles().map((v) => h`<option value="${v.id}" ${vehiculo.id === v.id ? 'selected' : ''}>${v.nombre}${v.matricula ? ' · ' + v.matricula : ''}${v.alto ? ` (${String(v.alto).replace('.', ',')} m alto)` : ''}</option>`)}</select></label>
          <label class="campo"><span>Alto (m)</span><input id="l-alto" inputmode="decimal" value="${vehiculo.alto}" placeholder="2,55"></label>
          <label class="campo"><span>Ancho (m)</span><input id="l-ancho" inputmode="decimal" value="${vehiculo.ancho}" placeholder="2,45"></label>
          <label class="campo"><span>Largo (m)</span><input id="l-largo" inputmode="decimal" value="${vehiculo.largo}" placeholder="6,0"></label>
          <label class="campo"><span>Peso máx. (kg)</span><input id="l-mma" inputmode="numeric" value="${vehiculo.mma}" placeholder="3500"></label>
        </div>
        <label class="chk mini"><input type="checkbox" id="l-ocultar" ${ocultarNoCaben ? 'checked' : ''}> Ocultar los parkings donde no cabe</label>
        <p class="muted mini" id="l-veh-aviso"></p>
      </div>
      <button class="btn primary grande" type="button" id="b-buscar">${ico('buscar')} Buscar</button>
      ${!clave && puedeGuardar() ? h`<p class="muted mini">Para resultados de Google (valoraciones, horarios) añade una clave de Google Places en Más → Mi oficina. Cada resultado se abre igualmente en Google Maps.</p>` : ''}
    </section>
    <div id="l-mapa"></div>
    <div id="l-res"></div>
  </div>`);

  const usarEvento = () => {
    const ev = state.eventos.find((e) => e.id === $('#l-ev').value);
    if (!ev) return;
    const ref = $('#l-ref').value;
    if (ref === 'venue' && ev.venue?.lat) { centro = { lat: ev.venue.lat, lng: ev.venue.lng, texto: ev.venue.nombre || ev.ciudad, ev: ev.id }; }
    else {
      const txt = ref === 'hotel' ? [ev.hotel?.nombre, ev.hotel?.direccion].filter(Boolean).join(', ') : [ev.venue?.nombre, ev.venue?.direccion, ev.ciudad].filter(Boolean).join(', ');
      if (!txt) return toast(ref === 'hotel' ? 'Esta hoja no tiene hotel' : 'Esta hoja no tiene recinto', 'error');
      return buscarDireccion(txt, ev.id);
    }
    $('#l-centro').textContent = '📍 ' + centro.texto;
  };
  const buscarDireccion = async (txt, evId) => {
    $('#l-centro').textContent = 'Localizando…';
    try {
      const r = await geocodificar(txt, 1);
      if (!r.length) { $('#l-centro').textContent = 'No encontrado: ' + txt; return; }
      centro = { lat: r[0].lat, lng: r[0].lng, texto: r[0].corto, ev: evId || null };
      $('#l-centro').textContent = '📍 ' + centro.texto;
    } catch (e) { $('#l-centro').textContent = e.message; }
  };

  $('#l-ev').onchange = usarEvento;
  $('#l-ref').onchange = usarEvento;
  $('#b-dir').onclick = () => $('#l-dir').value.trim() && buscarDireccion($('#l-dir').value.trim());
  $('#l-dir').addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); $('#b-dir').click(); } });
  $('#b-gps').onclick = () => {
    if (!navigator.geolocation) return toast('Este dispositivo no da la ubicación', 'error');
    $('#l-centro').textContent = 'Obteniendo ubicación…';
    navigator.geolocation.getCurrentPosition(
      (p) => { centro = { lat: p.coords.latitude, lng: p.coords.longitude, texto: 'Mi ubicación' }; $('#l-centro').textContent = '📍 Mi ubicación'; },
      () => { $('#l-centro').textContent = 'Permiso de ubicación denegado'; }, { enableHighAccuracy: true, timeout: 10000 });
  };
  $('#l-cats').onclick = (e) => {
    const b = e.target.closest('[data-cat]'); if (!b) return;
    cat = b.dataset.cat; store.set('lugaresCat', cat);
    $('#l-cats').querySelectorAll('.chip-btn').forEach((x) => x.classList.toggle('on', x === b));
    $('#l-vehiculo').hidden = cat !== 'parking';
  };
  const avisoVeh = () => {
    const v = vehiculosDisponibles().find((x) => x.id === vehiculo.id);
    $('#l-veh-aviso').textContent = v && !(v.alto || v.ancho || v.largo) ? `«${v.nombre}» no tiene medidas guardadas: añádelas en Vehículos y material o escríbelas aquí.` : '';
  };
  $('#l-veh').onchange = (e) => {
    const v = vehiculosDisponibles().find((x) => x.id === e.target.value);
    vehiculo = v ? { id: v.id, alto: v.alto ?? '', ancho: v.ancho ?? '', largo: v.largo ?? '', mma: v.mma ?? '' } : { ...vehiculo, id: '' };
    ['alto', 'ancho', 'largo', 'mma'].forEach((k) => { $('#l-' + k).value = vehiculo[k]; });
    store.set('lugaresVehiculo', vehiculo); avisoVeh(); if (resultados.length) pintarRes();
  };
  ['alto', 'ancho', 'largo', 'mma'].forEach((k) => $('#l-' + k).addEventListener('input', (e) => { vehiculo[k] = e.target.value.trim(); store.set('lugaresVehiculo', vehiculo); if (resultados.length) pintarRes(); }));
  $('#l-ocultar').onchange = (e) => { ocultarNoCaben = e.target.checked; store.set('lugaresOcultar', ocultarNoCaben); pintarRes(); };
  avisoVeh();
  // Si la hoja elegida lleva vehículo, se propone ese
  $('#l-ev').addEventListener('change', () => {
    const ev = state.eventos.find((e) => e.id === $('#l-ev').value); const v = ev?.vehiculos?.[0];
    if (v && cat === 'parking' && vehiculo.id !== v.id && $('#l-veh').querySelector(`option[value="${v.id}"]`)) { $('#l-veh').value = v.id; $('#l-veh').dispatchEvent(new Event('change')); }
  });
  $('#l-radio').onchange = (e) => { radio = +e.target.value; store.set('lugaresRadio', radio); };
  $('#l-fuente').onchange = (e) => { fuente = e.target.value; store.set('lugaresFuente', fuente); };
  $('#l-filtro').addEventListener('input', () => pintarRes());
  $('#b-buscar').onclick = buscar;

  if (evSel && !centro) usarEvento();
  if (resultados.length) pintarRes();
}

async function buscar() {
  if (!centro) return toast('Primero elige dónde buscar', 'error');
  const btn = $('#b-buscar'); btn.disabled = true;
  setHTML($('#l-res'), h`<div class="vacio">Buscando ${CATEGORIAS[cat].txt.toLowerCase()}…</div>`);
  try {
    const fu = $('#l-fuente').value;
    setHTML($('#l-mapa'), '');
    if (fu === 'gmaps') pintarMapaGoogle();
    if (fu === 'google') {
      const f = $('#l-filtro').value.trim();
      resultados = await lugaresGoogle(oficinaActiva()?.placesKey, `${f ? f + ' ' : ''}${CATEGORIAS[cat].g}`, centro.lat, centro.lng, radio);
    } else {
      resultados = await lugaresOSM(centro.lat, centro.lng, radio, cat);
    }
    resultados.forEach((r) => { r.categoria = CATEGORIAS[cat].txt; });
    pintarRes();
  } catch (e) {
    setHTML($('#l-res'), h`<div class="vacio">${$('#l-fuente').value === 'gmaps' ? 'La lista de OpenStreetMap no responde ahora mismo; el mapa de Google de arriba sí funciona. ' : ''}${e.message}</div>`);
  } finally { btn.disabled = false; }
}

// Resultados de Google Maps en un mapa incrustado (gratis, sin clave) + botón para abrir la app de Google Maps
function pintarMapaGoogle() {
  const q = textoGoogle();
  setHTML($('#l-mapa'), h`<section class="caja mapa-google">
    <div class="mg-cab"><h2>Google Maps</h2><a class="btn sm primary" target="_blank" rel="noopener" href="${gmapsBuscar(q)}">${ico('mapa')} Abrir en Google Maps</a></div>
    <p class="muted mini">Buscando «${q}». Toca un sitio del mapa para ver valoraciones, horarios, fotos y cómo llegar.</p>
    ${window.__SP_DEMO ? h`<div class="mapa-demo">Aquí se verá Google Maps con los resultados (en la vista previa no se pueden cargar mapas)</div>`
      : h`<iframe class="mapa mapa-lugares" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Resultados en Google Maps" src="${gmapsEmbedBusqueda(q, centro.lat, centro.lng, ZOOM[radio] || 15)}"></iframe>`}
    ${cat === 'parking' ? h`<p class="mini">Google no dice la altura ni la anchura máximas. Debajo tienes la lista con la comprobación de medidas de tu vehículo.</p>` : h`<p class="muted mini">Debajo, la lista para guardar sitios en la hoja de ruta o en el directorio.</p>`}
  </section>`);
}

function pintarRes() {
  const f = normaliza($('#l-filtro')?.value);
  const esParking = resultados.some((r) => r.limites) || (cat === 'parking' && $('#l-fuente')?.value === 'google');
  const v = medidas();
  resultados.forEach((r) => { r.cabe = esParking && r.limites ? cabeEnParking(r, v) : null; });
  const orden = { cabe: 0, duda: 1, sinvehiculo: 1, no: 2 };
  let lista = resultados.filter((r) => !f || normaliza(r.nombre + ' ' + r.tipo + ' ' + (r.horario || '')).includes(f));
  const ocultos = ocultarNoCaben ? lista.filter((r) => r.cabe?.estado === 'no').length : 0;
  if (ocultarNoCaben) lista = lista.filter((r) => r.cabe?.estado !== 'no');
  if (lista.some((r) => r.cabe)) lista = [...lista].sort((a, b) => (orden[a.cabe?.estado] ?? 1) - (orden[b.cabe?.estado] ?? 1) || a.distancia - b.distancia);
  const n = (e) => lista.filter((r) => r.cabe?.estado === e).length;
  const etiqueta = (k, x) => x != null ? `${k} ${String(x).replace('.', ',')} m` : '';
  setHTML($('#l-res'), !lista.length ? h`<div class="vacio">Sin resultados. Prueba con más radio u otra categoría.</div>` : h`
    <p class="muted">${lista.length} resultado(s)${ocultos ? ` · ${ocultos} oculto(s) porque no cabe el vehículo` : ''}</p>
    ${esParking && !resultados.some((r) => r.limites) ? h`<p class="aviso-mini">Google no da las medidas máximas de los parkings. Para comprobar el gálibo usa la fuente OpenStreetMap.</p>` : ''}
    ${esParking && lista.some((r) => r.cabe) && v.alto + v.ancho + v.largo + v.mma > 0 ? h`<p class="mini resumen-cabe"><span class="cabe-si">✅ ${n('cabe')} caben</span> <span class="cabe-duda">⚠️ ${n('duda')} sin confirmar</span> <span class="cabe-no">⛔ ${n('no')} no caben</span></p>` : ''}
    ${esParking && !(v.alto + v.ancho + v.largo + v.mma) ? h`<p class="aviso-mini">Elige el vehículo o escribe sus medidas para saber en qué parkings cabe.</p>` : ''}
    <div class="lugares">${lista.map((r, i) => h`<article class="lugar">
      <div class="l-top"><h3>${r.nombre}</h3>${r.distancia != null ? h`<span class="dist">${r.distancia < 1 ? fmtNum(r.distancia * 1000) + ' m' : fmtNum(r.distancia, 1) + ' km'}</span>` : ''}</div>
      <p class="muted">${[r.tipo, r.valoracion].filter(Boolean).join(', ')}</p>
      ${r.direccion ? h`<p>${r.direccion}</p>` : ''}
      ${r.horario ? h`<p class="mini">🕑 ${r.horario}</p>` : ''}
      ${r.limites ? h`<p class="mini muted">${[TIPOS_PARKING[r.tipoParking], etiqueta('alto máx.', r.limites.alto), etiqueta('ancho máx.', r.limites.ancho), etiqueta('largo máx.', r.limites.largo), r.limites.peso ? `peso máx. ${String(r.limites.peso / 1000).replace('.', ',')} t` : '', r.camiones === 'si' ? 'admite camiones' : '', r.plazasParking ? r.plazasParking + ' plazas' : '', r.pago].filter(Boolean).join(' · ') || 'Sin datos de medidas en OpenStreetMap'}</p>` : ''}
      ${r.cabe && r.cabe.estado !== 'sinvehiculo' ? h`<p class="cabe cabe-${r.cabe.estado}">${r.cabe.estado === 'cabe' ? '✅ Cabe' : r.cabe.estado === 'no' ? '⛔ No cabe' : '⚠️ Sin confirmar'}: ${r.cabe.motivos.join('; ')}</p>` : ''}
      <div class="fila-btn">
        <a class="btn sm" target="_blank" rel="noopener" href="${safeUrl(gmapsLugar(r))}">${ico('mapa')} Google Maps</a>
        ${r.telefono ? h`<a class="btn sm" href="${telHref(r.telefono)}">${ico('tel')} Llamar</a>` : ''}
        ${safeUrl(r.web) ? h`<a class="btn sm" target="_blank" rel="noopener" href="${safeUrl(r.web)}">Web</a>` : ''}
        ${puedeGuardar() ? h`<button class="btn sm" type="button" data-guardar="${resultados.indexOf(r)}">${ico('guardar')} A la hoja</button>` : ''}
        ${!enVistaLector() && editaOf(state.vista) ? h`<button class="btn sm" type="button" data-dir="${resultados.indexOf(r)}">${ico('directorio')} Al directorio</button>` : ''}
      </div></article>`)}</div>`);
  $('#l-res').onclick = async (e) => {
    const d = e.target.closest('[data-dir]');
    if (d) {
      const r = resultados[+d.dataset.dir];
      const q = new URLSearchParams({ nombre: r.nombre, direccion: r.direccion || '', cat: CAT_A_DIR[cat] || 'otro', tel: r.telefono || '', web: r.web || '', url: r.url || '', ...(r.lat != null ? { lat: r.lat, lng: r.lng } : {}) });
      ir('/directorio/nuevo?' + q.toString());
      return;
    }
    const b = e.target.closest('[data-guardar]'); if (!b) return;
    guardarEnHoja(resultados[+b.dataset.guardar]);
  };
}

async function guardarEnHoja(l) {
  const evs = eventosVisibles().filter(puedeEditar).filter((e) => e.fecha >= todayISO()).slice(0, 60);
  let ev = centro?.ev ? state.eventos.find((e) => e.id === centro.ev && puedeEditar(e)) : null;
  if (!ev) {
    if (!evs.length) return toast('No hay hojas de ruta próximas', 'error');
    const i = await modal({ titulo: 'Guardar en hoja de ruta', cuerpo: h`<select id="m-ev">${evs.map((e, k) => h`<option value="${k}">${fmtFecha(e.fecha, { day: 'numeric', month: 'short' })} · ${e.titulo}</option>`)}</select>`,
      botones: [{ txt: 'Cancelar', val: null }, { txt: 'Guardar', val: (w) => w.querySelector('#m-ev').value }] });
    if (i === null) return;
    ev = evs[+i];
  }
  const nuevo = { nombre: l.nombre, categoria: l.categoria || '', direccion: l.direccion || '', url: gmapsLugar(l) };
  if ((ev.lugares || []).some((x) => x.nombre === nuevo.nombre)) return toast('Ya estaba guardado en esa hoja');
  try { await actualizarEvento(ev, { lugares: [...(ev.lugares || []), nuevo] }); toast(`Guardado en «${ev.titulo}»`); }
  catch (e) { toast(e.message, 'error'); }
}
