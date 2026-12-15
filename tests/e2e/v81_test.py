# v3.50: rider con portada (imagen), título y subtítulo, opciones de diseño del PDF, apartados fuera del PDF,
# pie «Página N de M · banda · oficina» en todas las páginas y vista previa del PDF en el editor.
import asyncio, re, subprocess, tempfile, os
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
        await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-previa iframe'); await pg.wait_for_timeout(1000)
        doc = "document.querySelector('#r-previa iframe').contentDocument"
        ok(await pg.evaluate(f"!!{doc}.querySelector('.p-rider .p-cab h1')"), 'La vista previa pinta el rider')
        # Título y subtítulo: la vista previa se pone al día
        await pg.fill('#r-titulo', 'Rider técnico 2027'); await pg.fill('#r-subtitulo', 'Gira de salas'); await pg.wait_for_timeout(700)
        t = await pg.evaluate(f"{doc}.querySelector('.p-cab h1').textContent")
        ok(t == 'Rider técnico 2027', f'Título en la vista previa: «{t}»')
        # Portada con imagen
        await pg.set_input_files('#r-portada', '/tmp/portada.png'); await pg.wait_for_timeout(1200)
        ok(await pg.input_value('#r-d-portada') == 'si', 'Al elegir imagen, la portada se activa')
        ok(await pg.evaluate(f"!!{doc}.querySelector('.p-rider-portada .prp-img img')"), 'La portada con su imagen sale en la vista previa')
        # Diseño: tamaño de letra y familias en página nueva
        await pg.select_option('#r-d-tamano', 'grande'); await pg.select_option('#r-d-familias', 'pagina'); await pg.select_option('#r-d-estilo', 'cebra'); await pg.wait_for_timeout(700)
        cl = await pg.evaluate(f"{doc}.querySelector('.p-rider').className")
        ok('rz-grande' in cl and 'rf-pagina' in cl and 'p2t-cebra' in cl, f'Opciones de diseño en la vista previa: {cl}')
        # Quitar el stage plot del PDF
        await pg.uncheck('[data-pdf-ver="plot"]'); await pg.wait_for_timeout(700)
        ok(not await pg.evaluate(f"!!{doc}.querySelector('.sp-vista')"), 'El stage plot quitado no sale en la vista previa')
        pie = await pg.text_content('#r-previa-pie')
        ok('Los Acoples' in pie and 'MT' in pie, f'Pie anunciado: «{pie}»')
        await pg.click('[type=submit]'); await pg.wait_for_selector('[data-acc="imprimir"]'); await pg.wait_for_timeout(800)
        ok(await pg.evaluate("!document.querySelector('.rider-cuerpo [data-adj-img]') || ![...document.querySelectorAll('.rider-cuerpo .adj-sec h2')].some((x) => /portada/i.test(x.textContent))"), 'La portada no sale como plano en la ficha')
        ok(await pg.evaluate("!!document.querySelector('.rider-cuerpo .sp-vista')"), 'En la app el stage plot sigue saliendo')
        # PDF: portada, título, pie en todas las páginas
        await pg.evaluate("window.__SP_DEMO = false; window.print = () => { window.__t = document.title; }")
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_timeout(2500)
        ok(await pg.evaluate("!!document.querySelector('#print .p-rider-portada .prp-img img')"), 'El PDF lleva la imagen de portada')
        await pg.emulate_media(media='print')
        f = os.path.join(tempfile.gettempdir(), 'rider_v81.pdf'); await pg.pdf(path=f, format='A4', prefer_css_page_size=True)
        txt = subprocess.run(['pdftotext', '-layout', f, '-'], capture_output=True, text=True).stdout
        paginas = txt.count('\f') or 1
        pies = re.findall(r'Página (\d+) de (\d+) · Los Acoples · MT\. Cultura y Música', txt)
        ok(len(pies) >= paginas and len(pies) >= 2, f'Pie con número, banda y oficina en todas las páginas ({len(pies)} de {paginas})')
        ok('Rider técnico 2027' in txt and 'Gira de salas' in txt, 'Título y subtítulo en el PDF')
        ok('stage plot' not in txt.lower(), 'El stage plot quitado no sale en el PDF')
        # El enlace del técnico copia el diseño
        n = await pg.evaluate("import('./js/rider-cuerpo.js').then((m) => m.disenoRider({ diseno: { tamano: 'xx', portada: 'si' } }))")
        ok(n['tamano'] == 'normal' and n['portada'] == 'si', f'Valores fuera de la lista se ignoran: {n}')
        # Hoja de ruta y tour book: el mismo pie (página · banda · oficina)
        await pg.emulate_media(media='screen')
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('[data-acc="imprimir"]')
        await pg.evaluate("window.__SP_DEMO = false; window.print = () => {}")
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_timeout(2000)
        await pg.emulate_media(media='print'); await pg.pdf(path=f, format='A4', prefer_css_page_size=True)
        txt = subprocess.run(['pdftotext', '-layout', f, '-'], capture_output=True, text=True).stdout
        n = txt.count('\f') or 1; pies = re.findall(r'Página \d+ de \d+ · Los Acoples · MT\. Cultura y Música', txt)
        ok(len(pies) >= n, f'Hoja de ruta: pie con página, banda y oficina ({len(pies)} de {n})')
        await pg.emulate_media(media='screen')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#b-tourbook')
        await pg.evaluate("window.__SP_DEMO = false; window.print = () => {}")
        await pg.click('#b-tourbook'); await pg.wait_for_timeout(2500)
        await pg.emulate_media(media='print'); await pg.pdf(path=f, format='A4', prefer_css_page_size=True)
        txt = subprocess.run(['pdftotext', '-layout', f, '-'], capture_output=True, text=True).stdout
        n = txt.count('\f') or 1; pies = re.findall(r'Página \d+ de \d+ · Los Acoples · MT\. Cultura y Música', txt)
        ok(len(pies) >= n and n >= 2, f'Tour book: pie con página, banda y oficina ({len(pies)} de {n})')
        await pg.emulate_media(media='screen')
        # Tour party (PDF hecho en el dispositivo): el mismo orden
        tp = await pg.evaluate("import('./js/pdfsimple.js').then((m) => { const b = m.pdfTabla({ titulo: 'T', columnas: [{ t: 'A' }], filas: [['x']], pie: 'Los Acoples · MT' }); return new TextDecoder('latin1').decode(b); })")
        ok('(P\xe1gina 1 de 1 \xb7 Los Acoples \xb7 MT)' in tp, 'Tour party: «Página 1 de 1 · banda · oficina»')
        # Safari, Firefox, iPhone/iPad: la app reparte las hojas y pone el pie ella misma (se fuerza aquí en Chrome)
        for url, sel in (('#/rider/g_acoples/r1', '[data-acc="imprimir"]'), ('#/grupo/g_acoples', '#b-tourbook')):
            await pg.goto(APP + url); await pg.wait_for_selector(sel)
            await pg.evaluate("window.__spPaginar = 1; window.__SP_DEMO = false; window.print = () => {}")
            await pg.click(sel); await pg.wait_for_timeout(3000)
            await pg.emulate_media(media='print'); await pg.pdf(path=f, prefer_css_page_size=True)
            txt = subprocess.run(['pdftotext', '-layout', f, '-'], capture_output=True, text=True).stdout
            hojas = [x for x in txt.split('\f') if x.strip()]
            pies = [re.findall(r'Página (\d+) de (\d+) · Los Acoples · MT\. Cultura y Música', x) for x in hojas]
            ok(len(hojas) >= 2 and all(len(p) == 1 and p[0] == (str(i), str(len(hojas))) for i, p in enumerate(pies, 1)), f'{url}: sin pie nativo, una hoja por página y su pie ({[p for p in pies]})')
            await pg.emulate_media(media='screen'); await pg.evaluate("window.__spPaginar = undefined")
        # Móvil: pestañas Editar / Vista previa
        await pg.set_viewport_size({'width': 390, 'height': 844})
        await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-previa iframe', state='attached'); await pg.wait_for_timeout(800)
        ok(not await pg.is_visible('#r-previa iframe'), 'En el móvil la vista previa va en su pestaña')
        await pg.click('.r-ed-pestanas [data-ver="previa"]'); await pg.wait_for_timeout(600)
        ok(await pg.is_visible('#r-previa iframe') and not await pg.is_visible('#f-rider'), 'Pestaña «Vista previa»')
        ancho = await pg.evaluate("document.querySelector('#r-previa').getBoundingClientRect().width")
        ok(ancho <= 390, f'La vista previa cabe en la pantalla ({ancho:.0f} px)')
        ok(not fallos, 'Sin errores de JavaScript: ' + '; '.join(fallos))
        await b.close()
    print('TODO EN VERDE' if not errores else f'{len(errores)} FALLOS')
asyncio.run(main())
