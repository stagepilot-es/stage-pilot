// Bandas: listado, ficha (con enlace de invitación y miembros) y edición
import { h, setHTML, $, toast, confirmar, ir, safeUrl, telHref, fmtFecha, todayISO, compartirTexto } from '../util.js';
import { ico } from '../iconos.js';
import { state, esStaff, veDirBanda, editaDirBanda, puedeEditar, gestiona, editaOf, veOficina, enVistaLector, gruposVisibles, oficinaActiva, guardarGrupo, borrarGrupo, enlaceInvitacion, miembrosBanda, quitarMiembro, salirDeBanda, permisosDe, guardarPermisosMiembro, permisoBanda, respOf, CAMPOS_COMPARTIBLES, guardarPermisosBanda, APARTADOS_BA, editaApart } from '../db.js';
import { tablaPermisos, leerPermisos, ajustarPermisos, textoPermisos } from '../permisos.js';
const abiertosPerm = new Set();   // personas cuyo «Qué ve y qué edita» está abierto (se mantiene al repintar)
import { store } from '../util.js';
import { campo, lista as listaEd, activarListas, leerFormulario, leerMarcas, campoMarcas } from '../form.js';
import { TIPOS_DIA } from '../catalogos.js';
import { distanciaKm } from '../geo.js';
import { imprimirVarias, icsVarios } from '../export.js';
import { compartirArchivo, normaliza, tintaSobre } from '../util.js';
import { leerRiders, puedeRiders } from './riders.js';
import { editorMarca, activarEditor, estiloInline, imgSrc, cabeceraOficina } from '../marca.js';
import { bloqueDni, montarDni, limpiarDnis } from '../dni.js';
import { bloqueTourParty, montarTourParty } from '../tourparty.js';
import { bloqueInvitarBanda, montarInvitarBanda, selectVinculo, guardarVinculo, nombreVinculado } from '../invitaciones.js';
import { bloqueMerch, montarResumenMerch } from './merch.js';
import { bloquePresskit, montarPresskit } from '../presskit.js';
import { TIPOS_HAB } from '../catalogos.js';

// Estética propia de la banda (o la de su oficina para quien no ve la oficina)
export const estiloBanda = (g) => (g.marca?.estetica ? estiloInline(g.marca) : '');
export const avatarBanda = (g, grande = false) => (imgSrc(g.logo)
  ? h`<div class="avatar con-img ${grande ? 'grande' : ''}"><img src="${imgSrc(g.logo)}" alt=""></div>`
  : h`<div class="avatar ${grande ? 'grande' : ''}">${(g.nombre || '?').slice(0, 2).toUpperCase()}</div>`);

export function lista(_, __, main) {
  const gs = gruposVisibles();
  const hoy = todayISO();
  const crear = !enVistaLector() && oficinaActiva() && editaOf(state.vista);
  setHTML(main, h`<div class="pagina">
    ${esStaff() && !enVistaLector() ? cabeceraOficina(oficinaActiva()) : ''}
    <div class="titulo-fila"><h1 class="titulo">${esStaff() && !enVistaLector() ? 'Bandas' : gs.length > 1 ? 'Mis bandas' : 'Mi banda'}</h1>
      ${crear ? h`<a class="btn primary" href="#/grupo/nuevo">${ico('mas1')}<span>Nueva banda</span></a>` : ''}</div>
    ${crear ? h`<p class="muted mini">Cada banda tiene su propio enlace de invitación. Ábrela y pulsa «Enlace de invitación» para mandárselo a sus miembros.</p>` : ''}
    ${!gs.length ? h`<div class="vacio">${ico('grupos', 'xl')}<p>${crear ? 'Todavía no hay bandas en esta oficina.' : !esStaff() || enVistaLector() ? 'Aún no estás en ninguna banda.' : 'Elige o crea una oficina en Más → Oficinas.'}</p></div>` : h`<div class="tarjetas grid">
      ${gs.map((g) => {
        const evs = state.eventos.filter((e) => e.grupoId === g.id && e.fecha >= hoy);
        return h`<a class="tarjeta grupo" href="#/grupo/${g.id}" style="--gc:${g.color || '#F4C430'};--gt:${tintaSobre(g.color || '#F4C430')}">
          ${avatarBanda(g)}
          <div class="t-cuerpo"><h3>${g.nombre}</h3><p>${[g.estilo, enVistaLector() ? g.oficinaNombre : ''].filter(Boolean).join(', ')}</p>
          <p class="t-grupos">${evs.length} fecha${evs.length === 1 ? '' : 's'} próxima${evs.length === 1 ? '' : 's'}${evs[0] ? h` · siguiente: ${fmtFecha(evs[0].fecha, { day: 'numeric', month: 'short' })} ${evs[0].ciudad || ''}` : ''}</p></div></a>`;
      })}</div>`}
  </div>`);
}

