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

def pared(r, n, base, motas, vetas):
    """roca a la vista: estratos inclinados, lajas partidas y motas de mineral"""
    N = 96; y, x = np.mgrid[0:N, 0:N]; w = fbm(N, r, 4); e = ((y + 9 * w + 1.3 * np.sin(x / N * 6.283)) / N * 6) % 1; d1, d2, i, _ = celdas(N, 30, r); k = d2 - d1
    a = tonos(np.clip(.3 + .26 * (1 - e) + .42 * (r.random(30)[i] - .5) + .4 * (fbm(N, r, 8) - .5) + .1, 0, .99), gama(base, 7, .42), .4); a[e < .1] *= 1.18; a[e > .9] *= .7
    g = (k < 1.1) & (fbm(N, r, 5) > .44); a[g] *= .58; a[np.roll(g, 1, 0) & ~g] *= 1.22
    if vetas:
        for _ in range(16):
            X, Y = r.random(2) * N; c = np.array(motas[r.integers(len(motas))], float); l = r.integers(2, 5)
            for t in range(l): punto(a, X + t * .7, Y - t, c); punto(a, X + t * .7 + 1, Y - t, c * .55)
    sale(n, a)

def petrificado(r):
    N = 144; f = fbm(N, r, 6) * .75 + r.random((N, N)) * .16; a = tonos(f, gama((116, 108, 110), 7, .34), .5)
    for _ in range(150): # hojas de piedra
        x, y = r.random(2) * N; ang = r.random() * 6.28; l = r.integers(3, 6); c = np.array([(176, 166, 150), (150, 138, 128), (196, 176, 138)][r.integers(3)], float)
        for t in np.linspace(-1, 1, l * 3):
            w = (1 - t * t) * l * .42
            for s in np.linspace(-w, w, 5): punto(a, x + np.cos(ang) * t * l - np.sin(ang) * s, y + np.sin(ang) * t * l * .8 + np.cos(ang) * s * .8, c * (1.08 if s < 0 else .84))
        for t in np.linspace(-1, 1, l * 2): punto(a, x + np.cos(ang) * t * l, y + np.sin(ang) * t * l * .8, c * .7)
    sale('ceniza', a)
    N = 96; a = tonos(fbm(N, r, 5) * .8 + r.random((N, N)) * .18, gama((86, 76, 76), 6, .36), .5); d1, d2, _, _ = celdas(N, 26, r); g = (d2 - d1) < 1.1; a[g] *= .62; a[np.roll(g, 1, 0) & ~g] *= 1.2; sale('ceniza2', a)
    N = 144; d1, d2, i, p = celdas(N, 26, r, .9); a = tonos(fbm(N, r) * .7, gama((78, 70, 72), 5, .3), .5); y, x = np.mgrid[0:N, 0:N] # rodajas de tronco petrificado
    for j, (cx, cy) in enumerate(p):
        dx = (x - cx + N / 2) % N - N / 2; dy = (y - cy + N / 2) % N - N / 2; an = np.arctan2(dy, dx); ex = r.random(3); rad = 13.6 + 1.6 * np.sin(an * 3 + ex[0] * 6) + np.sin(an * 5 + ex[1] * 6); q = np.hypot(dx, dy) / rad; m = (q < 1) & (d2 - d1 > 1.6)
        an_ = (np.sin(q * rad * 1.75 + np.sin(an * 2 + ex[2] * 6) * .9) * .5 + .5); col = gama([(178, 150, 116), (166, 134, 104), (158, 146, 134), (184, 146, 98)][r.integers(4)], 6, .3); t = tonos(np.clip(.36 + .42 * an_ - .2 * q + .1 * (dy < 0), 0, .99), col, .15)
        t[q > .86] *= .66; t[(q > .74) & (q <= .86) & (dy < 0)] *= 1.15; t[q < .14] = (232, 160, 70); t[np.abs(((an - ex[0] * 6) + 3.14) % 6.283 - 3.14) < .07] *= .6; a[m] = t[m]
    sale('rodajas', a)
    h, w = 96, 64; s = np.stack([ruido(64, 16, r)[:, i % 64] for i in range(64)], 1); y, x = np.mgrid[0:h, 0:w]; v = np.sin(x / w * 6.283 * 6 + .55 * np.sin(y / h * 6.283 * 2) + .5 * np.sin(y / h * 6.283 * 5 + 2) + 1.6 * np.sin(x / w * 6.283)) * .5 + .5 # corteza vertical
    t = np.clip(v * .7 + .25 * np.tile(fbm(32, r), (3, 2)) , 0, .99); a = tonos(t, gama((198, 190, 184), 7, .36), .35); a[(np.sin(y / h * 6.283 * 5 + np.floor(x / 5) * 2.1) > .93) & (v > .3)] *= .68
    e = np.zeros((h, w, 3)); g = v < .1; k = np.tile(fbm(32, r, 3), (3, 2)) > .57; e[g & k] = (255, 158, 60); e[(np.roll(g, 1, 1) | np.roll(g, -1, 1)) & k & ~g] = (120, 52, 14); a[g & k] = (250, 190, 110); sale('corteza', a); sale('corteza_luz', e)
    N = 96; y, x = np.mgrid[0:N, 0:N] - N / 2 + .5; an = np.arctan2(y, x); q = np.hypot(x, y) / 46; a = tonos(np.clip(.5 + .3 * np.sin(q * 44 + 1.2 * np.sin(an * 3)) - .1 * q, 0, .99), gama((186, 156, 118), 7, .34), .2); a[q > .9] = (96, 88, 88); e = np.zeros((N, N, 3)); n = q + .022 * np.sin(an * 3 + 1) + .016 * np.sin(an * 7) # corte
    for lim, c, l in((.3, (255, 196, 110), (190, 100, 30)), (.2, (255, 226, 160), (255, 170, 70))): a[n < lim] = c; e[n < lim] = l
    gr = (np.abs(np.sin(an * 2.5 + .4)) < .05) & (q > .2) & (q < .85); a[gr] = (255, 176, 84); e[gr] = (210, 110, 36); sale('corte', a); sale('corte_luz', e)

