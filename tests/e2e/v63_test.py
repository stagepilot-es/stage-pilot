# v3.32: asistente «Pregunta» (#/pregunta): contesta con los datos que ve cada usuario, sin IA ni servicios externos
import asyncio, re, datetime
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)

DIAS = ['lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado', 'domingo']
e1 = datetime.date.today() + datetime.timedelta(days=3)   # la hoja e1 de la demo es dentro de 3 días
dia_e1 = DIAS[e1.weekday()]

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        async def entrar(quien):
            await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{quien}"]'); await pg.wait_for_selector('.nav')
        async def preguntar(q):
            n = await pg.locator('.pq-bot').count()
            await pg.fill('#pq-txt', q); await pg.press('#pq-txt', 'Enter')
            await pg.wait_for_function(f"document.querySelectorAll('.pq-bot').length > {n}")
            return await pg.locator('.pq-bot').last.inner_text()

        # ---------- Responsable de la oficina ----------
        await entrar('resp@mt.demo')
        ok(await pg.locator('.cab-pregunta').count() == 1, 'Botón de «Pregunta» en la cabecera')
        await pg.click('.cab-pregunta'); await pg.wait_for_selector('#pq-txt')
        ok(pg.url.endswith('#/pregunta'), 'Ruta propia #/pregunta')
        ok(await pg.locator('.pq-ejemplos [data-ej]').count() >= 4, 'Ejemplos para empezar')

        r = await preguntar(f'¿A qué hora es el concierto el {dia_e1}?')
        ok('22:00' in r and 'Porta Caeli' in r, 'Hora del concierto de la hoja e1 (22:00)')
        ok(await pg.locator('.pq-bot').last.locator('a[href="#/evento/e1"]').count() == 1, 'Enlace a la hoja de ruta')
        r = await preguntar('¿A qué hora es el concierto mañana?')
        ok('No hay ningún concierto mañana' in r and 'Porta Caeli' in r, 'Mañana sin concierto: lo dice y propone el siguiente')
        r = await preguntar(f'¿A qué hora es la prueba de sonido el {dia_e1}?')
        ok('18:00' in r, 'Prueba de sonido (18:00)')
        r = await preguntar(f'¿Dónde dormimos el {dia_e1}?')
        ok('Hotel Imperial' in r and 'HX55821' in r, 'Hotel con localizador')
        r = await preguntar('¿Cuándo tocamos en Burgos?')
        ok('Teatro Principal' in r and 'Banda del Patio' in r, 'Cuándo se toca en una ciudad (e4, Burgos)')
        r = await preguntar('¿Cuándo es el Sonorama?')
        ok('Sonorama' in r and '20:00' in r, 'Festival por su nombre (e2)')
        r = await preguntar('¿Cuáles son los próximos conciertos?')
        ok('Hay 3 conciertos' in r, 'Lista de próximos conciertos')
        r = await preguntar('teléfono del Mesón El Cordero')
        ok('979 111 333' in r, 'Teléfono desde el directorio')
        r = await preguntar('¿cuántos micrófonos tenemos?')
        ok('8' in r and 'Case 3' in r, 'Material del inventario')
        r = await preguntar('¿cuál es la capital de Francia?')
        ok(('No he entendido' in r or 'No encuentro' in r) and await pg.locator('.pq-bot').last.locator('[data-ej]').count() >= 3, 'Si no entiende, lo dice y da ejemplos')
        # Los textos se escapan
        r = await preguntar('<img src=x onerror=window.__xss=1> hola')
        ok(await pg.evaluate('!window.__xss') and await pg.locator('.pq-log img').count() == 0, 'La pregunta se escapa (sin HTML)')
        # Pulsar un ejemplo pregunta
        n = await pg.locator('.pq-yo').count()
        await pg.locator('.pq-bot').first.locator('[data-ej]').first.click()
        await pg.wait_for_function(f"document.querySelectorAll('.pq-yo').length > {n}")
        ok(True, 'Los ejemplos se pueden pulsar')
        # La conversación sigue al volver de una hoja
        n = await pg.locator('.pq-msg').count()
        await pg.goto(APP + '#/eventos'); await pg.wait_for_selector('.nav'); await pg.goto(APP + '#/pregunta'); await pg.wait_for_selector('#pq-txt')
        ok(await pg.locator('.pq-msg').count() == n, 'La conversación se conserva al ir y volver')
        await pg.click('#pq-borrar'); ok(await pg.locator('.pq-msg').count() == 1, 'Borrar conversación')

        # ---------- Miembro de la banda (solo ve lo suyo) ----------
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="luis@banda.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/mas'); await pg.wait_for_selector('a[href="#/pregunta"]')
        await pg.click('.menu-item[href="#/pregunta"]'); await pg.wait_for_selector('#pq-txt')
        r = await preguntar('¿Cuándo tocamos en Burgos?')
        ok('No encuentro nada' in r and 'Teatro Principal' not in r, 'La banda no ve hojas de otras bandas')
        r = await preguntar('teléfono del Mesón El Cordero')
        ok('979 111 333' not in r, 'La banda no ve el directorio de la oficina')
        r = await preguntar(f'¿a qué hora es la prueba el {dia_e1}?')
        ok('18:00' in r, 'La banda sí ve sus hojas')

        # ---------- Móvil vertical y horizontal ----------
        for w, hgt in ((390, 844), (844, 390)):
            await pg.set_viewport_size({'width': w, 'height': hgt}); await pg.wait_for_timeout(200)
            ancho = await pg.evaluate('document.documentElement.scrollWidth')
            caja = await pg.locator('#pq-form').bounding_box()
            ok(ancho <= w and caja and caja['y'] + caja['height'] <= hgt, f'{w}×{hgt}: sin desbordes y con la caja de escribir a la vista')
        await pg.screenshot(path='v63_01_movil.png')

        ok(not fallos, 'Sin errores de JavaScript' + (': ' + '; '.join(fallos) if fallos else ''))
        await b.close()
    print('TODO EN VERDE' if not errores else f'{len(errores)} FALLOS')
    if errores: raise SystemExit(1)

asyncio.run(main())
