# PROMPT MAESTRO — «Stage Pilot»
App privada de producción de eventos y hojas de ruta para oficinas y sus bandas

> Copia este prompt entero en Claude (o Claude Code con el repositorio de GitHub) cada vez que quieras regenerar, ampliar o revisar la app. Al final hay un protocolo de revisión que debe ejecutarse **después de cada cambio**.

---

## 1. Rol y objetivo

Actúa como desarrollador sénior full-stack y experto en producción de giras y eventos musicales en España. Construye **Stage Pilot**, una aplicación privada (no pública, solo por invitación) para que varias oficinas de management gestionen la producción de conciertos y giras de sus bandas: hojas de ruta de los grupos, viajes, alojamiento, horarios, contactos y lugares de interés.

El código debe ser completo, funcional, comentado en español y listo para desplegar sin pasos ocultos.

## 2. Plataformas (obligatorio)

Debe funcionar igual en **Windows, Mac, Android, iPhone e iPad**:
- Formato **PWA** (web instalable): un solo código, se instala desde Chrome/Edge (Windows, Mac, Android) y desde Safari → «Compartir → Añadir a pantalla de inicio» (iPhone/iPad).
- Diseño responsive: móvil vertical, tablet (iPad horizontal y vertical) y escritorio.
- iOS: `viewport-fit=cover`, márgenes `safe-area-inset`, `apple-touch-icon` en PNG 180×180, inputs a 16 px como mínimo (para evitar el zoom automático), nada de APIs no soportadas por Safari sin alternativa.
- Funcionar **sin cobertura** (furgoneta, recintos, aviones): caché offline de la app (service worker) y de los datos (caché persistente de Firestore). Al volver la conexión se sincroniza solo.
- Temas claro y oscuro.

## 3. Tecnología y alojamiento gratuito

- Frontend: HTML + CSS + JavaScript (módulos ES), sin paso de compilación, para que se pueda editar desde el móvil o con Claude Code.
- Backend: **Firebase plan Spark (gratis)**: Authentication (inicio de sesión con Google) + Cloud Firestore.
- Alojamiento: **Firebase Hosting** (recomendado: el inicio de sesión con Google funciona mejor en iPhone/iPad cuando la web está en el mismo dominio que Firebase Auth). Alternativa: GitHub Pages. Código fuente en un repositorio de GitHub. Hoy está en GitHub Pages con dominio propio: https://app.stagepilot.es (CNAME, HTTPS forzado).
- No usar Firebase Storage (en proyectos nuevos exige plan de pago). Los documentos se guardan como enlaces (Drive, Dropbox…).
- Mapas y rutas sin coste: enlaces y mapas incrustados de **Google Maps** (sin clave), geocodificación con Nominatim (OpenStreetMap), cálculo de rutas con OSRM, búsqueda de lugares con Overpass (OpenStreetMap). Opcional: clave de **Google Places API (New)** para resultados de Google (tiene cupo mensual gratuito, pero exige cuenta de facturación en Google Cloud).

## 4. Usuarios, roles y permisos (oficinas → bandas)

| Nivel | Rol | Qué puede hacer |
|---|---|---|
| Global | **Administrador** (Guille) | TODO en todas las oficinas; crea y borra oficinas; decide el rol de cualquier persona (pantalla «Usuarios y roles») |
| Oficina | **Responsable de oficina** | Todo en su oficina + añadir y quitar compañeros y decidir qué ve y qué edita cada persona (solo dentro de su oficina) |
| Oficina | **Editor de oficina** | Por defecto ve y edita todo; el responsable puede quitarle apartados o dejárselos solo para ver |
| Banda | **Integrante de banda** | Por defecto ve su banda (sin DNI) y no edita; el responsable decide por persona qué ve y qué edita |

- **Personas y permisos (v3.42):** en Más, solo para el responsable (y el administrador), `#/personas` reúne a todo el equipo de la oficina y a los integrantes de todas sus bandas, con su tabla Ve / Edita. Desde v3.43 es el único sitio con tablas de permisos (Mi oficina y la ficha de banda solo muestran un resumen). Por defecto los integrantes no ven DNI ni presskit. Presskits de las bandas en Mi oficina (uno por banda, con borrar). Los bloques plegables recuerdan lo abierto mientras no se cambia de pantalla.
- **Permisos por persona y apartado (v3.40):** solo el responsable (o el administrador) marca para cada persona **Ve / Edita** por apartado: hojas y preproducción, riders, ficha de banda, vehículos y material, presskit, merchandising, DNI, viajes, directorio y finanzas (personal de oficina: `staff/{email}.permisos`; integrantes: `lectores/{email}.permisos`; claves «apartado» = edita y «apartadoVer» = ve; «economia» solo para integrantes). Sin nada guardado vale el valor por defecto de cada rol. Las reglas usan `veOfS()`, `editaOfS()`, `verSec()` y `permisoBanda()`. El rol antiguo «consulta» se migra a editor de oficina con todo en solo ver; el rol de banda «editor» ya no se ofrece (los que lo tienen conservan sus permisos). Interfaz: `js/permisos.js`. Desde v3.46 el resumen «edita… · no ve…» solo aparece en Más → Personas y permisos; en la ficha de la banda y en Mi oficina se muestra únicamente el rol.

- Una oficina tiene varias bandas. Ninguna oficina ve ni toca otra oficina.
- **Acceso de miembros por enlace directo de banda** (token secreto aleatorio). Al abrirlo, la persona entra con Google y queda como **integrante** de esa banda. Lo que ve y edita lo decide después el responsable de la oficina.
- «Cambiar enlace» invalida el anterior. La oficina puede quitar miembros y cada miembro puede salir de la banda.
- Una persona puede estar en varias bandas u oficinas (selector de oficina en la cabecera).
- Cada hoja de ruta pertenece a una banda (festivales: duplicar).
- Todo se aplica en las **reglas de seguridad de Firestore**, no solo en la interfaz: nadie puede subirse el rol a sí mismo ni escribir fuera de su ámbito. Un editor de oficina no puede añadirse a sí mismo a una banda ni dar el rol antiguo «editor de banda» (solo el responsable). Los campos que puede escribir cualquiera con sesión (registro, avisos) tienen tamaño máximo. Los avisos push respetan qué apartados ve cada persona. `tests/reglas/ataque.mjs` lanza ataques contra las reglas en el emulador (v3.46.2). Desde v3.47 invita a una banda (correo o enlace general, `privado/invitacion`) solo el responsable o un editor con permiso de bandas que ve todos los apartados que vería un integrante nuevo (`invitaOf` en las reglas, `invitaBanda` en db.js); el color de la banda solo admite #hex.
- Las finanzas van en una subcolección privada que solo leen el administrador y la oficina (responsable o editor).

