// Hojas de ruta: listado, ficha y edición
import { h, setHTML, $, $$, toast, confirmar, modal, ir, tintaSobre, fmtFecha, fmtMes, diaSemana, diaNum, mesCorto, estadoTemporal, normaliza, safeUrl, telHref, compartirTexto, compartirArchivo, fmtEuro, store, todayISO } from '../util.js';
import { ico } from '../iconos.js';
import { state, esStaff, oficinaActiva, puedeEditar, permisoBanda, gestiona, editaOf, enVistaLector, gruposVisibles, eventosVisibles, guardarEvento, actualizarEvento, borrarEvento, leerFinanzas, leerCompartido, CAMPOS_COMPARTIBLES, verOfS, editaOfS, rolOficina, veEconomia, veApart } from '../db.js';
import { liquidar } from '../liquidacion.js';
import { pintarPreproduccion } from './preproduccion.js';
import { pintarBloqueForm } from './formulario.js';
import { leerRiders } from './riders.js';
import { panelHTML as panelAuto, activarPanel as activarPanelAuto } from '../autorrelleno.js';
import { TIPOS_DIA, ESTADOS, TIPOS_VIAJE, PLANTILLA_HORARIO, TIPOS_RECINTO, ACCESO_ESCENARIO, PAGO_HOTEL, VENDE_MERCH, PASES, TIPOS_HAB } from '../catalogos.js';
import { bloqueVentas, montarVentas } from './merch.js';
import { campo, lista as listaEd, activarListas, leerFormulario, añadirFilas, leerMarcas, campoMarcas } from '../form.js';
import { gmapsBuscar, gmapsEmbed, gmapsRuta, gmapsLugar, modoViaje, geocodificar, tiempoHoja, recordarTiempo } from '../geo.js';
import { textoHoja, icsEvento, imprimir, APARTADOS_HOJA, ordenHoja, apartadosConDatos } from '../export.js';
import { CAT_DIR_UNO } from '../catalogos.js';
import { estiloInline, imgSrc, cabeceraOficina } from '../marca.js';
import * as Rec from './recursos.js';
import { MAX_CR, esPdf, subirContraRider, borrarContraRider, copiarContraRider, bytesContraRider, nombreArchivoCR } from '../contrarider.js';
import { candidatosTP, personasTP, pdfTourParty, nombrePdf, opcionesPdf, leerOpciones, enviarPdfTP } from '../tourparty.js';

const filtros = store.get('filtrosEventos', { grupo: '', estado: '', tipo: '', texto: '', pasados: false, vista: 'lista' });
let mesCal = todayISO().slice(0, 7);
const colorGrupo = (ev) => state.grupos[ev.grupoId]?.color || 'var(--acento)';
const nombresGrupos = (ev) => [state.grupos[ev.grupoId]?.nombre].filter(Boolean);
const puedeCrear = () => gruposVisibles().some(puedeEditar);
const verFin = (ev) => verOfS(ev.oficinaId, 'finanzas') && rolOficina(ev.oficinaId) !== 'consulta';

// =================== LISTADO ===================
// Pantalla de entrada (v3.51): el integrante que toca una de sus bandas ve sus hojas ya filtradas
export function filtrarBanda(gid) { filtros.grupo = gid || ''; store.set('filtrosEventos', filtros); }

