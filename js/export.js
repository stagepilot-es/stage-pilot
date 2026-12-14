// Exportar hojas de ruta: texto para compartir, calendario (.ics) e impresión / PDF.
import { imgSrc, SIMBOLO } from './marca.js';
import { marcaImpresion, cabeceraImpresa, pieImpreso, lanzarImpresion, nombrePdfDia, nombrePdfFechas, estiloPie } from './impresion.js';
import { h, setHTML, fmtFecha, $, safeUrl } from './util.js';
import { state } from './db.js';
import { tiempoGuardado, gmapsBuscar, gmapsRuta, gmapsLugar, modoViaje } from './geo.js';
import { TIPOS_DIA, TIPOS_VIAJE, TIPOS_RECINTO, ACCESO_ESCENARIO, PAGO_HOTEL, VENDE_MERCH, PASES } from './catalogos.js';
const dur = (a, b) => { const m = (t) => { const x = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return x ? +x[1] * 60 + +x[2] : null; }; const i = m(a), f = m(b); return i === null || f === null ? 0 : (f - i + 1440) % 1440; };
const durOk = (a, b) => { const d = dur(a, b); return d > 0 && d <= 360 ? d : 0; }; // más de 6 h suele ser una hora mal puesta
const tramoT = (a, b) => (a ? `${a}${b ? '–' + b : ''}${durOk(a, b) ? ` · ${durOk(a, b)} min` : ''}` : '');
const minutos = (t) => { const x = /^(\d{1,2}):(\d{2})$/.exec(t || ''); if (!x) return 9999; const m = +x[1] * 60 + +x[2]; return m < 360 ? m + 1440 : m; }; // la madrugada va detrás
// Enlace a Google Maps dentro del PDF (se puede pulsar en el móvil). Guarda el largo del texto para el reparto en columnas.
const enl = (texto, url) => { if (!texto) return ''; const u = safeUrl(url); if (!u) return texto; const r = h`<a class="p-mapa" href="${u}">${texto}</a>`; r.largo = String(texto).length; return r; };
const conMin = (v) => (/^\d+$/.test(String(v || '').trim()) ? `${String(v).trim()} min` : v);
const TEC = (t, m) => { const n = (v) => (v === 'banda' ? 'banda' : v === 'local' ? 'local' : ''); return [n(t) && `Téc. ${n(t)}`, n(m) && `Mesa ${n(m)}`].filter(Boolean).join(' · ') || '—'; };
// Horas clave del día (para el resumen de arriba)
const CLAVE = /llegada|citaci|prueba|soundcheck|puertas|apertura|show|concierto|actuaci|curfew|cierre/i;
const blT = (v) => (v === 'banda' ? 'Banda' : v === 'local' ? 'Local' : '—');

const mayus = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const nombresGrupos = (ev) => state.grupos[ev.grupoId]?.nombre || '';
// En la hoja impresa manda el logo de la banda; si no tiene, el de la oficina
const oficinaDe = (ev) => { const g = state.grupos[ev.grupoId] || {}; return { nombre: g.oficinaNombre || 'Stage Pilot', contacto: g.oficinaContacto || '', logoUrl: imgSrc(g.logo) || imgSrc(g.oficinaLogo) }; };

// Apariencia de la oficina para la hoja impresa: colores de su estética, tipo de títulos, letra, logo, nombre y contacto
export function marcaHoja(ev) {
  const g = state.grupos[ev.grupoId] || {}, of = state.oficinas?.[g.oficinaId] || null;
  return marcaImpresion({ marca: of?.marca || g.oficinaMarca || {}, nombre: of?.nombre || g.oficinaNombre || '', contacto: of?.contacto || g.oficinaContacto || '', logoOf: of?.logoUrl || g.oficinaLogo, logoBanda: g.logo });
}

export { lanzarImpresion };

