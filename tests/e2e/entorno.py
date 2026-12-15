# Dónde está Chrome para las pruebas: Linux, Windows o Mac (o la variable SP_CHROME).
# Si no se encuentra, CHROME = None y Playwright usa su propio Chromium (`py -m playwright install chromium`).
import os
_CANDIDATOS = [
    os.environ.get('SP_CHROME', ''),
    '/usr/bin/google-chrome',
    r'C:\Program Files\Google\Chrome\Application\chrome.exe',
    r'C:\Program Files (x86)\Google\Chrome\Application\chrome.exe',
    os.path.expandvars(r'%LOCALAPPDATA%\Google\Chrome\Application\chrome.exe'),
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
]
CHROME = next((c for c in _CANDIDATOS if c and os.path.isfile(c)), None)
# En Windows y Mac, Chrome tiene «Compartir» del sistema y la app lo usa en vez de descargar.
# Las pruebas que esperan una descarga lo quitan para comportarse igual en todos los sistemas.
SIN_COMPARTIR = 'delete Navigator.prototype.share; delete Navigator.prototype.canShare;'
