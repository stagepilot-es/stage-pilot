import asyncio, re, subprocess, json
from playwright.async_api import async_playwright
APP = 'http://127.0.0.1:8766/index.html'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)
DB = "Object.fromEntries(window.__db)"
# Comprueba en el PDF que cada bloque (section/.caja) está entero en una página
CORTES = """() => { const out = []; const altoPag = (297 - 28) * 96 / 25.4;
  return out; }"""
async def pdf(pg, nombre):
    await pg.emulate_media(media='print')
    await pg.pdf(path=f'{nombre}.pdf', format='A4', margin={'top': '14mm', 'bottom': '14mm', 'left': '12mm', 'right': '12mm'}, print_background=True)
    await pg.emulate_media(media='screen')
    subprocess.run(['pdftoppm', '-r', '50', '-png', f'{nombre}.pdf', nombre], check=True)
    n = int(re.search(r'Pages:\s+(\d+)', subprocess.run(['pdfinfo', f'{nombre}.pdf'], capture_output=True, text=True).stdout).group(1))
    paginas = [subprocess.run(['pdftotext', '-f', str(i), '-l', str(i), '-layout', f'{nombre}.pdf', '-'], capture_output=True, text=True).stdout for i in range(1, n + 1)]
    return paginas
def en_una_pagina(paginas, textos):
    """Todas las frases dadas aparecen juntas en la misma página."""
    for p in paginas:
        if all(t in p for t in textos): return True
    return False
async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path='/usr/bin/google-chrome', args=['--no-sandbox'])
        ctx = await b.new_context(viewport={'width': 1280, 'height': 900})
        await ctx.add_init_script('window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1')
        await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
        pg = await ctx.new_page(); pg.on('pageerror', lambda e: errores.append(f'JS: {e}'))
        await pg.goto(APP); await pg.wait_for_selector('.personas')
        await pg.click('[data-p="admin@demo.stagepilot"]'); await pg.wait_for_selector('.nav')
        await pg.goto(APP + '#/oficina'); await pg.wait_for_selector('#b-sim-completa')
        await pg.click('#b-sim-completa'); await pg.click('.modal .btn.primary'); await pg.wait_for_selector('.ficha-cab h1', timeout=30000); await pg.wait_for_timeout(800)
        db = await pg.evaluate(DB)
        gk = [k for k, v in db.items() if re.fullmatch(r'oficinas/[^/]+/grupos/[^/]+', k) and v.get('nombre') == 'Los Faros del Sur'][0]; gid = gk.split('/')[-1]
        e1 = [k for k in db if k.startswith(gk + '/eventos/') and k.count('/') == 5 and 'Tribeca' in db[k]['titulo']][0].split('/')[-1]
        # Hoja de ruta
        await pg.goto(APP + f'#/evento/{e1}?tab=hoja'); await pg.wait_for_selector('.ficha-cab')
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('#print .p-hoja')
        pags = await pdf(pg, 'pdf_hoja')
        print('  hoja:', len(pags), 'páginas')
        bloques = [['Recinto', 'Sala Tribeca (sim)', 'Elías (jefe de sala)'], ['HORARIO', 'Vuelta al hotel'], ['Cartel', 'Completo', 'El telonero monta'], ['Hotel', 'Trayecto', 'Localizador'], ['Hospitality', 'Camerino', 'Otros'], ['Notas', 'Cumpleaños de Quel']]
        for bl in bloques:
            ok(en_una_pagina(pags, [bl[1], bl[-1]]) if bl[0] != 'HORARIO' else en_una_pagina(pags, ['Salida desde Madrid', 'Vuelta al hotel']), f'Hoja de ruta: el bloque «{bl[0]}» no se corta entre páginas')
        await pg.click('.cerrar-print')
        # Rider con 32 canales
        await pg.goto(APP + f'#/rider/{gid}/rider-completo'); await pg.wait_for_selector('.tabla.canales')
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('#print .adj-img', timeout=10000)
        pags = await pdf(pg, 'pdf_rider')
        print('  rider:', len(pags), 'páginas')
        ok(en_una_pagina(pags, ['Bombo IN', 'Ambiente público R']), 'Rider: los 32 canales van en la misma página')
        for t, a, z in [('Sistema de audio', 'El sistema debe cubrir', 'sin conocimiento de nuestro técnico'), ('Hospitality', 'Viajamos 8 personas', 'Mesa con luz y corriente'), ('Iluminación', 'Viajamos con técnica de luces', 'Oscuridad total')]:
            ok(en_una_pagina(pags, [a, z]), f'Rider: el párrafo «{t}» no se corta')
        await pg.click('.cerrar-print')
        # 40 canales: puede seguir en otra página, pero con la cabecera repetida
        await pg.evaluate("""(async () => { const db = window.__db; const k = [...db.keys()].find(k => k.endsWith('/riders/rider-completo')); const r = db.get(k);
          const extra = Array.from({ length: 8 }, (_, i) => ({ canal: String(33 + i), instrumento: 'Extra ' + (33 + i), micro: 'DI', posicion: 'Rack', soporte: '—', notas: '' }));
          db.set(k, { ...r, canales: [...r.canales, ...extra] }); })()""")
        await pg.goto(APP + '#/eventos'); await pg.goto(APP + f'#/rider/{gid}/rider-completo'); await pg.wait_for_selector('.tabla.canales')
        ok(await pg.locator('.canales-larga').count() == 1, 'Con más de 32 canales la lista puede pasar a la siguiente página')
        await pg.click('[data-acc="imprimir"]'); await pg.wait_for_selector('#print .adj-img', timeout=10000)
        pags = await pdf(pg, 'pdf_rider40')
        conCab = [p for p in pags if 'Instrumento' in p and ('Extra 40' in p or 'Bombo IN' in p)]
        ok(en_una_pagina(pags, ['Bombo IN']) and any('Extra 40' in p for p in pags), f'Rider con 40 canales: se imprime entero ({len(pags)} páginas)')
        ok(all('Instrumento' in p for p in pags if 'Extra 40' in p), 'Si la lista sigue en otra página, se repite la cabecera')
        await b.close()
    print('\nERRORES:', errores or 'ninguno')
asyncio.run(main())
