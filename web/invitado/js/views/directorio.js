// Directorio de sitios (de la oficina, o de una banda con ?banda=<id>): hoteles, salas, festivales, locales de ensayo y restaurantes.
// Fichas con notas (con fecha y autor), filtros, enlace a Google Maps, uso en hojas de ruta e importación desde Google Maps.
import { h, setHTML, $, $$, toast, confirmar, ir, normaliza, safeUrl, telHref, store, compartirArchivo, fmtFecha, debounce } from '../util.js';
import { ico } from '../iconos.js';
import { state, enVistaLector, oficinaActiva, directorioDe, veDirBanda, editaDirBanda, esStaffDe, dirOficinaVisible, compartirDirOficina, guardarFichaDir, borrarFichaDir, notaDir, borrarNotaDir, importarDirectorio, editaOfS, editaApart } from '../db.js';
import { CATEGORIAS_DIR, CAT_DIR_UNO } from '../catalogos.js';
import { campo } from '../form.js';
import { gmapsLugar, geocodificar } from '../geo.js';
import { leerArchivo, desdeEnlaces, esDuplicado, aCSV } from '../importar.js';

const filtros = store.get('filtrosDir', { cat: '', texto: '', ciudad: '' });
// Color de cada categoría: variables de css/estilos.css (--cat-*)
const COLORES = Object.fromEntries(['sala', 'festival', 'hotel', 'ensayo', 'restaurante', 'otro'].map((k) => [k, `var(--cat-${k})`]));
const estrellas = (n) => (n ? '★'.repeat(n) + '☆'.repeat(5 - n) : '');
// Ámbito: el directorio de la oficina activa, el de una banda (params.banda)
// o, para un integrante, el de la oficina cuando se lo comparte (params.oficina, solo lectura)
const nombreOficina = (oid) => state.oficinas[oid]?.nombre || Object.values(state.grupos).find((g) => g.oficinaId === oid)?.oficinaNombre || 'la oficina';
const misBandasDir = () => Object.values(state.grupos).filter((g) => veDirBanda(g.id)).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
function ambito(params = {}) {
  if (params.oficina && !esStaffDe(params.oficina)) {
    const oid = params.oficina;
    if (!dirOficinaVisible(oid)) return Object.values(state.grupos).some((g) => g.oficinaId === oid && g.dirOficina) ? { cargando: true } : { sinOficina: true };
    const nombre = nombreOficina(oid);
    return { gid: '', oid, nombre, fichas: directorioDe(oid), ve: true, puede: false, q: '?oficina=' + encodeURIComponent(oid), titulo: 'Directorio de ' + nombre, compartido: true };
  }
  let banda = params.banda;
  if (!banda && (enVistaLector() || !oficinaActiva())) banda = misBandasDir()[0]?.id;
  const gid = banda && state.grupos[banda] ? banda : '';
  if (banda && !gid) return { cargando: true };
  if (gid) {
    const g = state.grupos[gid];
    return { gid, oid: g.oficinaId, nombre: g.nombre, fichas: directorioDe(g.oficinaId, gid), ve: veDirBanda(gid), puede: editaDirBanda(gid), q: '?banda=' + encodeURIComponent(gid), titulo: 'Directorio de ' + g.nombre };
  }
  const of = oficinaActiva();
  if (!of) return { sinOficina: true };
  return { gid: '', oid: state.vista, nombre: of.nombre, fichas: directorioDe(state.vista), ve: true, puede: editaApart('directorio'), q: '', titulo: 'Directorio' };
}
// Pestañas: la oficina ve su directorio y el de cada banda; el integrante, el de su banda y el de la oficina si se lo comparte
function pestanasDir(A) {
  const t = [];
  if (!enVistaLector() && oficinaActiva()) {
    t.push(['', 'Oficina']);
    misBandasDir().filter((g) => g.oficinaId === state.vista).forEach((g) => t.push(['?banda=' + encodeURIComponent(g.id), g.nombre]));
  } else {
    misBandasDir().forEach((g) => t.push(['?banda=' + encodeURIComponent(g.id), g.nombre]));
    [...new Set(misBandasDir().map((g) => g.oficinaId))].filter((o) => dirOficinaVisible(o)).forEach((o) => t.push(['?oficina=' + encodeURIComponent(o), 'Oficina · ' + nombreOficina(o)]));
  }
  if (t.length < 2) return '';
  return h`<nav class="pestanas pestanas-rec" aria-label="Directorios">${t.map(([q, txt]) => h`<a href="#/directorio${q}" class="${q === A.q ? 'activa' : ''}" ${q === A.q ? h`aria-current="page"` : ''}>${txt}</a>`)}</nav>`;
}
const parar = (A, main) => {
  if (A.cargando) { setHTML(main, h`<div class="vacio">${state.listo ? 'Banda no encontrada o sin acceso.' : 'Cargando…'} <a href="#/grupos">Volver</a></div>`); return true; }
  if (A.sinOficina) { sinOficina(main); return true; }
  return false;
};

