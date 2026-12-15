# v3.39: en el rider impreso la lista de canales sale grande y ocupa la página: hasta 32 canales por hoja
import asyncio, re, subprocess
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)

def por_pagina(pdf):
    n = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', '-isodates', pdf], capture_output=True, text=True).stdout).group(1))
    return [subprocess.run(['pdftotext', '-f', str(i), '-l', str(i), pdf, '-'], capture_output=True, text=True).stdout.count('Instrumento ') for i in range(1, n + 1)]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        for n, esperado in ((32, [32]), (40, [32, 8])):
            await pg.goto(APP + '#/riders'); await pg.wait_for_selector('.pagina')
            await pg.evaluate(f"""() => {{ const r = window.__db.get('oficinas/o_mt/grupos/g_acoples/riders/r1');
              r.canales = Array.from({{ length: {n} }}, (_, i) => ({{ canal: String(i + 1), instrumento: 'Instrumento ' + (i + 1), micro: 'SM57', posicion: 'Centro', soporte: 'Corto', notas: i % 5 ? '' : 'Phantom 48 V' }})); }}""")
            await pg.goto(APP + '#/rider/g_acoples/r1'); await pg.wait_for_selector('[data-acc="imprimir"]')
            ok(await pg.locator('.rider-cuerpo .tabla.canales').count() == 1, f'{n} canales: en pantalla, una sola tabla')
            await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('#print .canales-hoja')
            ok(await pg.locator('#print .canales-hoja').count() == len(esperado), f'{n} canales: {len(esperado)} hoja(s) en el PDF')
            fs = await pg.eval_on_selector('#print .tabla.canales td:nth-child(2)', 'e => parseFloat(getComputedStyle(e).fontSize)')
            await pg.evaluate("document.body.classList.remove('ver-print'); document.querySelector('.cerrar-print')?.remove(); document.getElementById('demo-banda')?.remove()")
            await pg.emulate_media(media='print')
            ok(fs >= 14, f'Letra grande en la lista impresa ({fs:.1f} px)')
            await pg.pdf(path=f'v68_{n}.pdf', format='A4', print_background=True)
            await pg.emulate_media(media='screen')
            paginas = [x for x in por_pagina(f'v68_{n}.pdf') if x]
            ok(paginas == esperado, f'{n} canales: {esperado} por página en el PDF ({paginas})')
        ok(not fallos, 'Sin errores de JavaScript' + (': ' + '; '.join(fallos) if fallos else ''))
        await b.close()
    print('TODO EN VERDE' if not errores else f'{len(errores)} FALLOS')
    if errores: raise SystemExit(1)

asyncio.run(main())
