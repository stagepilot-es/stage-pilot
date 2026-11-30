// Buscador de restaurantes, hoteles y puntos de interés cerca del recinto, del hotel o de cualquier dirección.
import { h, setHTML, $, toast, modal, ir, fmtNum, fmtFecha, todayISO, safeUrl, telHref, normaliza, store } from '../util.js';
import { ico } from '../iconos.js';
import { state, puedeEditarAlgo, eventosVisibles, puedeEditar, oficinaActiva, actualizarEvento, editaOf, enVistaLector } from '../db.js';
const CAT_A_DIR = { restaurantes: 'restaurante', cafeterias: 'restaurante', bares: 'restaurante', hoteles: 'hotel' };
const puedeGuardar = () => eventosVisibles().some(puedeEditar) || puedeEditarAlgo();
import { CATEGORIAS, lugaresOSM, lugaresGoogle, geocodificar, gmapsLugar } from '../geo.js';

let centro = null;      // {lat, lng, texto}
let resultados = [];
let cat = store.get('lugaresCat', 'restaurantes');
let radio = store.get('lugaresRadio', 1500);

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
        <label class="campo full"><span>…o una dirección / ciudad</span><div class="con-btn"><input id="l-dir" type="search" placeholder="p. ej. Plaza Mayor, Salamanca"><button class="btn" type="button" id="b-dir">${ico('buscar')}</button><button class="btn" type="button" id="b-gps" aria-label="Mi ubicación">${ico('ubicacion')}</button></div></label>
      </div>
      <p id="l-centro" class="muted">${centro ? '📍 ' + centro.texto : 'Elige una hoja de ruta, una dirección o tu ubicación.'}</p>
      <div class="chips" id="l-cats">${Object.entries(CATEGORIAS).map(([k, c]) => h`<button type="button" class="chip-btn ${k === cat ? 'on' : ''}" data-cat="${k}">${c.txt}</button>`)}</div>
      <div class="campos">
        <label class="campo"><span>Radio</span><select id="l-radio">${[500, 1000, 1500, 3000, 5000, 10000].map((r) => h`<option value="${r}" ${r === radio ? 'selected' : ''}>${r < 1000 ? r + ' m' : r / 1000 + ' km'}</option>`)}</select></label>
        <label class="campo"><span>Fuente</span><select id="l-fuente"><option value="osm">OpenStreetMap (gratis)</option>${clave ? h`<option value="google">Google Places</option>` : ''}</select></label>
        <label class="campo"><span>Filtrar por nombre / tipo</span><input id="l-filtro" type="search" placeholder="pizza, vegano, 24h…"></label>
      </div>
      <button class="btn primary grande" type="button" id="b-buscar">${ico('buscar')} Buscar</button>
      ${!clave && puedeGuardar() ? h`<p class="muted mini">Para resultados de Google (valoraciones, horarios) añade una clave de Google Places en Más → Mi oficina. Cada resultado se abre igualmente en Google Maps.</p>` : ''}
    </section>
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
  };
  $('#l-radio').onchange = (e) => { radio = +e.target.value; store.set('lugaresRadio', radio); };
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
    if ($('#l-fuente').value === 'google') {
      const f = $('#l-filtro').value.trim();
      resultados = await lugaresGoogle(oficinaActiva()?.placesKey, `${f ? f + ' ' : ''}${CATEGORIAS[cat].g}`, centro.lat, centro.lng, radio);
    } else {
      resultados = await lugaresOSM(centro.lat, centro.lng, radio, cat);
    }
    resultados.forEach((r) => { r.categoria = CATEGORIAS[cat].txt; });
    pintarRes();
  } catch (e) {
    setHTML($('#l-res'), h`<div class="vacio">${e.message}</div>`);
  } finally { btn.disabled = false; }
}

function pintarRes() {
  const f = normaliza($('#l-filtro')?.value);
  const lista = resultados.filter((r) => !f || normaliza(r.nombre + ' ' + r.tipo + ' ' + (r.horario || '')).includes(f));
  setHTML($('#l-res'), !lista.length ? h`<div class="vacio">Sin resultados. Prueba con más radio u otra categoría.</div>` : h`
    <p class="muted">${lista.length} resultado(s)</p>
    <div class="lugares">${lista.map((r, i) => h`<article class="lugar">
      <div class="l-top"><h3>${r.nombre}</h3>${r.distancia != null ? h`<span class="dist">${r.distancia < 1 ? fmtNum(r.distancia * 1000) + ' m' : fmtNum(r.distancia, 1) + ' km'}</span>` : ''}</div>
      <p class="muted">${[r.tipo, r.valoracion].filter(Boolean).join(' · ')}</p>
      ${r.direccion ? h`<p>${r.direccion}</p>` : ''}
      ${r.horario ? h`<p class="mini">🕑 ${r.horario}</p>` : ''}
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
