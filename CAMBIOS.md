# Registro de cambios y revisiones — Stage Pilot

## v3.58.0 — 16/12/2026 — Abre sin conexión y billetes en PDF
- **Stage Pilot abre sin cobertura** (furgoneta, sótanos, aviones). Antes, sin conexión o con poca, se quedaba esperando a la red y podía tardar uno o dos minutos o no abrir:
  - La app sale de lo guardado en el dispositivo al instante; las versiones nuevas siguen llegando con el aviso «Hay una versión nueva».
  - Al arrancar ya no se cargan los scripts de Google para entrar (solo al pulsar «Entrar con Google»).
  - Si no hay conexión o tarda más de 4 s, se usan los datos guardados y el último acceso conocido de ese dispositivo.
- **Autocompletar con Gmail** pasa a llamarse **Autocompletar viajes y billetes**.
- Nuevo: **Subir billetes en PDF** (avión, tren, autobús, tarjetas de embarque, hoteles). La app los lee en el dispositivo, sin subirlos a ningún sitio, también sin conexión, y propone el tramo (medio, fecha, origen, destino, horas, número, localizador y pasajeros) o el hotel para la hoja de ruta de ese día.
- Gmail también detecta origen, destino y pasajeros en los correos de reservas.
- Prueba nueva `v87`.

## v3.57.0 — 15/12/2026 — Furgoneta a 100 o a 120 km/h
- En la calculadora de viajes, el tipo de vehículo ofrece **Furgoneta a 100 km/h** y **Furgoneta a 120 km/h** (sustituyen a «Furgoneta +15 %»). Coche, remolque y bus siguen igual.
- La furgoneta a 100 solo va más despacio donde se puede ir a más de 100 (autovías y autopistas): de Madrid a Barcelona, 7 h 18 frente a 6 h 18 en coche. A 120 tarda como un coche.
- Debajo del tiempo se ve lo que tardaría un coche y cuánto suma el vehículo elegido.

## v3.56.0 — 15/12/2026 — Tiempos de viaje como en Google Maps
- La **calculadora de viajes** da ahora tiempos como los de Google Maps (sin tráfico): de Palencia a Valladolid, 38 min en vez de 48. Comparado en 6 rutas de España, el error queda en unos ±2 min por hora.
- De serie se calcula en **coche**. Si eliges furgoneta, remolque o bus, se ve cuánto tiempo suma (+15 %, +25 %, +35 %) y el tiempo que daría en coche.
- Botón nuevo **Abrir en Waze**, junto a «Abrir en Google Maps», para ver el tráfico de ese momento.
- Prueba nueva `v356`.

## Modo invitado con v3.57.0 — 15/12/2026
- El modo invitado (stagepilot.es/invitado) se ha vuelto a construir con todo lo nuevo (hasta la v3.57.0: tiempos como Google Maps y furgoneta a 100 o a 120 km/h): paradas de descanso en Viajes, portada del rider sin título, vista previa siempre en claro y las novedades dentro de la app.
- **2 invitaciones nuevas** válidas hasta el 31/01/2027 (los códigos los tiene Guille; aquí solo va su huella).
- Si en un móvil ya caducó una invitación, ahora se puede volver a entrar con un código nuevo (antes se quedaba bloqueado).

## v3.55.0 — 15/12/2026 — Las novedades, dentro de la app
- En **Ajustes**, «Ver las novedades de cada versión» abre una pantalla de la propia app (antes llevaba a GitHub).
- Arriba sale la última versión, abierta y marcada como **instalada**; las anteriores, plegadas. «Ver versiones anteriores» enseña más.
- Solo se cuenta lo que cambia para quien usa la app (sin los detalles de las pruebas) y funciona sin conexión.
- Prueba nueva `novedades`.

## v3.54.0 — 15/12/2026 — Portada del rider sin título y vista previa siempre en claro
- En **Portada y diseño del PDF** hay una opción nueva, **Texto de la portada**: «Título y datos» (como hasta ahora), «Sin título (solo banda y temporada)» o «Solo la imagen». Útil cuando la imagen ya lleva el título.
- La **vista previa del rider** ya no sale en negro con la app en modo oscuro: el papel es siempre claro, como el PDF. Al imprimir o guardar el PDF desde la app en modo oscuro, también sale en claro.
- Prueba nueva `v356`.

## Pruebas en Windows — 15/12/2026
- Las pruebas automáticas funcionan también en **Windows**: buscan Chrome solas (`tests/e2e/entorno.py`), `scripts/test.sh` usa el Python que haya (`py` en Windows) y encuentra Poppler (para los PDF) instalado con winget. La app no cambia.
- Las pruebas que descargan archivos desactivan «Compartir» del sistema (Windows y Mac lo tienen y la app lo usa en vez de descargar).
- `v341` espera a que acabe la animación del stage plot antes de medirlo, y `v53` a que la barra se ajuste (en Windows tardan algo más).
- `pdfinfo` con fechas ISO (en Windows las escribía en otra codificación) y `v58` arranca su servidor con el mismo Python que la prueba.

## v3.53.0 — 15/12/2026 — Paradas de descanso en la calculadora de viajes
- En **Viajes → Ruta** hay un apartado **Paradas de descanso**: cuántas, si es descanso o comida y cuántos minutos. Atajos «3 × 30 min» y «2 × 30 min + comida 1 h».
- El **tiempo estimado** suma las paradas y muestra aparte lo que es conducción y lo que son paradas. En ida y vuelta se cuentan en cada sentido.
- Se recuerdan en el dispositivo, se guardan con la ruta y, al añadir el tramo a una hoja de ruta, la hora de llegada ya las incluye (y van en las notas).
- Prueba nueva `v85`.

## v3.52.3 — 14/12/2026 — Hoja de ruta sin huecos en el ordenador
- En el ordenador, los apartados de la hoja de ruta se colocan en dos columnas sin dejar huecos: si uno ancho no cabe, el siguiente sube a rellenar el sitio.
- Al abrir un apartado, el de al lado ya no se estira.

## v3.52.2 — 14/12/2026 — Cartel bien colocado
- En Editar → Cartel, técnicos y backline, «Monitores técnico» pasa a llamarse «Técnico mon.» para que quepa en una línea.
- En todas las listas editables, las casillas quedan a la misma altura aunque una etiqueta ocupe dos líneas.

## v3.52.1 — 14/12/2026 — Los viajes, lo primero de la hoja
- En la hoja de ruta de la app, el apartado «Viajes» sale el primero. El PDF no cambia (sigue el orden elegido para la hoja).

## v3.52.0 — 14/12/2026 — Mesas y casillas propias en Técnica del recinto
- En la hoja de ruta (Editar → Técnica del recinto) hay ahora **Mesa de sonido** y **Mesa de luces**.
- **Más casillas**: «+ Añadir casilla» crea una casilla con el nombre que quieras (monitores, backline, pantallas…). Se pueden ordenar y quitar.
- Todo sale en la hoja, en su PDF y en el tour book. Las mesas también se pueden pedir en el formulario del promotor y se reconocen al pegar un correo.

## v3.51.1 — 14/12/2026 — El rider de la fecha abre el contra rider de la sala
- En la hoja de ruta, el apartado «Rider» de una fecha con contra rider abre ahora el PDF de esa sala («Ver el contra rider de la sala»). El rider de la banda sigue a mano con «Rider de la banda». Si la sala no tiene contra rider, todo sigue como antes.

## v3.51.0 — 14/12/2026 — Entrada a la app con el logo de la oficina o de la banda
- Al abrir la app ya no sale nunca la «S» de Stage Pilot: solo la animación de la oficina (la primera vez, sin oficina conocida, no hay animación).
- Después sale una pantalla de entrada, cada vez que se abre la app: el logo de la oficina (personal de oficina) o el logo o la foto de cada una de sus bandas (integrantes). Al tocarlo se entra en Hojas de ruta; el integrante ve las hojas de la banda que ha tocado.
- Si la app se abre desde un enlace (un aviso, una hoja concreta), no se interrumpe con esa pantalla.
- **Vídeo nuevo de la web** (stagepilot.es): casi 2 minutos, con rótulos que explican cada parte (entrada con el logo, hojas de ruta, preproducción, riders y su PDF, tour party, viajes y lugares, vehículos y material, directorio y roles). Música original compuesta para el vídeo, sin voz.
- Nota: en Android, el teléfono enseña un instante el icono de la app mientras arranca (pantalla del sistema); eso no lo controla la app.

## v3.50.3 — 14/12/2026 — La portada no cuenta entre los adjuntos
- El rider admite 8 adjuntos (planos, input list…) y, además, la portada.
- Reglas publicadas en Firebase el 14/12/2026 (comprobado: las publicadas son idénticas a las del repositorio; copia de las anteriores guardada).

## v3.50.2 — 14/12/2026 — Páginas numeradas también en Safari, Firefox, iPhone y iPad
- Esos navegadores no saben poner el pie de página. Ahora la app reparte las hojas ella misma antes de imprimir y escribe en cada una «Página N de M · banda · oficina» (rider, hoja de ruta y tour book; también si el técnico imprime con el menú del navegador). Chrome, Edge y Android lo siguen haciendo solos.
- Al imprimir desde la demo ya no sale la barra «DEMO».
- Reglas preparadas para que la portada no cuente entre los 8 adjuntos del rider (8 + portada). Ataques en el emulador: TODO BIEN (44).

## v3.50.1 — 14/12/2026 — El mismo pie en todos los PDF
- **Hoja de ruta, tour book y tour party** llevan ahora el mismo pie que el rider: «Página N de M · banda · oficina». En un tour book con varias bandas sale solo la oficina.
- Una sola pieza para todos (`estiloPie` en `js/impresion.js`). Comprobado en `tests/e2e/v81_test.py`.

## v3.50.0 — 14/12/2026 — Rider con portada, título y vista previa
- **Portada del rider**: imagen propia (JPG, PNG o WebP), con el título encima abajo, en el centro o arriba, y la imagen llenando la portada o entera. Sin imagen, sale con el color de la oficina. Cuenta como uno de los 8 archivos del rider.
- **Título y subtítulo del rider** para la portada y el PDF (si no se pone título, se usa el nombre del rider).
- **Pie de página**: cada página del PDF del rider lleva «Página N de M · banda · oficina», también desde el enlace del técnico.
- **Más opciones de diseño** (Portada y diseño del PDF): tamaño de letra, estilo de títulos y tablas (el de la oficina, sencillo, con color o cebra), con o sin cabecera de la oficina y cada familia en página nueva. En «Orden de los apartados», la casilla «PDF» quita un apartado solo del PDF.
- **Vista previa del PDF en el editor**: al lado del formulario en el ordenador y en la pestaña «Vista previa» en el móvil y la tableta. Se pone al día mientras se escribe.
- El modo invitado se ha vuelto a construir con todo lo nuevo. Prueba nueva: `tests/e2e/v81_test.py`.

## v3.49.1 — 09/12/2026 — El tour book lleva las fechas de la gira
- El PDF del tour book se llama con la primera y la última fecha de la gira en vez de la de exportación (p. ej. «Tour book - Los Acoples - 12-12-2026 al 19-12-2026»; si es una sola fecha, solo esa).

