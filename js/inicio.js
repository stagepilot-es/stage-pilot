// Script clásico (no módulo) que se ejecuta antes que nada:
// aplica el tema sin parpadeo, guarda el aviso de instalación y avisa si la app no carga.
(function () {
  try {
    var t = JSON.parse(localStorage.getItem('mt.tema') || '"auto"');
    var osc = t === 'oscuro' || (t === 'auto' && window.matchMedia && matchMedia('(prefers-color-scheme: dark)').matches);
    document.documentElement.setAttribute('data-tema', osc ? 'oscuro' : 'claro');
  } catch (e) { document.documentElement.setAttribute('data-tema', 'oscuro'); }

  // Anti-clickjacking: la app no funciona metida dentro de otra web (la demo sí, porque va en la vista previa)
  try {
    if (window.top !== window.self && !window.__SP_DEMO) {
      document.documentElement.style.display = 'none';
      window.top.location = window.self.location.href;
    }
  } catch (e) { document.documentElement.style.display = 'none'; }

  // Bloqueo biométrico: si toca bloquear, se oculta la app ANTES de pintar nada (sin destellos de datos)
  try {
    var bq = JSON.parse(localStorage.getItem('mt.bloqueo') || 'null');
    var ult = +(sessionStorage.getItem('sp.actividad') || 0);
    if (bq && bq.id && (!ult || Date.now() - ult > (bq.minutos || 5) * 60000)) document.documentElement.classList.add('bloqueada');
  } catch (e) { /* sin almacenamiento */ }

  // Animación de entrada: una vez por sesión, mínimo 1,9 s (0,7 s con «reducir movimiento»), se salta tocando
  // (este script va en <head>: el HTML de la animación aún no existe, se engancha al terminar de leer la página)
  var appLista = false;
  window.__spIntroFin = function () { appLista = true; };
  document.addEventListener('DOMContentLoaded', function () {
    var intro = document.getElementById('intro');
    if (!intro) return;
    var visto = false;
    try { visto = sessionStorage.getItem('sp.intro') === '1'; sessionStorage.setItem('sp.intro', '1'); } catch (e) { /* */ }
    if (visto || window.__spSinIntro) { intro.parentNode.removeChild(intro); window.__spIntroFin = function () {}; return; }
    var reducir = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var t0 = (window.performance && performance.timing && performance.timing.navigationStart) || Date.now(), minimo = reducir ? 700 : 1900, listo = false, fuera = false;
    function quitar() {
      if (fuera) return; fuera = true;
      intro.classList.add('fuera');
      setTimeout(function () { if (intro.parentNode) intro.parentNode.removeChild(intro); }, 500);
    }
    window.__spIntroFin = function () { if (listo) return; listo = true; setTimeout(quitar, Math.max(0, minimo - (Date.now() - t0))); };
    if (appLista) window.__spIntroFin();
    intro.addEventListener('click', quitar);
    setTimeout(quitar, 9000); // por si la app tarda mucho en cargar
  });

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__mtInstall = e; });

  setTimeout(function () {
    var app = document.getElementById('app');
    if (app && app.classList.contains('cargando')) {
      var i = document.getElementById('intro'); if (i) i.parentNode.removeChild(i);
      app.innerHTML = '<div class="entrada"><div class="entrada-box"><div class="laminado"><div class="laminado-cab"><span class="marca">Stage Pilot</span><small>Toda la gira, en un solo pase.</small></div><div class="laminado-cuerpo">' +
        '<p>No se pudo cargar la app. Comprueba la conexión (la primera vez necesita internet) y vuelve a intentarlo.</p>' +
        '<button class="btn primary" id="recargar" type="button">Reintentar</button></div></div></div></div>';
      document.getElementById('recargar').onclick = function () { location.reload(); };
    }
  }, 15000);
})();
