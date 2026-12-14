// Recursos: base de datos de VEHÍCULOS y de MATERIAL (inventario), cada una con su pantalla.
// Cada ficha es de la oficina o de uso exclusivo de una banda (oficinas/{oid}/grupos/{gid}/…): esa solo la ven
// los miembros de la banda y la oficina que la gestiona.
// Fichas con fechas de ITV / seguro y estado; se asignan a las hojas de ruta, avisan de choques
// (el mismo vehículo o material en dos sitios el mismo día) y la furgoneta alimenta la calculadora de viajes.
import { h, setHTML, $, $$, toast, confirmar, ir, normaliza, store, compartirArchivo, fmtFecha, fmtEuro, todayISO, debounce } from '../util.js';
import { ico } from '../iconos.js';
import { state, enVistaLector, editaOf, editaBanda, permisoBanda, veOficina, veMerch, oficinaActiva, guardarRecurso, borrarRecurso, verOfS, editaOfS, editaApart } from '../db.js';
import { campo } from '../form.js';

// ---------- Catálogos ----------
export const TIPOS = {
  vehiculos: {
    titulo: 'Vehículos', uno: 'vehículo', icono: 'camion',
    cats: { furgoneta: 'Furgoneta', coche: 'Coche', camion: 'Camión', autobus: 'Autobús / nightliner', remolque: 'Remolque', otro: 'Otro' },
    estados: { disponible: 'Disponible', taller: 'En taller', baja: 'De baja' }
  },
  material: {
    titulo: 'Material', uno: 'material', icono: 'material',
    cats: { sonido: 'Sonido', iluminacion: 'Iluminación', backline: 'Backline', video: 'Vídeo', escenario: 'Escenario y estructuras', cableado: 'Cableado', energia: 'Energía', merch: 'Merchandising', otro: 'Otro' },
    estados: { ok: 'Operativo', revisar: 'Revisar', averiado: 'Averiado', prestado: 'Prestado', perdido: 'Perdido' }
  }
};
const PROPIEDAD = { propio: 'Propio', alquiler: 'Alquiler', otro: 'Otro' };
const COLOR_ESTADO = { disponible: 'b-confirmado', ok: 'b-confirmado', taller: 'b-provisional', revisar: 'b-provisional', prestado: 'b-provisional', baja: 'b-cancelado', averiado: 'b-cancelado', perdido: 'b-cancelado' };
const filtros = store.get('filtrosRec', { t: 'vehiculos', cat: '', texto: '', de: '' });

