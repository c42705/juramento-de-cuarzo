"""Recorte sin halo verde de los 3 primeros subjefes a partir de arte/subjefes/*.jpg (2048x2048).
Solo escribe dentro de .pruebas/dia/subjefes/.
Produce:
  - cutouts full-res (2048->recortados) y escala de trabajo Z=3 (768x768, coordenadas logicas 256x256)
  - lupa_recortes.png: comprobacion con lupa sobre fondo oscuro y claro (plumas, llamas, cadenas, huecos entre patas).
"""
import os
from collections import deque
import numpy as np
from PIL import Image, ImageDraw

OUT_DIR = os.path.dirname(os.path.abspath(__file__))

FUENTES = {
    'garza_blanca': ('arte/subjefes/1_garza_blanca.jpg', 660, 1),   # alto en 768x768 (equiv 220 en 256)
    'mastin_brasas': ('arte/subjefes/2_mastin_brasas.jpg', 465, 1), # alto en 768x768 (equiv 155 en 256)
    'confesor_pendulo': ('arte/subjefes/3_confesor_pendulo.jpg', 654, 1), # alto en 768x768 (equiv 218 en 256)
}


def crece(m: np.ndarray, n: int = 1) -> np.ndarray:
    for _ in range(n):
        q = m.copy()
        q[1:] |= m[:-1]
        q[:-1] |= m[1:]
        q[:, 1:] |= m[:, :-1]
        q[:, :-1] |= m[:, 1:]
        m = q
    return m


def quita_motas(rgba: np.ndarray, minimo: int = 36) -> np.ndarray:
    """Elimina componentes aislados pequenos de ruido JPEG o motas sueltas."""
    m = rgba[..., 3] > 20
    H, W = m.shape
    vis = np.zeros((H, W), bool)
    out = rgba.copy()
    ys, xs = np.nonzero(m)
    # Barrido rapido en vecindad 8-conectada
    for y0, x0 in zip(ys, xs):
        if vis[y0, x0]:
            continue
        q = deque([(int(y0), int(x0))])
        vis[y0, x0] = True
        comp = []
        while q:
            y, x = q.popleft()
            comp.append((y, x))
            for dy in (-1, 0, 1):
                ny = y + dy
                if ny < 0 or ny >= H:
                    continue
                for dx in (-1, 0, 1):
                    if dy == 0 and dx == 0:
                        continue
                    nx = x + dx
                    if 0 <= nx < W and m[ny, nx] and not vis[ny, nx]:
                        vis[ny, nx] = True
                        q.append((ny, nx))
        if len(comp) < minimo:
            for y, x in comp:
                out[y, x, 3] = 0
    return out


def quita_verde_sin_halo(rgb: np.ndarray, limpia_humo_calido: bool = False) -> np.ndarray:
    """Descontamina el verde #00FF00 recuperando el color real del primer plano en bordes y brillos."""
    a = rgb.astype(np.float32)
    r, g, b = a[..., 0], a[..., 1], a[..., 2]
    mrb = np.maximum(r, b)
    ex = g - mrb

    # Zona pura de fondo verde y zona de transicion/brillo
    bg_puro = (g > 215) & (ex > 155)
    cerca_bg = crece(bg_puro, 16)
    cerca_humo = crece(bg_puro, 42) if limpia_humo_calido else cerca_bg

    # Estimacion de cuanto verde natural tenia el pixel antes de mezclarse con (0, 255, 0):
    # Solo en llamas/cristales realmente luminosos (r > 135) hay naranja/amarillo legitimo;
    # en humo tenue/oscuro contaminado de verde (g > r + 6 o r < 135), no se infla k_g.
    fuego_real = np.clip((r - 135.0) / 70.0, 0.0, 1.0)
    calido = np.clip((r - b - 24.0) / 80.0, 0.0, 1.0) * fuego_real
    k_g = 1.0 - 0.36 * calido

    # Fraccion de fondo (0, 255, 0): (1 - alpha) * 255 ~= g - k_g * mrb
    bg_frac = np.clip((g - k_g * mrb - 8.0) / 245.0, 0.0, 1.0)
    alpha = np.where(cerca_bg | (ex > 16.0), 1.0 - bg_frac, 1.0)

    # Limpia brillos exteriores tenues manteniendo la llama viva intacta
    alpha = np.clip((alpha - 0.14) / 0.78, 0.0, 1.0)
    if limpia_humo_calido:
        # En el Mastin, el humo verdoso/amarillento alrededor de la llama y boca tiene G >= R-2, G-B > 42 y B bajo (sin tocar pelaje gris/negro)
        humo_verde = (g >= r - 2.0) & ((g - b) > 42.0) & (b < 85.0) & (r < 235.0) & (cerca_humo | (ex > 4.0))
        alpha = np.where(bg_puro | humo_verde, 0.0, alpha)
    else:
        alpha = np.where(bg_puro, 0.0, alpha)

    # Descontaminacion exacta de color: F = (C - (1 - a) * (0, 255, 0)) / a
    safe_a = np.maximum(alpha, 0.15)
    fr = np.clip(r / safe_a, 0.0, 255.0)
    fg = np.clip((g - (1.0 - alpha) * 255.0) / safe_a, 0.0, 255.0)
    fb = np.clip(b / safe_a, 0.0, 255.0)

    # Supresion residual de verde en pixeles de borde (donde g supera a max(r, b))
    fg_despill = np.minimum(fg, np.maximum(fr, fb) + 2.0)
    borde = (alpha < 0.995) | (ex > 8.0)
    out_r = np.where(borde, fr, r)
    out_g = np.where(borde, fg_despill, g)
    out_b = np.where(borde, fb, b)

    rgba = np.dstack([out_r, out_g, out_b, alpha * 255.0]).clip(0, 255)
    # Elimina motas sueltas (incluidos puntos amarillentos sueltos del recorte alrededor del hocico y cola)
    rgba = quita_motas(rgba, minimo=3000)
    return rgba.astype(np.uint8)


