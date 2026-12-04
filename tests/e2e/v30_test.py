import asyncio, re, json
from playwright.async_api import async_playwright
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
DB = "Object.fromEntries(window.__db)"
OF = 'oficinas/o_mt'; GA = OF + '/grupos/g_acoples'
TEXTO = """Hola, os paso los datos del bolo:
Hotel: NH Ciudad de Oviedo
Check-in: 14:00
Prueba de sonido: 17:30 - 18:15
Puertas: 21:00
Persona de contacto: Elías 699 020 485
Aforo: 600"""

async def persona(pg, mail):
    await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{mail}"]'); await pg.wait_for_selector('.nav')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'JS: {e}'))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.tarjeta')

        # ---------- Autorrelleno ----------
        await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#autorrelleno')
        nh = await pg.locator('.lista[data-lista="horario"] .lrow').count()
        await pg.click('#autorrelleno summary'); await pg.fill('#ar-texto', TEXTO); await pg.click('#ar-analizar'); await pg.wait_for_selector('.ar-tabla')
        vals = await pg.eval_on_selector_all('[data-ar-campo]', 'els => els.map(e => e.value)')
        ok(vals[:3] == ['hotel.nombre', 'hotel.checkin', '@horario'] and vals[3] == '@horario', f'Detecta hotel, check-in y horario ({vals})')
        ok(vals[5] == 'venue.aforo' and vals[4] == '', 'Aforo por diccionario; etiqueta desconocida sin asignar')
        await pg.select_option('[data-ar-campo="4"]', 'venue.contacto'); await pg.wait_for_timeout(100)
        await pg.check('#ar-pisar'); await pg.click('#ar-aplicar'); await pg.wait_for_timeout(500)
        ok(await pg.input_value('[name="hotel.nombre"]') == 'NH Ciudad de Oviedo' and await pg.input_value('[name="hotel.checkin"]') == '14:00', 'Rellena hotel y check-in')
        ok(await pg.input_value('[name="venue.aforo"]') == '600' and 'Elías' in await pg.input_value('[name="venue.contacto"]'), 'Rellena aforo y el campo elegido a mano')
        ok(await pg.locator('.lista[data-lista="horario"] .lrow').count() == nh + 2, 'Añade 2 filas al horario')
        filas = await pg.eval_on_selector_all('.lista[data-lista="horario"] .lrow', 'rs => rs.map(r => [...r.querySelectorAll("[data-f]")].map(i => i.value).join("|"))')
        ok(any('17:30' in f and '18:15' in f for f in filas), 'Horario con inicio y fin (17:30–18:15)')
        db = await pg.evaluate(DB)
        ok(db.get(OF + '/ajustes/autorrelleno', {}).get('mapa', {}).get('persona de contacto') == 'venue.contacto', 'La oficina aprende la etiqueta corregida')
        await pg.click('#f-ev [type=submit]'); await pg.wait_for_selector('.ficha-cab')
        await pg.goto(APP + '#/evento/nuevo'); await pg.wait_for_selector('#autorrelleno')
        await pg.click('#autorrelleno summary'); await pg.fill('#ar-texto', 'Persona de contacto: Pepe 600 000 000'); await pg.click('#ar-analizar'); await pg.wait_for_selector('.ar-tabla')
        ok(await pg.input_value('[data-ar-campo="0"]') == 'venue.contacto' and 'aprendido' in await pg.inner_text('.ar-tabla'), 'La próxima vez la asigna sola («aprendido»)')
        await pg.screenshot(path='v30_01_autorrelleno.png', full_page=False)

        # ---------- Riders ----------
        await pg.goto(APP + '#/riders'); await pg.wait_for_selector('.lista-riders')
        ok('Rider técnico Los Acoples 2026' in await pg.inner_text('#vista'), 'Repositorio de riders por banda')
        await pg.goto(APP + '#/rider/g_acoples/r1'); await pg.wait_for_selector('.tabla.canales')
        ok(await pg.locator('.tabla.canales tbody tr').count() == 8 and await pg.locator('svg.plot .pl-item').count() == 6, 'Rider: 8 canales y stage plot con 6 elementos')
        await pg.screenshot(path='v30_02_rider.png', full_page=True)
        await pg.click('a[href="#/rider/g_acoples/r1/editar"]'); await pg.wait_for_selector('#f-rider')
        await pg.click('#r-add-canal'); await pg.locator('#r-canales tr').last.locator('[data-c="instrumento"]').fill('Teclado L'); await pg.locator('#r-canales tr').last.locator('[data-c="micro"]').fill('DI')
        await pg.click('#r-pegar-canales'); await pg.fill('#r-pegar-txt', '10\tTeclado R\tDI\tCentro\t—\t\n11;Click;—;Rack;—;Solo IEM'); await pg.click('#r-pegar-ok')
        ok(await pg.locator('#r-canales tr').count() == 11, 'Añadir canal a mano y pegar desde Excel')
        await pg.click('#r-plot-abrir'); await pg.wait_for_selector('.sp-editor svg.plot')
        await pg.fill('#sp-buscar', 'teclado'); await pg.click('.sp-elem[data-add="teclado"]'); await pg.wait_for_selector('[data-p="label"]')
        await pg.fill('[data-p="label"]', 'Teclado – Pep'); await pg.press('[data-p="label"]', 'Tab')
        for _ in range(3): await pg.click('[data-acc="rot+"]')
        it = pg.locator('.sp-editor .pl-item.sel'); bb = await it.bounding_box()
        await pg.mouse.move(bb['x'] + bb['width'] / 2, bb['y'] + bb['height'] / 2); await pg.mouse.down(); await pg.mouse.move(bb['x'] + 150, bb['y'] + 40, steps=8); await pg.mouse.up()
        await pg.click('#sp-listo'); await pg.wait_for_selector('.sp-editor', state='detached')
        await pg.select_option('#r-adj-tipo', 'luces'); await pg.set_input_files('#r-adj', '/tmp/plano_luces.png')
        ok('Plano de iluminación' in await pg.inner_text('#r-adj-lista'), 'Adjuntar el plano de iluminación (imagen)')
        await pg.click('[data-add-sec="luces"]'); await pg.locator('[data-fam-secs="luces"] .r-seccion').last.locator('textarea').fill('Hazer de base agua, nunca humo de glicol.')
        await pg.set_input_files('#r-pdf', '/tmp/prueba_rider.pdf')
        await pg.screenshot(path='v30_03_editor.png', full_page=True)
        await pg.click('#f-rider [type=submit]'); await pg.wait_for_selector('.rider-cuerpo')
        db = await pg.evaluate(DB); r = db[GA + '/riders/r1']
        tk = [i for i in r['plot']['items'] if i['tipo'] == 'teclado']
        ok(len(r['canales']) == 11 and len(r['plot']['items']) == 7, 'Guarda canales y stage plot')
        ok(tk and tk[0]['label'] == 'Teclado – Pep' and tk[0]['r'] == 45 and tk[0]['x'] != 5, 'Elemento con nombre, girado y arrastrado')
        ok(r.get('pdf', {}).get('partes') == 1 and (GA + '/riders/r1/pdf/p0') in db, 'PDF adjunto guardado en trozos')
        ok(any(s['texto'].startswith('Hazer') for s in r['secciones']), 'Sección nueva personalizada')
        ok(await pg.locator('[data-acc="pdf"]').count() == 1, 'Botón para abrir el PDF original')
        adj = r.get('adjuntos', [])
        ok(len(adj) == 1 and adj[0]['tipo'] == 'luces' and adj[0]['mime'] == 'image/png' and f"{GA}/riders/r1/adjuntos/{adj[0]['id']}-0" in db, 'Plano de iluminación guardado en trozos')
        await pg.wait_for_selector('.adj-img'); ok(True, 'El plano de iluminación se ve dentro del rider')
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('.cerrar-print')
        ok(await pg.locator('#print .p-rider svg.plot').count() == 1, 'Vista de impresión del rider con stage plot'); await pg.click('.cerrar-print')
        # vincular a la hoja
        await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#f-rider option[value="r1"]', state='attached')
        await pg.select_option('#f-rider', 'r1'); await pg.click('#f-ev [type=submit]'); await pg.goto(APP + '#/evento/e1?tab=hoja'); await pg.wait_for_selector('#rider-hoja')
        ok(True, 'Rider vinculado a la hoja de ruta')
        # nuevo rider desde la ficha de la banda
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#riders-banda .lista-riders')
        ok(await pg.locator('#riders-banda a[href="#/rider/g_acoples/nuevo"]').count() == 1, 'La ficha de la banda lista sus riders y permite crear')
        await pg.click('#riders-banda a[href="#/rider/g_acoples/nuevo"]'); await pg.wait_for_selector('#f-rider')
        await pg.fill('#r-nombre', 'Rider nuevo de prueba'); await pg.click('#f-rider [type=submit]'); await pg.wait_for_selector('.rider-cuerpo')
        db = await pg.evaluate(DB); ok(any(v.get('nombre') == 'Rider nuevo de prueba' for k, v in db.items() if '/riders/' in k), 'Crear un rider nuevo desde cero')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('.permisos-persona')

        # ---------- Permisos por persona ----------
        await pg.wait_for_selector('.permisos-persona')
        await pg.check('[data-perm="hojas"][data-email="luis@banda.demo"]'); await pg.wait_for_timeout(400)
        await pg.uncheck('[data-perm="economia"][data-email="luis@banda.demo"]'); await pg.wait_for_timeout(400)
        db = await pg.evaluate(DB); pm = db[GA + '/lectores/luis@banda.demo'].get('permisos', {})
        ok(pm.get('hojas') is True and pm.get('economia') is False and pm.get('riders') is False, f'Permisos individuales guardados ({pm})')
        await pg.screenshot(path='v30_04_permisos.png', full_page=True)
        await pg.select_option('[data-rol="ana@banda.demo"]', 'lector'); await pg.wait_for_timeout(500)
        db = await pg.evaluate(DB); ok(db[GA + '/lectores/ana@banda.demo'].get('permisos', {}).get('hojas') is False, 'Cambiar el rol aplica sus permisos por defecto')
        # Oficina: buzones
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#autorrelleno-of')
        await pg.fill('#ar-correos', 'booking@mt.demo\nproduccion@mt.demo'); await pg.click('#ar-guardar'); await pg.wait_for_timeout(400)
        db = await pg.evaluate(DB); ok(db[OF + '/ajustes/autorrelleno'].get('correos') == ['booking@mt.demo', 'produccion@mt.demo'], 'Buzones de la oficina guardados')
        await pg.goto(APP + '#/gmail'); await pg.wait_for_selector('#g-cuenta option[value="booking@mt.demo"]', state='attached'); ok(True, 'Gmail ofrece los buzones de la oficina')
        await pg.click('[data-q="Vuelos"]'); await pg.wait_for_selector('.correos button'); await pg.click('.correos button >> nth=1'); await pg.wait_for_selector('#g-auto')
        await pg.click('#g-auto'); await pg.wait_for_selector('.ar-tabla', timeout=8000)
        ok('Hotel' in await pg.inner_text('.ar-tabla'), 'Un correo de Gmail abre la hoja con el autorrelleno ya analizado')

        # ---------- Luis (lector con permiso de hojas, sin riders ni economía) ----------
        await persona(pg, 'luis@banda.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('.ficha-cab')
        ok(await pg.locator('a[href="#/evento/nuevo?grupo=g_acoples"]').count() == 1 and await pg.locator('a[href="#/grupo/g_acoples/editar"]').count() == 0, 'Luis puede crear hojas pero no editar la ficha')
        ok('crear y editar hojas' in (await pg.inner_text('.mis-permisos')).lower(), 'Luis ve sus permisos')
        await pg.goto(APP + '#/rider/g_acoples/r1'); await pg.wait_for_selector('.rider-cuerpo')
        ok(await pg.locator('a[href="#/rider/g_acoples/r1/editar"]').count() == 0, 'Luis ve el rider pero no lo edita')
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('.ficha-cab')
        ok(await pg.locator('a[href="#/evento/e1/editar"]').count() == 1 and await pg.locator('.pestanas').count() == 0, 'Luis edita la hoja, sin pestaña de preproducción')
        ok(await pg.locator('#economia').is_hidden(), 'Luis no ve la economía compartida')
        await b.close()
    print('\nERRORES:', errores or 'ninguno')
asyncio.run(main())
