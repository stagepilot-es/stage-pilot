# v3.19: Vehículos y Material por separado; fichas de la oficina o de uso exclusivo de una banda
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
DB = "Object.fromEntries(window.__db)"
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
LEE = """async (ruta) => { const F = await import('./js/demo/firebase-firestore.js');
  try { await F.getDoc(F.doc({}, ...ruta.split('/'))); return 'leido'; } catch (e) { return e.code; } }"""
ESCRIBE = """async (ruta) => { const F = await import('./js/demo/firebase-firestore.js');
  try { await F.setDoc(F.doc({}, ...ruta.split('/')), { nombre: 'x', updatedAt: F.serverTimestamp(), updatedBy: 'x' }); return 'ok'; } catch (e) { return e.code; } }"""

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

        # Oficina
        await entrar('resp@mt.demo')
        await pg.goto(APP + '#/mas'); await pg.wait_for_selector('a[href="#/vehiculos"]')
        ok(await pg.locator('a[href="#/material"]').count() == 1, 'Más: «Vehículos» y «Material» por separado')
        await pg.click('a[href="#/vehiculos"]'); await pg.wait_for_selector('.tarjeta.rec')
        ok(await pg.locator('.tarjeta.rec').count() == 4, 'Vehículos: 3 de la oficina y 1 de la banda')
        ok(await pg.locator('#r-tipo').count() == 0, 'Ya no mezcla vehículos y material en la misma pantalla')
        await pg.click('#r-de [data-de="of"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('.tarjeta.rec').count() == 3, 'Filtro «Oficina»')
        await pg.click('#r-de [data-de="g_acoples"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('.tarjeta.rec').count() == 1 and 'Solo Los Acoples' in await pg.inner_text('.tarjeta.rec'), 'Filtro por banda y etiqueta «Solo …»')
        await pg.screenshot(path='v50_01_vehiculos.png')
        await pg.click('#r-de [data-de=""]'); await pg.wait_for_timeout(100)
        # Nuevo material exclusivo de la banda
        await pg.goto(APP + '#/material'); await pg.wait_for_selector('.tarjeta.rec')
        ok(await pg.locator('.tarjeta.rec').count() == 7, 'Material: 7 fichas')
        await pg.click('.titulo-fila a.btn.primary'); await pg.wait_for_selector('#r-duenio')
        opts = await pg.eval_on_selector_all('#r-duenio option', 'os => os.map(o => o.value)')
        ok('' in opts and 'g_acoples' in opts and 'g_patio' in opts, f'La oficina puede elegir la oficina o una de sus bandas ({opts})')
        await pg.select_option('#r-duenio', 'g_acoples'); await pg.fill('[name=nombre]', 'Pedalera del guitarra')
        await pg.click('#f-rec [type=submit]'); await pg.wait_for_url(re.compile(r'#/recurso/material/'))
        mid = pg.url.split('/')[-1]
        db = await pg.evaluate(DB)
        ok(f'oficinas/o_mt/grupos/g_acoples/material/{mid}' in db and f'oficinas/o_mt/material/{mid}' not in db, 'Se guarda dentro de la banda')
        await pg.wait_for_selector('.ficha-cab')
        ok('uso exclusivo' in await pg.inner_text('#vista'), 'La ficha dice de quién es')
        # Pasarla a la oficina
        await pg.goto(APP + f'#/recurso/material/{mid}/editar'); await pg.wait_for_selector('#r-duenio')
        await pg.select_option('#r-duenio', ''); await pg.click('#f-rec [type=submit]'); await pg.wait_for_timeout(600)
        db = await pg.evaluate(DB)
        ok(f'oficinas/o_mt/material/{mid}' in db and f'oficinas/o_mt/grupos/g_acoples/material/{mid}' not in db, 'Cambiar de dueño la mueve (mismo id)')
        # Hoja de ruta: la de Los Acoples ofrece su furgoneta; la de otra banda, no
        await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#rec-form')
        ok('Furgoneta de Los Acoples' in await pg.inner_text('#rec-form'), 'La hoja de la banda ofrece su vehículo exclusivo')
        db = await pg.evaluate(DB)
        otra = next((k.split('/')[-1] for k in db if k.startswith('oficinas/o_mt/grupos/g_patio/eventos/') and k.count('/') == 5), None)
        if otra:
            await pg.goto(APP + f'#/evento/{otra}/editar'); await pg.wait_for_selector('#rec-form')
            t = await pg.inner_text('#rec-form')
            ok('Furgoneta de Los Acoples' not in t and 'Furgoneta grande' in t, 'La hoja de otra banda no lo ve, pero sí lo de la oficina')
        else: ok(False, 'No hay hoja de El Patio en la demo')

        # Editora de la banda
        await cambiar(); await entrar('ana@banda.demo')
        await pg.goto(APP + '#/mas'); await pg.wait_for_selector('a[href="#/vehiculos"]')
        await pg.click('a[href="#/vehiculos"]'); await pg.wait_for_selector('.tarjeta.rec')
        ok(await pg.locator('.tarjeta.rec').count() == 1, 'La banda solo ve su vehículo exclusivo')
        await pg.click('.titulo-fila a.btn.primary'); await pg.wait_for_selector('#r-duenio')
        opts = await pg.eval_on_selector_all('#r-duenio option', 'os => os.map(o => o.value)')
        ok(opts == ['g_acoples'], f'La banda solo puede crear para sí misma ({opts})')
        await pg.fill('[name=nombre]', 'Coche de Ana'); await pg.click('#f-rec [type=submit]'); await pg.wait_for_url(re.compile(r'#/recurso/vehiculos/'))
        await pg.wait_for_function("document.querySelector('#vista').innerText.includes('Coche de Ana')", timeout=5000)
        ok('Coche de Ana' in await pg.inner_text('#vista'), 'La editora crea un vehículo de la banda')
        await pg.screenshot(path='v50_02_banda.png')
        ok(await pg.evaluate(ESCRIBE, 'oficinas/o_mt/vehiculos/zz') == 'permission-denied', 'Reglas: la banda no escribe en lo de la oficina')
        ok(await pg.evaluate(LEE, 'oficinas/o_mt/grupos/g_patio/vehiculos/zz') == 'permission-denied', 'Reglas: no lee lo de otra banda')

        # Lector de la banda: ve, no crea
        await cambiar(); await entrar('luis@banda.demo')
        await pg.goto(APP + '#/vehiculos'); await pg.wait_for_selector('.tarjeta.rec')
        ok(await pg.locator('.tarjeta.rec').count() == 2, 'El lector ve los vehículos de su banda')
        ok(await pg.locator('.titulo-fila a.btn.primary').count() == 0, 'El lector no puede crear')
        ok(await pg.evaluate(ESCRIBE, 'oficinas/o_mt/grupos/g_acoples/vehiculos/zz') == 'permission-denied', 'Reglas: el lector no escribe')

        # Móvil horizontal
        await pg.set_viewport_size({'width': 844, 'height': 390}); await pg.wait_for_timeout(200)
        ancho = await pg.evaluate('document.documentElement.scrollWidth')
        ok(ancho <= 846, f'Sin desbordar en horizontal ({ancho})')
        ok(not fallos, f'Sin errores {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
