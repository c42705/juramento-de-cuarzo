"""Adornos e iconos en pixel art de la propuesta de menus.   python3 -I tools/menus/arte.py [hoja.png]
Todo se dibuja aqui, pixel a pixel: iconos de 16x16 con la misma luz (arriba a la izquierda) y el mismo contorno, marcos de 9 cortes,
cursor, barra ATB, pedestal y accesorios de Sela. Los objetos salen de assets/icons, reducidos a 24, 32 y 48. Salida: prueba/menus/"""
import math, os, random, sys
from PIL import Image, ImageDraw, ImageFilter
R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); O = R + '/prueba/menus'
os.makedirs(O, exist_ok=True)
h = lambda s, a=255: (int(s[1:3], 16), int(s[3:5], 16), int(s[5:7], 16), a)
TINTA = h('#0a0c14')
# rampas: sombra, medio, luz
C = {k: [h(x) for x in v.split()] for k, v in dict(
    oro='#8a5a24 #cf9a45 #ffe39a', bronce='#4d331b #8c6233 #c99b5b', acero='#5f6b80 #a3b1c4 #f1f7ff', hierro='#272c38 #474f61 #7d899f', cuarzo='#1f7391 #52c5e2 #dcfcff',
    rojo='#8a1c2b #d63c48 #ff9c90', madera='#4a2c17 #7b4e28 #b07c46', verde='#1c7a3c #45c463 #bff7c2', morado='#57309a #9b62e6 #dcbdff', hueso='#a08f70 #dccda6 #fff8e0',
    azul='#22509f #3f8fe8 #aedcff', fuego='#b5400e #ff8a26 #ffe08a', tela='#2b3350 #48557e #7f90bd', piel='#b9795a #e8b48e #ffdcbc', pelo='#161b28 #2b3448 #4d5a76', nieve='#7fa6cc #c6e2f7 #ffffff').items()}

class Lienzo:
    def __init__(s, n=16, m=None): s.w, s.h = n, m or n; s.im = Image.new('RGBA', (s.w, s.h), (0, 0, 0, 0))
    def capa(s, rampa, f, bisel=True):
        """dibuja f(draw) en el tono medio y le da luz arriba-izquierda y sombra abajo-derecha"""
        m = Image.new('L', (s.w, s.h), 0); f(ImageDraw.Draw(m)); a = m.load(); o = s.im.load(); r = C[rampa]
        d = lambda x, y: 0 <= x < s.w and 0 <= y < s.h and a[x, y] > 0
        for y in range(s.h):
            for x in range(s.w):
                if d(x, y): o[x, y] = r[1] if not bisel else r[2] if not d(x - 1, y) or not d(x, y - 1) else r[0] if not d(x + 1, y) or not d(x, y + 1) else r[1]
        return s
    def pon(s, pts, c):
        o = s.im.load()
        for x, y in pts: o[x, y] = c if isinstance(c, tuple) else h(c)
        return s
    def fin(s, tinta=TINTA):
        a = s.im.load(); q = [(x, y) for y in range(s.h) for x in range(s.w) if a[x, y][3] == 0 and any(0 <= x + i < s.w and 0 <= y + j < s.h and a[x + i, y + j][3] > 200 and a[x + i, y + j] != tinta for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1)))]
        for p in q: a[p] = tinta
        return s.im
pol = lambda *p: (lambda d: d.polygon(p, fill=255)); lin = lambda *p, w=1: (lambda d: d.line(p, fill=255, width=w)); rec = lambda *b: (lambda d: d.rectangle(b, fill=255)); eli = lambda *b: (lambda d: d.ellipse(b, fill=255))
def aro(b, g):
    def f(d): d.ellipse(b, fill=255); d.ellipse((b[0] + g, b[1] + g, b[2] - g, b[3] - g), fill=0)
    return f
def varios(*fs):
    def f(d):
        for q in fs: q(d)
    return f

def espada(l, x=0, y=0, hoja='acero'):
    return l.capa(hoja, pol((12 + x, 1 + y), (14 + x, 1 + y), (14 + x, 3 + y), (7 + x, 10 + y), (5 + x, 8 + y))).capa('oro', lin(3 + x, 7 + y, 8 + x, 12 + y, w=2)).capa('madera', lin(2 + x, 13 + y, 4 + x, 11 + y, w=2)).pon([(1 + x, 14 + y), (2 + x, 14 + y), (1 + x, 13 + y)], C['oro'][2])
