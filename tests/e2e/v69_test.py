# v3.40: roles nuevos (Responsable de oficina, Editor de oficina, Integrante de banda) y permisos Ver/Editar por apartado y persona
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
DB = "Object.fromEntries(window.__db)"
GA = 'oficinas/o_mt/grupos/g_acoples'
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
        ctx = await b.new_context(viewport={'width': 412, 'height': 900}, has_touch=True)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        # --- Responsable: solo dos roles en la oficina y tabla de permisos por persona
        await entrar(pg, 'resp@mt.demo')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#staff')
        opciones = await pg.eval_on_selector_all('#staff li:nth-of-type(2) .sel-rol option', 'els => els.map(e => e.textContent)')
        ok(opciones == ['Responsable de oficina', 'Editor de oficina'], f'Roles de oficina: {opciones}')
        txt = await pg.inner_text('.pagina')
        ok('Consulta' not in txt, 'Ya no existe el rol Consulta')
        ok(await pg.locator('#staff [data-perm]').count() == 0 and await pg.locator('#staff ~ p a[href="#/personas"], a[href="#/personas"]').count() >= 1, 'Mi oficina ya no tiene tablas: enlace a Personas y permisos')
        # Quitarle a Sara (editora) lo que quiera, desde Más → Personas y permisos
        await pg.goto(APP + '#/personas'); await pg.wait_for_selector('[data-banda="g_acoples"] [data-miembro]')
        sara = pg.locator('#p-oficina [data-staff="consulta@mt.demo"]')
        await sara.locator('summary').click()
        await sara.locator('[data-perm="viajesVer"]').uncheck(); await pg.wait_for_timeout(400)
        db = await pg.evaluate(DB); st = db['oficinas/o_mt/staff/consulta@mt.demo']
        ok(st['permisos']['viajesVer'] is False and st['permisos']['viajes'] is False, 'Quitar «Ve» también quita «Edita» y se guarda en la ficha')
        # Banda: miembros sin selector de rol y con permisos por apartado
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#miembros [data-miembro]')
        ok(await pg.locator('#miembros .sel-rol').count() == 0 and await pg.locator('#miembros [data-perm]').count() == 0, 'Los miembros de banda no tienen selector de rol ni tabla (está en Personas y permisos)')
        await pg.goto(APP + '#/personas'); await pg.wait_for_selector('[data-banda="g_acoples"] [data-miembro]')
        luis = pg.locator('[data-banda="g_acoples"] [data-miembro="luis@banda.demo"]')
        await luis.locator('summary').click()
        await luis.locator('[data-perm="hojas"]').check(); await pg.wait_for_timeout(400)
        db = await pg.evaluate(DB); lm = db[f'{GA}/lectores/luis@banda.demo']
        ok(lm['permisos']['hojas'] is True and lm['permisos']['hojasVer'] is True and lm['rol'] == 'lector', 'Dar «Edita» hojas a Luis también le da «Ve» y sigue siendo integrante')
        await pg.screenshot(path='v69_01_permisos.png')
        # --- Luis ya puede editar hojas de su banda
        await entrar(pg, 'luis@banda.demo')
        ok('Integrante de banda' in (await pg.get_attribute('.cab .rol', 'title') or ''), 'Luis: cabecera «Integrante de banda»')
        await pg.goto(APP + '#/evento/nuevo'); await pg.wait_for_timeout(600)
        ok(await pg.locator('form').count() > 0, 'Luis (con permiso en hojas) puede crear hojas de ruta')
        await pg.goto(APP + '#/riders'); await pg.wait_for_timeout(500)
        ok(await pg.locator('#f-rider, .nuevo-rider, [data-nuevo-rider]').count() == 0, 'Luis sin permiso en riders no los crea')
        # --- Ana (permisos completos) ve y edita el DNI
        await entrar(pg, 'ana@banda.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#dni-banda')
        ok(await pg.locator('#dni-banda').count() == 1, 'Ana ve el DNI de su banda')
        await entrar(pg, 'luis@banda.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_timeout(600)
        ok(await pg.locator('#dni-banda').count() == 0, 'Luis (sin «Ve» DNI) no ve el DNI')
        # --- Sara: editora de oficina sin Viajes ni Finanzas
        await entrar(pg, 'consulta@mt.demo')
        ok('Editor de oficina' in (await pg.get_attribute('.cab .rol', 'title') or ''), 'Sara: cabecera «Editor de oficina»')
        ok(await pg.locator('.nav a[data-nav="viajes"]:not([hidden])').count() == 0, 'Sara no ve Viajes (se lo quitó el responsable)')
        await pg.goto(APP + '#/finanzas'); await pg.wait_for_timeout(500)
        ok('/finanzas' not in pg.url, 'Sara no entra en Finanzas')
        await pg.goto(APP + '#/directorio/nuevo'); await pg.wait_for_timeout(500)
        ok('/directorio/nuevo' not in pg.url, 'Sara (Directorio solo ver) no crea fichas')
        await pg.goto(APP + '#/directorio'); await pg.wait_for_timeout(500)
        ok('/directorio' in pg.url, 'Sara sí ve el Directorio')
        ok(not fallos, 'Sin errores de JavaScript: ' + '; '.join(fallos[:3]))
        await b.close()
    print('ERRORES: ' + ('; '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
