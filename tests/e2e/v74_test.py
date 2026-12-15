# v3.44: Apariencia personal del integrante de banda (colores, letra y alineación); empieza con la de la oficina
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
DB = "Object.fromEntries(window.__db)"
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
async def entrar(pg, persona):
    if await pg.locator('#demo-cambiar').count(): await pg.click('#demo-cambiar')
    else: await pg.goto(APP)
    await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{persona}"]'); await pg.wait_for_selector('.nav'); await pg.wait_for_timeout(500)
VAR = "(k) => getComputedStyle(document.documentElement).getPropertyValue(k).trim()"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        for vp in [(390, 844), (844, 390), (1280, 900)]:
            ctx = await b.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=vp[0] < 1000)
            await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
            await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
            pg = await ctx.new_page(); fallos = []
            pg.on('pageerror', lambda e: fallos.append(str(e)))
            tag = f'{vp[0]}x{vp[1]}'
            await entrar(pg, 'luis@banda.demo')
            acentoOf = await pg.evaluate(f"({VAR})('--cinta')")
            await pg.goto(APP + '#/ajustes'); await pg.wait_for_selector('#a-marca')
            ok(await pg.locator('#a-marca .marca-imgs').count() == 0, f'{tag} Integrante: «Mi apariencia» sin logo ni portada')
            ok(await pg.locator('#a-mia-oficina[hidden]').count() == 1, f'{tag} Empieza con la de la oficina')
            await pg.click('#a-marca [data-estetica="neon"]')
            await pg.select_option('#a-marca [data-letra]', 'clasica'); await pg.select_option('#a-marca [data-alinear]', 'justificado')
            await pg.click('#a-mia-guardar'); await pg.wait_for_timeout(600)
            db = await pg.evaluate(DB)
            ap = (db.get('usuarios/luis@banda.demo') or {}).get('apariencia') or {}
            ok(ap.get('estetica') == 'neon' and ap.get('letra') == 'clasica' and ap.get('alinear') == 'justificado', f'{tag} Guardada en su ficha ({ap.get("estetica")}, {ap.get("letra")})')
            ok((await pg.evaluate(f"({VAR})('--cinta')")).lower() == '#ff3fa4', f'{tag} La app cambia a sus colores')
            ok('Georgia' in await pg.evaluate(f"({VAR})('--letra')"), f'{tag} La app usa su letra')
            if vp == (390, 844) or vp == (844, 390):
                await pg.locator('#a-mia').screenshot(path=f'v74_{tag}.png', scale='css')
            # Volver a la de la oficina
            await pg.wait_for_selector('#a-mia-oficina:not([hidden])'); await pg.click('#a-mia-oficina'); await pg.wait_for_timeout(600)
            db = await pg.evaluate(DB)
            ok((db.get('usuarios/luis@banda.demo') or {}).get('apariencia') is None, f'{tag} «Volver a la de la oficina» borra la suya')
            ok((await pg.evaluate(f"({VAR})('--cinta')")).lower() == acentoOf.lower(), f'{tag} Vuelven los colores de la oficina')
            # La oficina no ve «Mi apariencia»
            await entrar(pg, 'resp@mt.demo'); await pg.goto(APP + '#/ajustes'); await pg.wait_for_timeout(600)
            ok(await pg.locator('#a-marca').count() == 0, f'{tag} El responsable de oficina no tiene apariencia personal')
            # Nadie puede escribir la apariencia de otro
            res = await pg.evaluate("""async () => { const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore();
                try { await F.setDoc(F.doc(db, 'usuarios', 'luis@banda.demo'), { apariencia: { letra: 'neutra' } }, { merge: true }); return 'ESCRITO'; } catch (e) { return 'denegado'; } }""")
            ok(res == 'denegado', f'{tag} No se puede cambiar la apariencia de otra persona')
            ok(not fallos, f'{tag} Sin errores JS {fallos[:2]}')
            await ctx.close()
        await b.close()
    print('ERRORES:', errores if errores else 'ninguno')
asyncio.run(main())
