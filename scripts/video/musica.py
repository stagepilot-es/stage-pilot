# Música original del vídeo (sintetizada aquí: sin derechos de terceros ni avisos de Content ID). Sin voz.
# Pop-rock instrumental en La menor (Am – F – C – G), 100 BPM: entrada, estrofa, estribillo con melodía,
# respiro sin batería, estribillo final y acorde que se queda sonando.
# Uso: python3 musica.py DURACIÓN_EN_S salida.wav
import sys
import numpy as np, scipy.io.wavfile as wav
from scipy.signal import butter, sosfilt

SR = 44100; DUR = float(sys.argv[1]); SALIDA = sys.argv[2]
BPM = 100; BEAT = 60 / BPM; BAR = 4 * BEAT
N = int(SR * DUR); rng = np.random.default_rng(11)
def filtro(x, f, tipo='low', orden=2): return sosfilt(butter(orden, f, tipo, fs=SR, output='sos'), x)
def nota(n): return 440.0 * 2 ** ((n - 69) / 12)
def env(n, a=0.01, d=0.2, s=0.6, r=0.3):
    t = np.arange(n) / SR; e = np.ones(n) * s
    e[t < a] = t[t < a] / a
    m = (t >= a) & (t < a + d); e[m] = 1 - (1 - s) * (t[m] - a) / d
    cola = t > (n / SR - r); e[cola] *= np.clip((n / SR - t[cola]) / r, 0, 1)
    return e
def pon(dst, x, t0, g=1.0):
    i = int(t0 * SR)
    if i >= len(dst) or i < 0: return
    x = x[:len(dst) - i]; dst[i:i + len(x)] += g * x