export function lista(_, __, main) {
  const grupos = gruposVisibles();
  if (filtros.grupo && !state.grupos[filtros.grupo]) filtros.grupo = '';
  const hoy = todayISO();
  const t = normaliza(filtros.texto);
  const evs = eventosVisibles().filter((e) =>
    (filtros.pasados || (e.fecha || '') >= hoy) &&
    (!filtros.grupo || e.grupoId === filtros.grupo) &&
    (!filtros.estado || e.estado === filtros.estado) &&
    (!filtros.tipo || e.tipo === filtros.tipo) &&
    (!t || normaliza([e.titulo, e.ciudad, e.venue?.nombre, ...nombresGrupos(e)].join(' ')).includes(t)));
  if (filtros.pasados) evs.reverse(); // con pasados: lo más reciente arriba

  const porMes = [];
  evs.forEach((e) => {
    const m = (e.fecha || '').slice(0, 7);
    if (!porMes.length || porMes.at(-1).m !== m) porMes.push({ m, fecha: e.fecha, items: [] });
    porMes.at(-1).items.push(e);
  });

  const deHoy = eventosVisibles().filter((e) => e.fecha === hoy && e.estado !== 'cancelado');
  setHTML(main, h`<div class="pagina">
    ${esStaff() && !enVistaLector() ? cabeceraOficina(oficinaActiva()) : ''}
    <div class="titulo-fila"><h1 class="titulo">Hojas de ruta</h1>
      <div class="fila-btn sin-margen"><div class="segmentado" id="f-vista"><button type="button" data-v="lista" class="${filtros.vista !== 'cal' ? 'on' : ''}">Lista</button><button type="button" data-v="cal" class="${filtros.vista === 'cal' ? 'on' : ''}">Calendario</button></div>
      ${puedeCrear() ? h`<a class="btn primary" href="#/evento/nuevo">${ico('mas1')}<span>Nuevo</span></a>` : ''}</div></div>
    ${deHoy.map(bannerHoy)}
    <div class="filtros">
      <label class="buscador">${ico('buscar')}<input id="f-texto" type="search" placeholder="Buscar ciudad, recinto, banda…" value="${filtros.texto}"></label>
      ${grupos.length > 1 ? h`<select id="f-grupo"><option value="">Todas las bandas</option>${grupos.map((g) => h`<option value="${g.id}" ${filtros.grupo === g.id ? 'selected' : ''}>${g.nombre}</option>`)}</select>` : ''}
      <select id="f-tipo"><option value="">Todos los tipos</option>${Object.entries(TIPOS_DIA).map(([k, v]) => h`<option value="${k}" ${filtros.tipo === k ? 'selected' : ''}>${v}</option>`)}</select>
      <select id="f-estado"><option value="">Todos los estados</option>${Object.entries(ESTADOS).map(([k, v]) => h`<option value="${k}" ${filtros.estado === k ? 'selected' : ''}>${v}</option>`)}</select>
      <label class="chk"><input type="checkbox" id="f-pasados" ${filtros.pasados ? 'checked' : ''}> Ver pasados</label>
    </div>
    ${!state.listo ? h`<div class="vacio">Cargando…</div>` :
      !evs.length ? h`<div class="vacio">${ico('eventos', 'xl')}<p>No hay hojas de ruta${filtros.pasados ? '' : ' próximas'}.</p>${puedeCrear() ? h`<a class="btn primary" href="#/evento/nuevo">Crear la primera</a>` : !enVistaLector() && state.oficinas[state.vista] && editaOf(state.vista) ? h`<a class="btn primary" href="#/grupo/nuevo">Crea primero una banda</a>` : state.esSuper && !Object.keys(state.oficinas).length ? h`<a class="btn primary" href="#/oficina">Crea tu primera oficina</a>` : ''}</div>` :
      filtros.vista === 'cal' ? calendario(eventosVisibles().filter((e) => (!filtros.grupo || e.grupoId === filtros.grupo) && (!filtros.estado || e.estado === filtros.estado) && (!filtros.tipo || e.tipo === filtros.tipo) && (!t || normaliza([e.titulo, e.ciudad, e.venue?.nombre, ...nombresGrupos(e)].join(' ')).includes(t)))) :
      porMes.map((g) => h`<section class="mes"><h2 class="mes-tit">${fmtMes(g.fecha)}</h2>
        <div class="tarjetas">${g.items.map(tarjeta)}</div></section>`)}
  </div>`);
  $('#f-vista').onclick = (e) => { const b = e.target.closest('[data-v]'); if (b) { filtros.vista = b.dataset.v; guardar(); } };
  $('#cal-nav')?.addEventListener('click', (e) => { const b = e.target.closest('[data-mes]'); if (b) { mesCal = desplazarMes(mesCal, +b.dataset.mes); lista(_, __, main); } });

  const guardar = () => { store.set('filtrosEventos', filtros); lista(_, __, main); };
  $('#f-texto').addEventListener('input', (e) => { filtros.texto = e.target.value; clearTimeout(lista._t); lista._t = setTimeout(() => { guardar(); const i = $('#f-texto'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300); });
  if ($('#f-grupo')) $('#f-grupo').onchange = (e) => { filtros.grupo = e.target.value; guardar(); };
  $('#f-tipo').onchange = (e) => { filtros.tipo = e.target.value; guardar(); };
  $('#f-estado').onchange = (e) => { filtros.estado = e.target.value; guardar(); };
  $('#f-pasados').onchange = (e) => { filtros.pasados = e.target.checked; guardar(); };
}

function tarjeta(e) {
  const temp = estadoTemporal(e.fecha);
  const show = (e.horario || []).find((x) => /show|concierto|actuaci/i.test(x.actividad || ''));
  return h`<a class="tarjeta t-${temp} e-${e.estado || 'confirmado'}" href="#/evento/${e.id}" style="--gc:${colorGrupo(e)}">
    <div class="fecha-bloque"><small>${diaSemana(e.fecha)}</small><strong>${diaNum(e.fecha)}</strong><small>${mesCorto(e.fecha)}</small></div>
    <div class="t-cuerpo">
      <div class="t-top"><span class="badge">${TIPOS_DIA[e.tipo] || 'Evento'}</span>
        ${e.estado && e.estado !== 'confirmado' ? h`<span class="badge b-${e.estado}">${ESTADOS[e.estado]}</span>` : ''}
        ${temp === 'hoy' ? h`<span class="badge b-hoy">HOY</span>` : ''}
        ${novedad(e) ? h`<span class="badge b-nuevo">${novedad(e)}</span>` : ''}
        ${gestiona(e) && e.avance?.total && temp !== 'pasado' ? h`<span class="badge ${e.avance.hechos === e.avance.total ? 'b-confirmado' : 'b-provisional'}" title="Preproducción">Preprod. ${e.avance.hechos}/${e.avance.total}</span>` : ''}</div>
      <h3>${e.titulo || 'Sin título'}</h3>
      <p>${[e.venue?.nombre, e.ciudad].filter(Boolean).join(', ')}</p>
      <p class="t-grupos">${nombresGrupos(e).map((n) => h`<span class="cinta" style="--gc:${colorGrupo(e)};--gt:${tintaSobre(colorGrupo(e))}">${n}</span>`)}${show?.hora ? h`<span class="t-hora">Show a las ${show.hora}</span>` : ''}</p>
    </div>
  </a>`;
}

// =================== FICHA ===================
export async function detalle(id, _p, main = $('#vista')) {
  const ev = state.eventos.find((e) => e.id === id);
  if (!ev) {
    setHTML(main, h`<div class="vacio">${state.listo ? 'Esta hoja de ruta no existe o no tienes acceso.' : 'Cargando…'}<br><a href="#/eventos">Volver</a></div>`);
    return;
  }
  const v = ev.venue || {}, p = ev.promotor || {}, ho = ev.hotel || {};
  const dirVenue = [v.nombre, v.direccion, ev.ciudad].filter(Boolean).join(', ');
  const dirHotel = [ho.nombre, ho.direccion].filter(Boolean).join(', ');
  const tel = (t) => t ? h`<a href="${telHref(t)}" class="link-ico">${ico('tel')}${t}</a>` : '';
  const mail = (m) => m ? h`<a href="mailto:${m}" class="link-ico">${ico('mail')}${m}</a>` : '';
  const dato = (k, val) => val ? h`<div class="dato"><span>${k}</span><div>${val}</div></div>` : '';
  const cambiada = novedad(ev);
  marcarVisto(ev);
  const dias = Math.round((new Date(ev.fecha + 'T12:00:00') - new Date(todayISO() + 'T12:00:00')) / 864e5);

  const gB = state.grupos[ev.grupoId] || {};
  setHTML(main, h`<div class="pagina ficha" style="--gc:${colorGrupo(ev)};${gB.marca?.estetica ? estiloInline(gB.marca) : ''}">
    <a href="#/eventos" class="volver">${ico('atras')} Hojas de ruta</a>
    ${imgSrc(gB.logo) ? h`<a class="banda-firma" href="#/grupo/${gB.id}"><img src="${imgSrc(gB.logo)}" alt=""><span>${gB.nombre}</span></a>` : ''}
    <header class="ficha-cab">
      <div class="fecha-bloque grande"><small>${diaSemana(ev.fecha)}</small><strong>${diaNum(ev.fecha)}</strong><small>${mesCorto(ev.fecha)}</small></div>
      <div>
        <div class="t-top"><span class="badge">${TIPOS_DIA[ev.tipo] || 'Evento'}</span><span class="badge b-${ev.estado || 'confirmado'}">${ESTADOS[ev.estado || 'confirmado']}</span></div>
        <h1>${ev.titulo || 'Sin título'}</h1>
        <p class="sub">${fmtFecha(ev.fecha, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}${ev.ciudad ? ', ' + ev.ciudad : ''}</p>
        <p class="grupos-chips">${state.grupos[ev.grupoId] ? h`<a href="#/grupo/${ev.grupoId}" class="chip" style="--gc:${colorGrupo(ev)};--gt:${tintaSobre(colorGrupo(ev))}">${state.grupos[ev.grupoId].nombre}</a>` : ''}</p>
      </div>
    </header>

    ${cambiada ? h`<div class="aviso-cambio">🔔 ${cambiada === 'Nueva' ? 'Hoja de ruta nueva' : 'Esta hoja de ruta ha cambiado desde tu última visita'} · ${ev.updatedBy || ''}${ev.updatedAt?.toDate ? ', ' + ev.updatedAt.toDate().toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : ''}</div>` : ''}
    ${(v.lat || ev.ciudad || v.direccion) && dias >= 0 ? (dias <= 15 ? h`<div class="tiempo" id="tiempo"><span class="t-icono">🌡️</span><div><span>Consultando el tiempo…</span></div></div>`
      : h`<div class="tiempo tiempo-lejos" id="tiempo"><span class="t-icono">🗓️</span><div><span><strong>Tiempo${ev.ciudad ? ` en ${ev.ciudad}` : ''}</strong></span><small>La previsión aparece 16 días antes del concierto (faltan ${dias}).</small></div></div>`) : ''}
    <div class="acciones">
      ${puedeEditar(ev) ? h`<a class="btn primary" href="#/evento/${ev.id}/editar">${ico('editar')}<span>Editar</span></a>` : ''}
      <button class="btn" data-acc="compartir" type="button">${ico('compartir')}<span>Compartir</span></button>
      <button class="btn" data-acc="imprimir" type="button">${ico('imprimir')}<span>PDF / Imprimir</span></button>
      <button class="btn" data-acc="ics" type="button">${ico('calendario')}<span>Calendario</span></button>
      <a class="btn" href="#/lugares?ev=${ev.id}">${ico('lugares')}<span>Cerca</span></a>
      ${puedeEditar(ev) ? h`<button class="btn" data-acc="duplicar" type="button">${ico('copiar')}<span>Duplicar</span></button>
        <button class="btn danger" data-acc="borrar" type="button">${ico('borrar')}<span>Borrar</span></button>` : ''}
    </div>

    ${gestiona(ev) ? h`<div class="pestanas" role="tablist" aria-label="Secciones del evento">
      <button type="button" role="tab" data-tab="pre" id="t-pre">✅ Preproducción${ev.avance?.total ? h` <small>${ev.avance.hechos}/${ev.avance.total}</small>` : ''}</button>
      <button type="button" role="tab" data-tab="hoja" id="t-hoja">📄 Hoja de ruta</button></div>
      <section class="caja privado preproduccion" id="preproduccion" role="tabpanel" aria-labelledby="t-pre" hidden><div id="pre-form"></div><div id="pre-lista"><p class="muted">Cargando…</p></div></section>` : ''}
    <div class="rejilla" id="panel-hoja" role="tabpanel" aria-labelledby="t-hoja">
      ${ev.viajes?.length ? h`<section class="caja ancha" id="viajes-hoja"><h2>Viajes</h2>
        <div class="viajes">${ev.viajes.map((x) => h`<div class="viaje">
          <div class="v-tipo">${ico('viajes')}<strong>${TIPOS_VIAJE[x.tipo] || x.tipo}</strong>${x.fecha ? h`<small>${fmtFecha(x.fecha, { day: 'numeric', month: 'short' })}</small>` : ''}</div>
          <div class="v-ruta"><div><time>${x.salida || ''}</time><span>${x.origen}</span></div><div class="v-flecha">→</div><div><time>${x.llegada || ''}</time><span>${x.destino}</span></div></div>
          <div class="v-meta">${[x.numero && 'Nº ' + x.numero, x.localizador && 'Loc. ' + x.localizador, x.km && x.km + ' km', x.duracion].filter(Boolean).join(', ')}</div>
          ${x.pasajeros ? h`<div class="v-meta">👥 ${x.pasajeros}</div>` : ''}${x.notas ? h`<div class="v-meta">${x.notas}</div>` : ''}
          ${x.origen && x.destino ? h`<a class="btn sm" target="_blank" rel="noopener" href="${gmapsRuta(x.origen, x.destino, [], modoViaje(x.tipo))}">${ico('mapa')} Ruta</a>` : ''}
        </div>`)}</div></section>` : ''}
      ${ev.horario?.length ? h`<section class="caja c-horario"><h2>Horario</h2>
        <ol class="horario">${ev.horario.map((x) => h`<li class="${/show|concierto/i.test(x.actividad || '') ? 'destacado' : ''}"><time>${x.hora || '—'}</time><span>${x.actividad}${x.fin ? h` <small class="h-fin">→ ${x.fin}${duracionMin(x.hora, x.fin) ? ` (${duracionMin(x.hora, x.fin)} min)` : ''}</small>` : ''}</span></li>`)}</ol></section>` : ''}

      ${ev.cartel?.length ? h`<section class="caja ancha" id="cartel"><h2>Cartel, técnicos y backline</h2>
        <div class="tabla-scroll"><table class="tabla cartel">
          <thead><tr><th>Banda</th><th>Citación</th><th>Prueba</th><th>Concierto</th><th>P.A.<br><small>téc. / mesa</small></th><th>Monitores<br><small>téc. / mesa</small></th><th>Luces<br><small>téc. / mesa</small></th><th>Backline</th><th>Tarimas</th></tr></thead>
          <tbody>${ev.cartel.map((c) => h`<tr><th>${c.banda}</th><td>${c.citacion || '—'}</td><td>${tramo(c.prueba, c.finPrueba)}</td><td>${tramo(c.show, c.finShow)}</td>
            <td>${bl(c.paTec)} / ${bl(c.paMesa)}</td><td>${bl(c.monTec)} / ${bl(c.monMesa)}</td><td>${bl(c.lucTec)} / ${bl(c.lucMesa)}</td><td>${c.backline || '—'}</td><td>${c.tarimas || '—'}</td></tr>`)}</tbody>
        </table></div>
        ${ev.cartelNotas ? h`<p class="pre mini">${ev.cartelNotas}</p>` : ''}</section>` : ''}

      ${dirVenue ? h`<section class="caja"><h2>Recinto</h2>
        ${dato('Nombre', v.nombre)}${dato('Dirección', v.direccion ? h`<a target="_blank" rel="noopener" class="link-ico" href="${gmapsBuscar(dirVenue)}">${ico('mapa')}${v.direccion}</a>` : '')}${dato('Aforo', v.aforo)}
        ${dato('Carga / descarga', v.carga)}${dato('Dirección de descarga', v.descarga ? h`${v.descarga} <a target="_blank" rel="noopener" class="link-ico" href="${gmapsBuscar([v.descarga, ev.ciudad].filter(Boolean).join(', '))}">${ico('mapa')}Ubicación</a>` : '')}
        ${dato('Parking', v.parking)}${dato('Wifi', v.wifi)}${dato('Contacto', v.contacto)}
        ${dato('Tipo de recinto', TIPOS_RECINTO[v.tipo] && v.tipo ? TIPOS_RECINTO[v.tipo] : '')}${dato('Personal de carga', v.personalCarga)}${dato('Acceso a escenario', v.acceso ? ACCESO_ESCENARIO[v.acceso] : '')}
        ${dato('Escenario', [v.cubierto === 'si' ? 'Cubierto' : v.cubierto === 'no' ? 'Descubierto' : '', v.boca ? `Boca ${v.boca} m` : '', v.fondo ? `Fondo ${v.fondo} m` : '', v.altura ? `Altura ${v.altura} m` : '', v.clearance ? `Clearance ${v.clearance} m` : ''].filter(Boolean).join(' · '))}
        ${dato('Telón / fondo', v.telon)}${dato('Control de accesos', v.controlAccesos)}
        ${v.direccion || v.nombre ? h`${window.__SP_DEMO ? h`<div class="mapa-demo">Aquí se verá el mapa de Google Maps (en la vista previa no se pueden cargar mapas)</div>` : h`<iframe class="mapa" loading="lazy" referrerpolicy="no-referrer-when-downgrade" title="Mapa" src="${gmapsEmbed(dirVenue)}"></iframe>`}
        <div class="fila-btn"><a class="btn sm" target="_blank" rel="noopener" href="${gmapsBuscar(dirVenue)}">${ico('mapa')} Google Maps</a>
        ${dirHotel ? h`<a class="btn sm" target="_blank" rel="noopener" href="${gmapsRuta(dirHotel, dirVenue)}">${ico('viajes')} Hotel → recinto</a>` : ''}</div>` : ''}
      </section>` : ''}

      ${['corriente', 'limiteDb', 'foh', 'mesaSonido', 'mesaLuces', 'sonido', 'luces', 'efectos', 'seguridad', 'fichaTecnica'].some((k) => v[k]) || ev.tecnicaExtra?.length || ev.contraRider ? h`<section class="caja" id="tecnica-hoja"><h2>Técnica del recinto</h2>
        ${dato('Corriente', v.corriente)}${dato('Límite de sonido', v.limiteDb)}${dato('Posición FOH', v.foh)}
        ${dato('Mesa de sonido', v.mesaSonido)}${dato('Mesa de luces', v.mesaLuces)}
        ${dato('Sonido del recinto', v.sonido ? h`<span class="pre">${v.sonido}</span>` : '')}${dato('Luces y vídeo', v.luces ? h`<span class="pre">${v.luces}</span>` : '')}
        ${dato('Efectos permitidos', v.efectos)}${dato('Seguridad', v.seguridad)}
        ${(ev.tecnicaExtra || []).map((x) => dato(x.nombre || 'Otro', x.valor))}
        ${dato('Ficha técnica', safeUrl(v.fichaTecnica) ? h`<a target="_blank" rel="noopener" href="${safeUrl(v.fichaTecnica)}">Abrir la ficha técnica</a>` : '')}
        ${dato('Contra rider', ev.contraRider ? h`${ev.contraRider.nombre} <span class="muted">(${Math.round((ev.contraRider.bytes || 0) / 1024)} KB)</span>` : '')}
        ${ev.contraRider ? h`<div class="fila-btn"><button type="button" class="btn sm" id="cr-abrir">${ico('documento')}<span>Abrir contra rider</span></button></div>` : ''}</section>` : ''}
      ${ev.show?.duracion || ev.show?.bases || ev.show?.setlist ? h`<section class="caja"><h2>Show</h2>
        ${dato('Duración del set', ev.show.duracion)}${dato('Intro / bases', ev.show.bases)}
        ${ev.show.setlist ? h`<h3>Setlist</h3><ol class="setlist">${ev.show.setlist.split('\n').map((x) => x.trim()).filter(Boolean).map((x) => h`<li>${x}</li>`)}</ol>` : ''}</section>` : ''}

      ${p.nombre || p.telefono || p.email ? h`<section class="caja"><h2>Promotor / organización</h2>${dato('Nombre', p.nombre)}${dato('Teléfono', tel(p.telefono))}${dato('Email', mail(p.email))}</section>` : ''}


      ${ho.nombre ? h`<section class="caja"><h2>Hotel</h2>
        ${dato('Hotel', ho.nombre)}${dato('Dirección', ho.direccion ? h`<a target="_blank" rel="noopener" class="link-ico" href="${gmapsBuscar(dirHotel)}">${ico('mapa')}${ho.direccion}</a>` : '')}${dato('Teléfono', tel(ho.telefono))}
        ${dato('Check-in', ho.checkin)}${dato('Check-out', ho.checkout)}${dato('Localizador', ho.localizador)}
        ${dato('Nombre de la reserva', ho.reserva)}${dato('Precio', [ho.precio, ho.pago ? PAGO_HOTEL[ho.pago] : ''].filter(Boolean).join(' · '))}
        ${dato('Recepción', ho.recepcion)}${dato('Desayuno', ho.desayuno === 'incluido' ? 'Incluido' : ho.desayuno === 'no' ? 'No incluido' : '')}
        ${dato('Parking', ho.parking)}${dato('Trayecto al recinto', ho.trayecto)}${dato('Web', safeUrl(ho.web) ? h`<a target="_blank" rel="noopener" href="${safeUrl(ho.web)}">${ho.web.replace(/^https?:\/\//, '')}</a>` : '')}
        ${ev.habitaciones?.length ? h`<h3>Habitaciones</h3><ul class="simple">${ev.habitaciones.map((r) => h`<li><strong>${r.tipo}</strong> ${r.nombre}</li>`)}</ul>` : ''}
        <div class="fila-btn"><a class="btn sm" target="_blank" rel="noopener" href="${gmapsBuscar(dirHotel)}">${ico('mapa')} Google Maps</a>
        ${dirVenue ? h`<a class="btn sm" target="_blank" rel="noopener" href="${gmapsRuta(dirHotel, dirVenue)}">${ico('viajes')} Hotel → recinto</a>` : ''}</div>
      </section>` : ''}

      ${Object.values(ev.entradas || {}).some(Boolean) ? h`<section class="caja"><h2>Entradas y acreditaciones</h2>
        ${dato('Precio', [ev.entradas.anticipada && `Anticipada ${ev.entradas.anticipada}`, ev.entradas.taquilla && `Taquilla ${ev.entradas.taquilla}`].filter(Boolean).join(' · '))}
        ${dato('Puntos de venta', safeUrl(ev.entradas.puntosVenta) ? h`<a target="_blank" rel="noopener" href="${safeUrl(ev.entradas.puntosVenta)}">${ev.entradas.puntosVenta.replace(/^https?:\/\//, '')}</a>` : '')}
        ${dato('Reporte de venta', ev.entradas.vendidas !== '' && ev.entradas.vendidas != null ? `${ev.entradas.vendidas} entradas${ev.entradas.fechaReporte ? ' · ' + fmtFecha(ev.entradas.fechaReporte, { day: 'numeric', month: 'long' }) : ''}` : '')}
        ${dato('Invitaciones', ev.entradas.invitaciones)}${dato('Acreditaciones', ev.entradas.acreditaciones)}</section>` : ''}
      ${Object.values(ev.hosp || {}).some(Boolean) ? h`<section class="caja"><h2>Hospitality</h2>
        ${dato('Camerino', ev.hosp.camerino)}${dato('Cena', ev.hosp.cena)}${dato('Bebida', ev.hosp.bebida)}${dato('Duchas y toallas', ev.hosp.duchas)}${dato('Dietas / buyout', ev.hosp.buyout)}${dato('Otros', ev.hosp.otros)}</section>` : ''}
      ${ev.catering ? h`<section class="caja"><h2>Catering / dietas</h2><p class="pre">${ev.catering}</p></section>` : ''}
      ${ev.contraRider ? h`<section class="caja" id="rider-hoja"><h2>Rider</h2>
        <p class="muted mini">Contra rider de la sala: ${ev.contraRider.nombre}</p>
        <div class="fila-btn"><button type="button" class="btn sm primary" data-cr-abrir>${ico('documento')}<span>Ver el contra rider de la sala</span></button>
        ${ev.riderId ? h`<a class="btn sm ghost" href="#/rider/${ev.grupoId}/${ev.riderId}">Rider de la banda</a>` : ''}</div></section>`
        : ev.riderId ? h`<section class="caja" id="rider-hoja"><h2>Rider</h2><p><a class="btn sm" href="#/rider/${ev.grupoId}/${ev.riderId}">📄 Ver el rider de esta fecha</a></p></section>` : ''}
      ${ev.backline ? h`<section class="caja"><h2>Backline</h2><p class="pre">${ev.backline}</p></section>` : ''}
      ${bloqueVentas(ev)}
      ${ev.merch || ev.merchDet?.vende || ev.merchDet?.comision || ev.merchDet?.puesto ? h`<section class="caja"><h2>Merchandising</h2>${ev.merch ? h`<p class="pre">${ev.merch}</p>` : ''}
        ${dato('Vende', ev.merchDet?.vende ? VENDE_MERCH[ev.merchDet.vende] : '')}${dato('Comisión de la sala', ev.merchDet?.comision)}${dato('Puesto', ev.merchDet?.puesto)}</section>` : ''}

      ${Rec.seccionDetalle(ev)}
      ${ev.party?.length ? h`<section class="caja" id="party-hoja"><h2>🧳 Tour party <small class="muted">${ev.party.length}</small></h2>
        <ul class="tp-lista">${ev.party.map((p) => h`<li><strong>${p.nombre}</strong> <span class="muted">${p.funcion || ''}</span>${p.telefono ? h` <a class="link-ico" href="${telHref(p.telefono)}">${ico('tel')}${p.telefono}</a>` : ''}${p.dieta ? h` <span class="badge">🍽 ${p.dieta}</span>` : ''}</li>`)}</ul>
        ${state.grupos[ev.grupoId] ? h`${opcionesPdf(state.grupos[ev.grupoId], 'tp-op-hoja')}<div class="fila-btn"><button class="btn sm" type="button" id="party-pdf">PDF de la tour party</button><button class="btn sm primary" type="button" id="party-correo">Enviar por correo</button></div>` : ''}</section>` : ''}
      ${ev.invitados?.length ? h`<section class="caja"><h2>Lista de invitados</h2>
        <ul class="simple">${ev.invitados.map((i) => h`<li>${i.nombre}${i.plazas ? h` <span class="muted">+${i.plazas}</span>` : ''}${PASES[i.pase] ? h` <span class="badge">${PASES[i.pase]}</span>` : ''}${i.pide ? h` <span class="muted mini">· lo pide ${i.pide}</span>` : ''}</li>`)}</ul>
        <p class="muted">Total plazas: ${ev.invitados.reduce((s, i) => s + (Number(i.plazas) || 1), 0)}</p></section>` : ''}

      ${ev.contactos?.length ? h`<section class="caja"><h2>Contactos del día</h2>
        <ul class="contactos">${ev.contactos.map((c) => h`<li><strong>${c.nombre}</strong>${c.funcion ? h` <span class="muted">${c.funcion}</span>` : ''}<div>${tel(c.telefono)} ${mail(c.email)}</div></li>`)}</ul></section>` : ''}

      ${ev.lugares?.length ? h`<section class="caja"><h2>Lugares guardados</h2>
        <ul class="contactos">${ev.lugares.map((l) => h`<li><strong>${l.nombre}</strong> <span class="muted">${l.categoria}</span><div><a target="_blank" rel="noopener" class="link-ico" href="${safeUrl(gmapsLugar(l))}">${ico('mapa')}${l.direccion || 'Ver en Google Maps'}</a></div></li>`)}</ul></section>` : ''}

      ${ev.documentos?.length ? h`<section class="caja"><h2>Documentos</h2><ul class="simple">${ev.documentos.map((d) => safeUrl(d.url) ? h`<li><a target="_blank" rel="noopener" href="${safeUrl(d.url)}">📎 ${d.titulo || d.url}</a></li>` : '')}</ul></section>` : ''}
      ${ev.prensa ? h`<section class="caja"><h2>Prensa y promoción</h2><p class="pre">${ev.prensa}</p></section>` : ''}
      ${Object.values(ev.emergencias || {}).some(Boolean) || dirVenue ? h`<section class="caja"><h2>Seguridad y emergencias</h2>
        ${dato('Emergencias', h`<a href="tel:112" class="link-ico">${ico('tel')}112</a>`)}
        ${dato('Hospital / urgencias', ev.emergencias?.hospital)}${dato('Responsable de seguridad', ev.emergencias?.responsable)}${dato('Evacuación', ev.emergencias?.notas)}
        ${dirVenue ? h`<div class="fila-btn"><a class="btn sm" target="_blank" rel="noopener" href="${gmapsBuscar('urgencias hospital cerca de ' + dirVenue)}">${ico('mapa')} Urgencias más cercanas</a></div>` : ''}</section>` : ''}
      ${ev.notas ? h`<section class="caja ancha"><h2>Notas</h2><p class="pre">${ev.notas}</p></section>` : ''}
      ${!verFin(ev) ? h`<section class="caja ancha" id="economia" hidden></section>` : ''}
      ${verFin(ev) ? h`<section class="caja ancha privado" id="finanzas"><h2>🔒 Finanzas (solo producción)</h2><p class="muted">Cargando…</p></section>` : ''}
    </div>
    <p class="muted pie">Actualizado por ${ev.updatedBy || '—'}${ev.updatedAt?.toDate ? ' · ' + ev.updatedAt.toDate().toLocaleString('es-ES') : ''}</p>
  </div>`);

  Rec.activarDetalle(ev);
  // Datos económicos que la oficina ha decidido compartir con la banda
  if ($('#economia') && veEconomia(ev.oficinaId, ev.grupoId)) leerCompartido(ev).then((c) => {
    const box = $('#economia'); if (!box || !c) return;
    const filas = [['cache', fmtEuro], ['entradas', (v) => String(v)], ['precio', fmtEuro], ['porcentaje', (v) => v + ' %'], ['taquilla', fmtEuro], ['merch', fmtEuro], ['resultado', fmtEuro]]
      .filter(([k]) => c[k] !== undefined);
    setHTML(box, h`<h2>Datos económicos</h2><p class="muted mini">Compartidos por la oficina.</p>
      ${filas.map(([k, f]) => h`<div class="dato"><span>${CAMPOS_COMPARTIBLES[k]}</span><div>${f(c[k])}</div></div>`)}
      ${c.gastos?.length ? h`<div class="dato"><span>Gastos</span><div>${c.gastos.map((g) => h`<div>${g.concepto}: ${fmtEuro(g.importe)}</div>`)}</div></div>` : ''}
      ${c.condiciones ? h`<div class="dato"><span>Condiciones</span><div class="pre">${c.condiciones}</div></div>` : ''}`);
    box.hidden = false;
  });
  // Contra rider: se prepara en cuanto se abre la hoja para que al pulsar se abra al momento en otra pestaña
  // (v3.51.1) también desde el apartado «Rider»: en una fecha con contra rider se abre el PDF de la sala
  const crBtns = $$('#cr-abrir, [data-cr-abrir]', main);
  if (crBtns.length) {
    let crUrl = null;
    const crListo = bytesContraRider(ev).then((b) => (crUrl = URL.createObjectURL(new Blob([b], { type: 'application/pdf' })))).catch((er) => { console.warn('contra rider', er); return null; });
    const abrirEn = (w, url) => {
      if (w) { w.location.href = url; return; }
      // Si el navegador bloquea la pestaña nueva, se abre en esta misma
      const a = document.createElement('a'); a.href = url; a.target = '_blank'; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
    };
    crBtns.forEach((crBtn) => crBtn.onclick = async () => {
      if (crUrl) { if (!window.open(crUrl, '_blank')) abrirEn(null, crUrl); return; }
      const w = window.open('', '_blank'); // se abre ya, mientras termina de cargar
      crBtn.disabled = true;
      const url = await crListo; crBtn.disabled = false;
      if (!url) { w?.close(); return toast('No se pudo abrir el contra rider', 'error'); }
      abrirEn(w, url);
    });
  }
  main.querySelector('.acciones').onclick = async (e) => {
    const b = e.target.closest('[data-acc]'); if (!b) return;
    const acc = b.dataset.acc;
    if (acc === 'compartir') compartirTexto(ev.titulo, textoHoja(ev));
    if (acc === 'imprimir') imprimir(ev);
    if (acc === 'ics') compartirArchivo(`${ev.fecha}-${normaliza(ev.titulo || 'evento').replace(/[^a-z0-9]+/g, '-')}.ics`, icsEvento(ev), 'text/calendar');
    if (acc === 'duplicar') ir(`/evento/nuevo?copia=${ev.id}`);
    if (acc === 'borrar' && await confirmar('Borrar hoja de ruta', `¿Seguro que quieres borrar «${ev.titulo || 'este evento'}»? No se puede deshacer.`, 'Borrar', 'danger')) {
      try { await borrarEvento(ev); toast('Hoja de ruta borrada'); ir('/eventos'); } catch (er) { toast('No se pudo borrar: ' + er.message, 'error'); }
    }
  };

  montarVentas($('#ventas-merch'), ev);
  if ($('#party-pdf')) {
    const gP = state.grupos[ev.grupoId];
    const dnis = (ev.party || []).map((p) => ({ ...p, miembroId: (gP.miembros || []).find((m) => normaliza(m.nombre) === normaliza(p.nombre))?.id || '' }));
    const fechaTxt = [fmtFecha(ev.fecha, { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }), ev.ciudad].filter(Boolean).join(' · ');
    const pdf = () => pdfTourParty(gP, dnis, leerOpciones($('#party-hoja')), { titulo: `Tour party · ${gP.nombre}`, fecha: fechaTxt });
    $('#party-pdf').onclick = async (e) => { e.target.disabled = true; try { await compartirArchivo(nombrePdf(gP, ev.fecha), await pdf(), 'application/pdf'); } catch (er) { toast(er.message, 'error'); } finally { e.target.disabled = false; } };
    $('#party-correo').onclick = async (e) => {
      e.target.disabled = true;
      try { const r = await enviarPdfTP(gP, dnis, leerOpciones($('#party-hoja')), { asunto: `Tour party · ${gP.nombre} · ${fechaTxt}`, texto: `Hola:\n\nOs mando la tour party de ${gP.nombre} para ${fechaTxt}.\n\nUn saludo,\n${state.nombre || ''}`, adjunto: await pdf() }); if (r && !r.manual) toast('Tour party enviada'); }
      catch (er) { toast(er.message || 'No se pudo enviar', 'error'); } finally { e.target.disabled = false; }
    };
  }
  if ((v.lat || ev.ciudad || v.direccion) && dias >= 0 && dias <= 15) {
    tiempoHoja(ev).then((t) => {
      const box = $('#tiempo'); if (!box) return;
      if (!t) { box.remove(); return; }
      recordarTiempo(ev, t);
      const r = (x) => Math.round(+x);
      const datos = [`${r(t.min)}° / ${r(t.max)}°`, t.lluvia != null ? `lluvia ${t.lluvia} %${+t.mm >= 0.1 ? ` (${(+t.mm).toFixed(1).replace('.', ',')} mm)` : ''}` : '',
        t.viento != null ? `viento ${r(t.viento)} km/h${t.rachas ? `, rachas ${r(t.rachas)}` : ''}` : '', t.pone ? `se pone el sol a las ${t.pone}` : ''].filter(Boolean);
      const alerta = [+t.lluvia >= 50 && 'Probabilidad alta de lluvia', +t.rachas >= 50 && 'Rachas fuertes de viento', +t.max >= 33 && 'Mucho calor', +t.min <= 2 && 'Riesgo de helada'].filter(Boolean);
      setHTML(box, h`<span class="t-icono">${t.icono}</span><div>
        <span><strong>${t.texto}${t.sitio ? ` en ${t.sitio}` : ''}</strong> · ${datos.join(' · ')}</span>
        ${t.hHora ? h`<span class="t-show">A la hora del concierto (${t.hHora}): <strong>${r(t.hTemp)}°</strong>${t.hTexto ? `, ${t.hTexto.toLowerCase()}` : ''}${t.hLluvia != null ? `, lluvia ${t.hLluvia} %` : ''}${t.hViento != null ? `, viento ${r(t.hViento)} km/h` : ''}</span>` : ''}
        ${alerta.length ? h`<span class="t-alerta">⚠ ${alerta.join(' · ')}${v.cubierto === 'no' ? ' — el escenario es descubierto' : ''}</span>` : ''}
        <small>Previsión de Open-Meteo${dias > 7 ? ' (a más de una semana puede cambiar bastante)' : ''}. Se actualiza al abrir la hoja.</small></div>`);
    }).catch(() => { $('#tiempo')?.remove(); });
  }
  if (gestiona(ev)) {
    const tabs = main.querySelector('.pestanas');
    const elegir = (t) => {
      store.set('tabEvento', t);
      tabs.querySelectorAll('[data-tab]').forEach((b) => { const on = b.dataset.tab === t; b.classList.toggle('activa', on); b.setAttribute('aria-selected', on); });
      $('#preproduccion').hidden = t !== 'pre'; $('#panel-hoja').hidden = t !== 'hoja';
    };
    tabs.onclick = (e) => { const b = e.target.closest('[data-tab]'); if (b) elegir(b.dataset.tab); };
    elegir(new URLSearchParams(location.hash.split('?')[1] || '').get('tab') || store.get('tabEvento') || 'hoja');
    pintarPreproduccion($('#pre-lista'), ev);
    pintarBloqueForm($('#pre-form'), ev, () => pintarPreproduccion($('#pre-lista'), state.eventos.find((x) => x.id === ev.id) || ev));
  }
  if (verFin(ev)) {
    try {
      const fz = await leerFinanzas(ev);
      const box = $('#finanzas'); if (!box || !location.hash.includes(ev.id)) return;
      const gastos = fz?.gastos || [];
      const L = liquidar(fz || {});
      setHTML(box, h`<h2>🔒 Finanzas y liquidación (solo producción)</h2>${!fz ? h`<p class="muted">Sin datos económicos. Añádelos en «Editar».</p>` : h`
        ${dato('Condiciones', fz.condiciones)}
        <table class="tabla liquidacion"><tbody>
          ${L.cache ? h`<tr><td>Caché</td><td class="num">${fmtEuro(L.cache)}</td></tr>` : ''}
          ${L.taquillaBruta ? h`<tr><td>Taquilla: ${fz.entradas} entradas × ${fmtEuro(fz.precio)} = ${fmtEuro(L.taquillaBruta)} · ${fz.porcentaje || 0} % para la banda</td><td class="num">${fmtEuro(L.taquilla)}</td></tr>` : ''}
          ${L.merch ? h`<tr><td>Merchandising</td><td class="num">${fmtEuro(L.merch)}</td></tr>` : ''}
          <tr class="sub"><th>Ingresos</th><th class="num">${fmtEuro(L.ingresos)}</th></tr>
          ${gastos.map((g) => h`<tr><td>− ${g.concepto}</td><td class="num">−${fmtEuro(g.importe)}</td></tr>`)}
          ${gastos.length ? h`<tr class="sub"><th>Gastos</th><th class="num">−${fmtEuro(L.gastos)}</th></tr>` : ''}
        </tbody><tfoot><tr><th>Resultado</th><th class="num ${L.resultado < 0 ? 'neg' : 'pos'}">${fmtEuro(L.resultado)}</th></tr></tfoot></table>
        ${fz.notas ? h`<p class="pre">${fz.notas}</p>` : ''}`}`);
    } catch (e) { console.warn(e); }
  }
}

// =================== EDICIÓN ===================
export async function editar(id, params = {}, main = $('#vista')) {
  const copia = params.copia ? state.eventos.find((e) => e.id === params.copia) : null;
  const orig = id ? state.eventos.find((e) => e.id === id) : copia;
  if (id && !orig) { setHTML(main, h`<div class="vacio">${state.listo ? 'No encontrado' : 'Cargando…'}</div>`); return; }
  if (orig && !puedeEditar(orig)) { ir('/evento/' + orig.id); return; }
  const bandas = Object.values(state.grupos).filter((g) => permisoBanda(g.oficinaId, g.id, 'hojas'))
    .filter((g) => !orig || g.oficinaId === orig.oficinaId || gruposVisibles().includes(g))
    .sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  const visibles = new Set(gruposVisibles().map((g) => g.id));
  const bandasSel = bandas.filter((g) => visibles.has(g.id) || g.id === orig?.grupoId);
  if (!bandasSel.length) { setHTML(main, h`<div class="vacio">Primero crea una banda en esta oficina.<br><a class="btn primary" href="#/grupo/nuevo">Crear banda</a></div>`); return; }
  const ev = orig ? structuredClone({ ...orig, id: undefined, updatedAt: undefined, createdAt: undefined })
    : { fecha: params.fecha || todayISO(), tipo: 'concierto', estado: 'confirmado', grupoId: params.grupo || (bandasSel.length === 1 ? bandasSel[0].id : '') };
  if (copia) ev.titulo = (ev.titulo || '') + ' (copia)';
  // Nueva hoja desde una ficha del directorio
  const desdeDir = params.dir ? Object.values(state.directorio).flat().find((x) => x.id === params.dir) : null;
  if (desdeDir && !orig) aplicarDir(ev, desdeDir);
  let fz = orig ? await leerFinanzas(orig) : null;
  const verFz = editaOfS(orig ? orig.oficinaId : (state.grupos[ev.grupoId]?.oficinaId || state.vista), 'finanzas');
  fz = fz || {};
  const v = ev.venue || {}, p = ev.promotor || {}, ho = ev.hotel || {};
  const ofRec = orig?.oficinaId || state.grupos[ev.grupoId]?.oficinaId || (enVistaLector() ? '' : state.vista);

  setHTML(main, h`<div class="pagina">
    <a href="#${id ? '/evento/' + id : '/eventos'}" class="volver">${ico('atras')} Cancelar</a>
    <h1 class="titulo">${id ? 'Editar hoja de ruta' : copia ? 'Duplicar hoja de ruta' : 'Nueva hoja de ruta'}</h1>
    ${panelAuto()}
    <form id="f-ev" class="form" novalidate>${campoMarcas(ev.bloquesOk)}
      <fieldset><legend>General</legend><div class="campos">
        <label class="campo"><span>Banda *</span><select name="grupoId"><option value="">— Elegir banda —</option>${bandasSel.map((g) => h`<option value="${g.id}" ${ev.grupoId === g.id ? 'selected' : ''}>${g.nombre}</option>`)}</select></label>
        ${campo('Título', 'titulo', ev.titulo, { ph: 'p. ej. Gira 2026 — Sala X', full: true })}
        ${campo('Fecha *', 'fecha', ev.fecha, { type: 'date' })}
        ${campo('Ciudad', 'ciudad', ev.ciudad, { lugar: 'ciudad' })}
        ${campo('Tipo de día', 'tipo', ev.tipo, { type: 'select', opts: TIPOS_DIA })}
        ${campo('Estado', 'estado', ev.estado, { type: 'select', opts: ESTADOS })}
      </div>
      <p class="muted mini">Solo los miembros de la banda elegida (y su oficina) verán esta hoja de ruta. Para un festival con varias bandas, crea la hoja en una y usa «Duplicar» para las demás.</p></fieldset>
      <fieldset><legend>Recinto</legend><div class="campos">
        ${campo('Nombre del recinto', 'venue.nombre', v.nombre, { lugar: 'sitio', rellena: { direccion: 'venue.direccion', ciudad: 'ciudad', lat: 'venue.lat', lng: 'venue.lng' } })}
        ${campo('Dirección', 'venue.direccion', v.direccion, { full: true , lugar: 'direccion', rellena: { ciudad: 'ciudad', lat: 'venue.lat', lng: 'venue.lng' } })}
        ${campo('Aforo', 'venue.aforo', v.aforo)}
        ${campo('Contacto del recinto', 'venue.contacto', v.contacto)}
        ${campo('Carga / descarga', 'venue.carga', v.carga, { ph: 'Muelle, horario, altura…' })}
        ${campo('Dirección de descarga', 'venue.descarga', v.descarga, { ph: 'Si no es la misma que la del recinto' , lugar: 'direccion' })}
        ${campo('Parking', 'venue.parking', v.parking)}
        ${campo('Wifi', 'venue.wifi', v.wifi)}
        ${campo('Tipo de recinto', 'venue.tipo', v.tipo || '', { type: 'select', opts: TIPOS_RECINTO })}
        ${campo('Personal de carga y descarga', 'venue.personalCarga', v.personalCarga, { ph: 'No hay / 2 personas…' })}
        ${campo('Acceso a escenario', 'venue.acceso', v.acceso || '', { type: 'select', opts: ACCESO_ESCENARIO })}
        ${campo('Control de accesos y taquilla', 'venue.controlAccesos', v.controlAccesos, { type: 'textarea', full: true, rows: 2 })}
      </div>
      <h3 class="sub3">Escenario</h3><div class="campos">
        ${campo('Cubierto', 'venue.cubierto', v.cubierto || '', { type: 'select', opts: { '': '—', si: 'Cubierto', no: 'Descubierto' } })}
        ${campo('Boca (m)', 'venue.boca', v.boca, { type: 'number' })}${campo('Fondo (m)', 'venue.fondo', v.fondo, { type: 'number' })}
        ${campo('Altura (m)', 'venue.altura', v.altura, { type: 'number' })}${campo('Clearance (m)', 'venue.clearance', v.clearance, { type: 'number' })}
        ${campo('Telón / fondo', 'venue.telon', v.telon, { ph: 'Truss trasero, cámara negra…' })}
      </div><input type="hidden" name="venue.lat" value="${v.lat ?? ''}"><input type="hidden" name="venue.lng" value="${v.lng ?? ''}">
      <input type="hidden" name="venue.dirId" value="${v.dirId || ''}">
      ${dirDisponible() ? h`<button type="button" class="btn sm" data-dir="venue">${ico('directorio')} Elegir del directorio</button> ` : ''}<button type="button" class="btn sm" id="b-localizar">${ico('ubicacion')} Localizar en el mapa</button> <small class="muted" id="loc-txt">${v.lat ? 'Ubicación guardada ✓' : 'Sirve para buscar lugares cerca y calcular la gira'}</small>
      </fieldset>

      <fieldset><legend>Técnica del recinto</legend><div class="campos">
        ${campo('Corriente', 'venue.corriente', v.corriente, { ph: 'p. ej. Trifásica 32 A CEE en escenario izq.', full: true })}
        ${campo('Límite de sonido', 'venue.limiteDb', v.limiteDb, { ph: 'p. ej. 98 dB(A) en FOH' })}
        ${campo('Posición FOH', 'venue.foh', v.foh, { ph: 'p. ej. Centro de pista, 18 m' })}
        ${campo('Mesa de sonido', 'venue.mesaSonido', v.mesaSonido, { ph: 'p. ej. Yamaha CL5 en FOH, DiGiCo SD12 en monitores' })}
        ${campo('Mesa de luces', 'venue.mesaLuces', v.mesaLuces, { ph: 'p. ej. grandMA3 light, Avolites Tiger Touch' })}
        ${campo('Equipo de sonido del recinto', 'venue.sonido', v.sonido, { type: 'textarea', full: true, rows: 2, ph: 'P.A., mesas, monitores, micros…' })}
        ${campo('Equipo de luces y vídeo del recinto', 'venue.luces', v.luces, { type: 'textarea', full: true, rows: 2, ph: 'Mesa, focos, pantallas, puntos de cuelgue…' })}
        ${campo('Efectos permitidos', 'venue.efectos', v.efectos, { ph: 'Humo/haze, pirotecnia, confeti, CO₂…', full: true })}
        ${campo('Seguridad y barrera', 'venue.seguridad', v.seguridad, { ph: 'p. ej. Foso con vallas, 6 vigilantes' })}
        ${campo('Ficha técnica del recinto (enlace)', 'venue.fichaTecnica', v.fichaTecnica, { type: 'url' })}
        <div class="campo full" id="tec-extra"><span>Más casillas</span>${listaEd('tecnicaExtra', ev.tecnicaExtra || [], '+ Añadir casilla')}
          <p class="muted mini">Ponles el nombre que quieras: monitores, backline, escenario, pantallas…</p></div>
        <div class="campo full" id="cr-caja"><span>Contra rider de la sala o del festival (PDF)</span>
          <p id="cr-estado"></p>
          <div class="fila-btn"><label class="btn sm"><input type="file" accept="application/pdf,.pdf" id="cr-file" hidden> 📎 <span id="cr-txt">${ev.contraRider ? 'Cambiar PDF' : 'Adjuntar PDF'}</span></label></div>
          <p class="medidas">📐 PDF de hasta 10 MB. Lo ve todo el que ve la hoja de ruta.</p></div>
      </div></fieldset>

      <fieldset><legend>Promotor / organización</legend><div class="campos">
        ${campo('Nombre', 'promotor.nombre', p.nombre)}${campo('Teléfono', 'promotor.telefono', p.telefono, { type: 'tel' })}${campo('Email', 'promotor.email', p.email, { type: 'email' })}
      </div></fieldset>

      <fieldset><legend>Horario del día</legend>
        ${listaEd('horario', ev.horario || [], '+ Añadir hora')}
        <button type="button" class="btn ghost sm" id="b-plantilla">Usar plantilla de concierto</button>
        <p class="muted mini">Pon la hora de fin y se calcula la duración (p. ej. Montaje 18:20 → 19:00, 40 min).</p>
      </fieldset>

      <fieldset><legend>Show</legend><div class="campos">
        ${campo('Duración del set', 'show.duracion', ev.show?.duracion, { ph: 'p. ej. 75 min + 2 bises' })}
        ${campo('Intro, bases o click', 'show.bases', ev.show?.bases, { ph: 'p. ej. Intro por QLab, click al batería' })}
        ${campo('Setlist', 'show.setlist', ev.show?.setlist, { type: 'textarea', full: true, rows: 5, ph: 'Una canción por línea' })}
      </div></fieldset>

      <fieldset><legend>Cartel, técnicos y backline</legend>
        <p class="muted mini">Una fila por banda del cartel (también la tuya): citación, prueba, concierto, quién lleva cada mesa (banda o local), backline y tarimas.</p>
        ${listaEd('cartel', ev.cartel || [], '+ Añadir banda al cartel')}
        ${campo('Observaciones de backline y cambios', 'cartelNotas', ev.cartelNotas, { type: 'textarea', full: true, rows: 2, ph: 'p. ej. Periferia presta cuerpo de batería a Flashback…' })}
      </fieldset>

      <fieldset id="fs-party"><legend>Tour party</legend>
        <p class="muted mini">Quién va a esta fecha. Carga la tour party de la banda y añade o quita gente solo para este día.</p>
        <div class="fila-btn"><button type="button" class="btn sm" id="b-party">Cargar tour party de la banda</button>
          <label class="campo inline"><select id="sel-party" aria-label="Añadir persona de la banda"><option value="">+ Añadir de la banda…</option></select></label></div>
        ${listaEd('party', ev.party || [], '+ Añadir otra persona')}</fieldset>
      <fieldset><legend>Viajes</legend>${listaEd('viajes', ev.viajes || [], '+ Añadir tramo')}
        <p class="muted">Consejo: calcula kilómetros y tiempos en «Viajes» y añade el tramo desde allí, o importa vuelos y trenes con «Autocompletar viajes y billetes» (billetes en PDF o Gmail).</p></fieldset>

      <fieldset><legend>Hotel</legend><div class="campos">
        ${campo('Hotel', 'hotel.nombre', ho.nombre, { lugar: 'sitio', rellena: { direccion: 'hotel.direccion' } })}${campo('Dirección', 'hotel.direccion', ho.direccion, { full: true , lugar: 'direccion' })}
        ${campo('Teléfono', 'hotel.telefono', ho.telefono, { type: 'tel' })}${campo('Localizador', 'hotel.localizador', ho.localizador)}
        ${campo('Check-in', 'hotel.checkin', ho.checkin, { ph: 'p. ej. 14:00' })}${campo('Check-out', 'hotel.checkout', ho.checkout, { ph: 'p. ej. 12:00' })}
        ${campo('Web', 'hotel.web', ho.web, { type: 'url' })}${campo('Precio', 'hotel.precio', ho.precio, { ph: 'p. ej. 210 €' })}
        ${campo('Pago', 'hotel.pago', ho.pago || '', { type: 'select', opts: PAGO_HOTEL })}${campo('Nombre de la reserva', 'hotel.reserva', ho.reserva)}
        ${campo('Recepción', 'hotel.recepcion', ho.recepcion, { ph: 'p. ej. 08:00 a 23:00' })}${campo('Desayuno', 'hotel.desayuno', ho.desayuno || '', { type: 'select', opts: { '': '—', incluido: 'Incluido', no: 'No incluido' } })}
        ${campo('Parking del hotel', 'hotel.parking', ho.parking, { full: true })}
        ${campo('Trayecto hotel ↔ recinto', 'hotel.trayecto', ho.trayecto, { ph: 'p. ej. 2 km · 6 min en furgo · 22 min a pie', full: true })}
      </div><input type="hidden" name="hotel.dirId" value="${ho.dirId || ''}">
      ${dirDisponible() ? h`<button type="button" class="btn sm" data-dir="hotel">${ico('directorio')} Elegir hotel del directorio</button>` : ''}
      <h3 class="sub3">Habitaciones (rooming list)</h3>${listaEd('habitaciones', ev.habitaciones || [], '+ Añadir habitación')}
      <button type="button" class="btn ghost sm" id="b-rooming">Copiar rooming de la banda</button></fieldset>

      <fieldset><legend>Entradas y acreditaciones</legend><div class="campos">
        ${campo('Precio anticipada', 'entradas.anticipada', ev.entradas?.anticipada, { ph: 'p. ej. 15 €' })}${campo('Precio taquilla', 'entradas.taquilla', ev.entradas?.taquilla, { ph: 'p. ej. 18 €' })}
        ${campo('Puntos de venta', 'entradas.puntosVenta', ev.entradas?.puntosVenta, { type: 'url', full: true })}
        ${campo('Reporte de venta (entradas)', 'entradas.vendidas', ev.entradas?.vendidas, { type: 'number' })}${campo('Fecha del último reporte', 'entradas.fechaReporte', ev.entradas?.fechaReporte, { type: 'date' })}
        ${campo('Invitaciones', 'entradas.invitaciones', ev.entradas?.invitaciones, { ph: 'p. ej. Pedir a Elías' })}${campo('Acreditaciones', 'entradas.acreditaciones', ev.entradas?.acreditaciones)}
      </div><p class="muted mini">Lo ve la banda. Los datos económicos privados van en Finanzas.</p></fieldset>

      <fieldset><legend>Hospitality</legend><div class="campos">
        ${campo('Camerino', 'hosp.camerino', ev.hosp?.camerino, { full: true, ph: 'p. ej. Dentro del escenario, sin WC, con acceso directo' })}
        ${campo('Cena', 'hosp.cena', ev.hosp?.cena, { ph: 'Sí / No / restaurante…' })}${campo('Bebida', 'hosp.bebida', ev.hosp?.bebida, { ph: 'p. ej. 2 tickets por persona' })}
        ${campo('Duchas y toallas', 'hosp.duchas', ev.hosp?.duchas, { ph: 'p. ej. 2 duchas, 10 toallas' })}${campo('Dietas / buyout', 'hosp.buyout', ev.hosp?.buyout, { ph: 'p. ej. 20 € por persona si no hay cena' })}
        ${campo('Otros', 'hosp.otros', ev.hosp?.otros, { full: true })}
      </div></fieldset>

      <fieldset><legend>Producción</legend><div class="campos">
        <label class="campo full"><span>Rider de la banda para esta fecha</span><select name="riderId" id="f-rider"><option value="${ev.riderId || ''}">${ev.riderId ? 'Cargando…' : '— Sin rider —'}</option></select></label>
        ${campo('Catering / dietas', 'catering', ev.catering, { type: 'textarea', full: true })}
        ${campo('Backline', 'backline', ev.backline, { type: 'textarea', full: true })}
        ${campo('Merchandising', 'merch', ev.merch, { type: 'textarea', full: true, rows: 2 })}
        ${campo('Quién vende el merch', 'merchDet.vende', ev.merchDet?.vende || '', { type: 'select', opts: VENDE_MERCH })}
        ${campo('Comisión de la sala por merch', 'merchDet.comision', ev.merchDet?.comision, { ph: 'p. ej. 20 % o 0 %' })}
        ${campo('Puesto de merch', 'merchDet.puesto', ev.merchDet?.puesto, { ph: 'Ubicación, mesa, luz, enchufe, datáfono…', full: true })}
      </div></fieldset>

      ${Rec.seccionForm(ev, ofRec)}
      <fieldset><legend>Lista de invitados</legend>${listaEd('invitados', ev.invitados || [], '+ Añadir invitado')}</fieldset>
      <fieldset><legend>Contactos del día</legend>${listaEd('contactos', ev.contactos || [], '+ Añadir contacto')}</fieldset>
      <fieldset><legend>Lugares guardados</legend>${listaEd('lugares', ev.lugares || [], '+ Añadir lugar')}</fieldset>
      <fieldset><legend>Documentos</legend>${listaEd('documentos', ev.documentos || [], '+ Añadir documento')}<p class="muted mini">Enlaces a Drive, Dropbox… (contrato, setlist, plano, acreditaciones). Los ve la banda.</p></fieldset>
      <fieldset><legend>Prensa y promoción</legend>${campo('Entrevistas, meet & greet, firmas, fotos…', 'prensa', ev.prensa, { type: 'textarea', full: true, rows: 3, ph: 'p. ej. 18:00 entrevista Radio 3 en camerino (15 min)' })}</fieldset>
      <fieldset><legend>Seguridad y emergencias</legend><div class="campos">
        ${campo('Hospital o urgencias más cercano', 'emergencias.hospital', ev.emergencias?.hospital, { full: true, ph: 'Nombre y dirección' , lugar: 'sitio' })}
        ${campo('Responsable de seguridad del recinto', 'emergencias.responsable', ev.emergencias?.responsable, { ph: 'Nombre y teléfono' })}
        ${campo('Plan de evacuación / punto de encuentro', 'emergencias.notas', ev.emergencias?.notas, { full: true, ph: 'Salidas, extintores, punto de encuentro…' })}
      </div><p class="muted mini">En caso de emergencia, llama al 112.</p></fieldset>
      <fieldset><legend>Notas</legend>${campo('Notas generales', 'notas', ev.notas, { type: 'textarea', full: true, rows: 4 })}</fieldset>
      <fieldset data-sin-estado id="hoja-bloques"><legend>Hoja impresa: orden y bloques</legend>
        <p class="muted mini">Así sale la hoja de ruta al imprimirla, en PDF y en el texto para WhatsApp. De serie salen todos los bloques que tienen datos. Quita la marca de los que no quieras enviar y usa las flechas para cambiar el orden.</p>
        <ol class="r-orden h-orden" id="h-orden"></ol>
        <p><button type="button" class="btn sm ghost" id="h-orden-serie">Volver al orden de serie</button></p></fieldset>

      ${verFz ? h`<fieldset class="privado"><legend>🔒 Finanzas — solo producción (los grupos no lo ven)</legend><div class="campos">
        ${campo('Caché (€)', 'fz.cache', fz.cache ?? '', { type: 'number' })}
        ${campo('Condiciones', 'fz.condiciones', fz.condiciones, { ph: 'Fijo, porcentaje, taquilla…' })}
        ${campo('Entradas vendidas', 'fz.entradas', fz.entradas ?? '', { type: 'number' })}
        ${campo('Precio medio entrada (€)', 'fz.precio', fz.precio ?? '', { type: 'number' })}
        ${campo('% de taquilla para la banda', 'fz.porcentaje', fz.porcentaje ?? '', { type: 'number' })}
        ${campo('Ingresos de merchandising (€)', 'fz.merch', fz.merch ?? '', { type: 'number' })}
      </div><h3 class="sub3">Gastos</h3>${listaEd('gastos', fz.gastos || [], '+ Añadir gasto')}
      ${campo('Notas privadas', 'fz.notas', fz.notas, { type: 'textarea', full: true, rows: 2 })}</fieldset>` : ''}

      <div class="barra-guardar"><a class="btn ghost" href="#${id ? '/evento/' + id : '/eventos'}">Cancelar</a><button class="btn primary" type="submit">${ico('guardar')}<span>Guardar</span></button></div>
    </form></div>`);

  const form = $('#f-ev');
  activarListas(form);
  Rec.activarForm(form, { ...ev, id: orig && id ? orig.id : undefined }, ofRec);
  const cargarRiders = async () => {
    const g = state.grupos[form.elements.grupoId.value]; const sel = $('#f-rider'); if (!sel) return;
    const actual = sel.value;
    if (!g) { setHTML(sel, h`<option value="">— Elige primero la banda —</option>`); return; }
    const rs = await leerRiders(g).catch(() => []);
    setHTML(sel, h`<option value="">— Sin rider —</option>${rs.map((r) => h`<option value="${r.id}" ${r.id === actual ? 'selected' : ''}>${r.nombre}${r.version ? ' · ' + r.version : ''}</option>`)}`);
  };
  cargarRiders(); form.elements.grupoId.addEventListener('change', cargarRiders);
  const textoPend = sessionStorage.getItem('sp.autorrelleno'); sessionStorage.removeItem('sp.autorrelleno');
  activarPanelAuto(form, { oficina: () => state.grupos[form.elements.grupoId.value]?.oficinaId || ofRec, texto: textoPend || '' });

  form.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-dir]'); if (!b) return;
    const esHotel = b.dataset.dir === 'hotel';
    const f = await elegirDelDirectorio(esHotel ? ['hotel'] : ['sala', 'festival', 'ensayo', 'otro']);
    if (!f) return;
    const set = (n, val) => { if (form.elements[n] && val !== undefined && val !== null && String(val) !== '') form.elements[n].value = val; };
    if (esHotel) {
      set('hotel.nombre', f.nombre); set('hotel.direccion', [f.direccion, f.ciudad].filter(Boolean).join(', ')); set('hotel.telefono', f.telefono); form.elements['hotel.dirId'].value = f.id;
    } else {
      set('venue.nombre', f.nombre); set('venue.direccion', f.direccion); set('ciudad', f.ciudad); set('venue.aforo', f.aforo); set('venue.contacto', [f.contacto, f.telefono].filter(Boolean).join(', '));
      if (f.tecnica) set('venue.carga', f.tecnica.slice(0, 300));
      set('venue.lat', f.lat); set('venue.lng', f.lng); form.elements['venue.dirId'].value = f.id;
      if (f.lat) $('#loc-txt').textContent = 'Ubicación guardada ✓';
    }
    toast(`Datos de «${f.nombre}» copiados`);
  });

  $('#b-plantilla').onclick = () => añadirFilas(form, 'horario', PLANTILLA_HORARIO.map(([hora, actividad]) => ({ hora, actividad })));
  $('#b-rooming').onclick = () => {
    const gr = state.grupos[form.querySelector('[name="grupoId"]')?.value];
    if (!gr) return toast('Elige primero la banda', 'error');
    if (!gr.rooming?.length) return toast(`${gr.nombre} no tiene rooming. Añádelo en «Editar banda».`, 'error');
    añadirFilas(form, 'habitaciones', gr.rooming.map((r) => ({ tipo: TIPOS_HAB[r.tipo] || 'Habitación', nombre: [r.ocupantes, r.notas].filter(Boolean).join(' · ') })));
    toast(`Copiadas ${gr.rooming.length} habitaciones`);
  };

  // Tour party: cargar la de la banda y añadir personas sueltas
  const bandaForm = () => state.grupos[form.querySelector('[name="grupoId"]')?.value];
  const filasParty = () => $$('.lista[data-lista="party"] .lrow', form);
  const enParty = () => new Set(filasParty().map((r) => normaliza(r.querySelector('[data-f="nombre"]')?.value || '')));
  const sinFila = (p) => ({ nombre: p.nombre, funcion: p.funcion, telefono: p.telefono, email: p.email, dieta: p.dieta });
  const opcionesParty = () => {
    const gr = bandaForm(), sel = $('#sel-party'); if (!sel) return;
    const ya = enParty();
    setHTML(sel, h`<option value="">+ Añadir de la banda…</option>${gr ? candidatosTP(gr).filter((p) => !ya.has(normaliza(p.nombre))).map((p) => h`<option value="${p.id}">${p.nombre}${p.funcion ? ' · ' + p.funcion : ''}</option>`) : ''}`);
  };
  opcionesParty();
  $('#sel-party').onfocus = opcionesParty;
  form.querySelector('[name="grupoId"]')?.addEventListener('change', opcionesParty);
  $('#sel-party').onchange = (e) => {
    const gr = bandaForm(), p = gr && candidatosTP(gr).find((x) => x.id === e.target.value);
    if (p) { añadirFilas(form, 'party', [sinFila(p)]); toast(`${p.nombre} añadido`); }
    e.target.value = ''; opcionesParty();
  };
  $('#b-party').onclick = async () => {
    const gr = bandaForm();
    if (!gr) return toast('Elige primero la banda', 'error');
    const ps = personasTP(gr);
    if (!ps.length) return toast(`${gr.nombre} no tiene tour party. Prepárala en la ficha de la banda.`, 'error');
    if (filasParty().some((r) => r.querySelector('[data-f="nombre"]')?.value.trim()) && !await confirmar('Cargar tour party', 'Se cambia la lista de esta fecha por la tour party de la banda.', 'Cargar')) return;
    filasParty().forEach((r) => r.remove());
    añadirFilas(form, 'party', ps.map(sinFila)); opcionesParty();
    toast(`Tour party cargada: ${ps.length} personas`);
  };

  $('#b-localizar').onclick = async () => {
    const q = [form.elements['venue.nombre'].value, form.elements['venue.direccion'].value, form.elements.ciudad.value].filter(Boolean).join(', ');
    if (!q) return toast('Escribe primero el recinto, la dirección o la ciudad', 'error');
    try {
      $('#loc-txt').textContent = 'Buscando…';
      let res = await geocodificar(q);
      if (!res.length && form.elements['venue.direccion'].value) res = await geocodificar([form.elements['venue.direccion'].value, form.elements.ciudad.value].filter(Boolean).join(', '));
      if (!res.length) { $('#loc-txt').textContent = 'No encontrado. Prueba con la dirección exacta.'; return; }
      let elegido = res[0];
      if (res.length > 1) {
        elegido = await modal({
          titulo: '¿Cuál es?',
          cuerpo: h`<div class="opciones">${res.map((r, i) => h`<label class="opcion"><input type="radio" name="op" value="${i}" ${i === 0 ? 'checked' : ''}> ${r.nombre}</label>`)}</div>`,
          botones: [{ txt: 'Cancelar', val: null }, { txt: 'Elegir', val: (w) => res[+(w.querySelector('input[name=op]:checked')?.value || 0)] }]
        });
        if (!elegido) { $('#loc-txt').textContent = ''; return; }
      }
      form.elements['venue.lat'].value = elegido.lat; form.elements['venue.lng'].value = elegido.lng;
      $('#loc-txt').textContent = 'Ubicación guardada ✓ ' + elegido.corto;
    } catch (e) { $('#loc-txt').textContent = e.message; }
  };

  // Orden y bloques de la hoja impresa
  let hOrden = ordenHoja(ev), hOcultos = new Set(Array.isArray(ev.hojaOcultos) ? ev.hojaOcultos : []);
  const pintarHOrden = () => {
    let llenos; try { llenos = apartadosConDatos({ ...ev, ...leerFormulario(form) }); } catch { llenos = apartadosConDatos(ev); }
    setHTML($('#h-orden'), h`${hOrden.map((k, i) => h`<li data-k="${k}" class="${llenos.has(k) ? '' : 'vacio-h'} ${hOcultos.has(k) ? 'oculto-h' : ''}">
      <label class="chk"><input type="checkbox" data-ver="${k}" ${hOcultos.has(k) ? '' : 'checked'} aria-label="Incluir ${APARTADOS_HOJA[k]}"></label>
      <span>${APARTADOS_HOJA[k]}${llenos.has(k) ? '' : h` <small class="muted">· sin datos, no sale</small>`}</span>
      <button type="button" class="ico-btn" data-ord="-1" aria-label="Subir ${APARTADOS_HOJA[k]}" ${i ? '' : 'disabled'}>↑</button><button type="button" class="ico-btn" data-ord="1" aria-label="Bajar ${APARTADOS_HOJA[k]}" ${i < hOrden.length - 1 ? '' : 'disabled'}>↓</button></li>`)}`);
  };
  pintarHOrden();
  $('#hoja-bloques').addEventListener('focusin', () => pintarHOrden(), { once: true });
  $('#hoja-bloques > legend')?.addEventListener('click', () => setTimeout(pintarHOrden, 0));
  $('#h-orden').addEventListener('click', (e) => {
    const b = e.target.closest('[data-ord]'); if (!b) return;
    const k = b.closest('li').dataset.k, i = hOrden.indexOf(k), j = i + Number(b.dataset.ord);
    if (j < 0 || j >= hOrden.length) return;
    [hOrden[i], hOrden[j]] = [hOrden[j], hOrden[i]]; pintarHOrden();
    $(`#h-orden [data-k="${k}"] [data-ord="${b.dataset.ord}"]`)?.focus();
  });
  $('#h-orden').addEventListener('change', (e) => {
    const c = e.target.closest('[data-ver]'); if (!c) return;
    if (c.checked) hOcultos.delete(c.dataset.ver); else hOcultos.add(c.dataset.ver);
    c.closest('li').classList.toggle('oculto-h', !c.checked);
  });
  $('#h-orden-serie').onclick = () => { hOrden = Object.keys(APARTADOS_HOJA); hOcultos = new Set(); pintarHOrden(); };

  // Contra rider (PDF): se sube al guardar la hoja
  let crActual = orig?.contraRider || null, crNuevo = null, crQuitar = false;
  const pintarCR = () => {
    const info = crNuevo ? { nombre: crNuevo.name, bytes: crNuevo.size } : (crQuitar ? null : crActual);
    setHTML($('#cr-estado'), info ? h`${crNuevo ? 'Se adjuntará' : 'Adjunto'}: <strong>${info.nombre}</strong> <span class="muted">(${Math.round(info.bytes / 1024)} KB)</span> <button type="button" class="btn sm ghost danger" id="cr-quitar">Quitar</button>` : h`<span class="muted">Sin contra rider adjunto.</span>`);
    $('#cr-txt').textContent = info ? 'Cambiar PDF' : 'Adjuntar PDF';
  };
  pintarCR();
  $('#cr-file').onchange = (e) => {
    const f = e.target.files[0]; e.target.value = ''; if (!f) return;
    if (!esPdf(f)) return toast('Tiene que ser un PDF', 'error');
    if (f.size > MAX_CR) return toast('El PDF pesa más de 10 MB. Comprímelo y vuelve a intentarlo.', 'error');
    crNuevo = f; crQuitar = false; pintarCR(); form.dataset.cambiado = '1';
  };
  $('#cr-estado').onclick = (e) => { if (!e.target.closest('#cr-quitar')) return; if (crNuevo) crNuevo = null; else crQuitar = true; pintarCR(); form.dataset.cambiado = '1'; };
  const guardarContraRider = async (nuevoId, gid) => {
    const oid = state.grupos[gid]?.oficinaId; if (!oid) return;
    const yaAqui = id && orig?.grupoId === gid; // el PDF guardado ya está en esta hoja
    try {
      if (crNuevo) {
        toast('Subiendo el contra rider…');
        const info = await subirContraRider(oid, gid, nuevoId, crNuevo, yaAqui ? crActual : null);
        await actualizarEvento({ oficinaId: oid, grupoId: gid, id: nuevoId }, { contraRider: info });
        if (crActual && !yaAqui && id) await borrarContraRider(orig.oficinaId, orig.grupoId, orig.id, crActual);
      } else if (crQuitar && crActual) {
        if (yaAqui) await borrarContraRider(oid, gid, nuevoId, crActual);
        else if (id) await borrarContraRider(orig.oficinaId, orig.grupoId, orig.id, crActual);
        await actualizarEvento({ oficinaId: oid, grupoId: gid, id: nuevoId }, { contraRider: null });
      } else if (crActual && !yaAqui) {
        // Hoja duplicada o cambiada de banda: el PDF va con ella
        const info = await copiarContraRider(orig, gid, nuevoId, { mover: !!id });
        await actualizarEvento({ oficinaId: oid, grupoId: gid, id: nuevoId }, { contraRider: info });
      }
    } catch (er) { console.error(er); toast('Hoja guardada, pero el contra rider no se pudo guardar: ' + (er.code || er.message), 'aviso'); }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const d = leerFormulario(form);
    d.bloquesOk = leerMarcas(d.bloquesOk);
    d.hojaOrden = [...hOrden]; d.hojaOcultos = [...hOcultos];
    if (!d.grupoId) return toast('Elige la banda', 'error');
    if (!d.titulo) d.titulo = ([d.venue?.nombre, d.ciudad].filter(Boolean).join(' · ') || 'Sin título').slice(0, 200);
    if (!/^\d{4}-\d{2}-\d{2}$/.test(d.fecha)) return toast('Pon una fecha válida', 'error');
    d.venue.lat = d.venue.lat === '' ? null : Number(d.venue.lat);
    d.venue.lng = d.venue.lng === '' ? null : Number(d.venue.lng);
    const fzData = d.fz && editaOfS(state.grupos[d.grupoId]?.oficinaId, 'finanzas') ? { cache: d.fz.cache, condiciones: d.fz.condiciones, entradas: d.fz.entradas, precio: d.fz.precio, porcentaje: d.fz.porcentaje, merch: d.fz.merch, notas: d.fz.notas, gastos: d.gastos || [] } : null;
    delete d.fz; delete d.gastos;
    // Solo los campos conocidos (evita guardar basura)
    const permitidos = ['hojaOrden', 'hojaOcultos', 'documentos', 'titulo', 'fecha', 'ciudad', 'tipo', 'estado', 'venue', 'promotor', 'horario', 'viajes', 'hotel', 'habitaciones', 'catering', 'backline', 'merch', 'invitados', 'party', 'contactos', 'lugares', 'notas', 'cartel', 'cartelNotas', 'entradas', 'hosp', 'riderId', 'tecnicaExtra', 'show', 'prensa', 'emergencias', 'merchDet', 'bloquesOk'];
    if (d.entradas?.puntosVenta) d.entradas.puntosVenta = safeUrl(d.entradas.puntosVenta) || '';
    if (d.hotel?.web) d.hotel.web = safeUrl(d.hotel.web) || '';
    ['boca', 'fondo', 'altura', 'clearance'].forEach((k) => { if (d.venue && d.venue[k] === '') delete d.venue[k]; });
    const limpio = Object.fromEntries(permitidos.map((k) => [k, d[k] ?? '']));
    if (id && orig?.avance) limpio.avance = orig.avance; // conservar el resumen del advance
    if (crActual && !crQuitar) limpio.contraRider = crActual;
    Object.assign(limpio, Rec.leerForm(form, ev, ofRec));
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try {
      const nuevoId = await guardarEvento(id ? orig : null, d.grupoId, limpio, fzData);
      await guardarContraRider(nuevoId, d.grupoId);
      toast('Hoja de ruta guardada');
      ir('/evento/' + nuevoId);
    } catch (er) {
      console.error(er); toast('No se pudo guardar: ' + er.message, 'error'); btn.disabled = false;
    }
  };
}

