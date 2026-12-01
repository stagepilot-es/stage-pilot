// Personalización: estética, color de acento, tipografía de títulos, logo y portada
// de cada oficina y de cada banda. Las imágenes se reducen en el dispositivo y se
// guardan dentro de la propia ficha (sin servicios de pago).
import { h, raw, tintaSobre } from './util.js';

// ---------- Identidad de Stage Pilot ----------
// Símbolo: la ruta de la gira en forma de «S» que sale de un punto de origen y acaba en la flecha del piloto.
export const ESLOGAN = 'Toda la banda, en una mano.';
export const SIMBOLO = raw(`<svg class="simbolo" viewBox="60 50 400 400" aria-hidden="true" focusable="false">
  <path class="s-ruta" d="M132 384H292a64 64 0 0 0 0-128H220a64 64 0 0 1 0-128H330" fill="none" stroke="currentColor" stroke-width="58" stroke-linejoin="round"/>
  <path class="s-flecha" d="M322 70 L420 128 L322 186 Z" fill="currentColor" stroke="currentColor" stroke-width="10" stroke-linejoin="round"/>
  <circle class="s-origen" cx="132" cy="384" r="40" fill="#fff"/><circle class="s-origen" cx="132" cy="384" r="16" fill="var(--asfalto, #24282D)"/></svg>`);

// Estéticas listas para usar: cabecera (oscura) + acento
export const ESTETICAS = {
  gira:     { nombre: 'Gira',      cab: '#24282D', cab2: '#2E3339', acento: '#F4C430' },
  neon:     { nombre: 'Neón',      cab: '#1A1030', cab2: '#271A45', acento: '#FF3FA4' },
  festival: { nombre: 'Festival',  cab: '#2B1A12', cab2: '#3B261B', acento: '#FF8A1F' },
  clasico:  { nombre: 'Clásico',   cab: '#14213D', cab2: '#1F2E52', acento: '#D4AF37' },
  bosque:   { nombre: 'Bosque',    cab: '#16261D', cab2: '#213629', acento: '#8BC34A' },
  hielo:    { nombre: 'Hielo',     cab: '#1B2533', cab2: '#253347', acento: '#5EC8F2' },
  directo:  { nombre: 'Directo',   cab: '#1E1E1E', cab2: '#2B2B2B', acento: '#E53935' },
  minimal:  { nombre: 'Minimal',   cab: '#111418', cab2: '#1D2127', acento: '#FFFFFF' }
};
export const TITULOS = { cartel: 'Cartel (Anton)', sobria: 'Sobria (Fira Sans)' };

