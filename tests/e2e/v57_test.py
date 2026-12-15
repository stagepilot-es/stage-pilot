# v3.27: tour party de la banda (elegir quién va, PDF con campos a elegir, enviar por correo) y en la hoja de ruta
import asyncio, re, base64, subprocess
from playwright.async_api import async_playwright
from entorno import CHROME, SIN_COMPARTIR
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True); await ctx.add_init_script(SIN_COMPARTIR)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        async def entrar(quien):
            await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{quien}"]'); await pg.wait_for_selector('.nav')
        async def cambiar():
            await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')

        await entrar('resp@mt.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#tour-party')
        ok(await pg.locator('#tour-party .tp-lista li').count() == 4, 'Sin elegir: la tour party es toda la banda')
        # Elegir quién va y añadir un chófer
        await pg.click('#tp-editar'); await pg.wait_for_selector('#tp-editor .tp-checks')
        await pg.uncheck('[data-tpid="mguille1"]')
        await pg.click('#tp-mas')
        fila = pg.locator('.tp-extra').last
        await fila.locator('[data-k=nombre]').fill('Paco Ruedas'); await fila.locator('[data-k=funcion]').fill('Chófer')
        await fila.locator('[data-k=telefono]').fill('600 999 000'); await fila.locator('[data-k=email]').fill('paco@ruedas.demo')
        await pg.screenshot(path='v57_01_editor.png')
        await pg.click('#tp-guardar'); await pg.wait_for_timeout(700)
        db = await pg.evaluate('Object.fromEntries(window.__db)')
        tp = db['oficinas/o_mt/grupos/g_acoples'].get('tourParty', {})
        ok(tp.get('ids') == ['mana0001', 'mluis001', 'mrober01'] and tp['extra'][0]['nombre'] == 'Paco Ruedas', 'Tour party guardada: 3 de la banda + chófer')
        await pg.wait_for_selector('#tour-party .tp-lista')
        txt = await pg.inner_text('#tour-party')
        ok('Paco Ruedas' in txt and 'Guille' not in txt.split('Qué datos')[0], 'La ficha muestra la tour party elegida')
        # Opciones del PDF: DNI visible para la oficina
        ok(await pg.locator('#tp-op [data-tpc="dni"]').count() == 1, 'La oficina puede añadir el DNI al PDF')
        await pg.check('#tp-op [data-tpc="contacto"]'); await pg.uncheck('#tp-op [data-tpc="dieta"]')
        # Descargar PDF
        async with pg.expect_download() as d:
            await pg.click('#tp-pdf')
        dl = await d.value; await dl.save_as('v57_tourparty.pdf')
        t = subprocess.run(['pdftotext', '-layout', 'v57_tourparty.pdf', '-'], capture_output=True, text=True).stdout
        ok('Tour party · Los Acoples' in t and 'Paco Ruedas' in t and '600 999 000' in t, 'PDF con título, personas y teléfonos')
        ok('Dieta' not in t and 'Vegetariana' not in t, 'Sin la dieta porque no se marcó')
        subprocess.run(['pdftoppm', '-r', '45', '-f', '1', '-l', '1', '-png', 'v57_tourparty.pdf', 'v57_02_pdf'])
        # Enviar por correo con el PDF adjunto
        await pg.click('#tp-correo'); await pg.wait_for_selector('.modal #mc-para')
        para = await pg.input_value('#mc-para')
        ok('paco@ruedas.demo' in para, 'Destinatarios: los correos de la tour party')
        ok(re.search(r'Tour party - Los Acoples - \d{2}-\d{2}-\d{4}\.pdf', await pg.inner_text('.modal')) is not None, 'El correo muestra el PDF adjunto (nombre nuevo, v3.48)')
        await pg.fill('#mc-para', 'hotel@demo.es, promotor@demo.es')
        await pg.click('.modal .btn.primary'); await pg.wait_for_timeout(800)
        cs = await pg.evaluate('window.__correosDemo || []')
        ok(len(cs) == 1 and cs[0]['para'] == 'hotel@demo.es, promotor@demo.es' and cs[0]['adjuntos'][0]['tipo'] == 'application/pdf' and cs[0]['adjuntos'][0]['bytes'] > 800, 'Enviado a varios con el PDF adjunto')

        # ---------- Hoja de ruta ----------
        await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#fs-party')
        await pg.click('#b-party'); await pg.wait_for_timeout(300)
        if await pg.locator('.modal').count(): await pg.click('.modal .btn.primary'); await pg.wait_for_timeout(300)
        filas = pg.locator('.lista[data-lista="party"] .lrow')
        ok(await filas.count() == 4, 'Hoja: se carga la tour party de la banda (4)')
        # Quitar a Luis y añadir a Guille desde la banda
        await filas.nth(1).locator('button').last.click(); await pg.wait_for_timeout(200)
        await pg.focus('#sel-party')
        opciones = await pg.locator('#sel-party option').all_inner_texts()
        ok(any('Guille' in o for o in opciones) and not any(o.startswith('Ana') for o in opciones), 'El desplegable ofrece solo a quien no está')
        val = await pg.evaluate("[...document.querySelectorAll('#sel-party option')].find(o => o.textContent.startsWith('Guille')).value")
        await pg.select_option('#sel-party', val); await pg.wait_for_timeout(200)
        nombres = await pg.evaluate("""[...document.querySelectorAll('.lista[data-lista="party"] .lrow [data-f="nombre"]')].map(i => i.value)""")
        ok('Guille' in nombres and 'Luis' not in nombres, 'Hoja: se quita y se añade gente solo para esta fecha')
        await pg.locator('#fs-party').screenshot(path='v57_03_hoja_editor.png')
        await pg.click('#f-ev [type=submit]'); await pg.wait_for_selector('.ficha-cab'); await pg.wait_for_timeout(300)
        db = await pg.evaluate('Object.fromEntries(window.__db)')
        ev = next((v for k, v in db.items() if k.endswith('/eventos/e1')), {})
        ok([x['nombre'] for x in ev.get('party', [])] == ['Ana', 'Rober', 'Paco Ruedas', 'Guille'], 'Hoja guardada con su propia tour party')
        tp2 = db['oficinas/o_mt/grupos/g_acoples'].get('tourParty', {})
        ok(tp2.get('ids') == ['mana0001', 'mluis001', 'mrober01'], 'La tour party de la banda no cambia')
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('#party-hoja')
        ok('Paco Ruedas' in await pg.inner_text('#party-hoja'), 'La hoja muestra su tour party')
        async with pg.expect_download() as d:
            await pg.click('#party-pdf')
        dl = await d.value; await dl.save_as('v57_hoja.pdf')
        t = subprocess.run(['pdftotext', 'v57_hoja.pdf', '-'], capture_output=True, text=True).stdout
        ok('Guille' in t and 'Luis' not in t, 'PDF de la tour party de esa fecha')

        # ---------- Lector: ve la tour party pero no la edita ni ve DNI ----------
        await cambiar(); await entrar('luis@banda.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#tour-party')
        ok(await pg.locator('#tp-editar').count() == 0, 'El lector no puede cambiar la tour party')
        ok(await pg.locator('#tp-op [data-tpc="dni"]').count() == 0, 'El lector no puede poner DNI en el PDF')
        # Móvil
        await pg.set_viewport_size({'width': 390, 'height': 844})
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#tour-party')
        await pg.locator('#tour-party').screenshot(path='v57_04_movil.png')
        ok(await pg.evaluate('document.documentElement.scrollWidth') <= 392, 'Móvil: sin desbordar')
        await pg.set_viewport_size({'width': 844, 'height': 390})
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#tour-party')
        ok(await pg.evaluate('document.documentElement.scrollWidth') <= 846, 'Móvil horizontal: sin desbordar')

        ok(not fallos, 'Sin errores de JavaScript' + (': ' + '; '.join(fallos[:3]) if fallos else ''))
        await b.close()
    print('ERRORES: ' + ('ninguno' if not errores else str(len(errores))))

asyncio.run(main())
