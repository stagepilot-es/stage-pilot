// Invitaciones personales por correo: a compañeros de la oficina y a cada miembro de una banda.
// La oficina deja preparado el acceso (rol y permisos) para ese correo; la persona entra con su
// cuenta de Google de ese mismo correo y ya está dentro con su rol. Con otro correo no ve nada.
import { state, invitarMiembro, vincularMiembro, miembrosBanda, marcarInvitadoStaff, urlApp, ROLES_BANDA, ROLES_OFICINA, permisosDe } from './db.js';
import { h, $, toast, setHTML } from './util.js';
import { revisarYEnviar, remitenteOficina } from './correo.js';

const segs = (t) => (t?.seconds ? t.seconds * 1000 : t?.toMillis ? t.toMillis() : 0);
const dia = (t) => (segs(t) ? new Date(segs(t)).toLocaleDateString('es-ES', { day: 'numeric', month: 'short' }) : '');
const INSTALAR = 'En el móvil puedes instalarla como una app: en iPhone o iPad, botón Compartir → «Añadir a pantalla de inicio»; en Android, menú ⋮ → «Instalar app».';

export function textoInvitacion({ nombre, email, donde, rol, quien, firma }) {
  return `Hola${nombre ? ' ' + nombre.split(' ')[0] : ''}:

${quien} te ha dado acceso a ${donde} en Stage Pilot, la app de producción donde están las hojas de ruta, los riders y la información de cada fecha.

Tu rol: ${rol}.

Para entrar:
1. Abre ${urlApp()}
2. Pulsa «Entrar con Google» y elige la cuenta ${email}
   (tiene que ser ese mismo correo; con otra cuenta no tendrás acceso).

${INSTALAR}

Un saludo,
${firma}`;
}

// ---------- Oficina ----------
export async function enviarInvitacionStaff(of, persona) {
  const desde = await remitenteOficina(of.id);
  const r = await revisarYEnviar({
    titulo: 'Invitación a la oficina', para: persona.id, desde,
    asunto: `Acceso a ${of.nombre} en Stage Pilot`,
    texto: textoInvitacion({ nombre: persona.nombre, email: persona.id, donde: `la oficina ${of.nombre}`, rol: ROLES_OFICINA[persona.rol] || persona.rol, quien: state.nombre || state.email, firma: of.nombre }),
    aviso: 'El acceso ya está preparado: en cuanto entre con ese correo verá la oficina con su rol.'
  });
  if (!r) return false;
  await marcarInvitadoStaff(of.id, persona.id).catch(() => {});
  return true;
}
export const estadoStaff = (s) => (s.invitadoEn ? `Invitación enviada el ${dia(s.invitadoEn)}` : '');

// ---------- Banda: una invitación por persona ----------
export function bloqueInvitarBanda(g) {
  return h`<div id="inv-personas"><h3>Invitar a cada persona por correo</h3>
    <p class="muted mini">Cada persona recibe su propio correo y entra con su cuenta de Google de ese correo, ya con su rol y unida a su nombre. Con otra cuenta no tendrá acceso.</p>
    <div id="inv-lista"><p class="muted">Cargando…</p></div>
    <details class="inv-otra"><summary>Invitar a alguien que no está en «Componentes y equipo»</summary>
      <div class="campos"><label class="campo"><span>Nombre</span><input id="io-nombre" autocomplete="off" maxlength="120"></label>
      <label class="campo"><span>Correo de Google</span><input id="io-email" type="email" inputmode="email" autocomplete="off"></label>
      <label class="campo"><span>Rol</span><select id="io-rol">${Object.entries(ROLES_BANDA).map(([k, t]) => h`<option value="${k}">${t}</option>`)}</select></label></div>
      <button class="btn sm primary" type="button" id="io-invitar">Invitar</button></details></div>`;
}

function estado(l) {
  if (!l) return h`<span class="badge">Sin invitar</span>`;
  if (l.entroEn) return h`<span class="badge ok">✓ Ha entrado</span>`;
  if (l.invitadoEn) return h`<span class="badge aviso">Invitado el ${dia(l.invitadoEn)} · aún no ha entrado</span>`;
  return h`<span class="badge ok">✓ Dentro</span>`;
}