## v3.49.0 — 09/12/2026 — Hoja de ruta con enlaces a Google Maps y fecha del bolo
- **Direcciones pulsables** en la hoja de ruta, en la app y en el PDF: recinto, descarga, hotel, lugares cercanos y hospital abren Google Maps.
- **Rutas**: cada viaje enlaza su ruta origen → destino (en coche, furgoneta o bus por carretera; en tren, en transporte público; en avión o barco elige Google). En el recinto y en el hotel hay ruta «Hotel → recinto».
- **Nombre del PDF de la HDR**: ahora lleva la fecha del día del evento en vez de la de exportación (p. ej. «HDR - Los Acoples - Valladolid - 12-12-2026»). Rider, tour book y tour party siguen con la de exportación.
- Prueba nueva: `tests/e2e/v80_test.py`.

## v3.48.0 — 09/12/2026 — Logo ámbar y nombres de PDF ordenados
- **Logo nuevo en ámbar**: un foco que ilumina la ruta en «S», dentro de un aro. Es el icono de la app (pantalla de inicio, pestaña del navegador) y el de la web.
- **Animación de entrada** con el logo nuevo: se dibuja el aro, se enciende el foco, cae la luz y aparece la «S» como antes. La de cada oficina con su marca no cambia.
- **Nombre de los PDF**: primero qué es, luego la banda y al final la fecha de exportación. En la hoja de ruta, además, la ciudad (o el bolo si no hay ciudad). Ejemplos: «HDR - Los Acoples - Valladolid - 09-12-2026», «Rider - Los Acoples - 09-12-2026», «Tour book - …», «Tour party - …». Igual desde la app y desde el enlace del técnico.
- Prueba nueva: `tests/e2e/v79_test.py`.

