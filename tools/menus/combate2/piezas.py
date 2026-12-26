# Piezas del borrador de combate a partir de los marcos de hoy: python3 -I tools/menus/combate2/piezas.py (desde la raiz del juego)
from PIL import Image, ImageFilter
import shutil, os
O = 'prueba/combate2/'; os.makedirs(O, exist_ok=True)
m = Image.open('assets/ui/atb/atb_gauge_frame.png').convert('RGBA').rotate(90, expand=True)  # el marco de la ATB, tumbado
W, H = m.size; a = m.split()[3]; y = H // 2
fila = [a.getpixel((x, y)) < 40 for x in range(W)]
huecos = []; s = None
for x, v in enumerate(fila + [False]):
    if v and s is None: s = x
    if not v and s is not None:
        if x - s > 40: huecos.append((s, x))
        s = None
print('huecos', huecos, m.size)
# fuera los dos tabiques: las muescas pasan a dibujarse aparte, para poder poner cuatro
x0, x1 = huecos[0][0], huecos[-1][1]; c = (huecos[0][0] + huecos[0][1]) // 2
t = y
while a.getpixel((c, t)) < 40: t -= 1
b = y
while a.getpixel((c, b)) < 40: b += 1
for (p, q) in zip(huecos, huecos[1:]):
    col = m.crop((p[1] - 24, 0, p[1] - 14, H)).resize((q[0] - p[1] + 12, H))
    m.paste(col, (p[1] - 6, 0))
m.save(O + 'atb_marco.png'); print('hueco x', x0, x1, 'y', t, b)
