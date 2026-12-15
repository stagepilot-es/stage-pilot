#!/bin/bash
# Construye la vista previa (modo demo, sin Firebase) en ./.demo a partir del repositorio.
# Uso: scripts/build-demo.sh   (desde la raíz del repo)
set -e
cd "$(dirname "$0")/.."
RAIZ=$(pwd); DEMO="$RAIZ/.demo"
rm -rf "$DEMO" && mkdir "$DEMO"
cp -r index.html formulario.html presskit.html rider.html privacidad.html CAMBIOS.md css js icons fonts "$DEMO/"
sed -i 's|  <script src="js/inicio.js"></script>|  <script src="js/demo-flag.js"></script>\n  <script src="js/inicio.js"></script>|; s|<title>Stage Pilot</title>|<title>Stage Pilot (demo)</title>|; /rel="manifest"/d; /Content-Security-Policy/d' "$DEMO/index.html"
sed -i 's|  <script type="module" src="js/promotor.js"></script>|  <script src="js/demo-flag.js"></script>\n  <script type="module" src="js/promotor.js"></script>|; /Content-Security-Policy/d' "$DEMO/formulario.html"
sed -i 's|  <script type="module" src="js/presskit-ver.js"></script>|  <script src="js/demo-flag.js"></script>\n  <script type="module" src="js/presskit-ver.js"></script>|; /Content-Security-Policy/d' "$DEMO/presskit.html"
sed -i 's|  <script type="module" src="js/rider-ver.js"></script>|  <script src="js/demo-flag.js"></script>\n  <script type="module" src="js/rider-ver.js"></script>|; /Content-Security-Policy/d' "$DEMO/rider.html"
VER=$(grep -o 'APP_VERSION = "[^"]*"' js/config.js | cut -d'"' -f2)
cat > "$DEMO/js/config.js" <<EOC
// Stage Pilot — CONFIGURACIÓN DE LA VISTA PREVIA (modo demo: no usa Firebase)
export const firebaseConfig = { apiKey: "demo" };
export const ADMIN_EMAILS = ["admin@demo.stagepilot"];
export const VAPID_KEY = "";
export const APP_NAME = "Stage Pilot";
export const APP_VERSION = "$VER · demo";
export const DEFAULTS = { consumo: 9.5, precioLitro: 1.55, factorVehiculo: 1.15 };
EOC
echo "demo $VER lista en $DEMO"
