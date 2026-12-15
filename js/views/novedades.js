// Novedades de cada versión, dentro de la app (v3.55). Se leen de CAMBIOS.md, el mismo registro del repositorio,
// y se enseñan solo las entradas de versiones («## vX.Y.Z — fecha — título»), sin los detalles de las pruebas.
import { h, raw, esc, setHTML, $ } from '../util.js';
import { ico } from '../iconos.js';
import { APP_VERSION } from '../config.js';

const POR_PAGINA = 12;
// Negrita y código del Markdown, sobre texto ya escapado
const enLinea = (t) => raw(esc(t).replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/`([^`]+)`/g, '<code>$1</code>'));
// Frases que solo interesan a quien programa: las que citan una prueba automática
// («Prueba nueva `v85`.», «Prueba `v66` ampliada.», «Comprobado en `tests/e2e/v81_test.py`.», «Prueba nueva `novedades`.»)
const PRUEBA = /`(?:tests\/e2e\/)?v\d+(?:_test\.py)?`|_test\.py`|^Pruebas?\s+(?:nuevas?\b|`[^`]+`\s+ampliadas?\b)/i;
const sinPruebas = (t) => t.split(/(?<=\.)\s+/).filter((frase) => !PRUEBA.test(frase)).join(' ').trim();

export function leer(md) {
  const versiones = [];
  let v = null;
  for (const linea of String(md).split(/\r?\n/)) {
    const cab = linea.match(/^##\s+v(\d+\.\d+(?:\.\d+)?)\s*(?:—|-)\s*([^—]+?)\s*(?:(?:—|-)\s*(.*))?$/);
    if (cab) { v = { version: cab[1], fecha: cab[2].trim(), titulo: (cab[3] || '').trim(), puntos: [] }; versiones.push(v); continue; }
    if (/^##\s/.test(linea)) { v = null; continue; } // otras entradas (p. ej. solo de pruebas) no se enseñan
    const p = linea.match(/^\s*[-*]\s+(.*)$/);
    const texto = p ? sinPruebas(p[1]) : '';
    if (v && texto) v.puntos.push(texto);
  }
  return versiones.filter((x) => x.puntos.length || x.titulo);
}

export async function vista(_, __, main) {
  setHTML(main, h`<div class="pagina novedades">
    <a href="#/ajustes" class="volver">${ico('atras')} Ajustes</a>
    <h1 class="titulo">Novedades</h1>
    <p class="muted">Lo nuevo de cada versión. Tienes instalada la ${APP_VERSION.replace(/\s.*$/, '')}.</p>
    <div id="nov-lista"><p class="muted">Cargando…</p></div>
  </div>`);
  let versiones;
  try {
    const r = await fetch('CAMBIOS.md', { cache: 'no-cache' });
    if (!r.ok) throw new Error(r.status);
    versiones = leer(await r.text());
  } catch {
    return setHTML($('#nov-lista'), h`<p class="vacio">No se pudieron cargar las novedades. Prueba con conexión a internet.</p>`);
  }
  if (!versiones.length) return setHTML($('#nov-lista'), h`<p class="vacio">Aún no hay novedades.</p>`);
  const actual = APP_VERSION.replace(/\s.*$/, '');
  let n = POR_PAGINA;
  const pintar = () => {
    setHTML($('#nov-lista'), h`${versiones.slice(0, n).map((x, i) => h`<section class="caja nov-version" ${i === 0 ? raw("data-abierto") : ""}>
        <h2>${x.titulo || 'Versión ' + x.version} ${x.version === actual ? h`<span class="badge b-confirmado">Instalada</span>` : ''}</h2>
        <p class="mini muted">Versión ${x.version} · ${x.fecha}</p>
        ${x.puntos.length ? h`<ul class="nov-puntos">${x.puntos.map((p) => h`<li>${enLinea(p)}</li>`)}</ul>` : ''}
      </section>`)}
      ${versiones.length > n ? h`<div class="fila-btn"><button type="button" class="btn" id="nov-mas">Ver versiones anteriores</button></div>` : ''}`);
    const b = $('#nov-mas'); if (b) b.onclick = () => { n += POR_PAGINA; pintar(); };
  };
  pintar();
}
