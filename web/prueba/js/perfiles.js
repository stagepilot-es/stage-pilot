// Perfiles de prueba (solo el administrador): una persona ficticia por cada rol en una banda y su oficina,
// para ver la app «como» cada uno. Correos @simulacion.invalid: nadie puede entrar con ellos.
// Se borran con su botón, sin tocar nada más.
import { state, interno, miembrosBanda, verComo, ROLES_OFICINA, ROLES_BANDA, permisosPorRol, permisosDe } from './db.js';
import { h, setHTML, toast, confirmar, $, store } from './util.js';

const F = () => interno.F;
const firma = () => interno.firma();
const DOM = '@simulacion.invalid';
export const PERFILES = [
  { tipo: 'oficina', rol: 'responsable', email: 'prueba.responsable' + DOM, nombre: 'Prueba · Responsable' },
  { tipo: 'oficina', rol: 'editor', email: 'prueba.editor' + DOM, nombre: 'Prueba · Editor de oficina' },
  { tipo: 'oficina', rol: 'consulta', email: 'prueba.consulta' + DOM, nombre: 'Prueba · Consulta' },
  { tipo: 'banda', rol: 'editor', email: 'prueba.editorbanda' + DOM, nombre: 'Prueba · Editor de banda' },
  { tipo: 'banda', rol: 'lector', email: 'prueba.lector' + DOM, nombre: 'Prueba · Lector de banda' }
];
const esPrueba = (email) => /^prueba\.[a-z]+@simulacion\.invalid$/.test(email || '');
const refStaff = (oid, e) => F().doc(interno.db, 'oficinas', oid, 'staff', e);
const refIdx = (oid, e) => F().doc(interno.db, 'staffIdx', `${e}__${oid}`);
const refLector = (g, e) => F().doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'lectores', e);

export async function crearPerfiles(g) {
  if (!state.esSuper) throw new Error('Solo el administrador');
  const b = F().writeBatch(interno.db);
  for (const p of PERFILES) {
    if (p.tipo === 'oficina') {
      b.set(refStaff(g.oficinaId, p.email), { email: p.email, nombre: p.nombre, rol: p.rol, prueba: true, ...firma() });
      b.set(refIdx(g.oficinaId, p.email), { email: p.email, oficina: g.oficinaId, rol: p.rol, ...firma() });
    } else b.set(refLector(g, p.email), { email: p.email, nombre: p.nombre, rol: p.rol, permisos: permisosPorRol(p.rol), prueba: true });
  }
  await b.commit();
}
export async function perfilesDe(g) {
  const staff = (state.staff[g.oficinaId] || []).filter((s) => esPrueba(s.id));
  const lect = (await miembrosBanda(g).catch(() => [])).filter((l) => esPrueba(l.id));
  return [...staff.map((s) => ({ tipo: 'oficina', oid: g.oficinaId, rol: s.rol, email: s.id, nombre: s.nombre })),
    ...lect.map((l) => ({ tipo: 'banda', oid: g.oficinaId, gid: g.id, rol: l.rol || 'lector', permisos: permisosDe(l), email: l.id, nombre: l.nombre }))];
}
export async function borrarPerfiles() {
  if (!state.esSuper) throw new Error('Solo el administrador');
  const b = F().writeBatch(interno.db); let n = 0;
  for (const [oid, lista] of Object.entries(state.staff)) for (const s of lista) if (esPrueba(s.id)) { b.delete(refStaff(oid, s.id)); b.delete(refIdx(oid, s.id)); n++; }
  for (const g of Object.values(state.grupos)) for (const l of await miembrosBanda(g).catch(() => [])) if (esPrueba(l.id)) { b.delete(refLector(g, l.id)); n++; }
  if (n) await b.commit();
  return n;
}

// Bloque en «Oficinas y personal»
export function bloquePerfiles() {
  const bandas = Object.values(state.grupos).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || ''));
  const def = bandas.find((g) => g.id === store.get('ppBanda', '')) || bandas.find((g) => /periferia/i.test(g.nombre || '')) || bandas[0];
  return h`<section class="caja privado" id="perfiles-prueba"><h2>👁 Ver la app como cada rol (pruebas)</h2>
    <p class="mini">Crea una persona de prueba por cada rol en una banda y su oficina, y entra a ver la app con sus permisos. Puedes hacer lo que podría hacer ese rol; lo que guardes queda a tu nombre. Nadie puede entrar con estos perfiles y se borran con el botón de abajo.</p>
    ${bandas.length ? h`<label class="campo"><span>Banda</span><select id="pp-banda">${bandas.map((g) => h`<option value="${g.id}" ${g === def ? 'selected' : ''}>${g.nombre} · ${state.oficinas[g.oficinaId]?.nombre || ''}</option>`)}</select></label>
    <div id="pp-lista"><p class="muted">Cargando…</p></div>` : h`<p class="muted">Crea antes una banda.</p>`}
  </section>`;
}
export function montarPerfiles() {
  const sel = $('#pp-banda'), box = $('#pp-lista'); if (!sel || !box) return;
  const g = () => state.grupos[sel.value];
  const pintar = async () => {
    if (!g()) return;
    store.set('ppBanda', sel.value);
    const ps = await perfilesDe(g());
    if (!g() || !document.body.contains(box)) return;
    setHTML(box, ps.length ? h`<ul class="contactos">${ps.map((p, i) => h`<li><strong>${p.tipo === 'oficina' ? ROLES_OFICINA[p.rol] : ROLES_BANDA[p.rol]}</strong>
        <span class="muted">${p.tipo === 'oficina' ? `oficina ${state.oficinas[p.oid]?.nombre || ''}` : `banda ${g().nombre}`}</span>
        <button class="btn sm primary" type="button" data-como="${i}">Ver como</button></li>`)}</ul>
      <div class="fila-btn"><button class="btn sm danger" type="button" id="pp-borrar">Borrar todos los perfiles de prueba</button></div>`
      : h`<button class="btn sm primary" type="button" id="pp-crear">Crear perfiles de prueba en ${g().nombre}</button>`);
    box.onclick = async (e) => {
      const b = e.target.closest('button'); if (!b) return;
      if (b.id === 'pp-crear') { b.disabled = true; try { await crearPerfiles(g()); toast('Perfiles creados'); setTimeout(pintar, 500); } catch (er) { toast(er.message, 'error'); b.disabled = false; } }
      if (b.id === 'pp-borrar') {
        if (!await confirmar('Borrar perfiles de prueba', 'Se quitan las 5 personas de prueba de todas las bandas y oficinas. Lo que hayas creado con ellas se queda.', 'Borrar', 'danger')) return;
        try { const n = await borrarPerfiles(); toast(`${n} perfil(es) borrado(s)`); setTimeout(pintar, 500); } catch (er) { toast(er.message, 'error'); }
      }
      if (b.dataset.como) { const p = ps[+b.dataset.como]; verComo({ tipo: p.tipo, oid: p.oid, gid: p.gid, rol: p.rol, permisos: p.permisos, nombre: p.nombre, banda: g().nombre, oficina: state.oficinas[p.oid]?.nombre || '' }); }
    };
  };
  sel.onchange = pintar;
  pintar();
}
