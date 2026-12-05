// ZIP mínimo sin compresión (método «store»), sin librerías. Sirve para «Descargar todo» del presskit:
// fotos y PDF ya vienen comprimidos, así que no merece la pena comprimir otra vez.
const TABLA = (() => { const t = new Uint32Array(256); for (let n = 0; n < 256; n++) { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
export function crc32(bytes) { let c = 0xffffffff; for (let i = 0; i < bytes.length; i++) c = TABLA[(c ^ bytes[i]) & 0xff] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; }

// Nombres sin carpetas ni caracteres raros, y sin repetirse
export function nombresUnicos(nombres) {
  const vistos = new Map();
  return nombres.map((n) => {
    let limpio = String(n || 'archivo').replace(/[\\/:*?"<>|\u0000-\u001f]+/g, '_').trim().slice(0, 120) || 'archivo';
    const k = limpio.toLowerCase();
    if (vistos.has(k)) { const i = vistos.get(k) + 1; vistos.set(k, i); const p = limpio.lastIndexOf('.'); limpio = p > 0 ? `${limpio.slice(0, p)} (${i})${limpio.slice(p)}` : `${limpio} (${i})`; }
    else vistos.set(k, 1);
    return limpio;
  });
}

// archivos: [{ nombre, bytes: Uint8Array }] → Blob application/zip
export function crearZip(archivos) {
  const enc = new TextEncoder(), partes = [], central = [];
  const ahora = new Date();
  const hora = ((ahora.getHours() << 11) | (ahora.getMinutes() << 5) | (ahora.getSeconds() >> 1)) & 0xffff;
  const dia = (((ahora.getFullYear() - 1980) << 9) | ((ahora.getMonth() + 1) << 5) | ahora.getDate()) & 0xffff;
  let pos = 0;
  const nombres = nombresUnicos(archivos.map((a) => a.nombre));
  archivos.forEach((a, i) => {
    const nombre = enc.encode(nombres[i]), datos = a.bytes, crc = crc32(datos);
    const loc = new DataView(new ArrayBuffer(30));
    loc.setUint32(0, 0x04034b50, true); loc.setUint16(4, 20, true); loc.setUint16(6, 0x0800, true); loc.setUint16(8, 0, true);
    loc.setUint16(10, hora, true); loc.setUint16(12, dia, true); loc.setUint32(14, crc, true);
    loc.setUint32(18, datos.length, true); loc.setUint32(22, datos.length, true); loc.setUint16(26, nombre.length, true); loc.setUint16(28, 0, true);
    partes.push(loc.buffer, nombre, datos);
    const cen = new DataView(new ArrayBuffer(46));
    cen.setUint32(0, 0x02014b50, true); cen.setUint16(4, 20, true); cen.setUint16(6, 20, true); cen.setUint16(8, 0x0800, true); cen.setUint16(10, 0, true);
    cen.setUint16(12, hora, true); cen.setUint16(14, dia, true); cen.setUint32(16, crc, true); cen.setUint32(20, datos.length, true); cen.setUint32(24, datos.length, true);
    cen.setUint16(28, nombre.length, true); cen.setUint32(42, pos, true);
    central.push(cen.buffer, nombre);
    pos += 30 + nombre.length + datos.length;
  });
  const tamCentral = central.reduce((s, b) => s + (b.byteLength ?? b.length), 0);
  const fin = new DataView(new ArrayBuffer(22));
  fin.setUint32(0, 0x06054b50, true); fin.setUint16(8, archivos.length, true); fin.setUint16(10, archivos.length, true);
  fin.setUint32(12, tamCentral, true); fin.setUint32(16, pos, true);
  return new Blob([...partes, ...central, fin.buffer], { type: 'application/zip' });
}
