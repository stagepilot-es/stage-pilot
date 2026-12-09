# v3.41: datos de la banda bajo la foto y directorio de sitios propio de cada banda (lo ven y editan sus integrantes)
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
        # --- Luis (integrante sin permisos especiales)
        await entrar(pg, 'luis@banda.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('.ficha-info')
        ok(await pg.locator('.ficha-cab h1').count() == 1 and await pg.locator('.ficha-cab .sub, .ficha-cab .mis-permisos').count() == 0, 'En la cabecera solo queda el nombre')
        cab = await pg.locator('.ficha-cab').bounding_box(); info = await pg.locator('.ficha-info').bounding_box()
        ok(info['y'] >= cab['y'] + cab['height'] - 6 and info['width'] > cab['width'] * 0.8, 'Estilo, rol y permisos van debajo de la foto, a todo lo ancho')
        ok('directorio' in (await pg.inner_text('.mis-permisos')).lower(), 'Sus permisos dicen que edita el directorio de sitios')
        ok(await pg.locator('#dir-banda').count() == 1, 'La ficha de la banda tiene «Directorio de sitios»')
        await pg.locator('#dir-banda').scroll_into_view_if_needed()
        await pg.screenshot(path='v70_01_ficha.png', clip={'x': 0, 'y': 0, 'width': 390, 'height': 844})
        await pg.click('#dir-banda a[href*="directorio/nuevo"]'); await pg.wait_for_selector('#f-dir')
        await pg.fill('#f-dir [name=nombre]', 'Sala Prueba Banda'); await pg.fill('#f-dir [name=ciudad]', 'Palencia')
        await pg.click('#f-dir [type=submit]'); await pg.wait_for_timeout(700)
        db = await pg.evaluate(DB)
        fich = [k for k, v in db.items() if k.startswith(GA + '/directorio/') and v.get('nombre') == 'Sala Prueba Banda']
        ok(len(fich) == 1, 'Luis guarda un sitio en el directorio de su banda')
        ok(not any(k.startswith('oficinas/o_mt/directorio/') and v.get('nombre') == 'Sala Prueba Banda' for k, v in db.items()), 'No va al directorio de la oficina')
        ok('banda=g_acoples' in pg.url and 'Sala Prueba Banda' in await pg.inner_text('.pagina'), 'Se abre la ficha del sitio')
        await pg.fill('#f-nota textarea', 'Muelle de carga por detrás'); await pg.click('#f-nota [type=submit]'); await pg.wait_for_timeout(500)
        db = await pg.evaluate(DB)
        ok(db[fich[0]].get('notasLog', [{}])[0].get('texto') == 'Muelle de carga por detrás', 'Puede añadir notas')
        await pg.goto(APP + '#/directorio?banda=g_acoples'); await pg.wait_for_timeout(500)
        ok('Sala Prueba Banda' in await pg.inner_text('.pagina') and await pg.locator('a.btn.primary[href*="nuevo"]').count() == 1, 'Lista del directorio de la banda con «Nuevo»')
        await pg.goto(APP + '#/directorio'); await pg.wait_for_timeout(400)
        ok('Directorio de Los Acoples' in await pg.inner_text('.pagina') and await pg.locator('.pestanas a[href*="oficina="]').count() == 0, 'En «Directorio» ve el de su banda, no el de la oficina (v3.43)')
        # --- La oficina (responsable) lo ve en la ficha de la banda
        await entrar(pg, 'resp@mt.demo')
        await pg.goto(APP + '#/directorio?banda=g_acoples'); await pg.wait_for_timeout(500)
        ok('Sala Prueba Banda' in await pg.inner_text('.pagina'), 'La oficina ve el directorio de la banda')
        # --- El responsable le quita «Edita» a Luis y las reglas lo frenan
        await pg.goto(APP + '#/personas'); await pg.wait_for_selector('[data-banda="g_acoples"] [data-miembro]')
        luis = pg.locator('[data-banda="g_acoples"] [data-miembro="luis@banda.demo"]')
        await luis.locator('summary').click(); await luis.locator('[data-perm="directorio"]').uncheck(); await pg.wait_for_timeout(400)
        db = await pg.evaluate(DB)
        ok(db[f'{GA}/lectores/luis@banda.demo']['permisos']['directorio'] is False, 'Se guarda el permiso quitado')
        await entrar(pg, 'luis@banda.demo')
        await pg.goto(APP + '#/directorio?banda=g_acoples'); await pg.wait_for_timeout(500)
        ok('Sala Prueba Banda' in await pg.inner_text('.pagina') and await pg.locator('a.btn.primary[href*="nuevo"]').count() == 0, 'Sin «Edita»: lo ve pero no añade')
        # Vista horizontal
        await pg.set_viewport_size({'width': 844, 'height': 390}); await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_timeout(500)
        await pg.screenshot(path='v70_02_horizontal.png')
        ok(not fallos, f'Sin errores JS {fallos[:2]}')
        await b.close()
    print('TODO EN VERDE' if not errores else f'FALLOS: {len(errores)}')
asyncio.run(main())
