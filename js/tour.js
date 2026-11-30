// Guía interactiva: recorre la app paso a paso, resaltando cada parte.
// Aparece sola la primera vez que alguien entra y se puede abrir siempre con «?» o desde Más.
import { h, setHTML, store } from './util.js';
import { state, esStaff, enVistaLector, oficinaActiva, editaOf, rolOficina } from './db.js';

const clave = () => 'tour:' + state.email;
export const tourPendiente = () => !!state.email && !window.__spSinTour && !store.get(clave(), false);

// ---------- Pasos según el rol ----------
function pasos() {
  const of = oficinaActiva();
  const oficina = esStaff() && !enVistaLector();
  const edita = oficina && of && editaOf(of.id);
  const resp = oficina && of && ['admin', 'responsable'].includes(rolOficina(of.id));
  const L = [];
  const p = (ruta, sel, titulo, texto) => L.push({ ruta, sel, titulo, texto });

  p('/eventos', null, `Hola${state.nombre ? ', ' + state.nombre.split(' ')[0] : ''}`,
    'Te enseño la app en un minuto. Puedes salir cuando quieras y volver a abrir esta guía con el botón «?» de arriba.');
  if (oficina) p('/eventos', '#cab-sub', 'Tu oficina', state.esSuper || Object.keys(state.oficinas).length > 1
    ? 'Aquí eliges en qué oficina trabajas. Todo lo que ves debajo es de esa oficina.'
    : 'Aquí aparece la oficina en la que trabajas.');
  p('/eventos', '.nav a[data-nav="eventos"]', 'Hojas de ruta', oficina
    ? 'Todas las fechas de tus bandas: conciertos, festivales, viajes y días libres. Puedes verlas en lista o en calendario.'
    : 'Las fechas de tu banda con horarios, dirección, hotel y contactos. La de hoy sale arriba.');
  p('/eventos', '#f-vista', 'Lista o calendario', 'Cambia entre la lista de próximas fechas y el calendario del mes.');
  if (edita) p('/eventos', '.titulo-fila a[href="#/evento/nuevo"]', 'Crear una fecha', 'Desde aquí creas una hoja de ruta: banda, sala, horarios, viaje, hotel, advance y economía.');
  p('/grupos', '.nav a[data-nav="grupos"]', oficina ? 'Bandas' : 'Tu banda', oficina
    ? 'Cada banda tiene su ficha, su enlace secreto de invitación y su imagen propia.'
    : 'La ficha de tu banda: componentes, rider, documentos y todas sus fechas.');
  if (edita) p('/grupos', '.titulo-fila a[href="#/grupo/nuevo"]', 'Nueva banda', 'Crea la banda, sube su logo y su portada y elige su estética. Después compártele el enlace a sus miembros.');
  if (oficina) p('/directorio', '.nav a[data-nav="directorio"]', 'Directorio', 'Tu agenda de hoteles, salas, festivales, locales de ensayo y restaurantes, con notas. Puedes importar tus listas de Google Maps.');
  p('/viajes', '.nav a[data-nav="viajes"]', 'Viajes', 'Calcula kilómetros, tiempo, combustible, peajes y coste por persona entre ciudades.');
  p('/lugares', '.nav a[data-nav="lugares"]', 'Lugares', 'Busca restaurantes, farmacias o gasolineras cerca de la sala o del hotel. Cada resultado abre Google Maps.');
  if (resp) p('/oficina', '#marca-of', 'Personaliza tu oficina', 'Sube el logo y elige la estética y el color de la oficina. Se aplica a toda la app, a las hojas impresas y a las bandas.');
  if (state.esSuper) p('/oficina', '#solicitudes', 'Solicitudes de oficina', 'Cuando alguien pida una oficina nueva, aparece aquí. Al aprobarla se crea y esa persona queda como responsable.');
  p('/ajustes', '#seguridad', 'Protege tu dispositivo', 'Activa el bloqueo con huella, cara o Windows Hello. Si usas un ordenador compartido, cierra sesión al terminar: se borra todo.');
  p('/mas', '.nav a[data-nav="mas"]', '¡Listo!', 'En «Más» tienes la oficina, los ajustes y esta guía. Puedes repetirla cuando quieras con el botón «?».');
  return L;
}

// ---------- Motor ----------
let activo = null;

function esperar(sel, ms = 2500) {
  return new Promise((res) => {
    if (!sel) return res(null);
    const t0 = Date.now();
    const mirar = () => {
      const el = document.querySelector(sel);
      if (el && el.getClientRects().length) return res(el);
      if (Date.now() - t0 > ms) return res(null);
      setTimeout(mirar, 80);
    };
    mirar();
  });
}

