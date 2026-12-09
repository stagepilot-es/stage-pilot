// Ajustes: tema, combustible, instalación, privacidad y cuenta
import { h, setHTML, $, toast, store } from '../util.js';
import { state, salir, misDatos, darmeDeBaja, dispositivoCompartido, setDispositivoCompartido, DEMO, esStaff, leerEspacio, enVistaLector, gruposVisibles, guardarApariencia } from '../db.js';
import { editorMarca, activarEditor } from '../marca.js';
import * as A from '../avisos.js';
import { confirmar, modal, compartirArchivo } from '../util.js';
import { aplicarTema } from '../tema.js';
import { APP_NAME, APP_VERSION, DEFAULTS } from '../config.js';
import * as Bloqueo from '../bloqueo.js';

const TXT_MIA = 'Estás usando tu propia apariencia en este y en todos tus dispositivos.';
export async function vista(_, __, main) {
  const bioPosible = await Bloqueo.disponible();
  const bio = Bloqueo.activado(state.email) ? Bloqueo.config() : null;
  const veh = { ...DEFAULTS, ...store.get('vehiculo', {}) };
  const tema = store.get('tema', 'auto');
  // Apariencia personal: solo integrantes de banda. Empieza con la de la oficina y cada uno la cambia a su gusto.
  const g0 = enVistaLector() && !state.como ? gruposVisibles()[0] : null;
  const marcaOf = g0?.oficinaMarca || {};
  const miMarca = state.apariencia ? { ...marcaOf, ...state.apariencia } : marcaOf;
  setHTML(main, h`<div class="pagina">
    <h1 class="titulo">Ajustes</h1>
    <section class="caja version-app" id="version-app" data-abierto>
      <div class="ver-cab"><div><span class="mini muted">Versión instalada</span><strong id="v-num">${APP_NAME} ${APP_VERSION}</strong></div>
        <button class="btn sm" type="button" id="v-buscar">Buscar actualizaciones</button></div>
      <p class="mini muted" id="v-estado">La app busca versiones nuevas sola al abrirla y cada hora.</p>
      <p class="mini"><a href="https://github.com/stagepilot-es/stage-pilot/blob/main/CAMBIOS.md" target="_blank" rel="noopener">Ver las novedades de cada versión</a></p>
    </section>
    <div class="rejilla dos">
      <section class="caja" id="notificaciones"><h2>Notificaciones</h2><div id="n-cuerpo"></div></section>
      <section class="caja" id="seguridad"><h2>Seguridad</h2>
        <h3>Bloqueo con huella, cara o Windows Hello</h3>
        ${bio ? h`<p><span class="badge b-confirmado">Activado en este dispositivo</span></p>
          <label class="campo"><span>Bloquear tras</span><select id="s-min">${[1, 5, 15, 30, 60].map((m) => h`<option value="${m}" ${bio.minutos === m ? 'selected' : ''}>${m} min sin usarla</option>`)}</select></label>
          <div class="fila-btn"><button class="btn sm" type="button" id="s-ya">Bloquear ahora</button><button class="btn sm danger" type="button" id="s-off">Desactivar</button></div>`
        : bioPosible ? h`<p class="mini">Pide la huella o la cara al abrir la app y tras unos minutos sin usarla. Tu huella no sale del dispositivo: la app solo recibe un «sí».</p>
          <button class="btn sm primary" type="button" id="s-on">Activar en este dispositivo</button>`
        : h`<p class="mini muted">Este navegador no ofrece biometría. Funciona en iPhone y iPad (Safari, iOS 16 o superior), Android (Chrome), Mac con Touch ID y Windows con Windows Hello.</p>`}
        <ul class="simple mini muted">
          <li>Cerrar sesión borra todos los datos guardados en este dispositivo.</li>
          <li>Cada persona entra con su propia cuenta de Google: no compartáis cuentas.</li>
          <li>Si pierdes un móvil, cambia la contraseña de Google y cierra sus sesiones en tu cuenta de Google.</li>
        </ul>
      </section>

      <section class="caja"><h2>Apariencia</h2>
        <div class="segmentado" id="a-tema">${[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([k, t]) => h`<button type="button" data-t="${k}" class="${tema === k ? 'on' : ''}">${t}</button>`)}</div>
        ${g0 ? h`<div id="a-mia">
          <p class="mini muted" id="a-mia-txt">${state.apariencia ? TXT_MIA : 'Ahora ves los colores y la letra de la oficina. Puedes cambiarlos a tu gusto: solo lo verás tú.'}</p>
          ${editorMarca({ id: 'a-marca', marca: miMarca, titulo: 'Mi apariencia', colores: true, imagenes: false })}
          <div class="fila-btn"><button class="btn sm primary" type="button" id="a-mia-guardar">Guardar mi apariencia</button>
            <button class="btn sm ghost" type="button" id="a-mia-oficina" ${state.apariencia ? '' : 'hidden'}>Volver a la de la oficina</button></div>
        </div>` : ''}
      </section>

      <section class="caja"><h2>Calculadora de viajes (este dispositivo)</h2>
        <div class="campos">
          <label class="campo"><span>Consumo por defecto (l/100 km)</span><input id="a-consumo" type="number" inputmode="decimal" step="0.1" value="${veh.consumo}"></label>
          <label class="campo"><span>Precio combustible (€/l)</span><input id="a-precio" type="number" inputmode="decimal" step="0.01" value="${veh.precioLitro}"></label>
        </div><button class="btn sm" type="button" id="a-veh">Guardar</button>
      </section>

      <section class="caja"><h2>Instalar la app</h2>
        <ul class="simple">
          <li><strong>iPhone / iPad:</strong> abre la web en Safari → botón Compartir → «Añadir a pantalla de inicio».</li>
          <li><strong>Android:</strong> Chrome → menú ⋮ → «Instalar aplicación».</li>
          <li><strong>Windows / Mac:</strong> Chrome o Edge → icono de instalar en la barra de direcciones. En Mac con Safari: Archivo → «Añadir al Dock».</li>
        </ul>
        <button class="btn sm" type="button" id="a-instalar" hidden>Instalar ahora</button>
      </section>

      ${state.esSuper ? h`<section class="caja ancha" id="espacio"><h2>Espacio y copias de seguridad</h2><div id="espacio-cuerpo"><p class="muted">Cargando…</p></div></section>` : ''}
      <section class="caja ancha" id="privacidad"><h2>Privacidad y tus datos</h2>
        ${avisoPrivacidad()}
        <div class="fila-btn">
          <button class="btn sm" type="button" id="p-descargar">Descargar mis datos</button>
          ${state.esSuper ? '' : h`<button class="btn sm danger" type="button" id="p-baja">Darme de baja</button>`}
        </div>
        <label class="chk"><input type="checkbox" id="p-compartido" ${dispositivoCompartido() ? 'checked' : ''}> <span><strong>Dispositivo compartido</strong>: no guardar la sesión ni copia de los datos en este dispositivo (al cerrar la app hay que volver a entrar y no funciona sin conexión).</span></label>
      </section>

      <section class="caja"><h2>Cuenta</h2>
        <p>${state.email}</p><button class="btn danger sm" type="button" id="a-salir">Cerrar sesión</button>
        <p class="muted mini" id="con-sp">Con ${APP_NAME} · v${APP_VERSION}</p>
      </section>
    </div></div>`);

  // Buscar una versión nueva ahora (si la hay, se descarga y sale el aviso «Hay una versión nueva»)
  $('#v-buscar').onclick = async (e) => {
    const b = e.currentTarget, est = $('#v-estado'); b.disabled = true; est.textContent = 'Buscando…';
    try {
      const reg = await navigator.serviceWorker?.getRegistration();
      if (!reg) { est.textContent = 'En este navegador no se pueden buscar actualizaciones. Recarga la página para tener la última versión.'; return; }
      await reg.update();
      if (reg.installing || reg.waiting) est.textContent = 'Hay una versión nueva: se está descargando. En unos segundos saldrá el aviso para actualizar.';
      else est.textContent = `Tienes la última versión (${APP_VERSION}).`;
    } catch { est.textContent = 'No se pudo comprobar ahora (¿sin conexión?). Prueba más tarde.'; }
    finally { b.disabled = false; }
  };
  $('#a-tema').onclick = (e) => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    store.set('tema', b.dataset.t); aplicarTema(b.dataset.t);
    $('#a-tema').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  };
  if (g0) {
    const leer = activarEditor($('#a-marca'), { marca: miMarca });
    $('#a-mia-guardar').onclick = async () => {
      try { await guardarApariencia(leer().marca); $('#a-mia-oficina').hidden = false; $('#a-mia-txt').textContent = TXT_MIA; toast('Tu apariencia, guardada'); } catch (e) { toast(e.message, 'error'); }
    };
    $('#a-mia-oficina').onclick = async () => {
      try { await guardarApariencia(null); vista(_, __, main); toast('Vuelves a ver la apariencia de la oficina'); } catch (e) { toast(e.message, 'error'); }
    };
  }
  $('#a-veh').onclick = () => { store.set('vehiculo', { ...store.get('vehiculo', {}), consumo: +$('#a-consumo').value, precioLitro: +$('#a-precio').value }); toast('Guardado'); };
  $('#a-salir').onclick = () => salir();
  pintarNotificaciones();
  if (state.esSuper) pintarEspacio();
  $('#p-descargar').onclick = async () => {
    try { const d = await misDatos(); compartirArchivo(`stage-pilot-mis-datos-${new Date().toISOString().slice(0, 10)}.json`, JSON.stringify(d, null, 2), 'application/json'); toast('Tus datos, descargados'); }
    catch (e) { toast(e.message, 'error'); }
  };
  $('#p-baja')?.addEventListener('click', async () => {
    const ok = await modal({ titulo: 'Darme de baja', cuerpo: h`<p class="mini">Saldrás de todas tus bandas y oficinas, se borrará tu cuenta de Stage Pilot y se cerrará la sesión. Las hojas de ruta de la oficina no se borran. <strong>No se puede deshacer.</strong></p>
      <label class="campo full"><span>Escribe BAJA para confirmar</span><input id="m-baja" autocomplete="off"></label>`,
      botones: [{ txt: 'Cancelar', val: null }, { txt: 'Darme de baja', cls: 'danger', val: (w) => w.querySelector('#m-baja').value.trim().toUpperCase() === 'BAJA' }] });
    if (ok === null) return;
    if (!ok) return toast('No has escrito BAJA: no se ha hecho nada', 'error');
    try { await darmeDeBaja(); } catch (e) { toast(e.message, 'error'); }
  });
  $('#p-compartido').onchange = async (e) => {
    const v = e.target.checked;
    if (DEMO) { setDispositivoCompartido(v); toast('Guardado (en la demo no cambia nada)'); return; }
    if (!await confirmar('Dispositivo compartido', v ? 'Se cerrará la sesión y se borrarán los datos guardados. Después vuelve a entrar.' : 'La próxima vez que entres se recordará la sesión.', 'Aceptar')) { e.target.checked = !v; return; }
    setDispositivoCompartido(v);
    if (v) salir(); else location.reload();
  };
  $('#s-on')?.addEventListener('click', async (e) => {
    e.target.closest('button').disabled = true;
    try { await Bloqueo.activar(state.email, state.nombre, 5); toast('Bloqueo biométrico activado'); Bloqueo.vigilar(state.email, { onSalir: () => salir() }); vista(_, __, main); }
    catch (er) { e.target.closest('button').disabled = false; toast(er.name === 'NotAllowedError' ? 'Cancelado' : 'No se pudo activar: ' + (er.message || er.name), 'error'); }
  });
  $('#s-min')?.addEventListener('change', (e) => { Bloqueo.cambiarMinutos(+e.target.value); toast('Guardado'); });
  $('#s-ya')?.addEventListener('click', () => Bloqueo.bloquear());
  $('#s-off')?.addEventListener('click', () => { Bloqueo.desactivar(); toast('Bloqueo desactivado'); vista(_, __, main); });
  // Botón de instalación (Chrome/Edge/Android)
  const bi = $('#a-instalar');
  if (window.__mtInstall) { bi.hidden = false; bi.onclick = async () => { window.__mtInstall.prompt(); window.__mtInstall = null; bi.hidden = true; }; }
}

