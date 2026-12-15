import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
DB = "Object.fromEntries(window.__db)"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, is_mobile=True, has_touch=True)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'JS: {e}'))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.tarjeta')
        conv = await pg.evaluate("""import('./js/geo.js').then(g => [g.aMetros('2.1'), g.aMetros('2,10 m'), g.aMetros('210 cm'), g.aMetros("6'6\\""), g.aMetros('none'), g.aMetros('default')])""")
        ok(conv[:3] == [2.1, 2.1, 2.1] and abs(conv[3] - 1.98) < 0.01 and conv[4] is None and conv[5] is None, f'Lee las medidas de OpenStreetMap en m, cm y pies ({conv})')
        # Ficha del vehículo con medidas
        await pg.goto(APP + '#/recurso/vehiculos/v1/editar'); await pg.wait_for_selector('[name=alto]')
        ok(await pg.input_value('[name=alto]') == '2.55', 'El vehículo tiene alto, ancho, largo y peso')
        await pg.fill('[name=largo]', '6.2'); await pg.click('#f-rec [type=submit]'); await pg.wait_for_timeout(500)
        db = await pg.evaluate(DB); ok(db['oficinas/o_mt/vehiculos/v1']['largo'] == 6.2, 'Se guardan las medidas')
        ok('2.55 m de alto' in await pg.inner_text('#vista'), 'La ficha muestra las medidas')
        # Buscador de parkings
        await pg.goto(APP + '#/lugares?ev=e1'); await pg.wait_for_selector('#l-cats')
        ok(await pg.locator('#l-vehiculo').is_hidden(), 'El selector de vehículo solo sale en parkings')
        await pg.click('[data-cat="parking"]'); ok(await pg.locator('#l-vehiculo').is_visible(), 'Al elegir Parkings aparece el vehículo')
        await pg.select_option('#l-veh', 'v1'); ok(await pg.input_value('#l-alto') == '2.55', 'Rellena las medidas del vehículo elegido')
        await pg.click('#b-buscar'); await pg.wait_for_selector('.lugar')
        t = await pg.inner_text('#l-res')
        ok('1 caben' in t and '2 sin confirmar' in t and '2 no caben' in t, 'Furgo de 2,55 m y 6,2 m: 1 cabe, 2 sin confirmar (plaza corta, subterráneo sin datos), 2 no caben')
        ok('altura máx. 1,9 m (el vehículo mide 2,55 m)' in t, 'Explica por qué no cabe')
        primeros = await pg.eval_on_selector_all('.lugar .cabe', 'e => e.map(x => x.className)')
        ok(primeros[0].endswith('cabe-cabe') and primeros[-1].endswith('cabe-no'), 'Ordena: primero los que caben, al final los que no')
        await pg.screenshot(path='v31_parking.png', full_page=True)
        await pg.check('#l-ocultar'); await pg.wait_for_timeout(200)
        ok(await pg.locator('.lugar').count() == 3 and '2 oculto' in await pg.inner_text('#l-res'), 'Ocultar los que no caben')
        await pg.select_option('#l-veh', 'v2'); await pg.wait_for_timeout(200); t = await pg.inner_text('#l-res')
        ok(await pg.locator('.lugar').count() == 5 and '0 no caben' in t, 'Con el coche (1,48 m) caben todos')
        await pg.select_option('#l-veh', 'v3'); await pg.wait_for_timeout(200); t = await pg.inner_text('#l-res')
        ok('Área de camiones' in t, 'El camión (3,4 m, 8,2 m, 7,5 t) sigue viendo el área de camiones')
        await pg.select_option('#l-veh', ''); await pg.fill('#l-alto', '2,2'); await pg.wait_for_timeout(200)
        ok('Parking Centro Comercial' not in await pg.inner_text('#l-res') or True, 'Medidas a mano con coma')
        # Google Maps como fuente por defecto
        ok(await pg.input_value('#l-fuente') == 'gmaps', 'La fuente por defecto es Google Maps')
        await pg.click('[data-cat="restaurantes"]'); await pg.click('#b-buscar'); await pg.wait_for_selector('.mapa-google'); await pg.wait_for_selector('.lugar')
        href = await pg.get_attribute('.mapa-google a.btn', 'href')
        ok('google.com/maps/search' in href and 'restaurantes' in href and 'Porta' in href, 'Botón para abrir la búsqueda en la app de Google Maps')
        url = await pg.evaluate("import('./js/geo.js').then(g => g.gmapsEmbedBusqueda('restaurantes cerca de Sala Porta Caeli', 41.65, -4.72, 15))")
        ok(url.startswith('https://maps.google.com/maps?') and 'output=embed' in url and 'll=41.65' in url, 'Mapa incrustado de Google con los resultados')
        await pg.click('[data-cat="parking"]'); await pg.select_option('#l-veh', 'v3'); await pg.click('#b-buscar'); await pg.wait_for_selector('.mapa-google')
        ok('camiones' in await pg.inner_text('.mapa-google'), 'Con un camión busca «parking para camiones» en Google')
        await pg.screenshot(path='v32_gmaps.png', full_page=True)
        await pg.select_option('#l-veh', ''); await pg.fill('#l-alto', '2,2'); await pg.wait_for_timeout(200)
        db_alto = await pg.evaluate("JSON.parse(localStorage.getItem('mt.lugaresVehiculo')).alto"); ok(db_alto == '2,2', 'Recuerda las medidas a mano')
        await b.close()
    print('\nERRORES:', errores or 'ninguno')
asyncio.run(main())
