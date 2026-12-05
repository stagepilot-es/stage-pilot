// Pasar los roles de un correo a otro (solo el administrador): cada sitio que ocupa el correo viejo
// como personal de oficina o como miembro de banda pasa al correo nuevo, con el mismo rol y permisos.
// Hojas, riders y demás datos no cambian: son de las oficinas y bandas, no de la persona.
import { state, interno, miembrosBanda } from './db.js';
import { h, setHTML, toast, confirmar, $ } from './util.js';

const F = () => interno.F;
const valido = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e || '');

export async function planMigracion(viejo, nuevo) {
  const plan = [];
  for (const [oid, lista] of Object.entries(state.staff)) {
    const s = lista.find((x) => x.id === viejo); if (!s) continue;
    plan.push({ tipo: 'oficina', oid, datos: s, ya: lista.some((x) => x.id === nuevo), nombre: state.oficinas[oid]?.nombre || oid, rol: s.rol });
  }
  for (const g of Object.values(state.grupos)) {
    const ls = await miembrosBanda(g).catch(() => []);
    const l = ls.find((x) => x.id === viejo); if (!l) continue;
    plan.push({ tipo: 'banda', g, datos: l, ya: ls.some((x) => x.id === nuevo), nombre: g.nombre, rol: l.rol || 'lector' });
  }
  return plan;
}

export async function migrar(viejo, nuevo) {
  if (!state.esSuper) throw new Error('Solo el administrador');
  viejo = viejo.trim().toLowerCase(); nuevo = nuevo.trim().toLowerCase();
  if (!valido(viejo) || !valido(nuevo) || viejo === nuevo) throw new Error('Revisa los dos correos');
  const plan = await planMigracion(viejo, nuevo);
  const firma = interno.firma(), db = interno.db, b = F().writeBatch(db);
  // Borrar un índice solo si existe (las reglas no dejan borrar lo que no está)
  const borrarSiHay = async (ref) => { try { if ((await F().getDoc(ref)).exists()) b.delete(ref); } catch { /* sin acceso: se deja */ } };
  for (const p of plan) {
    const { id, ...resto } = p.datos;
    if (p.tipo === 'oficina') {
      if (!p.ya) {
        b.set(F().doc(db, 'oficinas', p.oid, 'staff', nuevo), { ...resto, email: nuevo, ...firma });
        b.set(F().doc(db, 'staffIdx', `${nuevo}__${p.oid}`), { email: nuevo, oficina: p.oid, rol: p.datos.rol, ...firma });
      }
      b.delete(F().doc(db, 'oficinas', p.oid, 'staff', viejo));
      await borrarSiHay(F().doc(db, 'staffIdx', `${viejo}__${p.oid}`));
    } else {
      const g = p.g;
      if (!p.ya) {
        const datos = { ...resto, email: nuevo }; delete datos.token; delete datos.entroEn;
        b.set(F().doc(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'lectores', nuevo), datos);
        b.set(F().doc(db, 'bandasIdx', `${nuevo}__${g.oficinaId}__${g.id}`), { email: nuevo, oficina: g.oficinaId, grupo: g.id, ...firma });
      }
      b.delete(F().doc(db, 'oficinas', g.oficinaId, 'grupos', g.id, 'lectores', viejo));
      await borrarSiHay(F().doc(db, 'bandasIdx', `${viejo}__${g.oficinaId}__${g.id}`));
    }
  }
  if (plan.length) await b.commit();
  return plan.length;
}

// Bloque en «Oficinas y personal» (administrador)
export function bloqueMigrar() {
  return h`<section class="caja privado" id="migrar"><h2>Pasar roles a otro correo</h2>
    <p class="mini">Cambia un correo por otro en todas las oficinas y bandas, con el mismo rol y permisos. Las hojas, riders y demás datos no se tocan.</p>
    <div class="campos"><label class="campo"><span>Correo viejo</span><input id="mg-viejo" type="email" value="martinezmartinguillermo@gmail.com" autocomplete="off"></label>
    <label class="campo"><span>Correo nuevo</span><input id="mg-nuevo" type="email" value="stagepilot.produccion@gmail.com" autocomplete="off"></label></div>
    <div class="fila-btn"><button class="btn sm" type="button" id="mg-ver">Ver qué cambia</button></div>
    <div id="mg-plan"></div></section>`;
}
export function montarMigrar() {
  const box = $('#mg-plan'); if (!box) return;
  $('#mg-ver').onclick = async () => {
    const viejo = $('#mg-viejo').value.trim().toLowerCase(), nuevo = $('#mg-nuevo').value.trim().toLowerCase();
    if (!valido(viejo) || !valido(nuevo) || viejo === nuevo) return toast('Revisa los dos correos', 'error');
    const plan = await planMigracion(viejo, nuevo);
    if (!plan.length) return setHTML(box, h`<p class="muted">${viejo} no tiene ningún rol en oficinas ni bandas.</p>`);
    setHTML(box, h`<ul class="contactos">${plan.map((p) => h`<li><strong>${p.tipo === 'oficina' ? 'Oficina' : 'Banda'} ${p.nombre}</strong> <span class="muted">${p.rol}${p.ya ? ' · el correo nuevo ya estaba: solo se quita el viejo' : ''}</span></li>`)}</ul>
      <button class="btn sm primary" type="button" id="mg-ok">Pasar ${plan.length} rol${plan.length === 1 ? '' : 'es'} a ${nuevo}</button>`);
    $('#mg-ok').onclick = async (e) => {
      if (!await confirmar('Pasar roles', `${viejo} deja de tener estos ${plan.length} sitios y los ocupa ${nuevo}.`, 'Pasar')) return;
      e.target.disabled = true;
      try { const n = await migrar(viejo, nuevo); toast(`${n} rol(es) pasados a ${nuevo}`); setHTML(box, h`<p>Hecho: ${n} rol(es) pasados.</p>`); }
      catch (er) { toast(er.message, 'error'); e.target.disabled = false; }
    };
  };
}
