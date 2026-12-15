# v3.15: hoja de ruta impresa más ordenada (resumen del día, datos a dos columnas, cartel en dos tablas, sin duraciones imposibles)
import asyncio, re, subprocess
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
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#f-ev')
        lst = '[data-lista="cartel"]'
        while await pg.locator(f'{lst} .lrow').count(): await pg.locator(f'{lst} .lrow [data-del]').first.click()
        for i, (banda, cit, pr, fpr, sh, fsh) in enumerate([('Periferia', '03:12', '04:12', '00:17', '23:30', '00:40'), ('Memocracia', '18:11', '00:13', '02:12', '22:00', '23:00')]):
            await pg.click(f'{lst} [data-add]'); f = pg.locator(f'{lst} .lrow').nth(i)
            await f.locator('[data-f="banda"]').fill(banda); await f.locator('[data-f="citacion"]').fill(cit)
            await f.locator('[data-f="prueba"]').fill(pr); await f.locator('[data-f="finPrueba"]').fill(fpr)
            await f.locator('[data-f="show"]').fill(sh); await f.locator('[data-f="finShow"]').fill(fsh)
            await f.locator('[data-f="paTec"]').select_option('banda'); await f.locator('[data-f="paMesa"]').select_option('local')
        await pg.fill('[name="show.duracion"]', '75')
        await pg.click('#f-ev [type=submit]'); await pg.wait_for_selector('.ficha-cab'); await pg.wait_for_timeout(400)
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('#print .p-hoja')
        ok(await pg.locator('#print .p-resumen > div').count() >= 3, 'Resumen del día con las horas clave arriba')
        ok(await pg.locator('#print .p-kv').count() >= 1, 'Recinto y técnica en dos columnas a todo el ancho')
        filas = await pg.locator('#print .p-cartel').first.locator('tbody tr td:first-child').all_inner_texts()
        ok(filas == ['Memocracia', 'Periferia'], f'Cartel ordenado por hora de concierto ({filas})')
        t = await pg.inner_text('#print')
        ok('1205' not in t and '960 min' not in t and '22:00–23:00 · 60 min' in t and '23:30–00:40 · 70 min' in t, 'Sin duraciones imposibles; las buenas se ven (también pasada la medianoche)')
        ok('Téc. banda · Mesa local' in t and 'QUIÉN LLEVA CADA MESA' in t.upper(), 'Quién lleva cada mesa, en su propia tabla y en claro')
        ok('75 min' in t, 'Duración del set con «min»')
        await pg.emulate_media(media='print'); await pg.pdf(path='v46_hoja.pdf', prefer_css_page_size=True, print_background=True); await pg.emulate_media(media='screen')
        ok(not fallos, f'Sin errores {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
