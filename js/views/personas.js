// Personas y permisos (solo el responsable de la oficina y el administrador): todas las personas de la oficina
// —el equipo y los integrantes de cada banda— en un solo sitio, con «Qué ve y qué edita» de cada una.
import { h, setHTML, $, toast, normaliza } from '../util.js';
import { ico } from '../iconos.js';
import { state, enVistaLector, oficinaActiva, respOf, nombreRolOf, permisosOfDe, permisosDe, guardarPermisosStaff, guardarPermisosMiembro, miembrosBanda, APARTADOS_OF, APARTADOS_BA } from '../db.js';
import { tablaPermisos, leerPermisos, ajustarPermisos, textoPermisos } from '../permisos.js';

const abiertos = new Set();   // fichas abiertas (se mantienen al repintar)
let filtro = '';

export async function vista(_, __, main) {
  const of = oficinaActiva();
  if (!of || enVistaLector() || !respOf(of.id)) { setHTML(main, h`<div class="pagina"><h1 class="titulo">Personas y permisos</h1><div class="vacio">Solo el responsable de la oficina decide qué ve y qué edita cada persona.</div></div>`); return; }
  const bandas = Object.values(state.grupos).filter((g) => g.oficinaId === of.id).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
  const staff = (state.staff[of.id] || []).slice().sort((a, b) => (a.nombre || a.id).localeCompare(b.nombre || b.id, 'es'));
  setHTML(main, h`<div class="pagina">
    <a href="#/mas" class="volver">${ico('atras')} Más</a>
    <h1 class="titulo">Personas y permisos</h1>
    <p class="muted">Todas las personas de ${of.nombre}: el equipo de la oficina y los integrantes de cada banda. Abre a cada una y marca qué ve y qué edita. Los cambios se guardan al momento.</p>
    <div class="filtros en-linea"><label class="buscador">${ico('buscar')}<input id="p-buscar" type="search" placeholder="Buscar por nombre o correo…" value="${filtro}"></label></div>
    <section class="caja" id="p-oficina"><h2>Equipo de la oficina (${staff.length})</h2>
      ${staff.length ? h`<ul class="contactos miembros-perm">${staff.map((s) => h`<li data-persona="${normaliza((s.nombre || '') + ' ' + s.id)}">
        <strong>${s.nombre || s.id}</strong> <span class="muted">${s.id}</span> <span class="rol">${nombreRolOf(s.rol)}</span>
        ${s.rol === 'responsable' ? h`<p class="muted mini">El responsable ve y edita todo.</p>`
          : h`<details class="perm-det" data-staff="${s.id}" ${abiertos.has('of:' + s.id) ? 'open' : ''}><summary>Qué ve y qué edita · <span class="muted">${textoPermisos(permisosOfDe(s))}</span></summary>
            ${tablaPermisos(APARTADOS_OF, permisosOfDe(s), { email: s.id, ambito: 'of' })}</details>`}</li>`)}</ul>`
        : h`<p class="muted">Todavía no hay nadie en el equipo. Se añade en <a href="#/oficina">Mi oficina</a>.</p>`}
    </section>
    ${bandas.map((g) => h`<section class="caja" data-banda="${g.id}"><h2>${g.nombre}</h2><div class="p-miembros"><p class="muted">Cargando…</p></div></section>`)}
    ${!bandas.length ? h`<p class="muted">Aún no hay bandas en esta oficina.</p>` : ''}
  </div>`);

  const filtrar = () => {
    const t = normaliza(filtro);
    main.querySelectorAll('[data-persona]').forEach((li) => { li.hidden = !!t && !li.dataset.persona.includes(t); });
  };
  $('#p-buscar').addEventListener('input', (e) => { filtro = e.target.value; filtrar(); });

  // Equipo de la oficina
  $('#p-oficina').addEventListener('change', async (e) => {
    const c = e.target.closest('[data-perm]'); if (!c) return;
    const det = c.closest('[data-staff]'); abiertos.add('of:' + det.dataset.staff); ajustarPermisos(det, c);
    try { const pm = leerPermisos(det); await guardarPermisosStaff(of.id, det.dataset.staff, pm); det.querySelector('summary .muted').textContent = textoPermisos(pm); toast('Permisos guardados'); }
    catch (er) { toast(er.message, 'error'); vista(_, __, main); }
  });

  // Integrantes de cada banda
  await Promise.all(bandas.map(async (g) => {
    const caja = main.querySelector(`[data-banda="${g.id}"]`); if (!caja) return;
    const box = caja.querySelector('.p-miembros');
    try {
      const ms = await miembrosBanda(g);
      setHTML(box, ms.length ? h`<ul class="contactos miembros-perm">${ms.map((m) => { const pm = permisosDe(m); return h`<li data-miembro="${m.id}" data-persona="${normaliza((m.nombre || '') + ' ' + m.id)}">
        <strong>${m.nombre || m.id}</strong> <span class="muted">${m.id}</span> <span class="rol rol-lector">Integrante de banda</span>
        <details class="perm-det" ${abiertos.has(g.id + ':' + m.id) ? 'open' : ''}><summary>Qué ve y qué edita · <span class="muted">${textoPermisos(pm)}</span></summary>
          ${tablaPermisos(APARTADOS_BA, pm, { email: m.id })}</details></li>`; })}</ul>`
        : h`<p class="muted">Nadie se ha unido todavía. Se invita desde <a href="#/grupo/${g.id}">la ficha de la banda</a>.</p>`);
    } catch (er) { setHTML(box, h`<p class="muted">No se pudieron cargar: ${er.message}</p>`); }
    box.onchange = async (e) => {
      const c = e.target.closest('[data-perm]'); if (!c) return;
      const li = c.closest('[data-miembro]'); abiertos.add(g.id + ':' + li.dataset.miembro); ajustarPermisos(li, c);
      try { const pm = leerPermisos(li); await guardarPermisosMiembro(g, c.dataset.email, pm); li.querySelector('summary .muted').textContent = textoPermisos(pm); toast('Permisos guardados'); }
      catch (er) { toast(er.message, 'error'); }
    };
  }));
  filtrar();
}
