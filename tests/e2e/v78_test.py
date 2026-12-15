# v3.47.0: el permiso de bandas ya no deja saltarse los propios límites invitando a otra cuenta.
# Invita el responsable o un editor que ve todos los apartados de la banda; los demás ven un aviso. El color de una banda solo admite #hex.
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
GA = 'oficinas/o_mt/grupos/g_acoples'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)

def op(js):
    return f"""async () => {{ const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore();
        try {{ {js}; return 'SI'; }} catch (e) {{ return 'NO'; }} }}"""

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
        async def cambiar(quien):
            await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{quien}"]'); await pg.wait_for_selector('.nav')
        f = lambda e: f"updatedBy: '{e}', updatedAt: F.serverTimestamp()"

        # Editor sin límites (Javi): invita como siempre
        await entrar('editor@mt.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#invitacion')
        ok(await pg.locator('#inv-lista').count() == 1 and await pg.locator('#b-mostrar').count() == 1, 'Editor sin límites: ve invitar por correo y el enlace general')
        await pg.evaluate("document.querySelector('.inv-general').open = true"); await pg.click('#b-mostrar'); await pg.wait_for_timeout(500)
        ok('#/unirse' in await pg.input_value('#inv-url') or len(await pg.input_value('#inv-url')) > 20, 'Editor sin límites: obtiene el enlace')
        # La responsable le quita ver las finanzas
        await cambiar('resp@mt.demo')
        r = await pg.evaluate(op(f"await F.updateDoc(F.doc(db, 'oficinas/o_mt/staff/editor@mt.demo'), {{ permisos: {{ finanzasVer: false, finanzas: false }}, {f('resp@mt.demo')} }})"))
        ok(r == 'SI', 'Responsable: limita al editor')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#invitacion')
        ok(await pg.locator('#inv-lista').count() == 1, 'Responsable: sigue invitando')
        # Editor con límites
        await cambiar('editor@mt.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#invitacion'); await pg.wait_for_timeout(400)
        t = await pg.inner_text('#invitacion')
        ok(await pg.locator('#inv-lista').count() == 0 and await pg.locator('#b-mostrar').count() == 0, 'Editor con límites: no ve los botones de invitar')
        ok('Invitar a la banda lo hace el responsable' in t, 'Editor con límites: ve el aviso')
        ok(await pg.locator('#miembros').count() == 1, 'Editor con límites: sigue viendo los miembros')
        for vp, n in (({'width': 1280, 'height': 900}, 'e'), ({'width': 390, 'height': 844}, 'v'), ({'width': 844, 'height': 390}, 'h')):
            await pg.set_viewport_size(vp); await pg.wait_for_timeout(200)
            await pg.locator('#invitacion').screenshot(path=f'v78_aviso_{n}.png')
        await pg.set_viewport_size({'width': 1280, 'height': 900})
        r = await pg.evaluate(op(f"await F.getDoc(F.doc(db, '{GA}/privado/invitacion'))"))
        ok(r == 'NO', 'Editor con límites: la base de datos le niega el enlace')
        r = await pg.evaluate(op(f"await F.setDoc(F.doc(db, '{GA}/lectores/otra.cuenta@demo.es'), {{ email: 'otra.cuenta@demo.es', nombre: '', rol: 'lector', {f('editor@mt.demo')} }})"))
        ok(r == 'NO', 'Editor con límites: la base de datos le niega invitar a otra cuenta')
        # Color de banda no válido: no llega al estilo
        await cambiar('resp@mt.demo')
        r = await pg.evaluate(op(f"await F.updateDoc(F.doc(db, '{GA}'), {{ color: 'red;background:url(https://example.com/x.png)', {f('resp@mt.demo')} }})"))
        ok(r == 'SI', 'Se guarda un color no válido (como haría un atacante)')
        await pg.goto(APP + '#/grupos'); await pg.reload(); await pg.wait_for_selector('.tarjeta.grupo')
        estilos = await pg.evaluate("[...document.querySelectorAll('[style]')].map(e => e.getAttribute('style')).join(' ')")
        ok('example.com' not in estilos, 'Un color de banda no válido no llega a los estilos')
        ok(not fallos, 'Sin errores de JavaScript: ' + '; '.join(fallos[:3]))
        await b.close()
    print('ERRORES: ' + ('ninguno' if not errores else '; '.join(errores)))

asyncio.run(main())
