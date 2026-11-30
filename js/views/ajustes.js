// Ajustes: tema, combustible, instalación, privacidad y cuenta
import { h, setHTML, $, toast, store } from '../util.js';
import { state, salir } from '../db.js';
import { aplicarTema } from '../tema.js';
import { APP_NAME, APP_VERSION, DEFAULTS } from '../config.js';

export function vista(_, __, main) {
  const veh = { ...DEFAULTS, ...store.get('vehiculo', {}) };
  const tema = store.get('tema', 'auto');
  setHTML(main, h`<div class="pagina">
    <h1 class="titulo">Ajustes</h1>
    <div class="rejilla dos">
      <section class="caja"><h2>Apariencia</h2>
        <div class="segmentado" id="a-tema">${[['auto', 'Automático'], ['claro', 'Claro'], ['oscuro', 'Oscuro']].map(([k, t]) => h`<button type="button" data-t="${k}" class="${tema === k ? 'on' : ''}">${t}</button>`)}</div>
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

      <section class="caja"><h2>Privacidad</h2>
        <p class="mini">App de uso privado. Los datos (hojas de ruta, contactos y dietas) se usan solo para organizar los eventos y se guardan en Google Firebase. Cada oficina solo ve sus bandas; cada miembro de banda entra con el enlace de su banda y solo ve esa banda; las finanzas solo las ve la oficina. Gmail se lee en el propio dispositivo, con permiso de solo lectura, y nunca se guarda.</p>
      </section>

      <section class="caja"><h2>Cuenta</h2>
        <p>${state.email}</p><button class="btn danger sm" type="button" id="a-salir">Cerrar sesión</button>
        <p class="muted mini">${APP_NAME} · v${APP_VERSION}</p>
      </section>
    </div></div>`);

  $('#a-tema').onclick = (e) => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    store.set('tema', b.dataset.t); aplicarTema(b.dataset.t);
    $('#a-tema').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  };
  $('#a-veh').onclick = () => { store.set('vehiculo', { ...store.get('vehiculo', {}), consumo: +$('#a-consumo').value, precioLitro: +$('#a-precio').value }); toast('Guardado'); };
  $('#a-salir').onclick = () => salir();
  // Botón de instalación (Chrome/Edge/Android)
  const bi = $('#a-instalar');
  if (window.__mtInstall) { bi.hidden = false; bi.onclick = async () => { window.__mtInstall.prompt(); window.__mtInstall = null; bi.hidden = true; }; }
}
