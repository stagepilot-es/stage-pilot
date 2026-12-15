# v3.42: Más → Personas y permisos (solo el responsable): equipo e integrantes de todas las bandas con «Qué ve y qué edita»
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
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
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        # --- Responsable
        await entrar(pg, 'resp@mt.demo')
        await pg.goto(APP + '#/mas'); await pg.wait_for_timeout(500)
        ok(await pg.locator('a[href="#/personas"]').count() == 1, 'El responsable ve «Personas y permisos» en Más')
        await pg.click('a[href="#/personas"]'); await pg.wait_for_selector('#p-oficina')
        await pg.wait_for_selector('[data-banda="g_acoples"] [data-miembro]')
        txt = await pg.inner_text('.pagina')
        ok('consulta@mt.demo' in txt, 'Sale el equipo de la oficina')
        ok('luis@banda.demo' in txt and 'ana@banda.demo' in txt, 'Salen los integrantes de las bandas')
        ok(await pg.locator('[data-banda]').count() >= 1, 'Una sección por banda')
        # Quitar a Luis «Edita» directorio desde aquí
        luis = pg.locator('[data-banda="g_acoples"] [data-miembro="luis@banda.demo"]')
        await luis.locator('summary').click(); await luis.locator('[data-perm="directorio"]').uncheck(); await pg.wait_for_timeout(500)
        db = await pg.evaluate(DB)
        ok(db[f'{GA}/lectores/luis@banda.demo']['permisos']['directorio'] is False, 'Se guarda el permiso del integrante')
        # Quitar a Sara (editora) «Ve» finanzas
        sara = pg.locator('#p-oficina [data-staff="consulta@mt.demo"]')
        await sara.locator('summary').click(); await sara.locator('[data-perm="viajesVer"]').uncheck(); await pg.wait_for_timeout(500)
        db = await pg.evaluate(DB)
        ok(db['oficinas/o_mt/staff/consulta@mt.demo']['permisos']['viajesVer'] is False, 'Se guarda el permiso del equipo')
        # Buscador
        await pg.fill('#p-buscar', 'luis'); await pg.wait_for_timeout(200)
        vis = await pg.eval_on_selector_all('[data-persona]', 'els => els.filter(e => !e.hidden).length')
        ok(vis == 1, f'El buscador deja solo a Luis ({vis})')
        await pg.fill('#p-buscar', '')
        await pg.screenshot(path='v71_01_personas.png')
        await pg.set_viewport_size({'width': 844, 'height': 390}); await pg.wait_for_timeout(300)
        await pg.screenshot(path='v71_02_horizontal.png')
        await pg.set_viewport_size({'width': 390, 'height': 844})
        # --- Editor de oficina y integrante: no lo ven
        for quien in ('consulta@mt.demo', 'luis@banda.demo'):
            await entrar(pg, quien)
            await pg.goto(APP + '#/mas'); await pg.wait_for_timeout(400)
            ok(await pg.locator('a[href="#/personas"]').count() == 0, f'{quien}: no sale en Más')
            await pg.goto(APP + '#/personas'); await pg.wait_for_timeout(600)
            ok('#/personas' not in pg.url, f'{quien}: no puede entrar')
        ok(not fallos, f'Sin errores JS {fallos[:2]}')
        await b.close()
    print('TODO EN VERDE' if not errores else f'FALLOS: {len(errores)}')
asyncio.run(main())
