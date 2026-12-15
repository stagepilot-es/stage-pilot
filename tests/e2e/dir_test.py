import asyncio, re, json, os
from playwright.async_api import async_playwright
from entorno import CHROME

# Las pruebas antiguas no esperan la guía de bienvenida: se desactiva
from playwright.async_api._generated import Browser as _B
_nc = _B.new_context
async def _nc2(self, *a, **k):
    c = await _nc(self, *a, **k); await c.add_init_script("window.__spSinTour = 1; window.__spSinIntro = 1;window.__spDesplegado=1"); return c
_B.new_context = _nc2
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)

os.makedirs('/home/claude/pruebas/archivos', exist_ok=True)
A = '/home/claude/pruebas/archivos/'
open(A + 'Salas Castilla.csv', 'w').write('Salas que nos gustan\n\nTitle,Note,URL,Comment\nSala Porta Caeli,Repetida,https://www.google.com/maps/place/Sala+Porta+Caeli,\nSala Berlín,"Buen sonido, muelle pequeño",https://www.google.com/maps/place/Sala+Berl%C3%ADn/data=!3d42.0!4d-4.5,\nTaberna El Rincón,Cenas hasta tarde,https://www.google.com/maps/place/Taberna+El+Rinc%C3%B3n,\nCasa Pepe,,https://www.google.com/maps/place/Casa+Pepe,\n')
open(A + 'Saved Places.json', 'w').write(json.dumps({'type': 'FeatureCollection', 'features': [
    {'geometry': {'coordinates': [-3.7, 40.42]}, 'properties': {'google_maps_url': 'https://maps.google.com/?cid=9', 'location': {'name': 'Hostal Madrid Centro', 'address': 'Calle Mayor 1, 28013 Madrid, España'}}}]}))
