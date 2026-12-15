import asyncio, re, json
from playwright.async_api import async_playwright
from entorno import CHROME

# Las pruebas antiguas no esperan la guía de bienvenida: se desactiva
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

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append('JS: ' + str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.tarjeta')
        # Advance pill en la lista
        ok('PREPROD. 7/11' in (await pg.inner_text('#vista')).upper(), 'Lista: indicador de advance (7/11) en la hoja')
        # Calendario
        await pg.click('#f-vista [data-v="cal"]'); await pg.wait_for_selector('.calendario')
        n = await pg.locator('.cal-ev').count()
        await pg.click('#cal-nav [data-mes="1"]'); await pg.wait_for_timeout(200); n2 = await pg.locator('.cal-ev').count()
        ok(n + n2 >= 3, f'Vista calendario con los bolos de este mes y el siguiente ({n}+{n2})')
        await pg.click('#cal-nav [data-mes="-1"]')
        await pg.screenshot(path='v24_01_calendario.png')
        await pg.click('#cal-nav [data-mes="1"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('.calendario').count() == 1, 'Calendario: cambiar de mes')
        await pg.click('#f-vista [data-v="lista"]'); await pg.wait_for_selector('.tarjeta')
        # Ficha: tiempo, documentos, advance, liquidación
        await pg.goto(APP + '#/evento/e1?tab=hoja'); await pg.wait_for_selector('.ficha-cab'); await pg.wait_for_selector('#finanzas table', timeout=5000)
        await pg.wait_for_timeout(400)
        ok('Open-Meteo' in await pg.inner_text('#tiempo'), 'Previsión del tiempo para el día del bolo')
        ok('Contrato firmado (PDF)' in await pg.inner_text('#vista'), 'Documentos enlazados en la hoja')
        t = (await pg.inner_text('#finanzas')).replace('.', '')
        # 1500 + 380*15*30% (1710) + 640 = 3850 ; gastos 285 ; resultado 3565
        ok('3850' in t and '3565' in t, 'Liquidación: caché + taquilla (380 × 15 € × 30 %) + merch − gastos = 3.565 €')
        await pg.screenshot(path='v24_02_ficha.png', full_page=True)
        # Marcar una tarea de preproducción (pestaña antes de la hoja de ruta)
        ok(await pg.locator('.pestanas [data-tab]').first.get_attribute('data-tab') == 'pre', 'Pestaña Preproducción antes de Hoja de ruta')
        await pg.click('#t-pre'); await pg.wait_for_selector('#preproduccion .pre-lista')
        ok(await pg.locator('#panel-hoja').is_hidden(), 'Al abrir Preproducción se oculta la hoja')
        await pg.locator('#preproduccion input[data-i="5"][data-c="hecho"]').check(); await pg.wait_for_timeout(400)
        db = await pg.evaluate("Object.fromEntries(window.__db)")
        ok(db['oficinas/o_mt/grupos/g_acoples/eventos/e1']['avance'] == {'hechos': 8, 'total': 11}, 'Marcar tarea de advance actualiza el resumen (8/11)')
        # Editar la hoja conserva el advance
        await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#f-ev')
        ok(await pg.locator('[name="fz.entradas"]').count() == 1 and await pg.locator('.lista[data-lista="documentos"]').count() == 1, 'Formulario: campos de taquilla/merch y documentos')
        await pg.click('#f-ev [type=submit]'); await pg.wait_for_selector('.ficha-cab'); await pg.wait_for_timeout(300)
        db = await pg.evaluate("Object.fromEntries(window.__db)")
        ok(db['oficinas/o_mt/grupos/g_acoples/eventos/e1'].get('avance', {}).get('hechos') == 8, 'Guardar la hoja no borra el advance')
        # Crear checklist desde plantilla en otra hoja
        await pg.goto(APP + '#/evento/e2?tab=pre'); await pg.wait_for_selector('#pre-plantilla'); await pg.click('#pre-plantilla'); await pg.wait_for_selector('#preproduccion .pre-lista')
        ok(await pg.locator('#preproduccion .pre-lista li').count() == 29 and await pg.locator('#preproduccion .pre-fase').count() == 6, 'Checklist de preproducción desde plantilla (29 tareas en 6 fases)')
        await pg.locator('#preproduccion input[data-i="0"][data-c="fecha"]').fill('2020-01-01'); await pg.locator('#preproduccion input[data-i="0"][data-c="fecha"]').dispatch_event('change'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#preproduccion li.vencida').count() == 1, 'Fecha límite pasada se marca en rojo')
        await pg.locator('#preproduccion input[data-i="0"][data-c="responsable"]').fill('Guille'); await pg.locator('#preproduccion input[data-i="0"][data-c="responsable"]').dispatch_event('change'); await pg.wait_for_timeout(900)
        db = await pg.evaluate("Object.fromEntries(window.__db)")
        it0 = db['oficinas/o_mt/grupos/g_acoples/eventos/e2/privado/produccion']['items'][0]
        ok(it0['responsable'] == 'Guille' and it0['fecha'] == '2020-01-01' and it0['fase'] == 'contratacion', 'Responsable, fecha y fase se guardan')
        # Resumen económico
        await pg.goto(APP + '#/finanzas'); await pg.wait_for_selector('#r-calcular')
        await pg.fill('#r-desde', '2020-01-01'); await pg.fill('#r-hasta', '2035-12-31'); await pg.click('#r-calcular'); await pg.wait_for_selector('.tabla.resumen')
        t = (await pg.inner_text('#r-res')).replace('.', '')
        ok('3565' in t and '1950' in t, 'Resumen económico: suma por bolo y banda (Los Acoples 3.565 €, Patio 1.950 €)')
        await pg.screenshot(path='v24_03_resumen.png', full_page=True)
        # Tour book
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#b-tourbook'); await pg.click('#b-tourbook'); await pg.wait_for_selector('.cerrar-print')
        ok(await pg.locator('#print .p-hoja').count() >= 2 and 'Tour book' in await pg.inner_text('#print'), 'Tour book con portada y una hoja por fecha')
        await pg.click('.cerrar-print'); print('· tour book cerrado')
        # Novedades: otra persona cambia e1 → Luis ve "Actualizada"
        await pg.click('#demo-cambiar'); print('· cambiar'); await pg.wait_for_selector('.personas'); print('· personas'); await pg.click('[data-p="luis@banda.demo"]'); await pg.wait_for_selector('.nav'); print('· luis')
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('.ficha-cab')  # Luis la ve (queda marcada)
        ok(await pg.locator('#preproduccion').count() == 0 and await pg.locator('.pestanas').count() == 0 and await pg.locator('#finanzas').count() == 0, 'La banda no ve advance ni finanzas')
        await pg.wait_for_timeout(1200)
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas'); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#f-ev'); await pg.fill('[name=notas]', 'Cambio de última hora: puertas a las 21:00.')
        await pg.click('#f-ev [type=submit]'); await pg.wait_for_selector('.ficha-cab')
        await pg.goto(APP + '#/eventos'); await pg.wait_for_selector('.tarjeta')  # si no, Luis entraría directo en la hoja (y ya la habría visto)
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas'); await pg.click('[data-p="luis@banda.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/eventos'); await pg.wait_for_selector('.tarjeta'); await pg.wait_for_timeout(600)
        ok('ACTUALIZADA' in (await pg.inner_text('#vista')).upper(), 'Novedades: la hoja cambiada aparece como «Actualizada»')
        await pg.screenshot(path='v24_04_novedad.png')
        # Sin conexión
        await ctx.set_offline(True); await pg.wait_for_timeout(500)
        ok(await pg.locator('#sin-conexion').count() == 1, 'Aviso de «Sin conexión»')
        await ctx.set_offline(False); await pg.wait_for_timeout(500)
        ok(await pg.locator('#sin-conexion').count() == 0, 'El aviso desaparece al volver la conexión')
        # Copia de seguridad (responsable)
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas'); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#b-copia')
        ok(True, 'Botón de copia de seguridad para el responsable')
        # Escritorio
        ctx2 = await b.new_context(viewport={'width': 1366, 'height': 860}); await ctx2.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        p2 = await ctx2.new_page(); p2.on('pageerror', lambda e: errores.append('JS desk: ' + str(e)))
        await p2.goto(APP); await p2.wait_for_selector('.personas'); await p2.click('[data-p="admin@demo.stagepilot"]'); await p2.wait_for_selector('.tarjeta')
        await p2.click('#f-vista [data-v="cal"]'); await p2.wait_for_selector('.calendario'); await p2.screenshot(path='v24_05_cal_escritorio.png')
        ok(True, 'Calendario en escritorio')
        await b.close()
    print('\nERRORES:', errores if errores else 'ninguno')
asyncio.run(main())