// ---------- Medidor de espacio (solo administrador) ----------
const MB = (b) => (b / 1024 / 1024).toLocaleString('es-ES', { maximumFractionDigits: b < 100 * 1024 * 1024 ? 1 : 0 });
const fechaDe = (t) => (t?.seconds ? new Date(t.seconds * 1000) : t?.toDate ? t.toDate() : null);
export async function pintarEspacio() {
  const box = $('#espacio-cuerpo'); if (!box) return;
  const e = await leerEspacio();
  if (!$('#espacio-cuerpo')) return;
  if (!e) { setHTML(box, h`<p>Aún no hay medida. La primera se hace el domingo de madrugada con la copia de seguridad (o al lanzarla a mano en GitHub → Actions → «Copia de seguridad»).</p>`); return; }
  const pct = Math.min(100, e.porcentaje || 0), medido = fechaDe(e.medido), copia = e.copia || {}, fc = fechaDe(copia.fecha);
  const nivel = pct >= 90 ? 'lleno' : pct >= 80 ? 'alto' : '';
  setHTML(box, h`
    <div class="esp-barra ${nivel}" role="meter" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}" aria-label="Espacio usado"><span style="width:${Math.max(pct, 1)}%"></span></div>
    <p><strong>${MB(e.bytes || 0)} MB</strong> de ${MB(e.limite || 1024 ** 3)} MB gratis (${pct.toLocaleString('es-ES')} %) · ${(e.docs || 0).toLocaleString('es-ES')} documentos</p>
    ${nivel ? h`<p class="esp-aviso">⚠ ${pct >= 90 ? 'Casi lleno.' : 'Por encima del 80 %.'} Si se llena, todo se sigue viendo pero no se puede guardar nada nuevo. Lo que más ocupa son los DNI, los PDF y las imágenes: borra los que ya no hagan falta.</p>` : ''}
    <details><summary>Qué ocupa más</summary><ul class="esp-lista">${Object.entries(e.porTipo || {}).slice(0, 8).map(([k, v]) => h`<li><span>${k}</span><strong>${MB(v * 1.3)} MB</strong></li>`)}</ul></details>
    <p class="muted mini">Medido ${medido ? medido.toLocaleString('es-ES', { weekday: 'long', day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' }) : '—'}. Se mide cada domingo; es una estimación (incluye un 30 % por los índices de la base de datos).</p>
    <h3 class="sub3">Copia de seguridad</h3>
    ${fc ? h`<p>Última copia: <strong>${fc.toLocaleDateString('es-ES', { weekday: 'long', day: 'numeric', month: 'long' })}</strong> · ${(copia.docs || 0).toLocaleString('es-ES')} documentos, cifrada. Se guarda 90 días en GitHub.</p>` : h`<p class="esp-aviso">Todavía no hay ninguna copia guardada.</p>`}
    ${copia.aviso ? h`<p class="esp-aviso">⚠ ${copia.aviso}.</p>` : ''}
    <p class="muted mini">Para recuperar datos borrados: GitHub → Actions → «Copia de seguridad» → Run workflow, acción «restaurar», el número de la ejecución con la copia y «SI». De serie solo recupera lo que falte, sin tocar lo demás.</p>
    <p><a class="btn sm ghost" href="https://github.com/stagepilot-es/stage-pilot/actions/workflows/copia.yml" target="_blank" rel="noopener">Abrir las copias en GitHub</a></p>`);
}