## 5. Funcionalidades

### 5.1 Bandas
Ficha de cada banda: nombre, estilo, color identificativo, contacto principal, componentes y equipo técnico (nombre, función, teléfono, dieta/alergias), notas de rider técnico y de hospitality, enlaces a rider, plano de escenario y input list.

### 5.2 Eventos / Hojas de ruta (núcleo)
Cada fecha es una hoja de ruta (day sheet). Tipos de día: concierto, viaje, día libre, ensayo, promo/prensa, festival. Estados: provisional, confirmado, cancelado. Puede incluir uno o varios grupos (festivales).

Campos:
- **General**: fecha, título, ciudad, tipo, estado, grupos.
- **Recinto**: nombre, dirección (con mapa y botón a Google Maps), aforo, acceso de carga y descarga, parking, wifi, contacto del recinto.
- **Promotor / organización**: nombre, teléfono, correo.
- **Horario** del día (lista ordenable): salida del hotel, llegada, carga, montaje, prueba de sonido, apertura de puertas, teloneros, cambio, show, curfew, desmontaje…
- **Viajes**: tramos con tipo (furgoneta, coche, avión, tren, autobús), origen, destino, salida, llegada, localizador, nº de vuelo/tren, pasajeros, distancia, duración y notas.
- **Hotel**: nombre, dirección, check-in, check-out, localizador, habitaciones (rooming list), teléfono.
- **Catering y dietas**, **backline**, **lista de invitados**, **merchandising**.
- **Contactos del día**.
- **Lugares guardados** (restaurantes, farmacias, gasolineras… desde el buscador).
- **Notas** generales.
- **Finanzas (privado)**: caché, condiciones, gastos, notas — solo admin/editor.

Bloques añadidos en v3.6: técnica del recinto (corriente, límite de sonido, posición FOH, equipo de sonido y luces/vídeo del recinto, efectos permitidos, seguridad y barrera, enlace a la ficha técnica y, desde v3.45, el contra rider de la sala o del festival en PDF —hasta 10 MB, en `eventos/{eid}/contrarider/p0…pN` por trozos, con `contraRider = {nombre, bytes, partes}` en la hoja; lo lee quien ve la hoja y lo cambia quien la edita; se copia al duplicar la hoja y se mueve si cambia de banda—); show (duración del set, intro/bases/click, setlist numerado); hospitality con duchas/toallas y dietas/buyout; merch con quién vende, comisión de la sala y puesto; prensa y promoción; seguridad y emergencias (hospital, responsable de seguridad, evacuación, 112 y botón de urgencias cercanas); invitados con tipo de pase y quién lo pide; componentes de banda con email y contacto de emergencia.
- Contra rider en la hoja (v3.51.1): el apartado «Rider» (`#rider-hoja`) con `ev.contraRider` muestra «Ver el contra rider de la sala» (`[data-cr-abrir]`, mismo manejador que `#cr-abrir` de Técnica del recinto) y el rider de la banda como botón secundario.
- Técnica del recinto (v3.52): `venue.mesaSonido`, `venue.mesaLuces` y la lista `tecnicaExtra` [{nombre, valor}] (LISTAS en `js/catalogos.js`, en `permitidos` de la hoja); en la hoja, en `export.js` (apartado `tecnica`), en `formcampos.js` (solo las mesas) y en `autorrelleno.js`. Prueba: `tests/e2e/v83_test.py`.
- Hoja en la app (v3.52.1): `#viajes-hoja` es el primer apartado de `#panel-hoja`; el PDF sigue `ordenHoja()`. Prueba: `tests/e2e/v84_test.py`.
Acciones: duplicar evento, imprimir/guardar PDF con diseño de hoja de ruta, compartir como texto (WhatsApp, correo…), añadir al calendario (.ics), abrir la ruta en Google Maps. Desde v3.49, en pantalla y en el PDF (`enl()` en `js/export.js`, clase `p-mapa`) las direcciones son enlaces a Google Maps, cada viaje enlaza su ruta origen → destino (`modoViaje()` en `js/geo.js`) y hay ruta «Hotel → recinto»; el PDF de la HDR se llama con la fecha del evento (`nombrePdfDia()` en `js/impresion.js`) y, desde v3.49.1, el tour book con la primera y la última fecha (`nombrePdfFechas()`).

### 5.3 Calendario / listado
Lista de próximos eventos agrupados por mes, filtro por grupo, tipo y estado, buscador, y colores de estado (pasado, hoy, próximo). Vista de gira: secuencia de fechas de un grupo con distancias entre ciudades.

### 5.3 bis Directorio de la oficina
- (v3.43) «Directorio» también en el menú de los integrantes (su banda). Pestañas Oficina · bandas para la oficina. Compartir el directorio de la oficina con una banda: `grupos/{gid}.dirOficina` (solo lo cambia quien edita el directorio de la oficina); el integrante se apunta en `oficinas/{oid}/dirAcceso/{correo}` con `gid` y las reglas (`accesoDirOf`) le dejan leer mientras siga compartido y tenga «Ve» directorio. Solo lectura.
- (v3.41) Cada banda tiene además su **directorio de sitios** (`oficinas/{oid}/grupos/{gid}/directorio`), en `#/directorio?banda=<id>` y desde la ficha de la banda. Permiso de banda `directorio`/`directorioVer`: por defecto los integrantes **ven y editan**; la oficina entra con su permiso de directorio. En la ficha de la banda, el nombre va junto a la foto y el resto de datos debajo, a todo lo ancho.
Base de datos de hoteles, salas, festivales, locales de ensayo y restaurantes. Cada ficha guarda contacto, teléfono, email, web, enlace de Google Maps, aforo, fechas, precio, valoración, etiquetas, técnica y notas, y tiene una bitácora de notas con fecha y autor. Incluye filtros y buscador. Se importa desde Google Maps (CSV de Google Takeout, Saved Places.json, KML de My Maps y enlaces), con vista previa, tipo detectado automáticamente y aviso de duplicados. Se exporta a CSV. Se usa para rellenar el recinto y el hotel de una hoja de ruta. Lo ve la oficina y lo editan el responsable y el editor.

