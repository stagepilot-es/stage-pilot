# Música original (sintetizada aquí, sin derechos de terceros) + voz, mezcladas para el vídeo.
import numpy as np, scipy.io.wavfile as wav
from scipy.signal import butter, sosfilt, resample_poly
from voz import Voz
from guion import GUION

SR = 44100; DUR = 73.57; BPM = 96; BEAT = 60 / BPM; BAR = 4 * BEAT
N = int(SR * DUR); rng = np.random.default_rng(7)
t_all = np.arange(N) / SR
def filtro(x, f, tipo='low', orden=2): return sosfilt(butter(orden, f, tipo, fs=SR, output='sos'), x)
def nota(n): return 440.0 * 2 ** ((n - 69) / 12)
def env(n, a=0.01, d=0.2, s=0.6, r=0.3, largo=None):
    largo = largo or n; t = np.arange(n) / SR; e = np.ones(n) * s
    e[t < a] = t[t < a] / a
    m = (t >= a) & (t < a + d); e[m] = 1 - (1 - s) * (t[m] - a) / d
    cola = t > (largo / SR - r); e[cola] *= np.clip((largo / SR - t[cola]) / r, 0, 1)
    return e
def pon(dst, x, t0, g=1.0):
    i = int(t0 * SR)
    if i >= len(dst): return
    x = x[:len(dst) - i]; dst[i:i + len(x)] += g * x

# Progresión (La menor): Am – F – C – G, un compás cada acorde
ACORDES = [(57, [57, 60, 64]), (53, [53, 57, 60]), (48, [55, 60, 64]), (55, [55, 59, 62])]
pad = np.zeros(N); bajo = np.zeros(N); bombo = np.zeros(N); caja = np.zeros(N); hats = np.zeros(N); arp = np.zeros(N)
INI_RITMO, FIN_RITMO = 5.55, 66.2
compases = int(DUR / BAR) + 2
for c in range(compases):
    t0 = c * BAR; raiz, notas = ACORDES[c % 4]
    # Pad: dientes de sierra desafinados, filtrados y con ataque suave
    n = int(BAR * SR) + int(0.6 * SR); t = np.arange(n) / SR; s = np.zeros(n)
    for m in notas + [notas[0] + 12]:
        for det in (-0.12, 0.12):
            f = nota(m) * 2 ** (det / 12); s += 2 * ((t * f) % 1) - 1
    s = filtro(s, 1400) * env(n, a=0.35, d=0.4, s=0.8, r=0.6) / 8
    pon(pad, s, t0, 0.55)
    if INI_RITMO - 0.1 <= t0 < FIN_RITMO:
        # Bajo: tierra en 1 y en el «y» del 2, octava en el 4
        for b, (desp, oct_) in enumerate([(0, 0), (1.5, 0), (3, 12)]):
            n = int(0.9 * BEAT * SR); t = np.arange(n) / SR; f = nota(raiz - 12 + oct_)
            x = np.sin(2 * np.pi * f * t) + 0.35 * np.sin(4 * np.pi * f * t); x = np.tanh(1.6 * x) * env(n, a=0.005, d=0.15, s=0.55, r=0.12)
            pon(bajo, x, t0 + desp * BEAT, 0.42)
        # Batería: bombo en 1 y 3 (+ el «y» del 3), caja en 2 y 4, charles a corcheas
        for k in (0, 2, 2.5):
            n = int(0.35 * SR); t = np.arange(n) / SR; f = 50 + 90 * np.exp(-t * 28)
            x = np.sin(2 * np.pi * np.cumsum(f) / SR) * np.exp(-t * 9); pon(bombo, x, t0 + k * BEAT, 0.9)
        for k in (1, 3):
            n = int(0.25 * SR); t = np.arange(n) / SR
            x = filtro(rng.standard_normal(n), [900, 7000], 'band') * np.exp(-t * 20) * 0.7 + np.sin(2 * np.pi * 190 * t) * np.exp(-t * 30) * 0.4
            pon(caja, x, t0 + k * BEAT, 0.5)
        for k in range(8):
            n = int(0.06 * SR); t = np.arange(n) / SR
            x = filtro(filtro(rng.standard_normal(n), 7000, 'high'), 12000) * np.exp(-t * 70)
            pon(hats, x, t0 + k * BEAT / 2, 0.11 if k % 2 else 0.17)
    # Arpegio de cuerda pulsada (Karplus-Strong), salvo en el último tramo
    if t0 < FIN_RITMO + BAR:
        for k, m in enumerate([notas[0] + 12, notas[1] + 12, notas[2] + 12, notas[1] + 12, notas[0] + 24, notas[2] + 12, notas[1] + 12, notas[2] + 12]):
            per = int(SR / nota(m)); n = int(0.9 * SR)
            buf = rng.uniform(-1, 1, per); out = np.zeros(n)
            for i in range(n):
                out[i] = buf[i % per]; buf[i % per] = 0.5 * (buf[i % per] + buf[(i + 1) % per]) * 0.994
            pon(arp, filtro(out, 3500) * np.exp(-np.arange(n) / SR * 3.5), t0 + k * BEAT / 2, 0.18)
