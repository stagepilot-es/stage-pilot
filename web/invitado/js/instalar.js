// Instalar Stage Pilot: reconoce el dispositivo y hace lo que se pueda solo.
// Android, Chrome y Edge: el navegador instala con un toque (beforeinstallprompt).
// iPhone/iPad y Safari en Mac no dejan instalar desde la página: se enseñan los pasos exactos.
(function () {
  'use strict';
  var ua = navigator.userAgent || '';
  var esIOS = /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var esIPad = /iPad/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var esAndroid = /Android/i.test(ua);
  var esMovil = esIOS || esAndroid;
  var esSafariMac = !esIOS && /Macintosh/.test(ua) && /Safari\//.test(ua) && !/Chrome|Chromium|Edg|OPR|Firefox/.test(ua);
  var esSafariIOS = esIOS && /Safari\//.test(ua) && !/CriOS|FxiOS|EdgiOS|OPiOS|GSA/.test(ua);
  var instalada = (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  var aviso = null;

  function ver(caso) {
    document.querySelectorAll('section[data-caso]').forEach(function (s) { s.hidden = s.getAttribute('data-caso') !== caso; });
    // QR para instalarla también en el móvil, solo desde el ordenador
    var qr = document.querySelector('[data-qr]'); if (qr) qr.hidden = esMovil || caso === 'cargando';
    document.body.setAttribute('data-estado', caso);
  }
  function donde(t) { document.querySelectorAll('[data-donde]').forEach(function (e) { e.textContent = t; }); }
  donde(esMovil ? 'en tu pantalla de inicio' : 'en tu ordenador, como una aplicación más');

  // Abierta ya como app (por ejemplo desde el icono): directa a la app
  if (instalada) { ver('instalada'); location.replace('./#/eventos'); return; }

  // El navegador avisa de que se puede instalar
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); aviso = e; ver('boton'); });
  window.addEventListener('appinstalled', function () { aviso = null; ver('hecho'); });
  document.getElementById('ins-instalar').addEventListener('click', function () {
    if (!aviso) return ver('otro');
    var a = aviso; aviso = null;
    a.prompt();
    a.userChoice.then(function (r) { if (r && r.outcome === 'accepted') ver('hecho'); else { aviso = null; ver('boton'); } }).catch(function () { ver('boton'); });
  });

  if (esIOS) {
    document.querySelector('[data-equipo]').textContent = esIPad ? 'iPad' : 'iPhone';
    document.querySelector('[data-sitio]').textContent = esIPad ? 'arriba a la derecha, junto a la dirección' : (esSafariIOS ? 'abajo, en la barra de Safari' : 'en el menú del navegador');
    document.querySelector('[data-otro-navegador]').hidden = esSafariIOS;
    document.body.classList.add(esIPad ? 'ipad' : 'iphone');
    return ver('ios');
  }
  if (esSafariMac) return ver('mac-safari');

  // Registrar el service worker para que el navegador ofrezca instalar
  if ('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(function () { /* sin SW */ });
  // Si en unos segundos el navegador no ofrece instalar, es que no puede (Firefox) o ya está instalada
  setTimeout(function () {
    if (aviso || (document.body.getAttribute('data-estado') || 'cargando') !== 'cargando') return;
    var cromo = /Chrome|Chromium|Edg|SamsungBrowser/.test(ua) && !/Firefox|FxiOS/.test(ua);
    var siguiente = cromo ? 'quizas' : 'otro';
    if (navigator.getInstalledRelatedApps) navigator.getInstalledRelatedApps().then(function (l) { ver(l && l.length ? 'instalada' : siguiente); }).catch(function () { ver(siguiente); });
    else ver(siguiente);
  }, 3500);
})();