### 5.4 Calculadora de viajes
Origen, destino y paradas intermedias (buscador de ciudades/direcciones). Calcula kilómetros y tiempo estimado por carretera (OSRM, multiplicado por `AJUSTE_TIEMPO` = 0,92 de `js/geo.js` para coincidir con Google Maps sin tráfico; de serie en coche; «Furgoneta a 100/120 km/h» limita la velocidad en cada trozo (de las anotaciones de OSRM se deduce el límite = velocidad / 0,8 y, si pasa del máximo, ese trozo se alarga en proporción); remolque y bus suman +25/35 %; botones «Abrir en Google Maps» y «Abrir en Waze»), coste de combustible (consumo l/100 km × precio), peajes y dietas manuales, coste por persona. **Paradas de descanso** (cuántas, descanso o comida, y minutos de cada una; atajos «3 × 30 min» y «2 × 30 min + comida 1 h»; en ida y vuelta cuentan en cada sentido): el tiempo estimado las suma y separa conducción y paradas; se recuerdan en el dispositivo y se guardan con la ruta. Factor de velocidad para furgoneta cargada. Botón «Abrir en Google Maps» y «Añadir este tramo a la hoja de ruta».

### 5.5 Buscador de lugares
Alrededor del recinto, del hotel o de una dirección: restaurantes, cafeterías, hoteles, puntos de interés, farmacias, gasolineras, supermercados, tiendas de música, hospitales. Resultados con distancia, enlace a Google Maps y botón para guardarlo en la hoja de ruta.

### 5.6 Autocompletar viajes y billetes
Solo para admin/editor. **Billetes en PDF** (v3.58): subir uno o varios PDF (avión, tren, autobús, tarjeta de embarque, hotel); se leen en el dispositivo con pdf.js (`js/billetes.js`, copia en `js/vendor/pdfjs`, sin conexión) y se proponen tramo u hotel con el mismo formulario que los correos. El PDF no se sube ni se guarda. **Gmail:** Conectar Gmail (permiso de **solo lectura**), buscar correos de reservas (vuelos, trenes, hoteles, confirmaciones de bolo) y extraer automáticamente: localizadores, nº de vuelo/tren, fechas, horas, hoteles, direcciones, teléfonos. Mostrar lo detectado para revisarlo y elegir qué se aplica a la hoja de ruta. Nunca guardar correos completos ni el token de acceso en la base de datos.

### 5.7 Oficinas y personal
Administrador: crear/borrar oficinas y nombrar a su personal. **Solicitudes:** una persona sin acceso puede pedir una oficina (nombre, su nombre, nota); queda «pendiente» hasta que el administrador la aprueba (se crea la oficina y la persona queda como responsable, en una sola escritura atómica) o la rechaza con motivo. Reglas: cada uno solo escribe su propia solicitud y siempre como pendiente. Oficina: editar sus datos (nombre, contacto y logo para el pie de las hojas impresas, clave opcional de Google Places). En cada banda: enlace de invitación (mostrar, enviar, copiar, cambiar) y lista de miembros con «quitar acceso».

### 5.8 Ajustes
**Seguridad:** bloqueo opcional con biometría del dispositivo (WebAuthn, autenticador de plataforma, verificación de usuario obligatoria), al abrir y tras X minutos sin uso, ocultando los datos antes de pintarlos. Tema, precio del combustible y consumo por defecto, instalación, nota de privacidad, versión y cuenta. **Novedades de cada versión dentro de la app** (`#/novedades`, leídas de `CAMBIOS.md`, la última abierta y marcada como instalada; sin detalles de pruebas), nunca un enlace a GitHub.

### 5.9 Guía interactiva y personalización
- Tour paso a paso dentro de la app: la primera vez que entra cada persona, adaptado a su rol. Cambia de pantalla, resalta cada elemento y se reabre con un botón «?» y desde Más.
- Personalización por oficina y por banda: logo y portada subidos y reducidos en el dispositivo (WebP, guardados en la ficha, sin servicios de pago); 8 estéticas, color de acento libre, tipografía de títulos y, desde v3.38, **tipo de letra y alineación** de la oficina (`LETRAS` y `ALINEAR` en `js/marca.js`, lista única; se aplican con `--letra`/`--estirar`/`--alinear`/`--guiones` vía `variables()`/`varsTexto()`; el rider guarda `letra`/`alinear` propios con las mismas listas, vacío = la de la oficina, `alinear` sin guardar = justificado). La oficina tematiza la app y sus bandas la heredan; cada banda puede tener la suya en su ficha, pero sus miembros ven la app con la marca de la oficina (marca blanca, v3.33). Desde v3.44 cada integrante de banda puede poner **su propia apariencia** en Ajustes (mismo `editorMarca` con `imagenes:false`; estética, acento, títulos, letra, alineación y colores), guardada en `usuarios/{correo}.apariencia` (null = la de la oficina) y aplicada encima de la marca de la oficina en `identidadActiva()`; no se aplica en «ver como» ni a los PDF. El logo aparece en la cabecera, las fichas, las hojas y la impresión.

### 5.8b Formulario del promotor y pestaña Preproducción
- Pestaña `#/preproduccion` (solo `editaOf` de la oficina en vista de oficina; sustituye a Lugares en la barra, que pasa a Más).
- Plantilla: `oficinas/{oid}/ajustes/formulario` {campos: {clave: no|ver|pedir}, pre, preguntas, intro, asunto, cuerpo, dias}. Catálogo en `js/formcampos.js` (sin dinero).
- Enlace: `formularios/{token}` (32 caracteres aleatorios) con marca, evento, campos (snapshot), pre, preguntas, caduca, estado (enviado → respondido → revisado), gmail {threadId, para}. Página pública `formulario.html#token` (`js/promotor.js`), sin sesión.
- Reglas: el promotor solo `get` mientras no caduque ni esté revisado, y `update` de respuesta/respondidoAt/estado. La oficina crea, lista (filtro oficinaId), cambia y borra.
- Envío por Gmail con permiso `gmail.send` (`tokenGmail(..., enviar=true)`, `enviarCorreo` en js/gmail.js); sin permiso, `urlRedactarGmail`. Aviso push en scripts/avisos.mjs (tipo preproduccion).

