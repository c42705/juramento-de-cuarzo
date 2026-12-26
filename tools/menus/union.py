"""Lamina con la combinacion de B y C: prueba/iconos_union.jpg"""
import os
from PIL import Image, ImageDraw
import importlib.util
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
e = importlib.util.spec_from_file_location('iconos', f'{R}/tools/menus/iconos.py'); ic = importlib.util.module_from_spec(e); e.loader.exec_module(ic)
P, E = ic.PESTANAS, ic.ELEMENTOS
ESTILOS = [('b_emblema', 'B', 'el que ya viste', 0), ('c_talla', 'C', 'el que ya viste', 0), ('d_contorno', 'D', 'B con el contorno claro de C', 1), ('d_union', 'E', 'redibujado: forma de C, color de B', 1)]
ESTILOS = [x for x in ESTILOS if os.path.exists(f'{R}/arte/iconos/{x[0]}/mapa_96.png')]
W, F = 1920, (12, 15, 22)
im = Image.new('RGB', (W, 2400), F); d = ImageDraw.Draw(im); y = 34
def t(x, y, s, px, c=(232, 226, 212), n=False, **k): d.text((x, y), s, font=ic.letra(px, n), fill=c, **k)
def pega(e, n, px, x, y): i = Image.open(f'{R}/arte/iconos/{e}/{n}_{px}.png').convert('RGBA'); im.paste(i, (x, y), i)
t(48, y, 'Iconos de los menús: combinación de B y C', 34, (255, 255, 255), True); y += 70
for e, l, q, g in ESTILOS:
    px = 96 if g else 48
    t(48, y, l, 30, (238, 204, 126), True); t(84, y + 8, q, 20, (150, 146, 138)); y += 48
    for i, n in enumerate(P + E):
        x = 48 + i * 131; pega(e, n, px, x + (96 - px) // 2, y)
        if g: t(x + 48, y + 102, ic.rotulo(n), 17, (170, 165, 155), anchor='ma')
    y += px + (44 if g else 26)
t(48, y, 'Tamaño real en la barra de pestañas (24 px) y en listas (32 px)', 24, (255, 255, 255), True); y += 48
for e, l, q, g in ESTILOS:
    d.rounded_rectangle((48, y, W - 48, y + 60), 6, fill=(17, 20, 28)); t(66, y + 14, l, 24, (238, 204, 126), True)
    x = 120
    for i, n in enumerate(P):
        a = n == 'atributos'; pega(e, n, 24, x, y + 18); t(x + 34, y + 15, ic.rotulo(n), 20, (255, 255, 255) if a else (160, 156, 148), a); x += 44 + int(d.textlength(ic.rotulo(n), font=ic.letra(20, a))) + 26
    for i, n in enumerate(E): pega(e, n, 32, 1420 + i * 66, y + 14)
    y += 70
suelo = Image.open(f'{R}/.pruebas/equipos/0460.jpg').crop((60, 200, 60 + W // 2, 330)) if os.path.exists(f'{R}/.pruebas/equipos/0460.jpg') else None
if suelo:
    y += 14; t(48, y, 'Sobre el juego', 24, (255, 255, 255), True); y += 46
    s = suelo.resize((W - 96, 247)); im.paste(s, (48, y)); k = [x for x in ESTILOS]
    for j, (e, l, q, g) in enumerate(k):
        yy = y + 8 + j * (240 // len(k)); t(66, yy + 10, l, 22, (238, 204, 126), True)
        for i, n in enumerate(P + E): pega(e, n, 48, 120 + i * 118, yy + 2)
    y += 262
im.crop((0, 0, W, y + 16)).save(f'{R}/prueba/iconos_union.jpg', quality=93); print(W, y)
