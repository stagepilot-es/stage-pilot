// Preproducción de un evento (solo la oficina): todo lo que hay que cerrar ANTES de la hoja de ruta,
// por fases, con responsable, fecha límite y notas. Sustituye y amplía el antiguo «advance»
// (mismos datos: privado/produccion; las tareas antiguas aparecen en «General»).
import { h, setHTML, toast, debounce, todayISO, fmtFecha } from '../util.js';
import { state, leerProduccion, guardarProduccion } from '../db.js';

export const FASES = {
  contratacion: 'Contratación',
  tecnica: 'Técnica',
  logistica: 'Logística y viaje',
  hospitality: 'Hospitality',
  promocion: 'Promoción y venta',
  cierre: 'Día del show y cierre',
  general: 'General'
};
export const PLANTILLA_PRE = [
  ['contratacion', 'Oferta enviada y aceptada'], ['contratacion', 'Contrato firmado'], ['contratacion', 'Condiciones económicas cerradas (caché, % taquilla)'],
  ['contratacion', 'Anticipo o factura emitida'], ['contratacion', 'Permisos y seguro (si hace falta)'],
  ['tecnica', 'Rider técnico enviado'], ['tecnica', 'Input list y stage plot enviados'], ['tecnica', 'Rider aceptado por la sala / proveedor'],
  ['tecnica', 'Técnicos y mesas confirmados (P.A., monitores, luces)'], ['tecnica', 'Backline confirmado: qué pone cada banda'],
  ['tecnica', 'Medidas de escenario, tarimas y corriente'], ['tecnica', 'Frecuencias inalámbricas / IEM comprobadas'],
  ['logistica', 'Horarios cerrados (citación, prueba, puertas, show, curfew)'], ['logistica', 'Dirección de carga, acceso y parking'],
  ['logistica', 'Personal de carga y descarga'], ['logistica', 'Vehículo y conductor asignados'], ['logistica', 'Viaje reservado'],
  ['logistica', 'Hotel reservado y rooming list enviada'],
  ['hospitality', 'Rider de hospitality enviado'], ['hospitality', 'Camerino confirmado'], ['hospitality', 'Catering, cena y dietas confirmados'],
  ['hospitality', 'Invitaciones y acreditaciones'],
  ['promocion', 'Evento publicado y venta abierta'], ['promocion', 'Cartel y redes sociales'], ['promocion', 'Último reporte de venta recibido'],
  ['promocion', 'Merchandising: espacio, luz y condiciones'],
  ['cierre', 'Hoja de ruta enviada a la banda'], ['cierre', 'Contacto de liquidación y forma de pago'], ['cierre', 'Liquidación cobrada']
];

export function resumen(items = []) {
  const hechos = items.filter((i) => i.hecho).length;
  const hoy = todayISO();
  const vencidas = items.filter((i) => !i.hecho && i.fecha && i.fecha < hoy).length;
  return { hechos, total: items.length, vencidas };
}

