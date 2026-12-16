// Arranque, pantallas de acceso, selector de oficina, navegación y enrutado (#/ruta).
import { h, setHTML, $, $$, toast, ir } from './util.js';
import { ico } from './iconos.js';
import { APP_NAME, APP_VERSION } from './config.js';
import { aplicarTema } from './tema.js';
import { state, iniciar, entrar, salir, onChange, esStaff, opcionesVista, cambiarVista, oficinaActiva, guardarInvitacion, invitacionPendiente, enVistaLector, puedeEditarAlgo, veApart, editaApart, veFinanzas, veApartado, veDirBanda, editaDirBanda, dirOficinaVisible, respOf, nombreRolOf, rolOficina, ROLES_OFICINA, DEMO } from './db.js';
import * as Eventos from './views/eventos.js';
import * as Grupos from './views/grupos.js';
import * as Viajes from './views/viajes.js';
import * as Lugares from './views/lugares.js';
import { vistaPlantilla, vistaPreproduccion, puedePre, pendientesRevisar } from './views/formulario.js';
import { vistaSugerencias } from './views/sugerencias.js';
import * as Gmail from './views/gmail.js';
import * as Oficina from './views/oficina.js';
import * as Usuarios from './views/usuarios.js';
import * as Directorio from './views/directorio.js';
import * as Finanzas from './views/finanzas.js';
import * as Ajustes from './views/ajustes.js';
import * as Novedades from './views/novedades.js';
import { avisoPrivacidad } from './views/ajustes.js';
import { modal, store, avisarTrasGuardar } from './util.js';
import { setDispositivoCompartido, dispositivoCompartido } from './db.js';
import * as Recursos from './views/recursos.js';
import { bandasMerch } from './views/recursos.js';
import * as Riders from './views/riders.js';
import * as Merch from './views/merch.js';
import * as Pregunta from './views/pregunta.js';
import * as Personas from './views/personas.js';
import * as Presskit from './presskit.js';
import './buscalugar.js';
import { pantallaSinAcceso } from './acceso.js';
import { mostrarBienvenida, opcionBanda } from './bienvenida.js';
import { vigilar, liberar } from './bloqueo.js';
import { aplicarGlobal, imgSrc, resolver, variables, SIMBOLO, ESLOGAN } from './marca.js';
import { iniciarTour, tourPendiente } from './tour.js';
import { gruposVisibles, leerEspacio, verComo } from './db.js';
import { iniciarAvisos } from './avisos.js';

// ---------- Tema ----------
aplicarTema();
const mq = matchMedia('(prefers-color-scheme: dark)');
(mq.addEventListener ? mq.addEventListener.bind(mq, 'change') : mq.addListener.bind(mq))(() => aplicarTema());
// Lo impreso (PDF) sale siempre con el tema claro, aunque la app esté en modo oscuro
let temaAntesImprimir = null;
addEventListener('beforeprint', () => { const t = document.documentElement.getAttribute('data-tema'); if (t !== 'claro') { temaAntesImprimir = t; document.documentElement.setAttribute('data-tema', 'claro'); } });
addEventListener('afterprint', () => { if (temaAntesImprimir) { document.documentElement.setAttribute('data-tema', temaAntesImprimir); temaAntesImprimir = null; } });

