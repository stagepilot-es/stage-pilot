# Voz en español con un modelo de Piper (solo los datos del modelo .onnx) y onnxruntime instalado.
# La pronunciación (texto → fonemas IPA como los de espeak-ng en español de España) la hacen estas reglas.
import json, re, sys, unicodedata
import numpy as np
import onnxruntime as ort

VOCALES = 'aeiou'
ACENTOS = {'á': 'a', 'é': 'e', 'í': 'i', 'ó': 'o', 'ú': 'u'}
ATONAS = set('el la los las lo le les de del que en y e a al un una unos unas con por para se su sus tu tus mi mis me te nos o u sin si ya ni'.split())

def silabas(w):
    """Divide en sílabas (aprox.) una palabra en minúsculas con tildes; devuelve lista de cadenas."""
    letras = list(w)
    # núcleos: grupos de vocales (con diptongos: i/u átonas junto a otra vocal)
    def es_v(c): return c in VOCALES or c in ACENTOS
    idx = [i for i, c in enumerate(letras) if es_v(c)]
    if not idx: return [w]
    grupos, g = [], [idx[0]]
    for i in idx[1:]:
        if i == g[-1] + 1:
            a, b = letras[g[-1]], letras[i]
            debil = lambda c: c in 'iuü'
            if debil(a) or debil(b): g.append(i); continue  # diptongo (las vocales tildadas í/ú rompen: no están en 'iu')
        grupos.append(g); g = [i]
    grupos.append(g)
    cortes = []
    for g1, g2 in zip(grupos, grupos[1:]):
        cons = letras[g1[-1] + 1:g2[0]]
        n = len(cons)
        juntos = ''.join(cons[-2:]) if n >= 2 else ''
        inseparable = juntos in ('pl', 'pr', 'bl', 'br', 'tr', 'dr', 'cl', 'cr', 'gl', 'gr', 'fl', 'fr', 'ǧẁ')
        if n == 0: corte = g2[0]
        elif n == 1: corte = g1[-1] + 1
        elif n == 2: corte = g1[-1] + 1 if inseparable else g1[-1] + 2
        else: corte = g2[0] - 2 if inseparable else g2[0] - 1
        cortes.append(corte)
    partes, ini = [], 0
    for c in cortes: partes.append(w[ini:c]); ini = c
    partes.append(w[ini:])
    return partes

def tonica(w, sil):
    for i, s in enumerate(sil):
        if any(c in ACENTOS for c in s): return i
    if len(sil) == 1: return 0
    return len(sil) - 2 if w[-1] in 'aeiouns' else len(sil) - 1

def prepara(w):
    # dígrafos a una sola letra: ʧ=ch, ʎ=ll, ʁ=rr, ǩ=qu (k), ǧ=gu/g dura, ẁ=ü (w)
    w = w.replace('ch', 'ʧ').replace('ll', 'ʎ').replace('rr', 'ʁ')
    w = re.sub(r'qu(?=[eiéí])', 'ǩ', w)
    w = re.sub(r'gü(?=[eiéí])', 'ǧẁ', w)
    w = re.sub(r'gu(?=[eiéí])', 'ǧ', w)
    return w

