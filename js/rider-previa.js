// Vista previa del PDF del rider dentro del editor (v3.50). Pinta la MISMA plantilla (riderImpreso) en un marco
// del ancho de un A4, con las hojas de estilo de la app en modo impresión: lo que se ve es lo que sale en el PDF
// (salvo los saltos de página, que decide el navegador al imprimir).
import { setHTML } from './util.js';

const HOJAS = ['css/estilos.css', 'css/firma.css', 'css/orden.css'];
const ANCHO = 794; // 210 mm a 96 ppp
let cssImpresion = null;
// Las reglas «print» pasan a valer siempre y las de pantalla dejan de valer (dentro del marco nunca se imprime)
export const css = () => (cssImpresion ||= Promise.all(HOJAS.map((u) => fetch(u).then((r) => (r.ok ? r.text() : '')).catch(() => ''))).then((ts) => ts.join('\n')
  .replace(/@media\s+screen/g, '@media sp-nunca').replace(/@media\s+print/g, '@media all').replace(/@media\s+sp-nunca/g, '@media print')));

export async function montarPrevia(marco) {
  const fr = document.createElement('iframe');
  fr.title = 'Vista previa del PDF'; fr.setAttribute('aria-label', 'Vista previa del PDF del rider'); fr.tabIndex = -1;
  marco.replaceChildren(fr);
  const doc = fr.contentDocument;
  doc.open(); doc.write('<!DOCTYPE html><html><head><meta charset="utf-8"><style id="sp-css"></style></head><body><div id="print"></div></body></html>'); doc.close();
  // Mismos colores de la oficina que la página; el tema, siempre claro
  const raiz = document.documentElement;
  for (const a of ['style', 'class']) if (raiz.hasAttribute(a)) doc.documentElement.setAttribute(a, raiz.getAttribute(a));
  doc.documentElement.setAttribute('data-tema', 'claro'); // el papel siempre en claro, como el PDF, aunque la app esté en modo oscuro
  doc.getElementById('sp-css').textContent = (await css()) + `\nhtml, body { margin: 0; background: #fff !important; overflow: hidden; } #print { display: block !important; }`;
  const ajustar = () => {
    if (!fr.isConnected) return;
    const esc = Math.min(1, (marco.clientWidth || ANCHO) / ANCHO);
    const alto = doc.getElementById('print').scrollHeight + 24;
    fr.style.height = alto + 'px'; fr.style.transform = `scale(${esc})`;
    marco.style.height = Math.ceil(alto * esc) + 'px';
  };
  new ResizeObserver(ajustar).observe(marco);
  new fr.contentWindow.ResizeObserver(ajustar).observe(doc.getElementById('print')); // p. ej. al cargar una imagen
  return {
    raiz: doc.getElementById('print'),
    pintar(contenido) { setHTML(doc.getElementById('print'), contenido); ajustar(); },
    ajustar
  };
}