def iconos():
    I = {}; L = Lienzo
    # pestanas
    I['mapa'] = L().capa('hueso', pol((1, 3), (5, 1), (10, 3), (14, 1), (14, 12), (10, 14), (5, 12), (1, 14))).pon([(5, y) for y in range(2, 12)] + [(10, y) for y in range(4, 14)], C['hueso'][0]).pon([(3, 10), (4, 9), (6, 8), (7, 8), (8, 7)], C['madera'][1]).pon([(11, 5), (13, 5), (12, 6), (11, 7), (13, 7)], C['rojo'][1]).fin()
    I['bitacora'] = L().capa('rojo', rec(2, 1, 12, 13)).capa('hueso', rec(4, 12, 13, 13)).capa('rojo', rec(2, 1, 3, 14)).capa('oro', pol((8, 4), (10, 7), (8, 10), (6, 7))).pon([(11, 13), (11, 14)], C['azul'][1]).fin()
    I['objetos'] = L().capa('madera', pol((3, 6), (12, 6), (14, 11), (12, 14), (3, 14), (1, 11))).capa('madera', rec(4, 4, 11, 6)).capa('hueso', lin(5, 1, 10, 1, 11, 3)).capa('oro', rec(3, 7, 12, 8)).capa('oro', rec(6, 7, 9, 11)).pon([(7, 9), (8, 9)], TINTA).fin()
    I['atributos'] = L().capa('tela', pol((1, 14), (3, 10), (12, 10), (14, 14))).capa('piel', rec(5, 4, 10, 9)).capa('pelo', pol((3, 8), (3, 3), (6, 1), (10, 1), (12, 4), (12, 8), (11, 8), (10, 4), (7, 5), (5, 6), (4, 9))).pon([(6, 7), (9, 7)], TINTA).capa('oro', rec(7, 11, 8, 12)).fin()
    I['equipo'] = L().capa('azul', pol((1, 3), (6, 1), (11, 3), (11, 9), (6, 14), (1, 9))).capa('oro', rec(5, 3, 6, 11)).capa('oro', rec(3, 6, 9, 7)); espada(I['equipo'], 1, 0); I['equipo'] = I['equipo'].fin()
    I['habilidades'] = L().capa('morado', pol((8, 0), (10, 6), (15, 8), (10, 10), (8, 15), (6, 10), (0, 8), (6, 6))).capa('cuarzo', pol((8, 5), (11, 8), (8, 11), (5, 8))).pon([(3, 3), (12, 3), (3, 12), (12, 12)], C['morado'][2]).fin()
    I['forja'] = L().capa('hierro', pol((1, 5), (14, 5), (14, 7), (10, 9), (10, 11), (12, 12), (12, 14), (4, 14), (4, 12), (6, 11), (6, 9), (3, 8))).pon([(x, 5) for x in range(2, 14)], C['acero'][2]).pon([(7, 3), (9, 1), (11, 3), (6, 1), (12, 1)], C['fuego'][2]).pon([(8, 2), (10, 3), (5, 3)], C['fuego'][1]).fin()
    g = L(); g.capa('acero', varios(eli(3, 3, 12, 12), rec(7, 1, 8, 14), rec(1, 7, 14, 8), lin(3, 3, 12, 12, w=2), lin(12, 3, 3, 12, w=2))); g.capa('hierro', eli(5, 5, 10, 10)).capa('cuarzo', rec(7, 7, 8, 8)); I['sistema'] = g.fin()
    # subcategorias
    I['filo'] = espada(L()).fin()
    I['armadura'] = L().capa('acero', pol((1, 3), (5, 1), (10, 1), (14, 3), (14, 6), (11, 7), (11, 14), (4, 14), (4, 7), (1, 6))).pon([(6, 1), (7, 2), (8, 2), (9, 1), (6, 2), (9, 2), (7, 1), (8, 1)], TINTA).capa('oro', pol((8, 5), (10, 7), (8, 10), (5, 7))).pon([(5, 12), (6, 12), (7, 12), (8, 12), (9, 12), (10, 12)], C['acero'][0]).fin()
    I['reliquia'] = L().capa('oro', aro((2, 5, 13, 15), 2)).capa('cuarzo', pol((8, 0), (11, 3), (8, 7), (4, 3))).fin()
    I['todos'] = L().capa('oro', rec(1, 1, 6, 6)).capa('cuarzo', rec(9, 1, 14, 6)).capa('verde', rec(1, 9, 6, 14)).capa('morado', rec(9, 9, 14, 14)).fin()
    I['consumible'] = L().capa('rojo', eli(2, 5, 13, 15)).capa('nieve', rec(6, 3, 9, 6)).capa('madera', rec(6, 0, 9, 2)).pon([(4, 9), (4, 10), (5, 8)], C['rojo'][2]).pon([(x, 7) for x in range(5, 11)], C['rojo'][2]).fin()
    I['material'] = L().capa('cuarzo', pol((7, 0), (10, 4), (10, 13), (5, 13), (5, 4))).capa('cuarzo', pol((12, 5), (14, 8), (13, 14), (10, 14), (10, 8))).capa('morado', pol((3, 7), (5, 9), (5, 14), (1, 14), (1, 10))).capa('hierro', rec(1, 13, 14, 14)).fin()
    I['clave'] = L().capa('oro', aro((1, 1, 8, 8), 2)).capa('oro', lin(7, 7, 13, 13, w=2)).capa('oro', lin(13, 10, 11, 12)).capa('oro', lin(10, 7, 8, 9)).fin()
    # atributos
    I['pv'] = L().capa('rojo', varios(eli(1, 2, 8, 9), eli(7, 2, 14, 9), pol((1, 7), (14, 7), (8, 14), (7, 14)))).pon([(4, 4), (3, 5), (4, 5), (5, 4)], C['rojo'][2]).fin()
    I['atq'] = espada(L()).fin()
    I['def'] = L().capa('azul', pol((1, 2), (8, 1), (14, 2), (14, 8), (8, 15), (7, 15), (1, 8))).capa('acero', pol((4, 4), (8, 3), (11, 4), (11, 8), (8, 12), (7, 12), (4, 8))).fin()
    I['mag'] = L().capa('madera', lin(2, 14, 9, 7, w=2)).capa('morado', pol((11, 0), (15, 4), (11, 9), (7, 4))).pon([(3, 3), (4, 2), (4, 4), (5, 3), (13, 11), (12, 12), (14, 12), (13, 13)], C['morado'][2]).fin()
    I['vel'] = L().capa('madera', pol((5, 2), (10, 2), (10, 9), (14, 11), (14, 14), (4, 14), (5, 9))).capa('nieve', pol((0, 3), (5, 5), (5, 10), (3, 10), (2, 8), (1, 7), (1, 5))).capa('oro', rec(5, 2, 10, 3)).fin()
    I['res'] = L().capa('oro', aro((0, 3, 15, 12), 1), False).capa('cuarzo', pol((8, 0), (12, 7), (8, 15), (7, 15), (3, 7), (7, 0))).fin()
    # elementos
    I['fuego'] = L().capa('fuego', pol((8, 0), (9, 4), (12, 3), (14, 9), (12, 13), (8, 15), (4, 14), (1, 10), (3, 5), (5, 8))).capa('hueso', pol((8, 7), (10, 11), (8, 14), (6, 13), (5, 10))).fin()
    s = L(); s.capa('nieve', varios(lin(7, 1, 7, 14, w=2), lin(2, 4, 13, 11, w=2), lin(13, 4, 2, 11, w=2)), False).pon([(5, 2), (10, 2), (5, 13), (10, 13), (2, 6), (13, 6), (2, 9), (13, 9)], C['cuarzo'][1]).pon([(7, 7), (8, 7), (7, 8), (8, 8)], C['cuarzo'][1]); I['escarcha'] = s.fin()
    I['tormenta'] = L().capa('oro', pol((9, 0), (13, 0), (10, 5), (13, 6), (4, 15), (7, 9), (3, 8))).fin()
    I['sombra'] = L().capa('morado', varios(eli(1, 1, 14, 14), lambda d: d.ellipse((5, 0, 16, 10), fill=0))).pon([(11, 4), (9, 6), (13, 7)], C['morado'][2]).fin()
    I['cuarzo'] = L().capa('cuarzo', pol((8, 0), (12, 5), (11, 12), (8, 15), (4, 12), (3, 5))).pon([(8, y) for y in range(3, 13)], C['cuarzo'][2]).pon([(x, 6) for x in range(5, 11)], C['cuarzo'][2]).fin()
    I['fisico'] = L().capa('nieve', pol((1, 12), (6, 4), (14, 1), (9, 8), (2, 14))).pon([(4, 14), (7, 13), (10, 11), (13, 8), (14, 5)], C['acero'][1]).fin()
    I['cura'] = L().capa('verde', varios(rec(5, 1, 10, 14), rec(1, 5, 14, 10))).capa('hueso', varios(rec(7, 4, 8, 11), rec(4, 7, 11, 8)), False).fin()
    # senales
    I['sube'] = L().capa('verde', pol((7, 1), (8, 1), (14, 8), (10, 8), (10, 14), (5, 14), (5, 8), (1, 8))).fin()
    I['baja'] = L().capa('rojo', pol((5, 1), (10, 1), (10, 7), (14, 7), (8, 14), (7, 14), (1, 7), (5, 7))).fin()
    I['igual'] = L().capa('acero', varios(rec(2, 4, 13, 6), rec(2, 9, 13, 11))).fin()
    I['puesto'] = L().capa('oro', eli(0, 0, 15, 15)).capa('hierro', eli(2, 2, 13, 13)).pon([(4, 8), (5, 9), (6, 10), (7, 9), (8, 8), (9, 7), (10, 6), (11, 5), (4, 7), (5, 8), (6, 9), (7, 8), (8, 7), (9, 6), (10, 5), (11, 4)], C['oro'][2]).fin()
    I['candado'] = L().capa('acero', varios(eli(4, 1, 11, 10), lambda d: d.ellipse((6, 3, 9, 9), fill=0))).capa('oro', rec(2, 7, 13, 14)).pon([(7, 9), (8, 9), (7, 10), (8, 10), (7, 11), (8, 11), (7, 12)], TINTA).fin()
    I['principal'] = L().capa('oro', pol((8, 0), (10, 5), (15, 6), (11, 9), (12, 15), (8, 12), (3, 15), (4, 9), (0, 6), (5, 5))).fin()
    I['secundaria'] = L().capa('azul', pol((8, 1), (14, 8), (8, 14), (7, 14), (1, 8), (7, 1))).capa('nieve', pol((8, 5), (10, 8), (8, 10), (5, 8))).fin()
    I['hecha'] = L().capa('verde', lin(2, 8, 6, 12, 13, 3, w=3)).fin()
    I['aqui'] = L().capa('rojo', varios(eli(3, 0, 12, 9), pol((3, 6), (12, 6), (8, 15), (7, 15)))).capa('hueso', eli(6, 3, 9, 6)).fin()
    I['vacio'] = L().pon([(x, y) for x in range(2, 14) for y in (2, 13) if x % 3] + [(x, y) for y in range(2, 14) for x in (2, 13) if y % 3], C['hierro'][2]).pon([(5, 5), (6, 6), (7, 7), (8, 8), (9, 9), (10, 10), (10, 5), (9, 6), (8, 7), (7, 8), (6, 9), (5, 10)], C['hierro'][1]).fin()
    I['musica'] = L().capa('oro', varios(eli(1, 10, 6, 14), eli(8, 8, 13, 12), rec(5, 2, 6, 12), rec(12, 1, 13, 10), pol((5, 2), (13, 0), (13, 3), (5, 5)))).fin()
    I['voz'] = L().capa('hueso', pol((1, 2), (14, 2), (14, 10), (8, 10), (4, 14), (4, 10), (1, 10))).pon([(4, 6), (5, 6), (7, 6), (8, 6), (10, 6), (11, 6)], TINTA).fin()
    I['sonido'] = L().capa('acero', pol((1, 5), (4, 5), (8, 1), (8, 14), (4, 10), (1, 10))).capa('cuarzo', varios(lin(11, 5, 11, 10), lin(14, 3, 14, 12)), False).fin()
    I['imagen'] = L().capa('madera', rec(0, 1, 15, 14)).capa('azul', rec(2, 3, 13, 12), False).capa('verde', pol((2, 12), (6, 7), (9, 10), (11, 8), (13, 10), (13, 12)), False).pon([(10, 5), (11, 5), (10, 4), (11, 4)], C['oro'][2]).fin()
    I['reloj'] = L().capa('oro', eli(0, 0, 15, 15)).capa('hueso', eli(2, 2, 13, 13), False).pon([(7, 4), (7, 5), (7, 6), (7, 7), (8, 8), (9, 9), (10, 9)], TINTA).fin()
    I['camara'] = L().capa('hierro', rec(1, 4, 14, 13)).capa('hierro', rec(4, 2, 8, 4)).capa('cuarzo', eli(5, 5, 11, 11)).pon([(12, 5), (13, 5)], C['rojo'][2]).fin()
    I['letra'] = L().capa('hueso', varios(pol((6, 1), (9, 1), (14, 14), (11, 14), (10, 11), (5, 11), (4, 14), (1, 14)), lambda d: d.polygon([(7, 4), (8, 4), (9, 9), (6, 9)], fill=0))).fin()
    I['mando'] = L().capa('hierro', pol((3, 3), (12, 3), (15, 11), (13, 13), (10, 10), (5, 10), (2, 13), (0, 11))).pon([(3, 6), (4, 5), (4, 6), (4, 7), (5, 6)], C['hueso'][2]).pon([(11, 5)], C['verde'][1]).pon([(12, 6)], C['rojo'][1]).pon([(11, 7)], C['azul'][1]).pon([(10, 6)], C['morado'][1]).fin()
    I['bolsa'] = L().capa('madera', varios(eli(1, 5, 14, 15), pol((5, 1), (10, 1), (9, 6), (6, 6)))).capa('oro', rec(5, 5, 10, 6)).capa('oro', eli(5, 8, 10, 13)).fin()
    return I
