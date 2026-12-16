# Stage Pilot — puesta en marcha

**Plataformas:** móvil Android, iPhone, iPad y ordenadores Windows y Mac. Es una única web instalable: en iPhone/iPad, Safari → Compartir → «Añadir a pantalla de inicio»; en Android, Chrome → «Instalar aplicación»; en Windows/Mac, Chrome o Edge → icono de instalar (en Mac con Safari: Archivo → «Añadir al Dock»).

App privada de producción de eventos y hojas de ruta para **oficinas de management y sus bandas**. Funciona en **Windows, Mac, Android, iPhone e iPad** (web instalable, PWA) y se aloja **gratis** en Firebase (plan Spark) con el código en GitHub.

## Cómo se organiza el acceso
```
Administrador (tú) ── puede hacerlo TODO y decide el rol de cualquier persona
 └── Oficina (MT. Cultura y Música, Oficina Norte…)
      ├── Equipo de la oficina, con rol:
      │     Responsable de oficina → todo en su oficina, añade compañeros y decide qué ve y qué edita cada persona
      │     Editor de oficina      → por defecto ve y edita todo; el responsable puede quitarle apartados o dejárselos solo para ver
      └── Bandas
           ├── Hojas de ruta (+ finanzas, solo para la oficina)
           └── Integrantes de banda (invitación personal por correo, o el enlace general de la banda):
                 por defecto ven su banda (sin DNI) y no editan; el responsable decide por persona qué ve y qué edita
```
- **Tú, como administrador:** creas oficinas y nombras a su primer responsable (*Más → Oficinas y personal*). También puede pedirla la propia persona: entra con Google, rellena **Solicitar una oficina** y tú la apruebas o la rechazas en *Más → Oficinas y personal → Solicitudes pendientes*. Al aprobarla, esa persona queda como responsable. En *Más → Usuarios y roles* ves a todas las personas y cambias su rol en cualquier oficina o banda.
- **Cada oficina** solo ve lo suyo. Su responsable añade compañeros y les da rol, siempre dentro de su oficina. No puede tocar otras oficinas: lo impiden las reglas de la base de datos.
- **Miembros de banda:** entran con el enlace directo de su banda y quedan como **integrantes**: ven su banda y no editan. El responsable de la oficina marca, persona a persona y apartado a apartado, qué ve y qué edita (*Qué ve y qué edita*).
- Con **Cambiar enlace** se anula el anterior. La oficina puede quitar el acceso a cualquier miembro.
- **Invitaciones por correo (v3.27):** la oficina invita a cada compañero (*Mi oficina → Añadir compañero*) y a cada persona de la banda (*ficha de la banda → Invitaciones y miembros*). Sale un correo por persona desde el Gmail de la oficina. El acceso queda preparado con su rol y unido a su nombre; la persona entra con la cuenta de Google de **ese mismo correo** (con otra no ve nada). La oficina ve si ya ha entrado. Invita el responsable o un editor con permiso de bandas que vea todos los apartados de la banda (v3.47).
- **Pregunta (v3.32):** botón del bocadillo en la cabecera o *Más → Pregunta*. Un chat que contesta preguntas normales («¿a qué hora es el concierto mañana?», «¿dónde dormimos el sábado?») con el dato y un enlace a la hoja. Funciona en el dispositivo, sin IA ni coste, y solo con lo que cada persona ya puede ver.
- **Marca blanca (v3.33–v3.35):** cada oficina ve la app como suya: su nombre y su logo en la cabecera, en la pestaña del navegador y en el icono, y sus colores. Los miembros de sus bandas ven la app de la oficina. Stage Pilot solo aparece discreto («Con Stage Pilot» en Ajustes y en el pie del PDF). Desde la segunda vez que se entra, la animación de entrada es la de la oficina (su logo, nombre y colores); la primera vez sale la de Stage Pilot. Cada color de la oficina tiene su casilla de código (#RRGGBB).
- **Comentarios y sugerencias:** *Más → Comentarios y sugerencias*. Lo lee el administrador (stagepilot.produccion@gmail.com) en esa pantalla y le llega un aviso al móvil.
- **Ver como cada rol (solo administrador):** *Oficinas y personal → Ver la app como cada rol* crea 5 perfiles de prueba (`prueba.*@simulacion.invalid`) en una banda y su oficina y deja ver la app con los permisos de cada uno. Se borran con su botón.

## Qué incluye (v3.16.0)
- **Hoja de ruta impresa con la imagen de la oficina** (cabecera con logo, colores y tipografía de su estética), resumen de horas y más aire entre bloques.
- **Buscador de direcciones y lugares** en todos los campos de dirección: sugerencias reales, confirmación de que existen y relleno de dirección, ciudad y mapa.
- **Stage plot a medida** (color del escenario, número de leyenda propio, etiquetas que giran), **orden de los apartados del rider** e **impresión sin la dirección ni la fecha del navegador**.
- **Oficina protagonista**: cabecera con su logo y nombre, portada y cabecera grande en Bandas y Hojas. **Ticks marcables a mano** en todos los bloques.
- **Stage plot como plano técnico** (cotas, orientación desde el público, escala, leyenda) y **medidas recomendadas** en cada subida de archivo.
- **Presskit** de la oficina y de cada banda (bio, fotos, archivos, enlaces) con enlace público para el promotor y «Descargar todo» en ZIP. **Merchandising en pestaña propia** (junto a Vehículos y Material) con **pedidos al proveedor** y permisos de merch por persona (v3.31).
- **Ventas de merch por concierto**: se apuntan en cada hoja de ruta y se descuentan del stock (se pueden corregir).
- **Rooming de la banda** (se copia al hotel de cada hoja de ruta) y **merchandising** por banda: productos, foto, precio, stock por talla, aviso de stock bajo, valor del stock y CSV. El coste y el margen solo los ven la oficina y los editores.
- **DNI de los miembros** (número, caducidad y foto de las dos caras): solo lo ven la oficina y quien edita la banda.
- **Guía interactiva de toda la app** (botón «?»): 12 capítulos, más de 100 pasos, adaptada a cada rol.
- **Hoja de ruta más completa**: técnica del recinto (corriente, límite de sonido, FOH, equipo del local, efectos), show y setlist, prensa, seguridad y emergencias (112 y urgencias cercanas), merch (quién vende, comisión, puesto), tipos de pase en invitados y contacto de emergencia de cada componente.
- **Todos los bloques plegados de serie**; en los formularios, tick informativo verde (completo) o amarillo (falta algo). Se puede guardar igualmente: solo avisa de lo que falta. **Viajes** comprueba que cada ciudad o dirección existe y la confirma.
- **Diseño más limpio y ordenado**: cabecera baja, títulos más contenidos, secciones plegables en los formularios, filtros en una fila deslizable y opciones secundarias en el menú «⋯».
- **Stage plot profesional** a pantalla completa (117 elementos, etiquetas, colores, leyenda, plantillas, PNG/SVG) y **plano de iluminación** adjunto al rider.
- **Notificaciones** en el móvil y el ordenador (Ajustes → Notificaciones). Con la app cerrada, push gratis con FCM y GitHub Actions (ver «Notificaciones push»).
- **Buscador de lugares con Google Maps** (gratis) y parkings según las medidas del vehículo.
- **Parkings según el vehículo:** el buscador comprueba altura, anchura, longitud y peso máximos de cada parking con las medidas del vehículo.
- **Técnica del recinto (v3.52):** mesa de sonido, mesa de luces y casillas con el nombre que quieras («+ Añadir casilla»); salen en la hoja y en el PDF.
- **Contra rider de la sala o del festival** en cada hoja de ruta (Editar → Técnica del recinto): PDF de hasta 10 MB que ve y abre todo el que ve la hoja; en la hoja impresa sale su nombre. El apartado «Rider» de esa fecha abre directamente este PDF (v3.51.1).
- **Preproducción** de cada evento (solo la oficina): checklist por fases con responsable, fecha límite y notas, en una pestaña antes de la hoja de ruta.
- **Autorrelleno** de hojas pegando un texto o un correo, que **aprende** las etiquetas de cada oficina; buzones de la oficina para Gmail (solo lectura).
- **Riders** por banda, **por familias** (sonido, luces, vídeo, hospitality y general) con sus apartados dentro: lista de canales, **stage plot** dibujado, contactos y PDF adjunto; se vinculan a las hojas. **Enlace para el técnico de la sala** (v3.35): se abre sin cuenta, solo lectura y con la imagen de la oficina, y se actualiza solo. Contactos y horarios arriba y bloques desplegables también para el técnico (v3.37). Cabeceras con el color de la oficina, texto justificado, **tipo de letra a elegir** y PDF sin bloques partidos (v3.36). **Portada con imagen, título y subtítulo, pie «Página N de M · banda · oficina», opciones de diseño del PDF y vista previa en el editor** (v3.50). Todos los PDF (rider, hoja de ruta, tour book, tour party) llevan el pie «Página N de M · banda · oficina» (v3.50.1; en Safari, Firefox, iPhone y iPad la app reparte las hojas ella misma, v3.50.2).
- **Permisos por persona** en cada banda: hojas, ficha, riders y economía.
- **Seguridad y RGPD:** registro de actividad, borrado protegido, enlaces que caducan, dispositivo compartido, descargar mis datos y darse de baja.
- **Permisos económicos:** el responsable decide qué datos de dinero ve cada banda.
- **Simulación** para el administrador (se crea y se borra con un botón).
- **Seguridad:** App Check con reCAPTCHA, copia de seguridad semanal cifrada (`.github/workflows/copia.yml`, secreto `COPIA_CLAVE`) y medidor de espacio para el administrador.
- **Política de privacidad:** página pública `privacidad.html`, enlazada desde la entrada, Ajustes y el formulario del promotor.
- **Formulario del promotor:** enlace por Gmail (con hilo) para que el promotor rellene los datos de la fecha sin registrarse; la oficina decide qué ve y qué rellena (nunca dinero), revisa y aplica a la hoja y a la preproducción, y le manda la copia.
- **Pestaña Preproducción** (responsable y editores): todas las fechas por cerrar con su checklist y el estado del formulario.
- **Hoja impresa a medida:** orden de los bloques y cuáles se incluyen (de serie, todos los que tienen datos); vale también para el PDF, el tour book y el texto para WhatsApp.
- **Tiempo del día del concierto** en la hoja de ruta y en la impresa: cielo, temperaturas, lluvia, viento, puesta de sol y el tiempo a la hora del concierto (Open-Meteo, gratis, hasta 16 días antes).
- **Vehículos y Material** (dos pantallas): flota con avisos de ITV y seguro e inventario. Cada ficha es de la oficina o de uso exclusivo de una banda (solo la ven esa banda y la oficina). Asignación a cada fecha con aviso de choques y lista de carga para la banda.
- **Marca:** logo ámbar (foco que ilumina la ruta en «S», v3.48), eslogan «Toda la banda, en una mano.» y animación de entrada de cada oficina (sin la «S», v3.51), seguida de una pantalla con el logo de la oficina o de las bandas del integrante; al tocar, Hojas de ruta.
- **Nombre de los PDF (v3.48–3.49):** qué es · banda · (ciudad o bolo en la HDR) · fecha. En la HDR es la fecha **del día del evento**, en el tour book **la primera y la última de la gira** («12-12-2026 al 19-12-2026»); en el resto, la de exportación. P. ej. «HDR - Los Acoples - Valladolid - 12-12-2026».
- **Enlaces a Google Maps en la HDR (v3.49):** en pantalla y en el PDF, las direcciones (recinto, descarga, hotel, lugares cercanos, hospital) se pueden pulsar; cada viaje enlaza la ruta origen → destino y hay ruta «Hotel → recinto» en el recinto y en el hotel.
- **Guía interactiva** la primera vez que se entra (botón **?** para repetirla) y **personalización**: logo, portada, estética y color de cada oficina y cada banda, y **tipo de letra y alineación** de la oficina (toda la app y los PDF; el rider puede tener los suyos). Cada **integrante de banda** puede poner su propia apariencia (colores, letra y alineación) en Ajustes; empieza con la de la oficina.
- **Seguridad:** bloqueo con huella, cara o Windows Hello (*Ajustes → Seguridad*). Al cerrar sesión se borran los datos del dispositivo. Política CSP.
- **Hojas de ruta** por banda: recinto con mapa, promotor, horario (plantilla de concierto), viajes, hotel y rooming list, catering, backline, merch, invitados, contactos, lugares y notas. Duplicar, mover de banda, PDF, compartir y calendario.
- **Finanzas privadas y liquidación** (caché, taquilla, merch, gastos, resultado) y **resumen económico** por banda y periodo: solo la oficina.
- **Advance** de cada bolo (checklist), **calendario mensual**, **banner de hoy**, **novedades**, **tiempo previsto**, **documentos**, **tour book en PDF**, **calendario .ics de la gira** y **copia de seguridad**.
- **Novedades de cada versión dentro de la app** (Ajustes → «Ver las novedades de cada versión», `#/novedades`): se leen de `CAMBIOS.md`, la última abierta y marcada como instalada, sin los detalles de las pruebas automáticas. Funciona sin conexión.
- **Calculadora de viajes** (km, tiempo, combustible, peajes, coste por persona, paradas, **paradas de descanso**, tiempos ajustados a Google Maps, furgoneta a 100 o a 120 km/h y botones para abrir la ruta en Google Maps o Waze, (p. ej. 3 × 30 min o 2 × 30 min + comida de 1 h), rutas guardadas por oficina).
- **Personas y permisos** (v3.42, Más, solo el responsable): todo el equipo y los integrantes de todas las bandas, con qué ve y qué edita cada uno. Es el único sitio donde se cambian los permisos (v3.43) y, desde v3.46, el único donde se ven: en la ficha de la banda y en Mi oficina solo sale el rol de cada persona.
- **Presskits de las bandas** (v3.43): en Mi oficina, uno por banda (crear, editar, borrar). La banda no lo ve salvo permiso.
- **Directorios** (v3.43): cada integrante tiene «Directorio» en su menú con el de su banda; la oficina ve el suyo y el de cada banda en pestañas, y puede compartir el suyo (solo lectura) con las bandas que elija.
- **Directorio de sitios de cada banda** (v3.41): igual que el de la oficina pero propio de la banda; sus integrantes lo ven y lo editan por defecto (el responsable puede quitarlo por persona).
- **Directorio de la oficina**: hoteles, salas, festivales, locales de ensayo y restaurantes, con notas, valoración y etiquetas. Se importa desde Google Maps (Takeout: CSV de listas y «Saved Places.json»; KML de My Maps; enlaces pegados) y se exporta a CSV.
- **Lugares cercanos** (restaurantes, hoteles, puntos de interés, farmacias, gasolineras, tiendas de música…) con enlace a **Google Maps**.
- **Autocompletar viajes y billetes**: billetes en PDF (se leen en el dispositivo, también sin conexión) y reservas de Gmail (localizadores, vuelos, trenes, hoteles, fechas, horas, origen, destino, pasajeros…).
- Funciona **sin cobertura**. Tema claro/oscuro.

---

## 1. Firebase (ya tienes el proyecto `stage-pilot-91387`)
1. **Authentication → Método de acceso →** activa **Google**.
2. **Firestore Database →** créala en modo **producción**, ubicación Europa.
3. **Firestore → Reglas →** pega el contenido de `firestore.rules` → **Publicar**.
   ⚠️ Es obligatorio volver a publicarlas: han cambiado respecto a la versión anterior.

`js/config.js` ya lleva tu configuración y tu correo de administrador (el mismo que va en `firestore.rules`).

## 2. Publicar la app
### Opción A (recomendada): Firebase Hosting + GitHub
1. Sube el contenido de esta carpeta a un repositorio de GitHub (p. ej. `stage-pilot`).
2. Firebase → ⚙️ → **Cuentas de servicio** → *Generar nueva clave privada*.
3. GitHub → repositorio → **Settings → Secrets and variables → Actions**:
   - *Secrets* → `FIREBASE_SERVICE_ACCOUNT` = contenido completo del JSON.
   - *Variables* → `FIREBASE_PROJECT_ID` = `stage-pilot-91387`.
4. Cada vez que subas cambios a `main` se publica en **https://stage-pilot-91387.web.app**.

### Opción B: GitHub Pages
Repositorio → Settings → Pages → rama `main` / raíz. Después, en Firebase → Authentication → **Configuración → Dominios autorizados**, añade tu dominio `….github.io`.

Dirección actual: **https://app.stagepilot.es** · instalar: **https://app.stagepilot.es/instalar.html** (reconoce el dispositivo y la instala con un toque donde el navegador lo permite) (dominio propio, archivo `CNAME` en el repositorio, HTTPS forzado en Settings → Pages).

## 3. Primer uso
1. Abre la web → **Entrar con Google** con tu correo de administrador.
2. **Más → Oficinas y personal → Nueva oficina.** Con el selector de arriba eliges qué oficina estás gestionando.
3. En esa oficina, **añade a su responsable** (correo de Google, nombre y rol). Desde ese momento puede entrar y añadir a sus compañeros.
4. **Bandas → Nueva banda.** Ábrela → **Enlace de invitación → Enviar** (WhatsApp, correo…) a los miembros de esa banda.
5. Crea las **hojas de ruta** eligiendo la banda.

## 4. Gmail (autocompletar)
1. <https://console.cloud.google.com> con el proyecto `stage-pilot-91387` → **APIs y servicios → Biblioteca → Gmail API → Habilitar**.
2. **Pantalla de consentimiento OAuth** → *Externo* → modo **Prueba** → añade como *usuarios de prueba* los correos de las oficinas que lo vayan a usar.
3. Google avisará de «app no verificada»: es normal en una app privada → *Continuar*.

## 5. (Opcional) Google Places
Cada oficina puede poner su clave de **Places API (New)** en *Más → Mi oficina* para tener resultados de Google con valoraciones. Google da un cupo gratuito mensual pero exige cuenta de facturación. Sin clave, el buscador usa OpenStreetMap gratis y todo se abre igualmente en Google Maps.

## Importar tus listas de Google Maps
1. <https://takeout.google.com> → «Deseleccionar todo» → marca **Guardado** (y, si quieres, **Maps (tus sitios)**) → exportar.
2. Descomprime el .zip: en *Takeout/Guardado* hay un **.csv por lista**; los destacados están en *Saved Places.json*.
3. En la app: **Directorio → Importar de Google Maps** → elige los archivos → revisa → **Importar**.

## Vista previa (modo demo)
`./build_demo.sh` (o copiar la carpeta y añadir `js/demo-flag.js` en `index.html`) genera una versión con datos de ejemplo y sin Firebase, para probar la app con cualquier rol.

## Límites del plan gratuito
Firestore: 1 GiB de datos, 50 000 lecturas y 20 000 escrituras al día. Sin Firebase Storage: riders y documentos van como enlaces (Drive, Dropbox…).

## Estructura
```
index.html, manifest.webmanifest, sw.js   → app instalable y offline
css/estilos.css                            → diseño (móvil, tablet, escritorio, impresión)
js/config.js                               → configuración de Firebase y administrador
js/db.js                                   → datos, roles por oficina y banda, enlaces de invitación
js/geo.js · js/gmail.js · js/export.js     → mapas/rutas/lugares · Gmail · PDF/compartir/calendario
js/views/*.js                              → pantallas (eventos, grupos=bandas, oficina, usuarios, viajes, lugares, gmail, ajustes)
firestore.rules                            → seguridad: roles, oficinas, bandas y enlaces
tests/reglas/ataque.mjs                    → ataques contra las reglas en el emulador (debe dar «TODO BIEN»)
PROMPT_MT.md                               → prompt maestro + protocolo de revisión
CAMBIOS.md                                 → registro de versiones y revisiones
```

## Publicar una actualización
Cambia `VERSION` en `sw.js` y `APP_VERSION` en `js/config.js` → sube a GitHub. Los dispositivos se actualizan solos.

## Notificaciones push (con la app cerrada)
Ya está configurado:
- La clave pública de push está en `VAPID_KEY` de `js/config.js` (Firebase → Cloud Messaging → Certificados push web).
- El proceso `.github/workflows/avisos.yml` se ejecuta cada 15 minutos y entra en Google Cloud **sin claves**. Usa Workload Identity Federation: el grupo `github` con el proveedor `stage-pilot`, limitado a este repositorio, que suplanta a `firebase-adminsdk-fbsvc`. No hay ningún secreto guardado.
- Para probarlo a mano: GitHub → Actions → «Avisos push» → Run workflow. Con `prueba = 1` solo calcula, sin enviar.
- Alternativa con clave: el secreto `FIREBASE_SERVICE_ACCOUNT`, con el JSON de la cuenta de servicio.

## Pruebas
- `scripts/build-demo.sh` crea la vista previa (modo demo, sin Firebase) en `.demo/`.
- `scripts/test.sh` lanza las pruebas de extremo a extremo (Playwright + Chrome) contra la demo. Deben terminar en «TODO EN VERDE». Funciona en Linux y en **Windows** (desde Git Bash o PowerShell: `& "C:\Program Files\Git\bin\bash.exe" scripts/test.sh`); necesita Python con `playwright` (`py -m pip install playwright`) y Chrome, que se busca solo (`tests/e2e/entorno.py`, o la variable `SP_CHROME`).
- `CLAUDE.md` resume la arquitectura, las reglas de trabajo y cómo publicar, para que cualquier sesión de Claude empiece con todo el contexto.
