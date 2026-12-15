# v3.31: presskit de la oficina y de la banda (texto, enlaces, fotos y archivos), enlace público y «Descargar todo»
import asyncio, re, zipfile, io
from playwright.async_api import async_playwright
from entorno import CHROME, SIN_COMPARTIR
APP = 'http://127.0.0.1:8766/index.html'
BASE = 'http://127.0.0.1:8766/'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)

async def main():
    # Archivos de prueba: una foto (PNG) y un PDF de ~2 MB (más de un trozo)
    import zlib, struct, os
    def png(w, h):
        raw = b''.join(b'\x00' + bytes([30, 120, 200] * w) for _ in range(h))
        ch = lambda t, d: struct.pack('>I', len(d)) + t + d + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
        return b'\x89PNG\r\n\x1a\n' + ch(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + ch(b'IDAT', zlib.compress(raw)) + ch(b'IEND', b'')
    open('/tmp/pk_foto.png', 'wb').write(png(900, 600))
    pdf = b'%PDF-1.4\n' + os.urandom(2_000_000) + b'\n%%EOF\n'
    open('/tmp/pk_dossier.pdf', 'wb').write(pdf)
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900}, accept_downloads=True); await ctx.add_init_script(SIN_COMPARTIR)
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); fallos = []
        pg.on('pageerror', lambda e: fallos.append(str(e)))
        async def entrar(quien):
            await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click(f'[data-p="{quien}"]'); await pg.wait_for_selector('.nav')
        async def cambiar():
            await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
        db = lambda: pg.evaluate('Object.fromEntries(window.__db)')

        # ---------- Presskit de la banda ----------
        await entrar('resp@mt.demo')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('#presskit-banda [data-pk-crear]')
        await pg.click('#presskit-banda [data-pk-crear]'); await pg.wait_for_selector('#f-pk')
        token = pg.url.split('/presskit/')[1]
        ok(len(token) >= 24, 'Presskit creado con un enlace largo y aleatorio')
        ok(await pg.input_value('[name=titulo]') == 'Los Acoples', 'El título sale del nombre de la banda')
        await pg.fill('[name=subtitulo]', 'Rock · Madrid')
        await pg.fill('[name=bio]', 'Los Acoples nacen en 2019.\nSegunda línea <b>sin HTML</b>.')
        await pg.fill('[name=c-nombre]', 'Marta'); await pg.fill('[name=c-email]', 'prensa@mt.demo')
        await pg.click('#pk-mas-enlace'); e = pg.locator('.pk-enlace').last
        await e.locator('[data-e=titulo]').fill('Spotify'); await e.locator('[data-e=url]').fill('open.spotify.com/artist/xyz')
        await pg.click('#pk-mas-enlace'); e = pg.locator('.pk-enlace').last
        await e.locator('[data-e=titulo]').fill('Malo'); await e.locator('[data-e=url]').fill('javascript:alert(1)')
        await pg.set_input_files('#pk-subir', ['/tmp/pk_foto.png', '/tmp/pk_dossier.pdf'])
        await pg.wait_for_function("document.querySelectorAll('.pk-arch').length == 2", timeout=30000)
        d = await db()
        pkd = d['presskits/' + token]
        pdfa = [a for a in pkd['archivos'] if a['nombre'] == 'pk_dossier.pdf'][0]
        foto = [a for a in pkd['archivos'] if a['foto']][0]
        ok(pdfa['partes'] == 4 and sum(1 for k in d if k.startswith(f'presskits/{token}/trozos/{pdfa["id"]}-')) == 4, f'PDF de 2 MB guardado en {pdfa["partes"]} trozos')
        ok(foto['mini'].startswith('data:image/jpeg') and foto['ancho'] == 900, 'Foto con miniatura y medidas')
        await pg.screenshot(path='v62_01_editor.png')
        await pg.click('#f-pk [type=submit]'); await pg.wait_for_selector('#presskit-banda .pk-tira')
        d = await db(); pkd = d['presskits/' + token]
        ok([x['url'] for x in pkd['enlaces']] == ['https://open.spotify.com/artist/xyz'], 'Enlaces: se completa https:// y se descarta javascript:')
        ok(pkd['publico'] is True and pkd['contacto']['email'] == 'prensa@mt.demo', 'Guardado: enlace activo y contacto')
        ok('Enlace activo' in await pg.inner_text('#presskit-banda'), 'La ficha de la banda muestra el presskit')
        # Mandar al promotor (correo con el enlace)
        await pg.click('#presskit-banda [data-pk-correo]'); await pg.wait_for_selector('.modal #mc-para')
        ok(token in await pg.input_value('#mc-texto'), 'El correo lleva el enlace del presskit')
        await pg.fill('#mc-para', 'promotor@sala.demo'); await pg.click('.modal .btn.primary'); await pg.wait_for_timeout(700)
        cs = await pg.evaluate('window.__correosDemo || []')
        ok(len(cs) == 1 and cs[0]['para'] == 'promotor@sala.demo' and 'Presskit' in cs[0]['asunto'], 'Correo enviado al promotor')

        # ---------- Página pública (sin sesión) ----------
        pub = await ctx.new_page(); pub.on('pageerror', lambda e: fallos.append('pub: ' + str(e)))
        await pub.goto(BASE + 'presskit.html#' + token); await pub.wait_for_selector('.pk-cab')
        t = await pub.inner_text('main')
        ok('Los Acoples' in t and 'Rock · Madrid' in t and 'Segunda línea <b>sin HTML</b>.' in t, 'Página pública: título, subtítulo y bio (escapada)')
        ok(await pub.locator('.pk-galeria img').count() == 1 and await pub.locator('.pk-docs li').count() == 1, 'Fotos en galería y archivos en lista')
        ok(await pub.locator('.pk-enlaces a[href="https://open.spotify.com/artist/xyz"]').count() == 1, 'Enlace a Spotify')
        async with pub.expect_download() as dl: await pub.click('.pk-docs [data-aid]')
        bajado = open(await (await dl.value).path(), 'rb').read()
        ok(bajado == pdf, 'Descargar un archivo: idéntico al original')
        async with pub.expect_download() as dl: await pub.click('#pk-zip')
        z = zipfile.ZipFile(io.BytesIO(open(await (await dl.value).path(), 'rb').read()))
        ok(sorted(z.namelist()) == ['pk_dossier.pdf', 'pk_foto.png'] and z.read('pk_dossier.pdf') == pdf and z.testzip() is None, 'Descargar todo: ZIP válido con los dos archivos intactos')
        await pub.screenshot(path='v62_02_publica.png', full_page=True)
        for vp, n in (({'width': 390, 'height': 844}, 'v'), ({'width': 844, 'height': 390}, 'h')):
            await pub.set_viewport_size(vp); await pub.reload(); await pub.wait_for_selector('.pk-cab')
            w = await pub.evaluate('document.documentElement.scrollWidth'); ok(w <= vp['width'] + 1, f'Página pública sin desbordar en móvil {n} ({w}px)')
            await pub.screenshot(path=f'v62_03_movil_{n}.png')

        # ---------- Desactivar el enlace ----------
        await pg.goto(APP + '#/presskit/' + token); await pg.wait_for_selector('#f-pk')
        await pg.uncheck('[name=publico]'); await pg.click('#f-pk [type=submit]'); await pg.wait_for_selector('#presskit-banda')
        # Sin sesión (otra pestaña sin usuario): ya no se puede leer
        res = await pg.evaluate(f"""async () => {{ const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore();
            const au = window.__auth, yo = au.currentUser; au.currentUser = null;
            const out = {{}};
            try {{ const s = await F.getDoc(F.doc(db, 'presskits/{token}')); out.doc = s.exists() ? 'LEIDO' : 'no'; }} catch (e) {{ out.doc = 'denegado'; }}
            try {{ await F.getDoc(F.doc(db, 'presskits/{token}/trozos/{pdfa["id"]}-0')); out.trozo = 'LEIDO'; }} catch (e) {{ out.trozo = 'denegado'; }}
            au.currentUser = yo; return out; }}""")
        ok(res == {'doc': 'denegado', 'trozo': 'denegado'}, f'Enlace desactivado: nadie de fuera puede leerlo ({res})')

        # ---------- Permisos ----------
        await cambiar(); await pg.click('[data-p="luis@banda.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('.ficha-info'); await pg.wait_for_timeout(500)
        ok(await pg.locator('#presskit-banda').count() == 0, 'Miembro lector: de serie no ve el presskit (v3.43)')
        res = await pg.evaluate(f"""async () => {{ const F = await import('./js/demo/firebase-firestore.js'); const db = F.getFirestore();
            try {{ await F.updateDoc(F.doc(db, 'presskits/{token}'), {{ titulo: 'x', updatedBy: 'luis@banda.demo' }}); return 'ESCRITO'; }} catch (e) {{ return 'denegado'; }} }}""")
        ok(res == 'denegado', 'Miembro lector: la base de datos no le deja cambiarlo')

        # ---------- Presskit de la oficina ----------
        await cambiar(); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#presskit-oficina [data-pk-crear]')
        await pg.click('#presskit-oficina [data-pk-crear]'); await pg.wait_for_selector('#f-pk')
        tok2 = pg.url.split('/presskit/')[1]
        await pg.fill('[name=bio]', 'Oficina de management.'); await pg.click('#f-pk [type=submit]'); await pg.wait_for_selector('#presskit-oficina')
        d = await db()
        ok(d['presskits/' + tok2]['grupoId'] == '' and d['presskits/' + tok2]['oficinaId'] == 'o_mt', 'Presskit de la oficina, aparte del de la banda')
        # Borrar el de la banda borra también sus trozos
        await pg.goto(APP + '#/presskit/' + token); await pg.wait_for_selector('#f-pk')
        await pg.click('#pk-borrar'); await pg.click('.modal .btn.danger'); await pg.wait_for_timeout(900)
        d = await db()
        ok(not any(k.startswith('presskits/' + token) for k in d), 'Borrar presskit: se borran los datos y todos los archivos')
        ok(not fallos, f'Sin errores en la página {fallos[:2]}')
        await b.close()
    print('ERRORES: ' + (', '.join(errores) if errores else 'ninguno'))
asyncio.run(main())
