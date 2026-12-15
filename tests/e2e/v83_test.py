# v3.52: Técnica del recinto con mesa de sonido, mesa de luces y casillas con el nombre que se quiera
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
DB = "Object.fromEntries(window.__db)"
EV = 'oficinas/o_mt/grupos/g_acoples/eventos/e1'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
async def entrar(pg, persona):
    if await pg.locator('#demo-cambiar').count(): await pg.click('#demo-cambiar')
    else: await pg.goto(APP)
    await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{persona}"]'); await pg.wait_for_selector('.nav'); await pg.wait_for_timeout(500)
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        for vp in [(390, 844), (844, 390), (1280, 900)]:
            tag = f'{vp[0]}x{vp[1]}'
            ctx = await b.new_context(viewport={'width': vp[0], 'height': vp[1]}, has_touch=vp[0] < 1000)
            await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
            await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
            pg = await ctx.new_page(); fallos = []
            pg.on('pageerror', lambda e: fallos.append(str(e)))
            await entrar(pg, 'resp@mt.demo')
            await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#tec-extra')
            await pg.fill('[name="venue.mesaSonido"]', 'Yamaha CL5 <b>FOH</b>')
            await pg.fill('[name="venue.mesaLuces"]', 'grandMA3 light')
            for nombre, valor in (('Monitores', '8 cuñas d&b M4'), ('Pantallas', 'LED 6 × 3 m al fondo')):
                await pg.click('#tec-extra [data-add]')
                fila = pg.locator('#tec-extra .lrow').last
                await fila.locator('[data-f="nombre"]').fill(nombre); await fila.locator('[data-f="valor"]').fill(valor)
            if vp != (1280, 900): await pg.locator('#tec-extra').screenshot(path=f'v83_form_{tag}.png', scale='css')
            await pg.click('#f-ev [type=submit]'); await pg.wait_for_url(re.compile(r'#/evento/e1$')); await pg.wait_for_timeout(900)
            ev = (await pg.evaluate(DB)).get(EV) or {}
            ok(ev.get('venue', {}).get('mesaSonido') == 'Yamaha CL5 <b>FOH</b>' and ev.get('venue', {}).get('mesaLuces') == 'grandMA3 light', f'{tag} Se guardan las mesas')
            ok(ev.get('tecnicaExtra') == [{'nombre': 'Monitores', 'valor': '8 cuñas d&b M4'}, {'nombre': 'Pantallas', 'valor': 'LED 6 × 3 m al fondo'}], f'{tag} Se guardan las casillas propias ({ev.get("tecnicaExtra")})')
            # El integrante de banda lo ve en la hoja (escapado)
            await entrar(pg, 'luis@banda.demo')
            await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('#tecnica-hoja')
            t = await pg.inner_text('#tecnica-hoja')
            ok(all(x in t for x in ('Mesa de sonido', 'Yamaha CL5 <b>FOH</b>', 'Mesa de luces', 'grandMA3 light', 'Monitores', '8 cuñas d&b M4', 'Pantallas')), f'{tag} Se ve en la hoja (escapado)')
            ok(await pg.locator('#tecnica-hoja b').count() == 0, f'{tag} Sin HTML inyectado')
            if vp != (1280, 900): await pg.locator('#tecnica-hoja').screenshot(path=f'v83_hoja_{tag}.png', scale='css')
            # Y en el PDF de la hoja de ruta
            await pg.click('[data-acc="imprimir"]'); await pg.wait_for_timeout(900)
            tp = await pg.evaluate("document.querySelector('#print')?.innerText || ''")
            ok('Mesa de luces' in tp and 'grandMA3 light' in tp and 'Pantallas' in tp and 'LED 6 × 3 m al fondo' in tp, f'{tag} Sale en el PDF')
            # Quitar una casilla
            await pg.reload(); await pg.wait_for_selector('.nav'); await entrar(pg, 'resp@mt.demo')
            await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#tec-extra')
            await pg.locator('#tec-extra .lrow').first.locator('[data-del]').click()
            await pg.click('#f-ev [type=submit]'); await pg.wait_for_url(re.compile(r'#/evento/e1$')); await pg.wait_for_timeout(900)
            ev = (await pg.evaluate(DB)).get(EV) or {}
            ok([x['nombre'] for x in ev.get('tecnicaExtra', [])] == ['Pantallas'], f'{tag} Se puede quitar una casilla')
            ok(not fallos, f'{tag} Sin errores de JavaScript ' + '; '.join(fallos))
            await ctx.close()
        await b.close()
    print('\nERRORES:', errores or 'ninguno')
asyncio.run(main())