### 5.8c Seguridad, copias y espacio
- App Check (reCAPTCHA de Google Cloud / Fraud Defense, solo clave pública `APPCHECK_KEY` en js/config.js), en db.js y js/promotor.js; TTL 24 h. **Aplicado en Cloud Firestore desde el 4/12/2026**; Authentication sigue en «Supervisión» porque la app secundaria `gmail-oficina` (db.js) inicia sesión sin App Check. Para volver atrás: Firebase → App Check → APIs → Cloud Firestore → ⋮.
- Copia semanal: `scripts/copia.mjs` + `.github/workflows/copia.yml` (WIF sin claves). Cifra con AES-256-GCM y `COPIA_CLAVE`; artefacto 90 días. Escribe `sistema/espacio` (solo lo lee esSuper), que pinta Ajustes. Restaurar: workflow_dispatch acción «restaurar» + run id + SI.

### 5.8d Invitaciones, ver como, colores y tour party (v3.27)
- Invitación personal por correo (js/invitaciones.js, js/correo.js): la oficina crea `oficinas/{oid}/grupos/{gid}/lectores/{email}` con `rol`, `permisos`, `miembroId` (une la cuenta con su nombre de `miembros`), `invitadoEn`, y `bandasIdx/{email__oid__gid}` para que la persona encuentre la banda al entrar. Solo vale entrar con ESE correo. La persona solo puede escribir `entroEn` en su ficha. Personal de oficina: `añadirStaff` + correo; `invitadoEn` en staff.
- Gmail con adjuntos (`enviarCorreo({adjuntos})`, varios destinatarios) desde el remitente de la oficina (plantilla del formulario).
- «Ver como» (solo admin): `state.como` y getters en db.js simulan los permisos de un perfil; se guarda en sessionStorage y se recarga. Perfiles de prueba en js/perfiles.js (`prueba.*@simulacion.invalid`).
- Colores de la oficina (`marca.colores`: cab, cab2, claro{fondo,tarjeta,borde,texto,texto2,enlace}, oscuro{…}) con aviso de contraste; `--sobre-cab` pone el texto de la cabecera claro u oscuro.
- Tour party: `grupo.tourParty = {ids, extra}`; PDF propio sin librerías (js/pdfsimple.js) con campos a elegir (contacto, dieta, DNI solo si `veDni`); envío por Gmail con el PDF adjunto. En la hoja, `ev.party` (lista) con «Cargar tour party de la banda» y «Añadir de la banda…»; apartado «Tour party» en la impresión.

### 5.8e Instalar y vídeo (v3.28)
- `instalar.html` + `js/instalar.js` + `css/instalar.css`: sin sesión; `beforeinstallprompt` (un toque), guía iOS/iPadOS, Safari Mac (Añadir al Dock), Firefox (usar Chrome/Edge), «quizás ya instalada»; QR propio (`scripts/qr.py`, sin librerías) en `icons/qr-instalar.svg`. `manifest.webmanifest` con `related_applications`.
- Vídeo de la web (v3.51, 1:58, solo música): `scripts/video/plato.html` (plató 1920×1080, 10 escenas con rótulos + portada y cierre) y `scripts/video/rodar.py` (graba con el screencast de Chrome la demo dentro del plató; copia antes `plato.html` a `.demo/`); `scripts/video/musica.py` compone la música original (pop-rock en La menor, sin derechos de terceros) y `scripts/video/montar.py` lo junta con ffmpeg (30 fps, H.264) → `web/video/stagepilot-v5.mp4` y `poster.jpg`. Carpeta de trabajo: `SP_VIDEO`. La voz antigua sigue en `scripts/video/voz/` (no se usa).

### 5.8f Comentarios y sugerencias (v3.29)
- Colección `sugerencias/{id}` {texto ≤2000, tipo sugerencia|fallo|otra, email = el de la sesión, nombre, pantalla, version, creadaEn (hora del servidor), estado nueva|leida}. Crear: cualquiera con sesión; leer/borrar/cambiar estado: solo administrador. Aviso push al administrador desde `scripts/avisos.mjs`. Administrador: stagepilot.produccion@gmail.com.

### 5.8g Pasar roles a otro correo (v3.30)
- `js/migrar.js` (solo administrador): para cada `staff` y `lectores` del correo viejo crea el del nuevo (mismo rol, permisos) con su índice (`staffIdx`/`bandasIdx`) y borra los del viejo, en un solo lote.

### 5.8j Rider por familias y enlace para el técnico (v3.35)
- `js/impresion.js` (v3.38, sin base de datos): piezas comunes de todos los PDF: `marcaImpresion()` (colores, letra y estilo de tablas de la oficina), `cabeceraImpresa()`, `cabeceraSuelta()`, `pieImpreso()` y `lanzarImpresion()`. La hoja de ruta (`htmlHoja` en `js/export.js`, para la hoja y el tour book) y el rider (`riderImpreso()` en `js/rider-cuerpo.js`, para la app y `rider.html`) tienen **una sola plantilla** cada uno. Rider impreso (v3.39): `tablaCanales(canales, impreso)` parte la lista en hojas `.canales-hoja` de 32 canales, cada una en su página, con clase `cz-1|cz-2|cz-3` (letra 11,5 / 10 / 8,5 pt) según `tamanoHoja()`, que estima si las 32 filas caben en un A4.
- `js/rider-cuerpo.js` (sin base de datos, lo usan la app y `rider.html`): `FAMILIAS` (sonido, luces, video, hospitality, general), `SECCIONES_BASE` = [título, ayuda, familia] (nueva «Vídeo»), `familiaSeccion(s)` (la guardada en `s.familia` o, en riders antiguos, por el título), `FAM_FIJO` (canales y plot → sonido; miembros → general; contactos y tiempos → `arriba`: desde v3.37 se pintan antes de las familias, en ese orden, y en el editor van en `#r-ed-contactos` y `#r-ed-tiempos` antes de los `fieldset.r-fam-ed`), `familiaAdjunto(a)` (luces/patch → luces, escenario/input → sonido, video → vídeo, otro → general), `ordenRider()` y `cuerpoRider()`, que pinta todo dentro de `.r-texto.r-letra-{letra}` y cada familia como `.caja.r-familia` con sus `.caja` dentro (plegables en la app). v3.36: cabecera `.r-fam-tit` con `--cinta`/`--tinta`, sin iconos; el primer bloque va en `.r-fam-ini` con un `h3.r-fam-tit-print` que solo se ve al imprimir (`break-inside: avoid`), así el título nunca queda solo al pie de página. Textos `.pre` justificados. `LETRAS`/`letraRider(r)`: campo `letra` del rider (app, neutra, clasica, legible, estrecha) → `--r-letra`, que también manda en `#print` y en la copia del técnico.
- Editor: un `fieldset.r-fam-ed[data-sin-tick]` por familia (sin tick propio; sus sub-bloques sí), con `[data-fam-secs]` para sus apartados, `[data-add-sec=familia]` y un selector `[data-s=familia]` en cada apartado que lo mueve de familia. `orden` sigue siendo una sola lista; «Orden de los apartados» la enseña por familias y las flechas cambian con el vecino de la misma familia.
- Enlace del técnico: `js/rider-enlace.js` → `riders_publicos/{token}` = copia `{ oficinaId, grupoId, riderId, publico, rider, banda, oficina: { nombre, contacto, logo, marca }, copiados }` y `/trozos/{adjunto}-{n}` con los planos (campo `d`). El rider guarda el token en `tecnico` (se conserva al guardar y se quita al duplicar). `publicarTecnico()` se llama al crear, en «Actualizar ahora» y tras cada guardado del rider; solo copia los planos nuevos y borra los quitados. Borrar el rider borra la copia.
- `rider.html` + `js/rider-ver.js`: sin sesión, aplica `variables()`/`cssColores()` de la marca de la oficina, cabecera `.cab` con su logo y nombre, `cuerpoRider()` y los planos; `plegables()` (v3.37) pliega cada `.caja > h2:first-child` como en la app; «Imprimir / PDF» con `window.print()`. Reglas `riders_publicos`: leer si `publico` o se ve la oficina/banda; escribir con `permisoBanda(…,'riders')` y `firmado()`. `puede()` de la demo lo imita.
- Colores: `activarEditor()` añade un `.hex-txt` tras cada `input[type=color]`; al escribir un código válido cambia el color y lanza `input`; `vista()` los vuelve a sincronizar.

