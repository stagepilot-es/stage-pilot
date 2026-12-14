// Resumen económico: liquidación de todos los bolos de una banda (o de la oficina) entre dos fechas
import { h, setHTML, $, toast, fmtEuro, fmtFecha, todayISO, compartirArchivo, normaliza, store } from '../util.js';
import { ico } from '../iconos.js';
import { state, editaOf, enVistaLector, gruposVisibles, eventosVisibles, leerFinanzas, oficinaActiva, veFinanzas } from '../db.js';
import { liquidar, sumar } from '../liquidacion.js';

const f0 = store.get('filtrosFin', null);
const filtros = f0 || { grupo: '', desde: todayISO().slice(0, 4) + '-01-01', hasta: todayISO().slice(0, 4) + '-12-31' };
let filas = null;

export function vista(_, __, main) {
  if (enVistaLector() || !oficinaActiva() || !veFinanzas()) {
    setHTML(main, h`<div class="pagina"><h1 class="titulo">Resumen económico</h1><div class="vacio">Disponible para la oficina (responsable o editor) y el administrador. Elige una oficina arriba.</div></div>`);
    return;
  }
  const grupos = gruposVisibles();
  setHTML(main, h`<div class="pagina">
    <h1 class="titulo">Resumen económico</h1>
    <section class="caja"><div class="campos">
      <label class="campo"><span>Banda</span><select id="r-grupo"><option value="">Todas las bandas de ${oficinaActiva().nombre}</option>${grupos.map((g) => h`<option value="${g.id}" ${filtros.grupo === g.id ? 'selected' : ''}>${g.nombre}</option>`)}</select></label>
      <label class="campo"><span>Desde</span><input id="r-desde" type="date" value="${filtros.desde}"></label>
      <label class="campo"><span>Hasta</span><input id="r-hasta" type="date" value="${filtros.hasta}"></label>
    </div><button class="btn primary" type="button" id="r-calcular">${ico('buscar')} Calcular</button>
    <p class="muted mini">Suma caché, taquilla (entradas × precio × % de la banda) y merchandising, y resta los gastos de cada bolo. Los bolos cancelados no cuentan.</p></section>
    <div id="r-res"></div>
  </div>`);
  const leerFiltros = () => { filtros.grupo = $('#r-grupo').value; filtros.desde = $('#r-desde').value; filtros.hasta = $('#r-hasta').value; store.set('filtrosFin', filtros); };
  $('#r-calcular').onclick = async () => {
    leerFiltros();
    const evs = eventosVisibles().filter((e) => e.estado !== 'cancelado' && (!filtros.grupo || e.grupoId === filtros.grupo) && e.fecha >= filtros.desde && e.fecha <= filtros.hasta && editaOf(e.oficinaId));
    setHTML($('#r-res'), h`<div class="vacio">Calculando ${evs.length} bolo(s)…</div>`);
    const res = [];
    for (const e of evs) res.push({ e, L: liquidar((await leerFinanzas(e)) || {}) });
    filas = res;
    pintar();
  };
  if (filas) pintar();
}

function pintar() {
  const box = $('#r-res'); if (!box) return;
  if (!filas.length) { setHTML(box, h`<div class="vacio">No hay bolos en ese periodo.</div>`); return; }
  const T = sumar(filas.map((f) => f.L));
  const porBanda = {};
  filas.forEach((f) => { (porBanda[f.e.grupoId] ||= []).push(f.L); });
  setHTML(box, h`<section class="caja">
    <div class="kpis">
      <div class="kpi"><span>Bolos</span><strong>${filas.length}</strong></div>
      <div class="kpi"><span>Ingresos</span><strong>${fmtEuro(T.ingresos)}</strong></div>
      <div class="kpi"><span>Gastos</span><strong>${fmtEuro(T.gastos)}</strong></div>
      <div class="kpi"><span>Resultado</span><strong class="${T.resultado < 0 ? 'neg' : 'pos'}">${fmtEuro(T.resultado)}</strong></div>
    </div>
    ${Object.keys(porBanda).length > 1 ? h`<h2>Por banda</h2><div class="barras">${Object.entries(porBanda).map(([gid, ls]) => {
      const t = sumar(ls); const max = Math.max(...Object.values(porBanda).map((x) => Math.abs(sumar(x).ingresos)), 1);
      return h`<div class="barra-fila"><span>${state.grupos[gid]?.nombre || ''}</span><div class="barra"><i style="width:${Math.round(Math.abs(t.ingresos) / max * 100)}%;--gc:${state.grupos[gid]?.color || 'var(--acento)'}"></i></div><strong class="num">${fmtEuro(t.resultado)}</strong></div>`;
    })}</div>` : ''}
    <div class="tabla-scroll"><table class="tabla resumen"><thead><tr><th>Fecha</th><th>Banda</th><th>Bolo</th><th class="num">Ingresos</th><th class="num">Gastos</th><th class="num">Resultado</th></tr></thead>
      <tbody>${filas.map(({ e, L }) => h`<tr><td>${fmtFecha(e.fecha, { day: 'numeric', month: 'short', year: '2-digit' })}</td><td>${state.grupos[e.grupoId]?.nombre || ''}</td><td><a href="#/evento/${e.id}">${e.titulo}</a></td>
        <td class="num">${fmtEuro(L.ingresos)}</td><td class="num">${fmtEuro(L.gastos)}</td><td class="num ${L.resultado < 0 ? 'neg' : ''}">${fmtEuro(L.resultado)}</td></tr>`)}</tbody>
      <tfoot><tr><th colspan="3">Total</th><th class="num">${fmtEuro(T.ingresos)}</th><th class="num">${fmtEuro(T.gastos)}</th><th class="num">${fmtEuro(T.resultado)}</th></tr></tfoot></table></div>
    <div class="fila-btn"><button class="btn sm" type="button" id="r-csv">${ico('compartir')} Exportar CSV</button></div>
  </section>`);
  $('#r-csv').onclick = () => {
    const esc = (v) => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
    const num = (x) => (Math.round(x * 100) / 100).toString().replace('.', ',');
    const lineas = [['Fecha', 'Banda', 'Bolo', 'Ciudad', 'Caché', 'Taquilla', 'Merch', 'Ingresos', 'Gastos', 'Resultado'],
      ...filas.map(({ e, L }) => [e.fecha, state.grupos[e.grupoId]?.nombre || '', e.titulo, e.ciudad || '', num(L.cache), num(L.taquilla), num(L.merch), num(L.ingresos), num(L.gastos), num(L.resultado)])];
    compartirArchivo(`resumen-${normaliza(oficinaActiva()?.nombre || 'oficina').replace(/[^a-z0-9]+/g, '-')}-${filtros.desde}-${filtros.hasta}.csv`, '﻿' + lineas.map((l) => l.map(esc).join(';')).join('\r\n'), 'text/csv');
    toast('CSV listo (se abre en Excel)');
  };
}
