// Lectura de Gmail (solo lectura) y extracción de datos de reservas para autocompletar hojas de ruta.
// No se guarda ningún correo ni el token: todo ocurre en el dispositivo.

const API = 'https://gmail.googleapis.com/gmail/v1/users/me';

// Un 403 puede ser «la API de Gmail no está activada en el proyecto» o «no se dio el permiso»: se distinguen
async function error403(r, faltaPermiso) {
  let j = {}; try { j = await r.json(); } catch { /* sin cuerpo */ }
  const txt = JSON.stringify(j);
  if (/accessNotConfigured|SERVICE_DISABLED|has not been used|is disabled/i.test(txt)) return new Error('La API de Gmail no está activada en el proyecto de Google Cloud. Pide al administrador que la active (es gratis).');
  const e = new Error(faltaPermiso); e.caducado = true; return e;
}
async function g(token, ruta) {
  const r = await fetch(API + ruta, { headers: { Authorization: 'Bearer ' + token } });
  if (r.status === 401) { const e = new Error('Permiso de Gmail caducado'); e.caducado = true; throw e; }
  if (r.status === 403) throw await error403(r, 'Gmail no ha dado permiso para leer. Vuelve a intentarlo y marca la casilla de consultar el correo.');
  if (!r.ok) throw new Error('Gmail respondió ' + r.status);
  return r.json();
}

// MODO DEMO: correos de ejemplo
const DEMO_CORREOS = [
  { id: 'd1', asunto: 'Confirmación de tu vuelo IB 3142 Madrid - Barcelona', de: 'Iberia <confirmaciones@iberia.demo>', fecha: 'hoy', resumen: 'Localizador K7XQ2P · Salida 07:35 Madrid (MAD) · Llegada 08:50 Barcelona (BCN)',
    texto: 'Localizador: K7XQ2P\nVuelo IB 3142\nSalida FECHA 07:35 Madrid (MAD)\nLlegada 08:50 Barcelona (BCN)\nPasajeros: Ana, Luis, Rober, Guille' },
  { id: 'd2', asunto: 'Tu reserva en Hotel Imperial', de: 'Booking <noreply@booking.demo>', fecha: 'ayer', resumen: 'Check-in desde las 14:00 · Nº de reserva HX55821',
    texto: 'Hotel Imperial\nCalle del Peso 4, Valladolid\nCheck-in: FECHA desde 14:00\nCheck-out: hasta 12:00\nNº de reserva: HX55821\nTeléfono 983 000 111' },
  { id: 'd3', asunto: 'Billete Renfe AVE 03061', de: 'Renfe <venta@renfe.demo>', fecha: 'lunes', resumen: 'AVE 03061 Madrid-Puerta de Atocha · salida 10:30 llegada 13:05',
    texto: 'AVE 03061 Madrid-Puerta de Atocha FECHA salida 10:30 llegada 13:05. Código de reserva: Q4FT9R' }
];
const fechaDemo = () => { const d = new Date(); d.setDate(d.getDate() + 3); return `${String(d.getDate()).padStart(2, '0')}/${String(d.getMonth() + 1).padStart(2, '0')}/${d.getFullYear()}`; };

export async function buscarCorreos(token, q, max = 15) {
  if (token === 'demo') return DEMO_CORREOS.map(({ texto, ...c }) => c);
  const lista = await g(token, `/messages?maxResults=${max}&q=${encodeURIComponent(q)}`);
  const ids = (lista.messages || []).map((m) => m.id);
  const out = [];
  for (const id of ids) {
    const m = await g(token, `/messages/${id}?format=metadata&metadataHeaders=Subject&metadataHeaders=From&metadataHeaders=Date`);
    const hd = Object.fromEntries((m.payload?.headers || []).map((x) => [x.name.toLowerCase(), x.value]));
    out.push({ id, asunto: hd.subject || '(sin asunto)', de: hd.from || '', fecha: hd.date || '', resumen: decodeEntities(m.snippet || '') });
  }
  return out;
}

export async function leerCorreo(token, id) {
  if (token === 'demo') { const c = DEMO_CORREOS.find((x) => x.id === id); return { asunto: c.asunto, de: c.de, fecha: c.fecha, texto: c.texto.replace('FECHA', fechaDemo()) }; }
  const m = await g(token, `/messages/${id}?format=full`);
  const hd = Object.fromEntries((m.payload?.headers || []).map((x) => [x.name.toLowerCase(), x.value]));
  let plano = '', html = '';
  (function recorrer(p) {
    if (!p) return;
    if (p.mimeType === 'text/plain' && p.body?.data) plano += b64(p.body.data) + '\n';
    else if (p.mimeType === 'text/html' && p.body?.data) html += b64(p.body.data) + '\n';
    (p.parts || []).forEach(recorrer);
  })(m.payload);
  const texto = (plano.trim().length > 40 ? plano : htmlATexto(html || plano)).replace(/\r/g, '');
  return { asunto: hd.subject || '', de: hd.from || '', fecha: hd.date || '', texto };
}

