// Enviar un correo por Gmail desde la app, enseñándolo antes para cambiar lo que haga falta.
// Lo usan las invitaciones y la tour party. Sale desde el correo de la oficina si está puesto en
// «Formulario del promotor → Desde qué correo se envía».
import { state, tokenGmail, leerPlantillaForm } from './db.js';
import { h, modal, toast } from './util.js';
import { enviarCorreo, urlRedactarGmail, correosValidos } from './gmail.js';

async function conGmail(fn, cuenta = '') {
  try { return await fn(await tokenGmail(false, cuenta, true)); }
  catch (e) { if (e.caducado) return fn(await tokenGmail(true, cuenta, true)); throw e; }
}
// Correo de la oficina desde el que se envía (si no hay, la cuenta de quien está dentro)
export async function remitenteOficina(oid) {
  try { return (await leerPlantillaForm(oid))?.remitente || ''; } catch { return ''; }
}
const kb = (n) => (n > 1048576 ? (n / 1048576).toFixed(1) + ' MB' : Math.max(1, Math.round(n / 1024)) + ' KB');

// Devuelve { para, threadId } si se envió; null si se canceló
export async function revisarYEnviar({ titulo, para = '', asunto = '', texto = '', desde = '', adjuntos = [], aviso = '', varios = false }) {
  const elegido = await modal({ titulo, cuerpo: h`<div class="form pf-correo">
      <p class="muted mini">Desde: <strong>${desde || state.email}</strong></p>
      <label class="campo full"><span>${varios ? 'Para (varios correos separados por comas)' : 'Para'}</span><input type="${varios ? 'text' : 'email'}" id="mc-para" value="${para}" autocomplete="off" inputmode="email"></label>
      <label class="campo full"><span>Asunto</span><input id="mc-asunto" value="${asunto}" maxlength="200"></label>
      <label class="campo full"><span>Mensaje</span><textarea id="mc-texto" rows="11">${texto}</textarea></label>
      ${adjuntos.length ? h`<p class="mini">📎 ${adjuntos.map((a) => `${a.nombre} (${kb(a.bytes.length)})`).join(' · ')}</p>` : ''}
      ${aviso ? h`<p class="muted mini">${aviso}</p>` : ''}</div>`,
  botones: [{ txt: 'Cancelar', val: null }, { txt: 'Enviar por Gmail', val: (w) => ({ para: w.querySelector('#mc-para').value.trim(), asunto: w.querySelector('#mc-asunto').value.trim().slice(0, 200), texto: w.querySelector('#mc-texto').value.slice(0, 20000) }) }] });
  if (!elegido) return null;
  if (!correosValidos(elegido.para) || (!varios && /[,;\s]/.test(elegido.para))) { toast('Escribe un correo válido', 'error'); return null; }
  try {
    const res = await conGmail((t) => enviarCorreo(t, { ...elegido, adjuntos }), desde);
    return { para: elegido.para, threadId: res.threadId || '' };
  } catch (e) {
    if (adjuntos.length) throw e;
    // Sin permiso de envío: se abre Gmail con todo escrito
    toast((e.message || 'No se pudo enviar') + '. Se abre Gmail con el correo escrito.', 'aviso', 7000);
    window.open(urlRedactarGmail(elegido), '_blank', 'noopener');
    return { para: elegido.para, threadId: '', manual: true };
  }
}
