// Acceso de prueba para invitados (stagepilot.es/prueba/). Es la DEMO de la app: datos de ejemplo,
// sin Firebase. Todo lo que hagan se guarda solo en su dispositivo y nunca llega a la app real.
// Cada invitado tiene su enlace (…/prueba/#i=CÓDIGO). Aquí solo están las huellas (SHA-256) de los
// códigos, no los códigos. Al caducar se borra lo guardado y ya no se puede volver a entrar.
(function () {
  'use strict';
  var INVITACIONES = { '1c4f188d65ecac4ea2e80588fb547a1206a864d60cb28367393cea99cfb11bd7': 1, '289b0ea2377f280a0bb1533ac89352e0030980a69a867f5a2842127d7c85d014': 1,  };
  var CADUCA = '2026-12-09T23:59:00+01:00';                      // fecha y hora de fin (ISO con zona)
  var K = 'sp.prueba', K_CERRADA = 'sp.prueba.cerrada';
  var fin = new Date(CADUCA);
  var finTxt = fin.toLocaleDateString('es-ES', { day: 'numeric', month: 'long' });

  function pantalla(titulo, texto) {
    document.title = 'Stage Pilot · prueba';
    var intro = document.getElementById('intro'); if (intro) intro.parentNode.removeChild(intro);
    var app = document.getElementById('app') || document.body;
    app.classList.remove('cargando');
    app.innerHTML = '';
    var c = document.createElement('div');
    c.setAttribute('style', 'min-height:100vh;display:grid;place-items:center;padding:24px;background:#24282D;color:#fff;font-family:system-ui,-apple-system,Segoe UI,Roboto,sans-serif;text-align:center');
    var b = document.createElement('div'); b.setAttribute('style', 'max-width:360px');
    var h = document.createElement('h1'); h.textContent = titulo; h.setAttribute('style', 'font-size:1.6rem;margin:0 0 12px');
    var p = document.createElement('p'); p.textContent = texto; p.setAttribute('style', 'color:#C5CCD2;line-height:1.5;margin:0 0 20px');
    var a = document.createElement('a'); a.href = 'https://stagepilot.es/'; a.textContent = 'Ir a stagepilot.es';
    a.setAttribute('style', 'display:inline-block;background:#F4C430;color:#24282D;padding:12px 18px;border-radius:6px;font-weight:700;text-decoration:none');
    b.appendChild(h); b.appendChild(p); b.appendChild(a); c.appendChild(b); app.appendChild(c);
  }
  function borrarTodo() {
    try { Object.keys(localStorage).forEach(function (k) { if (/^(sp\.|mt\.)/.test(k) && k !== K_CERRADA) localStorage.removeItem(k); }); } catch (e) { /* sin almacenamiento */ }
  }
  function cerrar() {
    borrarTodo();
    try { localStorage.setItem(K_CERRADA, '1'); } catch (e) { /* */ }
    pantalla('La invitación ha caducado', 'Este acceso de prueba ya no está disponible y lo que se guardó en este dispositivo se ha borrado. Gracias por probar Stage Pilot.');
  }
  async function huella(t) {
    var buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(t));
    return Array.from(new Uint8Array(buf)).map(function (x) { return x.toString(16).padStart(2, '0'); }).join('');
  }
  function arrancar() {
    // Siempre como editor de oficina de prueba
    try { localStorage.setItem('sp.demo.user', JSON.stringify({ email: 'editor@mt.demo', displayName: 'Invitado (editor)' })); } catch (e) { /* */ }
    var st = document.createElement('style');
    st.textContent = '#demo-cambiar{display:none!important}';
    document.head.appendChild(st);
    new MutationObserver(function () {
      // Si sale del usuario, vuelve a entrar como editor
      if (document.querySelector('.personas')) { try { localStorage.setItem('sp.demo.user', JSON.stringify({ email: 'editor@mt.demo', displayName: 'Invitado (editor)' })); } catch (e) { /* */ } location.reload(); }
      var bn = document.querySelector('#demo-banda > span');
      if (bn && !bn.dataset.prueba) { bn.dataset.prueba = '1'; bn.textContent = 'PRUEBA · solo en este dispositivo · hasta el ' + finTxt; }
      if (Date.now() > fin.getTime()) cerrar();
    }).observe(document.documentElement, { childList: true, subtree: true });
    var s = document.createElement('script'); s.type = 'module'; s.src = 'js/app.js'; document.body.appendChild(s);
  }
  async function comprobar() {
    var cerrada = false; try { cerrada = localStorage.getItem(K_CERRADA) === '1'; } catch (e) { /* */ }
    if (cerrada || isNaN(fin) || Date.now() > fin.getTime()) return cerrar();
    var m = /[#&]i=([A-Za-z0-9_-]{10,60})/.exec(location.hash);
    var guardada = null; try { guardada = localStorage.getItem(K); } catch (e) { /* */ }
    if (m) {
      var hx = await huella(m[1]);
      if (!INVITACIONES[hx]) return pantalla('Enlace no válido', 'Revisa que has abierto el enlace completo que te mandaron.');
      try { localStorage.setItem(K, hx); } catch (e) { /* */ }
      history.replaceState(null, '', location.pathname);
      guardada = hx;
    }
    if (!guardada || !INVITACIONES[guardada]) return pantalla('Hace falta una invitación', 'Este acceso de prueba solo se abre con el enlace personal que te han mandado.');
    arrancar();
    setInterval(function () { if (Date.now() > fin.getTime()) cerrar(); }, 60000);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', comprobar); else comprobar();
})();
