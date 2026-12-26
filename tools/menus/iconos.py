#!/usr/bin/env python3
"""Iconos del sistema: recorta las hojas y monta la lámina de comparación.

Uso (desde cualquier carpeta):
    python3 -I tools/menus/iconos.py recorta [hoja ...]   # sin nombres: todas las que existan
    python3 -I tools/menus/iconos.py lamina               # prueba/iconos.jpg
    python3 -I tools/menus/iconos.py habilidades          # los 4 iconos nuevos de combate y su tira de control
    python3 -I tools/menus/iconos.py prueba <estilo>      # hoja de control a 24 px reales y ampliada

Las hojas están en arte/iconos/hojas/<hoja>.jpg (o .png), en cuadrícula regular sobre verde
croma o magenta. Salen en arte/iconos/<estilo>/<nombre>_<px>.png, con fondo transparente.
Un icono repetido en una hoja posterior de la lista HOJAS sustituye al anterior.
"""
import sys
from pathlib import Path

import numpy as np
from PIL import Image, ImageDraw, ImageFilter, ImageFont

RAIZ = Path(__file__).resolve().parents[2]
ARTE = RAIZ / 'arte' / 'iconos'
TAMANOS = (24, 32, 48, 96)

ESTILOS = {
    'a_bronce': 'A · Bronce con cristal',
    'b_emblema': 'B · Emblema con luz propia',
    'c_talla': 'C · Silueta tallada',
}
PESTANAS = ['mapa', 'bitacora', 'objetos', 'atributos', 'equipo', 'habilidades', 'forja', 'sistema']
ELEMENTOS = ['fuego', 'escarcha', 'tormenta', 'sombra', 'cuarzo', 'fisico']
ATRIBUTOS = ['vida', 'ataque', 'defensa', 'magia', 'velocidad']
EQUIPO = ['arma', 'armadura', 'reliquia']
MARCAS = ['historia', 'encargo', 'terminado', 'bloqueado', 'equipado', 'sube', 'baja', 'viaje']
SISTEMA = ['sonido', 'musica', 'mando', 'pantalla', 'letra']
GRUPOS = {
    'Pestañas': PESTANAS, 'Elementos': ELEMENTOS, 'Atributos': ATRIBUTOS,
    'Equipo': EQUIPO, 'Marcas': MARCAS, 'Sistema': SISTEMA,
}

LUZ = {24: 0.84, 32: 0.88, 48: 0.94}                          # gamma por tamaño; menos de 1 aclara
LUZ_PROPIA = {'a_bronce/sombra': 0.88}

ESTRICTOS = {'b_emblema/sombra', 'b_emblema/habilidades', 'b_emblema/forja', 'b_emblema/tormenta'}

MACIZOS = {'d_union'}                                         # con contorno cerrado: por dentro todo es opaco
SIN_LUZ = {'d_union'}                                         # ya son claros: no se levantan en pequeño

# hoja: (estilo, columnas, filas, nombres por orden de lectura; None = celda que no se usa)
HOJAS = {
    'a_elementos': ('a_bronce', 3, 2, ELEMENTOS),
    'b_elementos': ('b_emblema', 3, 2, ELEMENTOS),
    'c_elementos': ('c_talla', 3, 2, ELEMENTOS),
    'a_pestanas': ('a_bronce', 4, 2, PESTANAS),
    'b_pestanas': ('b_emblema', 4, 2, PESTANAS),
    'c_pestanas': ('c_talla', 4, 2, PESTANAS),
    'a_atributos': ('a_bronce', 4, 2, ATRIBUTOS + EQUIPO),
    'a_marcas': ('a_bronce', 4, 2, MARCAS),
    'a_sistema': ('a_bronce', 3, 2, SISTEMA + ['viaje_brujula']),
    'a_arreglos': ('a_bronce', 3, 2, ['forja', 'armadura', 'reliquia', 'mando', 'atributos', 'ataque']),
    'b_arreglos': ('b_emblema', 2, 1, ['sombra', 'tormenta']),
    'd_pestanas': ('d_union', 4, 2, PESTANAS),
    'd_elementos': ('d_union', 3, 2, ELEMENTOS),
    'd_atributos': ('d_union', 4, 2, ATRIBUTOS + EQUIPO),
    'd_marcas': ('d_union', 4, 2, MARCAS),
    'd_sistema': ('d_union', 3, 2, SISTEMA + ['viaje_brujula']),
}


# ---------- recorte ----------