// Aviso de privacidad (RGPD): qué se guarda, para qué, quién lo ve y tus derechos
export function avisoPrivacidad() {
  return h`<div class="aviso-privacidad">
    <p><strong>Responsable:</strong> la oficina que te ha dado acceso (y el administrador de Stage Pilot). Uso privado, solo para organizar giras y eventos.</p>
    <p><strong>Qué se guarda:</strong> tu nombre y correo de Google, tu rol, y lo que la oficina apunta en hojas de ruta y fichas (contactos, horarios, viajes, habitaciones, dietas). <strong>Las alergias o dietas por motivos de salud son datos especialmente protegidos:</strong> solo se apuntan con permiso de la persona.</p>
    <p><strong>Quién lo ve:</strong> cada oficina solo lo suyo; cada banda solo su banda; los datos económicos solo la oficina, salvo lo que el responsable decida compartir. Los DNI solo los ven la oficina y los editores de la banda; la preproducción, solo el responsable y los editores. Gmail se usa en tu dispositivo, solo si lo activas: para leer reservas (no se guardan) y para enviar el formulario a un promotor desde tu cuenta.</p>
    <p><strong>Dónde:</strong> la base de datos está en Google Firebase, en servidores de la Unión Europea, y todo viaja cifrado. El inicio de sesión lo gestiona Google con tu cuenta. La huella o la cara nunca salen de tu dispositivo.</p>
    <p><strong>Tus derechos:</strong> puedes descargar tus datos y darte de baja aquí mismo. Para corregir o borrar datos que haya apuntado una oficina, pídeselo a su responsable.</p>
    <p><a href="privacidad.html" target="_blank" rel="noopener">Leer la política de privacidad completa</a></p>
    <p class="aviso-recaptcha">Protegido por reCAPTCHA: se aplican la <a href="https://policies.google.com/privacy" target="_blank" rel="noopener">Política de privacidad</a> y las <a href="https://policies.google.com/terms" target="_blank" rel="noopener">Condiciones</a> de Google.</p>
  </div>`;
}

