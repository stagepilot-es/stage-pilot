# v3.58: «Autocompletar viajes y billetes»: subir billetes en PDF, leerlos en el dispositivo y pasarlos a la hoja de ruta
import asyncio, re, os, datetime
from playwright.async_api import async_playwright
from entorno import CHROME
APP = 'http://127.0.0.1:8766/index.html'
TMP = 'C:\\tmp' if os.name == 'nt' else '/tmp'
errores = []
def ok(c, m):
    print(('✅ ' if c else '❌ ') + m)
    if not c: errores.append(m)

def pdf_billete(ruta, fecha):
    # PDF mínimo con texto (Helvetica), escrito a mano para no depender de librerías
    lineas = ['RENFE - Billete electronico', 'Localizador: X7K2PQ', 'Origen: MADRID-PUERTA DE ATOCHA   Destino: VALLADOLID-CAMPO GRANDE',
              f'Fecha {fecha} Salida 08:30 Llegada 09:35', 'Tren AVE 04061 Coche 5 Plaza 7A', 'Pasajero: GUILLERMO MARTINEZ']
    cont = 'BT /F1 12 Tf 50 780 Td 16 TL ' + ' '.join(f'({l}) Tj T*' for l in lineas) + ' ET'
    objs = ['<< /Type /Catalog /Pages 2 0 R >>', '<< /Type /Pages /Kids [3 0 R] /Count 1 >>',
            '<< /Type /Page /Parent 2 0 R /MediaBox [0 0 595 842] /Contents 4 0 R /Resources << /Font << /F1 5 0 R >> >> >>',
            f'<< /Length {len(cont)} >>\nstream\n{cont}\nendstream', '<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica /Encoding /WinAnsiEncoding >>']
    out = b'%PDF-1.4\n'; pos = []
    for i, o in enumerate(objs, 1):
        pos.append(len(out)); out += f'{i} 0 obj\n{o}\nendobj\n'.encode('latin-1')
    xref = len(out)
    out += f'xref\n0 {len(objs)+1}\n0000000000 65535 f \n'.encode() + b''.join(f'{p:010d} 00000 n \n'.encode() for p in pos)
    out += f'trailer\n<< /Size {len(objs)+1} /Root 1 0 R >>\nstartxref\n{xref}\n%%EOF\n'.encode()
    open(ruta, 'wb').write(out)

async def main():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        for vw in [{'width': 1280, 'height': 900}, {'width': 390, 'height': 844}, {'width': 844, 'height': 390}]:
            ctx = await b.new_context(viewport=vw)
            await ctx.add_init_script("window.__spSinTour=1;window.__spSinIntro=1;window.__spDesplegado=1")
            await ctx.route(re.compile(r'^https?://(?!127\.0\.0\.1).*'), lambda r: r.abort())
            pg = await ctx.new_page(); fallos = []
            pg.on('pageerror', lambda e: fallos.append(str(e)))
            await pg.goto(APP); await pg.wait_for_selector('.personas'); await pg.click('[data-p="resp@mt.demo"]'); await pg.wait_for_selector('.nav')
            tam = f"{vw['width']}x{vw['height']}"
            if vw['width'] == 1280:
                await pg.goto(APP + '#/mas'); await pg.wait_for_timeout(500)
                ok(await pg.locator('.menu-item', has_text='Autocompletar viajes y billetes').count() == 1, 'En «Más» se llama «Autocompletar viajes y billetes»')
                ok(await pg.locator('.menu-item', has_text='Autocompletar con Gmail').count() == 0, 'Ya no aparece «Autocompletar con Gmail»')
            await pg.goto(APP + '#/gmail'); await pg.wait_for_selector('#b-file', state='attached')
            ok(await pg.locator('h1.titulo').inner_text() == 'Autocompletar viajes y billetes', f'Título de la pantalla ({tam})')
            # Fecha de la hoja e1 de la demo (para que la proponga sola)
            fe1 = await pg.evaluate("Object.entries(Object.fromEntries(window.__db)).find(([k]) => k.endsWith('/eventos/e1'))[1].fecha")
            y, m, d = fe1.split('-'); ruta = os.path.join(TMP, 'billete_renfe.pdf'); pdf_billete(ruta, f'{d}/{m}/{y}')
            await pg.set_input_files('#b-file', ruta)
            await pg.wait_for_selector('#g-form', timeout=20000)
            v = lambda n: pg.eval_on_selector(f'#g-form [name="{n}"]', 'e => e.value')
            ok(await v('tipo') == 'viaje' and await v('v.tipo') == 'tren', 'Detecta un tramo de tren')
            ok(await v('v.localizador') == 'X7K2PQ', 'Localizador del billete')
            ok('ATOCHA' in await v('v.origen') and 'VALLADOLID' in await v('v.destino'), 'Origen y destino')
            ok(await v('v.salida') == '08:30' and await v('v.llegada') == '09:35', 'Horas de salida y llegada')
            ok(await v('v.numero') == '04061', 'Número de tren')
            ok('GUILLERMO MARTINEZ' in await v('v.pasajeros'), 'Pasajero')
            ok(await v('ev') == 'e1' and await v('v.fecha') == fe1, 'Propone la hoja de ese día')
            ok(await pg.locator('#b-res .correos li').count() == 1, 'El billete queda en la lista')
            await pg.screenshot(path=os.path.join(TMP, f'v87_{tam}.png'))
            if vw['width'] == 1280:
                await pg.click('#g-form button[type=submit]'); await pg.wait_for_timeout(1200)
                db = await pg.evaluate('Object.fromEntries(window.__db)')
                ev = next(x for k, x in db.items() if k.endswith('/eventos/e1'))
                t = ev['viajes'][-1]
                ok(t['tipo'] == 'tren' and t['localizador'] == 'X7K2PQ' and t['notas'] == 'Importado de billete PDF' and 'GUILLERMO' in t['pasajeros'], 'Tramo guardado en la hoja de ruta')
                # Un archivo que no es PDF y un PDF sin texto
                no = os.path.join(TMP, 'no_pdf.pdf'); open(no, 'wb').write(b'hola')
                await pg.goto(APP + '#/gmail'); await pg.wait_for_selector('#b-file', state='attached')
                await pg.set_input_files('#b-file', no); await pg.wait_for_selector('#b-res .aviso', timeout=20000)
                ok('No se pudo abrir el PDF' in await pg.inner_text('#b-res'), 'Aviso claro con un PDF dañado')
            ok(not fallos, f'Sin errores JS ({tam}): {fallos[:2]}')
            await ctx.close()
        await b.close()
    print('\nTODO EN VERDE' if not errores else f'\n{len(errores)} FALLOS')
    if errores: raise SystemExit(1)
asyncio.run(main())
