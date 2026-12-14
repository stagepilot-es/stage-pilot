# Rueda el vídeo de Stage Pilot: el plató (1920×1080) con la app de la demo dentro del móvil.
# Graba con el screencast de Chrome (JPEG calidad 92) y guarda cada fotograma con su hora.
# Uso: SP_VIDEO=/carpeta python3 rodar.py [--fotos]   (--fotos: solo capturas de prueba en los momentos clave)
import asyncio, base64, json, os, re, sys
from playwright.async_api import async_playwright
BASE = 'http://127.0.0.1:8766/'
DIR = os.environ.get('SP_VIDEO', '/tmp/stagepilot-video')  # carpeta de trabajo (fuera del repositorio)
OUT = DIR + '/fotogramas'
FOTOS = '--fotos' in sys.argv

async def main():
    os.makedirs(OUT, exist_ok=True)
    for f in os.listdir(OUT): os.remove(os.path.join(OUT, f))
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox', '--hide-scrollbars'])
        ctx = await b.new_context(viewport={'width': 1920, 'height': 1080})
        await ctx.add_init_script("window.__spSinTour=1;window.__spDesplegado=1;try{localStorage.setItem('mt.tema', JSON.stringify('oscuro'))}catch(e){}")
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page()
        await pg.goto(BASE + 'plato.html')
        await pg.evaluate("document.getElementById('app').src = 'index.html'")
        app = pg.frame_locator('#app')
        await app.locator('.personas').wait_for()
        fr = pg.frame(url=re.compile(r'index\.html'))
        await fr.evaluate('document.querySelector(\'[data-p="resp@mt.demo"]\').click()')
        await fr.locator('.nav').wait_for(state='attached')
        # La primera entrada deja guardada la marca de la oficina; se cierra su pantalla de entrada
        await fr.locator('.bienvenida [data-bv]').wait_for(); await fr.evaluate("document.querySelector('.bienvenida [data-bv]').click()")
        css = "#demo-banda{display:none!important} body.con-demo{padding-top:0!important} .toast{display:none!important} ::-webkit-scrollbar{display:none} html{scrollbar-width:none}"
        await fr.add_style_tag(content=css)
        await pg.wait_for_timeout(800)

        # ---------- grabación ----------
        cdp = await ctx.new_cdp_session(pg)
        marcas = []; t0 = [None]
        async def foto(nombre):
            if FOTOS: await pg.screenshot(path=f'{DIR}/prueba_{nombre}.jpg', type='jpeg', quality=85)
        def fotograma(ev):
            ts = ev['metadata']['timestamp']
            if t0[0] is None: t0[0] = ts
            n = len(marcas)
            with open(f'{OUT}/{n:05d}.jpg', 'wb') as fh: fh.write(base64.b64decode(ev['data']))
            marcas.append(ts - t0[0])
            asyncio.ensure_future(cdp.send('Page.screencastFrameAck', {'sessionId': ev['sessionId']}))
        if not FOTOS:
            cdp.on('Page.screencastFrame', fotograma)
            await cdp.send('Page.startScreencast', {'format': 'jpeg', 'quality': 92, 'maxWidth': 1920, 'maxHeight': 1080, 'everyNthFrame': 1})
        espera = pg.wait_for_timeout
        async def ir(ruta):
            await fr.evaluate(f"location.hash = '{ruta}'"); await espera(900)
            await fr.add_style_tag(content=css)
        async def deslizar(y_fin, ms):
            await fr.evaluate("""([y, ms]) => new Promise(ok => { const y0 = scrollY, t0 = performance.now();
              const paso = (t) => { const k = Math.min(1, (t - t0) / ms), e = k < .5 ? 2*k*k : 1 - Math.pow(-2*k + 2, 2) / 2; scrollTo(0, y0 + (y - y0) * e); k < 1 ? requestAnimationFrame(paso) : ok(); };
              requestAnimationFrame(paso); })""", [y_fin, ms])
        async def hasta(selector, ms, margen=90):
            y = await fr.evaluate(f"(() => {{ const e = document.querySelector('{selector}'); return e ? e.getBoundingClientRect().top + scrollY - {margen} : 0; }})()")
            await deslizar(y, ms)
        async def tocar(selector):
            caja = await app.locator(selector).first.bounding_box()
            marco = await pg.locator('#app').bounding_box()
            s = marco['width'] / 390
            x = (caja['x'] - marco['x']) / s + caja['width'] / s / 2; y = (caja['y'] - marco['y']) / s + caja['height'] / s / 2
            await pg.evaluate(f'toque({x}, {y})'); await espera(350)
            await fr.evaluate(f"document.querySelector('{selector}').click()"); await espera(500)

        # 0 · Portada
        await ir('#/eventos')
        await pg.evaluate('escena(0)'); await espera(1600); await foto('0_portada'); await espera(3400)
        # 1 · Entrada: animación de la oficina, su logo y, al tocarlo, Hojas de ruta
        await pg.evaluate('escena(1)'); await espera(900)
        await fr.evaluate("sessionStorage.removeItem('sp.intro'); location.hash = '#/eventos'; location.reload()")
        await fr.locator('#intro .intro-of').wait_for(); await fr.add_style_tag(content=css); await espera(1500); await foto('1_intro')
        await fr.locator('.bienvenida [data-bv]').wait_for(timeout=20000); await fr.locator('#intro').wait_for(state='detached', timeout=15000); await espera(2400); await foto('1_logo')
        await tocar('.bienvenida [data-bv]'); await espera(1800); await fr.add_style_tag(content=css)
        # 2 · Hojas de ruta
        await pg.evaluate('escena(2)'); await espera(2200); await foto('2_lista')
        await tocar('.tarjeta'); await espera(900); await fr.add_style_tag(content=css)
        await foto('2_ficha')
        await deslizar(1400, 4200); await espera(600)
        await deslizar(3000, 4000); await foto('2_bajo'); await espera(1200)
        # 3 · Preproducción
        await deslizar(0, 1); await pg.evaluate('escena(3)'); await espera(400)
        await tocar('.nav a[data-nav="pre"]'); await espera(1500); await fr.add_style_tag(content=css)
        await foto('3_pre'); await deslizar(900, 4200); await espera(2200)
        # 4 · Riders
        await pg.evaluate('escena(4)'); await ir('#/rider/g_acoples/r1'); await espera(2200); await foto('4_rider')
        await hasta('svg.plot', 3800, 70); await espera(900); await foto('4_plot'); await espera(2600)
        # 5 · Rider en PDF: portada, diseño y vista previa
        await pg.evaluate('escena(5)'); await ir('#/rider/g_acoples/r1/editar'); await espera(800)
        await hasta('#r-ed-diseno', 2600, 70); await espera(1800); await foto('5_diseno')
        await deslizar(0, 900); await tocar('.r-ed-pestanas [data-ver="previa"]'); await espera(3200); await foto('5_previa'); await espera(1200)
        # 6 · Tour party
        await pg.evaluate('escena(6)'); await ir('#/grupo/g_acoples'); await espera(500)
        await hasta('#tour-party', 2500, 70); await espera(800)
        await tocar('#tp-editar'); await espera(900); await foto('6_tp'); await deslizar(await fr.evaluate('scrollY') + 420, 2600); await espera(2200)
        # 7 · Viajes y lugares
        await pg.evaluate('escena(7)'); await ir('#/viajes'); await espera(2200); await foto('7_viajes')
        await deslizar(700, 3200); await espera(1000)
        await ir('#/lugares'); await espera(3200); await foto('7_lugares'); await espera(1200)
        # 8 · Vehículos y material
        await pg.evaluate('escena(8)'); await ir('#/vehiculos'); await espera(2600); await foto('8_vehiculos')
        await ir('#/material'); await espera(1200); await deslizar(500, 2400); await foto('8_material'); await espera(1600)
        # 9 · Directorio
        await pg.evaluate('escena(9)'); await ir('#/directorio'); await espera(2400); await foto('9_dir')
        await deslizar(600, 2800); await espera(2200)
        # 10 · Roles e invitaciones
        await pg.evaluate('escena(10)'); await ir('#/grupo/g_acoples'); await espera(400)
        await hasta('#invitacion', 2600, 70); await espera(1400); await foto('10_inv')
        await deslizar(await fr.evaluate('scrollY') + 500, 3200); await espera(2600)
        # 11 · Cierre
        await pg.evaluate('escena(11)'); await espera(1600); await foto('11_cierre'); await espera(5400)

        if not FOTOS:
            await cdp.send('Page.stopScreencast'); await espera(300)
            json.dump(marcas, open(DIR + '/marcas.json', 'w'))
            print('fotogramas', len(marcas), 'duración', round(marcas[-1], 1), 's')
        await b.close()
asyncio.run(main())
