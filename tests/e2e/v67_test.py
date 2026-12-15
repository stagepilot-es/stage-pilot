# v3.38: letra y alineación elegibles en la estética de la oficina (toda la app y los PDF), el rider con su
# propia elección (mismas opciones) y PDF iguales se descarguen desde donde se descarguen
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
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        letra = lambda sel: pg.eval_on_selector(sel, 'e => getComputedStyle(e).fontFamily')
        alin = lambda sel: pg.eval_on_selector(sel, 'e => getComputedStyle(e).textAlign')

        # ---------- Estética de la oficina: letra y alineación ----------
        ok('Fira Sans' in await letra('body'), 'De serie: Fira Sans')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#em-of [data-letra]')
        n_letras = await pg.locator('#em-of [data-letra] option').count(); n_alin = await pg.locator('#em-of [data-alinear] option').count()
        ok(n_letras == 5 and n_alin == 4, f'Lista de letras ({n_letras}) y de alineaciones ({n_alin})')
        await pg.select_option('#em-of [data-letra]', 'clasica'); await pg.select_option('#em-of [data-alinear]', 'justificado')
        ok('Georgia' in await letra('#em-of .mv-texto') and await alin('#em-of .mv-texto') == 'justify', 'La vista previa muestra la letra y la alineación')
        await pg.click('#b-guardar-marca'); await pg.wait_for_timeout(600)
        ok('Georgia' in await letra('body'), 'La letra elegida se aplica a toda la app')
        for ruta, sel in (('#/', '.pagina'), ('#/grupos', '.pagina'), ('#/riders', '.pagina'), ('#/recursos', '.pagina'), ('#/directorio', '.pagina'), ('#/ajustes', '.pagina'), ('#/evento/e1', '.pagina')):
            await pg.goto(APP + ruta); await pg.wait_for_selector(sel); await pg.wait_for_timeout(150)
            ok(await alin(sel) == 'justify' and 'Georgia' in await letra(sel), f'{ruta}: misma letra y alineación')
        await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#f-ev input:not([type=hidden])')
        ok(await alin('#f-ev input:not([type=hidden])') in ('start', 'left'), 'Los campos del formulario no se justifican')
        await pg.reload(); await pg.wait_for_selector('#f-ev input:not([type=hidden])')
        ok('Georgia' in await letra('body'), 'Se mantiene al volver a abrir la app')

        # ---------- PDF de la hoja de ruta: igual desde la hoja y desde el tour book ----------
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('[data-acc="imprimir"]')
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('#print .p-hoja')
        hoja1 = await pg.eval_on_selector('#print .p-hoja', 'e => e.outerHTML')
        ok('Georgia' in await letra('#print .p-hoja') and await alin('#print .p-hoja') == 'justify', 'El PDF lleva la letra y la alineación de la oficina')
        await pg.click('.cerrar-print')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#b-tourbook')
        await pg.click('#b-tourbook'); await pg.wait_for_selector('#print .p-hoja')
        hojas = await pg.eval_on_selector_all('#print .p-hoja', 'l => l.map(e => e.outerHTML)')
        ok(hoja1 in hojas, f'La hoja de ruta sale igual desde la hoja y desde el tour book ({len(hojas)} hojas)')
        ok(await pg.locator('#print .p-hoja .p2-of').count() == len(hojas), 'Todas con la misma cabecera de la oficina')
        await pg.click('.cerrar-print')

        # ---------- Rider: su propia letra y alineación (mismas opciones) ----------
        await pg.goto(APP + '#/rider/g_acoples/r1'); await pg.wait_for_selector('.rider-cuerpo .r-texto')
        ok('Georgia' in await letra('.rider-cuerpo .r-texto'), 'El rider usa de serie la letra de la oficina')
        ok(await alin('.rider-cuerpo .r-texto') == 'justify', 'Los riders siguen justificados como hasta ahora')
        await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-alinear')
        ok(await pg.locator('#r-letra option').count() == n_letras + 1 and await pg.locator('#r-alinear option').count() == n_alin + 1, 'El rider ofrece las mismas opciones más «La de la oficina»')
        await pg.select_option('#r-letra', 'legible'); await pg.select_option('#r-alinear', 'centrado')
        await pg.click('#f-rider [type=submit]'); await pg.wait_for_url(re.compile(r'#/rider/g_acoples/r1$')); await pg.wait_for_selector('.rider-cuerpo .r-texto')
        ok('Verdana' in await letra('.rider-cuerpo .r-texto') and await alin('.rider-cuerpo .r-texto') == 'center', 'El rider usa su propia letra y alineación')
        ok('Georgia' in await letra('.ficha-cab'), 'El resto de la página sigue con la de la oficina')

        # ---------- PDF del rider: igual desde la app y desde el enlace del técnico ----------
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('#print .p-rider')
        await pg.wait_for_timeout(500)
        txt_app = await pg.inner_text('#print .p-rider')
        ok('Verdana' in await letra('#print .p-rider .r-texto'), 'El PDF del rider lleva su letra')
        await pg.click('.cerrar-print')
        if await pg.locator('[data-tec="crear"]').count(): await pg.click('[data-tec="crear"]')
        await pg.wait_for_selector('#tec-url')
        url = (await pg.input_value('#tec-url')).replace('http://localhost:8765', 'http://127.0.0.1:8766')
        usuario = await pg.evaluate("localStorage.getItem('sp.demo.user')")
        await pg.evaluate("localStorage.removeItem('sp.demo.user')")
        tp = await ctx.new_page(); tp.on('pageerror', lambda e: fallos.append(str(e)))
        await tp.goto(url); await tp.wait_for_selector('#pm h1'); await tp.wait_for_selector('#print .p-rider', state='attached')
        ok('Verdana' in await tp.eval_on_selector('#pm .r-texto', 'e => getComputedStyle(e).fontFamily'), 'El técnico ve el rider con su letra')
        await tp.click('#tec-imprimir'); await tp.wait_for_timeout(300)
        txt_tec = await tp.inner_text('#print .p-rider')
        norm = lambda t: re.sub(r'\s+', ' ', t).strip()
        ok(norm(txt_app) == norm(txt_tec), 'El PDF del rider sale igual desde la app y desde el enlace del técnico')
        ok(await tp.locator('#print .p-rider .p2-of').count() == 1, 'Con la cabecera de la oficina')
        await tp.close(); await pg.evaluate(f"localStorage.setItem('sp.demo.user', {usuario!r})")

        # ---------- Sin desbordes en móvil (vertical y horizontal) ----------
        for w, hgt in ((390, 844), (844, 390)):
            await pg.set_viewport_size({'width': w, 'height': hgt})
            for ruta in ('#/oficina', '#/rider/g_acoples/r1'):
                await pg.goto(APP + ruta); await pg.wait_for_selector('.pagina'); await pg.wait_for_timeout(200)
                ok(await pg.evaluate('document.documentElement.scrollWidth') <= w, f'{w}×{hgt} {ruta}: no se desborda')

        ok(not fallos, 'Sin errores de JavaScript' + (': ' + '; '.join(fallos) if fallos else ''))
        await b.close()
    print('TODO EN VERDE' if not errores else f'{len(errores)} FALLOS')
    if errores: raise SystemExit(1)

asyncio.run(main())
