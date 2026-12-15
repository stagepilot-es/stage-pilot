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
        for nombre, vp in [('móvil horizontal', {'width': 844, 'height': 390}), ('móvil horizontal grande', {'width': 932, 'height': 430}), ('móvil vertical', {'width': 390, 'height': 844}), ('tablet horizontal', {'width': 1180, 'height': 820}), ('escritorio', {'width': 1440, 'height': 900})]:
            ctx = await b.new_context(viewport=vp, is_mobile='móvil' in nombre, has_touch='escritorio' not in nombre)
            await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
            await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
            pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'JS: {e}'))
            await pg.goto(APP); await pg.wait_for_selector('.personas')
            await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.tarjeta')
            await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-plot-abrir')
            await pg.evaluate("document.querySelector('#r-plot-abrir').click()"); await pg.wait_for_selector('.sp-editor svg.plot'); await pg.wait_for_timeout(300); await pg.wait_for_function("!document.querySelector('.sp-lienzo-interior').getAnimations().length", timeout=5000)
            svg = await pg.locator('.sp-editor svg.plot').bounding_box(); lz = await pg.locator('.sp-lienzo').bounding_box()
            entero = svg['y'] >= lz['y'] - 1 and svg['y'] + svg['height'] <= lz['y'] + lz['height'] + 1 and svg['x'] >= lz['x'] - 1 and svg['x'] + svg['width'] <= lz['x'] + lz['width'] + 1
            ok(entero, f'[{nombre}] El escenario entero cabe en pantalla ({int(svg["width"])}×{int(svg["height"])} en {int(lz["width"])}×{int(lz["height"])})')
            ok(svg['width'] >= lz['width'] * 0.6 or svg['height'] >= lz['height'] * 0.85, f'[{nombre}] Aprovecha el espacio')
            if 'horizontal' in nombre and 'móvil' in nombre:
                pan = await pg.locator('.sp-paleta.on').bounding_box()
                ok(pan and pan['x'] > lz['x'] + lz['width'] - 2, f'[{nombre}] Paleta a la derecha del escenario')
                barra = await pg.locator('.sp-barra').bounding_box(); ok(barra['height'] < 60, f'[{nombre}] Barra de herramientas en una línea ({int(barra["height"])} px)')
                ok(await pg.locator('#sp-listo').is_visible(), f'[{nombre}] Botón «Listo» visible')
                await pg.fill('#sp-buscar', 'cuña'); await pg.click('.sp-elem[data-add="cuna"]'); await pg.wait_for_selector('.sp-props.on [data-p="label"]')
                ok(True, f'[{nombre}] Añadir y editar desde el panel lateral')
                await pg.click('#sp-mas'); await pg.click('#sp-mas'); await pg.wait_for_timeout(200)
                lz2 = await pg.locator('.sp-lienzo').evaluate('e => [e.scrollWidth, e.clientWidth]'); ok(lz2[0] > lz2[1], f'[{nombre}] Con zoom se puede desplazar el escenario')
                await pg.click('#sp-ajustar'); await pg.wait_for_timeout(200)
            await pg.screenshot(path=f"v341_{nombre.replace(' ', '_')}.png")
            await ctx.close()
        # Girar el móvil con el editor abierto
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        pg = await ctx.new_page(); await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.tarjeta')
        await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-plot-abrir'); await pg.evaluate("document.querySelector('#r-plot-abrir').click()"); await pg.wait_for_selector('.sp-editor svg.plot')
        await pg.set_viewport_size({'width': 844, 'height': 390}); await pg.wait_for_timeout(500); await pg.wait_for_function("!document.querySelector('.sp-lienzo-interior').getAnimations().length", timeout=5000)
        svg = await pg.locator('.sp-editor svg.plot').bounding_box(); lz = await pg.locator('.sp-lienzo').bounding_box()
        ok(svg['y'] + svg['height'] <= lz['y'] + lz['height'] + 1, 'Al girar el móvil se reajusta el escenario')
        await b.close()
    print('\nERRORES:', errores or 'ninguno')
asyncio.run(main())