### 5.8i Marca blanca (v3.33)
- La app parece de cada oficina: `identidadActiva()` en `js/app.js` da `{ nombre, marca, logo }` de `oficinaActiva()`, o, en vista de banda, de `oficinaNombre`/`oficinaMarca`/`oficinaLogo` del primer grupo visible (copiados por `guardarGrupo`/`guardarOficina`). Los miembros de banda ven siempre la marca de la oficina, no la de la banda (la estética de la banda sigue en su ficha).
- `aplicarMarcaActiva()` pone el nombre en `#cab-nombre` (clase `largo` si pasa de 16 letras), `document.title`, `meta theme-color` (vía `aplicarGlobal`), el logo en la cabecera y en `link[rel=icon]`/`apple-touch-icon` (`aplicarIconoPestana`, guarda el original en `data-orig`). `pantalla()` (entrada) devuelve todo a Stage Pilot.
- Stage Pilot queda discreto: «Con Stage Pilot · vX» en Ajustes y «con Stage Pilot» en el pie del PDF. El texto compartido, la invitación a la banda y el tour party usan el nombre de la oficina.
- Entrada (v3.51): `js/inicio.js` pone en `<html>` la clase `intro-de-oficina` o `sin-intro` según `mt.introMarca`; la animación de Stage Pilot no se enseña nunca. Tras entrar, `bienvenida()` en `js/app.js` (solo en `/` o `/eventos`, no con `__spSinIntro` ni «ver como») abre `mostrarBienvenida()` de `js/bienvenida.js`: logo de la oficina (personal) o `gruposVisibles().map(opcionBanda)` (lector); al tocar, `Eventos.filtrarBanda(gid)` y Hojas de ruta. Prueba: `tests/e2e/v82_test.py`.
- Animación de entrada (v3.34): `guardarIntro()` guarda en `mt.introMarca` `{ nombre, logo, cab, acento, tinta, sub }` (no en dispositivo compartido ni en «ver como»; no borra mientras la identidad es aún `APP_NAME`). `introOficina()` en `js/inicio.js` la lee antes de cargar nada y monta `.intro-of` (logo o iniciales con aro animado, nombre, cinta del acento, banda) con `createElement`/`textContent`, colores validados y logo con la misma regla que `imgSrc`. `visible(acento, fondo)` (v3.34.1) sube o baja la luz del acento en HSL, con el mismo tono, hasta contraste ≥ 3 con el fondo. `salir()` vacía localStorage, así que tras cerrar sesión vuelve la de Stage Pilot.
- Límite: el icono y el nombre de la app instalada (manifest) son únicos por dominio, así que la PWA instalada sigue llamándose Stage Pilot; en iPhone, «Añadir a pantalla de inicio» coge el logo de la oficina si está cargado.


### 5.8h Pregunta: chat de consulta (v3.32)
- Ruta `#/pregunta` (`js/views/pregunta.js`) y botón `.cab-pregunta` en la cabecera; también en *Más*. Motor en `js/pregunta.js`: `responder(texto, hoy?)` → `{ texto, bloques: [{ titulo, href, sub, filas: [[etiqueta, valor, 'tel'|'mapa']] }], sugerir }` y `ejemplos()`.
- Sin IA ni red: normaliza el texto, lee fechas relativas (`leerFecha`: hoy, mañana, pasado mañana, ayer, día de la semana, «el 12», «12 de diciembre», 12/12, fin de semana, semanas, meses), busca banda/ciudad/sala/hotel en `eventosVisibles()` y elige el tema por palabras (`TEMAS`: show, prueba, carga, puertas, telonero, fin, comida, hotel, viaje, dirección, parking, wifi, aforo, contacto, backline, merch, invitados, setlist, camerino, emergencias, notas, horario). Además miembros de banda, vehículos (ITV/seguro/matrícula), material y directorio (`directorioActivo()`, solo oficina).
- Solo usa el `state` ya cargado: respeta permisos y reglas sin nada extra. Si nombra algo que no encaja («en Burgos» sin hoja allí) o no entiende, lo dice y ofrece ejemplos. Todo se pinta con `h```; los enlaces de mapa son `google.com/maps/search` (navegación, no fetch: no toca la CSP). La conversación vive en memoria (máx. 60 mensajes). Prueba: `tests/e2e/v63_test.py`.

### 5.9a Orden y bloques de la hoja impresa
`ev.hojaOrden` (lista de claves de `APARTADOS_HOJA` en js/export.js) y `ev.hojaOcultos`. `ordenHoja(ev)` completa claves nuevas; los apartados vacíos no salen nunca. Lo usan la impresión, el tour book y `textoHoja`.

