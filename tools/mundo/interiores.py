"""Piezas de pixel art para los interiores: nichos, vidrieras, estandartes, velas, alfombras...
    python3 -I tools/mundo/interiores.py   -> assets/world/interior.png, interior_luz.png (lo que brilla) y src/data/interiorAtlas.ts
Misma medida que el estilo 16 bits: 0,0348 m por pixel."""
import json, os
import numpy as np
from PIL import Image, ImageDraw
R = os.path.abspath(os.path.join(os.path.dirname(__file__), '../..')); PX = .0348; r = np.random.default_rng(21)
P = {}
def lienzo(w, h): return np.zeros((h, w, 4), float), np.zeros((h, w, 3), float)
def pon(a, m, c, al=255): a[m, :3] = c; a[m, 3] = al
def rejilla(w, h): return np.mgrid[:h, :w][::-1]
def rampa(c, n=6, k=.6):
    c = np.array(c, float); return [np.clip(c * (1 + t * k) + (np.array([-6, -4, 12]) * -t if t < 0 else np.array([16, 10, -8]) * t), 0, 255) for t in np.linspace(-1, 1, n)]
def dibujo(a, filas, x, y, pal, luz=None, lp=None):
    for j, f in enumerate(filas):
        for i, q in enumerate(f):
            if q in ' .': continue
            Y, X = y + j, x + i
            if 0 <= Y < a.shape[0] and 0 <= X < a.shape[1]:
                a[Y, X, :3] = pal[q]; a[Y, X, 3] = 255
                if luz is not None and lp and q in lp: luz[Y, X] = lp[q]
def contorno(a, c=(16, 12, 14)):
    m = a[..., 3] > 0; b = np.zeros_like(m); b[1:] |= m[:-1]; b[:-1] |= m[1:]; b[:, 1:] |= m[:, :-1]; b[:, :-1] |= m[:, 1:]; pon(a, b & ~m, c)
PIEDRA, HUESO, MADERA, HIERRO = rampa((118, 108, 98)), rampa((196, 180, 146), 5, .5), rampa((96, 64, 42)), rampa((66, 64, 70))
LLAMA = {'1': (255, 238, 170), '2': (255, 184, 74), '3': (236, 104, 34), '4': (150, 48, 24)}
FUEGO = [' 3 ', ' 2 ', '323', '212', '414']
def llama(a, l, x, y, g=1): dibujo(a, FUEGO if g == 1 else ['  3  ', ' 33  ', ' 323 ', '32233', '32123', '32123', ' 212 ', ' 414 '], x, y, LLAMA, l, LLAMA)
CAL = [' 34443 ', '3444443', '4444444', '4004004', '4004004', ' 440443', '  3443 ', '  2323 ']
FEM = ['44        44', '4433333333443', '34        43']
def craneo(a, x, y): dibujo(a, CAL, x, y, {'0': (22, 14, 14), '2': HUESO[1], '3': HUESO[2], '4': HUESO[4]})
def marco(w, h, arco, g=4):
    """hueco con marco de dovelas; arco: 'medio' u 'ojival'. Devuelve capas y la mascara del interior"""
    a, l = lienzo(w, h); x, y = rejilla(w, h); cx = (w - 1) / 2; u = np.abs(x - cx)
    def forma(m):
        an = w / 2 - m; al = an if arco == 'medio' else an * 1.35; ya = m + al
        if arco == 'medio': top = (x - cx) ** 2 + (y - ya) ** 2 <= an ** 2
        else: R2 = an * 1.42; top = (u + (R2 - an)) ** 2 + (y - ya) ** 2 <= R2 ** 2
        return ((y >= ya) & (u <= an) | (y < ya) & top) & (y < h - (m > 0) * 3)
    f, d = forma(0), forma(g); ang = np.arctan2(y - h * .45, x - cx); dov = np.floor(ang * 5.2).astype(int); v = np.array([r.uniform(-.8, .8) for _ in range(60)])[dov % 60]
    k = np.clip(3 + v + (y < h * .4) * .5 - (x > cx) * .7, 0, 5).astype(int); a[f, :3] = np.array(PIEDRA)[k][f]; a[f, 3] = 255
    jun = (np.diff(dov, axis=1, prepend=dov[:, :1]) != 0) | (np.diff(dov, axis=0, prepend=dov[:1]) != 0); pon(a, f & jun, PIEDRA[0]); bor = d & ~forma(g + 1); fon = np.clip((y / h), 0, 1)[..., None]
    a[d, :3] = (np.array([10, 8, 12]) + fon * np.array([18, 13, 12]))[d]; pon(a, bor & (x < cx) | bor & (y < h * .3), (6, 5, 8))
    pon(a, f & (y >= h - 3), PIEDRA[4]); pon(a, f & (y == h - 1), PIEDRA[1]); return a, l, d
