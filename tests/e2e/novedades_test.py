# v3.55: las novedades de cada versión se ven dentro de la app (#/novedades), no en GitHub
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
        for vp in ({'width': 1280, 'height': 900}, {'width': 390, 'height': 844}, {'width': 844, 'height': 390}):
            tam = f"{vp['width']}×{vp['height']}"
            ctx = await b.new_context(viewport=vp)
            await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1')
            await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
            pg = await ctx.new_page(); fallos = []
            pg.on('pageerror', lambda e: fallos.append(str(e)))
            await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click('[data-p="luis@banda.demo"]'); await pg.wait_for_selector('.nav')
            await pg.goto(APP + '#/ajustes'); await pg.wait_for_selector('#version-app')
            enlace = pg.locator('#version-app a', has_text='novedades')
            ok(await enlace.get_attribute('href') == '#/novedades' and await enlace.get_attribute('target') is None, f'[{tam}] Ajustes enlaza a las novedades dentro de la app')
            await enlace.click(); await pg.wait_for_selector('.nov-version')
            n = await pg.locator('.nov-version').count()
            ok(n == 12 and await pg.locator('#nov-mas').count() == 1, f'[{tam}] Se ven las 12 últimas versiones y un botón para ver más ({n})')
            primera = await pg.inner_text('.nov-version >> nth=0')
            ok('Instalada' in primera and 'Versión 3.' in primera, f'[{tam}] La versión instalada va primero y marcada')
            ok(await pg.locator('.nov-version >> nth=0 >> .nov-puntos li').count() > 0, f'[{tam}] La última versión sale abierta con sus puntos')
            txt = await pg.inner_text('#nov-lista')
            ok(not re.search(r'Prueba nueva|Pruebas en Windows|_test\.py|`v[0-9]+`', await pg.evaluate("document.querySelector('#nov-lista').textContent")) and 'Prueba nueva' not in txt and 'Pruebas en Windows' not in txt, f'[{tam}] No salen los detalles de las pruebas automáticas')
            ok(await pg.locator('.nov-puntos strong').count() > 0 and '**' not in txt, f'[{tam}] La negrita del registro se ve como negrita')
            await pg.click('#nov-mas'); await pg.wait_for_timeout(200)
            ok(await pg.locator('.nov-version').count() > n, f'[{tam}] «Ver versiones anteriores» enseña más')
            ok(await pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), f'[{tam}] Sin desbordamiento horizontal')
            if vp['width'] == 390: await pg.screenshot(path='novedades_movil.png')
            ok(not fallos, f'[{tam}] Sin errores de JavaScript {fallos[:2]}')
            await ctx.close()
        await b.close()
    print('ERRORES:', errores if errores else 'ninguno')

asyncio.run(main())
