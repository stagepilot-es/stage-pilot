# v3.14.1: versión de la app visible en Ajustes y botón para buscar actualizaciones
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="luis@banda.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/ajustes'); await pg.wait_for_selector('#version-app')
        ver = open('../../js/config.js').read().split('APP_VERSION = "')[1].split('"')[0]
        ok(await pg.locator('#v-num').is_visible() and ver in await pg.inner_text('#v-num'), f'Ajustes: la versión ({ver}) se ve arriba, sin tener que abrir nada')
        await pg.click('#v-buscar'); await pg.wait_for_timeout(500)
        t = await pg.inner_text('#v-estado'); ok(len(t) > 10 and 'Buscando' not in t, f'Buscar actualizaciones responde ({t[:60]})')
        await pg.screenshot(path='v45_01_ajustes.png', clip={'x': 0, 'y': 0, 'width': 390, 'height': 420})
        ok(not fallos, f'Sin errores {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
