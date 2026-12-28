#!/usr/bin/env python3
"""Hoja de 8 cuadros (4x2) sobre verde puro -> textura transparente 4x2 para el juego.
Uso: python3 -I tools/recorta_efecto.py ENTRADA.jpg SALIDA.png [cuerpo=1] [huecos=0] [voltea]
  cuerpo: opacidad de las zonas que no son trazo claro (0 a 1); huecos: parte del cuerpo que se abre (0 a 1);
  voltea: espejo horizontal de cada cuadro.
Quita el verde, limpia el tinte del borde y reduce. No recoloca los cuadros."""
import sys
import numpy as np
from PIL import Image

ent, sal, lado = sys.argv[1], sys.argv[2], 384
op = dict(x.split('=') for x in sys.argv[3:] if '=' in x)
cuerpo, huecos, voltea = float(op.get('cuerpo', 1)), float(op.get('huecos', 0)), 'voltea' in sys.argv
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
rgb = np.clip(rgb, 0, 1)
if cuerpo < 1 or huecos:
    # claro = trazo de espuma, filo o nucleo: se conserva. El resto es cuerpo: se aligera y se agujerea.
    luz = rgb @ np.array([0.3, 0.59, 0.11])
    claro = np.clip((luz - 0.66) / 0.2, 0, 1)
    azar = np.random.default_rng(7)
    ruido = sum(np.asarray(Image.fromarray(azar.random((n * 2, n)).astype(np.float32)).resize((lado, lado), Image.BICUBIC)) * p
                for n, p in ((9, 0.6), (20, 0.4)))
    corte = np.quantile(ruido, huecos)
    lleno = np.tile(np.clip((ruido - corte) / 0.05 + 0.5, 0, 1), (2, 4)) if huecos else 1
    al = al * (claro + (1 - claro) * cuerpo * lleno)
if voltea:
    m = np.dstack([rgb, al]).reshape(2, lado, 4, lado, 4)[:, :, :, ::-1].reshape(2 * lado, 4 * lado, 4)
    rgb, al = m[..., :3], m[..., 3]
Image.fromarray((np.clip(np.dstack([rgb, al]), 0, 1) * 255 + 0.5).astype(np.uint8), 'RGBA').save(sal, optimize=True)
for i in range(8):                                  # aviso si un cuadro toca el borde de su celda
    y, x = i // 4 * lado, i % 4 * lado
    c = al[y:y + lado, x:x + lado]
    toca = [n for n, v in (('arriba', c[:2]), ('abajo', c[-2:]), ('izq', c[:, :2]), ('der', c[:, -2:])) if v.max() > 0.2]
    print(i + 1, 'cubre %.0f%%' % (100 * (c > 0.2).mean()), 'TOCA ' + ','.join(toca) if toca else '')
