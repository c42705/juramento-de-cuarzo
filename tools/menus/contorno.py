"""Iconos B con contorno claro y mas contraste (combinacion B + C). python3 -I tools/menus/contorno.py [origen destino]"""
import glob, os, sys
from PIL import Image, ImageChops, ImageEnhance, ImageFilter
R = os.path.dirname(os.path.dirname(os.path.dirname(os.path.abspath(__file__))))
ORI, DES = (sys.argv[1:3] + ['b_emblema', 'd_contorno'])[:2] if len(sys.argv) > 2 else ('b_emblema', 'd_contorno')
CLARO, BRONCE = (226, 219, 203), (158, 116, 64)
# los que en B se pierden sobre negro suben mas
LUZ = {'equipo': 1.75, 'sistema': 1.35, 'atributos': 1.12, 'objetos': 1.3, 'forja': 1.25, 'sombra': 1.45, 'habilidades': 1.2, 'tormenta': 1.2}

def crece(alfa, r):
    """dilata con borde suave r pixeles (a 4x)"""
    m = alfa.point(lambda v: 255 if v > 110 else 0)
    for _ in range(r // 2): m = m.filter(ImageFilter.MaxFilter(5))
    return m.filter(ImageFilter.GaussianBlur(2.2)).point(lambda v: max(0, min(255, (v - 96) * 4)))

def sin_chispas(im):
    """quita los trozos sueltos diminutos: con contorno parecen manchas"""
    a, w = im.getchannel('A'), im.width
    vivo = [v > 60 for v in a.getdata()]; visto = [False] * len(vivo); total = sum(vivo); px = im.load()
    for i in range(len(vivo)):
        if not vivo[i] or visto[i]: continue
        pila, trozo = [i], []; visto[i] = True
        while pila:
            j = pila.pop(); trozo.append(j); x, y = j % w, j // w
            for u, v in ((x+1,y),(x-1,y),(x,y+1),(x,y-1)):
                k = v * w + u
                if 0 <= u < w and 0 <= v < im.height and vivo[k] and not visto[k]: visto[k] = True; pila.append(k)
        if len(trozo) < total * .03:
            for j in trozo: px[j % w, j // w] = (0, 0, 0, 0)
    # el halo que rodeaba a la chispa, casi transparente, tambien sobra
    im.putalpha(im.getchannel('A').point(lambda v: 0 if v < 40 else v)); return im

for f in sorted(glob.glob(f'{R}/arte/iconos/{ORI}/*_96.png')):
    n = os.path.basename(f)[:-7]
    im = sin_chispas(Image.open(f).convert('RGBA'))
    for px in (96, 48, 32, 24):
        L = px * 4
        # el trazo no encoge al mismo ritmo que el icono: a 24 px sigue midiendo algo mas de un pixel
        t = {96: 2.2, 48: 1.45, 32: 1.2, 24: 1.05}[px] * 4
        b = {96: 1.2, 48: 0.8, 32: 0.5, 24: 0.0}[px] * 4
        hueco = round(t + b + 2)
        d = im.resize((L - 2 * hueco,) * 2, Image.LANCZOS)
        rgb = ImageEnhance.Contrast(ImageEnhance.Brightness(ImageEnhance.Color(d.convert('RGB')).enhance(1.12)).enhance(LUZ.get(n, 1.08))).enhance(1.08)
        dib = Image.new('RGBA', (L, L)); dib.paste(Image.merge('RGBA', (*rgb.split(), d.getchannel('A'))), (hueco, hueco))
        a = dib.getchannel('A')
        sale = Image.new('RGBA', (L, L))
        if b: sale.paste(Image.new('RGBA', (L, L), (*BRONCE, 255)), (0, 0), crece(a, round(t + b)))
        c = Image.new('RGBA', (L, L)); c.paste(Image.new('RGBA', (L, L), (*CLARO, 255)), (0, 0), crece(a, round(t)))
        sale = Image.alpha_composite(sale, c)
        # hilo oscuro entre el contorno y el dibujo, para que no se mezclen
        o = Image.new('RGBA', (L, L)); o.paste(Image.new('RGBA', (L, L), (22, 20, 26, 255)), (0, 0), crece(a, round(max(1.2, t * .28))))
        sale = Image.alpha_composite(Image.alpha_composite(sale, o), dib)
        sale.resize((px, px), Image.LANCZOS).save(f'{R}/arte/iconos/{DES}/{n}_{px}.png')
