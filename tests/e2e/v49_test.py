# v3.18: estilo de las tablas impresas (sencillo, con color, cebra) con los colores de la oficina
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
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#impresion-of [data-imp]')
        ok(await pg.locator('#impresion-of [data-imp]').count() == 3, 'Mi oficina: tres estilos de hoja impresa')
        await pg.click('#impresion-of [data-imp="color"]'); await pg.wait_for_timeout(500)
        db = await pg.evaluate(DB)
        ok(db['oficinas/o_mt']['marca'].get('impresion') == 'color' and db['oficinas/o_mt/grupos/g_acoples'].get('oficinaMarca', {}).get('impresion') == 'color', 'Se guarda en la oficina y llega a sus bandas')
        # Guardar la estética no borra el estilo elegido
        await pg.click('#b-guardar-marca'); await pg.wait_for_timeout(500)
        ok((await pg.evaluate(DB))['oficinas/o_mt']['marca'].get('impresion') == 'color', 'Guardar la estética mantiene el estilo de la hoja impresa')
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('.ficha-cab')
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('#print .p2')
        ok('p2t-color' in await pg.get_attribute('#print .p2', 'class'), 'La hoja de ruta usa el estilo «Con color»')
        await pg.emulate_media(media='print')
        bg = await pg.evaluate("getComputedStyle(document.querySelector('#print .p2 h2')).backgroundColor")
        cab = await pg.evaluate("getComputedStyle(document.querySelector('#print .p2-of')).backgroundColor")
        ok(bg == cab and bg not in ('rgba(0, 0, 0, 0)',), f'Títulos de bloque rellenos con el color de la oficina ({bg})')
        await pg.pdf(path='v49_color.pdf', prefer_css_page_size=True, print_background=True); await pg.emulate_media(media='screen')
        if await pg.locator('.cerrar-print').count(): await pg.click('.cerrar-print')
        # Cebra en el rider
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#impresion-of [data-imp]'); await pg.click('#impresion-of [data-imp="cebra"]'); await pg.wait_for_timeout(500)
        await pg.goto(APP + '#/rider/g_acoples/r1'); await pg.wait_for_selector('main h1')
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('#print .p-rider')
        ok('p2t-cebra' in await pg.get_attribute('#print .p-rider', 'class'), 'El rider usa el estilo «Cebra»')
        await pg.emulate_media(media='print')
        fila = await pg.evaluate("getComputedStyle(document.querySelector('#print .tabla.canales tbody tr td')).backgroundColor")
        ok(fila not in ('rgba(0, 0, 0, 0)', 'rgb(255, 255, 255)'), f'Filas alternas con tono suave en la lista de canales ({fila})')
        await pg.emulate_media(media='screen')
        ok(not fallos, f'Sin errores {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
