// Pie «Página N de M · banda · oficina» en navegadores sin cajas de margen en @page (Safari, Firefox, todo iPhone/iPad).
// Chrome, Edge y Android lo ponen solos con @bottom-center (estiloPie en js/impresion.js). Aquí la app reparte las
// páginas ella misma: pinta #print en un marco oculto del ancho de un A4 con las hojas de estilo de impresión, mide
// cada bloque y, donde no cabe, mete un relleno que llega al final de la hoja con el pie y fuerza el salto.
import { css } from './rider-previa.js';

const MM = 96 / 25.4;
const ARRIBA = 14, CONTENIDO = 265, RELLENO = 277; // mm: margen de arriba, sitio para el contenido, contenido + relleno
const NO_ENTRAR = /^(P|H[1-6]|IMG|SVG|svg|PICTURE|CANVAS|DT|DD|TD|TH|A|SPAN|STRONG|EM|SMALL|BUTTON|INPUT|SELECT|TEXTAREA|STYLE|SCRIPT|BR|HR|TR)$/;

// ¿Hace falta? Solo donde el navegador no pone el pie: todo lo que no es Chrome/Edge/Opera de escritorio o Android
export function sinPieNativo() {
  if (window.__spPaginar !== undefined) return !!window.__spPaginar; // pruebas
  const ua = navigator.userAgent || '';
  return !/(Chrome|Chromium)\/\d/.test(ua) || /CriOS|EdgiOS|FxiOS|OPiOS/.test(ua);
}

const forzado = (cs, lado) => /^(page|always|left|right|recto|verso)$/.test(cs[lado === 'antes' ? 'breakBefore' : 'breakAfter'] || '')
  || /^(always|left|right)$/.test(cs[lado === 'antes' ? 'pageBreakBefore' : 'pageBreakAfter'] || '');
const ruta = (el, raiz) => { const r = []; while (el && el !== raiz) { r.unshift([...el.parentElement.children].indexOf(el)); el = el.parentElement; } return r; };
const deRuta = (raiz, r) => r.reduce((el, i) => el?.children[i], raiz);

// Plan de cortes: [{ ruta, mm }] = antes de ese bloque va un relleno de «mm» milímetros (con el pie y el salto)
function planificar(raiz, win) {
  const cs = (el) => win.getComputedStyle(el);
  const conForzado = new Set();
  for (const el of raiz.querySelectorAll('*')) {
    const s = cs(el); if (!forzado(s, 'antes') && !forzado(s, 'despues')) continue;
    for (let p = el.parentElement; p && p !== raiz; p = p.parentElement) conForzado.add(p);
  }
  const top0 = raiz.getBoundingClientRect().top + parseFloat(cs(raiz).paddingTop);
  const y = (px) => (px - top0) / MM; // mm desde el principio del contenido
  const cortes = []; let inicio = 0, finAnt = 0, saltoPendiente = false;
  const cortar = (el, desde) => { cortes.push({ el, mm: Math.max(0, RELLENO - (desde - inicio)) }); };
  const visitar = (padre) => {
    for (const c of padre.children) {
      const s = cs(c); if (s.display === 'none' || s.position === 'absolute' || s.position === 'fixed') continue;
      const r = c.getBoundingClientRect(); if (!r.height) continue;
      const a = y(r.top), b = y(r.bottom);
      const entra = b - inicio <= CONTENIDO;
      const contenedor = !NO_ENTRAR.test(c.tagName) && c.children.length && !/^(grid|inline-grid|flex|inline-flex)$/.test(s.display);
      if ((saltoPendiente || forzado(s, 'antes')) && finAnt > inicio + 1) { cortar(c, finAnt); inicio = a; }
      else if (conForzado.has(c) && contenedor) { /* se entra para respetar sus saltos */ }
      else if (!entra && a > inicio + 1 && (b - a <= CONTENIDO || !contenedor)) { cortar(c, finAnt); inicio = a; }
      saltoPendiente = false;
      if (contenedor && (conForzado.has(c) || y(r.bottom) - inicio > CONTENIDO)) visitar(c);
      else if (b - inicio > CONTENIDO) inicio += Math.floor((b - inicio) / CONTENIDO) * CONTENIDO; // bloque más alto que una hoja
      finAnt = Math.max(finAnt, b);
      if (forzado(s, 'despues')) saltoPendiente = true;
    }
  };
  visitar(raiz);
  return { cortes, ultimo: Math.max(0, RELLENO - (finAnt - inicio)) };
}

