# v3.46.2: revisión de seguridad. La demo reproduce las reglas nuevas:
# un editor de oficina no se añade a sí mismo a una banda ni da el rol antiguo «editor de banda» (saltaría sus límites),
# y la marca de simulación de una oficina solo la pone el administrador. Lo normal sigue funcionando.
import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
GA = 'oficinas/o_mt/grupos/g_acoples'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)

def escribir(js_op):
    return f"""async () => {{ const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore();
        try {{ {js_op}; return 'SI'; }} catch (e) {{ return 'NO'; }} }}"""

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
        async def cambiar():
            await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
        f = lambda e: f"updatedBy: '{e}', updatedAt: F.serverTimestamp()"

        # Editor de oficina (Javi)
        await entrar('editor@mt.demo')
        r = await pg.evaluate(escribir(f"await F.setDoc(F.doc(db, '{GA}/lectores/editor@mt.demo'), {{ email: 'editor@mt.demo', nombre: '', rol: 'lector', {f('editor@mt.demo')} }})"))
        ok(r == 'NO', 'Editor: no puede añadirse a sí mismo a la banda')
        r = await pg.evaluate(escribir(f"await F.setDoc(F.doc(db, '{GA}/lectores/x1@demo.es'), {{ email: 'x1@demo.es', nombre: '', rol: 'editor', {f('editor@mt.demo')} }})"))
        ok(r == 'NO', 'Editor: no puede invitar con el rol antiguo «editor de banda»')
        r = await pg.evaluate(escribir(f"await F.setDoc(F.doc(db, '{GA}/lectores/x2@demo.es'), {{ email: 'x2@demo.es', nombre: 'X', rol: 'lector', {f('editor@mt.demo')} }})"))
        ok(r == 'SI', 'Editor: sí invita a otra persona como integrante')
        r = await pg.evaluate(escribir(f"await F.setDoc(F.doc(db, '{GA}/lectores/x2@demo.es'), {{ email: 'x2@demo.es', nombre: 'X2', {f('editor@mt.demo')} }}, {{ merge: true }})"))
        ok(r == 'SI', 'Editor: sí reenvía la invitación')
        # Responsable (Marta)
        await cambiar(); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        r = await pg.evaluate(escribir(f"await F.updateDoc(F.doc(db, 'oficinas/o_mt'), {{ simulacion: true, {f('resp@mt.demo')} }})"))
        ok(r == 'NO', 'Responsable: no puede marcar su oficina como simulación')
        r = await pg.evaluate(escribir(f"await F.updateDoc(F.doc(db, 'oficinas/o_mt'), {{ contacto: '600 000 000', {f('resp@mt.demo')} }})"))
        ok(r == 'SI', 'Responsable: sí cambia los datos de su oficina')
        r = await pg.evaluate(escribir(f"await F.setDoc(F.doc(db, '{GA}/lectores/x3@demo.es'), {{ email: 'x3@demo.es', nombre: '', rol: 'editor', {f('resp@mt.demo')} }})"))
        ok(r == 'SI', 'Responsable: sí puede dar el rol antiguo si hace falta')
        # La pantalla de personas sigue funcionando
        await pg.goto(APP + '#/personas'); await pg.wait_for_selector('[data-banda="g_acoples"] [data-miembro]')
        ok(await pg.locator('[data-miembro="x2@demo.es"]').count() == 1, 'La invitación del editor aparece en Personas')
        ok(not fallos, 'Sin errores de JavaScript: ' + '; '.join(fallos[:3]))
        await b.close()
    print('ERRORES: ' + ('ninguno' if not errores else '; '.join(errores)))

asyncio.run(main())
