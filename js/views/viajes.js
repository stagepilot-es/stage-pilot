// Calculadora de viajes: km, tiempo, combustible, peajes, coste por persona. Paradas intermedias y paradas de descanso.
import { h, setHTML, $, $$, toast, modal, debounce, fmtDuracion, fmtEuro, fmtNum, store, confirmar, fmtFecha, todayISO } from '../util.js';
import { ico } from '../iconos.js';
import { state, enVistaLector, editaOf, puedeEditarAlgo, eventosVisibles, puedeEditar, actualizarEvento, guardarRuta, borrarRuta, editaApart } from '../db.js';
const puedeRutas = () => editaApart('viajes');
import { geocodificar, ruta, gmapsRuta, buscarLugares } from '../geo.js';
import { DEFAULTS } from '../config.js';
import { recursosDe } from './recursos.js';
const FACTOR_TIPO = { coche: '1', furgoneta: 'v100', remolque: '1.25', camion: '1.35', autobus: '1.35', otro: 'v100' };

// Tipo de vehículo: «factor» alarga todo el tiempo; «vmax» limita la velocidad en cada trozo de carretera
const VEHICULOS = [
  { k: '1', txt: 'Coche (como Google Maps)', factor: 1 },
  { k: 'v100', txt: 'Furgoneta a 100 km/h', vmax: 100 },
  { k: 'v120', txt: 'Furgoneta a 120 km/h', vmax: 120 },
  { k: '1.25', txt: 'Furgoneta cargada / remolque (+25 %)', factor: 1.25 },
  { k: '1.35', txt: 'Camión ligero / bus (+35 %)', factor: 1.35 }
];
const vehiculo = (k) => VEHICULOS.find((x) => x.k === String(k)) || (String(k) === '1.15' ? VEHICULOS[1] : VEHICULOS[0]);
let puntos = [null, null]; // {texto, lat, lng}
let ultimo = null;
// Paradas de descanso: [{ n: cuántas, min: minutos de cada una, tipo: 'descanso' | 'comida' }] (por sentido)
const TIPOS_DESC = { descanso: 'Descanso', comida: 'Comida' };
const PRESETS = { p3: [{ n: 3, min: 30, tipo: 'descanso' }], p21: [{ n: 2, min: 30, tipo: 'descanso' }, { n: 1, min: 60, tipo: 'comida' }] };
const limpiarDesc = (l) => (Array.isArray(l) ? l : []).map((d) => ({ n: Math.min(20, Math.max(0, Math.round(+d?.n || 0))), min: Math.min(600, Math.max(0, Math.round(+d?.min || 0))), tipo: TIPOS_DESC[d?.tipo] ? d.tipo : 'descanso' }));
let descansos = limpiarDesc(store.get('descansos', []));
const segDescanso = (l) => l.reduce((a, d) => a + d.n * d.min * 60, 0);
const txtDescansos = (l) => (l || []).filter((d) => d.n && d.min).map((d) => `${d.n} × ${TIPOS_DESC[d.tipo].toLowerCase()} de ${minTxt(d.min)}`).join(' + ');
const minTxt = (m) => m < 60 ? `${m} min` : `${Math.floor(m / 60)} h${m % 60 ? ` ${m % 60} min` : ''}`;