// La oficina elige con qué bandas comparte su directorio (ellas solo lo consultan)
function bloqueCompartir() {
  const bandas = Object.values(state.grupos).filter((g) => g.oficinaId === state.vista).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
  if (!bandas.length) return '';
  const n = bandas.filter((g) => g.dirOficina).length;
  return h`<details class="perm-det" id="d-compartir"><summary>Compartir con las bandas · <span class="muted">${n ? `${n} de ${bandas.length}` : 'con ninguna'}</span></summary>
    <p class="muted mini">Las bandas marcadas ven este directorio (solo para consultar). No pueden cambiarlo.</p>
    <div class="permisos">${bandas.map((g) => h`<label class="chk"><input type="checkbox" data-compartir="${g.id}" ${g.dirOficina ? 'checked' : ''}> <span>${g.nombre}</span></label>`)}</div></details>`;
}

function sinOficina(main) {
  setHTML(main, h`<div class="pagina"><h1 class="titulo">Directorio</h1><div class="vacio">${enVistaLector() || !esStaffDe(state.vista) ? 'Aún no hay ningún directorio que puedas ver.' : 'Elige o crea una oficina.'}</div></div>`);
}

// =================== LISTADO ===================
export function lista(params, __, main) {
  const A = ambito(params); if (parar(A, main)) return;
  const puede = () => A.puede, q = A.q;
  const todas = A.fichas;
  const t = normaliza(filtros.texto);
  const ciudades = [...new Set(todas.map((f) => f.ciudad).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'es'));
  if (filtros.ciudad && !ciudades.includes(filtros.ciudad)) filtros.ciudad = '';
  const fichas = todas.filter((f) => (!filtros.cat || f.categoria === filtros.cat) && (!filtros.ciudad || f.ciudad === filtros.ciudad) &&
    (!t || normaliza([f.nombre, f.ciudad, f.direccion, f.contacto, f.notas, (f.etiquetas || []).join(' '), (f.notasLog || []).map((n) => n.texto).join(' ')].join(' ')).includes(t)));
  const cuenta = (c) => todas.filter((f) => f.categoria === c).length;

  setHTML(main, h`<div class="pagina">
    <div class="titulo-fila"><h1 class="titulo">${A.titulo}</h1>
      <div class="fila-btn sin-margen">
        ${puede() || todas.length ? h`<details class="menu-acc"><summary class="btn" aria-label="Más opciones" title="Más opciones">⋯</summary><div class="menu-acc-lista">
          ${puede() ? h`<a href="#/directorio/importar${q}">${ico('mapa')}<span>Importar de Google Maps</span></a>` : ''}
          ${todas.length ? h`<button type="button" id="d-exportar">${ico('compartir')}<span>Exportar CSV</span></button>` : ''}
        </div></details>` : ''}
        ${puede() ? h`<a class="btn primary" href="#/directorio/nuevo${q}">${ico('mas1')}<span>Nuevo</span></a>` : ''}
      </div></div>
    ${pestanasDir(A)}
    ${A.compartido ? h`<p class="muted mini">Directorio de la oficina compartido con tu banda: solo para consultar.</p>` : ''}
    ${!A.gid && !A.compartido && A.puede ? bloqueCompartir() : ''}
    <div class="chips desliza" id="d-cats">
      <button type="button" class="chip-btn ${!filtros.cat ? 'on' : ''}" data-cat="">Todo (${todas.length})</button>
      ${Object.entries(CATEGORIAS_DIR).map(([k, v]) => cuenta(k) || k !== 'otro' ? h`<button type="button" class="chip-btn ${filtros.cat === k ? 'on' : ''}" data-cat="${k}" style="--cc:${COLORES[k]}">${v} (${cuenta(k)})</button>` : '')}
    </div>
    <div class="filtros en-linea">
      <label class="buscador">${ico('buscar')}<input id="d-texto" type="search" placeholder="Buscar nombre, ciudad, contacto, notas…" value="${filtros.texto}"></label>
      ${ciudades.length > 1 ? h`<select id="d-ciudad"><option value="">Ciudad: todas</option>${ciudades.map((c) => h`<option ${filtros.ciudad === c ? 'selected' : ''}>${c}</option>`)}</select>` : ''}
    </div>
    ${!state.listo ? h`<div class="vacio">Cargando…</div>` : !fichas.length ? h`<div class="vacio">${ico('lugares', 'xl')}<p>${todas.length ? 'No hay resultados con esos filtros.' : 'El directorio está vacío.'}</p>${A.gid && !todas.length ? h`<p class="muted mini">Guarda aquí las salas, hoteles, restaurantes y locales de ensayo de la banda. Lo ven y lo editan sus integrantes y la oficina.</p>` : ''}
      ${puede() && !todas.length ? h`<p><a class="btn primary" href="#/directorio/nuevo${q}">Añadir el primero</a> <a class="btn" href="#/directorio/importar${q}">Importar de Google Maps</a></p>` : ''}</div>`
    : h`<div class="tarjetas grid">${fichas.map((f) => h`<a class="tarjeta dir" href="#/directorio/${f.id}${q}" style="--gc:${COLORES[f.categoria] || COLORES.otro}">
        <div class="t-cuerpo">
          <div class="t-top"><span class="badge" style="color:${COLORES[f.categoria] || COLORES.otro}">${CAT_DIR_UNO[f.categoria] || 'Sin categoría'}</span>${f.valoracion ? h`<span class="estrellas">${estrellas(f.valoracion)}</span>` : ''}</div>
          <h3>${f.nombre}</h3>
          <p>${[f.ciudad, f.aforo ? 'Aforo ' + f.aforo : '', f.contacto].filter(Boolean).join(', ')}</p>
          ${(f.notasLog || [])[0] || f.notas ? h`<p class="t-grupos">📝 ${(f.notasLog || [])[0]?.texto || f.notas}</p>` : ''}
        </div></a>`)}</div>`}
  </div>`);

  const repintar = () => { store.set('filtrosDir', filtros); lista(params, __, main); };
  $('#d-compartir')?.addEventListener('change', async (e) => {
    const c = e.target.closest('[data-compartir]'); if (!c) return;
    try { await compartirDirOficina(c.dataset.compartir, c.checked); toast(c.checked ? 'Directorio compartido con la banda' : 'La banda ya no ve el directorio de la oficina'); }
    catch (er) { c.checked = !c.checked; toast(er.message, 'error'); }
  });
  $('#d-cats').onclick = (e) => { const b = e.target.closest('[data-cat]'); if (b) { filtros.cat = b.dataset.cat; repintar(); } };
  const buscar = debounce(() => { repintar(); const i = $('#d-texto'); i.focus(); i.setSelectionRange(i.value.length, i.value.length); }, 300);
  $('#d-texto').addEventListener('input', (e) => { filtros.texto = e.target.value; buscar(); });
  $('#d-ciudad')?.addEventListener('change', (e) => { filtros.ciudad = e.target.value; repintar(); });
  $('#d-exportar')?.addEventListener('click', () => {
    const nombre = `directorio-${normaliza(A.nombre || 'oficina').replace(/[^a-z0-9]+/g, '-')}.csv`;
    compartirArchivo(nombre, aCSV(fichas, CAT_DIR_UNO), 'text/csv');
  });
}

