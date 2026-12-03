// Pantalla «Sin acceso»: la persona que aún no está en ninguna oficina ni banda
// puede pedir una oficina nueva. El administrador la aprueba y la app se abre sola.
import { h, $, toast, confirmar } from './util.js';
import { state, salir, enviarSolicitud, cancelarSolicitud, escucharMiSolicitud } from './db.js';

let parar = null;

export function pantallaSinAcceso(pantalla, solInicial) {
  let sol = solInicial;
  let editando = false;

  const formulario = (s) => h`<form id="f-sol" class="form solicitud" novalidate>
      <h3>Solicitar una oficina nueva</h3>
      <p class="mini muted">Para agencias, managements o promotoras. El administrador revisa cada solicitud; cuando la apruebe serás la persona responsable de la oficina.</p>
      <label class="campo full"><span>Nombre de la oficina</span><input name="oficina" maxlength="120" required autocomplete="organization" value="${s?.oficina || ''}" placeholder="p. ej. Norte Booking"></label>
      <label class="campo full"><span>Tu nombre</span><input name="nombre" maxlength="120" autocomplete="name" value="${s?.nombre || state.nombre || ''}"></label>
      <label class="campo full"><span>Nota para el administrador (opcional)</span><textarea name="nota" maxlength="1000" rows="3" placeholder="Quién eres, qué bandas llevas, cómo nos conocemos">${s?.nota || ''}</textarea></label>
      <div class="fila-btn"><button class="btn primary" type="submit">Enviar solicitud</button>
        ${editando ? h`<button class="btn ghost" type="button" id="b-sol-volver">Volver</button>` : ''}</div>
    </form>`;

  const pintar = () => {
    let cuerpo;
    if (sol?.estado === 'pendiente' && !editando) {
      cuerpo = h`<p class="acceso">Solicitud pendiente</p>
        <div class="aviso">Has pedido la oficina <strong>${sol.oficina}</strong> con la cuenta <strong>${state.email}</strong>.
          El administrador tiene que aprobarla. Esta pantalla se abrirá sola en cuanto lo haga.</div>
        <div class="fila-btn"><button class="btn" type="button" id="b-sol-editar">Corregir</button>
          <button class="btn ghost danger" type="button" id="b-sol-cancelar">Cancelar solicitud</button></div>`;
    } else {
      const rechazada = sol?.estado === 'rechazada' && !editando;
      cuerpo = h`<p class="acceso">${rechazada ? 'Solicitud no aprobada' : 'Sin acceso todavía'}</p>
        ${rechazada
          ? h`<div class="aviso">El administrador no ha aprobado la oficina <strong>${sol.oficina}</strong>.${sol.motivo ? h` Motivo: ${sol.motivo}` : ''} Puedes corregirla y enviarla otra vez.</div>`
          : editando ? '' : h`<div class="aviso">La cuenta <strong>${state.email}</strong> todavía no está en ninguna banda ni oficina.
            <br>¿Te han invitado por correo? Entra con la cuenta de Google de <strong>ese mismo correo</strong> («Usar otra cuenta»). ¿Tocas en una banda y te han pasado un enlace? Ábrelo.</div>`}
        ${formulario(sol)}`;
    }
    pantalla(h`${cuerpo}<button class="btn ghost" id="btn-otra" type="button">Usar otra cuenta</button>`);
    $('#btn-otra').onclick = () => { parar?.(); salir(); };
    $('#b-sol-editar')?.addEventListener('click', () => { editando = true; pintar(); });
    $('#b-sol-volver')?.addEventListener('click', () => { editando = false; pintar(); });
    $('#b-sol-cancelar')?.addEventListener('click', async () => {
      if (!await confirmar('Cancelar solicitud', `Se retirará la solicitud de «${sol.oficina}».`, 'Cancelar solicitud', 'danger')) return;
      try { await cancelarSolicitud(); sol = null; pintar(); toast('Solicitud retirada'); } catch (e) { toast(e.message, 'error'); }
    });
    $('#f-sol')?.addEventListener('submit', async (ev) => {
      ev.preventDefault();
      const f = ev.target, b = f.querySelector('[type=submit]');
      b.disabled = true;
      try {
        await enviarSolicitud({ oficina: f.elements.oficina.value, nombre: f.elements.nombre.value, nota: f.elements.nota.value });
        editando = false;
        sol = { ...(sol || {}), estado: 'pendiente', oficina: f.elements.oficina.value.trim(), nombre: f.elements.nombre.value.trim(), nota: f.elements.nota.value.trim() };
        pintar(); toast('Solicitud enviada al administrador');
      } catch (e) { b.disabled = false; toast(e.code === 'permission-denied' ? 'No se pudo enviar: revisa los datos' : e.message, 'error'); }
    });
  };

  pintar();
  parar?.();
  parar = escucharMiSolicitud((s) => {
    const antes = sol?.estado;
    sol = s;
    if (s?.estado === 'aprobada') { parar?.(); toast('¡Oficina aprobada! Entrando…'); setTimeout(() => location.reload(), 900); return; }
    if (s?.estado !== antes && !editando && !document.activeElement?.closest?.('#f-sol')) pintar();
  });
}
