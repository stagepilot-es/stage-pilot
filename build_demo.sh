#!/bin/bash
# Construye la versión de vista previa (modo demo) a partir de stage-pilot/
set -e
cd "$(dirname "$0")/.."
rm -rf sp-demo && mkdir sp-demo
cp -r stage-pilot/index.html stage-pilot/css stage-pilot/js stage-pilot/icons sp-demo/
sed -i 's|  <script src="js/inicio.js"></script>|  <script src="js/demo-flag.js"></script>\n  <script src="js/inicio.js"></script>|; s|<title>Stage Pilot</title>|<title>Stage Pilot (demo)</title>|; /rel="manifest"/d' sp-demo/index.html
VER=$(grep -o 'APP_VERSION = "[^"]*"' stage-pilot/js/config.js | cut -d'"' -f2)
cat > sp-demo/js/config.js <<EOC
// Stage Pilot — CONFIGURACIÓN DE LA VISTA PREVIA (modo demo: no usa Firebase)
export const firebaseConfig = { apiKey: "demo" };
export const ADMIN_EMAILS = ["admin@demo.stagepilot"];
export const APP_NAME = "Stage Pilot";
export const APP_VERSION = "$VER · demo";
export const DEFAULTS = { consumo: 9.5, precioLitro: 1.55, factorVehiculo: 1.15 };
EOC
echo "demo $VER lista"