// ---------- Notificaciones ----------
function pintarNotificaciones() {
  const box = $('#n-cuerpo'); if (!box) return;
  const on = A.avisosActivos(), prefs = A.prefsAvisos();
  const bloqueadas = A.soportado() && Notification.permission === 'denied';
  const tipos = Object.entries(A.TIPOS_AVISO).filter(([k]) => (k !== 'solicitudes' || state.esSuper) && (!['preproduccion', 'vehiculos'].includes(k) || esStaff()));
  setHTML(box, h`
    ${!A.soportado() ? h`<p class="mini">${A.esIOS() && !A.instalada() ? h`En iPhone y iPad las notificaciones funcionan con la app <strong>instalada</strong>: en Safari pulsa Compartir → «Añadir a pantalla de inicio» y abre la app desde el icono (iOS 16.4 o superior).` : 'Este navegador no admite notificaciones.'}</p>`
    : bloqueadas ? h`<p class="mini txt-error">Las notificaciones están bloqueadas para esta app. Actívalas en los ajustes del navegador (icono del candado junto a la dirección) o en Ajustes del móvil → Notificaciones, y vuelve aquí.</p>`
    : on ? h`<p><span class="badge b-confirmado">Activadas en este dispositivo</span> ${A.pushPosible() ? h`<span class="badge">${localStorage.getItem('mt.avisosTokenId') ? 'también con la app cerrada' : 'solo con la app abierta'}</span>` : h`<span class="badge">con la app abierta o en segundo plano</span>`}</p>
      <div class="fila-btn"><button class="btn sm" type="button" id="n-probar">Enviar una de prueba</button><button class="btn sm danger" type="button" id="n-off">Desactivar</button></div>`
    : h`<p class="mini">Recibe en este móvil u ordenador los cambios de las hojas de ruta, el recordatorio de cada bolo y, si eres de la oficina, las tareas de preproducción y la ITV o el seguro de los vehículos.</p>
      <button class="btn sm primary" type="button" id="n-on">Activar notificaciones</button>`}
    ${A.soportado() ? h`<h3>Qué quieres recibir</h3><div class="permisos-persona">${tipos.map(([k, [t, d]]) => h`<label class="chk"><input type="checkbox" data-aviso="${k}" ${prefs[k] ? 'checked' : ''}> <span><strong>${t}</strong><br><small class="muted">${d}</small></span></label>`)}</div>` : ''}
    <p class="muted mini">Cada dispositivo se activa por separado (móvil, ordenador…). Al cerrar sesión, ese dispositivo deja de recibirlas.</p>`);
  box.onclick = async (e) => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.id === 'n-on') {
      b.disabled = true;
      try { const push = await A.activarAvisos(); toast(push ? 'Notificaciones activadas, también con la app cerrada' : 'Notificaciones activadas'); }
      catch (er) { toast(er.message, 'error'); }
      pintarNotificaciones();
    }
    if (b.id === 'n-off') { await A.desactivarAvisos(); toast('Notificaciones desactivadas en este dispositivo'); pintarNotificaciones(); }
    if (b.id === 'n-probar') { const ok = await A.mostrar({ titulo: 'Stage Pilot · prueba', cuerpo: 'Así te llegarán los avisos. Tócala para abrir la app.', url: '#/ajustes', tag: 'prueba' }); toast(ok ? 'Enviada' : 'No se pudo mostrar', ok ? 'ok' : 'error'); }
  };
  box.onchange = (e) => {
    const c = e.target.closest('[data-aviso]'); if (!c) return;
    const p = A.prefsAvisos(); p[c.dataset.aviso] = c.checked; A.guardarPrefs(p); toast('Guardado');
  };
}
