# v3.24: medidor de espacio y estado de la copia de seguridad (solo administrador)
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
LEE = """async () => { const F = await import('./js/demo/firebase-firestore.js');
  try { await F.getDoc(F.doc({}, 'sistema', 'espacio')); return 'leido'; } catch (e) { return e.code; } }"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        ok('reCAPTCHA' in await pg.inner_text('.entrada'), 'Aviso de reCAPTCHA en la entrada')
        await pg.click('[data-p="admin@demo.stagepilot"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/ajustes'); await pg.wait_for_selector('#espacio .esp-barra')
        t = await pg.inner_text('#espacio')
        ok('MB' in t and '%' in t and 'documentos' in t, 'Administrador: ve el espacio usado')
        ok('Última copia' in t and 'cifrada' in t, 'Ve la última copia de seguridad')
        await pg.click('#espacio summary'); await pg.wait_for_timeout(100)
        ok(await pg.locator('.esp-lista li').count() >= 3, 'Desglose de lo que más ocupa')
        await pg.locator('#espacio').screenshot(path='v55_01_espacio.png')
        ok(await pg.evaluate('document.documentElement.scrollWidth') <= 392, 'Sin desbordar en el móvil')
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/ajustes'); await pg.wait_for_selector('#privacidad')
        ok(await pg.locator('#espacio').count() == 0, 'El responsable de oficina no ve el medidor')
        ok(await pg.evaluate(LEE) == 'permission-denied', 'Reglas: solo el administrador lee el espacio')
        ok(not fallos, f'Sin errores {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
