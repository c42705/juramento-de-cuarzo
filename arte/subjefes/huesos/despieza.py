"""Despieza los tres primeros subjefes en huesos (formato BichoRig) sin tocar src/, tools/ ni assets/.
Lee los recortes _recorte_768_<nombre>.png (Z=3 sobre rejilla logica 256x256).
Genera en .pruebas/dia/subjefes/:
  - subjefes.webp (atlas <= 2048x2048)
  - subjefesVistas.ts (formato exacto de VistaBicho / BICHOS)
  - piezas_<nombre>.png (inspeccion visual de cada pieza suelta y ensamblada)
"""
import json
import os
import numpy as np
from PIL import Image, ImageDraw

OUT_DIR = os.path.dirname(os.path.abspath(__file__))
Z = 3  # 768x768 sobre coordenadas logicas 256x256

# Definicion de huesos y poligonos (de atras a delante) en coordenadas 256x256
V = {}

# 1. GARZA BLANCA DEL SALAR (mira=1, alto=220, suelo=244)
# Huesos: cuerpo (torso), cuello (cuelloA, cuelloB), cabeza, ala (alaA), cola, dos patas (muslo, pierna/cana, pie)
V['garza_blanca'] = dict(
    mira=1, suelo=244, alto=220, raiz=(122, 136),
    huesos=dict(
        torso=('raiz', 122, 134),
        cola=('torso', 94, 144),
        cuelloA=('torso', 158, 102),
        cuelloB=('cuelloA', 162, 72),
        cabeza=('cuelloB', 166, 54),
        alaA=('torso', 112, 98),
        musloB=('raiz', 128, 148),
        piernaB=('musloB', 120, 188),
        pieB=('piernaB', 144, 226),
        musloA=('raiz', 114, 146),
        piernaA=('musloA', 98, 188),
        pieA=('piernaA', 102, 232),
    ),
    pies=['pieA:102,243', 'pieB:144,235'],
    punta=(226, 82, 'cabeza'),
    reparte=1,
    piezas=[
        ('pieB', 0, '124,225 140,222 152,223 176,232 174,236 156,235 162,240 156,242 140,235 124,234'),
        ('piernaB', 0, '114,185 127,183 130,196 142,214 149,227 141,229 125,204 115,193'),
        ('musloB', 0, '120,144 129,139 138,144 134,158 128,176 126,192 114,191 116,174 120,156'),
        ('cola', 1, '64,158 76,140 94,132 104,138 100,154 80,166 66,166'),
        ('pieA', 0, '86,233 98,228 110,229 132,235 128,240 116,239 124,244 118,246 104,241 97,246 92,245 96,238 86,238'),
        ('piernaA', 0, '91,185 104,185 104,200 105,220 107,234 97,234 96,214 93,196'),
        ('musloA', 0, '102,143 115,137 128,142 124,156 112,172 104,190 92,190 96,172 102,154'),
        ('torso', 0, '78,132 96,118 112,102 114,82 126,74 142,80 156,92 172,102 184,116 188,134 182,152 172,156 166,150 160,170 154,162 152,148 144,155 130,158 110,158 92,152 78,142'),
        ('cuelloA', 0, '156,98 156,82 158,64 176,64 186,84 188,104 182,120 166,118 156,108'),
        ('cuelloB', 0, '152,74 154,54 164,46 178,48 178,68 172,78 154,78'),
        ('cabeza', 0, '132,62 146,44 150,30 162,20 176,26 188,34 200,46 218,62 230,84 210,78 190,68 178,64 168,62 152,64 138,66'),
        ('alaA', 1, '14,120 24,98 44,74 70,54 98,46 116,48 120,68 118,92 130,106 136,118 122,126 104,126 90,134 72,130 58,118 44,138 26,158 14,154'),
    ],
)

