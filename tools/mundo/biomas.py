"""Suelos, paredes, cortezas y laminas de los biomas -> assets/world/biomas/{a,b,c}/   uso: python3 tools/mundo/biomas.py
Se dibujan una vez, a 3,5 cm por pixel (estilo b). El a sale al doble de fino y el c, a pixel grande; el pintado usa el a suavizado."""
import json, os, sys
import numpy as np
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); sys.path.insert(0, R + '/tools/mundo'); sys.dont_write_bytecode = True
from pieles import gama, tonos, ruido
O = R + '/assets/world/biomas'; [os.makedirs(f'{O}/{e}', exist_ok=True) for e in 'abc']; TAM = {}
def doble(a):
    """Scale2x que se repite sin costura: agranda sin emborronar"""
    b, d, f, h = np.roll(a, 1, 0), np.roll(a, 1, 1), np.roll(a, -1, 1), np.roll(a, -1, 0); q = lambda u, v: (np.abs(u.astype(int) - v).max(-1) < 14)[..., None]; c = ~q(b, h) & ~q(d, f); o = np.repeat(np.repeat(a, 2, 0), 2, 1)
    o[::2, ::2] = np.where(c & q(d, b), d, a); o[::2, 1::2] = np.where(c & q(b, f), f, a); o[1::2, ::2] = np.where(c & q(d, h), d, a); o[1::2, 1::2] = np.where(c & q(h, f), f, a); return o
def sale(n, a, sprite=False):
    a = np.clip(a, 0, 255).astype(np.uint8); h, w = a.shape[:2]; TAM[n] = [w, h]; Image.fromarray(a).save(f'{O}/b/{n}.png', optimize=True)
    g = doble(a); r = np.random.default_rng(3); g[..., :3] = np.clip(g[..., :3] * (1 + .05 * (r.random(g.shape[:2]) - .5))[..., None], 0, 255); Image.fromarray(g).save(f'{O}/a/{n}.png', optimize=True)
    m = Image.fromarray(a).resize((round(w * 2 / 3), round(h * 2 / 3)), 0 if a.shape[2] == 4 else Image.BOX)
    if a.shape[2] == 3 and 'luz' not in n: m = m.quantize(14, dither=0).convert('RGB')
    m.save(f'{O}/c/{n}.png', optimize=True)
def fbm(N, r, c=4): return sum(ruido(N, c * 2 ** i, r) * .5 ** i for i in range(4)) / 1.875
def celdas(N, k, r, sep=.0):
    """distancia a la celda mas cercana, a la segunda, e indice; se repite sin costura"""
    p = r.random((k, 2)) * N
    if sep: # relaja: celdas parejas
        for _ in range(6):
            y, x = np.mgrid[0:N, 0:N]; i = dist(N, p)[2]; q = p.copy()
            for j in range(k):
                m = i == j
                if m.any(): dx = (x[m] - p[j, 0] + N / 2) % N - N / 2; dy = (y[m] - p[j, 1] + N / 2) % N - N / 2; q[j] = (p[j] + [dx.mean() * sep, dy.mean() * sep]) % N
            p = q
    return (*dist(N, p), p)
def dist(N, p):
    y, x = np.mgrid[0:N, 0:N]; d = np.stack([np.hypot((x - a + N / 2) % N - N / 2, (y - b + N / 2) % N - N / 2) for a, b in p]); i = np.argsort(d, 0)[:2]
    return np.take_along_axis(d, i[:1], 0)[0], np.take_along_axis(d, i[1:], 0)[0], i[0]
def punto(a, x, y, c): a[int(y) % a.shape[0], int(x) % a.shape[1]] = c

def grietas(N, r, n, largo, giro=.12, ramas=.012):
    """fracturas que caminan, se quiebran y se ramifican; se repite sin costura"""
    m = np.zeros((N, N), bool); cola = [(*(r.random(2) * N), r.random() * 6.28, largo) for _ in range(n)]
    while cola:
        x, y, an, l = cola.pop()
        while l > 0:
            m[int(y) % N, int(x) % N] = True; x += np.cos(an) * .8; y += np.sin(an) * .8; an += r.normal() * giro + (r.normal() * .9 if r.random() < .05 else 0); l -= .8
            if r.random() < ramas and l > 8: cola.append((x, y, an + (.7 + .5 * r.random()) * (1 if r.random() < .5 else -1), l * .5))
    return m