def recorta_todos():
    recortes_full = {}
    recortes_768 = {}
    for nombre, (ruta, alto_768, _) in FUENTES.items():
        im = Image.open(ruta).convert('RGB')
        rgba = quita_verde_sin_halo(np.asarray(im), limpia_humo_calido=(nombre == 'mastin_brasas'))
        I = Image.fromarray(rgba, 'RGBA')
        caja = I.getchannel('A').point(lambda v: 255 if v > 32 else 0).getbbox()
        I_crop = I.crop(caja)
        I_crop.save(os.path.join(OUT_DIR, f'_recorte_full_{nombre}.png'))
        recortes_full[nombre] = I_crop

        # Escala a lienzo de trabajo 768x768 (Z=3 sobre rejilla 256x256, pies cerca de y=732 => suelo=244 en 256)
        k = min(alto_768 / I_crop.height, 720 / I_crop.width)
        nw, nh = round(I_crop.width * k), round(I_crop.height * k)
        # Reescalado premultiplicado para no introducir halos en bordes alfa
        arr = np.asarray(I_crop).astype(np.float32)
        al = arr[..., 3:4] / 255.0
        pre = np.dstack([arr[..., :3] * al, arr[..., 3]])
        Ip = Image.fromarray(pre.clip(0, 255).astype(np.uint8), 'RGBA').resize((nw, nh), Image.LANCZOS)
        ap = np.asarray(Ip).astype(np.float32)
        alp = ap[..., 3:4]
        rgb_un = np.where(alp > 1.0, ap[..., :3] * 255.0 / np.maximum(alp, 1.0), 0.0)
        # Limpia cualquier resto minimo de exceso verde tras LANCZOS
        rgb_un[..., 1] = np.where(alp[..., 0] < 250, np.minimum(rgb_un[..., 1], np.maximum(rgb_un[..., 0], rgb_un[..., 2]) + 2.0), rgb_un[..., 1])
        clean = np.dstack([rgb_un, alp[..., 0]]).clip(0, 255).astype(np.uint8)
        I_small = Image.fromarray(clean, 'RGBA')

        L = Image.new('RGBA', (768, 768), (0, 0, 0, 0))
        ox = (768 - nw) // 2
        oy = 732 - nh
        L.paste(I_small, (ox, oy))
        L.save(os.path.join(OUT_DIR, f'_recorte_768_{nombre}.png'))
        recortes_768[nombre] = L
        print(f'{nombre}: full={I_crop.size}, 768_fig={(nw, nh)}, offset=({ox},{oy}), scale={k:.4f}')

    # Comprobacion con lupa sobre fondo oscuro y claro
    # Celdas de lupa: 6 detalles clave a zoom 2.5x desde full-res + vista general 768
    detalles = [
        ('Garza: plumas del ala', 'garza_blanca', (0.02, 0.25, 0.42, 0.65)),
        ('Garza: huecos patas y garras', 'garza_blanca', (0.25, 0.68, 0.68, 1.0)),
        ('Mastin: cristales y brasa', 'mastin_brasas', (0.40, 0.0, 0.80, 0.45)),
        ('Mastin: llama cola y patas', 'mastin_brasas', (0.0, 0.25, 0.35, 0.85)),
        ('Confesor: cadena e incensario', 'confesor_pendulo', (0.68, 0.32, 1.0, 0.96)),
        ('Confesor: capa y huecos pies', 'confesor_pendulo', (0.08, 0.55, 0.68, 1.0)),
    ]
    CW, CH = 360, 340
    S = Image.new('RGB', (CW * 4, CH * 3 + 44), (32, 36, 44))
    dr = ImageDraw.Draw(S)
    dr.text((14, 12), 'Comprobacion de recorte (lupa full-res): izquierda fondo oscuro (#181c24) | derecha fondo claro (#eaedf2)', fill=(240, 230, 200))

    for idx, (tit, nom, (rx0, ry0, rx1, ry1)) in enumerate(detalles):
        I = recortes_full[nom]
        W, H = I.size
        crop = I.crop((int(rx0 * W), int(ry0 * H), int(rx1 * W), int(ry1 * H)))
        z = min((CW - 20) / crop.width, (CH - 36) / crop.height)
        zw, zh = max(1, round(crop.width * z)), max(1, round(crop.height * z))
        cz = crop.resize((zw, zh), Image.LANCZOS)

        row = idx // 2
        col_pair = (idx % 2) * 2
        for side, bg in enumerate([(24, 28, 36), (234, 237, 242)]):
            x0 = (col_pair + side) * CW
            y0 = 44 + row * CH
            dr.rectangle((x0, y0, x0 + CW - 2, y0 + CH - 2), fill=bg)
            S.paste(cz, (x0 + (CW - zw) // 2, y0 + 28 + (CH - 32 - zh) // 2), cz)
            tc = (230, 235, 245) if side == 0 else (25, 30, 38)
            dr.text((x0 + 8, y0 + 6), f'{tit} [{"oscuro" if side == 0 else "claro"}]', fill=tc)

    S.save(os.path.join(OUT_DIR, 'lupa_recortes.png'))
    print('Guardado lupa_recortes.png')


if __name__ == '__main__':
    recorta_todos()