const hex = (v) => (/^#[0-9a-f]{6}$/i.test(v || '') ? v : null);
function mezcla(a, b, t) {
  const p = (x) => [1, 3, 5].map((i) => parseInt(x.slice(i, i + 2), 16));
  const [r1, g1, b1] = p(a), [r2, g2, b2] = p(b);
  const c = (x, y) => Math.round(x + (y - x) * t).toString(16).padStart(2, '0');
  return `#${c(r1, r2)}${c(g1, g2)}${c(b1, b2)}`;
}
// Completa una marca guardada con los valores por defecto
export function resolver(m = {}) {
  const e = ESTETICAS[m.estetica] || ESTETICAS.gira;
  const acento = hex(m.acento) || e.acento;
  return { estetica: ESTETICAS[m.estetica] ? m.estetica : 'gira', cab: e.cab, cab2: e.cab2, acento, titulos: TITULOS[m.titulos] ? m.titulos : 'cartel' };
}
// Variables CSS de una marca (se aplican a toda la app o solo a una ficha)
export function variables(m) {
  const r = resolver(m);
  return {
    '--asfalto': r.cab, '--asfalto-2': r.cab2, '--cinta': r.acento, '--cinta-borde': mezcla(r.acento, '#000000', 0.15),
    '--tinta': tintaSobre(r.acento),
    // texto en color de acento: oscurecido sobre fondo claro, tal cual sobre fondo oscuro
    '--acento-claro': tintaSobre(r.acento) === '#ffffff' ? r.acento : mezcla(r.acento, '#000000', 0.45),
    '--acento-oscuro': tintaSobre(r.acento) === '#ffffff' ? mezcla(r.acento, '#ffffff', 0.45) : r.acento
  };
}
export const estiloInline = (m) => Object.entries(variables(m)).map(([k, v]) => `${k}:${v}`).join(';');

let aplicada = '';
export function aplicarGlobal(m, logo) {
  const clave = JSON.stringify([resolver(m), logo || '']);
  if (clave === aplicada) return;
  aplicada = clave;
  const root = document.documentElement;
  Object.entries(variables(m)).forEach(([k, v]) => root.style.setProperty(k, v));
  root.classList.toggle('titulos-sobrios', resolver(m).titulos === 'sobria');
  document.querySelector('meta[name=theme-color]')?.setAttribute('content', resolver(m).cab);
}

// Solo se aceptan imágenes incrustadas (data:image) o https
export function imgSrc(v) {
  const s = String(v || '');
  return /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(s) || /^https:\/\//i.test(s) ? s : '';
}

// Reduce una imagen en el dispositivo: logo (cuadrado ≤ 256 px, con transparencia) o portada (≤ 1200×480)
// Medidas recomendadas de cada imagen que se sube (se enseñan junto al botón)
export const MEDIDAS = {
  logo: { txt: 'Cuadrado, de 512 × 512 px o más. PNG con fondo transparente. Hasta 15 MB (se reduce sola).', min: [256, 256] },
  portada: { txt: 'Horizontal 5:2, ideal 1200 × 480 px (mínimo 1000 × 400). JPG o PNG. Hasta 15 MB (se reduce sola). Con otra forma se recorta por arriba y por abajo.', min: [1000, 400] }
};
export async function comprimirImagen(file, tipo = 'logo', { aviso } = {}) {
  if (!file || !/^image\//.test(file.type)) throw new Error('Elige una imagen (JPG, PNG o WebP)');
  if (file.size > 15 * 1024 * 1024) throw new Error('La imagen pesa demasiado (máximo 15 MB)');
  const url = URL.createObjectURL(file);
  try {
    const img = await new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = () => rej(new Error('No se pudo leer la imagen')); i.src = url; });
    const [maxW, maxH, limite] = tipo === 'logo' ? [256, 256, 140000] : [1200, 480, 330000];
    const [mw, mh] = MEDIDAS[tipo]?.min || [0, 0];
    if (aviso && (img.width < mw || img.height < mh)) aviso(`La imagen mide ${img.width} × ${img.height} px y puede verse borrosa. Recomendado: ${tipo === 'logo' ? '512 × 512' : '1200 × 480'} px.`);
    else if (aviso && tipo === 'logo' && Math.abs(img.width / img.height - 1) > 0.2) aviso('El logo no es cuadrado: se verá con márgenes. Mejor uno cuadrado.');
    let esc = Math.min(1, maxW / img.width, maxH / img.height);
    for (let intento = 0; intento < 5; intento++) {
      const w = Math.max(1, Math.round(img.width * esc)), hh = Math.max(1, Math.round(img.height * esc));
      const c = document.createElement('canvas'); c.width = w; c.height = hh;
      const ctx = c.getContext('2d');
      if (tipo !== 'logo') { ctx.fillStyle = '#ffffff'; ctx.fillRect(0, 0, w, hh); }
      ctx.drawImage(img, 0, 0, w, hh);
      let d = c.toDataURL('image/webp', 0.82);
      if (!d.startsWith('data:image/webp')) d = tipo === 'logo' ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', 0.8);
      if (d.length <= limite) return d;
      esc *= 0.75;
    }
    throw new Error('No se pudo reducir la imagen lo suficiente');
  } finally { URL.revokeObjectURL(url); }
}

// ---------- Editor reutilizable (oficina y banda) ----------
// Devuelve el HTML; activarEditor() engancha los eventos y getValor() devuelve lo elegido
export function editorMarca({ id, marca = {}, logo = '', portada = null, titulo = 'Imagen y estética' }) {
  const r = resolver(marca);
  return h`<fieldset class="editor-marca" id="${id}"><legend>${titulo}</legend>
    <div class="marca-imgs">
      <div class="marca-img" data-tipo="logo"><span class="etq">Logo</span>
        <div class="marca-prev logo-prev">${imgSrc(logo) ? h`<img alt="Logo" src="${imgSrc(logo)}">` : h`<span class="muted mini">Sin logo</span>`}</div>
        <div class="fila-btn"><label class="btn sm">Subir logo<input type="file" accept="image/*" data-subir="logo" hidden></label>
          <button class="btn sm ghost" type="button" data-quitar="logo" ${imgSrc(logo) ? '' : 'hidden'}>Quitar</button></div>
        <p class="medidas">📐 ${MEDIDAS.logo.txt}</p></div>
      ${portada !== null ? h`<div class="marca-img" data-tipo="portada"><span class="etq">Imagen de portada</span>
        <div class="marca-prev portada-prev">${imgSrc(portada) ? h`<img alt="Portada" src="${imgSrc(portada)}">` : h`<span class="muted mini">Sin portada</span>`}</div>
        <div class="fila-btn"><label class="btn sm">Subir portada<input type="file" accept="image/*" data-subir="portada" hidden></label>
          <button class="btn sm ghost" type="button" data-quitar="portada" ${imgSrc(portada) ? '' : 'hidden'}>Quitar</button></div>
        <p class="medidas">📐 ${MEDIDAS.portada.txt}</p></div>` : ''}
    </div>
    <span class="etq">Estética</span>
    <div class="esteticas" role="radiogroup" aria-label="Estética">${Object.entries(ESTETICAS).map(([k, e]) => h`<button type="button" role="radio" class="estetica ${r.estetica === k ? 'on' : ''}" aria-checked="${r.estetica === k ? 'true' : 'false'}" data-estetica="${k}">
        <span class="muestra" style="background:${e.cab}"><i style="background:${e.acento}"></i></span><span>${e.nombre}</span></button>`)}</div>
    <div class="campos">
      <label class="campo"><span>Color de acento</span><span class="con-btn"><input type="color" data-acento value="${r.acento}"><button class="btn sm ghost" type="button" data-acento-reset>Original</button></span></label>
      <label class="campo"><span>Títulos</span><select data-titulos>${Object.entries(TITULOS).map(([k, t]) => h`<option value="${k}" ${r.titulos === k ? 'selected' : ''}>${t}</option>`)}</select></label>
    </div>
    <div class="marca-vista" aria-hidden="true"><div class="mv-cab"><span class="mv-logo"></span><strong>Así se verá</strong></div><div class="mv-cuerpo"><span class="mv-btn">Botón principal</span><span class="mv-cinta">Etiqueta</span></div></div>
    <p class="muted mini">Las imágenes se reducen en tu dispositivo antes de guardarse (logo hasta 256 px, portada hasta 1200 px).</p>
  </fieldset>`;
}