### 5.9b Tiempo previsto
En la ficha de la hoja de ruta (y en la impresa, con lo último consultado): Open-Meteo sin clave, hasta 16 días. Usa las coordenadas del recinto o, si faltan, geocodifica la ciudad. Muestra cielo, mín./máx., lluvia (% y mm), viento y rachas, puesta de sol, el tiempo a la hora del concierto (según el horario) y avisos (lluvia, viento, calor, helada).

### 5.10 Vehículos y material
Dos pantallas en «Más» (`#/vehiculos`, `#/material`). Cada ficha es de la oficina (`oficinas/{oid}/vehiculos|material`) o de uso exclusivo de una banda (`oficinas/{oid}/grupos/{gid}/vehiculos|material`, la leen la oficina y los miembros de la banda; la escribe quien edita la banda). Filtros por dueño; en la hoja de ruta solo se ofrece lo de la oficina y lo de esa banda. Base de datos de vehículos (matrícula, plazas, carga, consumo, propiedad o alquiler, ITV, seguro y revisión con avisos a 30 días, estado) y de material (categoría, marca, modelo, serie, cantidad, flight case, peso, valor, ubicación, estado). Se asignan a cada hoja de ruta con cantidades; avisa de choques el mismo día. La banda ve el vehículo y una lista de carga por flight case. Se integra con la calculadora de viajes y exporta a CSV.

### 5.11 Permisos económicos, seguridad y simulación
- Menú: Bandas, Hojas, Viajes, Directorio, Lugares, Más.
- El responsable decide por banda qué campos económicos ve la banda; se publica una copia (compartido/economia) solo con esos campos y la banda nunca lee privado/finanzas.
- Registro de actividad por oficina (solo añadir, firmado) y registro general del administrador.
- Borrar oficina exige escribir el nombre y borra todo por lotes. Los enlaces de invitación caducan.
- Escrituras firmadas, tamaño máximo de imágenes, anti-clickjacking, modo dispositivo compartido.
- RGPD: aviso de privacidad, descargar mis datos, darse de baja, aviso sobre datos de salud.
- Simulación solo para el administrador con correos .invalid, que se borra con un botón.

### 5.11 bis Parkings y medidas (v3.1)
Vehículos con alto, ancho, largo y MMA. En Lugares → Parkings se elige vehículo (o medidas a mano) y cada parking de OSM se marca cabe / no cabe / sin confirmar con maxheight, maxwidth, maxlength, maxweight, parking=*, hgv; orden y filtro «ocultar los que no caben».

### 5.11 ter Lugares con Google Maps (v3.2)
Fuente por defecto «Google Maps (gratis)»: iframe maps.google.com/maps?q=<categoría> cerca de <punto>&ll=&z=&output=embed + enlace api=1 a la app; debajo, lista OSM para guardar y comprobar medidas. CSP frame-src incluye maps.google.com y www.google.com.

### 5.8k Portada, diseño y vista previa del rider (v3.50)
- Rider: `titulo`, `subtitulo`, `diseno = { portada: no|si, ajuste: cubrir|encajar, textoPortada: todo|datos|nada (v3.54: título y datos, sin título o solo la imagen), posTitulo: abajo|centro|arriba, tamano: normal|pequena|grande, estilo: ''|sencillo|color|cebra, cabecera: si|no, familias: seguidas|pagina }` (listas cerradas en `DISENO` de `js/rider-cuerpo.js`; `disenoRider(r)` descarta lo que no está en la lista) y `pdfOcultos` (claves de `ordenRider` que no salen en el PDF; en la app sí). Lo impreso y la vista previa van siempre en tema claro: el marco de la vista previa (`js/rider-previa.js`) y el de paginar (`js/paginar.js`) fijan `data-tema="claro"`, y `js/app.js` pasa la app a claro en `beforeprint` y la devuelve en `afterprint`.
- La imagen de portada es un adjunto más con `tipo: 'portada'` (`esPortada`, `portadaDe`): mismos trozos y reglas, se copia sola al enlace del técnico y no sale entre los planos. No cuenta en el máximo de 8 adjuntos: las reglas admiten 9 (8 + portada) desde v3.50.3 y el editor limita los planos a 8.
- Pie común de todos los PDF (v3.50.1): `estiloPie(banda, oficina)` y `textoPie()` en `js/impresion.js`; lo usan `riderImpreso`, `imprimir` (HDR) e `imprimirVarias` (tour book, banda solo si es una). El tour party (`pdfTabla` de `js/pdfsimple.js`) escribe «Página N de M · pie» con `pie = banda · oficina`.
- `riderImpreso(r, banda, mh, { previa })` mete un `<style>` con `@page { @bottom-center { content: "Página " counter(page) " de " counter(pages) " · banda · oficina" } }` (texto escapado con `cssTxt`); así el pie sale en todas las páginas, desde la app y desde `rider.html`. La portada es `section.p-rider-portada.prp-{posTitulo}.prp-{ajuste}` (258 mm, salto después).
- `js/paginar.js` (v3.50.2): sin cajas de margen en @page (`sinPieNativo()`: todo lo que no es Chrome/Edge de escritorio o Android, y todo iOS; `window.__spPaginar` lo fuerza en pruebas), `lanzarImpresion` llama a `paginar(#print)` antes de imprimir: pinta una copia en un iframe A4 con las hojas de impresión (`css()` de rider-previa), mide los bloques y mete antes del que no cabe un `.pp-corte` (relleno hasta el final de la hoja con `.pp-pie` y salto) y un `.pp-cab` (14 mm de margen de arriba); en `#print.pp-modo` se anulan los demás saltos y `@page` va con margen 0. El texto del pie sale del `data-pie` del `<style>` de `estiloPie`. `rider-ver.js` pagina al cargar (por si se imprime con el menú del navegador).
- `js/rider-previa.js`: `montarPrevia(marco)` crea un iframe de 794 px (A4) con las tres hojas de estilo, cambiando `@media print` → todas y `@media screen` → nunca, y lo escala al ancho del panel. El editor (`.r-ed-rejilla`) lo pone al lado desde 1200 px y con pestañas `.r-ed-pestanas` (Editar / Vista previa) por debajo. Se repinta 300 ms después de cada cambio (`marcar()`).

