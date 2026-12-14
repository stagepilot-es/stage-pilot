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
// Letra y alineación (v3.38): UNA sola lista para toda la app, el rider y los PDF. Todas las letras existen,
// o tienen una equivalente, en Windows, Mac, Android, iPhone e iPad. Se aplican con --letra y --alinear.
export const LETRAS = {
  fira:     { nombre: 'Fira Sans (la de la app)', pila: "'Fira Sans', system-ui, -apple-system, 'Segoe UI', Roboto, sans-serif" },
  neutra:   { nombre: 'Neutra (Helvetica / Arial)', pila: "'Helvetica Neue', Helvetica, Arial, Roboto, sans-serif" },
  clasica:  { nombre: 'Clásica, con remates (Georgia)', pila: "Georgia, 'Times New Roman', 'Noto Serif', serif" },
  legible:  { nombre: 'Muy legible (Verdana)', pila: "Verdana, Tahoma, 'DejaVu Sans', sans-serif" },
  estrecha: { nombre: 'Estrecha (cabe más por línea)', pila: "'Arial Narrow', 'Roboto Condensed', 'Avenir Next Condensed', 'Helvetica Neue', sans-serif" }
};
export const ALINEAR = { izquierda: 'A la izquierda', centrado: 'Centrado', derecha: 'A la derecha', justificado: 'Justificado' };
const CSS_ALINEAR = { izquierda: 'left', centrado: 'center', derecha: 'right', justificado: 'justify' };
export const letraOk = (k) => (LETRAS[k] ? k : '');
export const alinearOk = (k) => (ALINEAR[k] ? k : '');
// Variables de texto de una elección {letra, alinear}; lo que falte no se pone (se hereda)
export function varsTexto({ letra, alinear } = {}) {
  const out = {};
  if (letraOk(letra)) Object.assign(out, { '--letra': LETRAS[letra].pila, '--estirar': letra === 'estrecha' ? 'condensed' : 'normal' });
  if (alinearOk(alinear)) Object.assign(out, { '--alinear': CSS_ALINEAR[alinear], '--guiones': alinear === 'justificado' ? 'auto' : 'manual' });
  return out;
}
export const estiloTexto = (x) => Object.entries(varsTexto(x)).map(([k, v]) => `${k}:${v}`).join(';');
// Opciones <option> de una lista (con una primera opcional, p. ej. «La de la oficina»)
export const opcionesLista = (lista, elegido, primera = null) => [
  ...(primera ? [h`<option value="" ${!elegido ? 'selected' : ''}>${primera}</option>`] : []),
  ...Object.entries(lista).map(([k, v]) => h`<option value="${k}" ${elegido === k ? 'selected' : ''}>${typeof v === 'string' ? v : v.nombre}</option>`)
];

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
  const c = m.colores || {};
  return { estetica: ESTETICAS[m.estetica] ? m.estetica : 'gira', cab: hex(c.cab) || e.cab, cab2: hex(c.cab2) || hex(c.cab) && mezcla(hex(c.cab), tintaSobre(hex(c.cab)), 0.08) || e.cab2, acento, titulos: TITULOS[m.titulos] ? m.titulos : 'cartel', letra: letraOk(m.letra) || 'fira', alinear: alinearOk(m.alinear) || 'izquierda' };
}
// Colores de la app que se pueden cambiar (claro y oscuro por separado). Vacío = el de serie.
export const COLORES_TEMA = { fondo: 'Fondo', tarjeta: 'Tarjetas y cajas', borde: 'Bordes', texto: 'Texto', texto2: 'Texto secundario', enlace: 'Enlaces' };
export const COLORES_CAB = { cab: 'Cabecera y menú', cab2: 'Desplegables y barra secundaria' };
// Contraste entre dos colores (1 a 21). Para leer bien hace falta 4,5 o más.
function lum(x) { const [r, g, b] = [1, 3, 5].map((i) => { const v = parseInt(x.slice(i, i + 2), 16) / 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * r + 0.7152 * g + 0.0722 * b; }
export function contraste(a, b) { if (!hex(a) || !hex(b)) return 21; const [x, y] = [lum(a), lum(b)].sort((p, q) => q - p); return (x + 0.05) / (y + 0.05); }
const SERIE = { claro: { fondo: '#E6E9EC', tarjeta: '#FFFFFF', borde: '#CBD2D9', texto: '#24282D', texto2: '#56606B', enlace: '#1E5FA8' },
  oscuro: { fondo: '#1B1E22', tarjeta: '#262A30', borde: '#3A4048', texto: '#ECEEF0', texto2: '#A9B2BB', enlace: '#8EC1FF' } };
export const serie = (modo) => SERIE[modo];
// Reglas CSS de los colores propios de un modo (solo lo que se ha cambiado)
export const colorModo = (modo, c = {}) => ({ ...SERIE[modo], ...Object.fromEntries(Object.keys(COLORES_TEMA).filter((k) => hex(c[k])).map((k) => [k, hex(c[k])])) });
export function varsModo(modo, c = {}) {
  const v = Object.fromEntries(Object.keys(COLORES_TEMA).map((k) => [k, hex(c[k])]));
  const b = colorModo(modo, c), out = {};
  if (v.fondo) Object.assign(out, { '--bg': b.fondo, '--bg-2': mezcla(b.fondo, b.texto, 0.05) });
  if (v.tarjeta) Object.assign(out, { '--card': b.tarjeta, '--card-2': mezcla(b.tarjeta, b.fondo, 0.5) });
  if (v.borde) out['--borde'] = b.borde;
  if (v.texto) out['--txt'] = b.texto;
  if (v.texto2 || v.texto) Object.assign(out, { '--txt-2': b.texto2, '--txt-3': mezcla(b.texto2, b.tarjeta, 0.3) });
  if (v.enlace) out['--enlace'] = b.enlace;
  return out;
}
function cssModo(modo, c = {}) {
  const o = varsModo(modo, c);
  return Object.keys(o).length ? `[data-tema="${modo}"]{${Object.entries(o).map(([k, x]) => `${k}:${x}`).join(';')}}` : '';
}
// Avisos de colores que se leen mal
export function avisosContraste(m = {}) {
  const out = [], r = resolver(m);
  if (contraste(r.cab, tintaSobre(r.cab) === '#ffffff' ? '#ffffff' : '#15171c') < 4.5) out.push('La cabecera queda con poco contraste para el texto.');
  for (const modo of ['claro', 'oscuro']) {
    const b = colorModo(modo, m.colores?.[modo]), t = modo === 'claro' ? 'Modo claro' : 'Modo oscuro';
    const mal = (x, y) => contraste(x, y) < 4.5;
    if (mal(b.texto, b.tarjeta)) out.push(`${t}: el texto se lee mal sobre las tarjetas (${contraste(b.texto, b.tarjeta).toFixed(1).replace('.', ',')}; mínimo 4,5).`);
    if (mal(b.texto, b.fondo)) out.push(`${t}: el texto se lee mal sobre el fondo (${contraste(b.texto, b.fondo).toFixed(1).replace('.', ',')}).`);
    if (contraste(b.texto2, b.tarjeta) < 3) out.push(`${t}: el texto secundario apenas se ve.`);
    if (mal(b.enlace, b.tarjeta)) out.push(`${t}: los enlaces se leen mal sobre las tarjetas.`);
  }
  return out;
}
export const cssColores = (m = {}) => cssModo('claro', m.colores?.claro) + cssModo('oscuro', m.colores?.oscuro);
// Variables CSS de una marca (se aplican a toda la app o solo a una ficha)
export function variables(m) {
  const r = resolver(m);
  return {
    '--asfalto': r.cab, '--asfalto-2': r.cab2, '--cinta': r.acento, '--cinta-borde': mezcla(r.acento, '#000000', 0.15),
    '--tinta': tintaSobre(r.acento),
    // texto en color de acento: oscurecido sobre fondo claro, tal cual sobre fondo oscuro
    '--acento-claro': tintaSobre(r.acento) === '#ffffff' ? r.acento : mezcla(r.acento, '#000000', 0.45),
    '--acento-oscuro': tintaSobre(r.acento) === '#ffffff' ? mezcla(r.acento, '#ffffff', 0.45) : r.acento,
    // texto sobre la cabecera (blanco o casi negro según lo clara que sea)
    '--sobre-cab': tintaSobre(r.cab) === '#ffffff' ? '#ffffff' : '#15171c',
    '--sobre-cab-2': mezcla(tintaSobre(r.cab) === '#ffffff' ? '#ffffff' : '#15171c', r.cab, 0.35),
    // letra y alineación solo si se han elegido (si no, se hereda la de la oficina)
    ...varsTexto({ letra: m?.letra, alinear: m?.alinear })
  };
}
export const estiloInline = (m) => Object.entries(variables(m)).map(([k, v]) => `${k}:${v}`).join(';');

let aplicada = '';
export function aplicarGlobal(m, logo) {
  const clave = JSON.stringify([resolver(m), m?.colores || null, logo || '']);
  if (clave === aplicada) return;
  aplicada = clave;
  const root = document.documentElement;
  ['--letra', '--estirar', '--alinear', '--guiones'].forEach((k) => root.style.removeProperty(k));
  Object.entries(variables(m)).forEach(([k, v]) => root.style.setProperty(k, v));
  root.classList.toggle('titulos-sobrios', resolver(m).titulos === 'sobria');
  let st = document.getElementById('marca-colores');
  if (!st) { st = document.createElement('style'); st.id = 'marca-colores'; document.head.appendChild(st); }
  st.textContent = cssColores(m || {});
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
const valCol = (marca, clave) => { const [a, b] = clave.split('.'); return hex(b ? marca.colores?.[a]?.[b] : marca.colores?.[a]) || ''; };
function filaColor(marca, clave, txt, defecto) {
  const v = valCol(marca, clave);
  return h`<label class="mc-color ${v ? 'propio' : ''}"><input type="color" data-col="${clave}" value="${v || defecto}"><span>${txt}</span>
    <button type="button" class="ico-btn" data-col-reset="${clave}" aria-label="Volver al color de serie" title="Color de serie" ${v ? '' : 'hidden'}>↺</button></label>`;
}
function editorColores(marca) {
  const r = resolver(marca);
  return h`<details class="marca-colores" id="mc-colores" ${marca.colores ? 'open' : ''}><summary>Todos los colores</summary>
    <p class="muted mini">Cambia cualquier color de la app. Lo que no toques sigue con su color de serie (↺ lo devuelve).</p>
    <h4>Cabecera</h4><div class="mc-fila">${Object.entries(COLORES_CAB).map(([k, t]) => filaColor(marca, k, t, k === 'cab' ? r.cab : r.cab2))}</div>
    ${['claro', 'oscuro'].map((modo) => h`<h4>${modo === 'claro' ? 'Modo claro' : 'Modo oscuro'}</h4>
      <div class="mc-fila">${Object.entries(COLORES_TEMA).map(([k, t]) => filaColor(marca, `${modo}.${k}`, t, SERIE[modo][k]))}</div>`)}
    <div class="mc-avisos" aria-live="polite"></div>
    <button type="button" class="btn sm ghost" data-col-todo>Volver todos los colores a los de serie</button></details>`;
}
export function editorMarca({ id, marca = {}, logo = '', portada = null, titulo = 'Imagen y estética', colores = false, texto = colores, imagenes = true }) {
  const r = resolver(marca);
  return h`<fieldset class="editor-marca" id="${id}"><legend>${titulo}</legend>
    ${imagenes ? h`<div class="marca-imgs">
      <div class="marca-img" data-tipo="logo"><span class="etq">Logo</span>
        <div class="marca-prev logo-prev">${imgSrc(logo) ? h`<img alt="Logo" src="${imgSrc(logo)}">` : h`<span class="muted mini">Sin logo</span>`}</div>
        <div class="fila-btn"><label class="btn sm">Subir logo<input type="file" accept="image/*" data-subir="logo" hidden></label>
          <button class="btn sm ghost" type="button" data-quitar-img="logo" ${imgSrc(logo) ? '' : 'hidden'}>Quitar</button></div>
        <p class="medidas">📐 ${MEDIDAS.logo.txt}</p></div>
      ${portada !== null ? h`<div class="marca-img" data-tipo="portada"><span class="etq">Imagen de portada</span>
        <div class="marca-prev portada-prev">${imgSrc(portada) ? h`<img alt="Portada" src="${imgSrc(portada)}">` : h`<span class="muted mini">Sin portada</span>`}</div>
        <div class="fila-btn"><label class="btn sm">Subir portada<input type="file" accept="image/*" data-subir="portada" hidden></label>
          <button class="btn sm ghost" type="button" data-quitar-img="portada" ${imgSrc(portada) ? '' : 'hidden'}>Quitar</button></div>
        <p class="medidas">📐 ${MEDIDAS.portada.txt}</p></div>` : ''}
    </div>` : ''}
    <span class="etq">Estética</span>
    <div class="esteticas" role="radiogroup" aria-label="Estética">${Object.entries(ESTETICAS).map(([k, e]) => h`<button type="button" role="radio" class="estetica ${r.estetica === k ? 'on' : ''}" aria-checked="${r.estetica === k ? 'true' : 'false'}" data-estetica="${k}">
        <span class="muestra" style="background:${e.cab}"><i style="background:${e.acento}"></i></span><span>${e.nombre}</span></button>`)}</div>
    <div class="campos">
      <label class="campo"><span>Color de acento</span><span class="con-btn"><input type="color" data-acento value="${r.acento}"><button class="btn sm ghost" type="button" data-acento-reset>Original</button></span></label>
      <label class="campo"><span>Títulos</span><select data-titulos>${Object.entries(TITULOS).map(([k, t]) => h`<option value="${k}" ${r.titulos === k ? 'selected' : ''}>${t}</option>`)}</select></label>
      ${texto ? h`<label class="campo"><span>Tipo de letra</span><select data-letra>${opcionesLista(LETRAS, r.letra)}</select></label>
      <label class="campo"><span>Alineación del texto</span><select data-alinear>${opcionesLista(ALINEAR, r.alinear)}</select></label>` : ''}
    </div>
    ${colores ? editorColores(marca) : ''}
    <div class="marca-vista" aria-hidden="true"><div class="mv-cab"><span class="mv-logo"></span><strong>Así se verá</strong></div><div class="mv-cuerpo"><span class="mv-btn">Botón principal</span><span class="mv-cinta">Etiqueta</span><p class="mv-texto">La furgoneta sale a las 12:00 desde el local de ensayo. El montaje empieza a las 16:00 y la prueba de sonido, a las 18:30. Puertas a las 21:00.</p></div></div>
    ${imagenes ? h`<p class="muted mini">Las imágenes se reducen en tu dispositivo antes de guardarse (logo hasta 256 px, portada hasta 1200 px).</p>` : ''}
  </fieldset>`;
}

export function activarEditor(raiz, { marca = {}, logo = '', portada = '' } = {}) {
  const v = { marca: { ...resolver(marca), acento: hex(marca.acento) || '' }, logo: imgSrc(logo), portada: imgSrc(portada) };
  if (!marca.acento) v.marca.acento = '';
  const conColores = !!raiz.querySelector('#mc-colores');
  v.marca.colores = JSON.parse(JSON.stringify(marca.colores || {}));
  const limpiarColores = () => {
    const c = v.marca.colores, out = {};
    for (const k of Object.keys(COLORES_CAB)) if (hex(c[k])) out[k] = c[k];
    for (const modo of ['claro', 'oscuro']) { const x = Object.fromEntries(Object.keys(COLORES_TEMA).filter((k) => hex(c[modo]?.[k])).map((k) => [k, c[modo][k]])); if (Object.keys(x).length) out[modo] = x; }
    return out;
  };
  const avisos = () => {
    const box = raiz.querySelector('.mc-avisos'); if (!box) return;
    box.textContent = '';
    for (const t of avisosContraste({ ...v.marca, colores: limpiarColores() })) { const p = document.createElement('p'); p.className = 'aviso mini'; p.textContent = '⚠️ ' + t; box.appendChild(p); }
  };
  const vista = (cambio = true) => {
    if (cambio) raiz.dataset.cambiado = '1';
    const mc = { ...v.marca, colores: limpiarColores() };
    const modo = document.documentElement.dataset.tema === 'oscuro' ? 'oscuro' : 'claro';
    raiz.querySelector('.marca-vista').setAttribute('style', estiloInline(mc) + ';' + Object.entries(varsModo(modo, mc.colores[modo])).map(([k, x]) => `${k}:${x}`).join(';'));
    if (conColores) avisos();
    const ml = raiz.querySelector('.mv-logo');
    ml.innerHTML = ''; if (v.logo) { const i = document.createElement('img'); i.src = v.logo; i.alt = ''; ml.appendChild(i); } else ml.innerHTML = String(SIMBOLO.s ?? SIMBOLO);
    raiz.querySelector('.marca-vista').classList.toggle('titulos-sobrios', v.marca.titulos === 'sobria');
    raiz.querySelectorAll('input[type=color]').forEach((c) => { const t = c.nextElementSibling; if (t?.classList.contains('hex-txt') && document.activeElement !== t) t.value = c.value.toUpperCase(); });
  };
  const pintarImg = (tipo) => {
    const p = raiz.querySelector(`.${tipo}-prev`); if (!p) return;
    p.innerHTML = '';
    if (v[tipo]) { const i = document.createElement('img'); i.src = v[tipo]; i.alt = tipo; p.appendChild(i); }
    else { const s = document.createElement('span'); s.className = 'muted mini'; s.textContent = tipo === 'logo' ? 'Sin logo' : 'Sin portada'; p.appendChild(s); }
    raiz.querySelector(`[data-quitar-img="${tipo}"]`).hidden = !v[tipo];
    vista();
  };
  raiz.addEventListener('click', (e) => {
    const es = e.target.closest('[data-estetica]');
    if (es) {
      v.marca.estetica = es.dataset.estetica; v.marca.acento = '';
      raiz.querySelectorAll('[data-estetica]').forEach((b) => { b.classList.toggle('on', b === es); b.setAttribute('aria-checked', b === es ? 'true' : 'false'); });
      raiz.querySelector('[data-acento]').value = ESTETICAS[v.marca.estetica].acento;
      if (conColores) { ponerColor('cab', ''); ponerColor('cab2', ''); }
      vista(); return;
    }
    const rc = e.target.closest('[data-col-reset]');
    if (rc) { ponerColor(rc.dataset.colReset, ''); return; }
    if (e.target.closest('[data-col-todo]')) { raiz.querySelectorAll('[data-col]').forEach((i) => ponerColor(i.dataset.col, '')); return; }
    if (e.target.closest('[data-acento-reset]')) { v.marca.acento = ''; raiz.querySelector('[data-acento]').value = ESTETICAS[v.marca.estetica].acento; vista(); return; }
    // data-quitar-img (no data-quitar): la página de la oficina usa data-quitar para quitar personas del equipo
    const q = e.target.closest('[data-quitar-img]');
    if (q) { v[q.dataset.quitarImg] = ''; pintarImg(q.dataset.quitarImg); }
  });
  // Un color propio (valor) o de serie ('')
  function ponerColor(clave, valor) {
    const [a, b] = clave.split('.'), c = v.marca.colores;
    if (b) { c[a] = c[a] || {}; if (valor) c[a][b] = valor; else delete c[a][b]; } else if (valor) c[a] = valor; else delete c[a];
    const inp = raiz.querySelector(`[data-col="${clave}"]`), lab = inp?.closest('.mc-color');
    if (inp && !valor) { const r = resolver({ ...v.marca, colores: limpiarColores() }); inp.value = b ? SERIE[a][b] : (a === 'cab' ? ESTETICAS[v.marca.estetica].cab : r.cab2); }
    if (lab) { lab.classList.toggle('propio', !!valor); lab.querySelector('[data-col-reset]').hidden = !valor; }
    const i2 = raiz.querySelector('[data-col="cab2"]');
    if (a === 'cab' && i2 && !hex(c.cab2)) i2.value = resolver({ ...v.marca, colores: limpiarColores() }).cab2;
    vista();
  }
  raiz.querySelectorAll('[data-col]').forEach((inp) => inp.addEventListener('input', () => ponerColor(inp.dataset.col, inp.value)));
  raiz.querySelector('[data-acento]').addEventListener('input', (e) => { v.marca.acento = e.target.value; vista(); });
  raiz.querySelector('[data-titulos]').addEventListener('change', (e) => { v.marca.titulos = e.target.value; vista(); });
  const conTexto = !!raiz.querySelector('[data-letra]');
  raiz.querySelector('[data-letra]')?.addEventListener('change', (e) => { v.marca.letra = letraOk(e.target.value) || 'fira'; vista(); });
  raiz.querySelector('[data-alinear]')?.addEventListener('change', (e) => { v.marca.alinear = alinearOk(e.target.value) || 'izquierda'; vista(); });
  raiz.querySelectorAll('[data-subir]').forEach((inp) => inp.addEventListener('change', async () => {
    const tipo = inp.dataset.subir, f = inp.files[0]; inp.value = '';
    if (!f) return;
    try { v[tipo] = await comprimirImagen(f, tipo, { aviso: (t) => import('./util.js').then((u) => u.toast(t, 'aviso', 6000)) }); pintarImg(tipo); }
    catch (er) { const { toast } = await import('./util.js'); toast(er.message, 'error'); }
  }));
  // Casilla con el código de cada color (#RRGGBB), para poner exactamente los colores de la marca
  raiz.querySelectorAll('input[type=color]').forEach((col) => {
    const t = document.createElement('input');
    t.type = 'text'; t.className = 'hex-txt'; t.maxLength = 7; t.spellcheck = false; t.autocomplete = 'off';
    t.setAttribute('aria-label', 'Código del color'); t.placeholder = '#RRGGBB'; t.value = col.value.toUpperCase();
    col.after(t);
    t.addEventListener('input', () => {
      let s = t.value.trim(); if (s && s[0] !== '#') s = '#' + s;
      if (/^#[0-9a-f]{3}$/i.test(s)) s = '#' + s.slice(1).replace(/./g, (x) => x + x);
      const bien = /^#[0-9a-f]{6}$/i.test(s);
      t.classList.toggle('mal', !bien && t.value.trim() !== ''); t.setAttribute('aria-invalid', bien ? 'false' : 'true');
      if (bien && s.toLowerCase() !== col.value.toLowerCase()) { col.value = s.toLowerCase(); col.dispatchEvent(new Event('input', { bubbles: true })); }
    });
    t.addEventListener('blur', () => { t.value = col.value.toUpperCase(); t.classList.remove('mal'); });
  });
  vista(false);
  return () => ({ marca: { estetica: v.marca.estetica, acento: v.marca.acento || '', titulos: v.marca.titulos, ...(conTexto ? { letra: v.marca.letra, alinear: v.marca.alinear } : {}), ...(conColores ? { colores: limpiarColores() } : marca.colores ? { colores: marca.colores } : {}) }, logo: v.logo, portada: v.portada });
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
