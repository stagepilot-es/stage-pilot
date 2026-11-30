// Tema claro / oscuro / automático
import { $, store } from './util.js';
export function aplicarTema(t = store.get('tema', 'auto')) {
  const oscuro = t === 'oscuro' || (t === 'auto' && matchMedia('(prefers-color-scheme: dark)').matches);
  document.documentElement.dataset.tema = oscuro ? 'oscuro' : 'claro';
  $('meta[name=theme-color]')?.setAttribute('content', oscuro ? '#0f1115' : '#f4f2ee');
}
