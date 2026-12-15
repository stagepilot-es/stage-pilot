# v3.35: código de cada color, rider por familias (sonido, luces, vídeo, hospitality, general)
# y enlace de solo lectura para el técnico de la sala (rider.html#token)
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
        await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')

        # ---------- Código de color ----------
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#em-of .hex-txt')
        ok(await pg.locator('#em-of .hex-txt').count() >= 10, 'Casilla de código junto a cada color')
        t = pg.locator('#em-of [data-acento] + .hex-txt')
        await t.fill('401115')
        ok(await pg.eval_on_selector('#em-of [data-acento]', 'e => e.value') == '#401115', 'Escribir el código cambia el color')
        await t.fill('#zz'); ok('mal' in (await t.get_attribute('class')), 'Un código mal escrito se marca')
        await pg.evaluate("document.querySelector('#em-of [data-col=\"cab\"]').value = '#123456'; document.querySelector('#em-of [data-col=\"cab\"]').dispatchEvent(new Event('input', { bubbles: true }))")
        ok((await pg.input_value('#em-of [data-col="cab"] + .hex-txt')).upper() == '#123456', 'Elegir en la paleta cambia el código')

        # ---------- Rider por familias ----------
        await pg.goto(APP + '#/rider/g_acoples/r1'); await pg.wait_for_selector('.rider-cuerpo')
        fams = await pg.eval_on_selector_all('.rider-cuerpo .r-familia', 'l => l.map(x => x.dataset.fam)')
        ok(fams[:3] == ['contactos', 'tiempos', 'sonido'] and 'general' in fams, f'El rider se ve por familias, con contactos y horarios primero ({fams})')
        son = await pg.inner_text('.rider-cuerpo .r-familia[data-fam="sonido"]')
        ok('Lista de canales' in son and 'Stage plot' in son, 'Lista de canales y stage plot dentro de Sonido')
        await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('.r-fam-ed[data-fam="video"]')
        ok(await pg.locator('.r-fam-ed').count() == 5, 'Editor con las cinco familias')
        await pg.click('[data-add-sec="video"]')
        sec = pg.locator('[data-fam-secs="video"] .r-seccion').last
        await sec.locator('[data-s="titulo"]').fill('Pantallas'); await sec.locator('textarea').fill('LED 4 × 3 m, señal HDMI en control')
        hosp = pg.locator('[data-fam-secs="hospitality"] .r-seccion').first
        await hosp.locator('[data-s="familia"]').select_option('general')
        ok(await pg.locator('[data-fam-secs="general"] .r-seccion').count() >= 1, 'Pasar un apartado a otra familia')
        await pg.select_option('#r-letra', 'clasica')
        await pg.click('#f-rider [type=submit]'); await pg.wait_for_url(re.compile(r'#/rider/g_acoples/r1$')); await pg.wait_for_selector('.rider-cuerpo')
        # v3.36: sin emoticonos, cabecera con el color de la oficina, texto justificado y tipo de letra elegido
        tit = await pg.inner_text('.rider-cuerpo .r-familia[data-fam="sonido"] > .r-fam-tit')
        ok(tit.strip() == 'Sonido', f'Cabecera de familia sin emoticonos ({tit!r})')
        bg, cinta = await pg.evaluate("[getComputedStyle(document.querySelector('.rider-cuerpo .r-fam-tit')).backgroundColor, (() => { const d = document.createElement('i'); d.style.color = 'var(--cinta)'; document.querySelector('.pagina').append(d); const c = getComputedStyle(d).color; d.remove(); return c; })()]")
        ok(bg == cinta, f'La cabecera usa el color de la oficina ({bg} = {cinta})')
        ok(await pg.eval_on_selector('.rider-cuerpo .r-texto .pre', 'e => getComputedStyle(e).textAlign') == 'justify', 'Textos justificados')
        ok('Georgia' in await pg.eval_on_selector('.rider-cuerpo .r-texto', 'e => getComputedStyle(e).fontFamily'), 'Se aplica el tipo de letra elegido')
        ok(await pg.locator('.rider-cuerpo .r-familia .r-fam-ini > .r-fam-tit-print + .caja').count() >= 3, 'Al imprimir, el título de la familia va pegado a su primer bloque')
        ok('Pantallas' in await pg.inner_text('.rider-cuerpo .r-familia[data-fam="video"]'), 'El apartado nuevo sale en Vídeo')
        ok('Hospitality' in await pg.inner_text('.rider-cuerpo .r-familia[data-fam="general"]'), 'El apartado movido sale en General')

        # ---------- Enlace para el técnico ----------
        await pg.click('[data-tec="crear"]'); await pg.wait_for_selector('#tec-url')
        url = await pg.input_value('#tec-url')
        ok(re.search(r'rider\.html#[A-Za-z0-9]{24,}$', url) is not None, 'Se crea el enlace para el técnico')
        url = url.replace('http://localhost:8765', 'http://127.0.0.1:8766')
        usuario = await pg.evaluate("localStorage.getItem('sp.demo.user')")
        async def ver_tecnico():
            await pg.evaluate("localStorage.removeItem('sp.demo.user')")   # el técnico no tiene cuenta
            tp = await ctx.new_page(); tp.on('pageerror', lambda e: fallos.append(str(e)))
            await tp.goto(url); await tp.wait_for_selector('#pm h1, .pm-aviso h1')
            return tp
        tp = await ver_tecnico()
        txt = await tp.inner_text('body')
        cab = await tp.inner_text('#tec-cab'); h1 = await tp.inner_text('#pm h1')
        ok('Rider' in h1 and 'MT. CULTURA Y MÚSICA' in cab.upper(), f'El técnico lo abre sin cuenta, con el nombre de la oficina ({h1!r} · {cab!r})')
        ok(await tp.locator('#pm .r-familia[data-fam="video"]').count() == 1, 'El técnico lo ve por familias')
        ok('Georgia' in await tp.eval_on_selector('#pm .r-texto', 'e => getComputedStyle(e).fontFamily'), 'El técnico lo ve con el tipo de letra elegido')
        # v3.37: contactos y horarios arriba; bloques desplegables también para el técnico
        prim = await tp.eval_on_selector_all('.r-texto > .caja > h2', 'l => l.slice(0, 2).map(x => x.textContent.trim())')
        ok(prim == ['Contacto', 'Montaje, prueba y show'], f'Primero los contactos y luego los horarios ({prim})')
        ok(await tp.locator('.r-familia.plegado').count() >= 3, 'Los bloques del técnico salen plegados')
        await tp.click('.r-familia[data-fam="sonido"] > .r-fam-tit')
        ok(await tp.locator('.r-familia[data-fam="sonido"].plegado').count() == 0, 'Tocando el título se despliega')
        ok(await tp.locator('a[href*="editar"], [data-acc="borrar"], input, textarea').count() == 0, 'Solo lectura: nada que editar')
        for w, hgt in ((390, 844), (844, 390)):
            await tp.set_viewport_size({'width': w, 'height': hgt}); await tp.wait_for_timeout(150)
            ok(await tp.evaluate('document.documentElement.scrollWidth') <= w, f'{w}×{hgt}: la página del técnico no se desborda')
        await tp.screenshot(path='v66_01_tecnico.png'); await tp.close()
        await pg.evaluate(f"localStorage.setItem('sp.demo.user', {usuario!r})")

        # Al guardar el rider, el enlace se actualiza solo (y sigue siendo el mismo)
        await pg.goto(APP + '#/rider/g_acoples/r1/editar'); await pg.wait_for_selector('#r-intro')
        await pg.fill('#r-intro', 'Intro actualizada para el técnico')
        await pg.click('#f-rider [type=submit]'); await pg.wait_for_url(re.compile(r'#/rider/g_acoples/r1$')); await pg.wait_for_selector('#tec-url')
        ok((await pg.input_value('#tec-url')).endswith(url.split('#')[1]), 'Guardar el rider no cambia el enlace')
        tp = await ver_tecnico()
        ok('Intro actualizada para el técnico' in await tp.inner_text('body'), 'El técnico ve el rider actualizado')
        await tp.close(); await pg.evaluate(f"localStorage.setItem('sp.demo.user', {usuario!r})")

        # Desactivar: deja de abrirse
        await pg.reload(); await pg.wait_for_selector('[data-tec="activo"]')
        await pg.click('[data-tec="activo"]'); await pg.wait_for_selector('#caja-tecnico .badge:has-text("desactivado")')
        tp = await ver_tecnico()
        ok(await tp.locator('.pm-aviso').count() == 1, 'Desactivado: el técnico ya no puede abrirlo')
        await tp.close(); await pg.evaluate(f"localStorage.setItem('sp.demo.user', {usuario!r})")

        ok(not fallos, 'Sin errores de JavaScript' + (': ' + '; '.join(fallos) if fallos else ''))
        await b.close()
    print('TODO EN VERDE' if not errores else f'{len(errores)} FALLOS')
    if errores: raise SystemExit(1)

asyncio.run(main())