def color_fondo(c):
    return np.median(np.concatenate([c[:12].reshape(-1, 3), c[-12:].reshape(-1, 3), c[:, :12].reshape(-1, 3)]), axis=0)


def quita_fondo(im, fondo=None, estricto=False, macizo=False):
    """Quita el croma liso y descontamina el borde. Devuelve RGBA en coma flotante, 0..1.

    macizo: solo se transparenta lo que está a menos de 8 px del fondo; así caben verdes apagados dentro.
    estricto: para humo y brillos violetas o naranjas, que mezclados con el verde parecen opacos.
    """
    c = np.asarray(im.convert('RGB'), dtype=np.float32) / 255
    if fondo is None:
        fondo = color_fondo(c)
    r, g, b = c[..., 0], c[..., 1], c[..., 2]
    if fondo[1] > fondo[0]:                                   # verde
        otro = (r + b) / 2 if estricto else np.maximum(r, b)
        exceso, tope = g - otro, fondo[1] - max(fondo[0], fondo[2])
    else:                                                     # magenta
        exceso, tope = np.minimum(r, b) - g, min(fondo[0], fondo[2]) - fondo[1]
    a = 1 - np.clip(exceso / tope, 0, 1)
    a = np.clip((a - 0.12) / 0.80, 0, 1)                      # el ruido del JPEG no deja velo
    if macizo:
        cerca = Image.fromarray(((exceso / tope > 0.6) * 255).astype(np.uint8)).filter(ImageFilter.MedianFilter(5))
        a = np.where(np.asarray(cerca.filter(ImageFilter.MaxFilter(17))) > 0, a, 1)
    ancho = np.maximum(a, 0.05)[..., None]
    f = np.clip((c - (1 - a[..., None]) * fondo) / ancho, 0, 1)
    if fondo[1] > fondo[0]:                                   # tope al verde que quede en el borde
        alto_, bajo = np.maximum(f[..., 0], f[..., 2]), np.minimum(f[..., 0], f[..., 2])
        limite = alto_ - (alto_ - bajo) * 0.5 * np.clip((0.98 - a) * 2, 0, 1)
        f[..., 1] = np.where(a < 0.98, np.minimum(f[..., 1], limite), f[..., 1])
    else:
        sobra = np.clip(np.minimum(f[..., 0], f[..., 2]) - f[..., 1], 0, None) * (a < 0.98)
        f[..., 0] -= sobra
        f[..., 2] -= sobra
    return np.dstack([f, a])