def guarda(n, a, l=None): P[n] = (a, np.zeros(a.shape[:2] + (3,)) if l is None else l)

# --- cripta
a, l, d = marco(46, 33, 'medio', 4); craneo(a, 20, 18); dibujo(a, FEM, 17, 26, {'3': HUESO[2], '4': HUESO[4]}); craneo(a, 11, 21); craneo(a, 29, 21)
pon(a, np.pad(np.ones((5, 2), bool), ((24, 4), (38, 6))), (222, 206, 170)); llama(a, l, 37, 19); guarda('nicho', a, l)
a, l, d = marco(34, 36, 'medio', 4); U = rampa((132, 74, 48), 6, .6)
for j, w in enumerate([3, 4, 3, 3, 5, 7, 8, 8, 8, 8, 7, 6, 5, 4, 5]):
    for i in range(-w, w + 1): a[17 + j, 17 + i, :3] = U[int(np.clip(3 - i / w * 2.2, 0, 5))]
a[23, 10:25, :3] = U[5]; a[25, 10:25, :3] = U[0]
for q in range(10, 25, 3): a[24, q, :3] = (240, 150, 70); l[24, q] = (230, 120, 50)
llama(a, l, 15, 9, 2); guarda('nicho_urna', a, l)
a, l = lienzo(36, 14); y0 = 13
for _ in range(16):
    x, y, L, s = int(r.integers(2, 24)), int(r.integers(5, 12)), int(r.integers(5, 11)), r.uniform(-.4, .4); q = HUESO[int(r.integers(1, 5))]
    for i in range(L): a[int(np.clip(y + i * s, 0, 13)), x + i] = (*q, 255)
craneo(a, 5, 5); craneo(a, 20, 6); contorno(a); guarda('huesos', a)
a, l = lienzo(20, 27)
for j, w in enumerate([5, 6, 5, 4, 5, 7, 8, 9, 9, 9, 9, 9, 9, 8, 8, 7, 7, 6, 6, 5, 5, 4, 5, 6]):
    for i in range(-w, w + 1): a[2 + j, 10 + i if 10 + i < 20 else 19] = (*U[int(np.clip(3.4 - i / w * 2.4, 0, 5))], 255)
for q in (8, 13): a[q, 2:19, :3] = U[0]; a[q + 1, 2:19, :3] = U[5]
for q in range(3, 18, 3): a[11, q, :3] = U[5]; a[10, q + 1 if q < 17 else q, :3] = U[1]
contorno(a); guarda('urna', a)

