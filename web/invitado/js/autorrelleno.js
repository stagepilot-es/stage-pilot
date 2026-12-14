// Autorrelleno de hojas de ruta a partir de texto pegado (un correo del promotor, una hoja de otra oficina…)
// o de un correo de Gmail. Lee líneas «Etiqueta: valor», reconoce horarios («17:00 Prueba de sonido») y
// las asigna a los campos del formulario con un diccionario de sinónimos + lo APRENDIDO por cada oficina:
// cada vez que alguien corrige una asignación y aplica, la oficina recuerda esa etiqueta para la próxima vez.
import { h, setHTML, $, $$, toast, normaliza } from './util.js';
import { state, editaOf, interno, editaOfS } from './db.js';
import { añadirFilas } from './form.js';
import { extraerFechas, extraerHoras } from './gmail.js';

// Sinónimos → campo del formulario (las claves se comparan normalizadas y por palabras contenidas)
export const SINONIMOS = [
  [['titulo', 'evento', 'nombre del evento', 'concierto', 'bolo', 'show name'], 'titulo'],
  [['fecha', 'dia', 'date', 'fecha del concierto', 'fecha del evento'], 'fecha'],
  [['ciudad', 'localidad', 'poblacion', 'municipio', 'city'], 'ciudad'],
  [['sala', 'recinto', 'lugar', 'venue', 'espacio', 'escenario principal', 'local'], 'venue.nombre'],
  [['direccion', 'direccion del recinto', 'direccion sala', 'address', 'ubicacion'], 'venue.direccion'],
  [['aforo', 'capacidad', 'capacity'], 'venue.aforo'],
  [['contacto sala', 'contacto del recinto', 'contacto recinto', 'responsable sala', 'jefe de sala', 'venue contact'], 'venue.contacto'],
  [['carga', 'descarga', 'carga y descarga', 'carga descarga', 'load in', 'loadin', 'muelle'], 'venue.carga'],
  [['direccion de descarga', 'direccion de carga', 'acceso carga'], 'venue.descarga'],
  [['parking', 'aparcamiento', 'parking furgoneta', 'parking furgo', 'parking banda'], 'venue.parking'],
  [['wifi', 'wi fi', 'red wifi', 'clave wifi'], 'venue.wifi'],
  [['personal de carga', 'personal carga', 'cargadores', 'stage hands', 'stagehands'], 'venue.personalCarga'],
  [['control de accesos', 'taquilla y accesos', 'accesos', 'puerta de artistas'], 'venue.controlAccesos'],
  [['boca', 'boca de escenario', 'ancho escenario', 'ancho'], 'venue.boca'],
  [['fondo', 'fondo escenario', 'profundidad'], 'venue.fondo'],
  [['altura', 'altura escenario', 'altura de escenario'], 'venue.altura'],
  [['clearance', 'altura libre', 'galibo'], 'venue.clearance'],
  [['telon', 'fondo de escenario', 'backdrop'], 'venue.telon'],
  [['corriente', 'potencia electrica', 'acometida', 'power'], 'venue.corriente'],
  [['limite de sonido', 'limite sonoro', 'decibelios', 'db maximo', 'limitador'], 'venue.limiteDb'],
  [['mesa de sonido', 'consola de sonido', 'mesa foh', 'mesa de pa'], 'venue.mesaSonido'],
  [['mesa de luces', 'consola de luces', 'mesa de iluminacion'], 'venue.mesaLuces'],
  [['posicion foh', 'control foh', 'foh'], 'venue.foh'],
  [['efectos', 'humo', 'haze', 'pirotecnia'], 'venue.efectos'],
  [['ficha tecnica', 'tech pack', 'technical rider de la sala'], 'venue.fichaTecnica'],
  [['duracion del set', 'duracion del show', 'set length', 'duracion concierto'], 'show.duracion'],
  [['duchas', 'toallas', 'showers', 'towels'], 'hosp.duchas'],
  [['buyout', 'dietas en metalico'], 'hosp.buyout'],
  [['hospital', 'urgencias'], 'emergencias.hospital'],
  [['comision merch', 'comision de merchandising', 'hall fee', 'porcentaje merch'], 'merchDet.comision'],
  [['promotor', 'promotora', 'organizador', 'organizacion', 'promoter'], 'promotor.nombre'],
  [['telefono promotor', 'tel promotor', 'movil promotor', 'telefono organizacion', 'telefono'], 'promotor.telefono'],
  [['email promotor', 'correo promotor', 'mail promotor', 'email', 'correo', 'e mail'], 'promotor.email'],
  [['hotel', 'alojamiento', 'hospedaje', 'accommodation'], 'hotel.nombre'],
  [['direccion hotel', 'direccion del hotel'], 'hotel.direccion'],
  [['telefono hotel', 'tel hotel'], 'hotel.telefono'],
  [['localizador', 'localizador hotel', 'numero de reserva', 'n de reserva', 'codigo de reserva', 'booking number', 'reserva n'], 'hotel.localizador'],
  [['check in', 'checkin', 'entrada hotel'], 'hotel.checkin'],
  [['check out', 'checkout', 'salida hotel'], 'hotel.checkout'],
  [['nombre de la reserva', 'a nombre de', 'reserva a nombre', 'titular'], 'hotel.reserva'],
  [['precio hotel', 'precio habitacion', 'tarifa'], 'hotel.precio'],
  [['recepcion', 'horario recepcion'], 'hotel.recepcion'],
  [['desayuno', 'breakfast'], 'hotel.desayuno'],
  [['parking hotel', 'parking del hotel'], 'hotel.parking'],
  [['web hotel', 'web del hotel'], 'hotel.web'],
  [['trayecto', 'distancia al recinto', 'distancia hotel'], 'hotel.trayecto'],
  [['anticipada', 'precio anticipada', 'entrada anticipada', 'venta anticipada'], 'entradas.anticipada'],
  [['taquilla', 'precio taquilla', 'entrada taquilla', 'precio en puerta'], 'entradas.taquilla'],
  [['puntos de venta', 'venta de entradas', 'entradas', 'tickets', 'link entradas'], 'entradas.puntosVenta'],
  [['vendidas', 'entradas vendidas', 'reporte de venta', 'venta actual'], 'entradas.vendidas'],
  [['invitaciones', 'invitados', 'guest list', 'lista de invitados'], 'entradas.invitaciones'],
  [['acreditaciones', 'pases', 'pulseras'], 'entradas.acreditaciones'],
  [['camerino', 'camerinos', 'dressing room'], 'hosp.camerino'],
  [['cena', 'dinner'], 'hosp.cena'],
  [['bebida', 'bebidas', 'tickets bebida', 'drinks'], 'hosp.bebida'],
  [['catering', 'dietas', 'comida', 'rider hospitality'], 'catering'],
  [['backline'], 'backline'],
  [['merch', 'merchandising', 'venta merch'], 'merch'],
  [['cache', 'caché', 'fee', 'honorarios', 'garantia'], 'fz.cache'],
  [['condiciones', 'acuerdo', 'deal'], 'fz.condiciones'],
  [['notas', 'observaciones', 'comentarios', 'otros'], 'notas']
];
// Etiquetas que son claramente horas del día → van al horario
const PALABRAS_HORARIO = ['montaje', 'prueba', 'soundcheck', 'puertas', 'apertura', 'show', 'concierto', 'actuacion', 'curfew', 'cierre', 'desmontaje', 'cena', 'citacion', 'llegada', 'salida', 'telonero', 'teloneros', 'line check', 'linecheck', 'cambio', 'fin', 'inicio', 'comida', 'hotel', 'carga', 'descarga', 'doors', 'get in', 'load in'];

