# v3.34: animación de entrada con la marca de la oficina para quien ya entró (la primera vez, la de Stage Pilot)
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)

PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
# Sin __spSinIntro: aquí se quiere ver la animación. El tour sí se salta.
INIT = 'window.__spSinTour=1;window.__spDesplegado=1'

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script(INIT)
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))

        # ---------- Primera vez (v3.51): sin animación (nunca sale la de Stage Pilot) ----------
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        ok(await pg.locator('#intro').count() == 0, 'Primera vez: sin animación de Stage Pilot')

        # ---------- Entra un miembro de banda: se guarda la marca de su oficina ----------
        await pg.click('[data-p="luis@banda.demo"]'); await pg.wait_for_selector('.nav')
        await pg.click('.bienvenida [data-bv]'); await pg.wait_for_selector('.bienvenida', state='detached')
        m = await pg.evaluate("JSON.parse(localStorage.getItem('mt.introMarca'))")
        ok(m and m['nombre'] == 'MT. Cultura y Música' and m['sub'] == 'Los Acoples', 'Se guarda la marca de la oficina (con el nombre de la banda)')

        # ---------- Vuelve a abrir la app (sesión nueva): animación de la oficina ----------
        pg2 = await ctx.new_page(); pg2.on('pageerror', lambda e: fallos.append(str(e)))
        await pg2.goto(APP); await pg2.wait_for_selector('#intro .intro-of')
        txt = await pg2.inner_text('#intro')
        ok('MT. CULTURA Y MÚSICA' in txt.upper() and 'Los Acoples' in txt, 'Al volver: animación con el nombre de la oficina y la banda')
        ok('STAGE PILOT' not in txt.upper(), 'Al volver: no sale Stage Pilot')
        ok((await pg2.inner_text('#intro .intro-logo')).strip() == 'MC', 'Sin logo: iniciales de la oficina')
        try: await pg2.wait_for_function("document.title === 'MT. Cultura y Música' && !!document.getElementById('intro')", timeout=1500)
        except Exception: pass
        tit = await pg2.title(); ok(tit == 'MT. Cultura y Música', f'La pestaña ya lleva el nombre de la oficina durante la animación ({tit!r})')
        await pg2.wait_for_selector('#intro', state='detached', timeout=12000)
        await pg2.close()

        # ---------- Con logo y estética: se usan en la animación ----------
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.click('.bienvenida [data-bv]'); await pg.wait_for_selector('.bienvenida', state='detached')
        await pg.evaluate(f"""async () => {{ const db = await import('./js/db.js'); await db.guardarOficina('o_mt', {{ logoUrl: '{PX}', marca: {{ estetica: 'neon' }} }}); }}""")
        await pg.wait_for_function("(JSON.parse(localStorage.getItem('mt.introMarca')) || {}).logo?.startsWith('data:image/png')")
        pg3 = await ctx.new_page(); pg3.on('pageerror', lambda e: fallos.append(str(e)))
        await pg3.goto(APP); await pg3.wait_for_selector('#intro .intro-of')
        ok(await pg3.locator('#intro .intro-logo img').count() == 1, 'Con logo: el logo de la oficina en la animación')
        bg = await pg3.evaluate("getComputedStyle(document.getElementById('intro')).backgroundColor")
        ok(bg != 'rgb(36, 40, 45)', 'Con estética: el fondo de la animación lleva el color de la oficina')
        for w, hgt in ((390, 844), (844, 390)):
            await pg3.set_viewport_size({'width': w, 'height': hgt}); await pg3.wait_for_timeout(150)
            caja = await pg3.locator('#intro .intro-c').bounding_box()
            ok(caja and caja['x'] >= 0 and caja['x'] + caja['width'] <= w and caja['y'] + caja['height'] <= hgt, f'{w}×{hgt}: la animación cabe en pantalla')
        await pg3.screenshot(path='v65_01_intro.png')
        await pg3.close()

        # ---------- Dispositivo compartido: no se guarda ----------
        await pg.evaluate("localStorage.setItem('mt.dispositivoCompartido', 'true')")
        await pg.evaluate("""async () => { const db = await import('./js/db.js'); await db.guardarOficina('o_mt', { nombre: 'MT Compartido' }); }""")
        await pg.wait_for_function("localStorage.getItem('mt.introMarca') === null")
        ok(True, 'En un dispositivo compartido no se guarda la marca para la animación')

        # ---------- v3.34.2: «Quitar» la portada en Mi oficina no abre «Quitar de la oficina» ----------
        await pg.evaluate("localStorage.removeItem('mt.dispositivoCompartido')")
        await pg.evaluate(f"""async () => {{ const db = await import('./js/db.js'); await db.guardarOficina('o_mt', {{ portadaUrl: '{PX}' }}); }}""")
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#em-of [data-quitar-img="portada"]')
        await pg.click('#em-of [data-quitar-img="portada"]'); await pg.wait_for_timeout(300)
        ok(await pg.locator('.modal-wrap:has-text("Quitar de la oficina")').count() == 0, 'Quitar la portada no abre la ventana de quitar personas')
        ok('Sin portada' in await pg.inner_text('#em-of .portada-prev'), 'La vista previa queda sin portada')
        await pg.click('#b-guardar-marca')
        await pg.wait_for_timeout(800)
        ok(await pg.evaluate("import('./js/db.js').then((db) => !db.state.oficinas.o_mt.portadaUrl)"), 'Al guardar, la oficina se queda sin portada')

        ok(not fallos, 'Sin errores de JavaScript' + (': ' + '; '.join(fallos) if fallos else ''))
        await b.close()
    print('TODO EN VERDE' if not errores else f'{len(errores)} FALLOS')
    if errores: raise SystemExit(1)

asyncio.run(main())
