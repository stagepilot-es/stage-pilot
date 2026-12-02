// Tema claro u oscuro para páginas sueltas (privacidad): el mismo que eligió la persona en la app, o el del sistema.
(function () {
  try {
    var t = JSON.parse(localStorage.getItem('mt.tema') || '"auto"');
    var osc = t === 'oscuro' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-tema', osc ? 'oscuro' : 'claro');
  } catch (e) { document.documentElement.setAttribute('data-tema', 'claro'); }
})();
