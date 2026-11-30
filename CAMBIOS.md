# Registro de cambios y revisiones — Stage Pilot

## v2.3.0 — 24/11/2026 — Directorio e importación de Google Maps
- **Directorio por oficina** (menú «Directorio»): hoteles, salas, festivales, locales de ensayo, restaurantes y otros. Cada ficha guarda contacto, teléfono, email, web, enlace de Google Maps, aforo, fechas, precio, valoración, etiquetas, información técnica y notas.
- **Bitácora de notas** en cada ficha, con fecha y autor.
- Filtros por tipo y ciudad, y buscador que también mira dentro de las notas.
- **Importar de Google Maps**: listas del CSV de Google Takeout, «Saved Places.json», KML de My Maps y enlaces pegados. Se pueden subir varios archivos a la vez. Hay vista previa editable, el tipo se detecta solo, la ciudad sale de la dirección, las coordenadas salen del enlace y los duplicados se marcan.
- **Exportar el directorio a CSV**, que se puede abrir en Excel o importar en Google My Maps.
- Conectado con el resto de la app: elegir el recinto y el hotel del directorio en una hoja de ruta; crear una hoja desde una ficha; pasar un resultado de «Lugares» al directorio. La ficha muestra en qué hojas de ruta aparece.
- Permisos: lo ve el equipo de la oficina; solo responsable, editor y administrador pueden editarlo. Los miembros de banda no lo ven. Hay reglas nuevas, así que hay que volver a publicarlas.
- **Revisión: 145 pruebas superadas.** Incluye 13 pruebas nuevas de los importadores y 20 de directorio en navegador real (móvil y escritorio). Se han repetido todas las anteriores.
- **Corregido:** en el móvil, los botones del título se salían de la pantalla, y la barra DEMO tapaba contenido; ahora es una franja fija arriba. La demo añade los datos de ejemplo nuevos sin borrar tus cambios.


## v2.2.0 — 24/11/2026 — Vista previa en directo (modo demo)
- **Modo demo** (`js/demo/` + `js/demo-flag.js`) para probar la app en la vista previa de Claude sin Firebase. Usa datos de ejemplo guardados en el navegador, con las mismas reglas de permisos.
- En la entrada se elige con quién entrar: administrador, responsable, editor, consulta, editora de banda, lector o una persona nueva que llega con un enlace. Una barra «DEMO» permite cambiar de usuario y reiniciar los datos.
- En la demo se simulan los mapas, las rutas, los lugares, Gmail y la impresión, porque la vista previa no puede conectarse a servicios externos. En la app real funcionan con los servicios de verdad.
- La versión que se sube a GitHub/Firebase **no** carga el modo demo: `index.html` no incluye `demo-flag.js`.
- Revisión: 18 pruebas nuevas de la demo sin ninguna conexión externa, y se han repetido las pruebas de roles y de oficinas en el modo real. Corregido: la barra DEMO no cabía en el móvil y «Reiniciar» no cerraba la sesión.


## v2.1.0 — 24/11/2026 — Roles
**Cambios pedidos**
- **Administrador:** puede hacerlo todo y decide el rol de cada persona. Nueva pantalla *Usuarios y roles* con todas las personas, sus oficinas y sus bandas.
- **Roles de oficina:** Responsable (gestiona compañeros y sus roles dentro de su oficina), Editor y Consulta. Cada oficina puede crear bandas y dar acceso a sus compañeros.
- **Roles de banda:** Lector por defecto. El administrador o la oficina pueden hacer a alguien *Editor de banda*, que edita la ficha y las hojas de su banda sin ver las finanzas.
- Reglas de seguridad nuevas (hay que volver a publicarlas).
- Funciona en Android, iPhone, iPad, Windows y Mac: probado en tamaños de móvil, tablet y escritorio.

**Revisión: 93 pruebas superadas**
- 28 pruebas nuevas de roles con una copia de las reglas de seguridad:
  - El responsable añade un Editor y un Consulta, pero no puede meter gente en otra oficina, ni siquiera tocando la base de datos a mano.
  - El editor de oficina ve las finanzas y da a un miembro el rol de editor de banda, pero no gestiona al equipo.
  - La editora de banda edita hojas y ficha sin ver las finanzas, que quedan intactas tras su edición.
  - Un lector no puede subirse el rol ni crear hojas.
  - Consulta solo ve.
  - Al bajar un rol, se pierde el permiso al momento.
  - El administrador cambia cualquier rol y trabaja en cualquier oficina.
- Se han repetido las 65 pruebas anteriores (oficinas, enlaces, Gmail, viajes, lugares, PDF y pruebas unitarias).

**Problemas encontrados y corregidos**
1. Las pantallas de Oficina y de edición se quedaban en «Cargando…» si se abrían directamente antes de que llegaran los datos. Ahora se actualizan solas, sin borrar lo que se esté escribiendo.
2. La vista de usuarios del administrador salía vacía si se abría muy rápido. Ahora espera a que carguen los datos.
3. En el móvil, la etiqueta de rol de banda se cortaba en la fila de botones. Ahora va bajo el nombre de la banda.


