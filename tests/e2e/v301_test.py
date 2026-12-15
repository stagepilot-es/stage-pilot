import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
DB = "Object.fromEntries(window.__db)"
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'JS: {e}'))
        pg.on('console', lambda m: m.type == 'error' and errores.append('console: ' + m.text))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="admin@demo.stagepilot"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#b-sim-completa')
        await pg.click('#b-sim-completa'); await pg.click('.modal .btn.primary')
        await pg.wait_for_selector('.ficha-cab h1', timeout=30000); await pg.wait_for_timeout(800)
        ok('Los Faros del Sur' in await pg.inner_text('.ficha-cab'), 'Abre la banda completa')
        db = await pg.evaluate(DB)
        gk = [k for k, v in db.items() if re.fullmatch(r'oficinas/[^/]+/grupos/[^/]+', k) and v.get('nombre') == 'Los Faros del Sur'][0]
        evs = [k for k in db if k.startswith(gk + '/eventos/') and k.count('/') == 5]
        ok(len(evs) == 9, f'9 hojas ({len(evs)})')
        ok(db[gk + '/riders/rider-completo/pdf/p0']['datos'].startswith('JVBERi0'), 'PDF del rider guardado')
        await pg.wait_for_selector('#riders-banda .lista-riders'); await pg.wait_for_selector('#miembros [data-miembro]', state='attached')
        await pg.screenshot(path='c_banda.png', full_page=True)
        e1 = [k for k in evs if 'Tribeca' in db[k]['titulo']][0].split('/')[-1]
        await pg.goto(APP + f'#/evento/{e1}?tab=hoja'); await pg.wait_for_selector('#finanzas table', timeout=8000); await pg.wait_for_timeout(500)
        await pg.screenshot(path='c_hoja.png', full_page=True)
        await pg.click('#t-pre'); await pg.wait_for_selector('#preproduccion .pre-lista'); await pg.screenshot(path='c_pre.png', full_page=True)
        await pg.goto(APP + f'#/evento/{e1}/editar'); await pg.wait_for_selector('#f-ev'); await pg.wait_for_timeout(600); await pg.screenshot(path='c_form.png', full_page=True)
        gid = gk.split('/')[-1]
        await pg.goto(APP + f'#/rider/{gid}/rider-completo'); await pg.wait_for_selector('svg.plot'); await pg.screenshot(path='c_rider.png', full_page=True)
        ok(await pg.locator('.tabla.canales tbody tr').count() == 32, '32 canales')
        for r in ['#/directorio', '#/recursos', '#/viajes', '#/finanzas', '#/eventos', '#/riders', '#/gmail']:
            await pg.goto(APP + r); await pg.wait_for_timeout(700)
        await pg.goto(APP + '#/recursos'); await pg.wait_for_timeout(700); await pg.screenshot(path='c_recursos.png', full_page=True)
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#b-sim-borrar'); await pg.click('#b-sim-borrar'); await pg.click('.modal .btn.danger'); await pg.wait_for_selector('#b-sim-crear', timeout=60000)
        db = await pg.evaluate(DB); ok(not any(k.startswith(gk.split('/grupos')[0]) for k in db), 'Se borra entera')
        await b.close()
    print('\nERRORES:', errores or 'ninguno')
asyncio.run(main())