const clave = (s) => normaliza(s).replace(/[^a-z0-9ñ ]+/g, ' ').replace(/\s+/g, ' ').trim();
const HORA = /\b([01]?\d|2[0-3])[:.h]([0-5]\d)\b/;

// Campos disponibles en el formulario (se leen del propio formulario: siempre al día)
export function camposDe(form) {
  const out = [];
  $$('[name]', form).forEach((el) => {
    if (el.closest('.lista') || el.type === 'hidden' || el.type === 'checkbox' || ['grupoId', 'riderId'].includes(el.name)) return;
    const etiqueta = el.closest('.campo')?.querySelector('span')?.textContent?.replace('*', '').trim() || el.name;
    const grupo = el.closest('fieldset')?.querySelector('legend')?.textContent?.replace(/^[^\wÁ-ú]+/, '').split('—')[0].trim() || '';
    out.push({ name: el.name, etiqueta, grupo });
  });
  return out;
}

// Convierte el valor al formato del campo (fecha → ISO, hora, número, opción de un select)
export function adaptar(el, valor) {
  const v = String(valor || '').trim();
  if (!el) return v;
  if (el.type === 'date') return extraerFechas(v)[0] || '';
  if (el.type === 'time') return extraerHoras(v)[0] || '';
  if (el.type === 'number') { const m = v.replace(/\.(?=\d{3}\b)/g, '').replace(',', '.').match(/-?\d+(\.\d+)?/); return m ? m[0] : ''; }
  if (el.tagName === 'SELECT') {
    const k = clave(v);
    const op = [...el.options].find((o) => o.value && (clave(o.textContent) === k || clave(o.value) === k))
      || [...el.options].find((o) => o.value && (k.includes(clave(o.textContent)) || clave(o.textContent).includes(k)));
    return op ? op.value : '';
  }
  return v;
}

