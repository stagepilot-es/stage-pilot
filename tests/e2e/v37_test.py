# v3.7: guía interactiva completa — recorre todos los pasos y comprueba que cada uno señala algo que existe
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
SIN_FOCO = {'Bloques plegados', 'Sin cobertura también funciona', 'Ventas de merch', '¡Listo!', 'Enlace para el técnico de la sala'}
async def recorrido(b, persona, vp, minimo):
    ctx = await b.new_context(viewport=vp, has_touch=vp['width'] < 900)
    await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1')
    await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
    pg = await ctx.new_page(); fallos = []
    pg.on('pageerror', lambda e: fallos.append(str(e)))
    pg.on('dialog', lambda d: asyncio.ensure_future(d.accept()))
    await pg.goto(APP); await pg.wait_for_selector('.personas')
    await pg.click(f'[data-p="{persona}"]'); await pg.wait_for_selector('.nav'); await pg.wait_for_timeout(500)
    await pg.click('#cab-ayuda'); await pg.wait_for_selector('#tour [data-cap="*"]')
    caps = await pg.locator('#tour .tour-cap').all_inner_texts()
    await pg.click('#tour [data-cap="*"]'); await pg.wait_for_function("/ de \\d+/.test(document.querySelector('#tour .tour-cab')?.textContent || '')")
    total = int(re.search(r'de (\d+)', await pg.inner_text('#tour .tour-cab')).group(1))
    sin, titulos = [], []
    for i in range(total):
        await pg.wait_for_timeout(450)
        t = await pg.inner_text('#tour h3'); titulos.append(t)
        if await pg.evaluate("document.querySelector('#tour .tour-foco').classList.contains('sin')") and not t.startswith('Hola') and t not in SIN_FOCO:
            sin.append(t)
        if i == total - 1: break
        await pg.click('#tour [data-t="sig"]')
    await pg.screenshot(path=f'v37_{persona.split("@")[0]}.png')
    await pg.click('#tour [data-t="fin"]'); await pg.wait_for_timeout(300)
    await ctx.close()
    return caps, total, sin, titulos, fallos
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        caps, total, sin, tit, fallos = await recorrido(b, 'admin@demo.stagepilot', {'width': 1280, 'height': 900}, 90)
        print('  admin:', len(caps) - 1, 'capítulos,', total, 'pasos')
        ok(total >= 90, f'Administrador: guía completa con {total} pasos')
        ok(any('Riders y stage plot' in c for c in caps) and any('Preproducción' in c for c in caps), 'Capítulos nuevos: Riders y stage plot, Preproducción')
        for x in ['Bloques plegados', 'Técnica del recinto', 'Show y setlist', 'Seguridad y emergencias', 'Pegar texto y autorrellenar', 'Stage plot a pantalla completa', 'Notificaciones', 'Instalar la app', 'Más opciones (⋯)', 'Parkings para tu vehículo', 'Simulación (solo el administrador)']:
            ok(x in tit, f'La guía explica «{x}»')
        ok(not sin, f'Cada paso señala su parte de la pantalla (sin encontrar: {sin})')
        ok(not fallos, f'Sin errores (admin) {fallos[:2]}')
        caps, total, sin, tit, fallos = await recorrido(b, 'luis@banda.demo', {'width': 390, 'height': 844}, 20)
        print('  lector:', total, 'pasos')
        ok(total >= 20 and 'Finanzas (solo la oficina)' not in tit and 'Preproducción' not in ' '.join(caps), f'Lector en móvil: guía adaptada ({total} pasos, sin partes de la oficina)')
        ok(not sin, f'Lector: cada paso señala su parte (sin encontrar: {sin})')
        ok(not fallos, f'Sin errores (lector) {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