export function textoHoja(ev) {
  const L = []; const ve = (k) => !ocultoEnHoja(ev, k);
  L.push(`🎵 ${ev.titulo || 'Evento'}`);
  L.push(`📅 ${fmtFecha(ev.fecha, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })} — ${TIPOS_DIA[ev.tipo] || ''}`);
  const gr = nombresGrupos(ev); if (gr) L.push(`👥 ${gr}`);
  if (ve('recinto') && ev.venue?.nombre || ev.venue?.direccion) {
    L.push('', `📍 ${[ev.venue.nombre, ev.venue.direccion, ev.ciudad].filter(Boolean).join(', ')}`);
    if (ev.venue.carga) L.push(`   Carga/descarga: ${ev.venue.carga}`);
    if (ev.venue.descarga) L.push(`   Dirección de descarga: ${ev.venue.descarga}`);
    if (ev.venue.acceso) L.push(`   Acceso a escenario: ${ACCESO_ESCENARIO[ev.venue.acceso] || ev.venue.acceso}`);
    if (ev.venue.parking) L.push(`   Parking: ${ev.venue.parking}`);
    if (ev.venue.wifi) L.push(`   Wifi: ${ev.venue.wifi}`);
  }
  if (ve('horario') && ev.horario?.length) { L.push('', '⏰ HORARIO'); ev.horario.forEach((x) => L.push(`   ${x.hora || '--:--'}  ${x.actividad || ''}${x.fin ? ` → ${x.fin}${durOk(x.hora, x.fin) ? ` (${durOk(x.hora, x.fin)} min)` : ''}` : ''}`)); }
  if (ve('cartel') && ev.cartel?.length) { L.push('', '🎤 CARTEL'); ev.cartel.forEach((c) => L.push(`   ${c.banda || ''}: citación ${c.citacion || '-'} · prueba ${tramoT(c.prueba, c.finPrueba) || '-'} · concierto ${tramoT(c.show, c.finShow) || '-'}`)); if (ev.cartelNotas) L.push(`   ${ev.cartelNotas}`); }
  if (ve('viajes') && ev.viajes?.length) {
    L.push('', '🚐 VIAJES');
    ev.viajes.forEach((v) => L.push(`   ${TIPOS_VIAJE[v.tipo] || v.tipo || ''}: ${v.origen || ''} → ${v.destino || ''} ${v.salida ? '· sale ' + v.salida : ''}${v.llegada ? ' · llega ' + v.llegada : ''}${v.numero ? ' · ' + v.numero : ''}${v.localizador ? ' · loc. ' + v.localizador : ''}`));
  }
  if (ve('hotel') && ev.hotel?.nombre) {
    L.push('', `🏨 ${ev.hotel.nombre}${ev.hotel.direccion ? ', ' + ev.hotel.direccion : ''}`);
    if (ev.hotel.checkin || ev.hotel.checkout) L.push(`   Check-in ${ev.hotel.checkin || '-'} · Check-out ${ev.hotel.checkout || '-'}`);
    if (ev.hotel.localizador) L.push(`   Localizador: ${ev.hotel.localizador}`);
    if (ev.hotel.reserva) L.push(`   A nombre de: ${ev.hotel.reserva}`);
    if (ev.hotel.parking) L.push(`   Parking: ${ev.hotel.parking}`);
  }
  if (ve('entradas') && ev.entradas?.anticipada || ev.entradas?.taquilla) L.push('', `🎟️ Anticipada ${ev.entradas.anticipada || '-'} · Taquilla ${ev.entradas.taquilla || '-'}${ev.entradas.vendidas ? ` · vendidas ${ev.entradas.vendidas}` : ''}`);
  if (ve('hosp') && ev.hosp?.camerino || ev.hosp?.cena || ev.hosp?.bebida) L.push('', `🛋️ ${[ev.hosp.camerino && 'Camerino: ' + ev.hosp.camerino, ev.hosp.cena && 'Cena: ' + ev.hosp.cena, ev.hosp.bebida && 'Bebida: ' + ev.hosp.bebida].filter(Boolean).join(' · ')}`);
  if (ve('show') && ev.show?.duracion) L.push('', `🎸 Set: ${ev.show.duracion}`);
  if (ve('tecnica') && ev.venue?.limiteDb || ev.venue?.corriente) L.push('', `🔌 ${[ev.venue.corriente && 'Corriente: ' + ev.venue.corriente, ev.venue.limiteDb && 'Límite: ' + ev.venue.limiteDb].filter(Boolean).join(' · ')}`);
  if (ve('emergencias') && ev.emergencias?.hospital) L.push('', `🏥 Urgencias: ${ev.emergencias.hospital} · Emergencias 112`);
  if (ve('vehiculos') && ev.vehiculos?.length) L.push('', `🚐 ${ev.vehiculos.map((v) => [v.nombre, v.matricula].filter(Boolean).join(' ')).join(', ')}`);
  if (ve('carga') && ev.material?.length) L.push('', '📦 Carga:', ...ev.material.map((m) => `  · ${m.cantidad > 1 ? m.cantidad + ' × ' : ''}${m.nombre}${m.flightcase ? ' (' + m.flightcase + ')' : ''}`));
  if (ve('catering') && ev.catering) L.push('', `🍽️ ${ev.catering}`);
  if (ve('contactos') && ev.contactos?.length) { L.push('', '📞 CONTACTOS'); ev.contactos.forEach((c) => L.push(`   ${c.nombre || ''}${c.funcion ? ' (' + c.funcion + ')' : ''} ${c.telefono || ''}`)); }
  if (ve('notas') && ev.notas) L.push('', `📝 ${ev.notas}`);
  L.push('', `— ${oficinaDe(ev).nombre}`);
  return L.join('\n');
}

