# v3.10: lista de canales visible y borrable al editar el rider; ventas de merch por concierto que descuentan el stock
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
        for vp in [{'width': 1400, 'height': 900}, {'width': 390, 'height': 844}]:
            ctx = await b.new_context(viewport=vp)
            await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1')  # plegado de serie, como lo usa Guille
            await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
            pg = await ctx.new_page()
            await entrar(pg, 'resp@mt.demo')
            await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-canales', state='attached'); await pg.wait_for_timeout(500)
            await pg.click('.r-fam-ed[data-fam="sonido"] > legend'); await pg.wait_for_timeout(300)  # desde v3.35 va dentro de la familia Sonido
            await pg.click('fieldset:not(.r-fam-ed):has(#r-canales) > legend'); await pg.wait_for_timeout(300)
            caja = await pg.locator('fieldset:not(.r-fam-ed):has(#r-canales)').bounding_box(); tabla = await pg.locator('#r-canales').bounding_box()
            ok(tabla['x'] >= caja['x'] - 1 and tabla['x'] < caja['x'] + 60 and tabla['y'] > caja['y'], f'{vp["width"]}px: la lista de canales se ve dentro de su bloque al editar')
            n = await pg.locator('#r-canales tr').count()
            await pg.locator('#r-canales tr').nth(1).locator('[data-del-fila]').click()
            ok(await pg.locator('#r-canales tr').count() == n - 1, f'{vp["width"]}px: el ✕ quita el canal')
            if vp['width'] > 900:
                await pg.click('#f-rider [type=submit]') if await pg.locator('#f-rider [type=submit]').count() else await pg.click('form [type=submit]')
                await pg.wait_for_timeout(800)
                db = await pg.evaluate(DB)
                ok(len(db[GA + '/riders/r1']['canales']) == n - 1, 'Al guardar, el canal quitado desaparece del rider')
            await ctx.close()
        # ---- Ventas de merch ----
        ctx = await b.new_context(viewport={'width': 412, 'height': 900}, has_touch=True)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await entrar(pg, 'resp@mt.demo')
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('.ficha-cab'); await pg.wait_for_timeout(800)
        ok(await pg.locator('#ventas-merch:not([hidden])').count() == 0, 'Sin merch en la banda, la hoja no enseña el bloque de ventas')
        await pg.goto(APP + '#/grupo/g_acoples/merch/nuevo'); await pg.wait_for_selector('#f-merch')
        await pg.fill('[name="nombre"]', 'Camiseta logo'); await pg.fill('[name="precio"]', '20'); await pg.click('#m-tallas')
        for i, n in enumerate([5, 10, 10, 5, 2]): await pg.locator('[data-lista="variantesMerch"] .lrow').nth(i).locator('[data-f="stock"]').fill(str(n))
        await pg.click('#f-merch [type=submit]'); await pg.wait_for_selector('.merch-item')
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('#ventas-merch:not([hidden])', timeout=5000)
        await pg.click('#ventas-merch a[href$="/merch"]'); await pg.wait_for_selector('#f-ventas')
        filas = pg.locator('#f-ventas tbody tr')
        await filas.nth(0).locator('[data-vendidas]').fill('1'); await filas.nth(1).locator('[data-vendidas]').fill('3')
        ok('4 uds' in await pg.inner_text('#v-total') and '80,00' in await pg.inner_text('#v-total'), 'Total de la noche: 4 uds · 80 €')
        await pg.screenshot(path='v40_01_ventas.png')
        await pg.click('#f-ventas [type=submit]'); await pg.wait_for_selector('.ficha-cab'); await pg.wait_for_timeout(500)
        db = await pg.evaluate(DB)
        k = [x for x in db if x.startswith(GA + '/merch/') and x.count('/') == 5][0]
        st = {v['talla']: v['stock'] for v in db[k]['variantes']}
        ok(st['S'] == 4 and st['M'] == 7 and st['L'] == 10, f'El stock baja con lo vendido ({st})')
        ok(db.get(GA + '/ventasMerch/e1', {}).get('uds') == 4, 'Se guarda la ficha de ventas del concierto')
        ok('4' in await pg.inner_text('#ventas-merch') and 'Corregir ventas' in await pg.inner_text('#ventas-merch'), 'La hoja muestra lo vendido y «Corregir ventas»')
        # Corregir: M pasa de 3 a 2 → el stock de M sube 1
        await pg.click('#ventas-merch a[href$="/merch"]'); await pg.wait_for_selector('#f-ventas')
        ok(await pg.locator('#f-ventas tbody tr').nth(1).locator('[data-vendidas]').input_value() == '3', 'Al corregir se ven las cantidades apuntadas')
        await pg.locator('#f-ventas tbody tr').nth(1).locator('[data-vendidas]').fill('2')
        await pg.click('#f-ventas [type=submit]'); await pg.wait_for_selector('.ficha-cab'); await pg.wait_for_timeout(500)
        db = await pg.evaluate(DB); st = {v['talla']: v['stock'] for v in db[k]['variantes']}
        ok(st['S'] == 4 and st['M'] == 8, f'Corregir solo ajusta la diferencia ({st})')
        await pg.goto(APP + '#/grupo/g_acoples/merch'); await pg.wait_for_selector('.merch-item')
        t = await pg.inner_text('main'); ok('Vendido en conciertos' in t and '60,00' in t and '3 vendidas' in t, 'El inventario muestra lo vendido en conciertos')
        # Lector: ve las ventas, no las cambia
        await entrar(pg, 'luis@banda.demo')
        await pg.goto(APP + '#/evento/e1/merch'); await pg.wait_for_selector('#f-ventas')
        ok(await pg.locator('[data-vendidas]').count() == 0 and await pg.locator('#f-ventas [type=submit]').count() == 0, 'Miembro de la banda: ve las ventas sin poder cambiarlas')
        res = await pg.evaluate(f"""async () => {{ const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore();
            try {{ await F.setDoc(F.doc(db, '{GA}/ventasMerch/e1'), {{ eventoId: 'e1', lineas: [], updatedBy: 'luis@banda.demo' }}); return 'ESCRITO'; }} catch (e) {{ return 'denegado'; }} }}""")
        ok(res == 'denegado', 'Miembro de la banda: la base de datos no le deja cambiar las ventas')
        ok(not fallos, f'Sin errores en la página {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
