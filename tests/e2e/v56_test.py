# v3.27: invitaciones personales por correo (oficina y cada miembro de banda), ver como cada rol y colores de la oficina
import asyncio, re, json
from playwright.async_api import async_playwright
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        async def entrar(quien):
            await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{quien}"]'); await pg.wait_for_selector('.nav')
        async def como_usuario(email, nombre):
            await pg.evaluate(f"""() => {{ localStorage.setItem('sp.demo.db', JSON.stringify(Object.fromEntries(window.__db))); localStorage.setItem('sp.demo.user', JSON.stringify({{email:'{email}', displayName:'{nombre}'}})); }}""")
            await pg.goto(APP + '#/eventos'); await pg.reload(); await pg.wait_for_timeout(1200)
        async def guardar_db():
            await pg.evaluate("localStorage.setItem('sp.demo.db', JSON.stringify(Object.fromEntries(window.__db)))")

        # ---------- 1. Invitación a cada miembro de la banda ----------
        await entrar('resp@mt.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#inv-lista .inv-personas')
        filas = pg.locator('#inv-lista li')
        ok(await filas.count() == 4, 'Una fila de invitación por cada persona de la banda')
        rober = filas.nth(2)
        ok('Rober' in await rober.inner_text() and 'Sin invitar' in await rober.inner_text(), 'Rober aparece sin invitar')
        await rober.locator('[data-email]').fill('Rober@Banda.demo')
        await rober.locator('[data-rolinv]').select_option('editor')
        await rober.locator('[data-invitar]').click()
        await pg.wait_for_selector('.modal #mc-texto')
        txt = await pg.input_value('#mc-texto')
        ok('rober@banda.demo' in txt and 'Editor de banda' in txt and 'Los Acoples' in txt, 'El correo lleva su cuenta, su rol y la banda')
        ok('mismo correo' in txt, 'El correo avisa de que tiene que entrar con ese mismo correo')
        await pg.screenshot(path='v56_01_correo_invitacion.png')
        await pg.click('.modal .btn.primary'); await pg.wait_for_timeout(600)
        correos = await pg.evaluate('window.__correosDemo || []')
        ok(len(correos) == 1 and correos[0]['para'] == 'rober@banda.demo', 'Invitación enviada por Gmail a Rober')
        db = await pg.evaluate('Object.fromEntries(window.__db)')
        lec = db.get('oficinas/o_mt/grupos/g_acoples/lectores/rober@banda.demo', {})
        ok(lec.get('rol') == 'editor' and lec.get('miembroId') == 'mrober01' and lec.get('permisos', {}).get('hojas') is True, 'Acceso preparado con su rol, permisos y unido a su nombre')
        ok('bandasIdx/rober@banda.demo__o_mt__g_acoples' in db, 'Índice para que encuentre su banda al entrar')
        await pg.wait_for_selector('#inv-lista li:nth-child(3) .badge.aviso')
        ok('aún no ha entrado' in await pg.inner_text('#inv-lista li:nth-child(3)'), 'Estado: invitado, aún no ha entrado')
        await pg.screenshot(path='v56_02_invitaciones.png')
        # Seguridad: un lector de banda no puede invitar a nadie
        await guardar_db()

        # ---------- 2. Rober entra con su correo y ya tiene su rol ----------
        await como_usuario('rober@banda.demo', 'Rober')
        await pg.wait_for_selector('.nav')
        ok('Los Acoples' in await pg.inner_text('#vista'), 'Rober entra directamente a su banda')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('.pagina')
        ok('Editor de banda' in await pg.inner_text('.pagina'), 'Con el rol que le dio la oficina')
        await pg.wait_for_timeout(500)
        db = await pg.evaluate('Object.fromEntries(window.__db)')
        ok(db['oficinas/o_mt/grupos/g_acoples/lectores/rober@banda.demo'].get('entroEn') is not None, 'Queda anotado que ya ha entrado')
        r = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js');
            try { await F.setDoc(F.doc({}, 'oficinas', 'o_mt', 'grupos', 'g_acoples', 'lectores', 'otro@x.demo'), {email:'otro@x.demo', rol:'editor', updatedBy:'rober@banda.demo'}); return 'escrito'; } catch (e) { return e.code; } }""")
        ok(r == 'permission-denied', 'Un miembro de banda no puede invitar a otros')
        r = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js');
            try { await F.updateDoc(F.doc({}, 'oficinas', 'o_mt', 'grupos', 'g_acoples', 'lectores', 'rober@banda.demo'), {rol:'lector', entroEn:{seconds:5}}); return 'escrito'; } catch (e) { return e.code; } }""")
        ok(r == 'permission-denied', 'Nadie puede cambiarse sus propios permisos')

        # ---------- 3. Otra cuenta no entra ----------
        await como_usuario('rober.otro@gmail.demo', 'Rober otra cuenta')
        await pg.wait_for_selector('#f-sol, .acceso')
        ok(await pg.locator('.nav').count() == 0 and 'mismo correo' in await pg.inner_text('body'), 'Con otra cuenta no tiene acceso y se le explica')

        # ---------- 4. Invitación a la oficina ----------
        await como_usuario('resp@mt.demo', 'Marta (responsable)')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#f-staff')
        await pg.fill('#f-staff [name=email]', 'nuevo@mt.demo'); await pg.fill('#f-staff [name=nombre]', 'Nuevo Compañero')
        await pg.select_option('#f-staff [name=rol]', 'consulta')
        await pg.click('#f-staff [type=submit]'); await pg.wait_for_selector('.modal #mc-texto')
        txt = await pg.input_value('#mc-texto')
        ok('Consulta' in txt and 'nuevo@mt.demo' in txt and 'MT' in txt, 'Correo de invitación a la oficina con su rol')
        await pg.click('.modal .btn.primary'); await pg.wait_for_timeout(800)
        db = await pg.evaluate('Object.fromEntries(window.__db)')
        st = db.get('oficinas/o_mt/staff/nuevo@mt.demo', {})
        ok(st.get('rol') == 'consulta' and st.get('invitadoEn') is not None, 'Compañero añadido y marcado como invitado')
        await pg.wait_for_selector('#staff [data-invitar-staff="nuevo@mt.demo"]')
        ok('Reenviar' in await pg.inner_text('#staff [data-invitar-staff="nuevo@mt.demo"]'), 'Botón para reenviar la invitación')

        # ---------- 5. Colores de la oficina ----------
        await pg.wait_for_selector('#mc-colores')
        await pg.evaluate("document.querySelector('#mc-colores').open = true")
        async def poner(clave, valor):
            await pg.evaluate(f"""() => {{ const i = document.querySelector('[data-col="{clave}"]'); i.value = '{valor}'; i.dispatchEvent(new Event('input', {{bubbles:true}})); }}""")
        await poner('cab', '#f5f0e6')
        await poner('claro.fondo', '#fff4e0'); await poner('claro.tarjeta', '#ffffff'); await poner('claro.texto', '#eeeeee')
        avisos = await pg.inner_text('#mc-colores .mc-avisos')
        ok('se lee mal' in avisos, 'Avisa si el texto se lee mal')
        await poner('claro.texto', '#2a1a10')
        avisos = await pg.inner_text('#mc-colores .mc-avisos')
        ok('Modo claro: el texto' not in avisos, 'El aviso desaparece al corregirlo')
        await pg.locator('#mc-colores').screenshot(path='v56_03_colores.png')
        await pg.click('#b-guardar-marca'); await pg.wait_for_timeout(800)
        db = await pg.evaluate('Object.fromEntries(window.__db)')
        col = db['oficinas/o_mt'].get('marca', {}).get('colores', {})
        ok(col.get('cab') == '#f5f0e6' and col.get('claro', {}).get('fondo') == '#fff4e0' and col.get('claro', {}).get('texto') == '#2a1a10', 'Colores guardados en la oficina')
        await pg.goto(APP + '#/eventos'); await pg.wait_for_timeout(500)
        bg = await pg.evaluate("getComputedStyle(document.body).getPropertyValue('--bg').trim()")
        sob = await pg.evaluate("getComputedStyle(document.documentElement).getPropertyValue('--sobre-cab').trim()")
        ok(bg.lower() == '#fff4e0', 'El fondo de la app cambia al de la oficina')
        ok(sob == '#15171c', 'Cabecera clara: el texto pasa a oscuro para leerse')
        await pg.screenshot(path='v56_04_app_colores.png')
        await pg.evaluate("document.documentElement.dataset.tema = 'oscuro'")
        bg = await pg.evaluate("getComputedStyle(document.body).getPropertyValue('--bg').trim()")
        ok(bg.lower() != '#fff4e0', 'En modo oscuro se mantiene el fondo oscuro (no se tocó)')
        await pg.evaluate("document.documentElement.dataset.tema = 'claro'")

        # ---------- 6. Ver como cada rol (administrador) ----------
        await como_usuario('admin@demo.stagepilot', 'Guille (administrador)')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#perfiles-prueba #pp-crear')
        await pg.select_option('#pp-banda', 'g_acoples'); await pg.wait_for_selector('#pp-crear')
        await pg.click('#pp-crear'); await pg.wait_for_selector('#pp-lista [data-como]')
        ok(await pg.locator('#pp-lista [data-como]').count() == 5, 'Cinco perfiles de prueba, uno por rol')
        db = await pg.evaluate('Object.fromEntries(window.__db)')
        ok(any(k.endswith('prueba.lector@simulacion.invalid') for k in db), 'Perfiles con correos @simulacion.invalid')
        await pg.screenshot(path='v56_05_perfiles.png')
        # Ver como lector de banda
        lector = pg.locator('#pp-lista li', has_text='Lector')
        await lector.locator('[data-como]').click(); await pg.wait_for_selector('.como-barra'); await pg.wait_for_selector('.nav')
        ok('Lector de banda' in await pg.inner_text('.como-barra'), 'Barra «Viendo como Lector de banda»')
        ok(await pg.locator('.nav a[data-nav="pre"]').count() == 0 and await pg.locator('.nav a[data-nav="lugares"]').count() == 1, 'Como lector: navegación de banda')
        await pg.goto(APP + '#/mas'); await pg.wait_for_selector('.menu-lista')
        ok(await pg.locator('.menu-lista a[href="#/oficina"]').count() == 0 and await pg.locator('.menu-lista a[href="#/usuarios"]').count() == 0, 'Como lector no ve oficina ni usuarios')
        await pg.goto(APP + '#/grupos'); await pg.wait_for_timeout(1200)
        txt = await pg.inner_text('#vista')
        ok('Los Acoples' in txt, 'Como lector ve su banda')
        ok('La Banda del Patio' not in txt, 'Como lector solo ve su banda')
        await pg.screenshot(path='v56_06_como_lector.png')
        # Volver
        await pg.click('#como-salir'); await pg.wait_for_selector('.nav'); await pg.wait_for_timeout(500)
        ok(await pg.locator('.como-barra').count() == 0 and 'Admin' in await pg.inner_text('.cab'), 'Vuelve a administrador')
        # Ver como consulta
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#pp-banda'); await pg.select_option('#pp-banda', 'g_acoples'); await pg.wait_for_selector('#pp-lista [data-como]')
        await pg.locator('#pp-lista li', has_text='Consulta').locator('[data-como]').click(); await pg.wait_for_selector('.como-barra')
        ok('Consulta' in await pg.inner_text('.cab'), 'Como consulta: la cabecera muestra su rol')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('.pagina')
        ok(await pg.locator('#invitacion').count() == 0, 'Como consulta no gestiona invitaciones')
        await pg.screenshot(path='v56_07_como_consulta.png')
        await pg.click('#como-salir'); await pg.wait_for_selector('.nav'); await pg.wait_for_timeout(400)
        # Borrar perfiles
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#pp-borrar')
        await pg.click('#pp-borrar'); await pg.click('.modal .btn.danger, .modal .btn.primary'); await pg.wait_for_selector('#pp-crear')
        db = await pg.evaluate('Object.fromEntries(window.__db)')
        ok(not any('prueba.' in k and 'simulacion.invalid' in k for k in db), 'Perfiles de prueba borrados')
        # Móvil
        await pg.set_viewport_size({'width': 390, 'height': 844})
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#inv-lista .inv-personas')
        await pg.locator('#invitacion').screenshot(path='v56_08_movil.png')
        ancho = await pg.evaluate('document.documentElement.scrollWidth')
        ok(ancho <= 392, 'Móvil: sin desbordar a lo ancho')

        ok(not fallos, 'Sin errores de JavaScript' + (': ' + '; '.join(fallos[:3]) if fallos else ''))
        await b.close()
    print('ERRORES: ' + ('ninguno' if not errores else str(len(errores))))

asyncio.run(main())