function b64(s) {
  const bin = atob(s.replace(/-/g, '+').replace(/_/g, '/'));
  const bytes = Uint8Array.from(bin, (c) => c.charCodeAt(0));
  return new TextDecoder('utf-8').decode(bytes);
}
function decodeEntities(s) { const t = document.createElement('textarea'); t.innerHTML = s; return t.value; }
function htmlATexto(html) {
  // DOMParser no ejecuta scripts: seguro para extraer texto
  const doc = new DOMParser().parseFromString(html.replace(/<(br|\/p|\/div|\/tr|\/li|\/h\d)[^>]*>/gi, '$&\n'), 'text/html');
  doc.querySelectorAll('script,style').forEach((n) => n.remove());
  return (doc.body?.textContent || '').replace(/[ \t ]+/g, ' ').replace(/\n\s*\n+/g, '\n');
}

// ---------- Extracción ----------
const MESES = { ene: 1, enero: 1, jan: 1, january: 1, feb: 2, febrero: 2, february: 2, mar: 3, marzo: 3, march: 3, abr: 4, abril: 4, apr: 4, april: 4, may: 5, mayo: 5, jun: 6, junio: 6, june: 6, jul: 7, julio: 7, july: 7, ago: 8, agosto: 8, aug: 8, august: 8, sep: 9, sept: 9, septiembre: 9, setiembre: 9, september: 9, oct: 10, octubre: 10, october: 10, nov: 11, noviembre: 11, november: 11, dic: 12, diciembre: 12, dec: 12, december: 12 };
const AEROLINEAS = 'IB|VY|UX|FR|U2|I2|YW|NT|V7|AF|KL|LH|BA|TP|AZ|LX|SN|EW|W6|HV|TO|D8|DY|SK|OS|A3|TK|EI|LS|QR|EK|AA|DL|UA|AV|AR|AM|LA|CM';

