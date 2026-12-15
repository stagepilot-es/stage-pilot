import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME, SIN_COMPARTIR
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
DB = "Object.fromEntries(window.__db)"
GA = 'oficinas/o_mt/grupos/g_acoples'
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        for modo, vp in [('escritorio', {'width': 1440, 'height': 900}), ('movil', {'width': 390, 'height': 844})]:
            ctx = await b.new_context(viewport=vp, accept_downloads=True, is_mobile=modo == 'movil', has_touch=modo == 'movil'); await ctx.add_init_script(SIN_COMPARTIR)
            await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
            await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
            pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'JS: {e}'))
            await pg.goto(APP); await pg.wait_for_selector('.personas')
            await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.tarjeta')
            await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-plot-abrir')
            await pg.evaluate("document.querySelector('#r-plot-abrir').click()"); await pg.wait_for_selector('.sp-editor svg.plot')
            caja = await pg.locator('.sp-lienzo').bounding_box()
            ok(caja['width'] > vp['width'] * (0.5 if modo == 'escritorio' else 0.9), f'[{modo}] El editor se abre a pantalla completa ({int(caja["width"])} px de lienzo)')
            if modo == 'escritorio':
                n = await pg.locator('.sp-elem').count()
                ok(n >= 100, f'Más de 100 elementos en la paleta ({n})')
                await pg.fill('#sp-buscar', 'saxo'); ok(await pg.locator('.sp-elem').count() == 1, 'Buscador de elementos')
                await pg.fill('#sp-buscar', '')
                # plantilla
                await pg.click('[data-plantilla="vientos"]'); await pg.click('.modal .btn.primary'); await pg.wait_for_timeout(300)
                n1 = await pg.locator('.sp-editor .pl-item').count(); ok(n1 == 14, f'Plantilla «Banda con vientos» ({n1} elementos)')
                await pg.click('#sp-deshacer'); await pg.wait_for_timeout(200); ok(await pg.locator('.sp-editor .pl-item').count() == 6, 'Deshacer la plantilla')
                await pg.click('#sp-rehacer'); await pg.wait_for_timeout(200)
                # escenario: leyenda, tema claro, medidas
                await pg.check('[data-pl="leyenda"]'); await pg.wait_for_timeout(200)
                await pg.fill('[data-pl="ancho"]', '14'); await pg.press('[data-pl="ancho"]', 'Tab'); await pg.wait_for_timeout(200)
                # elemento nuevo con todas las propiedades
                await pg.fill('#sp-buscar', 'cabeza móvil'); await pg.click('.sp-elem[data-add="movil"]'); await pg.fill('#sp-buscar', '')
                await pg.fill('[data-p="label"]', 'Spot 1'); await pg.press('[data-p="label"]', 'Tab')
                await pg.fill('[data-p="sub"]', 'DMX 1/101'); await pg.press('[data-p="sub"]', 'Tab')
                await pg.fill('[data-p="nota"]', 'Colgado del truss trasero'); await pg.press('[data-p="nota"]', 'Tab')
                await pg.click('.sp-color[data-color="#ff3fa4"]'); await pg.click('[data-acc="rot90"]'); await pg.click('[data-acc="mas"]')
                await pg.select_option('[data-p="lp"]', 'arriba'); await pg.wait_for_timeout(200)
                t = await pg.inner_text('.sp-lienzo'); ok('Spot 1' in t and 'DMX 1/101' in t and 'leyenda' in t.lower() and 'Colgado del truss' in t, 'Etiqueta de dos líneas, nota y leyenda numerada')
                # teclado: mover y borrar
                svg0 = await pg.evaluate("document.querySelector('.sp-editor .pl-item.sel').getAttribute('transform')")
                await pg.keyboard.press('ArrowRight'); await pg.keyboard.press('Shift+ArrowDown'); await pg.wait_for_timeout(100)
                svg1 = await pg.evaluate("document.querySelector('.sp-editor .pl-item.sel').getAttribute('transform')")
                ok(svg0 != svg1, 'Mover con las flechas del teclado')
                await pg.keyboard.press('Control+d'); await pg.wait_for_timeout(100); n2 = await pg.locator('.sp-editor .pl-item').count()
                await pg.keyboard.press('Delete'); await pg.wait_for_timeout(100); ok(await pg.locator('.sp-editor .pl-item').count() == n2 - 1, 'Duplicar (Ctrl+D) y borrar (Supr)')
                # varios a la vez
                items = pg.locator('.sp-editor .pl-item'); await items.nth(6).click(); await items.nth(7).click(modifiers=['Shift'])
                ok('2 elementos' in await pg.inner_text('.sp-props'), 'Selección múltiple con Mayúsculas')
                await pg.click('[data-acc="alinH"]')
                # tamaño con el asa
                await items.nth(8).click(); await pg.wait_for_timeout(100)
                asa = pg.locator('.asa-tam'); bb = await asa.bounding_box()
                w0 = await pg.input_value('[data-p="w"]')
                await pg.mouse.move(bb['x'] + 5, bb['y'] + 5); await pg.mouse.down(); await pg.mouse.move(bb['x'] + 60, bb['y'] + 30, steps=6); await pg.mouse.up(); await pg.wait_for_timeout(200)
                ok(float(await pg.input_value('[data-p="w"]')) > float(w0), 'Cambiar el tamaño con el asa')
                await pg.screenshot(path='v34_editor.png')
                # exportar
                async with pg.expect_download() as dl: await pg.click('#sp-svg')
                d = await dl.value; txt = open(await d.path(), encoding='utf-8').read()
                ok(txt.startswith('<svg') and 'Spot 1' in txt, 'Descargar el stage plot en SVG')
                async with pg.expect_download() as dl: await pg.click('#sp-png')
                d = await dl.value; ok((await d.path()) and d.suggested_filename.endswith('.png'), 'Descargar el stage plot en PNG')
                await pg.click('#sp-listo'); await pg.wait_for_selector('.sp-editor', state='detached')
                await pg.click('#f-rider [type=submit]'); await pg.wait_for_selector('.rider-cuerpo svg.plot')
                db = await pg.evaluate(DB); pl = db[GA + '/riders/r1']['plot']
                mv = [i for i in pl['items'] if i['tipo'] == 'movil']
                ok(pl['ancho'] == 14 and pl['leyenda'] is True and mv and mv[0]['color'] == '#ff3fa4' and mv[0]['sub'] == 'DMX 1/101' and mv[0]['lp'] == 'arriba', 'Se guarda todo el stage plot con sus propiedades')
                await pg.screenshot(path='v34_vista.png', full_page=True)
                # seguridad: color malicioso no se inyecta
                html = await pg.evaluate("""import('./js/views/stageplot.js').then(m => String(m.svgPlot({ ancho: 6, fondo: 4, items: [{ id: 'x"><img src=x onerror=alert(1)>', tipo: 'caja', x: 1, y: 1, w: 1, h: 1, color: 'red" onload="alert(1)', label: '<b>hola</b>' }] })))""")
                ok('<img' not in html and 'onerror=' not in html and 'onload=' not in html and '&lt;b&gt;hola' in html, 'Los datos del plano no pueden inyectar código')
            else:
                ok(await pg.locator('.sp-pestanas').is_visible(), '[movil] Pestañas Añadir / Elemento')
                await pg.click('.sp-cat:first-child summary') if False else None
                await pg.fill('#sp-buscar', 'cuña'); await pg.click('.sp-elem[data-add="cuna"]', force=True); await pg.wait_for_selector('.sp-props.on [data-p="label"]')
                ok(True, '[movil] Al añadir un elemento se abren sus propiedades')
                await pg.screenshot(path='v34_movil.png')
                await pg.click('#sp-listo')
            await ctx.close()
        await b.close()
    print('\nERRORES:', errores or 'ninguno')
asyncio.run(main())