export async function detalle(id, _p, main = $('#vista')) {
  const g = state.grupos[id];
  if (!g) { setHTML(main, h`<div class="vacio">${state.listo ? 'Banda no encontrada o sin acceso.' : 'Cargando…'} <a href="#/grupos">Volver</a></div>`); return; }
  const editor = puedeEditar(g);          // editar la ficha (oficina o miembro con permiso)
  const creaHojas = permisoBanda(g.oficinaId, id, 'hojas');
  const gest = gestiona(g);               // enlaces, miembros, borrar (oficina)
  const deOficina = veOficina(g.oficinaId);
  const hoy = todayISO();
  const prox = state.eventos.filter((e) => e.grupoId === id && e.fecha >= hoy);
  let kmGira = 0;
  prox.forEach((e, i) => { const a = prox[i - 1]?.venue, b = e.venue; if (a?.lat && b?.lat) kmGira += distanciaKm(a, b); });

  setHTML(main, h`<div class="pagina ficha banda-marca" style="--gc:${g.color || '#F4C430'};--gt:${tintaSobre(g.color || '#F4C430')};${estiloBanda(g)}">
    <a href="#/grupos" class="volver">${ico('atras')} ${deOficina ? 'Bandas' : 'Mis bandas'}</a>
    ${imgSrc(g.portada) ? h`<div class="portada"><img src="${imgSrc(g.portada)}" alt="Portada de ${g.nombre}"></div>` : ''}
    <header class="ficha-cab ${imgSrc(g.portada) ? 'sobre-portada' : ''}">${avatarBanda(g, true)}
      <div><h1>${g.nombre}</h1></div></header>
    <div class="ficha-info"><p class="sub">${[g.estilo, g.oficinaNombre].filter(Boolean).join(', ')}</p>
      ${!deOficina ? h`<p>Tu rol: <span class="rol rol-lector">Integrante de banda</span></p>
        <p class="mini muted mis-permisos">${textoPermisos(permisosDe(state.permBanda[id]))}</p>` : ''}</div>
    <div class="acciones">
      ${editor ? h`<a class="btn primary" href="#/grupo/${id}/editar">${ico('editar')}<span>Editar</span></a>` : ''}
      ${creaHojas ? h`<a class="btn" href="#/evento/nuevo?grupo=${id}">${ico('mas1')}<span>Nueva fecha</span></a>` : ''}
      ${gest ? h`<button class="btn" id="b-invitar" type="button">${ico('mail')}<span>Invitar</span></button>
        <button class="btn danger" id="b-borrar" type="button">${ico('borrar')}<span>Borrar</span></button>` : ''}
      ${prox.length ? h`<button class="btn" type="button" id="b-tourbook">${ico('imprimir')}<span>Tour book (PDF)</span></button>
        <button class="btn" type="button" id="b-icsgira">${ico('calendario')}<span>Fechas al calendario</span></button>` : ''}
      ${!deOficina ? h`<button class="btn ghost danger" id="b-salir" type="button">${ico('salir')}<span>Salir de la banda</span></button>` : ''}
    </div>
    <div class="rejilla">
      <section class="caja" id="riders-banda"><h2>Riders</h2><div class="r-lista"><p class="muted">Cargando…</p></div>
        <div class="fila-btn">${puedeRiders(g) ? h`<a class="btn sm primary" href="#/rider/${id}/nuevo">${ico('mas1')} Nuevo rider</a>` : ''}<a class="btn sm" href="#/riders?grupo=${id}">Ver repositorio</a></div></section>
      ${veDirBanda(id) ? h`<section class="caja" id="dir-banda"><h2>Directorio de sitios</h2>
        <p class="muted">${(state.dirBanda[id] || []).length ? `${state.dirBanda[id].length} sitio${state.dirBanda[id].length === 1 ? '' : 's'} guardado${state.dirBanda[id].length === 1 ? '' : 's'}` : 'Salas, hoteles, restaurantes y locales de ensayo de la banda.'}</p>
        <div class="fila-btn">${editaDirBanda(id) ? h`<a class="btn sm primary" href="#/directorio/nuevo?banda=${id}">${ico('mas1')} Añadir sitio</a>` : ''}<a class="btn sm" href="#/directorio?banda=${id}">Ver directorio</a></div></section>` : ''}
      ${gest ? h`<section class="caja ancha privado" id="invitacion"><h2>✉️ Invitaciones y miembros (solo la oficina)</h2>
        ${bloqueInvitarBanda(g)}
        <details class="inv-general"><summary>Enlace general de la banda (sin correo)</summary>
        <p class="mini">Quien tenga este enlace entra como lector con cualquier cuenta de Google. Es más cómodo pero menos seguro que la invitación por correo: mándalo <strong>solo a los miembros de ${g.nombre}</strong>.</p>
        <div class="con-btn"><input id="inv-url" readonly placeholder="Pulsa «Mostrar enlace»"><button class="btn" type="button" id="b-mostrar">Mostrar enlace</button></div>
        <div class="fila-btn"><button class="btn sm" type="button" id="b-compartir">${ico('compartir')} Enviar</button>
          <button class="btn sm" type="button" id="b-copiar">${ico('copiar')} Copiar</button>
          <button class="btn sm danger" type="button" id="b-regenerar">Cambiar enlace</button></div>
        <div class="fila-btn"><label class="campo inline"><span>Los enlaces nuevos caducan</span><select id="inv-dias">${[[7, 'a los 7 días'], [30, 'a los 30 días'], [90, 'a los 90 días'], [0, 'nunca']].map(([d, t]) => h`<option value="${d}" ${store.get('diasInvitacion', 30) === d ? 'selected' : ''}>${t}</option>`)}</select></label></div>
        <p class="muted mini" id="inv-caduca"></p>
        <p class="muted mini">«Cambiar enlace» anula el anterior (por si se ha reenviado a quien no debía). Quien ya esté dentro sigue dentro. Un enlace caducado no deja entrar a nadie nuevo.</p></details>
        <h3>Miembros</h3><p class="muted mini">Todos son integrantes de banda: por defecto ven la banda (sin DNI) y no editan. El responsable de la oficina decide, persona a persona, qué ve y qué edita.</p><div id="miembros"><p class="muted">Cargando…</p></div>
      </section>` : ''}
      ${gest ? h`<section class="caja ancha privado" id="permisos-banda"><h2>Datos económicos que ve la banda</h2>
        <p class="mini">Por defecto la banda no ve ningún dato económico. Marca lo que quieres que vea en cada hoja de ruta de ${g.nombre}.</p>
        <div class="permisos">${Object.entries(CAMPOS_COMPARTIBLES).map(([k, t]) => h`<label class="chk"><input type="checkbox" data-permiso="${k}" ${g.compartir?.[k] ? 'checked' : ''} ${respOf(g.oficinaId) ? '' : 'disabled'}> <span>${t}</span></label>`)}</div>
        ${respOf(g.oficinaId) ? h`<button class="btn sm primary" type="button" id="b-permisos">Guardar permisos</button>` : h`<p class="muted mini">Solo el responsable de la oficina puede cambiarlo.</p>`}
      </section>` : ''}
      <section class="caja ancha"><h2>Próximas fechas (${prox.length})${kmGira ? h` <small class="muted">· ≈ ${Math.round(kmGira * 1.25)} km por carretera (estimado)</small>` : ''}</h2>
        ${prox.length ? h`<ul class="gira">${prox.map((e) => h`<li><a href="#/evento/${e.id}"><time>${fmtFecha(e.fecha, { weekday: 'short', day: 'numeric', month: 'short' })}</time><strong>${e.ciudad || e.titulo}</strong><span class="muted">${e.venue?.nombre || TIPOS_DIA[e.tipo] || ''}</span></a></li>`)}</ul>` : h`<p class="muted">Sin fechas próximas.</p>`}
      </section>
      ${g.contacto ? h`<section class="caja"><h2>Contacto principal</h2><p class="pre">${g.contacto}</p></section>` : ''}
      ${g.miembros?.length ? h`<section class="caja"><h2>Componentes y equipo</h2><ul class="contactos">${g.miembros.map((m) => h`<li><strong>${m.nombre}</strong> <span class="muted">${m.funcion}</span>
        <div>${m.telefono ? h`<a class="link-ico" href="${telHref(m.telefono)}">${ico('tel')}${m.telefono}</a>` : ''}${m.dieta ? h` <span class="badge">🍽 ${m.dieta}</span>` : ''}</div>
        ${m.email ? h`<div><a class="link-ico" href="mailto:${m.email}">${ico('mail')}${m.email}</a></div>` : ''}${m.emergencia ? h`<div class="mini">🆘 Emergencia: ${m.emergencia}</div>` : ''}</li>`)}</ul></section>` : ''}
      ${bloqueTourParty(g)}
      ${bloquePresskit({ oid: g.oficinaId, gid: g.id })}
      ${g.rooming?.length ? h`<section class="caja" id="rooming-banda"><h2>Rooming</h2><ul class="simple">${g.rooming.map((r) => h`<li><strong>${TIPOS_HAB[r.tipo] || 'Habitación'}</strong> ${r.ocupantes}${r.notas ? h` <span class="muted mini">· ${r.notas}</span>` : ''}</li>`)}</ul>
        <p class="muted mini">${g.rooming.length} habitaci${g.rooming.length === 1 ? 'ón' : 'ones'}. En cada hoja de ruta, «Copiar rooming de la banda» lo pasa al hotel.</p></section>` : ''}
      ${bloqueMerch(g)}
      ${bloqueDni(g)}
      ${g.rider ? h`<section class="caja"><h2>Rider técnico</h2><p class="pre">${g.rider}</p></section>` : ''}
      ${g.hospitality ? h`<section class="caja"><h2>Hospitality</h2><p class="pre">${g.hospitality}</p></section>` : ''}
      ${g.enlaces?.length ? h`<section class="caja"><h2>Documentos</h2><ul class="simple">${g.enlaces.map((l) => safeUrl(l.url) ? h`<li><a target="_blank" rel="noopener" href="${safeUrl(l.url)}">${l.titulo || l.url}</a></li>` : '')}</ul></section>` : ''}
      ${g.notas ? h`<section class="caja"><h2>Notas</h2><p class="pre">${g.notas}</p></section>` : ''}
    </div></div>`);
  leerRiders(g).then((rs) => {
    const box = $('#riders-banda .r-lista'); if (!box) return;
    setHTML(box, rs.length ? h`<ul class="lista-riders">${rs.map((r) => h`<li><a href="#/rider/${id}/${r.id}"><strong>${r.nombre}</strong><small>${[r.version, r.canales?.length ? r.canales.length + ' canales' : '', r.pdf ? 'PDF' : ''].filter(Boolean).join(' · ')}</small></a></li>`)}</ul>` : h`<p class="muted">Aún no hay riders.</p>`);
  }).catch(() => $('#riders-banda .r-lista') && setHTML($('#riders-banda .r-lista'), h`<p class="muted">No se pudieron cargar los riders.</p>`));

  $('#b-tourbook')?.addEventListener('click', () => imprimirVarias(prox, `${g.nombre} — Tour book`));
  montarDni($('#dni-banda'), g);
  montarTourParty(g);
  montarResumenMerch($('#merch-banda'), g);
  montarPresskit($('#presskit-banda'));
  $('#b-icsgira')?.addEventListener('click', () => compartirArchivo(`${normaliza(g.nombre).replace(/[^a-z0-9]+/g, '-')}-fechas.ics`, icsVarios(prox), 'text/calendar'));
  if ($('#b-salir')) {
    $('#b-salir').onclick = async () => {
      if (!await confirmar('Salir de la banda', `Dejarás de ver las hojas de ruta de «${g.nombre}». Para volver necesitarás otra vez el enlace.`, 'Salir', 'danger')) return;
      try { await salirDeBanda(g); toast('Has salido de la banda'); setTimeout(() => location.reload(), 600); } catch (e) { toast(e.message, 'error'); }
    };
  }
  if (!gest) return;

  // ---- Invitación ----
  const obtener = async (regenerar = false) => {
    const { url, caduca } = await enlaceInvitacion(g, regenerar, +$('#inv-dias').value);
    $('#inv-url').value = url;
    $('#inv-caduca').textContent = caduca ? `Este enlace caduca el ${caduca.toLocaleDateString('es-ES', { day: 'numeric', month: 'long', year: 'numeric' })}.` : 'Este enlace no caduca.';
    return url;
  };
  $('#inv-dias').onchange = (e) => { store.set('diasInvitacion', +e.target.value); toast('Se aplicará al próximo enlace que crees («Cambiar enlace»)'); };
  $('#b-permisos')?.addEventListener('click', async (e) => {
    const permisos = Object.fromEntries([...document.querySelectorAll('[data-permiso]')].map((c) => [c.dataset.permiso, c.checked]));
    e.target.closest('button').disabled = true;
    try { await guardarPermisosBanda(g, permisos); toast('Permisos guardados: la banda ya ve solo lo marcado'); }
    catch (er) { toast(er.message, 'error'); } finally { e.target.closest('button').disabled = false; }
  });
  $('#b-mostrar').onclick = () => obtener().catch((e) => toast(e.message, 'error'));
  $('#b-invitar').onclick = () => { $('#invitacion').scrollIntoView({ behavior: 'smooth' }); };
  $('#b-copiar').onclick = async () => {
    const url = $('#inv-url').value || await obtener();
    try { await navigator.clipboard.writeText(url); toast('Enlace copiado'); } catch { $('#inv-url').select(); toast('Selecciona y copia el enlace', 'aviso'); }
  };
  $('#b-compartir').onclick = async () => {
    const url = $('#inv-url').value || await obtener();
    compartirTexto(`${g.oficinaNombre || 'Stage Pilot'} — ${g.nombre}`, `Hola, aquí tienes el acceso a las hojas de ruta de ${g.nombre} en la app de ${g.oficinaNombre || 'Stage Pilot'}. Entra con tu cuenta de Google:\n${url}`);
  };
  $('#b-regenerar').onclick = async () => {
    if (!await confirmar('Cambiar enlace', 'El enlace anterior dejará de funcionar. ¿Crear uno nuevo?', 'Cambiar', 'danger')) return;
    try { await obtener(true); toast('Enlace nuevo creado'); } catch (e) { toast(e.message, 'error'); }
  };

  const pintarMiembros = async () => {
    const box = $('#miembros'); if (!box) return;
    try {
      const ms = await miembrosBanda(g);
      const resp = respOf(g.oficinaId);
      setHTML(box, ms.length ? h`<p class="muted mini">${resp ? 'Elige, persona a persona, qué ve y qué edita en la app. Los cambios se aplican al momento.' : 'Solo el responsable de la oficina decide qué ve y qué edita cada persona.'}</p>
        <ul class="contactos miembros-perm">${ms.map((m) => { const pm = permisosDe(m); return h`<li data-miembro="${m.id}"><strong>${nombreVinculado(g, m) || m.nombre || m.id}</strong> <span class="muted">${m.id}</span>${m.invitadoEn && !m.entroEn ? h` <span class="badge aviso">Invitado · aún no ha entrado</span>` : ''}
        ${selectVinculo(g, m)}
        <details class="perm-det" ${abiertosPerm.has(m.id) ? 'open' : ''}><summary>Qué ve y qué edita · <span class="muted">${textoPermisos(pm)}</span></summary>
          ${tablaPermisos(APARTADOS_BA, pm, { email: m.id, deshabilitado: !resp })}</details>
        <div class="fila-btn"><button class="btn sm danger" type="button" data-quitar="${m.id}">Quitar acceso</button></div></li>`; })}</ul>`
        : h`<p class="muted">Nadie se ha unido todavía.</p>`);
    } catch (e) { setHTML(box, h`<p class="muted">No se pudieron cargar: ${e.message}</p>`); }
  };
  pintarMiembros();
  const repintarInv = montarInvitarBanda(g, () => pintarMiembros());
  $('#miembros').onchange = async (e) => {
    const v = e.target.closest('[data-vincular]');
    if (v) { try { await guardarVinculo(g, v.dataset.vincular, v.value); pintarMiembros(); repintarInv && repintarInv(); } catch (er) { toast(er.message, 'error'); } return; }
    const c = e.target.closest('[data-perm]');
    if (c) {
      const li = c.closest('[data-miembro]'); abiertosPerm.add(li.dataset.miembro);
      ajustarPermisos(li, c);
      try { const pm = leerPermisos(li); await guardarPermisosMiembro(g, c.dataset.email, pm); li.querySelector('summary .muted').textContent = textoPermisos(pm); toast('Permisos guardados'); } catch (er) { toast(er.message, 'error'); pintarMiembros(); }
    }
  };
  $('#miembros').onclick = async (e) => {
    const b = e.target.closest('[data-quitar]'); if (!b) return;
    if (!await confirmar('Quitar acceso', `${b.dataset.quitar} dejará de ver «${g.nombre}».`, 'Quitar', 'danger')) return;
    try { await quitarMiembro(g, b.dataset.quitar); toast('Acceso retirado'); pintarMiembros(); repintarInv && repintarInv(); } catch (er) { toast(er.message, 'error'); }
  };

  $('#b-borrar').onclick = async () => {
    const n = state.eventos.filter((e) => e.grupoId === id).length;
    if (!await confirmar('Borrar banda', `Se borrará «${g.nombre}»${n ? `, sus ${n} hoja(s) de ruta` : ''} y el acceso de sus miembros. No se puede deshacer.`, 'Borrar', 'danger')) return;
    try { await borrarGrupo(g); toast('Banda borrada'); ir('/grupos'); } catch (e) { toast(e.message, 'error'); }
  };
}

