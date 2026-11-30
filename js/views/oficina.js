// Oficinas: el administrador crea oficinas; el responsable de cada oficina gestiona su equipo y sus roles.
import { h, setHTML, $, toast, confirmar, modal, safeUrl } from '../util.js';
import { ico } from '../iconos.js';
import { leerFinanzas } from '../db.js';
import { compartirArchivo, normaliza } from '../util.js';
import { aprobarSolicitud, rechazarSolicitud } from '../db.js';
import { editorMarca, activarEditor } from '../marca.js';
import { state, oficinaActiva, cambiarVista, crearOficina, guardarOficina, borrarOficina, añadirStaff, cambiarRolStaff, quitarStaff, enVistaLector, respOf, rolOficina, ROLES_OFICINA, adminEmails } from '../db.js';

const DESC_ROLES = {
  responsable: 'Todo en la oficina + añadir compañeros y cambiar sus roles',
  editor: 'Bandas, hojas de ruta, finanzas, enlaces y roles de los miembros de banda',
  consulta: 'Solo ver las bandas y hojas de ruta de la oficina (sin finanzas)'
};

export function vista(_, __, main) {
  const of = oficinaActiva();
  const oficinas = Object.values(state.oficinas).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  const staff = of ? (state.staff[of.id] || []).slice().sort((a, b) => (a.nombre || a.id).localeCompare(b.nombre || b.id)) : [];
  const nBandas = (oid) => Object.values(state.grupos).filter((g) => g.oficinaId === oid).length;
  const resp = of && respOf(of.id);
  const miRol = of ? rolOficina(of.id) : null;

  setHTML(main, h`<div class="pagina">
    <h1 class="titulo">${state.esSuper ? 'Oficinas y personal' : 'Mi oficina'}</h1>
    ${state.esSuper ? h`<section class="caja" id="solicitudes"><h2>Solicitudes pendientes${state.solicitudes.length ? h`<span class="contador">${state.solicitudes.length}</span>` : ''}</h2>
      ${state.solicitudes.length ? h`<ul class="lista-sol">${state.solicitudes.map((x) => h`<li>
          <strong>${x.oficina}</strong>
          <span class="muted">${x.nombre ? h`${x.nombre} · ` : ''}${x.email}${x.creadaEn?.seconds ? h` · ${new Date(x.creadaEn.seconds * 1000).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' })}` : ''}</span>
          ${x.nota ? h`<p class="nota mini">${x.nota}</p>` : ''}
          <div class="fila-btn"><button class="btn sm primary" type="button" data-aprobar="${x.id}">Aprobar</button>
            <button class="btn sm danger" type="button" data-rechazar="${x.id}">Rechazar</button></div></li>`)}</ul>`
        : h`<p class="muted">No hay solicitudes. Cuando alguien sin acceso pida una oficina, aparecerá aquí para que la apruebes.</p>`}
    </section>` : ''}
    ${state.esSuper ? h`<section class="caja"><h2>Oficinas (${oficinas.length})</h2>
      ${oficinas.length ? h`<ul class="contactos">${oficinas.map((o) => h`<li><strong>${o.nombre}</strong> <span class="muted">${nBandas(o.id)} banda(s) · ${(state.staff[o.id] || []).length} persona(s)</span>
        <div class="fila-btn">${o.id === of?.id ? h`<span class="badge b-confirmado">Activa</span>` : h`<button class="btn sm" type="button" data-activar="${o.id}">Gestionar</button>`}</div></li>`)}</ul>` : h`<p class="muted">Aún no hay oficinas.</p>`}
      <div class="fila-btn"><button class="btn primary" type="button" id="b-nueva">${ico('mas1')}<span>Nueva oficina</span></button>
      <a class="btn" href="#/usuarios">${ico('usuarios')}<span>Todos los usuarios y roles</span></a></div>
    </section>` : ''}

    ${!of ? (enVistaLector() ? h`<div class="vacio">Estás viendo «Mis bandas». Cambia a una oficina en el selector de arriba.</div>` : '') : h`
    <div class="rejilla dos">
      <section class="caja"><h2>Equipo de ${of.nombre}</h2>
        ${!state.esSuper ? h`<p>Tu rol: <span class="rol rol-${miRol}">${ROLES_OFICINA[miRol] || ''}</span></p>` : ''}
        <ul class="contactos" id="staff">
          ${adminEmails().map((m) => h`<li><strong>${m}</strong> <span class="rol rol-admin">Administrador</span></li>`)}
          ${staff.map((s) => h`<li><strong>${s.nombre || s.id}</strong> <span class="muted">${s.id}</span>
            ${resp ? h`<div class="fila-btn"><select class="sel-rol" data-rol="${s.id}" aria-label="Rol">${Object.entries(ROLES_OFICINA).map(([k, t]) => h`<option value="${k}" ${s.rol === k ? 'selected' : ''}>${t}</option>`)}</select>
              ${s.id !== state.email ? h`<button class="btn sm danger" type="button" data-quitar="${s.id}">Quitar</button>` : ''}</div>`
              : h` <span class="rol">${ROLES_OFICINA[s.rol] || s.rol}</span>`}</li>`)}
        </ul>
        ${resp ? h`<form id="f-staff" class="form" novalidate><h3>Añadir compañero</h3><div class="campos">
          <label class="campo"><span>Correo de Google</span><input name="email" type="email" inputmode="email" autocomplete="off"></label>
          <label class="campo"><span>Nombre</span><input name="nombre" autocomplete="off"></label>
          <label class="campo"><span>Rol</span><select name="rol">${Object.entries(ROLES_OFICINA).map(([k, t]) => h`<option value="${k}" ${k === (staff.length ? 'editor' : 'responsable') ? 'selected' : ''}>${t}</option>`)}</select></label>
        </div><button class="btn sm primary" type="submit">${ico('mas1')} Añadir a la oficina</button></form>` : h`<p class="muted mini">Solo el responsable de la oficina o el administrador pueden añadir compañeros y cambiar roles.</p>`}
        <ul class="simple mini muted">${Object.entries(DESC_ROLES).map(([k, d]) => h`<li><strong>${ROLES_OFICINA[k]}:</strong> ${d}</li>`)}</ul>
      </section>
      <section class="caja"><h2>Datos de la oficina</h2>
        <p class="muted mini">Aparecen en la cabecera y en el pie de las hojas de ruta impresas de sus bandas.</p>
        <fieldset class="sin-borde" ${resp ? '' : 'disabled'}><div class="campos">
          <label class="campo full"><span>Nombre de la oficina</span><input id="o-nombre" value="${of.nombre || ''}"></label>
          <label class="campo full"><span>Contacto (teléfono, email, web)</span><input id="o-contacto" value="${of.contacto || ''}"></label>
          ${resp ? h`<label class="campo full"><span>Clave Google Places (opcional)</span><input id="o-key" type="password" autocomplete="off" value="${of.placesKey || ''}"></label>` : ''}
        </div></fieldset>
        ${resp ? h`<p class="muted mini">La clave de Google Places da resultados de Google en el buscador de lugares (cupo gratuito mensual, pero exige cuenta de facturación). Restríngela a tu dominio. Las bandas no la ven.</p>
        <button class="btn primary sm" type="button" id="b-guardar">${ico('guardar')} Guardar</button>` : ''}
      </section>
    </div>
    ${resp ? h`<section class="caja" id="marca-of"><h2>Imagen y estética de ${of.nombre}</h2>
      <p class="muted mini">Se aplica a toda la app cuando trabajas en esta oficina, a sus hojas impresas y a las bandas que no tengan estética propia.</p>
      ${editorMarca({ id: 'em-of', marca: of.marca || {}, logo: of.logoUrl || '', titulo: 'Logo y estética' })}
      <button class="btn primary sm" type="button" id="b-guardar-marca">${ico('guardar')} Guardar imagen y estética</button>
    </section>` : ''}
    <section class="caja"><h2>Cómo dar acceso a una banda</h2>
      <ol class="simple"><li>Ve a <a href="#/grupos">Bandas</a> y abre la banda.</li><li>Pulsa <strong>Enlace de invitación</strong> → <strong>Enviar</strong> (WhatsApp, correo…).</li>
      <li>Cada miembro abre el enlace y entra con su cuenta de Google: queda unido a esa banda como <strong>lector</strong>. Desde la banda puedes hacerle <strong>Editor de banda</strong>.</li></ol>
    </section>
    ${resp ? h`<section class="caja"><h2>Copia de seguridad</h2><p class="muted mini">Descarga todos los datos de ${of.nombre} (bandas, hojas de ruta, finanzas, directorio y equipo) en un archivo JSON. Guárdalo en un sitio seguro: contiene datos privados.</p>
      <button class="btn sm" type="button" id="b-copia">${ico('guardar')} Descargar copia</button></section>` : ''}
    ${state.esSuper ? h`<section class="caja privado"><h2>Zona peligrosa</h2><button class="btn danger sm" type="button" id="b-borrar-of">${ico('borrar')} Borrar la oficina ${of.nombre}</button></section>` : ''}`}
  </div>`);

  main.onclick = async (e) => {
    const ap = e.target.closest('[data-aprobar]'), re = e.target.closest('[data-rechazar]');
    const sol = (ap || re) && state.solicitudes.find((x) => x.id === (ap || re).dataset.aprobar || x.id === (ap || re).dataset.rechazar);
    if (ap && sol) {
      const nombre = await modal({ titulo: 'Aprobar oficina', cuerpo: h`<p class="mini">Se creará la oficina y <strong>${sol.email}</strong> será su responsable: podrá crear bandas y añadir a su equipo.</p>
        <label class="campo full"><span>Nombre de la oficina</span><input id="m-n" maxlength="120" value="${sol.oficina}"></label>`,
        botones: [{ txt: 'Cancelar', val: null }, { txt: 'Aprobar', val: (w) => w.querySelector('#m-n').value.trim() }] });
      if (!nombre) return;
      try { await aprobarSolicitud(sol, nombre); toast(`«${nombre}» aprobada. ${sol.email} ya puede entrar`); } catch (er) { toast(er.message, 'error'); }
      return;
    }
    if (re && sol) {
      const motivo = await modal({ titulo: 'Rechazar solicitud', cuerpo: h`<p class="mini">${sol.email} verá que no se ha aprobado y podrá enviarla otra vez.</p>
        <label class="campo full"><span>Motivo (opcional, lo verá la persona)</span><input id="m-m" maxlength="500"></label>`,
        botones: [{ txt: 'Cancelar', val: null }, { txt: 'Rechazar', val: (w) => w.querySelector('#m-m').value.trim() || ' ' }] });
      if (motivo == null) return;
      try { await rechazarSolicitud(sol, motivo.trim()); toast('Solicitud rechazada'); } catch (er) { toast(er.message, 'error'); }
      return;
    }
    const act = e.target.closest('[data-activar]');
    if (act) { cambiarVista(act.dataset.activar); return; }
    const q = e.target.closest('[data-quitar]');
    if (q && await confirmar('Quitar de la oficina', `${q.dataset.quitar} dejará de entrar en ${of.nombre}.`, 'Quitar', 'danger')) {
      try { await quitarStaff(of.id, q.dataset.quitar); toast('Quitado'); setTimeout(() => vista(_, __, main), 300); } catch (er) { toast(er.message, 'error'); }
    }
  };
  $('#staff')?.addEventListener('change', async (e) => {
    const s = e.target.closest('[data-rol]'); if (!s) return;
    if (s.dataset.rol === state.email && s.value !== 'responsable' && !state.esSuper &&
      !await confirmar('Cambiar tu propio rol', 'Si dejas de ser responsable ya no podrás gestionar el equipo. ¿Seguro?', 'Cambiar', 'danger')) { vista(_, __, main); return; }
    try { await cambiarRolStaff(of.id, s.dataset.rol, s.value); toast(`${s.dataset.rol}: ${ROLES_OFICINA[s.value]}`); } catch (er) { toast(er.message, 'error'); vista(_, __, main); }
  });
  $('#b-nueva')?.addEventListener('click', async () => {
    const nombre = await modal({ titulo: 'Nueva oficina', cuerpo: h`<label class="campo full"><span>Nombre</span><input id="m-n" placeholder="p. ej. MT. Cultura y Música"></label>`,
      botones: [{ txt: 'Cancelar', val: null }, { txt: 'Crear', val: (w) => w.querySelector('#m-n').value.trim() }] });
    if (!nombre) return;
    try { const oid = await crearOficina(nombre); toast('Oficina creada'); cambiarVista(oid); } catch (er) { toast(er.message, 'error'); }
  });
  $('#b-guardar')?.addEventListener('click', async () => {
    const nombre = $('#o-nombre').value.trim();
    if (!nombre) return toast('Pon el nombre de la oficina', 'error');
    try { await guardarOficina(of.id, { nombre, contacto: $('#o-contacto').value.trim(), placesKey: $('#o-key').value.trim() }); toast('Oficina guardada'); }
    catch (er) { toast(er.message, 'error'); }
  });
  const leerMarca = $('#em-of') ? activarEditor($('#em-of'), { marca: of.marca || {}, logo: of.logoUrl || '' }) : null;
  $('#b-guardar-marca')?.addEventListener('click', async (e) => {
    const v = leerMarca(); e.currentTarget.disabled = true;
    try { await guardarOficina(of.id, { logoUrl: v.logo, marca: v.marca }); delete $('#em-of').dataset.cambiado; toast('Imagen y estética guardadas'); }
    catch (er) { toast('No se pudo guardar: ' + er.message, 'error'); } finally { e.currentTarget.disabled = false; }
  });
  $('#f-staff')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target, email = f.elements.email.value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast('Correo no válido', 'error');
    if (adminEmails().map((x) => x.toLowerCase()).includes(email)) return toast('Ese correo es el administrador: ya tiene acceso a todo', 'error');
    try { await añadirStaff(of.id, email, f.elements.nombre.value.trim(), f.elements.rol.value); toast(`Añadido a ${of.nombre} como ${ROLES_OFICINA[f.elements.rol.value]}`); setTimeout(() => vista(_, __, main), 300); }
    catch (er) { toast(er.message, 'error'); }
  });
  $('#b-copia')?.addEventListener('click', async (e) => {
    const b = e.currentTarget; b.disabled = true;
    try {
      const bandas = Object.values(state.grupos).filter((g) => g.oficinaId === of.id);
      const evs = state.eventos.filter((x) => x.oficinaId === of.id);
      const hojas = [];
      for (const x of evs) hojas.push({ ...x, finanzas: await leerFinanzas(x) });
      const copia = { app: 'Stage Pilot', fecha: new Date().toISOString(), oficina: of, equipo: state.staff[of.id] || [], bandas, hojas, directorio: state.directorio[of.id] || [] };
      compartirArchivo(`stage-pilot-${normaliza(of.nombre).replace(/[^a-z0-9]+/g, '-')}-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(copia, null, 2), 'application/json');
      toast('Copia de seguridad lista');
    } catch (er) { toast(er.message, 'error'); } finally { b.disabled = false; }
  });
  $('#b-borrar-of')?.addEventListener('click', async () => {
    if (!await confirmar('Borrar oficina', `Se borrarán «${of.nombre}», todas sus bandas, hojas de ruta y accesos. No se puede deshacer.`, 'Borrar todo', 'danger')) return;
    try { await borrarOficina(of.id); toast('Oficina borrada'); } catch (er) { toast(er.message, 'error'); }
  });
}