// ---------- Enlace de invitación: se guarda antes de iniciar sesión ----------
function leerInvitacionDeURL() {
  const raw = location.hash.replace(/^#/, '');
  if (!raw.startsWith('/unirse')) return false;
  const p = new URLSearchParams(raw.split('?')[1] || '');
  if (p.get('o') && p.get('g') && p.get('t')) guardarInvitacion({ o: p.get('o'), g: p.get('g'), t: p.get('t') });
  history.replaceState(null, '', location.pathname + location.search + '#/eventos'); // el token no se queda en la barra
  return true;
}
leerInvitacionDeURL();

// ---------- Rutas ----------
// Vehículos y material: la oficina y quien está en alguna banda (ve lo exclusivo de su banda)
// Directorio de sitios: el de la oficina o el de una banda (?banda=<id>); mientras carga la banda se deja pasar y la vista lo comprueba
const bandaQ = () => rutaActual().params.banda || '';
const veDirAlguna = () => Object.keys(state.grupos).some((g) => veDirBanda(g));
const veDir = () => {
  const { banda: g, oficina: o } = rutaActual().params;
  if (g) return !state.grupos[g] || veDirBanda(g);
  if (o) return true; // la vista comprueba si la oficina se lo comparte
  return esStaff() && !enVistaLector() ? veApart('directorio') : veDirAlguna();
};
const editaDir = () => { const g = bandaQ(); return g ? !state.grupos[g] || editaDirBanda(g) : editaApart('directorio'); };
const cargandoPermisosBanda = () => (state.staffDe.length && (!state.vista || (state.vista !== '__lector' && !state.oficinas[state.vista])))
  || (!state.esSuper && state.bandasLector.some((k) => { const [o, g] = k.split('/'); return !state.staffDe.includes(o) && (!(g in state.rolBanda) || !state.grupos[g]); }));
// Personas y permisos: solo el responsable de la oficina activa (o el administrador)
const esResp = () => !enVistaLector() && !!oficinaActiva() && respOf(state.vista);
const veRecursos = () => (esStaff() || state.bandasLector.length > 0) && veApartado('recursos');
const RUTAS = [
  { re: /^\/eventos$/, v: Eventos.lista, nav: 'eventos' },
  { re: /^\/evento\/nuevo$/, v: (p) => Eventos.editar(null, p), nav: 'eventos', permiso: puedeEditarAlgo },
  { re: /^\/evento\/([^/]+)\/editar$/, v: (p, m) => Eventos.editar(m[1], p), nav: 'eventos', permiso: puedeEditarAlgo },
  { re: /^\/evento\/([^/]+)\/merch$/, v: (p, m, main) => Merch.ventas(m[1], main), nav: 'eventos' },
  { re: /^\/evento\/([^/]+)$/, v: (p, m) => Eventos.detalle(m[1]), nav: 'eventos' },
  { re: /^\/grupos$/, v: Grupos.lista, nav: 'grupos' },
  { re: /^\/grupo\/nuevo$/, v: () => Grupos.editar(null), nav: 'grupos', permiso: () => editaApart('banda') },
  { re: /^\/grupo\/([^/]+)\/editar$/, v: (p, m) => Grupos.editar(m[1]), nav: 'grupos', permiso: () => esStaff() || Object.keys(state.permBanda).length > 0 },
  { re: /^\/grupo\/([^/]+)\/merch$/, v: (p, m, main) => Merch.lista(m[1], main), nav: 'grupos' },
  { re: /^\/grupo\/([^/]+)\/merch-pedido\/nuevo$/, v: (p, m, main) => Merch.editarPedido(m[1], null, main), nav: 'mas' },
  { re: /^\/grupo\/([^/]+)\/merch-pedido\/([^/]+)$/, v: (p, m, main) => Merch.editarPedido(m[1], m[2], main), nav: 'mas' },
  { re: /^\/grupo\/([^/]+)\/merch\/nuevo$/, v: (p, m, main) => Merch.editar(m[1], null, main), nav: 'grupos' },
  { re: /^\/grupo\/([^/]+)\/merch\/([^/]+)$/, v: (p, m, main) => Merch.editar(m[1], m[2], main), nav: 'grupos' },
  { re: /^\/grupo\/([^/]+)$/, v: (p, m) => Grupos.detalle(m[1]), nav: 'grupos' },
  { re: /^\/riders$/, v: Riders.repositorio, nav: 'mas' },
  { re: /^\/rider\/([^/]+)\/nuevo$/, v: (p, m, main) => Riders.editar(p, [m[0], m[1], 'nuevo'], main), nav: 'mas' },
  { re: /^\/rider\/([^/]+)\/([^/]+)\/editar$/, v: Riders.editar, nav: 'mas' },
  { re: /^\/rider\/([^/]+)\/([^/]+)$/, v: Riders.detalle, nav: 'mas' },
  { re: /^\/directorio$/, v: Directorio.lista, nav: 'directorio', permiso: () => veDir() },
  { re: /^\/directorio\/nuevo$/, v: (p) => Directorio.editar(null, p), nav: 'directorio', permiso: () => editaDir() },
  { re: /^\/directorio\/importar$/, v: Directorio.importar, nav: 'directorio', permiso: () => editaDir() },
  { re: /^\/directorio\/([^/]+)\/editar$/, v: (p, m) => Directorio.editar(m[1], p), nav: 'directorio', permiso: () => editaDir() },
  { re: /^\/directorio\/([^/]+)$/, v: (p, m) => Directorio.detalle(m[1], p), nav: 'directorio', permiso: () => veDir() },
  { re: /^\/finanzas$/, v: Finanzas.vista, nav: 'mas', permiso: () => esStaff() && veFinanzas() },
  { re: /^\/recursos$/, v: (p, m, main) => Recursos.lista(p, null, main), nav: 'mas', permiso: veRecursos },
  { re: /^\/presskit\/([A-Za-z0-9_-]{24,64})$/, v: (p, m, main) => Presskit.editar(m[1], main), nav: 'mas' },
  { re: /^\/merch$/, v: (p, m, main) => Merch.portada(p, null, main), nav: 'mas', permiso: veRecursos },
  { re: /^\/(vehiculos|material)$/, v: (p, m, main) => Recursos.lista({ ...p, t: m[1] }, null, main), nav: 'mas', permiso: veRecursos },
  { re: /^\/recurso\/(vehiculos|material)\/nuevo$/, v: (p, m) => Recursos.editar(m[1], null), nav: 'mas', permiso: veRecursos },
  { re: /^\/recurso\/(vehiculos|material)\/([^/]+)\/editar$/, v: (p, m) => Recursos.editar(m[1], m[2]), nav: 'mas', permiso: veRecursos },
  { re: /^\/recurso\/(vehiculos|material)\/([^/]+)$/, v: (p, m) => Recursos.detalle(m[1], m[2]), nav: 'mas', permiso: veRecursos },
  { re: /^\/viajes$/, v: Viajes.vista, nav: 'viajes' },
  { re: /^\/lugares$/, v: Lugares.vista, nav: 'lugares' },
  { re: /^\/preproduccion$/, v: vistaPreproduccion, nav: 'pre', permiso: puedePre },
  { re: /^\/formulario-promotor$/, v: vistaPlantilla, nav: 'mas', permiso: puedePre },
  { re: /^\/sugerencias$/, v: vistaSugerencias, nav: 'mas' },
  { re: /^\/pregunta$/, v: Pregunta.vista, nav: 'mas' },
  { re: /^\/gmail$/, v: Gmail.vista, nav: 'mas', permiso: puedeEditarAlgo },
  { re: /^\/oficina$/, v: Oficina.vista, nav: 'mas', permiso: esStaff },
  { re: /^\/usuarios$/, v: Usuarios.vista, nav: 'mas', permiso: () => state.esSuper },
  { re: /^\/personas$/, v: Personas.vista, nav: 'mas', permiso: () => esResp() },
  { re: /^\/ajustes$/, v: Ajustes.vista, nav: 'mas' },
  { re: /^\/novedades$/, v: Novedades.vista, nav: 'mas' },
  { re: /^\/mas$/, v: vistaMas, nav: 'mas' }
];
// Vistas con formularios: no se repintan solas al llegar datos (para no perder lo escrito)
const VISTAS_FORM = /\/(editar|nuevo|importar)$|\/merch(\/|$|-pedido)|^\/(viajes|lugares|gmail|ajustes|oficina|usuarios|finanzas|riders|formulario-promotor|sugerencias|pregunta)$|^\/rider\/|^\/presskit\//;

function rutaActual() {
  const raw = location.hash.replace(/^#/, '') || '/eventos';
  const [path, qs] = raw.split('?');
  return { path, params: Object.fromEntries(new URLSearchParams(qs || '')) };
}

let dentro = false;
// En pantallas con formularios solo se repinta si aún estaban cargando o si no hay nada escrito a medias
function puedeRepintarFormulario(path) {
  const v = $('#vista');
  if (!v) return false;
  if (!v.querySelector('form, input, textarea') && /Cargando…/.test(v.textContent)) return true;
  if (v.querySelector('[data-cambiado]')) return false; // imagen o estética elegida sin guardar
  if (/^\/(oficina|usuarios)$/.test(path)) {
    const enUso = v.contains(document.activeElement) && /INPUT|TEXTAREA|SELECT/.test(document.activeElement.tagName);
    const escrito = [...v.querySelectorAll('input, textarea')].some((i) => !['search', 'color', 'file', 'checkbox', 'radio'].includes(i.type) && !i.closest('.editor-marca') && i.value !== i.defaultValue);
    return !enUso && !escrito;
  }
  return false;
}
export async function pintar() {
  if (!dentro) return;
  try {
    const { path, params } = rutaActual();
    const r = RUTAS.find((x) => x.re.test(path));
    if (!r || (r.permiso && !r.permiso())) {
      // Aún no han llegado la oficina o los permisos de alguna banda: se espera en vez de mandar a Hojas
      if (r && cargandoPermisosBanda()) { setHTML($('#vista'), h`<div class="vacio">Cargando…</div>`); return; }
      ir('/eventos'); return;
    }
    ajustarNav();
    $$('.nav a').forEach((a) => a.classList.toggle('activo', a.dataset.nav === r.nav || (r.nav === 'lugares' && a.dataset.nav === 'mas' && puedePre())));
    await r.v(params, path.match(r.re), $('#vista'));
  } catch (e) {
    console.error(e);
    setHTML($('#vista'), h`<div class="vacio"><p>Algo ha fallado: ${e.message}</p></div>`);
  }
}

window.addEventListener('hashchange', () => {
  if (leerInvitacionDeURL() && dentro) { location.reload(); return; } // enlace abierto con la app ya iniciada
  pintar(); window.scrollTo(0, 0);
});

onChange((qué) => {
  if (qué === 'error') { toast('Sin permiso o sin conexión con la base de datos', 'error'); return; }
  if (!dentro) return;
  if (qué === 'solicitudes') avisarSolicitudes();
  if (qué === 'formularios' || qué === 'staff' || qué === 'vista' || qué === 'oficinas') ajustarNav();
  pintarCabecera();
  const { path } = rutaActual();
  if (qué === 'vista' || !VISTAS_FORM.test(path) || puedeRepintarFormulario(path)) pintar();
});

// ---------- Estructura ----------
function pintarCabecera() {
  const ops = opcionesVista();
  const of = oficinaActiva();
  const ro = !enVistaLector() && state.vista ? rolOficina(state.vista) : null;
  const rol = state.esSuper ? ['admin', 'Administrador'] : ro ? [ro === 'consulta' ? 'editor' : ro, nombreRolOf(ro) || 'Oficina'] : ['lector', 'Integrante de banda'];
  const corto = { admin: 'Admin', responsable: 'Resp.', editor: 'Editor', lector: 'Banda' }[rol[0]] || rol[1];
  setHTML($('#cab-usuario'), h`<span class="rol rol-${rol[0]}" title="${rol[1]}"><span class="rol-largo">${rol[1]}</span><span class="rol-corto" aria-hidden="true">${corto}</span></span>`);
  const id = identidadActiva();
  const bandas = enVistaLector() ? gruposVisibles().map((g) => g.nombre).filter(Boolean) : [];
  const nom = $('#cab-nombre');
  if (nom && nom.textContent !== id.nombre) { nom.textContent = id.nombre; nom.classList.toggle('largo', id.nombre.length > 16); }
  setHTML($('#cab-sub'), ops.length > 1
    ? h`<select id="sel-vista" aria-label="Oficina">${ops.map(([k, t]) => h`<option value="${k}" ${k === state.vista ? 'selected' : ''}>${t}</option>`)}</select>`
    : h`<small>${enVistaLector() ? (bandas.length === 1 ? bandas[0] : bandas.length ? `${bandas.length} bandas` : 'Mis bandas') : of ? '' : state.esSuper ? 'Crea tu primera oficina en Más → Oficina' : ''}</small>`);
  const sel = $('#sel-vista');
  if (sel) sel.onchange = () => { cambiarVista(sel.value); ir('/eventos'); };
  aplicarMarcaActiva(id);
}
// Marca blanca: la app lleva el nombre, el logo y la estética de la oficina activa.
// Los miembros de banda ven la de la oficina que lleva su banda (no la de la banda).
const TITULO_BASE = window.__spTitulo || document.title;
function identidadActiva() {
  if (enVistaLector()) {
    const g = gruposVisibles()[0];
    // Cada integrante puede cambiar colores, letra y alineación a su gusto (Ajustes → Mi apariencia); el logo sigue siendo el de la oficina
    const ap = state.como ? null : state.apariencia;
    const marca = ap ? { ...(g?.oficinaMarca || {}), ...ap } : (g?.oficinaMarca || {});
    return g ? { nombre: g.oficinaNombre || APP_NAME, marca, logo: g.oficinaLogo || '' } : { nombre: APP_NAME, marca, logo: '' };
  }
  const of = oficinaActiva();
  return of ? { nombre: of.nombre || APP_NAME, marca: of.marca || {}, logo: of.logoUrl || '' } : { nombre: APP_NAME, marca: {}, logo: '' };
}
function aplicarMarcaActiva(id = identidadActiva()) {
  aplicarGlobal(id.marca, id.logo);
  const src = imgSrc(id.logo);
  const l = $('.cab .logo');
  if (l) {
    l.setAttribute('aria-label', `${id.nombre} · inicio`);
    if (src && l.dataset.src !== src) { l.dataset.src = src; l.classList.add('con-img'); setHTML(l, h`<img src="${src}" alt="">`); }
    else if (!src && l.dataset.src) { delete l.dataset.src; l.classList.remove('con-img'); setHTML(l, h`${SIMBOLO}`); }
  }
  // Mientras cargan los datos aún no se sabe la oficina: durante su animación, la pestaña no vuelve a «Stage Pilot»
  if (document.title !== id.nombre && !(id.nombre === APP_NAME && document.getElementById('intro'))) document.title = id.nombre;
  aplicarIconoPestana(src);
  guardarIntro(id, src);
}
// Lo que necesita la animación de entrada de la próxima vez (js/inicio.js la pinta antes de cargar nada).
// No se guarda en dispositivos compartidos ni mientras el administrador «ve como» otra persona.
function guardarIntro(id, src) {
  if (state.como) return;
  if (id.nombre === APP_NAME) return; // aún cargando o sin oficina: se deja la última
  if (dispositivoCompartido()) { if (localStorage.getItem('mt.introMarca') !== null) localStorage.removeItem('mt.introMarca'); return; }
  const r = resolver(id.marca);
  const bandas = enVistaLector() ? gruposVisibles().map((g) => g.nombre).filter(Boolean) : [];
  const v = { nombre: id.nombre, logo: src, cab: r.cab, acento: r.acento, tinta: variables(id.marca)['--sobre-cab'], sub: bandas.length === 1 ? bandas[0] : '' };
  const antes = store.get('introMarca', null);
  if (JSON.stringify(antes) !== JSON.stringify(v)) store.set('introMarca', v);
}
// Icono de la pestaña (y el de «Añadir a pantalla de inicio» en iPhone): el logo de la oficina si lo tiene
function aplicarIconoPestana(src) {
  document.querySelectorAll('link[rel="icon"], link[rel="apple-touch-icon"]').forEach((ln) => {
    if (!ln.dataset.orig) { ln.dataset.orig = ln.getAttribute('href') || ''; ln.dataset.origTipo = ln.getAttribute('type') || ''; }
    const href = src || ln.dataset.orig;
    if (ln.getAttribute('href') === href) return;
    ln.setAttribute('href', href);
    if (src) ln.removeAttribute('type'); else if (ln.dataset.origTipo) ln.setAttribute('type', ln.dataset.origTipo);
  });
}
function montarShell() {
  const items = esStaff()
    ? [['grupos', '/grupos', 'Bandas'], ['eventos', '/eventos', 'Hojas'], ['viajes', '/viajes', 'Viajes'], ['directorio', '/directorio', 'Directorio'], ['pre', '/preproduccion', 'Preprod.'], ['lugares', '/lugares', 'Lugares'], ['mas', '/mas', 'Más']]
    : [['grupos', '/grupos', 'Mi banda'], ['eventos', '/eventos', 'Hojas'], ['viajes', '/viajes', 'Viajes'], ['directorio', '/directorio', 'Directorio'], ['lugares', '/lugares', 'Lugares'], ['mas', '/mas', 'Más']];
  setHTML($('#app'), h`
    <header class="cab">
      <a href="#/eventos" class="logo" aria-label="Inicio">${SIMBOLO}</a>
      <div class="cab-txt"><strong id="cab-nombre">${APP_NAME}</strong><div id="cab-sub"></div></div>
      <a class="cab-ayuda cab-pregunta" href="#/pregunta" aria-label="Pregunta: chat para consultar tus conciertos" title="Pregunta">${ico('pregunta')}</a>
      <button class="cab-ayuda" id="cab-ayuda" type="button" aria-label="Guía paso a paso" title="Guía paso a paso">?</button>
      <div id="cab-usuario"></div>
    </header>
    ${state.como ? h`<div class="como-barra" role="status"><span>👁 Viendo como <strong>${state.como.nombre?.replace(/^Prueba · /, '') || state.como.rol}</strong> · ${state.como.tipo === 'oficina' ? state.como.oficina : state.como.banda}</span>
      <button class="btn sm" type="button" id="como-salir">Volver a administrador</button></div>` : ''}
    <nav class="nav">${items.map(([k, href, txt]) => h`<a href="#${href}" data-nav="${k}">${ico(k)}<span>${txt}</span></a>`)}</nav>
    <main id="vista" tabindex="-1"></main>`);
  pintarCabecera();
  $('#cab-ayuda').onclick = () => iniciarTour(true);
  $('#como-salir')?.addEventListener('click', () => verComo(null));
}

function vistaMas(_, __, main) {
  const items = [
    esStaff() && ['grupos', '/oficina', state.esSuper ? 'Oficinas y personal' : 'Mi oficina', state.esSuper ? (state.solicitudes.length ? (state.solicitudes.length === 1 ? '1 solicitud de oficina pendiente' : `${state.solicitudes.length} solicitudes de oficina pendientes`) : 'Aprueba oficinas nuevas y nombra a su personal') : 'Equipo, roles y datos de la oficina'],
    esResp() && ['grupos', '/personas', 'Personas y permisos', 'Todo el equipo y los integrantes de cada banda: quién ve y quién edita cada apartado'],
    state.esSuper && ['usuarios', '/usuarios', 'Usuarios y roles', 'Decide el rol de cada persona en cada oficina y banda'],
    ['pregunta', '/pregunta', 'Pregunta', 'Chat: pregunta en lenguaje normal por horarios, hotel, viajes o contactos'],
    veApartado('riders') && ['documento', '/riders', 'Riders', 'Rider técnico y de hospitality, canales, stage plot y PDF de cada banda'],
    puedePre() && ['lugares', '/lugares', 'Lugares', 'Recintos, hoteles, restaurantes y parkings con mapa'],
    puedePre() && ['pre', '/formulario-promotor', 'Formulario del promotor', 'Qué ve y qué rellena el promotor en el enlace; texto del correo'],
    veRecursos() && ['camion', '/vehiculos', 'Vehículos', 'Furgonetas, coches y camiones de la oficina y de cada banda; ITV y seguros'],
    veRecursos() && ['material', '/material', 'Material', 'Inventario de la oficina y de cada banda; lista de carga por fecha'],
    veRecursos() && bandasMerch().length && ['material', '/merch', 'Merchandising', 'Productos, stock por talla, ventas en cada concierto y pedidos al proveedor'],
    esStaff() && veFinanzas() && ['calendario', '/finanzas', 'Resumen económico', 'Liquidaciones y resultados por banda y periodo'],
    puedeEditarAlgo() && ['gmail', '/gmail', 'Autocompletar viajes y billetes', 'Billetes en PDF y reservas de Gmail: vuelos, trenes y hoteles'],
    ['ajustes', '/ajustes', 'Ajustes', 'Seguridad y biometría, tema, combustible, instalación'],
    ['documento', '/sugerencias', 'Comentarios y sugerencias', state.esSuper ? 'Lo que os escriben los usuarios, y escribir uno' : '¿Algo no funciona o se te ocurre una mejora? Cuéntanoslo'],
    ['ayuda', '#tour', 'Guía paso a paso', 'Un recorrido por la app adaptado a tu rol']
  ].filter(Boolean);
  setHTML(main, h`<div class="pagina">
    <h1 class="titulo">Más</h1>
    <div class="menu-lista">${items.map(([i, href, t, s]) => href === '#tour' ? h`<button class="menu-item" type="button" id="b-tour">${ico(i)}<div><strong>${t}</strong><small>${s}</small></div></button>` : h`<a class="menu-item" href="#${href}">${ico(i)}<div><strong>${t}</strong><small>${s}</small></div></a>`)}
      <button class="menu-item" id="btn-salir" type="button">${ico('salir')}<div><strong>Cerrar sesión</strong><small>${state.email}</small></div></button>
    </div></div>`);
  $('#btn-salir').onclick = () => salir();
  $('#b-tour').onclick = () => iniciarTour(true);
}

// ---------- Pantallas de acceso ----------
function pantalla(contenido) {
  // Antes de entrar no hay oficina: vuelve la marca de Stage Pilot
  // (mientras sale la animación de la oficina, la pestaña conserva su nombre)
  if (!document.getElementById('intro')) document.title = TITULO_BASE;
  aplicarGlobal({}, ''); aplicarIconoPestana('');
  setHTML($('#app'), h`<div class="entrada"><div class="entrada-box">
    <div class="laminado" role="group" aria-label="${APP_NAME}">
      <div class="laminado-cab"><span class="lam-simbolo">${SIMBOLO}</span><span class="marca">${APP_NAME}</span><small>${ESLOGAN}</small></div>
      <div class="laminado-cuerpo">${contenido}</div>
    </div>
    <p class="ver">v${APP_VERSION} · uso privado · <a href="privacidad.html" target="_blank" rel="noopener">Privacidad</a></p>
    <p class="aviso-recaptcha">Protegido por reCAPTCHA: se aplican la <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Política de privacidad</a> y las <a href="https://policies.google.com/terms" target="_blank" rel="noopener">Condiciones</a> de Google.</p>
  </div></div>`);
}
function botonEntrar() {
  const b = $('#btn-entrar');
  if (b) b.onclick = async () => { try { await entrar(); } catch (e) { toast('No se pudo iniciar sesión: ' + (e.code || e.message), 'error'); } };
}

// Responsable y editores de oficina: «Preproducción» ocupa el sitio de «Lugares» (que pasa a Más). El resto ve Lugares.
let pendientesVistos = -1;
function ajustarNav() {
  const dir = $('.nav a[data-nav="directorio"]'), via = $('.nav a[data-nav="viajes"]');
  if (dir) dir.hidden = !(esStaff() && !enVistaLector() ? veApart('directorio') : veDirAlguna());
  if (via) via.hidden = esStaff() && !enVistaLector() && !veApart('viajes');
  const pre = puedePre();
  const a = $('.nav a[data-nav="pre"]'), l = $('.nav a[data-nav="lugares"]');
  if (a) a.hidden = !pre;
  if (l) l.hidden = !!(pre && a);
  if (!a) return;
  const n = pre ? pendientesRevisar() : 0;
  a.querySelector('.contador')?.remove();
  if (n) { const c = document.createElement('span'); c.className = 'contador'; c.textContent = n; c.setAttribute('aria-label', n === 1 ? 'Un promotor ha contestado' : `${n} promotores han contestado`); a.querySelector('span')?.after(c); }
  if (pendientesVistos >= 0 && n > pendientesVistos) toast('Un promotor ha enviado sus datos. Revísalos en Preproducción.');
  pendientesVistos = pre ? n : -1;
}

// Aviso al administrador cuando llega una solicitud de oficina nueva
let solicitudesVistas = -1;
function avisarSolicitudes() {
  const n = state.solicitudes.length;
  const enlace = $('.nav a[data-nav="mas"]');
  if (enlace) {
    enlace.querySelector('.contador')?.remove();
    if (n) { const c = document.createElement('span'); c.className = 'contador'; c.textContent = n; c.setAttribute('aria-label', `${n} solicitudes pendientes`); enlace.querySelector('span')?.after(c); }
  }
  if (n > solicitudesVistas && solicitudesVistas >= 0) toast(`Nueva solicitud de oficina: ${state.solicitudes.at(-1)?.oficina || ''}`);
  else if (solicitudesVistas < 0 && n) toast(n === 1 ? 'Una solicitud de oficina espera tu aprobación en Más → Oficinas y personal' : `${n} solicitudes de oficina esperan tu aprobación en Más → Oficinas y personal`);
  solicitudesVistas = n;
}

function onAuth(estado, extra) {
  window.__spIntroFin?.();
  $('#app').classList.remove('cargando');
  dentro = false;
  if (estado !== 'dentro') { liberar(); bienvenidaHecha = false; } // otra persona que entre verá su pantalla de entrada
  const inv = invitacionPendiente();
  if (estado === 'sin-config') {
    pantalla(h`<div class="aviso">Falta conectar Firebase. Abre <code>js/config.js</code> y pega la configuración de tu proyecto (lo explica el README).</div>`);
  } else if (estado === 'fuera' && DEMO) {
    pantallaDemo();
  } else if (estado === 'fuera') {
    pantalla(h`<p class="acceso">${inv ? 'Invitación a una banda' : 'Acceso producción'}</p>
      <p>${inv ? 'Entra con tu cuenta de Google y quedarás unido a la banda con ese correo.' : 'Solo entran las oficinas y las bandas invitadas.'}</p>
      <button class="btn primary grande" id="btn-entrar" type="button">Entrar con Google</button>
      <label class="chk compartido"><input type="checkbox" id="chk-compartido" ${dispositivoCompartido() ? 'checked' : ''}> <span>Dispositivo compartido: no recordar la sesión</span></label>`);
    botonEntrar();
    $('#chk-compartido').onchange = (e) => { setDispositivoCompartido(e.target.checked); location.reload(); };
  } else if (estado === 'invitacion-invalida') {
    pantalla(h`<div class="aviso">El enlace de invitación no es válido o la oficina lo ha cambiado. Pide a tu oficina el enlace nuevo de tu banda.</div>
      <button class="btn ghost" id="btn-seguir" type="button">Continuar</button>`);
    $('#btn-seguir').onclick = () => location.reload();
  } else if (estado === 'sin-acceso') {
    pantallaSinAcceso(pantalla, extra);
  } else if (estado === 'error') {
    pantalla(h`<div class="aviso">No se pudo conectar: ${extra?.message || ''}</div><button class="btn" type="button" id="btn-reintentar">Reintentar</button>`);
    $('#btn-reintentar').onclick = () => location.reload();
  } else if (estado === 'dentro') {
    dentro = true;
    montarShell();
    vigilar(state.email, { onSalir: () => salir(), onUnlock: () => { if (tourPendiente()) setTimeout(() => iniciarTour(), 400); } });
    if (DEMO) bandaDemo();
    if (extra?.nombre) toast(`Te has unido a «${extra.nombre}»`);
    pintar();
    bienvenida();
    // La primera vez: aviso de privacidad y, después, la guía (si la app no está bloqueada)
    const arrancarGuia = () => { if (tourPendiente()) setTimeout(() => { if (!document.documentElement.classList.contains('bloqueada')) iniciarTour(); }, 600); };
    const clavePriv = 'privacidad:' + state.email;
    if (!store.get(clavePriv, false) && !window.__spSinTour && !window.__SP_INVITADO) {
      setTimeout(async () => {
        await modal({ titulo: 'Tu privacidad en Stage Pilot', cuerpo: h`${avisoPrivacidad()}<p class="muted mini">Lo tienes siempre en Más → Ajustes → Privacidad y tus datos.</p>`,
          botones: [{ txt: 'Entendido', val: true }] });
        store.set(clavePriv, true); arrancarGuia();
      }, 900);
    } else arrancarGuia();
    // Administrador: aviso si el espacio gratis pasa del 80 % (una vez por sesión)
    if (state.esSuper && !sessionStorage.getItem('sp.espacioVisto')) {
      setTimeout(async () => {
        const e = await leerEspacio();
        if (e?.porcentaje >= 80) { sessionStorage.setItem('sp.espacioVisto', '1'); toast(`El espacio gratis está al ${Math.round(e.porcentaje)} %. Mira qué ocupa más en Más → Ajustes → Espacio.`, 'error', 8000); }
      }, 4000);
    }
  }
}

// ---------- Pantalla de entrada (v3.51): cada vez que se abre la app, tras la animación de la oficina ----------
// Oficina: su logo. Integrante de banda: los logos (o fotos) de todas sus bandas. Al tocar, Hojas de ruta.
let bienvenidaHecha = false;
function bienvenida(intentos = 0) {
  if (bienvenidaHecha || window.__spSinIntro || state.como) return;
  if (!['/', '/eventos'].includes(rutaActual().path)) { bienvenidaHecha = true; return; } // abierta desde un enlace: se respeta
  if (!state.listo && intentos < 60) { setTimeout(() => bienvenida(intentos + 1), 150); return; }
  bienvenidaHecha = true;
  const lector = enVistaLector(), id = identidadActiva();
  const opciones = lector ? gruposVisibles().map(opcionBanda) : (id.nombre && id.nombre !== APP_NAME ? [{ id: '', nombre: id.nombre, img: imgSrc(id.logo) }] : []);
  mostrarBienvenida({ titulo: 'Elige tu banda', opciones, alElegir: (gid) => {
    if (lector && gid) Eventos.filtrarBanda(gid);
    if (rutaActual().path === '/eventos') pintar(); else ir('/eventos');
  } });
}

// ---------- Modo demo: elegir con qué rol entrar ----------
async function pantallaDemo() {
  const { PERSONAS } = await import('./demo/firebase-auth.js');
  // Modo invitado (stagepilot.es/invitado/): entra directo como editor de oficina, sin elegir persona
  const inv = window.__SP_INVITADO;
  if (inv) {
    const p = PERSONAS.find((x) => x.email === 'editor@mt.demo');
    if (p) p.displayName = inv.nombre || 'Invitado';
    window.__spPersona = 'editor@mt.demo';
    return entrar();
  }
  pantalla(h`<p class="acceso">Modo demo</p><p>Datos de ejemplo guardados solo en este navegador. Elige con quién entrar para ver la app con su rol.</p>
    <div class="personas">${PERSONAS.map((p) => h`<button class="persona" type="button" data-p="${p.email}"><strong>${p.rol}</strong><span>${p.displayName}</span><small>${p.desc}</small></button>`)}
      <button class="persona nueva" type="button" data-nuevo="1"><strong>Persona nueva con enlace</strong><span>Abre el enlace de «La Banda del Patio»</span><small>Prueba cómo se une alguien a una banda</small></button>
      <button class="persona nueva" type="button" data-oficina="1"><strong>Persona nueva sin enlace</strong><span>Pide crear su propia oficina</span><small>Luego entra como administrador para aprobarla</small></button></div>`);
  $('.personas').onclick = async (e) => {
    const b = e.target.closest('.persona'); if (!b) return;
    if (b.dataset.nuevo) { guardarInvitacion({ o: 'o_mt', g: 'g_patio', t: 'demo-patio-456' }); window.__spPersona = 'nuevo' + Date.now().toString(36).slice(-4) + '@banda.demo'; }
    else if (b.dataset.oficina) window.__spPersona = 'nueva.oficina@agencia.demo';
    else window.__spPersona = b.dataset.p;
    if (b.dataset.nuevo || b.dataset.oficina) {
      const m = await import('./demo/firebase-auth.js');
      if (!m.PERSONAS.some((x) => x.email === window.__spPersona)) m.PERSONAS.push({ email: window.__spPersona, displayName: b.dataset.oficina ? 'Lucía (agencia nueva)' : 'Persona nueva', rol: 'Nueva', desc: '' });
    }
    entrar();
  };
}
function bandaDemo() {
  if ($('#demo-banda')) return;
  const d = document.createElement('div');
  d.id = 'demo-banda';
  const inv = window.__SP_INVITADO;
  if (inv) {
    setHTML(d, h`<span>Invitado hasta el ${inv.hasta}<span class="solo-ancho"> · datos de ejemplo, solo en este dispositivo</span></span><button type="button" id="demo-reset">Reiniciar<span class="solo-ancho"> datos</span></button>`);
    document.body.appendChild(d); document.body.classList.add('con-demo');
    $('#demo-reset').onclick = async () => { const m = await import('./demo/firebase-firestore.js'); m.reiniciarDemo(); };
    return;
  }
  setHTML(d, h`<span>DEMO<span class="solo-ancho"> · ${state.nombre || state.email}</span></span><button type="button" id="demo-cambiar">Cambiar<span class="solo-ancho"> de usuario</span></button><button type="button" id="demo-reset">Reiniciar<span class="solo-ancho"> datos</span></button>`);
  document.body.appendChild(d); document.body.classList.add('con-demo');
  $('#demo-cambiar').onclick = () => { d.remove(); document.body.classList.remove('con-demo'); salir(); };
  $('#demo-reset').onclick = async () => { const m = await import('./demo/firebase-firestore.js'); m.reiniciarDemo(); };
}

// ---------- Aviso sin conexión ----------
function avisoConexion() {
  let a = $('#sin-conexion');
  if (navigator.onLine) { a?.remove(); document.body.classList.remove('offline'); return; }
  if (!a) { a = document.createElement('div'); a.id = 'sin-conexion'; a.textContent = 'Sin conexión · trabajando con los datos guardados en este dispositivo. Los cambios se enviarán al volver la cobertura.'; document.body.appendChild(a); }
  document.body.classList.add('offline');
}
window.addEventListener('online', () => { avisoConexion(); toast('Conexión recuperada: sincronizando'); });
window.addEventListener('offline', avisoConexion);
avisoConexion();

iniciar(onAuth);
iniciarAvisos();
// Una notificación tocada con la app abierta lleva a su pantalla
navigator.serviceWorker?.addEventListener('message', (e) => { if (e.data?.ir) location.hash = e.data.ir; });

// ---------- Service worker (offline + instalable) ----------
if ('serviceWorker' in navigator && !DEMO) {
  window.addEventListener('load', () => navigator.serviceWorker.register('./sw.js').then((reg) => {
    // Busca versiones nuevas al volver a la app y cada hora
    document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
    setInterval(() => reg.update().catch(() => {}), 60 * 60 * 1000);
  }).catch((e) => console.warn('SW', e)));
  // Versión nueva instalada: aviso para recargar (sin recargar solo, por si hay algo escrito a medias)
  let habiaControlador = !!navigator.serviceWorker.controller;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (!habiaControlador) { habiaControlador = true; return; }
    if (document.getElementById('aviso-version')) return;
    const a = document.createElement('div'); a.id = 'aviso-version'; a.setAttribute('role', 'status');
    a.innerHTML = '<span>Hay una versión nueva de Stage Pilot.</span><button type="button" class="btn sm primary">Actualizar</button>';
    a.querySelector('button').onclick = () => location.reload();
    document.body.appendChild(a);
  });
}