export function vista(params = {}, __, main) {
  const cfg = { ...DEFAULTS, ...store.get('vehiculo', {}) };
  const flota = state.vista ? recursosDe(state.vista, 'vehiculos').filter((v) => v.estado !== 'baja') : [];
  setHTML(main, h`<div class="pagina">
    <h1 class="titulo">Calculadora de viajes</h1>
    <div class="rejilla dos">
      <section class="caja">
        <h2>Ruta</h2>
        <div id="puntos"></div>
        <div class="fila-btn acciones-ruta">
          <button type="button" class="btn sm" id="b-parada">+ Añadir parada</button>
          <button type="button" class="btn sm" id="b-invertir">⇅ Invertir</button>
          ${eventosVisibles().some((e) => e.venue?.lat) ? h`<button type="button" class="btn sm ancho" id="b-desde-ev">Usar recinto de un evento</button>` : ''}
        </div>
        <h3 class="sub-desc">Paradas de descanso</h3>
        <div id="descansos"></div>
        <div class="fila-btn acciones-desc">
          <button type="button" class="btn sm" id="b-desc">+ Añadir descanso</button>
          <button type="button" class="btn sm" data-preset="p3">3 × 30 min</button>
          <button type="button" class="btn sm" data-preset="p21">2 × 30 min + comida 1 h</button>
        </div>
      </section>
      <section class="caja">
        <h2>Vehículo y costes</h2>
        <div class="campos">
          ${flota.length ? h`<label class="campo full"><span>Vehículo de la oficina</span><select id="v-flota"><option value="">— Elegir —</option>${flota.map((v) => h`<option value="${v.id}" ${params.vehiculo === v.id ? 'selected' : ''}>${v.nombre}${v.matricula ? ' · ' + v.matricula : ''}${v.consumo ? ` (${v.consumo} l/100 km)` : ''}</option>`)}</select></label>` : ''}
          <label class="campo"><span>Tipo de vehículo</span><select id="v-factor">${VEHICULOS.map((x) => h`<option value="${x.k}" ${x.k === vehiculo(cfg.factorVehiculo).k ? 'selected' : ''}>${x.txt}</option>`)}</select></label>
          <label class="campo"><span>Consumo (l/100 km)</span><input id="v-consumo" type="number" inputmode="decimal" step="0.1" value="${cfg.consumo}"></label>
          <label class="campo"><span>Precio combustible (€/l)</span><input id="v-precio" type="number" inputmode="decimal" step="0.01" value="${cfg.precioLitro}"></label>
          <label class="campo"><span>Peajes (€)</span><input id="v-peajes" type="number" inputmode="decimal" step="0.01" value="0"></label>
          <label class="campo"><span>Dietas / otros (€)</span><input id="v-otros" type="number" inputmode="decimal" step="0.01" value="0"></label>
          <label class="campo"><span>Personas</span><input id="v-personas" type="number" inputmode="numeric" min="1" value="1"></label>
          <label class="chk"><input type="checkbox" id="v-ida-vuelta"> <span>Ida y vuelta</span></label>
        </div>
        <button type="button" class="btn primary grande" id="b-calcular">${ico('viajes')} Calcular</button>
      </section>
    </div>
    <section class="caja" id="resultado" hidden></section>
    ${puedeRutas() ? h`<section class="caja"><h2>Rutas guardadas</h2><div id="rutas-g"></div></section>` : ''}
  </div>`);

  pintarPuntos();
  pintarDescansos();
  pintarRutas();
  $('#b-desc').onclick = () => { descansos.push({ n: 1, min: 30, tipo: 'descanso' }); cambiarDescansos(); };
  $$('[data-preset]').forEach((b) => { b.onclick = () => { descansos = PRESETS[b.dataset.preset].map((d) => ({ ...d })); cambiarDescansos(); }; });
  $('#b-parada').onclick = () => { puntos.splice(puntos.length - 1, 0, null); pintarPuntos(); };
  $('#b-invertir').onclick = () => { puntos.reverse(); pintarPuntos(); };
  $('#b-desde-ev') && ($('#b-desde-ev').onclick = elegirEvento);
  $('#b-calcular').onclick = calcular;
  ['v-factor', 'v-consumo', 'v-precio'].forEach((i) => $('#' + i).addEventListener('change', () =>
    store.set('vehiculo', { factorVehiculo: $('#v-factor').value, consumo: +$('#v-consumo').value, precioLitro: +$('#v-precio').value })));
  // Al elegir un vehículo de la oficina se rellenan su consumo, su tipo y sus plazas
  const flotaSel = $('#v-flota');
  if (flotaSel) {
    const aplicar = () => {
      const v = flota.find((x) => x.id === flotaSel.value); if (!v) return;
      if (v.consumo) $('#v-consumo').value = v.consumo;
      const f = FACTOR_TIPO[v.categoria]; if (f) $('#v-factor').value = f;
      if (v.plazas) $('#v-personas').value = v.plazas;
    };
    flotaSel.onchange = aplicar;
    if (params.vehiculo) aplicar();
  }
  if (ultimo) mostrar(ultimo);
}