function porSinonimo(k) {
  let mejor = null, largo = 0;
  for (const [lista, campo] of SINONIMOS) for (const s of lista) {
    const c = clave(s);
    if ((k === c || (` ${k} `).includes(` ${c} `)) && c.length > largo) { mejor = campo; largo = c.length; }
  }
  return mejor;
}

// Analiza el texto. Devuelve filas { etiqueta, valor, campo, origen } — campo '' = ignorar, '@horario' = fila de horario
export function analizarTexto(texto, aprendido = {}) {
  const filas = [];
  const lineas = String(texto || '').replace(/\r/g, '').split('\n').map((l) => l.replace(/^[\s•·*\->]+/, '').trim()).filter(Boolean);
  for (let i = 0; i < lineas.length; i++) {
    const l = lineas[i];
    let m = l.match(/^([^:=\t]{2,48}?)\s*(?::|=|\t+|\s[–—-]\s)\s*(.+)$/);
    // «Etiqueta:» y el valor en la línea siguiente
    if (!m && /^[^:]{2,48}:$/.test(l) && l.split(' ').length <= 5 && lineas[i + 1] && !/^[^:=\t]{2,48}?\s*(?::|=|\t)/.test(lineas[i + 1])) { m = [l, l.slice(0, -1), lineas[i + 1]]; i++; }
    if (m) {
      const etiqueta = m[1].trim(), valor = m[2].trim(); const k = clave(etiqueta);
      if (!k || !valor) continue;
      if (aprendido[k] !== undefined) { filas.push({ etiqueta, valor, campo: aprendido[k], origen: 'aprendido' }); continue; }
      const esHora = HORA.test(valor) && valor.replace(HORA, '').replace(/[\s\-–—a]/g, '').length <= 6;
      if (esHora && PALABRAS_HORARIO.some((p) => ` ${k} `.includes(` ${p} `)) && !/check|recepcion/.test(k)) { filas.push({ etiqueta, valor, campo: '@horario', origen: 'horario' }); continue; }
      const c = porSinonimo(k);
      filas.push({ etiqueta, valor, campo: c || '', origen: c ? 'diccionario' : '' });
      continue;
    }
    // «17:00 Prueba de sonido» o «Prueba de sonido 17:00 - 18:00»
    const hm = l.match(/^(?:([01]?\d|2[0-3])[:.h]([0-5]\d))\s*(?:[-–—a]\s*(?:([01]?\d|2[0-3])[:.h]([0-5]\d)))?\s+(.{3,60})$/)
      || l.match(/^(.{3,60}?)\s+([01]?\d|2[0-3])[:.h]([0-5]\d)(?:\s*[-–—a]\s*([01]?\d|2[0-3])[:.h]([0-5]\d))?$/);
    if (hm) {
      const delante = /^\d/.test(l);
      const etiqueta = delante ? hm[5] : hm[1];
      const valor = delante ? l.slice(0, l.length - hm[5].length).trim() : l.slice(hm[1].length).trim();
      const k = clave(etiqueta);
      filas.push({ etiqueta, valor, campo: aprendido[k] ?? '@horario', origen: aprendido[k] !== undefined ? 'aprendido' : 'horario' });
    }
  }
  return filas;
}

