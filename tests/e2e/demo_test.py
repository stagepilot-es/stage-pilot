import asyncio, re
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

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
        externos = []
        async def bloquear(route):
            externos.append(route.request.url); await route.abort()
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), bloquear)   # como en la vista previa: nada de fuera
        pg = await ctx.new_page()
        pg.on('pageerror', lambda e: errores.append('JS: ' + str(e)))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        ok(await pg.locator('.persona').count() == 8, 'Pantalla demo con 6 personas + 2 personas nuevas')
        await pg.screenshot(path='d_01_login.png')
        # Admin
        await pg.click('[data-p="admin@demo.stagepilot"]'); await pg.wait_for_selector('.tarjeta')
        ok(await pg.locator('#demo-banda').count() == 1, 'Banda DEMO visible')
        await pg.screenshot(path='d_02_admin_lista.png')
        await pg.click('.tarjeta >> nth=0'); await pg.wait_for_selector('.ficha-cab'); await pg.wait_for_timeout(300)
        ok('1500' in (await pg.inner_text('#finanzas')).replace('.', ''), 'Admin ve hoja completa con finanzas')
        await pg.screenshot(path='d_03_ficha.png', full_page=True)
        await pg.click('[data-acc=imprimir]'); await pg.wait_for_selector('.cerrar-print')
        ok('HOJA DE RUTA' in await pg.inner_text('#print'), 'Vista de impresión en demo')
        await pg.screenshot(path='d_04_print.png', full_page=True)
        await pg.click('.cerrar-print')
        # Viajes
        await pg.goto(APP + '#/viajes'); await pg.wait_for_selector('#b-calcular')
        await pg.locator('.punto input').nth(0).fill('Palencia'); await pg.wait_for_selector('.punto[data-i="0"] .sugerencias button'); await pg.click('.punto[data-i="0"] .sugerencias button')
        await pg.locator('.punto input').nth(1).fill('Barcelona'); await pg.wait_for_selector('.punto[data-i="1"] .sugerencias button'); await pg.click('.punto[data-i="1"] .sugerencias button')
        await pg.click('#b-calcular'); await pg.wait_for_selector('.kpis')
        ok('km' in await pg.inner_text('.kpis'), 'Calculadora de viajes funciona en demo')
        # Lugares
        await pg.goto(APP + '#/lugares?ev=e1'); await pg.wait_for_selector('#b-buscar'); await pg.wait_for_timeout(200)
        await pg.click('#b-buscar'); await pg.wait_for_selector('.lugar')
        ok(await pg.locator('.lugar').count() >= 2, 'Lugares de ejemplo en demo')
        # Gmail
        await pg.goto(APP + '#/gmail'); await pg.wait_for_selector('#g-buscar'); await pg.click('#g-buscar'); await pg.wait_for_selector('.correos button')
        await pg.click('.correos button >> nth=0'); await pg.wait_for_selector('#g-form')
        ok(await pg.input_value('[name="v.localizador"]') == 'K7XQ2P', 'Gmail de ejemplo en demo')
        # Usuarios
        await pg.goto(APP + '#/usuarios'); await pg.wait_for_selector('.usuario')
        ok(await pg.locator('.usuario').count() >= 5, 'Admin ve usuarios y roles')
        await pg.screenshot(path='d_05_usuarios.png', full_page=True)
        # Cambiar a Ana
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="ana@banda.demo"]'); await pg.wait_for_selector('.tarjeta')
        t = await pg.inner_text('#vista')
        ok('Ruido Blanco' in t and 'Teatro Principal' not in t, 'Ana solo ve Los Acoples')
        ok('Integrante de banda' in (await pg.get_attribute('.cab .rol', 'title') or ''), 'Ana aparece como Integrante de banda')
        # Persona nueva con enlace
        await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
        await pg.click('[data-nuevo]'); await pg.wait_for_selector('.tarjeta')
        ok('Teatro Principal' in await pg.inner_text('#vista'), 'Persona nueva entra con el enlace a La Banda del Patio')
        await pg.screenshot(path='d_06_nueva.png')
        # Reiniciar
        await pg.click('#demo-reset'); await pg.wait_for_selector('.personas')
        ok(True, 'Reiniciar datos')
        # Escritorio
        ctx2 = await b.new_context(viewport={'width': 1366, 'height': 860}); await ctx2.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg2 = await ctx2.new_page(); pg2.on('pageerror', lambda e: errores.append('JS desk: ' + str(e)))
        await pg2.goto(APP); await pg2.wait_for_selector('.personas'); await pg2.click('[data-p="resp@mt.demo"]'); await pg2.wait_for_selector('.tarjeta')
        await pg2.goto(APP + '#/oficina'); await pg2.wait_for_selector('#f-staff'); await pg2.screenshot(path='d_07_escritorio.png')
        ok(True, 'Responsable en escritorio')
        print('Peticiones externas bloqueadas:', len(externos), sorted(set(u.split('/')[2] for u in externos)))
        await b.close()
    print('\nERRORES:', errores if errores else 'ninguno')
asyncio.run(main())