function pintarDescansos() {
  const box = $('#descansos'); if (!box) return;
  setHTML(box, descansos.length ? descansos.map((d, i) => h`<div class="descanso" data-i="${i}">
      <input type="number" inputmode="numeric" min="1" max="20" value="${d.n}" data-k="n" aria-label="Cuántas paradas">
      <span>×</span>
      <select data-k="tipo" aria-label="Tipo de parada">${Object.entries(TIPOS_DESC).map(([k, v]) => h`<option value="${k}" ${k === d.tipo ? 'selected' : ''}>${v}</option>`)}</select>
      <span>de</span>
      <input type="number" inputmode="numeric" min="5" max="600" step="5" value="${d.min}" data-k="min" aria-label="Minutos de cada parada">
      <span>min</span>
      <button type="button" class="ico-btn danger" data-quitar-desc aria-label="Quitar parada de descanso">✕</button></div>`)
    : h`<p class="muted">Sin paradas. Añade las que vayáis a hacer (por ejemplo, 3 de 30 min).</p>`);
  box.oninput = (e) => {
    const f = e.target.closest('.descanso'); const k = e.target.dataset.k; if (!f || !k) return;
    descansos[+f.dataset.i][k] = k === 'tipo' ? e.target.value : +e.target.value;
    descansos = limpiarDesc(descansos); guardarDescansos();
  };
  box.onchange = box.oninput;
  box.onclick = (e) => { const b = e.target.closest('[data-quitar-desc]'); if (b) { descansos.splice(+b.closest('.descanso').dataset.i, 1); cambiarDescansos(); } };
}
// Se recuerdan en el dispositivo y, si ya hay un resultado, se actualiza sin volver a pedir la ruta
function guardarDescansos() {
  store.set('descansos', descansos);
  if (ultimo && $('#resultado') && !$('#resultado').hidden) { ultimo = conDescansos(ultimo); mostrar(ultimo); }
}
function cambiarDescansos() { descansos = limpiarDesc(descansos); pintarDescansos(); guardarDescansos(); }
// Suma al resultado el tiempo de las paradas (son por sentido: en ida y vuelta cuentan dos veces)
function conDescansos(R) {
  const lista = descansos.filter((d) => d.n && d.min).map((d) => ({ ...d }));
  const segDesc = segDescanso(lista) * (R.idaVuelta ? 2 : 1);
  return { ...R, descansos: lista, segDesc, segTotal: R.seg + segDesc };
}

function marcar(el, clase, texto) { el.className = 'confirma ' + clase; el.textContent = texto; }
function pintarPuntos() {
  const box = $('#puntos');
  setHTML(box, puntos.map((p, i) => {
    const etq = i === 0 ? 'Origen' : i === puntos.length - 1 ? 'Destino' : `Parada ${i}`;
    return h`<div class="punto" data-i="${i}">
      <label class="campo full"><span>${etq}</span>
        <div class="con-btn"><input type="search" autocomplete="off" placeholder="Ciudad o dirección" value="${p?.texto || ''}">
        ${i > 0 && i < puntos.length - 1 ? h`<button type="button" class="ico-btn danger" data-quitar aria-label="Quitar parada">✕</button>` : ''}</div></label>
      <div class="sugerencias" hidden></div>
      <small class="confirma ${p?.lat ? 'si' : ''}" aria-live="polite">${p?.lat ? '✓ ' + (p.nombre || p.texto) : ''}</small></div>`;
  }));
  $$('.punto', box).forEach((el) => {
    const i = +el.dataset.i;
    const input = el.querySelector('input'), sug = el.querySelector('.sugerencias');
    const buscar = debounce(async () => {
      const q = input.value.trim();
      if (q.length < 3) { sug.hidden = true; return; }
      try {
        const res = await buscarLugares(q);
        if (input.value.trim() !== q || puntos[i]?.lat) return;
        setHTML(sug, res.length ? res.map((r, k) => h`<button type="button" data-k="${k}">${r.nombre}</button>`) : h`<p class="muted">Sin resultados</p>`);
        sug.hidden = false;
        sug.onclick = (e) => {
          const b = e.target.closest('[data-k]'); if (!b) return;
          const r = res[+b.dataset.k];
          puntos[i] = { texto: r.corto, nombre: r.nombre, lat: r.lat, lng: r.lng };
          pintarPuntos();
        };
      } catch (e) { setHTML(sug, h`<p class="muted">${e.message}</p>`); sug.hidden = false; }
    }, 700); // respeta el límite de 1 petición/segundo de OpenStreetMap
    input.addEventListener('input', () => { puntos[i] = input.value ? { texto: input.value } : null; marcar(conf, '', ''); buscar(); });
    // Al salir del campo sin elegir sugerencia, se comprueba que el sitio existe y se confirma
    const conf = el.querySelector('.confirma');
    // Tocar una sugerencia no quita el foco del campo (así se elige esa y no la primera)
    sug.addEventListener('pointerdown', (e) => e.preventDefault()); sug.addEventListener('mousedown', (e) => e.preventDefault());
    input.addEventListener('change', async () => {
      const q = input.value.trim();
      if (!q || puntos[i]?.lat) return;
      if (q.length < 3) return marcar(conf, 'no', '⚠ Escribe al menos 3 letras');
      marcar(conf, 'buscando', 'Comprobando…');
      try {
        const r = (await geocodificar(q, 1))[0];
        if (!input.isConnected || input.value.trim() !== q || puntos[i]?.lat) return;
        if (r) { puntos[i] = { texto: q, nombre: r.nombre, lat: r.lat, lng: r.lng }; marcar(conf, 'si', '✓ ' + r.nombre); sug.hidden = true; }
        else marcar(conf, 'no', `⚠ No encuentro «${q}». Revisa el nombre o añade la provincia.`);
      } catch (e) { marcar(conf, 'no', '⚠ No se pudo comprobar: ' + e.message); }
    });
    el.querySelector('[data-quitar]')?.addEventListener('click', () => { puntos.splice(i, 1); pintarPuntos(); });
  });
}

