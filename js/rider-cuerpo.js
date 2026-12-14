// Cómo se ve un rider: familias (sonido, luces, vídeo, hospitality y general) con sus apartados dentro.
// Sin base de datos: lo usan la app (js/views/riders.js) y la página pública del técnico (rider.html).
import { h, raw, telHref } from './util.js';
import { ico } from './iconos.js';
import { svgPlot } from './views/stageplot.js';
import { LETRAS, ALINEAR, letraOk, alinearOk, estiloTexto, imgSrc, SIMBOLO } from './marca.js';
import { cabeceraSuelta } from './impresion.js';

export const FAMILIAS = { sonido: 'Sonido', luces: 'Luces', video: 'Vídeo', hospitality: 'Hospitality', general: 'General' };
// Letra y alineación del rider (v3.38): las MISMAS opciones que la estética de la oficina (js/marca.js) y el mismo
// mecanismo (--letra, --alinear). Vacío = la de la oficina. Los riders anteriores salían justificados: se mantiene.
export { LETRAS, ALINEAR };
export const letraRider = (r) => letraOk(r?.letra);
export const alinearRider = (r) => (r?.alinear === undefined ? 'justificado' : alinearOk(r.alinear));

// [título, ayuda, familia]
export const SECCIONES_BASE = [
  ['Sistema de audio', 'P. ej. Line array que cubra todo el recinto de forma homogénea a 105–108 dB sin distorsión. Marcas aceptadas por orden de preferencia… Frontfill si la boca supera 8 m. Limitadores solo con conocimiento del técnico.', 'sonido'],
  ['Control (F.O.H.)', 'Posición centrada y vallada, con carpa en exteriores de día. Mesas aceptadas: … NO aceptadas: … Asistente del proveedor durante prueba y show.', 'sonido'],
  ['Monitores / IEM', 'Rack propio, splitter, IEM (modelo y rango de frecuencias), frecuencias principales y de backup, sidefills…', 'sonido'],
  ['Escenario', 'Tarimas (medidas y altura), telones y su anclaje, puntos de corriente por músico, acceso al escenario, código de vestimenta…', 'sonido'],
  ['Iluminación', 'Técnico propio o local, mesa, Art-Net/sACN, universos, tomas de corriente extra, hazer de base agua (sin humo de glicol/aceite)…', 'luces'],
  ['Vídeo', 'Pantallas LED o proyección (medidas y resolución), señal (HDMI/SDI), cámaras, realización, quién lleva los contenidos…', 'video'],
  ['Hospitality: catering y camerino', 'Personas que viajan, catering sólido y líquido, menús especiales, agua, camerino, mesa de merch con luz y corriente…', 'hospitality'],
  ['Alojamiento y parking', 'Tipo de alojamiento, distribución de habitaciones, plazas de parking para furgonetas…', 'hospitality'],
  ['Requisitos especiales', '', 'general']
];

