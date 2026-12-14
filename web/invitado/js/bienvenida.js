// Pantalla de entrada (v3.51): después de la animación de la oficina, cada vez que se abre la app.
// Personal de oficina: el logo de la oficina. Integrante de banda: el logo (o la foto) de cada una de sus bandas.
// Al tocarlo se entra en Hojas de ruta (si es una banda, ya filtradas por esa banda).
import { h, setHTML } from './util.js';
import { imgSrc } from './marca.js';

const iniciales = (t) => String(t || '?').replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map((p) => p[0]).join('').toUpperCase() || '★';
const imagen = (src, nombre) => (src ? h`<img src="${src}" alt="">` : h`<span class="bv-ini">${iniciales(nombre)}</span>`);

// opciones = [{ id, nombre, img }] ; alElegir(id) se llama al tocar una
export function mostrarBienvenida({ titulo, opciones, alElegir }) {
  document.querySelector('.bienvenida')?.remove();
  if (!opciones.length) return;
  const capa = document.createElement('div');
  capa.className = 'bienvenida';
  capa.setAttribute('role', 'dialog'); capa.setAttribute('aria-modal', 'true'); capa.setAttribute('aria-label', 'Entrar');
  const varias = opciones.length > 1;
  setHTML(capa, h`<div class="bv-c">
    ${varias ? h`<p class="bv-tit">${titulo}</p>` : ''}
    <div class="bv-lista ${varias ? 'varias' : 'una'}">${opciones.map((o) => h`<button type="button" class="bv-op" data-bv="${o.id}">
      <span class="bv-logo ${o.img ? 'con-img' : ''}">${imagen(o.img, o.nombre)}</span><span class="bv-nombre">${o.nombre}</span></button>`)}</div>
    <p class="bv-ayuda">${varias ? 'Toca tu banda para entrar' : 'Toca para entrar'}</p></div>`);
  document.body.appendChild(capa);
  const cerrar = (id) => { capa.classList.add('fuera'); setTimeout(() => capa.remove(), 300); alElegir(id); };
  capa.addEventListener('click', (e) => { const b = e.target.closest('[data-bv]'); if (b) cerrar(b.dataset.bv); else if (!varias) cerrar(opciones[0].id); });
  capa.addEventListener('keydown', (e) => { if (e.key === 'Escape') cerrar(varias ? '' : opciones[0].id); });
  setTimeout(() => capa.querySelector('[data-bv]')?.focus(), 50);
  return capa;
}
export const opcionBanda = (g) => ({ id: g.id, nombre: g.nombre || 'Banda', img: imgSrc(g.logo) || imgSrc(g.portada) || '' });