async function elegirEvento() {
  const evs = eventosVisibles().filter((e) => e.venue?.lat && e.fecha >= todayISO()).slice(0, 40);
  if (!evs.length) return toast('No hay eventos próximos con ubicación', 'error');
  const r = await modal({
    titulo: 'Recinto de un evento',
    cuerpo: h`<label class="campo full"><span>Evento</span><select id="m-ev">${evs.map((e, i) => h`<option value="${i}">${fmtFecha(e.fecha, { day: 'numeric', month: 'short' })} · ${e.ciudad || ''} · ${e.venue.nombre || e.titulo}</option>`)}</select></label>
      <label class="campo full"><span>Usarlo como</span><select id="m-como"><option value="d">Destino</option><option value="o">Origen</option></select></label>`,
    botones: [{ txt: 'Cancelar', val: null }, { txt: 'Usar', val: (w) => ({ ev: evs[+w.querySelector('#m-ev').value], como: w.querySelector('#m-como').value }) }]
  });
  if (!r) return;
  const p = { texto: [r.ev.venue.nombre, r.ev.ciudad].filter(Boolean).join(', '), lat: r.ev.venue.lat, lng: r.ev.venue.lng };
  if (r.como === 'o') puntos[0] = p; else puntos[puntos.length - 1] = p;
  pintarPuntos();
}

