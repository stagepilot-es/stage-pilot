# v3.52.1: en la hoja de ruta de la app, los viajes salen primero (el PDF no cambia)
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
        for vp in [(390, 844), (844, 390), (1280, 900)]:
            tag = f'{vp[0]}x{vp[1]}'
            ctx = await b.new_context(viewport={'width': vp[0], 'height': vp[1]})
            await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
            await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
            pg = await ctx.new_page(); fallos = []
            pg.on('pageerror', lambda e: fallos.append(str(e)))
            await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click('[data-p="luis@banda.demo"]'); await pg.wait_for_selector('.nav')
            await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('#panel-hoja #viajes-hoja')
            primero = await pg.evaluate("document.querySelector('#panel-hoja > section.caja h2')?.textContent")
            ok(primero == 'Viajes', f'{tag} App: Viajes es lo primero de la hoja ({primero})')
            y = await pg.evaluate("[document.querySelector('#viajes-hoja').getBoundingClientRect().top, document.querySelector('.c-horario')?.getBoundingClientRect().top ?? 1e9]")
            ok(y[0] <= y[1], f'{tag} App: Viajes por encima del horario {y}')
            if vp != (1280, 900): await pg.screenshot(path=f'v84_{tag}.png')
            await pg.click('[data-acc="imprimir"]'); await pg.wait_for_timeout(900)
            orden = await pg.evaluate("[...document.querySelectorAll('#print h2')].map((e) => e.textContent.trim())")
            ok('Viajes' in orden and orden.index('Viajes') > 0, f'{tag} PDF: el orden no cambia ({orden[:4]})')
            ok(not fallos, f'{tag} Sin errores de JavaScript ' + '; '.join(fallos))
            await ctx.close()
        await b.close()
    print('\nERRORES:', errores or 'ninguno')
asyncio.run(main())
