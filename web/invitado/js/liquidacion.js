// Liquidación de un bolo (sin DOM, se puede probar fuera del navegador)
const n = (v) => Number(v) || 0;
export function liquidar(fz = {}) {
  const cache = n(fz.cache);
  const taquillaBruta = n(fz.entradas) * n(fz.precio);
  const taquilla = taquillaBruta * (n(fz.porcentaje) / 100);
  const merch = n(fz.merch);
  const gastos = (fz.gastos || []).reduce((s, g) => s + n(g.importe), 0);
  const ingresos = cache + taquilla + merch;
  return { cache, taquillaBruta, taquilla, merch, gastos, ingresos, resultado: ingresos - gastos };
}
// Totales de varias liquidaciones
export function sumar(lista) {
  return lista.reduce((t, l) => { Object.keys(l).forEach((k) => { if (typeof l[k] === 'number') t[k] = (t[k] || 0) + l[k]; }); return t; }, {});
}
