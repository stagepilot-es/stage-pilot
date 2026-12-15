# v3.51: al abrir la app solo sale la animación de la oficina (nunca la «S» de Stage Pilot) y después una pantalla
# con el logo de la oficina (personal) o los logos de sus bandas (integrantes); al tocar, Hojas de ruta.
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
        for w, hh in ((1280, 900), (390, 844), (844, 390)):
            ctx = await b.new_context(viewport={'width': w, 'height': hh})
            await ctx.add_init_script('window.__spSinTour=1;window.__spDesplegado=1')
            await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
            pg = await ctx.new_page(); fallos = []
            pg.on('pageerror', lambda e: fallos.append(str(e)))
            # Primera vez: nada de Stage Pilot
            await pg.goto(APP); await pg.wait_for_selector('.personas')
            ok(await pg.locator('#intro').count() == 0, f'{w}: primera vez sin animación de Stage Pilot')
            # Oficina: su logo (o sus iniciales) y al tocar, Hojas de ruta
            await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.bienvenida [data-bv]')
            t = await pg.inner_text('.bienvenida')
            ok('MT. Cultura y Música' in t and 'Toca para entrar' in t, f'{w}: pantalla con la oficina ({t!r})')
            caja = await pg.locator('.bienvenida .bv-c').bounding_box()
            ok(caja and caja['x'] >= 0 and caja['x'] + caja['width'] <= w and caja['y'] >= 0 and caja['y'] + caja['height'] <= hh, f'{w}×{hh}: cabe en pantalla')
            await pg.wait_for_timeout(700); await pg.screenshot(path=f'v82_oficina_{w}.png')
            await pg.click('.bienvenida [data-bv]'); await pg.wait_for_selector('.bienvenida', state='detached')
            ok('#/eventos' in pg.url or pg.url.endswith('index.html') or pg.url.endswith('#/'), f'{w}: entra en Hojas de ruta')
            ok(await pg.locator('h1:has-text("Hojas de ruta")').count() >= 1, f'{w}: se ve Hojas de ruta')
            if w == 1280:
                # Al volver a abrir: animación de la oficina (sin la «S») y otra vez la pantalla de entrada
                pg2 = await ctx.new_page(); pg2.on('pageerror', lambda e: fallos.append(str(e)))
                await pg2.goto(APP); await pg2.wait_for_selector('#intro .intro-of')
                ok(await pg2.evaluate("getComputedStyle(document.querySelector('#intro .intro-c:not(.intro-of)') || document.body).visibility !== 'visible' || !document.querySelector('#intro .intro-simbolo')"), 'Al volver: sin la «S»')
                await pg2.wait_for_selector('.bienvenida [data-bv]', timeout=15000)
                ok(True, 'Al volver: pantalla de entrada después de la animación')
                await pg2.close()
                # Integrante: los logos de sus bandas y al tocar una, sus hojas filtradas
                await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
                await pg.click('[data-p="luis@banda.demo"]'); await pg.wait_for_selector('.bienvenida [data-bv]')
                t = await pg.inner_text('.bienvenida')
                ok('Los Acoples' in t, f'Integrante: su banda ({t!r})')
                await pg.click('.bienvenida [data-bv]'); await pg.wait_for_selector('.bienvenida', state='detached')
                f = await pg.evaluate("JSON.parse(localStorage.getItem('mt.filtrosEventos') || '{}').grupo")
                ok(f == 'g_acoples', f'Integrante: hojas filtradas por su banda ({f})')
                # Varias bandas: un logo por banda
                await pg.evaluate("""import('./js/bienvenida.js').then((m) => m.mostrarBienvenida({ titulo: 'Elige tu banda', opciones: [{ id: 'a', nombre: 'Uno', img: '' }, { id: 'b', nombre: 'Dos', img: '' }], alElegir: (id) => { window.__elegida = id; } }))""")
                ok(await pg.locator('.bienvenida [data-bv]').count() == 2 and 'Elige tu banda' in await pg.inner_text('.bienvenida'), 'Varias bandas: un logo por banda')
                await pg.wait_for_timeout(700); await pg.screenshot(path='v82_bandas.png')
                await pg.click('.bienvenida [data-bv="b"]'); await pg.wait_for_selector('.bienvenida', state='detached')
                ok(await pg.evaluate('window.__elegida') == 'b', 'Varias bandas: entra con la elegida')
                # Abierta desde un enlace (p. ej. un aviso): no se interrumpe
                pg3 = await ctx.new_page(); await pg3.goto(APP + '#/evento/e1'); await pg3.wait_for_timeout(6000)
                ok(await pg3.locator('.bienvenida').count() == 0, 'Abierta desde un enlace: sin pantalla de entrada')
                await pg3.close()
            ok(not fallos, f'{w}: sin errores de JavaScript ' + '; '.join(fallos))
            await ctx.close()
        await b.close()
    print('TODO EN VERDE' if not errores else f'{len(errores)} FALLOS')
asyncio.run(main())