// ---------- Lo aprendido por cada oficina ----------
const refAjustes = (oid) => interno.F.doc(interno.db, 'oficinas', oid, 'ajustes', 'autorrelleno');
const cache = {};
export async function leerAjustes(oid) {
  if (!oid) return {};
  if (cache[oid]) return cache[oid];
  try { const s = await interno.F.getDoc(refAjustes(oid)); cache[oid] = s.exists() ? s.data() : {}; }
  catch { cache[oid] = {}; }
  return cache[oid];
}
export async function guardarAjustes(oid, parcial) {
  const { updatedAt, updatedBy, ...actual } = await leerAjustes(oid);
  const datos = { ...actual, ...parcial };
  await interno.escribir(interno.F.setDoc(refAjustes(oid), { ...datos, ...interno.firma() }));
  cache[oid] = datos;
}
async function aprender(oid, nuevas) {
  if (!oid || !Object.keys(nuevas).length) return;
  const local = JSON.parse(localStorage.getItem('mt.aprendido.' + oid) || '{}');
  Object.assign(local, nuevas); localStorage.setItem('mt.aprendido.' + oid, JSON.stringify(local));
  if (!editaOfS(oid, 'hojas')) return; // los miembros de banda aprenden solo en su dispositivo
  const aj = await leerAjustes(oid);
  const mapa = { ...(aj.mapa || {}), ...nuevas };
  const claves = Object.keys(mapa); if (claves.length > 400) claves.slice(0, claves.length - 400).forEach((k) => delete mapa[k]);
  try { await guardarAjustes(oid, { mapa }); } catch (e) { console.warn('No se pudo guardar lo aprendido', e); }
}
async function mapaDe(oid) {
  const aj = await leerAjustes(oid);
  return { ...(aj.mapa || {}), ...JSON.parse(localStorage.getItem('mt.aprendido.' + oid) || '{}') };
}

// ---------- Panel en el formulario de la hoja de ruta ----------
export function panelHTML() {
  return h`<details class="caja autorrelleno" id="autorrelleno">
    <summary><strong>✨ Pegar texto o correo y autorrellenar</strong> <small class="muted">aprende de cada oficina</small></summary>
    <p class="muted mini">Pega el correo del promotor, la hoja de otra oficina o cualquier texto con líneas tipo «Hotel: …», «Prueba de sonido: 17:00». Revisa a qué campo va cada dato y pulsa «Aplicar». Si corriges un campo, la próxima vez lo hará solo.</p>
    <textarea id="ar-texto" rows="7" placeholder="Hotel: NH Ciudad de Oviedo&#10;Check-in: 14:00&#10;Prueba de sonido: 17:30 - 18:15&#10;Puertas: 21:00&#10;Contacto sala: Elías 600 000 000"></textarea>
    <div class="fila-btn"><button type="button" class="btn primary sm" id="ar-analizar">Analizar texto</button><button type="button" class="btn ghost sm" id="ar-limpiar">Vaciar</button></div>
    <div id="ar-res"></div>
  </details>`;
}