export async function pintarPreproduccion(box, ev) {
  const prod = await leerProduccion(ev);
  let items = (prod?.items || []).map((i) => ({ fase: 'general', responsable: '', fecha: '', notas: '', ...i }));
  const equipo = (state.staff[ev.oficinaId] || []).map((s) => s.nombre || s.id);
  const hoy = todayISO();
  const guardarYa = async () => { try { await guardarProduccion(ev, items); } catch (e) { toast(e.message, 'error'); } };
  const guardar = debounce(guardarYa, 600);

  const pintar = () => {
    const r = resumen(items);
    const fases = Object.keys(FASES).filter((f) => items.some((i) => i.fase === f));
    const faltan = PLANTILLA_PRE.filter(([, t]) => !items.some((i) => i.texto === t)).length;
    setHTML(box, h`
      <div class="pre-cab">
        <div><h2>Preproducción</h2><p class="muted mini">Solo la oficina. Lo que hay que cerrar antes de mandar la hoja de ruta a la banda.</p></div>
        ${items.length ? h`<div class="pre-total"><strong>${r.hechos}/${r.total}</strong><span>${r.total ? Math.round(r.hechos / r.total * 100) : 0} %</span>${r.vencidas ? h`<em>${r.vencidas} vencida${r.vencidas > 1 ? 's' : ''}</em>` : ''}</div>` : ''}
      </div>
      ${items.length ? h`<div class="barra-progreso"><span style="width:${r.total ? Math.round(r.hechos / r.total * 100) : 0}%"></span></div>` : h`
        <div class="vacio"><p>Aún no hay tareas de preproducción para esta fecha.</p>
          <button class="btn primary" type="button" id="pre-plantilla">Crear checklist completo (${PLANTILLA_PRE.length} tareas)</button></div>`}
      ${items.length ? h`<datalist id="pre-equipo">${equipo.map((n) => h`<option value="${n}">`)}</datalist>
        ${fases.map((f) => {
          const its = items.map((it, i) => ({ it, i })).filter((x) => x.it.fase === f);
          const hechas = its.filter((x) => x.it.hecho).length;
          return h`<section class="pre-fase" data-fase="${f}">
            <h3>${FASES[f]} <small class="muted">${hechas}/${its.length}</small></h3>
            <ul class="pre-lista">${its.map(({ it, i }) => h`<li class="${it.hecho ? 'hecho' : ''} ${!it.hecho && it.fecha && it.fecha < hoy ? 'vencida' : ''}">
              <label class="chk"><input type="checkbox" data-i="${i}" data-c="hecho" ${it.hecho ? 'checked' : ''}> <span>${it.texto}</span></label>
              <div class="pre-meta">
                <input list="pre-equipo" data-i="${i}" data-c="responsable" value="${it.responsable}" placeholder="Responsable" aria-label="Responsable de ${it.texto}">
                <input type="date" data-i="${i}" data-c="fecha" value="${it.fecha}" aria-label="Fecha límite de ${it.texto}">
                <input data-i="${i}" data-c="notas" value="${it.notas}" placeholder="Notas" aria-label="Notas de ${it.texto}" class="pre-notas">
                <button type="button" class="ico-btn danger" data-quitar="${i}" aria-label="Quitar ${it.texto}">✕</button>
              </div></li>`)}</ul>
            <form class="con-btn pre-nueva" data-fase="${f}"><input name="t" placeholder="Añadir tarea a ${FASES[f].toLowerCase()}…" autocomplete="off"><button class="btn sm" type="submit">Añadir</button></form>
          </section>`;
        })}
        <form class="con-btn pre-nueva" id="pre-otra"><select name="fase" aria-label="Fase">${Object.entries(FASES).map(([k, n]) => h`<option value="${k}">${n}</option>`)}</select>
          <input name="t" placeholder="Nueva tarea…" autocomplete="off"><button class="btn sm" type="submit">Añadir</button></form>
        ${faltan && items.length < PLANTILLA_PRE.length ? h`<p><button class="btn sm" type="button" id="pre-completar">Añadir las ${faltan} tareas que faltan de la plantilla</button></p>` : ''}
        ${r.vencidas ? h`<p class="mini txt-error">Hay tareas sin hacer con la fecha límite pasada.</p>` : ''}` : ''}`);
  };
  pintar();
  box.onclick = (e) => {
    if (e.target.closest('#pre-plantilla')) { items = PLANTILLA_PRE.map(([fase, texto]) => ({ fase, texto, hecho: false, responsable: '', fecha: '', notas: '' })); pintar(); guardarYa(); return; }
    if (e.target.closest('#pre-completar')) { PLANTILLA_PRE.filter(([, t]) => !items.some((i) => i.texto === t)).forEach(([fase, texto]) => items.push({ fase, texto, hecho: false, responsable: '', fecha: '', notas: '' })); pintar(); guardarYa(); return; }
    const q = e.target.closest('[data-quitar]'); if (q) { items.splice(+q.dataset.quitar, 1); pintar(); guardarYa(); }
  };
  box.onchange = (e) => {
    const c = e.target.closest('[data-i][data-c]'); if (!c) return;
    const it = items[+c.dataset.i]; if (!it) return;
    it[c.dataset.c] = c.type === 'checkbox' ? c.checked : c.value.trim().slice(0, 300);
    if (c.dataset.c === 'hecho' || c.dataset.c === 'fecha') { pintar(); guardarYa(); } else guardar();
  };
  box.onsubmit = (e) => {
    e.preventDefault();
    const f = e.target.closest('form'); const t = f.elements.t.value.trim(); if (!t) return;
    items.push({ fase: f.dataset.fase || (FASES[f.elements.fase?.value] ? f.elements.fase.value : 'general'), texto: t.slice(0, 200), hecho: false, responsable: '', fecha: '', notas: '' }); pintar(); guardarYa();
  };
  return items;
}

// Fecha corta para avisos
export const fechaCorta = (d) => (d ? fmtFecha(d, { day: 'numeric', month: 'short' }) : '');
