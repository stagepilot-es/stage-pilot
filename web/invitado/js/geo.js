// Mapas, rutas y lugares. Todo gratuito por defecto:
//  - Geocodificación: Nominatim (OpenStreetMap) — máx. 1 petición/segundo
//  - Rutas por carretera: OSRM (servidor público)
//  - Lugares cercanos: Overpass (OpenStreetMap)
//  - Opcional: Google Places API (New) si hay clave en Ajustes
//  - Enlaces y mapas incrustados de Google Maps (sin clave)

// ---------- MODO DEMO: la vista previa no puede conectarse a servicios externos; se simulan ----------
const DEMO = !!window.__SP_DEMO;
const CIUDADES = { palencia: [42.0096, -4.5288], valladolid: [41.6523, -4.7245], burgos: [42.3439, -3.6969], leon: [42.5987, -5.5671], madrid: [40.4168, -3.7038],
  barcelona: [41.3874, 2.1686], bilbao: [43.263, -2.935], 'aranda de duero': [41.6704, -3.6892], salamanca: [40.9701, -5.6635], zaragoza: [41.6488, -0.8891],
  santander: [43.4623, -3.81], valencia: [39.4699, -0.3763], sevilla: [37.3891, -5.9845], segovia: [40.9429, -4.1088], oviedo: [43.3614, -5.8494], logrono: [42.4627, -2.4449] };
const sinTildes = (x) => String(x).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
function geoDemo(texto) {
  const t = sinTildes(texto);
  return Object.entries(CIUDADES).filter(([c]) => t.includes(c) || c.startsWith(t.trim()))
    .map(([c, [lat, lng]]) => { const n = c.replace(/\b\w/g, (l) => l.toUpperCase()); return { nombre: `${n}, España (demo)`, corto: n, sitio: '', calle: '', ciudad: n, cp: '', lat, lng }; });
}
function lugaresDemo(lat, lng, cat) {
  const nombres = { restaurantes: ['Mesón El Cordero', 'La Tasca de Pepe', 'Pizzería Nápoles', 'Asador Duero'], cafeterias: ['Café Central', 'La Tostadora'], bares: ['Bar La Sepia', 'El Garito'],
    hoteles: ['Hotel Imperial', 'Hostal Plaza', 'Apartamentos Centro'], interes: ['Catedral', 'Museo de la Ciudad', 'Plaza Mayor'], farmacias: ['Farmacia 24 h Centro', 'Farmacia López'],
    gasolineras: ['Gasolinera Repsol', 'Estación Cepsa'], super: ['Supermercado Día', 'Mercadona'], musica: ['Tienda de Música Acordes', 'Backline Pro'], hospitales: ['Hospital Universitario (urgencias)'], parking: ['Parking Plaza Mayor (subterráneo)', 'Aparcamiento disuasorio Estación', 'Parking Centro Comercial', 'Área de camiones Polígono', 'Parking Catedral'] }[cat] || ['Lugar de ejemplo'];
  const tagsParking = [{ parking: 'underground', maxheight: '1.90', fee: 'yes', capacity: '320' }, { parking: 'surface', fee: 'no', capacity: '80' }, { parking: 'multi-storey', maxheight: '2.10', fee: 'yes' },
    { parking: 'surface', hgv: 'designated', 'capacity:hgv': '12', maxlength: '12', fee: 'yes' }, { parking: 'underground', fee: 'yes' }];
  return nombres.map((nombre, i) => { const la = lat + (i + 1) * 0.0021 * (i % 2 ? 1 : -1), ln = lng + (i + 1) * 0.0017;
    return { nombre, lat: la, lng: ln, direccion: `Calle de ejemplo ${i + 3}`, tipo: 'ejemplo', telefono: '', web: '', horario: i === 0 ? 'Mo-Su 09:00-23:00' : '', distancia: distanciaKm({ lat, lng }, { lat: la, lng: ln }),
      ...(cat === 'parking' ? datosParking(tagsParking[i] || {}) : {}) }; });
}

let ultimaPeticion = 0;
async function esperaNominatim() {
  const espera = 1100 - (Date.now() - ultimaPeticion);
  if (espera > 0) await new Promise((r) => setTimeout(r, espera));
  ultimaPeticion = Date.now();
}