# --- botones: mando y teclado
F = {'L': 'X....X....X....X....X....X....XXXX.', 'R': 'XXXX.X...XX...XXXXX.X.X..X..X.X...X', '1': '..X...XX....X....X....X....X...XXX.', '2': '.XXX.X...X....X...X...X...X...XXXXX', '3': 'XXXX.....X....X.XXX.....X....XXXXX.', '4': '...X...XX..X.X.X..X.XXXXX...X....X.',
     '5': 'XXXXXX....XXXX.....X....XX...X.XXX.', '6': '.XXX.X....X....XXXX.X...XX...X.XXX.', '7': 'XXXXX....X...X...X...X....X....X...', '8': '.XXX.X...XX...X.XXX.X...XX...X.XXX.', 'Q': '.XXX.X...XX...XX...XX.X.XX..X..XX.X', 'E': 'XXXXXX....X....XXXX.X....X....XXXXX', 'R_': '',
     '[': '.XXX..X....X....X....X....X....XXX.', ']': '.XXX....X....X....X....X....X..XXX.', 'F': 'XXXXXX....X....XXXX.X....X....X....', 'H': 'X...XX...XX...XXXXXXX...XX...XX...X',
     'J': '..XXX...X....X....X....X.X..X..XX..', 'K': 'X...XX..X.X.X..XX...X.X..X..X.X...X', 'G': '.XXX.X...XX....X.XXXX...XX...X.XXX.',
     'Z': 'XXXXX....X...X...X...X...X....XXXXX', 'C': '.XXXXX....X....X....X....X.....XXXX', 'X': 'X...XX...X.X.X...X...X.X.X...XX...X', 's': '......XXXXX.....XXX......XXXXXX....', 'c': '......XXXXX....X....X....X.....XXXX', 'M': 'X...XXX.XXX.X.XX.X.XX...XX...XX...X'}
def texto(im, x, y, t, c):
    a = im.load()
    for ch in t:
        for i, q in enumerate(F[ch]):
            if q == 'X' and i // 5 < 7: a[x + i % 5, y + i // 5] = c
        x += 6
