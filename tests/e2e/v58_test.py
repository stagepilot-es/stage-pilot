# v3.28: página «Instalar Stage Pilot» que reconoce el dispositivo
import asyncio, re, os, subprocess, sys
from playwright.async_api import async_playwright
from entorno import CHROME
RAIZ = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..'))
URL = 'http://127.0.0.1:8772/instalar.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
UA = {
  'iphone': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Mobile/15E148 Safari/604.1',
  'iphone_chrome': 'Mozilla/5.0 (iPhone; CPU iPhone OS 18_1 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) CriOS/131.0 Mobile/15E148 Safari/604.1',
  'mac_safari': 'Mozilla/5.0 (Macintosh; Intel Mac OS X 14_6) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  'firefox': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64; rv:133.0) Gecko/20100101 Firefox/133.0',
}
async def main():
    srv = subprocess.Popen([sys.executable, '-m', 'http.server', '8772', '--directory', RAIZ], stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    await asyncio.sleep(1)
    try:
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
            async def abrir(ua=None, w=390, h=844, toque=True):
                ctx = await b.new_context(viewport={'width': w, 'height': h}, **({'user_agent': ua} if ua else {}), has_touch=toque, is_mobile=toque)
                await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
                pg = await ctx.new_page(); pg.fallos = []; pg.on('pageerror', lambda e: pg.fallos.append(str(e)))
                await pg.goto(URL); return pg
            visible = lambda pg, caso: pg.locator(f'[data-caso="{caso}"]').is_visible()
            pg = await abrir(UA['iphone'])
            ok(await visible(pg, 'ios') and 'iPhone' in await pg.inner_text('[data-caso="ios"]'), 'iPhone con Safari: tres pasos')
            ok(await pg.locator('[data-otro-navegador]').is_hidden(), 'Safari: sin aviso de otro navegador')
            ok(await pg.locator('[data-qr]').is_hidden(), 'Móvil: sin código QR')
            await pg.wait_for_timeout(300); await pg.screenshot(path='v58_iphone.png')
            pg = await abrir(UA['iphone_chrome'])
            ok(await pg.locator('[data-otro-navegador]').is_visible(), 'Chrome en iPhone: explica que se use Safari si no aparece')
            pg = await abrir(UA['mac_safari'], 1280, 800, False)
            ok(await visible(pg, 'mac-safari') and await pg.locator('[data-qr]').is_visible(), 'Safari en Mac: Añadir al Dock y QR para el móvil')
            pg = await abrir(UA['firefox'], 1280, 800, False)
            await pg.wait_for_timeout(4200)
            ok(await visible(pg, 'otro'), 'Firefox: explica que use Chrome/Edge o el navegador')
            # Chrome de escritorio: simular el aviso de instalar del navegador
            pg = await abrir(None, 1280, 800, False)
            await pg.evaluate("""() => { const e = new Event('beforeinstallprompt'); e.prompt = () => { window.__pedido = 1; }; e.userChoice = Promise.resolve({outcome: 'accepted'}); window.dispatchEvent(e); }""")
            ok(await visible(pg, 'boton'), 'Chrome: botón «Instalar Stage Pilot»')
            ok('ordenador' in await pg.inner_text('[data-caso="boton"]'), 'En el ordenador dice dónde queda')
            await pg.screenshot(path='v58_escritorio.png')
            await pg.click('#ins-instalar'); await pg.wait_for_timeout(300)
            ok(await pg.evaluate('window.__pedido') == 1 and await visible(pg, 'hecho'), 'Un toque: instala y confirma')
            pg = await abrir(None, 1280, 800, False)
            await pg.wait_for_timeout(4200)
            ok(await visible(pg, 'quizas'), 'Chrome sin aviso: probablemente ya instalada, con ayuda')
            ok(all(not x.fallos for x in [pg]), 'Sin errores de JavaScript')
            await b.close()
    finally:
        srv.terminate()
    print('ERRORES: ' + ('ninguno' if not errores else str(len(errores))))
asyncio.run(main())
