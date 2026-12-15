# v3.54: texto de la portada del rider opcional (título y datos / sin título / solo la imagen)
# y la vista previa del rider (y lo impreso) siempre en claro, aunque la app esté en modo oscuro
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
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900}, color_scheme='dark')
        await ctx.add_init_script("window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1;localStorage.setItem('mt.tema', '\"oscuro\"')")
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        ok(await pg.evaluate("document.documentElement.dataset.tema") == 'oscuro', 'La app está en modo oscuro')
        await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-previa iframe'); await pg.wait_for_timeout(1000)
        doc = "document.querySelector('#r-previa iframe').contentDocument"

        # ---------- Vista previa siempre en claro ----------
        ok(await pg.evaluate(f"{doc}.documentElement.dataset.tema") == 'claro', 'La vista previa usa el tema claro')
        fondo = await pg.evaluate(f"""(() => {{ const d = {doc}; const c = d.querySelector('.p-rider .caja') || d.querySelector('.p-rider');
            const w = d.defaultView; let e = c; while (e) {{ const b = w.getComputedStyle(e).backgroundColor; if (b && b !== 'rgba(0, 0, 0, 0)' && b !== 'transparent') return b; e = e.parentElement; }} return 'rgb(255, 255, 255)'; }})()""")
        nums = [int(x) for x in re.findall(r'\d+', fondo)[:3]]
        ok(sum(nums) / 3 > 200, f'Los bloques del rider salen claros en la vista previa ({fondo})')

        # ---------- Texto de la portada opcional ----------
        await pg.set_input_files('#r-portada', '/tmp/portada.png'); await pg.wait_for_timeout(1200)
        ok(await pg.locator('#r-d-textoPortada option').count() == 3, 'Opción «Texto de la portada» con 3 posibilidades')
        ok(await pg.evaluate(f"!!{doc}.querySelector('.p-rider-portada .prp-txt h1')"), 'De serie la portada lleva el título')
        await pg.select_option('#r-d-textoPortada', 'datos'); await pg.wait_for_timeout(700)
        ok(not await pg.evaluate(f"!!{doc}.querySelector('.p-rider-portada h1')") and await pg.evaluate(f"!!{doc}.querySelector('.p-rider-portada .prp-banda')"),
           '«Sin título»: quita el título y deja banda y temporada')
        await pg.select_option('#r-d-textoPortada', 'nada'); await pg.wait_for_timeout(700)
        ok(not await pg.evaluate(f"!!{doc}.querySelector('.p-rider-portada .prp-txt')") and await pg.evaluate(f"!!{doc}.querySelector('.p-rider-portada .prp-img')"),
           '«Solo la imagen»: la portada sale sin texto')
        await pg.click('#f-rider [type=submit]'); await pg.wait_for_url(re.compile(r'#/rider/g_acoples/r1$')); await pg.wait_for_timeout(600)
        await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-d-textoPortada')
        ok(await pg.input_value('#r-d-textoPortada') == 'nada', 'Se guarda la opción')

        # ---------- PDF: la portada sin texto y en claro aunque la app esté en oscuro ----------
        await pg.goto(APP + '#/rider/g_acoples/r1'); await pg.wait_for_selector('[data-acc="imprimir"]')
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('#print .p-rider', state='attached'); await pg.wait_for_timeout(500)
        ok(not await pg.evaluate("!!document.querySelector('#print .p-rider-portada .prp-txt')"), 'El PDF respeta «Solo la imagen»')
        await pg.evaluate("dispatchEvent(new Event('beforeprint'))")
        ok(await pg.evaluate("document.documentElement.dataset.tema") == 'claro', 'Al imprimir, la app pasa a tema claro')
        await pg.evaluate("dispatchEvent(new Event('afterprint'))")
        ok(await pg.evaluate("document.documentElement.dataset.tema") == 'oscuro', 'Después de imprimir vuelve al modo oscuro')

        # ---------- Móvil (vertical y horizontal): sin desbordes ----------
        for w, hgt in ((390, 844), (844, 390)):
            await pg.set_viewport_size({'width': w, 'height': hgt})
            await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-d-textoPortada', state='attached'); await pg.wait_for_timeout(300)
            ok(await pg.evaluate('document.documentElement.scrollWidth') <= w, f'{w}×{hgt}: el editor no se desborda')
        ok(not fallos, 'Sin errores de JavaScript' + (': ' + '; '.join(fallos) if fallos else ''))
        await b.close()
    print('\nERRORES:', errores or 'ninguno')
asyncio.run(main())
