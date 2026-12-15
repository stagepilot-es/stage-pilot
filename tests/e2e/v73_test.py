# v3.43: Directorio en el menú de la banda, pestañas por banda para la oficina y directorio de la oficina compartido (solo lectura)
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
        # --- Luis: Directorio en el menú, abre el de su banda
        await entrar(pg, 'luis@banda.demo')
        ok(await pg.locator('.nav a[data-nav="directorio"]:not([hidden])').count() == 1, 'Integrante: «Directorio» en el menú de abajo')
        await pg.click('.nav a[data-nav="directorio"]'); await pg.wait_for_timeout(600)
        ok('Directorio de Los Acoples' in await pg.inner_text('.pagina'), 'Abre el directorio de su banda')
        ok(await pg.locator('a.btn.primary[href*="directorio/nuevo?banda=g_acoples"]').count() >= 1, 'Puede añadir sitios a su banda')
        ok(await pg.locator('.pestanas a[href*="oficina="]').count() == 0, 'Sin compartir: no ve el directorio de la oficina')
        res = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore();
            try { await F.getDocs(F.collection(db, 'oficinas/o_mt/directorio')); return 'LEIDO'; } catch (e) { return 'denegado'; } }""")
        ok(res == 'denegado', 'Sin compartir: la base de datos no le deja leerlo')
        # --- Responsable: pestañas y compartir
        await entrar(pg, 'resp@mt.demo')
        await pg.goto(APP + '#/directorio'); await pg.wait_for_selector('.pestanas')
        tabs = await pg.eval_on_selector_all('.pestanas a', 'els => els.map(e => e.textContent.trim())')
        ok(tabs[0] == 'Oficina' and 'Los Acoples' in tabs, f'La oficina ve su directorio y el de cada banda ({tabs})')
        await pg.click('#d-compartir summary'); await pg.check('[data-compartir="g_acoples"]'); await pg.wait_for_timeout(500)
        db = await pg.evaluate(DB)
        ok(db[GA].get('dirOficina') is True, 'Compartido con Los Acoples')
        await pg.screenshot(path='v73_01_oficina.png')
        # --- Luis ya lo ve, solo lectura
        await entrar(pg, 'luis@banda.demo')
        await pg.goto(APP + '#/directorio'); await pg.wait_for_selector('.pestanas a[href*="oficina="]')
        await pg.click('.pestanas a[href*="oficina="]'); await pg.wait_for_timeout(600)
        txt = await pg.inner_text('.pagina')
        ok('solo para consultar' in txt and await pg.locator('.tarjeta.dir').count() > 0, 'Ve las fichas de la oficina')
        ok(await pg.locator('a.btn.primary[href*="nuevo"]').count() == 0, 'No puede añadir al de la oficina')
        await pg.locator('.tarjeta.dir').first.click(); await pg.wait_for_timeout(500)
        ok(await pg.locator('a[href*="/editar"]').count() == 0 and await pg.locator('#f-nota').count() == 0, 'Ficha de la oficina: sin editar ni notas')
        await pg.screenshot(path='v73_02_banda.png')
        res = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore();
            try { await F.setDoc(F.doc(db, 'oficinas/o_mt/directorio/x1'), { nombre: 'x', updatedBy: 'luis@banda.demo' }); return 'ESCRITO'; } catch (e) { return 'denegado'; } }""")
        ok(res == 'denegado', 'La base de datos no le deja escribir en el de la oficina')
        res = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore();
            try { await F.updateDoc(F.doc(db, 'oficinas/o_mt/grupos/g_acoples'), { dirOficina: false, updatedBy: 'luis@banda.demo' }); return 'ESCRITO'; } catch (e) { return 'denegado'; } }""")
        ok(res == 'denegado', 'Un integrante no puede cambiar si se comparte')
        # --- Se deja de compartir
        await entrar(pg, 'resp@mt.demo')
        await pg.goto(APP + '#/directorio'); await pg.wait_for_selector('#d-compartir')
        await pg.click('#d-compartir summary'); await pg.uncheck('[data-compartir="g_acoples"]'); await pg.wait_for_timeout(500)
        await entrar(pg, 'luis@banda.demo')
        await pg.goto(APP + '#/directorio'); await pg.wait_for_timeout(700)
        ok(await pg.locator('.pestanas a[href*="oficina="]').count() == 0, 'Al dejar de compartir ya no lo ve')
        ok(not fallos, f'Sin errores JS {fallos[:2]}')
        await b.close()
    print('TODO EN VERDE' if not errores else f'FALLOS: {len(errores)}')
asyncio.run(main())
