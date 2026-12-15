# v3.12: oficina protagonista (cabecera grande, portada) y ticks que se marcan a mano
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
DB = "Object.fromEntries(window.__db)"
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1')  # plegado de serie
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav'); await pg.wait_for_timeout(400)
        # Cabecera de la app: nombre de la oficina grande
        fs = await pg.evaluate("parseFloat(getComputedStyle(document.querySelector('#cab-sub select, #cab-sub small')).fontSize)")
        lg = await pg.evaluate("document.querySelector('.cab .logo').getBoundingClientRect().width")
        ok(fs >= 17 and lg >= 44, f'Cabecera: nombre de la oficina grande ({fs:.0f}px) y logo de {lg:.0f}px')
        await pg.goto(APP + '#/grupos'); await pg.wait_for_selector('.of-hero')
        ok('MT' in await pg.inner_text('.of-hero') or 'Cultura' in await pg.inner_text('.of-hero'), 'Bandas: cabecera grande con el nombre de la oficina')
        # Portada de la oficina
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#em-of', state='attached'); await pg.click('#marca-of > h2'); await pg.wait_for_timeout(200)
        ok(await pg.locator('#em-of [data-subir="portada"]').count() == 1, 'Oficina: se puede subir portada')
        await pg.set_input_files('#em-of [data-subir="portada"]', '/tmp/portada.png'); await pg.wait_for_timeout(600)
        await pg.click('#b-guardar-marca'); await pg.wait_for_timeout(600)
        db = await pg.evaluate(DB)
        ok(str(db['oficinas/o_mt'].get('portadaUrl', '')).startswith('data:image'), 'La portada de la oficina se guarda')
        await pg.goto(APP + '#/eventos'); await pg.wait_for_selector('.of-hero.con-portada img.of-hero-fondo')
        ok(True, 'Hojas de ruta: cabecera de la oficina con su portada')
        await pg.screenshot(path='v42_01_oficina.png', clip={'x': 0, 'y': 0, 'width': 1280, 'height': 420})
        # Ticks a mano en la hoja de ruta (se guardan con la ficha)
        await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#f-ev fieldset .estado')
        hotel = pg.locator('#f-ev fieldset:has([name="hotel.nombre"])')
        await pg.evaluate("document.querySelector('#f-ev [name=\"hotel.web\"]').value=''"); await pg.wait_for_timeout(1700)
        ok(await hotel.locator('.estado.falta').count() == 1, 'Hotel incompleto: tick amarillo')
        await hotel.locator('.estado').click(); await pg.wait_for_timeout(200)
        ok(await hotel.locator('.estado.ok.manual').count() == 1 and 'plegado' in (await hotel.get_attribute('class')), 'Tocar el tick lo marca a mano como completo (sin abrir el bloque)')
        await pg.click('#f-ev [type=submit]'); await pg.wait_for_selector('.ficha-cab'); await pg.wait_for_timeout(500)
        avisos = ' | '.join(await pg.locator('#toasts .toast').all_inner_texts())
        db = await pg.evaluate(DB); ev = db['oficinas/o_mt/grupos/g_acoples/eventos/e1']
        ok(ev.get('bloquesOk', {}).get('Hotel') is True, f'Se guarda con la hoja de ruta ({ev.get("bloquesOk")})')
        ok('Hotel' not in avisos.split('Falta información en')[-1] if 'Falta información en' in avisos else True, 'El aviso al guardar no cuenta el bloque marcado como completo')
        await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#f-ev fieldset .estado'); await pg.wait_for_timeout(300)
        hotel = pg.locator('#f-ev fieldset:has([name="hotel.nombre"])')
        ok(await hotel.locator('.estado.ok.manual').count() == 1, 'Al volver a entrar sigue marcado a mano')
        await hotel.locator('.estado').click(); await pg.wait_for_timeout(200)
        ok(await hotel.locator('.estado.manual').count() == 0, 'Tocarlo otra vez lo deja en automático')
        # Formularios sin campo propio: se recuerda en el dispositivo
        await pg.goto(APP + '#/grupo/g_acoples/merch/nuevo'); await pg.wait_for_selector('#f-merch fieldset .estado')
        prod = pg.locator('#f-merch fieldset').first
        await prod.locator('.estado').click(); await pg.wait_for_timeout(200)
        await pg.goto(APP + '#/eventos'); await pg.goto(APP + '#/grupo/g_acoples/merch/nuevo'); await pg.wait_for_selector('#f-merch fieldset .estado'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#f-merch fieldset').first.locator('.estado.manual').count() == 1, 'En otros formularios la marca se recuerda en el dispositivo')
        ok(not fallos, f'Sin errores {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
