// DNI de los miembros de una banda: número, caducidad y foto de las dos caras.
// Solo lo ven la oficina y quien edita la banda; solo lo cambia quien edita la banda (firestore.rules → /dni).
// Las fotos se reducen y se vuelven a dibujar en JPEG: así ocupan poco y pierden los datos ocultos (ubicación, móvil…).
import { h, setHTML, toast, confirmar, modal } from './util.js';
import { interno, veOficina, editaBanda } from './db.js';

const F = () => interno.F;
const refDni = (g, mid) => F().doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'dni', mid);
const refCara = (g, mid, lado) => F().doc(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'dni', mid, 'caras', lado);
export const LADOS = { anverso: 'Anverso (cara de la foto)', reverso: 'Reverso' };

export const veDni = (g) => !!g && (veOficina(g.oficinaId) || editaBanda(g.oficinaId, g.id));
export const editaDni = (g) => !!g && editaBanda(g.oficinaId, g.id);
const idValido = (mid) => /^[a-z0-9]{4,20}$/.test(mid || '');

export async function leerDnis(g) {
  const s = await F().getDocs(F().collection(interno.db, 'oficinas', g.oficinaId, 'grupos', g.id, 'dni'));
  return Object.fromEntries(s.docs.map((d) => [d.id, d.data()]));
}
async function guardarDatos(g, mid, datos) {
  await interno.escribir(F().setDoc(refDni(g, mid), { ...datos, ...interno.firma() }, { merge: true }));
}
// Foto → JPEG de 1600 px como máximo y menos de ~850.000 caracteres
async function prepararFoto(archivo) {
  if (!/^image\/(jpeg|png|webp|heic|heif)$/i.test(archivo.type) && !/\.(jpe?g|png|webp|heic|heif)$/i.test(archivo.name)) throw new Error('Tiene que ser una foto (JPG, PNG o WebP)');
  if (archivo.size > 30 * 1024 * 1024) throw new Error('La foto es demasiado grande (máx. 30 MB)');
  const url = URL.createObjectURL(archivo); const img = new Image();
  try { await new Promise((res, rej) => { img.onload = res; img.onerror = () => rej(new Error('No se pudo leer la foto. Prueba con JPG o PNG.')); img.src = url; }); }
  finally { setTimeout(() => URL.revokeObjectURL(url), 1000); }
  for (const [lado, q] of [[1600, 0.82], [1300, 0.75], [1000, 0.7], [800, 0.65]]) {
    const f = Math.min(1, lado / Math.max(img.naturalWidth, img.naturalHeight));
    const cv = document.createElement('canvas'); cv.width = Math.round(img.naturalWidth * f); cv.height = Math.round(img.naturalHeight * f);
    const cx = cv.getContext('2d'); cx.fillStyle = '#fff'; cx.fillRect(0, 0, cv.width, cv.height); cx.drawImage(img, 0, 0, cv.width, cv.height);
    const d = cv.toDataURL('image/jpeg', q);
    if (d.length <= 850000) return d;
  }
  throw new Error('No se pudo reducir la foto lo suficiente');
}
async function subirCara(g, mid, lado, archivo, nombre) {
  const datos = await prepararFoto(archivo);
  await interno.escribir(F().setDoc(refCara(g, mid, lado), { datos, ...interno.firma() }));
  await guardarDatos(g, mid, { [lado]: true, nombre: (nombre || '').slice(0, 120) });
}
const cache = new Map();
async function leerCara(g, mid, lado) {
  const k = `${g.id}/${mid}/${lado}`; if (cache.has(k)) return cache.get(k);
  const s = await F().getDoc(refCara(g, mid, lado)); const d = s.data()?.datos || '';
  if (!/^data:image\/(jpeg|png|webp);base64,/.test(d)) throw new Error('Imagen no disponible');
  cache.set(k, d); return d;
}
async function borrarCara(g, mid, lado) {
  await interno.escribir(F().deleteDoc(refCara(g, mid, lado)));
  cache.delete(`${g.id}/${mid}/${lado}`);
  await guardarDatos(g, mid, { [lado]: false });
}
export async function borrarDni(g, mid) {
  for (const lado of Object.keys(LADOS)) { await interno.escribir(F().deleteDoc(refCara(g, mid, lado))).catch(() => {}); cache.delete(`${g.id}/${mid}/${lado}`); }
  await interno.escribir(F().deleteDoc(refDni(g, mid))).catch(() => {});
}
// Al guardar la banda: se borra el DNI de quien ya no está en la lista
export async function limpiarDnis(g, miembros) {
  if (!editaDni(g)) return;
  const ids = new Set((miembros || []).map((m) => m.id).filter(Boolean));
  try { const d = await leerDnis(g); for (const mid of Object.keys(d)) if (!ids.has(mid)) await borrarDni(g, mid); } catch { /* sin conexión: se limpiará la próxima vez */ }
}