def botones():
    B = {}
    for n, col, f in (('equis', '#7ec4ff', varios(lin(5, 5, 11, 11, w=2), lin(11, 5, 5, 11, w=2))), ('circulo', '#ff7f7f', aro((4, 4, 12, 12), 2)), ('cuadro', '#f29ad8', varios(rec(5, 5, 11, 11), lambda d: d.rectangle((7, 7, 9, 9), fill=0))), ('triangulo', '#6ee6b8', varios(pol((8, 3), (13, 11), (3, 11)), lambda d: d.polygon([(8, 7), (9, 9), (7, 9)], fill=0)))):
        l = Lienzo(17).capa('hierro', eli(0, 0, 16, 16)); l.capa('hierro', eli(2, 2, 14, 14), False); m = Image.new('L', (17, 17), 0); f(ImageDraw.Draw(m)); l.im.paste(h(col), (0, 0), m); B[n] = l.fin()
    for t in ('L1', 'R1', 'L2', 'R2'):
        l = Lienzo(19, 15).capa('acero' if t[1] == '1' else 'hierro', varios(rec(1, 1, 17, 13), rec(0, 3, 18, 12))); l.capa('hierro', rec(2, 2, 16, 11), False); texto(l.im, 4, 4, t, h('#ffffff')); B[t.lower()] = l.im
    for t, n in (('1', 1), ('2', 1), ('3', 1), ('4', 1), ('5', 1), ('6', 1), ('7', 1), ('8', 1), ('Q', 1), ('E', 1), ('R', 1), ('F', 1), ('H', 1), ('J', 1), ('K', 1), ('L', 1), ('M', 1), ('G', 1), ('[', 1), (']', 1), ('Esc', 3)):
        w = 6 * len(t) + 8; l = Lienzo(w, 16).capa('hueso', rec(0, 0, w - 1, 15)); l.capa('hueso', rec(2, 1, w - 3, 11), False); texto(l.im, 4 + (0 if n > 1 else 1), 3, t, h('#2a2018')); B['k' + {'[': 'abre', ']': 'cierra'}.get(t, t.lower())] = l.fin()
    w = 20; l = Lienzo(w, 16).capa('hueso', rec(0, 0, w - 1, 15)); l.capa('hueso', rec(2, 1, w - 3, 11), False).pon([(14, 3), (14, 4), (14, 5), (14, 6), (13, 6), (12, 6), (11, 6), (10, 6), (9, 6), (8, 6), (7, 6), (6, 6), (7, 5), (7, 7), (8, 4), (8, 8), (8, 5), (8, 7), (14, 7), (13, 7), (12, 7), (11, 7), (10, 7), (9, 7)], '#2a2018'); B['kintro'] = l.fin()
    l = Lienzo(17).capa('hierro', varios(rec(6, 1, 10, 15), rec(1, 6, 15, 10))); l.pon([(8, 3), (7, 4), (8, 4), (9, 4), (8, 13), (7, 12), (8, 12), (9, 12), (3, 8), (4, 7), (4, 8), (4, 9), (13, 8), (12, 7), (12, 8), (12, 9)], '#ffe39a'); B['cruceta'] = l.fin()
    for n_, inv in (('izq', 0), ('der', 1)):
        l = Lienzo(13, 17).capa('oro', pol((11, 1), (11, 15), (2, 8))); l.im = l.im.transpose(Image.FLIP_LEFT_RIGHT) if inv else l.im; B[n_] = l.fin()
    l = Lienzo(15, 17).capa('hueso', varios(eli(1, 0, 13, 9), rec(1, 5, 13, 12), eli(1, 7, 13, 16))).capa('fuego', pol((1, 6), (1, 3), (4, 0), (6, 0), (6, 6))).pon([(7, y) for y in range(0, 7)] + [(x, 7) for x in range(1, 14)], '#2a2018'); B['kclic'] = l.fin()
    l = Lienzo(38, 16).capa('hueso', rec(0, 0, 37, 15)); l.capa('hueso', rec(2, 1, 35, 11), False).pon([(x, 8) for x in range(10, 28)] + [(10, 7), (10, 6), (27, 7), (27, 6)], '#2a2018'); B['kesp'] = l.fin()
    l = Lienzo(24, 16)
    for x, y, p in ((8, 0, 'u'), (0, 8, 'l'), (8, 8, 'd'), (16, 8, 'r')): l.capa('hueso', rec(x, y, x + 6, y + 6))
    l.pon([(11, 2), (10, 3), (11, 3), (12, 3), (11, 12), (10, 11), (11, 11), (12, 11), (2, 11), (3, 10), (3, 11), (3, 12), (20, 11), (19, 10), (19, 11), (19, 12)], '#2a2018'); B['kflechas'] = l.im
    return B

