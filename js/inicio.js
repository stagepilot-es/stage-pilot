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

  // Animación de entrada: una vez por sesión. El logo y el eslogan se quedan ~2,5 s a la vista (4,6 s en total;
  // 2,8 s con «reducir movimiento»). Se salta tocando
  // (este script va en <head>: el HTML de la animación aún no existe, se engancha al terminar de leer la página)
  var appLista = false;
  window.__spIntroFin = function () { appLista = true; };
  window.__spTitulo = document.title;
  // Marca blanca: quien ya entró alguna vez ve la animación con el logo y los colores de su oficina
  // (lo guarda la app al entrar en «mt.introMarca»; al cerrar sesión se borra y vuelve la de Stage Pilot)
  function introOficina(intro) {
    var m = null;
    try { m = JSON.parse(localStorage.getItem('mt.introMarca') || 'null'); } catch (e) { /* */ }
    if (!m || !m.nombre || typeof m.nombre !== 'string') return;
    var color = function (c, d) { return /^#[0-9a-f]{3,8}$/i.test(c || '') ? c : d; };
    var logo = /^data:image\/(png|jpe?g|webp|gif);base64,[a-z0-9+/=]+$/i.test(m.logo || '') || /^https:\/\//i.test(m.logo || '') ? m.logo : '';
    var mk = function (tag, cls, txt) { var e = document.createElement(tag); e.className = cls; if (txt) e.textContent = txt; return e; };
    var c = mk('div', 'intro-c intro-of');
    var caja = mk('div', 'intro-logo' + (logo ? '' : ' sin-img'));
    if (logo) { var img = document.createElement('img'); img.src = logo; img.alt = ''; caja.appendChild(img); }
    else caja.textContent = m.nombre.replace(/[^A-Za-zÁÉÍÓÚÑáéíóúñ0-9 ]/g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(function (p) { return p[0]; }).join('').toUpperCase() || '★';
    var acento = color(m.acento, '#F4C430');
    caja.style.setProperty('--intro-acento', acento);
    c.appendChild(caja);
    c.appendChild(mk('div', 'intro-marca', m.nombre.slice(0, 60)));
    var cinta = mk('div', 'intro-cinta'); cinta.style.background = acento; c.appendChild(cinta);
    if (m.sub && typeof m.sub === 'string') c.appendChild(mk('p', 'intro-eslogan', m.sub.slice(0, 80)));
    intro.textContent = ''; intro.appendChild(c);
    intro.style.background = color(m.cab, '#24282D'); intro.style.color = color(m.tinta, '#ffffff');
    if (m.nombre.length > 16) intro.classList.add('largo');
    document.title = m.nombre;
    var th = document.querySelector('meta[name=theme-color]'); if (th) th.setAttribute('content', color(m.cab, '#24282D'));
  }
  document.addEventListener('DOMContentLoaded', function () {
    var intro = document.getElementById('intro');
    if (!intro) return;
    try { introOficina(intro); } catch (e) { /* se queda la de Stage Pilot */ }
    var visto = false;
    try { visto = sessionStorage.getItem('sp.intro') === '1'; sessionStorage.setItem('sp.intro', '1'); } catch (e) { /* */ }
    if (visto || window.__spSinIntro) { intro.parentNode.removeChild(intro); window.__spIntroFin = function () {}; return; }
    var reducir = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var t0 = Date.now(), minimo = reducir ? 2800 : 4600, listo = false, fuera = false;
    function quitar() {
      if (fuera) return; fuera = true;
      intro.classList.add('fuera');
      setTimeout(function () { if (intro.parentNode) intro.parentNode.removeChild(intro); }, 500);
    }
    window.__spIntroFin = function () { if (listo) return; listo = true; setTimeout(quitar, Math.max(0, minimo - (Date.now() - t0))); };
    if (appLista) window.__spIntroFin();
    intro.addEventListener('click', quitar);
    setTimeout(quitar, 11000); // por si la app tarda mucho en cargar
  });

  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); window.__mtInstall = e; });

  setTimeout(function () {
    var app = document.getElementById('app');
    if (app && app.classList.contains('cargando')) {
      var i = document.getElementById('intro'); if (i) i.parentNode.removeChild(i);
      app.innerHTML = '<div class="entrada"><div class="entrada-box"><div class="laminado"><div class="laminado-cab"><span class="marca">Stage Pilot</span><small>Toda la banda, en una mano.</small></div><div class="laminado-cuerpo">' +
        '<p>No se pudo cargar la app. Comprueba la conexión (la primera vez necesita internet) y vuelve a intentarlo.</p>' +
        '<button class="btn primary" id="recargar" type="button">Reintentar</button></div></div></div></div>';
      document.getElementById('recargar').onclick = function () { location.reload(); };
    }
  }, 15000);
})();
