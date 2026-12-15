# v3.23: política de privacidad pública y enlazada (entrada, Ajustes y formulario del promotor)
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
BASE = 'http://127.0.0.1:8766/'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await pg.goto(BASE + 'privacidad.html'); await pg.wait_for_selector('.legal h1')
        t = await pg.inner_text('.legal')
        for clave in ['Quién es responsable', 'DNI', 'Unión Europea', 'aepd.es', 'Tus derechos', 'Cookies', 'promotor']:
            ok(clave.lower() in t.lower(), f'La política explica: {clave}')
        ok(await pg.evaluate('document.documentElement.scrollWidth') <= 392, 'Se lee bien en el móvil')
        await pg.screenshot(path='v54_01_privacidad.png')
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/ajustes'); await pg.wait_for_selector('#privacidad')
        ok(await pg.locator('#privacidad a[href="privacidad.html"]').count() == 1, 'Enlazada desde Ajustes → Privacidad')
        ok('enviar el formulario a un promotor' in await pg.inner_text('#privacidad'), 'El aviso corto ya habla del envío por Gmail')
        ok(not fallos, f'Sin errores {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