export async function geocodificar(texto, limite = 5) {
  if (!texto || texto.trim().length < 3) return [];
  if (DEMO) return geoDemo(texto).slice(0, limite);
  await esperaNominatim();
  const url = `https://nominatim.openstreetmap.org/search?format=jsonv2&addressdetails=1&limit=${limite}&accept-language=es&q=${encodeURIComponent(texto)}`;
  const r = await fetch(url, { headers: { Accept: 'application/json' } });
  if (!r.ok) throw new Error('Buscador de direcciones no disponible (' + r.status + ')');
  const j = await r.json();
  return j.map((x) => { const a = x.address || {}; return { nombre: x.display_name, corto: nombreCorto(x), sitio: x.name || '', calle: [a.road, a.house_number].filter(Boolean).join(' '), ciudad: a.city || a.town || a.village || a.municipality || '', cp: a.postcode || '', lat: +x.lat, lng: +x.lon }; });
}
// Sugerencias mientras se escribe (Photon, el buscador de OpenStreetMap pensado para autocompletar; gratis y sin clave).
// Nominatim no permite autocompletar, así que se usa solo para confirmar. Si Photon falla, se recurre a Nominatim.
let ctrlFoton = null;
export async function buscarLugares(texto, limite = 6) {
  const q = (texto || '').trim();
  if (q.length < 3) return [];
  if (DEMO) return geoDemo(q).slice(0, limite);
  ctrlFoton?.abort(); ctrlFoton = new AbortController();
  try {
    const r = await fetch(`https://photon.komoot.io/api/?q=${encodeURIComponent(q)}&limit=${limite}&lat=40.4&lon=-3.7`, { signal: ctrlFoton.signal });
    if (!r.ok) throw new Error('Photon ' + r.status);
    const j = await r.json();
    return (j.features || []).map((f) => {
      const p = f.properties || {}, [lng, lat] = f.geometry?.coordinates || [];
      const calle = [p.street, p.housenumber].filter(Boolean).join(' ');
      const ciudad = p.city || p.town || p.village || p.district || p.county || '';
      const partes = [p.name, calle, [p.postcode, ciudad].filter(Boolean).join(' '), p.state, p.country].filter((x, i, a) => x && a.indexOf(x) === i);
      return { nombre: partes.join(', '), corto: [p.name || calle, ciudad].filter((x, i, a) => x && a.indexOf(x) === i).join(', '), sitio: p.name || '', calle, ciudad, cp: p.postcode || '', lat: +lat, lng: +lng };
    }).filter((x) => x.nombre && isFinite(x.lat));
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    return geocodificar(q, limite);
  }
}

function nombreCorto(x) {
  const a = x.address || {};
  const lugar = a.city || a.town || a.village || a.municipality || a.county || '';
  const base = x.name && x.name !== lugar ? x.name : '';
  return [base, lugar, a.state].filter(Boolean).join(', ') || x.display_name;
}

// OSRM (OpenStreetMap) calcula los tiempos algo más lentos que Google Maps. Comparado en 6 rutas de España
// (dic. 2026: Palencia–Valladolid, Sevilla–Málaga, Oviedo–León, Burgos–Bilbao, Madrid–Toledo, Granada–Jaén):
// Google/OSRM entre 0,88 y 0,95, media 0,92. Con este ajuste el error queda en unos ±2 min por hora (sin tráfico).
export const AJUSTE_TIEMPO = 0.92;

