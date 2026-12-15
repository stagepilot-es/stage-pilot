# v3.21: orden y bloques de la hoja impresa (y del texto para WhatsApp)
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
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        # Hoja impresa de serie: Recinto antes que Contactos y con Hotel
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('[data-acc="imprimir"]')
        await pg.evaluate("window.print = () => {}"); await pg.click('[data-acc="imprimir"]'); await pg.wait_for_timeout(300)
        tits = await pg.eval_on_selector_all('#print section h2', 'hs => hs.map(h => h.innerText.trim().toLowerCase())')
        ok('hotel' in tits and tits.index('recinto') < tits.index('contactos'), f'De serie salen los bloques con datos en su orden ({len(tits)} bloques)')
        await pg.reload()
        # Editor
        await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#h-orden li')
        n = await pg.locator('#h-orden li').count()
        ok(n == 24, f'El editor lista los 24 bloques ({n})')
        ok(await pg.locator('#h-orden li.vacio-h').count() > 0, 'Marca los bloques sin datos («no sale»)')
        ok(await pg.locator('#h-orden input[data-ver]:checked').count() == n, 'De serie están todos marcados')
        await pg.uncheck('#h-orden [data-ver="hotel"]')
        for _ in range(25):
            btn = pg.locator('#h-orden [data-k="contactos"] [data-ord="-1"]')
            if await btn.is_disabled(): break
            await btn.click()
        ok((await pg.eval_on_selector('#h-orden li', 'l => l.dataset.k')) == 'contactos', 'Las flechas suben un bloque hasta arriba')
        await pg.screenshot(path='v52_01_editor.png', clip=await pg.locator('#hoja-bloques').bounding_box())
        await pg.click('#f-ev [type=submit]'); await pg.wait_for_url(re.compile(r'#/evento/e1$')); await pg.wait_for_timeout(400)
        # Se refleja en la impresa
        await pg.evaluate("window.print = () => {}"); await pg.click('[data-acc="imprimir"]'); await pg.wait_for_timeout(300)
        tits = await pg.eval_on_selector_all('#print section h2', 'hs => hs.map(h => h.innerText.trim().toLowerCase())')
        ok('hotel' not in tits, 'El bloque quitado no sale en la hoja impresa')
        ok(tits and tits[0] == 'contactos', f'El orden elegido se respeta ({tits[:3]})')
        # Y en el texto para WhatsApp
        txt = await pg.evaluate("async () => { const X = await import('./js/export.js'); const { state } = await import('./js/db.js'); return X.textoHoja(state.eventos.find(e => e.id === 'e1')); }")
        ok('Hotel Imperial' not in txt and 'CONTACTOS' in txt, 'El texto para compartir tampoco lo lleva')
        await pg.reload()
        # Se guarda: al volver a editar sigue igual; «orden de serie» lo deshace
        await pg.goto(APP + '#/evento/e1/editar'); await pg.wait_for_selector('#h-orden li')
        ok(not await pg.is_checked('#h-orden [data-ver="hotel"]'), 'Queda guardado')
        await pg.click('#h-orden-serie')
        ok((await pg.eval_on_selector('#h-orden li', 'l => l.dataset.k')) == 'tiempo' and await pg.is_checked('#h-orden [data-ver="hotel"]'), 'Volver al orden de serie')
        # Móvil
        await pg.set_viewport_size({'width': 390, 'height': 844}); await pg.wait_for_timeout(200)
        ok(await pg.evaluate('document.documentElement.scrollWidth') <= 392, 'Sin desbordar en el móvil')
        ok(not fallos, f'Sin errores {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
