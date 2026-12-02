// Importar sitios desde Google Maps al Directorio.
// Formatos admitidos:
//   · CSV de Google Takeout (una lista guardada por archivo: Title, Note, URL, Comment)
//   · Saved Places.json de Google Takeout (sitios destacados, GeoJSON, formato nuevo y antiguo)
//   · KML/KMZ descomprimido de Google My Maps
//   · Enlaces de Google Maps pegados (uno por línea)
// No usa el DOM para que se pueda probar fuera del navegador.

const limpia = (s) => String(s ?? '').replace(/\s+/g, ' ').trim();
const sinTildes = (s) => String(s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

// ---------- CSV (con comillas, comas y saltos de línea dentro de campos) ----------
export function parseCSV(texto) {
  const filas = []; let fila = [], campo = '', comillas = false;
  const t = String(texto).replace(/^﻿/, '');
  const muestra = t.slice(0, 4000);
  const sep = (muestra.match(/;/g) || []).length > (muestra.match(/,/g) || []).length ? ';' : ',';
  for (let i = 0; i < t.length; i++) {
    const c = t[i];
    if (comillas) {
      if (c === '"' && t[i + 1] === '"') { campo += '"'; i++; }
      else if (c === '"') comillas = false;
      else campo += c;
    } else if (c === '"') comillas = true;
    else if (c === sep) { fila.push(campo); campo = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && t[i + 1] === '\n') i++;
      fila.push(campo); filas.push(fila); fila = []; campo = '';
    } else campo += c;
  }
  if (campo || fila.length) { fila.push(campo); filas.push(fila); }
  return filas.filter((f) => f.some((x) => x.trim() !== ''));
}

// ---------- Enlaces de Google Maps ----------
export function datosDeURL(url) {
  const u = String(url || '').trim();
  const out = { url: /^https?:\/\//.test(u) ? u : '' };
  let m = u.match(/\/maps\/place\/([^/@?]+)/);
  if (m) { try { out.nombre = limpia(decodeURIComponent(m[1].replace(/\+/g, ' '))); } catch { out.nombre = limpia(m[1].replace(/\+/g, ' ')); } }
  m = u.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/) || u.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/) || u.match(/[?&](?:q|query|ll)=(-?\d+\.\d+),\s*(-?\d+\.\d+)/);
  if (m) { out.lat = Number(m[1]); out.lng = Number(m[2]); }
  if (!out.nombre) { m = u.match(/[?&](?:q|query)=([^&]+)/); if (m && !/^-?\d/.test(m[1])) { try { out.nombre = limpia(decodeURIComponent(m[1].replace(/\+/g, ' '))); } catch { /* */ } } }
  return out;
}

// Ciudad a partir de una dirección española: "Calle X 1, 34001 Palencia, España" → Palencia
export function ciudadDeDireccion(dir) {
  const d = String(dir || '');
  let m = d.match(/\b\d{5}\s+([^,\d]+?)(?:,|$)/);
  if (m) return limpia(m[1]);
  const partes = d.split(',').map(limpia).filter(Boolean).filter((p) => !/^(españa|spain|espanya)$/i.test(p));
  return partes.length > 1 ? partes.at(-1) : '';
}

// Categoría probable según el nombre y las notas
export function adivinarCategoria(...textos) {
  const t = sinTildes(textos.join(' '));
  if (/\b(hotel|hostal|hostel|apartahotel|apartamentos?|pension|albergue|posada|parador|aparthotel|ibis|nh |melia|b&b)\b/.test(t)) return 'hotel';
  if (/\b(festival|fest|feria)\b/.test(t)) return 'festival';
  if (/\b(local(es)? de ensayo|ensayo|rehearsal|estudio de grabacion|estudios?)\b/.test(t)) return 'ensayo';
  if (/\b(sala|club|auditorio|teatro|pabellon|recinto|arena|palacio de congresos|centro cultural|live)\b/.test(t)) return 'sala';
  if (/\b(restaurante|meson|asador|bar|cafeteria|cafe|taberna|pizzeria|burger|tasca|cerveceria|bodega|marisqueria|sidreria|braseria|sushi|kebab|restaurant)\b/.test(t)) return 'restaurante';
  return '';
}

function ficha(base) {
  const f = {
    nombre: limpia(base.nombre) || 'Sitio de Google Maps', direccion: limpia(base.direccion), ciudad: limpia(base.ciudad) || ciudadDeDireccion(base.direccion),
    url: base.url || '', notas: limpia(base.notas), lat: Number.isFinite(base.lat) && base.lat !== 0 ? base.lat : null, lng: Number.isFinite(base.lng) && base.lng !== 0 ? base.lng : null,
    lista: limpia(base.lista)
  };
  f.categoria = adivinarCategoria(f.nombre, f.notas, f.lista) || '';
  f.sinNombre = !limpia(base.nombre);
  return f;
}

