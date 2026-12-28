#!/usr/bin/env python3
"""Hoja de 8 cuadros (4x2) sobre verde puro -> textura transparente 4x2 para el juego.
Uso: python3 -I tools/recorta_efecto.py ENTRADA.jpg SALIDA.png [lado_celda]
Quita el verde, limpia el tinte del borde y reduce. No recoloca los cuadros."""
import sys
import numpy as np
from PIL import Image

ent, sal, lado = sys.argv[1], sys.argv[2], int(sys.argv[3]) if len(sys.argv) > 3 else 384
a = np.asarray(Image.open(ent).convert('RGB')).astype(np.float32) / 255
r, g, b = a[..., 0], a[..., 1], a[..., 2]
exceso = g - np.maximum(r, b)                       # 1 en el fondo, <=0 en el dibujo
alfa = 1 - np.clip((exceso - 0.04) / 0.62, 0, 1)
alfa[alfa < 0.06] = 0
base = np.maximum(alfa, 1e-3)[..., None]
color = (a - (1 - alfa[..., None]) * np.array([0, 1, 0], np.float32)) / base   # descuenta el fondo mezclado
color = np.clip(color, 0, 1)
color[..., 1] = np.minimum(color[..., 1], np.maximum(color[..., 0], color[..., 2]))
color[..., 1] = np.maximum(color[..., 1], np.minimum(color[..., 0], color[..., 2]))   # sin borde morado
pre = np.dstack([color * alfa[..., None], alfa])    # reduce con alfa premultiplicado: sin halos
canales = [np.asarray(Image.fromarray(pre[..., i]).resize((lado * 4, lado * 2), Image.BOX)) for i in range(4)]
al = np.clip(canales[3], 0, 1)
rgb = np.dstack(canales[:3]) / np.maximum(al, 1e-3)[..., None]
Image.fromarray((np.clip(np.dstack([rgb, al]), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(sal, optimize=True)
for i in range(8):                                  # aviso si un cuadro toca el borde de su celda
    y, x = i // 4 * lado, i % 4 * lado
    c = al[y:y + lado, x:x + lado]
    toca = [n for n, v in (('arriba', c[:2]), ('abajo', c[-2:]), ('izq', c[:, :2]), ('der', c[:, -2:])) if v.max() > 0.2]
    print(i + 1, 'cubre %.0f%%' % (100 * (c > 0.2).mean()), 'TOCA ' + ','.join(toca) if toca else '')