# --- capilla
def vidriera(rota):
    a, l, d = marco(38, 43, 'ojival', 4); w, h = 38, 43; x, y = rejilla(w, h); s = np.array([(r.uniform(3, 35), r.uniform(3, 42)) for _ in range(34)]); s = np.concatenate([s, [(18.5, 13), (18.5, 21), (18.5, 29), (13.5, 21), (23.5, 21)]])
    D = np.hypot(x[..., None] - s[:, 0], y[..., None] - s[:, 1]); o = np.argsort(D, 2); i = o[..., 0]; b = np.take_along_axis(D, o[..., :2], 2); plomo = b[..., 1] - b[..., 0] < 1.1
    col = np.array([[(40, 92, 160), (64, 142, 200), (92, 190, 222), (36, 66, 128), (142, 220, 236), (70, 96, 176)][int(q)] for q in r.integers(0, 6, len(s))], float); c = col[i]
    rom = np.abs(x - 18.5) / 7.5 + np.abs(y - 21) / 13; c[rom < 1] = (226, 248, 255); c[(rom < 1) & (x > 18.5)] = (150, 214, 240); c[(rom < .45)] = (255, 255, 255); plomo = plomo & (rom > 1.12) | (np.abs(rom - 1.06) < .07)
    c *= (1.12 - .3 * (y / h))[..., None]; c[plomo] = (18, 24, 38); hueco = np.zeros_like(d)
    if rota: hueco = np.isin(i, r.choice(34, 11, False)) & (rom > 1.12)
    m = d & ~hueco; a[m, :3] = np.clip(c, 0, 255)[m]; l[m & ~plomo] = np.clip(c * .42, 0, 255)[m & ~plomo]; guarda('vidriera_rota' if rota else 'vidriera', a, l)
vidriera(False); vidriera(True)
a, l = lienzo(60, 20); H = rampa((132, 196, 222), 6, .45); a[:3, :, :3] = (222, 240, 248); a[:3, :, 3] = 255; a[2, r.random(60) < .4, 3] = 0; q = 0
while q < 56:
    w, L = int(r.integers(2, 6)), int(r.integers(5, 19))
    for j in range(L):
        k = w * (1 - j / L); x0 = q + (w - k) / 2
        for i in range(w):
            if x0 <= q + i + .5 <= x0 + k: a[2 + j if 2 + j < 20 else 19, q + i] = (*(H[5] if i == int((w - k) / 2) else H[3 - (i > w / 2)]), 255); l[2 + j if 2 + j < 20 else 19, q + i] = (20, 44, 58)
    q += w + int(r.integers(0, 3))