### 5.14 Stage plot y adjuntos del rider (v3.4)
js/views/stageplot.js: catálogo ELEMENTOS (117, 11 categorías), svgPlot con estilos en línea y datos saneados, editor a pantalla completa (paleta con buscador, propiedades, asas de giro y tamaño, imán, zoom, deshacer, multi-selección, atajos, leyenda numerada, plantillas, export PNG/SVG). Rider.adjuntos[] (luces, escenario, input, patch, otro) en riders/{rid}/adjuntos/{id}-{n}, imágenes reducidas a 2400 px.

### 5.13 Notificaciones (v3.3)
Ajustes → Notificaciones por dispositivo con preferencias (cambios, recordatorios, preproducción, vehículos, solicitudes). Locales vía service worker con la app abierta; push con FCM (token en avisos_tokens/{sha}) enviado por GitHub Actions cada 15 min (scripts/avisos.mjs, firebase-admin con secreto FIREBASE_SERVICE_ACCOUNT). notificationclick abre la ruta. Al salir se borra el token.

### 5.12 Preproducción, autorrelleno y riders (v3.0)
- Evento con pestañas «Preproducción | Hoja de ruta» (solo oficina). Checklist por fases con responsable, fecha límite y notas (privado/produccion; resumen avance en el evento).
- Autorrelleno: pegar texto o correo → filas «etiqueta: valor» y horarios → campo propuesto (diccionario + aprendido por oficina en oficinas/{oid}/ajustes/autorrelleno.mapa) → aplicar. Buzones de la oficina (ajustes.correos) para Gmail solo lectura con sesión aparte.
- Riders: oficinas/{oid}/grupos/{gid}/riders/{rid} con secciones libres, tiempos, canales, plot {ancho, fondo, items}, miembros, contactos y PDF en trozos base64 (/pdf/pN, máx. 5 MB). Vista de impresión y vínculo riderId en la hoja.

Guía interactiva (v3.7): recorre absolutamente toda la app por capítulos (Primeros pasos, Bandas, Hojas de ruta bloque a bloque, Preproducción, Riders y stage plot, Viajes, Directorio, Vehículos y material, Lugares, Gmail, Oficina y equipo, Ajustes y seguridad), adaptada al rol; abre sola los bloques plegados que enseña; prueba automática que recorre todos los pasos.

DNI de los miembros (v3.8): en la ficha de la banda y en su edición, número, caducidad y foto de las dos caras por persona (identificador oculto `id` en cada miembro). Se guarda en `oficinas/{oid}/grupos/{gid}/dni/{mid}` y `…/caras/{anverso|reverso}`. Lo leen la oficina y quien edita la banda, y lo cambia quien edita la banda; los lectores no tienen acceso, ni en la interfaz ni en las reglas. Las fotos se recomprimen a JPEG sin metadatos; se borra al quitar a la persona o la banda; no se imprime.

Rooming y merch (v3.9): `rooming` en la banda (tipo de habitación, ocupantes, notas) con botón «Copiar rooming de la banda» en el hotel de la hoja. Merch en `oficinas/{oid}/grupos/{gid}/merch/{id}` (nombre, categoría, precio, variantes [{talla, stock}], umbral, notas, foto ≤ 250 KB) con coste/proveedor/notas privadas en `…/privado/coste`. La banda lee, edita quien edita la banda, y el coste solo lo leen la oficina y los editores. Rutas `#/grupo/{id}/merch`, `…/merch/nuevo` y `…/merch/{mid}`.

Presskit y merch (v3.31): `presskits/{token}` (token aleatorio ≥ 24 caracteres = llave del enlace `presskit.html#token`) con oficinaId, grupoId ('' = de la oficina), título, subtítulo, bio, contacto, enlaces, archivos [{id, nombre, tipo, tam, partes, foto, mini, ancho, alto}], publico, logo y acento; cada archivo en `presskits/{token}/trozos/{id}-{n}` (base64 ≤ 800.000). Sin sesión solo se lee si `publico == true`; lo cambia la oficina y, el de banda, quien edita la banda; lo lista quien ve la oficina o la banda. Página pública con «Descargar todo» (ZIP sin compresión, `js/zip.js`). Merch: pestaña `#/merch` (junto a Vehículos y Material), pedidos en `…/grupos/{gid}/pedidosMerch/{id}` (proveedor, estado pedido|recibido|cancelado, líneas, `sumado` = lo que se sumó al stock al recibir). Permisos de banda nuevos `merch` (gestionar; de serie = editor) y `merchVer` (ver; de serie sí); el coste y los pedidos solo oficina y `merch`.

Ventas de merch (v3.10): `oficinas/{oid}/grupos/{gid}/ventasMerch/{eid}` con líneas {mid, nombre, talla, precio, cantidad}, unidades y total. Se apuntan en `#/evento/{id}/merch`; al guardar se descuenta del stock solo la diferencia con lo apuntado antes. La banda lo lee y lo cambia quien edita la banda.

Stage plot (v3.11): estilo «plano técnico» por defecto (tema `claro`): papel blanco, rellenos aclarados con `tintar()`, márgenes con cotas (ancho arriba y fondo a la izquierda), cabecera con título y medidas, fondo y boca del escenario, «Izquierda · Público · Derecha» vistos desde el público, escala gráfica y leyenda. El SVG lleva `data-ox` y `data-oy` (margen); al arrastrar se mide sobre el SVG que está en pantalla. Cada subida de archivo enseña sus medidas recomendadas (`.medidas`), y el logo y la portada avisan si son pequeños.

Oficina y ticks (v3.12): `portadaUrl` en la oficina (≤ 400 KB en reglas), `cabeceraOficina()` en Bandas y Hojas, cabecera de la app con el nombre de la oficina grande. Los ticks se marcan a mano tocándolos (`estadoEfectivo`): en hojas de ruta y bandas se guarda en `bloquesOk` ({bloque: true|false}, campo oculto) y en los demás formularios en el dispositivo (`ok:` + ruta).

Stage plot y rider (v3.13): `plot.colorFondo` para el suelo del escenario, `item.num` (≤ 4 caracteres) para el número en la leyenda (`leyendaDe` numera el resto sin repetir), y etiquetas dentro del giro del elemento (se dan la vuelta entre 90º y 270º). `rider.orden`: claves `tiempos`, `sec:{id}`, `canales`, `plot`, `adjuntos`, `miembros`, `contactos` (`ordenRider`). Impresión: `@page { margin: 0 }` y relleno de 14 × 12 mm en `#print` con `box-decoration-break: clone`, así el navegador no añade la dirección, la fecha ni el título.