def marisma(r):
    N = 144; d1, d2, i, p = celdas(N, 42, r, .8); k = d2 - d1; f = .56 + .16 * (fbm(N, r, 6) - .5) + .1 * r.random(42)[i]; a = tonos(np.clip(f + .16, 0, .99), gama((216, 206, 212), 7, .2, 1.3), .5) # costra en poligonos
    a[k < 3.2] = (250, 246, 242); a[k < 1.2] = (206, 188, 192); s = (np.roll(k, -1, 0) < 1.2) & (k >= 1.2); a[s] = (255, 255, 252); o = (np.roll(k, 2, 0) < 1.2) & (k > 3.2); a[o] = (190, 178, 190)
    for _ in range(60): x, y = r.random(2) * N; punto(a, x, y, (255, 255, 255)); punto(a, x + 1, y, (214, 226, 236))
    sale('sal', a)
    N = 96; a = tonos(fbm(N, r, 5) * .85 + .12 * r.random((N, N)), gama((168, 132, 128), 6, .26), .5); m = fbm(N, r, 7) > .58; a[m] = tonos(fbm(N, r, 9), gama((226, 210, 208), 4, .16), .4)[m]; sale('salmuera', a)
    N = 144; y, x = np.mgrid[0:N, 0:N]; w = fbm(N, r, 4); f = .5 + .3 * np.sin(y / N * 6.283 * 17 + 7 * w + np.sin(x / N * 6.283 * 3) * .9) * np.clip(fbm(N, r, 7) * 1.9 - .55, 0, 1) + .2 * (w - .5); a = tonos(np.clip(f, 0, .99), gama((104, 160, 170), 7, .34), .3); br = f > .735; a[br] = (244, 218, 210); sale('agua', a)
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
    b = a[-9:]; b[(b[..., 3] > 0) & (r.random(b.shape[:2]) < .7)] = (244, 238, 236, 255); sale('juncos', a)

def minas(r):
    N = 144; d1, d2, i, p = celdas(N, 60, r); k = d2 - d1; f = .42 + .3 * (r.random(60)[i] - .5) + .35 * (fbm(N, r, 8) - .5); a = tonos(np.clip(f, 0, .99), gama((78, 80, 92), 7, .42), .5); g = k < 1.3; a[g] *= .5; a[np.roll(g, 1, 0) & ~g] *= 1.28
    for _ in range(26): # esquirlas de cuarzo en el suelo
        x, y = r.random(2) * N; l = r.integers(2, 5)
        for t in range(l): punto(a, x + t * .6, y - t, (120, 226, 250)); punto(a, x + t * .6 + 1, y - t, (52, 120, 170))
    sale('mina', a)
    N = 96; d1, d2, i, p = celdas(N, 170, r); a = tonos(np.clip(.7 - d1 * .1 + .4 * (r.random(170)[i] - .5), 0, .99), gama((104, 94, 88), 6, .42), .2); a[d2 - d1 < .8] = (44, 40, 44); sale('grava', a)
    pared(r, 'pared_mina', (84, 88, 104), [(96, 214, 240), (164, 130, 240)], 1)
    a = tonos(fbm(96, r, 5) * .8 + .15 * r.random((96, 96)), gama((66, 60, 62), 6, .36), .5); sale('mina2', a)

def cumbres(r):
    N = 144; y, x = np.mgrid[0:N, 0:N]; w = fbm(N, r, 3); f = .62 + .17 * np.sin((y / N * 5 + x / N * 2) * 6.283 + 7 * w) + .3 * (fbm(N, r, 6) - .5); a = tonos(np.clip(f, 0, .99), gama((206, 218, 236), 7, .2, 1.4), .55)
    for _ in range(46): xx, yy = r.random(2) * N; punto(a, xx, yy, (255, 255, 255)); punto(a, xx, yy + 1, (176, 196, 226))
    sale('nieve16', a)
    N = 144; f = .5 + .5 * (fbm(N, r, 3) - .5) * 1.6; a = tonos(np.clip(f, 0, .99), gama((126, 176, 206), 6, .32), .4); d1, d2, i, p = celdas(N, 13, r); k = d2 - d1; j = k + 2.4 * (fbm(N, r, 12) - .5) # hielo con grietas
    a[j < 1.] = (232, 246, 252); a[(np.roll(j, 1, 0) < 1.) & (j >= 1.)] = (84, 130, 168); br = np.sin((x + y) / N * 6.283 * 3 + 4 * fbm(N, r, 3)) > .93; a[br] = a[br] * .5 + 120; sale('hielo', a)
    d1, d2, i, p = celdas(N, 26, r, .9); k = d2 - d1; a = tonos(np.clip(.45 + .4 * (r.random(26)[i] - .5) + .3 * (fbm(N, r, 8) - .5), 0, .99), gama((112, 118, 134), 6, .36), .4); a[(k > 1.6) & (np.roll(k, 1, 0) <= 1.6)] = (168, 176, 194) # losas con nieve en las juntas
    n = (k < 1.6 + 3.4 * fbm(N, r, 7)) | (fbm(N, r, 6) > .66); a[n] = tonos(fbm(N, r, 6) * .4 + .55, gama((210, 222, 238), 6, .16, 1.4), .5)[n]; a[(~n) & np.roll(n, 1, 0)] = (76, 82, 102); sale('losa_nieve', a)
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
