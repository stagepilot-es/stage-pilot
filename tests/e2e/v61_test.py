# v3.31: pestaña Merchandising junto a Vehículos y Material, permisos de merch por persona y pedidos al proveedor
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
GA = 'oficinas/o_mt/grupos/g_acoples'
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
        db = lambda: pg.evaluate('Object.fromEntries(window.__db)')

        await entrar('resp@mt.demo')
        # Un producto para trabajar
        await pg.goto(APP + '#/grupo/g_acoples/merch/nuevo'); await pg.wait_for_selector('#f-merch')
        await pg.fill('[name=nombre]', 'Camiseta logo'); await pg.fill('[name=precio]', '20')
        await pg.click('#m-tallas'); await pg.wait_for_timeout(200)
        await pg.locator('[data-lista="variantesMerch"] [data-f="stock"]').first.fill('5')
        await pg.fill('[name="priv.coste"]', '7'); await pg.fill('[name="priv.proveedor"]', 'Serigrafías Sur')
        await pg.click('#f-merch [type=submit]'); await pg.wait_for_selector('.merch-item')
        # Pestañas: desde Material se llega a Merchandising
        await pg.goto(APP + '#/material'); await pg.wait_for_selector('.pestanas-rec')
        ok(await pg.locator('.pestanas-rec a').all_inner_texts() == ['Vehículos', 'Material', 'Merchandising'], 'Pestañas Vehículos · Material · Merchandising')
        await pg.click('.pestanas-rec a[href="#/merch"]'); await pg.wait_for_selector('#m-bandas')
        ok(await pg.locator('#m-bandas a').count() == 2, 'Elegir banda (la oficina tiene dos)')
        await pg.click('#m-bandas a[href="#/merch?b=g_acoples"]'); await pg.wait_for_selector('.merch-item')
        t = await pg.inner_text('main')
        ok('Camiseta logo' in t and 'Pedidos al proveedor' in t, 'La pestaña Merchandising muestra el merch de la banda y los pedidos')
        ok(await pg.locator('.pestanas-rec a.activa').inner_text() == 'Merchandising', 'Pestaña marcada')
        await pg.goto(APP + '#/mas'); await pg.wait_for_timeout(400)
        ok(await pg.locator('a[href="#/merch"]').count() >= 1, 'Merchandising en el menú Más')
        # Pedido: crear y marcar recibido suma al stock
        await pg.goto(APP + '#/merch'); await pg.wait_for_selector('#m-pedidos')
        await pg.click('#m-pedidos a.btn'); await pg.wait_for_selector('#f-pedido')
        await pg.fill('[name=proveedor]', 'Serigrafías Sur')
        fila = pg.locator('[data-linea]').first
        mid = await pg.evaluate("[...document.querySelectorAll('[data-l=mid] option')].find(o => o.textContent === 'Camiseta logo').value")
        await fila.locator('[data-l=mid]').select_option(mid); await pg.wait_for_timeout(150)
        await fila.locator('[data-l=talla]').select_option('M')
        await fila.locator('[data-l=cantidad]').fill('10')
        ok(await fila.locator('[data-l=coste]').input_value() == '7', 'El coste se rellena con el del producto')
        await pg.screenshot(path='v61_01_pedido.png')
        await pg.click('#f-pedido [type=submit]'); await pg.wait_for_selector('#m-pedidos li')
        ok('Pedido' in await pg.inner_text('#m-pedidos') and '70,00' in await pg.inner_text('#m-pedidos'), 'Pedido guardado con su total')
        d = await db()
        pk = [k for k in d if k.startswith(GA + '/pedidosMerch/')]
        ok(len(pk) == 1 and d[pk[0]]['estado'] == 'pedido', 'Pedido en la base de datos')
        stock = lambda d: {v['talla']: v['stock'] for k, x in d.items() if k.startswith(GA + '/merch/') and k.count('/') == 5 and x.get('nombre') == 'Camiseta logo' for v in x['variantes']}
        antes = stock(d)
        await pg.click('#m-pedidos a.btn.ghost'); await pg.wait_for_selector('#f-pedido')
        await pg.select_option('[name=estado]', 'recibido'); await pg.click('#f-pedido [type=submit]'); await pg.wait_for_selector('#m-pedidos li')
        d = await db(); despues = stock(d)
        ok(despues['M'] == antes['M'] + 10 and despues['S'] == antes['S'], f'Recibido: suma 10 a la talla M ({antes["M"]} → {despues["M"]})')
        await pg.click('#m-pedidos a.btn.ghost'); await pg.wait_for_selector('#f-pedido')
        ok(await pg.locator('[data-l=cantidad]').first.is_disabled(), 'Pedido recibido: las líneas quedan bloqueadas')
        await pg.select_option('[name=estado]', 'pedido'); await pg.click('#f-pedido [type=submit]'); await pg.wait_for_selector('#m-pedidos li')
        ok(stock(await db())['M'] == antes['M'], 'Al deshacer «Recibido» se resta lo sumado')
        # Permisos por persona: quitar «Ver el merchandising» a Luis
        await pg.goto(APP + '#/personas'); await pg.wait_for_selector('[data-banda="g_acoples"] [data-miembro]')
        await pg.evaluate("document.querySelector('[data-miembro=\"luis@banda.demo\"] details').open = true")
        chk = pg.locator('[data-perm="merchVer"][data-email="luis@banda.demo"]')
        ok(await chk.count() == 1 and await chk.is_checked(), 'Permiso «Ver el merchandising» por persona (marcado de serie)')
        ok(await pg.locator('[data-perm="merch"][data-email="luis@banda.demo"]').is_checked() is False, 'Gestionar el merch: no, de serie, para un lector')
        await chk.uncheck(); await pg.wait_for_timeout(700)
        d = await db()
        ok(d[GA + '/lectores/luis@banda.demo']['permisos'].get('merchVer') is False, 'Guardado: Luis sin permiso de ver el merch')
        # Luis ya no lo ve (ni la interfaz ni la base de datos)
        await cambiar(); await pg.click('[data-p="luis@banda.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/merch'); await pg.wait_for_timeout(800)
        ok('No tienes ninguna banda' in await pg.inner_text('main'), 'Luis: la pestaña dice que no tiene merch que ver')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_timeout(800)
        ok(await pg.locator('#merch-banda').count() == 0, 'Luis: la ficha de la banda no enseña el merch')
        res = await pg.evaluate(f"""async () => {{ const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore();
            try {{ await F.getDocs(F.collection(db, '{GA}/merch')); return 'LEIDO'; }} catch (e) {{ return 'denegado'; }} }}""")
        ok(res == 'denegado', 'Luis: la base de datos le niega el merch')
        # Darle a Luis gestionar el merch
        await cambiar(); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/personas'); await pg.wait_for_selector('[data-banda="g_acoples"] [data-miembro]')
        await pg.evaluate("document.querySelector('[data-miembro=\"luis@banda.demo\"] details').open = true")
        await pg.check('[data-perm="merch"][data-email="luis@banda.demo"]'); await pg.wait_for_timeout(700)
        await cambiar(); await pg.click('[data-p="luis@banda.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/merch'); await pg.wait_for_selector('.merch-item')
        ok(await pg.locator('#m-pedidos').count() == 1 and await pg.locator('a[href="#/grupo/g_acoples/merch/nuevo"]').count() >= 1, 'Luis con «Gestionar»: ve pedidos y puede añadir productos')
        res = await pg.evaluate(f"""async () => {{ const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore();
            try {{ await F.setDoc(F.doc(db, '{GA}/pedidosMerch/x1'), {{ proveedor: 'P', estado: 'pedido', lineas: [], updatedBy: 'luis@banda.demo' }}); return 'ESCRITO'; }} catch (e) {{ return 'denegado'; }} }}""")
        ok(res == 'ESCRITO', 'Luis con «Gestionar»: la base de datos le deja crear pedidos')
        # Móvil vertical y horizontal
        for vp, n in (({'width': 390, 'height': 844}, 'v'), ({'width': 844, 'height': 390}, 'h')):
            await pg.set_viewport_size(vp); await pg.goto(APP + '#/merch'); await pg.wait_for_selector('.merch-item')
            w = await pg.evaluate('document.documentElement.scrollWidth'); ok(w <= vp['width'] + 1, f'Sin desbordar en móvil {n} ({w}px)')
            await pg.screenshot(path=f'v61_02_movil_{n}.png')
        ok(not fallos, f'Sin errores en la página {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