## v3.47.0 — 09/12/2026 — Invitar a una banda ya no salta los límites de nadie
- Invita a una banda (por correo o con el enlace general) **el responsable**, o un editor con permiso de bandas que **vea todos los apartados** de la banda (hojas, riders, vehículos y material, merch, directorio y finanzas). Así nadie puede invitar a una segunda cuenta suya para ver lo que tiene prohibido.
- Un editor con algún apartado limitado sigue viendo los miembros y puede quitarlos o vincularlos, pero en vez de los botones de invitar ve un aviso.
- El **color de una banda** solo admite colores válidos (#rrggbb); cualquier otra cosa se ignora.
- Reglas: función `invitaOf` (lee la ficha una sola vez para no pasar del límite de 1000 operaciones). Pruebas: `tests/e2e/v78_test.py` y 5 ataques más en `tests/reglas/ataque.mjs` (42 en total).
- Reglas publicadas en Firebase el 09/12/2026 (comprobado: las publicadas son idénticas a las del repositorio).
- Revisado: App Check ya estaba en «Aplicar» para Firestore; la clave de la API ya solo funciona desde app.stagepilot.es y los dominios de Firebase.

## v3.46.2 — 09/12/2026 — Revisión de seguridad (como un atacante)
- Se probaron 37 ataques contra las reglas en el emulador de Firestore (leer otras oficinas, subirse el rol, robar DNI, falsear la firma, unirse sin enlace…). 33 ya estaban bloqueados; se cierran los otros 4:
  - Un **editor de oficina** con apartados prohibidos (p. ej. DNI) podía añadirse a sí mismo a una banda con el rol antiguo «editor de banda» y verlo todo. Ahora solo el responsable da ese rol o se añade a sí mismo; el editor sigue invitando a otras personas como integrantes.
  - Cualquiera con cuenta de Google podía escribir en el registro general o en los avisos campos enormes (hasta 1 MB) para llenar la base gratis. Ahora esos campos tienen tamaño máximo.
  - Un responsable podía marcar su oficina como «simulación». Ahora solo lo hace el administrador.
- **Avisos push**: ya no llegan avisos de hojas de ruta a quien no puede ver las hojas, ni de vehículos a quien no ve vehículos y material.
- La demo reproduce las reglas nuevas. Pruebas nuevas: `tests/e2e/v77_test.py` y `tests/reglas/ataque.mjs` (ataques contra el emulador).
- Reglas publicadas junto con las de v3.47.0.

## v3.46.1 — 09/12/2026 — El contra rider se abre directamente
- Al pulsar **«Abrir contra rider»** el PDF se abre al momento en otra pestaña (antes se descargaba). Se prepara al entrar en la hoja, así no hay espera.

## v3.46.0 — 09/12/2026 — Solo se ve el rol, no los permisos
- En la ficha de la banda («Tu rol»), en la lista de integrantes y en el equipo de Mi oficina ya **solo sale el rol** de cada persona; desaparece la línea «edita: … · no ve: …».
- Qué ve y qué edita cada uno sigue estando, solo para el responsable, en *Más → Personas y permisos*.
- Prueba nueva: `tests/e2e/v76_test.py`.

## v3.45.0 — 09/12/2026 — Contra rider de la sala o del festival en la hoja de ruta
- **Contra rider en PDF** en cada hoja de ruta: *Editar → Técnica del recinto → Adjuntar PDF* (hasta 10 MB). Se puede cambiar o quitar.
- En la hoja sale en *Técnica del recinto* con el botón **«Abrir contra rider»**. Lo ve todo el que ve la hoja (también los integrantes de la banda); solo lo cambia quien puede editar la hoja.
- En el PDF de la hoja de ruta aparece su nombre. Al duplicar una hoja se copia; si la hoja cambia de banda, se va con ella; al borrar la hoja se borra.
- Reglas: nuevo apartado `contrarider` dentro de cada hoja (**hay que publicarlas**). Prueba nueva `v75`.

## v3.44.0 — 09/12/2026 — Apariencia personal de cada integrante de banda
- **Cada integrante de banda puede elegir su apariencia** en *Ajustes → Apariencia → Mi apariencia*: estética, color de acento, títulos, tipo de letra, alineación y todos los colores. Empieza siempre con la de la oficina y solo la ve esa persona.
- Se guarda en su ficha de usuario, así le sigue en todos sus dispositivos. Botón **«Volver a la de la oficina»** para quitarla. El logo y los PDF siguen siendo los de la oficina.
- Reglas: cada persona solo puede guardar su propia apariencia, con una lista cerrada de campos (**hay que publicarlas**).
- Pruebas: nueva `v74` (móvil vertical, horizontal y escritorio).

## v3.43.0 — 09/12/2026 — Permisos solo en un sitio, desplegables arreglados, presskits por banda y directorios de banda
- **Qué ve y qué edita cada persona se cambia solo en Más → Personas y permisos.** En *Mi oficina* y en la ficha de cada banda ya no están las tablas: sale un resumen y un enlace.
- **Arreglo: los desplegables se cerraban solos** (sobre todo con un integrante de banda): cada vez que llegaban datos nuevos la pantalla se volvía a pintar y todo se plegaba. Ahora lo que abres sigue abierto hasta que cambias de pantalla. También se corta una escritura que se repetía al entrar un integrante por primera vez.
- **Presskits por banda desde la oficina**: en *Mi oficina* hay un bloque «Presskits de las bandas» para crear, editar y **borrar** el presskit de cada banda. También se puede borrar desde la ficha de la banda.
- **Directorio en el menú de la banda**: los integrantes tienen «Directorio» abajo y ven y editan el de **su** banda (no el de las demás).
- **La oficina ve los directorios de sus bandas** en pestañas (Oficina · cada banda) dentro de *Directorio*.
- **Compartir el directorio de la oficina**: en *Directorio → Compartir con las bandas* se marca con qué bandas se comparte. Esas bandas lo ven en una pestaña «Oficina», **solo para consultar**. Si se desmarca, dejan de verlo al momento. Protegido también en las reglas.
- **La banda no ve el presskit de serie.** Se le da permiso en Más → Personas y permisos (Presskit · Ve). Las reglas lo protegen igual (**hay que publicarlas**).
- Pruebas: nuevas `v72` y `v73`; puestas al día `v30`, `v61`, `v62`, `v69`, `v70` y `v301`. Batería completa en verde.

## v3.42.0 — 09/12/2026 — Personas y permisos, todo en un sitio
- **Más → Personas y permisos** (solo lo ven el responsable de la oficina y el administrador): salen **todas las personas de la oficina**, el equipo y los integrantes de **cada banda**, con su «Qué ve y qué edita». Se marca persona a persona y se guarda al momento.
- Buscador por nombre o correo. Prueba nueva `v71`.

## v3.41.0 — 09/12/2026 — Datos de la banda bajo la foto y directorio de sitios de cada banda
- **Ficha de la banda**: el nombre se queda junto a la foto; el estilo, la oficina, «Tu rol» y lo que puede editar cada uno pasan **debajo de la foto**, a todo lo ancho (ya no se aprietan en una columna estrecha).
- **Directorio de sitios de la banda**: cada banda tiene el suyo (salas, hoteles, restaurantes, locales de ensayo…), con las mismas fichas, notas, filtros e importación de Google Maps que el de la oficina. Se abre desde la ficha de la banda.
  - **Por defecto sus integrantes lo ven y lo editan.** El responsable puede quitárselo a cada persona en «Qué ve y qué edita» (apartado *Directorio de sitios*).
  - La oficina lo ve y lo edita con su permiso de directorio. Es aparte del directorio de la oficina, que sigue siendo solo de la oficina.
- Arreglo: al abrir un apartado nada más entrar, un integrante de banda ya no salta a Hojas mientras se cargan sus permisos.
- **Reglas de Firestore** al día (**hay que publicarlas**). Prueba nueva `v70`.

## v3.40.0 — 09/12/2026 — Roles nuevos y permisos por persona y apartado
- **Roles**: ahora hay cuatro: **Administrador**, **Responsable de oficina**, **Editor de oficina** e **Integrante de banda**. Desaparecen «Consulta» y «Editor de banda».
- **El responsable decide por persona qué ve y qué edita**, apartado a apartado (hojas de ruta y preproducción, riders, ficha de la banda, vehículos y material, presskit, merchandising, DNI, viajes, directorio, finanzas). En *Mi oficina* para el personal y en la ficha de cada banda para sus integrantes: desplegable «Qué ve y qué edita» con casillas **Ve / Edita**. Quien no ve un apartado no lo edita; quien edita lo ve.
- **Lo que ya estaba se mantiene por defecto**: el editor de oficina ve y edita todo; el integrante de banda ve su banda (sin DNI) y no edita. Los integrantes que eran «editor de banda» conservan lo que podían hacer.
- Las personas que eran **Consulta** pasan solas a Editor de oficina con todo en «solo ver» y sin finanzas (ven lo mismo que antes). Se hace cuando entra el responsable.
- **Solo el responsable** (o el administrador) cambia estos permisos; el editor de oficina puede invitar y quitar integrantes pero no cambiar sus permisos.
- **Reglas de Firestore** al día: cada apartado se protege también en el servidor (**hay que publicarlas**). La demo y los perfiles de prueba (ahora tres) siguen las mismas reglas.
- Pruebas: nueva `v69`; puestas al día `v30`, `v56` y `demo`.

## v3.39.0 — 05/12/2026 — Lista de canales grande en el rider impreso
- En el **rider impreso / PDF**, la lista de canales sale a **letra grande** y **ocupa la página**: cada hoja lleva **hasta 32 canales** y empieza en página nueva (con 40 canales: 32 en una y 8 en la siguiente, «1 de 2» y «2 de 2»).
- Si los textos son largos y alguna fila pasa a dos líneas, esa hoja usa una letra un poco menor para que los 32 sigan cabiendo en la misma página.
- Igual desde la app, el enlace del técnico y el modo invitado (la misma plantilla). En pantalla no cambia nada.
- Prueba nueva `v68`.

## v3.38.0 — 05/12/2026 — Todos los apartados iguales, letra y alineación elegibles y PDF unificados
- **Letra y alineación de la oficina**: en *Mi oficina → Logo, portada y estética* hay dos listas nuevas: **tipo de letra** (Fira Sans, Neutra, Clásica, Muy legible, Estrecha) y **alineación** (izquierda, centrado, derecha, justificado). Se aplican a toda la app a la vez y a los PDF. La vista previa «Así se verá» lo enseña con un texto de ejemplo. De serie, como hasta ahora: Fira Sans a la izquierda.
- **Rider**: elige su propia letra y alineación con las mismas listas (más «La de la oficina»). Los riders que ya existían siguen justificados.
- **PDF iguales desde todos los sitios**: el rider del **enlace del técnico** se imprimía de otra forma (la pantalla tal cual); ahora sale con la misma plantilla que en la app (cabecera de la oficina incluida). La hoja de ruta y el tour book comparten la misma cabecera y pie.
- **Colores**: fuera los colores fijos en pantallas sueltas; todo usa las variables comunes (mismos tonos). Arreglos que salen de ahí: el texto de la cabecera, el menú y la barra de guardar se adapta si la oficina elige una cabecera clara; el botón principal ya no se vuelve amarillo al pasar el ratón con otro color de acento; tus mensajes en *Pregunta* se leen mejor.
- **Modo invitado** reconstruido con esta versión (mismos PDF que la app).
- Pruebas: nueva `v67`; puestas al día `v26`, `v27`, `v37`, `v40`, `v43`, `v65` y `v66`, que fallaban desde v3.33–v3.37 (y `scripts/test.sh` reconoce las que terminan en «TODO EN VERDE»). Batería completa en verde.

## v3.37.1 — 05/12/2026 — Contacto y horarios con el color de la oficina
- Los bloques **Contacto** y **Montaje, prueba y show** salían en blanco: ahora llevan la misma cabecera con el color de la oficina que las familias (en la app y en el enlace del técnico). En el PDF van con su título en el color de la oficina y sin partirse.

## v3.37.0 — 05/12/2026 — Rider: contactos y horarios primero; bloques desplegables para el técnico
- En el rider salen **primero los contactos** y **después los horarios** (montaje, prueba y show), antes de las familias. Ya no están dentro de *General*. Igual en la app, en el PDF y en el enlace del técnico; en el editor también van arriba.
- El primer bloque del editor se llama ahora **«Datos del rider»** (nombre, versión, tipo de letra e introducción), para no confundirlo con la familia *General*.
- **Enlace del técnico con bloques desplegables**, como en la app: todo sale plegado y se abre tocando el título. Al imprimir sale todo desplegado.
- Prueba `v66` ampliada.

## v3.36.0 — 05/12/2026 — Rider: cabeceras con el color de la oficina, texto justificado y tipo de letra
- **Cabeceras de familia** (Sonido, Luces, Vídeo, Hospitality, General): sin emoticonos, con el **color de la oficina** y de borde a borde. Ya no sale la barra negra en medio de la caja.
- **Textos justificados** en el rider (al verlo, en la página del técnico y en el PDF).
- **Tipo de letra del rider**: al editarlo, en *Datos del rider* (antes *General*), se elige entre Fira Sans (la de la app), Neutra, Clásica (con remates), Muy legible y Estrecha. Se ve igual en la app, en el PDF y en el enlace del técnico.
- **Impresión sin cortes**: ningún bloque se parte entre dos páginas, y el título de cada familia va siempre pegado a su primer bloque (antes la cabecera de Hospitality podía quedarse sola al final de una hoja).
- Prueba `v66` ampliada.

## v3.35.0 — 05/12/2026 — Código de color, rider por familias y enlace para el técnico de la sala
- **Código de color**: en *Mi oficina* (y en la imagen de cada banda), junto a cada color hay una casilla para **escribir o pegar el código** (`#401115`). La casilla y la muestra van a la par, y si el código está mal escrito se marca en rojo.
- **Rider por familias**: los apartados del rider van agrupados en **Sonido** (sistema de audio, control, monitores, escenario, lista de canales y stage plot), **Luces**, **Vídeo** (nuevo), **Hospitality** y **General** (montaje, prueba y show, requisitos especiales, miembros y contactos). Igual al editar, al verlo y en el PDF.
  - Cada apartado se puede pasar a otra familia con su selector, y cada familia tiene su «+ Añadir apartado». El orden se elige dentro de cada familia.
  - Los planos salen en su familia (iluminación y patch en luces, escenario e input list en sonido, vídeo en vídeo). Tipo de adjunto nuevo: «Plano de vídeo / pantallas».
  - Los riders que ya existían se reparten solos por el nombre de cada apartado, sin perder nada.
- **Enlace para el técnico de la sala**: en la ficha de cada rider, «Crear enlace para el técnico». Se abre **sin cuenta**, como en la app y **solo para leer**, con el nombre, el logo y los colores de la oficina, y con los planos. **Se actualiza solo** cada vez que se guarda el rider. Botones para mandarlo, copiarlo, verlo como el técnico, desactivarlo o cambiarlo por uno nuevo. Página nueva `rider.html`; reglas nuevas `riders_publicos`.
- Pruebas: nueva `v66`; ajustadas `v30` y `v43`.

## v3.34.2 — 05/12/2026 — Arreglo: «Quitar» la portada o el logo de la oficina
- En *Mi oficina*, al pulsar **«Quitar»** en la portada (o en el logo) salía por error la ventana «Quitar de la oficina», la que sirve para quitar a una persona del equipo, y la portada no se quitaba. Ya no sale: la imagen desaparece y se queda quitada al pulsar **«Guardar imagen y estética»**.
- La prueba `v65` lo comprueba.

## v3.34.1 — 04/12/2026 — La línea y el aro de la animación se ven siempre
- Si el color de la oficina casi no se distingue sobre el fondo de la animación (por ejemplo, granate oscuro sobre gris oscuro), la línea bajo el nombre y el aro del logo se aclaran manteniendo el mismo tono, hasta que se vean bien.

## v3.34.0 — 04/12/2026 — Animación de entrada con el logo de la oficina
- La **primera vez** que alguien entra (para registrarse) sale la animación de Stage Pilot, como siempre.
- A partir de ahí, **cada vez que abre la app** ve una animación con el **logo, el nombre y los colores de su oficina** (los miembros de banda, además, con el nombre de su banda debajo). Si la oficina no tiene logo, salen sus iniciales.
- La pestaña ya lleva el nombre de la oficina mientras se ve la animación.
- Al cerrar sesión se olvida y vuelve la de Stage Pilot. En un dispositivo marcado como compartido no se guarda.
- Prueba nueva `v65`.

## v3.33.0 — 04/12/2026 — Marca blanca: la app es de cada oficina
- Al entrar, la app lleva el **nombre y el logo de tu oficina** en la cabecera, en la **pestaña del navegador** (título e icono) y los **colores** de su estética, también en la barra del móvil.
- Los **miembros de banda** ven la app de la oficina que lleva su banda (con el nombre de la banda debajo), no la de Stage Pilot. La estética propia de la banda sigue en su ficha.
- «Stage Pilot» queda discreto: «Con Stage Pilot» en Ajustes y en el pie del PDF. El texto que se comparte, la invitación a la banda y el tour party llevan el nombre de la oficina. Al cerrar sesión, la pantalla de entrada vuelve a ser de Stage Pilot.
- Nombres de oficina largos: la cabecera usa letra algo más pequeña y corta con «…» si no cabe.
- Prueba nueva `v64`.

## v3.32.0 — 04/12/2026 — Pregunta: un chat para consultar tus conciertos
- Botón nuevo en la cabecera (el **bocadillo**, junto a «?») y en *Más → Pregunta*: escribes en lenguaje normal, por ejemplo **«¿a qué hora es el concierto mañana?»**, y contesta con el dato y un **enlace a la hoja de ruta**.
- Entiende **hoy, mañana, el sábado, el 12, el 12 de diciembre, este fin de semana, la semana que viene…** y preguntas sobre hora del concierto, prueba de sonido, carga, puertas, horario, hotel, viajes, dirección, parking, wifi, contactos, catering, invitados, setlist, backline y emergencias. También bandas y sus miembros, vehículos (ITV, seguro), material y el directorio de la oficina.
- **Gratis y privado**: funciona en el propio dispositivo, sin IA ni servicios de fuera, y solo usa lo que cada persona ya puede ver (la banda no ve lo de otras bandas ni el directorio de la oficina).
- Si no entiende la pregunta, o no encuentra lo que nombras, lo dice y propone ejemplos que se pueden pulsar. La conversación se borra al cerrar la app.

## 04/12/2026 — Música en el vídeo de la web
- El vídeo de stagepilot.es ya tiene música: «Pop Rock Commercial», de Twisterium (Pixabay, licencia de Pixabay: gratis, también para promoción). Con fundido al final; las imágenes no cambian. Archivo nuevo `web/video/stagepilot-v4.mp4` (sustituye al v3, que no tenía sonido).
- Aviso: la canción está registrada en Content ID de YouTube; si se sube el vídeo a YouTube o Instagram puede salir un aviso de derechos (no lo quita).

## 04/12/2026 — App Check ya bloquea y dominio verificado en GitHub
- **App Check aplicado en la base de datos** (Cloud Firestore): ya no solo observa, ahora rechaza lo que no venga de la app. Antes de activarlo, 210 de 210 peticiones de la última semana venían verificadas.
- En el inicio de sesión (Authentication) sigue solo observando: el botón de leer el Gmail de otra cuenta de la oficina abre un segundo inicio de sesión sin App Check y dejaría de funcionar.
- **stagepilot.es verificado** en la organización `stagepilot-es` de GitHub (registro TXT nuevo en OVH).

## v3.31.0 — 04/12/2026 — Presskit para el promotor y pestaña de merchandising
- **Presskit** de la oficina (en *Mi oficina*) y de cada banda (en su ficha): título, subtítulo, biografía, contacto, enlaces (web, Spotify, YouTube…), **fotos y archivos** (fotos de prensa, logos, rider, dossier en PDF; hasta 15 MB por archivo y 150 MB por presskit, sin perder calidad).
- **Enlace para el promotor**: abre una página con todo, sin cuenta, y puede bajar cada archivo o **«Descargar todo»** en un ZIP. Botón **«Mandar al promotor»** (correo con el enlace) y «Copiar enlace». Se puede **desactivar** o cambiar por un **enlace nuevo** en cualquier momento.
- Lo prepara la oficina; el de la banda también quien puede editar la ficha de la banda. La banda lo ve.
- **Merchandising en su propia pestaña**, junto a Vehículos y Material (también en el menú *Más*), con selector de banda.
- **Pedidos al proveedor**: proveedor, fechas, qué se pide (producto, talla, cantidad, coste). Al marcarlo **«Recibido» se suma solo al stock**; si se deshace, se resta.
- **Permisos de merch por persona** (ficha de la banda → Miembros): «Gestionar el merchandising» (productos, stock, ventas y pedidos) y «Ver el merchandising». De serie la banda lo ve y lo gestionan los editores, como hasta ahora; la oficina puede dar o quitar cada permiso. El coste y los pedidos solo los ven la oficina y quien lo gestiona.
- **Reglas de Firestore actualizadas** (presskits, pedidos de merch y permisos nuevos).

## 02/12/2026 — Acceso de prueba para invitados
- Dos enlaces personales para probar la app como editor en stagepilot.es/prueba/, hasta el 9 de diciembre. Es la demo: lo que hagan solo se guarda en su dispositivo y no llega a la app real. Al caducar se borra y no se puede volver a entrar.

## v3.30.0 — 03/12/2026 — Pasar roles a otro correo
- En *Oficinas y personal* (administrador): «Pasar roles a otro correo» cambia un correo por otro en todas las oficinas y bandas, con el mismo rol. Enseña antes qué va a cambiar. Pensado para pasar todo de martinezmartinguillermo@gmail.com a stagepilot.produccion@gmail.com.

## v3.29.0 — 03/12/2026 — Comentarios y sugerencias, nuevo administrador
- Nuevo apartado **Más → Comentarios y sugerencias**: cualquiera con sesión escribe una sugerencia, un fallo o un comentario. El administrador los lee en el buzón de esa misma pantalla (marcar como leída, borrar) y le llega un aviso al móvil.
- El administrador pasa a ser **stagepilot.produccion@gmail.com** (antes el correo personal de Guille).

## 03/12/2026 — Vídeo con voz y música
- El vídeo de la web lleva voz en español explicando cada parte y una música original compuesta para él (sin derechos de terceros). La música baja sola cuando habla la voz.

## v3.28.0 — 03/12/2026 — Instalar con un toque y vídeo
- Nueva página **app.stagepilot.es/instalar.html**: reconoce el dispositivo. En Android y en Chrome/Edge del ordenador instala con un toque; en iPhone/iPad enseña los tres toques con una flecha al botón Compartir; en Safari de Mac, «Añadir al Dock». Desde el ordenador, un código QR para instalarla en el móvil.
- La web tiene apartado **Descárgala** y el **vídeo** «Stage Pilot en un minuto» (73 s, la app de verdad con datos de ejemplo).

## 03/12/2026 — Modo invitado
- Enlaces para invitados en stagepilot.es/invitado/: la app con datos de ejemplo y rol de editor, solo en su dispositivo (nada llega a la app real). Caducan el 10/12/2026: entonces se borra lo que tengan y no pueden volver a entrar.
- La web pública ya funciona en https://stagepilot.es con HTTPS.

## 02/12/2026 — Web pública
- Nueva web de presentación de Stage Pilot (carpeta `web/`), con la estética de la app y capturas reales de la demo. Se publica desde el repositorio `stagepilot-web`.

## v3.27.0 — 02/12/2026 — Invitaciones por correo, ver como cada rol, colores y tour party
- **Invitaciones por correo**: la oficina manda una invitación a cada compañero y a cada persona de la banda, por separado. El acceso queda preparado con su rol y unido a su nombre de la banda. Solo entra quien use la cuenta de Google de ese correo. La oficina ve si ya ha entrado y puede reenviarla.
- El enlace general de la banda sigue disponible, plegado debajo.
- **Ver la app como cada rol** (solo administrador): perfiles de prueba de responsable, editor, consulta, editor de banda y lector, con una barra para volver a administrador. Se borran con un botón.
- **Colores de la oficina**: cabecera, fondo, tarjetas, bordes, texto y enlaces, en modo claro y oscuro, con aviso si algo se lee mal. El texto de la cabecera se adapta solo.
- **Tour party** en la banda: eliges quién va (y otras personas como chófer o tour manager), PDF con los datos que elijas (contacto, dieta, DNI) y envío por correo con el PDF adjunto.
- En cada **hoja de ruta**: cargar la tour party de la banda, añadir o quitar gente solo para esa fecha, verla en la hoja impresa y mandarla en PDF.

## 02/12/2026 — Dominio propio
- La app ya está en **https://app.stagepilot.es** con HTTPS. La dirección antigua de GitHub redirige sola a la nueva.
- Los enlaces del formulario del promotor salen ya con stagepilot.es (no aparece tu nombre de GitHub).

## v3.26.0 — 02/12/2026 — Enviar desde el Gmail de la oficina
- Plantilla del formulario del promotor: nuevo campo **«Desde qué correo se envía»**. Los correos a promotores salen desde la cuenta de Gmail de la oficina y no desde la personal de cada uno. El hilo sigue siempre en esa cuenta.
- El correo antes de enviarse indica desde qué cuenta sale.
- La política de privacidad usa el correo de la oficina (stagepilot.produccion@gmail.com) como contacto.

## v3.25.0 — 02/12/2026 — Formulario del promotor más flexible y repaso del modo oscuro
- **Arreglado:** los cambios de la plantilla no llegaban a los enlaces ya enviados. Ahora, al guardar la plantilla, se actualizan todos los enlaces abiertos (sin revisar ni caducados).
- **Horario a elegir:** al crear el enlace (y en «Más opciones») se marca qué horas ve el promotor. La salida de la banda, los viajes y similares vienen quitados de serie. Al aplicar sus cambios, lo que no vio se mantiene y todo se ordena por hora.
- **Fecha de caducidad** del enlace a elegir (hasta 120 días), y se puede cambiar después.
- **El correo se puede editar antes de enviarlo:** destinatario, asunto y texto (también la copia de lo que rellenó). Avisa si se quita el enlace.
- Plantilla: botones «Todo: No / Solo ver / Pedir» en cada bloque (por ejemplo, todo el Hotel de golpe).
- **Modo oscuro:** arreglado el selector de oficina (las opciones salían negras sobre fondo oscuro) y repasadas todas las pantallas con un control automático de contraste: etiquetas «Administrador» y «caducada», listas desplegables y textos de ejemplo. La página de privacidad y la del promotor siguen el tema elegido.
- Modo claro: textos amarillos un poco más oscuros para que se lean mejor.

## v3.24.1 — 02/12/2026 — Mensaje claro si la API de Gmail está desactivada
- Al enviar el formulario del promotor (o leer Gmail) la app distingue si falta tu permiso o si la API de Gmail no está activada en Google Cloud, y lo dice tal cual.

## v3.24.0 — 02/12/2026 — Refuerzos de seguridad, copias de seguridad y medidor de espacio
- **App Check con reCAPTCHA** (invisible, gratis hasta 10.000 comprobaciones al mes): cada petición a la base de datos lleva una prueba de que viene de la app, también desde el formulario del promotor. Sin claves secretas. De momento en modo «observar».
- **Quitado «localhost»** de los dominios autorizados de inicio de sesión.
- **Copia de seguridad semanal** (domingo de madrugada) con GitHub Actions: toda la base de datos, cifrada con una contraseña (secreto `COPIA_CLAVE`), guardada 90 días. Restauración desde GitHub: de serie solo recupera lo borrado, sin tocar lo demás.
- **Medidor de espacio** en Más → Ajustes (solo administrador): espacio usado de 1 GB, lo que más ocupa y la fecha de la última copia. Aviso en la app y notificación al móvil por encima del 80 %.
- La política de privacidad incluye reCAPTCHA y las copias de seguridad.

## v3.23.0 — 02/12/2026 — Política de privacidad y repaso de seguridad
- **Política de privacidad completa** en `privacidad.html` (RGPD y LOPDGDD, en lenguaje claro): responsables, datos (DNI, salud, promotores), bases legales, quién ve qué, proveedores, plazos, seguridad, derechos y AEPD, cookies y menores.
- Enlazada desde la pantalla de entrada, desde Más → Ajustes → Privacidad y desde el formulario del promotor.
- El aviso corto de privacidad ya menciona los DNI, la preproducción y el envío por Gmail.
- Repaso de seguridad: reglas de la base de datos, escapado de todo lo que se pinta, política de contenidos, clave de la app limitada a sus webs y dominios autorizados. Sin fallos encontrados.

## v3.22.0 — 02/12/2026 — Formulario del promotor y pestaña Preproducción
- **Pestaña Preproducción** (solo responsable y editores de la oficina): ocupa el sitio de «Lugares», que pasa a «Más». Lista las fechas próximas con su checklist, el contacto del promotor y en qué punto está su formulario; filtros «Por revisar», «Sin formulario» y «Pasadas». Las bandas y la consulta siguen viendo «Lugares».
- **Más → Formulario del promotor:** plantilla de la oficina para todos los eventos. En cada dato de la hoja de ruta se elige «No», «Solo ver» o «Pedir»; qué tareas de la preproducción se le preguntan; preguntas propias; texto de bienvenida, asunto y texto del correo, y días de caducidad. **Nunca se incluye nada de dinero.**
- **En cada fecha (pestaña Preproducción):** «Crear enlace y enviar por Gmail». El correo sale desde tu Gmail y queda un hilo. También «Abrir en Gmail para escribirlo yo», copiar el enlace o verlo como el promotor.
- **El promotor** abre el enlace sin registrarse (móvil u ordenador), con tu logo; ve solo lo que le dejas ver y rellena lo que le pides. Se guarda en su dispositivo mientras escribe y puede cambiarlo hasta que lo revises.
- **Cuando contesta:** aviso en la barra, en la app y en el móvil. Ves lo que propone al lado de lo que hay, marcas lo que quieres y pulsas «Aplicar»: pasa a la hoja de ruta y a la preproducción (las tareas preguntadas se marcan hechas con su comentario). «Mandarle copia de lo que rellenó» responde en el mismo hilo de Gmail.
- El enlace caduca (30 días de serie) y se puede alargar, actualizar con los datos de ahora, rehacer o borrar.
- Seguridad: el promotor solo puede leer su formulario y escribir su respuesta; nunca toca la hoja de ruta directamente.

## v3.21.0 — 02/12/2026 — Hoja de ruta: orden y bloques a elegir
- Nuevo bloque al editar la hoja de ruta: **«Hoja impresa: orden y bloques»**. Lista los 23 bloques (recinto, horario, hotel, contactos…) con flechas para cambiar el orden y una marca para incluirlos o no.
- De serie salen todos los bloques que tienen datos; los vacíos se indican («sin datos, no sale»).
- El orden y los bloques quitados se respetan en la hoja impresa, el PDF, el tour book y el texto para WhatsApp.
- Botón «Volver al orden de serie».

## v3.20.1 — 02/12/2026 — Repaso completo de la app
- Recorrido automático por las 40 pantallas con las 5 personas de la demo, en ordenador, móvil vertical y móvil horizontal: ningún error de programa.
- **Rider en el móvil:** el botón del editor de stage plot y la lista para ordenar apartados ya no se salen de la pantalla.
- **Fichas que no existen o que no puedes ver** (vehículo, material, banda, merch): ahora lo dice con un enlace para volver, en lugar de quedarse en «Cargando…».
- «Vehículos» tiene icono propio en «Más» (antes era el mismo que «Viajes»).
- El botón de buscar dirección en «Lugares» tiene nombre para los lectores de pantalla.

## v3.20.0 — 02/12/2026 — El tiempo del día del concierto en la hoja de ruta
- **La previsión sale siempre que la hoja tenga ciudad** (antes solo si el recinto tenía coordenadas guardadas). Si no hay coordenadas, se busca la ciudad.
- Más datos: cielo, mínima y máxima, probabilidad de lluvia y litros, viento y rachas, y hora de la puesta de sol.
- **A la hora del concierto** (la del horario: «Concierto», «Show», «Actuación»…): temperatura, cielo, lluvia y viento.
- Avisos destacados: lluvia probable, rachas fuertes, mucho calor o helada (y si el escenario es descubierto).
- Si faltan más de 15 días, dice que la previsión aparecerá 16 días antes.
- **La hoja impresa lleva el tiempo** consultado al abrir la hoja (se guarda un día en el dispositivo).
- Fuente: Open-Meteo, gratis y sin claves.

## v3.19.0 — 02/12/2026 — Vehículos y Material por separado; de la oficina o de una banda
- **Dos entradas en «Más»:** «Vehículos» y «Material», cada una con su pantalla (antes compartían una con pestañas). Desde cada una hay un enlace a la otra.
- **Cada ficha tiene dueño:** la oficina (la pueden usar todas sus bandas) o **una banda en exclusiva** (etiqueta «Solo …»). Se elige en «De quién es» al crearla y se puede cambiar después.
- **Lo exclusivo de una banda solo lo ven esa banda y la oficina que la gestiona.** Las demás bandas no lo ven; lo garantizan también las reglas de la base de datos.
- Los miembros de una banda entran ahora en Vehículos y Material y ven lo suyo; quien edita la banda puede añadir, cambiar y borrar sus fichas. Los lectores solo miran.
- Filtros por dueño (Todo, Oficina, cada banda). El CSV lleva una columna «De».
- En la hoja de ruta solo se puede elegir lo de la oficina y lo exclusivo de esa banda.
- Los avisos de ITV, seguro y revisión incluyen también los vehículos de las bandas. Al borrar una banda se borran sus vehículos y material.
- Las fichas antiguas marcadas «De una banda» siguen en la oficina; al editarlas se propone pasarlas a esa banda.

## v3.18.0 — 02/12/2026 — Estilo de las tablas impresas con el color de la oficina
- **Mi oficina → «Hoja impresa»:** tres estilos para las tablas de las hojas de ruta, tour books y riders impresos, siempre con los colores de la estética de la oficina:
  - **Sencillo:** líneas finas y títulos con una barra de color (el de siempre).
  - **Con color:** títulos de bloque, cabeceras de tabla y resumen de horas rellenos con el color de la oficina, y los nombres de los datos en un tono suave.
  - **Cebra:** filas alternas con un tono suave (horario, cartel, viajes, invitados, lista de canales…).
- Se guarda en la oficina y llega a sus bandas, así sus miembros imprimen con el mismo estilo. Guardar la estética no lo borra.
- La numeración de páginas («Página 1 de 3») sale en hojas de ruta, tour books y riders desde la 3.17.0.

## v3.17.0 — 02/12/2026 — Rider impreso con la oficina y páginas numeradas
- **El rider impreso lleva arriba la cabecera de la oficina** (logo, nombre, contacto, colores y tipo de títulos de su estética) con el rótulo «Rider técnico». Debajo siguen el logo de la banda, el nombre del rider y la versión.
- **Numeración de páginas** («Página 1 de 3») abajo, en el centro, en todo lo que se imprime: riders, hojas de ruta y tour books.
- Siguen sin salir la dirección de la web, la fecha y el título del navegador: arriba la página no tiene margen, y abajo, al haber un pie propio, Chrome no pone el suyo.

## v3.16.0 — 02/12/2026 — Hoja de ruta impresa rediseñada con la imagen de la oficina
- **Cabecera de la oficina arriba:** logo, nombre y contacto, con el color de su estética (Gira, Neón, Festival, Clásico, Bosque, Hielo, Directo o Minimal), su acento y su tipo de títulos (Cartel o Sobria).
- **Bloque del concierto:** tipo de día, título grande, fecha, ciudad, la banda con su logo y la fecha destacada en un recuadro.
- **Mucho más aire:** letra algo mayor, más espacio entre líneas y entre bloques, títulos de bloque con una barra del color de la oficina y tablas más despejadas.
- Los datos largos (control de accesos, sonido, luces…) ocupan todo el ancho, y los cortos rellenan los huecos sin dejar celdas sueltas.
- El resumen de horas, las cabeceras de las tablas y los avisos usan un tono suave del color de la oficina. Pie con la oficina y su contacto.
- El color se imprime aunque el navegador tenga desactivados los «gráficos de fondo». Si el acento es muy claro (p. ej. blanco en «Minimal»), en papel se usa el color de la cabecera.

## v3.15.0 — 02/12/2026 — Hoja de ruta impresa más ordenada
- **Resumen del día** arriba, debajo del título: las horas clave en cajas grandes (llegada, prueba, puertas, shows, curfew…), sacadas del horario.
- **Recinto, técnica del recinto y promotor a todo el ancho, en dos columnas**: la primera página ya no deja media hoja en blanco.
- **Cartel en dos tablas claras:** «Cartel» (banda, citación, prueba y concierto, ordenado por hora de concierto; la madrugada va detrás) y «Quién lleva cada mesa» (P.A., monitores y luces con técnico y mesa de banda o local, más backline y tarimas). Las observaciones van en un recuadro aparte.
- **Ya no salen duraciones imposibles:** si una hora está cruzada (por ejemplo, prueba de 04:12 a 00:17), no se calcula «1205 min». Las duraciones de hasta 6 horas se ven, también pasada la medianoche (23:30–00:40 · 70 min).
- La duración del set lleva «min» si es solo un número.

## v3.14.1 — 02/12/2026 — Versión de la app en Ajustes
- **Arriba del todo en Ajustes** se ve la versión instalada (p. ej. «Stage Pilot 3.14.1»), siempre a la vista, sin tener que abrir ningún bloque. Antes solo salía muy pequeña dentro de «Cuenta», que está plegado.
- Botón **«Buscar actualizaciones»**: si hay una versión nueva, la descarga y sale el aviso para actualizar; si no, dice que ya tienes la última.
- Enlace para ver las novedades de cada versión.

## v3.14.0 — 01/12/2026 — Buscador de direcciones y lugares en toda la app
- **En todos los campos de direcciones y lugares** salen sugerencias de sitios reales mientras escribes:
  - hoja de ruta: ciudad, nombre y dirección del recinto, dirección de descarga, hotel y su dirección, hospital;
  - origen y destino de cada tramo de viaje y dirección de los lugares guardados;
  - directorio: nombre, dirección y ciudad;
  - Lugares cercanos y la calculadora de Viajes.
- **Confirmación:** al elegir una sugerencia, o al salir del campo sin elegir, la app comprueba que el sitio existe. Si existe, lo confirma en verde con su nombre completo («✓ Sala Porta Caeli, Calle de Mariano de los Cobos, 47014 Valladolid…»); si no lo encuentra, avisa en amarillo. Sin conexión avisa, pero deja guardar.
- **Relleno automático:** al elegir el recinto se completan su dirección, la ciudad y su ubicación en el mapa (si estaban vacías). Al elegir el hotel, su dirección. En el directorio, la ciudad y la ubicación.
- Se maneja con el dedo, con el ratón y con el teclado (flechas e Intro).
- Las sugerencias vienen de **Photon** (el buscador de OpenStreetMap para autocompletar, gratis y sin clave) y la comprobación, de OpenStreetMap. Si Photon falla, se usa OpenStreetMap.

## v3.13.0 — 01/12/2026 — Stage plot a medida, orden del rider e impresión limpia
- **Stage plot:**
  - **Color del escenario:** se elige entre colores preparados o cualquier otro (↺ vuelve al del estilo).
  - **Número de leyenda propio** para cada elemento («Nº en la leyenda»). Si se deja vacío, se numera solo sin repetir los elegidos. La leyenda sale ordenada.
  - **Las etiquetas giran con su elemento.** Si la batería se pone a 45º, su título también. Pasados los 90º se dan la vuelta para leerse siempre del derecho.
- **Rider: orden de los apartados.** Nuevo bloque «Orden de los apartados» para subir o bajar los tiempos, cada sección, la lista de canales, el stage plot, los adjuntos, los miembros y el contacto. Se respeta en pantalla y al imprimir. Al mover secciones con sus flechas, el orden se mantiene en sintonía.
- **Impresión y PDF sin la dirección, la fecha ni el título** que añade el navegador arriba y abajo. La página se imprime sin margen (no queda sitio para esos textos) y el margen va dentro del documento, repetido en todas las páginas.

## v3.12.0 — 01/12/2026 — La oficina, protagonista, y ticks que se marcan a mano
- **Cabecera de la app:** logo de la oficina más grande y su nombre bien visible; «Stage Pilot» queda como rótulo pequeño.
- **Portada de la oficina:** en Mi oficina → «Logo, portada y estética» se sube una portada, como en las bandas. Medida recomendada: 5:2, 1200 × 480 px.
- **Cabecera grande de la oficina** arriba de Bandas y de Hojas de ruta: portada, logo, nombre y contacto. Sin portada, se ve con el color de la oficina.
- **Ticks a mano en toda la app:** tocando el tick de un bloque se marca como completo aunque falten campos (o como pendiente aunque estén todos). Sale con un aro para distinguirlo; tocándolo otra vez lo vuelve a calcular la app.
  - En hojas de ruta y bandas se guarda con la ficha y lo ve todo el equipo. En los demás formularios se recuerda en el dispositivo.
  - El aviso al guardar ya no cuenta los bloques marcados como completos.
  - Tocar el tick no abre el bloque.
- **Reglas de Firestore actualizadas** (portada de la oficina).

## v3.11.0 — 01/12/2026 — Stage plot profesional, arrastre arreglado y medidas de cada archivo
- **Arreglado:** en el editor del stage plot, al arrastrar un elemento se iba muy desplazado a la derecha (más de 100 px). La app medía el ratón sobre el dibujo anterior, que ya no estaba en pantalla. Ahora el elemento sigue al ratón y al dedo, en ordenador, tablet y móvil (en vertical y en horizontal).
- **Stage plot rediseñado como un plano técnico:**
  - papel blanco con elementos de contorno oscuro y relleno suave (también en la paleta);
  - cotas del ancho y del fondo en metros;
  - título del plano y medidas en la cabecera;
  - «Fondo del escenario» arriba y la boca del escenario marcada;
  - debajo, «Izquierda · Público · Derecha» vistos desde el público;
  - escala gráfica de 2 m y leyenda numerada más limpia.
  - Es el estilo por defecto, en pantalla, en el PDF, en PNG y en SVG. El estilo oscuro sigue disponible.
- **Medidas recomendadas en cada subida de archivo:** logo (cuadrado, 512 × 512 px, PNG transparente), portada (5:2, 1200 × 480 px), fotos del DNI, foto de merch (800 × 800 px), adjuntos y PDF del rider (formatos y límites).
- Si subes un logo o una portada más pequeños de lo recomendado, o un logo que no es cuadrado, la app avisa de que puede verse mal.

## v3.10.0 — 01/12/2026 — Ventas de merch por concierto y arreglo de la lista de canales
- **Arreglado:** al editar un rider, la lista de canales salía vacía y no se podían quitar canales. La tabla y sus botones ✕ se quedaban fuera de la pantalla, a la derecha, por el estilo de los títulos de bloque de la v3.5. Ya se ven y se pueden quitar, en ordenador y en móvil. El arreglo vale para cualquier bloque con una tabla deslizable.
- **Ventas de merch por concierto:** si la banda tiene merch, cada hoja de ruta tiene el bloque **«Ventas de merch»**. Con «Apuntar ventas» se pone cuántas unidades de cada talla se han vendido esa noche, con el total en unidades y euros, y **se descuentan solas del stock**.
- **Se pueden corregir:** al cambiar una cantidad solo se ajusta la diferencia, así el stock no se descuadra. Si alguna talla se queda sin stock, se avisa y queda en 0.
- El inventario de merch muestra lo **vendido en conciertos** (en euros y en unidades) y cuántas unidades se han vendido de cada producto.
- **Permisos:** la banda ve las ventas; las apunta y corrige quien edita la banda. Al borrar la banda se borran también sus ventas.
- Nuevo paso en la guía. **Reglas de Firestore actualizadas** (colección `ventasMerch`).

## v3.9.0 — 01/12/2026 — Rooming de la banda y base de datos de merchandising
- **Rooming de la banda:** en «Editar banda» se apunta quién duerme con quién normalmente (individual, doble, twin, triple) con notas. Sale en la ficha de la banda. En cada hoja de ruta, el botón **«Copiar rooming de la banda»** rellena las habitaciones del hotel, y luego se pueden ajustar.
- **Merchandising de cada banda** (ficha de la banda → «Abrir merchandising»):
  - Productos por categoría (camisetas, sudaderas, vinilos, CD, gorras, bolsas, parches, pósters…), con foto, precio de venta, notas y **stock por talla o variante**. Hay un botón para poner de golpe las tallas S, M, L, XL y XXL.
  - **Aviso de stock bajo** (por defecto con 3 o menos; se puede cambiar en cada producto): la talla se marca en amarillo y se avisa en la ficha de la banda.
  - Resumen con productos, unidades y valor del stock a precio de venta. **Coste del stock y margen** solo para la oficina y los editores.
  - Buscador, filtros por categoría y **exportar el inventario a CSV**.
  - **Permisos:** la banda ve los productos, los precios y el stock. Los cambia quien edita la banda. El coste, el proveedor y las notas privadas solo los ven la oficina y los editores (se guardan aparte y las reglas de la base de datos lo protegen).
- Al borrar una banda se borra también su merch. Pasos nuevos en la guía (merch, inventario y rooming).
- Los bloques sin nada que rellenar (como «Foto») ya no llevan tick.
- **Reglas de Firestore actualizadas** (colección `merch`).

## v3.8.0 — 01/12/2026 — DNI de los miembros de la banda
- **Bloque «🔒 DNI de los miembros»** en la ficha de la banda y en «Editar banda». De cada persona se guardan el número (DNI, NIE o pasaporte), la fecha de caducidad y la **foto de las dos caras**.
- **Solo lo ven la oficina y quien edita la banda.** Pueden cambiarlo el administrador, la oficina (responsable o editor) y el editor de banda. La consulta de la oficina lo ve sin poder cambiarlo. Los miembros de la banda no lo ven, y las reglas de la base de datos tampoco les dejan leerlo.
- Las fotos se reducen y se guardan en JPEG: ocupan poco y pierden los datos ocultos de la foto (ubicación, modelo de móvil…). Tocando la miniatura se ve en grande.
- Avisos de «Falta el reverso», «Completo» y «Caducado».
- Al quitar a una persona de la banda se borra su DNI, y al borrar la banda, todos. El DNI no sale en el PDF ni en el tour book.
- En una banda nueva, el DNI se sube después de guardarla la primera vez.
- Nuevo paso «DNI de los miembros» en la guía.
- **Reglas de Firestore actualizadas** (colección `dni`).

## v3.7.1 — 01/12/2026 — La guía completa sale siempre entera
- La guía enseñaba solo los pasos de lo que ya existía en la oficina abierta. Si aún no había bandas, hojas de ruta, fichas o vehículos, se saltaba unos 27 pasos (salían 74 en lugar de 101).
- Ahora **explica siempre todo** (101 pasos para el administrador). Cuando aún no hay datos, el paso se explica igual, sin señalar nada en la pantalla.

## v3.7.0 — 01/12/2026 — Guía interactiva de toda la app
- **La guía explica ahora absolutamente todo**: 12 capítulos y más de 100 pasos para la oficina, adaptados a cada rol (la banda ve los suyos, sin las partes de la oficina).
- **Capítulos nuevos:** «Preproducción» (fases, plantilla, tareas, avance) y «Riders y stage plot» (secciones, lista de canales, stage plot a pantalla completa, plano de luces y adjuntos, PDF).
- **Hoja de ruta, bloque a bloque:** bloques plegables y ticks, pegar texto y autorrellenar, general, recinto, técnica del recinto, promotor, horario, show y setlist, cartel, viajes, hotel, entradas, hospitality, producción y merch, vehículos y material, invitados, contactos, prensa, seguridad y emergencias, finanzas y guardar. También editar, duplicar y borrar.
- **Más pasos:** bloques plegados y funcionamiento sin cobertura (en Primeros pasos), menú ⋯ y nueva ficha del Directorio, comprobación de ciudades y rutas guardadas en Viajes, Google Maps u OpenStreetMap y parkings según el vehículo en Lugares, autorrelleno de la oficina y simulación, notificaciones, instalar la app y valores de los viajes en Ajustes.
- Si lo que hay que enseñar está en un bloque plegado, la guía lo abre sola. Ahora espera a que cada pantalla termine de cargarse antes de señalar.

## v3.6.0 — 01/12/2026 — Información que faltaba en la hoja de ruta
Revisión completa comparando con Master Tour, Daysheets y las hojas de «advance» de producción. No se ha quitado nada; solo se ha añadido:
- **Técnica del recinto** (bloque nuevo): corriente, límite de sonido, posición FOH, equipo de sonido y de luces/vídeo del recinto, efectos permitidos (humo, pirotecnia, confeti…), seguridad y barrera, y enlace a la ficha técnica.
- **Show** (bloque nuevo): duración del set, intro/bases/click y **setlist**, que sale numerado en la ficha y en el PDF.
- **Hospitality:** duchas y toallas, y dietas/buyout.
- **Merchandising:** quién vende, comisión de la sala y puesto (ubicación, mesa, luz, datáfono).
- **Prensa y promoción** (bloque nuevo): entrevistas, meet & greet, firmas…
- **Seguridad y emergencias** (bloque nuevo): hospital o urgencias más cercano, responsable de seguridad y plan de evacuación. La ficha muestra siempre el **112** y un botón «Urgencias más cercanas» en Google Maps.
- **Lista de invitados:** tipo de pase (invitación, acreditación, backstage, prensa, foto, guest +1) y quién lo pide.
- **Componentes de la banda:** email y **contacto de emergencia** de cada persona.
- Todo sale también en el PDF y en el texto para compartir. El autorrelleno reconoce estos datos en correos y textos pegados, y la simulación completa los trae rellenos de ejemplo.

## v3.5.2 — 01/12/2026 — Todos los bloques plegados; los ticks solo informan
- **Todos los bloques de la app salen plegados**, no solo los de los formularios: fichas de hoja de ruta, banda, rider y directorio, Viajes, Ajustes, Mi oficina… Se abren tocando su título. Los botones que hay dentro de un título siguen funcionando sin plegar el bloque. Quedan abiertos los resultados que acabas de pedir (el cálculo de un viaje o la vista previa de una importación).
- **Los ticks solo informan.** Se puede guardar o salir aunque haya bloques en amarillo. Al guardar sale un aviso: «Falta información en Recinto, Hotel y 3 más. Lo verás en amarillo.»
- **Hoja de ruta: el título ya no es obligatorio.** Si se deja vacío, se pone el recinto y la ciudad, o «Sin título». Solo siguen siendo imprescindibles la banda y la fecha, porque sin ellas la hoja no se puede guardar ni ordenar. En bandas, oficinas, riders y fichas del directorio, solo el nombre.
- Al imprimir o sacar el PDF, todo sale desplegado.

## v3.5.1 — 01/12/2026 — Formularios plegados con estado y ciudades comprobadas
- **Todos los formularios salen plegados de serie** (hojas de ruta, riders, bandas, directorio, vehículos…). Se abre cada bloque tocando su título.
- **Tick en cada bloque:** verde si todos sus campos están rellenos y amarillo si falta alguno. Se actualiza mientras escribes, también al rellenar desde el directorio o con el autorrelleno.
- Al pulsar **Guardar** con algo obligatorio sin rellenar, se abre solo su bloque para que veas qué falta. La guía paso a paso abre los bloques que enseña.
- **Viajes: se comprueba que el sitio existe.** Al salir de Origen, Destino o una parada, la app lo busca y lo confirma en verde con el nombre completo («✓ Palencia, Castilla y León, España»). Si no lo encuentra, avisa en amarillo para que revises el nombre o añadas la provincia. Elegir una sugerencia de la lista también lo confirma.

## v3.5.0 — 01/12/2026 — Diseño más limpio y ordenado
- **Cabecera más baja y en una línea.** En el móvil, la etiqueta del rol sale abreviada («Admin»).
- **Títulos de página más pequeños** y el mismo espacio entre bloques en toda la app.
- **Todas las secciones con el mismo estilo** (título dentro y línea debajo). En los formularios, **se pliegan y despliegan tocando su título**, y el móvil lo recuerda. Si un campo de una sección plegada recibe el foco, la sección se abre sola.
- **Filtros en una sola fila que se desliza con el dedo** (categorías del Directorio y tipos de Lugares). En el ordenador se ven todos.
- **Directorio:** «+ Nuevo» es el botón principal. «Importar de Google Maps» y «Exportar CSV» pasan al menú «⋯». El buscador y el filtro de ciudad van en la misma línea.
- **Viajes:** los botones «Añadir parada», «Invertir» y «Usar recinto de un evento» quedan alineados.
- **Campos algo más compactos.** La letra sigue en 16 px para que el iPhone no haga zoom.
- **Barra «Cancelar / Guardar» pegada abajo, a todo el ancho**, con los botones a partes iguales en el móvil.
- **Móvil en horizontal:** barra inferior más baja, con el icono y el texto en línea.
- Las pruebas crean solas las imágenes que necesitan.

## Mantenimiento — 01/12/2026 — Pruebas y contexto dentro del repositorio
- Las pruebas automáticas (14 archivos, más de 200 comprobaciones) pasan a `tests/e2e/`, con `scripts/test.sh` para lanzarlas y `scripts/build-demo.sh` para la demo. Antes vivían fuera del repositorio y se podían perder.
- Nuevo `CLAUDE.md` con la arquitectura, las reglas de trabajo de Guille, los comandos y la lista para publicar una versión.

## v3.4.2 — 01/12/2026 — PDFs sin cortes, nuevo eslogan y aviso de versión nueva
- **PDF e impresión sin cortes** (hojas de ruta, tour book y riders):
  - Ningún bloque, párrafo, tabla ni fila se parte entre dos páginas: si no cabe, pasa entero a la siguiente.
  - Los títulos nunca se quedan solos al final de una página.
  - La **lista de canales** de hasta 32 canales va siempre en la misma hoja (letra un poco más compacta). Con más de 32 puede seguir en la siguiente y repite la cabecera.
  - El stage plot y los planos van enteros.
  - Las dos columnas de la hoja de ruta tampoco parten sus bloques.
  - Probado generando los PDF de la hoja de ruta completa y del rider de 32 y de 40 canales.
- **Nuevo eslogan: «Toda la banda, en una mano.»** Sale en la animación de entrada, en la descripción de la app y en la guía.
- **Animación de entrada:** el logo y el eslogan se quedan unos 3 segundos a la vista. Tocando se puede saltar. También se ve bien con el móvil en horizontal.
- **Aviso «Hay una versión nueva»** con un botón para actualizar: la app busca versiones nuevas al volver a ella y cada hora, así no se queda una versión antigua en el móvil.
- El botón «Ver a tamaño completo» ya no sale en el PDF.

## v3.4.1 — 01/12/2026 — Stage plot con el móvil en horizontal
- Con el móvil en horizontal, el escenario queda a la izquierda y la paleta y las propiedades en un panel a la derecha. La barra de herramientas va en una sola línea (se desliza si no cabe) y respeta la muesca de la pantalla.
- El escenario se ajusta siempre para verse entero (en vertical, en horizontal, en tablet y en ordenador) y se reajusta al girar el móvil. Con zoom se puede desplazar por todo el plano.
- Al añadir un elemento en el móvil se abren sus propiedades, también en los móviles grandes en horizontal.
- Probado en 844×390, 932×430, 390×844, tablet 1180×820 y escritorio.

## v3.4.0 — 01/12/2026 — Stage plot profesional y plano de iluminación
- **Editor de stage plot a pantalla completa**, en ordenador, tablet y móvil:
  - **117 elementos** en 11 categorías, con buscador: batería y percusión, guitarras, bajo y cuerdas, teclados, viento, micros y DI, monitores y P.A., escenario, iluminación y efectos, corriente y cableado, personas, formas y texto.
  - Cada elemento tiene etiqueta de dos líneas (p. ej. «Berta – voz» y «Ch 19 · SM58»), nota, color (12 colores o cualquiera), giro libre, voltear, tamaño exacto en metros, posición X/Y, posición y tamaño del texto, número de piezas (altavoces, congas…), altura de tarimas, traer delante o detrás y bloquear.
  - Asas para girar y cambiar el tamaño con el ratón o el dedo. Imán de 5 a 50 cm, rejilla, zoom y deshacer/rehacer.
  - Selección múltiple con Mayúsculas para alinear, repartir, duplicar o quitar.
  - Atajos de teclado: flechas, Supr, Ctrl+Z/Y/D/C/V.
  - **Leyenda numerada** automática. Título y texto del público personalizables. Estilo oscuro o claro.
  - **5 plantillas**: cuarteto rock, trío acústico, banda con vientos, DJ + voz y formación grande.
  - Descarga en **PNG** y **SVG**. El rider impreso usa el estilo claro.
- **Plano de iluminación y otros adjuntos en el rider:** plano de iluminación, plano de escenario, input list, patch/DMX u otro documento, con un máximo de 8 por rider. Valen imágenes JPG, PNG o WebP, que se reducen solas si son muy grandes, y PDF de hasta 5 MB. Las imágenes se ven dentro del rider y salen en la versión para imprimir.
- Seguridad: los datos del plano se limpian al dibujarlos, para que no puedan inyectar código. Nuevas reglas para los adjuntos.
- La banda completa de la simulación incluye ahora leyenda en el stage plot y un plano de iluminación.

## v3.3.1 — 01/12/2026 — Clave de push
- Creada la clave pública de notificaciones push en Firebase y añadida a la app: al activar las notificaciones, el dispositivo queda registrado para recibirlas con la app cerrada.
- **Avisos con la app cerrada en marcha:** el proceso de GitHub entra en Google Cloud **sin claves** (Workload Identity Federation: grupo `github`, proveedor `stage-pilot`, limitado a este repositorio). Lee Firestore y envía con la API v1 de FCM. Probado en GitHub Actions: se conecta y funciona.

## v3.3.0 — 01/12/2026 — Notificaciones en el móvil y el ordenador
- **Ajustes → Notificaciones:** se activan en cada dispositivo (móvil, tablet u ordenador) y cada persona elige qué recibe:
  - hojas nuevas o cambiadas por otra persona;
  - recordatorio del bolo (la víspera a las 20:00 y el mismo día a las 9:00, con la hora de citación y la del show);
  - tareas de preproducción que vencen hoy o mañana (oficina);
  - ITV, seguro y revisión a 30, 7 y 1 días (oficina);
  - solicitudes de oficina (administrador).
- Al tocar una notificación se abre la app justo en esa hoja, tarea o vehículo. Hay un botón de prueba.
- **Con la app abierta o en segundo plano** funcionan ya.
- **Con la app cerrada:** se envían por push (Firebase Cloud Messaging, gratis) con un proceso programado cada 15 minutos en GitHub Actions (`.github/workflows/avisos.yml` y `scripts/avisos.mjs`), también gratis. Necesita la clave pública de push (`VAPID_KEY` en `js/config.js`) y el secreto `FIREBASE_SERVICE_ACCOUNT` en GitHub.
- Al cerrar sesión, ese dispositivo deja de recibir avisos. Los dispositivos caducados se borran solos.
- En iPhone y iPad funcionan con la app instalada en la pantalla de inicio (iOS 16.4 o superior).
- Reglas: nueva colección `avisos_tokens`, que solo puede leer y borrar su dueño.

## v3.2.0 — 01/12/2026 — Buscador de lugares con Google Maps
- **Google Maps es ahora la fuente por defecto** del buscador de lugares, gratis y sin clave.
  - Al buscar sale un mapa de Google Maps con los resultados («restaurantes cerca de Sala Porta Caeli»). Al tocar un sitio se ven valoraciones, horarios, fotos y cómo llegar.
  - El botón **Abrir en Google Maps** lanza la misma búsqueda en la app del móvil.
  - Usa el filtro escrito (pizza, vegano…). Con una furgoneta alta o un camión busca «parking para furgonetas» o «parking para camiones y autocaravanas».
  - Debajo sigue la lista para guardar sitios en la hoja o en el directorio y para comprobar si cabe el vehículo, porque Google no da esas medidas.
  - Las otras fuentes siguen disponibles: «Solo lista (OpenStreetMap)» y «Google Places» con clave de la oficina.
- **Corregido:** la política de seguridad de la app bloqueaba los mapas de Google incrustados, también el del recinto en la hoja de ruta. Ahora se permiten `maps.google.com` y `www.google.com`.

## v3.1.0 — 01/12/2026 — Parkings según las medidas del vehículo
- **Vehículos:** nuevos campos de alto, ancho (con retrovisores), largo y peso máximo autorizado. Salen en la ficha y en el CSV.
- **Buscador de lugares → Parkings:**
  - Eliges un vehículo de la oficina o de la hoja de ruta (si la hoja lleva uno, se propone solo) o escribes las medidas a mano.
  - Se leen de OpenStreetMap la altura, anchura, longitud y peso máximos, el tipo de parking (subterráneo, de plantas, en superficie…), si admite camiones, las plazas y si es de pago.
  - Cada parking dice **✅ Cabe**, **⛔ No cabe** (y por qué: «altura máx. 1,9 m, el vehículo mide 2,55 m») o **⚠️ Sin confirmar**: subterráneo o de plantas sin altura indicada, o plazas normales para un vehículo de más de 5,5 m.
  - Ordena primero los que caben, con opción de **ocultar los que no caben**.
  - Ahora salen también los parkings sin nombre en el mapa.
  - Con Google Places avisa de que Google no da medidas.

## v3.0.2 — 01/12/2026 — Corrección
- Corregido: «Nuevo rider» daba el error «Cannot set properties of undefined». Añadida una prueba que crea un rider desde cero.

## v3.0.1 — 01/12/2026 — Simulación «banda completa»
- Nuevo botón en *Más → Oficinas y personal → Simulación → Crear banda completa* (solo administrador).
- Crea la oficina ficticia «SIM · Faro Producciones» con la banda «Los Faros del Sur», que tiene **todos los campos de la app rellenos**:
  - ficha con logo, portada, estética, 8 miembros con dietas, enlaces y notas;
  - 5 miembros con permisos distintos e invitación que caduca;
  - 2 riders (32 canales, stage plot de 25 elementos, 8 secciones y PDF adjunto);
  - 9 hojas (concierto, festival con cartel de 4 bandas, viaje, día libre, promo, ensayo, cancelado, provisional y uno pasado) con todos los campos;
  - preproducción con responsables, fechas y notas;
  - finanzas y datos compartidos;
  - directorio con un tipo de cada, 3 vehículos con avisos, 18 materiales, rutas guardadas, autorrelleno aprendido y registro de actividad.
- Se borra con «Borrar la simulación».

## v3.0.0 — 01/12/2026 — Preproducción, autorrelleno, riders con stage plot y permisos por persona
- **Preproducción (solo la oficina):** cada evento tiene dos pestañas, *Preproducción* (primero) y *Hoja de ruta*.
  - Checklist por fases (contratación, técnica, logística y viaje, hospitality, promoción y venta, día del show y cierre), con 29 tareas de plantilla.
  - Cada tarea tiene responsable, fecha límite (en rojo si se pasa) y notas.
  - Sustituye al antiguo *advance*: las tareas que ya existían aparecen en «General», y un botón añade las que faltan de la plantilla. El avance se sigue viendo en la lista de hojas.
- **Autorrelleno de hojas de ruta:**
  - En el formulario hay un desplegable *Pegar texto o correo*. Reconoce líneas «Etiqueta: valor» y horarios («Prueba de sonido: 17:30 – 18:15» o «21:00 Puertas»).
  - Propone a qué campo va cada dato. Tú corriges y aplicas.
  - **Aprende:** cada corrección se guarda en la oficina y la próxima vez se asigna sola (marcada como «aprendido»).
  - Cada oficina configura sus **buzones** (booking, producción…) y una búsqueda habitual. En *Autocompletar con Gmail* se elige el buzón (solo lectura, pidiendo entrar en ese buzón) y un botón abre la hoja con el correo ya analizado.
- **Riders:** repositorio en *Más → Riders* y en la ficha de cada banda.
  - Secciones libres (renombrar, ordenar, añadir y quitar) con una plantilla basada en un rider real de gira: audio, F.O.H., monitores/IEM, luces, escenario, requisitos especiales, hospitality, alojamiento y parking.
  - Tiempos de montaje, prueba y show.
  - Lista de canales: se puede pegar desde Excel.
  - **Stage plot** dibujado a mano: paleta de elementos, arrastrar con ratón o dedo, girar, cambiar de tamaño, nombrar, y medidas del escenario.
  - Miembros, contactos y **PDF original adjunto** (hasta 5 MB).
  - Vista para imprimir con la marca de la banda. Se vincula un rider a cada hoja de ruta.
- **Permisos por persona:** la oficina decide para cada miembro de banda, por separado, si puede:
  - crear y editar hojas,
  - editar la ficha de la banda,
  - crear y editar riders,
  - ver los datos económicos compartidos.
  El rol (lector o editor) es el punto de partida. Todo se comprueba también en las reglas del servidor y queda en el registro de actividad.
- **Hoja de ruta ampliada** (comparada con una hoja real de gira, sin quitar nada):
  - hora de fin y duración en el horario;
  - cartel con citación, prueba y concierto de cada banda, y técnicos y mesas propios o locales;
  - recinto: tipo, dirección de descarga, personal de carga, acceso al escenario, medidas, clearance, telón y control de accesos;
  - hotel: reserva, precio y pago, recepción, desayuno, parking y trayecto;
  - entradas y acreditaciones;
  - hospitality.
- **Revisión:** 31 pruebas nuevas, 7 pruebas actualizadas y todas las anteriores repetidas, en verde.

## v2.9.0 — 01/12/2026 — Seguridad, permisos económicos para bandas y simulación
- **Menú nuevo:** Bandas, Hojas, Viajes, Directorio, Lugares y Más. Los miembros de banda ven Mi banda, Hojas, Viajes, Lugares y Más.
- **Datos económicos para la banda:** por defecto la banda no ve nada de dinero. El responsable marca en cada banda qué ve: caché, entradas vendidas, precio, % de taquilla, taquilla, merchandising, gastos, resultado o condiciones. La banda recibe una copia solo con esos campos y nunca puede leer las finanzas completas (protegido por las reglas). Solo el responsable o el administrador cambian estos permisos.
- **Seguridad (investigación: lista de seguridad de Firebase, RGPD y AEPD):**
  - Registro de actividad en cada oficina: roles, permisos, enlaces, borrados y bajas. Solo se pueden añadir entradas y van firmadas por quien hace el cambio.
  - Registro general para el administrador: oficinas creadas, aprobadas, rechazadas o borradas.
  - Para borrar una oficina hay que escribir su nombre. El borrado es completo: bandas, hojas, finanzas, directorio, vehículos, material, rutas, equipo y registro, sin dejar datos sueltos.
  - Los enlaces de invitación caducan a los 7, 30 o 90 días, o nunca, y la regla lo comprueba en el servidor.
  - Todas las escrituras van firmadas por su autor (no se puede suplantar), con tamaño máximo para logos y portadas.
  - La app no funciona metida dentro de otra web (protección contra clickjacking).
  - **Dispositivo compartido:** no guarda ni la sesión ni la copia de los datos en el dispositivo.
  - **RGPD:**
    - Aviso de privacidad la primera vez que entras y en Ajustes.
    - **Descargar mis datos**, sin el token secreto del enlace.
    - **Darme de baja:** sale de todas sus bandas y oficinas y borra la cuenta.
    - Aviso de que las alergias y dietas por salud son datos especialmente protegidos.
  - El borrado masivo va por lotes (más rápido y con menos repintados).
  - Corregido: algunos botones fallaban tras una espera (registro de la biometría, guardar la imagen).
  - La cabecera ya no tapa lo que se desplaza a la vista.
- **Simulación (solo administrador):**
  - Botón en *Más → Oficinas y personal → Simulación*.
  - Crea 3 oficinas, 8 bandas con logo y portada, 64 hojas de ruta con horarios, viajes, hotel, advance, finanzas y lista de carga, directorio, 9 vehículos con avisos de ITV y seguro, 42 materiales, equipo y miembros.
  - Las personas usan correos `@simulacion.invalid`, con los que nadie puede entrar, así que solo la ve el administrador.
  - Un botón la borra entera sin tocar los datos reales.
- **Clave de la app restringida** en Google Cloud a `martinezmartinguillermo-cmyk.github.io`, `stage-pilot-91387.firebaseapp.com` y `stage-pilot-91387.web.app`. App Check no se activa: Fraud Defense (antes reCAPTCHA Enterprise) exige facturación en Google Cloud, y reCAPTCHA clásico está obsoleto. La protección de los datos la siguen dando las reglas.
- **Revisión:** 34 pruebas nuevas, entre ellas los intentos de saltarse las reglas. Se han repetido todas las anteriores y todo está en verde.

## v2.8.0 — 01/12/2026 — Vehículos y material, nueva marca y guía completa
- **Base de datos de vehículos:**
  - Datos de cada vehículo: tipo, matrícula, plazas, carga, volumen, consumo, combustible, si es propio, de una banda o de alquiler, y el proveedor.
  - Fechas de ITV, seguro y revisión, con avisos 30 días antes y cuando ya han caducado.
  - Estado: disponible, en taller o de baja.
- **Inventario de material:**
  - Sonido, luces, backline, vídeo, escenario, cableado, energía y merchandising.
  - Marca, modelo, número de serie, cantidad, flight case, peso, valor, ubicación y estado.
  - Valor total del inventario y búsqueda por marca o por número de serie.
- **Asignación a las hojas de ruta:**
  - Se eligen los vehículos y el material (con cantidades) de cada fecha.
  - Avisa de choques: el mismo vehículo en dos fechas del mismo día, o más unidades de las que hay.
  - La banda ve el vehículo y una **lista de carga** por flight case, que se puede marcar.
  - Todo sale también en la hoja impresa y en el texto para compartir.
- **Integración y exportación:**
  - La calculadora de viajes toma el consumo y las plazas del vehículo elegido.
  - Exportación a CSV.
  - Reglas: solo la oficina ve sus recursos; responsable y editor los editan.
- **Nueva imagen de marca:**
  - Símbolo propio: la ruta de la gira en forma de «S» que sale de un punto de origen y acaba en la flecha del piloto.
  - Iconos nuevos para todas las plataformas (iPhone, Android, escritorio).
- **Eslogan:** «Toda la gira, en un solo pase.»
- **Animación de entrada:**
  - La ruta se dibuja, aparece la flecha, la marca se revela con su corte de plantilla y entra la cinta con el eslogan.
  - Sale una vez por sesión, se salta tocando la pantalla y respeta «reducir movimiento».
- **Guía interactiva completa por capítulos:**
  - 10 capítulos: primeros pasos, hojas de ruta, bandas, directorio, vehículos y material, viajes, lugares, Gmail, oficina y equipo, y ajustes y seguridad.
  - Para una responsable son 57 pasos, adaptados a cada rol.
  - La primera vez arranca con «Primeros pasos» y ofrece seguir con la completa. El botón «?» abre el índice para elegir capítulo.
- **Revisión:** 24 pruebas nuevas de vehículos y material, y la guía recorrida entera: todos los pasos resaltan su elemento. Se han repetido las pruebas anteriores y todo está en verde.

## v2.7.0 — 30/11/2026 — Guía interactiva y personalización
- **Guía interactiva paso a paso dentro de la app:** aparece sola la primera vez que alguien entra (cada persona en su dispositivo). Va cambiando de pantalla y resalta cada parte con una tarjeta explicativa; tiene Atrás, Siguiente, Salir y teclado (← → Esc). Se adapta al rol: administrador 14 pasos, responsable 13, miembro de banda 8. Se vuelve a abrir con el botón **?** de la cabecera o desde *Más → Guía paso a paso*.
- **Imagen corporativa de cada banda:** logo y portada subidos desde el móvil u ordenador. Se reducen en el dispositivo (logo ≤ 256 px, portada ≤ 1200 px, en WebP) y se guardan en la propia ficha, sin servicios de pago. La portada encabeza la ficha de la banda, el logo sale en las tarjetas, en cada hoja de ruta y en la hoja impresa.
- **Estética de oficinas y bandas:** 8 estéticas (Gira, Neón, Festival, Clásico, Bosque, Hielo, Directo, Minimal), color de acento libre y títulos tipo cartel o sobrios, con vista previa en directo. La oficina cambia toda la app, su logo sustituye a «SP» en la cabecera y sus bandas la heredan. Cada banda puede tener la suya propia, y sus miembros ven la app con la estética y el logo de su banda.
- El texto sobre el color de acento se calcula para que siempre se lea (oscuro o claro según el color).
- **Revisión:** 26 pruebas nuevas (guía por rol, navegación, reabrir, subir imágenes, compresión, estética aplicada a la app y a la ficha, herencia, impresión y archivos no válidos). Se han repetido las pruebas anteriores y todo está en verde.

## v2.6.0 — 30/11/2026 — Solicitudes de oficina, bloqueo biométrico y seguridad
- **Solicitar una oficina:** quien entra sin acceso puede pedir una oficina nueva (nombre, su nombre y una nota). Ve «Solicitud pendiente» hasta que el administrador responde, y puede corregirla o cancelarla. Cuando se aprueba, la app se abre sola.
- **Aprobación por el administrador:** en *Más → Oficinas y personal* aparecen las solicitudes pendientes, con un contador en «Más» y un aviso al llegar. **Aprobar** crea la oficina y nombra responsable a quien la pidió, todo de una vez. **Rechazar** permite indicar un motivo, y la persona puede volver a enviarla.
- **Reglas nuevas `solicitudes/{email}`:** cada persona solo crea o edita su propia solicitud y siempre como «pendiente». Solo el administrador la aprueba, y nadie puede crear una oficina sin él.
- **Bloqueo con biometría:** Face ID, Touch ID, huella de Android o Windows Hello, usando WebAuthn con el autenticador del propio dispositivo. Bloquea al abrir la app y tras 1–60 minutos sin usarla, y oculta los datos antes de pintar nada. Se activa en *Ajustes → Seguridad*.
- **Cerrar sesión borra el dispositivo:** caché de la base de datos (IndexedDB), ajustes, bloqueo y token de Gmail. Solo se conserva el tema.
- **Política de seguridad de contenido (CSP):** solo se ejecuta código propio y de Firebase/Google, sin objetos incrustados ni formularios externos. Se añade además la política de *referrer*.
- **Novedades con precisión de milisegundos:** dos cambios en el mismo segundo ya no se confunden.
- **Revisión:** 26 pruebas nuevas, entre ellas el flujo completo de solicitud → aprobación → entrada, el rechazo, los intentos de saltarse las reglas y la biometría con un autenticador virtual. Se han repetido las pruebas anteriores del directorio, la demo y la v2.4: todo en verde.

## v2.5.0 — 30/11/2026 — Identidad visual propia
- **Concepto:** el material de una gira. Asfalto y aluminio de flight case, cinta de marcar escenario, setlists y la acreditación de backstage.
- **Tipografía propia incluida en la app**, que funciona sin conexión: *Anton* (cartel de gira) para la marca, los títulos, las fechas y los horarios; *Fira Sans* (señalética técnica) para el resto, con cifras tabulares.
- **Marca «STAGE PILOT»** con corte de plantilla, como las letras pintadas en los flight cases. Iconos nuevos: «SP» sobre cinta amarilla.
- **Las bandas se identifican con una cinta** de su color, con bordes dentados y texto legible calculado según el color.
- **El horario se lee como un setlist:** horas grandes en Anton y el show marcado con cinta amarilla.
- **Pantalla de entrada como acreditación de backstage.**
- **Listas sobre una hoja**, con filas en vez de tarjetas flotantes. Cabecera y menú siempre en asfalto con la cinta amarilla. Botones rectangulares; el principal es la cinta amarilla. Sin sombras ni mayúsculas forzadas.
- **Paleta:** asfalto #24282D, aluminio #E6E9EC, papel #FFFFFF, cinta #F4C430. Tema claro y oscuro con el mismo concepto.
- Fuera los separadores «·» en los datos de las fichas.
- **Revisión:** se han repetido todas las pruebas (184), en claro, oscuro, móvil y escritorio. Corregido «1 fecha próximas».


## v2.4.0 — 30/11/2026 — Mejoras tras investigar apps profesionales (Master Tour, Daysheets…)
- **Advance por bolo:** checklist de lo que hay que confirmar con la sala o el promotor (contrato, riders, horarios, carga, backline, catering, invitados, liquidación, hotel, viaje…), con plantilla de 14 tareas y tareas propias. El progreso aparece en la lista («Advance 8/11»). Solo lo ve la oficina.
- **Liquidación del bolo:** entradas × precio × % de taquilla, merchandising, gastos y resultado.
- **Resumen económico:** por banda o para toda la oficina, entre dos fechas, con totales, gráfico por banda y exportación a CSV para Excel.
- **Calendario mensual** en «Hojas de ruta», como alternativa a la lista.
- **Hoy:** banner con el bolo del día y la siguiente actividad del horario, con cuenta atrás.
- **Novedades:** las hojas nuevas o cambiadas desde tu última visita se marcan como «Nueva» o «Actualizada», con aviso de quién y cuándo. Se guarda por persona.
- **Tiempo previsto** para el día del bolo (Open-Meteo, gratis y sin clave, hasta 16 días).
- **Documentos** enlazados en cada hoja (contrato, setlist, plano, acreditaciones).
- **Tour book en PDF** de una banda (portada y una hoja por página) y **todas las fechas de la gira al calendario** en un solo .ics, con estado confirmado, provisional o cancelado.
- **Copia de seguridad** de la oficina en JSON (solo el responsable y el administrador).
- **Aviso de «Sin conexión»** mientras se trabaja con los datos guardados.
- **Revisión: 184 pruebas superadas.** Incluye 4 pruebas unitarias de liquidación y 21 de las funciones nuevas en navegador; se han repetido todas las anteriores.
- **Corregido:** al editar una hoja se perdía el resumen del advance. Las «novedades» de varias personas en un mismo dispositivo se mezclaban; ahora se guardan por persona.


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
