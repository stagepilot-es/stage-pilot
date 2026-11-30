// Script clásico (no módulo) que se ejecuta antes que nada:
// aplica el tema sin parpadeo, guarda el aviso de instalación y avisa si la app no carga.
(function () {
  try {
    var t = JSON.parse(localStorage.getItem('mt.tema') || '"auto"');
    var osc = t === 'oscuro' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-tema', osc ? 'oscuro' : 'claro');
  } catch (e) { document.documentElement.setAttribute('data-tema', 'oscuro'); }

  // Bloqueo biométrico: si toca bloquear, se oculta la app ANTES de pintar nada (sin destellos de datos)
  try {
    var bq = JSON.parse(localStorage.getItem('mt.bloqueo') || 'null');
    var ult = +(sessionStorage.getItem('sp.actividad') || 0);
    if (bq && bq.id && (!ult || Date.now() - ult > (bq.minutos || 5) * 60000)) document.documentElement.classList.add('bloqueada');
  } catch (e) { /* sin almacenamiento */ }

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__mtInstall = e; });

  setTimeout(function () {
    var app = document.getElementById('app');
    if (app && app.classList.contains('cargando')) {
      app.innerHTML = '<div class="entrada"><div class="entrada-box"><div class="laminado"><div class="laminado-cab"><span class="marca">Stage Pilot</span></div><div class="laminado-cuerpo">' +
        '<p>No se pudo cargar la app. Comprueba la conexión (la primera vez necesita internet) y vuelve a intentarlo.</p>' +
        '<button class="btn primary" id="recargar" type="button">Reintentar</button></div></div></div></div>';
      document.getElementById('recargar').onclick = function () { location.reload(); };
    }
  }, 15000);
})();
