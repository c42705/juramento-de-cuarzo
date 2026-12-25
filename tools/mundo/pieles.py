"""Tres estilos de pixel art para el mundo -> assets/world/pieles/{a,b,c}/   uso: python3 -I tools/mundo/pieles.py [a] [b] [c]
 a: lo pintado de ahora, reducido al pixel de Sela (1,74 cm) y a pocos colores
 b: redibujado a mano alzada por codigo, 16 bits: pixel de 3,5 cm, contorno y biseles, arboles de una pieza
 c: bloques grandes: pixel de 5,2 cm, cuatro tonos planos, casi sin grano"""
import json, math, os, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../..'); W = R + '/assets/world'; OUT = W + '/pieles'
PX = dict(a=.0174, b=.0348, c=.0522)
METROS = dict(adoquin=4.17, tierra=3.85, hierba=4.17, losa=5., hojarasca=4.17, teja=1.82, muro=2.2, madera=1.25, yeso=3.3, sima=5., corteza=1.)
MEDIA = dict(adoquin=(126, 117, 104), tierra=(112, 92, 70), hierba=(92, 108, 54), losa=(104, 98, 98), hojarasca=(92, 78, 46), teja=(132, 74, 52), muro=(134, 122, 104), madera=(98, 70, 48), yeso=(168, 152, 126), corteza=(84, 66, 52))
BAYER = np.array([[0, 8, 2, 10], [12, 4, 14, 6], [3, 11, 1, 9], [15, 7, 13, 5]]) / 16 - .47

# ---------------------------------------------------------------- utiles
def gama(m, n, k=.55, frio=1.):
    """n tonos de sombra a luz: la sombra vira a azul y la luz a amarillo"""
    m = np.array(m, float); o = []
    for t in np.linspace(-1, 1, n): o.append(m * (1 + t * k) + (np.array([-8, -5, 12]) * -t * frio if t < 0 else np.array([16, 9, -10]) * t))
    return np.clip(o, 0, 255)