// Ruta por carretera entre varios puntos [{lat,lng}]
// vmax (km/h, opcional): velocidad máxima del vehículo (furgoneta a 100 o a 120). En cada trozo de carretera se deduce
// su límite (OSRM circula al 80 % del límite) y, si el límite pasa de vmax, ese trozo se alarga en la misma proporción.
export async function ruta(puntos, vmax = 0) {
  if (DEMO) { // estimación: línea recta × 1,25 a 85 km/h (como si fuera autovía de 120)
    const kmh = vmax ? 85 * Math.min(1, vmax / 120) : 85;
    const tramos = puntos.slice(1).map((p, i) => { const m = distanciaKm(puntos[i], p) * 1250; return { metros: m, segundos: m / 1000 / kmh * 3600, segCoche: m / 1000 / 85 * 3600 }; });
    return { metros: tramos.reduce((a, t) => a + t.metros, 0), segundos: tramos.reduce((a, t) => a + t.segundos, 0), segCoche: tramos.reduce((a, t) => a + t.segCoche, 0), tramos };
  }
  const coords = puntos.map((p) => `${p.lng.toFixed(6)},${p.lat.toFixed(6)}`).join(';');
  const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${coords}?overview=false&steps=false&annotations=duration,distance`);
  if (!r.ok) throw new Error('Servicio de rutas no disponible (' + r.status + ')');
  const j = await r.json();
  if (j.code !== 'Ok' || !j.routes?.length) throw new Error('No se encontró ruta por carretera');
  const rt = j.routes[0];
  const segTramo = (l) => {
    const a = l.annotation;
    if (!vmax || !a?.duration?.length) return l.duration * AJUSTE_TIEMPO;
    let s = 0;
    a.duration.forEach((d, i) => { if (d > 0) s += d * Math.max(1, (a.distance[i] / d * 3.6 / 0.8) / vmax); });
    return s * AJUSTE_TIEMPO;
  };
  const tramos = rt.legs.map((l) => ({ metros: l.distance, segundos: segTramo(l), segCoche: l.duration * AJUSTE_TIEMPO }));
  // segCoche: lo que tardaría un coche (como Google Maps), para comparar
  return { metros: rt.distance, segundos: tramos.reduce((x, t) => x + t.segundos, 0), segCoche: rt.duration * AJUSTE_TIEMPO, tramos };
}

export function distanciaKm(a, b) {
  const R = 6371, rad = (x) => (x * Math.PI) / 180;
  const dLat = rad(b.lat - a.lat), dLng = rad(b.lng - a.lng);
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(rad(a.lat)) * Math.cos(rad(b.lat)) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}

// ---------- Lugares ----------
export const CATEGORIAS = {
  restaurantes: { txt: 'Restaurantes', osm: ['amenity=restaurant', 'amenity=fast_food'], g: 'restaurantes' },
  cafeterias:   { txt: 'Cafeterías', osm: ['amenity=cafe'], g: 'cafeterías' },
  bares:        { txt: 'Bares', osm: ['amenity=bar', 'amenity=pub'], g: 'bares' },
  hoteles:      { txt: 'Hoteles', osm: ['tourism=hotel', 'tourism=hostel', 'tourism=guest_house', 'tourism=apartment'], g: 'hoteles' },
  interes:      { txt: 'Puntos de interés', osm: ['tourism=attraction', 'tourism=museum', 'tourism=viewpoint', 'historic=monument'], g: 'puntos de interés turístico' },
  farmacias:    { txt: 'Farmacias', osm: ['amenity=pharmacy'], g: 'farmacias' },
  gasolineras:  { txt: 'Gasolineras', osm: ['amenity=fuel'], g: 'gasolineras' },
  super:        { txt: 'Supermercados', osm: ['shop=supermarket', 'shop=convenience'], g: 'supermercados' },
  musica:       { txt: 'Tiendas de música', osm: ['shop=musical_instrument', 'shop=hifi', 'shop=electronics'], g: 'tienda de instrumentos musicales' },
  hospitales:   { txt: 'Hospitales / urgencias', osm: ['amenity=hospital', 'amenity=clinic'], g: 'hospital urgencias' },
  parking:      { txt: 'Parkings', osm: ['amenity=parking'], g: 'parking' }
};

export async function lugaresOSM(lat, lng, radio, cat) {
  if (DEMO) return lugaresDemo(lat, lng, cat);
  const filtros = CATEGORIAS[cat].osm.map((f) => {
    const [k, v] = f.split('=');
    return `nwr["${k}"="${v}"](around:${radio},${lat},${lng});`;
  }).join('');
  const q = `[out:json][timeout:25];(${filtros});out center tags 60;`;
  const r = await fetch('https://overpass-api.de/api/interpreter', {
    method: 'POST', body: 'data=' + encodeURIComponent(q),
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' }
  });
  if (!r.ok) throw new Error('OpenStreetMap ocupado, prueba en unos segundos (' + r.status + ')');
  const j = await r.json();
  return j.elements
    .map((e) => {
      const t = e.tags || {};
      const la = e.lat ?? e.center?.lat, ln = e.lon ?? e.center?.lon;
      if (la == null || (!t.name && cat !== 'parking')) return null;
      if (cat === 'parking' && !t.name && ['private', 'no'].includes(t.access)) return null;
      const dir = [t['addr:street'], t['addr:housenumber']].filter(Boolean).join(' ') + (t['addr:city'] ? ', ' + t['addr:city'] : '');
      return {
        nombre: t.name || `Parking${t.parking && TIPOS_PARKING[t.parking] ? ' ' + TIPOS_PARKING[t.parking].toLowerCase() : ''} (sin nombre)`, lat: la, lng: ln, direccion: dir.trim().replace(/^,\s*/, ''),
        tipo: t.cuisine ? t.cuisine.replace(/;/g, ', ') : (t.amenity || t.tourism || t.shop || t.historic || ''),
        telefono: t.phone || t['contact:phone'] || '', web: t.website || t['contact:website'] || '',
        horario: t.opening_hours || '', distancia: distanciaKm({ lat, lng }, { lat: la, lng: ln }),
        ...(cat === 'parking' ? datosParking(t) : {})
      };
    })
    .filter(Boolean)
    .sort((a, b) => a.distancia - b.distancia);
}

// ---------- Parkings: gálibo y límites (etiquetas de OpenStreetMap) ----------
// Convierte «2.1», «2,10 m», «6'6"», «210 cm» a metros; «none»/«default» = sin límite indicado
export function aMetros(v) {
  if (v == null || v === '') return null;
  const t = String(v).trim().toLowerCase().replace(',', '.');
  if (/^(none|no|unsigned|default|below_default)$/.test(t)) return null;
  let m = t.match(/^(\d+)\s*'\s*(\d+(?:\.\d+)?)?\s*"?$/); if (m) return +((+m[1] * 0.3048) + ((+m[2] || 0) * 0.0254)).toFixed(2);
  m = t.match(/^(\d+(?:\.\d+)?)\s*(m|cm|ft)?$/); if (!m) return null;
  const n = +m[1]; return m[2] === 'cm' ? n / 100 : m[2] === 'ft' ? +(n * 0.3048).toFixed(2) : n;
}
const aKg = (v) => { const m = String(v || '').replace(',', '.').match(/^(\d+(?:\.\d+)?)\s*(t|kg)?/i); return m ? (m[2]?.toLowerCase() === 'kg' ? +m[1] : +m[1] * 1000) : null; };
export const TIPOS_PARKING = { surface: 'En superficie', underground: 'Subterráneo', 'multi-storey': 'Edificio de plantas', rooftop: 'En azotea', street_side: 'En la calle', lane: 'En el carril', layby: 'Apartadero', sheds: 'Cubierto', carports: 'Marquesina', garage_boxes: 'Garajes' };
export function datosParking(t) {
  return {
    limites: { alto: aMetros(t.maxheight ?? t['maxheight:physical']), ancho: aMetros(t.maxwidth ?? t['maxwidth:physical']), largo: aMetros(t.maxlength), peso: aKg(t.maxweight) },
    tipoParking: t.parking || '', camiones: t.hgv || t['capacity:hgv'] ? (t.hgv === 'no' ? 'no' : 'si') : '', autocaravanas: t.motorhome || '',
    plazasParking: t.capacity || '', pago: t.fee === 'no' ? 'Gratis' : t.fee === 'yes' ? 'De pago' : '', acceso: t.access || '', cubierto: t.covered || ''
  };
}
// ¿Cabe este vehículo? → { estado: 'cabe' | 'no' | 'duda', motivos: [...] }
export function cabeEnParking(r, v) {
  const L = r.limites || {}, motivos = [], f = (n) => String(n).replace('.', ',');
  if (!v || !(v.alto || v.ancho || v.largo || v.mma)) return { estado: 'sinvehiculo', motivos };
  if (['private', 'no'].includes(r.acceso)) motivos.push('acceso privado');
  if (v.alto && L.alto != null && v.alto > L.alto) motivos.push(`altura máx. ${f(L.alto)} m (el vehículo mide ${f(v.alto)} m)`);
  if (v.ancho && L.ancho != null && v.ancho > L.ancho) motivos.push(`anchura máx. ${f(L.ancho)} m (el vehículo mide ${f(v.ancho)} m)`);
  if (v.largo && L.largo != null && v.largo > L.largo) motivos.push(`longitud máx. ${f(L.largo)} m (el vehículo mide ${f(v.largo)} m)`);
  if (v.mma && L.peso != null && v.mma > L.peso) motivos.push(`peso máx. ${f(L.peso / 1000)} t (el vehículo pesa ${f(v.mma / 1000)} t)`);
  if (r.camiones === 'no' && v.mma > 3500) motivos.push('no admite camiones');
  if (motivos.length) return { estado: 'no', motivos };
  const cerrado = ['underground', 'multi-storey', 'rooftop', 'sheds', 'carports', 'garage_boxes'].includes(r.tipoParking) || r.cubierto === 'yes';
  const dudas = [];
  const aireLibre = ['surface', 'street_side', 'lane', 'layby'].includes(r.tipoParking) && r.cubierto !== 'yes';
  if (v.alto && L.alto == null && !aireLibre && v.alto > (cerrado ? 1.85 : 1.9)) dudas.push(cerrado ? `${TIPOS_PARKING[r.tipoParking] || 'Cubierto'} sin altura indicada: suelen ser de 1,90–2,10 m` : 'no indica si es cubierto ni la altura máxima');
  if (v.largo > 5.5 && L.largo == null && !r.camiones) dudas.push('las plazas normales miden unos 5 m: puede que ocupes dos');
  if (v.ancho > 2.3 && L.ancho == null && cerrado) dudas.push('no indica anchura máxima');
  if (dudas.length) return { estado: 'duda', motivos: dudas };
  return { estado: 'cabe', motivos: [L.alto != null ? `altura máx. ${f(L.alto)} m` : aireLibre ? 'al aire libre, sin límites indicados' : 'sin límites indicados'] };
}

// Google Places API (New) — Text Search. Necesita clave con Places API (New) activada y restringida a tu dominio.
export async function lugaresGoogle(clave, texto, lat, lng, radio) {
  const r = await fetch('https://places.googleapis.com/v1/places:searchText', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json', 'X-Goog-Api-Key': clave,
      'X-Goog-FieldMask': 'places.displayName,places.formattedAddress,places.location,places.rating,places.userRatingCount,places.googleMapsUri,places.nationalPhoneNumber,places.websiteUri,places.primaryTypeDisplayName'
    },
    body: JSON.stringify({
      textQuery: texto, languageCode: 'es', maxResultCount: 20,
      locationBias: { circle: { center: { latitude: lat, longitude: lng }, radius: Math.min(radio, 50000) } }
    })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error(j.error?.message || 'Google Places no respondió (' + r.status + ')');
  return (j.places || []).map((p) => ({
    nombre: p.displayName?.text || '', direccion: p.formattedAddress || '',
    lat: p.location?.latitude, lng: p.location?.longitude,
    tipo: p.primaryTypeDisplayName?.text || '', telefono: p.nationalPhoneNumber || '', web: p.websiteUri || '',
    valoracion: p.rating ? `${p.rating} ★ (${p.userRatingCount || 0})` : '', url: p.googleMapsUri || '',
    distancia: p.location ? distanciaKm({ lat, lng }, { lat: p.location.latitude, lng: p.location.longitude }) : null
  })).sort((a, b) => (a.distancia ?? 999) - (b.distancia ?? 999));
}

// ---------- Enlaces a Google Maps (abren la app en móvil/tablet) ----------
export function gmapsBuscar(texto, lat, lng) {
  const q = texto || (lat != null ? `${lat},${lng}` : '');
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(q)}`;
}
export function gmapsLugar(l) {
  if (l.url && /^https:\/\//.test(l.url)) return l.url;
  if (l.direccion) return gmapsBuscar(`${l.nombre}, ${l.direccion}`);
  if (l.lat != null) return gmapsBuscar(`${l.lat},${l.lng}`); // coordenadas exactas
  return gmapsBuscar(l.nombre);
}
// Modo de la ruta según el tipo de viaje de la hoja de ruta
export const modoViaje = (t) => (['furgoneta', 'coche', 'bus'].includes(t) ? 'driving' : t === 'tren' ? 'transit' : '');
export function gmapsRuta(origen, destino, paradas = [], modo = 'driving') {
  const p = new URLSearchParams({ api: '1', origin: origen, destination: destino });
  if (modo) p.set('travelmode', modo); // sin modo, Google Maps elige (avión, barco…)
  if (paradas.length) p.set('waypoints', paradas.join('|'));
  return 'https://www.google.com/maps/dir/?' + p.toString();
}
// Mapa de Google Maps con los resultados de una búsqueda («restaurantes cerca de …»). Gratis y sin clave.
export function gmapsEmbedBusqueda(texto, lat, lng, zoom = 15) {
  const p = new URLSearchParams({ q: texto, hl: 'es', z: String(zoom), output: 'embed' });
  if (lat != null) p.set('ll', `${lat},${lng}`);
  return 'https://maps.google.com/maps?' + p.toString();
}
export function gmapsEmbed(texto) {
  return `https://maps.google.com/maps?q=${encodeURIComponent(texto)}&z=15&output=embed`;
}

// ---------- Tiempo previsto (Open-Meteo: gratis, sin clave, hasta 16 días) ----------
const WMO = { 0: ['☀️', 'Despejado'], 1: ['🌤️', 'Casi despejado'], 2: ['⛅', 'Nubes y claros'], 3: ['☁️', 'Nublado'], 45: ['🌫️', 'Niebla'], 48: ['🌫️', 'Niebla'],
  51: ['🌦️', 'Llovizna'], 53: ['🌦️', 'Llovizna'], 55: ['🌧️', 'Llovizna intensa'], 61: ['🌧️', 'Lluvia débil'], 63: ['🌧️', 'Lluvia'], 65: ['🌧️', 'Lluvia fuerte'],
  66: ['🌧️', 'Lluvia helada'], 67: ['🌧️', 'Lluvia helada'], 71: ['🌨️', 'Nieve débil'], 73: ['🌨️', 'Nieve'], 75: ['❄️', 'Nieve fuerte'], 77: ['🌨️', 'Granizo fino'],
  80: ['🌦️', 'Chubascos'], 81: ['🌧️', 'Chubascos'], 82: ['⛈️', 'Chubascos fuertes'], 85: ['🌨️', 'Chubascos de nieve'], 86: ['🌨️', 'Chubascos de nieve'], 95: ['⛈️', 'Tormenta'], 96: ['⛈️', 'Tormenta con granizo'], 99: ['⛈️', 'Tormenta con granizo'] };
const cacheTiempo = new Map();
const LS_T = 'mt.tiempo:', VIVE = 3 * 3600e3; // se guarda 3 horas en el dispositivo (sirve también para imprimir)
const leerLS = (k) => { try { const x = JSON.parse(localStorage.getItem(LS_T + k)); return x && Date.now() - x.t < VIVE ? x.d : null; } catch { return null; } };
const guardarLS = (k, d) => { try { localStorage.setItem(LS_T + k, JSON.stringify({ t: Date.now(), d })); } catch {} };
const hhmm = (iso) => (iso ? String(iso).slice(11, 16) : '');
// hora = 'HH:MM' del concierto (opcional): añade temperatura, lluvia y viento a esa hora
export async function tiempo(lat, lng, fecha, hora = '') {
  const clave = `${(+lat).toFixed(2)},${(+lng).toFixed(2)},${fecha},${hora}`;
  if (cacheTiempo.has(clave)) return cacheTiempo.get(clave);
  let d = leerLS(clave);
  if (!d && DEMO) {
    const n = Math.abs(Math.round(lat * 10 + lng * 10 + Number(fecha.slice(-2)))) % 5;
    d = { codigo: [0, 2, 3, 61, 80][n], max: 14 + n * 2, min: 4 + n, lluvia: [5, 15, 30, 70, 55][n], mm: [0, 0, 0.4, 6, 3][n], viento: 10 + n * 6, rachas: 20 + n * 9,
      sale: '08:12', pone: '18:05', ...(hora ? { hHora: hora, hTemp: 10 + n * 2, hLluvia: [0, 10, 20, 60, 40][n], hViento: 8 + n * 5, hCodigo: [0, 2, 3, 61, 80][n] } : {}) };
  } else if (!d) {
    const q = new URLSearchParams({ latitude: lat, longitude: lng, timezone: 'auto', start_date: fecha, end_date: fecha, wind_speed_unit: 'kmh',
      daily: 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,precipitation_sum,wind_speed_10m_max,wind_gusts_10m_max,sunrise,sunset',
      ...(hora ? { hourly: 'temperature_2m,precipitation_probability,wind_speed_10m,weather_code' } : {}) });
    const r = await fetch('https://api.open-meteo.com/v1/forecast?' + q);
    if (!r.ok) throw new Error('Previsión no disponible');
    const j = await r.json(); const dd = j.daily || {};
    d = { codigo: dd.weather_code?.[0], max: dd.temperature_2m_max?.[0], min: dd.temperature_2m_min?.[0], lluvia: dd.precipitation_probability_max?.[0],
      mm: dd.precipitation_sum?.[0], viento: dd.wind_speed_10m_max?.[0], rachas: dd.wind_gusts_10m_max?.[0], sale: hhmm(dd.sunrise?.[0]), pone: hhmm(dd.sunset?.[0]) };
    if (hora && j.hourly?.time) {
      const k = j.hourly.time.findIndex((t) => t.slice(11, 13) === hora.slice(0, 2));
      if (k >= 0) Object.assign(d, { hHora: hora, hTemp: j.hourly.temperature_2m[k], hLluvia: j.hourly.precipitation_probability[k], hViento: j.hourly.wind_speed_10m[k], hCodigo: j.hourly.weather_code[k] });
    }
    if (d.max == null) throw new Error('Previsión no disponible');
    guardarLS(clave, d);
  }
  const [icono, texto] = WMO[d.codigo] || ['🌡️', 'Previsión'];
  const res = { ...d, icono, texto, hTexto: d.hCodigo != null ? (WMO[d.hCodigo] || [])[1] || '' : '' };
  cacheTiempo.set(clave, res);
  return res;
}
// Coordenadas de una hoja: las del recinto o, si no hay, las de su ciudad (se guardan en el dispositivo)
export async function coordsHoja(ev) {
  const v = ev.venue || {};
  if (v.lat != null && v.lat !== '' && v.lng != null && v.lng !== '') return { lat: +v.lat, lng: +v.lng, sitio: ev.ciudad || v.nombre || '' };
  const texto = [v.direccion, ev.ciudad].filter(Boolean).join(', ') || ev.ciudad || '';
  if (!texto) return null;
  const k = 'mt.coords:' + texto.toLowerCase();
  try { const c = JSON.parse(localStorage.getItem(k)); if (c) return c; } catch {}
  const r = (await geocodificar(texto, 1))[0] || (v.direccion && ev.ciudad ? (await geocodificar(ev.ciudad, 1))[0] : null);
  if (!r) return null;
  const c = { lat: r.lat, lng: r.lng, sitio: ev.ciudad || r.ciudad || '' };
  try { localStorage.setItem(k, JSON.stringify(c)); } catch {}
  return c;
}
// Hora del concierto según el horario de la hoja
export function horaShow(ev) {
  const fila = (ev.horario || []).find((x) => x.hora && /concierto|show|actuaci|bolo|directo|salida a escena/i.test(x.actividad || ''));
  return fila?.hora || ev.show?.hora || '';
}
// Días que faltan (0 = hoy). La previsión existe de hoy a 15 días.
export const diasHasta = (fecha) => Math.round((new Date(fecha + 'T12:00:00') - new Date(new Date().toISOString().slice(0, 10) + 'T12:00:00')) / 864e5);
export async function tiempoHoja(ev) {
  const c = await coordsHoja(ev); if (!c) return null;
  return { ...(await tiempo(c.lat, c.lng, ev.fecha, horaShow(ev))), sitio: c.sitio };
}
// Sin red: lo último consultado de esa hoja (para imprimir)
export function tiempoGuardado(ev) {
  const id = 'mt.tiempoHoja:' + (ev.id || '') + ':' + ev.fecha;
  try { const x = JSON.parse(localStorage.getItem(id)); return x && Date.now() - x.t < 24 * 3600e3 ? x.d : null; } catch { return null; }
}
export function recordarTiempo(ev, d) { try { localStorage.setItem('mt.tiempoHoja:' + (ev.id || '') + ':' + ev.fecha, JSON.stringify({ t: Date.now(), d })); } catch {} }
