"""Lamina antes / despues.   python3 -I tools/menus/lamina.py CARPETA_DE_CAPTURAS   -> prueba/menus.jpg"""
import os, sys
from PIL import Image, ImageDraw, ImageFont
R = os.path.abspath(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', '..')); N = sys.argv[1]; F = lambda n, b=True: ImageFont.truetype(f'{R}/assets/fonts/Spectral-{"Bold" if b else "Regular"}.ttf', n)
W, M, CW = 2400, 40, 1140; CH = CW * 9 // 16; filas = [('Equipo: selección, Sela y comparación', '25_equipo_filos', 'equipo_g'), ('Tienda', '40_tienda_comprar', 'tienda_g'), ('Habilidades', '28_habilidades', 'habilidades_g'), ('Combate', '70_combate_lleno', 'combate_g'), ('Mapa', '20_mapa', 'mapa_g'), ('Título', '02_titulo_continuar', 'titulo_g')]
H = 150 + len(filas) * (CH + 66) + 1600; im = Image.new('RGB', (W, H), '#0d101a'); d = ImageDraw.Draw(im); oro = '#f0cf86'
d.text((M, 26), 'Menús de Juramento de Cuarzo', font=F(46), fill='#fff6df'); d.text((M, 92), 'HOY', font=F(34), fill='#a9b2c8'); d.text((M * 2 + CW, 92), 'PROPUESTA', font=F(34), fill=oro); y = 150
abre = lambda p: Image.open(p).convert('RGB')
for t, a, b in filas:
    for i, f in enumerate((f'{R}/prueba/menus/hoy/{a}_g.jpg', f'{N}/{b}.jpg')): im.paste(abre(f).resize((CW, CH), Image.LANCZOS), (M + i * (CW + M), y))
    d.text((M, y + CH + 8), t, font=F(28), fill=oro); y += CH + 66
d.text((M, y), 'La barra ATB de cerca, al mismo tamaño en pantalla', font=F(34), fill=oro); y += 56; z = abre(f'{R}/prueba/menus/hoy/71_combate_medio_g.jpg').crop((1390, 780, 1910, 1080)); x = M
def pon(q, x, y, h, t): q = q.resize((round(q.width * h / q.height), h), Image.LANCZOS); im.paste(q, (x, y)); d.text((x, y + h + 6), t, font=F(24, False), fill='#dfe3ee'); return x + q.width + 20
c = lambda i: abre(f'{N}/atb_{i}_g.jpg').crop((80, 60, 600, 360)); x = pon(z, x, y, 300, 'Hoy, a medias'); 
for i, t in ((0, 'Vacía'), (1, 'A medias: en rojo, lo que falta'), (2, 'Llena: en ámbar, lo que gastará')): x = pon(c(i), x, y, 300, t)
y += 356; x = pon(c(3), M, y, 300, 'Objetos (R1)'); x = pon(abre(f'{N}/atb_4_g.jpg').crop((80, 0, 600, 390)), x, y, 390, 'Otra forma: en rombo')
import glob; ic = [f'{R}/prueba/menus/i_{n}.png' for n in 'mapa bitacora objetos atributos equipo habilidades forja sistema pv atq def mag vel fuego escarcha tormenta sombra cuarzo fisico cura filo armadura reliquia consumible material clave'.split()]
for k, f in enumerate(ic): q = Image.open(f).convert('RGBA').resize((64, 64), 0); im.paste(q, (x + 40 + (k % 9) * 92, y + 6 + (k // 9) * 88), q)
d.text((x + 40, y + 274), 'Iconos nuevos: una sola familia, dibujados píxel a píxel', font=F(24, False), fill='#dfe3ee'); y += 446
d.text((M, y), 'Reliquias que ahora se ven en Sela (hoy no se dibujan)', font=F(34), fill=oro); y += 52; x = M
for i, t in enumerate(('Candil del minero', 'Campana de la cumbre', 'Botas veloces', 'Corazón de ámbar', 'Anillo de ascua', 'Caracola del salinero')): x = pon(abre(f'{N}/acc_{i}0.jpg').crop((30, 30, 410, 515)), x, y, 462, t)
im.crop((0, 0, W, y + 516)).save(R + '/prueba/menus.jpg', quality=88, optimize=True); print('prueba/menus.jpg', W, y + 516)
