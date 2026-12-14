// Piezas comunes de TODOS los documentos impresos / PDF (hoja de ruta, tour book, rider…), sin base de datos:
// las usan la app (js/export.js, js/views/riders.js) y la página del técnico (js/rider-ver.js), para que cada
// documento salga igual se descargue desde donde se descargue. Lleva los colores, la letra y la alineación de la oficina.
import { h, raw, $ } from './util.js';
import { resolver, imgSrc, SIMBOLO, estiloTexto } from './marca.js';
import { sinPieNativo, paginar } from './paginar.js';

// Apariencia de la oficina en papel. marca = la de la oficina (con impresion: sencillo | color | cebra)
export function marcaImpresion({ marca = {}, nombre = '', contacto = '', logoOf = '', logoBanda = '' } = {}) {
  const m = resolver(marca);
  const lum = (c) => { const v = [1, 3, 5].map((i) => parseInt(c.slice(i, i + 2), 16) / 255); return 0.2126 * v[0] + 0.7152 * v[1] + 0.0722 * v[2]; };
  // En papel blanco el acento muy claro (p. ej. blanco en «Minimal») no se vería: se usa el color de la cabecera
  const raya = lum(m.acento) > 0.85 ? m.cab : m.acento;
  const suave = '#' + [1, 3, 5].map((i) => Math.round(parseInt(raya.slice(i, i + 2), 16) * 0.12 + 255 * 0.88).toString(16).padStart(2, '0')).join('');
  const imp = ['color', 'cebra'].includes(marca?.impresion) ? marca.impresion : 'sencillo';
  const estilo = `--pc:${m.cab};--pa:${m.acento};--pr:${raya};--ps:${suave};${estiloTexto(m)}`;
  return { m, imp, raya, suave, estilo, nombre, contacto, logoOf: imgSrc(logoOf), logoBanda: imgSrc(logoBanda) };
}

// Cabecera de la oficina (logo, nombre, contacto y tipo de documento): la misma en todos los documentos
export const cabeceraImpresa = (mh, rotulo) => h`<header class="p2-of">
      ${mh.logoOf ? h`<img src="${mh.logoOf}" alt="" class="p2-of-logo">` : h`<div class="p2-of-logo p2-of-sin">${SIMBOLO}</div>`}
      <div class="p2-of-txt"><strong>${mh.nombre || 'Stage Pilot'}</strong>${mh.contacto ? h`<span>${mh.contacto}</span>` : ''}</div>
      <div class="p2-of-doc">${rotulo}</div>
    </header>`;
// La cabecera suelta, para documentos que no son una hoja de ruta (rider…)
export const cabeceraSuelta = (mh, rotulo) => h`<div class="p2 ${mh.m.titulos === 'sobria' ? 'p2-sobria' : ''} p2-solo" style="${mh.estilo}">${cabeceraImpresa(mh, rotulo)}</div>`;
export const pieImpreso = (mh) => h`<footer class="p-foot p2-pie"><span>${mh.nombre || 'Stage Pilot'}${mh.contacto ? ' · ' + mh.contacto : ''}</span><span>con Stage Pilot</span></footer>`;

// Pie de TODAS las páginas de un PDF (v3.50): «Página N de M · banda · oficina». Va en @page (margen de abajo),
// así lo repite el navegador en cada hoja. Un <style> dentro de #print: se va con el documento al imprimir otro.
const cssTxt = (t) => String(t || '').replace(/[\\"]/g, '\\$&').replace(/[\n\r]+/g, ' ').replace(/</g, '\\3c ');
export const textoPie = (banda, oficina) => ['', banda, oficina].filter((x, i) => !i || x).join(' · ');
const escAttr = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
export const estiloPie = (banda, oficina) => raw(`<style data-pie="${escAttr(textoPie(banda, oficina))}">@page { @bottom-center { content: "Página " counter(page) " de " counter(pages) "${cssTxt(textoPie(banda, oficina))}"; } }</style>`);

// Nombre del PDF: primero qué es (Rider, HDR, Tour book…), luego la banda, lo que haga falta (ciudad o bolo)
// y al final la fecha de exportación. El navegador usa el título de la página como nombre del archivo.
const limpioPdf = (t) => String(t || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
const fechaPdf = (d) => { const dd = (n) => String(n).padStart(2, '0'); return `${dd(d.getDate())}-${dd(d.getMonth() + 1)}-${d.getFullYear()}`; };
export function nombrePdf(...partes) {
  return [...partes, fechaPdf(new Date())].map(limpioPdf).filter(Boolean).join(' - ');
}
// Igual, pero con la fecha del evento (AAAA-MM-DD) en vez de la de exportación (hoja de ruta).
const diaPdf = (f) => { const x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(f || ''); return x ? `${x[3]}-${x[2]}-${x[1]}` : ''; };
export function nombrePdfDia(fechaISO, ...partes) {
  const d = diaPdf(fechaISO);
  return d ? [...partes, d].map(limpioPdf).filter(Boolean).join(' - ') : nombrePdf(...partes);
}
// Varias fechas (tour book): primera y última fecha de la gira, «12-12-2026 al 20-12-2026».
export function nombrePdfFechas(fechas, ...partes) {
  const f = fechas.filter(diaPdf).sort();
  if (!f.length) return nombrePdf(...partes);
  const tramo = f[0] === f.at(-1) ? diaPdf(f[0]) : `${diaPdf(f[0])} al ${diaPdf(f.at(-1))}`;
  return [...partes, tramo].map(limpioPdf).filter(Boolean).join(' - ');
}

export function lanzarImpresion(nombre = '') {
  // En pantalla #print está oculto; en @media print solo se ve #print (no hace falta limpiar después,
  // lo que evita problemas en iPhone/iPad, donde window.print() no bloquea).
  const img = $('#print img');
  if (window.__SP_DEMO) { // la vista previa no permite imprimir: se muestra cómo quedaría
    document.body.classList.add('ver-print');
    const cerrar = document.createElement('button'); cerrar.className = 'btn primary cerrar-print'; cerrar.type = 'button'; cerrar.textContent = 'Cerrar vista de impresión';
    cerrar.onclick = () => { document.body.classList.remove('ver-print'); cerrar.remove(); };
    document.body.appendChild(cerrar); window.scrollTo(0, 0);
    return;
  }
  if (nombre) { // se pone el nombre solo mientras se imprime; después vuelve el título de siempre
    const antes = document.title; document.title = nombre;
    window.addEventListener('afterprint', () => { if (document.title === nombre) document.title = antes; }, { once: true });
  }
  let lanzado = false;
  // Safari, Firefox, iPhone/iPad: la app reparte las hojas y pone el pie (js/paginar.js)
  const lanzar = async () => {
    if (lanzado) return; lanzado = true;
    if (sinPieNativo()) await paginar($('#print')).catch((e) => console.warn('No se pudo numerar las páginas', e));
    setTimeout(() => window.print(), 100);
  };
  if (img && !img.complete) { img.onload = img.onerror = lanzar; setTimeout(lanzar, 2500); } else lanzar();
}
