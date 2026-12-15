# v3.20: tiempo previsto en la hoja de ruta (aunque el recinto no tenga coordenadas) y en la hoja impresa
import asyncio, re, datetime
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
def dia(n): return (datetime.date.today() + datetime.timedelta(days=n)).isoformat()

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
        # Hoja dentro de 3 días, en Madrid, SIN coordenadas del recinto y con hora de concierto
        await pg.evaluate("""async (f) => { const F = await import('./js/demo/firebase-firestore.js');
          await F.updateDoc(F.doc({}, 'oficinas', 'o_mt', 'grupos', 'g_acoples', 'eventos', 'e1'),
            { fecha: f, ciudad: 'Madrid', venue: { nombre: 'Sala Prueba', cubierto: 'no' },
              horario: [{ hora: '18:00', actividad: 'Prueba de sonido' }, { hora: '22:00', actividad: 'Concierto' }] }); }""", dia(3))
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('#tiempo .t-show', timeout=8000)
        t = await pg.inner_text('#tiempo')
        ok('en Madrid' in t, 'Busca la ciudad aunque el recinto no tenga coordenadas')
        ok('°' in t and 'lluvia' in t and 'viento' in t, 'Temperaturas, lluvia y viento')
        ok('A la hora del concierto (22:00)' in t, 'Tiempo a la hora del concierto')
        ok('se pone el sol' in t, 'Hora de la puesta de sol')
        await pg.locator('#tiempo').screenshot(path='v51_01_tiempo.png')
        # Impresa
        await pg.evaluate("window.print = () => {}"); await pg.click('[data-acc="imprimir"]'); await pg.wait_for_timeout(500)
        ok(await pg.locator('#print .p2-tiempo').count() == 1 and 'Madrid' in await pg.inner_text('#print .p2-tiempo'), 'El tiempo sale en la hoja impresa')
        # Lejos: aviso de cuándo aparece
        await pg.evaluate("""async (f) => { const F = await import('./js/demo/firebase-firestore.js');
          await F.updateDoc(F.doc({}, 'oficinas', 'o_mt', 'grupos', 'g_acoples', 'eventos', 'e1'), { fecha: f }); }""", dia(40))
        await pg.goto(APP + '#/evento/e1'); await pg.reload(); await pg.wait_for_selector('#tiempo')
        ok('16 días antes' in await pg.inner_text('#tiempo'), 'Si falta mucho, dice cuándo aparecerá')
        # Móvil vertical
        await pg.set_viewport_size({'width': 390, 'height': 844})
        await pg.evaluate("""async (f) => { const F = await import('./js/demo/firebase-firestore.js');
          await F.updateDoc(F.doc({}, 'oficinas', 'o_mt', 'grupos', 'g_acoples', 'eventos', 'e1'), { fecha: f }); }""", dia(1))
        await pg.reload(); await pg.wait_for_selector('#tiempo .t-show', timeout=8000)
        ok(await pg.evaluate('document.documentElement.scrollWidth') <= 392, 'Sin desbordar en el móvil')
        await pg.locator('#tiempo').screenshot(path='v51_02_movil.png')
        ok(not fallos, f'Sin errores {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