async function calcular() {
  const faltan = puntos.some((p) => !p?.lat);
  if (faltan) {
    // Intentar geocodificar lo escrito sin elegir sugerencia
    for (let i = 0; i < puntos.length; i++) {
      const p = puntos[i];
      if (p?.texto && !p.lat) {
        const r = await geocodificar(p.texto, 1).catch(() => []);
        if (r[0]) puntos[i] = { texto: r[0].corto, nombre: r[0].nombre, lat: r[0].lat, lng: r[0].lng };
      }
    }
    pintarPuntos();
    if (puntos.some((p) => !p?.lat)) return toast('Revisa origen, paradas y destino: elige una sugerencia de la lista', 'error');
  }
  const btn = $('#b-calcular'); btn.disabled = true; btn.lastChild.textContent = ' Calculando…';
  try {
    const idaVuelta = $('#v-ida-vuelta').checked;
    const pts = idaVuelta ? [...puntos, ...puntos.slice(0, -1).reverse()] : puntos;
    const veh = vehiculo($('#v-factor').value), factor = veh.factor || 1;
    const r = await ruta(pts, veh.vmax || 0);
    const segCoche = r.segCoche;
    const km = r.metros / 1000;
    const seg = r.segundos * factor;
    const litros = km * (+$('#v-consumo').value || 0) / 100;
    const combustible = litros * (+$('#v-precio').value || 0);
    const peajes = +$('#v-peajes').value || 0, otros = +$('#v-otros').value || 0;
    const personas = Math.max(1, +$('#v-personas').value || 1);
    const total = combustible + peajes + otros;
    ultimo = conDescansos({ puntos: pts.map((p) => ({ ...p })), km, seg, factor, segCoche, tipoVeh: veh.txt.replace(/\s*\(.*$/, ''), litros, combustible, peajes, otros, total, personas, idaVuelta,
      tramos: r.tramos.map((t, i) => ({ de: pts[i].texto, a: pts[i + 1].texto, km: t.metros / 1000, seg: t.segundos * factor })) });
    mostrar(ultimo);
  } catch (e) { toast(e.message, 'error'); }
  finally { btn.disabled = false; btn.lastChild.textContent = ' Calcular'; }
}

function mostrar(R) {
  const box = $('#resultado'); box.hidden = false;
  const txt = R.puntos.map((p) => p.texto);
  if (R.segTotal == null) R = conDescansos(R);
  const descTxt = txtDescansos(R.descansos);
  setHTML(box, h`<h2>Resultado</h2>
    <div class="kpis">
      <div class="kpi"><span>Distancia</span><strong>${fmtNum(R.km)} km</strong></div>
      <div class="kpi" id="k-tiempo"><span>Tiempo estimado</span><strong>${fmtDuracion(R.segTotal)}</strong>${R.segDesc ? h`<small>${fmtDuracion(R.seg)} conduciendo + ${fmtDuracion(R.segDesc)} de paradas</small>` : ''}${(() => { const c = R.segCoche || R.seg / (R.factor || 1); return R.seg - c >= 60 ? h`<small>En coche, ${fmtDuracion(c)}. ${R.tipoVeh}: +${fmtDuracion(R.seg - c)}</small>` : ''; })()}</div>
      <div class="kpi"><span>Combustible</span><strong>${fmtEuro(R.combustible)}</strong><small>${fmtNum(R.litros, 1)} l</small></div>
      <div class="kpi"><span>Total</span><strong>${fmtEuro(R.total)}</strong><small>${fmtEuro(R.total / R.personas)} / persona</small></div>
    </div>
    ${R.tramos.length > 1 ? h`<table class="tabla"><thead><tr><th>Tramo</th><th class="num">Km</th><th class="num">Tiempo</th></tr></thead>
      <tbody>${R.tramos.map((t) => h`<tr><td>${t.de} → ${t.a}</td><td class="num">${fmtNum(t.km)}</td><td class="num">${fmtDuracion(t.seg)}</td></tr>`)}</tbody></table>` : ''}
    <p class="muted" id="r-desc">${descTxt ? `Incluye paradas${R.idaVuelta ? ' (en cada sentido)' : ''}: ${descTxt}.` : 'Tiempo sin paradas de descanso.'} Recuerda: descanso de 45 min cada 4 h 30 de conducción.</p>
    <p class="muted mini">Tiempo de OpenStreetMap ajustado a Google Maps (±2 min por hora), sin tráfico. Para el tráfico de este momento, ábrelo en Google Maps o Waze.</p>
    <div class="fila-btn">
      <a class="btn" target="_blank" rel="noopener" href="${gmapsRuta(txt[0], txt.at(-1), txt.slice(1, -1).slice(0, 9))}">${ico('mapa')} Abrir en Google Maps</a>
      ${Number.isFinite(+R.puntos.at(-1)?.lat) ? h`<a class="btn" target="_blank" rel="noopener" href="${'https://waze.com/ul?ll=' + (+R.puntos.at(-1).lat).toFixed(6) + ',' + (+R.puntos.at(-1).lng).toFixed(6) + '&navigate=yes'}">${ico('mapa')} Abrir en Waze</a>` : ''}
      ${puedeEditarAlgo() ? h`<button class="btn" type="button" id="b-a-hoja">${ico('eventos')} Añadir a hoja de ruta</button>` : ''}
      ${puedeRutas() ? h`<button class="btn" type="button" id="b-guardar-ruta">${ico('guardar')} Guardar ruta</button>` : ''}
    </div>`);
  $('#b-a-hoja')?.addEventListener('click', () => añadirAHoja(R));
  $('#b-guardar-ruta')?.addEventListener('click', async () => {
    const nombre = await modal({ titulo: 'Guardar ruta', cuerpo: h`<label class="campo full"><span>Nombre</span><input id="m-n" value="${txt[0]} → ${txt.at(-1)}"></label>`,
      botones: [{ txt: 'Cancelar', val: null }, { txt: 'Guardar', val: (w) => w.querySelector('#m-n').value.trim() }] });
    if (!nombre) return;
    try { await guardarRuta({ nombre, puntos: puntos.map((p) => ({ texto: p.texto, lat: p.lat, lng: p.lng })), descansos: R.descansos || [], km: Math.round(R.km) }); toast('Ruta guardada'); pintarRutas(); }
    catch (e) { toast(e.message, 'error'); }
  });
}

async function añadirAHoja(R) {
  const evs = eventosVisibles().filter(puedeEditar).filter((e) => e.fecha >= todayISO()).slice(0, 60);
  if (!evs.length) return toast('No hay hojas de ruta próximas', 'error');
  const r = await modal({
    titulo: 'Añadir tramo a una hoja de ruta',
    cuerpo: h`<label class="campo full"><span>Hoja de ruta</span><select id="m-ev">${evs.map((e, i) => h`<option value="${i}">${fmtFecha(e.fecha, { day: 'numeric', month: 'short' })} · ${state.grupos[e.grupoId]?.nombre || ''} · ${e.titulo}</option>`)}</select></label>
      <div class="campos"><label class="campo"><span>Tipo</span><select id="m-tipo"><option value="furgoneta">Furgoneta</option><option value="coche">Coche</option><option value="bus">Autobús</option></select></label>
      <label class="campo"><span>Hora de salida</span><input id="m-sal" type="time"></label></div>`,
    botones: [{ txt: 'Cancelar', val: null }, { txt: 'Añadir', val: (w) => ({ ev: evs[+w.querySelector('#m-ev').value], tipo: w.querySelector('#m-tipo').value, salida: w.querySelector('#m-sal').value }) }]
  });
  if (!r) return;
  let llegada = '';
  if (r.salida) {
    const [hh, mm] = r.salida.split(':').map(Number);
    const t = hh * 60 + mm + Math.round((R.segTotal ?? R.seg) / 60);
    llegada = `${String(Math.floor(t / 60) % 24).padStart(2, '0')}:${String(t % 60).padStart(2, '0')}`;
  }
  const tramo = { tipo: r.tipo, fecha: r.ev.fecha, origen: R.puntos[0].texto, destino: R.puntos.at(-1).texto, salida: r.salida, llegada,
    numero: '', localizador: '', pasajeros: '', km: Math.round(R.km), duracion: fmtDuracion(R.segTotal ?? R.seg),
    notas: [R.puntos.length > 2 ? 'Paradas: ' + R.puntos.slice(1, -1).map((p) => p.texto).join(', ') : '',
      R.segDesc ? `Descansos: ${txtDescansos(R.descansos)}${R.idaVuelta ? ' (por sentido)' : ''}; ${fmtDuracion(R.seg)} conduciendo` : ''].filter(Boolean).join('. ') };
  try { await actualizarEvento(r.ev, { viajes: [...(r.ev.viajes || []), tramo] }); toast('Tramo añadido a «' + r.ev.titulo + '»'); }
  catch (e) { toast(e.message, 'error'); }
}

function pintarRutas() {
  const box = $('#rutas-g'); if (!box) return;
  setHTML(box, state.rutas.length ? h`<ul class="contactos">${state.rutas.map((r) => h`<li><strong>${r.nombre}</strong> <span class="muted">${r.km ? r.km + ' km' : ''}</span>
    <div class="fila-btn"><button class="btn sm" type="button" data-cargar="${r.id}">Cargar</button><button class="btn sm danger" type="button" data-borrar="${r.id}">Borrar</button></div></li>`)}</ul>`
    : h`<p class="muted">Aún no hay rutas guardadas.</p>`);
  box.onclick = async (e) => {
    const c = e.target.closest('[data-cargar]'), b = e.target.closest('[data-borrar]');
    if (c) { const r = state.rutas.find((x) => x.id === c.dataset.cargar); puntos = r.puntos.map((p) => ({ ...p })); if (Array.isArray(r.descansos)) { descansos = limpiarDesc(r.descansos); store.set('descansos', descansos); pintarDescansos(); } ultimo = null; pintarPuntos(); $('#resultado').hidden = true; window.scrollTo(0, 0); }
    if (b && await confirmar('Borrar ruta', '¿Borrar esta ruta guardada?', 'Borrar', 'danger')) { await borrarRuta(b.dataset.borrar); toast('Ruta borrada'); setTimeout(pintarRutas, 300); }
  };
}
