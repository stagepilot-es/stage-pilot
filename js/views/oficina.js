// Oficinas: el administrador crea oficinas; el responsable de cada oficina gestiona su equipo y sus roles.
import { h, setHTML, $, $$, toast, confirmar, modal, safeUrl } from '../util.js';
import { ico } from '../iconos.js';
import { leerFinanzas, nombreRolOf, guardarPermisosStaff, permisosOfDe, APARTADOS_OF } from '../db.js';
import { tablaPermisos, leerPermisos, ajustarPermisos, textoPermisos } from '../permisos.js';
const abiertosPerm = new Set();
import { compartirArchivo, normaliza } from '../util.js';
import { aprobarSolicitud, rechazarSolicitud, leerRegistro } from '../db.js';
import { editorMarca, activarEditor } from '../marca.js';
import { enviarInvitacionStaff, estadoStaff } from '../invitaciones.js';
import { bloquePerfiles, montarPerfiles } from '../perfiles.js';
import { bloqueMigrar, montarMigrar } from '../migrar.js';
import { bloquePresskit, montarPresskit } from '../presskit.js';
import { haySimulacion, crearSimulacion, borrarSimulacion } from '../simulacion.js';
import { hayCompleta, crearBandaCompleta } from '../simulacion-completa.js';
import { leerAjustes, guardarAjustes } from '../autorrelleno.js';
import { state, editaOf, oficinaActiva, cambiarVista, crearOficina, guardarOficina, borrarOficina, añadirStaff, cambiarRolStaff, quitarStaff, enVistaLector, respOf, rolOficina, ROLES_OFICINA, adminEmails } from '../db.js';