function colocar() {
  if (!activo) return;
  const { raiz, el } = activo;
  const foco = raiz.querySelector('.tour-foco'), tarj = raiz.querySelector('.tour-tarjeta');
  const vw = innerWidth, vh = innerHeight, m = 12;
  const tw = tarj.offsetWidth, th = tarj.offsetHeight;
  if (!el || !el.isConnected) {
    foco.classList.add('sin');
    tarj.style.left = Math.max(m, (vw - tw) / 2) + 'px'; tarj.style.top = Math.max(m, (vh - th) / 2) + 'px';
    return;
  }
  foco.classList.remove('sin');
  const r = el.getBoundingClientRect(), pad = 6;
  Object.assign(foco.style, { left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.width + pad * 2 + 'px', height: r.height + pad * 2 + 'px' });
  // La tarjeta va debajo, encima, o al lado del elemento resaltado: donde quepa
  let top, left;
  if (r.bottom + pad + th + m <= vh) top = r.bottom + pad + 10;
  else if (r.top - pad - th - m >= 0) top = r.top - pad - th - 10;
  else top = Math.max(m, Math.min(vh - th - m, r.top));
  left = Math.min(Math.max(m, r.left + r.width / 2 - tw / 2), vw - tw - m);
  if (vw >= 900 && r.right < 160) { left = r.right + pad + 14; top = Math.max(m, Math.min(vh - th - m, r.top - 20)); } // menú lateral en escritorio
  tarj.style.top = top + 'px'; tarj.style.left = left + 'px';
}

async function mostrar(i) {
  if (!activo) return;
  const L = activo.pasos;
  activo.i = i = Math.max(0, Math.min(i, L.length - 1));
  const paso = L[i];
  if (paso.ruta && location.hash.replace(/^#/, '').split('?')[0] !== paso.ruta) location.hash = '#' + paso.ruta;
  const el = await esperar(paso.sel);
  if (!activo || activo.i !== i) return;
  if (el) el.scrollIntoView({ block: 'center', behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
  activo.el = el;
  const ultimo = i === L.length - 1;
  setHTML(activo.raiz.querySelector('.tour-tarjeta'), h`
    <div class="tour-cab"><span>Guía · paso ${i + 1} de ${L.length}</span><button class="tour-saltar" type="button" data-t="cerrar">Salir de la guía</button></div>
    <div class="tour-cuerpo"><h3 id="tour-tit">${paso.titulo}</h3><p>${paso.texto}</p></div>
    <div class="tour-pie">
      <div class="tour-puntos" aria-hidden="true">${L.map((_, k) => h`<i class="${k === i ? 'on' : ''}"></i>`)}</div>
      <div class="fila-btn sin-margen">${i ? h`<button class="btn ghost sm" type="button" data-t="atras">Atrás</button>` : ''}
        <button class="btn primary sm" type="button" data-t="${ultimo ? 'fin' : 'sig'}">${ultimo ? 'Terminar' : 'Siguiente'}</button></div>
    </div>`);
  setTimeout(colocar, 30); setTimeout(colocar, 400);
  activo.raiz.querySelector('[data-t="sig"], [data-t="fin"]').focus({ preventScroll: true });
}

export function cerrarTour(completada = true) {
  if (!activo) return;
  removeEventListener('resize', colocar); removeEventListener('scroll', colocar, true); removeEventListener('keydown', teclas);
  activo.raiz.remove(); activo = null;
  if (completada) store.set(clave(), true);
}
function teclas(e) {
  if (!activo) return;
  if (e.key === 'Escape') cerrarTour();
  else if (e.key === 'ArrowRight') mostrar(activo.i + 1);
  else if (e.key === 'ArrowLeft') mostrar(activo.i - 1);
}

export function iniciarTour(manual = false) {
  if (activo) return;
  if (!manual && !tourPendiente()) return;
  document.querySelector('.modal-wrap')?.remove();
  const raiz = document.createElement('div');
  raiz.id = 'tour';
  raiz.setAttribute('role', 'dialog'); raiz.setAttribute('aria-modal', 'false'); raiz.setAttribute('aria-labelledby', 'tour-tit');
  setHTML(raiz, h`<div class="tour-foco sin"></div><div class="tour-tarjeta" aria-live="polite"></div>`);
  document.body.appendChild(raiz);
  activo = { raiz, pasos: pasos(), i: 0, el: null };
  raiz.addEventListener('click', (e) => {
    const b = e.target.closest('[data-t]'); if (!b) return;
    const t = b.dataset.t;
    if (t === 'sig') mostrar(activo.i + 1);
    else if (t === 'atras') mostrar(activo.i - 1);
    else if (t === 'fin') { cerrarTour(); location.hash = '#/eventos'; }
    else if (t === 'cerrar') cerrarTour();
  });
  addEventListener('resize', colocar); addEventListener('scroll', colocar, true); addEventListener('keydown', teclas);
  mostrar(0);
}