def gema(im, cx, cy, r, montura=True):
    """cuarzo tallado con montura de oro"""
    d = ImageDraw.Draw(im); cz, au = C['cuarzo'], C['oro']; q = lambda k: [(cx, cy - k), (cx + k, cy), (cx, cy + k), (cx - k, cy)]
    if montura: d.polygon(q(r + 3), fill=TINTA); d.polygon(q(r + 2), fill=au[1]); d.line([(cx - r - 2, cy), (cx, cy - r - 2)], fill=au[2]); d.line([(cx + r + 2, cy), (cx, cy + r + 2)], fill=au[0])
    d.polygon(q(r + 1), fill=TINTA); d.polygon(q(r), fill=cz[1]); a = im.load()
    for y in range(-r, r + 1):
        for x in range(-r, r + 1):
            if abs(x) + abs(y) <= r: a[cx + x, cy + y] = cz[2] if x + y < -r * 0.3 or (x == 0 and y < 0) else cz[0] if x + y > r * 0.45 else cz[1]
    a[cx - max(1, r // 2), cy - 0] = (255, 255, 255, 255)
def marco(n, c, luz, medio, sombra, gemas=True, fino=False):
    """marco de 9 cortes: contorno, filete con luz, hueco y filete interior; esquinas con voluta y cuarzo"""
    im = Image.new('RGBA', (n, n), (0, 0, 0, 0)); d = ImageDraw.Draw(im); o = 3 if gemas else 0; e = n - 1 - o
    d.rectangle((o, o, e, e), outline=TINTA); d.rectangle((o + 1, o + 1, e - 1, e - 1), outline=medio); d.line([(o + 1, e - 1), (o + 1, o + 1), (e - 1, o + 1)], fill=luz)
    if not fino: d.rectangle((o + 2, o + 2, e - 2, e - 2), outline=sombra); d.line([(o + 2, e - 2), (o + 2, o + 2), (e - 2, o + 2)], fill=medio); d.line([(e - 1, o + 2), (e - 1, e - 1), (o + 2, e - 1)], fill=sombra)
    d.rectangle((o + 3, o + 3, e - 3, e - 3), outline=TINTA)
    if fino: return im
    d.rectangle((o + 6, o + 6, e - 6, e - 6), outline=sombra[:3] + (190,))
    a = im.load(); esq = lambda x, y: ((x, y), (n - 1 - x, y), (n - 1 - x, n - 1 - y), (x, n - 1 - y))
    if gemas:   # voluta en las cuatro esquinas; la luz de los filetes no se toca
        for x in range(o + 4, c - 2):
            for p in esq(x, o + 6) + esq(o + 6, x): a[p] = (0, 0, 0, 0)
        for (x, y), t in {(9, 9): medio, (10, 9): luz, (11, 9): medio, (12, 8): luz, (13, 8): medio, (14, 9): medio, (14, 10): sombra, (13, 11): sombra, (9, 10): luz, (9, 11): medio, (8, 12): luz, (8, 13): medio, (9, 14): medio, (10, 14): sombra, (11, 13): sombra, (11, 11): medio, (12, 12): luz}.items():
            for p in esq(x, y): a[p] = t
        for x, y in esq(5, 5): gema(im, x, y, 2)
    return im
def piezas():
    P = {}; au, br, hi, cz = C['oro'], C['bronce'], C['hierro'], C['cuarzo']
    P['marco'] = marco(48, 18, br[2], br[1], br[0]); P['marco_oro'] = marco(48, 18, au[2], au[1], au[0])
    P['fila'] = marco(24, 8, hi[1], br[0], hi[0], False, True)
    # fila elegida: doble filete de oro encendido y remates en punta
    f = Image.new('RGBA', (32, 32), (0, 0, 0, 0)); d = ImageDraw.Draw(f); d.rectangle((0, 0, 31, 31), outline=TINTA); d.rectangle((1, 1, 30, 30), outline=au[2]); d.rectangle((2, 2, 29, 29), outline=au[1]); d.rectangle((3, 3, 28, 28), outline=h('#3a2208')); a = f.load()
    for sx in (0, 1):
        for sy in (0, 1):
            m = lambda x, y: (31 - x if sx else x, 31 - y if sy else y)
            for p in ((0, 0), (1, 0), (0, 1), (2, 0), (0, 2), (1, 1)): a[m(*p)] = (0, 0, 0, 0)
            for p in ((3, 0), (2, 1), (1, 2), (0, 3)): a[m(*p)] = TINTA
            for p in ((3, 1), (2, 2), (1, 3)): a[m(*p)] = au[2]
            for p in ((5, 5), (6, 4), (4, 6), (5, 4), (4, 5), (4, 4), (3, 3)): a[m(*p)] = au[2] if p != (4, 4) else (255, 255, 255, 255)
    P['fila_sel'] = f
    # cursor: punta de lanza de cuarzo, cuatro cuadros de brillo
    K = Image.new('RGBA', (26 * 4, 17), (0, 0, 0, 0))
    for k in range(4):
        l = Lienzo(26, 17); l.capa('oro', pol((1, 8), (4, 4), (10, 6), (10, 10), (4, 12))).capa('oro', varios(rec(9, 3, 11, 13))).capa('cuarzo', pol((12, 4), (24, 8), (12, 12))); l.pon([(x, 8) for x in range(13, 23)], cz[2]); b = l.fin(); q = b.load()
        for i in range(3):
            x = 12 + k * 4 + i
            for y in range(17):
                if x < 26 and q[x, y][3] and q[x, y] != TINTA: q[x, y] = (255, 255, 255, 255)
        K.paste(b, (26 * k, 0))
    P['cursor'] = K
    # estandarte de la pestana activa
    t = Image.new('RGBA', (48, 40), (0, 0, 0, 0)); d = ImageDraw.Draw(t); d.polygon([(1, 0), (46, 0), (46, 29), (24, 34), (23, 34), (1, 29)], fill=h('#4a3012')); 
    for y in range(0, 30): d.line([(2, y), (45, y)], fill=tuple(int(u + (v - u) * y / 30) for u, v in zip(h('#2b1c10'), h('#8a5c1f'))))
    d.polygon([(2, 29), (45, 29), (24, 33), (23, 33)], fill=h('#8a5c1f')); d.line([(1, 0), (1, 29), (23, 34), (24, 34), (46, 29), (46, 0)], fill=au[2]); d.line([(0, 0), (0, 30), (23, 35), (24, 35), (47, 30), (47, 0)], fill=TINTA); d.line([(3, 0), (3, 27), (23, 31), (24, 31), (44, 27), (44, 0)], fill=au[0]); P['pestana'] = t
    j = Image.new('RGBA', (17, 17), (0, 0, 0, 0)); gema(j, 8, 8, 4); P['gema'] = j
    j = Image.new('RGBA', (11, 11), (0, 0, 0, 0)); gema(j, 5, 5, 2); P['gemita'] = j
    # filete separador
    s = Image.new('RGBA', (120, 13), (0, 0, 0, 0)); a = s.load()
    for x in range(120):
        k = 1 - abs(x - 59.5) / 60; al = int(255 * min(1, k * 2.2)); a[x, 6] = au[1][:3] + (al,)
        if k > 0.35: a[x, 5] = au[2][:3] + (int(al * .8),); a[x, 7] = TINTA[:3] + (al,)
    for q in (40, 79):
        for i, j_ in ((0, -2), (-1, -1), (0, -1), (1, -1), (-2, 0), (-1, 0), (0, 0), (1, 0), (2, 0), (-1, 1), (0, 1), (1, 1), (0, 2)): a[q + i, 6 + j_] = au[2] if i + j_ < 0 else au[1]
    gema(s, 60, 6, 3); P['filete'] = s
    return P
def atb():
    """barra ATB: cuatro cargas (el juego guarda hasta 4), en el mismo bronce que la barra de vida"""
    P = {}; br, au = C['bronce'], C['oro']; n, cw, ch, sk, gap = 4, 27, 10, 5, 3; x0, y0 = 20, 7; W = x0 + n * (cw + gap) + 17; H = ch + 14
    im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); d = ImageDraw.Draw(im); m = H // 2
    ext = [(7, m), (16, 1), (W - 17, 1), (W - 8, m), (W - 17, H - 2), (16, H - 2)]
    d.polygon(ext, fill=h('#1b1e29')); d.line(ext + [ext[0]], fill=TINTA, width=3); d.line([(8, m), (16, 2), (W - 17, 2), (W - 9, m)], fill=br[2]); d.line([(W - 9, m), (W - 17, H - 3), (16, H - 3), (8, m)], fill=br[0]); d.line([(10, m), (17, 3), (W - 18, 3), (W - 11, m)], fill=br[1]); d.line([(W - 11, m), (W - 18, H - 4), (17, H - 4), (10, m)], fill=br[1])
    rnd = random.Random(4)
    for _ in range(40): x, y = rnd.randrange(20, W - 20), rnd.choice((4, 5, H - 6, H - 5)); im.putpixel((x, y), h(rnd.choice(('#252938', '#13161f', '#2f3446'))))
    celdas = []
    for i in range(n):
        x = x0 + i * (cw + gap); q = [(x + sk, y0), (x + cw, y0), (x + cw - sk, y0 + ch - 1), (x, y0 + ch - 1)]; g = [(x + sk - 2, y0 - 2), (x + cw + 3, y0 - 2), (x + cw - sk + 2, y0 + ch + 1), (x - 3, y0 + ch + 1)]
        d.polygon(g, fill=TINTA); d.line([g[3], g[0], g[1]], fill=br[2]); d.line([g[1], g[2], g[3]], fill=br[0]); d.polygon(q, fill=(0, 0, 0, 0)); celdas.append((x, y0, cw, ch))
    ap = im.copy(); gema(im, 9, m, 5); gema(im, W - 10, m, 5); P['atb_marco_on'] = im; cz_ = C['cuarzo']; C['cuarzo'] = [h('#1c2233'), h('#323c54'), h('#5f6d8c')]; gema(ap, 9, m, 5); gema(ap, W - 10, m, 5); C['cuarzo'] = cz_; P['atb_marco'] = ap
    # dentro de cada celda: hueco vacio, cargando y carga lista
    def celda(f):
        c = Image.new('RGBA', (cw, ch), (0, 0, 0, 0)); a = c.load()
        for y in range(ch):
            o = round(sk * (1 - y / (ch - 1)))
            for x in range(o, cw - sk + o): a[x, y] = f(x - o, y, x)
        return c
    P['atb_vacio'] = celda(lambda u, y, x: h('#05070c') if y < 2 or u < 1 else h('#121826') if y > ch - 3 else h('#0b0f19') if (u + y) % 6 else h('#151c2c'))
    def carga(u, y, x): k = y / (ch - 1); b = (h('#2a6a9c'), h('#3a8cc2'), h('#4ba6d8'), h('#3683b6'), h('#1f5580'))[min(4, int(k * 5))]; return h('#58b4d8') if (x * 2 + y * 3) % 19 == 0 else b
    P['atb_carga'] = celda(carga)
    def llena(u, y, x):
        k = min(4, int(y / (ch - 1) * 5)); b = (h('#a7f3ff'), h('#e9feff'), h('#8ceaff'), h('#4fcbec'), h('#2a9ccc'))[k]; v = (u + y) % 15
        return h('#ffffff') if v == 0 or (k == 1 and v < 4) else h('#c9f9ff') if v == 1 and k > 1 else b
    P['atb_llena'] = celda(llena); P['atb_gasto'] = celda(lambda u, y, x: (h('#ffe9a8'), h('#fff8dc'), h('#ffcf5e'), h('#f0a52c'), h('#c2711a'))[min(4, int(y / (ch - 1) * 5))])
    P['atb_falta'] = celda(lambda u, y, x: h('#e0485a') if (x + y) % 6 < 3 else h('#4a121c'))
    # coste: el mismo tramo inclinado de la barra, en pequeno (11x8)
    for n_, r in (('lleno', C['cuarzo']), ('vacio', C['hierro']), ('falta', C['rojo'])):
        l = Image.new('RGBA', (11, 8), (0, 0, 0, 0)); o = l.load()
        for y in range(8):
            x0 = round((7 - y) * 3 / 7)
            for x in range(x0, x0 + 8): b = x in (x0, x0 + 7) or y in (0, 7); o[x, y] = TINTA if b else (h('#0b0f19') if n_ == 'vacio' else r[2] if y < 3 else r[1] if y < 5 else r[0])
            if n_ == 'vacio' and 0 < y < 7: o[x0 + 1, y] = o[x0 + 6, y] = r[1]
        for x in range(4, 10): 
            if n_ == 'vacio': o[x, 1] = r[2]; o[x - 3, 6] = r[1]
        P['coste_' + n_] = l
    # ficha de habilidad: marco de 36 con hueco de 24
    for n_, r in (('lista', au), ('espera', C['hierro'])):
        L_ = 36; f = Image.new('RGBA', (L_, L_), (0, 0, 0, 0)); d = ImageDraw.Draw(f); e = L_ - 1; oc = lambda k: [(k + 5, k), (e - k - 5, k), (e - k, k + 5), (e - k, e - k - 5), (e - k - 5, e - k), (k + 5, e - k), (k, e - k - 5), (k, k + 5)]
        d.polygon(oc(0), fill=TINTA); d.polygon(oc(1), fill=r[1]); d.line(oc(1)[6:] + oc(1)[:3], fill=r[2]); d.line(oc(1)[2:7], fill=r[0]); d.polygon(oc(3), fill=TINTA); d.polygon(oc(4), fill=r[0]); d.rectangle((5, 5, e - 5, e - 5), fill=TINTA); d.rectangle((6, 6, e - 6, e - 6), fill=(0, 0, 0, 0))
        if n_ == 'lista':
            for x, y in ((18, 2), (18, e - 2), (2, 18), (e - 2, 18)): f.putpixel((x, y), C['cuarzo'][2]); [f.putpixel((x + i, y + j), C['cuarzo'][1]) for i, j in ((1, 0), (-1, 0), (0, 1), (0, -1))]
        P['ficha_' + n_] = f
    # vida de Sela (un remate) y del jefe (dos), a juego
    for n_, W2, dos in (('vida', 150, 0), ('jefe', 236, 1)):
        H2 = 22; v = Image.new('RGBA', (W2, H2), (0, 0, 0, 0)); d = ImageDraw.Draw(v); m = H2 // 2; z = 13 if dos else 2; q = lambda t: ([(6 + t, m)] if dos else []) + [(z + t // 2, 3 + t), (W2 - 13 - t // 2, 3 + t), (W2 - 6 - t, m), (W2 - 13 - t // 2, H2 - 4 - t), (z + t // 2, H2 - 4 - t)]
        d.polygon(q(0), fill=h('#1b1e29')); d.line(q(0) + [q(0)[0]], fill=TINTA, width=3); p = q(1); k = 1 if dos else 0; d.line(p + [p[0]], fill=br[1]); d.line(p[:k + 3], fill=br[2]); d.line(p[k + 2:] + ([p[0]] if dos else []), fill=br[0])
        p = q(3); d.polygon(p, fill=(0, 0, 0, 0)); d.line(p + [p[0]], fill=TINTA); gema(v, W2 - 8, m, 4)
        if dos: gema(v, 7, m, 4)
        P[n_ + '_marco'] = v
    P['_celdas'] = celdas
    return P
def escenario():
    """hornacina de Sela a su misma escala: vidriera de cuarzo que la recorta a contraluz, jambas, velas del juego y tarima con runas. Pies en (70, 163)"""
    W, H = 140, 180; im = Image.new('RGBA', (W, H), (0, 0, 0, 0)); a = im.load(); cx = W / 2 - .5; S = [h(x) for x in ('#0e111a', '#1a1f2d', '#272e40', '#38425a', '#566382', '#8592ad')]; cy = 74; mez = lambda p, q, t: tuple(int(u + (v - u) * t) for u, v in zip(p, q))
    cz = [h(x) for x in ('#0a1220', '#0f2138', '#153a5c', '#1f5c86', '#2f8db4', '#63c6df', '#b7f1fa', '#f2ffff')]; vi = [h(x) for x in ('#0c0d1c', '#17173a', '#28265c', '#3d3a86', '#5b57b4', '#8d8ae0')]; am = [h(x) for x in ('#140d0a', '#3a2210', '#6a3f16', '#a86a24', '#dc9c3e', '#ffd987')]
    B4 = (0, 8, 2, 10, 12, 4, 14, 6, 3, 11, 1, 9, 15, 7, 13, 5)
    for y in range(3, 166):
        for x in range(W):
            dx, dy = x - cx, y - 62; r = math.hypot(dx, dy); arco = y < 62
            if (r > 62 if arco else abs(dx) > 61.5): continue
            if (r > 50 if arco else abs(dx) > 49.5):   # piedra
                if arco: an = (math.atan2(dy, dx) + math.pi) * 6.4; f = an - int(an); c = S[0] if f < .1 else S[4] if f < .2 else S[2 + int(an) % 2]
                else: v = (y - 62) % 13; n = (y - 62) // 13; c = S[0] if v == 0 else S[4] if v == 1 else S[1] if v == 12 else S[2 + n % 2]
                k = r if arco else abs(dx); c = S[5] if k > 60.6 else S[0] if k < 51.2 else S[4] if k < 52.4 and dx > 0 else c
                if arco and abs(dx) < 6 and y < 16: c = am[4] if abs(dx) + abs(y - 8) < 4 else am[1] if abs(dx) + abs(y - 8) < 6 else c
                a[x, y] = c; continue
            # vidriera: rombo de cuarzo tallado y rayos de vidrio alrededor
            ux, uy = dx, y - cy; D = abs(ux) / 27 + abs(uy) / 44; an = (math.atan2(uy / 1.5, ux) + math.pi) / math.tau * 16; fa = an - int(an); sec = int(an); R_ = math.hypot(ux, uy / 1.35); esc = math.hypot(ux, uy)
            plomo = abs(D - 1) < .055 or (D > 1 and (min(fa, 1 - fa) * R_ < 1.35 and D > 1.05)) or (D > 1 and abs(R_ - 39) < .8) or (D < 1 and (abs(D - .52) < .035 or (D > .52 and (abs(ux) < .6 or abs(uy) < .6 or abs(abs(ux) / 27 - abs(uy) / 44) < .02))))
            luz = max(0, 1 - max(0, y - 96) / 62) * max(.22, 1 - esc / 92); d = (B4[(y % 4) * 4 + x % 4] / 16 - .5) * .9
            if D < 1: q = 6.2 if D < .52 and ux + uy * .6 < 0 else 5.3 if D < .52 else 5.6 if ux < 0 and uy < 0 else 4.7 if uy < 0 else 4.3 if ux < 0 else 3.5; pal = cz
            else: pal = am if (sec % 4 == 1 and R_ > 39) else vi if sec % 2 else cz; q = (4.4 if R_ < 39 else 3.6) + (sec % 3) * .25
            v = q * (.35 + .75 * luz) + d; c = pal[max(0, min(len(pal) - 1, int(round(v))))]
            if plomo: c = h('#070910') if luz < .55 else h('#0b1220')
            if y > 146: c = mez(c, h('#070910'), min(1, (y - 146) / 16))
            if (abs(r - 50) < 1.2 if arco else abs(dx) > 48.4): c = h('#06070c')
            a[x, y] = c
    d = ImageDraw.Draw(im)
    # capiteles y basas
    for sx in (-1, 1):
        for y, w_, c in ((59, 15, S[4]), (60, 15, S[3]), (61, 15, S[2]), (62, 13, S[0]), (150, 14, S[4]), (151, 14, S[3]), (152, 16, S[4]), (153, 16, S[3]), (154, 16, S[2]), (155, 16, S[2])):
            x0 = round(cx + sx * 56 - w_ / 2); d.line([(x0, y), (x0 + w_, y)], fill=c)
    # tarima de dos escalones
    X = W // 2
    for rx, ry, y, alt in ((66, 12, 163, 5), (54, 9, 158, 5)):
        d.ellipse((X - rx - 1, y - ry + alt - 1, X + rx, y + ry + alt), fill=TINTA)
        for x in range(X - rx, X + rx):
            yy = y + ry * math.sqrt(max(0, 1 - ((x + .5 - X) / rx) ** 2))
            for q in range(int(yy), int(yy) + alt): 
                if q < H: a[x, q] = S[0] if (x + rx) % 18 == 0 else am[3] if q == int(yy) + 1 and rx > 60 else S[3] if q - int(yy) < 2 else S[1]
        d.ellipse((X - rx, y - ry, X + rx - 1, y + ry), fill=S[3], outline=S[5]); d.ellipse((X - rx + 3, y - ry + 2, X + rx - 4, y + ry - 2), fill=S[2], outline=am[2])
    for i in range(28): an = i / 28 * math.tau; x, y = X + 46 * math.cos(an), 158 + 6.2 * math.sin(an); d.line([(x - 1, y), (x + (i % 2), y)], fill=C['cuarzo'][1] if i % 2 else am[4])
    d.ellipse((X - 38, 158 - 5, X + 37, 158 + 5), outline=C['cuarzo'][0])
    at = Image.open(R + '/assets/world/interior.png').convert('RGBA'); t = open(R + '/src/data/interiorAtlas.ts').read(); import re
    caja = lambda n: (lambda b: at.crop((b[0], b[1], b[0] + b[2], b[1] + b[3])))([int(v) for v in re.search(r'\b' + n + r': \[([^\]]+)\]', t).group(1).split(',')])
    v = caja('velas'); im.alpha_composite(v, (3, 166 - v.height + 4)); im.alpha_composite(v.transpose(Image.FLIP_LEFT_RIGHT), (W - 3 - v.width, 166 - v.height + 4))
    aro_ = Image.new('RGBA', (W, H), (0, 0, 0, 0)); dd = ImageDraw.Draw(aro_); dd.ellipse((X - 47, 151, X + 46, 165), outline=C['cuarzo'][2]); dd.ellipse((X - 45, 152, X + 44, 164), outline=C['cuarzo'][1]); dd.ellipse((X - 38, 153, X + 37, 163), outline=C['cuarzo'][1])
    return {'sela_escena': im, 'sela_aro': aro_, 'pendon': caja('pendon_azul') if 'pendon_azul' in t else caja('pendon')}, at
def accesorios():
    """lo que se le ve puesto a Sela, a la misma escala que su dibujo (1 pixel = 1 pixel)"""
    A = {}; L = Lienzo
    A['ember_ring'] = L(5).pon([(1, 0), (2, 0), (3, 0), (0, 1), (4, 1), (0, 2), (4, 2), (1, 3), (2, 3), (3, 3)], C['oro'][2]).pon([(2, 0), (1, 1), (2, 1), (3, 1)], C['fuego'][1]).pon([(2, 1)], C['fuego'][2]).im
    a = L(9, 9).capa('nieve', pol((8, 6), (0, 0), (0, 2), (1, 3), (1, 4), (3, 5), (3, 6), (8, 8))); a.pon([(7, 7), (8, 7), (8, 8), (7, 6)], C['oro'][1]); A['swift_boots'] = a.fin()
    A['miner_lamp'] = L(9, 13).capa('oro', varios(rec(3, 2, 5, 3), rec(2, 4, 6, 4), rec(2, 10, 6, 11))).capa('fuego', rec(3, 5, 5, 9)).pon([(4, 6), (4, 7)], '#fffbe0').pon([(4, 0), (4, 1)], C['oro'][0]).fin()
    A['summit_bell'] = L(9, 11).capa('nieve', pol((4, 1), (6, 4), (7, 8), (1, 8), (2, 4))).pon([(4, 0)], C['oro'][2]).pon([(1, 8), (2, 8), (3, 8), (4, 8), (5, 8), (6, 8), (7, 8)], C['cuarzo'][1]).pon([(4, 9)], C['oro'][2]).fin()
    A['amber_heart'] = L(11, 12).pon([(1, 0), (2, 1), (3, 2), (9, 0), (8, 1), (7, 2)], C['oro'][1]).capa('fuego', pol((2, 3), (4, 3), (5, 4), (6, 3), (8, 3), (9, 5), (5, 10), (1, 5))).pon([(3, 4), (3, 5)], '#fff6d0').fin()
    A['salt_shell'] = L(10, 11).capa('hueso', pol((4, 1), (7, 2), (8, 5), (6, 9), (4, 10), (2, 8), (1, 4))).pon([(4, 4), (5, 4), (6, 5), (5, 6), (4, 6), (3, 5)], C['rojo'][2]).pon([(4, 5), (5, 5)], C['madera'][1]).pon([(4, 0)], C['madera'][1]).fin()
    return A
def hechizos_nuevos():
    """cuatro habilidades usaban el icono de otra: variantes propias a 128, con la misma factura que las demas"""
    b = lambda n: Image.open(f'{R}/assets/ui/atb/icon_{n}.png').convert('RGB'); from PIL import ImageChops as X, ImageEnhance as M; N = {}
    e = b('ember'); im = Image.new('RGB', (128, 128), (34, 10, 8)); q = [(66, 0, 62), (84, 22, 40), (112, 40, 14)]
    for n_, x, y in q: g = e.resize((n_, n_), Image.LANCZOS); im = X.lighter(im, X.offset(Image.new('RGB', (128, 128)), 0)) ; t = Image.new('RGB', (128, 128)); t.paste(g, (x, y)); im = X.lighter(im, t)
    N['inferno_wave'] = im
    im = Image.new('RGB', (128, 128), (8, 20, 40)); d = ImageDraw.Draw(im)
    for x, w_, y in ((4, 30, 52), (94, 30, 46), (28, 34, 26), (64, 34, 14)):
        m = x + w_ // 2; d.polygon([(x, 124), (x, y + 20), (m, y), (x + w_, y + 20), (x + w_, 124)], fill=(70, 160, 214)); d.polygon([(x, 124), (x, y + 20), (m, y), (m, 124)], fill=(172, 232, 250)); d.polygon([(x + 5, 116), (x + 5, y + 26), (m - 5, y + 14), (m - 5, 116)], fill=(224, 250, 255)); d.line([(x, 124), (x, y + 20), (m, y), (x + w_, y + 20), (x + w_, 124)], fill=(12, 44, 82), width=4)
    d.rectangle((0, 112, 127, 127), fill=(206, 240, 252)); N['ice_wall'] = im
    im = Image.new('RGB', (128, 128), (14, 14, 34)); d = ImageDraw.Draw(im); rnd = random.Random(3)
    for i in range(8):
        an = i * math.tau / 8 + .2; p = [(64, 64)]
        for r in (20, 38, 58): p.append((64 + r * math.cos(an + rnd.uniform(-.28, .28)), 64 + r * math.sin(an + rnd.uniform(-.28, .28))))
        d.line(p, fill=(86, 150, 255), width=11); d.line(p, fill=(214, 240, 255), width=5)
    im = X.lighter(im, im.filter(ImageFilter.GaussianBlur(7))); d = ImageDraw.Draw(im); d.ellipse((46, 46, 82, 82), fill=(255, 246, 180)); d.ellipse((52, 52, 76, 76), fill=(255, 255, 255)); N['shock_burst'] = im
    im = Image.new('RGB', (128, 128), (14, 6, 26)); d = ImageDraw.Draw(im); d.ellipse((18, 18, 110, 110), fill=(196, 120, 255)); im = X.lighter(im.filter(ImageFilter.GaussianBlur(9)), im); d = ImageDraw.Draw(im); d.ellipse((22, 22, 106, 106), fill=(250, 226, 255)); d.ellipse((27, 25, 109, 107), fill=(6, 2, 12)); d.ellipse((92, 28, 104, 40), fill=(255, 255, 255)); N['abyssal_eclipse'] = im
    return N
def objetos():
    S = {}
    def saca(ruta, lados, borde=True):
        im = (ruta if not isinstance(ruta, str) else Image.open(ruta)).convert('RGBA')
        if isinstance(ruta, str) and 'potion_major' in ruta:   # la mayor se confundia con la menor: vidrio violeta
            H_, S_, V_ = im.convert('RGB').convert('HSV').split(); T_ = Image.merge('HSV', (H_.point(lambda v: 205 if v < 14 or v > 235 else v), S_, V_.point(lambda v: min(255, int(v * 1.15))))).convert('RGB'); T_.putalpha(im.getchannel('A')); im = T_
        b = im.getchannel('A').point(lambda v: 255 if v > 40 else 0).getbbox(); im = im.crop(b); r = {}
        for n in lados:
            k = (n - (2 if borde else 0)) / max(im.size); q = im.resize((max(1, round(im.width * k)), max(1, round(im.height * k))), Image.LANCZOS).filter(ImageFilter.UnsharpMask(0.8, 90, 0)); al = q.getchannel('A').point(lambda v: 255 if v > 110 else 0)
            p = q.convert('RGB').point(lambda v: min(255, int(v * 1.12 + 8))).quantize(28, dither=0).convert('RGBA'); p.putalpha(al); l = Lienzo(n); l.im.paste(p, ((n - q.width) // 2, (n - q.height) // 2), p); r[n] = l.fin() if borde else l.im
        return r
    for d, pre in (('assets/icons', ''), ('assets/ui/atb', '')):
        for f in sorted(os.listdir(f'{R}/{d}')):
            if d.endswith('atb') and not f.startswith('icon_'): continue
            for n, im in saca(f'{R}/{d}/{f}', (24, 32, 48), not f.startswith('icon_')).items(): S[f'{f[:-4]}_{n}'] = im
    # tres objetos usaban el dibujo de otro: el catalizador (astilla), el nucleo de veta (esquirla del sello) y la corona (la regalia)
    def tinte(n, f):
        im = Image.open(f'{R}/assets/icons/{n}.png').convert('RGBA'); a = im.load()
        for y in range(im.height):
            for x in range(im.width):
                r, g, b, al = a[x, y]
                if al: a[x, y] = f(max(r, g, b) / 255, x / im.width, y / im.height) + (al,)
        return im
    def rampa(cs, v): v = max(0, min(.999, v)) * (len(cs) - 1); i = int(v); return tuple(int(u + (w - u) * (v - i)) for u, w in zip(cs[i], cs[i + 1]))
    ele = ([(70, 14, 6), (236, 92, 20), (255, 230, 140)], [(66, 10, 40), (214, 50, 120), (255, 200, 220)], [(34, 10, 66), (132, 60, 226), (232, 200, 255)]); nuc = [(44, 16, 4), (164, 78, 12), (248, 172, 52), (255, 246, 200)]
    def tres(v, x, y): t = max(0, min(1.999, (x * .35 + y * .8) * 1.9 - .1)); i = int(t); k = max(0, min(1, (t - i - .35) / .3)); p, q = rampa(ele[i], v), rampa(ele[min(2, i + 1)], v); return tuple(int(m + (n - m) * k) for m, n in zip(p, q))
    for k, im in (('elemental_catalyst', tinte('item_crystal_splinter', tres)), ('vein_core', tinte('item_crystal_shard_main', lambda v, x, y: rampa(nuc, v)))):
        for n, q in saca(im, (24, 32, 48)).items(): S[f'item_{k}_{n}'] = q
    for k, im in hechizos_nuevos().items():
        for n, q in saca(im, (24, 32, 48), False).items(): S[f'icon_{k}_{n}'] = q
    return S
if __name__ == '__main__':
    I, B, P = iconos(), botones(), {**piezas(), **atb()}; cel = P.pop('_celdas'); E, at = escenario(); A = accesorios(); Ob = objetos()
    for pre, D in (('i_', I), ('b_', B), ('', P), ('', E), ('a_', A), ('o_', Ob)):
        for k, im in D.items(): im.save(f'{O}/{pre}{k}.png', optimize=True)
    cara = Image.open(R + '/assets/ui/portrait_merchant.png').convert('RGB').crop((170, 50, 694, 574)).resize((56, 56), Image.LANCZOS).filter(ImageFilter.UnsharpMask(1, 110, 0)).point(lambda v: min(255, int(v * 1.22 + 8))).quantize(26, dither=0).convert('RGB'); cara.save(O + '/mercader.png')   # el retrato pintado, llevado al pixel de los marcos
    import json; json.dump({pre + k: im.size for pre, D in (('i_', I), ('b_', B), ('', P), ('', E)) for k, im in D.items()}, open(R + '/tools/menus/tam.json', 'w'))   # tamanos, para escalarlos a multiplos exactos en la pagina
    print('celdas ATB', cel, 'marco', P['atb_marco'].size, '| iconos', len(I), 'botones', len(B), 'piezas', len(P) + len(E), 'objetos', len(Ob))
    if len(sys.argv) > 1:
        W = 1500; H = Image.new('RGB', (W, 1500), (44, 48, 62)); x = y = 8; alto = 0
        for D, z in ((I, 3), (B, 3), (A, 5), (P, 3), (E, 2), ({k: v for k, v in Ob.items() if k.endswith('_32')}, 2)):
            for k, im in D.items():
                q = im.resize((im.width * z, im.height * z), 0)
                if x + q.width > W: x = 8; y += alto + 8; alto = 0
                H.paste(q, (x, y), q); x += q.width + 8; alto = max(alto, q.height)
            x = 8; y += alto + 14; alto = 0
        H.crop((0, 0, W, min(1500, y))).save(sys.argv[1])