// =================== FICHA ===================
export function detalle(id, params = {}, main = $('#vista')) {
  const A = ambito(params); if (A.cargando) return parar(A, main);
  const q = A.q;
  const f = A.gid ? A.fichas.find((x) => x.id === id) : (state.directorio[state.vista] || []).find((x) => x.id === id) || Object.values(state.directorio).flat().find((x) => x.id === id);
  if (!f) { setHTML(main, h`<div class="vacio">${state.listo ? 'Ficha no encontrada.' : 'Cargando…'} <a href="#/directorio${q}">Volver</a></div>`); return; }
  const ed = A.gid ? A.puede : editaOfS(f.oficinaId, 'directorio');
  const dato = (k, v) => (v ? h`<div class="dato"><span>${k}</span><div>${v}</div></div>` : '');
  const usos = state.eventos.filter((e) => e.venue?.dirId === f.id || e.hotel?.dirId === f.id || (e.venue?.nombre && e.venue.nombre === f.nombre) || (e.hotel?.nombre && e.hotel.nombre === f.nombre));
  setHTML(main, h`<div class="pagina ficha" style="--gc:${COLORES[f.categoria] || COLORES.otro}">
    <a href="#/directorio${q}" class="volver">${ico('atras')} ${A.gid || A.compartido ? A.titulo : 'Directorio'}</a>
    <header class="ficha-cab"><div>
      <div class="t-top"><span class="badge">${CAT_DIR_UNO[f.categoria] || 'Sin categoría'}</span>${f.valoracion ? h`<span class="estrellas">${estrellas(f.valoracion)}</span>` : ''}${(f.etiquetas || []).map((e) => h`<span class="badge">${e}</span>`)}</div>
      <h1>${f.nombre}</h1><p class="sub">${[f.direccion, f.ciudad].filter(Boolean).join(', ')}</p></div></header>
    <div class="acciones">
      ${ed ? h`<a class="btn primary" href="#/directorio/${f.id}/editar${q}">${ico('editar')}<span>Editar</span></a>` : ''}
      <a class="btn" target="_blank" rel="noopener" href="${safeUrl(gmapsLugar({ nombre: f.nombre, direccion: [f.direccion, f.ciudad].filter(Boolean).join(', '), lat: f.lat, lng: f.lng, url: f.url }))}">${ico('mapa')}<span>Google Maps</span></a>
      ${!A.gid && ed && ['sala', 'festival', 'ensayo', 'hotel'].includes(f.categoria) ? h`<a class="btn" href="#/evento/nuevo?dir=${f.id}">${ico('eventos')}<span>Usar en hoja de ruta</span></a>` : ''}
      ${f.lat ? h`<a class="btn" href="#/lugares">${ico('lugares')}<span>Cerca</span></a>` : ''}
      ${ed ? h`<button class="btn danger" type="button" id="b-borrar">${ico('borrar')}<span>Borrar</span></button>` : ''}
    </div>
    <div class="rejilla">
      <section class="caja"><h2>Datos</h2>
        ${dato('Contacto', f.contacto)}${dato('Teléfono', f.telefono ? h`<a class="link-ico" href="${telHref(f.telefono)}">${ico('tel')}${f.telefono}</a>` : '')}
        ${dato('Email', f.email ? h`<a class="link-ico" href="mailto:${f.email}">${ico('mail')}${f.email}</a>` : '')}
        ${dato('Web', safeUrl(f.web) ? h`<a target="_blank" rel="noopener" href="${safeUrl(f.web)}">${f.web}</a>` : '')}
        ${dato('Aforo', f.aforo)}${dato('Fechas', f.fechas)}${dato('Precio', f.precio)}
        ${dato('Lista de origen', f.lista)}
      </section>
      ${f.tecnica ? h`<section class="caja"><h2>${f.categoria === 'hotel' ? 'Para la banda' : 'Técnica, carga y acceso'}</h2><p class="pre">${f.tecnica}</p></section>` : ''}
      ${f.notas ? h`<section class="caja"><h2>Notas</h2><p class="pre">${f.notas}</p></section>` : ''}
      <section class="caja ancha"><h2>Bitácora de notas</h2>
        ${ed ? h`<form id="f-nota" class="con-btn nota-form"><textarea name="texto" rows="2" placeholder="Añade una nota: «El técnico de sala es Nacho, muy majo», «Pedir factura a nombre de…»"></textarea><button class="btn primary" type="submit">Añadir</button></form>` : ''}
        ${(f.notasLog || []).length ? h`<ul class="bitacora">${f.notasLog.map((n) => h`<li><div class="b-cab"><strong>${n.autor}</strong> <span class="muted">${fmtFecha(n.fecha.slice(0, 10), { day: 'numeric', month: 'short', year: 'numeric' })}</span>
          ${ed && (n.email === state.email || state.esSuper) ? h`<button class="ico-btn danger" type="button" data-borrar-nota="${n.id}" aria-label="Borrar nota">✕</button>` : ''}</div><p class="pre">${n.texto}</p></li>`)}</ul>`
          : h`<p class="muted">Sin notas todavía.</p>`}
      </section>
      ${usos.length ? h`<section class="caja ancha"><h2>Aparece en hojas de ruta</h2><ul class="gira">${usos.map((e) => h`<li><a href="#/evento/${e.id}"><time>${fmtFecha(e.fecha, { day: 'numeric', month: 'short', year: '2-digit' })}</time><strong>${e.titulo}</strong><span class="muted">${state.grupos[e.grupoId]?.nombre || ''}</span></a></li>`)}</ul></section>` : ''}
    </div>
    <p class="muted pie">${f.origen ? 'Importado de ' + f.origen + ' · ' : ''}Actualizado por ${f.updatedBy || '—'}</p>
  </div>`);

  $('#f-nota')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const texto = e.target.elements.texto.value.trim(); if (!texto) return;
    try { await notaDir(f, texto); toast('Nota añadida'); } catch (er) { toast(er.message, 'error'); }
  });
  main.querySelector('.bitacora')?.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-borrar-nota]'); if (!b) return;
    if (await confirmar('Borrar nota', '¿Borrar esta nota?', 'Borrar', 'danger')) { try { await borrarNotaDir(f, b.dataset.borrarNota); } catch (er) { toast(er.message, 'error'); } }
  });
  $('#b-borrar')?.addEventListener('click', async () => {
    if (!await confirmar('Borrar del directorio', `¿Borrar «${f.nombre}»? Las hojas de ruta que lo usan no cambian.`, 'Borrar', 'danger')) return;
    try { await borrarFichaDir(f); toast('Borrado del directorio'); ir('/directorio' + q); } catch (er) { toast(er.message, 'error'); }
  });
}

