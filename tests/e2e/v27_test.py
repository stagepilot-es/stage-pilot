import asyncio, re
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
MOVIL = dict(viewport={'width': 390, 'height': 844}, device_scale_factor=2, is_mobile=True, has_touch=True)
ESCRITORIO = dict(viewport={'width': 1366, 'height': 860})

async def nuevo(b, **kw):
    ctx = await b.new_context(**kw)
    await ctx.add_init_script('window.__spSinIntro = 1')  # sin la pantalla de entrada (v3.51)
    await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
    pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'JS: {e}'))
    return ctx, pg
async def entrar(pg, sel):
    await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click(sel); await pg.wait_for_selector('.nav')
async def cambiar(pg):
    await pg.click('#demo-cambiar'); await pg.wait_for_selector('.personas')
raiz = lambda pg, v: pg.evaluate(f"getComputedStyle(document.documentElement).getPropertyValue('{v}').trim()")

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        # ---------- 1. Guía interactiva ----------
        ctx, pg = await nuevo(b, **MOVIL)
        await entrar(pg, '[data-p="resp@mt.demo"]')
        await pg.wait_for_selector('.modal .aviso-privacidad'); await pg.click('.modal .btn.primary')
        await pg.wait_for_selector('#tour .tour-tarjeta h3', timeout=5000)
        ok(True, 'La guía aparece sola la primera vez')
        total = int(re.search(r'de (\d+)', await pg.inner_text('#tour .tour-cab')).group(1))
        ok(5 <= total <= 8, f'La primera vez arranca «Primeros pasos» ({total} pasos)')
        await pg.screenshot(path='v27_01_tour_inicio.png')
        await pg.click('#tour [data-t="sig"]'); await pg.wait_for_timeout(600)
        ok('oficina' in (await pg.inner_text('#tour h3')).lower(), 'Paso 2: la oficina')
        visible = await pg.evaluate("!document.querySelector('#tour .tour-foco').classList.contains('sin')")
        ok(visible, 'Resalta el elemento de la pantalla')
        await pg.screenshot(path='v27_02_tour_oficina.png')
        for _ in range(total - 2): await pg.click('#tour [data-t="sig"]'); await pg.wait_for_timeout(500)
        ok('/mas' in pg.url, 'La guía cambia de pantalla (Más)')
        ok(await pg.locator('#tour [data-t="completa"]').count() == 1, 'Al final ofrece seguir con la guía completa')
        await pg.screenshot(path='v27_03_tour_bandas.png')
        await pg.click('#tour [data-t="atras"]'); await pg.wait_for_timeout(500)
        ok('/eventos' in pg.url, 'Atrás vuelve al paso anterior')
        await pg.click('#tour [data-t="cerrar"]'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#tour').count() == 0, 'Salir cierra la guía')
        await pg.goto(APP + '#/eventos'); await pg.reload(); await pg.wait_for_selector('.nav'); await pg.wait_for_timeout(1800)
        ok(await pg.locator('#tour').count() == 0, 'No vuelve a salir sola tras cerrarla')
        await pg.click('#cab-ayuda'); await pg.wait_for_selector('#tour .tour-tarjeta h3')
        ok('Qué quieres ver' in await pg.inner_text('#tour h3'), 'El botón «?» abre el índice de capítulos')
        ncap = await pg.locator('#tour .tour-caps .tour-cap').count()
        ok(ncap >= 9, f'{ncap} capítulos para la responsable')
        await pg.screenshot(path='v27_10_indice.png')
        # Recorrido completo: todos los pasos sin errores y con su elemento resaltado
        await pg.click('#tour [data-cap="*"]'); await pg.wait_for_timeout(600)
        n = int(re.search(r'de (\d+)', await pg.inner_text('#tour .tour-cab')).group(1))
        sin = []
        for k in range(n):
            await pg.wait_for_timeout(700)
            tit = await pg.inner_text('#tour h3')
            if await pg.evaluate("document.querySelector('#tour .tour-foco').classList.contains('sin')") and tit not in ('Hola, Marta', '¡Listo!', 'Bloques plegados', 'Sin cobertura también funciona', 'Ventas de merch'): sin.append(tit)
            if k == 20: await pg.screenshot(path='v27_11_tour_paso.png')
            if k < n - 1: await pg.click('#tour [data-t="sig"]')
        ok(n >= 40, f'Recorrido completo de {n} pasos')
        ok(len(sin) <= 2, f'Pasos sin elemento resaltado: {sin}')
        await pg.click('#tour [data-t="fin"]'); await pg.wait_for_timeout(300)
        await pg.click('#cab-ayuda'); await pg.wait_for_selector('#tour .tour-cap')
        await pg.keyboard.press('Escape'); await pg.wait_for_timeout(200)
        await pg.goto(APP + '#/mas'); await pg.wait_for_selector('#b-tour'); await pg.click('#b-tour'); await pg.wait_for_selector('#tour h3')
        ok(True, 'Se abre también desde Más → Guía paso a paso')
        await pg.keyboard.press('Escape')
        await cambiar(pg)
        await entrar(pg, '[data-p="luis@banda.demo"]')
        await pg.wait_for_selector('.modal .aviso-privacidad'); await pg.click('.modal .btn.primary')
        await pg.wait_for_selector('#tour .tour-tarjeta h3')
        tl = int(re.search(r'de (\d+)', await pg.inner_text('#tour .tour-cab')).group(1))
        ok(tl < total, f'El miembro de banda ve una guía más corta ({tl} pasos)')
        txt = []
        for _ in range(tl):
            txt.append(await pg.inner_text('#tour h3'))
            if await pg.locator('#tour [data-t="sig"]').count(): await pg.click('#tour [data-t="sig"]'); await pg.wait_for_timeout(450)
        ok(not any('Directorio' in t for t in txt), 'Al miembro no se le enseña el Directorio')
        await pg.click('#tour [data-t="fin"]'); await pg.wait_for_timeout(300)
        ok(await pg.locator('#tour').count() == 0 and '/eventos' in pg.url, 'Terminar cierra y vuelve a Hojas de ruta')
        # ---------- 2. Estética del miembro: desde v3.33, la de la oficina que lleva su banda (marca blanca) ----------
        ok((await raiz(pg, '--cinta')).lower() != '#ff5a1f', 'El miembro ve la app con los colores de la oficina, no los de la banda')
        ok('MT. CULTURA Y MÚSICA' in (await pg.inner_text('.cab')).upper(), 'Y con el nombre de la oficina en la cabecera')
        await pg.screenshot(path='v27_04_miembro_marca.png')
        await pg.goto(APP + '#/grupo/g_acoples'); await pg.wait_for_selector('.portada img')
        ok(await pg.locator('.ficha-cab .avatar.con-img img').count() == 1, 'Ficha de banda con portada y logo')
        await pg.screenshot(path='v27_05_banda_portada.png')
        await pg.goto(APP + '#/evento/e1'); await pg.wait_for_selector('.banda-firma img')
        ok(True, 'La hoja de ruta lleva el logo de la banda')
        await ctx.close()

        # ---------- 3. Personalizar la oficina ----------
        ctx, pg = await nuevo(b, **ESCRITORIO)
        await ctx.add_init_script("window.__spSinTour = 1; window.__spSinIntro = 1;window.__spDesplegado=1")
        await entrar(pg, '[data-p="resp@mt.demo"]')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#em-of')
        await pg.click('#em-of [data-estetica="neon"]')
        await pg.set_input_files('#em-of [data-subir="logo"]', '/tmp/logo.png'); await pg.wait_for_selector('#em-of .logo-prev img')
        ok(True, 'Sube el logo de la oficina (se reduce en el dispositivo)')
        await pg.select_option('#em-of [data-titulos]', 'sobria')
        await pg.locator('#marca-of').scroll_into_view_if_needed()
        await pg.screenshot(path='v27_06_editor_oficina.png')
        await pg.click('#b-guardar-marca'); await pg.wait_for_timeout(600)
        db = await pg.evaluate("Object.fromEntries(window.__db)")
        of = db['oficinas/o_mt']
        ok(of.get('marca', {}).get('estetica') == 'neon' and of.get('logoUrl', '').startswith('data:image/'), 'Se guardan estética y logo de la oficina')
        ok(len(of['logoUrl']) < 150000, f"Logo comprimido ({len(of['logoUrl'])//1024} KB)")
        ok(db['oficinas/o_mt/grupos/g_patio'].get('oficinaMarca', {}).get('estetica') == 'neon', 'Las bandas reciben la estética de su oficina')
        ok((await raiz(pg, '--cinta')).lower() == '#ff3fa4', 'Toda la app cambia al color de la oficina')
        ok(await pg.locator('.cab .logo img').count() == 1, 'Logo de la oficina en la cabecera')
        ok(await pg.evaluate("document.documentElement.classList.contains('titulos-sobrios')"), 'Tipografía sobria aplicada')
        await pg.goto(APP + '#/eventos'); await pg.wait_for_selector('.tarjeta'); await pg.screenshot(path='v27_07_oficina_neon.png')
        # ---------- 4. Personalizar una banda ----------
        await pg.goto(APP + '#/grupo/g_patio/editar'); await pg.wait_for_selector('#em-gr')
        await pg.click('#em-gr [data-estetica="bosque"]')
        await pg.set_input_files('#em-gr [data-subir="logo"]', '/tmp/logo.png'); await pg.wait_for_selector('#em-gr .logo-prev img')
        await pg.set_input_files('#em-gr [data-subir="portada"]', '/tmp/portada.png'); await pg.wait_for_selector('#em-gr .portada-prev img')
        await pg.locator('#em-gr').scroll_into_view_if_needed(); await pg.screenshot(path='v27_08_editor_banda.png')
        await pg.click('#f-gr [type=submit]'); await pg.wait_for_selector('.portada img')
        g = (await pg.evaluate("Object.fromEntries(window.__db)"))['oficinas/o_mt/grupos/g_patio']
        ok(g.get('marca', {}).get('estetica') == 'bosque' and g['portada'].startswith('data:image/') and len(g['portada']) < 340000, f"Banda guardada con portada ({len(g['portada'])//1024} KB) y estética propia")
        cinta = await pg.evaluate("getComputedStyle(document.querySelector('.ficha')).getPropertyValue('--cinta').trim()")
        ok(cinta.lower() == '#8bc34a', 'La ficha de la banda usa su propia estética')
        await pg.screenshot(path='v27_09_banda_bosque.png')
        # Editar sin tocar la estética no la pierde
        await pg.goto(APP + '#/grupo/g_patio/editar'); await pg.wait_for_selector('#em-gr'); await pg.click('#f-gr [type=submit]'); await pg.wait_for_selector('.portada img')
        g = (await pg.evaluate("Object.fromEntries(window.__db)"))['oficinas/o_mt/grupos/g_patio']
        ok(g.get('marca', {}).get('estetica') == 'bosque' and g.get('logo'), 'Guardar otra vez mantiene imagen y estética')
        # Imagen no válida
        open('/tmp/no.txt', 'w').write('hola')
        await pg.goto(APP + '#/grupo/g_patio/editar'); await pg.wait_for_selector('#em-gr')
        await pg.set_input_files('#em-gr [data-subir="logo"]', '/tmp/no.txt'); await pg.wait_for_timeout(400)
        ok('imagen' in (await pg.inner_text('#toasts')).lower(), 'Avisa si el archivo no es una imagen')
        # Impresión con logo de banda
        await pg.goto(APP + '#/evento/e4'); await pg.wait_for_selector('[data-acc="imprimir"]')
        await pg.evaluate("window.print = () => {}"); await pg.click('[data-acc="imprimir"]'); await pg.wait_for_timeout(500)
        src = await pg.evaluate("document.querySelector('#print .p2-banda img, #print .p-logo')?.getAttribute('src') || ''")
        ok(src.startswith('data:image/'), 'La hoja impresa lleva el logo de la banda')
        await ctx.close(); await b.close()
    print('\nERRORES:', errores if errores else 'ninguno')
asyncio.run(main())
