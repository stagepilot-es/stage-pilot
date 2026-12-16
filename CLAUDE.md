# Stage Pilot — instrucciones para Claude

App privada (PWA) de producción de eventos para oficinas de management y sus bandas: hojas de ruta,
preproducción, riders con stage plot, viajes, lugares, vehículos y material, notificaciones.
Dueño: **Guille**. Administrador de la app: **stagepilot.produccion@gmail.com** (desde v3.29; antes martinezmartinguillermo@gmail.com). En Google Cloud/Firebase ambos son propietarios (el personal, de respaldo). GitHub: los repositorios `stage-pilot` y `stagepilot-web` están en la **organización `stagepilot-es`** (desde el 4/12/2026; la dueña es la cuenta personal `martinezmartinguillermo-cmyk`, que también tiene `palmadapp` y **no se toca**). En la cuenta personal queda un repositorio `stage-pilot` nuevo que solo reenvía la dirección antigua `martinezmartinguillermo-cmyk.github.io/stage-pilot/…` a app.stagepilot.es.

## Reglas de trabajo (las pidió Guille)
- Todo debe funcionar en **Windows, Mac, Android, iPhone e iPad** (móvil en vertical *y en horizontal*, tablet, escritorio).
- **Nada de pago**: plan Spark de Firebase, GitHub Pages, GitHub Actions (repo público). Si algo exige facturación, no se hace: se explica y se busca alternativa gratuita.
- **No entrar en webs raras.** Las de Google/Firebase/GitHub sí.
- **No escribir nunca contraseñas, claves privadas ni secretos** en campos (consolas, GitHub Secrets…). Si hace falta un secreto, lo pega Guille. Se prefieren soluciones sin claves (p. ej. Workload Identity Federation).
- Tras **cada** cambio: revisar, probar, subir a GitHub, actualizar **CAMBIOS.md**, **README.md** y **PROMPT_MT.md**, y la guía (doc de Claude) si cambia algo visible.
- Explicar al final qué se ha hecho, qué debe hacer él (p. ej. «cierra y abre la app») y lo que no se pudo hacer.

## Aspecto y patrones (obligatorio)
La estética es de producción técnica: alto contraste, botones grandes para backstage, horarios en monoespaciada. **No se cambia el aspecto de nada existente si Guille no lo pide.**
- **Colores**: los elegidos hasta ahora están bien y no se cambian. Se usan solo con las variables de `css/estilos.css` (`--bg`, `--bg-2`, `--card`, `--card-2`, `--txt`, `--txt-2`, `--txt-3`, `--borde`, `--acento`, `--acento-2`, `--ok`, `--aviso`, `--error`) y los colores de cada oficina. Nunca colores fijos en la interfaz; así funcionan modo claro/oscuro y la estética de cada oficina. Excepción: PDF/impresión.
- **Letra y alineación (elegibles)**: el tipo de letra y la alineación del texto (izquierda, centrado, derecha, justificado) se eligen en la estética de la oficina y donde Guille lo pida (p. ej. el rider). Se aplican siempre con variables (`--letra`, `--alinear` o las que ya existan) y una lista cerrada de opciones en un solo sitio; nunca un tipo de letra o una alineación escritos a mano en una pantalla suelta. Por defecto: `--sans` alineado a la izquierda, y `--mono` para horas y datos técnicos.
- **Todos los apartados iguales**: hojas de ruta, preproducción, bandas, riders, viajes, lugares, vehículos, material, merch, presskit, directorio, oficina, ajustes… deben verse como una sola app: mismas piezas, mismos márgenes, mismos botones, mismas cabeceras. Lo que se elija en la estética (colores, letra, alineación) se aplica a todos a la vez.
- **Medidas**: `--radio` y `--radio-s` para esquinas, `--sombra` para sombras. Respetar `--safe-*` (notch) y `--nav-h`.
- **Piezas que ya existen (reutilizar, no inventar otras)**: página `.pagina` con `.volver` + `h1.titulo` (o `.titulo-fila` con botones); bloques `section.caja` con `h2`; botones `.btn` + `primary`/`ghost`/`danger`/`sm` y filas `.fila-btn`; formularios `form.form` › `fieldset` › `.campos` › `label.campo` (`full` para ancho completo), barra final `.barra-guardar` (Cancelar + Guardar); `data-sin-estado` en fieldsets opcionales; pestañas `.pestanas`; filtros `.chips`/`.chip-btn`; estados `.badge` (`b-confirmado`, `b-provisional`, `b-cancelado`); vacíos `.vacio`; notas `.muted`, `.mini`; tablas `.tabla` dentro de `.tabla-scroll`; iconos con `ico()` de `js/iconos.js`.
- **PDF iguales en todos lados**: cada tipo de documento (hoja de ruta, tour book, rider, tour party…) se genera con **una sola función** y la misma plantilla, se descargue desde donde se descargue (la hoja, la banda, el correo, el enlace del técnico, el modo invitado). Prohibido hacer una segunda versión «parecida». Si se cambia el aspecto de un tipo, cambia en todos los sitios a la vez. La letra, la alineación y los colores de la oficina también se aplican al PDF.
- **Antes de crear o tocar una pantalla**, copiar la estructura de una parecida y mirar el resultado en capturas a 1280, 390×844 y 844×390; en PDF, comparar el mismo documento descargado desde dos sitios.
- **Textos**: español de España, frases cortas, verbos claros («Guardar rider»), sin mayúsculas sostenidas, sin emojis nuevos.
- **Una tanda = una petición de Guille.** No añadir funciones que no ha pedido; proponerlas al final en una línea.

