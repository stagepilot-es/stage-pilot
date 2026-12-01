// Vista del administrador: todas las personas, sus oficinas y bandas, y su rol en cada una.
import { h, setHTML, $, toast, normaliza } from '../util.js';
import { state, todosLosUsuarios, cambiarRolStaff, cambiarRolMiembro, guardarPermisosMiembro, permisosPorRol, ROLES_OFICINA, ROLES_BANDA, leerRegistro } from '../db.js';

let filtro = '';
export async function vista(_, __, main) {
  setHTML(main, h`<div class="pagina"><a href="#/oficina" class="volver">‹ Oficinas</a><h1 class="titulo">Usuarios y roles</h1><div class="vacio">Cargando usuarios…</div></div>`);
  if (!state.listo) return; // se repinta sola cuando terminan de cargar los datos
  let personas;
  try { personas = await todosLosUsuarios(); } catch (e) { setHTML(main, h`<div class="vacio">${e.message}</div>`); return; }
  if (!location.hash.startsWith('#/usuarios')) return;

  const pintar = () => {
    const f = normaliza(filtro);
    const lista = personas.filter((p) => !f || normaliza(p.nombre + ' ' + p.email + ' ' + p.oficinas.map((o) => state.oficinas[o.oid]?.nombre).join(' ') + ' ' + p.bandas.map((b) => b.g.nombre).join(' ')).includes(f));
    setHTML($('#u-lista'), lista.length ? lista.map((p) => h`<article class="caja usuario">
      <div class="l-top"><h3>${p.nombre || p.email}</h3><span class="muted mini">${p.email}</span></div>
      ${p.oficinas.map((o) => h`<div class="fila-rol"><span>🏢 ${state.oficinas[o.oid]?.nombre || 'Oficina'}</span>
        <select data-tipo="of" data-oid="${o.oid}" data-email="${p.email}" aria-label="Rol en la oficina">${Object.entries(ROLES_OFICINA).map(([k, t]) => h`<option value="${k}" ${o.rol === k ? 'selected' : ''}>${t}</option>`)}</select></div>`)}
      ${p.bandas.map((b) => h`<div class="fila-rol"><span>🎸 ${b.g.nombre} <small class="muted">${state.oficinas[b.g.oficinaId]?.nombre || ''}</small></span>
        <select data-tipo="banda" data-gid="${b.g.id}" data-email="${p.email}" aria-label="Rol en la banda">${Object.entries(ROLES_BANDA).map(([k, t]) => h`<option value="${k}" ${b.rol === k ? 'selected' : ''}>${t}</option>`)}</select> <a class="mini" href="#/grupo/${b.g.id}">permisos</a></div>`)}
    </article>`) : h`<div class="vacio">Sin resultados.</div>`);
  };

  setHTML(main, h`<div class="pagina">
    <a href="#/oficina" class="volver">‹ Oficinas</a>
    <h1 class="titulo">Usuarios y roles</h1>
    <p class="muted">Como administrador decides el rol de cada persona en cada oficina y banda. Para añadir personal a una oficina, hazlo desde la oficina; los miembros de banda entran con el enlace de su banda.</p>
    <label class="buscador"><input id="u-filtro" type="search" placeholder="Buscar persona, correo, oficina o banda…" value="${filtro}"></label>
    <p class="muted mini">${personas.length} persona(s)</p>
    <div id="u-lista" class="usuarios"></div>
    <section class="caja" id="registro-global"><h2>Registro general</h2><p class="muted mini">Oficinas creadas, aprobadas, rechazadas o borradas. Solo lo ve el administrador y no se puede borrar.</p><div id="rg"><p class="muted">Cargando…</p></div></section>
  </div>`);
  leerRegistro(null, 50).then((L) => $('#rg') && setHTML($('#rg'), L.length ? h`<ul class="registro">${L.map((r) => h`<li><time>${(r.fecha?.toDate ? r.fecha.toDate() : r.fecha?.seconds ? new Date(r.fecha.seconds * 1000) : null)?.toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) || ''}</time><span>${r.detalle}</span><small>${r.nombre || r.por}</small></li>`)}</ul>` : h`<p class="muted">Sin entradas todavía.</p>`))
    .catch(() => $('#rg') && setHTML($('#rg'), h`<p class="muted">No se pudo cargar.</p>`));
  pintar();
  $('#u-filtro').addEventListener('input', (e) => { filtro = e.target.value; pintar(); });
  $('#u-lista').addEventListener('change', async (e) => {
    const s = e.target.closest('select'); if (!s) return;
    try {
      if (s.dataset.tipo === 'of') await cambiarRolStaff(s.dataset.oid, s.dataset.email, s.value);
      else await guardarPermisosMiembro(state.grupos[s.dataset.gid], s.dataset.email, permisosPorRol(s.value), s.value);
      toast(`Rol actualizado: ${s.dataset.email}`);
    } catch (er) { toast(er.message, 'error'); }
  });
}