// ---------- Directorio ----------
function dirDisponible() { return veApart('directorio') && (state.directorio[state.vista] || []).length > 0; }
function aplicarDir(ev, f) {
  if (f.categoria === 'hotel') ev.hotel = { nombre: f.nombre, direccion: [f.direccion, f.ciudad].filter(Boolean).join(', '), telefono: f.telefono || '', dirId: f.id };
  else {
    ev.venue = { nombre: f.nombre, direccion: f.direccion || '', aforo: f.aforo || '', contacto: [f.contacto, f.telefono].filter(Boolean).join(', '), carga: (f.tecnica || '').slice(0, 300), lat: f.lat ?? null, lng: f.lng ?? null, dirId: f.id };
    ev.ciudad = f.ciudad || ev.ciudad || '';
    if (f.categoria === 'festival') ev.tipo = 'festival';
    if (f.categoria === 'ensayo') ev.tipo = 'ensayo';
  }
}
async function elegirDelDirectorio(cats) {
  const todas = (state.directorio[state.vista] || []);
  const lista = todas.filter((f) => cats.includes(f.categoria));
  const pintar = (q) => {
    const t = normaliza(q);
    const r = (lista.length ? lista : todas).filter((f) => !t || normaliza(f.nombre + ' ' + (f.ciudad || '')).includes(t)).slice(0, 60);
    return r.length ? r.map((f) => h`<button type="button" class="opcion" data-id="${f.id}"><strong>${f.nombre}</strong> <span class="muted">${[CAT_DIR_UNO[f.categoria], f.ciudad].filter(Boolean).join(', ')}</span></button>`) : h`<p class="muted">Nada con ese nombre.</p>`;
  };
  return new Promise((resolve) => {
    let elegida = null;
    modal({
      titulo: 'Elegir del directorio',
      cuerpo: h`<input id="m-buscar" type="search" placeholder="Buscar por nombre o ciudad…"><div class="opciones lista-dir" id="m-lista">${pintar('')}</div>`,
      botones: [{ txt: 'Cancelar', val: null }]
    }).then(() => resolve(elegida));
    const box = document.querySelector('.modal');
    box.querySelector('#m-buscar').addEventListener('input', (e) => setHTML(box.querySelector('#m-lista'), pintar(e.target.value)));
    box.querySelector('#m-lista').addEventListener('click', (e) => {
      const b = e.target.closest('[data-id]'); if (!b) return;
      elegida = todas.find((f) => f.id === b.dataset.id);
      box.querySelector('[data-i="0"]').click();
    });
  });
}