def tonos(f, g, d=0.):
    """campo 0..1 -> color de la gama, con trama ordenada d"""
    n = len(g); h, w = f.shape; b = np.tile(BAYER, (h // 4 + 1, w // 4 + 1))[:h, :w] * d
    return g[np.clip(np.floor(f * n + b), 0, n - 1).astype(int)]
def ruido(N, c, r):
    v = r.random((c, c)); x = np.arange(N) * c / N; i = x.astype(int); u = x - i; u = u * u * (3 - 2 * u); j = (i + 1) % c
    a = v[i][:, i] * (1 - u) + v[i][:, j] * u; b = v[j][:, i] * (1 - u) + v[j][:, j] * u; return a * (1 - u[:, None]) + b * u[:, None]
def guarda(a, e, n):
    a = np.clip(a, 0, 255).astype(np.uint8); Image.fromarray(a).save(f'{OUT}/{e}/{n}.png', optimize=True); return a.shape[1]
def bisel(f, junta, luz=.2, som=.2):
    dentro = ~junta; f = f + luz * (dentro & (np.roll(junta, 1, 0) | np.roll(junta, -1, 1))); return f - som * (dentro & (np.roll(junta, -1, 0) | np.roll(junta, 1, 1)))
def limita(rgba, n):
    """pocos colores, alfa de si o no"""
    a = rgba[..., 3] > 110 if rgba.shape[2] == 4 else np.ones(rgba.shape[:2], bool); p = rgba[..., :3][a].astype(np.uint8).reshape(1, -1, 3)
    q = np.asarray(Image.fromarray(p).quantize(n, method=Image.MEDIANCUT, dither=0).convert('RGB')).reshape(-1, 3); o = np.zeros(a.shape + (4,), np.uint8); o[a, :3] = q; o[a, 3] = 255; o[~a, :3] = p.mean((0, 1)); return o if rgba.shape[2] == 4 else o[..., :3]
def lee(n): return np.asarray(Image.open(f'{W}/{n}.webp'))
def media_de(n, caja=(0, 0, 1, 1)):
    a = lee(n); h, w = a.shape[:2]; a = a[int(caja[1] * h):int(caja[3] * h), int(caja[0] * w):int(caja[2] * w)].reshape(-1, a.shape[2]).astype(float); return a[a[:, 3] > 128, :3].mean(0) if a.shape[1] == 4 else a[:, :3].mean(0)
def encoge(a, w, h):
    if a.shape[2] == 4:  # el color de lo vacio no debe ensuciar el borde
        k = a[..., 3:].astype(float) / 255; q = np.dstack([a[..., :3] * k, k * 255]).astype(np.float32); c = [np.asarray(Image.fromarray(q[..., i]).resize((w, h), Image.BOX)) for i in range(4)]
        s = np.maximum(c[3], 1)[..., None] / 255; return np.dstack([np.dstack(c[:3]) / s, c[3]]).clip(0, 255)
    return np.asarray(Image.fromarray(a).resize((w, h), Image.BOX)).astype(float)

# ---------------------------------------------------------------- A: lo de ahora, reducido
def piel_a():
    e, px = 'a', PX['a']; tam = {}
    for n, m in METROS.items():
        a = np.asarray(Image.open(f'{W}/../textures/{"tex_sima" if n == "sima" else "tex_pine_bark"}.png').convert('RGB')) if n in ('sima', 'corteza') else lee(n)[..., :3]
        N = round(m / px); q = encoge(a, N, N); q = (q - q.mean((0, 1))) * 1.12 + q.mean((0, 1)); tam[n] = guarda(limita(q.clip(0, 255), 14), e, n)
        if os.path.exists(f'{W}/{n}_n.webp'): guarda(encoge(lee(n + '_n')[..., :3], N, N), e, n + '_n')
    for n, N in dict(roca=230, piedra=150, barril=170, caja=170, farol=170, helecho=256).items():
        guarda(limita(encoge(lee(n), N, N), 18), e, n)
        if os.path.exists(f'{W}/{n}_n.webp'): guarda(encoge(lee(n + '_n')[..., :3], N, N), e, n + '_n')
    for n, w, h in (('pino', 112, 112), ('hoja', 112, 112), ('mata', 192, 96)): guarda(limita(encoge(lee(n), w, h), 12), e, n)
    return e, tam, None

# ---------------------------------------------------------------- B y C: dibujado
def piedras(N, c, r, junta, apl=1.):
    """adoquines: celdas irregulares que se repiten"""
    p = np.array([((i + .5 * (j % 2) + r.uniform(-.24, .24)) / c * N, (j + .5 + r.uniform(-.22, .22)) / c * N) for j in range(c) for i in range(c)]); q = np.concatenate([p + (dx * N, dy * N) for dx in (-1, 0, 1) for dy in (-1, 0, 1)])
    y, x = np.mgrid[:N, :N] + .5; d = np.sqrt((x[..., None] - q[:, 0]) ** 2 + ((y[..., None] - q[:, 1]) * apl) ** 2); o = np.argsort(d, 2)[..., :2]; a, b = np.take_along_axis(d, o, 2).transpose(2, 0, 1); return o[..., 0] % len(p), b - a < junta
def sillares(N, filas, r, wmin, wmax, romo=.5):
    """hiladas de bloques con las juntas alternas"""
    h = np.full(filas, N // filas); h[:N - h.sum()] += 1; r.shuffle(h); idm = np.zeros((N, N), int); j = np.zeros((N, N), bool); y = 0; k = 0
    for f in range(filas):
        x0 = int(r.integers(0, N)); x = 0
        while x < N:
            w = int(r.integers(wmin, wmax + 1)); w = N - x if N - x - w < wmin else w; c = (x0 + np.arange(x, x + w)) % N; idm[y:y + h[f], c] = k; j[y:y + h[f], c[-1]] = True
            for cx in (c[0], c[-2]):  # esquinas romas
                for cy in (y, y + h[f] - 2):
                    if r.random() < romo: j[cy, cx] = True
            x += w; k += 1
        j[y + h[f] - 1] = True; y += h[f]
    return idm, j
def estampa(a, dibujo, cx, cy, col, env=False):
    h, w = a.shape[:2]
    for y, fila in enumerate(dibujo):
        for x, q in enumerate(fila):
            if q == ' ': continue
            X, Y = cx + x - len(fila) // 2, cy + y - len(dibujo)
            if env: X %= w; Y %= h
            elif not (0 <= X < w and 0 <= Y < h): continue
            a[Y, X, :3] = col[int(q)]
            if a.shape[2] == 4: a[Y, X, 3] = 255

def suelos(e, px):
    r = np.random.default_rng(5); C = e == 'c'; T = 4 if C else 7; d = 0. if C else .55; tam = {}; con = .4 if C else .5
    N = 64 if C else 96
    def sal(n, a): tam[n] = guarda(a, e, n)
    # adoquin
    i, j = piedras(N, 9 if C else 11, r, .95 if C else 1.05, 1.12); t = r.uniform(.42, .72, i.max() + 1)[i]; f = bisel(t + (0 if C else (ruido(N, 32, r) - .5) * .16), j, .2, .17); f[j] = .06; a = tonos(f, gama(MEDIA['adoquin'], T, con), d)
    if not C:  # musgo en alguna junta
        m = j & (ruido(N, 6, r) > .66); a[m] = gama((78, 88, 44), 4, .4)[r.integers(0, 3, m.sum())]
    sal('adoquin', a)
    # losa: piezas grandes
    M = 96 if C else 144; i, j = sillares(M, 8 if C else 9, r, 12 if C else 17, 20 if C else 31); t = r.uniform(.44, .68, i.max() + 1)[i]; f = bisel(t + (0 if C else (ruido(M, 24, r) - .5) * .18), j, .19, .16); f[j] = .05
    if not C:
        for _ in range(15):  # grietas
            x, y = r.integers(0, M, 2)
            for _ in range(int(r.integers(5, 13))): f[y % M, x % M] = .12; x += r.integers(-1, 2); y += 1
    sal('losa', tonos(f, gama(MEDIA['losa'], T, con), d))
    # muro
    K = 42 if C else 64; i, j = sillares(K, 7 if C else 8, r, 6 if C else 8, 11 if C else 16); t = r.uniform(.4, .74, i.max() + 1)[i]; f = bisel(t + (0 if C else (ruido(K, 24, r) - .5) * .16), j, .22, .2); f[j] = .04; sal('muro', tonos(f, gama(MEDIA['muro'], T, con), d))
    # tierra
    f = .5 + (ruido(N, 6, r) - .5) * (.55 if C else .42) + (0 if C else (ruido(N, 24, r) - .5) * .26); a = tonos(f, gama(MEDIA['tierra'], T, .3 if C else .34), d); g = gama(MEDIA['tierra'], 5, .5)
    for _ in range(26 if C else 90): estampa(a, [[' 3', '31'], ['34 ', '231', ' 1 '], ['4', '1']][r.integers(0, 3)] if not C else ['33', '11'], *r.integers(0, N, 2), g, True)
    sal('tierra', a)
    # hierba
    f = .5 + (ruido(N, 6, r) - .5) * (.42 if C else .4); a = tonos(f, gama(MEDIA['hierba'], 5 if not C else 3, .26), d * 1.2); g = gama(MEDIA['hierba'], 6, .55); br = [['3   4', ' 3 4 ', ' 232 ', '  1  '], ['4 3', '323', ' 1 '], [' 4 ', '3 3', '121'], ['5  ', ' 4 ', ' 2 ']] if not C else [['4 4', '323'], ['4 ', '33']]
    for y in np.sort(r.integers(0, N, 70 if C else 380)): estampa(a, br[r.integers(0, len(br))], int(r.integers(0, N)), int(y), g, True)
    if not C:
        for _ in range(9): estampa(a, [' 1 ', '101', ' 1 '], *r.integers(0, N, 2), np.array([(214, 172, 74), (212, 206, 182)]), True)
    sal('hierba', a)
    # hojarasca
    a = tonos(.4 + (ruido(N, 6, r) - .5) * .5, gama(MEDIA['hojarasca'], 4, .3), d); gs = [gama(c, 4, .4) for c in ((122, 74, 34), (134, 100, 42), (98, 58, 36), (90, 86, 42))]
    for _ in range(110 if C else 330): estampa(a, [[' 33', '231', '1  '], ['33 ', '132', '  1'], ['32', '21']][r.integers(0, 3)], *r.integers(0, N, 2), gs[r.integers(0, 4)], True)
    sal('hojarasca', a)
    # teja arabe: canales
    p = 5 if C else 7; K = p * 7; x = np.arange(K) % p; perfil = np.interp(x, np.arange(p), [.02, .45, .85, .7, .35] if C else [.03, .36, .62, .88, .74, .52, .26]); lar = 8 if C else 12; f = np.tile(perfil, (K // lar * lar or lar, 1)); H = f.shape[0]; col = np.arange(K) // p; tv = r.uniform(-.14, .14, (H // lar, 7))
    y = np.arange(H); f = f + tv[y // lar][:, col]; f[y % lar == 0] -= .4; f[y % lar == 1] += .1; f = np.resize(f, (H, K)); f = np.vstack([f] * (K // H + 1))[:K // lar * lar]; a = tonos(f, gama(MEDIA['teja'], T, .5), d * .6); tam['teja'] = guarda(np.asarray(Image.fromarray(a.astype(np.uint8)).crop((0, 0, K, H)).resize((K, K), 0)), e, 'teja')
    # madera: tablas a lo largo de v
    p = 6 if C else 8; K = p * 6; f = np.repeat(r.uniform(.42, .66, 6), p)[None].repeat(K, 0)
    if not C:
        for _ in range(110): q, w, l = r.integers(0, K), r.integers(0, K), int(r.integers(5, 20)); f[(np.arange(l) + w) % K, q] += r.choice([-.16, .13])
        for _ in range(4): q, w = int(r.integers(0, 6)) * p + p // 2, int(r.integers(0, K)); f[w % K, q - 1:q + 2] = .2; f[(w + 1) % K, q - 1:q + 2] = (.2, .05, .2); f[(w + 2) % K, q - 1:q + 2] = .24
    f[:, np.arange(K) % p == 0] = .04; f[:, np.arange(K) % p == 1] += .16
    for q in range(6): f[int(r.integers(0, K)), q * p:q * p + p] = .06
    sal('madera', tonos(f, gama(MEDIA['madera'], T, .5), d * .5))
    # yeso
    f = .56 + (ruido(N, 4, r) - .5) * (.35 if C else .3) + (0 if C else (ruido(N, 20, r) - .5) * .16)
    for _ in range(0 if C else 7):
        x, y = r.integers(0, N, 2)
        for _ in range(int(r.integers(6, 15))): f[y % N, x % N] = .1; f[y % N, (x + 1) % N] = .82; x += r.integers(-1, 2); y += 1
    sal('yeso', tonos(f, gama(MEDIA['yeso'], T, .2), d))
    # sima: losas negras con vetas de cuarzo
    i, j = piedras(M, 9 if C else 11, r, 1.05 if C else 1.); t = r.uniform(.3, .75, i.max() + 1)[i]; f = bisel(t, j, .2, .2); a = tonos(f, gama((22, 40, 62), T, .5, .3), d); v = ruido(M, 8, r); a[j] = (8, 22, 38); k = j & (v > .5); a[k] = (44, 150, 190); a[j & (v > .68)] = (150, 236, 255); sal('sima', a)
    # corteza
    K = 20 if C else 30; f = np.repeat(r.uniform(.3, .75, K)[None], K, 0)
    for q in range(0, K, 3 if not C else 4): f[:, q] = .06; f[r.integers(0, K, 3), q] = .5
    sal('corteza', tonos(f, gama(MEDIA['corteza'], 5, .5), 0)); return tam

HOJAS = dict(b=[[' 11 ', '1111', ' 11 '], ['11  ', '1111', '  11'], ['  11', '1111', '11  '], [' 1 ', '111', '1 1']], c=[['11', '11'], ['11 ', '111'], [' 11', '111']])
def follaje(a, e, bolas, m, r, densidad=1.):
    """cada bola de hojas: silueta oscura y encima manchas cada vez mas claras hacia el sol (arriba a la derecha)"""
    g = gama(m, 6 if e == 'b' else 4, .54); n = len(g); H = HOJAS[e]
    y0 = min(b[1] - b[2] for b in bolas); y1 = max(b[1] + b[2] for b in bolas)
    todas = [(x, y + q * .1, q * .84, 0, 0, 1) for x, y, q in bolas]  # masa oscura de fondo y, encima, racimos de atras (arriba) a delante
    ram = [(x + math.cos(w) * q * d, y + math.sin(w) * q * d, q * r.uniform(.34, .5), math.cos(w) * d, math.sin(w) * d, 0) for x, y, q in bolas for w, d in [(r.uniform(0, 6.283), math.sqrt(r.random()) * .86) for _ in range(9 if e == 'b' else 6)]]
    for x, y, q, gx, gy, fondo in todas + sorted(ram, key=lambda b: b[1] + b[2] * .4 + r.normal(0, 3)):
        for t in range(1 + (e == 'c') if fondo else n):
            k = t / (n - 1); cuantas = int(q * q * (1.5 if fondo else .7 if t == 0 else 1.15 - .6 * k) * densidad) + 2
            for _ in range(cuantas):
                w, s = r.uniform(0, 6.283), math.sqrt(r.random()) * 1.03; nx, ny = math.cos(w) * s, math.sin(w) * s; X, Y = x + nx * q, y + ny * q
                if t == 0 and not fondo and ny < .25: continue  # la sombra solo por debajo de cada racimo
                luz = .34 * nx - .5 * ny + .34 * gx - .42 * gy + .3 * (1 - 2 * (Y - y0) / (y1 - y0)) + r.normal(0, .1)
                if t and luz < -.62 + k * 1.3: continue
                estampa(a, H[r.integers(0, len(H))], round(X), round(Y) + 1, [g[t]] * 2)
def contorno(a, col):
    s = a[..., 3] > 0; v = np.zeros_like(s); v[1:] |= s[:-1]; v[:-1] |= s[1:]; v[:, 1:] |= s[:, :-1]; v[:, :-1] |= s[:, 1:]; b = v & ~s; a[b, :3] = col; a[b, 3] = 255; return a
def tronco(a, x, y0, y1, r0, r1, r, n=5):
    g = gama(MEDIA['corteza'], n, .55)
    for y in range(int(y0), int(y1)):
        u = (y - y0) / (y1 - y0); q = r1 + (r0 - r1) * u + (r0 * .9 * max(0, (u - .86) / .14) ** 2); c = x + math.sin(u * 3) * r0 * .25
        for X in range(round(c - q), round(c + q) + 1):
            k = (X - c) / max(q, .6); f = .5 + .34 * k - (.28 if (X * 7 + y // 5 * 3) % 5 == 0 else 0) - .35 * (1 - min(1, u * 3)); a[y, X, :3] = g[int(np.clip(f * n, 0, n - 1))]; a[y, X, 3] = 255
def arboles(e, px):
    r = np.random.default_rng(12); P = lambda m: m / px; tam = {}; hoja, pino = np.clip(media_de('hoja') * 1.02, 0, 255), np.clip(media_de('pino') * 1.05, 0, 255)
    def lienzo(w, h): return np.zeros((math.ceil(P(h)), math.ceil(P(w)) // 2 * 2 + 1, 4))
    def sal(n, a, osc): a = contorno(a, osc); guarda(a, e, n); tam[n] = [round(a.shape[1] * px, 3), round(a.shape[0] * px, 3)]
    for v, bol in enumerate(([(0, 4.35, 1.3), (-1.25, 3.75, 1.), (1.25, 3.7, 1.), (-.55, 3.15, .95), (.65, 3.05, .95), (.1, 3.75, 1.05)], [(.3, 4.3, 1.25), (-1.05, 3.65, 1.1), (1.35, 3.4, .9), (-.35, 2.95, .9), (.75, 2.95, .85), (.1, 3.6, 1.1)])):
        a = lienzo(4.9, 5.95); h, w = a.shape[:2]; c = w // 2; tronco(a, c, h - P(3.4), h - 1, P(.26), P(.13), r)
        for s in (-1, 1):
            for i in range(int(P(1.1))): u = i / P(1.1); y, x = int(h - P(1.9) - u * P(.9)), int(c + s * u * P(.85)); a[y:y + max(2, int(P(.1))), x:x + max(2, int(P(.1)))] = (*gama(MEDIA['corteza'], 5, .5)[1 + (s > 0)], 255)
        follaje(a, e, [(c + P(x), h - P(y), P(q)) for x, y, q in bol], hoja, r); sal(f'arbol{v}', a, gama(hoja, 5, .8)[0])
    for v, bol in enumerate(([(0, .72, .62), (-.6, .5, .48), (.62, .5, .48), (.05, .45, .45)], [(-.15, .78, .68), (.55, .5, .5), (-.6, .42, .4)])):
        a = lienzo(2.5, 1.55); h, w = a.shape[:2]; follaje(a, e, [(w // 2 + P(x), h - P(y), P(q)) for x, y, q in bol], hoja, r, 1.2)
        if v: s = np.argwhere(a[..., 3] > 0); s = s[r.integers(0, len(s), 9 if e == 'b' else 5)]; a[s[:, 0], s[:, 1], :3] = (196, 74, 58)
        sal(f'arbusto{v}', a, gama(hoja, 5, .8)[0])
    for v in range(3):  # pino: faldones de ramas caidas, el de arriba tapa al de abajo
        a = lienzo(3.9, 5.95); h, w = a.shape[:2]; c = w // 2; tronco(a, c, h - P(1.6), h - 1, P(.2), P(.14), r); g = gama(pino, 6 if e == 'b' else 4, .62); n = len(g); pisos = 7 if e == 'b' else 6
        for i in range(pisos):
            u = i / (pisos - 1); base = h - P(.75 + u * 4.25); an = P((1.78 - .1 * v) * (1 - u) ** .82 + .24); al = P(1.35 - .55 * u); ladeo = r.uniform(-.06, .06) * an
            for t in range(n):
                k = t / (n - 1)
                for _ in range(int(an * (3.4 if t == 0 else 2.4 - 1.2 * k))):
                    s = r.uniform(-1, 1); lx, ly = s * an * (1 - .12 * k) + ladeo, al * (1 - .30 * s * s)  # punta de la rama
                    if t and .55 * s + r.normal(0, .3) < -.75 + k * 1.15: continue
                    d0, d1 = (0, 1.) if t == 0 else (r.uniform(.05, .6), 0); d1 = d1 or min(1, d0 + r.uniform(.14, .34))
                    for q in np.arange(d0, d1, .7 / max(an, al)):
                        X, Y = round(c + lx * q), round(base - al + ly * (q ** 1.35) + (1 if abs(s) > .8 else 0))
                        if 0 <= X < w and 0 <= Y < h: a[Y, X] = (*g[t], 255); a[min(h - 1, Y + 1), X] = (*g[max(0, t - 1)], 255) if t == 0 or a[min(h - 1, Y + 1), X, 3] == 0 else a[min(h - 1, Y + 1), X]
        sal(f'pino{v}', a, gama(pino, 5, .8)[0])
    # matas: 4x2 celdas; 5 = seca, 6 y 7 con flor
    s = 16 if e == 'c' else 24; a = np.zeros((s * 2, s * 4, 4)); verde = media_de('mata', (0, 0, .25, .5)); seca = media_de('mata', (.25, .5, .5, 1))
    for c in range(8):
        g = gama((seca if c == 5 else verde) * .86, 5, .5); X0, Y0 = c % 4 * s, c // 4 * s; m = 7 if e == 'c' else 12
        for i in range(m):
            x = s / 2 + r.normal(0, s * .13); inc = (x - s / 2) / s * 1.7 + r.normal(0, .12); al = s * r.uniform(.28, .68) * (1 - abs(inc) * .35); t = min(4, 1 + i * 4 // m)
            for q in range(int(al)):
                u = q / al; X, Y = int(x + inc * u * u * s * .75), s - 1 - q
                if 0 <= X < s: a[Y0 + Y, X0 + X] = (*(g[min(4, t + (u > .72))] if u > .25 else g[max(0, t - 1)]), 255)
            if c > 5 and i % 5 == 4: estampa(a[Y0:Y0 + s, X0:X0 + s], [' 1 ', '101', ' 1 '] if e == 'b' else ['1'], int(np.clip(x + inc * s * .75, 2, s - 3)), int(max(4, s - al)), [(236, 196, 92), (226, 222, 236) if c == 6 else (206, 96, 84)])
    guarda(a, e, 'mata'); return tam
def dibujada(e):
    px = PX[e]; tam = suelos(e, px); spr = arboles(e, px); C = e == 'c'
    for n, N in dict(roca=(112, 72), piedra=(72, 44), barril=(88, 56), caja=(88, 56), farol=(96, 64), helecho=(128, 88)).items():
        q = encoge(lee(n), N[C], N[C]); m = q[..., :3].mean((0, 1)); gr = q[..., :3].mean(2, keepdims=True); q[..., :3] = (gr + (q[..., :3] - gr) * .8 - m.mean()) * (1.3 if C else 1.2) + m.mean(); q[..., :3] = q[..., :3].clip(0, 255); guarda(limita(q, 5 if C else 10), e, n)
    return e, tam, spr

if __name__ == '__main__':
    q = [x for x in 'abc' if x in sys.argv[1:]] or list('abc'); [os.makedirs(f'{OUT}/{e}', exist_ok=True) for e in q]
    f = f'{OUT}/pieles.json'; ind = json.load(open(f)) if os.path.exists(f) else {}
    with ProcessPoolExecutor(3) as ex:
        for e, tam, spr in [z.result() for z in [ex.submit(piel_a) if e == 'a' else ex.submit(dibujada, e) for e in q]]: ind[e] = dict(px=PX[e], tam=tam, sprites=spr)
    json.dump(ind, open(f, 'w')); print({e: (len(v['tam']), len(v['sprites'] or {})) for e, v in ind.items()})
