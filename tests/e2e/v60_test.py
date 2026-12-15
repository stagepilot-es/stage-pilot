# v3.30: pasar los roles de un correo a otro (administrador)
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
        await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click('[data-p="admin@demo.stagepilot"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#migrar')
        for viejo, nuevo in [('resp@mt.demo', 'marta.nueva@mt.demo'), ('ana@banda.demo', 'ana.nueva@banda.demo')]:
            await pg.fill('#mg-viejo', viejo); await pg.fill('#mg-nuevo', nuevo)
            await pg.click('#mg-ver'); await pg.wait_for_selector('#mg-ok')
            await pg.click('#mg-ok'); await pg.click('.modal .btn.primary'); await pg.wait_for_selector('#mg-plan:has-text("Hecho")')
        db = await pg.evaluate('Object.fromEntries(window.__db)')
        ok('oficinas/o_mt/staff/marta.nueva@mt.demo' in db and db['oficinas/o_mt/staff/marta.nueva@mt.demo'].get('rol') == 'responsable', 'El correo nuevo es responsable de la oficina')
        ok('oficinas/o_mt/staff/resp@mt.demo' not in db and 'staffIdx/resp@mt.demo__o_mt' not in db, 'El correo viejo ya no está en la oficina')
        ok('staffIdx/marta.nueva@mt.demo__o_mt' in db, 'Índice de la oficina para el correo nuevo')
        lec = db.get('oficinas/o_mt/grupos/g_acoples/lectores/ana.nueva@banda.demo', {})
        ok(lec.get('rol') == 'lector' and lec.get('permisos', {}).get('hojas') is True and 'oficinas/o_mt/grupos/g_acoples/lectores/ana@banda.demo' not in db, 'En la banda: mismo rol con el correo nuevo')
        ok('bandasIdx/ana.nueva@banda.demo__o_mt__g_acoples' in db, 'El correo nuevo encuentra su banda al entrar')
        await pg.fill('#mg-viejo', 'nadie@x.demo'); await pg.click('#mg-ver'); await pg.wait_for_timeout(300)
        ok('no tiene ningún rol' in await pg.inner_text('#mg-plan'), 'Si no hay nada que pasar, lo dice')
        ok(not fallos, 'Sin errores de JavaScript' + (': ' + '; '.join(fallos[:2]) if fallos else ''))
        await b.close()
    print('ERRORES: ' + ('ninguno' if not errores else str(len(errores))))
asyncio.run(main())
