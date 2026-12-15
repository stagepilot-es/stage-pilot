# v3.13: stage plot (color del escenario, nº de leyenda propio, etiquetas que giran), orden del rider e impresión sin cabeceras del navegador
import asyncio, re, subprocess
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
DB = "Object.fromEntries(window.__db)"
RK = 'oficinas/o_mt/grupos/g_acoples/riders/r1'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1400, 'height': 900})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-plot-abrir')
        # ---- Stage plot ----
        await pg.click('#r-plot-abrir'); await pg.wait_for_selector('.sp-editor svg.plot'); await pg.wait_for_timeout(400)
        await pg.click('.sp-color[data-fondo="#16324f"]'); await pg.wait_for_timeout(200)
        suelo = await pg.evaluate("document.querySelector('.sp-editor svg.plot > g[transform^=\"translate\"] > rect').getAttribute('fill')")
        ok(suelo == '#16324f', f'Color del escenario elegido ({suelo})')
        nid = await pg.evaluate("[...document.querySelectorAll('.sp-editor .pl-item')].find(g => g.querySelector('text'))?.dataset.id")
        await pg.locator(f'.sp-editor .pl-item[data-id="{nid}"] > g').first.click(); await pg.wait_for_selector('[data-p="r"]')
        await pg.locator('[data-p="r"]').evaluate("e => { e.value = 45; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }"); await pg.wait_for_timeout(300)
        tr = await pg.evaluate(f"[...document.querySelectorAll('.sp-editor .pl-item[data-id=\"{nid}\"] > g')].map(g => g.getAttribute('transform')).filter(t => t && t.includes('rotate')).join(' | ')")
        txt_tr = await pg.evaluate(f"document.querySelector('.sp-editor .pl-item[data-id=\"{nid}\"] text').parentElement.getAttribute('transform')")
        ok('rotate(45)' in (txt_tr or ''), f'La etiqueta gira con el elemento a 45º ({txt_tr})')
        await pg.locator('[data-p="r"]').evaluate("e => { e.value = 180; e.dispatchEvent(new Event('input', { bubbles: true })); e.dispatchEvent(new Event('change', { bubbles: true })); }"); await pg.wait_for_timeout(300)
        txt_tr = await pg.evaluate(f"document.querySelector('.sp-editor .pl-item[data-id=\"{nid}\"] text').parentElement.getAttribute('transform')")
        ok('rotate(180)' in txt_tr and 'rotate(180 0' in txt_tr, f'A 180º la etiqueta se da la vuelta para que se lea ({txt_tr})')
        await pg.fill('[data-p="num"]', '7'); await pg.press('[data-p="num"]', 'Tab'); await pg.wait_for_timeout(300)
        t = await pg.inner_html('.sp-editor svg.plot')
        ok('LEYENDA' in t and re.search(r'>7</text>', t), 'Número de leyenda elegido a mano (7) en la pieza y en la leyenda')
        await pg.screenshot(path='v43_01_plot.png')
        await pg.click('#sp-listo'); await pg.wait_for_timeout(300)
        # ---- Orden del rider: el stage plot primero ----
        lis = pg.locator('#r-orden li')
        ok(await lis.count() >= 7, f'Lista de apartados para ordenar ({await lis.count()})')
        for _ in range(12):
            li = pg.locator('#r-orden li[data-k="plot"] [data-ord="-1"]')
            if await li.is_disabled(): break
            await li.click()
        ok(await pg.locator('#r-orden ol[data-fam="sonido"] li').first.get_attribute('data-k') == 'plot', 'Stage plot subido al primer puesto de Sonido')
        await pg.click('#f-rider [type=submit]'); await pg.wait_for_url(re.compile(r'#/rider/g_acoples/r1$')); await pg.wait_for_timeout(600)
        db = await pg.evaluate(DB)
        o = db[RK]['orden']; son = [o.index('sec:' + s['id']) for s in db[RK]['secciones'] if s.get('familia') == 'sonido' and 'sec:' + s['id'] in o] + [o.index('canales')]
        ok(o.index('plot') < min(son) and db[RK]['plot'].get('colorFondo') == '#16324f', 'Se guardan el orden (stage plot primero en Sonido) y el color del escenario')
        h2 = await pg.locator('.rider-cuerpo .r-familia[data-fam="sonido"] .r-fam-cuerpo section.caja > h2').first.inner_text()
        ok('Stage plot' in h2, f'El rider muestra primero el stage plot ({h2})')
        # ---- Impresión: margen 0 en la página (sin sitio para dirección, fecha ni título) y margen repetido en cada página ----
        await pg.click('[data-acc="imprimir"]') if await pg.locator('[data-acc="imprimir"]').count() else await pg.click('text=Imprimir')
        await pg.wait_for_selector('#print .p-rider'); await pg.wait_for_timeout(800)
        await pg.emulate_media(media='print')
        await pg.pdf(path='v43_rider.pdf', prefer_css_page_size=True, print_background=True)
        marg = await pg.evaluate("(() => { for (const sh of document.styleSheets) { try { for (const r of sh.cssRules) { if (r.media && [...r.media].includes('print')) for (const x of r.cssRules) if (x.type === 6 && x.style.margin === '0px') return '0'; } } catch (e) {} } return 'no'; })()")
        ok(marg == '0', 'La página se imprime con margen 0: el navegador no tiene dónde poner la dirección, la fecha ni el título')
        await pg.emulate_media(media='screen')
        n = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', '-isodates', 'v43_rider.pdf'], capture_output=True, text=True).stdout).group(1))
        bbox = subprocess.run(['pdftotext', '-bbox', 'v43_rider.pdf', '-'], capture_output=True, text=True).stdout
        paginas = bbox.split('<page ')[1:]
        def margenes(pgx):
            ys = [float(m) for m in re.findall(r'yMin="([\d.]+)"', pgx)]; xs = [float(m) for m in re.findall(r'xMin="([\d.]+)"', pgx)]
            return (min(ys) if ys else 999, min(xs) if xs else 999)
        m = [margenes(x) for x in paginas]
        ok(n >= 2 and all(y >= 30 and x >= 28 for y, x in m), f'Margen de ~14 mm arriba y ~12 mm a la izquierda en todas las páginas ({n} págs: {[(round(y), round(x)) for y, x in m]})')
        texto = subprocess.run(['pdftotext', 'v43_rider.pdf', '-'], capture_output=True, text=True).stdout
        ok('127.0.0.1' not in texto and 'http' not in texto.split('Contacto')[0][:200], 'El PDF no lleva enlaces añadidos')
        ok(not fallos, f'Sin errores {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
