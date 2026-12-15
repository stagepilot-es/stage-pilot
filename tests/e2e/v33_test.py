import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
ESPIA = """window.__notis = []; const N0 = window.Notification;
window.Notification = class extends N0 { constructor(t, o) { super(t, o); window.__notis.push({ t, b: o && o.body, url: o && o.data && o.data.url }); } };
window.Notification.requestPermission = () => Promise.resolve('granted'); Object.defineProperty(window.Notification, 'permission', { get: () => 'granted' });"""
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.grant_permissions(['notifications'], origin='http://127.0.0.1:8766')
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1;' + ESPIA)
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'JS: {e}'))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.tarjeta')
        await pg.goto(APP + '#/ajustes'); await pg.wait_for_selector('#notificaciones')
        ok(await pg.locator('#n-on').count() == 1, 'Ajustes: botón «Activar notificaciones»')
        ok(await pg.locator('[data-aviso="vehiculos"]').count() == 1 and await pg.locator('[data-aviso="solicitudes"]').count() == 0, 'Tipos de aviso según el rol (oficina sí ve vehículos; solicitudes solo admin)')
        await pg.click('#n-on'); await pg.wait_for_selector('#n-off'); await pg.wait_for_timeout(600)
        notis = await pg.evaluate('window.__notis')
        ok(any('activadas' in (n['b'] or '') for n in notis), 'Al activar llega una notificación de confirmación')
        ok(any(n['t'].startswith('ITV · Furgoneta') for n in notis) and any(n['t'].startswith('Seguro · Coche') for n in notis), 'Avisos de ITV (en 18 días) y seguro caducado')
        await pg.click('#n-probar'); await pg.wait_for_timeout(300)
        ok(any('prueba' in n['t'] for n in await pg.evaluate('window.__notis')), 'Notificación de prueba')
        await pg.screenshot(path='v33_ajustes.png', full_page=False)
        # Cambio hecho por otra persona
        n0 = len(await pg.evaluate('window.__notis'))
        await pg.evaluate("""(async () => { const db = await import('./js/db.js'); const A = await import('./js/avisos.js');
          const e = db.state.eventos.find(x => x.id === 'e1'); e.updatedBy = 'ana@banda.demo'; e.updatedAt = { seconds: Math.floor(Date.now()/1000) + 99 }; A.revisar(); })()""")
        await pg.wait_for_timeout(300); nuevas = (await pg.evaluate('window.__notis'))[n0:]
        ok(any(n['t'].startswith('Hoja cambiada') and n['url'] == '#/evento/e1' for n in nuevas), 'Hoja cambiada por otra persona → notificación que abre esa hoja')
        await pg.evaluate("""(async () => { const db = await import('./js/db.js'); const A = await import('./js/avisos.js');
          const e = db.state.eventos.find(x => x.id === 'e2'); e.updatedBy = 'resp@mt.demo'; e.updatedAt = { seconds: Math.floor(Date.now()/1000) + 120 }; A.revisar(); })()""")
        await pg.wait_for_timeout(300); ok(not any('e2' in (n['url'] or '') for n in (await pg.evaluate('window.__notis'))[n0:]), 'Mis propios cambios no me avisan')
        # Preferencias
        await pg.uncheck('[data-aviso="cambios"]'); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("JSON.parse(localStorage.getItem('mt.avisosPrefs')).cambios") is False, 'Preferencias guardadas')
        await pg.click('#n-off'); await pg.wait_for_selector('#n-on'); ok(True, 'Desactivar')
        # Recordatorio del día: hoja de hoy
        await pg.check('[data-aviso="cambios"]'); await pg.click('#n-on'); await pg.wait_for_selector('#n-off')
        n1 = len(await pg.evaluate('window.__notis'))
        await pg.evaluate("""(async () => { const db = await import('./js/db.js'); const A = await import('./js/avisos.js'); const u = await import('./js/util.js');
          const e = db.state.eventos.find(x => x.id === 'e1'); e.fecha = u.todayISO(); e.horario = [{ hora: '16:00', actividad: 'Citación' }, { hora: '22:00', actividad: 'SHOW' }];
          const real = Date.prototype.getHours; Date.prototype.getHours = function () { return 10; }; A.revisar(true); Date.prototype.getHours = real; })()""")
        await pg.wait_for_timeout(300); nuevas = (await pg.evaluate('window.__notis'))[n1:]
        ok(any(n['t'].startswith('Hoy:') and 'Citación 16:00' in (n['b'] or '') for n in nuevas), f'Recordatorio del día con la hora de citación ({[n["t"] for n in nuevas]})')
        await b.close()
    print('\nERRORES:', errores or 'ninguno')
asyncio.run(main())
