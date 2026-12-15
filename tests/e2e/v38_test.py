# v3.8: DNI de los miembros (número, caducidad y foto de las dos caras), solo para la oficina y quien edita la banda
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
        ctx = await b.new_context(viewport={'width': 412, 'height': 900}, has_touch=True)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await entrar(pg, 'resp@mt.demo')
        # Guardar la banda una vez da a cada miembro su identificador
        await pg.goto(APP + '#/grupo/g_acoples/editar'); await pg.wait_for_selector('#f-gr')
        ok(await pg.locator('#dni-form').count() == 1, 'Editar banda: bloque de DNI (oficina)')
        await pg.click('#f-gr [type=submit]'); await pg.wait_for_selector('#dni-banda'); await pg.wait_for_timeout(600)
        db = await pg.evaluate(DB); ms = db[GA]['miembros']
        ok(all(re.fullmatch(r'[a-z0-9]{4,20}', m.get('id', '')) for m in ms), 'Cada miembro tiene su identificador al guardar')
        ana = ms[0]['id']
        fila = pg.locator(f'#dni-banda [data-mid="{ana}"]')
        await fila.locator('[data-dni="numero"]').fill('12345678z'); await fila.locator('[data-dni="numero"]').press('Tab'); await pg.wait_for_timeout(300)
        await fila.locator('[data-dni="caducidad"]').fill('2030-05-01'); await fila.locator('[data-dni="caducidad"]').press('Tab'); await pg.wait_for_timeout(300)
        await fila.locator('[data-lado="anverso"] [data-subir]').set_input_files('/tmp/plano_luces.png'); await pg.wait_for_timeout(1200)
        await pg.locator(f'#dni-banda [data-mid="{ana}"] [data-lado="reverso"] [data-subir]').set_input_files('/tmp/logo.png'); await pg.wait_for_timeout(1200)
        db = await pg.evaluate(DB); d = db.get(f'{GA}/dni/{ana}', {})
        ok(d.get('numero') == '12345678Z' and d.get('caducidad') == '2030-05-01', 'Se guardan número (en mayúsculas) y caducidad')
        cara = db.get(f'{GA}/dni/{ana}/caras/anverso', {}).get('datos', '')
        ok(d.get('anverso') and d.get('reverso') and cara.startswith('data:image/jpeg;base64,'), 'Se guardan las dos caras como JPEG')
        ok(await pg.locator(f'#dni-banda [data-mid="{ana}"] .dni-ok').count() == 1 and await pg.locator(f'#dni-banda [data-mid="{ana}"] .dni-mini img').count() == 2, 'Ficha: «Completo» y miniaturas de las dos caras')
        await pg.locator(f'#dni-banda [data-mid="{ana}"] [data-lado="anverso"] [data-ver]').click(); await pg.wait_for_selector('.modal .dni-grande')
        ok(True, 'Tocar la miniatura abre la foto en grande')
        await pg.screenshot(path='v38_01_dni.png'); await pg.click('.modal .btn'); await pg.wait_for_timeout(200)
        # Editora de banda: lo ve y lo cambia
        await entrar(pg, 'ana@banda.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_timeout(900)
        ok(await pg.locator('#dni-banda').count() == 1 and await pg.locator('#dni-banda [data-dni="numero"]').count() >= 1, 'Editora de banda: ve y puede editar el DNI')
        # Consulta: lo ve, no lo cambia
        await entrar(pg, 'consulta@mt.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_timeout(900)
        ok(await pg.locator('#dni-banda').count() == 1 and await pg.locator('#dni-banda [data-dni]').count() == 0 and await pg.locator('#dni-banda [data-subir]').count() == 0 and '12345678Z' in await pg.inner_text('#dni-banda'), 'Consulta de oficina: lo ve sin poder cambiarlo')
        # Miembro lector: ni lo ve ni puede leerlo de la base de datos
        await entrar(pg, 'luis@banda.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_timeout(900)
        ok(await pg.locator('#dni-banda').count() == 0, 'Miembro de la banda: no ve el bloque de DNI')
        leido = await pg.evaluate(f"""async () => {{ const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore();
            try {{ const s = await F.getDoc(F.doc(db, '{GA}/dni/{ana}/caras/anverso')); return s.exists() ? 'LEIDO' : 'vacio'; }} catch (e) {{ return 'denegado'; }} }}""")
        ok(leido == 'denegado', f'Miembro de la banda: la base de datos le niega la foto ({leido})')
        # Quitar a una persona de la banda borra su DNI
        await entrar(pg, 'resp@mt.demo')
        await pg.goto(APP + '#/grupo/g_acoples/editar'); await pg.wait_for_selector('#f-gr')
        await pg.locator('[data-lista="miembros"] .lrow').first.locator('[data-del]').click()
        await pg.click('#f-gr [type=submit]'); await pg.wait_for_selector('#dni-banda'); await pg.wait_for_timeout(800)
        db = await pg.evaluate(DB)
        ok(f'{GA}/dni/{ana}' not in db and f'{GA}/dni/{ana}/caras/anverso' not in db, 'Al quitar a una persona se borra su DNI')
        ok(not fallos, f'Sin errores en la página {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
