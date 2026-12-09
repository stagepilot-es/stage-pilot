# v3.43: presskits por banda desde Mi oficina (crear y borrar), la banda no lo ve de serie (se le puede dar permiso)
# y los bloques abiertos siguen abiertos aunque la pantalla se repinte
import asyncio, re
from playwright.async_api import async_playwright
APP = 'http://127.0.0.1:8766/index.html'
DB = "Object.fromEntries(window.__db)"
GA = 'oficinas/o_mt/grupos/g_acoples'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
async def entrar(pg, persona):
    if await pg.locator('#demo-cambiar').count(): await pg.click('#demo-cambiar')
    else: await pg.goto(APP)
    await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{persona}"]'); await pg.wait_for_selector('.nav'); await pg.wait_for_timeout(500)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
        # --- Responsable: presskits de las bandas en Mi oficina
        await entrar(pg, 'resp@mt.demo')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#presskits-bandas .pk-banda[data-gid="g_acoples"] [data-pk-crear]')
        ok(await pg.locator('#staff [data-perm]').count() == 0, 'Mi oficina sin tablas de permisos')
        await pg.click('#presskits-bandas .pk-banda[data-gid="g_acoples"] [data-pk-crear]'); await pg.wait_for_selector('#f-pk')
        tok = pg.url.split('/presskit/')[1]
        db = await pg.evaluate(DB)
        ok(db.get('presskits/' + tok, {}).get('grupoId') == 'g_acoples', 'Crea el presskit de la banda desde la oficina')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#presskits-bandas .pk-banda[data-gid="g_acoples"] [data-pk-borrar]')
        await pg.screenshot(path='v72_01_oficina.png', full_page=False)
        # --- Luis no lo ve de serie
        await entrar(pg, 'luis@banda.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('.ficha-info'); await pg.wait_for_timeout(500)
        ok(await pg.locator('#presskit-banda').count() == 0, 'Integrante: de serie no ve el presskit')
        ok('presskit' in (await pg.inner_text('.mis-permisos')).lower(), 'Sus permisos dicen que no ve el presskit')
        # --- Se le da permiso de ver
        await entrar(pg, 'resp@mt.demo')
        await pg.goto(APP + '#/personas'); await pg.wait_for_selector('[data-banda="g_acoples"] [data-miembro="luis@banda.demo"]')
        luis = pg.locator('[data-banda="g_acoples"] [data-miembro="luis@banda.demo"]')
        await luis.locator('summary').click(); await luis.locator('[data-perm="presskitVer"]').check(); await pg.wait_for_timeout(500)
        await entrar(pg, 'luis@banda.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#presskit-banda [data-pk] .fila-btn')
        ok(await pg.locator('#presskit-banda [data-pk-borrar], #presskit-banda a[href^="#/presskit/"]').count() == 0, 'Con «Ve»: lo ve pero no lo edita ni lo borra')
        # --- Borrar desde la oficina
        await entrar(pg, 'resp@mt.demo')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#presskits-bandas .pk-banda[data-gid="g_acoples"] [data-pk-borrar]')
        await pg.click('#presskits-bandas .pk-banda[data-gid="g_acoples"] [data-pk-borrar]')
        await pg.wait_for_timeout(400)
        btn = pg.locator('.modal-wrap button.danger, .modal button.danger').last
        if await btn.count(): await btn.click()
        await pg.wait_for_selector('#presskits-bandas .pk-banda[data-gid="g_acoples"] [data-pk-crear]')
        db = await pg.evaluate(DB)
        ok('presskits/' + tok not in db, 'Borrado el presskit de la banda')
        # --- Bloques plegados: siguen abiertos tras repintar
        ctx2 = await b.new_context(viewport={'width': 390, 'height': 844})
        await ctx2.add_init_script('window.__spSinTour=1;window.__spSinIntro=1')
        await ctx2.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg2 = await ctx2.new_page()
        await entrar(pg2, 'luis@banda.demo')
        await pg2.goto(APP + '#/grupo/g_acoples'); await pg2.wait_for_selector('#riders-banda.plegado')
        await pg2.click('#riders-banda > h2'); await pg2.wait_for_timeout(200)
        await pg2.evaluate("(async () => { const a = await import('./js/app.js'); a.pintar(); })()"); await pg2.wait_for_timeout(800)
        ok(not await pg2.evaluate("document.querySelector('#riders-banda').classList.contains('plegado')"), 'Un bloque abierto sigue abierto tras repintar la pantalla')
        await pg2.click('#riders-banda > h2'); await pg2.wait_for_timeout(200)
        await pg2.evaluate("(async () => { const a = await import('./js/app.js'); a.pintar(); })()"); await pg2.wait_for_timeout(800)
        ok(await pg2.evaluate("document.querySelector('#riders-banda').classList.contains('plegado')"), 'Y si se cierra, sigue cerrado')
        ok(not fallos, f'Sin errores JS {fallos[:2]}')
        await b.close()
    print('TODO EN VERDE' if not errores else f'FALLOS: {len(errores)}')
asyncio.run(main())