// La portada (v3.50) se guarda como un adjunto más (tipo «portada»): así se copia sola al enlace del técnico.
// No sale en la lista de planos ni en el cuerpo del rider.
export const esPortada = (a) => a?.tipo === 'portada';
export const portadaDe = (r) => (r?.adjuntos || []).find((a) => esPortada(a) && /^image\//.test(a.mime || '')) || null;

// Diseño del PDF del rider (v3.50): listas cerradas, en un solo sitio. La primera opción de cada una es la de serie.
export const DISENO = {
  portada: { no: 'Sin portada', si: 'Con portada' },
  ajuste: { cubrir: 'Llenar la portada', encajar: 'Imagen entera' },
  posTitulo: { abajo: 'Abajo', centro: 'En el centro', arriba: 'Arriba' },
  tamano: { normal: 'Normal', pequena: 'Pequeña', grande: 'Grande' },
  estilo: { '': 'El de la oficina', sencillo: 'Sencillo', color: 'Con color', cebra: 'Cebra' },
  cabecera: { si: 'Con cabecera de la oficina', no: 'Sin cabecera' },
  familias: { seguidas: 'Seguidas', pagina: 'Cada familia en página nueva' }
};
export function disenoRider(r) {
  const d = r?.diseno || {};
  return Object.fromEntries(Object.entries(DISENO).map(([k, ops]) => [k, Object.hasOwn(ops, d[k]) ? d[k] : Object.keys(ops)[0]]));
}
export const tituloRider = (r) => String(r?.titulo || r?.nombre || 'Rider');

export const TIPOS_ADJUNTO = { luces: 'Plano de iluminación', escenario: 'Plano de escenario', input: 'Input list', patch: 'Patch / DMX', video: 'Plano de vídeo / pantallas', otro: 'Otro documento' };
const FAM_ADJUNTO = { luces: 'luces', patch: 'luces', escenario: 'sonido', input: 'sonido', video: 'video', otro: 'general' };
export const familiaAdjunto = (a) => FAM_ADJUNTO[a?.tipo] || 'general';

export const FIJOS_RIDER = { tiempos: 'Montaje, prueba y show', canales: 'Lista de canales', plot: 'Stage plot', adjuntos: 'Planos y adjuntos', miembros: 'Miembros', contactos: 'Contacto' };
// Contactos y horarios (montaje, prueba y show) van arriba del todo, antes de las familias (v3.37)
export const FAM_FIJO = { tiempos: 'arriba', canales: 'sonido', plot: 'sonido', miembros: 'general', contactos: 'arriba' };

// Familia de una sección: la elegida o, en riders antiguos, la que corresponde a su título
const sinAcentos = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
export function familiaSeccion(s = {}) {
  if (FAMILIAS[s.familia]) return s.familia;
  const t = sinAcentos(s.titulo);
  if (/audio|sonido|f\.?o\.?h|monitor|iem|escenario|backline|microfon|p\.?a\b/.test(t)) return 'sonido';
  if (/ilumina|luces|\bluz\b|dmx|lighting/.test(t)) return 'luces';
  if (/video|pantalla|proyec|camara|led\b/.test(t)) return 'video';
  if (/hospitality|catering|camerino|aloja|hotel|parking|comida|cena|bebida/.test(t)) return 'hospitality';
  return 'general';
}

// ---------- Orden de los apartados (lo elige quien edita el rider; dentro de cada familia) ----------
export function ordenRider(r, secciones = r.secciones || []) {
  const base = ['tiempos', ...secciones.map((x) => 'sec:' + x.id), 'canales', 'plot', 'adjuntos', 'miembros', 'contactos'];
  const validas = new Set(base);
  const elegido = (Array.isArray(r.orden) ? r.orden : []).filter((k, i, a) => validas.has(k) && a.indexOf(k) === i);
  // Lo que no estaba en el orden guardado (p. ej. una sección nueva) va detrás de su vecino anterior
  for (const k of base) if (!elegido.includes(k)) { const prev = base[base.indexOf(k) - 1]; const i = prev ? elegido.indexOf(prev) : -1; elegido.splice(i + 1, 0, k); }
  return elegido;
}

// Tamaño de letra de una hoja de canales impresa: el mayor con el que caben las 32 filas en una página A4.
// Se estima con lo que ocupa cada texto en su columna (las filas largas pasan a dos líneas). Ver css/firma.css (cz-*).
const COL_MM = [13, 37, 39, 28, 22, 46]; // ancho de cada columna en una página A4 con márgenes
const TAMANOS = [['cz-1', 4.06, 7.2], ['cz-2', 3.53, 6.2], ['cz-3', 3.0, 5.3]]; // clase, letra (mm), alto mínimo de fila (mm)
function tamanoHoja(lista) {
  for (const [clase, letra, fila] of TAMANOS) {
    const alto = lista.reduce((t, c) => {
      const lineas = Math.max(1, ...['canal', 'instrumento', 'micro', 'posicion', 'soporte', 'notas'].map((k, i) => Math.ceil(String(c[k] ?? '').length / Math.max(1, Math.floor(COL_MM[i] / (letra * 0.52))))));
      return t + Math.max(fila, lineas * letra * 1.2 + 1.4);
    }, 0);
    if (alto <= 228) return clase;
  }
  return 'cz-3';
}
// Lista de canales. En pantalla, una tabla; impresa, hojas de hasta 32 canales, cada una en su página y a buen tamaño (v3.39)
function tablaCanales(canales, impreso) {
  const tabla = (lista) => h`<div class="tabla-scroll"><table class="tabla canales"><thead><tr><th>Canal</th><th>Instrumento</th><th>Micro</th><th>Posición</th><th>Soporte</th><th>Notas</th></tr></thead>
      <tbody>${lista.map((c) => h`<tr><td class="num">${c.canal}</td><td><strong>${c.instrumento}</strong></td><td>${c.micro}</td><td>${c.posicion}</td><td>${c.soporte}</td><td>${c.notas}</td></tr>`)}</tbody></table></div>`;
  if (!impreso) return h`<section class="caja ancha ${canales.length > 32 ? 'canales-larga' : ''}"><h2>Lista de canales</h2>${tabla(canales)}</section>`;
  const hojas = []; for (let i = 0; i < canales.length; i += 32) hojas.push(canales.slice(i, i + 32));
  return h`${hojas.map((l, i) => h`<section class="caja ancha canales-hoja ${tamanoHoja(l)}"><h2>Lista de canales${hojas.length > 1 ? ` (${i + 1} de ${hojas.length})` : ''}</h2>${tabla(l)}</section>`)}`;
}

export function cuerpoRider(r, g, opc = {}) {
  const t = r.tiempos || {};
  const tiempos = [['Descarga', t.descarga], ['Montaje', t.montaje], ['Prueba de sonido', t.prueba], ['Show', t.show], ['Desmontaje', t.desmontaje]].filter(([, v]) => v);
  const vacio = !r.intro && !tiempos.length && !t.notas && !(r.secciones || []).some((x) => x.texto) && !r.canales?.length && !r.plot?.items?.length && !(r.adjuntos || []).some((a) => !esPortada(a)) && !r.miembros?.length && !r.contactos?.length;
  const secs = Object.fromEntries((r.secciones || []).map((x) => ['sec:' + x.id, x]));
  const ocultos = new Set(opc.impreso && Array.isArray(r.pdfOcultos) ? r.pdfOcultos : []);
  const planos = (r.adjuntos || []).filter((a) => !esPortada(a) && !ocultos.has('adjuntos'));
  const adjHtml = (lista) => h`${lista.map((a) => h`<section class="caja ancha adj-sec"><h2>${TIPOS_ADJUNTO[a.tipo] || 'Adjunto'}</h2>
      ${/^image\//.test(a.mime) ? h`<div data-adj-img="${a.id}" class="adj-marco"><p class="muted">Cargando imagen…</p></div>` : h`<p>${a.nombre} <span class="muted">(${Math.round((a.bytes || 0) / 1024)} KB)</span></p>`}
      <p class="no-print"><button type="button" class="btn sm" data-adj-abrir="${a.id}">${/^image\//.test(a.mime) ? 'Ver a tamaño completo' : 'Abrir PDF'}</button></p></section>`)}`;
  const apartados = {
    tiempos: tiempos.length || t.notas ? h`<section class="caja r-familia r-arriba" data-fam="tiempos"><h2 class="r-fam-tit">Montaje, prueba y show</h2><div class="r-fam-cuerpo"><div class="r-tiempos">${tiempos.map(([k, v]) => h`<div><strong>${v}${/^\d+$/.test(String(v)) ? ' min' : ''}</strong><span>${k}</span></div>`)}</div>${t.notas ? h`<p class="pre">${t.notas}</p>` : ''}</div></section>` : '',
    ...Object.fromEntries((r.secciones || []).filter((x) => x.texto).map((x) => ['sec:' + x.id, h`<section class="caja"><h2>${x.titulo}</h2><p class="pre">${x.texto}</p></section>`])),
    canales: r.canales?.length ? tablaCanales(r.canales, opc.impreso) : '',
    plot: r.plot?.items?.length ? h`<section class="caja ancha sp-vista"><h2>Stage plot</h2>${svgPlot(r.plot, { tema: opc.tema })}</section>` : '',
    miembros: r.miembros?.length ? h`<section class="caja"><h2>${g.nombre} son</h2><ul class="simple">${r.miembros.map((x) => h`<li><strong>${x.nombre}</strong> ${x.funcion ? h`<span class="muted">${x.funcion}</span>` : ''}</li>`)}</ul></section>` : '',
    contactos: r.contactos?.length ? h`<section class="caja r-familia r-arriba" data-fam="contactos"><h2 class="r-fam-tit">Contacto</h2><div class="r-fam-cuerpo"><ul class="contactos">${r.contactos.map((c) => h`<li><strong>${c.funcion}</strong> ${c.nombre}<div>${c.telefono ? h`<a class="link-ico" href="${telHref(c.telefono)}">${ico('tel')}${c.telefono}</a>` : ''} ${c.email ? h`<a class="link-ico" href="mailto:${c.email}">${ico('mail')}${c.email}</a>` : ''}</div></li>`)}</ul></div></section>` : ''
  };
  for (const k of ocultos) if (k !== 'adjuntos') apartados[k] = '';
  const famDe = (k) => (k.startsWith('sec:') ? familiaSeccion(secs[k]) : FAM_FIJO[k]);
  const orden = ordenRider(r);
  const familias = Object.keys(FAMILIAS).map((fam) => {
    const partes = orden.map((k) => (k === 'adjuntos' ? adjHtml(planos.filter((a) => familiaAdjunto(a) === fam)) : famDe(k) === fam ? apartados[k] || '' : '')).filter((p) => String(p).trim());
    if (!partes.length) return '';
    // Al imprimir, el título de la familia va pegado a su primer bloque: nunca se queda solo al final de una página
    const [primera, ...resto] = partes;
    return h`<section class="caja r-familia" data-fam="${fam}"><h2 class="r-fam-tit">${FAMILIAS[fam]}</h2><div class="r-fam-cuerpo"><div class="r-fam-ini"><h3 class="r-fam-tit-print">${FAMILIAS[fam]}</h3>${primera}</div>${resto}</div></section>`;
  });
  return h`<div class="r-texto" style="${estiloTexto({ letra: letraRider(r), alinear: alinearRider(r) })}">
    ${vacio ? h`<p class="vacio">Este rider aún está vacío. Pulsa «Editar» para añadir secciones, canales, el stage plot o el plano de iluminación.</p>` : ''}
    ${r.intro ? h`<p class="pre rider-intro">${r.intro}</p>` : ''}
    ${apartados.contactos}${apartados.tiempos}
    ${familias}</div>`;
}

// Texto seguro dentro de una cadena CSS (pie de página)
const cssTxt = (t) => String(t || '').replace(/[\\"]/g, '\\$&').replace(/[\n\r]+/g, ' ').replace(/</g, '\\3c ');
// Pie de cada página del rider: número, banda y oficina (v3.50). Va en @page, así sale en TODAS las páginas.
export const pieRider = (banda, mh) => ['', banda?.nombre, mh?.nombre].filter((x, i) => !i || x).join(' · ');

// Portada: imagen (si la hay), título, subtítulo, banda y oficina
function portadaImpresa(r, banda, mh, d) {
  const img = portadaDe(r), logo = imgSrc(banda?.logo);
  const sub = [r.subtitulo, r.version].filter(Boolean).join(' · ');
  return h`<section class="p-rider-portada prp-${d.posTitulo} prp-${d.ajuste} ${img ? 'prp-con-img' : 'prp-sin-img'}">
    ${img ? h`<div class="prp-img" data-adj-img="${img.id}"></div>` : ''}
    <div class="prp-txt">
      ${logo ? h`<img src="${logo}" alt="" class="prp-logo">` : ''}
      <h1>${tituloRider(r)}</h1>
      ${sub ? h`<p class="prp-sub">${sub}</p>` : ''}
      <p class="prp-banda">${[banda?.nombre, mh?.nombre].filter(Boolean).join(' · ')}</p>
    </div></section>`;
}

// Rider impreso / PDF: UNA sola plantilla para la app, la vista previa y el enlace del técnico (mh = marcaImpresion de la oficina)
export function riderImpreso(r, banda, mh, opc = {}) {
  const d = disenoRider(r);
  const imp = d.estilo || mh.imp;
  const sub = [r.subtitulo, banda?.nombre, r.version].filter(Boolean).join(' · ');
  return h`<div class="p-hoja p-rider p2t-${imp} rz-${d.tamano} rf-${d.familias}" style="${mh.estilo}">
    ${opc.previa ? '' : raw(`<style>@page { @bottom-center { content: "Página " counter(page) " de " counter(pages) "${cssTxt(pieRider(banda, mh))}"; } }</style>`)}
    ${d.portada === 'si' ? portadaImpresa(r, banda, mh, d) : ''}
    ${d.cabecera === 'si' ? cabeceraSuelta(mh, 'Rider técnico') : ''}
    <div class="p-cab">${imgSrc(banda?.logo) ? h`<img src="${imgSrc(banda.logo)}" alt="" class="p-logo">` : h`<div class="p-mt">${SIMBOLO}</div>`}<div><h1>${tituloRider(r)}</h1><p>${sub}</p></div></div>
    ${cuerpoRider(r, banda, { tema: 'claro', impreso: true })}</div>`;
}
