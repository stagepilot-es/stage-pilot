// Comentarios y sugerencias: cualquiera con sesión manda una; el administrador las lee aquí
// (y le llega un aviso al móvil si tiene las notificaciones activadas).
import { state, interno } from '../db.js';
import { h, setHTML, toast, confirmar, $ } from '../util.js';
import { APP_VERSION } from '../config.js';

const TIPOS = { sugerencia: 'Sugerencia', fallo: 'Algo no funciona', otra: 'Otro comentario' };
const F = () => interno.F;
const col = () => F().collection(interno.db, 'sugerencias');
const fecha = (t) => (t?.seconds ? new Date(t.seconds * 1000).toLocaleString('es-ES', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' }) : '');

export async function enviarSugerencia({ texto, tipo, pantalla }) {
  texto = String(texto || '').trim().slice(0, 2000);
  if (texto.length < 3) throw new Error('Escribe un poco más');
  const id = Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
  await F().setDoc(F().doc(interno.db, 'sugerencias', id), { texto, tipo: TIPOS[tipo] ? tipo : 'otra', email: state.email, nombre: String(state.nombre || '').slice(0, 120),
    pantalla: String(pantalla || '').slice(0, 120), version: String(APP_VERSION).slice(0, 20), creadaEn: F().serverTimestamp(), estado: 'nueva' });
}

export async function vistaSugerencias(_, __, main) {
  const desde = sessionStorage.getItem('sp.sug.desde') || '';
  setHTML(main, h`<div class="pagina">
    <h1 class="titulo">Comentarios y sugerencias</h1>
    <section class="caja">
      <p>¿Echas algo en falta, algo no funciona o se te ocurre una mejora? Cuéntanoslo: lo leemos todo.</p>
      <form id="f-sug" class="form">
        <fieldset class="tipos-sug" data-sin-estado><legend>Qué es</legend>
          ${Object.entries(TIPOS).map(([k, t], i) => h`<label class="chk"><input type="radio" name="tipo" value="${k}" ${i === 0 ? 'checked' : ''}> ${t}</label>`)}
        </fieldset>
        <label class="campo full"><span>Tu mensaje</span><textarea name="texto" rows="6" maxlength="2000" required placeholder="Por ejemplo: me gustaría poder…"></textarea></label>
        <p class="muted mini">Se envía con tu nombre y tu correo (${state.email}) para poder responderte.</p>
        <button class="btn primary" type="submit">Enviar</button>
      </form>
    </section>
    ${state.esSuper ? h`<section class="caja" id="buzon"><h2>Buzón</h2><div id="buzon-lista"><p class="muted">Cargando…</p></div></section>` : ''}
  </div>`);
  $('#f-sug').onsubmit = async (e) => {
    e.preventDefault(); const f = e.target, b = f.querySelector('[type=submit]');
    b.disabled = true;
    try {
      await enviarSugerencia({ texto: f.elements.texto.value, tipo: f.elements.tipo.value, pantalla: desde });
      f.reset(); toast('Enviado. ¡Gracias!');
      if (state.esSuper) pintarBuzon();
    } catch (er) { toast(er.message || 'No se pudo enviar', 'error'); }
    finally { b.disabled = false; }
  };
  if (state.esSuper) pintarBuzon();
}

async function pintarBuzon() {
  const box = $('#buzon-lista'); if (!box) return;
  let lista = [];
  try { lista = (await F().getDocs(col())).docs.map((d) => ({ id: d.id, ...d.data() })).sort((a, b) => (b.creadaEn?.seconds || 0) - (a.creadaEn?.seconds || 0)).slice(0, 200); }
  catch (e) { setHTML(box, h`<p class="muted">No se pudo cargar el buzón.</p>`); return; }
  if (!lista.length) return setHTML(box, h`<p class="muted">Todavía no hay mensajes.</p>`);
  setHTML(box, h`<ul class="buzon">${lista.map((s) => h`<li class="${s.estado === 'nueva' ? 'nueva' : ''}" data-id="${s.id}">
      <div class="buzon-cab"><span class="badge ${s.tipo === 'fallo' ? 'aviso' : ''}">${TIPOS[s.tipo] || 'Comentario'}</span>
        <strong>${s.nombre || s.email}</strong> <a href="mailto:${s.email}">${s.email}</a> <span class="muted mini">${fecha(s.creadaEn)}${s.pantalla ? ' · desde ' + s.pantalla : ''} · v${s.version || ''}</span></div>
      <p class="buzon-txt">${s.texto}</p>
      <div class="fila-btn">${s.estado === 'nueva' ? h`<button class="btn sm" type="button" data-leida="${s.id}">Marcar como leída</button>` : h`<span class="muted mini">Leída</span>`}
        <button class="btn sm ghost danger" type="button" data-borrar="${s.id}">Borrar</button></div></li>`)}</ul>`);
  box.onclick = async (e) => {
    const l = e.target.closest('[data-leida]'), b = e.target.closest('[data-borrar]');
    try {
      if (l) { await F().updateDoc(F().doc(interno.db, 'sugerencias', l.dataset.leida), { estado: 'leida' }); pintarBuzon(); }
      if (b && await confirmar('Borrar mensaje', 'Se borra para siempre.', 'Borrar', 'danger')) { await F().deleteDoc(F().doc(interno.db, 'sugerencias', b.dataset.borrar)); pintarBuzon(); }
    } catch (er) { toast(er.message, 'error'); }
  };
}