guarda('carambanos', a, l)
def ruido(w, h, c):
    v = r.random((h // c + 2, w // c + 2)); y, x = np.mgrid[:h, :w] / c; i, j = y.astype(int), x.astype(int); u, t = y - i, x - j; return v[i, j] * (1 - u) * (1 - t) + v[i + 1, j] * u * (1 - t) + v[i, j + 1] * (1 - u) * t + v[i + 1, j + 1] * u * t
for n, w, h in (('nieve', 58, 20), ('nieve_chica', 30, 13)):  # manchas vistas desde arriba, con el canto de abajo en sombra
    a, l = lienzo(w, h); x, y = rejilla(w, h); z = ruido(w, h, 5); m = ((x - w / 2 + .5) / (w / 2)) ** 2 + ((y - h * .4) / (h * .6)) ** 2 + (z - .5) * 1.1 < .8; a[m, :3] = np.where((z > .56)[..., None], (232, 242, 250), (204, 222, 238))[m]; a[m, 3] = 255; pon(a, m & ~np.roll(m, -1, 0), (138, 168, 198)); guarda(n, a)

# --- claustro
def pendon(n, c, oro=(222, 178, 84)):
    a, l = lienzo(30, 43); x, y = rejilla(30, 43); C = rampa(c, 6, .62); m = (x >= 3) & (x <= 26) & (y >= 4) & (y < 40 - np.abs(np.abs(x - 14.5) - 6) * .0 - (6 - np.abs(np.abs(x - 14.5) - 11.5) * .55)); m &= ~((y > 32) & (np.abs(x - 14.5) < (y - 32) * 1.1))
    k = np.clip(2.6 + 1.5 * np.sin(x * .78 + .6) - (y / 43) * .9, 0, 5).astype(int); a[m, :3] = np.array(C)[k][m]; a[m, 3] = 255; O = rampa(oro, 5, .5)
    b = m & ~(np.roll(m, 2, 0) & np.roll(m, -2, 0) & np.roll(m, 2, 1) & np.roll(m, -2, 1)); a[b, :3] = np.array(O)[np.clip(k[b] - 1, 0, 4)]; pon(a, (y >= 1) & (y <= 3) & (x >= 1) & (x <= 28), MADERA[3]); pon(a, (y == 1) & (x >= 1) & (x <= 28), MADERA[5]); 
    for q in (0, 28): a[0:5, q:q + 2] = (*O[3], 255)
    bal = ['      4      ', '     444     ', '4444444444444', ' 4    4    4 ', '4 4   4   4 4', '4 4   4   4 4', '34443 4 34443', ' 333  4  333 ', '      4      ', '    34443    '] if c[2] > c[0] else ['  4   4   4  ', '  44 444 44  ', '  444444444  ', '  434444434  ', '  444444444  ', '  333333333  ', '     444     ', '      4      ', '     444     ', '    44444    ']
    dibujo(a, bal, 8, 14, {'3': O[2], '4': O[4]}); contorno(a); guarda(n, a)
pendon('pendon', (98, 58, 140)); pendon('pendon_rojo', (142, 34, 44)); pendon('pendon_azul', (50, 92, 138))
a, l = lienzo(60, 43); a[1:, :, :3] = MADERA[1]; a[1:, :, 3] = 255; a[4:41, 4:56, :3] = (20, 14, 16); a[1:4, :, :3] = MADERA[4]; a[1, :, :3] = MADERA[5]; a[:, :4, :3] = MADERA[3]; a[:, 56:, :3] = MADERA[2]; a[0] = 0; a[1:, 0, :3] = MADERA[5]
for b in (15, 27, 40):
    a[b:b + 2, 4:56, :3] = MADERA[4]; a[b + 1, 4:56, :3] = MADERA[1]; q = 5
    while q < 53:
        if r.random() < .12: q += int(r.integers(2, 6)); continue
        w, h = int(r.integers(2, 5)), int(r.integers(6, 10)); c = rampa([(112, 50, 52), (62, 78, 104), (92, 70, 118), (74, 92, 66), (138, 108, 64), (70, 56, 50)][int(r.integers(0, 6))], 5, .5); w = min(w, 55 - q)
        for i in range(w): a[b - h:b, q + i, :3] = c[3 if i == 0 else 2 if i < w - 1 else 1]
        a[b - h, q:q + w, :3] = c[4]; a[b - h + 2, q:q + w, :3] = (206, 168, 92) if r.random() < .5 else c[4]; q += w
craneo(a, 40, 7); a[7:15, 24:29, :3] = (20, 14, 16); a[10:15, 25:28, :3] = (226, 212, 176); llama(a, l, 25, 5); contorno(a); guarda('estante', a, l)
a, l = lienzo(26, 15); y = 14
for i, (w, c) in enumerate([(22, (112, 50, 52)), (19, (62, 78, 104)), (20, (138, 108, 64)), (15, (92, 70, 118))]):
    x = 2 + int(r.integers(0, 4)); C = rampa(c, 5, .5); a[y - 3:y, x:x + w] = (*C[2], 255); a[y - 3, x:x + w, :3] = C[4]; a[y - 2, x + 2:x + w, :3] = (214, 200, 166); a[y - 1, x:x + w, :3] = C[1]; y -= 3
contorno(a); guarda('libros', a)
a, l = lienzo(9, 40)
for j in range(0, 34, 5): dibujo(a, [' 44 ', '4  3', '4  3', '3  2', ' 22 '] if (j // 5) % 2 == 0 else [' 4 ', ' 4 ', ' 3 ', ' 3 ', ' 2 '], 2, j, {q: HIERRO[int(q) + 1] for q in '234'})
dibujo(a, ['  444  ', ' 4   3 ', '4     3', '4     2', ' 3   2 ', '  322  '], 1, 34, {q: HIERRO[int(q) + 1] for q in '234'}); guarda('cadena', a)

# --- comunes
a, l = lienzo(16, 28); dibujo(a, ['34444443', ' 344443 ', '  3443  ', '   33   ', '   32   ', '   32   ', '   32   ', '   32   ', '    2   '], 4, 15, {q: HIERRO[int(q) + 1] for q in '234'}); llama(a, l, 5, 7, 2); dibujo(a, ['  3  ', ' 33  ', ' 32  ', '3223 '], 5, 3, LLAMA, l, LLAMA); guarda('antorcha', a, l)
a, l = lienzo(26, 21); a[18:20, 2:24] = (196, 180, 146, 255); a[19, 4:22, :3] = (150, 132, 104)
for x, h in ((3, 7), (8, 11), (13, 5), (17, 9), (21, 4)): a[19 - h:19, x:x + 3] = (*HUESO[4], 255); a[19 - h:19, x + 2, :3] = HUESO[2]; a[19 - h, x:x + 3, :3] = (255, 226, 160); l[19 - h:21 - h, x:x + 3] = (150, 96, 40); llama(a, l, x, 14 - h)
guarda('velas', a, l)
a, l = lienzo(34, 13); x, y = rejilla(34, 13)
for cx, cy, w, h in ((8, 9, 6, 5), (19, 10, 5, 3.4), (27, 9, 4.6, 4), (14, 11, 3, 2), (31, 11, 2.4, 1.6)):
    m = np.abs((x - cx) / w) ** 2.6 + np.abs((y - cy) / h) ** 2.6 < 1; k = np.clip(3 - (x - cx) / w * 1.2 - (y - cy) / h * 1.8, 0, 5).astype(int); a[m, :3] = np.array(PIEDRA)[k][m]; a[m, 3] = 255
contorno(a); guarda('cascote', a)
a, l = lienzo(28, 24); x, y = rejilla(28, 24)
for t in np.linspace(.04, 1.53, 6):
    for q in np.arange(0, 32, .4):
        X, Y = int(q * np.cos(t)), int(q * np.sin(t)); 
        if X < 28 and Y < 24: a[Y, X] = (196, 200, 208, 255)
for R0 in (7, 12, 18, 24):
    for t in np.linspace(.04, 1.53, 90):
        q = R0 * (1 - .13 * np.abs(np.sin(t * 5 / 1.49 * np.pi * .5 * 2))); X, Y = int(q * np.cos(t)), int(q * np.sin(t))
        if X < 28 and Y < 24: a[Y, X] = (150, 154, 164, 255)
guarda('tela', a)
def alfombra(n, c, c2):
    W, L = 76, 64; a, l = lienzo(W, L); x, y = rejilla(W, L); C, D, O = rampa(c, 6, .5), rampa(c2, 5, .45), rampa((206, 164, 82), 5, .5); u = np.abs(x - 37.5); ru = r.random((L, W)); k = np.clip(2.5 + (ru - .5) * 1.5 + ((y % 2) - .5) * .5, 0, 5).astype(int)
    a[..., :3] = np.array(C)[k]; a[..., 3] = 255; bor = (u > 28) & (u < 35); a[bor, :3] = np.array(D)[np.clip(k - 1, 0, 4)][bor]; 
    for q in (27.5, 35.5): pon(a, np.abs(u - q) < .6, O[3])
    zig = bor & (np.abs((y % 8) - 3.5) + np.abs(u - 31.5) < 3.4); a[zig, :3] = O[3]; a[bor & (np.abs((y % 8) - 3.5) + np.abs(u - 31.5) < 1.6), :3] = C[1]
    rom = u / 20 + np.abs((y % 32) - 15.5) / 15; a[np.abs(rom - 1) < .06, :3] = O[2]; m = rom < .62; a[m, :3] = np.array(D)[np.clip(k - 1, 0, 4)][m]; a[np.abs(rom - .62) < .05, :3] = O[3]; a[rom < .2, :3] = O[4]
    des = ruido(W, L, 9) * (1 - np.abs(y / L - .5) * .5); a[des > .62, :3] = a[des > .62, :3] * .72 + np.array([22, 18, 16]); a[..., :3] *= .82; g = ru > .97; a[g, :3] *= .6; guarda(n, a); 
    f, _ = lienzo(W, 7); f[:3] = a[:3]; f[:3, :, :3] = O[2]; f[3:, ::2, :3] = O[3]; f[3:, ::2, 3] = 255; f[6, ::4] = 0; guarda(n + '_fleco', f)
alfombra('alfombra', (112, 34, 32), (58, 24, 30)); alfombra('alfombra_azul', (44, 78, 122), (26, 40, 74)); alfombra('alfombra_morada', (86, 50, 124), (44, 28, 74))
a, l = lienzo(108, 108); x, y = rejilla(108, 108); q = np.hypot(x - 53.5, y - 53.5); t = np.arctan2(y - 53.5, x - 53.5); m = np.zeros((108, 108), bool)
for R0 in (52, 47, 34, 18): m |= np.abs(q - R0) < .75
for k in range(4): 
    u, v = (x - 53.5) * np.cos(k * np.pi / 4) + (y - 53.5) * np.sin(k * np.pi / 4), -(x - 53.5) * np.sin(k * np.pi / 4) + (y - 53.5) * np.cos(k * np.pi / 4); m |= (np.abs(v) < .7) & (np.abs(u) < 34) & (np.abs(u) > 18)
s = np.abs(np.mod(t * 24 / (2 * np.pi), 1) - .5); m |= (q > 37) & (q < 45) & (s < .13) & (np.floor(q * .7 + np.floor(t * 24 / (2 * np.pi)) * 2.3) % 3 > 0); m |= (np.abs(np.abs(x - 53.5) + np.abs(y - 53.5) - 14) < .8)
pon(a, m, (40, 32, 38)); luzm = np.roll(m, 1, 0) & ~m; pon(a, luzm, (150, 138, 134)); l[m] = (120, 120, 120); guarda('sello', a, l)

# --- atlas por estanterias
orden = sorted(P, key=lambda n: -P[n][0].shape[0]); W = 512; X = Y = 0; fila = 0; pos = {}
for n in orden:
    h, w = P[n][0].shape[:2]
    if X + w + 2 > W: X = 0; Y += fila + 2; fila = 0
    pos[n] = (X, Y, w, h); X += w + 2; fila = max(fila, h)
H = 1 << int(np.ceil(np.log2(Y + fila))); A = np.zeros((H, W, 4), np.uint8); B = np.zeros((H, W, 3), np.uint8)
for n, (x, y, w, h) in pos.items(): A[y:y + h, x:x + w] = np.clip(P[n][0], 0, 255); B[y:y + h, x:x + w] = np.clip(P[n][1], 0, 255)
Image.fromarray(A).save(f'{R}/assets/world/interior.png', optimize=True); Image.fromarray(B).save(f'{R}/assets/world/interior_luz.png', optimize=True)
open(f'{R}/src/data/interiorAtlas.ts', 'w').write('// Generado por tools/mundo/interiores.py: no editar a mano\n/** x, y, ancho y alto en pixeles del atlas */\nexport const ATLAS_INTERIOR = { w: %d, h: %d, px: %s };\nexport const PIEZAS_INTERIOR = {\n%s} as const satisfies Record<string, readonly [number, number, number, number]>;\nexport type PiezaInterior = keyof typeof PIEZAS_INTERIOR;\n' % (W, H, PX, ''.join(f'  {n}: [{", ".join(map(str, pos[n]))}],\n' for n in sorted(pos))))
os.makedirs(f'{R}/.pruebas', exist_ok=True); f = Image.new('RGBA', (W, H), (70, 74, 84, 255)); f.alpha_composite(Image.fromarray(A)); f = f.convert('RGB'); s = Image.new('RGB', (W * 2, H)); s.paste(f, (0, 0)); s.paste(Image.fromarray(B), (W, 0)); s.resize((W * 4 // 1, H * 2), 0).crop((0, 0, W * 4, H * 2)).save(f'{R}/.pruebas/interior_atlas.png'); print(W, H, len(P), 'piezas')