export function editar(id, _p, main = $('#vista')) {
  const g = id ? state.grupos[id] : { color: '#ff5a1f', oficinaId: state.vista };
  if (!g) { setHTML(main, h`<div class="vacio">${state.listo ? 'No encontrado o sin permiso para verlo.' : 'Cargando…'} <a href="#/grupos">Volver</a></div>`); return; }
  const permitido = id ? puedeEditar(g) : (state.oficinas[g.oficinaId] && editaOf(g.oficinaId));
  if (!permitido) { setHTML(main, h`<div class="vacio">${id ? 'No tienes permiso para editar esta banda.' : 'Elige una oficina en la que puedas crear bandas (selector de arriba).'}</div>`); return; }
  setHTML(main, h`<div class="pagina">
    <a href="#${id ? '/grupo/' + id : '/grupos'}" class="volver">${ico('atras')} Cancelar</a>
    <h1 class="titulo">${id ? 'Editar banda' : 'Nueva banda'}</h1>
    <p class="muted">Oficina: <strong>${state.oficinas[g.oficinaId]?.nombre || g.oficinaNombre || ''}</strong></p>
    <form id="f-gr" class="form" novalidate>${campoMarcas(g.bloquesOk)}
      <fieldset><legend>Datos</legend><div class="campos">
        ${campo('Nombre *', 'nombre', g.nombre)}${campo('Estilo', 'estilo', g.estilo)}
        ${campo('Color', 'color', g.color || '#ff5a1f', { type: 'color' })}
        ${campo('Contacto principal (manager, tour manager…)', 'contacto', g.contacto, { type: 'textarea', full: true, rows: 2 })}
      </div></fieldset>
      ${editorMarca({ id: 'em-gr', marca: g.marca || {}, logo: g.logo || '', portada: g.portada || '', titulo: 'Imagen corporativa y estética' })}
      <p class="muted mini">Si no eliges estética, la banda usa la de su oficina.</p>
      <fieldset><legend>Componentes y equipo técnico</legend>${listaEd('miembros', g.miembros || [], '+ Añadir persona')}
        ${id ? '' : h`<p class="muted mini">Cuando guardes la banda podrás subir el DNI de cada persona (solo lo ven la oficina y quien edita la banda).</p>`}
        <p class="muted mini">Privacidad: las alergias o dietas por motivos de salud son datos especialmente protegidos (RGPD, art. 9). Apúntalas solo con el permiso de cada persona; solo las ven su banda y su oficina.</p></fieldset>
      <fieldset><legend>Rooming de la banda</legend>${listaEd('rooming', g.rooming || [], '+ Añadir habitación')}
        <p class="muted mini">Quién duerme con quién normalmente. En cada hoja de ruta se copia al hotel con un toque y se ajusta si hace falta.</p></fieldset>
      ${id ? bloqueDni(g, 'dni-form') : ''}
      <fieldset><legend>Técnico y hospitality</legend><div class="campos">
        ${campo('Rider técnico (resumen)', 'rider', g.rider, { type: 'textarea', full: true, rows: 4 })}
        ${campo('Hospitality', 'hospitality', g.hospitality, { type: 'textarea', full: true, rows: 3 })}
      </div></fieldset>
      <fieldset><legend>Documentos (enlaces a Drive, Dropbox…)</legend>${listaEd('enlaces', g.enlaces || [], '+ Añadir enlace')}</fieldset>
      <fieldset><legend>Notas</legend>${campo('Notas', 'notas', g.notas, { type: 'textarea', full: true })}</fieldset>
      <div class="barra-guardar"><a class="btn ghost" href="#${id ? '/grupo/' + id : '/grupos'}">Cancelar</a><button class="btn primary" type="submit">${ico('guardar')}<span>Guardar</span></button></div>
    </form></div>`);
  const form = $('#f-gr');
  activarListas(form);
  if (id) montarDni($('#dni-form'), g);
  const leerMarca = activarEditor($('#em-gr'), { marca: g.marca || {}, logo: g.logo || '', portada: g.portada || '' });
  let tocada = !!g.marca?.estetica;
  $('#em-gr').addEventListener('click', (e) => { if (e.target.closest('[data-estetica]')) tocada = true; });
  $('#em-gr').addEventListener('input', () => { tocada = true; });
  form.onsubmit = async (e) => {
    e.preventDefault();
    const d = leerFormulario(form);
    d.bloquesOk = leerMarcas(d.bloquesOk);
    if (!d.nombre) return toast('Pon el nombre de la banda', 'error');
    d.enlaces = (d.enlaces || []).filter((l) => safeUrl(l.url)).map((l) => ({ ...l, url: safeUrl(l.url) }));
    const m = leerMarca();
    Object.assign(d, { logo: m.logo, portada: m.portada, marca: tocada ? m.marca : {} });
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try { const nid = await guardarGrupo(g.oficinaId, id, d); if (id) await limpiarDnis({ ...g, id }, d.miembros); toast('Banda guardada'); ir('/grupo/' + nid); }
    catch (er) { toast('No se pudo guardar: ' + er.message, 'error'); btn.disabled = false; }
  };
}