// ---------- Calendario .ics ----------
const icsEsc = (s) => String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
function plegar(linea) { // RFC 5545: líneas de máx. 75 octetos
  const out = []; let s = linea;
  while (s.length > 73) { out.push(s.slice(0, 73)); s = ' ' + s.slice(73); }
  out.push(s); return out.join('\r\n');
}
export function icsEvento(ev) { return icsVarios([ev]); }
function veventoDe(ev) {
  const f = (ev.fecha || '').replace(/-/g, '');
  const sig = new Date(ev.fecha + 'T12:00:00'); sig.setDate(sig.getDate() + 1);
  const f2 = `${sig.getFullYear()}${String(sig.getMonth() + 1).padStart(2, '0')}${String(sig.getDate()).padStart(2, '0')}`;
  const ahora = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d+Z$/, 'Z');
  const lugar = [ev.venue?.nombre, ev.venue?.direccion, ev.ciudad].filter(Boolean).join(', ');
  return [
    'BEGIN:VEVENT', `UID:${ev.id}@stage-pilot`, `DTSTAMP:${ahora}`,
    `DTSTART;VALUE=DATE:${f}`, `DTEND;VALUE=DATE:${f2}`,
    plegar(`SUMMARY:${icsEsc((ev.titulo || 'Evento') + (nombresGrupos(ev) ? ' — ' + nombresGrupos(ev) : ''))}`),
    plegar(`LOCATION:${icsEsc(lugar)}`),
    plegar(`DESCRIPTION:${icsEsc(textoHoja(ev))}`),
    `STATUS:${ev.estado === 'cancelado' ? 'CANCELLED' : ev.estado === 'provisional' ? 'TENTATIVE' : 'CONFIRMED'}`,
    'END:VEVENT'
  ].join('\r\n');
}
export function icsVarios(evs) {
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Stage Pilot//Hojas de ruta//ES', 'CALSCALE:GREGORIAN', 'METHOD:PUBLISH', 'X-WR-CALNAME:Stage Pilot',
    ...evs.map(veventoDe), 'END:VCALENDAR'].join('\r\n');
}

