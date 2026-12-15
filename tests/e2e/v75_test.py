# v3.45: Contra rider de la sala o del festival (PDF) en la hoja de ruta
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
DB = "Object.fromEntries(window.__db)"
EV = 'oficinas/o_mt/grupos/g_acoples/eventos/e1'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
async def entrar(pg, persona):
    if await pg.locator('#demo-cambiar').count(): await pg.click('#demo-cambiar')
    else: await pg.goto(APP)
    await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{persona}"]'); await pg.wait_for_selector('.nav'); await pg.wait_for_timeout(500)
async def guardar(pg):
    await pg.click('#f-ev [type=submit]'); await pg.wait_for_url(re.compile(r'#/evento/e1$')); await pg.wait_for_timeout(900)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        for vp in [(390, 844), (844, 390), (1280, 900)]:
            ctx = await b.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=vp[0] < 1000, accept_downloads=True)
            await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
            await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
            pg = await ctx.new_page(); fallos = []
            pg.on('pageerror', lambda e: fallos.append(str(e)))
            tag = f'{vp[0]}x{vp[1]}'
            await entrar(pg, 'resp@mt.demo')
            await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#cr-caja')
            ok('Sin contra rider' in await pg.inner_text('#cr-estado'), f'{tag} Formulario: sin contra rider al empezar')
            # Un archivo que no es PDF se rechaza
            await pg.set_input_files('#cr-file', '/tmp/plano_luces.png'); await pg.wait_for_timeout(200)
            ok('Sin contra rider' in await pg.inner_text('#cr-estado'), f'{tag} Rechaza lo que no es PDF')
            await pg.set_input_files('#cr-file', '/tmp/prueba_rider.pdf'); await pg.wait_for_timeout(200)
            ok('Se adjuntará' in await pg.inner_text('#cr-estado'), f'{tag} PDF elegido, se sube al guardar')
            if vp != (1280, 900): await pg.locator('#cr-caja').screenshot(path=f'v75_form_{tag}.png', scale='css')
            await guardar(pg)
            db = await pg.evaluate(DB)
            cr = (db.get(EV) or {}).get('contraRider') or {}
            ok(cr.get('nombre') == 'prueba_rider.pdf' and cr.get('partes') == 1, f'{tag} Guardado en la hoja ({cr})')
            ok(str((db.get(EV + '/contrarider/p0') or {}).get('datos', '')).startswith('JVBER'), f'{tag} PDF guardado en trozos')
            # El integrante de banda lo ve y lo abre
            await entrar(pg, 'luis@banda.demo')
            await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('#cr-abrir')
            ok('prueba_rider.pdf' in await pg.inner_text('#tecnica-hoja'), f'{tag} El integrante ve el contra rider')
            await pg.wait_for_timeout(400)
            async with ctx.expect_page() as np: await pg.click('#cr-abrir')
            nueva = await np.value; await nueva.wait_for_timeout(300)
            ok(nueva.url.startswith('blob:'), f'{tag} Se abre directamente en otra pestaña ({nueva.url[:20]})')
            await nueva.close()
            # v3.51.1: el apartado «Rider» de esa fecha abre el contra rider de la sala (no el de la banda)
            ok(await pg.locator('#rider-hoja [data-cr-abrir]').count() == 1 and 'prueba_rider.pdf' in await pg.inner_text('#rider-hoja'), f'{tag} Apartado Rider: contra rider de la sala')
            async with ctx.expect_page() as np: await pg.click('#rider-hoja [data-cr-abrir]')
            nueva = await np.value; await nueva.wait_for_timeout(300)
            ok(nueva.url.startswith('blob:'), f'{tag} Apartado Rider: abre el PDF ({nueva.url[:20]})')
            await nueva.close()
            if vp != (1280, 900): await pg.locator('#rider-hoja').screenshot(path=f'v75_rider_{tag}.png', scale='css')
            if vp != (1280, 900): await pg.locator('#tecnica-hoja').screenshot(path=f'v75_hoja_{tag}.png', scale='css')
            # Y no puede escribirlo
            res = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore();
                try { await F.setDoc(F.doc(db, 'oficinas', 'o_mt', 'grupos', 'g_acoples', 'eventos', 'e1', 'contrarider', 'p0'), { datos: 'x', updatedBy: 'luis@banda.demo' }); return 'ESCRITO'; } catch (e) { return 'denegado'; } }""")
            ok(res == 'denegado', f'{tag} El integrante no puede cambiar el contra rider')
            # Sale en el PDF de la hoja de ruta
            await entrar(pg, 'resp@mt.demo')
            await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('#cr-abrir')
            await pg.click('[data-acc="imprimir"]'); await pg.wait_for_timeout(900)
            ok('prueba_rider.pdf' in await pg.evaluate("document.querySelector('#print')?.innerText || ''"), f'{tag} Aparece en el PDF de la hoja')
            # Quitarlo borra los trozos
            await pg.goto(APP + '#/evento/e1/editar'); await pg.reload(); await pg.wait_for_selector('#cr-quitar')
            await pg.click('#cr-quitar'); await guardar(pg)
            db = await pg.evaluate(DB)
            ok(not (db.get(EV) or {}).get('contraRider') and EV + '/contrarider/p0' not in db, f'{tag} Quitar lo borra')
            ok(not fallos, f'{tag} Sin errores JS {fallos[:2]}')
            await ctx.close()
        await b.close()
    print('ERRORES:', errores if errores else 'ninguno')
asyncio.run(main())
