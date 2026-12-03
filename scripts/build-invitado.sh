#!/bin/bash
# Construye el MODO INVITADO en web/invitado/ (se publica en https://stagepilot.es/invitado/).
# Es la demo (datos de ejemplo, sin Firebase) con entrada por enlace que caduca. Uso: scripts/build-invitado.sh
set -e
cd "$(dirname "$0")/.."
scripts/build-demo.sh >/dev/null
DEST=web/invitado
rm -rf "$DEST" && cp -r .demo "$DEST"
rm -f "$DEST/js/demo-flag.js"
cp scripts/invitado/invitado.js "$DEST/js/invitado.js"
python3 - "$DEST/index.html" <<'PY'
import sys, re
p = sys.argv[1]; s = open(p).read()
s = s.replace('  <script src="js/demo-flag.js"></script>\n', '')
s = s.replace('  <script src="js/inicio.js"></script>\n', '')
s = s.replace('  <script type="module" src="js/app.js"></script>\n', '')
s = s.replace('<title>Stage Pilot (demo)</title>', '<title>Stage Pilot (invitado)</title>\n  <meta name="robots" content="noindex, nofollow">\n  <meta name="referrer" content="no-referrer">\n  <style>.inv-aviso{max-width:520px;margin:18vh auto;padding:0 24px;font-family:system-ui,sans-serif;color:#ECEEF0}.inv-aviso h1{font-size:1.6rem;margin:0 0 .5em}.inv-aviso a{color:#F4C430}body{background:#24282D}</style>')
s = s.replace('</body>', '  <script src="js/invitado.js"></script>\n</body>')
assert 'js/app.js' not in s and 'invitado.js' in s
open(p, 'w').write(s)
PY
# El formulario del promotor de la demo no hace falta aquí
rm -f "$DEST/formulario.html"
echo "modo invitado listo en $DEST"
