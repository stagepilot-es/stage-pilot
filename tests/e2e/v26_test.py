import asyncio, re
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
MOVIL = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)

async def entrar_como(pg, sel, url=APP):
    await pg.goto(url); await pg.wait_for_selector('.personas'); await pg.click(sel)

async def cambiar(pg):
    await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(**MOVIL)
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'JS: {e}'))
        # ---- 1. Persona nueva pide oficina ----
        await entrar_como(pg, '[data-oficina="1"]')
        await pg.wait_for_selector('#f-sol')
        ok('Sin acceso' in await pg.inner_text('.laminado'), 'Persona sin acceso ve el formulario de solicitud')
        await pg.screenshot(path='v26_01_solicitar.png')
        await pg.click('#f-sol [type=submit]'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#f-sol').count() == 1, 'No envía sin nombre de oficina')
        await pg.fill('[name=oficina]', 'Norte Booking'); await pg.fill('[name=nota]', 'Llevo 3 bandas de rock en Asturias')
        await pg.click('#f-sol [type=submit]'); await pg.wait_for_selector('#b-sol-cancelar')
        ok('Solicitud pendiente' in await pg.inner_text('.laminado'), 'Ve «Solicitud pendiente»')
        await pg.screenshot(path='v26_02_pendiente.png')
        db = await pg.evaluate("Object.fromEntries(window.__db)")
        s = db.get('solicitudes/nueva.oficina@agencia.demo')
        ok(s and s['estado'] == 'pendiente' and s['oficina'] == 'Norte Booking', 'Solicitud guardada en la base de datos')
        # Corregir
        await pg.click('#b-sol-editar'); await pg.fill('[name=oficina]', 'Norte Booking S.L.'); await pg.click('#f-sol [type=submit]'); await pg.wait_for_selector('#b-sol-cancelar')
        ok('Norte Booking S.L.' in await pg.inner_text('.laminado'), 'Puede corregir la solicitud')
        # Intento de saltarse las reglas: crear oficina directamente
        r = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js');
            try { await F.setDoc(F.doc({}, 'oficinas', 'trampa'), {nombre:'x'}); return 'creada'; } catch (e) { return e.code; } }""")
        ok(r == 'permission-denied', 'Sin aprobación no puede crear oficinas (reglas)')
        r = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js');
            try { await F.setDoc(F.doc({}, 'solicitudes', 'nueva.oficina@agencia.demo'), {email:'nueva.oficina@agencia.demo', oficina:'X', nombre:'', estado:'aprobada'}); return 'ok'; } catch (e) { return e.code; } }""")
        ok(r == 'permission-denied', 'No puede autoaprobarse la solicitud (reglas)')
        await pg.click('#btn-otra'); await pg.wait_for_selector('.personas')
        # ---- 2. Responsable de otra oficina no ve solicitudes ----
        await entrar_como(pg, '[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        r = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js');
            try { await F.getDoc(F.doc({}, 'solicitudes', 'nueva.oficina@agencia.demo')); return 'leida'; } catch (e) { return e.code; } }""")
        ok(r == 'permission-denied', 'Un responsable no puede leer solicitudes ajenas')
        await cambiar(pg)
        # ---- 3. Admin aprueba ----
        await entrar_como(pg, '[data-p="admin@demo.stagepilot"]'); await pg.wait_for_selector('.nav')
        await pg.wait_for_selector('.nav a[data-nav="mas"] .contador')
        ok((await pg.inner_text('.nav a[data-nav="mas"] .contador')).strip() == '1', 'Admin ve el contador de solicitudes en «Más»')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#solicitudes [data-aprobar]')
        await pg.screenshot(path='v26_03_admin_solicitudes.png', full_page=False)
        ok('Llevo 3 bandas' in await pg.inner_text('#solicitudes'), 'Admin ve la nota de la solicitud')
        await pg.click('[data-aprobar]'); await pg.wait_for_selector('#m-n')
        await pg.screenshot(path='v26_04_aprobar.png')
        await pg.click('.modal .btn.primary'); await pg.wait_for_timeout(500)
        db = await pg.evaluate("Object.fromEntries(window.__db)")
        oid = next((k.split('/')[1] for k, v in db.items() if re.fullmatch(r'oficinas/[^/]+', k) and v.get('nombre') == 'Norte Booking S.L.'), None)
        ok(oid is not None, 'Se crea la oficina aprobada')
        ok(db.get(f'oficinas/{oid}/staff/nueva.oficina@agencia.demo', {}).get('rol') == 'responsable', 'Quien la pidió queda como responsable')
        ok(db.get(f'staffIdx/nueva.oficina@agencia.demo__{oid}') is not None, 'Índice de acceso creado')
        ok(db['solicitudes/nueva.oficina@agencia.demo']['estado'] == 'aprobada', 'Solicitud marcada como aprobada')
        ok(await pg.locator('#solicitudes [data-aprobar]').count() == 0, 'La solicitud desaparece de pendientes')
        await cambiar(pg)
        # ---- 4. La persona entra como responsable ----
        await pg.evaluate("window.__spPersona = 'nueva.oficina@agencia.demo'")
        await pg.evaluate("""async () => { const m = await import('./js/demo/firebase-auth.js'); if (!m.PERSONAS.some(x => x.email === 'nueva.oficina@agencia.demo')) m.PERSONAS.push({email:'nueva.oficina@agencia.demo', displayName:'Lucía', rol:'Nueva', desc:''}); }""")
        await pg.click('[data-oficina="1"]'); await pg.wait_for_selector('.nav')
        ok('NORTE BOOKING S.L.' in (await pg.inner_text('.cab')).upper(), 'La persona aprobada entra en su oficina')
        ok(await pg.locator('.rol-responsable').count() >= 1, 'Entra con rol Responsable')
        await pg.screenshot(path='v26_05_dentro.png')
        # ---- 5. Rechazo ----
        await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js');
           window.__db.set('solicitudes/otra@x.demo', {email:'otra@x.demo', nombre:'Otra', oficina:'Spam SL', nota:'', estado:'pendiente', creadaEn:{seconds: 1}});
           localStorage.setItem('sp.demo.db', JSON.stringify(Object.fromEntries(window.__db))); }""")
        await cambiar(pg)
        await entrar_como(pg, '[data-p="admin@demo.stagepilot"]'); await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('[data-rechazar]')
        await pg.click('[data-rechazar]'); await pg.fill('#m-m', 'No te conozco'); await pg.click('.modal .btn.primary'); await pg.wait_for_timeout(400)
        db = await pg.evaluate("Object.fromEntries(window.__db)")
        ok(db['solicitudes/otra@x.demo']['estado'] == 'rechazada' and db['solicitudes/otra@x.demo']['motivo'] == 'No te conozco', 'Admin rechaza con motivo')
        # ---- 6. Ajustes: sección seguridad ----
        await pg.goto(APP + '#/ajustes'); await pg.wait_for_selector('#seguridad')
        ok('biometría' in (await pg.inner_text('#seguridad')).lower() or 'huella' in (await pg.inner_text('#seguridad')).lower(), 'Ajustes muestra la sección de seguridad')
        await ctx.close()

        L = 'http://localhost:8766/index.html'  # WebAuthn no admite IPs como dominio
        # ---- 7. Bloqueo biométrico con autenticador virtual ----
        ctx = await b.new_context(viewport={'width': 1280, 'height': 820})
        await ctx.route(re.compile(r'^https?://(?!localhost).*'), lambda r: r.abort())
        async def sin_demo(route):
            r = await route.fetch(); t = await r.text()
            await route.fulfill(response=r, body=t.replace("if (window.__SP_DEMO) return false;", ""))
        await ctx.route(re.compile(r'.*/js/bloqueo\.js$'), sin_demo)
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'JS: {e}'))
        cdp = await ctx.new_cdp_session(pg)
        await cdp.send('WebAuthn.enable')
        await cdp.send('WebAuthn.addVirtualAuthenticator', {'options': {'protocol': 'ctap2', 'transport': 'internal', 'hasResidentKey': True, 'hasUserVerification': True, 'isUserVerified': True, 'automaticPresenceSimulation': True}})
        await entrar_como(pg, '[data-p="editor@mt.demo"]', L); await pg.wait_for_selector('.nav')
        await pg.goto(L + '#/ajustes'); await pg.wait_for_selector('#s-on')
        await pg.click('#s-on'); await pg.wait_for_selector('#s-off')
        ok(True, 'Activa el bloqueo biométrico')
        await pg.screenshot(path='v26_06_ajustes_bio.png')
        await pg.click('#s-ya'); await pg.wait_for_selector('#bloqueo')
        vis = await pg.evaluate("getComputedStyle(document.getElementById('app')).visibility")
        ok(vis == 'hidden', 'Al bloquear, el contenido queda oculto')
        await pg.screenshot(path='v26_07_bloqueada.png')
        await pg.click('#b-desbloquear'); await pg.wait_for_selector('#bloqueo', state='detached')
        ok(True, 'Desbloquea con el autenticador del dispositivo')
        # Recargar en pestaña nueva: bloquea al abrir
        pg2 = await ctx.new_page(); await pg2.goto(L); await pg2.wait_for_selector('#bloqueo')
        vis = await pg2.evaluate("getComputedStyle(document.getElementById('app')).visibility")
        ok(vis == 'hidden', 'Al abrir la app de nuevo pide biometría y oculta los datos')
        await ctx.close(); await b.close()
    print('\nERRORES:', errores if errores else 'ninguno')
asyncio.run(main())