// ---------- Lectores por formato ----------
export function desdeCSV(texto, nombreLista = '') {
  const filas = parseCSV(texto);
  const i = filas.findIndex((f) => f.some((c) => /^(title|t[ií]tulo|name|nombre)$/i.test(c.trim())));
  if (i < 0) throw new Error('No parece un CSV de Google Maps (falta la columna «Title»)');
  const cab = filas[i].map((c) => sinTildes(c.trim()));
  const col = (...nombres) => cab.findIndex((c) => nombres.includes(c));
  const cT = col('title', 'titulo', 'name', 'nombre'), cN = col('note', 'nota', 'notes', 'notas'), cU = col('url', 'enlace', 'link'),
    cC = col('comment', 'comentario'), cD = col('address', 'direccion'), cLa = col('latitude', 'latitud', 'lat'), cLo = col('longitude', 'longitud', 'lng', 'lon');
  const descripcion = i > 0 ? limpia(filas.slice(0, i).map((f) => f.join(' ')).join(' ')) : '';
  return filas.slice(i + 1).map((f) => {
    const u = datosDeURL(f[cU]);
    return ficha({
      nombre: f[cT] || u.nombre, notas: [f[cN], f[cC]].filter((x) => x && x.trim()).join(' · '), url: u.url, direccion: cD >= 0 ? f[cD] : '',
      lat: cLa >= 0 ? Number(f[cLa]) : u.lat, lng: cLo >= 0 ? Number(f[cLo]) : u.lng, lista: nombreLista || descripcion
    });
  }).filter((x) => x.nombre);
}

export function desdeGeoJSON(texto, nombreLista = '') {
  let j;
  try { j = JSON.parse(texto); } catch { throw new Error('El archivo JSON no es válido'); }
  const feats = j.type === 'FeatureCollection' ? j.features : Array.isArray(j) ? j : j.features || [];
  if (!feats.length) throw new Error('No hay sitios en el archivo');
  return feats.map((ft) => {
    const p = ft.properties || {};
    const loc = p.location || p.Location || {};
    const url = p.google_maps_url || p['Google Maps URL'] || p.url || '';
    const u = datosDeURL(url);
    const [lng, lat] = ft.geometry?.coordinates || [];
    return ficha({
      nombre: loc.name || loc['Business Name'] || p.Title || p.name || u.nombre, direccion: loc.address || loc.Address || '',
      notas: p.Comment || p.comment || p.description || '', url: u.url || url, lat: Number(lat) || u.lat, lng: Number(lng) || u.lng, lista: nombreLista
    });
  });
}

const entidades = (s) => String(s || '').replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, ' ')
  .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
export function desdeKML(texto, nombreLista = '') {
  const marcas = [...String(texto).matchAll(/<Placemark[\s\S]*?<\/Placemark>/g)].map((m) => m[0]);
  if (!marcas.length) throw new Error('No hay sitios en el KML');
  const tag = (x, t) => { const m = x.match(new RegExp(`<${t}[^>]*>([\\s\\S]*?)</${t}>`)); return m ? limpia(entidades(m[1])) : ''; };
  return marcas.map((x) => {
    const [lng, lat] = tag(x, 'coordinates').split(',').map(Number);
    const desc = tag(x, 'description');
    const u = datosDeURL((desc.match(/https?:\/\/\S*google\.[^\s]*maps\S*/) || [''])[0]);
    return ficha({ nombre: tag(x, 'name'), direccion: tag(x, 'address'), notas: desc.replace(/https?:\/\/\S+/g, '').trim(), url: u.url, lat, lng, lista: nombreLista });
  });
}

export function desdeEnlaces(texto) {
  const lineas = String(texto).split(/\s+/).map((l) => l.trim()).filter((l) => /^https?:\/\//.test(l) && /google\.|goo\.gl/.test(l));
  if (!lineas.length) throw new Error('Pega uno o varios enlaces de Google Maps (uno por línea)');
  return lineas.map((l) => ficha(datosDeURL(l)));
}

// Detecta el formato por el nombre del archivo y el contenido
export function leerArchivo(nombre, texto) {
  const lista = String(nombre || '').replace(/\.[^.]+$/, '').replace(/[_-]+/g, ' ').trim();
  const t = String(texto).trim();
  if (/\.kml$/i.test(nombre) || t.startsWith('<?xml') || /<kml[\s>]/.test(t)) return desdeKML(t, lista);
  if (/\.(geo)?json$/i.test(nombre) || t.startsWith('{') || t.startsWith('[')) return desdeGeoJSON(t, lista);
  return desdeCSV(t, lista);
}

// ¿Ya está en el directorio? (mismo enlace, o mismo nombre en la misma ciudad)
export function esDuplicado(f, existentes) {
  const n = sinTildes(f.nombre), c = sinTildes(f.ciudad);
  return existentes.some((e) => (f.url && e.url && e.url === f.url) || (sinTildes(e.nombre) === n && (!c || !e.ciudad || sinTildes(e.ciudad) === c)));
}

// Exportar el directorio a CSV (se puede importar en Google My Maps)
export function aCSV(fichas, nombresCat) {
  const esc = (v) => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  const cab = ['Nombre', 'Categoría', 'Ciudad', 'Dirección', 'Teléfono', 'Email', 'Web', 'Contacto', 'Aforo', 'Latitud', 'Longitud', 'Google Maps', 'Notas'];
  const filas = fichas.map((f) => [f.nombre, nombresCat[f.categoria] || '', f.ciudad, f.direccion, f.telefono, f.email, f.web, f.contacto, f.aforo, f.lat ?? '', f.lng ?? '', f.url, f.notas]);
  return '﻿' + [cab, ...filas].map((r) => r.map(esc).join(',')).join('\r\n');
}
