# v3.16: hoja de ruta impresa con la oficina arriba y su apariencia (colores y tipo de títulos)
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
DB = "Object.fromEntries(window.__db)"
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        db = await pg.evaluate(DB); of = db['oficinas/o_mt']
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('.ficha-cab')
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('#print .p2')
        t = await pg.inner_text('#print .p2-of')
        ok(of['nombre'] in t, f'La oficina sale arriba ({t[:60]!r})')
        estilo = await pg.get_attribute('#print .p2', 'style')
        acento = (of.get('marca') or {}).get('acento') or ''
        ok('--pc:#' in estilo and (not acento or acento.lower() in estilo.lower()), f'Usa los colores de la oficina ({estilo})')
        fondo = await pg.evaluate("getComputedStyle(document.querySelector('#print .p2-of')).backgroundColor")
        ok(fondo not in ('rgba(0, 0, 0, 0)', 'rgb(255, 255, 255)'), f'Cabecera con el color de la estética ({fondo})')
        ok(await pg.locator('#print .p2-ev h1').count() == 1 and await pg.locator('#print .p2-dia strong').count() == 1, 'Bloque del concierto con la fecha destacada')
        ok(of['nombre'] in await pg.inner_text('#print .p2-pie'), 'Pie con la oficina')
        ok(not fallos, f'Sin errores {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
