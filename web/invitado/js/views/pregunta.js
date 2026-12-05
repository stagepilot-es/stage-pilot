// Pantalla «Pregunta» (#/pregunta): un chat sencillo que contesta con los datos de la app.
import { h, setHTML, $, telHref } from '../util.js';
import { ico } from '../iconos.js';
import { responder, ejemplos } from '../pregunta.js';

// La conversación vive solo en memoria: al cerrar la app se olvida (mejor en móviles compartidos)
const conversacion = [];

const mapa = (t) => 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(t);
function valor(v, tipo) {
  if (tipo === 'tel' && /\d{3}/.test(v)) return h`<a href="${telHref(v.match(/[+\d][\d\s]{6,}\d/)?.[0] || v)}">${v}</a>`;
  if (tipo === 'mapa') return h`${v} <a class="pq-mapa" href="${mapa(v)}" target="_blank" rel="noopener">mapa</a>`;
  return h`${v}`;
}
function burbujaBot(r) {
  return h`<div class="pq-msg pq-bot">
    <p>${r.texto}</p>
    ${r.bloques.map((b) => h`<div class="pq-bloque">
      <a class="pq-tit" href="${b.href || '#/eventos'}">${b.titulo}</a>
      ${b.sub ? h`<div class="pq-sub">${b.sub}</div>` : ''}
      ${b.filas.length ? h`<dl>${b.filas.map(([et, v, tipo]) => h`<div><dt>${et}</dt><dd>${valor(v, tipo)}</dd></div>`)}</dl>` : ''}
    </div>`)}
    ${r.sugerir ? chips() : ''}
  </div>`;
}
const chips = () => h`<div class="chips pq-ejemplos">${ejemplos().map((e) => h`<button type="button" class="chip-btn" data-ej="${e}">${e}</button>`)}</div>`;

export function vista(params, _m, main) {
  setHTML(main, h`<div class="pagina pq">
    <div class="titulo-fila"><h1 class="titulo">Pregunta</h1>
      ${conversacion.length ? h`<button type="button" class="btn sm ghost" id="pq-borrar">Borrar conversación</button>` : ''}</div>
    <div class="pq-log" id="pq-log" role="log" aria-live="polite">
      <div class="pq-msg pq-bot"><p>Pregúntame lo que quieras de tus conciertos: horarios, hotel, viajes, contactos, dirección… Solo uso los datos que ya ves en la app.</p>${chips()}</div>
      ${conversacion.map((m) => (m.yo ? h`<div class="pq-msg pq-yo"><p>${m.yo}</p></div>` : burbujaBot(m.r)))}
    </div>
    <form class="pq-form" id="pq-form" autocomplete="off">
      <input type="text" id="pq-txt" enterkeyhint="send" maxlength="300" placeholder="¿A qué hora es el concierto mañana?" aria-label="Escribe tu pregunta">
      <button class="btn primary" type="submit" aria-label="Preguntar">${ico('enviar')}<span class="solo-ancho">Preguntar</span></button>
    </form>
  </div>`);
  const log = $('#pq-log'), txt = $('#pq-txt');
  const preguntar = (texto) => {
    texto = String(texto || '').trim().slice(0, 300);
    if (!texto) return;
    let r;
    try { r = responder(texto); } catch (e) { console.error(e); r = { texto: 'No he podido buscar la respuesta. Prueba otra vez.', bloques: [] }; }
    conversacion.push({ yo: texto }, { r });
    if (conversacion.length > 60) conversacion.splice(0, conversacion.length - 60);
    vista({}, null, main);
    // La pregunta recién hecha arriba, con la respuesta debajo
    $('#pq-log').lastElementChild?.previousElementSibling?.scrollIntoView({ block: 'start' });
    if (window.matchMedia('(pointer: fine)').matches) $('#pq-txt')?.focus();
  };
  $('#pq-form').onsubmit = (e) => { e.preventDefault(); preguntar(txt.value); };
  log.onclick = (e) => { const b = e.target.closest('[data-ej]'); if (b) preguntar(b.dataset.ej); };
  $('#pq-borrar')?.addEventListener('click', () => { conversacion.length = 0; vista({}, null, main); });
  if (params?.q) preguntar(params.q);
  else if (conversacion.length) log.lastElementChild?.scrollIntoView({ block: 'nearest' });
}