// ---------- Impresión / PDF ----------
// Apartados de la hoja impresa, en su orden de serie. Los vacíos no salen nunca; los marcados como ocultos tampoco.
export const APARTADOS_HOJA = { tiempo: 'Tiempo previsto', resumen: 'Horas clave', recinto: 'Recinto', tecnica: 'Técnica del recinto', promotor: 'Promotor',
  horario: 'Horario', show: 'Show', cartel: 'Cartel', party: 'Tour party', viajes: 'Viajes', hotel: 'Hotel', vehiculos: 'Vehículos', carga: 'Lista de carga',
  entradas: 'Entradas y acreditaciones', hosp: 'Hospitality', merch: 'Merchandising', catering: 'Catering / dietas', backline: 'Backline',
  invitados: 'Lista de invitados', contactos: 'Contactos', lugares: 'Lugares cercanos', prensa: 'Prensa y promoción', emergencias: 'Seguridad y emergencias', notas: 'Notas' };
const PEQUENOS = new Set(['vehiculos', 'carga', 'entradas', 'hosp', 'merch', 'catering', 'backline']);
export function ordenHoja(ev) {
  const base = Object.keys(APARTADOS_HOJA);
  const elegido = (Array.isArray(ev.hojaOrden) ? ev.hojaOrden : []).filter((k, i, a) => APARTADOS_HOJA[k] && a.indexOf(k) === i);
  for (const k of base) if (!elegido.includes(k)) { const prev = base[base.indexOf(k) - 1]; const i = prev ? elegido.indexOf(prev) : -1; elegido.splice(i + 1, 0, k); }
  return elegido;
}
// Qué apartados tienen datos ahora mismo (para el editor de orden)
export const apartadosConDatos = (ev) => { const ap = htmlHoja(ev, true); return new Set(Object.keys(ap).filter((k) => ap[k])); };
export const ocultoEnHoja = (ev, k) => Array.isArray(ev.hojaOcultos) && ev.hojaOcultos.includes(k);
// Los apartados pequeños seguidos van a dos columnas
function pintarApartados(ev, ap) {
  const out = []; let grupo = [];
  const cerrar = () => { if (grupo.length) out.push(grupo.length > 1 ? h`<div class="p-cols">${grupo}</div>` : grupo[0]); grupo = []; };
  for (const k of ordenHoja(ev)) {
    if (ocultoEnHoja(ev, k) || !ap[k]) continue;
    if (PEQUENOS.has(k)) grupo.push(ap[k]); else { cerrar(); out.push(ap[k]); }
  }
  cerrar();
  return out;
}

