# v3.22: formulario del promotor (plantilla, enlace por Gmail, respuesta, revisión y copia) y pestaña Preproducción
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
BASE = 'http://127.0.0.1:8766/'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        async def entrar(quien):
            await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{quien}"]'); await pg.wait_for_selector('.nav')
        async def cambiar():
            await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')

        # --- Responsable: navegación ---
        await entrar('resp@mt.demo')
        try: await pg.wait_for_function("(() => { const l = document.querySelector('.nav a[data-nav=\"lugares\"]'); return !l || !l.offsetParent; })()", timeout=5000)
        except Exception: pass  # la barra se ajusta un instante después de aparecer
        ok(await pg.locator('.nav a[data-nav="pre"]').is_visible() and not await pg.locator('.nav a[data-nav="lugares"]').is_visible(), 'Responsable: «Preproducción» en la barra en lugar de «Lugares»')
        await pg.goto(APP + '#/mas'); await pg.wait_for_selector('.menu-lista')
        ok(await pg.locator('.menu-lista a[href="#/lugares"]').count() == 1 and await pg.locator('.menu-lista a[href="#/formulario-promotor"]').count() == 1, 'Lugares y Formulario del promotor en Más')
        # --- Plantilla ---
        await pg.goto(APP + '#/formulario-promotor'); await pg.wait_for_selector('#f-plantilla')
        txt = await pg.inner_text('#f-plantilla')
        ok(not re.search(r'cach[ée]|precio|€|comisi', txt, re.I), 'La plantilla no ofrece nada de dinero')
        await pg.click('#f-plantilla label:has(input[name="c:hotel.nombre"][value="no"])')
        await pg.click('#f-plantilla label:has(input[name="c:venue.wifi"][value="ver"])')
        await pg.fill('[name=preguntas]', '¿Quién recibe a la banda?')
        await pg.fill('[name=remitente]', 'oficina@mt.demo')
        await pg.click('#f-plantilla [type=submit]'); await pg.wait_for_timeout(400)
        db = await pg.evaluate("Object.fromEntries(window.__db)")
        pl = db.get('oficinas/o_mt/ajustes/formulario', {})
        ok(pl.get('campos', {}).get('hotel.nombre') == 'no' and pl.get('preguntas') == ['¿Quién recibe a la banda?'], 'Plantilla guardada para toda la oficina')
        # --- Pestaña Preproducción ---
        await pg.click('.nav a[data-nav="pre"]'); await pg.wait_for_selector('.pp-lista, .preprod .vacio')
        ok(await pg.locator('.pp-item').count() >= 1 and 'Formulario sin enviar' in await pg.inner_text('.preprod'), 'Preproducción: fechas próximas con su estado')
        await pg.screenshot(path='v53_01_preproduccion.png')
        # --- Enviar por Gmail desde la fecha ---
        await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js');
          await F.updateDoc(F.doc({}, 'oficinas', 'o_mt', 'grupos', 'g_acoples', 'eventos', 'e1'), { horario: [{ hora: '12:00', actividad: 'Salida de la banda desde Palencia' }, { hora: '17:00', actividad: 'Carga' }, { hora: '21:00', actividad: 'Concierto' }] }); }""")
        await pg.goto(APP + '#/evento/e1?tab=pre'); await pg.wait_for_selector('#pf-para')
        ok(not await pg.is_checked('[data-fila="12:00|Salida de la banda desde Palencia"]') and await pg.is_checked('[data-fila="17:00|Carga"]'), 'Horario: la salida de la banda viene quitada de serie; lo demás marcado')
        import datetime
        en10 = (datetime.date.today() + datetime.timedelta(days=10)).isoformat()
        await pg.fill('#pf-caduca', en10)
        await pg.fill('#pf-para', 'promo@sala.demo')
        await pg.click('#pf-crear'); await pg.wait_for_selector('.modal #mc-texto')
        ok('formulario.html#' in await pg.input_value('.modal #mc-texto'), 'Antes de enviar se ve el correo, con el enlace')
        ok('Desde: oficina@mt.demo' in await pg.inner_text('.modal'), 'Se envía desde el Gmail de la oficina (no el personal)')
        await pg.fill('.modal #mc-asunto', (await pg.input_value('.modal #mc-asunto')) + ' (prueba)')
        await pg.click('.modal .btn.primary'); await pg.wait_for_selector('#pf-url', timeout=5000)
        enviados = await pg.evaluate('window.__correosDemo || []')
        ok(len(enviados) == 1 and enviados[0]['para'] == 'promo@sala.demo' and 'formulario.html#' in enviados[0]['texto'], 'Se envía por Gmail con el enlace')
        ok(enviados and enviados[0]['asunto'].endswith('(prueba)'), 'El correo se puede cambiar antes de enviarlo')
        url = await pg.input_value('#pf-url')
        db = await pg.evaluate("Object.fromEntries(window.__db)")
        fid = url.split('#')[1]; f = db.get('formularios/' + fid, {})
        ok(f.get('gmail', {}).get('threadId', '').startswith('hilo-demo'), 'Se guarda el hilo de Gmail')
        import time
        ok(abs(f.get('caduca', {}).get('seconds', 0) - time.mktime(time.strptime(en10 + ' 23:59', '%Y-%m-%d %H:%M'))) < 7200, 'Caduca el día elegido')
        hv = next((c['valor'] for c in f.get('campos', []) if c['k'] == 'horario'), [])
        ok(len(hv) == 2 and not any('Salida' in x.get('actividad', '') for x in hv), 'El enlace solo lleva las horas elegidas')
        claves = [c['k'] for c in f.get('campos', [])]
        ok('hotel.nombre' not in claves and not any(re.search(r'fz|cache|precio|buyout|comision', k) for k in claves), 'El enlace no lleva lo quitado ni nada de dinero')
        await pg.screenshot(path='v53_02_enviado.png', clip=await pg.locator('#pre-form').bounding_box())
        # Cambiar la plantilla actualiza los enlaces abiertos
        await pg.goto(APP + '#/formulario-promotor'); await pg.wait_for_selector('#f-plantilla')
        await pg.click('#f-plantilla [data-grupo="Seguridad"][data-m="no"]')
        await pg.click('#f-plantilla [type=submit]'); await pg.wait_for_timeout(700)
        db = await pg.evaluate("Object.fromEntries(window.__db)")
        ok(not any(c['k'].startswith('emergencias.') for c in db['formularios/' + fid]['campos']), 'Al guardar la plantilla, el enlace ya enviado se actualiza («Todo: No» en un bloque)')

        # --- Promotor (sin sesión) ---
        await cambiar()
        pm = await ctx.new_page(); pm.on('pageerror', lambda e: fallos.append('promotor: ' + str(e)))
        await pm.set_viewport_size({'width': 390, 'height': 844})
        await pm.goto(BASE + 'formulario.html#' + fid); await pm.wait_for_selector('#pm-form')
        t = await pm.inner_text('#pm')
        etiquetas = await pm.eval_on_selector_all('.pm-form .campo > span, .pm-ver > span', 'ss => ss.map(s => s.innerText.trim())')
        ok('Los Acoples' in t and 'Hotel' not in etiquetas and 'Dirección del hotel' in etiquetas, 'El promotor ve su formulario sin lo que no se le deja ver')
        ok(await pm.locator('[data-k="venue.wifi"]').count() == 0 and 'Wifi' in t, '«Solo ver»: lo ve pero no lo edita')
        await pm.fill('[data-k="venue.parking"]', 'Parking trasero, 2 plazas para furgoneta')
        await pm.fill('[data-k="venue.corriente"]', 'Trifásica 32 A')
        await pm.locator('.pm-lista[data-k="contactos"] .pm-fila').last.locator('[data-col=nombre]').fill('Marta')
        await pm.locator('.pm-lista[data-k="contactos"] .pm-fila').last.locator('[data-col=telefono]').fill('600 111 222')
        await pm.click('.pm-pre[data-pre="0"] label:has-text("Sí")')
        await pm.fill('[data-preg="0"]', 'Lo recibe Marta en la puerta de carga')
        ok(await pm.locator('.pm-lista[data-k="horario"] .pm-fila').count() == 2 and 'Salida de la banda' not in await pm.inner_text('#pm'), 'El promotor no ve la salida de la banda')
        await pm.locator('.pm-lista[data-k="horario"] .pm-fila').first.locator('[data-col=hora]').fill('17:30')
        await pm.fill('#pm-nombre', 'Marta Promo')
        await pm.screenshot(path='v53_03_promotor.png', full_page=True)
        ok(await pm.evaluate('document.documentElement.scrollWidth') <= 392, 'Formulario del promotor sin desbordar en el móvil')
        await pm.click('.pm-enviar [type=submit]'); await pm.wait_for_selector('.pm-gracias')
        ok(True, 'El promotor envía sus datos')
        # No puede tocar otra cosa (reglas)
        r = await pm.evaluate(f"""async () => {{ const F = await import('./js/demo/firebase-firestore.js');
          try {{ await F.updateDoc(F.doc({{}}, 'formularios', '{fid}'), {{ oficinaId: 'otra' }}); return 'ok'; }} catch (e) {{ return e.code; }} }}""")
        ok(r == 'permission-denied', 'Reglas: el promotor solo puede escribir su respuesta')
        r = await pm.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js');
          try { await F.getDoc(F.doc({}, 'oficinas', 'o_mt', 'grupos', 'g_acoples', 'eventos', 'e1')); return 'leido'; } catch (e) { return e.code; } }""")
        ok(r == 'permission-denied', 'Reglas: el promotor no puede leer la hoja de ruta')
        await pm.close()

        # --- Oficina revisa y aplica ---
        await entrar('resp@mt.demo')
        await pg.wait_for_timeout(300)
        ok((await pg.locator('.nav a[data-nav="pre"] .contador').count()) == 1, 'Aviso en la barra: un promotor ha contestado')
        await pg.goto(APP + '#/evento/e1?tab=pre'); await pg.wait_for_selector('.pf-resp')
        ok(await pg.locator('.pf-cambio').count() >= 3, 'Se ve lo que propone frente a lo que hay')
        await pg.screenshot(path='v53_04_revision.png', clip=await pg.locator('#pre-form').bounding_box())
        await pg.click('#pf-aplicar'); await pg.wait_for_timeout(700)
        db = await pg.evaluate("Object.fromEntries(window.__db)")
        ev = db['oficinas/o_mt/grupos/g_acoples/eventos/e1']
        ok(ev['venue']['parking'].startswith('Parking trasero') and ev['venue']['corriente'] == 'Trifásica 32 A' and ev['venue'].get('nombre'), 'Se aplica a la hoja sin borrar lo demás del recinto')
        ok(any(c.get('nombre') == 'Marta' for c in ev.get('contactos', [])), 'Contactos aplicados')
        hs = [x.get('hora') + ' ' + x.get('actividad', '') for x in ev.get('horario', [])]
        ok('12:00 Salida de la banda desde Palencia' in hs and any(h.startswith('17:30') for h in hs) and hs == sorted(hs), f'Horario aplicado sin perder lo que no vio y ordenado ({hs})')
        prod = db.get('oficinas/o_mt/grupos/g_acoples/eventos/e1/privado/produccion', {})
        its = {i['texto']: i for i in prod.get('items', [])}
        ok(its.get('Rider aceptado por la sala / proveedor', {}).get('hecho') and '¿Quién recibe a la banda?' in its, 'Se marca en la preproducción con sus respuestas')
        ok(db['formularios/' + fid]['estado'] == 'revisado', 'Queda como revisado')
        # Copia al promotor en el mismo hilo
        await pg.click('#pf-copia'); await pg.wait_for_selector('.modal #mc-texto'); await pg.click('.modal .btn.primary'); await pg.wait_for_timeout(500)
        enviados = await pg.evaluate('window.__correosDemo || []')
        ok(enviados and enviados[-1]['threadId'].startswith('hilo-demo') and 'Trifásica 32 A' in enviados[-1]['texto'], 'Copia de lo rellenado en el mismo hilo de Gmail')
        # Ya revisado: el enlace no admite cambios
        pm = await ctx.new_page(); await pm.goto(BASE + 'formulario.html#' + fid); await pm.wait_for_selector('.pm-aviso, .pm-cerrado')
        ok(await pm.locator('.pm-enviar').count() == 0, 'Tras revisarlo, el promotor ya no puede cambiarlo')
        await pm.close()

        # --- Consulta y bandas: Lugares, sin Preproducción ---
        for quien in ['consulta@mt.demo', 'ana@banda.demo']:
            await cambiar(); await entrar(quien)
            ok(not await pg.locator('.nav a[data-nav="pre"]').is_visible() and await pg.locator('.nav a[data-nav="lugares"]').is_visible(), f'{quien}: ve Lugares y no Preproducción')
            await pg.goto(APP + '#/preproduccion'); await pg.wait_for_timeout(300)
            ok('/preproduccion' not in pg.url, f'{quien}: no entra en Preproducción')
        ok(not fallos, f'Sin errores {fallos[:3]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