// =================== EDICIÓN ===================
export function editar(id, params = {}, main = $('#vista')) {
  const A = ambito(params); if (parar(A, main)) return;
  const q = A.q;
  const f = id ? A.fichas.find((x) => x.id === id) : { categoria: params.cat || filtros.cat || 'sala', nombre: params.nombre || '', direccion: params.direccion || '', ciudad: params.ciudad || '', url: params.url || '', lat: params.lat ? Number(params.lat) : null, lng: params.lng ? Number(params.lng) : null, telefono: params.tel || '', web: params.web || '' };
  if (!f) { setHTML(main, h`<div class="vacio">${state.listo ? 'No encontrado' : 'Cargando…'}</div>`); return; }
  if (!A.puede) { ir('/directorio' + q); return; }
  const volver = (id ? '/directorio/' + id : '/directorio') + q;
  setHTML(main, h`<div class="pagina">
    <a href="#${volver}" class="volver">${ico('atras')} Cancelar</a>
    <h1 class="titulo">${id ? 'Editar ficha' : A.gid ? 'Nueva ficha en el directorio de ' + A.nombre : 'Nueva ficha del directorio'}</h1>
    <form id="f-dir" class="form" novalidate>
      <fieldset><legend>Datos</legend><div class="campos">
        ${campo('Tipo', 'categoria', f.categoria || 'otro', { type: 'select', opts: CAT_DIR_UNO })}
        ${campo('Nombre *', 'nombre', f.nombre, { full: true , lugar: 'sitio', rellena: { direccion: 'direccion', ciudad: 'ciudad', lat: 'lat', lng: 'lng' } })}
        ${campo('Dirección', 'direccion', f.direccion, { full: true , lugar: 'direccion', rellena: { ciudad: 'ciudad', lat: 'lat', lng: 'lng' } })}
        ${campo('Ciudad', 'ciudad', f.ciudad, { lugar: 'ciudad' })}
        ${campo('Persona de contacto', 'contacto', f.contacto)}
        ${campo('Teléfono', 'telefono', f.telefono, { type: 'tel' })}
        ${campo('Email', 'email', f.email, { type: 'email' })}
        ${campo('Web', 'web', f.web, { type: 'url' })}
        ${campo('Enlace de Google Maps', 'url', f.url, { type: 'url' })}
        ${campo('Aforo', 'aforo', f.aforo)}
        ${campo('Fechas (festivales)', 'fechas', f.fechas, { ph: 'p. ej. 2.ª semana de agosto' })}
        ${campo('Precio / tarifa', 'precio', f.precio, { ph: 'p. ej. 65 €/noche doble, 12 €/h' })}
        <label class="campo"><span>Valoración</span><select name="valoracion">${[0, 1, 2, 3, 4, 5].map((n) => h`<option value="${n}" ${Number(f.valoracion || 0) === n ? 'selected' : ''}>${n ? estrellas(n) : 'Sin valorar'}</option>`)}</select></label>
        ${campo('Etiquetas (separadas por comas)', 'etiquetas', (f.etiquetas || []).join(', '), { ph: 'buen catering, muelle de carga, parking furgo' })}
      </div>
      <input type="hidden" name="lat" value="${f.lat ?? ''}"><input type="hidden" name="lng" value="${f.lng ?? ''}">
      <button type="button" class="btn sm" id="b-loc">${ico('ubicacion')} Localizar en el mapa</button> <small class="muted" id="loc-txt">${f.lat ? 'Ubicación guardada ✓' : 'Sirve para buscar lugares cerca y calcular rutas'}</small>
      </fieldset>
      <fieldset><legend>Notas</legend><div class="campos">
        ${campo('Técnica, carga y acceso / info para la banda', 'tecnica', f.tecnica, { type: 'textarea', full: true, rows: 3, ph: 'Equipo de la sala, muelle, horarios de carga, camerinos…' })}
        ${campo('Notas generales', 'notas', f.notas, { type: 'textarea', full: true, rows: 3 })}
      </div><p class="muted mini">Las notas con fecha y autor se añaden desde la ficha, en la «Bitácora de notas».</p></fieldset>
      <div class="barra-guardar"><a class="btn ghost" href="#${volver}">Cancelar</a><button class="btn primary" type="submit">${ico('guardar')}<span>Guardar</span></button></div>
    </form></div>`);
  const form = $('#f-dir');
  $('#b-loc').onclick = async () => {
    const q = [form.elements.nombre.value, form.elements.direccion.value, form.elements.ciudad.value].filter(Boolean).join(', ');
    if (!q) return toast('Escribe primero el nombre, la dirección o la ciudad', 'error');
    $('#loc-txt').textContent = 'Buscando…';
    try {
      let r = await geocodificar(q, 1);
      if (!r.length) r = await geocodificar([form.elements.direccion.value, form.elements.ciudad.value].filter(Boolean).join(', ') || form.elements.ciudad.value, 1);
      if (!r.length) { $('#loc-txt').textContent = 'No encontrado. Prueba con la dirección exacta.'; return; }
      form.elements.lat.value = r[0].lat; form.elements.lng.value = r[0].lng;
      if (!form.elements.ciudad.value && r[0].corto) form.elements.ciudad.value = r[0].corto.split(',').at(-2)?.trim() || '';
      $('#loc-txt').textContent = 'Ubicación guardada ✓ ' + r[0].corto;
    } catch (e) { $('#loc-txt').textContent = e.message; }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const v = (n) => form.elements[n].value.trim();
    if (!v('nombre')) return toast('Pon el nombre', 'error');
    const datos = {
      categoria: v('categoria'), nombre: v('nombre'), direccion: v('direccion'), ciudad: v('ciudad'), contacto: v('contacto'), telefono: v('telefono'), email: v('email'),
      web: safeUrl(v('web')), url: safeUrl(v('url')), aforo: v('aforo'), fechas: v('fechas'), precio: v('precio'), valoracion: Number(v('valoracion')) || 0,
      etiquetas: v('etiquetas').split(',').map((x) => x.trim()).filter(Boolean).slice(0, 12), tecnica: v('tecnica'), notas: v('notas'),
      lat: v('lat') ? Number(v('lat')) : null, lng: v('lng') ? Number(v('lng')) : null,
      notasLog: f.notasLog || [], lista: f.lista || '', origen: f.origen || ''
    };
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try { const nid = await guardarFichaDir(A.oid, id, datos, A.gid); toast('Guardado en el directorio'); ir('/directorio/' + nid + q); }
    catch (er) { toast('No se pudo guardar: ' + er.message, 'error'); btn.disabled = false; }
  };
}

