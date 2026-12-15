# v3.49: la hoja de ruta (PDF y pantalla) lleva enlaces a Google Maps en las direcciones, rutas origen → destino
# y hotel → recinto; el PDF de la HDR se llama con la fecha del día del evento y el tour book con las de la gira.
import asyncio, re, subprocess, tempfile, os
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
        ctx = await b.new_context(viewport={'width': 390, 'height': 844})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('[data-acc="imprimir"]')
        # Pantalla: dirección del recinto y del hotel pulsables, ruta hotel → recinto en el hotel
        n = await pg.evaluate("[...document.querySelectorAll('#app a.link-ico[href*=\"google.com/maps\"]')].length")
        ok(n >= 2, f'En pantalla las direcciones abren Google Maps ({n} enlaces)')
        rutas = await pg.evaluate("[...document.querySelectorAll('#app a[href*=\"maps/dir/\"]')].map((a) => a.textContent.trim())")
        ok(sum('Hotel → recinto' in r for r in rutas) >= 2, 'Ruta hotel → recinto en el recinto y en el hotel')
        fecha = await pg.evaluate("window.__db ? Object.fromEntries(window.__db)['eventos/e1']?.fecha : ''")
        # Imprimir: título = nombre del archivo
        await pg.evaluate("window.__SP_DEMO = false; window.__titulo = ''; window.print = () => { window.__titulo = document.title; }")
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_timeout(2500)
        t = await pg.evaluate('window.__titulo')
        if fecha:
            a, m, d = fecha.split('-')
            ok(t.endswith(f' - {d}-{m}-{a}'), f'El PDF lleva la fecha del evento ({fecha}): «{t}»')
        else:
            ok(re.search(r' - \d{2}-\d{2}-\d{4}$', t or '') is not None, f'Nombre de la HDR: «{t}»')
        enl = await pg.evaluate("[...document.querySelectorAll('#print a.p-mapa')].map((a) => [a.textContent.trim(), a.href])")
        ok(all('google.com/maps' in h for _, h in enl) and len(enl) >= 3, f'Enlaces en el PDF: {len(enl)}')
        ok(any('Hotel → recinto' == x and 'maps/dir/' in h for x, h in enl), 'PDF: ruta hotel → recinto')
        ok(any('→' in x and x != 'Hotel → recinto' and 'maps/dir/' in h for x, h in enl), 'PDF: ruta de cada viaje (origen → destino)')
        # El PDF real conserva los enlaces pulsables
        await pg.emulate_media(media='print')
        f = os.path.join(tempfile.gettempdir(), 'hdr_v80.pdf'); await pg.pdf(path=f, format='A4')
        datos = open(f, 'rb').read()
        ok(datos.count(b'/URI') >= 3, f'El PDF tiene enlaces pulsables ({datos.count(b"/URI")})')
        # Tour book: primera y última fecha de la gira
        await pg.emulate_media(media='screen')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#b-tourbook')
        await pg.evaluate("window.__SP_DEMO = false; window.__titulo = ''; window.print = () => { window.__titulo = document.title; }")
        await pg.click('#b-tourbook'); await pg.wait_for_timeout(2500)
        t = await pg.evaluate('window.__titulo')
        ok(re.fullmatch(r'Tour book - [^-]+ - \d{2}-\d{2}-\d{4}( al \d{2}-\d{2}-\d{4})?', t or '') is not None, f'Nombre del tour book: «{t}»')
        n = await pg.evaluate("import('./js/impresion.js').then((m) => [m.nombrePdfFechas(['2026-12-20', '2026-12-12'], 'Tour book', 'X'), m.nombrePdfFechas(['2026-12-12'], 'Tour book', 'X')])")
        ok(n == ['Tour book - X - 12-12-2026 al 20-12-2026', 'Tour book - X - 12-12-2026'], f'Tramo de fechas: {n}')
        ok(not fallos, 'Sin errores de JavaScript: ' + '; '.join(fallos))
        await b.close()
    print('TODO EN VERDE' if not errores else f'{len(errores)} FALLOS')
asyncio.run(main())
