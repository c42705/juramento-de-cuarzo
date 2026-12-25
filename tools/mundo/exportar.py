"""Mundo de Juramento de Cuarzo: texturas pintadas, hojas recortadas y modelos -> assets/world/
uso: python3 -I tools/mundo/exportar.py <carpeta Poly Haven> <modelos de vigilia-playtest>
Fuentes CC0 de Poly Haven, con filtro de pintura y color igualado al arte del juego; ramas, hojas y matas dibujadas aqui."""
import json, math, os, random, sys
import numpy as np
from concurrent.futures import ProcessPoolExecutor
from PIL import Image, ImageDraw, ImageFilter
PH, VI = sys.argv[1], sys.argv[2]
OUT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '../../assets/world'); TEX = os.path.join(OUT, '../textures')

def caja(a, r):  # media de caja con bordes que se repiten
    for ax in (0, 1):
        p = [(0, 0)] * a.ndim; p[ax] = (r + 1, r); c = np.cumsum(np.pad(a, p, mode='wrap'), axis=ax, dtype=np.float64)
        n = a.shape[ax]; k = 2 * r + 1
        a = (np.take(c, range(k, n + k), ax) - np.take(c, range(0, n), ax)) / k
    return a
def pintar(a, r=3):  # Kuwahara: manchas planas con borde nitido, como un pincel
    l = a.mean(2); m = caja(a, r // 2 + 1); v = caja(l * l, r // 2 + 1) - caja(l, r // 2 + 1) ** 2
    d = r // 2 + 1; best = None
    for dy, dx in ((-d, -d), (-d, d), (d, -d), (d, d)):
        mm = np.roll(m, (dy, dx), (0, 1)); vv = np.roll(v, (dy, dx), (0, 1))
        if best is None: best, bv = mm.copy(), vv.copy()
        else: k = vv < bv; best[k] = mm[k]; bv[k] = vv[k]
    return best * .8 + a * .2
def color(a, media, contraste=1., sat=1.):
    m = a.reshape(-1, 3).mean(0); d = (a - m) * contraste; g = d.mean(2, keepdims=True); return np.clip(np.array(media) + g + (d - g) * sat, 0, 255)
def aplanar(a, r=90): return a - caja(a, r) + a.reshape(-1, 3).mean(0)  # quita manchas grandes que delatan la repeticion
def carga(f, n=None):
    i = Image.open(f).convert('RGB'); i = i.resize((n, n), Image.LANCZOS) if n else i; return np.asarray(i).astype(np.float64)
def guarda(a, n, q=88): Image.fromarray(np.clip(a, 0, 255).astype(np.uint8)).save(f'{OUT}/{n}.webp', quality=q, method=4)

SUELOS = {  # nombre: (fuente, color medio, contraste, saturacion)
 'adoquin': ('cobblestone_floor_04', (126, 117, 104), 1.05, .95), 'tierra': ('dirt_floor', (112, 92, 70), 1.5, .8), 'hierba': ('forrest_ground_01', (98, 110, 56), .75, .9),
 'losa': ('stone_pathway', (104, 98, 98), 1.1, .55), 'hojarasca': ('brown_mud_leaves_01', (92, 78, 46), .9, .9), 'nieve': ('snow_02', (168, 184, 204), .8, 1.),
 'teja': ('clay_roof_tiles_02', (132, 74, 52), .9, .62), 'muro': ('medieval_blocks_05', (134, 122, 104), .85, .7), 'madera': ('medieval_wood', (98, 70, 48), 1.1, .8), 'yeso': ('plastered_wall_04', (196, 176, 142), 1.6, 1.)}
def suelo(n):
    f, m, c, s = SUELOS[n]; a = carga(f'{PH}/tex/{f}_d.jpg'); a = aplanar(a) if n not in ('teja', 'madera', 'yeso') else a; guarda(color(pintar(a, 4), m, c, s), n)
    guarda(carga(f'{PH}/tex/{f}_n.jpg', 512), n + '_n', 84)

# ---- hojas dibujadas: lamina de 1024 con 4 celdas
def ramas_pino():
    rnd = random.Random(4); im = Image.new('RGBA', (1024, 1024))
    for c in range(4):  # rama vista desde arriba: nace abajo y crece hacia arriba
        K = 2; t = Image.new('RGBA', (512 * K, 512 * K)); d = ImageDraw.Draw(t); W = 512 * K
        tw = []
        for i in range(17):
            u = i / 16; y = W * (.97 - .86 * u); L = W * .44 * (1 - u) ** .72 * (.8 + .3 * rnd.random()) * min(1, .5 + u * 4)
            for s in (-1, 1): tw.append((W / 2, y, W / 2 + s * L, y - L * (.42 + .3 * rnd.random()), u))
        tw.append((W / 2, W * .97, W / 2 + rnd.uniform(-8, 8), W * .03, .5))
        for capa in range(3):  # sombra, medio tono, luz
            for x0, y0, x1, y1, u in tw:
                n = int(math.hypot(x1 - x0, y1 - y0) / 5.5)
                if capa == 0: d.line((x0, y0, x1, y1), fill=(58, 44, 32, 255), width=7)
                for i in range(n):
                    if capa and rnd.random() < (.25, .62)[capa - 1]: continue
                    v = (i + rnd.random()) / n; x, y = x0 + (x1 - x0) * v, y0 + (y1 - y0) * v; a = math.atan2(y1 - y0, x1 - x0)
                    for s in (-1, 1):
                        l = W * .042 * (1.1 - .45 * v) * (.8 + .4 * rnd.random()); b = a + s * (.95 - .25 * v) + rnd.uniform(-.15, .15)
                        k = .75 + .35 * v; col = [(24, 44, 34), (48, 82, 50), (112, 140, 74)][capa]; j = rnd.uniform(-7, 7)
                        o = -capa * 2; d.line((x, y + o, x + math.cos(b) * l, y + math.sin(b) * l + o), fill=tuple(int(max(0, min(255, q * k + j))) for q in col) + (255,), width=[7, 5, 4][capa])
        im.paste(t.resize((512, 512), Image.LANCZOS), (c % 2 * 512, c // 2 * 512))
    return im
def racimos():
    rnd = random.Random(9); im = Image.new('RGBA', (1024, 1024))
    for c in range(4):
        K = 2; W = 512 * K; t = Image.new('RGBA', (W, W)); d = ImageDraw.Draw(t); hs = []
        for i in range(330):
            r = W * .4 * math.sqrt(rnd.random()); a = rnd.uniform(0, 6.283); hs.append((r * math.cos(a), r * math.sin(a) * .92, i / 330))
        for x, y, z in hs:
            x, y = x + W / 2, y + W / 2; a = math.atan2(y - W / 2, x - W / 2) + rnd.uniform(-.9, .9); L = W * rnd.uniform(.05, .075); w = L * .36
            luz = .38 + .5 * z + .3 * (W / 2 - y) / W + rnd.uniform(-.1, .1); base = np.array([104, 128, 58]) if rnd.random() < .8 else np.array([134, 136, 62])
            col = tuple(int(q) for q in np.clip(base * luz * 1.15, 14, 255)); cl = tuple(int(q) for q in np.clip(base * luz * 1.45, 14, 255)); ca, sa = math.cos(a), math.sin(a)
            f = lambda u, v: (x + ca * u * L - sa * v * w, y + sa * u * L + ca * v * w)
            os_ = tuple(int(q * .5) for q in col)
            d.polygon([f(-1.08, 0), f(-.3, 1.22), f(.45, .95), f(1.12, 0), f(.45, -.95), f(-.3, -1.22)], fill=os_ + (255,))
            d.polygon([f(-1, 0), f(-.3, 1), f(.45, .72), f(1, 0), f(.45, -.72), f(-.3, -1)], fill=col + (255,)); d.polygon([f(-1, 0), f(-.3, -1), f(.45, -.72), f(1, 0)], fill=cl + (255,))
        im.paste(t.resize((512, 512), Image.LANCZOS), (c % 2 * 512, c // 2 * 512))
    return im
def matas():  # 8 celdas de 256x256: 5 matas, 1 seca, 2 con flor
    rnd = random.Random(21); im = Image.new('RGBA', (1024, 512))
    for c in range(8):
        W = 768; t = Image.new('RGBA', (W, W)); d = ImageDraw.Draw(t); n = [34, 42, 28, 46, 36, 30, 24, 24][c]; hs = [(rnd.uniform(-1, 1), rnd.random()) for _ in range(n)]
        for i, (x, h) in enumerate(hs):
            z = i / n; x0 = W / 2 + x * W * .2; al = W * (.4 + .5 * h) * (1 - .35 * abs(x)); dx = x * W * .3 + rnd.uniform(-50, 50); w = rnd.uniform(9, 15)
            base = np.array([112, 126, 56] if c != 5 else [168, 142, 84]) * (.42 + .72 * z) + rnd.uniform(-8, 8); L, R = [], []
            for k in range(9):
                u = k / 8; px = x0 + dx * u ** 1.9; py = W * .985 - al * (u - .18 * u * u * abs(dx) / 100); ww = w * (1 - u) ** .7; L.append((px - ww, py)); R.append((px + ww * .7, py))
            for k in range(8):  # mas claro hacia la punta
                q = np.clip(base * (.55 + .75 * k / 7), 8, 255).astype(int); d.polygon([L[k], L[k + 1], R[k + 1], R[k]], fill=tuple(int(v) for v in q) + (255,))
            if c > 5 and i > n - 8:
                px, py = L[-1]; f = (226, 226, 236) if c == 6 else (236, 190, 92)
                for a in range(5): e = a * 1.257 + x; d.ellipse((px + math.cos(e) * 13 - 10, py + math.sin(e) * 11 - 9, px + math.cos(e) * 13 + 10, py + math.sin(e) * 11 + 9), fill=f + (255,))
                d.ellipse((px - 7, py - 6, px + 7, py + 6), fill=(214, 150, 50, 255))
        im.paste(t.resize((256, 256), Image.LANCZOS), (c % 4 * 256, c // 4 * 256))
    return im
def sangrar(im):  # extiende el color bajo la transparencia para que no salga halo oscuro
    a = np.asarray(im).astype(np.float64); al = a[..., 3:] / 255; c = a[..., :3] * al; w = al.copy(); o = a[..., :3].copy()
    for r in (2, 6, 18, 60):
        cc, ww = caja(c, r), caja(w, r); k = (al[..., 0] < .5) & (ww[..., 0] > 1e-4) & (o.sum(2) < 1); o[k] = (cc / np.maximum(ww, 1e-6))[k]
    return Image.fromarray(np.dstack([np.clip(o, 0, 255), a[..., 3]]).astype(np.uint8), 'RGBA')
def lamina(n): sangrar({'pino': ramas_pino, 'hoja': racimos, 'mata': matas}[n]()).save(f'{OUT}/{n}.webp', quality=90, method=4, exact=True)

# ---- modelos
def malla(ruta):
    j = json.load(open(ruta)); b = open(os.path.join(os.path.dirname(ruta), j['buffers'][0]['uri']), 'rb').read(); T = {5126: np.float32, 5125: np.uint32, 5123: np.uint16, 5121: np.uint8}; N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4}
    def acc(i):
        a = j['accessors'][i]; v = j['bufferViews'][a['bufferView']]; t = T[a['componentType']]; n = N[a['type']]; o = v.get('byteOffset', 0) + a.get('byteOffset', 0); assert v.get('byteStride', 0) in (0, n * np.dtype(t).itemsize); return np.frombuffer(b, t, a['count'] * n, o).reshape(-1, n)
    r = []
    def nodo(i, M):
        n = j['nodes'][i]; L = np.eye(4)
        if 'matrix' in n: L = np.array(n['matrix']).reshape(4, 4).T
        else:
            x, y, z, w = n.get('rotation', (0, 0, 0, 1)); R = np.array([[1 - 2 * (y * y + z * z), 2 * (x * y - z * w), 2 * (x * z + y * w)], [2 * (x * y + z * w), 1 - 2 * (x * x + z * z), 2 * (y * z - x * w)], [2 * (x * z - y * w), 2 * (y * z + x * w), 1 - 2 * (x * x + y * y)]])
            L[:3, :3] = R * np.array(n.get('scale', (1, 1, 1))); L[:3, 3] = n.get('translation', (0, 0, 0))
        M = M @ L
        if 'mesh' in n:
            for p in j['meshes'][n['mesh']]['primitives']:
                A = p['attributes']; q = acc(A['POSITION']) @ M[:3, :3].T + M[:3, 3]; nn = acc(A['NORMAL']) @ np.linalg.inv(M[:3, :3]); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9
                r.append((q, nn, acc(A['TEXCOORD_0']), acc(p['indices']).ravel().astype(np.uint32), j['materials'][p['material']]['name']))
        for h in n.get('children', []): nodo(h, M)
    for i in j['scenes'][0]['nodes']: nodo(i, np.eye(4))
    return r
def juntar(l):
    P, Nn, U, I, k = [], [], [], [], 0
    for q, n, u, i, _ in l: P.append(q); Nn.append(n); U.append(u); I.append(i + k); k += len(q)
    return tuple(np.concatenate(x) for x in (P, Nn, U, I))
def aligerar(m, meta):  # agrupa vertices por celda (posicion + textura) hasta bajar de `meta` triangulos
    q, n, u, i = m
    if len(i) // 3 <= meta: return m
    ext = (q.max(0) - q.min(0)).max(); lo, hi = 8., 400.
    for _ in range(14):
        r = (lo + hi) / 2; k = np.concatenate([np.floor((q - q.min(0)) / ext * r), np.floor(u * 10), np.sign(np.round(n * .8))], 1).astype(np.int64)
        _, inv = np.unique(k, axis=0, return_inverse=True); inv = inv.ravel(); t = inv[i].reshape(-1, 3); t = t[(t[:, 0] != t[:, 1]) & (t[:, 1] != t[:, 2]) & (t[:, 0] != t[:, 2])]
        if len(t) > meta: hi = r
        else: lo = r; best = (inv, t)
    inv, t = best; c = np.bincount(inv).astype(float)[:, None]; med = lambda a: np.stack([np.bincount(inv, a[:, j]) for j in range(a.shape[1])], 1) / c
    nn = med(n); nn /= np.linalg.norm(nn, axis=1, keepdims=True) + 1e-9; return med(q), nn, med(u), t.ravel().astype(np.uint32)
META = {'farol': 4500, 'barril': 2600, 'caja': 2400, 'roca': 4200, 'piedra': 1300, 'helecho': 1500}
def modelos():
    M = {}
    r1 = malla(f'{VI}/rock_moss_set_01/rock_moss_set_01.gltf'); r2 = malla(f'{VI}/rock_moss_set_02/rock_moss_set_02.gltf'); fe = malla(f'{VI}/fern_02/fern_02.gltf')
    for i, m in enumerate(sorted(r1, key=lambda m: len(m[3]))[:3]): M[f'roca{i}'] = juntar([m])
    for i, m in enumerate(r2[:4]): M[f'piedra{i}'] = juntar([m])
    for i, m in enumerate(fe): M[f'helecho{i}'] = juntar([m])
    for n, d in (('barril', 'wine_barrel_01'), ('caja', 'wooden_crate_02'), ('farol', 'street_lamp_02'), ('hierbajo', 'weed_plant_02')):
        p = malla(f'{PH}/{d}/{d}.gltf'); print(n, [(m[4], len(m[3]) // 3, m[0].min(0).round(2).tolist(), m[0].max(0).round(2).tolist()) for m in p]); M[n] = juntar(p[:1] if n == 'farol' else p)
    M = {n: aligerar(m, META[n.rstrip('0123')]) for n, m in M.items() if n != 'hierbajo'}
    ind, blob, o = {}, [], 0
    for n, (q, nn, u, i) in M.items():
        q = q.astype(np.float32).copy(); lo, hi = q.min(0), q.max(0); q -= np.array([(lo[0] + hi[0]) / 2, lo[1], (lo[2] + hi[2]) / 2], np.float32); e = {'v': len(q), 'i': len(i), 'o': o, 't': [round(float(x), 3) for x in hi - lo]}
        for x in (q, (nn * 127).round().astype(np.int8), u.astype(np.float32), i.astype(np.uint16 if len(q) < 65536 else np.uint32)):
            y = np.ascontiguousarray(x).tobytes(); y += b'\0' * (-len(y) % 4); blob.append(y); o += len(y)
        e['u32'] = len(q) >= 65536; ind[n] = e
    open(f'{OUT}/modelos.bin', 'wb').write(b''.join(blob)); json.dump(ind, open(f'{OUT}/modelos.json', 'w')); print({k: (v['i'] // 3, v['t']) for k, v in ind.items()}, o // 1024, 'KB')
    for n, d, m, c, s in (('roca', f'{VI}/rock_moss_set_01/textures/rock_moss_set_01', (104, 100, 82), 1.15, .75), ('piedra', f'{VI}/rock_moss_set_02/textures/rock_moss_set_02', (108, 104, 86), 1.15, .75)):
        a = Image.open(d + '_diff_1k.jpg').convert('RGB'); a = np.asarray(a).astype(np.float64); guarda(color(pintar(a, 3), m, c, s), n); guarda(np.asarray(Image.open(d + '_nor_gl_1k.jpg').convert('RGB')).astype(np.float64), n + '_n', 86)
    for n, d in (('barril', 'wine_barrel_01'), ('caja', 'wooden_crate_02'), ('farol', 'street_lamp_02')):
        t = f'{PH}/{d}/textures/{d}'; a = carga(t + '_diff_1k.jpg'); guarda(pintar(a, 2) * 1.12 + 6, n); guarda(carga(t + '_nor_gl_1k.jpg', 512), n + '_n', 84)
    for n, d in (('helecho', f'{VI}/fern_02/textures/fern_02_diff_1k'), ('hierbajo', f'{PH}/weed_plant_02/textures/weed_plant_02_diff_1k')): print(n, [f for f in os.listdir(os.path.dirname(d))]); guarda(pintar(carga(d + '.jpg'), 2), n)
def tarea(t): t[0](*t[1:])
if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    with ProcessPoolExecutor(4) as ex: list(ex.map(tarea, [(modelos,)] + [(lamina, n) for n in ('pino', 'hoja', 'mata')] + [(suelo, n) for n in SUELOS]))