ACORDES = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [55, 60, 64]), (55, [55, 59, 62])]
# Melodía del estribillo (dos compases por frase; (tiempo en pulsos, duración en pulsos, nota MIDI))
MELODIA = [
    [(0, 1.5, 76), (1.5, .5, 74), (2, 1, 72), (3, 1, 74)], [(0, 2, 72), (2, 1, 69), (3, 1, 72)],
    [(0, 1.5, 79), (1.5, .5, 76), (2, 1, 74), (3, 1, 72)], [(0, 3, 74), (3, 1, 71)],
]
pad, bajo, bombo, caja, hats, arp, lead = (np.zeros(N) for _ in range(7))
compases = int(DUR / BAR)
FIN = compases * BAR - 2 * BAR          # el acorde final empieza aquí
# Secciones por compás (se reparten según lo que dure el vídeo)
c_estrofa, c_estribillo = 2, max(6, int(compases * .30) // 4 * 4)
c_respiro = max(c_estribillo + 8, int(compases * .58) // 4 * 4); c_final = c_respiro + 4
def seccion(c):
    if c < c_estrofa: return 'entrada'
    if c < c_estribillo: return 'estrofa'
    if c < c_respiro: return 'estribillo'
    if c < c_final: return 'respiro'
    return 'final'
for c in range(compases):
    t0 = c * BAR
    if t0 >= FIN: break
    raiz, notas = ACORDES[c % 4]; sec = seccion(c)
    # Pad: dientes de sierra desafinados, filtrados y con ataque suave
    n = int(BAR * SR) + int(0.6 * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m in notas + [notas[0] + 12]:
        for det in (-0.1, 0.1):
            f = nota(m) * 2 ** (det / 12); s += 2 * ((t * f) % 1) - 1
    s = filtro(s, 1800 if sec in ('estribillo', 'final') else 1100) * env(n, a=0.3, d=0.4, s=0.8, r=0.6) / 8
    pon(pad, s, t0, 0.5)
    if sec == 'entrada': continue
    # Bajo
    for desp, oct_ in ([(0, 0), (1.5, 0), (3, 12)] if sec != 'respiro' else [(0, 0)]):
        n = int((0.9 if sec != 'respiro' else 3.6) * BEAT * SR); t = np.arange(n) / SR; f = nota(raiz - 12 + oct_)
        x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t); x = np.tanh(1.6 * x) * env(n, a=0.005, d=0.15, s=0.55, r=0.12)
        pon(bajo, x, t0 + desp * BEAT, 0.42)
    # Arpegio pulsado (armónicos con caída rápida)
    for k, m in enumerate([notas[0] + 12, notas[1] + 12, notas[2] + 12, notas[1] + 12, notas[0] + 24, notas[2] + 12, notas[1] + 12, notas[2] + 12]):
        n = int(0.8 * SR); t = np.arange(n) / SR; f = nota(m)
        x = sum(np.sin(2 * np.pi * f * h * t) * np.exp(-t * (4 + 3 * h)) / h for h in range(1, 6))
        pon(arp, x, t0 + k * BEAT / 2, 0.16 if sec != 'respiro' else 0.2)
    if sec == 'respiro': continue
    # Batería: bombo, caja (desde el estribillo, también en el «y» del 4 cada 4 compases) y charles
    for k in ((0, 2) if sec == 'estrofa' else (0, 1.5, 2, 2.5)):
        n = int(0.35 * SR); t = np.arange(n) / SR; f = 50 + 90 * np.exp(-t * 28)
        x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9); pon(bombo, x, t0 + k * BEAT, 0.9)
    for k in ((1, 3) if sec == 'estrofa' or c % 4 != 3 else (1, 3, 3.5)):
        n = int(0.25 * SR); t = np.arange(n) / SR
        x = filtro(rng.standard_normal(n), [900, 7000], 'band') * np.exp(-t * 20) * 0.7 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * 0.4
        pon(caja, x, t0 + k * BEAT, 0.5 if sec != 'estrofa' else 0.38)
    for k in range(8 if sec == 'estrofa' else 16):
        n = int(0.05 * SR); t = np.arange(n) / SR
        x = filtro(filtro(rng.standard_normal(n), 7000, 'high'), 12000) * np.exp(-t * 80)
        paso = BEAT / 2 if sec == 'estrofa' else BEAT / 4
        pon(hats, x, t0 + k * paso, 0.15 if k % 2 == 0 else 0.08)
    # Melodía en el estribillo y el final (onda casi cuadrada suave, con vibrato)
    if sec in ('estribillo', 'final'):
        for ini, dur, m in MELODIA[c % 4]:
            n = int(dur * BEAT * SR * 0.95); t = np.arange(n) / SR
            f = nota(m) * (1 + 0.004 * np.sin(2 * np.pi * 5.5 * t) * np.clip(t / 0.25, 0, 1))
            fase = 2 * np.pi * np.cumsum(f) / SR
            x = np.tanh(2.2 * np.sin(fase)) * 0.7 + 0.3 * np.sin(2 * fase)
            pon(lead, filtro(x, 3200) * env(n, a=0.02, d=0.2, s=0.75, r=0.12), t0 + ini * BEAT, 0.22)
# Final: acorde de La menor que se queda sonando
n = int((DUR - FIN) * SR); t = np.arange(n) / SR; s = np.zeros(n)
for m in (45, 57, 60, 64, 69):
    s += np.sin(2 * np.pi * nota(m) * t) * np.exp(-t * 0.8) + 0.3 * np.sin(4 * np.pi * nota(m) * t) * np.exp(-t * 1.5)
pon(pad, s / 5, FIN + 0.05, 0.55)
n = int(0.6 * SR); t = np.arange(n) / SR; pon(bombo, np.sin(2 * np.pi * np.cumsum(45 + 80 * np.exp(-t * 20)) / SR) * np.exp(-t * 5), FIN, 1.0)

# Eco sencillo en la melodía y el arpegio
def eco(x, ret=BEAT * .75, g=.28):
    y = x.copy(); d = int(ret * SR)
    for k in (1, 2): y[d * k:] += x[:-d * k] * g ** k
    return y
mus = pad + bajo + filtro(bombo, 30, 'high') + caja + hats + eco(arp) + eco(lead)
tt = np.arange(N) / SR
mus *= np.clip(tt / 1.5, 0, 1) * np.clip((DUR - tt) / 2.0, 0, 1)
mus = np.tanh(1.3 * mus / (np.abs(mus).max() + 1e-9)) / np.tanh(1.3) * 0.89
# Un poco de anchura: arpegio y melodía algo a cada lado
izq = mus + 0.08 * eco(arp) / (np.abs(arp).max() + 1e-9); der = mus + 0.08 * eco(lead) / (np.abs(lead).max() + 1e-9)
est = np.column_stack([izq, der]); est = est / np.abs(est).max() * 0.89
wav.write(SALIDA, SR, (est * 32767).astype(np.int16))
print('música', round(DUR, 1), 's; estribillo desde', round(c_estribillo * BAR, 1), 's, respiro', round(c_respiro * BAR, 1), 's, final', round(FIN, 1), 's')
