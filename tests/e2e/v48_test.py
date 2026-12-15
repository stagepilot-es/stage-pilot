# v3.17: el rider impreso lleva la oficina arriba, y todo lo impreso lleva «Página N de M»
import asyncio, re, subprocess
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
DB = "Object.fromEntries(window.__db)"
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
def textoPdf(f):
    n = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', '-isodates', f], capture_output=True, text=True).stdout).group(1))
    return n, [subprocess.run(['pdftotext', '-f', str(i), '-l', str(i), f, '-'], capture_output=True, text=True).stdout for i in range(1, n + 1)]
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
        of = (await pg.evaluate(DB))['oficinas/o_mt']['nombre']
        # Rider
        await pg.goto(APP + '#/rider/g_acoples/r1'); await pg.wait_for_selector('main h1')
        await pg.locator('[data-acc="imprimir"], button:has-text("Imprimir"), button:has-text("PDF")').first.click(); await pg.wait_for_selector('#print .p-rider')
        ok(of in await pg.inner_text('#print .p2-of') and 'RIDER' in (await pg.inner_text('#print .p2-of')).upper(), f'El rider impreso lleva arriba la oficina ({of})')
        await pg.emulate_media(media='print'); await pg.pdf(path='v48_rider.pdf', prefer_css_page_size=True, print_background=True); await pg.emulate_media(media='screen')
        n, pags = textoPdf('v48_rider.pdf')
        ok(all(f'Página {i} de {n}' in t for i, t in enumerate(pags, 1)), f'Rider: «Página N de {n}» en cada página')
        # Hoja de ruta (antes se cierra la vista de impresión de la demo)
        if await pg.locator('.cerrar-print').count(): await pg.click('.cerrar-print')
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('.ficha-cab')
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('#print .p2')
        await pg.emulate_media(media='print'); await pg.pdf(path='v48_hoja.pdf', prefer_css_page_size=True, print_background=True); await pg.emulate_media(media='screen')
        n, pags = textoPdf('v48_hoja.pdf')
        ok(n >= 1 and all(f'Página {i} de {n}' in t for i, t in enumerate(pags, 1)), f'Hoja de ruta: «Página N de {n}» en cada página')
        ok(not any('127.0.0.1' in t or 'http' in t.split('Página')[-1] for t in pags), 'Sin la dirección de la web en el pie')
        ok(not fallos, f'Sin errores {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