def limpia_vecinos(a, umbral=0.25):
    """Caja del dibujo de la celda, sin contar los trozos del vecino que asoman por el canto."""
    alto, ancho = a.shape
    m = Image.fromarray(((a > umbral) * 255).astype(np.uint8))
    k = 8                                                      # se etiqueta en pequeño: basta y es rápido
    p = np.asarray(m.resize((ancho // k, alto // k), Image.BOX)) > 40
    etiqueta = np.zeros(p.shape, int)
    n = 0
    grupos = []
    for y, x in zip(*np.nonzero(p)):
        if etiqueta[y, x]:
            continue
        n += 1
        pila, puntos = [(y, x)], []
        etiqueta[y, x] = n
        while pila:
            cy, cx = pila.pop()
            puntos.append((cy, cx))
            for dy in (-1, 0, 1):
                for dx in (-1, 0, 1):
                    ny, nx = cy + dy, cx + dx
                    if 0 <= ny < p.shape[0] and 0 <= nx < p.shape[1] and p[ny, nx] and not etiqueta[ny, nx]:
                        etiqueta[ny, nx] = n
                        pila.append((ny, nx))
        grupos.append((n, np.array(puntos)))
    fuera = []
    mayor = max(len(q) for _, q in grupos)
    for n, q in grupos:
        toca = q[:, 0].min() == 0 or q[:, 1].min() == 0 or q[:, 0].max() == p.shape[0] - 1 or q[:, 1].max() == p.shape[1] - 1
        if len(q) < mayor * 0.002 or (toca and len(q) < mayor * 0.25):
            fuera.append(n)
    if fuera:
        quitar = Image.fromarray((np.isin(etiqueta, fuera) * 255).astype(np.uint8))
        quitar = np.asarray(quitar.filter(ImageFilter.MaxFilter(3)).resize((ancho, alto), Image.NEAREST)) > 0
        dejar = Image.fromarray(((etiqueta > 0) & ~np.isin(etiqueta, fuera)).astype(np.uint8) * 255)
        dejar = np.asarray(dejar.resize((ancho, alto), Image.NEAREST)) > 0
        a = np.where(quitar & ~dejar, 0, a)
    ys, xs = np.nonzero(a > umbral)
    return a, (xs.min(), ys.min(), xs.max() + 1, ys.max() + 1)


def reduce(rgba, px, margen, luz=1.0):
    """Encaja el dibujo centrado en px x px: Lanczos con alfa premultiplicado y algo de nitidez."""
    alto, ancho = rgba.shape[:2]
    lado = max(alto, ancho) / (1 - 2 * margen)
    n = int(round(lado))
    lienzo = np.zeros((n, n, 4), np.float32)
    y, x = (n - alto) // 2, (n - ancho) // 2
    lienzo[y:y + alto, x:x + ancho] = rgba
    lienzo[..., :3] *= lienzo[..., 3:]
    canales = [Image.fromarray(lienzo[..., i]).resize((px, px), Image.LANCZOS) for i in range(4)]
    q = np.dstack([np.asarray(k) for k in canales])
    a = np.where(q[..., 3] < 0.02, 0, np.clip(q[..., 3], 0, 1))    # sin el velo que deja Lanczos
    rgb = np.where(a[..., None] > 0.004, q[..., :3] / np.maximum(a[..., None], 0.004), 0)
    if luz and px in LUZ:                                              # en pequeño el bronce oscuro se apaga: se levanta un poco
        rgb = np.clip(rgb, 0, 1) ** (LUZ[px] * luz)
    fuerza = {24: 70, 32: 60, 48: 45}.get(px, 25)
    sal = Image.fromarray((np.clip(rgb, 0, 1) * 255).astype(np.uint8))
    # la nitidez se aplica sobre el color extendido más allá del borde, para no sacar un filo negro
    base = Image.composite(sal, sal.filter(ImageFilter.GaussianBlur(1)), Image.fromarray(((a > 0.5) * 255).astype(np.uint8)))
    sal = base.filter(ImageFilter.UnsharpMask(radius=0.7, percent=fuerza, threshold=0))
    sal.putalpha(Image.fromarray((a * 255 + 0.5).astype(np.uint8)))
    return sal


def recorta(hojas):
    for hoja in hojas:
        estilo, cols, filas, nombres = HOJAS[hoja]
        origen = next((ARTE / 'hojas' / f'{hoja}{e}' for e in ('.png', '.jpg') if (ARTE / 'hojas' / f'{hoja}{e}').exists()), None)
        if origen is None:
            print('falta la hoja', hoja)
            continue
        im = Image.open(origen).convert('RGB')
        ancho, alto = im.size
        fondo = color_fondo(np.asarray(im, dtype=np.float32) / 255)
        destino = ARTE / estilo
        destino.mkdir(parents=True, exist_ok=True)
        for i, nombre in enumerate(nombres):
            if nombre is None:
                continue
            f, c = divmod(i, cols)
            celda = im.crop((c * ancho // cols, f * alto // filas, (c + 1) * ancho // cols, (f + 1) * alto // filas))
            celda = quita_fondo(celda, fondo, f'{estilo}/{nombre}' in ESTRICTOS, estilo in MACIZOS)
            celda[..., 3], (x0, y0, x1, y1) = limpia_vecinos(celda[..., 3])
            dibujo = celda[y0:y1, x0:x1]
            for px in TAMANOS:
                reduce(dibujo, px, 0.02, None if estilo in SIN_LUZ else LUZ_PROPIA.get(f'{estilo}/{nombre}', 1.0)).save(destino / f'{nombre}_{px}.png', optimize=True)
            print(f'{estilo}/{nombre}: {x1 - x0}x{y1 - y0}')


# ---------- hojas de control y lámina ----------

def letra(px, negrita=False):
    f = RAIZ / 'assets' / 'fonts' / ('Spectral-Bold.ttf' if negrita else 'Spectral-Regular.ttf')
    return ImageFont.truetype(str(f), px) if f.exists() else ImageFont.load_default()


def icono(estilo, nombre, px):
    r = ARTE / estilo / f'{nombre}_{px}.png'
    return Image.open(r).convert('RGBA') if r.exists() else None


NEGRO = (12, 15, 22)                                          # #0c0f16, el fondo de los menús
SUELO = RAIZ / '.pruebas' / 'equipos' / '0460.jpg'


def prueba(estilo):
    """Control: 24 px reales, ampliado x4, 32 y 48 sobre negro; debajo, todos sobre el suelo del juego."""
    todos = [n for g in GRUPOS.values() for n in g if icono(estilo, n, 24)]
    cols = 9
    filas = -(-len(todos) // cols)
    banda = 76 + 80 * -(-len(todos) // 18) if SUELO.exists() else 0
    hoja = Image.new('RGB', (cols * 150, filas * 170 + banda), NEGRO)
    d = ImageDraw.Draw(hoja)
    for i, n in enumerate(todos):
        x, y = i % cols * 150, i // cols * 170
        chico = icono(estilo, n, 24)
        hoja.paste(chico, (x + 6, y + 8), chico)
        m = icono(estilo, n, 32)
        hoja.paste(m, (x + 4, y + 50), m)
        fondo = Image.new('RGB', (24, 24), NEGRO)
        fondo.paste(chico, (0, 0), chico)
        hoja.paste(fondo.resize((96, 96), Image.NEAREST), (x + 44, y + 4))
        d.text((x + 8, y + 112), n, font=letra(13), fill=(214, 200, 166))
        g = icono(estilo, n, 48)
        hoja.paste(g, (x + 95, y + 108), g)
    if banda:
        suelo = Image.open(SUELO).convert('RGB').crop((420, 555, 1220, 775))    # baldosas sin interfaz encima
        y0 = filas * 170
        for y in range(0, banda, suelo.height):                                  # en espejo, para llenar el ancho
            for x in range(0, hoja.width, suelo.width):
                t = suelo.transpose(Image.FLIP_LEFT_RIGHT) if x else suelo
                hoja.paste(t.crop((0, 0, suelo.width, min(suelo.height, banda - y))), (x, y0 + y))
        for i, n in enumerate(todos):
            chico = icono(estilo, n, 24)
            hoja.paste(chico, (8 + i * 38, y0 + 8), chico)
            m = icono(estilo, n, 32)
            hoja.paste(m, (4 + i * 38, y0 + 38), m)
            x, y = 6 + i % 18 * 75, y0 + 76 + i // 18 * 80
            trozo = hoja.crop((8 + i * 38, y0 + 8, 32 + i * 38, y0 + 32))
            hoja.paste(trozo.resize((72, 72), Image.NEAREST), (x, y))
    sal = ARTE / f'control_{estilo}.png'
    hoja.save(sal)
    print(sal)


FONDO, BRONCE, CLARO, TENUE = (13, 16, 23), (181, 147, 83), (244, 239, 226), (150, 146, 134)
ROTULO = {
    'bitacora': 'Bitácora', 'musica': 'Música', 'fisico': 'Físico', 'historia': 'Historia', 'sube': 'Sube', 'baja': 'Baja',
}
DESCRIPCION = {
    'a_bronce': 'Montura de bronce y cristal tallado, como la barra de vida',
    'b_emblema': 'Objeto pintado que brilla por dentro, sin montura',
    'c_talla': 'Una sola pieza de piedra lisa con filo de bronce',
}
HOY = ['eye', 'seal', 'sword', 'dagger', 'belt', 'amulet', 'ring', 'potion', 'heart', 'shield', 'resonance', 'speed', 'coins']


def rotulo(n):
    return ROTULO.get(n, n.capitalize())


def hoy(px):
    """Los iconos actuales, dibujados desde src/ui/glyphs.ts con el bronce del juego."""
    import re

    import cairo
    import gi
    gi.require_version('Rsvg', '2.0')
    from gi.repository import Rsvg
    codigo = (RAIZ / 'src' / 'ui' / 'glyphs.ts').read_text()
    codigo = codigo[codigo.index('function uiIcon'):]
    sal = []
    for n in HOY:
        m = re.search(r"case '%s':\s*return `(<svg.*?</svg>)`" % n, codigo, re.S)
        if not m:
            continue
        svg = m.group(1).replace('${size}', str(px)).replace('currentColor', '#B59353').replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" ')
        t = cairo.ImageSurface(cairo.FORMAT_ARGB32, px, px)
        caja = Rsvg.Rectangle()
        caja.x = caja.y = 0
        caja.width = caja.height = px
        Rsvg.Handle.new_from_data(svg.encode()).render_document(cairo.Context(t), caja)
        b = np.frombuffer(t.get_data(), np.uint8).reshape(px, t.get_stride() // 4, 4)[:, :px].astype(np.float32)
        a = b[..., 3:] / 255
        rgb = np.where(a > 0, b[..., 2::-1] / np.maximum(a, 0.004), 0)
        sal.append(Image.fromarray(np.dstack([np.clip(rgb, 0, 255), b[..., 3]]).astype(np.uint8)))
    return sal


def lamina():
    ancho = 1920
    h = Image.new('RGB', (ancho, 3200), FONDO)
    d = ImageDraw.Draw(h)

    def pon(im, x, y):
        if im:
            h.paste(im, (int(x), int(y)), im)

    def sombra(im, x, y):
        if im:                                                 # como drop-shadow(0 1px 2px) en CSS
            s = Image.new('RGBA', (im.width + 12, im.height + 12))
            s.paste((8, 9, 14, 255), (6, 7), im.getchannel('A'))
            s = s.filter(ImageFilter.GaussianBlur(1.6))
            s.putalpha(s.getchannel('A').point(lambda v: min(255, int(v * 1.5))))
            pon(s, x - 6, y - 6)
            pon(im, x, y)

    def texto(x, y, t, px=18, color=CLARO, negrita=False, ancla='la'):
        d.text((x, y), t, font=letra(px, negrita), fill=color, anchor=ancla)

    def titulo(y, t, nota=''):
        texto(48, y, t, 30, CLARO, True)
        if nota:
            texto(ancho - 48, y + 12, nota, 18, TENUE, ancla='ra')
        d.line((48, y + 46, ancho - 48, y + 46), fill=(92, 76, 46))
        return y + 62

    captura = Image.open(RAIZ / '.pruebas' / 'menus' / 'f_vado.jpg').convert('RGB')
    y = titulo(28, 'Iconos del sistema: tres estilos', 'Los iconos de los objetos no cambian')
    col, arriba = 608, y
    for i, (e, nombre) in enumerate(ESTILOS.items()):
        x, y = 48 + i * col, arriba
        if i:
            d.line((x - 14, y + 6, x - 14, y + 936), fill=(40, 42, 50))
        texto(x, y, nombre + ('  · recomendado' if e == 'a_bronce' else ''), 25, (232, 200, 130), True)
        texto(x, y + 32, DESCRIPCION[e], 17, TENUE)
        y += 70
        for k, n in enumerate(PESTANAS + ELEMENTOS):
            c, f = (k % 4, k // 4) if k < 8 else ((k - 8) % 6, 2)
            paso = 144 if k < 8 else 96
            px = 96 if k < 8 else 80
            g = icono(e, n, 96)
            g = g.resize((px, px), Image.LANCZOS) if g and px != 96 else g
            pon(g, x + c * paso + (paso - px) / 2, y + min(f, 2) * 132)
            texto(x + c * paso + paso / 2, y + min(f, 2) * 132 + px + 3, rotulo(n), 15, TENUE, ancla='ma')
        y += 3 * 132 - 6
        texto(x, y, 'Tamaño real en el menú: 48, 32 y 24 px', 15, TENUE)
        y += 24
        for k, n in enumerate(PESTANAS + ELEMENTOS):
            pon(icono(e, n, 48), x + (k % 8) * 58, y + (k // 8) * 56)
        y += 116
        for px, salto in ((32, 41), (24, 32)):
            for k, n in enumerate(PESTANAS + ELEMENTOS):
                pon(icono(e, n, px), x + k * (px + 8), y)
            y += salto
        y += 8
        texto(x, y, 'Sobre el juego, con una sombra suave: 48, 32 y 24 px', 15, TENUE)
        y += 24
        trozo = captura.crop((560, 330, 560 + col - 34, 330 + 236))
        h.paste(trozo, (x, y))
        for k, n in enumerate(PESTANAS + ELEMENTOS):
            sombra(icono(e, n, 48), x + 14 + (k % 8) * 58, y + 14 + (k // 8) * 58)
            sombra(icono(e, n, 32), x + 14 + k * 40, y + 140)
            sombra(icono(e, n, 24), x + 14 + k * 32, y + 190)
        y += 236
    y = titulo(y + 34, 'En la barra de pestañas', 'Icono de 24 px con la letra de hoy')
    barra = RAIZ / '.pruebas' / 'menus' / 'hoy' / '23_atributos_g.jpg'
    filas = [('Hoy', None)] + [(v[0], e) for e, v in ((e, n) for e, n in ESTILOS.items())]
    for et, e in filas:
        d.rectangle((48, y, ancho - 48, y + 56), fill=(16, 19, 27))
        texto(66, y + 28, et, 20, (232, 200, 130), True, 'lm')
        if e is None and barra.exists():
            h.paste(Image.open(barra).convert('RGB').crop((490, 6, 1430, 60)), (490, y + 1))
        else:
            x = 210
            for n in PESTANAS:
                pon(icono(e, n, 24), x, y + 16)
                activo = n == 'atributos'
                texto(x + 33, y + 28, rotulo(n), 17, CLARO if activo else TENUE, activo, 'lm')
                if activo:
                    d.line((x - 4, y + 54, x + 112, y + 54), fill=(114, 224, 238), width=2)
                x += 200
        y += 64
    y = titulo(y + 20, 'Estilo A completo: los 35 iconos', '48 px y, debajo, 24 px')
    x, fila = 48, 0
    for g, nombres in GRUPOS.items():
        largo = len(nombres) * 88 + 36
        if x + largo - 36 > ancho - 40:
            x, y = 48, y + 158
        texto(x, y, g, 18, (232, 200, 130), True)
        for k, n in enumerate(nombres):
            cx = x + k * 88 + 44
            pon(icono('a_bronce', n, 48), cx - 24, y + 32)
            pon(icono('a_bronce', n, 24), cx - 12, y + 86)
            texto(cx, y + 114, rotulo(n), 14, TENUE, ancla='ma')
        x += largo
    y = titulo(y + 164, 'Los de hoy, para comparar', 'Hoy las pestañas solo llevan texto')
    for px in (48, 32, 24):
        for k, im in enumerate(hoy(px)):
            pon(im, 48 + (0 if px == 48 else 830 if px == 32 else 1390) + k * (px + (14 if px == 48 else 8)), y + (48 - px) // 2)
    y += 76
    sal = RAIZ / 'prueba' / 'iconos.jpg'
    h.crop((0, 0, ancho, y)).save(sal, quality=93, subsampling=0)
    print(sal, (ancho, y))


NUEVAS = ['inferno_wave', 'ice_wall', 'shock_burst', 'abyssal_eclipse']
DE_HOY = ['ember', 'frost_ring', 'storm_lash', 'night_veil', 'crystal_judgment', 'mend', 'guard_break', 'whirl']


def habilidades():
    """Corta arte/iconos/hojas/habilidades.jpg (2 x 2 con franja negra) y compara los doce en círculo."""
    im = Image.open(ARTE / 'hojas' / 'habilidades.jpg').convert('RGB')
    a = np.asarray(im.convert('L'))
    franja = lambda eje: np.nonzero(a.max(eje) < 24)[0]
    x, y = franja(0), franja(1)
    xs, ys = [(0, x.min() - 2), (x.max() + 3, im.width)], [(0, y.min() - 2), (y.max() + 3, im.height)]
    destino = ARTE / 'habilidades'
    destino.mkdir(exist_ok=True)
    for i, n in enumerate(NUEVAS):
        (x0, x1), (y0, y1) = xs[i % 2], ys[i // 2]
        q = im.crop((x0, y0, x1, y1)).resize((128, 128), Image.LANCZOS).filter(ImageFilter.UnsharpMask(0.7, 35, 0))
        q.convert('RGBA').save(destino / f'icon_{n}.png', optimize=True)
    tira = Image.new('RGB', (12 * 74 + 10, 74), (13, 16, 23))
    mascara = Image.new('L', (56 * 4, 56 * 4))
    ImageDraw.Draw(mascara).ellipse((0, 0, 56 * 4 - 1, 56 * 4 - 1), fill=255)
    mascara = mascara.resize((56, 56), Image.LANCZOS)
    rutas = [RAIZ / 'assets' / 'ui' / 'atb' / f'icon_{n}.png' for n in DE_HOY] + [destino / f'icon_{n}.png' for n in NUEVAS]
    for i, r in enumerate(rutas):
        tira.paste(Image.open(r).convert('RGB').resize((56, 56), Image.LANCZOS), (14 + i * 74, 9), mascara)
    tira.save(destino / 'control.png')
    print(destino)


if __name__ == '__main__':
    orden = sys.argv[1] if len(sys.argv) > 1 else ''
    if orden == 'recorta':
        recorta(sys.argv[2:] or list(HOJAS))
    elif orden == 'prueba':
        prueba(sys.argv[2])
    elif orden == 'habilidades':
        habilidades()
    elif orden == 'lamina':
        lamina()
    else:
        sys.exit(__doc__)
