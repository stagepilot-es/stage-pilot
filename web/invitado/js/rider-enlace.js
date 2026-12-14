// Enlace del rider para el técnico de la sala (v3.35): una copia de solo lectura del rider, con la imagen
// de la oficina, que se abre sin cuenta en rider.html#token.
// Datos: riders_publicos/{token}          (token = 28 caracteres aleatorios; es la llave del enlace)
//        riders_publicos/{token}/trozos/{adjunto}-{n}  con los planos copiados (base64 por trozos)
// El rider guarda el token en «tecnico». Se actualiza solo cada vez que se guarda el rider.
import { h, setHTML, toast, confirmar, compartirTexto } from './util.js';
import { interno, urlApp } from './db.js';
import { imgSrc } from './marca.js';

const F = () => interno.F;
const refRP = (t) => F().doc(interno.db, 'riders_publicos', t);
const refTrozo = (t, id) => F().doc(interno.db, 'riders_publicos', t, 'trozos', id);
const refRider = (g, rid) => F().doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'riders', rid);
const refAdj = (g, rid, aid, i) => F().doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'riders', rid, 'adjuntos', `${aid}-${i}`);
const token = () => { const a = crypto.getRandomValues(new Uint8Array(24)); return [...a].map((b) => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'[b % 57]).join('') + Date.now().toString(36).slice(-4); };
export const urlTecnico = (t) => urlApp().replace(/[^/]*$/, '') + 'rider.html#' + t;

// Lo que ve el técnico (sin el PDF original ni datos internos)
function copia(g, r) {
  const pick = (o, ks) => Object.fromEntries(ks.filter((k) => o[k] !== undefined).map((k) => [k, o[k]]));
  const logo = imgSrc(g.oficinaLogo || '');
  return {
    rider: {
      ...pick(r, ['nombre', 'titulo', 'subtitulo', 'version', 'intro', 'tiempos', 'canales', 'plot', 'miembros', 'contactos', 'orden', 'letra', 'alinear', 'diseno', 'pdfOcultos']),
      secciones: (r.secciones || []).map((s) => pick(s, ['id', 'titulo', 'texto', 'familia'])),
      adjuntos: (r.adjuntos || []).map((a) => pick(a, ['id', 'tipo', 'nombre', 'mime', 'bytes', 'partes']))
    },
    banda: { nombre: g.nombre || '', logo: imgSrc(g.logo || '').length <= 200000 ? imgSrc(g.logo || '') : '' },
    oficina: { nombre: g.oficinaNombre || '', contacto: g.oficinaContacto || '', logo: logo.length <= 200000 ? logo : '', marca: g.oficinaMarca || {} }
  };
}

// Crea o actualiza la copia. Los planos solo se copian si son nuevos; los que ya no están se borran.
export async function publicarTecnico(g, r, { t = r.tecnico, publico } = {}) {
  const nuevo = !t; if (nuevo) t = token();
  const prev = nuevo ? null : await F().getDoc(refRP(t)).then((s) => (s.exists() ? s.data() : null)).catch(() => null);
  const ya = new Set(prev?.copiados || []);
  const c = copia(g, r);
  const base = { oficinaId: g.oficinaId, grupoId: g.id, riderId: r.id, publico: publico ?? prev?.publico ?? true, ...c, copiados: [...ya].filter((id) => c.rider.adjuntos.some((a) => a.id === id)), ...interno.firma() };
  await interno.escribir(F().setDoc(refRP(t), base));
  for (const a of c.rider.adjuntos.filter((x) => !ya.has(x.id))) {
    for (let i = 0; i < (a.partes || 0); i++) {
      const s = await F().getDoc(refAdj(g, r.id, a.id, i));
      await interno.escribir(F().setDoc(refTrozo(t, `${a.id}-${i}`), { d: s.data()?.datos || '', ...interno.firma() }));
    }
    base.copiados.push(a.id);
  }
  for (const id of ya) {
    if (base.copiados.includes(id)) continue;
    const a = (prev?.rider?.adjuntos || []).find((x) => x.id === id);
    for (let i = 0; i < (a?.partes || 0); i++) await interno.escribir(F().deleteDoc(refTrozo(t, `${id}-${i}`))).catch(() => {});
  }
  await interno.escribir(F().setDoc(refRP(t), { ...base, ...interno.firma() }));
  if (nuevo || r.tecnico !== t) { await interno.escribir(F().updateDoc(refRider(g, r.id), { tecnico: t, ...interno.firma() })); r.tecnico = t; }
  return t;
}

export async function borrarCopia(t) {
  const prev = await F().getDoc(refRP(t)).then((s) => (s.exists() ? s.data() : null)).catch(() => null);
  for (const a of prev?.rider?.adjuntos || []) for (let i = 0; i < (a.partes || 0); i++) await interno.escribir(F().deleteDoc(refTrozo(t, `${a.id}-${i}`))).catch(() => {});
  await interno.escribir(F().deleteDoc(refRP(t))).catch(() => {});
}

// Cuerpo de la caja «Enlace para el técnico de la sala» (el título lo pone la ficha del rider, para que se pueda plegar)
export async function montarCajaTecnico(caja, g, r) {
  let estado = null;
  if (r.tecnico) estado = await F().getDoc(refRP(r.tecnico)).then((s) => (s.exists() ? s.data() : null)).catch(() => null);
  const pintar = () => {
    const url = r.tecnico && estado ? urlTecnico(r.tecnico) : '';
    setHTML(caja, h`
      <p class="muted mini">El técnico abre el rider sin cuenta, como en la app y solo para leer, con la imagen de ${g.oficinaNombre || 'tu oficina'}. Se actualiza solo cada vez que guardas el rider.</p>
      ${url ? h`
        <p>${estado.publico ? h`<span class="badge ok">Enlace activo</span>` : h`<span class="badge">Enlace desactivado: nadie puede abrirlo</span>`}</p>
        <label class="campo full"><span>Enlace</span><input id="tec-url" readonly value="${url}"></label>
        <div class="fila-btn">
          <button type="button" class="btn sm primary" data-tec="compartir">Mandar al técnico</button>
          <button type="button" class="btn sm" data-tec="copiar">Copiar enlace</button>
          <a class="btn sm ghost" href="${url}" target="_blank" rel="noopener">Ver como el técnico</a>
          <button type="button" class="btn sm ghost" data-tec="actualizar">Actualizar ahora</button>
          <button type="button" class="btn sm ghost" data-tec="activo">${estado.publico ? 'Desactivar' : 'Activar'}</button>
          <button type="button" class="btn sm ghost danger" data-tec="nuevo">Enlace nuevo</button>
        </div>`
      : h`<button type="button" class="btn sm primary" data-tec="crear">Crear enlace para el técnico</button>`}`);
  };
  pintar();
  caja.onclick = async (e) => {
    const b = e.target.closest('[data-tec]'); if (!b) return;
    const acc = b.dataset.tec; b.disabled = true;
    try {
      if (acc === 'crear' || acc === 'actualizar') {
        toast(acc === 'crear' ? 'Creando el enlace…' : 'Actualizando…');
        await publicarTecnico(g, r, acc === 'crear' ? { t: null, publico: true } : {});
        estado = await F().getDoc(refRP(r.tecnico)).then((s) => s.data());
        toast(acc === 'crear' ? 'Enlace creado' : 'Enlace actualizado', 'ok');
      }
      if (acc === 'copiar') { await navigator.clipboard.writeText(urlTecnico(r.tecnico)).then(() => toast('Enlace copiado', 'ok'), () => { caja.querySelector('#tec-url').select(); toast('Selecciónalo y cópialo'); }); }
      if (acc === 'compartir') await compartirTexto(`Rider · ${g.nombre}`, `Hola, aquí tienes el rider técnico de ${g.nombre} (${r.nombre}). Se abre sin cuenta y siempre está al día:\n${urlTecnico(r.tecnico)}`);
      if (acc === 'activo') {
        await interno.escribir(F().updateDoc(refRP(r.tecnico), { publico: !estado.publico, ...interno.firma() }));
        estado.publico = !estado.publico; toast(estado.publico ? 'Enlace activado' : 'Enlace desactivado: ya nadie puede abrirlo', 'ok');
      }
      if (acc === 'nuevo' && await confirmar('Enlace nuevo', 'El enlace de ahora dejará de funcionar y se creará otro. Tendrás que mandar el nuevo al técnico.', 'Crear enlace nuevo', 'danger')) {
        const viejo = r.tecnico;
        await publicarTecnico(g, r, { t: null, publico: true });
        await borrarCopia(viejo);
        estado = await F().getDoc(refRP(r.tecnico)).then((s) => s.data());
        toast('Enlace nuevo creado', 'ok');
      }
    } catch (er) { toast('No se pudo: ' + (er.code || er.message), 'error'); }
    pintar();
  };
}
