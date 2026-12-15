# v3.14: buscador de direcciones y lugares en toda la app (sugerencias y confirmación de que existen)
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
        ctx = await b.new_context(viewport={'width': 412, 'height': 900}, has_touch=True)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/evento/nuevo'); await pg.wait_for_selector('#f-ev')
        n = await pg.locator('#f-ev [data-lugar]').count()
        ok(n >= 7, f'Hoja de ruta: {n} campos con buscador (ciudad, recinto, direcciones, hotel, hospital…)')
        # Elegir una sugerencia con el dedo
        c = pg.locator('#f-ev [name="ciudad"]'); await c.click(); await c.type('Valla', delay=30)
        await pg.wait_for_selector('.lugar-sug:not([hidden]) button', timeout=3000)
        ok('Valladolid' in await pg.inner_text('.lugar-sug'), 'Al escribir salen sugerencias reales')
        await pg.click('.lugar-sug button'); await pg.wait_for_timeout(200)
        conf = await pg.locator('#f-ev [name="ciudad"] + .lugar-ok').inner_text()
        ok(await c.input_value() == 'Valladolid' and conf.startswith('✓'), f'Al elegir se pone el nombre y se confirma ({conf})')
        # Escribir sin elegir: se comprueba al salir y se rellena la ubicación del recinto
        d = pg.locator('#f-ev [name="venue.direccion"]'); await d.fill('Palencia'); await d.press('Tab'); await pg.wait_for_timeout(700)
        ok((await pg.locator('#f-ev [name="venue.direccion"] + .lugar-ok').inner_text()).startswith('✓'), 'Al salir del campo se confirma que existe')
        ok(await pg.input_value('#f-ev [name="venue.lat"]') != '', 'Se guarda la ubicación en el mapa del recinto')
        # Lugar que no existe
        h = pg.locator('#f-ev [name="hotel.direccion"]'); await h.fill('Zxqwerty 123'); await h.press('Tab'); await pg.wait_for_timeout(700)
        t = await pg.locator('#f-ev [name="hotel.direccion"] + .lugar-ok').inner_text()
        ok('No encuentro' in t, f'Si no existe, avisa ({t[:50]})')
        # Teclado: flecha abajo + Intro
        hn = pg.locator('#f-ev [name="hotel.nombre"]'); await hn.click(); await hn.type('Ovie', delay=30)
        await pg.wait_for_selector('.lugar-sug:not([hidden]) button', timeout=3000)
        await pg.keyboard.press('ArrowDown'); await pg.keyboard.press('Enter'); await pg.wait_for_timeout(200)
        ok('Oviedo' in await hn.input_value() and (await pg.locator('#f-ev [name="hotel.nombre"] + .lugar-ok').inner_text()).startswith('✓'), 'Con el teclado: flecha abajo e Intro eligen la sugerencia')
        # Tramos de viaje (listas)
        await pg.click('[data-lista="viajes"] [data-add]'); o = pg.locator('[data-lista="viajes"] [data-f="origen"]').last
        await o.fill('León'); await o.press('Tab'); await pg.wait_for_timeout(700)
        ok(await o.get_attribute('data-lugar') == 'lugar' and (await pg.locator('[data-lista="viajes"] [data-f="origen"] + .lugar-ok').last.inner_text()).startswith('✓'), 'Tramos de viaje: origen con buscador y confirmación')
        await pg.screenshot(path='v44_01_hoja.png')
        # Directorio
        await pg.goto(APP + '#/directorio/nuevo'); await pg.wait_for_selector('#f-dir')
        ok(await pg.locator('#f-dir [data-lugar]').count() == 3, 'Directorio: nombre, dirección y ciudad con buscador')
        dd = pg.locator('#f-dir [name="direccion"]'); await dd.fill('Burgos'); await dd.press('Tab'); await pg.wait_for_timeout(700)
        ok(await pg.input_value('#f-dir [name="ciudad"]') == 'Burgos' and await pg.input_value('#f-dir [name="lat"]') != '', 'Directorio: al confirmar la dirección se rellenan la ciudad y la ubicación')
        # Lugares cercanos
        await pg.goto(APP + '#/lugares'); await pg.wait_for_selector('#l-dir', state='attached')
        ok(await pg.get_attribute('#l-dir', 'data-lugar') == 'lugar', 'Lugares cercanos: la dirección también tiene buscador')
        ok(not fallos, f'Sin errores {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
