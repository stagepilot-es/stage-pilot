// Leer billetes en PDF (avión, tren, autobús, tarjetas de embarque, reservas de hotel).
// Todo ocurre en este dispositivo: el PDF no se sube a ningún sitio y no se guarda.
// Usa pdf.js (Mozilla) copiado en js/vendor/pdfjs; se carga solo al usarlo.
const MAX_MB = 15;
const MAX_PAGINAS = 10;
let pdfjs = null;

async function cargar() {
  if (pdfjs) return pdfjs;
  pdfjs = await import('./vendor/pdfjs/pdf.min.mjs');
  pdfjs.GlobalWorkerOptions.workerSrc = new URL('./vendor/pdfjs/pdf.worker.min.mjs', import.meta.url).href;
  return pdfjs;
}

const esPDF = (f) => f && (f.type === 'application/pdf' || /\.pdf$/i.test(f.name || ''));

// Devuelve el texto del PDF, línea a línea (une los trozos que están a la misma altura)
export async function textoPDF(archivo) {
  if (!esPDF(archivo)) throw new Error('Ese archivo no es un PDF.');
  if (archivo.size > MAX_MB * 1024 * 1024) throw new Error(`El PDF pesa más de ${MAX_MB} MB.`);
  const P = await cargar();
  let doc;
  try {
    doc = await P.getDocument({ data: new Uint8Array(await archivo.arrayBuffer()), isEvalSupported: false, disableFontFace: true, useSystemFonts: false, stopAtErrors: false }).promise;
  } catch (e) {
    if (e?.name === 'PasswordException') throw new Error('El PDF tiene contraseña. Ábrelo, guárdalo sin contraseña y vuelve a subirlo.');
    throw new Error('No se pudo abrir el PDF (puede estar dañado).');
  }
  try {
    const lineas = [];
    for (let i = 1; i <= Math.min(doc.numPages, MAX_PAGINAS); i++) {
      const pag = await doc.getPage(i);
      const { items } = await pag.getTextContent();
      let linea = '', y = null;
      for (const it of items) {
        if (typeof it.str !== 'string') continue;
        const yi = it.transform ? Math.round(it.transform[5]) : y;
        if (y !== null && yi !== null && Math.abs(yi - y) > 2 && linea.trim()) { lineas.push(linea); linea = ''; }
        if (it.str) linea += (linea && !/\s$/.test(linea) && !/^\s/.test(it.str) ? ' ' : '') + it.str;
        y = yi;
        if (it.hasEOL && linea.trim()) { lineas.push(linea); linea = ''; }
      }
      if (linea.trim()) lineas.push(linea);
      lineas.push('');
      pag.cleanup();
    }
    const texto = lineas.join('\n').replace(/[ \t ]+/g, ' ').replace(/ *\n */g, '\n').replace(/\n{3,}/g, '\n\n').trim();
    if (texto.length < 15) throw new Error('Este PDF no tiene texto que se pueda leer (es una foto o un escaneo). Copia los datos a mano o busca el correo de la reserva.');
    return texto;
  } finally {
    doc.destroy();
  }
}