// ---------- Horarios: duración entre inicio y fin (cruza medianoche) ----------
export function duracionMin(a, b) {
  const m = (t) => { const x = /^(\d{1,2}):(\d{2})$/.exec(t || ''); return x ? +x[1] * 60 + +x[2] : null; };
  const i = m(a), f = m(b); if (i === null || f === null) return 0;
  return (f - i + 1440) % 1440;
}
const tramo = (a, b) => (a ? `${a}${b ? '–' + b : ''}${duracionMin(a, b) ? ` (${duracionMin(a, b)}′)` : ''}` : '—');
const bl = (v) => (v === 'banda' ? 'Banda' : v === 'local' ? 'Local' : '—');

// ---------- Novedades (cambios desde la última visita, guardado en este dispositivo) ----------
// Se guarda por persona (en un dispositivo compartido cada uno tiene sus propias novedades)
// Marca de tiempo en milisegundos: dos cambios en el mismo segundo no se confunden
const ms = (ts) => (ts?.seconds ? ts.seconds * 1000 + Math.floor((ts.nanoseconds || 0) / 1e6) : 0);
let vistosDe = null, vistos = {};
function cargarVistos() { if (vistosDe !== state.email) { vistosDe = state.email; vistos = store.get('vistos2:' + state.email, {}); } }
function novedad(ev) {
  cargarVistos();
  const t = ms(ev.updatedAt);
  if (!t || ev.updatedBy === state.email) return '';
  if (vistos[ev.id] === undefined) return (ms(ev.createdAt) || t) > Date.now() - 7 * 864e5 && ev.createdBy !== state.email ? 'Nueva' : '';
  return t > vistos[ev.id] ? 'Actualizada' : '';
}
function marcarVisto(ev) { cargarVistos(); const t = ms(ev.updatedAt); if (t) { vistos[ev.id] = t; store.set('vistos2:' + state.email, vistos); } }