// ---------- Interfaz ----------
// Bloque con el DNI de cada miembro. En la ficha y en el formulario de la banda.
export function bloqueDni(g, id = 'dni-banda') {
  if (!veDni(g)) return '';
  return h`<section class="caja ancha privado" id="${id}"><h2>🔒 DNI de los miembros</h2>
    <p class="muted mini">Solo lo ven la oficina y quien edita la banda. Los miembros de la banda no lo ven.</p>
    <p class="medidas">📐 Una foto de cada cara, en horizontal, enfocada y sin reflejos. JPG, PNG o WebP, ideal 1600 × 1000 px. Hasta 30 MB (se reduce sola).</p>
    <div class="dni-lista" data-dni-lista><p class="muted">Cargando…</p></div></section>`;
}
export async function montarDni(caja, g) {
  if (!caja || !veDni(g)) return;
  const lista = caja.querySelector('[data-dni-lista]');
  const miembros = (g.miembros || []).filter((m) => m.nombre);
  const puede = editaDni(g);
  let datos = {};
  try { datos = await leerDnis(g); } catch (e) { setHTML(lista, h`<p class="muted">No se pudo cargar: ${e.message}</p>`); return; }
  if (!miembros.length) { setHTML(lista, h`<p class="muted">Añade los componentes de la banda y guárdala para poder subir su DNI.</p>`); return; }
  const fila = (m) => {
    const d = idValido(m.id) ? datos[m.id] || {} : null;
    if (!d) return h`<div class="dni-fila"><strong>${m.nombre}</strong><p class="muted mini">Guarda la banda una vez para poder añadir su DNI.</p></div>`;
    const caduca = d.caducidad && d.caducidad < new Date().toISOString().slice(0, 10);
    return h`<div class="dni-fila" data-mid="${m.id}" data-nombre="${m.nombre}">
      <div class="dni-cab"><strong>${m.nombre}</strong>${m.funcion ? h` <span class="muted">${m.funcion}</span>` : ''}
        ${d.anverso && d.reverso ? h`<span class="badge dni-ok">Completo</span>` : h`<span class="badge dni-falta">Falta ${!d.anverso && !d.reverso ? 'el DNI' : d.anverso ? 'el reverso' : 'el anverso'}</span>`}
        ${caduca ? h`<span class="badge dni-falta">Caducado</span>` : ''}</div>
      ${puede ? h`<div class="campos dni-campos">
          <label class="campo"><span>Número de DNI / NIE / pasaporte</span><input data-dni="numero" maxlength="30" autocomplete="off" value="${d.numero || ''}"></label>
          <label class="campo"><span>Caduca</span><input data-dni="caducidad" type="date" value="${d.caducidad || ''}"></label></div>`
        : h`<p class="mini">${d.numero ? h`Nº <strong>${d.numero}</strong>` : 'Sin número'}${d.caducidad ? h` · caduca ${d.caducidad.split('-').reverse().join('/')}` : ''}</p>`}
      <div class="dni-caras">${Object.entries(LADOS).map(([lado, txt]) => h`<div class="dni-cara" data-lado="${lado}">
        <span class="mini muted">${txt}</span>
        ${d[lado] ? h`<button type="button" class="dni-mini" data-ver aria-label="Ver ${txt}"><span class="muted mini">Cargando…</span></button>` : h`<div class="dni-hueco mini muted">Sin foto</div>`}
        ${puede ? h`<div class="fila-btn sin-margen"><label class="btn sm">${d[lado] ? 'Cambiar' : 'Subir foto'}<input type="file" accept="image/*" data-subir hidden></label>
          ${d[lado] ? h`<button type="button" class="btn sm ghost danger" data-quitar>Quitar</button>` : ''}</div>` : ''}
      </div>`)}</div>
    </div>`;
  };
  setHTML(lista, h`${miembros.map(fila)}`);
  // Miniaturas
  for (const b of lista.querySelectorAll('[data-ver]')) {
    const mid = b.closest('[data-mid]').dataset.mid, lado = b.closest('[data-lado]').dataset.lado;
    leerCara(g, mid, lado).then((src) => setHTML(b, h`<img src="${src}" alt="${LADOS[lado]}">`)).catch(() => setHTML(b, h`<span class="muted mini">No disponible</span>`));
  }
  const repintar = () => montarDni(caja, g);
  lista.onclick = async (e) => {
    const f = e.target.closest('[data-mid]'); if (!f) return;
    const mid = f.dataset.mid, lado = e.target.closest('[data-lado]')?.dataset.lado;
    if (e.target.closest('[data-ver]')) {
      try { const src = await leerCara(g, mid, lado); modal({ titulo: `${f.dataset.nombre} · ${LADOS[lado]}`, cuerpo: h`<img class="dni-grande" src="${src}" alt="">` }); } catch (er) { toast(er.message, 'error'); }
    }
    if (e.target.closest('[data-quitar]') && await confirmar('Quitar foto', `Se borrará la foto del ${lado} del DNI de ${f.dataset.nombre}.`, 'Quitar', 'danger')) {
      try { await borrarCara(g, mid, lado); toast('Foto quitada'); repintar(); } catch (er) { toast('No se pudo quitar: ' + er.message, 'error'); }
    }
  };
  lista.onchange = async (e) => {
    const f = e.target.closest('[data-mid]'); if (!f) return;
    const mid = f.dataset.mid;
    if (e.target.matches('[data-subir]')) {
      const archivo = e.target.files?.[0]; if (!archivo) return;
      const lado = e.target.closest('[data-lado]').dataset.lado;
      toast('Subiendo la foto…');
      try { await subirCara(g, mid, lado, archivo, f.dataset.nombre); toast('Foto guardada'); repintar(); } catch (er) { toast(er.message, 'error'); }
    }
    if (e.target.matches('[data-dni]')) {
      const campo = e.target.dataset.dni; const valor = e.target.value.trim().toUpperCase().slice(0, 30);
      try { await guardarDatos(g, mid, { [campo]: campo === 'numero' ? valor : e.target.value, nombre: f.dataset.nombre.slice(0, 120) }); toast('Guardado'); } catch (er) { toast('No se pudo guardar: ' + er.message, 'error'); }
    }
  };
}