## Modo ahorro (lo pidió Guille: gastar menos sin perder calidad)
- **Pruebas a medida**: `node --check` siempre; después solo las baterías de lo que se ha tocado (`scripts/test.sh v34`). La batería completa solo antes de publicar cambios grandes, de reglas, de `db.js`/`util.js`/`app.js` o cada 3–4 versiones.
- **Capturas solo si cambia el aspecto**, a escala reducida y de la zona afectada; nunca páginas enteras «por si acaso».
- **Leer lo justo**: `grep -n` y rangos de líneas; no volcar archivos enteros ni salidas largas (filtra con `grep`/`tail`).
- **Documentación**: CAMBIOS.md en cada versión (corto). README, PROMPT_MT y la guía escrita solo cuando cambia una función visible, en una sola pasada.
- **Demo (artefacto)**: republicarla solo cuando Guille vaya a mirarla o al cerrar una tanda de cambios, no en cada arreglo.
- **Reglas de Firestore**: publicarlas solo si han cambiado. Con el complemento de Firebase disponible, usarlo en vez de la consola en el navegador.
- **Agrupar**: varios cambios pequeños en una sola versión, un commit y una publicación.
- **Respuestas cortas**: qué está hecho, qué tiene que hacer Guille y qué no se pudo. Sin repetir listas largas de lo que ya sabe.
- Nunca se ahorra en: escapar datos, reglas de seguridad, comprobar sintaxis, probar lo que se toca y comprobar el resultado antes de decir que está hecho.