function htmlHoja(ev, soloApartados = false) {
  const sec = (t, cont) => cont ? h`<section><h2>${t}</h2>${cont}</section>` : '';
  const tabla = (filas) => { const f = filas.filter(Boolean); return f.length ? h`<table>${f}</table>` : ''; };
  const fila = (a, b) => b ? h`<tr><th>${a}</th><td>${b}</td></tr>` : '';
  // Datos a todo el ancho en dos columnas (sin huecos en blanco)
  const kv = (pares) => { const f = pares.filter(([, v]) => v); return f.length ? h`<dl class="p-kv">${f.map(([k, v]) => h`<div class="${(v.largo ?? String(v).length) > 48 ? 'ancho' : ''}"><dt>${k}</dt><dd>${v}</dd></div>`)}</dl>` : ''; };
  const resumen = (ev.horario || []).filter((x) => x.hora && CLAVE.test(x.actividad || '')).slice(0, 6);
  const cartel = [...(ev.cartel || [])].sort((a, b) => minutos(a.show) - minutos(b.show));
  const mh = marcaHoja(ev);
  const v0 = ev.venue || {}, ho = ev.hotel || {};
  const dirVenue = [v0.nombre, v0.direccion, ev.ciudad].filter(Boolean).join(', ');
  const dirHotel = [ho.nombre, ho.direccion].filter(Boolean).join(', ');
  const rutaHotel = ho.nombre && dirVenue ? enl('Hotel → recinto', gmapsRuta(dirHotel, dirVenue)) : '';
  const dia = new Date(ev.fecha + 'T12:00:00');
  const t = tiempoGuardado(ev), r0 = (x) => Math.round(+x);
  const apartados = {
    tiempo: t ? h`<div class="p2-tiempo"><strong>${t.icono} ${t.texto}${t.sitio ? ` en ${t.sitio}` : ''}</strong> · ${r0(t.min)}° / ${r0(t.max)}°${t.lluvia != null ? ` · lluvia ${t.lluvia} %` : ''}${t.viento != null ? ` · viento ${r0(t.viento)} km/h` : ''}${t.hHora ? ` · a las ${t.hHora}: ${r0(t.hTemp)}°` : ''}${t.pone ? ` · puesta de sol ${t.pone}` : ''}</div>` : '',
    resumen: resumen.length ? h`<div class="p-resumen">${resumen.map((x) => h`<div><strong>${x.hora}</strong><span>${x.actividad}</span></div>`)}</div>` : '',
    recinto: sec('Recinto', kv([['Nombre', ev.venue?.nombre], ['Dirección', v0.direccion ? enl(v0.direccion, gmapsBuscar(dirVenue)) : dirVenue ? enl('Ver en Google Maps', gmapsBuscar(dirVenue)) : ''], ['Descarga', enl(v0.descarga, gmapsBuscar([v0.descarga, ev.ciudad].filter(Boolean).join(', ')))], ['Ruta', rutaHotel], ['Tipo', ev.venue?.tipo ? TIPOS_RECINTO[ev.venue.tipo] : ''], ['Acceso escenario', ev.venue?.acceso ? ACCESO_ESCENARIO[ev.venue.acceso] : ''], ['Personal de carga', ev.venue?.personalCarga],
      ['Escenario', [ev.venue?.cubierto === 'si' ? 'Cubierto' : ev.venue?.cubierto === 'no' ? 'Descubierto' : '', ev.venue?.boca && `Boca ${ev.venue.boca} m`, ev.venue?.fondo && `Fondo ${ev.venue.fondo} m`, ev.venue?.altura && `Altura ${ev.venue.altura} m`, ev.venue?.clearance && `Clearance ${ev.venue.clearance} m`].filter(Boolean).join(' · ')],
      ['Telón', ev.venue?.telon], ['Control de accesos', ev.venue?.controlAccesos], ['Aforo', ev.venue?.aforo], ['Carga', ev.venue?.carga], ['Parking', ev.venue?.parking], ['Wifi', ev.venue?.wifi], ['Contacto', ev.venue?.contacto]])),
    tecnica: sec('Técnica del recinto', kv([['Corriente', ev.venue?.corriente], ['Límite de sonido', ev.venue?.limiteDb], ['Posición FOH', ev.venue?.foh], ['Mesa de sonido', ev.venue?.mesaSonido], ['Mesa de luces', ev.venue?.mesaLuces], ['Sonido', ev.venue?.sonido], ['Luces y vídeo', ev.venue?.luces], ['Efectos', ev.venue?.efectos], ['Seguridad', ev.venue?.seguridad], ...(ev.tecnicaExtra || []).map((x) => [x.nombre || 'Otro', x.valor]), ['Ficha técnica', ev.venue?.fichaTecnica], ['Contra rider', ev.contraRider?.nombre ? `${ev.contraRider.nombre} (PDF adjunto en la hoja de ruta de la app)` : '']])),
    promotor: sec('Promotor', kv([['Nombre', ev.promotor?.nombre], ['Teléfono', ev.promotor?.telefono], ['Email', ev.promotor?.email]])),
    horario: ev.horario?.length ? sec('Horario', h`<table class="p-horario">${ev.horario.map((x) => h`<tr><th>${x.hora}</th><td>${x.actividad}${x.fin ? ` → ${x.fin}${dur(x.hora, x.fin) ? ` (${dur(x.hora, x.fin)} min)` : ''}` : ''}</td></tr>`)}</table>`) : '',
    show: ev.show?.duracion || ev.show?.bases || ev.show?.setlist ? sec('Show', h`${tabla([fila('Duración del set', conMin(ev.show.duracion)), fila('Intro / bases', ev.show.bases)])}${ev.show.setlist ? h`<ol class="p-setlist">${ev.show.setlist.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => h`<li>${x}</li>`)}</ol>` : ''}`) : '',
    cartel: cartel.length ? sec('Cartel', h`<table class="p-grid p-cartel"><thead><tr><th>Banda</th><th>Citación</th><th>Prueba</th><th>Concierto</th></tr></thead>
      <tbody>${cartel.map((c) => h`<tr><td><strong>${c.banda}</strong></td><td>${c.citacion || '—'}</td><td>${tramoT(c.prueba, c.finPrueba) || '—'}</td><td><strong>${tramoT(c.show, c.finShow) || '—'}</strong></td></tr>`)}</tbody></table>
      <h3 class="p-sub">Quién lleva cada mesa</h3>
      <table class="p-grid p-cartel"><thead><tr><th>Banda</th><th>P.A.</th><th>Monitores</th><th>Luces</th><th>Backline</th><th>Tarimas</th></tr></thead>
      <tbody>${cartel.map((c) => h`<tr><td><strong>${c.banda}</strong></td><td>${TEC(c.paTec, c.paMesa)}</td><td>${TEC(c.monTec, c.monMesa)}</td><td>${TEC(c.lucTec, c.lucMesa)}</td><td>${c.backline || '—'}</td><td>${c.tarimas || '—'}</td></tr>`)}</tbody></table>
      ${ev.cartelNotas ? h`<p class="p-nota">${ev.cartelNotas}</p>` : ''}`) : '',
    viajes: ev.viajes?.length ? sec('Viajes', h`<table class="p-grid"><tr><th>Tipo</th><th>Trayecto</th><th>Salida</th><th>Llegada</th><th>Nº / Loc.</th></tr>
      ${ev.viajes.map((v) => h`<tr><td>${TIPOS_VIAJE[v.tipo] || v.tipo}</td><td>${v.origen && v.destino ? enl(`${v.origen} → ${v.destino}`, gmapsRuta(v.origen, v.destino, [], modoViaje(v.tipo))) : h`${v.origen} → ${v.destino}`}${v.notas ? h`<br><small>${v.notas}</small>` : ''}</td><td>${v.fecha ? fmtFecha(v.fecha, { day: 'numeric', month: 'short' }) + ' ' : ''}${v.salida}</td><td>${v.llegada}</td><td>${[v.numero, v.localizador].filter(Boolean).join(' / ')}</td></tr>`)}</table>`) : '',
    hotel: ev.hotel?.nombre ? sec('Hotel', h`${tabla([fila('Hotel', ev.hotel.nombre), fila('Dirección', enl(ev.hotel.direccion || 'Ver en Google Maps', gmapsBuscar(dirHotel))), fila('Ruta', rutaHotel), fila('Teléfono', ev.hotel.telefono), fila('Check-in', ev.hotel.checkin), fila('Check-out', ev.hotel.checkout), fila('Reserva', ev.hotel.reserva), fila('Precio', [ev.hotel.precio, ev.hotel.pago ? PAGO_HOTEL[ev.hotel.pago] : ''].filter(Boolean).join(' · ')), fila('Recepción', ev.hotel.recepcion), fila('Desayuno', ev.hotel.desayuno === 'incluido' ? 'Incluido' : ev.hotel.desayuno === 'no' ? 'No incluido' : ''), fila('Parking', ev.hotel.parking), fila('Trayecto', ev.hotel.trayecto), fila('Localizador', ev.hotel.localizador)])}
      ${ev.habitaciones?.length ? h`<table class="p-grid"><tr><th>Habitación</th><th>Ocupantes</th></tr>${ev.habitaciones.map((r) => h`<tr><td>${r.tipo}</td><td>${r.nombre}</td></tr>`)}</table>` : ''}`) : '',
    vehiculos: sec('Vehículos', ev.vehiculos?.length ? h`${ev.vehiculos.map((v) => h`<p>${[v.nombre, v.matricula, v.plazas ? v.plazas + ' plazas' : ''].filter(Boolean).join(' · ')}</p>`)}` : ''),
    carga: sec('Lista de carga', ev.material?.length ? h`<ul>${ev.material.map((m) => h`<li>☐ ${m.cantidad > 1 ? m.cantidad + ' × ' : ''}${m.nombre}${m.flightcase ? ' — ' + m.flightcase : ''}</li>`)}</ul>` : ''),
    entradas: sec('Entradas y acreditaciones', Object.values(ev.entradas || {}).some(Boolean) ? tabla([fila('Anticipada', ev.entradas.anticipada), fila('Taquilla', ev.entradas.taquilla), fila('Puntos de venta', ev.entradas.puntosVenta), fila('Reporte de venta', ev.entradas.vendidas ? `${ev.entradas.vendidas}${ev.entradas.fechaReporte ? ' (' + fmtFecha(ev.entradas.fechaReporte, { day: 'numeric', month: 'short' }) + ')' : ''}` : ''), fila('Invitaciones', ev.entradas.invitaciones), fila('Acreditaciones', ev.entradas.acreditaciones)]) : ''),
    hosp: sec('Hospitality', Object.values(ev.hosp || {}).some(Boolean) ? tabla([fila('Camerino', ev.hosp.camerino), fila('Cena', ev.hosp.cena), fila('Bebida', ev.hosp.bebida), fila('Duchas y toallas', ev.hosp.duchas), fila('Dietas / buyout', ev.hosp.buyout), fila('Otros', ev.hosp.otros)]) : ''),
    merch: sec('Merchandising', ev.merch || Object.values(ev.merchDet || {}).some(Boolean) ? h`${ev.merch ? h`<p>${ev.merch}</p>` : ''}${tabla([fila('Vende', ev.merchDet?.vende ? VENDE_MERCH[ev.merchDet.vende] : ''), fila('Comisión de la sala', ev.merchDet?.comision), fila('Puesto', ev.merchDet?.puesto)])}` : ''),
    catering: sec('Catering / dietas', ev.catering ? h`<p>${ev.catering}</p>` : ''),
    backline: sec('Backline', ev.backline ? h`<p>${ev.backline}</p>` : ''),
    party: ev.party?.length ? sec(`Tour party (${ev.party.length})`, h`<table class="p-grid"><tr><th>Nombre</th><th>Función</th><th>Teléfono</th><th>Dieta / alergias</th></tr>${ev.party.map((p) => h`<tr><td><strong>${p.nombre}</strong></td><td>${p.funcion || ''}</td><td>${p.telefono || ''}</td><td>${p.dieta || ''}</td></tr>`)}</table>`) : '',
    invitados: ev.invitados?.length ? sec('Lista de invitados', h`<table class="p-grid"><tr><th>Nombre</th><th>Plazas</th><th>Pase</th><th>Lo pide</th></tr>${ev.invitados.map((i) => h`<tr><td>${i.nombre}</td><td>${i.plazas}</td><td>${PASES[i.pase] || ''}</td><td>${i.pide || ''}</td></tr>`)}</table>`) : '',
    contactos: ev.contactos?.length ? sec('Contactos', h`<table class="p-grid">${ev.contactos.map((c) => h`<tr><td>${c.nombre}</td><td>${c.funcion}</td><td>${c.telefono}</td><td>${c.email}</td></tr>`)}</table>`) : '',
    lugares: ev.lugares?.length ? sec('Lugares cercanos', h`<table class="p-grid">${ev.lugares.map((l) => h`<tr><td>${l.nombre}</td><td>${l.categoria}</td><td>${enl(l.direccion || 'Ver en Google Maps', gmapsLugar(l))}</td></tr>`)}</table>`) : '',
    prensa: ev.prensa ? sec('Prensa y promoción', h`<p class="pre">${ev.prensa}</p>`) : '',
    emergencias: Object.values(ev.emergencias || {}).some(Boolean) ? sec('Seguridad y emergencias', tabla([fila('Emergencias', '112'), fila('Hospital / urgencias', enl(ev.emergencias.hospital, gmapsBuscar([ev.emergencias.hospital, ev.ciudad].filter(Boolean).join(', ')))), fila('Responsable de seguridad', ev.emergencias.responsable), fila('Evacuación', ev.emergencias.notas)])) : '',
    notas: ev.notas ? sec('Notas', h`<p class="pre">${ev.notas}</p>`) : '',
  };  if (soloApartados) return apartados;

  return h`<div class="p-hoja p2 p2t-${mh.imp} ${mh.m.titulos === 'sobria' ? 'p2-sobria' : ''}" style="${mh.estilo}">
    ${cabeceraImpresa(mh, 'Hoja de ruta')}
    <section class="p2-ev">
      <div class="p2-ev-txt">
        <div class="p2-eyebrow">${TIPOS_DIA[ev.tipo] || 'Hoja de ruta'}${ev.estado && ev.estado !== 'confirmado' ? ' · ' + ev.estado : ''}</div>
        <h1>${ev.titulo || ''}</h1>
        <div class="p2-fecha">${mayus(fmtFecha(ev.fecha, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }))}${ev.ciudad ? ' · ' + ev.ciudad : ''}</div>
        <div class="p2-banda">${mh.logoBanda ? h`<img src="${mh.logoBanda}" alt="">` : ''}<span>${nombresGrupos(ev)}</span></div>
      </div>
      ${isNaN(dia) ? '' : h`<div class="p2-dia"><span>${dia.toLocaleDateString('es-ES', { weekday: 'short' }).replace('.', '')}</span><strong>${dia.getDate()}</strong><span>${dia.toLocaleDateString('es-ES', { month: 'short' }).replace('.', '')}</span></div>`}
    </section>
    ${pintarApartados(ev, apartados)}
    ${pieImpreso(mh)}
  </div>`;
}