export function montarInvitarBanda(g, alCambiar) {
  const box = $('#inv-lista'); if (!box) return;
  let lectores = [];
  const deMiembro = (m) => lectores.find((l) => (m.id && l.miembroId === m.id) || (m.email && l.id === String(m.email).toLowerCase()));
  const pintar = async () => {
    try { lectores = await miembrosBanda(g); } catch { lectores = []; }
    const ms = (g.miembros || []).filter((m) => m.nombre);
    if (!ms.length) return setHTML(box, h`<p class="muted mini">Añade primero a las personas en «Editar banda → Componentes y equipo técnico».</p>`);
    setHTML(box, h`<ul class="inv-personas">${ms.map((m, i) => { const l = deMiembro(m); return h`<li data-i="${i}">
      <div class="inv-quien"><strong>${m.nombre}</strong> <span class="muted">${m.funcion || ''}</span> ${estado(l)}</div>
      <div class="inv-ctrl"><input type="email" inputmode="email" aria-label="Correo de ${m.nombre}" data-email value="${l?.id || m.email || ''}" placeholder="correo@gmail.com" autocomplete="off">
        <select data-rolinv aria-label="Rol de ${m.nombre}">${Object.entries(ROLES_BANDA).map(([k, t]) => h`<option value="${k}" ${(l?.rol || 'lector') === k ? 'selected' : ''}>${t}</option>`)}</select>
        <button class="btn sm ${l ? '' : 'primary'}" type="button" data-invitar="${i}">${l ? 'Reenviar' : 'Invitar'}</button></div></li>`; })}</ul>`);
  };
  const invitar = async (datos, btn) => {
    if (btn) btn.disabled = true;
    try {
      const previo = lectores.find((l) => l.id === datos.email.toLowerCase());
      await invitarMiembro(g, { ...datos, permisos: previo && previo.rol === datos.rol ? permisosDe(previo) : null });
      const desde = await remitenteOficina(g.oficinaId);
      const enviado = await revisarYEnviar({
        titulo: `Invitación a ${g.nombre}`, para: datos.email.toLowerCase(), desde,
        asunto: `Acceso a ${g.nombre} en Stage Pilot`,
        texto: textoInvitacion({ nombre: datos.nombre, email: datos.email.toLowerCase(), donde: `la banda ${g.nombre}`, rol: ROLES_BANDA[datos.rol], quien: state.nombre || state.email, firma: g.oficinaNombre || state.oficinas[g.oficinaId]?.nombre || '' }),
        aviso: 'El acceso ya está preparado con este rol. Puedes cambiar sus permisos abajo, en «Miembros».'
      });
      toast(enviado ? `Invitación enviada a ${datos.email.toLowerCase()}` : 'Acceso preparado. No se ha enviado el correo.', enviado ? 'ok' : 'aviso');
      await pintar(); alCambiar && alCambiar();
    } catch (e) { toast(e.message || 'No se pudo invitar', 'error'); }
    finally { if (btn) btn.disabled = false; }
  };
  box.onclick = (e) => {
    const b = e.target.closest('[data-invitar]'); if (!b) return;
    const li = b.closest('li'), m = (g.miembros || []).filter((x) => x.nombre)[+b.dataset.invitar];
    const email = li.querySelector('[data-email]').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast(`Escribe el correo de ${m.nombre}`, 'error');
    invitar({ email, nombre: m.nombre, miembroId: m.id || '', rol: li.querySelector('[data-rolinv]').value }, b);
  };
  $('#io-invitar')?.addEventListener('click', (e) => {
    const email = $('#io-email').value.trim(), nombre = $('#io-nombre').value.trim();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return toast('Escribe un correo válido', 'error');
    invitar({ email, nombre, rol: $('#io-rol').value }, e.target.closest('button')).then(() => { $('#io-email').value = ''; $('#io-nombre').value = ''; });
  });
  pintar();
  return pintar;
}

// Selector «Es…» para unir una cuenta con su nombre de la banda (lista de miembros)
export function selectVinculo(g, l) {
  const ms = (g.miembros || []).filter((m) => m.nombre && m.id);
  if (!ms.length) return '';
  return h`<label class="campo inline mini"><span>Es</span><select data-vincular="${l.id}" aria-label="Persona de la banda">
    <option value="">— sin unir —</option>${ms.map((m) => h`<option value="${m.id}" ${l.miembroId === m.id ? 'selected' : ''}>${m.nombre}${m.funcion ? ' · ' + m.funcion : ''}</option>`)}</select></label>`;
}
export async function guardarVinculo(g, email, miembroId) { await vincularMiembro(g, email, miembroId); toast(miembroId ? 'Cuenta unida a su nombre' : 'Cuenta separada del nombre'); }
export const nombreVinculado = (g, l) => (g.miembros || []).find((m) => m.id && m.id === l.miembroId)?.nombre || '';
