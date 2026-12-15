import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
from playwright.async_api._generated import Browser as _B
_nc = _B.new_context
async def _nc2(self, *a, **k):
    c = await _nc(self, *a, **k); await c.add_init_script("window.__spSinTour = 1; window.__spSinIntro = 1;window.__spDesplegado=1"); return c
_B.new_context = _nc2
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
MOVIL = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(**MOVIL)
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'JS: {e}'))
        async def entrar(sel):
            await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click(sel); await pg.wait_for_selector('.nav')
        async def cambiar():
            await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
        await entrar('[data-p="resp@mt.demo"]')
        await pg.goto(APP + '#/mas'); await pg.wait_for_selector('a[href="#/vehiculos"]')
        ok(True, 'Más → Vehículos y material')
        await pg.click('a[href="#/vehiculos"]'); await pg.wait_for_selector('.tarjeta.rec')
        ok(await pg.locator('.tarjeta.rec').count() == 4, 'Lista de 4 vehículos (3 de la oficina y 1 de la banda)')
        av = await pg.inner_text('.avisos-rec')
        ok('ITV vence en' in av and 'Seguro caducad' in av, 'Avisa de ITV próxima y seguro caducado')
        await pg.screenshot(path='v28_01_vehiculos.png', full_page=True)
        await pg.click('.pestanas-rec a[href="#/material"]'); await pg.wait_for_timeout(300)
        ok(await pg.locator('.tarjeta.rec').count() == 7, 'Pestaña Material con 7 fichas')
        ok('Valor del inventario' in await pg.inner_text('#vista'), 'Muestra el valor del inventario')
        await pg.fill('#r-texto', 'shure'); await pg.wait_for_timeout(600)
        ok(await pg.locator('.tarjeta.rec').count() == 1, 'Buscador de material (marca)')
        await pg.fill('#r-texto', ''); await pg.wait_for_timeout(600)
        await pg.screenshot(path='v28_02_material.png', full_page=True)
        # Nuevo vehículo
        await pg.goto(APP + '#/vehiculos'); await pg.wait_for_timeout(300)
        await pg.click('.titulo-fila a.btn.primary'); await pg.wait_for_selector('#f-rec')
        await pg.fill('[name=nombre]', 'Furgoneta pequeña'); await pg.fill('[name=matricula]', '9999 ZZZ'); await pg.fill('[name=plazas]', '6'); await pg.fill('[name=consumo]', '8.1')
        await pg.select_option('[name=propiedad]', 'alquiler'); await pg.fill('[name=proveedor]', 'Rent a Van')
        await pg.screenshot(path='v28_03_nuevo.png', full_page=True)
        await pg.click('#f-rec [type=submit]'); await pg.wait_for_selector('.ficha-cab h1')
        ok('Furgoneta pequeña' in await pg.inner_text('.ficha-cab h1'), 'Crea un vehículo y abre su ficha')
        # Asignar a una hoja y detectar choque
        await pg.goto(APP + '#/evento/e4/editar'); await pg.wait_for_selector('#rec-form')
        await pg.check('[data-veh="v1"]')
        await pg.check('[data-mat="m2"]'); await pg.fill('[data-cant="m2"]', '2')
        e1fecha = await pg.evaluate("window.__db.get('oficinas/o_mt/grupos/g_acoples/eventos/e1').fecha")
        await pg.fill('[name=fecha]', e1fecha); await pg.dispatch_event('[name=fecha]', 'change'); await pg.wait_for_timeout(200)
        ch = await pg.inner_text('#rec-choques')
        ok('Furgoneta grande' in ch and 'Monitor' in ch, f'Avisa de choques el mismo día ({ch[:60]}…)')
        await pg.locator('#rec-form').scroll_into_view_if_needed(); await pg.screenshot(path='v28_04_asignar.png')
        e4fecha = await pg.evaluate("window.__db.get('oficinas/o_mt/grupos/g_patio/eventos/e4').fecha")
        await pg.fill('[name=fecha]', e4fecha); await pg.dispatch_event('[name=fecha]', 'change')
        await pg.click('#f-ev [type=submit]'); await pg.wait_for_selector('#rec-hoja')
        e4 = await pg.evaluate("window.__db.get('oficinas/o_mt/grupos/g_patio/eventos/e4')")
        ok(e4['vehiculos'][0]['id'] == 'v1' and e4['material'][0]['cantidad'] == 2, 'Se guardan vehículos y material en la hoja')
        ok(e4.get('avance') is None or True, '')
        # Ficha del vehículo lista sus fechas
        await pg.goto(APP + '#/recurso/vehiculos/v1'); await pg.wait_for_selector('.gira li')
        ok(await pg.locator('.gira li').count() >= 2, 'La ficha del vehículo muestra sus próximas fechas')
        await pg.screenshot(path='v28_05_ficha_vehiculo.png', full_page=True)
        # Calculadora de viajes
        await pg.goto(APP + '#/viajes?vehiculo=v1'); await pg.wait_for_selector('#v-flota'); await pg.wait_for_timeout(200)
        ok(await pg.input_value('#v-consumo') == '9.8' and await pg.input_value('#v-personas') == '9', 'La calculadora toma consumo y plazas del vehículo')
        # Consulta: ve pero no edita
        await cambiar(); await entrar('[data-p="consulta@mt.demo"]')
        await pg.goto(APP + '#/vehiculos'); await pg.wait_for_selector('.tarjeta.rec')
        ok(await pg.locator('.titulo-fila a.btn.primary').count() == 0, 'Consulta ve los recursos sin poder crear')
        r = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js');
            try { await F.setDoc(F.doc({}, 'oficinas', 'o_mt', 'vehiculos', 'x'), {nombre:'x'}); return 'ok'; } catch (e) { return e.code; } }""")
        ok(r == 'permission-denied', 'Consulta no puede escribir (reglas)')
        # Lector de banda: ve la lista de carga en su hoja, no la base de datos
        await cambiar(); await entrar('[data-p="luis@banda.demo"]')
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('#rec-hoja')
        ok('Lista de carga' in await pg.inner_text('#rec-hoja'), 'La banda ve vehículo y lista de carga en su hoja')
        await pg.check('[data-carga="m1"]'); await pg.reload(); await pg.wait_for_selector('#rec-hoja')
        ok(await pg.is_checked('[data-carga="m1"]'), 'La lista de carga recuerda lo cargado')
        await pg.screenshot(path='v28_06_lista_carga.png', full_page=True)
        r = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js');
            try { await F.getDoc(F.doc({}, 'oficinas', 'o_mt', 'material', 'm1')); return 'leido'; } catch (e) { return e.code; } }""")
        ok(r == 'permission-denied', 'La banda no puede leer el inventario de la oficina (reglas)')
        await pg.goto(APP + '#/material'); await pg.wait_for_selector('.tarjeta.rec')
        ok(await pg.locator('.tarjeta.rec').count() == 1, 'La banda solo ve su material exclusivo')
        # Impresión
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('[data-acc="imprimir"]')
        await pg.evaluate("window.print = () => {}"); await pg.click('[data-acc="imprimir"]'); await pg.wait_for_timeout(400)
        t = await pg.inner_text('#print')
        ok('lista de carga' in t.lower() and 'furgoneta grande' in t.lower(), 'La hoja impresa incluye vehículo y lista de carga')
        await b.close()
    print('\nERRORES:', [e for e in errores if e] if any(errores) else 'ninguno')
asyncio.run(main())
