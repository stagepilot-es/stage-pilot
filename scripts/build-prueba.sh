#!/bin/bash
# Acceso de prueba para invitados en stagepilot.es/prueba/ (la demo, con enlace personal que caduca).
# Uso: scripts/build-prueba.sh "2026-12-09T23:59:00+01:00" huella1 huella2 …
# Las huellas son SHA-256 de cada código de invitación (los códigos no se guardan en el repositorio).
set -e
cd "$(dirname "$0")/.."
CADUCA="$1"; shift
[ -n "$CADUCA" ] && [ $# -gt 0 ] || { echo "Uso: $0 FECHA_ISO huella1 [huella2…]"; exit 1; }
scripts/build-demo.sh >/dev/null
rm -rf web/prueba && cp -r .demo web/prueba
rm -f web/prueba/formulario.html
HUELLAS=$(for x in "$@"; do printf "'%s': 1, " "$x"; done)
sed "s|/\*HUELLAS\*/|$HUELLAS|; s|/\*CADUCA\*/|$CADUCA|" scripts/prueba.js > web/prueba/js/prueba.js
sed -i 's|  <script src="js/inicio.js"></script>|  <script src="js/prueba.js"></script>\n  <script src="js/inicio.js"></script>|; /<script type="module" src="js\/app.js"><\/script>/d; s|<title>Stage Pilot (demo)</title>|<title>Stage Pilot · prueba</title>|' web/prueba/index.html
grep -q 'js/prueba.js' web/prueba/index.html && ! grep -q 'src="js/app.js"' web/prueba/index.html || { echo "No se pudo preparar index.html"; exit 1; }
echo "prueba lista en web/prueba (caduca $CADUCA)"
