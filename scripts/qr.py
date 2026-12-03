#!/usr/bin/env python3
"""Genera un código QR (modo byte, corrección M) como SVG, sin librerías externas.
Uso: scripts/qr.py "https://app.stagepilot.es/instalar.html" salida.svg [color] [fondo]"""
import sys

# Capacidad (bytes de datos) y bloques por versión para nivel M: (total codewords, ecc por bloque, [(nbloques, datos por bloque)])
TABLA_M = {
    1: (26, 10, [(1, 16)]), 2: (44, 16, [(1, 28)]), 3: (70, 26, [(1, 44)]), 4: (100, 18, [(2, 32)]),
    5: (134, 24, [(2, 43)]), 6: (172, 16, [(4, 27)]), 7: (196, 18, [(4, 31)]),
}
ALINEACION = {1: [], 2: [6, 18], 3: [6, 22], 4: [6, 26], 5: [6, 30], 6: [6, 34], 7: [6, 22, 38]}

# Galois GF(256)
EXP = [0] * 512; LOG = [0] * 256
x = 1
for i in range(255):
    EXP[i] = x; LOG[x] = i
    x <<= 1
    if x & 0x100: x ^= 0x11D
for i in range(255, 512): EXP[i] = EXP[i - 255]
def gmul(a, b): return 0 if a == 0 or b == 0 else EXP[LOG[a] + LOG[b]]
def generador(n):
    g = [1]
    for i in range(n):
        g2 = [0] * (len(g) + 1)
        for j, c in enumerate(g):
            g2[j] ^= c; g2[j + 1] ^= gmul(c, EXP[i])
        g = g2
    return g
def rs(datos, n):
    g = generador(n); r = list(datos) + [0] * n
    for i in range(len(datos)):
        c = r[i]
        if c:
            for j in range(len(g)): r[i + j] ^= gmul(g[j], c)
    return r[len(datos):]

def codificar(texto):
    b = texto.encode('utf-8')
    for v in range(1, 8):
        total, ecc, grupos = TABLA_M[v]
        capacidad = sum(n * d for n, d in grupos)
        if len(b) + 2 + (1 if v < 10 else 2) <= capacidad: break
    else: raise SystemExit('Texto demasiado largo')
    bits = '0100' + format(len(b), '08b') + ''.join(format(c, '08b') for c in b)
    bits += '0' * min(4, capacidad * 8 - len(bits))
    bits += '0' * (-len(bits) % 8)
    datos = [int(bits[i:i + 8], 2) for i in range(0, len(bits), 8)]
    pad = [0xEC, 0x11]; k = 0
    while len(datos) < capacidad: datos.append(pad[k % 2]); k += 1
    bloques, eccs, p = [], [], 0
    for n, d in grupos:
        for _ in range(n):
            blo = datos[p:p + d]; p += d; bloques.append(blo); eccs.append(rs(blo, ecc))
    final = []
    for i in range(max(len(x) for x in bloques)):
        for blo in bloques:
            if i < len(blo): final.append(blo[i])
    for i in range(ecc):
        for e in eccs: final.append(e[i])
    return v, final

def matriz(texto, mascara=0):
    v, cw = codificar(texto)
    n = 17 + 4 * v
    m = [[None] * n for _ in range(n)]
    def finder(r, c):
        for i in range(-1, 8):
            for j in range(-1, 8):
                rr, cc = r + i, c + j
                if 0 <= rr < n and 0 <= cc < n:
                    m[rr][cc] = (0 <= i <= 6 and 0 <= j <= 6) and (i in (0, 6) or j in (0, 6) or (2 <= i <= 4 and 2 <= j <= 4))
    finder(0, 0); finder(0, n - 7); finder(n - 7, 0)
    for i in range(8, n - 8): m[6][i] = m[i][6] = (i % 2 == 0)
    pos = ALINEACION[v]
    for r in pos:
        for c in pos:
            if m[r][c] is not None: continue
            for i in range(-2, 3):
                for j in range(-2, 3): m[r + i][c + j] = max(abs(i), abs(j)) != 1
    m[n - 8][8] = True  # módulo oscuro
    reservado = [[m[r][c] is not None for c in range(n)] for r in range(n)]
    for i in range(9):
        reservado[8][i] = reservado[i][8] = True
    for i in range(8):
        reservado[8][n - 1 - i] = reservado[n - 1 - i][8] = True
    if v >= 7:
        for i in range(6):
            for j in range(3): reservado[i][n - 11 + j] = reservado[n - 11 + j][i] = True
    bits = ''.join(format(c, '08b') for c in cw)
    k = 0; c = n - 1; arriba = True
    while c > 0:
        if c == 6: c -= 1
        filas = range(n - 1, -1, -1) if arriba else range(n)
        for r in filas:
            for cc in (c, c - 1):
                if not reservado[r][cc]:
                    b = k < len(bits) and bits[k] == '1'; k += 1
                    if (r + cc) % 2 == 0: b = not b  # máscara 0
                    m[r][cc] = b
        c -= 2; arriba = not arriba
    # Formato: nivel M (00) + máscara 0
    f = (0b00 << 3) | mascara
    g = f << 10
    for i in range(14, 9, -1):
        if g & (1 << i): g ^= 0x537 << (i - 10)
    fmt = ((f << 10) | g) ^ 0x5412
    bit = lambda i: bool((fmt >> i) & 1)
    for i in range(6): m[i][8] = bit(i)
    m[7][8] = bit(6); m[8][8] = bit(7); m[8][7] = bit(8)
    for i in range(9, 15): m[8][14 - i] = bit(i)
    for i in range(8): m[8][n - 1 - i] = bit(i)
    for i in range(8, 15): m[n - 15 + i][8] = bit(i)
    m[n - 8][8] = True
    # versión (>= 7)
    if v >= 7:
        g = v << 12
        for i in range(17, 11, -1):
            if g & (1 << i): g ^= 0x1F25 << (i - 12)
        vb = (v << 12) | g
        for i in range(18):
            b = bool((vb >> i) & 1); a, bcol = i // 3, n - 11 + i % 3
            m[a][bcol] = m[bcol][a] = b
    return [[bool(x) for x in fila] for fila in m]

def svg(texto, color='#24282D', fondo='#FFFFFF', margen=4):
    m = matriz(texto); n = len(m); t = n + 2 * margen
    camino = ''.join(f'M{c + margen} {r + margen}h1v1h-1z' for r in range(n) for c in range(n) if m[r][c])
    return (f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {t} {t}" shape-rendering="crispEdges" role="img" aria-label="Código QR">'
            f'<rect width="{t}" height="{t}" fill="{fondo}"/><path fill="{color}" d="{camino}"/></svg>')

if __name__ == '__main__':
    texto, salida = sys.argv[1], sys.argv[2]
    open(salida, 'w').write(svg(texto, *(sys.argv[3:5])))
    print('QR', salida, 'versión', codificar(texto)[0])