// ---------- Orden (v3.5): bloques plegables con estado y menús «⋯» ----------
// Todos los bloques de la app (secciones de formularios y paneles con título) salen plegados;
// tocando su título se abren o se cierran. Los formularios llevan un tick informativo:
// verde si el bloque está completo, amarillo si falta algo. Nunca impide guardar ni salir.
const TITULOS = '.form fieldset > legend, .caja > h2:first-child';
const FUERA = '#print, .modal-wrap, .sp-editor, #tour, [data-abierto], #resultado, #i-previa';
const NO_CUENTA = /^(hidden|button|submit|reset|file|color|checkbox|radio|image|range)$/;
const esObligatorio = (el) => el.required || /\*\s*$/.test(el.closest('.campo, .lf')?.querySelector(':scope > span')?.textContent || '');
const vacio = (el) => !String(el.value ?? '').trim();
function camposDe(bl) {
  return [...bl.querySelectorAll('input, select, textarea')].filter((el) =>
    !NO_CUENTA.test(el.type) && !el.disabled && !el.readOnly && !el.closest('.sugerencias, [data-sin-estado]'));
}
// null = el bloque no tiene nada que rellenar (no lleva tick)
function estadoBloque(bl) {
  if (bl.hasAttribute('data-sin-estado') || bl.hasAttribute('data-sin-tick')) return null; // data-sin-tick: sin tick propio, pero sus sub-bloques sí
  const campos = camposDe(bl);
  if (campos.length) return campos.every((el) => !vacio(el));
  const marcas = bl.querySelectorAll('input[type=checkbox], input[type=radio]');
  if (marcas.length) return [...marcas].some((m) => m.checked);
  return bl.tagName === 'FIELDSET' ? false : null;
}
const tituloDe = (bl) => bl.querySelector(':scope > .bloque-tit');
const nombreBloque = (bl) => [...(tituloDe(bl)?.childNodes || [])].filter((n) => !n.classList?.contains('estado')).map((n) => n.textContent).join('').trim();
// Marcas a mano: tocando el tick se marca un bloque como completo (o pendiente) aunque la app piense otra cosa.
// En hojas de ruta y bandas se guardan con la ficha (campo oculto «bloquesOk»); en el resto, en este dispositivo.
function marcasDe(bl) {
  const inp = bl.closest('form')?.querySelector('input[name="bloquesOk"]');
  if (inp) { try { return { m: JSON.parse(inp.value || '{}') || {}, inp }; } catch { return { m: {}, inp }; } }
  const k = 'ok:' + location.hash.replace(/^#/, '').split('?')[0];
  return { m: store.get(k, {}) || {}, k };
}
function guardarMarcas(o) { if (o.inp) { o.inp.value = JSON.stringify(o.m); o.inp.dispatchEvent(new Event('input', { bubbles: true })); } else store.set(o.k, o.m); }
// Estado que se enseña: la marca a mano manda sobre el cálculo automático
function estadoEfectivo(bl) {
  const auto = estadoBloque(bl); if (auto === null) return { ok: null };
  const man = marcasDe(bl).m[nombreBloque(bl)];
  return typeof man === 'boolean' ? { ok: man, manual: true, auto } : { ok: auto, manual: false, auto };
}
function pintarEstado(bl) {
  const tit = tituloDe(bl); if (!tit) return;
  const { ok, manual } = estadoEfectivo(bl);
  let b = tit.querySelector(':scope > .estado');
  if (ok === null) { b?.remove(); return; }
  if (!b) { b = document.createElement('span'); b.setAttribute('role', 'button'); b.tabIndex = 0; tit.appendChild(b); }
  const clase = 'estado ' + (ok ? 'ok' : 'falta') + (manual ? ' manual' : '');
  const txt = (ok ? 'Completo' : 'Falta información') + (manual ? ' (marcado a mano). Toca para que lo calcule la app.' : '. Toca para marcarlo a mano como ' + (ok ? 'pendiente.' : 'completo.'));
  if (b.className !== clase) { b.className = clase; b.textContent = '✓'; b.title = txt; b.setAttribute('aria-label', txt); }
}
function alternarMarca(bl) {
  const o = marcasDe(bl), nombre = nombreBloque(bl); if (!nombre) return;
  const { manual, auto } = estadoEfectivo(bl);
  if (manual) delete o.m[nombre]; else o.m[nombre] = !auto;
  guardarMarcas(o); pintarEstado(bl);
  toast(manual ? `«${nombre}»: lo vuelve a calcular la app` : `«${nombre}» marcado como ${!auto ? 'completo' : 'pendiente'}`);
}
// Bloques que la persona ha abierto en cada pantalla: siguen abiertos aunque la pantalla se vuelva a pintar
// (llegan datos nuevos de la base de datos y se repinta; antes se cerraban solos al momento)
const abiertosBloques = new Set();
const claveBloque = (bl) => location.hash.split('?')[0] + '|' + (bl.id || '') + '|' + nombreBloque(bl);
let rutaBloques = '';
function marcarPlegables(raiz = document) {
  // Al cambiar de pantalla, todo vuelve a salir plegado de serie
  const ruta = location.hash.split('?')[0];
  if (ruta !== rutaBloques) { rutaBloques = ruta; abiertosBloques.clear(); }
  raiz.querySelectorAll(TITULOS).forEach((tit) => {
    const bl = tit.parentElement;
    if (bl.closest(FUERA)) return;
    if (!bl.dataset.plegable) {
      bl.dataset.plegable = '1'; tit.classList.add('bloque-tit');
      tit.setAttribute('role', 'button'); tit.tabIndex = 0;
      const plegado = !window.__spDesplegado && !abiertosBloques.has(claveBloque(bl));
      bl.classList.toggle('plegado', plegado); tit.setAttribute('aria-expanded', String(!plegado));
    }
    pintarEstado(bl);
  });
}
const refrescarEstados = () => document.querySelectorAll('[data-plegable]').forEach(pintarEstado);
function alternarPliegue(bl, forzar) {
  const plegar = forzar ?? !bl.classList.contains('plegado');
  bl.classList.toggle('plegado', plegar);
  tituloDe(bl)?.setAttribute('aria-expanded', String(!plegar));
  if (bl.dataset.plegable) { const k = claveBloque(bl); if (plegar) abiertosBloques.delete(k); else abiertosBloques.add(k); }
}
let rafPliegue = 0;
new MutationObserver(() => { if (!rafPliegue) rafPliegue = requestAnimationFrame(() => { rafPliegue = 0; marcarPlegables(); }); })
  .observe(document.body, { childList: true, subtree: true });
// Los rellenos automáticos (directorio, autorrelleno, plantillas) cambian valores sin avisar: se repasa cada poco
setInterval(() => { if (document.querySelector('[data-plegable]')) refrescarEstados(); }, 1500);
['input', 'change'].forEach((ev) => document.addEventListener(ev, (e) => { const bl = e.target.closest?.('[data-plegable]'); if (bl) pintarEstado(bl); }));
document.addEventListener('click', (e) => {
  const tick = e.target.closest('[data-plegable] > .bloque-tit > .estado');
  if (tick) { e.preventDefault(); e.stopPropagation(); alternarMarca(tick.closest('[data-plegable]')); return; }
  const tit = e.target.closest('[data-plegable] > .bloque-tit');
  // Un botón o enlace dentro del título hace lo suyo, no pliega
  if (tit && !e.target.closest('a, button, input, select, label')) { alternarPliegue(tit.parentElement); return; }
  if (e.target.closest('.form, .caja')) setTimeout(refrescarEstados, 60);
  // Menús «⋯»: se cierran al elegir una opción o al tocar fuera
  document.querySelectorAll('details.menu-acc[open]').forEach((d) => {
    if (!d.contains(e.target) || e.target.closest('.menu-acc-lista a, .menu-acc-lista button')) d.open = false;
  });
});
document.addEventListener('keydown', (e) => {
  const tit = e.target.closest?.('[data-plegable] > .bloque-tit');
  if (e.target.classList?.contains('estado') && tit && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); alternarMarca(tit.parentElement); return; }
  if (tit && e.target === tit && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); alternarPliegue(tit.parentElement); }
  if (e.key === 'Escape') document.querySelectorAll('details.menu-acc[open]').forEach((d) => { d.open = false; });
});
// Si se llega a un campo de un bloque plegado (tabulador, autorrelleno), se despliega
document.addEventListener('focusin', (e) => { const bl = e.target.closest?.('.plegado[data-plegable]'); if (bl && !e.target.closest('.bloque-tit')) alternarPliegue(bl, false); });
// Al guardar: se puede guardar aunque falte información; solo se avisa de qué bloques están incompletos.
// Si falta lo imprescindible (p. ej. la banda), se abre su bloque para que se vea.
document.addEventListener('submit', (e) => {
  const f = e.target; if (!f.matches?.('.form')) return;
  f.querySelectorAll('[data-plegable].plegado').forEach((bl) => { if (camposDe(bl).some((el) => esObligatorio(el) && vacio(el))) alternarPliegue(bl, false); });
  const faltan = [...f.querySelectorAll('fieldset[data-plegable]')].filter((bl) => estadoEfectivo(bl).ok === false).map(nombreBloque).filter(Boolean);
  const lista = faltan.length > 3 ? faltan.slice(0, 3).join(', ') + ` y ${faltan.length - 3} más` : faltan.join(' y ').replace(/ y (?=.* y )/g, ', ');
  avisarTrasGuardar(faltan.length ? `Falta información en ${lista}. Lo verás en amarillo.` : '');
}, true);
document.addEventListener('invalid', (e) => { const bl = e.target.closest?.('.plegado[data-plegable]'); if (bl) alternarPliegue(bl, false); }, true);