# 2. MASTIN DE BRASAS (mira=1, alto=155, suelo=244)
# Huesos: cuerpo (lomo, pecho), cabeza, mandibula (boca), cola, cuatro patas (brazoA/manoA, brazoB/manoB, musloA/piernaA, musloB/piernaB)
V['mastin_brasas'] = dict(
    mira=1, suelo=244, alto=155, raiz=(132, 152),
    huesos=dict(
        lomo=('raiz', 132, 150),
        pecho=('raiz', 132, 150),
        cabeza=('pecho', 194, 140),
        boca=('cabeza', 206, 166),
        cola=('lomo', 72, 142),
        brazoB=('pecho', 180, 166),
        manoB=('brazoB', 198, 200),
        musloB=('lomo', 102, 162),
        piernaB=('musloB', 96, 198),
        musloA=('lomo', 88, 152),
        piernaA=('musloA', 64, 196),
        brazoA=('pecho', 152, 158),
        manoA=('brazoA', 154, 198),
    ),
    pies=['manoA:160,244', 'manoB:222,235', 'piernaA:58,236', 'piernaB:112,226'],
    punta=(236, 158, 'cabeza'),
    reparte=1,
    piezas=[
        ('cola', 1, '10,122 30,124 44,142 60,144 74,132 82,144 74,162 58,178 28,184 12,174 10,150'),
        ('piernaB', 0, '88,194 106,192 108,210 126,220 126,230 98,230 94,214 86,204'),
        ('musloB', 0, '88,158 116,158 114,182 106,200 88,200 88,180'),
        ('manoB', 0, '188,196 208,192 224,216 238,230 234,239 208,238 200,220 188,208'),
        ('brazoB', 0, '172,162 196,162 208,192 208,206 188,206 176,184'),
        ('lomo', 0, '68,140 84,116 108,110 130,108 139,116 141,144 136,162 120,166 102,164 86,166 72,158'),
        ('pecho', 0, '122,114 136,92 150,86 174,94 198,118 203,146 190,176 172,184 162,172 152,164 134,165 122,156'),
        ('piernaA', 0, '42,230 56,212 58,190 76,190 74,208 70,224 74,239 44,239'),
        ('musloA', 0, '68,144 96,144 96,168 80,188 72,198 56,196 62,172'),
        ('manoA', 0, '142,195 154,187 164,193 166,218 176,234 174,246 146,246 146,226 140,208'),
        ('brazoA', 0, '138,154 162,152 166,174 162,198 154,205 145,198 142,178'),
        ('boca', 0, '196,162 242,158 242,174 216,188 200,178 196,168'),
        ('cabeza', 0, '178,130 194,112 208,112 220,112 224,126 244,146 242,164 228,171 218,166 206,166 194,164 180,152'),
    ],
)

# 3. CONFESOR DEL PENDULO (mira=1, alto=230, suelo=244)
# Huesos: torso, cabeza, brazoA/manoA (brazo de la cadena), cadena, farol (incensario), brazoB/manoB (otro brazo), capa, falda, pies (muslo/pierna/pie)
V['confesor_pendulo'] = dict(
    mira=1, suelo=244, alto=230, raiz=(118, 126),
    huesos=dict(
        torso=('raiz', 118, 124),
        cabeza=('torso', 124, 72),
        capa=('torso', 102, 84),
        falda=('raiz', 116, 128),
        musloB=('raiz', 96, 152),
        piernaB=('musloB', 90, 196),
        pieB=('piernaB', 88, 224),
        musloA=('raiz', 136, 152),
        piernaA=('musloA', 144, 194),
        pieA=('piernaA', 148, 224),
        brazoB=('torso', 94, 96),
        manoB=('brazoB', 84, 128),
        brazoA=('torso', 144, 96),
        manoA=('brazoA', 154, 114),
        cadena=('manoA', 168, 98),
        farol=('cadena', 179.5, 138.5),
    ),
    pies=['pieB:88,244', 'pieA:150,237'],
    punta=(192, 212, 'farol'),
    reparte=1,
    piezas=[
        ('capa', 1, '32,174 52,132 74,98 96,76 108,86 108,130 98,164 82,188 46,202 32,194'),
        ('piernaB', 0, '84,202 90,202 92,228 82,228'),
        ('pieB', 0, '78,226 96,226 98,245 76,246'),
        ('piernaA', 0, '143,200 150,200 152,226 141,226'),
        ('pieA', 0, '137,225 162,225 168,238 136,239'),
        ('falda', 1, '60,218 72,170 84,126 116,122 148,126 158,168 170,216 140,218 114,230 84,222'),
        ('torso', 0, '86,92 104,70 142,70 156,92 152,124 142,136 114,140 94,134 86,114'),
        ('cabeza', 0, '76,66 108,52 112,24 130,10 148,30 146,58 142,86 128,96 112,92 104,76 78,76'),
        ('brazoB', 0, '80,96 89,90 98,95 97,124 91,134 80,132 76,114'),
        ('manoB', 0, '77,124 89,122 101,130 113,138 112,148 100,152 83,148 76,136'),
        ('farol', 0, '154,168 168,143 174,137 180,136 186,138 202,142 220,174 222,206 196,228 172,218 158,200 166,184 162,174'),
        ('cadena', 0, '165,98 175,98 184,140 175,140', dict(recto=1)),
        ('brazoA', 0, '139,94 147,90 154,95 159,112 156,120 148,121 141,114'),
        ('manoA', 0, '148,114 153,104 162,94 173,94 174,108 166,133 159,132 156,121 149,120'),
    ],
)


