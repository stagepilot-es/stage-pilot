// Presskit de la oficina y de cada banda: texto, contacto, enlaces, fotos y archivos para mandar al promotor.
// Datos: presskits/{token} (el id, 32 caracteres aleatorios, es la llave del enlace público presskit.html#token)
//        presskits/{token}/trozos/{archivo}-{n}  con cada archivo en base64 por trozos de ≤ 800.000 caracteres.
// Lo prepara la oficina (y, el de la banda, quien edita la ficha de la banda). El promotor lo abre sin cuenta
// mientras el enlace esté activo; se puede desactivar en cualquier momento (firestore.rules → /presskits).
import { h, setHTML, $, $$, toast, confirmar, ir, safeUrl, compartirTexto } from './util.js';
import { ico } from './iconos.js';
import { state, interno, editaOf, editaBanda, urlApp, editaOfS, permisoBanda } from './db.js';
import { revisarYEnviar, remitenteOficina } from './correo.js';

const F = () => interno.F;
export const TROZO = 800000;                  // caracteres base64 por documento (< 1 MiB)
export const MAX_ARCHIVO = 15 * 1024 * 1024;  // 15 MB por archivo
export const MAX_TOTAL = 150 * 1024 * 1024;   // 150 MB por presskit
export const MAX_ARCHIVOS = 60;
const col = () => F().collection(interno.db, 'presskits');
const refPK = (t) => F().doc(interno.db, 'presskits', t);
const refTrozo = (t, aid, i) => F().doc(interno.db, 'presskits', t, 'trozos', `${aid}-${i}`);
const token = () => { const a = crypto.getRandomValues(new Uint8Array(24)); return [...a].map((b) => 'ABCDEFGHJKLMNPQRSTUVWXYZabcdefghijkmnopqrstuvwxyz23456789'[b % 57]).join('') + Date.now().toString(36).slice(-4); };
export const urlPresskit = (t) => urlApp().replace(/[^/]*$/, '') + 'presskit.html#' + t;
const mb = (n) => (n >= 1048576 ? `${(n / 1048576).toLocaleString('es-ES', { maximumFractionDigits: 1 })} MB` : `${Math.max(1, Math.round(n / 1024))} KB`);
const uid = () => Math.random().toString(36).slice(2, 10);

export const puedePK = ({ oid, gid }) => (gid ? permisoBanda(oid, gid, 'presskit') : editaOfS(oid, 'presskit'));
const duenio = ({ oid, gid }) => (gid ? state.grupos[gid] : state.oficinas[oid]);
const nombreDe = (d) => (d.gid ? state.grupos[d.gid]?.nombre : state.oficinas[d.oid]?.nombre) || 'Presskit';

export async function buscarPresskit({ oid, gid = '' }) {
  const q = F().query(col(), F().where('oficinaId', '==', oid), F().where('grupoId', '==', gid || ''));
  const s = await F().getDocs(q);
  const d = s.docs[0]; return d ? { id: d.id, ...d.data() } : null;
}

// Imagen pequeña para la galería (se guarda junto a los datos del presskit)
async function miniatura(archivo) {
  const url = URL.createObjectURL(archivo); const img = new Image();
  try { await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('No se pudo leer la imagen')); img.src = url; }); }
  finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  for (const [lado, q] of [[420, 0.7], [320, 0.62], [240, 0.55]]) {
    const f = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas'); cv.width = Math.max(1, Math.round(img.naturalWidth * f)); cv.height = Math.max(1, Math.round(img.naturalHeight * f));
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
    const d = cv.toDataURL('image/jpeg', q); if (d.length <= 30000) return { mini: d, ancho: img.naturalWidth, alto: img.naturalHeight };
  }
  return { mini: '', ancho: img.naturalWidth, alto: img.naturalHeight };
}
const leerB64 = (f) => new Promise((res, rej) => { const fr = new FileReader(); fr.onload = () => res(String(fr.result).split(',')[1] || ''); fr.onerror = () => rej(new Error('No se pudo leer el archivo')); fr.readAsDataURL(f); });