Direcciones (v3.14): `js/buscalugar.js` activa sugerencias (Photon, `buscarLugares` en geo.js, con OpenStreetMap si falla) y confirmación al salir (OpenStreetMap) en todo campo con `data-lugar` = direccion | ciudad | sitio | lugar. `campo(..., { lugar, rellena })` y `lugar` en las columnas de LISTAS; `rellena` completa otros campos (dirección y ciudad si están vacíos; lat y lng siempre). CSP: photon.komoot.io.

Ajustes (v3.14.1): bloque fijo arriba con la versión instalada (`APP_VERSION`), botón «Buscar actualizaciones» (`reg.update()`) y enlace a CAMBIOS.md.

Hoja impresa (v3.15): resumen de horas clave (`CLAVE` sobre el horario), recinto, técnica y promotor en `.p-kv` (dos columnas), cartel en dos tablas (horarios ordenados por concierto y «Quién lleva cada mesa») y duraciones solo si miden hasta 6 h (`durOk`).

Hoja impresa (v3.16): clase `.p2` con variables `--pc` (cabecera), `--pa` (acento), `--pr` (raya, el acento o la cabecera si el acento es muy claro) y `--ps` (tono suave), sacadas de la marca de la oficina (`marcaHoja`). Cabecera de la oficina, bloque del concierto con fecha destacada, más espaciado y `print-color-adjust: exact`.

Impresión (v3.17): `cabeceraOficinaPrint(grupoId, rótulo)` en el rider impreso; `@page { margin: 0 0 11mm 0; @bottom-center { «Página N de M» } }`. Con un pie propio, Chrome no pone el suyo, y sin margen arriba tampoco pone cabecera.

Estilo impreso (v3.18): `marca.impresion` de la oficina = sencillo | color | cebra (selector en Mi oficina), clases `p2t-*` en la hoja y en el rider, y se copia a las bandas con `oficinaMarca`.

## 6. Diseño
Marca: símbolo de la ruta en «S» con flecha de piloto sobre asfalto (#24282D) y cinta (#F4C430); eslogan «Toda la banda, en una mano.»; animación de entrada de menos de 2 s, una vez por sesión, que se puede saltar y respeta reducir movimiento.
Estética profesional de producción técnica: tipografía clara, alto contraste, iconos consistentes, botones grandes para usar con prisa en backstage, barra de navegación inferior en móvil y lateral en escritorio. Logo «SP» provisional sustituible.
Orden y limpieza (v3.5): cabecera baja en una línea; títulos contenidos; un solo estilo para todas las secciones; todos los bloques de la app (secciones de formularios y paneles con título) plegados de serie, que se abren tocando su título; en los formularios, tick solo informativo verde (completo) o amarillo (incompleto): se puede guardar o salir igualmente y al guardar se avisa de qué bloques están incompletos; solo son imprescindibles la banda y la fecha de la hoja de ruta y el nombre en bandas, oficinas, riders y fichas; en Viajes se comprueba que cada sitio existe y se confirma con su nombre completo; filtros en una fila que se desliza en el móvil; un botón principal por pantalla y las opciones secundarias en un menú «⋯»; filas de botones alineadas; barra Guardar pegada abajo a todo el ancho; en el móvil en horizontal, barra inferior más baja.

## 7. Seguridad y privacidad
- Reglas de Firestore estrictas por rol y por grupo; validar tipos y tamaños.
- Escapar todo texto que introduce el usuario (evitar XSS).
- Sin claves secretas en el código (la configuración web de Firebase es pública por diseño; la seguridad está en las reglas).
- Restringir la clave de Google por dominio (HTTP referrer).
- Nota de privacidad: uso privado, datos de contacto solo para la producción.
- Cerrar sesión borra la caché local (IndexedDB, localStorage). CSP por meta que solo permita código propio y de Firebase/Google; política de referrer.

## 8. Entregables
Código completo de todos los archivos, `firestore.rules`, `firebase.json`, manifest, service worker, iconos, y un README paso a paso en español (crear proyecto Firebase, activar Google como proveedor, dominios autorizados, publicar reglas, desplegar, habilitar Gmail API, invitar usuarios).

---

## 9. PROTOCOLO DE REVISIÓN (ejecutar tras CADA cambio)

1. **Sintaxis**: comprobar todos los JS (`node --check`), JSON válidos, HTML bien cerrado.
2. **Coherencia**: cada función llamada existe, cada import/export coincide, cada campo del formulario se guarda y se vuelve a cargar.
3. **Multiplataforma**: revisar Safari iOS/iPadOS (safe areas, zoom de inputs, ventanas emergentes de login, instalación), Android Chrome, Windows y Mac (Chrome, Edge, Safari). Nada que dependa de hover o de teclado físico.
4. **Permisos**: probar cada acción con cada rol (administrador, responsable y editor de oficina —con y sin apartados quitados—, e integrante de banda con distintos permisos), y con usuarios con enlace falso o antiguo y sin enlace, contra `firestore.rules`. Comprobar que nadie puede subirse el rol, que un lector no escribe, que la finanzas solo las ve la oficina y que una oficina no ve otras oficinas.
5. **Offline**: la app abre sin conexión y las ediciones se sincronizan al volver.
6. **Seguridad**: sin `innerHTML` con datos sin escapar; sin tokens guardados; entradas validadas.
7. **Regresión**: lo que ya funcionaba sigue funcionando.
8. Entregar un **registro de cambios** con versión y la lista de problemas encontrados y corregidos.

Logo e icono (v3.48): aro ámbar (#F0A53A) con un foco arriba y su haz de luz, y dentro la ruta en «S» (mismos trazos que `SIMBOLO`). Iconos en `icons/` (y copias en `web/…/icons`). La entrada (`#intro` en index.html, estilos en css/firma.css) anima aro → foco → luz → «S» → nombre. El símbolo de la cabecera (`SIMBOLO`) sigue tomando el color de la oficina.
Nombre de los PDF (v3.48): `nombrePdf(...partes)` en js/impresion.js → «Tipo - Banda - [ciudad o bolo] - dd-mm-aaaa»; `lanzarImpresion(nombre)` lo pone como título mientras se imprime (el navegador lo usa como nombre del archivo) y lo devuelve en `afterprint`. Tipos: HDR, Rider, Tour book, Tour party.