const iso = (y, m, d) => {
  y = +y < 100 ? 2000 + +y : +y;
  if (m < 1 || m > 12 || d < 1 || d > 31) return null;
  return `${y}-${String(m).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
};

export function extraerFechas(t) {
  const out = new Set();
  for (const m of t.matchAll(/\b(\d{4})-(\d{2})-(\d{2})\b/g)) { const f = iso(m[1], +m[2], +m[3]); f && out.add(f); }
  for (const m of t.matchAll(/\b(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{2,4})\b/g)) { const f = iso(m[3], +m[2], +m[1]); f && out.add(f); }
  const reTxt = /\b(\d{1,2})(?:\s+de)?\s+([a-záéíóú]{3,10})\.?(?:\s+(?:de\s+)?(\d{4}))?\b/gi;
  for (const m of t.matchAll(reTxt)) {
    const mes = MESES[m[2].toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '')];
    if (!mes) continue;
    const f = iso(m[3] || new Date().getFullYear(), mes, +m[1]); f && out.add(f);
  }
  return [...out].sort();
}
export function extraerHoras(t) {
  const out = new Set();
  for (const m of t.matchAll(/\b([01]?\d|2[0-3])[:h]([0-5]\d)\b/g)) out.add(`${m[1].padStart(2, '0')}:${m[2]}`);
  return [...out];
}

function primero(t, re) { const m = t.match(re); return m ? m[1].trim() : ''; }
function todos(t, re) { return [...new Set([...t.matchAll(re)].map((m) => m[1].trim()))]; }

export function analizar({ asunto = '', texto = '' }) {
  const t = asunto + '\n' + texto;
  const low = t.toLowerCase();
  let tipo = 'otro';
  if (/(vuelo|flight|boarding|embarque|tarjeta de embarque|aeropuerto|airport)/.test(low)) tipo = 'avion';
  else if (/(renfe|\bave\b|alvia|iryo|ouigo|avlo|tren|train)/.test(low)) tipo = 'tren';
  else if (/(alsa|autob[uú]s|flixbus|\bbus\b)/.test(low)) tipo = 'bus';
  if (/(hotel|hostal|check-?in|alojamiento|booking\.com|airbnb|reserva de habitaci)/.test(low) && tipo === 'otro') tipo = 'hotel';
  if (/(concierto|bolo|actuaci[oó]n|prueba de sonido|soundcheck|rider|load.?in|get.?in|puertas)/.test(low) && tipo === 'otro') tipo = 'bolo';

  const localizador = primero(t, /(?:localizador|c[oó]digo de (?:reserva|confirmaci[oó]n)|n[ºo°]\.?\s*de reserva|reserva n[ºo°]?\.?|booking (?:reference|ref\.?|code|number)|confirmation (?:number|code)|\bPNR\b)\s*[:#]?\s*([A-Z0-9]{5,12})\b/i);
  const vuelos = todos(t, new RegExp(`\\b((?:${AEROLINEAS})\\s?\\d{2,4})\\b`, 'g')).map((v) => v.replace(/\s/, ''));
  const trenes = todos(t, /(?:tren|train|ave|alvia|iryo|ouigo|avlo)\s*(?:n[ºo°]\.?\s*)?(\d{4,5})\b/gi);
  const aeropuertos = todos(t, /\(([A-Z]{3})\)/g);
  // Billetes y tarjetas de embarque (v3.58): «MAD → BCN», «Origen: … Destino: …», pasajeros
  if (aeropuertos.length < 2 && tipo === 'avion') {
    const par = t.match(/\b([A-Z]{3})\s*(?:-|–|—|→|>|\/)\s*([A-Z]{3})\b/);
    if (par && ![par[1], par[2]].some((x) => /^(PDF|EUR|IVA|USD|TAX|VAT)$/.test(x))) aeropuertos.push(...[par[1], par[2]].filter((x) => !aeropuertos.includes(x)));
  }
  const etiqueta = (re) => primero(t, new RegExp(`${re}\\s*[:\\-]?[ \\t]*([^\\n]+?)(?=\\s+(?:estaci[oó]n de )?(?:destino|origen)\\b|\\s{2,}|\\n|$)`, 'i'))
    || primero(t, new RegExp(`${re}\\s*:?[ \\t]*\\n([^\\n]{3,60})`, 'i'));
  const origen = etiqueta('\\b(?:estaci[oó]n de origen|aeropuerto de origen|origen|departure (?:station|airport))');
  const destino = etiqueta('\\b(?:estaci[oó]n de destino|aeropuerto de destino|destino|arrival (?:station|airport)|destination)');
  const pasajeros = todos(t, /\b(?:nombre del pasajero|pasajeros?|viajeros?|passenger(?: name)?|titular)\s*[:\-]?[ \t]*\n?[ \t]*([A-ZÁÉÍÓÚÑ][A-Za-zÁÉÍÓÚÑáéíóúñ'\/ .-]{3,50})/gi)
    .map((x) => x.replace(/\s+(?:asiento|seat|coche|clase|tarifa|fecha|vuelo|flight|localizador)\b.*$/i, '').trim())
    .filter((x) => x.length > 3 && !/^(datos|informaci|details|nombre|name|y\s)/i.test(x)).slice(0, 6);
  const hotel = primero(t, /\b((?:Hotel|Hostal|Hostel|Apartamentos?|Apartahotel|Pensi[oó]n|NH|Ibis|Meli[aá]|AC Hotel)\s[^\n,;|]{2,45})/);
  const checkin = primero(t, /check[- ]?in[^\n\d]{0,25}([^\n]{4,40})/i);
  const checkout = primero(t, /check[- ]?out[^\n\d]{0,25}([^\n]{4,40})/i);
  const direcciones = todos(t, /\b((?:C\/|Calle|Avda\.?|Avenida|Plaza|Pza\.?|Paseo|P[ºo]\.?|Ctra\.?|Carretera|Pol[ií]gono|Camino|Ronda|Traves[ií]a)\s[^\n;|]{3,70})/g).slice(0, 4);
  const telefonos = todos(t, /((?:\+34[\s.-]?)?[6789]\d{2}[\s.-]?\d{3}[\s.-]?\d{3})\b/g).slice(0, 5);
  const emails = todos(t, /\b([\w.+-]+@[\w-]+\.[\w.-]+)\b/g).filter((e) => !/no-?reply|noreply|notifica/i.test(e)).slice(0, 5);

  return {
    tipo, localizador, vuelos, trenes, aeropuertos, origen: origen.slice(0, 80), destino: destino.slice(0, 80), pasajeros, hotel, checkin, checkout,
    direcciones, telefonos, emails, fechas: extraerFechas(t).slice(0, 6), horas: extraerHoras(t).slice(0, 8)
  };
}

// ---------- Enviar correos (formulario del promotor) ----------
// Se envía desde la cuenta de Gmail de quien pulsa el botón; queda en su carpeta de enviados y forma un hilo.
const b64url = (txt) => btoa(unescape(encodeURIComponent(txt))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const cab = (t) => '=?UTF-8?B?' + btoa(unescape(encodeURIComponent(t))) + '?=';
const sinSaltos = (t) => String(t || '').replace(/[\r\n]+/g, ' ').trim();
export const correoValido = (e) => /^[^\s@<>,;"]+@[^\s@<>,;"]+\.[^\s@<>,;"]+$/.test(String(e || '').trim());
// threadId: si se da, el correo va al mismo hilo (respuesta)
// Varios destinatarios separados por comas o punto y coma
export const listaCorreos = (txt) => String(txt || '').split(/[,;\s]+/).map((x) => x.trim()).filter(Boolean);
export const correosValidos = (txt) => { const l = listaCorreos(txt); return l.length > 0 && l.length <= 30 && l.every(correoValido); };
const b64bytes = (u8) => { let s = ''; for (let i = 0; i < u8.length; i += 0x8000) s += String.fromCharCode(...u8.subarray(i, i + 0x8000)); return btoa(s); };
const b64txt = (t) => btoa(unescape(encodeURIComponent(t)));
const lineas76 = (b) => b.replace(/(.{76})/g, '$1\r\n');
// adjuntos: [{ nombre, tipo, bytes: Uint8Array }]
export async function enviarCorreo(token, { para, asunto, texto, threadId = '', adjuntos = [] }) {
  if (!correosValidos(para)) throw new Error('El correo del destinatario no es válido');
  const to = listaCorreos(para).join(', ');
  if (window.__SP_DEMO) { window.__correosDemo = [...(window.__correosDemo || []), { para: to, asunto, texto, threadId, adjuntos: adjuntos.map((a) => ({ nombre: a.nombre, tipo: a.tipo, bytes: a.bytes.length })) }]; return { id: 'demo-' + Date.now(), threadId: threadId || 'hilo-demo-' + Date.now() }; }
  let raw;
  if (!adjuntos.length) raw = [`To: ${sinSaltos(to)}`, `Subject: ${cab(sinSaltos(asunto))}`, 'MIME-Version: 1.0', 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: 8bit', '', String(texto || '')].join('\r\n');
  else {
    const lim = 'sp' + Math.random().toString(36).slice(2) + Date.now().toString(36);
    const partes = [`To: ${sinSaltos(to)}`, `Subject: ${cab(sinSaltos(asunto))}`, 'MIME-Version: 1.0', `Content-Type: multipart/mixed; boundary="${lim}"`, '',
      `--${lim}`, 'Content-Type: text/plain; charset=UTF-8', 'Content-Transfer-Encoding: base64', '', lineas76(b64txt(String(texto || '')))];
    for (const a of adjuntos) {
      const nombre = sinSaltos(a.nombre).replace(/["\\]/g, '') || 'adjunto';
      partes.push(`--${lim}`, `Content-Type: ${/^[a-z]+\/[a-z0-9.+-]+$/i.test(a.tipo) ? a.tipo : 'application/octet-stream'}; name="${cab(nombre)}"`, 'Content-Transfer-Encoding: base64',
        `Content-Disposition: attachment; filename="${cab(nombre)}"`, '', lineas76(b64bytes(a.bytes)));
    }
    partes.push(`--${lim}--`, '');
    raw = partes.join('\r\n');
  }
  const cuerpoRaw = adjuntos.length ? btoa(raw).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '') : b64url(raw);
  const r = await fetch(API + '/messages/send', { method: 'POST', headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' }, body: JSON.stringify({ raw: cuerpoRaw, ...(threadId ? { threadId } : {}) }) });
  if (r.status === 401) { const e = new Error('Permiso de Gmail caducado'); e.caducado = true; throw e; }
  if (r.status === 403) throw await error403(r, 'Gmail no ha dado permiso para enviar. Vuelve a intentarlo y marca la casilla «Enviar correo electrónico en tu nombre».');
  if (r.status === 413) throw new Error('El correo es demasiado grande para Gmail');
  if (!r.ok) throw new Error('Gmail respondió ' + r.status);
  return r.json();
}
// Sin permiso de envío: abre la ventana de redactar de Gmail con todo escrito
export const urlRedactarGmail = ({ para, asunto, texto }) => 'https://mail.google.com/mail/?' + new URLSearchParams({ view: 'cm', fs: '1', to: para || '', su: asunto || '', body: texto || '' });