const relleno = (etq, mm, texto, ultimo) => {
  const pie = `<div class="pp-pie">${texto}</div>`;
  const clase = `pp-corte${ultimo ? ' pp-ultimo' : ''}`;
  if (/^(TR|TBODY|THEAD|TFOOT)$/.test(etq)) return `<tr class="${clase}"><td colspan="99" style="height:${mm.toFixed(1)}mm">${pie}</td></tr>`;
  if (etq === 'LI') return `<li class="${clase}" style="height:${mm.toFixed(1)}mm">${pie}</li>`;
  return `<div class="${clase}" style="height:${mm.toFixed(1)}mm">${pie}</div>`;
};
// Margen de arriba de cada hoja nueva (el navegador no lo repite en todos lados)
const cabeza = (etq) => (/^(TR|TBODY|THEAD|TFOOT)$/.test(etq) ? `<tr class="pp-cab"><td colspan="99" style="height:${ARRIBA}mm"></td></tr>`
  : etq === 'LI' ? `<li class="pp-cab" style="height:${ARRIBA}mm"></li>` : `<div class="pp-cab" style="height:${ARRIBA}mm"></div>`);
const esc = (t) => String(t).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

// Reparte #print en hojas A4 con su pie. Devuelve el número de hojas (0 si no hacía falta o no se pudo).
export async function paginar(print) {
  print.querySelectorAll('.pp-corte, .pp-cab, .pp-estilo').forEach((x) => x.remove());
  const pie = print.querySelector('style[data-pie]')?.dataset.pie; if (pie === undefined) return 0;
  const fr = document.createElement('iframe');
  fr.setAttribute('aria-hidden', 'true'); fr.tabIndex = -1;
  fr.style.cssText = 'position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;visibility:hidden';
  document.body.appendChild(fr);
  try {
    const doc = fr.contentDocument;
    doc.open(); doc.write('<!DOCTYPE html><html><head><meta charset="utf-8"><style id="c"></style></head><body><div id="print"></div></body></html>'); doc.close();
    const raiz = document.documentElement;
    for (const a of ['style', 'class']) if (raiz.hasAttribute(a)) doc.documentElement.setAttribute(a, raiz.getAttribute(a));
  doc.documentElement.setAttribute('data-tema', 'claro'); // lo impreso nunca sale en oscuro
    doc.getElementById('c').textContent = (await css()) + '\nhtml, body { margin: 0; background: #fff !important; } #print { display: block !important; }';
    const copia = doc.getElementById('print'); copia.innerHTML = print.innerHTML;
    await Promise.all([...copia.querySelectorAll('img')].map((i) => (i.complete ? null : new Promise((ok) => { i.onload = i.onerror = ok; setTimeout(ok, 3000); }))));
    // Las letras de la app, ya cargadas (si no, se mide con otra letra y no cuadra)
    if (doc.fonts) { await Promise.all([...doc.fonts].map((f) => f.load().catch(() => null))); await doc.fonts.ready; }
    const { cortes, ultimo } = planificar(copia, fr.contentWindow);
    if (window.__spPaginarDepura) window.__spPaginarDepura = { cortes: cortes.map((c) => [c.el.className || c.el.tagName, +c.mm.toFixed(1)]), ultimo };
    const n = cortes.length + 1;
    const reales = cortes.map((c) => ({ ...c, real: deRuta(print, ruta(c.el, copia)) }));
    if (reales.some((c) => !c.real)) return 0;
    reales.forEach((c, i) => c.real.insertAdjacentHTML('beforebegin', relleno(c.real.tagName, c.mm, esc(`Página ${i + 1} de ${n}${pie}`)) + cabeza(c.real.tagName)));
    print.insertAdjacentHTML('beforeend', relleno('DIV', ultimo, esc(`Página ${n} de ${n}${pie}`), true));
    print.insertAdjacentHTML('afterbegin', '<style class="pp-estilo">@page { size: A4; margin: 0; @bottom-center { content: none; } }</style>');
    print.classList.add('pp-modo');
    return n;
  } finally { fr.remove(); }
}
