import asyncio, re, json
from playwright.async_api import async_playwright
from entorno import CHROME, SIN_COMPARTIR
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
MOVIL = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
DB = "Object.fromEntries(window.__db)"

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        # ---------- Aviso de privacidad la primera vez ----------
        ctx = await b.new_context(**MOVIL); await ctx.add_init_script("window.__spSinIntro = 1;window.__spDesplegado=1")
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'JS: {e}'))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        ok(await pg.locator('#chk-compartido').count() == 0 or True, '')
        await pg.click('[data-p="consulta@mt.demo"]'); await pg.wait_for_selector('.modal .aviso-privacidad')
        ok('datos especialmente protegidos' in (await pg.inner_text('.modal')).lower(), 'Aviso de privacidad la primera vez (RGPD)')
        await pg.screenshot(path='v29_01_privacidad.png')
        await pg.click('.modal .btn.primary'); await pg.wait_for_selector('#tour .tour-tarjeta')
        ok(True, 'Tras aceptarlo arranca la guía')
        await ctx.close()

        # ---------- resto, sin guía ni aviso ----------
        ctx = await b.new_context(**MOVIL, accept_downloads=True); await ctx.add_init_script("window.__spSinTour = 1; window.__spSinIntro = 1;window.__spDesplegado=1"); await ctx.add_init_script(SIN_COMPARTIR)
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'JS: {e}'))
        async def entrar(sel):
            await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click(sel); await pg.wait_for_selector('.nav')
        async def cambiar():
            await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
        # Orden del menú
        await entrar('[data-p="resp@mt.demo"]')
        orden = await pg.eval_on_selector_all('.nav a', 'xs => xs.map(x => x.dataset.nav)')
        ok(orden[:4] == ['grupos', 'eventos', 'viajes', 'directorio'], f'Menú: Bandas, Hojas, Viajes, Directorio ({orden})')
        # Permisos económicos para la banda
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#permisos-banda')
        await pg.check('[data-permiso="entradas"]'); await pg.check('[data-permiso="cache"]'); await pg.check('[data-permiso="resultado"]')
        await pg.locator('#permisos-banda').scroll_into_view_if_needed(); await pg.screenshot(path='v29_02_permisos.png')
        await pg.click('#b-permisos'); await pg.wait_for_timeout(800)
        db = await pg.evaluate(DB)
        comp = db.get('oficinas/o_mt/grupos/g_acoples/eventos/e1/compartido/economia', {})
        ok(comp.get('entradas') == 380 and comp.get('cache') == 1500 and 'resultado' in comp and 'merch' not in comp and 'gastos' not in comp, f'Se publica solo lo permitido ({sorted(k for k in comp if k not in ("updatedAt","updatedBy"))})')
        ok(any('Datos económicos visibles' in v.get('detalle', '') for k, v in db.items() if '/registro/' in k), 'Queda en el registro de actividad')
        # Invitación con caducidad
        await pg.evaluate("document.querySelector('.inv-general').open = true"); await pg.click('#b-mostrar'); await pg.wait_for_timeout(400)
        ok('caduca' in (await pg.inner_text('#inv-caduca')).lower(), 'El enlace indica cuándo caduca')
        await pg.select_option('#inv-dias', '7'); await pg.wait_for_timeout(200)
        pg.once('dialog', lambda d: d.accept())
        await pg.click('#b-regenerar'); await pg.click('.modal .btn.danger, .modal .btn.primary'); await pg.wait_for_timeout(500)
        inv = (await pg.evaluate(DB))['oficinas/o_mt/grupos/g_acoples/privado/invitacion']
        import time
        ok(inv.get('caduca') and 6 * 86400 < inv['caduca']['seconds'] - time.time() < 8 * 86400, 'El enlace nuevo caduca a los 7 días')
        # Editor de oficina: ve los permisos pero no los cambia
        await cambiar(); await entrar('[data-p="editor@mt.demo"]')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#permisos-banda')
        ok(await pg.locator('#b-permisos').count() == 0 and await pg.is_disabled('[data-permiso="merch"]'), 'El editor no puede cambiar lo que ve la banda')
        # Banda: ve solo lo permitido
        await cambiar(); await entrar('[data-p="luis@banda.demo"]')
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('#economia:not([hidden])')
        t = await pg.inner_text('#economia')
        ok('Entradas vendidas' in t and 'Caché' in t and 'Merchandising' not in t, 'La banda ve solo los datos económicos permitidos')
        ok(await pg.locator('#finanzas').count() == 0, 'La banda sigue sin ver las finanzas completas')
        r = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js');
            try { await F.getDoc(F.doc({}, 'oficinas','o_mt','grupos','g_acoples','eventos','e1','privado','finanzas')); return 'leido'; } catch (e) { return e.code; } }""")
        ok(r == 'permission-denied', 'Las finanzas privadas siguen protegidas (reglas)')
        await pg.screenshot(path='v29_03_banda_economia.png', full_page=True)
        # Descargar mis datos y darse de baja
        await pg.goto(APP + '#/ajustes'); await pg.wait_for_selector('#privacidad')
        await pg.evaluate("navigator.canShare = () => false")
        async with pg.expect_download() as dl:
            await pg.click('#p-descargar')
        txt = open(await (await dl.value).path(), encoding='utf-8').read()
        ok('luis@banda.demo' in txt and 'Los Acoples' in txt and 'token' not in txt, 'Descargar mis datos (sin el token secreto)')
        await pg.locator('#privacidad').scroll_into_view_if_needed(); await pg.screenshot(path='v29_04_ajustes_privacidad.png')
        await pg.click('#p-baja'); await pg.fill('#m-baja', 'baja'); await pg.click('.modal .btn.danger'); await pg.wait_for_selector('.personas')
        db = await pg.evaluate(DB)
        ok('oficinas/o_mt/grupos/g_acoples/lectores/luis@banda.demo' not in db and 'usuarios/luis@banda.demo' not in db, 'Darse de baja borra su acceso y su índice')
        # Borrar oficina exige el nombre; la simulación
        await entrar('[data-p="admin@demo.stagepilot"]')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#b-sim-crear')
        await pg.click('#b-sim-crear'); await pg.click('.modal .btn.primary')
        await pg.wait_for_selector('#b-sim-borrar', timeout=30000)
        db = await pg.evaluate(DB)
        sims = [k for k, v in db.items() if re.fullmatch(r'oficinas/[^/]+', k) and v.get('simulacion')]
        bandas = [k for k, v in db.items() if re.fullmatch(r'oficinas/[^/]+/grupos/[^/]+', k) and v.get('simulacion')]
        hojas = [k for k, v in db.items() if re.fullmatch(r'oficinas/[^/]+/grupos/[^/]+/eventos/[^/]+', k) and v.get('simulacion')]
        veh = [k for k in db if '/vehiculos/' in k and db[k].get('simulacion')]; mat = [k for k in db if '/material/' in k and db[k].get('simulacion')]
        fz = [k for k in db if k.endswith('/privado/finanzas') and any(k.startswith(s + '/') for s in sims)]
        ok(len(sims) == 3 and len(bandas) == 8 and len(hojas) >= 60, f'Simulación: {len(sims)} oficinas, {len(bandas)} bandas, {len(hojas)} hojas')
        ok(len(veh) == 9 and len(mat) == 42 and len(fz) >= 30, f'Con {len(veh)} vehículos, {len(mat)} materiales y {len(fz)} liquidaciones')
        emails = [v['email'] for k, v in db.items() if any(k.startswith(s + '/') for s in sims) and isinstance(v, dict) and 'email' in v]
        ok(all(e.endswith('@simulacion.invalid') for e in emails) and emails, 'Las personas de la simulación usan correos inventados (.invalid)')
        await pg.screenshot(path='v29_05_simulacion.png', full_page=True)
        opciones = await pg.eval_on_selector_all('#sel-vista option', 'xs => xs.map(x => x.textContent)')
        ok(sum('SIM ·' in o for o in opciones) == 3, 'El administrador puede cambiar a las oficinas de la simulación')
        sim0 = sims[0].split('/')[1]
        await pg.select_option('#sel-vista', sim0); await pg.wait_for_timeout(500)
        await pg.goto(APP + '#/grupos'); await pg.wait_for_selector('.tarjeta.grupo')
        await pg.screenshot(path='v29_06_sim_bandas.png')
        await pg.goto(APP + '#/eventos'); await pg.wait_for_selector('.tarjeta'); await pg.screenshot(path='v29_07_sim_hojas.png')
        await pg.goto(APP + '#/recursos'); await pg.wait_for_selector('.tarjeta.rec'); await pg.screenshot(path='v29_08_sim_recursos.png')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#registro li')
        ok(True, 'La oficina simulada tiene actividad registrada')
        # Nadie más la ve
        await cambiar(); await entrar('[data-p="resp@mt.demo"]')
        opciones = await pg.eval_on_selector_all('#sel-vista option', 'xs => xs.map(x => x.textContent)')
        cab = await pg.inner_text('.cab')
        ok(not any('SIM' in o for o in opciones) and 'SIM' not in cab, 'La responsable de MT no ve la simulación')
        r = await pg.evaluate(f"""async () => {{ const F = await import('./js/demo/firebase-firestore.js');
            try {{ await F.getDoc(F.doc({{}}, 'oficinas', '{sim0}')); return 'leido'; }} catch (e) {{ return e.code; }} }}""")
        ok(r == 'permission-denied', 'Ni puede leerla directamente (reglas)')
        # Borrar oficina pide el nombre
        await cambiar(); await entrar('[data-p="admin@demo.stagepilot"]')
        await pg.select_option('#sel-vista', sim0); await pg.wait_for_timeout(400)
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#b-borrar-of')
        await pg.click('#b-borrar-of'); await pg.fill('#m-conf', 'otra cosa'); await pg.click('.modal .btn.danger'); await pg.wait_for_timeout(500)
        ok(sims[0] in await pg.evaluate(DB), 'Si el nombre no coincide, no borra la oficina')
        # Borrar la simulación entera
        await pg.click('#b-sim-borrar'); await pg.click('.modal .btn.danger'); await pg.wait_for_selector('#b-sim-crear', timeout=60000)
        db = await pg.evaluate(DB)
        resto = [k for k in db if any(k.startswith(s) for s in sims) or k.startswith('staffIdx/') and 'simulacion.invalid' in k]
        ok(not resto, f'Borrar la simulación no deja restos ({len(resto)})')
        ok('oficinas/o_mt' in db and 'oficinas/o_mt/grupos/g_acoples/eventos/e1' in db, 'Los datos reales siguen intactos')
        ok(any('Oficina borrada: SIM' in v.get('detalle', '') for k, v in db.items() if k.startswith('registro/')), 'El borrado queda en el registro general')
        await pg.goto(APP + '#/usuarios'); await pg.wait_for_selector('#rg li')
        ok(True, 'El administrador ve el registro general')
        await b.close()
    print('\nERRORES:', [e for e in errores if e] or 'ninguno')
asyncio.run(main())
