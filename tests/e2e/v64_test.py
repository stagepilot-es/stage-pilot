# v3.33: marca blanca: la app lleva el nombre, el logo y los colores de la oficina (también para los miembros de sus bandas)
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)

PX = 'data:image/png;base64,iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='
ESTADO = """() => ({ t: document.title, cab: document.querySelector('#cab-nombre')?.textContent || '', sub: document.querySelector('#cab-sub')?.textContent || '',
  theme: document.querySelector('meta[name=theme-color]').content, logo: !!document.querySelector('.cab .logo img'),
  iconos: [...document.querySelectorAll('link[rel=icon],link[rel=apple-touch-icon]')].map(l => l.getAttribute('href')) })"""

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))

        await pg.goto(APP); await pg.wait_for_selector('.personas')
        e = await pg.evaluate(ESTADO)
        ok('Stage Pilot' in e['t'], 'Antes de entrar, la pestaña es de Stage Pilot')

        # ---------- Responsable: la app es de su oficina ----------
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        e = await pg.evaluate(ESTADO)
        ok(e['cab'] == 'MT. Cultura y Música', 'Cabecera con el nombre de la oficina')
        ok(e['t'] == 'MT. Cultura y Música', 'Título de la pestaña con el nombre de la oficina')
        ok('STAGE PILOT' not in (await pg.inner_text('.cab')).upper(), 'Stage Pilot ya no sale en la cabecera')
        await pg.evaluate(f"""async () => {{ const db = await import('./js/db.js'); await db.guardarOficina('o_mt', {{ nombre: 'Producciones Faro', logoUrl: '{PX}', marca: {{ estetica: 'neon' }} }}); }}""")
        await pg.wait_for_function("document.title === 'Producciones Faro'")
        e = await pg.evaluate(ESTADO)
        ok(e['cab'] == 'Producciones Faro', 'Al cambiar el nombre de la oficina cambia la cabecera')
        ok(e['logo'], 'Logo de la oficina en la cabecera')
        ok(all(i.startswith('data:image/png') for i in e['iconos']), 'Icono de la pestaña (y de iPhone) con el logo de la oficina')
        ok(e['theme'].lower() != '#24282d', 'Color de la barra del móvil con la estética de la oficina')
        theme_of = e['theme']
        await pg.goto(APP + '#/ajustes'); await pg.wait_for_selector('#con-sp')
        ok('Con Stage Pilot' in await pg.inner_text('#con-sp'), '«Con Stage Pilot» discreto en Ajustes')

        # ---------- Miembro de banda: ve la app de la oficina, no la de la banda ----------
        await pg.evaluate("""async () => { const db = await import('./js/db.js'); await db.guardarGrupo('o_mt', 'g_acoples', { marca: { estetica: 'papel' } }); }""")
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="luis@banda.demo"]'); await pg.wait_for_selector('.nav')
        await pg.wait_for_function("document.title === 'Producciones Faro'")
        e = await pg.evaluate(ESTADO)
        ok(e['cab'] == 'Producciones Faro' and 'Los Acoples' in e['sub'], 'La banda ve el nombre de su oficina y debajo el de la banda')
        ok(e['logo'] and all(i.startswith('data:image/png') for i in e['iconos']), 'La banda ve el logo de la oficina')
        ok(e['theme'] == theme_of, 'La banda ve los colores de la oficina')

        # ---------- Móvil vertical y horizontal: el nombre largo no desborda ----------
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.evaluate("""async () => { const db = await import('./js/db.js'); await db.guardarOficina('o_mt', { nombre: 'Producciones Faro del Norte y Asociados' }); }""")
        await pg.wait_for_function("document.querySelector('#cab-nombre').classList.contains('largo')")
        for w, hgt in ((390, 844), (844, 390)):
            await pg.set_viewport_size({'width': w, 'height': hgt}); await pg.wait_for_timeout(200)
            ancho = await pg.evaluate('document.documentElement.scrollWidth')
            ok(ancho <= w, f'{w}×{hgt}: cabecera sin desbordes con un nombre largo')
        await pg.screenshot(path='v64_01_movil.png')

        # ---------- Al salir vuelve Stage Pilot ----------
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
        e = await pg.evaluate(ESTADO)
        ok('Stage Pilot' in e['t'] and not any(i.startswith('data:') for i in e['iconos']), 'Al salir, la pantalla de entrada vuelve a ser de Stage Pilot')

        ok(not fallos, 'Sin errores de JavaScript' + (': ' + '; '.join(fallos) if fallos else ''))
        await b.close()
    print('TODO EN VERDE' if not errores else f'{len(errores)} FALLOS')
    if errores: raise SystemExit(1)

asyncio.run(main())