def crece(m: np.ndarray, n: int = 1) -> np.ndarray:
    for _ in range(n):
        q = m.copy()
        q[1:] |= m[:-1]
        q[:-1] |= m[1:]
        q[:, 1:] |= m[:, :-1]
        q[:, :-1] |= m[:, 1:]
        m = q
    return m


def poli(shape, s: str) -> np.ndarray:
    I = Image.new('L', shape[::-1])
    D = ImageDraw.Draw(I)
    for q in s.split(' _ '):
        D.polygon([tuple(float(c) * Z for c in p.split(',')) for p in q.split()], fill=1)
    return np.array(I) > 0


def rellena(rgb: np.ndarray, ok: np.ndarray, quiero: np.ndarray, tono: float = 1.0, iters: int = 90):
    """Extiende el color de `ok` hasta cubrir `quiero` para evitar huecos al rotar articulaciones."""
    rgb = rgb.copy()
    k = ok.copy()
    if not (ok | quiero).any():
        return rgb, k
    ys, xs = np.where(ok | quiero)
    s = np.s_[max(ys.min() - 2, 0):ys.max() + 3, max(xs.min() - 2, 0):xs.max() + 3]
    sub_rgb = rgb[s].astype(np.float32)
    sub_k = k[s].copy()
    sub_q = quiero[s]
    for _ in range(iters):
        if not (sub_q & ~sub_k).any():
            break
        acc = np.zeros(sub_rgb.shape, np.float32)
        cnt = np.zeros(sub_k.shape, np.float32)
        for d in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            q = np.roll(sub_k, d, (0, 1))
            acc += np.roll(np.where(sub_k[..., None], sub_rgb, 0.0), d, (0, 1))
            cnt += q
        n = sub_q & ~sub_k & (cnt > 0)
        if not n.any():
            break
        sub_rgb[n] = (acc[n] / cnt[n][:, None]) * tono
        sub_k |= n
    rgb[s] = sub_rgb
    k[s] = sub_k
    return rgb, k