const DESC_ROLES = {
  responsable: 'Todo en la oficina, añadir compañeros y decidir qué ve y qué edita cada persona',
  editor: 'Por defecto ve y edita todo; el responsable puede quitarle apartados o dejárselos solo para ver'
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
    </section>
    ${bloquePerfiles()}
    ${bloqueMigrar()}
    <section class="caja simulacion" id="simulacion"><h2>Simulación</h2>
      <p class="mini">Rellena la app con oficinas, bandas, hojas de ruta, finanzas, vehículos y material de ejemplo para probarla como si estuviera en uso. <strong>Solo la ves tú:</strong> las personas de la simulación usan correos inventados con los que nadie puede entrar. Las oficinas empiezan por «SIM ·».</p>
      ${haySimulacion() ? h`<p><strong>${oficinas.filter((o) => o.simulacion).length} oficinas de simulación</strong> activas.</p>
        <button class="btn danger sm" type="button" id="b-sim-borrar">${ico('borrar')} Borrar la simulación</button>`
      : h`<button class="btn primary sm" type="button" id="b-sim-crear">Crear simulación completa</button>`}
      ${!hayCompleta() ? h`<p class="mini">O crea <strong>una banda con absolutamente todos los campos rellenos</strong> (ficha, miembros, permisos, riders con stage plot y PDF, preproducción, hojas con cartel, viajes, hotel, entradas, hospitality, finanzas, vehículos, material, directorio y autorrelleno) para revisar cada pantalla.</p>
        <button class="btn sm" type="button" id="b-sim-completa">Crear banda completa</button>` : h`<p class="mini">✅ Banda completa creada: <strong>Los Faros del Sur</strong> en «SIM · Faro Producciones».</p>`}
      <p class="muted mini" id="sim-estado" aria-live="polite"></p>
    </section>` : ''}

    ${!of ? (enVistaLector() ? h`<div class="vacio">Estás viendo «Mis bandas». Cambia a una oficina en el selector de arriba.</div>` : '') : h`
    <div class="rejilla dos">
      <section class="caja"><h2>Equipo de ${of.nombre}</h2>
        ${!state.esSuper ? h`<p>Tu rol: <span class="rol rol-${miRol === 'consulta' ? 'editor' : miRol}">${nombreRolOf(miRol)}</span></p>` : ''}
        <ul class="contactos" id="staff">
          ${adminEmails().map((m) => h`<li><strong>${m}</strong> <span class="rol rol-admin">Administrador</span></li>`)}
          ${staff.map((s) => h`<li><strong>${s.nombre || s.id}</strong> <span class="muted">${s.id}</span>${estadoStaff(s) ? h` <span class="badge">${estadoStaff(s)}</span>` : ''}
            ${resp ? h`<div class="fila-btn"><select class="sel-rol" data-rol="${s.id}" aria-label="Rol">${Object.entries(ROLES_OFICINA).map(([k, t]) => h`<option value="${k}" ${(s.rol === 'consulta' ? 'editor' : s.rol) === k ? 'selected' : ''}>${t}</option>`)}</select>
              ${s.id !== state.email ? h`<button class="btn sm" type="button" data-invitar-staff="${s.id}">${s.invitadoEn ? 'Reenviar invitación' : 'Enviar invitación'}</button>` : ''}
              ${s.id !== state.email ? h`<button class="btn sm danger" type="button" data-quitar="${s.id}">Quitar</button>` : ''}</div>`
              : h` <span class="rol">${nombreRolOf(s.rol)}</span>`}
            ${s.rol !== 'responsable' ? h`<details class="perm-det" data-staff="${s.id}" ${abiertosPerm.has(s.id) ? 'open' : ''}><summary>Qué ve y qué edita · <span class="muted">${textoPermisos(permisosOfDe(s))}</span></summary>
              ${!resp ? h`<p class="muted mini">Solo el responsable de la oficina puede cambiarlo.</p>` : ''}${tablaPermisos(APARTADOS_OF, permisosOfDe(s), { email: s.id, deshabilitado: !resp, ambito: 'of' })}</details>` : ''}</li>`)}
        </ul>
        ${resp ? h`<form id="f-staff" class="form" novalidate><h3>Añadir compañero</h3><div class="campos">
          <label class="campo"><span>Correo de Google</span><input name="email" type="email" inputmode="email" autocomplete="off"></label>
          <label class="campo"><span>Nombre</span><input name="nombre" autocomplete="off"></label>
          <label class="campo"><span>Rol</span><select name="rol">${Object.entries(ROLES_OFICINA).map(([k, t]) => h`<option value="${k}" ${k === (staff.length ? 'editor' : 'responsable') ? 'selected' : ''}>${t}</option>`)}</select></label>
        </div><label class="chk"><input type="checkbox" name="invitar" checked> Mandarle la invitación por correo</label>
        <p class="muted mini">Entrará con su cuenta de Google de ese correo y verá la oficina con su rol. Con otro correo no tendrá acceso.</p>
        <button class="btn sm primary" type="submit">${ico('mas1')} Añadir a la oficina</button></form>` : h`<p class="muted mini">Solo el responsable de la oficina o el administrador pueden añadir compañeros y cambiar roles.</p>`}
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
    ${bloquePresskit({ oid: of.id, gid: '' })}
    ${resp ? h`<section class="caja" id="marca-of"><h2>Imagen y estética de ${of.nombre}</h2>
      <p class="muted mini">Se aplica a toda la app cuando trabajas en esta oficina, a sus hojas impresas y a las bandas que no tengan estética propia.</p>
      ${editorMarca({ id: 'em-of', marca: of.marca || {}, logo: of.logoUrl || '', portada: of.portadaUrl || '', titulo: 'Logo, portada y estética', colores: true })}
      <button class="btn primary sm" type="button" id="b-guardar-marca">${ico('guardar')} Guardar imagen y estética</button>
    </section>` : ''}
    ${resp ? h`<section class="caja" id="impresion-of"><h2>Hoja impresa</h2>
      <p class="muted mini">Cómo se ven las tablas en las hojas de ruta, tour books y riders impresos. Usa los colores de la estética de la oficina.</p>
      <div class="estilos-imp" role="radiogroup" aria-label="Estilo de las tablas">${[['sencillo', 'Sencillo', 'Líneas finas y títulos con una barra de color'], ['color', 'Con color', 'Títulos y cabeceras rellenos con el color de la oficina'], ['cebra', 'Cebra', 'Filas alternas con un tono suave del color']].map(([k, t, d]) => h`<button type="button" role="radio" class="estilo-imp ${(of.marca?.impresion || 'sencillo') === k ? 'on' : ''}" aria-checked="${(of.marca?.impresion || 'sencillo') === k ? 'true' : 'false'}" data-imp="${k}"><span class="muestra muestra-${k}"><i></i><i></i><i></i><i></i></span><strong>${t}</strong><small>${d}</small></button>`)}</div>
    </section>` : ''}
    ${editaOf(of.id) ? h`<section class="caja" id="autorrelleno-of"><h2>Autorrelleno de hojas de ruta</h2>
      <p class="muted mini">Buzones de la oficina (booking, producción…) que se podrán leer en «Autocompletar con Gmail», siempre con permiso de <strong>solo lectura</strong> y pidiendo entrar en cada buzón. No se guarda ninguna contraseña ni correo.</p>
      <label class="campo full"><span>Buzones (uno por línea, máx. 10)</span><textarea id="ar-correos" rows="3" placeholder="booking@tuoficina.com&#10;produccion@tuoficina.com"></textarea></label>
      <label class="campo full"><span>Búsqueda habitual en Gmail</span><input id="ar-busqueda" placeholder='p. ej. from:(promotor.com OR sala.es) newer_than:60d'></label>
      <p class="mini" id="ar-aprendido">Cargando lo aprendido…</p>
      <div class="fila-btn"><button class="btn primary sm" type="button" id="ar-guardar">${ico('guardar')} Guardar</button>
        <button class="btn sm ghost danger" type="button" id="ar-olvidar">Olvidar lo aprendido</button></div></section>` : ''}
    <section class="caja"><h2>Cómo dar acceso a una banda</h2>
      <ol class="simple"><li>Ve a <a href="#/grupos">Bandas</a> y abre la banda.</li><li>Pulsa <strong>Enlace de invitación</strong> → <strong>Enviar</strong> (WhatsApp, correo…).</li>
      <li>Cada miembro abre el enlace y entra con su cuenta de Google: queda unido a esa banda como <strong>lector</strong>. Desde la banda puedes hacerle <strong>Editor de banda</strong>.</li></ol>
    </section>
    ${resp ? h`<section class="caja"><h2>Copia de seguridad</h2><p class="muted mini">Descarga todos los datos de ${of.nombre} (bandas, hojas de ruta, finanzas, directorio y equipo) en un archivo JSON. Guárdalo en un sitio seguro: contiene datos privados.</p>
      <button class="btn sm" type="button" id="b-copia">${ico('guardar')} Descargar copia</button></section>` : ''}
    ${resp ? h`<section class="caja" id="actividad"><h2>Actividad reciente</h2>
      <p class="muted mini">Quién ha cambiado roles, permisos, enlaces o ha borrado algo en ${of.nombre}. No se puede editar ni borrar.</p>
      <div id="registro"><p class="muted">Cargando…</p></div></section>` : ''}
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
  montarPerfiles();
  montarMigrar();
  montarPresskit($('#presskit-oficina'));
  $('#staff')?.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-invitar-staff]'); if (!b) return;
    const persona = (state.staff[of.id] || []).find((x) => x.id === b.dataset.invitarStaff); if (!persona) return;
    b.disabled = true;
    try { if (await enviarInvitacionStaff(of, persona)) { toast('Invitación enviada'); setTimeout(() => vista(_, __, main), 300); } }
    catch (er) { toast(er.message, 'error'); } finally { b.disabled = false; }
  });
  $('#staff')?.addEventListener('change', async (e) => {
    const c = e.target.closest('[data-perm]');
    if (c) {
      const det = c.closest('[data-staff]'); abiertosPerm.add(det.dataset.staff); ajustarPermisos(det, c);
      try { const pm = leerPermisos(det); await guardarPermisosStaff(of.id, det.dataset.staff, pm); det.querySelector('summary .muted').textContent = textoPermisos(pm); toast('Permisos guardados'); }
      catch (er) { toast(er.message, 'error'); vista(_, __, main); }
      return;
    }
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
  if ($('#autorrelleno-of')) {
    const pintarAr = (aj) => {
      if (!$('#ar-correos')) return;
      $('#ar-correos').value = $('#ar-correos').defaultValue = (aj.correos || []).join('\n'); $('#ar-busqueda').value = $('#ar-busqueda').defaultValue = aj.busqueda || '';
      const n = Object.keys(aj.mapa || {}).length;
      setHTML($('#ar-aprendido'), n ? h`La oficina ya reconoce <strong>${n}</strong> etiquetas aprendidas de los textos pegados (p. ej. ${Object.keys(aj.mapa).slice(0, 4).map((k) => `«${k}»`).join(', ')}).` : h`<span class="muted">Aún no ha aprendido nada: se aprende al usar «Pegar texto o correo» en las hojas de ruta.</span>`);
    };
    leerAjustes(of.id).then(pintarAr);
    $('#ar-guardar').onclick = async () => {
      const correos = [...new Set($('#ar-correos').value.split(/[\s,;]+/).map((x) => x.trim().toLowerCase()).filter(Boolean))];
      const malos = correos.filter((c) => !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(c));
      if (malos.length) return toast('Revisa: ' + malos.join(', '), 'error');
      if (correos.length > 10) return toast('Máximo 10 buzones', 'error');
      try { await guardarAjustes(of.id, { correos, busqueda: $('#ar-busqueda').value.trim().slice(0, 500) }); toast('Autorrelleno guardado'); } catch (er) { toast(er.message, 'error'); }
    };
    $('#ar-olvidar').onclick = async () => {
      if (!await confirmar('Olvidar lo aprendido', 'La oficina dejará de reconocer las etiquetas aprendidas (el diccionario básico sigue funcionando).', 'Olvidar', 'danger')) return;
      try { await guardarAjustes(of.id, { mapa: {} }); Object.keys(localStorage).filter((k) => k === 'mt.aprendido.' + of.id).forEach((k) => localStorage.removeItem(k)); pintarAr(await leerAjustes(of.id)); toast('Olvidado'); } catch (er) { toast(er.message, 'error'); }
    };
  }
  const leerMarca = $('#em-of') ? activarEditor($('#em-of'), { marca: of.marca || {}, logo: of.logoUrl || '', portada: of.portadaUrl || '' }) : null;
  $('#b-guardar-marca')?.addEventListener('click', async (e) => {
    const v = leerMarca(); e.target.closest('button').disabled = true;
    try { await guardarOficina(of.id, { logoUrl: v.logo, portadaUrl: v.portada || '', marca: { ...v.marca, impresion: of.marca?.impresion || 'sencillo' } }); delete $('#em-of').dataset.cambiado; toast('Imagen y estética guardadas'); }
    catch (er) { toast('No se pudo guardar: ' + er.message, 'error'); } finally { e.target.closest('button').disabled = false; }
  });
  // Estilo de las tablas impresas (se guarda en la marca de la oficina, así llega también a las bandas)
  $('#impresion-of')?.addEventListener('click', async (e) => {
    const b = e.target.closest('[data-imp]'); if (!b) return;
    const imp = b.dataset.imp;
    try { await guardarOficina(of.id, { marca: { ...(of.marca || {}), impresion: imp } }); of.marca = { ...(of.marca || {}), impresion: imp };
      $$('#impresion-of [data-imp]').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-checked', String(x === b)); });
      toast('Estilo de la hoja impresa guardado'); }
    catch (er) { toast('No se pudo guardar: ' + er.message, 'error'); }
  });
  $('#f-staff')?.addEventListener('submit', async (ev) => {
    ev.preventDefault();
    const f = ev.target, email = f.elements.email.value.trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast('Correo no válido', 'error');
    if (adminEmails().map((x) => x.toLowerCase()).includes(email)) return toast('Ese correo es el administrador: ya tiene acceso a todo', 'error');
    const persona = { id: email, nombre: f.elements.nombre.value.trim(), rol: f.elements.rol.value };
    try {
      await añadirStaff(of.id, email, persona.nombre, persona.rol); toast(`Añadido a ${of.nombre} como ${ROLES_OFICINA[persona.rol]}`);
      if (f.elements.invitar.checked) await enviarInvitacionStaff(of, persona).then((ok) => ok && toast('Invitación enviada'));
      setTimeout(() => vista(_, __, main), 300);
    } catch (er) { toast(er.message, 'error'); }
  });
  $('#b-copia')?.addEventListener('click', async (e) => {
    const b = e.target.closest('button'); b.disabled = true;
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
  // Simulación (solo administrador)
  $('#b-sim-crear')?.addEventListener('click', async (e) => {
    if (!await confirmar('Crear simulación', 'Se crearán 3 oficinas, 8 bandas, unas 60 hojas de ruta con finanzas y advance, directorio, vehículos y material de ejemplo. Tarda unos segundos.', 'Crear')) return;
    e.target.closest('button').disabled = true;
    try { const n = await crearSimulacion((t) => { $('#sim-estado').textContent = t; }); toast(`Simulación creada (${n} registros)`); }
    catch (er) { toast('No se pudo crear: ' + er.message, 'error'); e.target.closest('button').disabled = false; }
  });
  $('#b-sim-completa')?.addEventListener('click', async (e) => {
    if (!await confirmar('Crear banda completa', 'Se creará la oficina «SIM · Faro Producciones» con la banda «Los Faros del Sur» y todos los campos de la app rellenos. Todo es ficticio y se borra con «Borrar la simulación».', 'Crear')) return;
    e.target.closest('button').disabled = true;
    try {
      const r = await crearBandaCompleta((t) => { $('#sim-estado').textContent = t; });
      toast(`Banda completa creada (${r.total} registros)`);
      cambiarVista(r.oid); location.hash = '#/grupo/' + r.gid;
    } catch (er) { toast('No se pudo crear: ' + er.message, 'error'); e.target.closest('button').disabled = false; }
  });
  $('#b-sim-borrar')?.addEventListener('click', async (e) => {
    if (!await confirmar('Borrar simulación', 'Se borrarán todas las oficinas «SIM ·» con todo su contenido. Los datos reales no se tocan.', 'Borrar simulación', 'danger')) return;
    e.target.closest('button').disabled = true;
    try { const n = await borrarSimulacion((t) => { $('#sim-estado').textContent = t; }); toast(`Simulación borrada (${n} oficinas)`); }
    catch (er) { toast('No se pudo borrar: ' + er.message, 'error'); e.target.closest('button').disabled = false; }
  });
  // Actividad reciente
  if ($('#registro')) leerRegistro(of.id, 40).then((L) => {
    if (!$('#registro')) return;
    setHTML($('#registro'), L.length ? h`<ul class="registro">${L.map((r) => h`<li><time>${(r.fecha?.toDate ? r.fecha.toDate() : r.fecha?.seconds ? new Date(r.fecha.seconds * 1000) : null)?.toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) || ''}</time><span>${r.detalle}</span><small>${r.nombre || r.por}</small></li>`)}</ul>`
      : h`<p class="muted">Aún no hay actividad registrada.</p>`);
  }).catch(() => $('#registro') && setHTML($('#registro'), h`<p class="muted">No se pudo cargar.</p>`));
  // Borrar una oficina exige escribir su nombre: es irreversible
  $('#b-borrar-of')?.addEventListener('click', async () => {
    const ok = await modal({ titulo: 'Borrar oficina', cuerpo: h`<p class="mini"><strong>No se puede deshacer.</strong> Se borrarán «${of.nombre}», todas sus bandas, hojas de ruta, finanzas, directorio, vehículos, material y accesos.</p>
      <label class="campo full"><span>Escribe el nombre de la oficina para confirmar</span><input id="m-conf" autocomplete="off"></label>`,
      botones: [{ txt: 'Cancelar', val: null }, { txt: 'Borrar para siempre', cls: 'danger', val: (w) => w.querySelector('#m-conf').value.trim() === (of.nombre || '').trim() }] });
    if (ok === null) return;
    if (!ok) return toast('El nombre no coincide: no se ha borrado nada', 'error');
    try { await borrarOficina(of.id, (k, n) => toast(`Borrando bandas ${k}/${n}…`, 'aviso')); toast('Oficina borrada'); } catch (er) { toast(er.message, 'error'); }
  });
}
