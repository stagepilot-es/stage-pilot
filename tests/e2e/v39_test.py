# v3.9: rooming de la banda (y copiarlo a la hoja de ruta) y base de datos de merchandising con coste privado
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME, SIN_COMPARTIR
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
        ctx = await b.new_context(viewport={'width': 412, 'height': 900}, has_touch=True, accept_downloads=True); await ctx.add_init_script(SIN_COMPARTIR)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await entrar(pg, 'resp@mt.demo')
        # ---- Rooming ----
        await pg.goto(APP + '#/grupo/g_acoples/editar'); await pg.wait_for_selector('#f-gr')
        lst = '[data-lista="rooming"]'
        for i, (tipo, quien) in enumerate([('twin', 'Ana y Luis'), ('individual', 'Rober')]):
            await pg.click(f'{lst} [data-add]'); fila = pg.locator(f'{lst} .lrow').nth(i)
            await fila.locator('[data-f="tipo"]').select_option(tipo); await fila.locator('[data-f="ocupantes"]').fill(quien)
        await pg.locator(f'{lst} .lrow').nth(1).locator('[data-f="notas"]').fill('Planta baja')
        await pg.click('#f-gr [type=submit]'); await pg.wait_for_selector('#rooming-banda'); await pg.wait_for_timeout(400)
        db = await pg.evaluate(DB)
        ok(len(db[GA].get('rooming', [])) == 2 and db[GA]['rooming'][0]['tipo'] == 'twin', 'Rooming guardado en la banda')
        t = await pg.inner_text('#rooming-banda'); ok('Twin' in t and 'Ana y Luis' in t and 'Planta baja' in t, 'Ficha de la banda: bloque Rooming')
        await pg.goto(APP + '#/evento/nuevo'); await pg.wait_for_selector('#f-ev')
        await pg.select_option('#f-ev [name="grupoId"]', 'g_acoples'); await pg.click('#b-rooming'); await pg.wait_for_timeout(200)
        habs = await pg.locator('[data-lista="habitaciones"] .lrow').count()
        v = await pg.locator('[data-lista="habitaciones"] .lrow').nth(1).locator('[data-f="nombre"]').input_value()
        ok(habs == 2 and 'Rober' in v and 'Planta baja' in v, f'Hoja de ruta: «Copiar rooming de la banda» rellena las habitaciones ({habs})')
        # ---- Merchandising ----
        await pg.goto(APP + '#/grupo/g_acoples/merch'); await pg.wait_for_selector('.vacio a[href$="/merch/nuevo"]')
        ok(True, 'Merch vacío ofrece «Añadir el primero»')
        await pg.click('.titulo-fila a.btn.primary'); await pg.wait_for_selector('#f-merch')
        await pg.fill('[name="nombre"]', 'Camiseta gira 2026'); await pg.fill('[name="precio"]', '20'); await pg.click('#m-tallas')
        filas = pg.locator('[data-lista="variantesMerch"] .lrow')
        ok(await filas.count() == 5, 'Botón de tallas de camiseta: S, M, L, XL, XXL')
        for i, n in enumerate([2, 10, 12, 8, 4]): await filas.nth(i).locator('[data-f="stock"]').fill(str(n))
        await pg.fill('[name="priv.coste"]', '6'); await pg.fill('[name="priv.proveedor"]', 'Serigrafía Norte')
        await pg.set_input_files('#m-foto', '/tmp/logo.png'); await pg.wait_for_selector('#m-foto-prev img')
        await pg.click('#f-merch [type=submit]'); await pg.wait_for_selector('.merch-item'); await pg.wait_for_timeout(300)
        db = await pg.evaluate(DB)
        k = [x for x in db if x.startswith(GA + '/merch/') and x.count('/') == 5][0]
        it = db[k]; cos = db.get(k + '/privado/coste', {})
        ok(it['precio'] == 20 and sum(v['stock'] for v in it['variantes']) == 36 and it['foto'].startswith('data:image/jpeg') and 'coste' not in it, 'Producto guardado (precio, stock por talla, foto) sin el coste dentro')
        ok(cos.get('coste') == 6 and cos.get('proveedor') == 'Serigrafía Norte', 'Coste y proveedor guardados aparte (privado)')
        t = await pg.inner_text('main')
        ok('36' in t and '720,00' in t and '216,00' in t and 'Margen' in t, 'Resumen: unidades, valor a precio de venta, coste y margen')
        ok(await pg.locator('.merch-talla.bajo').count() == 1 and 'stock bajo' in t, 'Tallas con poco stock marcadas (S=2, aviso con 3 o menos)')
        await pg.click('.menu-acc summary')
        async with pg.expect_download() as dl: await pg.click('#m-csv')
        ok((await dl.value).suggested_filename.endswith('.csv'), 'Exportar inventario a CSV')
        await pg.screenshot(path='v39_01_merch.png')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_timeout(800)
        ok('1 producto' in await pg.inner_text('#merch-banda'), 'Ficha de la banda: resumen del merch')
        # Lector: ve el inventario, sin coste ni edición; la base de datos le niega el coste
        await entrar(pg, 'luis@banda.demo')
        await pg.goto(APP + '#/grupo/g_acoples/merch'); await pg.wait_for_selector('.merch-item')
        t = await pg.inner_text('main')
        ok('Camiseta gira 2026' in t and 'Coste' not in t and 'Margen' not in t and await pg.locator('.titulo-fila a.btn.primary').count() == 0, 'Miembro de la banda: ve productos y stock, sin coste ni botón Nuevo')
        res = await pg.evaluate(f"""async () => {{ const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore(); const out = {{}};
            try {{ await F.getDoc(F.doc(db, '{k}/privado/coste')); out.leer = 'LEIDO'; }} catch (e) {{ out.leer = 'denegado'; }}
            try {{ await F.setDoc(F.doc(db, '{k}'), {{ nombre: 'x', updatedBy: 'luis@banda.demo' }}); out.escribir = 'ESCRITO'; }} catch (e) {{ out.escribir = 'denegado'; }}
            return out; }}""")
        ok(res == {'leer': 'denegado', 'escribir': 'denegado'}, f'Miembro de la banda: la base de datos le niega el coste y cambiar productos ({res})')
        # Editora de banda: puede editar
        await entrar(pg, 'ana@banda.demo')
        await pg.goto(APP + '#/grupo/g_acoples/merch'); await pg.wait_for_selector('.merch-item')
        await pg.click('.merch-item'); await pg.wait_for_selector('#f-merch'); await pg.wait_for_timeout(300)
        ok(await pg.input_value('[name="priv.coste"]') == '6', 'Editora de banda: edita el producto y ve el coste')
        ok(not fallos, f'Sin errores en la página {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
