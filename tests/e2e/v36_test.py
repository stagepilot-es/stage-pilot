# v3.6: información que faltaba (técnica del recinto, show y setlist, merch, prensa, emergencias, pases, contacto de emergencia)
import asyncio, re, subprocess
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
DB = "Object.fromEntries(window.__db)"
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
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="admin@demo.stagepilot"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#b-sim-completa')
        await pg.click('#b-sim-completa'); await pg.click('.modal .btn.primary'); await pg.wait_for_selector('.ficha-cab h1', timeout=30000); await pg.wait_for_timeout(800)
        db = await pg.evaluate(DB)
        gk = [k for k, v in db.items() if re.fullmatch(r'oficinas/[^/]+/grupos/[^/]+', k) and v.get('nombre') == 'Los Faros del Sur'][0]; gid = gk.split('/')[-1]
        e1 = [k for k in db if k.startswith(gk + '/eventos/') and k.count('/') == 5 and 'Tribeca' in db[k]['titulo']][0].split('/')[-1]
        # Ficha
        await pg.goto(APP + f'#/evento/{e1}?tab=hoja'); await pg.wait_for_selector('.ficha-cab'); await pg.wait_for_timeout(400)
        t = await pg.inner_text('#panel-hoja') if await pg.locator('#panel-hoja').count() else await pg.inner_text('main')
        ok('Técnica del recinto' in t and 'Trifásica 32 A' in t and '100 dB(A)' in t and 'Haze sí' in t, 'Ficha: técnica del recinto (corriente, límite, efectos)')
        ok('Show' in t and '80 min' in t and await pg.locator('ol.setlist li').count() == 6, 'Ficha: show con setlist numerado')
        ok('Duchas y toallas' in t and 'buyout' in t.lower(), 'Ficha: duchas y dietas en hospitality')
        ok('Comisión de la sala' in t and 'La banda' in t, 'Ficha: datos del merch')
        ok('Prensa y promoción' in t and 'Radio Marea' in t, 'Ficha: prensa y promoción')
        ok('Seguridad y emergencias' in t and '112' in t and 'HUCA' in t and await pg.locator('a:has-text("Urgencias más cercanas")').count() == 1, 'Ficha: seguridad y emergencias con 112 y enlace a urgencias')
        ok('Guest +1' in t and 'lo pide Berta' in t, 'Ficha: invitados con tipo de pase y quién lo pide')
        # Formulario: campos nuevos y guardado
        await pg.goto(APP + f'#/evento/{e1}/editar'); await pg.wait_for_selector('#f-ev')
        ok(await pg.input_value('[name="venue.corriente"]') != '' and await pg.input_value('[name="show.duracion"]') == '80 min + 2 bises', 'Formulario: se cargan los campos nuevos')
        await pg.fill('[name="venue.limiteDb"]', '102 dB(A)'); await pg.fill('[name="prensa"]', 'Firma de discos a las 23:30')
        await pg.select_option('[name="merchDet.vende"]', 'sala'); await pg.fill('[name="emergencias.responsable"]', 'Pedro · 611 222 333')
        await pg.click('#f-ev [type=submit]'); await pg.wait_for_selector('.ficha-cab'); await pg.wait_for_timeout(500)
        db = await pg.evaluate(DB); ev = db[f'{gk}/eventos/{e1}']
        ok(ev['venue']['limiteDb'] == '102 dB(A)' and ev['prensa'].startswith('Firma') and ev['merchDet']['vende'] == 'sala' and ev['emergencias']['responsable'].startswith('Pedro') and ev['show']['setlist'].startswith('Intro'), 'Se guardan los campos nuevos sin perder los demás')
        # Banda: email y contacto de emergencia
        await pg.goto(APP + f'#/grupo/{gid}'); await pg.wait_for_selector('main h1'); await pg.wait_for_timeout(500)
        tb = await pg.inner_text('main')
        ok('Emergencia: Marta' in tb and 'berta@simulacion.invalid' in tb, 'Banda: email y contacto de emergencia de cada persona')
        await pg.goto(APP + f'#/grupo/{gid}/editar'); await pg.wait_for_selector('.form')
        ok(await pg.locator('[data-f="emergencia"]').count() > 0, 'Banda: el formulario tiene el contacto de emergencia')
        # PDF
        await pg.goto(APP + f'#/evento/{e1}?tab=hoja'); await pg.wait_for_selector('.ficha-cab')
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('#print .p-hoja')
        await pg.emulate_media(media='print'); await pg.pdf(path='v36_hoja.pdf', format='A4', print_background=True); await pg.emulate_media(media='screen')
        txt = subprocess.run(['pdftotext', '-layout', 'v36_hoja.pdf', '-'], capture_output=True, text=True).stdout
        tl = txt.lower()
        ok(all(x.lower() in tl for x in ['Trifásica 32 A', '102 dB(A)', 'Marea alta', 'Firma de discos', 'Pedro', 'Lo pide', 'La sala / promotor']), 'PDF: salen técnica, setlist, prensa, emergencias, pases y merch')
        ok(not fallos, f'Sin errores en la página {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