def palabra_ipa(w, primera, prev_final):
    """w en minúsculas. prev_final: último fonema de la palabra anterior ('' si pausa)."""
    w = prepara(w)
    sil = silabas(w); t = tonica(w.replace('ǩ', 'k'), sil)
    marca = w not in ATONAS and len(sil) > 0
    out = []
    for si, s in enumerate(sil):
        ps = []
        i = 0
        while i < len(s):
            c = s[i]; sig = s[i + 1] if i + 1 < len(s) else (sil[si + 1][0] if si + 1 < len(sil) else '')
            sig2 = s[i + 2] if i + 2 < len(s) else ''
            ant = (ps[-1] if ps else (out[-1][-1] if out and out[-1] else prev_final))
            en = lambda conj: bool(sig) and sig in conj
            nucleo = [x for x in s if x in VOCALES or x in ACENTOS]
            if c in ACENTOS: ps.append(ACENTOS[c])
            elif c in VOCALES:
                # i/u átonas junto a otra vocal: semivocal (j/w) antes del núcleo; tras él se quedan como i/u
                if c in 'iu' and len(nucleo) > 1:
                    otras = [x for x in nucleo if x != c]
                    antes = otras and s.index(c) < s.index(otras[0])
                    ps.append(('j' if c == 'i' else 'w') if antes else c)
                else: ps.append(c)
            elif c == 'ẁ': ps.append('w')
            elif c == 'h': pass
            elif c == 'ʧ': ps.append('tʃ')
            elif c == 'ʎ': ps.append('ʝ')
            elif c == 'ʁ': ps.append('r')
            elif c == 'ǩ': ps.append('k')
            elif c == 'ǧ': ps.append('ɣ' if ant and ant not in 'mnŋ' else 'ɡ')
            elif c == 'c': ps.append('θ' if en('eiéí') else 'k')
            elif c == 'z': ps.append('θ')
            elif c == 'q': ps.append('k')
            elif c == 'g': ps.append('x' if en('eiéí') else ('ɣ' if ant and ant not in 'mnŋ' else 'ɡ'))
            elif c == 'j': ps.append('x')
            elif c == 'r': ps.append('r' if (si == 0 and i == 0) or (ant and ant in 'nls') else 'ɾ')
            elif c in 'bv': ps.append('b' if (not ant or ant in 'mnŋ') else 'β')
            elif c == 'd': ps.append('d' if (not ant or ant in 'mnŋl') else 'ð')
            elif c == 'ñ': ps.append('ɲ')
            elif c == 'x': ps.append('ks')
            elif c == 'y': ps.append('ʝ' if en('aeiouáéíóú') else 'i')
            elif c == 'n': ps.append('m' if en('bpmv') else ('ŋ' if en('kgjqǩǧ') or (sig == 'c' and sig2 not in 'eiéí') else 'n'))
            else: ps.append(c)
            i += 1
        silaba = ''.join(ps)
        if marca and si == t and len(sil) > 1: silaba = 'ˈ' + silaba
        elif marca and si == t and len(sil) == 1 and w not in ATONAS: silaba = 'ˈ' + silaba
        out.append(silaba)
    return ''.join(out)

def texto_ipa(texto):
    texto = unicodedata.normalize('NFC', texto.lower())
    trozos = re.findall(r"[a-záéíóúüñ]+|[,.;:?!]", texto)
    res, prev = [], ''
    for k in trozos:
        if re.match(r'[,.;:?!]', k):
            if res: res[-1] += k
            prev = ''
            continue
        ipa = palabra_ipa(k, not res, prev)
        res.append(ipa); prev = ipa.replace('ˈ', '')[-1:] if ipa else ''
    return ' '.join(res)

class Voz:
    def __init__(self, modelo):
        self.s = ort.InferenceSession(modelo, providers=['CPUExecutionProvider'])
        self.c = json.load(open(modelo + '.json'))
        self.mapa = self.c['phoneme_id_map']; self.sr = self.c['audio']['sample_rate']
    def ids(self, ipa):
        m = self.mapa; out = [m['^'][0], m['_'][0]]
        for ch in ipa:
            if ch in m: out += [m[ch][0], m['_'][0]]
        out.append(m['$'][0]); return out
    def decir(self, texto, velocidad=1.0, ruido=0.6, ruido_w=0.7):
        ipa = texto_ipa(texto); ids = self.ids(ipa)
        x = np.array([ids], dtype=np.int64)
        audio = self.s.run(None, {'input': x, 'input_lengths': np.array([x.shape[1]], dtype=np.int64),
                                  'scales': np.array([ruido, velocidad, ruido_w], dtype=np.float32)})[0].squeeze()
        return audio.astype(np.float32), ipa

if __name__ == '__main__':
    print(texto_ipa(sys.argv[1]))
