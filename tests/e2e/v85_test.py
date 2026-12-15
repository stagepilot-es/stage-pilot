# v3.53: paradas de descanso en la calculadora de viajes (atajos, suma al tiempo, ida y vuelta, se recuerdan)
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
            ctx = await b.new_context(viewport=vp)
            await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
            await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
            pg = await ctx.new_page(); fallos = []
            pg.on('pageerror', lambda e: fallos.append(str(e)))
            await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
            await pg.goto(APP + '#/viajes'); await pg.wait_for_selector('#descansos')
            tam = f"{vp['width']}×{vp['height']}"
            ok(await pg.locator('#descansos .descanso').count() == 0, f'[{tam}] Sin paradas de descanso de serie')
            await pg.locator('#puntos input').nth(0).fill('Madrid'); await pg.locator('#puntos input').nth(0).dispatch_event('change'); await pg.wait_for_timeout(300)
            await pg.locator('#puntos input').nth(1).fill('Barcelona'); await pg.locator('#puntos input').nth(1).dispatch_event('change'); await pg.wait_for_timeout(500)
            await pg.click('#b-calcular'); await pg.wait_for_selector('#k-tiempo')
            ok('conduciendo' not in await pg.inner_text('#k-tiempo'), f'[{tam}] Sin paradas el tiempo es solo de conducción')
            await pg.click('[data-preset="p21"]'); await pg.wait_for_timeout(200)
            ok(await pg.locator('#descansos .descanso').count() == 2, f'[{tam}] Atajo «2 × 30 min + comida 1 h» crea dos filas')
            t = await pg.inner_text('#k-tiempo')
            ok('2 h 00 min de paradas' in t, f'[{tam}] El tiempo suma 2 h de paradas ({t!r})')
            ok('comida de 1 h' in await pg.inner_text('#r-desc'), f'[{tam}] El resultado explica las paradas')
            await pg.click('[data-preset="p3"]'); await pg.wait_for_timeout(200)
            ok('1 h 30 min de paradas' in await pg.inner_text('#k-tiempo'), f'[{tam}] Atajo «3 × 30 min» suma 1 h 30')
            await pg.locator('#descansos [data-k="min"]').first.fill('45'); await pg.wait_for_timeout(200)
            ok('2 h 15 min de paradas' in await pg.inner_text('#k-tiempo'), f'[{tam}] Cambiar los minutos recalcula sin volver a pedir la ruta')
            await pg.check('#v-ida-vuelta'); await pg.click('#b-calcular'); await pg.wait_for_timeout(800)
            ok('4 h 30 min de paradas' in await pg.inner_text('#k-tiempo'), f'[{tam}] En ida y vuelta las paradas cuentan en cada sentido')
            ok(await pg.evaluate('document.documentElement.scrollWidth <= innerWidth + 1'), f'[{tam}] Sin desbordamiento horizontal')
            if vp['width'] == 390: await pg.locator('#descansos').screenshot(path='v85_movil.png')
            await pg.reload(); await pg.wait_for_selector('#descansos')
            ok(await pg.locator('#descansos .descanso').count() == 1, f'[{tam}] Las paradas se recuerdan en el dispositivo')
            await pg.click('[data-quitar-desc]'); await pg.wait_for_timeout(200)
            ok(await pg.locator('#descansos .descanso').count() == 0, f'[{tam}] Se pueden quitar')
            ok(not fallos, f'[{tam}] Sin errores de JavaScript {fallos[:2]}')
            await ctx.close()
        await b.close()
    print('ERRORES:', errores if errores else 'ninguno')

asyncio.run(main())