export function imprimir(ev) {
  setHTML($('#print'), h`${estiloPie(nombresGrupos(ev), marcaHoja(ev).nombre)}${htmlHoja(ev)}`);
  lanzarImpresion(nombrePdfDia(ev.fecha, 'HDR', nombresGrupos(ev), ev.ciudad || ev.venue?.nombre || ev.titulo));
}

// Tour book: varias hojas de ruta en un solo documento (una por página)
export function imprimirVarias(evs, titulo) {
  // Pie: la banda (si todas son de la misma) y la oficina
  const bandas = [...new Set(evs.map(nombresGrupos).filter(Boolean))];
  setHTML($('#print'), h`${evs[0] ? estiloPie(bandas.length === 1 ? bandas[0] : '', marcaHoja(evs[0]).nombre) : ''}${titulo ? h`<div class="p-portada" style="${evs[0] ? marcaHoja(evs[0]).estilo : ''}"><div class="p-mt">${SIMBOLO}</div><h1>${titulo}</h1><p>${evs.length} fecha(s) · ${fmtFecha(evs[0]?.fecha)} – ${fmtFecha(evs.at(-1)?.fecha)}</p><ol>${evs.map((e) => h`<li>${fmtFecha(e.fecha, { day: 'numeric', month: 'short' })} · ${e.ciudad || ''} · ${e.venue?.nombre || e.titulo}</li>`)}</ol></div>` : ''}${evs.map((e) => htmlHoja(e))}`);
  lanzarImpresion(nombrePdfFechas(evs.map((e) => e.fecha), 'Tour book', evs[0] ? nombresGrupos(evs[0]) : ''));
}