// =================== IMPORTAR DE GOOGLE MAPS ===================
let propuestas = [], propuestasDe = '';
export function importar(params, __, main) {
  const A = ambito(params); if (parar(A, main)) return;
  const q = A.q;
  if (!A.puede) { ir('/directorio' + q); return; }
  if (propuestasDe !== A.oid + '/' + A.gid) { propuestas = []; propuestasDe = A.oid + '/' + A.gid; }
  setHTML(main, h`<div class="pagina">
    <a href="#/directorio${q}" class="volver">${ico('atras')} ${A.titulo}</a>
    <h1 class="titulo">Importar de Google Maps</h1>
    <div class="rejilla dos">
      <section class="caja"><h2>1 · Saca tus listas de Google Maps</h2>
        <ol class="simple mini">
          <li>Entra en <a href="https://takeout.google.com" target="_blank" rel="noopener">takeout.google.com</a> con tu cuenta de Google.</li>
          <li>Pulsa «Deseleccionar todo» y marca solo <strong>Guardado</strong> (tus listas) y, si quieres, <strong>Maps (tus sitios)</strong> (los destacados).</li>
          <li>Exporta y descarga el .zip. Dentro, en <em>Takeout/Guardado</em>, hay un <strong>.csv por cada lista</strong>; los destacados están en <em>Saved Places.json</em>.</li>
          <li>También vale un mapa de <strong>Google My Maps</strong> exportado como KML.</li>
        </ol>
        <p class="muted mini">Google no deja descargar una lista directamente desde la app de Maps; Takeout es la vía oficial. Desde el móvil también funciona en el navegador.</p>
      </section>
      <section class="caja"><h2>2 · Súbelos aquí</h2>
        <label class="subida"><input type="file" id="i-archivos" multiple accept=".csv,.json,.geojson,.kml,text/csv,application/json,application/vnd.google-earth.kml+xml">
          ${ico('mas1')}<span>Elegir archivos (.csv, .json, .kml)</span><small>Puedes elegir varias listas a la vez</small></label>
        <label class="campo full"><span>…o pega enlaces de Google Maps (uno por línea)</span><textarea id="i-enlaces" rows="3" placeholder="https://www.google.com/maps/place/…"></textarea></label>
        <button class="btn sm" type="button" id="b-enlaces">Leer enlaces</button>
      </section>
    </div>
    <section class="caja" id="i-previa" hidden></section>
  </div>`);

  const existentes = () => directorioDe(A.oid, A.gid);
  const añadir = (nuevas) => {
    nuevas.forEach((p) => { p.duplicado = esDuplicado(p, existentes()) || esDuplicado(p, propuestas); p.marcado = !p.duplicado; });
    propuestas = [...propuestas, ...nuevas];
    pintarPrevia();
  };
  $('#i-archivos').onchange = async (e) => {
    const archivos = [...e.target.files];
    for (const a of archivos) {
      try { const texto = await a.text(); const r = leerArchivo(a.name, texto); añadir(r); toast(`${a.name}: ${r.length} sitio(s)`); }
      catch (er) { toast(`${a.name}: ${er.message}`, 'error'); }
    }
    e.target.value = '';
  };
  $('#b-enlaces').onclick = () => {
    try { añadir(desdeEnlaces($('#i-enlaces').value)); $('#i-enlaces').value = ''; } catch (er) { toast(er.message, 'error'); }
  };
  if (propuestas.length) pintarPrevia();

  function pintarPrevia() {
    const box = $('#i-previa'); box.hidden = !propuestas.length;
    const marcadas = propuestas.filter((p) => p.marcado);
    const sinTipo = marcadas.filter((p) => !p.categoria).length;
    setHTML(box, h`<h2>3 · Revisa y elige qué importar (${marcadas.length} de ${propuestas.length})</h2>
      <div class="filtros">
        <label class="campo"><span>Tipo para los que no se ha detectado</span><select id="i-cat-def">${Object.entries(CAT_DIR_UNO).map(([k, v]) => h`<option value="${k}" ${k === (filtros.cat || 'otro') ? 'selected' : ''}>${v}</option>`)}</select></label>
        <button class="btn sm" type="button" id="i-todos">Marcar todos</button><button class="btn sm" type="button" id="i-ninguno">Ninguno</button><button class="btn sm ghost" type="button" id="i-vaciar">Vaciar lista</button>
      </div>
      <div class="tabla-scroll"><table class="tabla importar">
        <thead><tr><th></th><th>Nombre</th><th>Tipo</th><th>Ciudad</th><th>Nota</th></tr></thead>
        <tbody>${propuestas.map((p, i) => h`<tr class="${p.duplicado ? 'dup' : ''}" data-i="${i}">
          <td><input type="checkbox" data-k="marcado" ${p.marcado ? 'checked' : ''} aria-label="Importar"></td>
          <td><input data-k="nombre" value="${p.nombre}" class="${p.sinNombre ? 'falta' : ''}">${p.duplicado ? h`<small class="aviso-dup">Ya está en el directorio</small>` : ''}${p.lat ? '' : h`<small class="muted">sin coordenadas</small>`}</td>
          <td><select data-k="categoria"><option value="">${'(automático)'}</option>${Object.entries(CAT_DIR_UNO).map(([k, v]) => h`<option value="${k}" ${p.categoria === k ? 'selected' : ''}>${v}</option>`)}</select></td>
          <td><input data-k="ciudad" value="${p.ciudad}"></td>
          <td><input data-k="notas" value="${p.notas}"></td></tr>`)}</tbody></table></div>
      ${sinTipo ? h`<p class="muted mini">${sinTipo} sitio(s) sin tipo detectado se guardarán con el tipo elegido arriba.</p>` : ''}
      <div class="barra-guardar"><button class="btn primary" type="button" id="i-importar" ${marcadas.length ? '' : 'disabled'}>${ico('guardar')}<span>Importar ${marcadas.length} al directorio de ${A.nombre || ''}</span></button></div>`);
    box.oninput = box.onchange = (e) => {
      const tr = e.target.closest('tr[data-i]'); const k = e.target.dataset.k; if (!tr || !k) return;
      const p = propuestas[+tr.dataset.i];
      p[k] = e.target.type === 'checkbox' ? e.target.checked : e.target.value;
      if (k === 'marcado' && e.type === 'change') pintarPrevia();
    };
    $('#i-todos').onclick = () => { propuestas.forEach((p) => { p.marcado = true; }); pintarPrevia(); };
    $('#i-ninguno').onclick = () => { propuestas.forEach((p) => { p.marcado = false; }); pintarPrevia(); };
    $('#i-vaciar').onclick = () => { propuestas = []; pintarPrevia(); };
    $('#i-importar').onclick = async () => {
      const def = $('#i-cat-def').value;
      const lote = propuestas.filter((p) => p.marcado && p.nombre.trim()).map((p) => ({
        nombre: p.nombre.trim(), categoria: p.categoria || def, ciudad: (p.ciudad || '').trim(), direccion: p.direccion || '', url: p.url || '', notas: (p.notas || '').trim(),
        lat: p.lat ?? null, lng: p.lng ?? null, lista: p.lista || '', telefono: '', email: '', web: '', contacto: '', aforo: '', valoracion: 0, etiquetas: [], tecnica: '', notasLog: []
      }));
      const btn = $('#i-importar'); btn.disabled = true;
      try {
        const n = await importarDirectorio(A.oid, lote, (k) => { btn.lastChild.textContent = ` Importando ${k}/${lote.length}…`; }, A.gid);
        toast(`${n} sitio(s) importados al directorio`);
        propuestas = []; ir('/directorio' + q);
      } catch (er) { toast('No se pudo importar: ' + er.message, 'error'); btn.disabled = false; }
    };
  }
}

// Para elegir una ficha del directorio desde otras pantallas (hoja de ruta, lugares)
export function fichasPara(cats) {
  return (state.directorio[state.vista] || []).filter((f) => !cats || cats.includes(f.categoria));
}
