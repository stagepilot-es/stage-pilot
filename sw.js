// Service worker: la app abre sin conexión (furgoneta, recintos, aviones).
// Cambia VERSION en cada publicación para que todos los dispositivos se actualicen.
const VERSION = 'stagepilot-v3.57.0';
const BASE = [
  './', './index.html', './manifest.webmanifest', './css/estilos.css', './css/firma.css', './css/orden.css', './fonts/fira-400.woff', './fonts/fira-500.woff', './fonts/fira-600.woff', './fonts/fira-700.woff', './fonts/anton-400.woff',
  './js/inicio.js', './js/app.js', './js/config.js', './js/db.js', './js/util.js', './js/tema.js', './js/iconos.js',
  './formulario.html', './privacidad.html', './js/tema-auto.js', './js/promotor.js', './js/formcampos.js', './js/views/formulario.js', './instalar.html', './js/instalar.js', './css/instalar.css', './icons/qr-instalar.svg', './js/correo.js', './js/migrar.js', './js/views/sugerencias.js', './js/views/novedades.js', './CAMBIOS.md', './js/invitaciones.js', './js/perfiles.js', './js/pdfsimple.js', './js/tourparty.js', './presskit.html', './js/presskit.js', './js/presskit-ver.js', './js/zip.js', './js/pregunta.js', './js/views/pregunta.js', './js/rider-cuerpo.js', './js/rider-previa.js', './js/paginar.js', './js/bienvenida.js', './js/impresion.js', './rider.html', './js/rider-ver.js', './js/rider-enlace.js',
  './js/catalogos.js', './js/form.js', './js/dni.js', './js/permisos.js', './js/buscalugar.js', './js/geo.js', './js/gmail.js', './js/export.js', './js/contrarider.js',
  './js/views/eventos.js', './js/views/grupos.js', './js/views/merch.js', './js/views/viajes.js', './js/views/lugares.js',
  './js/views/gmail.js', './js/views/oficina.js', './js/views/usuarios.js', './js/views/directorio.js', './js/views/personas.js', './js/importar.js', './js/liquidacion.js', './js/views/finanzas.js', './js/views/ajustes.js', './js/bloqueo.js', './js/acceso.js', './js/marca.js', './js/tour.js', './js/views/recursos.js', './js/simulacion.js', './js/simulacion-completa.js', './js/views/preproduccion.js', './js/views/riders.js', './js/views/stageplot.js', './js/autorrelleno.js', './js/avisos.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/icon.svg'
];
const FIREBASE_V = '10.14.1';
const CDN = ['app', 'auth', 'firestore', 'app-check'].map((m) => `https://www.gstatic.com/firebasejs/${FIREBASE_V}/firebase-${m}.js`);

self.addEventListener('install', (e) => {
  e.waitUntil((async () => {
    const c = await caches.open(VERSION);
    await c.addAll(BASE);
    await Promise.all(CDN.map((u) => c.add(new Request(u, { mode: 'cors' })).catch(() => {})));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  const propio = url.origin === location.origin;
  const cdn = url.hostname === 'www.gstatic.com' && url.pathname.startsWith('/firebasejs/');
  if (!propio && !cdn) return; // Firestore, Google, mapas, Gmail: siempre por red
  if (propio && url.pathname.includes('/__/')) return; // rutas internas de Firebase Auth

  // Red primero para la página y el código propio (siempre la última versión); caché si no hay conexión
  if (propio) {
    e.respondWith((async () => {
      try {
        const r = await fetch(req);
        if (r.ok) { const c = await caches.open(VERSION); c.put(req, r.clone()); }
        return r;
      } catch {
        return (await caches.match(req, { ignoreSearch: true })) || (req.mode === 'navigate' ? caches.match('./index.html') : Response.error());
      }
    })());
    return;
  }
  // CDN de Firebase (versionada, no cambia): caché primero
  e.respondWith((async () => (await caches.match(req)) || fetch(req).then(async (r) => {
    if (r.ok) (await caches.open(VERSION)).put(req, r.clone());
    return r;
  }))());
});

// ---------- Notificaciones ----------
// Push (Firebase Cloud Messaging, mensajes de solo datos): { data: { titulo, cuerpo, url, tag } }
self.addEventListener('push', (e) => {
  let j = {};
  try { j = e.data ? e.data.json() : {}; } catch { j = { data: { cuerpo: e.data && e.data.text() } }; }
  const d = j.data || j.notification || j;
  const titulo = d.titulo || d.title || 'Stage Pilot';
  e.waitUntil(self.registration.showNotification(titulo, {
    body: d.cuerpo || d.body || '', tag: d.tag || undefined, renotify: !!d.tag,
    icon: 'icons/icon-192.png', badge: 'icons/icon-192.png', data: { url: d.url || '#/eventos' }
  }));
});
// Al tocar una notificación se abre (o se enfoca) la app en la pantalla del aviso
self.addEventListener('notificationclick', (e) => {
  e.notification.close();
  const ruta = (e.notification.data && e.notification.data.url) || '#/eventos';
  const destino = new URL(self.registration.scope).href.replace(/#.*$/, '') + (ruta.startsWith('#') ? ruta : '#' + ruta);
  e.waitUntil((async () => {
    const ventanas = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    for (const c of ventanas) {
      if (c.url.startsWith(self.registration.scope)) { await c.focus(); try { await c.navigate(destino); } catch { c.postMessage({ ir: ruta }); } return; }
    }
    await self.clients.openWindow(destino);
  })());
});
