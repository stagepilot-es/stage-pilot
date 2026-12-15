# v3.29: comentarios y sugerencias (cualquiera escribe; solo el administrador lee)
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        async def entrar(quien):
            await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{quien}"]'); await pg.wait_for_selector('.nav')
        await entrar('luis@banda.demo')
        await pg.goto(APP + '#/mas'); await pg.wait_for_selector('.menu-lista')
        ok(await pg.locator('.menu-lista a[href="#/sugerencias"]').count() == 1, 'Un lector de banda ve «Comentarios y sugerencias» en Más')
        await pg.click('.menu-lista a[href="#/sugerencias"]'); await pg.wait_for_selector('#f-sug')
        ok(await pg.locator('#buzon').count() == 0, 'El lector no ve el buzón')
        await pg.check('input[name=tipo][value=fallo]')
        await pg.fill('#f-sug textarea', 'El botón de PDF <b>no</b> va en mi iPad')
        await pg.click('#f-sug [type=submit]'); await pg.wait_for_timeout(600)
        db = await pg.evaluate('Object.fromEntries(window.__db)')
        sug = [v for k, v in db.items() if k.startswith('sugerencias/')]
        ok(len(sug) == 1 and sug[0]['email'] == 'luis@banda.demo' and sug[0]['tipo'] == 'fallo' and sug[0]['estado'] == 'nueva', 'Se guarda con su correo, el tipo y como nueva')
        r = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js'); try { await F.getDocs(F.collection({}, 'sugerencias')); return 'leido'; } catch (e) { return e.code; } }""")
        ok(r == 'permission-denied', 'Un usuario normal no puede leer las sugerencias')
        r = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js'); try { await F.setDoc(F.doc({}, 'sugerencias', 'x1'), {texto:'hola hola', tipo:'otra', email:'otro@x.demo', estado:'nueva'}); return 'escrito'; } catch (e) { return e.code; } }""")
        ok(r == 'permission-denied', 'No se puede mandar en nombre de otro')
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas'); await pg.click('[data-p="admin@demo.stagepilot"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/sugerencias'); await pg.wait_for_selector('#buzon .buzon li')
        txt = await pg.inner_text('#buzon')
        ok('Algo no funciona' in txt and 'luis@banda.demo' in txt and '<b>no</b>' in txt, 'El administrador lo ve en el buzón (texto sin interpretar como HTML)')
        await pg.click('[data-leida]'); await pg.wait_for_timeout(400)
        ok('Leída' in await pg.inner_text('#buzon'), 'Marcar como leída')
        await pg.locator('#buzon').screenshot(path='v59_buzon.png')
        await pg.click('[data-borrar]'); await pg.click('.modal .btn.danger, .modal .btn.primary'); await pg.wait_for_timeout(400)
        ok('Todavía no hay mensajes' in await pg.inner_text('#buzon'), 'Borrar')
        ok(not fallos, 'Sin errores de JavaScript' + (': ' + '; '.join(fallos[:2]) if fallos else ''))
        await b.close()
    print('ERRORES: ' + ('ninguno' if not errores else str(len(errores))))
asyncio.run(main())
