// Piezas comunes de TODOS los documentos impresos / PDF (hoja de ruta, tour book, rider…), sin base de datos:
// las usan la app (js/export.js, js/views/riders.js) y la página del técnico (js/rider-ver.js), para que cada
// documento salga igual se descargue desde donde se descargue. Lleva los colores, la letra y la alineación de la oficina.
import { h, $ } from './util.js';
import { resolver, imgSrc, SIMBOLO, estiloTexto } from './marca.js';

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

// Nombre del PDF: primero qué es (Rider, HDR, Tour book…), luego la banda, lo que haga falta (ciudad o bolo)
// y al final la fecha de exportación. El navegador usa el título de la página como nombre del archivo.
const limpioPdf = (t) => String(t || '').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 60);
const fechaPdf = (d) => { const dd = (n) => String(n).padStart(2, '0'); return `${dd(d.getDate())}-${dd(d.getMonth() + 1)}-${d.getFullYear()}`; };
export function nombrePdf(...partes) {
  return [...partes, fechaPdf(new Date())].map(limpioPdf).filter(Boolean).join(' - ');
}
// Igual, pero con la fecha del día del evento (AAAA-MM-DD) en vez de la de exportación (hoja de ruta).
export function nombrePdfDia(fechaISO, ...partes) {
  const x = /^(\d{4})-(\d{2})-(\d{2})$/.exec(fechaISO || '');
  if (!x) return nombrePdf(...partes);
  return [...partes, `${x[3]}-${x[2]}-${x[1]}`].map(limpioPdf).filter(Boolean).join(' - ');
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
  const lanzar = () => { if (lanzado) return; lanzado = true; setTimeout(() => window.print(), 100); };
  if (img && !img.complete) { img.onload = img.onerror = lanzar; setTimeout(lanzar, 2500); } else lanzar();
}