// ---------- Hoy ----------
function bannerHoy(ev) {
  const ahora = new Date(), min = ahora.getHours() * 60 + ahora.getMinutes();
  const items = (ev.horario || []).filter((x) => /^\d{1,2}:\d{2}$/.test(x.hora || '')).map((x) => ({ ...x, m: Number(x.hora.split(':')[0]) * 60 + Number(x.hora.split(':')[1]) }));
  const sig = items.find((x) => x.m >= min);
  const falta = sig ? sig.m - min : null;
  return h`<a class="banner-hoy" href="#/evento/${ev.id}" style="--gc:${colorGrupo(ev)}">
    <span class="badge b-hoy">HOY</span><div><strong>${ev.titulo}</strong><small>${[nombresGrupos(ev)[0], ev.venue?.nombre, ev.ciudad].filter(Boolean).join(', ')}</small></div>
    ${sig ? h`<div class="hoy-sig"><time>${sig.hora}</time><span>${sig.actividad}</span><small>${falta < 60 ? `en ${falta} min` : `en ${Math.floor(falta / 60)} h ${String(falta % 60).padStart(2, '0')} min`}</small></div>` : ''}
  </a>`;
}

// ---------- Calendario mensual ----------
function desplazarMes(ym, d) { const [y, m] = ym.split('-').map(Number); const f = new Date(y, m - 1 + d, 1); return `${f.getFullYear()}-${String(f.getMonth() + 1).padStart(2, '0')}`; }
function calendario(evs) {
  const [y, m] = mesCal.split('-').map(Number);
  const primero = new Date(y, m - 1, 1), diasMes = new Date(y, m, 0).getDate();
  const hueco = (primero.getDay() + 6) % 7; // semana empieza en lunes
  const hoy = todayISO();
  const celdas = [];
  for (let i = 0; i < hueco; i++) celdas.push(null);
  for (let d = 1; d <= diasMes; d++) celdas.push(`${mesCal}-${String(d).padStart(2, '0')}`);
  return h`<section class="calendario">
    <div class="cal-cab" id="cal-nav"><button type="button" class="ico-btn" data-mes="-1" aria-label="Mes anterior">‹</button><h2>${fmtMes(mesCal + '-01')}</h2><button type="button" class="ico-btn" data-mes="1" aria-label="Mes siguiente">›</button></div>
    <div class="cal-grid">${['L', 'M', 'X', 'J', 'V', 'S', 'D'].map((d) => h`<div class="cal-dia-sem">${d}</div>`)}
      ${celdas.map((f) => !f ? h`<div class="cal-celda vacia"></div>` : h`<div class="cal-celda ${f === hoy ? 'hoy' : ''} ${f < hoy ? 'pasado' : ''}"><span class="cal-num">${Number(f.slice(-2))}</span>
        ${evs.filter((e) => e.fecha === f).map((e) => h`<a class="cal-ev e-${e.estado || 'confirmado'}" href="#/evento/${e.id}" style="--gc:${colorGrupo(e)}" title="${e.titulo}">${nombresGrupos(e)[0] || ''}${e.ciudad ? ' · ' + e.ciudad : ''}</a>`)}</div>`)}
    </div></section>`;
}