# Final: acorde de La menor que se queda sonando
n = int(5.5 * SR); t = np.arange(n) / SR; s = np.zeros(n)
for m in (45, 57, 60, 64, 69):
    s += np.sin(2 * np.pi * nota(m) * t) * np.exp(-t * 0.9) + 0.3 * np.sin(4 * np.pi * nota(m) * t) * np.exp(-t * 1.6)
pon(pad, s / 5, FIN_RITMO + 0.15, 0.5)

ritmo = filtro(bombo, 30, 'high') + caja + hats
musica = pad + bajo + ritmo + arp
# entrada y salida suaves del ritmo
musica *= np.clip(t_all / 1.2, 0, 1) * np.clip((DUR - t_all) / 1.5, 0, 1)

# ---------- Voz ----------
voz = Voz('voces/voice-es-carlfm-x-low/es-carlfm-x-low.onnx')
def recorta(a, sr, umbral=0.012):
    fr = int(sr * 0.01); e = np.array([np.abs(a[i:i + fr]).max() for i in range(0, len(a) - fr, fr)])
    on = np.where(e > umbral)[0]
    return a[max(0, (on[0] - 2) * fr):(on[-1] + 4) * fr] if len(on) else a
voces = np.zeros(N); activa = np.zeros(N)
for ini, fin, frases in GUION:
    t = ini
    for f in frases:
        a, ipa = voz.decir(f, velocidad=1.0, ruido=0.55, ruido_w=0.7)
        a = recorta(a, voz.sr); a = a / (np.abs(a).max() + 1e-9)
        a = resample_poly(a, SR, voz.sr)  # 16 kHz → 44,1 kHz
        pon(voces, a, t); i = int(t * SR); activa[i:i + len(a)] = 1
        t += len(a) / SR + 0.22
# Voz: sin graves sobrantes, un poco de presencia y compresión suave
voces = filtro(voces, 95, 'high')
voces = voces + 0.25 * filtro(voces, [2500, 5000], 'band')
voces = np.tanh(voces * 1.6) / np.tanh(1.6)
# Música más baja mientras habla (con rampas de 0,25 s)
k = int(0.25 * SR); suave = np.convolve(activa, np.ones(k) / k, 'same')
ganancia = 1 - 0.62 * np.clip(suave, 0, 1)
musica = musica / (np.abs(musica).max() + 1e-9)
mezcla = 0.42 * musica * ganancia + 0.78 * voces
mezcla = mezcla / (np.abs(mezcla).max() + 1e-9) * 0.89
wav.write('/home/claude/tts/mezcla.wav', SR, (np.column_stack([mezcla, mezcla]) * 32767).astype(np.int16))
wav.write('/home/claude/tts/musica.wav', SR, (np.column_stack([musica, musica]) * 0.8 * 32767).astype(np.int16))
print('listo', round(len(mezcla) / SR, 2), 's')