export function activarEditor(raiz, { marca = {}, logo = '', portada = '' } = {}) {
  const v = { marca: { ...resolver(marca), acento: hex(marca.acento) || '' }, logo: imgSrc(logo), portada: imgSrc(portada) };
  if (!marca.acento) v.marca.acento = '';
  const vista = (cambio = true) => {
    if (cambio) raiz.dataset.cambiado = '1';
    raiz.querySelector('.marca-vista').setAttribute('style', estiloInline(v.marca));
    const ml = raiz.querySelector('.mv-logo');
    ml.innerHTML = ''; if (v.logo) { const i = document.createElement('img'); i.src = v.logo; i.alt = ''; ml.appendChild(i); } else ml.innerHTML = String(SIMBOLO.s ?? SIMBOLO);
    raiz.querySelector('.marca-vista').classList.toggle('titulos-sobrios', v.marca.titulos === 'sobria');
  };
  const pintarImg = (tipo) => {
    const p = raiz.querySelector(`.${tipo}-prev`); if (!p) return;
    p.innerHTML = '';
    if (v[tipo]) { const i = document.createElement('img'); i.src = v[tipo]; i.alt = tipo; p.appendChild(i); }
    else { const s = document.createElement('span'); s.className = 'muted mini'; s.textContent = tipo === 'logo' ? 'Sin logo' : 'Sin portada'; p.appendChild(s); }
    raiz.querySelector(`[data-quitar="${tipo}"]`).hidden = !v[tipo];
    vista();
  };
  raiz.addEventListener('click', (e) => {
    const es = e.target.closest('[data-estetica]');
    if (es) {
      v.marca.estetica = es.dataset.estetica; v.marca.acento = '';
      raiz.querySelectorAll('[data-estetica]').forEach((b) => { b.classList.toggle('on', b === es); b.setAttribute('aria-checked', b === es ? 'true' : 'false'); });
      raiz.querySelector('[data-acento]').value = ESTETICAS[v.marca.estetica].acento;
      vista(); return;
    }
    if (e.target.closest('[data-acento-reset]')) { v.marca.acento = ''; raiz.querySelector('[data-acento]').value = ESTETICAS[v.marca.estetica].acento; vista(); return; }
    const q = e.target.closest('[data-quitar]');
    if (q) { v[q.dataset.quitar] = ''; pintarImg(q.dataset.quitar); }
  });
  raiz.querySelector('[data-acento]').addEventListener('input', (e) => { v.marca.acento = e.target.value; vista(); });
  raiz.querySelector('[data-titulos]').addEventListener('change', (e) => { v.marca.titulos = e.target.value; vista(); });
  raiz.querySelectorAll('[data-subir]').forEach((inp) => inp.addEventListener('change', async () => {
    const tipo = inp.dataset.subir, f = inp.files[0]; inp.value = '';
    if (!f) return;
    try { v[tipo] = await comprimirImagen(f, tipo, { aviso: (t) => import('./util.js').then((u) => u.toast(t, 'aviso', 6000)) }); pintarImg(tipo); }
    catch (er) { const { toast } = await import('./util.js'); toast(er.message, 'error'); }
  }));
  vista(false);
  return () => ({ marca: { estetica: v.marca.estetica, acento: v.marca.acento || '', titulos: v.marca.titulos }, logo: v.logo, portada: v.portada });
}

// Cabecera grande de la oficina activa (Bandas y Hojas de ruta): portada, logo y nombre
export function cabeceraOficina(of) {
  if (!of) return '';
  const portada = imgSrc(of.portadaUrl || ''), logo = imgSrc(of.logoUrl || '');
  return h`<header class="of-hero ${portada ? 'con-portada' : ''}">
    ${portada ? h`<img class="of-hero-fondo" src="${portada}" alt="">` : ''}
    <div class="of-hero-cuerpo">
      ${logo ? h`<img class="of-hero-logo" src="${logo}" alt="Logo de ${of.nombre}">` : h`<div class="of-hero-logo vacio">${(of.nombre || '?').trim().slice(0, 2).toUpperCase()}</div>`}
      <div class="of-hero-txt"><strong>${of.nombre || ''}</strong>${of.contacto ? h`<span>${of.contacto}</span>` : ''}</div>
    </div></header>`;
}