export function activarPanel(form, { oficina, texto } = {}) {
  const box = $('#autorrelleno'); if (!box) return;
  let filas = [];
  const oid = () => oficina?.() || '';
  const campos = camposDe(form);
  const opciones = (sel) => h`<option value="">— No usar —</option><option value="@horario" ${sel === '@horario' ? 'selected' : ''}>Horario del día (nueva fila)</option>
    <option value="@contacto" ${sel === '@contacto' ? 'selected' : ''}>Contactos del día (nueva fila)</option><option value="@notas" ${sel === '@notas' ? 'selected' : ''}>Añadir a notas</option>
    ${[...new Set(campos.map((c) => c.grupo))].map((g) => h`<optgroup label="${g}">${campos.filter((c) => c.grupo === g).map((c) => h`<option value="${c.name}" ${sel === c.name ? 'selected' : ''}>${c.etiqueta}</option>`)}</optgroup>`)}`;
  const pintar = () => {
    if (!filas.length) { setHTML($('#ar-res'), h`<p class="muted">No he encontrado datos con formato «Etiqueta: valor» ni horarios. Prueba a pegar el texto con una línea por dato.</p>`); return; }
    const n = filas.filter((f) => f.campo).length;
    setHTML($('#ar-res'), h`<p class="mini"><strong>${filas.length}</strong> datos encontrados, <strong>${n}</strong> con campo asignado.</p>
      <div class="tabla-scroll"><table class="tabla ar-tabla"><thead><tr><th></th><th>En el texto</th><th>Valor</th><th>Va a</th></tr></thead><tbody>
      ${filas.map((f, i) => h`<tr class="${f.campo ? '' : 'apagada'}"><td><input type="checkbox" data-ar-ok="${i}" ${f.campo ? 'checked' : ''} aria-label="Usar ${f.etiqueta}"></td>
        <td>${f.etiqueta}${f.origen === 'aprendido' ? h` <span class="badge mini" title="Lo aprendió tu oficina">aprendido</span>` : ''}</td>
        <td><input data-ar-val="${i}" value="${f.valor}" aria-label="Valor de ${f.etiqueta}"></td>
        <td><select data-ar-campo="${i}" aria-label="Campo para ${f.etiqueta}">${opciones(f.campo)}</select></td></tr>`)}
      </tbody></table></div>
      <div class="fila-btn"><button type="button" class="btn primary" id="ar-aplicar">Aplicar ${n} datos al formulario</button>
        <label class="chk mini"><input type="checkbox" id="ar-pisar"> Sobrescribir campos que ya tienen algo</label></div>`);
  };
  const analizar = async () => {
    const t = $('#ar-texto').value;
    if (!t.trim()) return toast('Pega primero el texto', 'error');
    filas = analizarTexto(t, await mapaDe(oid())).map((f) => ({ ...f, inicial: f.campo, ok: !!f.campo }));
    pintar();
  };
  box.addEventListener('click', async (e) => {
    if (e.target.closest('#ar-analizar')) analizar();
    if (e.target.closest('#ar-limpiar')) { $('#ar-texto').value = ''; filas = []; setHTML($('#ar-res'), ''); }
    if (e.target.closest('#ar-aplicar')) {
      const pisar = $('#ar-pisar').checked;
      let hechos = 0; const nuevas = {}; const notas = [];
      const horario = [], contactos = [];
      filas.forEach((f) => {
        const k = clave(f.etiqueta);
        if (f.campo !== f.inicial || f.origen === 'diccionario') nuevas[k] = f.campo; // aprende las correcciones (y confirma el diccionario)
        if (!f.ok || !f.campo) return;
        if (f.campo === '@horario') {
          const hs = extraerHoras(f.valor + ' ' + f.etiqueta);
          horario.push({ hora: hs[0] || '', fin: hs[1] || '', actividad: f.etiqueta }); hechos++; return;
        }
        if (f.campo === '@contacto') {
          const tel = (f.valor.match(/(\+?\d[\d\s]{7,}\d)/) || [])[1] || '';
          const mail = (f.valor.match(/[\w.+-]+@[\w-]+\.[\w.]+/) || [])[0] || '';
          contactos.push({ nombre: f.valor.replace(tel, '').replace(mail, '').replace(/[,;·]+\s*$/, '').trim() || f.etiqueta, funcion: f.etiqueta, telefono: tel.trim(), email: mail }); hechos++; return;
        }
        if (f.campo === '@notas') { notas.push(`${f.etiqueta}: ${f.valor}`); hechos++; return; }
        const el = form.elements[f.campo]; if (!el) return;
        const v = adaptar(el, f.valor); if (!v) return;
        if (el.value && !pisar && el.tagName !== 'SELECT') { if (el.tagName === 'TEXTAREA' && !el.value.includes(v)) el.value += '\n' + v; else return; }
        else el.value = v;
        el.dispatchEvent(new Event('input', { bubbles: true })); el.dispatchEvent(new Event('change', { bubbles: true }));
        el.closest('.campo')?.classList.add('autorrellenado'); hechos++;
      });
      if (horario.length) añadirFilas(form, 'horario', horario);
      if (contactos.length) añadirFilas(form, 'contactos', contactos);
      if (notas.length && form.elements.notas) form.elements.notas.value = [form.elements.notas.value, notas.join('\n')].filter(Boolean).join('\n');
      await aprender(oid(), nuevas);
      toast(`${hechos} datos aplicados. Revisa y guarda la hoja.`);
      box.open = false;
    }
  });
  box.addEventListener('change', (e) => {
    const t = e.target;
    if (t.dataset.arOk) filas[+t.dataset.arOk].ok = t.checked;
    if (t.dataset.arVal) filas[+t.dataset.arVal].valor = t.value;
    if (t.dataset.arCampo) { const f = filas[+t.dataset.arCampo]; f.campo = t.value; f.ok = !!t.value; pintar(); }
  });
  if (texto) { box.open = true; $('#ar-texto').value = texto; analizar(); }
}
