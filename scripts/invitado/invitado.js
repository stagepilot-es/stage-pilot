// Stage Pilot · MODO INVITADO (stagepilot.es/invitado/)
// La app con datos de ejemplo, como la demo: no usa Firebase y todo lo que se haga se queda en el navegador
// del invitado. Cada enlace lleva un código; aquí solo se guarda su huella (SHA-256) y la fecha de caducidad.
// Al caducar se borra lo guardado en este navegador y no se puede volver a entrar.
(function () {
  'use strict';
  // Huellas de los códigos válidos (los códigos no están en el repositorio)
  var INVITACIONES = [
    { huella: 'e0121067b1899125c8fe1de3dcadd94fa21fad4b3ef266c99255f63c613b9dc5', nombre: 'Invitado 1', caduca: '2027-01-31T22:59:59Z' },
    { huella: 'b078601eec6fa9f1a4010fee1ed36b3504bd8bfa895d79b20b14e6dd15d1fd63', nombre: 'Invitado 2', caduca: '2027-01-31T22:59:59Z' }
  ];
  var CLAVE = 'sp.invitado';
  var raiz = document.getElementById('app');

  function borrarTodo() {
    try { localStorage.clear(); sessionStorage.clear(); } catch (e) { /* sin almacenamiento */ }
    try { if (window.indexedDB && indexedDB.databases) indexedDB.databases().then(function (l) { l.forEach(function (d) { indexedDB.deleteDatabase(d.name); }); }); } catch (e) { /* */ }
    try { if (navigator.serviceWorker) navigator.serviceWorker.getRegistrations().then(function (r) { r.forEach(function (x) { x.unregister(); }); }); } catch (e) { /* */ }
  }
  function aviso(titulo, texto) {
    document.title = 'Stage Pilot · invitación';
    raiz.innerHTML = '';
    var c = document.createElement('div'); c.className = 'inv-aviso';
    var h = document.createElement('h1'); h.textContent = titulo;
    var p = document.createElement('p'); p.textContent = texto;
    var a = document.createElement('a'); a.href = 'https://stagepilot.es/'; a.textContent = 'Ir a stagepilot.es';
    c.appendChild(h); c.appendChild(p); c.appendChild(a); raiz.appendChild(c);
  }
  function arrancar(inv) {
    var hasta = new Date(inv.caduca).toLocaleDateString('es-ES', { day: 'numeric', month: 'long', timeZone: 'Europe/Madrid' });
    window.__SP_DEMO = true;
    window.__SP_INVITADO = { nombre: inv.nombre, hasta: hasta };
    // Si caduca con la app abierta, se cierra sola
    var resta = new Date(inv.caduca).getTime() - Date.now();
    if (resta < 2147483647) setTimeout(function () { borrarTodo(); location.reload(); }, Math.max(0, resta) + 1000);
    var s = document.createElement('script'); s.src = 'js/inicio.js'; s.async = false;
    // inicio.js espera a DOMContentLoaded, que aquí ya ha pasado: se lo avisamos al cargar
    s.onload = function () { if (document.readyState !== 'loading') document.dispatchEvent(new Event('DOMContentLoaded')); };
    document.body.appendChild(s);
    var m = document.createElement('script'); m.type = 'module'; m.src = 'js/app.js'; document.body.appendChild(m);
  }
  function hex(buf) { return Array.prototype.map.call(new Uint8Array(buf), function (b) { return ('0' + b.toString(16)).slice(-2); }).join(''); }

  var guardada = null;
  try { guardada = JSON.parse(localStorage.getItem(CLAVE) || 'null'); } catch (e) { /* */ }
  // El código va tras «#»; las rutas de la app empiezan por «#/» y no son códigos
  var codigo = (location.hash || '').replace(/^#/, '').trim();
  if (codigo.charAt(0) === '/') codigo = '';
  // Si se cambia el código en la barra sin recargar (antes de entrar), se vuelve a comprobar
  window.addEventListener('hashchange', function () { if (!window.__SP_INVITADO && location.hash && location.hash.charAt(1) !== '/') location.reload(); });
  // Quitar el código de la barra de direcciones
  if (codigo) try { history.replaceState(null, '', location.pathname); } catch (e) { /* */ }

  function comprobar(huella) {
    var inv = null;
    for (var i = 0; i < INVITACIONES.length; i++) if (INVITACIONES[i].huella === huella) inv = INVITACIONES[i];
    if (!inv) return aviso('Enlace no válido', 'Revisa que has abierto el enlace completo de la invitación.');
    if (Date.now() > new Date(inv.caduca).getTime()) { borrarTodo(); try { localStorage.setItem(CLAVE + '.fin', '1'); } catch (e) { /* */ } return aviso('La invitación ha caducado', 'Este enlace ya no da acceso. Lo que hiciste en la app se ha borrado de este dispositivo.'); }
    try { localStorage.setItem(CLAVE, JSON.stringify({ huella: huella })); localStorage.removeItem(CLAVE + '.fin'); } catch (e) { /* */ }
    arrancar(inv);
  }
  // Sin código nuevo, una invitación caducada no deja volver; con un código nuevo válido, sí (p. ej. otra invitación)
  if (!codigo) try { if (localStorage.getItem(CLAVE + '.fin')) return aviso('La invitación ha caducado', 'Este enlace ya no da acceso.'); } catch (e) { /* */ }
  if (codigo) {
    if (!window.crypto || !crypto.subtle) return aviso('Navegador no compatible', 'Abre el enlace con un navegador actualizado (Chrome, Safari, Edge o Firefox).');
    crypto.subtle.digest('SHA-256', new TextEncoder().encode(codigo)).then(function (b) { comprobar(hex(b)); });
  } else if (guardada && guardada.huella) comprobar(guardada.huella);
  else aviso('Hace falta una invitación', 'Abre el enlace completo que te han enviado.');
})();
