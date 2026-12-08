// «Qué ve y qué edita»: casillas Ver / Editar por apartado de la app, para una persona.
// Las usan la oficina (personal) y la banda (integrantes). Solo el responsable de la oficina puede cambiarlas.
// Cada casilla lleva data-perm con la clave guardada: «<apartado>» (editar) o «<apartado>Ver» (ver).
import { h } from './util.js';
import { APARTADOS, resumenPermisos } from './db.js';

export function tablaPermisos(claves, perm, { email = '', deshabilitado = false, ambito = 'ba' } = {}) {
  const dis = deshabilitado ? 'disabled' : '';
  const casilla = (clave, etiqueta) => h`<input type="checkbox" data-perm="${clave}" data-email="${email}" aria-label="${etiqueta}" ${perm[clave] ? 'checked' : ''} ${dis}>`;
  return h`<div class="tabla-scroll"><table class="tabla tabla-permisos">
    <thead><tr><th scope="col">Apartado</th><th scope="col">Ve</th><th scope="col">Edita</th></tr></thead>
    <tbody>${claves.map((k) => { const a = APARTADOS[k], t = (ambito === 'of' && a.tOf) || a.t;
      return h`<tr><th scope="row">${t}</th>
        <td>${a.soloVer ? casilla(k, 'Ve: ' + t) : a.sinVer ? h`<span class="muted mini">siempre</span>` : casilla(k + 'Ver', 'Ve: ' + t)}</td>
        <td>${a.soloVer ? h`<span class="muted mini">—</span>` : casilla(k, 'Edita: ' + t)}</td></tr>`; })}</tbody></table></div>`;
}
export const leerPermisos = (caja) => Object.fromEntries([...caja.querySelectorAll('[data-perm]')].map((x) => [x.dataset.perm, x.checked]));
// Coherencia: quien no ve un apartado no lo edita; quien edita, lo ve
export function ajustarPermisos(caja, c) {
  const k = c.dataset.perm, mover = (clave, on) => { const x = caja.querySelector(`[data-perm="${clave}"]`); if (x) x.checked = on; };
  if (k.endsWith('Ver') && !c.checked) mover(k.slice(0, -3), false);
  else if (!k.endsWith('Ver') && c.checked) mover(k + 'Ver', true);
}
export const textoPermisos = (perm) => resumenPermisos(perm);