## v2.0.0 — 24/11/2026 — Stage Pilot: oficinas y bandas
**Cambios pedidos**
- La app se llama **Stage Pilot** (logo «SP», iconos, títulos, PDF y calendario).
- Acceso por **oficinas** y, dentro de cada oficina, por **bandas**. El administrador crea oficinas y nombra a su personal; cada oficina controla solo sus bandas (crear, editar, borrar) y sus hojas de ruta.
- **Enlace directo por banda**: cada miembro entra con el enlace de su banda y su cuenta de Google, y solo ve esa banda. Opciones para cambiar el enlace, ver los miembros, quitar acceso y salir de la banda.
- Selector de oficina en la cabecera (para quien gestiona más de una).
- Datos de la oficina (nombre, contacto, logo, clave Places) en «Mi oficina»; aparecen en las hojas impresas de sus bandas.
- Cada hoja de ruta pertenece a una banda; al cambiarla de banda, se mueve.
- Nuevas reglas de seguridad (hay que volver a publicarlas).

**Revisión: 66 pruebas superadas**
- Sintaxis de todos los módulos y coincidencia de imports y exports.
- 25 pruebas unitarias (lector de Gmail, anti-XSS, enlaces y distancias).
- 30 pruebas de oficinas, bandas y enlaces, en un navegador real con una copia de las reglas de seguridad: el admin crea 2 oficinas y nombra personal; cada oficina ve solo sus bandas; el enlace entra y el token desaparece de la barra de direcciones; el miembro solo ve su banda (ni en pantalla, ni por enlace directo, ni consultando la base de datos); un token falso se rechaza; sin enlace no hay acceso; el manager ve finanzas y miembros, pero no la otra oficina ni puede añadir personal; tras «Cambiar enlace» el antiguo deja de funcionar y el nuevo sí (probado en iPad); al quitar a un miembro, deja de ver la banda; mover una hoja a otra banda.
- 10 pruebas de Gmail, viajes (50 km → 7,36 €), lugares y PDF con los datos de la oficina.

**Problemas encontrados y corregidos**
1. El botón «Enlace de invitación» no hacía nada → ahora muestra el enlace y baja hasta él.
2. Los avisos se amontonaban → máximo 3 a la vez.
3. El filtro de bandas salía también a quien solo tiene una → se oculta.


## v1.0.0 — 24/11/2026 — Primera versión

### Revisión realizada (protocolo del PROMPT_MT.md)
**Pruebas automáticas superadas (61):**
- Sintaxis de todos los archivos JS como módulos y JSON válidos.
- Cada import coincide con un export real.
- 25 pruebas unitarias: lector de Gmail (vuelo Iberia, AVE de Renfe, hotel: localizador, nº vuelo/tren, aeropuertos, fechas en número y en texto, horas, direcciones, teléfonos), protección anti-XSS, enlaces seguros, distancias y enlaces de Google Maps.
- 36 pruebas de la app en un navegador real (Chrome) simulando **iPhone**, **iPad** y **escritorio**:
  - Admin: crear grupo, crear hoja de ruta completa, plantilla de horario, reordenar filas, viajes, hotel, finanzas, duplicar, listado, PDF, cambio de tema.
  - El caché **no** está en el documento que leen los grupos (va en una subcolección privada).
  - Invitar lector: el correo se guarda en minúsculas y pasa a ver solo las hojas de su grupo.
  - Lector (iPad): no ve «Nuevo», «Editar» ni «Finanzas» y no puede abrir Usuarios.
  - Usuario no invitado: no entra.
  - Gmail: detecta el vuelo y lo aplica a la hoja de la fecha correcta.
  - Viajes: 50 km → 7,36 € de combustible (9,5 l/100 km × 1,55 €/l); tiempo con factor furgoneta.
  - Lugares: resultados escapados y guardado en la hoja de ruta.
  - Escritorio: menú lateral.

**Problemas encontrados y corregidos durante la revisión:**
1. Nombre duplicado (`lista`) en las pantallas de Eventos y Grupos que impedía arrancar la app → renombrado.
2. Guardar sin cobertura dejaba la pantalla esperando → ahora se guarda en el dispositivo y avisa de que se sincronizará.
3. Recalcular lectores fallaba con las reglas de seguridad (faltaba la firma del editor) → corregido.
4. PDF: salía la sección «Promotor» vacía y la fecha con «De» en mayúscula → corregido.
5. Filtros cortados en iPad → buscador a ancho completo.
6. Navegadores antiguos de iPad (Safari < 16.2): cabecera y menú sin fondo → colores de respaldo añadidos.
7. La casilla «Ida y vuelta» no mostraba el texto → corregido.
8. Aviso de «no carga» que podía aparecer con la app ya abierta → se anula al arrancar.

**Pendiente de probar con tu proyecto real** (no se puede simular aquí): inicio de sesión de Google en iPhone/iPad instalados como app, permisos de Gmail y reglas publicadas en Firebase.