// Bajar un archivo del presskit (también lo usa la página pública)
export async function bajarArchivo(Fx, db, t, a) {
  const partes = await Promise.all(Array.from({ length: a.partes || 0 }, (_, i) => Fx.getDoc(Fx.doc(db, 'presskits', t, 'trozos', `${a.id}-${i}`)).then((s) => s.data()?.d || '')));
  const bin = atob(partes.join('')); const bytes = new Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

// =================== BLOQUE (ficha de la oficina o de la banda) ===================
export function bloquePresskit(d) {
  return h`<section class="caja presskit-caja" id="presskit-${d.gid ? 'banda' : 'oficina'}" data-oid="${d.oid}" data-gid="${d.gid || ''}">
    <h2>Presskit${d.gid ? '' : ' de la oficina'}</h2><div data-pk><p class="muted">Cargando…</p></div></section>`;
}
export async function montarPresskit(caja) {
  if (!caja) return;
  const d = { oid: caja.dataset.oid, gid: caja.dataset.gid };
  const box = caja.querySelector('[data-pk]'), puede = puedePK(d);
  let pk;
  try { pk = await buscarPresskit(d); } catch (e) { if (e.code === 'permission-denied') { caja.hidden = true; return; } setHTML(box, h`<p class="muted">No se pudo cargar: ${e.message}</p>`); return; }
  if (!pk) {
    if (!puede) { caja.hidden = true; return; }
    setHTML(box, h`${caja.classList.contains('pk-banda') ? h`<p class="muted mini">Sin presskit todavía.</p>` : h`<p class="muted">Bio, fotos, logos, rider y enlaces en una página para mandar al promotor. Lo abre sin cuenta y lo descarga todo de una vez.</p>`}
      <div class="fila-btn"><button type="button" class="btn sm primary" data-pk-crear>${ico('mas1')} Crear presskit</button></div>`);
    box.querySelector('[data-pk-crear]').onclick = async (e) => {
      e.target.disabled = true;
      try { const t = await crearPresskit(d); ir('/presskit/' + t); } catch (er) { toast('No se pudo crear: ' + er.message, 'error'); e.target.disabled = false; }
    };
    return;
  }
  const fotos = (pk.archivos || []).filter((a) => a.foto), docs = (pk.archivos || []).filter((a) => !a.foto);
  setHTML(box, h`<p>${pk.publico ? h`<span class="badge b-confirmado">Enlace activo</span>` : h`<span class="badge b-cancelado">Enlace desactivado</span>`}
      <span class="muted mini">${fotos.length} foto${fotos.length === 1 ? '' : 's'} · ${docs.length} archivo${docs.length === 1 ? '' : 's'} · ${(pk.enlaces || []).length} enlace${(pk.enlaces || []).length === 1 ? '' : 's'}</span></p>
    ${fotos.length ? h`<div class="pk-tira">${fotos.slice(0, 6).map((a) => (a.mini ? h`<img src="${a.mini}" alt="${a.nombre}">` : ''))}</div>` : ''}
    <div class="fila-btn">
      ${puede ? h`<a class="btn sm primary" href="#/presskit/${pk.id}">${ico('editar')} Editar presskit</a>` : ''}
      <a class="btn sm" href="${urlPresskit(pk.id)}" target="_blank" rel="noopener">Ver como el promotor</a>
      ${pk.publico ? h`<button type="button" class="btn sm" data-pk-copiar>${ico('compartir')} Copiar enlace</button>
        ${puede ? h`<button type="button" class="btn sm" data-pk-correo>${ico('gmail')} Mandar al promotor</button>` : ''}` : ''}
      ${puede ? h`<button type="button" class="btn sm danger" data-pk-borrar>${ico('borrar')} Borrar presskit</button>` : ''}
    </div>`);
  box.querySelector('[data-pk-copiar]')?.addEventListener('click', () => compartirTexto(`Presskit · ${pk.titulo || nombreDe(d)}`, urlPresskit(pk.id)));
  box.querySelector('[data-pk-correo]')?.addEventListener('click', () => mandarPresskit(pk, d));
  box.querySelector('[data-pk-borrar]')?.addEventListener('click', async () => {
    if (!await confirmar('Borrar presskit', `Se borrarán el texto, las fotos y los archivos del presskit de ${nombreDe(d)}, y el enlace dejará de funcionar. No se puede deshacer.`, 'Borrar', 'danger')) return;
    try { await borrarTodo(pk.id, pk.archivos || []); toast('Presskit borrado'); montarPresskit(caja); } catch (er) { toast('No se pudo borrar: ' + er.message, 'error'); }
  });
}

// =================== PRESSKITS DE LAS BANDAS (en Mi oficina) ===================
// Uno por banda: la oficina los crea, los edita y los borra desde aquí.
export function bloquePresskitsBandas(oid) {
  const bandas = Object.values(state.grupos).filter((g) => g.oficinaId === oid).sort((a, b) => (a.nombre || '').localeCompare(b.nombre || '', 'es'));
  if (!editaOfS(oid, 'presskit') || !bandas.length) return '';
  return h`<section class="caja" id="presskits-bandas"><h2>Presskits de las bandas</h2>
    <p class="muted mini">Un presskit por banda. La banda no lo ve salvo que se lo permitas en Más → Personas y permisos.</p>
    ${bandas.map((g) => h`<div class="pk-banda" data-oid="${oid}" data-gid="${g.id}"><h3>${g.nombre}</h3><div data-pk><p class="muted">Cargando…</p></div></div>`)}</section>`;
}
export function montarPresskitsBandas(caja) {
  caja?.querySelectorAll('.pk-banda').forEach((b) => montarPresskit(b));
}

export async function crearPresskit(d) {
  if (!puedePK(d)) throw new Error('No tienes permiso');
  const t = token(), o = duenio(d) || {};
  await interno.escribir(F().setDoc(refPK(t), {
    oficinaId: d.oid, grupoId: d.gid || '', titulo: (o.nombre || '').slice(0, 200), subtitulo: '', bio: '',
    contacto: { nombre: '', email: '', telefono: '' }, enlaces: [], archivos: [], publico: true, ...interno.firma()
  }));
  return t;
}

export async function mandarPresskit(pk, d = { oid: pk.oficinaId, gid: pk.grupoId }, para = '') {
  const nombre = pk.titulo || nombreDe(d);
  await revisarYEnviar({
    titulo: 'Mandar el presskit', para, desde: remitenteOficina(d.oid),
    asunto: `Presskit · ${nombre}`,
    texto: `Hola:\n\nAquí tienes el presskit de ${nombre}: biografía, fotos y archivos para descargar.\n\n${urlPresskit(pk.id)}\n\nSe abre sin cuenta y puedes bajarlo todo de una vez.\n\nUn saludo.`,
    aviso: 'El correo lleva el enlace, no los archivos: así no hay límite de tamaño.'
  });
}

// =================== EDITOR (#/presskit/:token) ===================
export async function editar(t, main = $('#vista')) {
  setHTML(main, h`<div class="pagina"><div class="vacio">Cargando…</div></div>`);
  let pk;
  try { const s = await F().getDoc(refPK(t)); if (!s.exists()) throw new Error('Este presskit ya no existe'); pk = { id: t, ...s.data() }; }
  catch (e) { setHTML(main, h`<div class="pagina"><div class="vacio">${state.listo ? e.message : 'Cargando…'} <a href="#/">Volver</a></div></div>`); return; }
  const d = { oid: pk.oficinaId, gid: pk.grupoId };
  const atras = d.gid ? `#/grupo/${d.gid}` : '#/oficina';
  if (!puedePK(d)) { setHTML(main, h`<div class="pagina"><a href="${atras}" class="volver">${ico('atras')} Volver</a><div class="vacio">No tienes permiso para editar este presskit.</div></div>`); return; }
  let archivos = [...(pk.archivos || [])];
  const usado = () => archivos.reduce((s, a) => s + (a.tam || 0), 0);
  const filaEnlace = (e = {}) => h`<div class="pk-enlace"><input data-e="titulo" placeholder="Web, Spotify, YouTube, Instagram…" maxlength="80" value="${e.titulo || ''}" aria-label="Nombre del enlace"><input data-e="url" type="url" inputmode="url" placeholder="https://…" maxlength="500" value="${e.url || ''}" aria-label="Dirección"><button type="button" class="btn sm ghost" data-quitar-enlace aria-label="Quitar enlace">✕</button></div>`;
  const pintarArchivos = () => {
    const fotos = archivos.filter((a) => a.foto), docs = archivos.filter((a) => !a.foto);
    const item = (a) => h`<li class="pk-arch" data-aid="${a.id}">${a.foto && a.mini ? h`<img src="${a.mini}" alt="">` : h`<span class="pk-ext">${(a.nombre.split('.').pop() || '').slice(0, 4).toUpperCase()}</span>`}
      <div class="pk-arch-txt"><input data-nombre value="${a.nombre}" maxlength="120" aria-label="Nombre del archivo"><small class="muted">${mb(a.tam || 0)}${a.ancho ? ` · ${a.ancho} × ${a.alto} px` : ''}</small></div>
      <button type="button" class="btn sm ghost" data-subir aria-label="Subir">↑</button><button type="button" class="btn sm ghost danger" data-borrar aria-label="Quitar ${a.nombre}">✕</button></li>`;
    setHTML($('#pk-archivos'), h`${fotos.length ? h`<h3 class="mini">Fotos (${fotos.length})</h3><ul class="pk-lista">${fotos.map(item)}</ul>` : ''}
      ${docs.length ? h`<h3 class="mini">Archivos (${docs.length})</h3><ul class="pk-lista">${docs.map(item)}</ul>` : ''}
      ${!archivos.length ? h`<p class="muted">Todavía no hay fotos ni archivos.</p>` : ''}
      <p class="muted mini">${archivos.length} de ${MAX_ARCHIVOS} · ${mb(usado())} de ${mb(MAX_TOTAL)}</p>`);
  };
  setHTML(main, h`<div class="pagina">
    <a href="${atras}" class="volver">${ico('atras')} ${nombreDe(d)}</a>
    <h1 class="titulo">Presskit · ${nombreDe(d)}</h1>
    <form id="f-pk" class="form" novalidate>
      <fieldset data-sin-estado><legend>Enlace para el promotor</legend>
        <label class="chk"><input type="checkbox" name="publico" ${pk.publico ? 'checked' : ''}> Enlace activo (quien lo tenga puede ver y descargar el presskit sin cuenta)</label>
        <p class="mini"><a href="${urlPresskit(t)}" target="_blank" rel="noopener">${urlPresskit(t)}</a></p>
        <p class="muted mini">Si lo desactivas, el enlace deja de funcionar al momento. Para que nadie con el enlace antiguo pueda volver a verlo, usa «Enlace nuevo».</p>
        <button type="button" class="btn sm ghost" id="pk-nuevo-enlace">Enlace nuevo</button>
      </fieldset>
      <fieldset data-sin-estado><legend>Texto</legend><div class="campos">
        <label class="campo full"><span>Título</span><input name="titulo" maxlength="200" value="${pk.titulo || ''}" placeholder="Nombre de la banda o de la oficina"></label>
        <label class="campo full"><span>Subtítulo</span><input name="subtitulo" maxlength="200" value="${pk.subtitulo || ''}" placeholder="p. ej. Rock · Madrid · Nuevo disco «Acoples» (2026)"></label>
        <label class="campo full"><span>Biografía</span><textarea name="bio" rows="8" maxlength="8000" placeholder="Quiénes sois, trayectoria, discos, próximas fechas…">${pk.bio || ''}</textarea></label>
      </div></fieldset>
      <fieldset data-sin-estado><legend>Contacto de prensa o contratación</legend><div class="campos">
        <label class="campo"><span>Nombre</span><input name="c-nombre" maxlength="120" value="${pk.contacto?.nombre || ''}"></label>
        <label class="campo"><span>Correo</span><input name="c-email" type="email" inputmode="email" maxlength="200" value="${pk.contacto?.email || ''}"></label>
        <label class="campo"><span>Teléfono</span><input name="c-telefono" type="tel" maxlength="40" value="${pk.contacto?.telefono || ''}"></label>
      </div></fieldset>
      <fieldset data-sin-estado><legend>Enlaces</legend><div id="pk-enlaces">${(pk.enlaces || []).map(filaEnlace)}</div>
        <button type="button" class="btn ghost sm" id="pk-mas-enlace">+ Añadir enlace</button></fieldset>
      <fieldset data-sin-estado><legend>Fotos y archivos</legend>
        <div id="pk-archivos"></div>
        <label class="btn sm primary">${ico('mas1')} Añadir fotos o archivos<input type="file" id="pk-subir" multiple hidden></label>
        <p class="medidas">📐 Fotos de prensa en JPG a buena resolución (3000 px o más por el lado largo), logos en PNG o SVG, rider y dossier en PDF. Hasta 15 MB por archivo. Se suben tal cual, sin perder calidad.</p>
        <div id="pk-progreso" class="mini muted" aria-live="polite"></div>
      </fieldset>
      <div class="fila-btn"><button type="button" class="btn danger sm" id="pk-borrar">${ico('borrar')} Borrar presskit</button></div>
      <div class="barra-guardar"><a class="btn ghost" href="${atras}">Cancelar</a><button class="btn primary" type="submit">${ico('guardar')}<span>Guardar presskit</span></button></div>
    </form></div>`);
  const form = $('#f-pk');
  pintarArchivos();
  $('#pk-mas-enlace').onclick = () => { if ($$('.pk-enlace', form).length < 20) $('#pk-enlaces').insertAdjacentHTML('beforeend', String(filaEnlace())); };
  $('#pk-enlaces').addEventListener('click', (e) => { if (e.target.closest('[data-quitar-enlace]')) e.target.closest('.pk-enlace').remove(); });
  // Nombre y orden de los archivos (se guarda con «Guardar presskit»)
  $('#pk-archivos').addEventListener('input', (e) => { const li = e.target.closest('[data-aid]'); const a = li && archivos.find((x) => x.id === li.dataset.aid); if (a && e.target.matches('[data-nombre]')) a.nombre = e.target.value.slice(0, 120); });
  $('#pk-archivos').addEventListener('click', async (e) => {
    const li = e.target.closest('[data-aid]'); if (!li) return;
    const i = archivos.findIndex((x) => x.id === li.dataset.aid); if (i < 0) return;
    if (e.target.closest('[data-subir]')) {
      const a = archivos[i]; const j = archivos.slice(0, i).map((x, k) => [x, k]).filter(([x]) => x.foto === a.foto).pop()?.[1];
      if (j != null) { archivos.splice(i, 1); archivos.splice(j, 0, a); pintarArchivos(); }
    }
    if (e.target.closest('[data-borrar]')) {
      const a = archivos[i];
      if (!await confirmar('Quitar archivo', `Se quitará «${a.nombre}» del presskit.`, 'Quitar', 'danger')) return;
      try {
        archivos.splice(i, 1);
        await interno.escribir(F().updateDoc(refPK(t), { archivos, ...interno.firma() }));
        await Promise.all(Array.from({ length: a.partes || 0 }, (_, k) => F().deleteDoc(refTrozo(t, a.id, k)).catch(() => {})));
        pintarArchivos(); toast('Archivo quitado');
      } catch (er) { toast('No se pudo quitar: ' + er.message, 'error'); }
    }
  });
  // Subida: cada archivo en trozos; al terminar se añade a la lista del presskit
  $('#pk-subir').onchange = async (e) => {
    const lista = [...(e.target.files || [])]; e.target.value = '';
    const prog = $('#pk-progreso');
    for (const f of lista) {
      if (archivos.length >= MAX_ARCHIVOS) { toast(`Máximo ${MAX_ARCHIVOS} archivos por presskit`, 'error'); break; }
      if (f.size > MAX_ARCHIVO) { toast(`«${f.name}» pesa ${mb(f.size)}; el máximo es 15 MB`, 'error'); continue; }
      if (usado() + f.size > MAX_TOTAL) { toast('No cabe: el presskit llega a 150 MB', 'error'); break; }
      try {
        prog.textContent = `Preparando ${f.name}…`;
        const foto = /^image\/(jpeg|png|webp|gif)$/.test(f.type);
        const extra = foto ? await miniatura(f).catch(() => ({ mini: '' })) : {};
        const b64 = await leerB64(f), aid = uid(), partes = Math.ceil(b64.length / TROZO);
        for (let i = 0; i < partes; i++) {
          prog.textContent = `Subiendo ${f.name}… ${Math.round((i / partes) * 100)} %`;
          await F().setDoc(refTrozo(t, aid, i), { d: b64.slice(i * TROZO, (i + 1) * TROZO), ...interno.firma() });
        }
        archivos.push({ id: aid, nombre: f.name.slice(0, 120), tipo: (f.type || 'application/octet-stream').slice(0, 100), tam: f.size, partes, foto, ...extra });
        await F().updateDoc(refPK(t), { archivos, ...interno.firma() });
        pintarArchivos();
      } catch (er) { toast(`No se pudo subir «${f.name}»: ${er.message}`, 'error'); }
    }
    prog.textContent = '';
  };
  $('#pk-nuevo-enlace').onclick = async () => {
    if (!await confirmar('Enlace nuevo', 'Se crea un enlace nuevo con lo mismo y el antiguo deja de funcionar. Tendrás que mandar el nuevo a quien deba verlo.', 'Cambiar enlace')) return;
    try {
      const nuevo = token(), s = (await F().getDoc(refPK(t))).data();
      await interno.escribir(F().setDoc(refPK(nuevo), { ...s, archivos: [], ...interno.firma() }));
      for (const a of s.archivos || []) for (let i = 0; i < (a.partes || 0); i++) { const tr = (await F().getDoc(refTrozo(t, a.id, i))).data(); if (tr) await F().setDoc(refTrozo(nuevo, a.id, i), { d: tr.d, ...interno.firma() }); }
      await F().updateDoc(refPK(nuevo), { archivos: s.archivos || [], ...interno.firma() });
      await borrarTodo(t, s.archivos || []);
      toast('Enlace cambiado'); ir('/presskit/' + nuevo);
    } catch (er) { toast('No se pudo cambiar: ' + er.message, 'error'); }
  };
  $('#pk-borrar').onclick = async () => {
    if (!await confirmar('Borrar presskit', 'Se borrarán el texto, las fotos y los archivos, y el enlace dejará de funcionar. No se puede deshacer.', 'Borrar', 'danger')) return;
    try { await borrarTodo(t, archivos); toast('Presskit borrado'); location.hash = atras; } catch (er) { toast('No se pudo borrar: ' + er.message, 'error'); }
  };
  form.onsubmit = async (e) => {
    e.preventDefault();
    const v = (n) => String(form.elements[n]?.value || '').trim();
    const enlaces = $$('.pk-enlace', form).map((r) => ({ titulo: r.querySelector('[data-e=titulo]').value.trim().slice(0, 80), url: r.querySelector('[data-e=url]').value.trim().slice(0, 500) }))
      .filter((x) => x.url && (/^https?:\/\//i.test(x.url) || !/^[a-z][a-z0-9+.-]*:/i.test(x.url))).map((x) => ({ ...x, url: /^https?:\/\//i.test(x.url) ? x.url : 'https://' + x.url })).filter((x) => safeUrl(x.url) !== '#').slice(0, 20);
    const btn = form.querySelector('[type=submit]'); btn.disabled = true;
    try {
      await interno.escribir(F().updateDoc(refPK(t), {
        titulo: v('titulo').slice(0, 200), subtitulo: v('subtitulo').slice(0, 200), bio: String(form.elements.bio.value || '').slice(0, 8000),
        contacto: { nombre: v('c-nombre').slice(0, 120), email: v('c-email').slice(0, 200), telefono: v('c-telefono').slice(0, 40) },
        enlaces, archivos, publico: form.elements.publico.checked, ...marcaDe(d), ...interno.firma()
      }));
      toast('Presskit guardado'); location.hash = atras;
    } catch (er) { toast('No se pudo guardar: ' + er.message, 'error'); btn.disabled = false; }
  };
}

// Logo y color de la banda u oficina, copiados al presskit para que la página pública no tenga que leer nada más
function marcaDe(d) {
  const o = duenio(d) || {};
  const logo = String((d.gid ? o.logo : o.logoUrl) || '');
  const acento = String(o.marca?.acento || '');
  return { logo: /^data:image\/(png|jpeg|webp|svg\+xml);base64,/.test(logo) && logo.length <= 200000 ? logo : '', acento: /^#[0-9a-f]{3,8}$/i.test(acento) ? acento : '' };
}

async function borrarTodo(t, archivos) {
  for (const a of archivos) await Promise.all(Array.from({ length: a.partes || 0 }, (_, i) => F().deleteDoc(refTrozo(t, a.id, i)).catch(() => {})));
  await interno.escribir(F().deleteDoc(refPK(t)));
}