## Pila técnica
- JavaScript ES modules sin compilación, HTML/CSS a mano. `index.html` → `js/inicio.js` (clásico) → `js/app.js` (rutas `#/…`).
- Firebase 10.14.1 desde gstatic: Auth (Google), Firestore (`persistentLocalCache`), Cloud Messaging. Proyecto `stage-pilot-91387` (eur3).
- Publicada en GitHub Pages con dominio propio: **https://app.stagepilot.es** (archivo `CNAME`; HTTPS forzado). La dirección antigua `…github.io/stage-pilot/` redirige sola. Rama `main`, se despliega sola en ~1 min.
- Dominio `stagepilot.es` comprado en OVHcloud con stagepilot.produccion@gmail.com (DNS en OVH, renovación **manual** antes del 2/12/2028, sin renovación automática). `stagepilot.es` queda libre para una web pública.
- **Web pública** (stagepilot.es): carpeta `web/` de este repositorio (HTML/CSS sin JavaScript). La publica el repositorio `stagepilot-web` con su GitHub Action «Publicar web» (cada push allí, cada 6 h o a mano). Ya está en **https://stagepilot.es** (HTTPS; `www` también).
- **Modo invitado** (https://stagepilot.es/invitado/#CÓDIGO): la demo con datos de ejemplo, sin Firebase; todo queda en el navegador del invitado. Se construye con `scripts/build-invitado.sh` (→ `web/invitado/`) desde `scripts/invitado/invitado.js`, que guarda solo la huella SHA-256 de cada código y su caducidad; al caducar borra lo guardado y no deja volver. Los códigos NO van al repositorio: se los da Guille a cada invitado. Tras cambiar la app, vuelve a construirlo si se quiere que los invitados vean lo nuevo.
- **Instalar**: `instalar.html` (+ `js/instalar.js`, `css/instalar.css`, QR con `scripts/qr.py`). **Vídeo** de la web: `scripts/video/` (plató + rodaje) → `web/video/`.
- `sw.js` (v3.58): **caché primero** para el código propio de la lista `BASE` (abre al instante sin cobertura), red con límite de 8 s para lo demás, caché para el CDN; pdf.js en su propia caché `VENDOR`. Por eso es imprescindible cambiar `VERSION` en cada publicación (si no, los móviles no ven los cambios). Auth se crea con `initializeAuth` sin el resolvedor de Google (se pasa `RES` solo al entrar); arranque con `leerRapido()` (4 s y caché). **Cambia `VERSION` en cada publicación** y añade los archivos nuevos a `BASE`.
- Versión visible: `APP_VERSION` en `js/config.js` (súbela siempre junto con `sw.js`).
- CSP en `index.html` (meta). Si se añade un origen externo (iframe, fetch, script), hay que permitirlo ahí.

## Mapa del código
- `js/db.js` — capa de datos, estado (`state`), roles y permisos (`editaOf`, `respOf`, `permisoBanda`…), `escribir()` (carrera offline de 2,5 s), `firma()` = `{updatedAt, updatedBy}`, `interno` para otros módulos.
- `js/util.js` — `h\`\`` (plantillas que **escapan** todo; `raw()` solo para HTML propio), `setHTML`, `toast`, `modal`, `confirmar`, `store` (localStorage con prefijo `mt.`).
- Vistas en `js/views/`: eventos (hoja de ruta + pestaña preproducción), preproduccion, grupos (bandas y permisos por persona), riders, **stageplot** (catálogo de 117 elementos, `svgPlot`, editor a pantalla completa), recursos (vehículos/material), lugares (Google Maps + OSM, parkings por medidas), viajes, directorio, gmail, oficina, usuarios, ajustes, finanzas.
- `js/export.js` — impresión/PDF de hojas y tour book (`lanzarImpresion`). `js/autorrelleno.js` — pegar texto/correo y aprender etiquetas por oficina. `js/avisos.js` — notificaciones. `js/marca.js` — estéticas, `SIMBOLO`, `ESLOGAN` («Toda la banda, en una mano.»). `js/tour.js` — guía interactiva.
- Simulaciones (solo admin): `js/simulacion.js` (3 oficinas) y `js/simulacion-completa.js` (banda con todos los campos). Correos `@simulacion.invalid`.
- `js/views/sugerencias.js` — comentarios y sugerencias (colección `sugerencias`, solo el administrador la lee; aviso push en `scripts/avisos.mjs`).
- `firestore.rules` — **la seguridad real**. Todo permiso de la interfaz debe estar también aquí. Tras cambiarlas hay que **publicarlas** (ver abajo).
- Demo (sin Firebase): `js/demo/` imita Auth y Firestore; `puede()` en `js/demo/firebase-firestore.js` reproduce las reglas — **mantenlo en sintonía con `firestore.rules`**. Datos de ejemplo en `js/demo/datos.js` (sube `VER_DATOS` si añades datos de ejemplo).
- Notificaciones push: `scripts/avisos.mjs` + `.github/workflows/avisos.yml` (cada 15 min, sin claves: grupo de identidades `github`, proveedor `stage-pilot`, cuenta `firebase-adminsdk-fbsvc`). `VAPID_KEY` en `js/config.js`.

## Comandos
```bash
scripts/build-demo.sh          # demo en ./.demo (sin CSP ni manifest, con datos de ejemplo)
scripts/test.sh                # todas las pruebas E2E (Playwright + Chrome, que busca tests/e2e/entorno.py) → «TODO EN VERDE»
scripts/test.sh v34 v342       # solo algunas (tests/e2e/<nombre>_test.py)
node --check js/archivo.js     # comprobar sintaxis antes de probar (en este Windows no hay Node)
```
- **En Windows** (este equipo): Python 3.12 (`py`) con `playwright`, el Chrome de Windows y Poppler (winget `oschwartz10612.Poppler`) ya están instalados; no hay Node. Lanza las pruebas en la terminal con `& "C:\Program Files\Git\bin\bash.exe" scripts/test.sh v85` (en una terminal real: las instalaciones en `%LOCALAPPDATA%` hechas desde la app no las ve el resto del sistema). Los archivos de prueba van a `C:\tmp`. Las pruebas nuevas importan `from entorno import CHROME` y usan `executable_path=CHROME`; las que esperan una descarga añaden `await ctx.add_init_script(SIN_COMPARTIR)`.
- Las pruebas inyectan `window.__spSinTour=1; window.__spSinIntro=1; window.__spDesplegado=1` (este último abre todas las secciones de los formularios, que salen plegadas de serie) y usan las personas de la demo: `admin@demo.stagepilot`, `resp@mt.demo` (responsable), `consulta@mt.demo`, `ana@banda.demo` (editora de banda), `luis@banda.demo` (lector). Oficina `o_mt`, banda `g_acoples`, hojas `e1`, `e2`, rider `r1`.
- Prueba nueva por cada función (crea `tests/e2e/vNN_test.py` siguiendo el estilo de las existentes) y vuelve a pasar todas antes de publicar.
- Revisa el aspecto con capturas (escritorio 1280–1440, móvil 390×844 y **844×390**). Para PDF: `page.emulate_media('print')` + `page.pdf()` y `pdftoppm`.

## Publicar una versión
1. Sube `APP_VERSION` (js/config.js) y `VERSION` (sw.js); añade archivos nuevos a `BASE` de sw.js.
2. `scripts/test.sh` en verde.
3. Entrada en `CAMBIOS.md` (arriba, en español llano, con viñetas), y lo que toque en README y PROMPT_MT.
4. `git -c user.name="Guille" -c user.email="martinezmartinguillermo-cmyk@users.noreply.github.com" commit` y `git push` a `main`.
5. Si cambiaron las reglas: consola de Firebase → Firestore → Reglas. Se pega el contenido de `https://raw.githubusercontent.com/stagepilot-es/stage-pilot/<commit>/firestore.rules` en el editor (CodeMirror 6: `document.querySelector('.cm-content').cmView.view.dispatch(...)`), se pulsa **Publicar** y se comprueba tras recargar.
   Alternativa sin navegador (v3.47): Guille entra con `gcloud auth login --no-launch-browser` (cuenta stagepilot.produccion) y pega el código; después, con el token `env -u CLOUDSDK_AUTH_ACCESS_TOKEN gcloud auth print-access-token`, se crea el ruleset (`POST firebaserules.googleapis.com/v1/projects/stage-pilot-91387/rulesets`) y se activa (`PATCH …/releases/cloud.firestore`). Guarda antes una copia de las publicadas y comprueba después que coinciden con el repositorio. Antes de publicar, `tests/reglas/ataque.mjs` en el emulador debe dar «TODO BIEN».
6. Vuelve a publicar la demo (artefacto «Stage Pilot (demo)», slug `372135b1-5947-4c77-b92e-f52143fb27a9`) con los archivos cambiados de `.demo/`.

## Convenciones
- Textos de la interfaz en español de España, frases cortas, verbos claros («Guardar rider», «Añadir»). Sin mayúsculas sostenidas en etiquetas.
- Nunca insertes datos de usuario sin escapar: usa `h\`\``. En SVG generado a mano, sanea números y colores (`/^#[0-9a-f]{3,8}$/i`) y escapa textos.
- Toda escritura lleva `...firma()`; las reglas exigen `firmado()`.
- Documentos grandes (PDF, imágenes) en trozos base64 de ≤ 800.000 caracteres en subcolecciones.
- Impresión: bloques con `break-inside: avoid`; listas de canales ≤ 32 en una hoja.
- No borres datos reales; las simulaciones se borran con su botón.
