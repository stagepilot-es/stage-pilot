# v3.11: arrastrar en el stage plot sigue al ratón, plano técnico (cotas, orientación, escala) y medidas en cada subida de archivo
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
        for vp, toque in [({'width': 1400, 'height': 900}, False), ({'width': 844, 'height': 390}, True)]:
            ctx = await b.new_context(viewport=vp, has_touch=toque)
            await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
            await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
            pg = await ctx.new_page(); fallos = []
            pg.on('pageerror', lambda e: fallos.append(str(e)))
            await pg.goto(APP); await pg.wait_for_selector('.personas')
            await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
            await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-plot-abrir')
            await pg.click('#r-plot-abrir'); await pg.wait_for_selector('.sp-editor svg.plot'); await pg.wait_for_timeout(500)
            sel = '.sp-editor .pl-item'
            nid = await pg.evaluate(f"document.querySelector('{sel}').dataset.id")
            it = pg.locator(f'{sel}[data-id="{nid}"] > g').first
            bx = await it.bounding_box(); cx, cy = bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2
            await pg.mouse.move(cx, cy); await pg.mouse.down()
            dx, dy = (120, 50) if vp['width'] > 900 else (60, 25)
            for k in range(1, 13): await pg.mouse.move(cx + dx * k / 12, cy + dy * k / 12); await pg.wait_for_timeout(16)
            bx2 = await pg.locator(f'{sel}[data-id="{nid}"] > g').first.bounding_box(); await pg.mouse.up()
            c2 = (bx2['x'] + bx2['width'] / 2, bx2['y'] + bx2['height'] / 2)
            err = max(abs(c2[0] - (cx + dx)), abs(c2[1] - (cy + dy)))
            ok(err <= 14, f'{vp["width"]}px: el elemento sigue al ratón al arrastrar (desfase {err:.0f} px)')
            if vp['width'] > 900:
                t = await pg.locator('.sp-editor svg.plot').inner_html()
                ok(all(x in t for x in ['FONDO DEL ESCENARIO', 'IZQUIERDA', 'DERECHA', 'PÚBLICO', 'vista desde el público']) and re.search(r'\d+,00 m', t), 'Plano: cotas, fondo, boca, izquierda/derecha desde el público')
                await pg.keyboard.press('Escape'); await pg.mouse.click(5, 300); await pg.wait_for_timeout(200)
                if await pg.locator('[data-pl="tema"]').count() == 0: await pg.locator('.sp-editor .pl-item').first.click(); await pg.keyboard.press('Escape')
                await pg.locator('[data-pl="tema"]').evaluate("e => { e.value = 'claro'; e.dispatchEvent(new Event('change', { bubbles: true })); e.dispatchEvent(new Event('input', { bubbles: true })); }"); await pg.wait_for_timeout(300)
                fondo = await pg.evaluate("getComputedStyle(document.querySelector('.sp-editor svg.plot rect')).fill || document.querySelector('.sp-editor svg.plot rect').getAttribute('fill')")
                ok('255' in fondo or fondo.lower() == '#ffffff', f'Estilo «Plano técnico»: papel blanco ({fondo})')
                pal = await pg.evaluate("getComputedStyle(document.querySelector('.sp-elem')).backgroundColor")
                ok(pal in ('rgb(255, 255, 255)', 'rgb(244, 245, 247)'), f'Paleta de elementos en estilo técnico ({pal})')
                await pg.screenshot(path='v41_01_editor.png')
            ok(not fallos, f'Sin errores {fallos[:2]}')
            await ctx.close()
        # Medidas recomendadas y aviso de imagen pequeña
        ctx = await b.new_context(viewport={'width': 412, 'height': 900}, has_touch=True)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page()
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/grupo/g_acoples/editar'); await pg.wait_for_selector('#f-gr')
        m = await pg.locator('#em-gr .medidas').all_inner_texts()
        ok(len(m) == 2 and '512 × 512' in m[0] and '1200 × 480' in m[1], 'Banda: medidas recomendadas del logo y la portada')
        await pg.set_input_files('#em-gr [data-subir="portada"]', '/tmp/plano_luces.png'); await pg.wait_for_timeout(800)
        avisos = ' | '.join(await pg.locator('#toasts .toast').all_inner_texts())
        ok('borrosa' in avisos and '120 × 80' in avisos, f'Aviso si la imagen es más pequeña de lo recomendado ({avisos[:90]})')
        ok(await pg.locator('#dni-form .medidas').count() == 1, 'DNI: medidas recomendadas de la foto')
        await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-adj', state='attached')
        ok(await pg.locator('.medidas:has-text("PDF de hasta 5 MB")').count() == 2, 'Rider: medidas de adjuntos y del PDF')
        await pg.goto(APP + '#/grupo/g_acoples/merch/nuevo'); await pg.wait_for_selector('#f-merch')
        ok('800 × 800' in await pg.inner_text('#f-merch .medidas'), 'Merch: medidas recomendadas de la foto')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#em-of', timeout=5000)
        ok(await pg.locator('#em-of .medidas').count() == 2, 'Oficina: medidas recomendadas del logo y la portada')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
