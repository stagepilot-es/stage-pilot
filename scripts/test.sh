#!/bin/bash
# Pruebas de extremo a extremo (Playwright + Chrome) contra la demo.
# Uso: scripts/test.sh            → todas
#      scripts/test.sh v34 v342   → solo esas (nombre sin _test.py)
# Requisitos: python3 con playwright, google-chrome, poppler-utils (pdftotext/pdftoppm) para las de PDF.
set -e
cd "$(dirname "$0")/.."
scripts/build-demo.sh >/dev/null
if ! curl -s -o /dev/null http://127.0.0.1:8766/; then (setsid nohup python3 -m http.server 8766 --directory .demo >/dev/null 2>&1 &); sleep 1; fi
# Archivos de prueba (PDF e imagen)
printf '%%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%%%EOF\n' > /tmp/prueba_rider.pdf
python3 - <<'PY'
import zlib, struct
def png(w, h):
    raw = b''.join(b'\x00' + bytes([200, 50, 50] * w) for _ in range(h))
    ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
open('/tmp/plano_luces.png', 'wb').write(png(120, 80))
for n in ('logo', 'portada'): open(f'/tmp/{n}.png', 'wb').write(png(200, 120))
PY
mkdir -p tests/salida && cd tests/salida
LISTA=("$@"); [ ${#LISTA[@]} -eq 0 ] && LISTA=($(ls ../e2e/*_test.py | xargs -n1 basename | sed 's/_test.py//'))
FALLOS=0
for t in "${LISTA[@]}"; do
  R=$(timeout 400 python3 "../e2e/${t}_test.py" 2>&1 | grep -v '^  ' | grep -E '❌|ERRORES|Traceback|^TODO EN VERDE' | head -5 || true)
  echo "== $t: ${R:-sin resultado}"
  echo "$R" | grep -qE 'ERRORES: ninguno|^TODO EN VERDE' && ! echo "$R" | grep -qE '❌|Traceback' || FALLOS=$((FALLOS+1))
done
echo; [ $FALLOS -eq 0 ] && echo "TODO EN VERDE" || { echo "$FALLOS archivo(s) con fallos"; exit 1; }