def tuerce(a, w, f):
    """desplaza el dibujo con un ruido: rompe los bordes rectos"""
    N = a.shape[0]; y, x = np.mgrid[0:N, 0:N]; return a[(y + (w - .5) * f).astype(int) % N, (x + (np.roll(w, N // 3, 1) - .5) * f).astype(int) % N]

def pared(r, n, base, motas, vetas, suave=0):
    """roca a la vista: estratos inclinados, lajas partidas y motas de mineral"""
    N = 96; y, x = np.mgrid[0:N, 0:N]; w = fbm(N, r, 4); e = ((y + 9 * w + 1.3 * np.sin(x / N * 6.283)) / N * 6) % 1; d1, d2, i, _ = celdas(N, 30, r); k = d2 - d1
    a = tonos(np.clip(.3 + .26 * (1 - e) + .42 * (r.random(30)[i] - .5) + .4 * (fbm(N, r, 8) - .5) + .1, 0, .99), gama(base, 7, .42), .4); a[e < .1] *= 1.18; a[e > .9] *= .7
    g = (k < 1.1) & (fbm(N, r, 5) > .44 + .1 * suave); a[g] *= .58 + .2 * suave; a[np.roll(g, 1, 0) & ~g] *= 1.22 - .12 * suave
    if vetas:
        for _ in range(16):
            X, Y = r.random(2) * N; c = np.array(motas[r.integers(len(motas))], float); l = r.integers(2, 5)
            for t in range(l): punto(a, X + t * .7, Y - t, c); punto(a, X + t * .7 + 1, Y - t, c * .55)
    sale(n, a)

def petrificado(r):
    pared(np.random.default_rng(31), 'pared_raiz', (118, 111, 122), [], 0, 1)
    N = 144; f = fbm(N, r, 6) * .75 + r.random((N, N)) * .16; a = tonos(f, gama((126, 120, 126), 7, .34), .5)
    for _ in range(62): # hojas de piedra
        x, y = r.random(2) * N; ang = r.random() * 6.28; l = r.integers(3, 6); c = np.array([(148, 140, 132), (134, 124, 120), (166, 146, 116)][r.integers(3)], float)
        for t in np.linspace(-1, 1, l * 3):
            w = (1 - t * t) * l * .42
            for s in np.linspace(-w, w, 5): punto(a, x + np.cos(ang) * t * l - np.sin(ang) * s, y + np.sin(ang) * t * l * .8 + np.cos(ang) * s * .8, c * (1.08 if s < 0 else .84))
        for t in np.linspace(-1, 1, l * 2): punto(a, x + np.cos(ang) * t * l, y + np.sin(ang) * t * l * .8, c * .7)
    sale('ceniza', a)
    N = 96; a = tonos(fbm(N, r, 5) * .8 + r.random((N, N)) * .18, gama((74, 64, 66), 6, .36), .5); d1, d2, _, _ = celdas(N, 26, r); g = (d2 - d1) < 1.1; a[g] *= .5; b = g & (fbm(N, r, 5) > .57); h = (np.roll(b, 1, 0) | np.roll(b, -1, 0) | np.roll(b, 1, 1) | np.roll(b, -1, 1)) & ~b; a[h] = a[h] * .5 + np.array((104, 66, 38)) * .5; a[b] = (204, 138, 66); sale('ceniza2', a)
    N = 144; d1, d2, i, p = celdas(N, 26, r, .9); a = tonos(fbm(N, r) * .7, gama((78, 70, 72), 5, .3), .5); y, x = np.mgrid[0:N, 0:N] # rodajas de tronco petrificado
    for j, (cx, cy) in enumerate(p):
        dx = (x - cx + N / 2) % N - N / 2; dy = (y - cy + N / 2) % N - N / 2; an = np.arctan2(dy, dx); ex = r.random(3); rad = 13.6 + 1.6 * np.sin(an * 3 + ex[0] * 6) + np.sin(an * 5 + ex[1] * 6); q = np.hypot(dx, dy) / rad; m = (q < 1) & (d2 - d1 > 1.6)
        an_ = (np.sin(q * rad * 1.75 + np.sin(an * 2 + ex[2] * 6) * .9) * .5 + .5); col = gama([(176, 146, 108), (156, 130, 104), (158, 150, 142), (192, 150, 96)][r.integers(4)], 6, .22); t = tonos(np.clip(.36 + .42 * an_ - .2 * q + .1 * (dy < 0), 0, .99), col, .15)
        t[q > .86] *= .66; t[(q > .74) & (q <= .86) & (dy < 0)] *= 1.15; t[q < (.13 if j % 5 == 0 else 0)] = (206, 140, 66); t[np.abs(((an - ex[0] * 6) + 3.14) % 6.283 - 3.14) < .07] *= .6; a[m] = t[m]
    sale('rodajas', a)
    h, w = 96, 64; s = np.stack([ruido(64, 16, r)[:, i % 64] for i in range(64)], 1); y, x = np.mgrid[0:h, 0:w]; v = np.sin(x / w * 6.283 * 6 + .55 * np.sin(y / h * 6.283 * 2) + .5 * np.sin(y / h * 6.283 * 5 + 2) + 1.6 * np.sin(x / w * 6.283)) * .5 + .5 # corteza vertical
    t = np.clip(v * .7 + .25 * np.tile(fbm(32, r), (3, 2)) , 0, .99); a = tonos(t, gama((198, 190, 184), 7, .36), .35); a[(np.sin(y / h * 6.283 * 5 + np.floor(x / 5) * 2.1) > .93) & (v > .3)] *= .68
    e = np.zeros((h, w, 3)); g = v < .1; k = np.tile(fbm(32, r, 3), (3, 2)) > .64; e[g & k] = (196, 112, 40); e[(np.roll(g, 1, 1) | np.roll(g, -1, 1)) & k & ~g] = (84, 36, 10); a[g & k] = (214, 146, 76); sale('corteza_piedra', a); sale('corteza_piedra_luz', e)
    N = 96; y, x = np.mgrid[0:N, 0:N] - N / 2 + .5; an = np.arctan2(y, x); q = np.hypot(x, y) / 46; a = tonos(np.clip(.5 + .3 * np.sin(q * 44 + 1.2 * np.sin(an * 3)) - .1 * q, 0, .99), gama((186, 156, 118), 7, .34), .2); a[q > .9] = (96, 88, 88); e = np.zeros((N, N, 3)); n = q + .022 * np.sin(an * 3 + 1) + .016 * np.sin(an * 7) # corte
    for lim, c, l in((.3, (226, 164, 88), (120, 62, 18)), (.2, (240, 190, 118), (176, 104, 40))): a[n < lim] = c; e[n < lim] = l
    gr = (np.abs(np.sin(an * 2.5 + .4)) < .05) & (q > .2) & (q < .85); a[gr] = (255, 176, 84); e[gr] = (210, 110, 36); sale('corte', a); sale('corte_luz', e)

def marisma(r):
    pared(np.random.default_rng(21), 'pared_sal', (208, 197, 191), [], 0, 1)
    N = 144; d1, d2, i, p = celdas(N, 15, r, .8); w = fbm(N, r, 7); k = tuerce(d2 - d1, w, 17); i = tuerce(i, w, 17); f = .5 + .5 * (fbm(N, r, 5) - .5) + .2 * (r.random(15)[i] - .5) + .1 * (r.random((N, N)) - .5) # costra en placas rotas
    a = tonos(np.clip(f, 0, .99), gama((198, 187, 182), 7, .24, 1.2), .5); an = 1.4 + 5.5 * np.clip(fbm(N, r, 6) - .32, 0, 1)
    b = k < an; a[b] = tonos(np.clip(.3 + .5 * fbm(N, r, 14), 0, .99), gama((232, 224, 216), 5, .14, 1.1), .5)[b]; o = np.roll(b, 2, 0) & ~b; a[o] *= .82; c = k < .75; a[c] = (150, 132, 130)
    e = np.clip((fbm(N, r, 4) - .58) * 5, 0, 1)[..., None] * .5; a = a * (1 - e) + np.array((176, 146, 142)) * e # calvas de barro
    for _ in range(60): x, y = r.random(2) * N; punto(a, x, y, (255, 255, 255)); punto(a, x + 1, y, (214, 226, 236))
    sale('sal', a)
    N = 96; a = tonos(fbm(N, r, 5) * .85 + .12 * r.random((N, N)), gama((146, 130, 124), 6, .26), .5); g = grietas(N, r, 9, 40, .22, .03); a[g] *= .66; a[np.roll(g, 1, 0) & ~g] *= 1.12; sale('salmuera', a)
    N = 144; y, x = np.mgrid[0:N, 0:N]; w = fbm(N, r, 4); f = .5 + .3 * np.sin(y / N * 6.283 * 17 + 7 * w + np.sin(x / N * 6.283 * 3) * .9) * np.clip(fbm(N, r, 7) * 1.9 - .55, 0, 1) + .2 * (w - .5); a = tonos(np.clip(f, 0, .99), gama((122, 176, 180), 7, .32), .3); br = f > .735; a[br] = (244, 218, 210); sale('agua', a)
    h, w = 76, 64; a = np.zeros((h, w, 4)) # juncos con costra de sal
    for j in range(26):
        x0 = w / 2 + r.normal() * 9; al = r.integers(30, 72); cu = r.normal() * 11 + (x0 - w / 2) * .7; c = np.array([(150, 122, 92), (176, 140, 104), (122, 104, 88), (196, 160, 122)][r.integers(4)], float)
        for t in np.linspace(0, 1, al * 2):
            X = int(x0 + cu * t * t); Y = int(h - 1 - al * t)
            if 0 <= X < w and 0 <= Y < h: a[Y, X] = (*(c * (.6 + .5 * t)), 255)
        if j % 3 == 0:
            for t in range(9):
                for q in(0, 1):
                    X = int(x0 + cu) + q; Y = int(h - 1 - al) + t
                    if 0 <= X < w and 0 <= Y < h: a[Y, X] = (*((236, 220, 214) if q == 0 else (178, 140, 132)), 255)
    b = a[-13:]; b[..., :3] *= np.linspace(.95, .42, 13)[:, None, None]; sale('juncos', a) # el pie, mojado y oscuro

def minas(r):
    N = 144; w = fbm(N, r, 4); a = tonos(np.clip(.4 + .5 * (w - .5) + .22 * (fbm(N, r, 12) - .5) + .1 * (r.random((N, N)) - .5), 0, .99), gama((74, 75, 86), 7, .4), .45) # roca pisada
    for _ in range(170): # golpes de pico
        x, y = r.random(2) * N; an = .5 + r.normal() * .35 + (1.6 if r.random() < .3 else 0)
        for t in range(r.integers(2, 6)): X, Y = x + np.cos(an) * t, y + np.sin(an) * t; punto(a, X, Y, a[int(Y) % N, int(X) % N] * .66); punto(a, X, Y + 1, a[int(Y + 1) % N, int(X) % N] * 1.2)
    g = grietas(N, r, 7, 60, .16); a[g] *= .5; a[np.roll(g, 1, 0) & ~g] *= 1.25
    for _ in range(46): # cascotes con su sombra
        x, y = r.random(2) * N; q = 1 + r.random() * 1.9; c = np.array((112, 112, 124), float) * (.75 + .4 * r.random())
        for dy in range(-3, 5):
            for dx in range(-3, 4):
                d = np.hypot(dx, dy * 1.2); X, Y = x + dx, y + dy
                if d < q: punto(a, X, Y, c * (1.2 if dy < 0 else .8))
                elif np.hypot(dx - .6, dy * 1.2 - 1.4) < q: punto(a, X, Y, a[int(Y) % N, int(X) % N] * .6)
    for _ in range(5): # esquirlas de cuarzo en el suelo
        x, y = r.random(2) * N; l = r.integers(2, 5)
        for t in range(l): punto(a, x + t * .6, y - t, (84, 150, 176)); punto(a, x + t * .6 + 1, y - t, (46, 84, 116))
    sale('mina', a)
    N = 96; d1, d2, i, p = celdas(N, 170, r); a = tonos(np.clip(.7 - d1 * .1 + .4 * (r.random(170)[i] - .5), 0, .99), gama((104, 94, 88), 6, .42), .2); a[d2 - d1 < .8] = (44, 40, 44); sale('grava', a)
    pared(r, 'pared_mina', (84, 88, 104), [(96, 214, 240), (164, 130, 240)], 1)
    a = tonos(fbm(96, r, 5) * .8 + .15 * r.random((96, 96)), gama((66, 60, 62), 6, .36), .5); sale('mina2', a)

def cumbres(r):
    pared(np.random.default_rng(12), 'pared_monte', (122, 130, 150), [], 0)
    N = 144; y, x = np.mgrid[0:N, 0:N]; w = fbm(N, r, 3); f = .62 + .17 * np.sin((y / N * 5 + x / N * 2) * 6.283 + 7 * w) + .3 * (fbm(N, r, 6) - .5); a = tonos(np.clip(f, 0, .99), gama((184, 200, 226), 7, .27, 1.4), .55)
    for _ in range(46): xx, yy = r.random(2) * N; punto(a, xx, yy, (255, 255, 255)); punto(a, xx, yy + 1, (176, 196, 226))
    sale('nieve16', a)
    N = 144; w = fbm(N, r, 3); a = tonos(np.clip(.5 + 1.5 * (w - .5) + .1 * (fbm(N, r, 9) - .5), 0, .99), gama((98, 150, 184), 8, .42), .6) # hielo: hondo, con fracturas finas
    for n, l, c, s in ((3, 40, .3, .1),):
        g = grietas(N, r, n, l, s, .012); q = np.array((226, 243, 250), float)
        for k, v in ((0, 1.), (1, .42), (2, .18)): h = np.roll(g, k, 0); a[h] = a[h] * (1 - v * c) + q * v * c # el plano roto se ve un poco por debajo
        h = np.roll(g, -1, 0) & ~g; a[h] *= .8
    for _ in range(9): # racimos de burbujas atrapadas
        x, y = r.random(2) * N
        for _ in range(r.integers(4, 11)): X, Y = x + r.normal() * 4, y + r.normal() * 6; punto(a, X, Y, a[int(Y) % N, int(X) % N] * .5 + 116)
    e = np.clip((fbm(N, r, 5) - .6) * 5, 0, 1)[..., None] * .6; a = a * (1 - e) + np.array((214, 228, 240)) * e; sale('hielo', a) # escarcha barrida
    d1, d2, i, p = celdas(N, 26, r, .9); k = d2 - d1; a = tonos(np.clip(.45 + .4 * (r.random(26)[i] - .5) + .3 * (fbm(N, r, 8) - .5), 0, .99), gama((112, 118, 134), 6, .36), .4); a[(k > 1.6) & (np.roll(k, 1, 0) <= 1.6)] = (168, 176, 194) # losas con nieve en las juntas
    j = k < 1.9; a[j] = (52, 58, 78); n = (j & (fbm(N, r, 5) > .56)) | (fbm(N, r, 6) > .655); a[n] = tonos(fbm(N, r, 6) * .4 + .55, gama((210, 222, 238), 6, .16, 1.4), .5)[n]; a[(~n) & np.roll(n, 1, 0)] = (76, 82, 102); sale('losa_nieve', a)
    for v in range(3): # los pinos de siempre, cargados de nieve
        q = np.asarray(Image.open(f'{R}/assets/world/pieles/b/pino{v}.png').convert('RGBA')).astype(float); h, w = q.shape[:2]; al = q[..., 3] > 0; L = q[..., :3].mean(2); m = np.zeros((h, w), bool); f = fbm(256, r, 20)[:h, :w] if h <= 256 and w <= 256 else r.random((h, w))
        lo = np.quantile(L[al], .5); m = al & (L + 26 * (f - .5) > lo); up = al & ~np.roll(al, 1, 0) | al & ~np.roll(al, 2, 0) | al & ~np.roll(al, 3, 0); m |= up; m &= np.arange(h)[:, None] < h * .93
        g = gama((206, 220, 240), 5, .2, 1.4); t = np.clip((L - lo) / (L[al].max() - lo + 1) + .3, 0, .99); s = tonos(t, g, .5); q[m, :3] = s[m]; b = al & ~m; q[b, :3] = q[b, :3] * (.62, .8, .95) + (4, 10, 26); sale(f'pino_nieve{v}', q)
    y, x = np.mgrid[0:60, 0:26]; f = .55 + .3 * np.sin(x / 26 * 9 + y * .05); a = np.dstack([tonos(np.clip(f, 0, .99), gama((158, 44, 50), 5, .4), .3), np.full((60, 26), 255.)]); a[:, :2, :3] = a[:, -2:, :3] = (214, 170, 92); a[(np.abs(x - 12.5) / 7 + np.abs(y - 22) / 11 < 1)] = (232, 214, 170, 255); a[(np.abs(x - 12.5) / 4 + np.abs(y - 22) / 7 < 1), :3] = (158, 44, 50); a[y > 46 + 13 * (1 - np.abs(x - 12.5) / 13)] = 0; sale('pendon', a)

if __name__ == '__main__':
    for f in (petrificado, marisma, minas, cumbres): f(np.random.default_rng(7))
    json.dump(TAM, open(f'{O}/biomas.json', 'w'))
    L = sorted(TAM); W = Image.new('RGB', (6 * 300, (len(L) + 5) // 6 * 300), (60, 60, 60)); os.makedirs(R + '/.pruebas/biomas', exist_ok=True)
    for i, n in enumerate(L): im = Image.open(f'{O}/b/{n}.png').convert('RGBA'); im = im.resize((im.width * 2, im.height * 2), 0).crop((0, 0, min(296, im.width * 2), min(296, im.height * 2))); W.paste(im, (i % 6 * 300, i // 6 * 300), im)
    W.save(R + '/.pruebas/biomas/hoja.jpg', quality=90); print(len(L), 'texturas')
