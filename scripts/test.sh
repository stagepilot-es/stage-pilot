#!/bin/bash
# Pruebas de extremo a extremo (Playwright + Chrome) contra la demo.
# Uso: scripts/test.sh            → todas
#      scripts/test.sh v34 v342   → solo esas (nombre sin _test.py)
# Requisitos: Python 3 con playwright, Chrome (ver tests/e2e/entorno.py), poppler (pdftotext/pdftoppm) para las de PDF.
# Funciona en Linux y en Windows (Git Bash, con «py» o «python»). Los archivos de prueba van a /tmp (en Windows, C:\tmp).
set -e
cd "$(dirname "$0")/.."
# Python: python3 en Linux/Mac; en Windows, el lanzador «py» (python3 de la tienda es solo un atajo)
PY=""; for c in python3 py python; do if command -v "$c" >/dev/null && "$c" -c 'import playwright' 2>/dev/null; then PY="$c"; break; fi; done
[ -z "$PY" ] && { echo "Falta Python con playwright: py -m pip install playwright"; exit 1; }
export PYTHONUTF8=1 PYTHONIOENCODING=utf-8
# Poppler (pdfinfo, pdftoppm, pdftotext): en Windows, el que instala winget (oschwartz10612.Poppler)
if [ -n "$LOCALAPPDATA" ] && command -v cygpath >/dev/null; then
  for d in "$(cygpath "$LOCALAPPDATA" 2>/dev/null)"/Microsoft/WinGet/Packages/oschwartz10612.Poppler*/poppler-*/Library/bin; do [ -x "$d/pdfinfo.exe" ] && PATH="$d:$PATH"; done
fi
command -v pdfinfo >/dev/null || echo "Aviso: falta Poppler (pdfinfo); las pruebas de PDF fallarán. Windows: winget install oschwartz10612.Poppler"
scripts/build-demo.sh >/dev/null
if ! curl -s -o /dev/null http://127.0.0.1:8766/; then
  if command -v setsid >/dev/null; then (setsid nohup "$PY" -m http.server 8766 --bind 127.0.0.1 --directory .demo >/dev/null 2>&1 &)
  else (nohup "$PY" -m http.server 8766 --bind 127.0.0.1 --directory .demo >/dev/null 2>&1 &); fi
  for _ in 1 2 3 4 5 6 7 8 9 10; do curl -s -o /dev/null http://127.0.0.1:8766/ && break; sleep 1; done
fi
# Archivos de prueba (PDF e imagen), escritos por Python para que estén donde las pruebas los buscan
"$PY" - <<'PY'
import os, zlib, struct
os.makedirs('/tmp', exist_ok=True)
open('/tmp/prueba_rider.pdf', 'wb').write(b'%PDF-1.4\n1 0 obj<<>>endobj\ntrailer<<>>\n%%EOF\n')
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
  R=$(timeout 400 "$PY" "../e2e/${t}_test.py" 2>&1 | grep -v '^  ' | grep -E '❌|ERRORES|Traceback|^TODO EN VERDE' | head -5 || true)
  echo "== $t: ${R:-sin resultado}"
  echo "$R" | grep -qE 'ERRORES: ninguno|^TODO EN VERDE' && ! echo "$R" | grep -qE '❌|Traceback' || FALLOS=$((FALLOS+1))
done
echo; [ $FALLOS -eq 0 ] && echo "TODO EN VERDE" || { echo "$FALLOS archivo(s) con fallos"; exit 1; }
