# v3.5: formularios plegados de serie con tick de estado y confirmación de ciudades en Viajes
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
        ctx = await b.new_context(viewport={'width': 412, 'height': 915}, has_touch=True)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1')  # sin __spDesplegado: se prueba lo de serie
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="admin@demo.stagepilot"]'); await pg.wait_for_selector('.nav')
        # Hoja nueva: todo plegado
        await pg.goto(APP + '#/evento/nuevo'); await pg.wait_for_selector('#f-ev'); await pg.wait_for_timeout(400)
        n = await pg.locator('#f-ev fieldset').count(); pl = await pg.locator('#f-ev fieldset.plegado').count()
        ok(n > 5 and pl == n, f'Hoja nueva: todas las secciones plegadas ({pl}/{n})')
        ok(not await pg.locator('#f-ev [name=titulo]').is_visible(), 'Los campos de una sección plegada no se ven')
        ok(await pg.locator('#f-ev fieldset .estado').count() == await pg.locator('#f-ev fieldset:not([data-sin-estado])').count(), 'Cada sección lleva su tick (salvo el orden de la hoja impresa)')
        gen = pg.locator('#f-ev fieldset').first
        ok(await gen.locator('.estado.falta').count() == 1, 'General vacía → tick amarillo')
        # Guardar sin la banda (imprescindible) abre General para ver qué falta
        await pg.click('#f-ev [type=submit]'); await pg.wait_for_timeout(300)
        ok('plegado' not in (await gen.get_attribute('class') or ''), 'Al guardar sin lo imprescindible, se abre su sección')
        # Rellenar General entero → tick verde
        await pg.select_option('#f-ev [name=grupoId]', index=1)
        await pg.fill('#f-ev [name=titulo]', 'Prueba v3.5'); await pg.fill('#f-ev [name=ciudad]', 'Palencia')
        await pg.wait_for_timeout(200)
        vac = await pg.evaluate("""() => [...document.querySelectorAll('#f-ev fieldset')[0].querySelectorAll('input,select,textarea')].filter(e => !/^(hidden|button|submit|file|color|checkbox|radio)$/.test(e.type) && !e.disabled && !e.readOnly && !String(e.value).trim()).map(e => e.name || e.id)""")
        for nm in vac:
            await pg.fill(f'#f-ev fieldset >> nth=0 >> [name="{nm}"]', 'x') if nm else None
        await pg.wait_for_timeout(200)
        ok(await gen.locator('.estado.ok').count() == 1, f'General completa → tick verde (faltaban: {vac})')
        # Plegar y desplegar tocando el título
        lg = pg.locator('#f-ev fieldset >> nth=1 >> legend')
        await lg.click(); ok('plegado' not in (await pg.locator('#f-ev fieldset >> nth=1').get_attribute('class')), 'Tocar el título abre la sección')
        await lg.click(); ok('plegado' in (await pg.locator('#f-ev fieldset >> nth=1').get_attribute('class')), 'Tocar otra vez la pliega')
        await pg.screenshot(path='v35_01_plegado.png')
        # Guardar con bloques incompletos: se guarda y solo avisa de lo que falta (sin título también vale)
        await pg.fill('#f-ev [name=titulo]', '')
        await pg.click('#f-ev [type=submit]'); await pg.wait_for_selector('.ficha-cab', timeout=8000); await pg.wait_for_timeout(500)
        avisos = ' | '.join(await pg.locator('#toasts .toast').all_inner_texts())
        ok('guardada' in avisos and 'Falta información en' in avisos and 'más' in avisos, f'Guarda aunque falte información y avisa ({avisos[:120]})')
        ok('Palencia' in await pg.inner_text('.ficha-cab'), 'Sin título se pone uno automático')
        # Paneles de la ficha también plegados
        cj = await pg.locator('.caja[data-plegable]').count(); cp = await pg.locator('.caja[data-plegable].plegado').count()
        ok(cj > 0 and cj == cp, f'Ficha: paneles plegados de serie ({cp}/{cj})')
        await pg.screenshot(path='v35_03_ficha.png')
        # Al volver a entrar, vuelve a salir plegado
        await pg.goto(APP + '#/eventos'); await pg.wait_for_timeout(200)
        await pg.goto(APP + '#/evento/nuevo'); await pg.wait_for_selector('#f-ev'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#f-ev fieldset.plegado').count() == n, 'Cada vez que se abre, sale plegado de serie')
        # Otros formularios (rider) también plegados
        await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_timeout(600)
        rf = await pg.locator('.form fieldset').count(); rp = await pg.locator('.form fieldset.plegado').count()
        ok(rf == 0 or rf == rp, f'Rider: secciones plegadas ({rp}/{rf})')
        # Viajes: confirmar ciudades (los bloques salen plegados: se abre Ruta)
        await pg.goto(APP + '#/viajes'); await pg.wait_for_selector('#puntos', state='attached'); await pg.wait_for_timeout(300)
        ok(await pg.locator('.caja.plegado').count() >= 2, 'Viajes: bloques plegados de serie')
        await pg.click('.caja:has(#puntos) > h2')
        o = pg.locator('.punto >> nth=0 >> input'); await o.fill('Palencia'); await o.press('Tab'); await pg.wait_for_timeout(600)
        c0 = await pg.inner_text('.punto >> nth=0 >> .confirma')
        ok('✓' in c0 and 'Palencia' in c0 and 'si' in await pg.locator('.punto >> nth=0 >> .confirma').get_attribute('class'), f'Ciudad que existe → confirmada en verde ({c0})')
        ok(not await pg.locator('.punto >> nth=0 >> .sugerencias').is_visible(), 'Tras confirmar se cierra la lista de sugerencias')
        d = pg.locator('.punto >> nth=1 >> input'); await d.fill('Zxqwerty'); await d.press('Tab'); await pg.wait_for_timeout(600)
        c1 = await pg.inner_text('.punto >> nth=1 >> .confirma')
        ok('No encuentro' in c1, f'Ciudad inventada → aviso ({c1})')
        await d.fill('Valladolid'); await pg.wait_for_timeout(100)
        ok(await pg.inner_text('.punto >> nth=1 >> .confirma') == '', 'Al volver a escribir se quita el aviso')
        await d.press('Tab'); await pg.wait_for_timeout(600)
        await pg.screenshot(path='v35_02_viajes.png', clip={'x': 0, 'y': 0, 'width': 412, 'height': 600})
        ok(not fallos, f'Sin errores en la página {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