// Bandas cuyos recursos se ven en la vista actual
const porNombre = (a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es');
export const bandasVista = (oid = state.vista) => Object.values(state.grupos)
  .filter((g) => (!oid || oid === '__lector' ? !!state.rolBanda[g.id] : g.oficinaId === oid)).sort(porNombre);
// Pestañas comunes de Vehículos, Material y Merchandising (merch solo si alguna banda deja verlo)
export const bandasMerch = () => bandasVista().filter((g) => veMerch(g.oficinaId, g.id));
export function pestanasRecursos(activa) {
  const t = [['vehiculos', 'Vehículos'], ['material', 'Material'], bandasMerch().length && ['merch', 'Merchandising']].filter(Boolean);
  return h`<nav class="pestanas pestanas-rec" aria-label="Vehículos, material y merchandising">${t.map(([k, txt]) => h`<a href="#/${k}" class="${k === activa ? 'activa' : ''}" ${k === activa ? h`aria-current="page"` : ''}>${txt}</a>`)}</nav>`;
}
const deBandas = (tipo, oid) => bandasVista(oid).flatMap((g) => state.recBanda?.[tipo]?.[g.id] || []);
// Todo lo que se ve de una oficina: lo suyo y lo exclusivo de sus bandas (en la vista de banda, solo lo de las bandas)
export const recursosDe = (oid, tipo) => (!oid || oid === '__lector' ? deBandas(tipo, oid) : [...(state[tipo]?.[oid] || []), ...deBandas(tipo, oid)]);
// Lo que puede usar una hoja de ruta: lo de la oficina (si la ve) y lo de su banda; nunca lo de otras bandas
export const recursosEvento = (oid, gid, tipo) => [...(oid && verOfS(oid, 'recursos') ? state[tipo]?.[oid] || [] : []), ...(gid ? state.recBanda?.[tipo]?.[gid] || [] : [])];
export const nombreDuenio = (f) => (f.grupoId ? state.grupos[f.grupoId]?.nombre || 'Banda' : 'Oficina');
const puedeFicha = (f) => (f.grupoId ? permisoBanda(f.oficinaId, f.grupoId, 'recursos') : !enVistaLector() && editaOfS(f.oficinaId || state.vista, 'recursos'));
// Dueños que puede elegir quien crea o mueve una ficha
function duenios() {
  const out = [];
  if (oficinaActiva() && editaApart('recursos')) out.push({ gid: '', oid: state.vista, nombre: `Oficina · ${oficinaActiva().nombre || ''}` });
  bandasVista().filter((g) => permisoBanda(g.oficinaId, g.id, 'recursos')).forEach((g) => out.push({ gid: g.id, oid: g.oficinaId, nombre: `Solo ${g.nombre}` }));
  return out;
}
const puede = () => duenios().length > 0;
const diasHasta = (f) => (f ? Math.round((new Date(f + 'T12:00:00') - new Date(todayISO() + 'T12:00:00')) / 864e5) : null);

// Avisos de ITV, seguro y revisión: vencido o en los próximos 30 días
export function avisosVehiculo(v) {
  return [['itv', 'ITV'], ['seguro', 'Seguro'], ['revision', 'Revisión']].map(([k, t]) => {
    const d = diasHasta(v[k]);
    if (d === null || d > 30) return null;
    return { k, texto: d < 0 ? `${t} caducada` : d === 0 ? `${t} vence hoy` : `${t} vence en ${d} día${d === 1 ? '' : 's'}`, grave: d < 0 };
  }).filter(Boolean);
}
// Uso de un recurso en las hojas de ruta de un día (para detectar choques)
export function usoEnFecha(tipo, id, fecha, salvoEvento) {
  return state.eventos.filter((e) => e.fecha === fecha && e.id !== salvoEvento && (e[tipo] || []).some((x) => x.id === id))
    .map((e) => ({ ev: e, cantidad: tipo === 'material' ? (e.material.find((x) => x.id === id)?.cantidad || 1) : 1 }));
}
export function choquesDe(ev) {
  const out = [];
  (ev.vehiculos || []).forEach((v) => { const u = usoEnFecha('vehiculos', v.id, ev.fecha, ev.id); if (u.length) out.push(`${v.nombre} también va en «${u[0].ev.titulo}»`); });
  (ev.material || []).forEach((m) => {
    const ficha = recursosDe(ev.oficinaId, 'material').find((x) => x.id === m.id);
    const otros = usoEnFecha('material', m.id, ev.fecha, ev.id).reduce((s, x) => s + (+x.cantidad || 1), 0);
    if (ficha && otros + (+m.cantidad || 1) > (+ficha.cantidad || 1)) out.push(`${m.nombre}: se piden ${otros + (+m.cantidad || 1)} y hay ${ficha.cantidad || 1}`);
  });
  return out;
}

function sinOficina(main) {
  setHTML(main, h`<div class="pagina"><h1 class="titulo">${TIPOS[filtros.t].titulo}</h1><div class="vacio">${enVistaLector() ? 'No estás en ninguna banda con vehículos o material propios.' : 'Elige o crea una oficina.'}</div></div>`);
}

// =================== LISTADO ===================
export function lista(params = {}, __, main) {
  if (params.t && TIPOS[params.t]) filtros.t = params.t;
  if (!oficinaActiva() && !(enVistaLector() && bandasVista().length)) return sinOficina(main);
  const T = TIPOS[filtros.t], oid = state.vista, otro = filtros.t === 'vehiculos' ? 'material' : 'vehiculos';
  const bandas = bandasVista();
  if (filtros.de && filtros.de !== 'of' && !bandas.some((g) => g.id === filtros.de)) filtros.de = '';
  if (filtros.de === 'of' && enVistaLector()) filtros.de = '';
  const delAmbito = recursosDe(oid, filtros.t);
  const todas = delAmbito.filter((f) => !filtros.de || (filtros.de === 'of' ? !f.grupoId : f.grupoId === filtros.de));
  if (filtros.cat && !T.cats[filtros.cat]) filtros.cat = '';
  const q = normaliza(filtros.texto);
  const fichas = todas.filter((f) => (!filtros.cat || f.categoria === filtros.cat) &&
    (!q || normaliza([f.nombre, f.matricula, f.marca, f.modelo, f.serie, f.ubicacion, f.flightcase, f.proveedor, f.notas].join(' ')).includes(q)));
  const avisos = filtros.t === 'vehiculos' ? todas.flatMap((v) => avisosVehiculo(v).map((a) => ({ ...a, v }))) : [];
  const valor = filtros.t === 'material' ? todas.reduce((s, m) => s + (+m.valor || 0) * (+m.cantidad || 1), 0) : 0;

  setHTML(main, h`<div class="pagina">
    <div class="titulo-fila"><h1 class="titulo">${T.titulo}</h1>
      ${puede() ? h`<a class="btn primary" href="#/recurso/${filtros.t}/nuevo">${ico('mas1')}<span>Nuevo ${T.uno}</span></a>` : ''}</div>
    ${pestanasRecursos(filtros.t)}
    <p class="muted mini r-intro">${filtros.t === 'vehiculos' ? 'Furgonetas, coches, camiones y remolques.' : 'Inventario de sonido, luces, backline y demás equipo.'}
      ${enVistaLector() ? 'Aquí ves lo de uso exclusivo de tus bandas.' : 'Lo de la oficina lo usan todas sus bandas; lo marcado «Solo …» es exclusivo de esa banda y solo lo ven ella y la oficina.'}
</p>
    ${bandas.length ? h`<div class="chips" id="r-de" aria-label="De quién es"><button type="button" class="chip-btn ${!filtros.de ? 'on' : ''}" data-de="">Todo (${delAmbito.length})</button>
      ${enVistaLector() ? '' : h`<button type="button" class="chip-btn ${filtros.de === 'of' ? 'on' : ''}" data-de="of">Oficina (${delAmbito.filter((f) => !f.grupoId).length})</button>`}
      ${bandas.map((g) => h`<button type="button" class="chip-btn ${filtros.de === g.id ? 'on' : ''}" data-de="${g.id}">${g.nombre} (${delAmbito.filter((f) => f.grupoId === g.id).length})</button>`)}</div>` : ''}
    ${avisos.length ? h`<div class="aviso avisos-rec"><strong>${avisos.length === 1 ? 'Un aviso' : `${avisos.length} avisos`}</strong>
      <ul class="simple">${avisos.map((a) => h`<li><a href="#/recurso/vehiculos/${a.v.id}">${a.v.nombre}</a>: <span class="${a.grave ? 'txt-error' : ''}">${a.texto}</span></li>`)}</ul></div>` : ''}
    <div class="chips" id="r-cats"><button type="button" class="chip-btn ${!filtros.cat ? 'on' : ''}" data-cat="">Todo</button>
      ${Object.entries(T.cats).map(([k, v]) => todas.some((f) => f.categoria === k) ? h`<button type="button" class="chip-btn ${filtros.cat === k ? 'on' : ''}" data-cat="${k}">${v}</button>` : '')}</div>
    <div class="filtros"><label class="buscador">${ico('buscar')}<input id="r-texto" type="search" placeholder="${filtros.t === 'vehiculos' ? 'Buscar nombre, matrícula, proveedor…' : 'Buscar nombre, marca, n.º de serie, flight case…'}" value="${filtros.texto}"></label>
      ${todas.length ? h`<button class="btn sm" type="button" id="r-csv">${ico('compartir')} Exportar CSV</button>` : ''}</div>
    ${valor ? h`<p class="muted mini">Valor del inventario: <strong>${fmtEuro(valor)}</strong> · ${todas.reduce((s, m) => s + (+m.cantidad || 1), 0)} unidades</p>` : ''}
    ${!fichas.length ? h`<div class="vacio">${ico(T.icono, 'xl')}<p>${todas.length ? 'No hay resultados con esos filtros.' : filtros.t === 'vehiculos' ? 'Aún no hay vehículos. Añade la furgoneta, los coches o el camión de la gira.' : 'Aún no hay material. Registra el equipo de sonido, luces, backline o merchandising.'}</p>
      ${puede() && !todas.length ? h`<a class="btn primary" href="#/recurso/${filtros.t}/nuevo">Añadir el primero</a>` : ''}</div>`
    : h`<div class="tarjetas grid">${fichas.map((f) => {
        const av = filtros.t === 'vehiculos' ? avisosVehiculo(f) : [];
        return h`<a class="tarjeta rec" href="#/recurso/${filtros.t}/${f.id}">
          <div class="t-cuerpo">
            <div class="t-top"><span class="badge ${f.grupoId ? 'b-banda' : 'b-oficina'}">${f.grupoId ? `Solo ${nombreDuenio(f)}` : 'Oficina'}</span><span class="badge">${T.cats[f.categoria] || 'Sin tipo'}</span>${f.estado && T.estados[f.estado] ? h`<span class="badge ${COLOR_ESTADO[f.estado] || ''}">${T.estados[f.estado]}</span>` : ''}${av.map((a) => h`<span class="badge ${a.grave ? 'b-cancelado' : 'b-provisional'}">${a.texto}</span>`)}</div>
            <h3>${f.nombre}</h3>
            <p>${filtros.t === 'vehiculos'
              ? [f.matricula, f.plazas ? `${f.plazas} plazas` : '', f.consumo ? `${f.consumo} l/100 km` : '', f.propiedad === 'alquiler' && f.proveedor ? `Alquiler: ${f.proveedor}` : ''].filter(Boolean).join(' · ')
              : [`${f.cantidad || 1} ud.`, [f.marca, f.modelo].filter(Boolean).join(' '), f.flightcase || '', f.ubicacion].filter(Boolean).join(' · ')}</p>
          </div></a>`;
      })}</div>`}
  </div>`);

  const repintar = () => { store.set('filtrosRec', filtros); lista({ t: filtros.t }, __, main); };
  $('#r-de')?.addEventListener('click', (e) => { const b = e.target.closest('[data-de]'); if (b) { filtros.de = b.dataset.de; filtros.cat = ''; repintar(); } });
  $('#r-cats').onclick = (e) => { const b = e.target.closest('[data-cat]'); if (b) { filtros.cat = b.dataset.cat; repintar(); } };
  const buscar = debounce(() => { repintar(); const i = $('#r-texto'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300);
  $('#r-texto').addEventListener('input', (e) => { filtros.texto = e.target.value; buscar(); });
  $('#r-csv')?.addEventListener('click', () => {
    const cols = filtros.t === 'vehiculos'
      ? [['nombre', 'Nombre'], ['de', 'De'], ['categoria', 'Tipo'], ['matricula', 'Matrícula'], ['plazas', 'Plazas'], ['cargaKg', 'Carga (kg)'], ['volumen', 'Volumen (m³)'], ['consumo', 'Consumo (l/100 km)'], ['combustible', 'Combustible'], ['alto', 'Alto (m)'], ['ancho', 'Ancho (m)'], ['largo', 'Largo (m)'], ['mma', 'MMA (kg)'], ['propiedad', 'Propiedad'], ['proveedor', 'Proveedor'], ['telefono', 'Teléfono'], ['itv', 'ITV'], ['seguro', 'Seguro'], ['revision', 'Revisión'], ['estado', 'Estado'], ['notas', 'Notas']]
      : [['nombre', 'Nombre'], ['de', 'De'], ['categoria', 'Categoría'], ['marca', 'Marca'], ['modelo', 'Modelo'], ['serie', 'N.º de serie'], ['cantidad', 'Cantidad'], ['propiedad', 'Propiedad'], ['ubicacion', 'Ubicación'], ['flightcase', 'Flight case'], ['peso', 'Peso (kg)'], ['valor', 'Valor (€)'], ['estado', 'Estado'], ['notas', 'Notas']];
    const esc = (v) => { const s = String(v ?? ''); return /[";\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const csv = '﻿' + [cols.map((c) => c[1]).join(';'), ...todas.map((f) => cols.map(([k]) => esc(k === 'de' ? nombreDuenio(f) : k === 'categoria' ? T.cats[f[k]] || f[k] : k === 'estado' ? T.estados[f[k]] || f[k] : k === 'propiedad' ? PROPIEDAD[f[k]] || f[k] : f[k])).join(';'))].join('\n');
    compartirArchivo(`${filtros.t}-${normaliza(oficinaActiva()?.nombre || 'bandas').replace(/[^a-z0-9]+/g, '-')}.csv`, csv, 'text/csv');
  });
}

// =================== FICHA ===================
export function detalle(tipo, id, main = $('#vista')) {
  const T = TIPOS[tipo]; if (!T) return ir('/vehiculos');
  const f = recursosDe(state.vista, tipo).find((x) => x.id === id);
  if (!f) { setHTML(main, h`<div class="vacio">${state.listo ? 'Ficha no encontrada.' : 'Cargando…'} <a href="#/${tipo}">Volver</a></div>`); return; }
  const dato = (k, v) => (v !== undefined && v !== null && v !== '' ? h`<div class="dato"><span>${k}</span><div>${v}</div></div>` : '');
  const hoy = todayISO();
  const usos = state.eventos.filter((e) => (e[tipo] || []).some((x) => x.id === id)).sort((a, b) => a.fecha.localeCompare(b.fecha));
  const prox = usos.filter((e) => e.fecha >= hoy), pas = usos.filter((e) => e.fecha < hoy).slice(-5).reverse();
  const av = tipo === 'vehiculos' ? avisosVehiculo(f) : [];
  const fechaD = (d) => (d ? fmtFecha(d, { day: 'numeric', month: 'short', year: 'numeric' }) : '');
  setHTML(main, h`<div class="pagina ficha">
    <a href="#/${tipo}" class="volver">${ico('atras')} ${T.titulo}</a>
    <header class="ficha-cab"><div class="avatar rec-av">${ico(T.icono)}</div>
      <div><div class="t-top"><span class="badge ${f.grupoId ? 'b-banda' : 'b-oficina'}">${f.grupoId ? `Solo ${nombreDuenio(f)}` : 'Oficina'}</span><span class="badge">${T.cats[f.categoria] || 'Sin tipo'}</span>${f.estado ? h`<span class="badge ${COLOR_ESTADO[f.estado] || ''}">${T.estados[f.estado] || f.estado}</span>` : ''}</div>
        <h1>${f.nombre}</h1><p class="sub">${tipo === 'vehiculos' ? [f.matricula, f.plazas ? `${f.plazas} plazas` : ''].filter(Boolean).join(' · ') : [[f.marca, f.modelo].filter(Boolean).join(' '), `${f.cantidad || 1} ud.`].filter(Boolean).join(' · ')}</p></div></header>
    ${av.length ? h`<div class="aviso">${av.map((a) => h`<p class="${a.grave ? 'txt-error' : ''}"><strong>${a.texto}</strong></p>`)}</div>` : ''}
    <div class="acciones">${puedeFicha(f) ? h`<a class="btn primary" href="#/recurso/${tipo}/${id}/editar">${ico('editar')}<span>Editar</span></a>
      <button class="btn danger" type="button" id="b-borrar">${ico('borrar')}<span>Borrar</span></button>` : ''}
      ${tipo === 'vehiculos' && f.consumo ? h`<a class="btn" href="#/viajes?vehiculo=${id}">${ico('viajes')}<span>Calcular un viaje</span></a>` : ''}</div>
    <div class="rejilla">
      <section class="caja"><h2>Datos</h2>
        ${tipo === 'vehiculos' ? h`${dato('Matrícula', f.matricula)}${dato('Plazas', f.plazas)}${dato('Carga máxima', f.cargaKg ? `${f.cargaKg} kg` : '')}${dato('Volumen de carga', f.volumen ? `${f.volumen} m³` : '')}
          ${dato('Consumo', f.consumo ? `${f.consumo} l/100 km` : '')}${dato('Combustible', f.combustible)}
          ${dato('Medidas', [f.alto && `${f.alto} m de alto`, f.ancho && `${f.ancho} m de ancho`, f.largo && `${f.largo} m de largo`].filter(Boolean).join(' · '))}${dato('Peso máximo', f.mma ? `${f.mma} kg` : '')}`
        : h`${dato('Marca', f.marca)}${dato('Modelo', f.modelo)}${dato('N.º de serie', f.serie)}${dato('Cantidad', f.cantidad || 1)}${dato('Flight case', f.flightcase)}${dato('Peso', f.peso ? `${f.peso} kg` : '')}
          ${dato('Valor', f.valor ? fmtEuro(+f.valor) + ((+f.cantidad || 1) > 1 ? ` (unidad) · ${fmtEuro(+f.valor * (+f.cantidad || 1))} total` : '') : '')}${dato('Ubicación', f.ubicacion)}`}
      </section>
      <section class="caja"><h2>Propiedad</h2>${dato('De', f.grupoId ? `${nombreDuenio(f)} (uso exclusivo)` : `La oficina${state.oficinas[f.oficinaId]?.nombre ? ' · ' + state.oficinas[f.oficinaId].nombre : ''}`)}${dato('Tipo de propiedad', PROPIEDAD[f.propiedad] || (f.propiedad === 'banda' ? 'De la banda' : ''))}
        ${dato(f.propiedad === 'alquiler' ? 'Empresa de alquiler' : 'Proveedor', f.proveedor)}${dato('Teléfono', f.telefono)}
        ${tipo === 'vehiculos' ? h`${dato('ITV', fechaD(f.itv))}${dato('Seguro', fechaD(f.seguro))}${dato('Próxima revisión', fechaD(f.revision))}` : ''}</section>
      <section class="caja ancha"><h2>En hojas de ruta</h2>
        ${prox.length ? h`<h3>Próximas</h3><ul class="gira">${prox.map((e) => h`<li><a href="#/evento/${e.id}"><time>${fmtFecha(e.fecha, { weekday: 'short', day: 'numeric', month: 'short' })}</time><strong>${e.ciudad || e.titulo}</strong><span class="muted">${state.grupos[e.grupoId]?.nombre || ''}${tipo === 'material' ? ` · ${(e.material.find((x) => x.id === id)?.cantidad) || 1} ud.` : ''}</span></a></li>`)}</ul>` : h`<p class="muted">No está asignado a ninguna fecha próxima. Se asigna al editar una hoja de ruta, en «Vehículos y material».</p>`}
        ${pas.length ? h`<h3>Últimas</h3><ul class="simple mini">${pas.map((e) => h`<li><a href="#/evento/${e.id}">${fmtFecha(e.fecha, { day: 'numeric', month: 'short', year: 'numeric' })} · ${e.ciudad || e.titulo}</a></li>`)}</ul>` : ''}</section>
      ${f.notas ? h`<section class="caja ancha"><h2>Notas</h2><p class="pre">${f.notas}</p></section>` : ''}
    </div></div>`);
  $('#b-borrar')?.addEventListener('click', async () => {
    if (!await confirmar(`Borrar ${T.uno}`, `Se borrará «${f.nombre}». Las hojas de ruta que lo tenían asignado conservarán el nombre.`, 'Borrar', 'danger')) return;
    try { await borrarRecurso(f.oficinaId, tipo, id, f.grupoId || ''); toast('Borrado'); ir('/' + tipo); } catch (e) { toast(e.message, 'error'); }
  });
}

// =================== EDITAR ===================
export function editar(tipo, id, main = $('#vista')) {
  const T = TIPOS[tipo]; if (!T) return ir('/vehiculos');
  const opciones = duenios();
  if (!opciones.length) return ir('/' + tipo);
  const pref = filtros.de && filtros.de !== 'of' ? filtros.de : '';
  const f = id ? recursosDe(state.vista, tipo).find((x) => x.id === id) : { categoria: tipo === 'vehiculos' ? 'furgoneta' : 'sonido', estado: tipo === 'vehiculos' ? 'disponible' : 'ok', propiedad: 'propio', cantidad: 1, grupoId: opciones.some((o) => o.gid === pref) ? pref : opciones[0].gid };
  if (!f) { setHTML(main, h`<div class="vacio">${state.listo ? 'Ficha no encontrada o sin permiso para verla.' : 'Cargando…'} <a href="#/${tipo}">Volver</a></div>`); return; }
  if (id && !puedeFicha(f)) return ir(`/recurso/${tipo}/${id}`);
  // Fichas antiguas «De una banda» guardadas en la oficina: se proponen como exclusivas de esa banda
  const dueno = f.grupoId || (!f.grupoId && f.propiedad === 'banda' && opciones.some((o) => o.gid === f.banda) ? f.banda : '');
  const lista = opciones.some((o) => o.gid === dueno) ? opciones : [{ gid: dueno, nombre: dueno ? `Solo ${state.grupos[dueno]?.nombre || 'banda'}` : 'Oficina' }, ...opciones];
  const sel = (label, name, opciones, val, extra = '') => h`<label class="campo"><span>${label}</span><select name="${name}" ${extra}>${Object.entries(opciones).map(([k, t]) => h`<option value="${k}" ${val === k ? 'selected' : ''}>${t}</option>`)}</select></label>`;
  setHTML(main, h`<div class="pagina">
    <a href="#${id ? `/recurso/${tipo}/${id}` : '/' + tipo}" class="volver">${ico('atras')} Cancelar</a>
    <h1 class="titulo">${id ? `Editar ${T.uno}` : `Nuevo ${T.uno}`}</h1>
    <form id="f-rec" class="form" novalidate>
      <fieldset><legend>Datos</legend><div class="campos">
        <label class="campo full"><span>De quién es</span><select name="duenio" id="r-duenio">${lista.map((o) => h`<option value="${o.gid}" ${o.gid === dueno ? 'selected' : ''}>${o.nombre}</option>`)}</select>
          <small class="muted">Lo de la oficina lo pueden usar todas sus bandas. Lo exclusivo de una banda solo lo ven esa banda y la oficina.</small></label>
        ${campo('Nombre *', 'nombre', f.nombre, { full: true, placeholder: tipo === 'vehiculos' ? 'p. ej. Furgoneta grande' : 'p. ej. Mesa de mezclas X32' })}
        ${sel(tipo === 'vehiculos' ? 'Tipo' : 'Categoría', 'categoria', T.cats, f.categoria)}
        ${sel('Estado', 'estado', T.estados, f.estado)}
        ${tipo === 'vehiculos' ? h`
          ${campo('Matrícula', 'matricula', f.matricula)}${campo('Plazas', 'plazas', f.plazas, { type: 'number' })}
          ${campo('Carga máxima (kg)', 'cargaKg', f.cargaKg, { type: 'number' })}${campo('Volumen de carga (m³)', 'volumen', f.volumen, { type: 'number' })}
          ${campo('Consumo (l/100 km)', 'consumo', f.consumo, { type: 'number' })}
          ${campo('Alto total (m)', 'alto', f.alto, { type: 'number', ph: 'p. ej. 2,55 con baca' })}${campo('Ancho (m, con retrovisores)', 'ancho', f.ancho, { type: 'number', ph: 'p. ej. 2,45' })}
          ${campo('Largo (m, con remolque si lo lleva)', 'largo', f.largo, { type: 'number', ph: 'p. ej. 6,0' })}${campo('Peso máximo autorizado (kg)', 'mma', f.mma, { type: 'number', ph: 'p. ej. 3500' })}
          ${sel('Combustible', 'combustible', { '': '—', Gasóleo: 'Gasóleo', Gasolina: 'Gasolina', Eléctrico: 'Eléctrico', Híbrido: 'Híbrido', GLP: 'GLP' }, f.combustible || '')}`
        : h`
          ${campo('Marca', 'marca', f.marca)}${campo('Modelo', 'modelo', f.modelo)}
          ${campo('N.º de serie', 'serie', f.serie)}${campo('Cantidad', 'cantidad', f.cantidad || 1, { type: 'number' })}
          ${campo('Flight case / bulto', 'flightcase', f.flightcase, { ph: 'p. ej. Case 3' })}${campo('Peso (kg)', 'peso', f.peso, { type: 'number' })}
          ${campo('Valor por unidad (€)', 'valor', f.valor, { type: 'number' })}${campo('Ubicación', 'ubicacion', f.ubicacion, { ph: 'Almacén, local de ensayo…' })}`}
      </div></fieldset>
      <fieldset><legend>Propiedad${tipo === 'vehiculos' ? ' y documentación' : ''}</legend><div class="campos">
        ${sel('Tipo de propiedad', 'propiedad', PROPIEDAD, PROPIEDAD[f.propiedad] ? f.propiedad : 'propio')}
        ${campo('Proveedor / empresa de alquiler', 'proveedor', f.proveedor)}${campo('Teléfono', 'telefono', f.telefono, { type: 'tel' })}
        ${tipo === 'vehiculos' ? h`${campo('ITV hasta', 'itv', f.itv, { type: 'date' })}${campo('Seguro hasta', 'seguro', f.seguro, { type: 'date' })}${campo('Próxima revisión', 'revision', f.revision, { type: 'date' })}` : ''}
      </div>${tipo === 'vehiculos' ? h`<p class="muted mini">Te avisaremos 30 días antes de que caduquen la ITV, el seguro o la revisión.</p>` : ''}</fieldset>
      <fieldset><legend>Notas</legend>${campo('Notas', 'notas', f.notas, { type: 'textarea', full: true, rows: 3 })}</fieldset>
      <div class="barra-guardar"><a class="btn ghost" href="#${id ? `/recurso/${tipo}/${id}` : '/' + tipo}">Cancelar</a><button class="btn primary" type="submit">${ico('guardar')}<span>Guardar</span></button></div>
    </form></div>`);
  const form = $('#f-rec');
  form.onsubmit = async (e) => {
    e.preventDefault();
    const d = {};
    $$('[name]', form).forEach((el) => { d[el.name] = el.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value.trim(); });
    if (!d.nombre) return toast('Pon el nombre', 'error');
    if (d.nombre.length > 200) return toast('El nombre es demasiado largo', 'error');
    const gid = d.duenio || ''; delete d.duenio; d.banda = '';
    const oidDest = gid ? state.grupos[gid]?.oficinaId : (f.grupoId ? f.oficinaId : state.vista) || state.vista;
    if (tipo === 'material' && (!d.cantidad || d.cantidad < 1)) d.cantidad = 1;
    const b = form.querySelector('[type=submit]'); b.disabled = true;
    if (id && (f.oficinaId || oidDest) !== oidDest) { b.disabled = false; return toast('Solo se puede pasar a una banda de la misma oficina', 'error'); }
    try { const nid = await guardarRecurso(oidDest, tipo, id, d, gid, id ? { gid: f.grupoId || '' } : null); toast('Guardado'); ir(`/recurso/${tipo}/${nid}`); }
    catch (er) { toast('No se pudo guardar: ' + er.message, 'error'); b.disabled = false; }
  };
}

// =================== EN LA HOJA DE RUTA ===================
// Formulario: elegir vehículos y material de la oficina y los exclusivos de la banda de la hoja
const puedeElegir = (oid, gid) => !!oid && (verOfS(oid, 'recursos') || !!(gid && permisoBanda(oid, gid, 'hojas')));
export function seccionForm(ev, oid) {
  const gid = ev.grupoId || '';
  const puedeVer = puedeElegir(oid, gid);
  const vs = puedeVer ? recursosEvento(oid, gid, 'vehiculos').filter((v) => v.estado !== 'baja' || (ev.vehiculos || []).some((x) => x.id === v.id)) : [];
  const ms = puedeVer ? recursosEvento(oid, gid, 'material') : [];
  const de = (x) => (x.grupoId ? ' · solo esta banda' : '');
  const elegidosV = new Set((ev.vehiculos || []).map((x) => x.id));
  const cant = Object.fromEntries((ev.material || []).map((x) => [x.id, x.cantidad || 1]));
  if (!puedeVer) {
    return (ev.vehiculos?.length || ev.material?.length) ? h`<fieldset id="rec-form" data-solo-lectura="1"><legend>Vehículos y material</legend><p class="muted mini">Los asigna la oficina.</p>
      <p>${(ev.vehiculos || []).map((v) => v.nombre).join(', ')}</p><p>${(ev.material || []).map((m) => `${m.cantidad || 1} × ${m.nombre}`).join(', ')}</p></fieldset>` : '';
  }
  return h`<fieldset id="rec-form"><legend>Vehículos y material</legend>
    ${!vs.length && !ms.length ? h`<p class="muted">Aún no hay vehículos ni material de la oficina o de esta banda. Añádelos en Más → <a href="#/vehiculos">Vehículos</a> o <a href="#/material">Material</a>.</p>` : ''}
    ${vs.length ? h`<h3 class="sub3">Vehículos</h3><div class="rec-elegir">${vs.map((v) => h`<label class="opcion"><input type="checkbox" data-veh="${v.id}" ${elegidosV.has(v.id) ? 'checked' : ''}>
        <span><strong>${v.nombre}</strong> <span class="muted">${[v.matricula, v.plazas ? v.plazas + ' plazas' : '', v.estado === 'taller' ? 'en taller' : ''].filter(Boolean).join(' · ')}${de(v)}</span></span></label>`)}</div>` : ''}
    ${ms.length ? h`<h3 class="sub3">Material</h3>
      <label class="buscador mini-buscador">${ico('buscar')}<input type="search" id="rec-buscar" placeholder="Filtrar material…"></label>
      <div class="rec-elegir rec-mat">${ms.map((m) => h`<label class="opcion" data-txt="${normaliza([m.nombre, m.marca, m.modelo, m.flightcase, m.categoria].join(' '))}"><input type="checkbox" data-mat="${m.id}" ${cant[m.id] ? 'checked' : ''}>
        <span><strong>${m.nombre}</strong> <span class="muted">${[TIPOS.material.cats[m.categoria], m.flightcase || '', `hay ${m.cantidad || 1}`].filter(Boolean).join(' · ')}${de(m)}</span></span>
        <input type="number" min="1" max="${m.cantidad || 1}" value="${cant[m.id] || 1}" data-cant="${m.id}" aria-label="Cantidad de ${m.nombre}" class="rec-cant"></label>`)}</div>` : ''}
    <p class="muted mini" id="rec-choques" aria-live="polite"></p>
  </fieldset>`;
}
export function activarForm(form, ev, oid) {
  const box = form.querySelector('#rec-form'); if (!box || box.dataset.soloLectura) return;
  const revisar = () => {
    const fecha = form.elements.fecha?.value || ev.fecha;
    const prueba = { ...ev, ...leerForm(form, ev, oid), fecha, oficinaId: oid, id: ev.id };
    const ch = choquesDe(prueba);
    const p = box.querySelector('#rec-choques');
    p.textContent = ch.length ? '⚠ ' + ch.join(' · ') : '';
    p.classList.toggle('txt-error', ch.length > 0);
  };
  box.addEventListener('change', revisar);
  form.elements.fecha?.addEventListener('change', revisar);
  box.querySelector('#rec-buscar')?.addEventListener('input', (e) => {
    const q = normaliza(e.target.value);
    box.querySelectorAll('.rec-mat .opcion').forEach((l) => { l.hidden = !!q && !l.dataset.txt.includes(q); });
  });
  revisar();
}
export function leerForm(form, ev, oid) {
  const box = form.querySelector('#rec-form');
  if (!box || box.dataset.soloLectura) return { vehiculos: ev.vehiculos || [], material: ev.material || [] };
  const gid = form.elements.grupoId?.value || ev.grupoId || '';
  const vs = recursosEvento(oid, gid, 'vehiculos'), ms = recursosEvento(oid, gid, 'material');
  const vehiculos = [...box.querySelectorAll('[data-veh]:checked')].map((c) => vs.find((v) => v.id === c.dataset.veh)).filter(Boolean)
    .map((v) => ({ id: v.id, nombre: v.nombre, matricula: v.matricula || '', plazas: v.plazas || '', ...(v.grupoId ? { banda: 1 } : {}) }));
  const material = [...box.querySelectorAll('[data-mat]:checked')].map((c) => {
    const m = ms.find((x) => x.id === c.dataset.mat); if (!m) return null;
    const n = Math.max(1, Math.min(+box.querySelector(`[data-cant="${m.id}"]`).value || 1, 999));
    return { id: m.id, nombre: m.nombre, cantidad: n, flightcase: m.flightcase || '', categoria: m.categoria || '', ...(m.grupoId ? { banda: 1 } : {}) };
  }).filter(Boolean);
  return { vehiculos, material };
}
// Ficha de la hoja de ruta: lo que va en la furgoneta (lo ve también la banda)
export function seccionDetalle(ev) {
  if (!ev.vehiculos?.length && !ev.material?.length) return '';
  const visibles = new Set(recursosDe(ev.oficinaId, 'vehiculos').map((x) => x.id));
  const ch = verOfS(ev.oficinaId, 'recursos') ? choquesDe(ev) : [];
  const porCase = {};
  (ev.material || []).forEach((m) => { (porCase[m.flightcase || 'Sin case'] ||= []).push(m); });
  return h`<section class="caja ancha" id="rec-hoja"><h2>Vehículos y material</h2>
    ${ch.length ? h`<div class="aviso"><strong>Choques de recursos ese día:</strong> ${ch.join(' · ')}</div>` : ''}
    ${ev.vehiculos?.length ? h`<ul class="contactos">${ev.vehiculos.map((v) => h`<li>${visibles.has(v.id) ? h`<a href="#/recurso/vehiculos/${v.id}"><strong>${v.nombre}</strong></a>` : h`<strong>${v.nombre}</strong>`} <span class="muted">${[v.matricula, v.plazas ? v.plazas + ' plazas' : ''].filter(Boolean).join(' · ')}</span></li>`)}</ul>` : ''}
    ${ev.material?.length ? h`<h3>Lista de carga (${ev.material.reduce((s, m) => s + (+m.cantidad || 1), 0)} bultos)</h3>
      <div class="lista-carga">${Object.entries(porCase).map(([c, ms]) => h`<div><strong class="mini">${c}</strong><ul class="checklist">${ms.map((m) => h`<li><label><input type="checkbox" data-carga="${m.id}"> ${m.cantidad > 1 ? `${m.cantidad} × ` : ''}${m.nombre}</label></li>`)}</ul></div>`)}</div>
      <p class="muted mini">Marca lo que ya va cargado (se recuerda en este dispositivo).</p>` : ''}
  </section>`;
}
export function activarDetalle(ev) {
  const box = $('#rec-hoja'); if (!box) return;
  const k = `carga:${ev.id}`; const hechos = new Set(store.get(k, []));
  box.querySelectorAll('[data-carga]').forEach((c) => { c.checked = hechos.has(c.dataset.carga); });
  box.addEventListener('change', (e) => {
    const c = e.target.closest('[data-carga]'); if (!c) return;
    c.checked ? hechos.add(c.dataset.carga) : hechos.delete(c.dataset.carga); store.set(k, [...hechos]);
  });
}
