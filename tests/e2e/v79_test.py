# v3.48: nombre de los PDF (qué es · banda · [ciudad o bolo en la HDR] · fecha de exportación) y logo ámbar animado en la entrada
import asyncio, re
from playwright.async_api import async_playwright
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
FECHA = r'\d{2}-\d{2}-\d{4}'
async def entrar(pg, persona):
    await pg.goto(APP)
    await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{persona}"]'); await pg.wait_for_selector('.nav'); await pg.wait_for_timeout(500)
async def titulo_al_imprimir(pg):
    # Fuera de la demo: se simula la impresión real y se apunta el título (= nombre del archivo)
    await pg.evaluate("window.__SP_DEMO = false; window.__titulo = ''; window.print = () => { window.__titulo = document.title; }")
    await pg.click('[data-acc="imprimir"]'); await pg.wait_for_timeout(3000)
    return await pg.evaluate('window.__titulo')
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        # 1) La entrada lleva el logo nuevo (aro, foco, luz y la «S»)
        ctx0 = await b.new_context(viewport={'width': 390, 'height': 844})
        await ctx0.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg0 = await ctx0.new_page(); await pg0.goto(APP)
        n = await pg0.evaluate("['.s-aro','.s-foco','.s-haz','.s-ruta','.s-flecha','.s-origen'].every((s) => document.querySelector('#intro ' + s))")
        ok(n, 'La entrada tiene el logo ámbar completo')
        await pg0.wait_for_timeout(3200)
        ok(await pg0.evaluate("getComputedStyle(document.querySelector('#intro .s-flecha')).opacity === '1'"), 'La animación termina con el logo entero')
        await ctx0.close()

        ctx = await b.new_context(viewport={'width': 390, 'height': 844})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await entrar(pg, 'resp@mt.demo')
        # 2) Hoja de ruta: HDR - banda - ciudad o bolo - fecha
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('[data-acc="imprimir"]')
        t = await titulo_al_imprimir(pg)
        ok(re.fullmatch(rf'HDR - [^-]+ - [^-]+ - {FECHA}', t or '') is not None, f'Nombre de la hoja de ruta: «{t}»')
        # 3) Rider: Rider - banda - fecha
        await pg.goto(APP + '#/rider/g_acoples/r1'); await pg.wait_for_selector('[data-acc="imprimir"]')
        t = await titulo_al_imprimir(pg)
        ok(re.fullmatch(rf'Rider - [^-]+ - {FECHA}', t or '') is not None, f'Nombre del rider: «{t}»')
        # 4) Tras imprimir vuelve el título de siempre
        await pg.evaluate("window.dispatchEvent(new Event('afterprint'))")
        ok(not (await pg.title()).startswith('Rider'), 'Después de imprimir vuelve el título normal')
        # 5) Tour party con el mismo orden
        tp = await pg.evaluate("import('./js/tourparty.js').then((m) => m.nombrePdf({ nombre: 'Los Acoples' }))")
        ok(re.fullmatch(rf'Tour party - Los Acoples - {FECHA}\.pdf', tp) is not None, f'Nombre del tour party: «{tp}»')
        ok(not fallos, 'Sin errores de JavaScript: ' + '; '.join(fallos))
        await b.close()
    print('TODO EN VERDE' if not errores else f'{len(errores)} FALLOS')
asyncio.run(main())