open(A + 'Gira.kml', 'w').write('<?xml version="1.0"?><kml><Document><Placemark><name>Festival Viña Rock</name><Point><coordinates>-1.45,39.05,0</coordinates></Point></Placemark></Document></kml>')

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append('JS: ' + str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        ok(await pg.locator('.nav a[data-nav="directorio"]').count() == 1, 'Directorio en el menú de la oficina')
        await pg.click('.nav a[data-nav="directorio"]'); await pg.wait_for_selector('.tarjeta.dir')
        n0 = await pg.locator('.tarjeta.dir').count()
        ok(n0 == 6, f'Directorio de ejemplo con 6 fichas ({n0})')
        await pg.screenshot(path='dir_01_lista.png')
        await pg.click('[data-cat="hotel"]'); await pg.wait_for_timeout(200)
        ok(await pg.locator('.tarjeta.dir').count() == 1, 'Filtro por tipo (Hoteles)')
        await pg.click('[data-cat=""]'); await pg.fill('#d-texto', 'factura'); await pg.wait_for_timeout(500)
        ok(await pg.locator('.tarjeta.dir').count() == 1, 'El buscador encuentra texto dentro de las notas')
        await pg.fill('#d-texto', ''); await pg.wait_for_timeout(500)
        # Ficha + nota
        await pg.click('.tarjeta.dir:has-text("Sala Porta Caeli")'); await pg.wait_for_selector('#f-nota')
        await pg.fill('#f-nota textarea', 'Probado el 24/11: el muelle está en obras.'); await pg.click('#f-nota [type=submit]'); await pg.wait_for_timeout(400)
        t = await pg.inner_text('.bitacora')
        ok('muelle está en obras' in t and 'Marta' in t, 'Añadir nota con autor y fecha')
        await pg.screenshot(path='dir_02_ficha.png', full_page=True)
        # Nueva ficha
        await pg.goto(APP + '#/directorio/nuevo'); await pg.wait_for_selector('#f-dir')
        await pg.select_option('[name=categoria]', 'ensayo'); await pg.fill('[name=nombre]', 'Estudios El Garaje'); await pg.fill('[name=ciudad]', 'León')
        await pg.select_option('[name=valoracion]', '3'); await pg.fill('[name=etiquetas]', 'barato, céntrico')
        await pg.click('#f-dir [type=submit]'); await pg.wait_for_selector('.ficha-cab')
        ok('Estudios El Garaje' in await pg.inner_text('.ficha-cab') and 'barato' in (await pg.inner_text('.ficha-cab')).lower(), 'Crear ficha con etiquetas y valoración')
        # Importar
        await pg.goto(APP + '#/directorio/importar'); await pg.wait_for_selector('#i-archivos')
        await pg.set_input_files('#i-archivos', [A + 'Salas Castilla.csv', A + 'Saved Places.json', A + 'Gira.kml'])
        await pg.wait_for_selector('#i-previa tbody tr'); await pg.wait_for_timeout(300)
        filas = await pg.locator('#i-previa tbody tr').count()
        ok(filas == 6, f'Lee CSV + JSON + KML a la vez ({filas} sitios)')
        dup = await pg.locator('#i-previa tr.dup').count()
        ok(dup == 1, 'Marca como duplicada la sala que ya estaba')
        await pg.screenshot(path='dir_03_importar.png', full_page=True)
        await pg.click('#i-importar'); await pg.wait_for_selector('.tarjeta.dir'); await pg.wait_for_timeout(300)
        total = await pg.locator('.tarjeta.dir').count()
        ok(total == 6 + 1 + 5, f'Importados 5 nuevos (sin el duplicado): total {total}')
        db = await pg.evaluate("Object.fromEntries(window.__db)")
        imp = {v['nombre']: v for k, v in db.items() if '/directorio/' in k}
        ok(imp['Sala Berlín']['categoria'] == 'sala' and imp['Taberna El Rincón']['categoria'] == 'restaurante' and imp['Hostal Madrid Centro']['categoria'] == 'hotel' and imp['Festival Viña Rock']['categoria'] == 'festival', 'Tipos detectados automáticamente (sala, restaurante, hotel, festival)')
        ok(imp['Casa Pepe']['categoria'] == 'otro' and imp['Hostal Madrid Centro']['ciudad'] == 'Madrid' and imp['Sala Berlín']['lat'] == 42.0, 'Sin tipo → el elegido; ciudad desde la dirección; coordenadas del enlace')
        # Usar en hoja de ruta
        await pg.goto(APP + '#/evento/nuevo'); await pg.wait_for_selector('#f-ev')
        await pg.click('[data-dir="venue"]'); await pg.wait_for_selector('#m-lista')
        await pg.fill('#m-buscar', 'berl'); await pg.wait_for_timeout(200); await pg.click('#m-lista [data-id]')
        ok(await pg.input_value('[name="venue.nombre"]') == 'Sala Berlín', 'Hoja de ruta: elegir recinto del directorio')
        await pg.click('[data-dir="hotel"]'); await pg.wait_for_selector('#m-lista'); await pg.click('#m-lista [data-id]:has-text("Hotel Imperial")')
        ok(await pg.input_value('[name="hotel.nombre"]') == 'Hotel Imperial', 'Hoja de ruta: elegir hotel del directorio')
        await pg.screenshot(path='dir_04_hoja.png')
        # Desde ficha: usar en hoja
        await pg.goto(APP + '#/evento/nuevo?dir=d3'); await pg.wait_for_selector('#f-ev')
        ok(await pg.input_value('[name="venue.nombre"]') == 'Festival Sonorama Ribera' and await pg.input_value('[name=tipo]') == 'festival', 'Desde una ficha: nueva hoja ya rellena (festival)')
        # Lugares → directorio
        await pg.goto(APP + '#/lugares?ev=e1'); await pg.wait_for_selector('#b-buscar'); await pg.wait_for_timeout(200)
        await pg.click('#b-buscar'); await pg.wait_for_selector('[data-dir]'); await pg.click('[data-dir] >> nth=0'); await pg.wait_for_selector('#f-dir')
        ok(await pg.input_value('[name=categoria]') == 'restaurante' and await pg.input_value('[name=nombre]') != '', 'Lugares cercanos → «Al directorio» abre la ficha rellena')
        # Lector no ve directorio
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas'); await pg.click('[data-p="luis@banda.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/directorio'); await pg.wait_for_timeout(600)
        ok('Directorio de ' in await pg.inner_text('.pagina') and await pg.locator('.pestanas a[href*="oficina="]').count() == 0, 'Los miembros de banda ven el de su banda, no el de la oficina (v3.43)')
        r = await pg.evaluate("""(async () => { const F = await import('./js/demo/firebase-firestore.js'); try { await F.getDoc(F.doc({}, 'oficinas', 'o_mt', 'directorio', 'd1')); return 'leido'; } catch (e) { return e.code; } })()""")
        ok(r == 'permission-denied', 'Base de datos: un lector no puede leer el directorio')
        # Consulta: ve pero no edita
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas'); await pg.click('[data-p="consulta@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/directorio/d1'); await pg.wait_for_selector('.ficha-cab')
        ok(await pg.locator('#f-nota').count() == 0 and await pg.locator('a[href$="/editar"]').count() == 0, 'Consulta ve el directorio sin poder editar')
        # Escritorio
        ctx2 = await b.new_context(viewport={'width': 1366, 'height': 860}); await ctx2.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg2 = await ctx2.new_page(); pg2.on('pageerror', lambda e: errores.append('JS desk: ' + str(e)))
        await pg2.goto(APP); await pg2.wait_for_selector('.personas'); await pg2.click('[data-p="admin@demo.stagepilot"]'); await pg2.wait_for_selector('.nav')
        await pg2.goto(APP + '#/directorio'); await pg2.wait_for_selector('.tarjeta.dir'); await pg2.screenshot(path='dir_05_escritorio.png')
        ok(True, 'Directorio en escritorio')
        await b.close()
    print('\nERRORES:', errores if errores else 'ninguno')
asyncio.run(main())
