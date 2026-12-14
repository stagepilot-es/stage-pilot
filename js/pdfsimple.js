// PDF sencillo hecho en el propio dispositivo, sin librerías externas: un título y una tabla.
// Tipografía Helvetica (la llevan todos los lectores de PDF) con acentos y eñes (WinAnsi).
// Devuelve un Uint8Array listo para descargar o adjuntar a un correo.

const ANCHOS = [278, 278, 355, 556, 556, 889, 667, 191, 333, 333, 389, 584, 278, 333, 278, 278, 556, 556, 556, 556, 556, 556, 556, 556, 556, 556,
  278, 278, 584, 584, 584, 556, 1015, 667, 667, 722, 722, 667, 611, 778, 722, 278, 500, 667, 556, 833, 722, 778, 667, 778, 722, 667, 611, 722, 667,
  944, 667, 667, 611, 278, 278, 278, 469, 556, 333, 556, 556, 500, 556, 556, 278, 556, 556, 222, 222, 500, 222, 833, 556, 556, 556, 556, 333, 500,
  278, 556, 500, 722, 500, 500, 500, 334, 260, 334, 584];
const ESPECIALES = { '€': 0x80, '‚': 0x82, '„': 0x84, '…': 0x85, '‘': 0x91, '’': 0x92, '“': 0x93, '”': 0x94, '•': 0x95, '–': 0x96, '—': 0x97, '™': 0x99 };
// Texto a bytes WinAnsi (lo que no existe se cambia por «?»)
function winAnsi(t) {
  let out = '';
  for (const ch of String(t ?? '').replace(/[\r\n\t]+/g, ' ')) {
    const c = ch.codePointAt(0);
    if (c >= 32 && c < 127) out += ch;
    else if (c >= 0xA0 && c <= 0xFF) out += String.fromCharCode(c);
    else if (ESPECIALES[ch]) out += String.fromCharCode(ESPECIALES[ch]);
    else out += '?';
  }
  return out;
}
const escapar = (s) => s.replace(/[\\()]/g, (m) => '\\' + m);
function ancho(t, tam, negrita) {
  let w = 0;
  for (const ch of t) {
    const base = ch.normalize('NFD')[0], c = base.charCodeAt(0);
    w += c >= 32 && c < 127 ? ANCHOS[c - 32] : 556;
  }
  return (w * tam / 1000) * (negrita ? 1.07 : 1);
}
// Parte un texto en líneas que caben en «max» puntos
function partir(t, max, tam, negrita) {
  const palabras = winAnsi(t).split(' ').filter(Boolean), lineas = [];
  let l = '';
  for (let p of palabras) {
    while (ancho(p, tam, negrita) > max && p.length > 1) { // palabra larguísima (correos): se corta
      let i = p.length; while (i > 1 && ancho(p.slice(0, i), tam, negrita) > max) i--;
      if (l) { lineas.push(l); l = ''; }
      lineas.push(p.slice(0, i)); p = p.slice(i);
    }
    const prueba = l ? l + ' ' + p : p;
    if (ancho(prueba, tam, negrita) <= max) l = prueba; else { if (l) lineas.push(l); l = p; }
  }
  if (l) lineas.push(l);
  return lineas.length ? lineas : [''];
}
const rgb = (hex) => { const m = /^#([0-9a-f]{6})$/i.exec(hex || ''); const n = m ? parseInt(m[1], 16) : 0xF4C430; return [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((x) => (x / 255).toFixed(3)).join(' '); };
const num = (x) => (Math.round(x * 100) / 100).toString();

// columnas: [{ t: 'Nombre', w: 2 }] (w = peso del ancho) · filas: [['Ana', 'Voz', …]]
export function pdfTabla({ titulo = '', subtitulo = '', columnas = [], filas = [], pie = '', acento = '#F4C430', horizontal = false }) {
  const W = horizontal ? 841.89 : 595.28, H = horizontal ? 595.28 : 841.89, M = 40, TAM = 9, LIN = 11.5, PAD = 5;
  const total = columnas.reduce((s, c) => s + (c.w || 1), 0) || 1;
  const anchos = columnas.map((c) => (W - 2 * M) * (c.w || 1) / total);
  const paginas = []; let ops = [], y = 0;
  const texto = (x, yy, t, tam, negrita, color = '0.12 0.13 0.15') => ops.push(`BT ${color} rg /${negrita ? 'F2' : 'F1'} ${tam} Tf ${num(x)} ${num(yy)} Td (${escapar(t)}) Tj ET`);
  const cabTabla = () => {
    const alto = LIN + 2 * PAD;
    ops.push(`0.141 0.157 0.176 rg ${num(M)} ${num(y - alto)} ${num(W - 2 * M)} ${num(alto)} re f`);
    let x = M; columnas.forEach((c, i) => { texto(x + PAD, y - PAD - TAM + 1, partir(c.t, anchos[i] - 2 * PAD, TAM, true)[0], TAM, true, '1 1 1'); x += anchos[i]; });
    y -= alto;
  };
  const nueva = () => {
    if (ops.length) paginas.push(ops);
    ops = []; y = H - M;
    if (!paginas.length) {
      for (const l of partir(titulo, W - 2 * M, 18, true)) { texto(M, y - 18, l, 18, true); y -= 22; }
      if (subtitulo) for (const l of partir(subtitulo, W - 2 * M, 10, false)) { texto(M, y - 10, l, 10, false, '0.34 0.38 0.42'); y -= 13; }
      y -= 6; ops.push(`${rgb(acento)} rg ${num(M)} ${num(y - 3)} ${num(W - 2 * M)} 3 re f`); y -= 14;
    }
    cabTabla();
  };
  nueva();
  filas.forEach((fila, n) => {
    const celdas = columnas.map((c, i) => partir(fila[i] ?? '', anchos[i] - 2 * PAD, TAM, i === 0));
    const alto = Math.max(...celdas.map((l) => l.length)) * LIN + 2 * PAD;
    if (y - alto < M + 24) nueva();
    if (n % 2) ops.push(`0.953 0.957 0.961 rg ${num(M)} ${num(y - alto)} ${num(W - 2 * M)} ${num(alto)} re f`);
    let x = M;
    celdas.forEach((ls, i) => { ls.forEach((l, k) => texto(x + PAD, y - PAD - TAM + 1 - k * LIN, l, TAM, i === 0)); x += anchos[i]; });
    ops.push(`0.80 0.82 0.85 RG 0.5 w ${num(M)} ${num(y - alto)} m ${num(W - M)} ${num(y - alto)} l S`);
    y -= alto;
  });
  paginas.push(ops);
  // Pie con número de página
  paginas.forEach((p, i) => {
    const t = winAnsi(`Página ${i + 1} de ${paginas.length}${pie ? ' · ' + pie : ''}`);
    p.push(`BT 0.49 0.53 0.57 rg /F1 8 Tf ${num(W - M - ancho(t, 8))} ${num(M - 18)} Td (${escapar(t)}) Tj ET`);
  });
  // Ensamblar el archivo
  const objs = [];
  const add = (s) => { objs.push(s); return objs.length; };
  const cat = add(''), arbol = add('');
  const f1 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>');
  const f2 = add('<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica-Bold /Encoding /WinAnsiEncoding >>');
  const kids = paginas.map((p) => {
    const cont = p.join('\n');
    const c = add(`<< /Length ${cont.length} >>\nstream\n${cont}\nendstream`);
    return add(`<< /Type /Page /Parent ${arbol} 0 R /MediaBox [0 0 ${num(W)} ${num(H)}] /Resources << /Font << /F1 ${f1} 0 R /F2 ${f2} 0 R >> >> /Contents ${c} 0 R >>`);
  });
  objs[cat - 1] = `<< /Type /Catalog /Pages ${arbol} 0 R >>`;
  objs[arbol - 1] = `<< /Type /Pages /Kids [${kids.map((k) => k + ' 0 R').join(' ')}] /Count ${kids.length} >>`;
  const info = add(`<< /Title (${escapar(winAnsi(titulo))}) /Producer (Stage Pilot) >>`);
  let out = '%PDF-1.4\n%\xE2\xE3\xCF\xD3\n';
  const off = [];
  objs.forEach((o, i) => { off.push(out.length); out += `${i + 1} 0 obj\n${o}\nendobj\n`; });
  const xref = out.length;
  out += `xref\n0 ${objs.length + 1}\n0000000000 65535 f \n${off.map((o) => String(o).padStart(10, '0') + ' 00000 n \n').join('')}`;
  out += `trailer\n<< /Size ${objs.length + 1} /Root ${cat} 0 R /Info ${info} 0 R >>\nstartxref\n${xref}\n%%EOF\n`;
  const bytes = new Uint8Array(out.length);
  for (let i = 0; i < out.length; i++) bytes[i] = out.charCodeAt(i) & 255;
  return bytes;
}
