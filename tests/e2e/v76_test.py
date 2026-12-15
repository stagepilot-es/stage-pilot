# v3.46: en la ficha de la banda y en Mi oficina solo se ve el rol de cada persona, no qué ve o qué edita
# (eso queda solo en Más → Personas y permisos, para el responsable)
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
RESUMEN = re.compile(r'edita: |no ve: |solo ve\b')
async def entrar(pg, persona):
    if await pg.locator('#demo-cambiar').count(): await pg.click('#demo-cambiar')
    else: await pg.goto(APP)
    await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{persona}"]'); await pg.wait_for_selector('.nav'); await pg.wait_for_timeout(500)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, has_touch=True)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        await entrar(pg, 'luis@banda.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('.ficha-info'); await pg.wait_for_timeout(500)
        t = await pg.inner_text('.ficha-info')
        ok('Integrante de banda' in t, 'El integrante ve su rol')
        ok(not RESUMEN.search(t), 'El integrante no ve qué puede o no puede hacer')
        await pg.screenshot(path='v76_01_integrante.png', clip={'x': 0, 'y': 0, 'width': 390, 'height': 600})
        await entrar(pg, 'resp@mt.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#miembros li[data-miembro]', timeout=8000)
        ok(not RESUMEN.search(await pg.inner_text('#miembros')), 'En la lista de integrantes de la banda no salen los permisos')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#staff li'); await pg.wait_for_timeout(300)
        ok(not RESUMEN.search(await pg.inner_text('#staff')), 'En el equipo de Mi oficina solo sale el rol')
        await pg.goto(APP + '#/personas'); await pg.wait_for_selector('.perm-det'); await pg.wait_for_timeout(300)
        ok(RESUMEN.search(await pg.inner_text('body')) is not None, 'Personas y permisos (solo responsable) sigue mostrando qué ve y edita cada uno')
        ok(not fallos, 'Sin errores de JavaScript: ' + '; '.join(fallos))
        await b.close()
    print('TODO EN VERDE' if not errores else f'{len(errores)} FALLOS')
asyncio.run(main())