def clona_textura(rgb: np.ndarray, seed: np.ndarray, quiero: np.ndarray, max_iters: int = 60):
    """Rellena `quiero` clonando textura interior de `seed` por reflexion sobre el borde (sin negro plano)."""
    rgb_out = rgb.copy()
    todo = seed | quiero
    if not seed.any() or not quiero.any():
        return rgb_out, seed.copy()
    ys, xs = np.where(todo)
    y0, y1 = max(0, ys.min() - 4), min(rgb.shape[0], ys.max() + 5)
    x0, x1 = max(0, xs.min() - 4), min(rgb.shape[1], xs.max() + 5)
    s = np.s_[y0:y1, x0:x1]
    sub_rgb = rgb[s].astype(np.float32)
    sub_seed = seed[s].copy()
    sub_q = quiero[s].copy()
    sh = sub_seed.shape
    yy, xx = np.mgrid[:sh[0], :sh[1]]
    src_y = np.where(sub_seed, yy, -1)
    src_x = np.where(sub_seed, xx, -1)
    known = sub_seed.copy()
    faltan = sub_q & ~known
    for _ in range(max_iters):
        if not faltan.any():
            break
        cand_y = src_y.copy()
        cand_x = src_x.copy()
        cand_k = known.copy()
        for dy, dx in ((1, 0), (-1, 0), (0, 1), (0, -1), (1, 1), (-1, -1), (1, -1), (-1, 1)):
            nk = np.roll(known, (dy, dx), (0, 1))
            if dy == 1:
                nk[0, :] = False
            elif dy == -1:
                nk[-1, :] = False
            if dx == 1:
                nk[:, 0] = False
            elif dx == -1:
                nk[:, -1] = False
            upd = faltan & ~cand_k & nk
            if upd.any():
                sy = np.roll(src_y, (dy, dx), (0, 1))
                sx = np.roll(src_x, (dy, dx), (0, 1))
                cand_y[upd] = sy[upd]
                cand_x[upd] = sx[upd]
                cand_k[upd] = True
        if (cand_k == known).all():
            break
        src_y, src_x, known = cand_y, cand_x, cand_k
        faltan = sub_q & ~known

    fill = sub_q & ~sub_seed & known
    if fill.any():
        fy, fx = np.where(fill)
        by = src_y[fy, fx]
        bx = src_x[fy, fx]
        dy = fy - by
        dx = fx - bx
        # Refleja hacia el interior de `sub_seed` para clonar tela/pelaje real sin arrastrar bordes
        ry = np.clip(by - dy, 0, sh[0] - 1)
        rx = np.clip(bx - dx, 0, sh[1] - 1)
        ok_ref = sub_seed[ry, rx]
        hy = np.clip(by - dy // 2, 0, sh[0] - 1)
        hx = np.clip(bx - dx // 2, 0, sh[1] - 1)
        ok_half = sub_seed[hy, hx]
        sy_use = np.where(ok_ref, ry, np.where(ok_half, hy, by))
        sx_use = np.where(ok_ref, rx, np.where(ok_half, hx, bx))
        # Mezcla suave para evitar costuras justo en el primer pixel
        sub_rgb[fy, fx] = 0.72 * sub_rgb[sy_use, sx_use] + 0.28 * sub_rgb[by, bx]
    rgb_out[s] = sub_rgb
    kk = np.zeros(rgb.shape[:2], bool)
    kk[s] = known
    return rgb_out, kk


def despieza_uno(k_nombre: str, v: dict, rgba: np.ndarray):
    """Recorta las piezas de una vista rellenando las zonas ocultas con textura clonada."""
    sh = rgba.shape[:2]
    M = {}
    own = {}
    libre = np.ones(sh, bool)
    for i in reversed(range(len(v['piezas']))):
        h, b, p = v['piezas'][i][:3]
        M[i] = poli(sh, p)
        own[i] = M[i] & libre
        libre &= ~M[i]

    if v.get('reparte'):
        falta = (rgba[..., 3] > 32) & libre
        for _ in range(80):
            if not falta.any():
                break
            for i in list(own.keys()):
                n = crece(own[i], 1) & falta
                own[i] = own[i] | n
                M[i] = M[i] | n
                falta = falta & ~n

    A_ = rgba[..., 3] > 32
    rgb_f = rgba[..., :3].astype(np.float32)
    luma = rgb_f.mean(axis=-1)
    # Detecta cristales brillantes para que no se clonen sobre pelaje o plumas al rellenar costuras
    es_cristal = (rgb_f[..., 0] > 115) & ((rgb_f[..., 0] - rgb_f[..., 2]) > 45)
    out = []
    for i, pieza_def in enumerate(v['piezas']):
        h, b, p = pieza_def[:3]
        op = pieza_def[3] if len(pieza_def) > 3 else {}
        o = own[i] & A_
        # tap = pixeles de la figura tapados por piezas DELANTE de i
        tap = np.zeros(sh, bool)
        for j in range(i + 1, len(v['piezas'])):
            tap |= own[j] & A_
        # Solo rellena dentro de la silueta anatomica de la pieza (M[i]) tapada por delante, sin inflar 10*Z fuera
        q = M[i] & tap
        if op.get('recto'):
            q = M[i] & tap

        # Erosiona 2px para no arrastrar contorno negro al clonar textura vecina
        ok_seed = crece(~crece(~o, 2), 0) & o if o.sum() > 350 else o
        if k_nombre == 'confesor_pendulo' and h in ('piernaA', 'piernaB'):
            # En las piernas del confesor bajo la falda, clona del cuero de la bota (no de la sombra negra interior)
            bota_seed = ok_seed & (luma > 28)
            if bota_seed.sum() > 40:
                ok_seed = bota_seed
        elif k_nombre in ('mastin_brasas', 'garza_blanca') and h in ('lomo', 'pecho', 'torso', 'musloA', 'brazoA'):
            # Evita clonar cristales naranjas/rosas o contornos muy negros en la textura de piel/plumas
            sin_cristal = ok_seed & ~es_cristal & (luma > 20)
            if sin_cristal.sum() > 60:
                ok_seed = sin_cristal
        else:
            claro_seed = ok_seed & (luma > 22)
            if claro_seed.sum() > 60:
                ok_seed = claro_seed

        if not ok_seed.any():
            ok_seed = o

        c, kk = clona_textura(rgba[..., :3], ok_seed, q | o, max_iters=65)
        al = np.where(own[i], rgba[..., 3], 0).astype(np.float32)
        al = np.where(q & kk, 255.0, al)
        pieza_rgba = np.dstack([np.where(o[..., None], rgba[..., :3], c), al])
        m = pieza_rgba[..., 3] > 8
        ys, xs = np.where(m)
        y0, y1, x0, x1 = ys.min(), ys.max() + 1, xs.min(), xs.max() + 1
        out.append((h, b, x0 / Z, y0 / Z, (x1 - x0) / Z, (y1 - y0) / Z, pieza_rgba[y0:y1, x0:x1]))

    sin_cubrir = int(((rgba[..., 3] > 40) & libre).sum())
    return out, sin_cubrir


def main():
    todas = []
    D = {}
    for k, v in V.items():
        rgba = np.asarray(Image.open(os.path.join(OUT_DIR, f'_recorte_768_{k}.png')).convert('RGBA')).astype(np.float32)
        P, sin_cubrir = despieza_uno(k, v, rgba)
        lst = []
        for i, (h, b, x, y, w, al, im_p) in enumerate(P):
            todas.append((f'{k}{i}', im_p))
            lst.append([f'{k}{i}', h, b, round(float(x), 1), round(float(y), 1), round(float(w), 1), round(float(al), 1)])
        D[k] = dict(
            mira=v['mira'],
            suelo=v['suelo'],
            alto=v['alto'],
            huesos={'raiz': [None, *v['raiz']], **{a: list(b) for a, b in v['huesos'].items()}},
            pies=[[q.split(':')[0], *map(float, q.split(':')[1].split(','))] for q in v['pies']],
            piezas=lst,
            **{q: v[q] for q in ('agarre', 'punta', 'espejo') if q in v},
        )
        print(f'{k}: {len(P)} piezas, pixeles sin cubrir={sin_cubrir}')

    # Empaqueta en un atlas unico WebP <= 2048x2048
    AW = 2048
    X = Y = 4
    alto = 0
    pos = {}
    for k, im_p in sorted(todas, key=lambda q: -q[1].shape[0]):
        h, w = im_p.shape[:2]
        if X + w + 4 > AW:
            X = 4
            Y += alto + 5
            alto = 0
        pos[k] = (X, Y, w, h)
        X += w + 5
        alto = max(alto, h)
    AH = (Y + alto + 4 + 3) // 4 * 4
    assert AH <= 2048, f'Atlas excede 2048: {AW}x{AH}'

    at = np.zeros((AH, AW, 4), np.float32)
    for k, im_p in todas:
        X0, Y0, w, h = pos[k]
        m = im_p[..., 3] > 2
        rgb_pad, _ = rellena(im_p[..., :3], m, crece(m, 4), tono=1.0, iters=5)
        at[Y0:Y0 + h, X0:X0 + w] = im_p
        at[Y0:Y0 + h, X0:X0 + w, :3] = rgb_pad

    A = Image.fromarray(at.clip(0, 255).astype(np.uint8), 'RGBA')
    atlas_path = os.path.join(OUT_DIR, 'subjefes.webp')
    A.save(atlas_path, lossless=True, exact=True, method=5)
    # Tambien version lossy de alta calidad para comparar peso en informe
    atlas_q92_path = os.path.join(OUT_DIR, 'subjefes_q92.webp')
    A.save(atlas_q92_path, quality=92, alpha_quality=96, method=5, exact=True)

    for k, d in D.items():
        for p in d['piezas']:
            n = p.pop(0)
            p += [*pos[n]]
        # Laminas de inspeccion de piezas sueltas + ensamblada
        S = Image.new('RGB', (1920, 820), (96, 102, 118))
        dr = ImageDraw.Draw(S)
        for h, b, x, y, w, al, ax, ay, pw, ph in d['piezas']:
            I = A.crop((ax, ay, ax + pw, ay + ph))
            S.paste(I, (round(x * Z - 20), round(y * Z - 10)), I)
        x0, y0, fila = 660, 12, 0
        for h, b, x, y, w, al, ax, ay, pw, ph in d['piezas']:
            I = A.crop((ax, ay, ax + pw, ay + ph))
            sc = min(1.0, 240 / max(pw, ph))
            Ir = I.resize((max(1, round(pw * sc)), max(1, round(ph * sc))), Image.LANCZOS)
            if x0 + Ir.width + 12 > 1910:
                x0 = 660
                y0 += fila + 26
                fila = 0
            dr.rectangle((x0 - 1, y0 - 1, x0 + Ir.width + 1, y0 + Ir.height + 1), outline=(65, 70, 82))
            S.paste(Ir, (x0, y0), Ir)
            dr.text((x0 + 2, y0 + Ir.height + 3), f'{h} ({pw}x{ph})', fill=(235, 240, 248))
            x0 += Ir.width + 14
            fila = max(fila, Ir.height)
        S.save(os.path.join(OUT_DIR, f'_piezas_{k}.png'))

    ts_path = os.path.join(OUT_DIR, 'subjefesVistas.ts')
    with open(ts_path, 'w') as f:
        f.write(
            '// Generado por .pruebas/dia/subjefes/despieza.py (formato BichoRig / VistaBicho)\n'
            'export type PiezaBicho = [string, number, number, number, number, number, number, number, number, number];\n'
            'export interface VistaBicho { mira: number; suelo: number; alto: number; huesos: Record<string, [string | null, number, number]>; pies: [string, number, number][]; piezas: PiezaBicho[]; agarre?: [number, number]; punta?: [number, number, string?]; espejo?: Record<string, [number, number, number, number]> }\n'
            f'export const ATLAS_SUBJEFES = [{AW}, {AH}];\n'
            f'export const SUBJEFES = {json.dumps(D)} as never as Record<string, VistaBicho>;\n'
        )
    kb_lossless = os.path.getsize(atlas_path) / 1024
    kb_q92 = os.path.getsize(atlas_q92_path) / 1024
    print(f'Atlas generado: {AW}x{AH} px | lossless={kb_lossless:.1f} KB | q92={kb_q92:.1f} KB')


if __name__ == '__main__':
    main()
