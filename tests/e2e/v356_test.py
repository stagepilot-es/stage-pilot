# v3.56: tiempos de la calculadora ajustados a Google Maps, coche de serie y botón de Waze
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)

async def main():
    src = open(__import__('os').path.join(__import__('os').path.dirname(__file__), '..', '..', 'js', 'geo.js'), encoding='utf-8').read()
    ok('segundos: rt.duration * AJUSTE_TIEMPO' in src and 'l.duration * AJUSTE_TIEMPO' in src, 'El tiempo de OSRM se ajusta (total y por tramo)')
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        for vp in ({'width': 1280, 'height': 900}, {'width': 390, 'height': 844}, {'width': 844, 'height': 390}):
            ctx = await b.new_context(viewport=vp)
            await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
            await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
            pg = await ctx.new_page(); fallos = []
            pg.on('pageerror', lambda e: fallos.append(str(e)))
            await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
            await pg.goto(APP + '#/viajes'); await pg.wait_for_selector('#v-factor')
            tam = f"{vp['width']}×{vp['height']}"
            ok(await pg.input_value('#v-factor') == '1', f'[{tam}] De serie, coche (como Google Maps)')
            await pg.locator('#puntos input').nth(0).fill('Palencia'); await pg.locator('#puntos input').nth(0).dispatch_event('change'); await pg.wait_for_timeout(300)
            await pg.locator('#puntos input').nth(1).fill('Valladolid'); await pg.locator('#puntos input').nth(1).dispatch_event('change'); await pg.wait_for_timeout(500)
            await pg.click('#b-calcular'); await pg.wait_for_selector('#k-tiempo')
            ok('En coche' not in await pg.inner_text('#k-tiempo'), f'[{tam}] En coche no añade nota de vehículo')
            ok(await pg.locator('a[href^="https://waze.com/ul?ll="]').count() == 1, f'[{tam}] Botón «Abrir en Waze»')
            ok('Google Maps' in await pg.inner_text('#resultado'), f'[{tam}] Explica que el tiempo va ajustado a Google Maps')
            await pg.select_option('#v-factor', '1.15'); await pg.click('#b-calcular'); await pg.wait_for_timeout(800)
            t = await pg.inner_text('#k-tiempo')
            ok('En coche:' in t and '+15 %' in t, f'[{tam}] En furgoneta muestra el tiempo en coche y el +15 % ({t!r})')
            ok(await pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), f'[{tam}] Sin desbordamiento horizontal')
            await pg.select_option('#v-factor', '1')
            ok(not fallos, f'[{tam}] Sin errores de JavaScript {fallos[:2]}')
            await ctx.close()
        await b.close()
    print('ERRORES:', errores if errores else 'ninguno')

asyncio.run(main())
