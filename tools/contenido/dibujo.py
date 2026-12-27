#!/usr/bin/env python3
"""Mete un dibujo nuevo en el juego con una sola orden, sin tocar codigo.

Uso:
    python3 -I tools/contenido/dibujo.py TIPO NOMBRE archivo.png [--prueba] [--reemplaza]

TIPO:
    retrato     cara de un personaje en los dialogos -> assets/ui/portrait_NOMBRE.png (864x1152)
    personaje   figura en el mundo                  -> assets/sprites/npc_NOMBRE.png (256x256)
    icono       objeto o arma                       -> assets/icons/NOMBRE.png (256x256; 128x256 si es estrecho)

Comprueba que sea una imagen valida y que el fondo sea transparente, recorta el borde vacio,
la ajusta al tamano y formato de sus iguales y la guarda en su sitio. Ademas apunta el nombre
en contenido/dibujos.json. No recolorea, no retoca y no filtra el dibujo.

Si el nombre ya existe se para y no lo pisa, salvo con --reemplaza; entonces guarda antes
una copia en .pruebas/dibujos_antes/. Con --prueba hace lo mismo pero escribe en .pruebas/dibujos/
sin tocar el juego ni contenido/dibujos.json.
"""
import json
import os
import re
import shutil
import sys
from pathlib import Path

import numpy as np
from PIL import Image, UnidentifiedImageError

RAIZ = Path(__file__).resolve().parents[2]
REGISTRO = RAIZ / 'contenido' / 'dibujos.json'
PRUEBAS = RAIZ / '.pruebas' / 'dibujos'
ANTES = RAIZ / '.pruebas' / 'dibujos_antes'
TIPOS = ('retrato', 'personaje', 'icono')

# Tamano y colocacion de cada tipo, sacados de los dibujos que ya estan en el juego.
# Retratos: 864x1152, apoyados en el borde inferior.
# Personajes: 256x256, figura de hasta 200 px de alto, centrada y con 16 px de margen abajo (0,0625).
# Iconos: 256x256 (128x256 si el original ya es estrecho), 4 px de margen y apoyados abajo.
RETRATO = (864, 1152)
PERSONAJE = (256, 256)
ICONO = (256, 256)
ICONO_ESTRECHO = (128, 256)
MARGEN_ICONO = 4
ALTO_PERSONAJE = 200
MARGEN_ABAJO_PERSONAJE = 16


class Para(Exception):
    """Error que debe detener la orden sin escribir nada."""


def uso(error=None):
    if error:
        print(f'ERROR: {error}\n', file=sys.stderr)
    print(__doc__.strip(), file=sys.stderr if error else sys.stdout)
    sys.exit(2 if error else 0)


def lee_orden(argv):
    prueba = reemplaza = False
    pos = []
    for a in argv:
        if a in ('-h', '--ayuda', '--help'):
            uso()
        elif a == '--prueba':
            prueba = True
        elif a == '--reemplaza':
            reemplaza = True
        elif a.startswith('--'):
            uso(f'opcion desconocida: {a}')
        else:
            pos.append(a)
    if len(pos) != 3:
        uso('faltan datos: TIPO NOMBRE archivo.png')
    tipo, nombre, archivo = pos
    if tipo not in TIPOS:
        uso(f'TIPO tiene que ser retrato, personaje o icono (no "{tipo}")')
    return tipo, nombre, Path(archivo), prueba, reemplaza


def normaliza(tipo, nombre):
    nombre = nombre.strip()
    if tipo == 'retrato':
        clave = nombre[len('portrait_'):] if nombre.startswith('portrait_') else nombre
        archivo = f'portrait_{clave}.png'
        ruta = Path('assets/ui') / archivo
    elif tipo == 'personaje':
        clave = nombre[len('npc_'):] if nombre.startswith('npc_') else nombre
        archivo = f'npc_{clave}.png'
        ruta = Path('assets/sprites') / archivo
    else:
        clave = nombre
        archivo = f'{clave}.png'
        ruta = Path('assets/icons') / archivo
    if not re.fullmatch(r'[a-z0-9_]+', clave or ''):
        raise Para(
            f'el NOMBRE "{nombre}" no vale: usa solo minusculas sin acentos, numeros y _ '
            '(por ejemplo: molinera, item_pan_duro o weapon_lanza)'
        )
    return clave, archivo, ruta


def lee_registro():
    if not REGISTRO.exists():
        return {t: {} for t in TIPOS}
    try:
        datos = json.loads(REGISTRO.read_text(encoding='utf-8'))
    except Exception as e:  # noqa: BLE001 - se informa del error tal cual
        raise Para(f'contenido/dibujos.json esta roto ({e}). Arreglalo antes de seguir') from e
    if not isinstance(datos, dict):
        raise Para('contenido/dibujos.json tiene que ser un objeto con retrato, personaje e icono')
    out = {}
    for t in TIPOS:
        mapa = datos.get(t, {})
        if not isinstance(mapa, dict) or any(not isinstance(k, str) or not isinstance(v, str) for k, v in mapa.items()):
            raise Para(f'en contenido/dibujos.json, "{t}" tiene que ser una lista de nombre: ruta')
        out[t] = dict(mapa)
    return out


def escribe_registro(datos):
    partes = []
    for t in TIPOS:
        lineas = [f'    {json.dumps(k)}: {json.dumps(v)}' for k, v in sorted(datos.get(t, {}).items())]
        cuerpo = ',\n'.join(lineas)
        partes.append(f'  {json.dumps(t)}: {{\n{cuerpo}\n  }}' if lineas else f'  {json.dumps(t)}: {{}}')
    texto = '{\n' + ',\n'.join(partes) + '\n}\n'
    tmp = REGISTRO.with_name(REGISTRO.name + '.tmp')
    tmp.write_text(texto, encoding='utf-8')
    os.replace(tmp, REGISTRO)


def abre_imagen(archivo):
    if not archivo.is_file():
        raise Para(f'no existe el archivo {archivo}')
    try:
        with Image.open(archivo) as comprueba:
            comprueba.verify()
        im = Image.open(archivo)
        im.load()
    except (UnidentifiedImageError, OSError, SyntaxError, ValueError) as e:
        raise Para(f'{archivo} no es una imagen valida ({e})') from e
    if im.format is None:
        raise Para(f'{archivo} no es una imagen valida')
    return im


def comprueba_transparencia(im, archivo):
    # Sin canal alfa (o con alfa opaca) el fondo no es transparente: se para, no se recorta a mano.
    tiene_alfa = 'A' in im.getbands() or (im.mode == 'P' and 'transparency' in im.info)
    if not tiene_alfa:
        raise Para(
            f'{archivo} no tiene fondo transparente (modo {im.mode}, sin canal alfa). '
            'Pare aqui: no se inventa un recorte. Exportalo en PNG con transparencia.'
        )
    rgba = im.convert('RGBA')
    alfa = np.asarray(rgba)[..., 3]
    if alfa.max() == 0:
        raise Para(f'{archivo} esta vacio (todo transparente)')
    esquinas = (int(alfa[0, 0]), int(alfa[0, -1]), int(alfa[-1, 0]), int(alfa[-1, -1]))
    borde = np.concatenate([alfa[0], alfa[-1], alfa[:, 0], alfa[:, -1]])
    frac_trans_borde = float((borde <= 16).mean())
    frac_trans = float((alfa <= 16).mean())
    frac_opaca = float((alfa >= 250).mean())
    if min(esquinas) > 16 or frac_trans_borde < 0.25 or frac_trans < 0.005 or frac_opaca > 0.98:
        raise Para(
            f'{archivo} no tiene fondo transparente (esquinas alfa {esquinas}, '
            f'{frac_trans_borde * 100:.0f} % del borde transparente). '
            'Pare aqui: no se inventa un recorte. Exportalo en PNG con transparencia.'
        )
    return rgba, alfa


def redimensiona(im, ancho, alto):
    if im.size == (ancho, alto):
        return im
    # Lanczos con alfa premultiplicado: solo cambia el tamano, sin tintes ni filtros de color.
    a = np.asarray(im, dtype=np.float32)
    al = a[..., 3:4] / 255.0
    prem = np.dstack([a[..., :3] * al, a[..., 3:4]])
    canales = []
    for i in range(4):
        c = Image.fromarray(prem[..., i], mode='F').resize((ancho, alto), Image.Resampling.LANCZOS)
        canales.append(np.asarray(c, dtype=np.float32))
    q = np.dstack(canales)
    alfa = np.clip(q[..., 3], 0, 255)
    rgb = np.where(alfa[..., None] > 0.5, q[..., :3] / np.maximum(alfa[..., None] / 255.0, 0.004), 0)
    sal = np.dstack([np.clip(rgb, 0, 255), alfa]).astype(np.uint8)
    return Image.fromarray(sal, 'RGBA')


def ajusta(tipo, im, archivo):
    rgba, alfa = comprueba_transparencia(im, archivo)
    caja = Image.fromarray(((alfa > 0) * 255).astype(np.uint8), 'L').getbbox()
    if not caja:
        raise Para(f'{archivo} no tiene ningun pixel visible')
    recorte = rgba.crop(caja)
    w, h = recorte.size

    if tipo == 'retrato':
        W, H = RETRATO
        r = min(W / w, H / h)
        nw, nh = max(1, round(w * r)), max(1, round(h * r))
        lienzo = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        lienzo.alpha_composite(redimensiona(recorte, nw, nh), ((W - nw) // 2, H - nh))
    elif tipo == 'personaje':
        W, H = PERSONAJE
        r = min((W - 16) / w, ALTO_PERSONAJE / h)
        nw, nh = max(1, round(w * r)), max(1, round(h * r))
        lienzo = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        lienzo.alpha_composite(redimensiona(recorte, nw, nh), ((W - nw) // 2, H - MARGEN_ABAJO_PERSONAJE - nh))
    else:
        # Los iconos estrechos ya existentes miden 128x256; el resto, 256x256.
        ancho_orig, alto_orig = im.size
        W, H = ICONO_ESTRECHO if ancho_orig * 2 <= alto_orig else ICONO
        r = min((W - 2 * MARGEN_ICONO) / w, (H - 2 * MARGEN_ICONO) / h)
        nw, nh = max(1, round(w * r)), max(1, round(h * r))
        lienzo = Image.new('RGBA', (W, H), (0, 0, 0, 0))
        lienzo.alpha_composite(redimensiona(recorte, nw, nh), ((W - nw) // 2, H - MARGEN_ICONO - nh))
    return lienzo, caja


def guarda_copia(ruta):
    rel = ruta.relative_to(RAIZ)
    destino = ANTES / rel
    destino.parent.mkdir(parents=True, exist_ok=True)
    shutil.copy2(ruta, destino)
    return destino


def guarda_png(lienzo, destino):
    destino.parent.mkdir(parents=True, exist_ok=True)
    tmp = destino.with_name(destino.name + '.tmp')
    lienzo.save(tmp, format='PNG', optimize=True)
    os.replace(tmp, destino)


def main(argv):
    tipo, nombre, archivo, prueba, reemplaza = lee_orden(argv)
    try:
        clave, nombre_archivo, ruta_rel = normaliza(tipo, nombre)
        im = abre_imagen(archivo)
        lienzo, caja = ajusta(tipo, im, archivo)

        datos_registro = lee_registro()
        destino_juego = RAIZ / ruta_rel
        destino_prueba = PRUEBAS / nombre_archivo
        existe_juego = destino_juego.exists() or clave in datos_registro.get(tipo, {})
        existe_prueba = destino_prueba.exists()
        if (existe_juego or (prueba and existe_prueba)) and not reemplaza:
            donde = ruta_rel.as_posix() if existe_juego else f'.pruebas/dibujos/{nombre_archivo}'
            raise Para(
                f'ya existe un dibujo {tipo} con el nombre "{clave}" ({donde}). '
                'No se pisa; usa --reemplaza si quieres sustituirlo '
                '(antes se guarda una copia en .pruebas/dibujos_antes/).'
            )

        respaldo = None
        if reemplaza:
            if destino_juego.exists():
                respaldo = guarda_copia(destino_juego)
            if prueba and destino_prueba.exists():
                respaldo = guarda_copia(destino_prueba)

        if prueba:
            guarda_png(lienzo, destino_prueba)
            salida = destino_prueba.relative_to(RAIZ).as_posix()
            cola = 'Prueba: escrito en .pruebas/dibujos/; no se toca el juego ni contenido/dibujos.json.'
        else:
            guarda_png(lienzo, destino_juego)
            datos_registro.setdefault(tipo, {})[clave] = ruta_rel.as_posix()
            escribe_registro(datos_registro)
            salida = ruta_rel.as_posix()
            cola = 'Registrado en contenido/dibujos.json.'

        aviso = f' Recorte {caja[2] - caja[0]}x{caja[3] - caja[1]} -> {lienzo.width}x{lienzo.height} PNG RGBA.'
        extra = f' Copia previa en {respaldo.relative_to(RAIZ).as_posix()}.' if respaldo else ''
        print(f'Hecho: {tipo} "{clave}" -> {salida}.{aviso}{extra} {cola}')
    except Para as e:
        print(f'ERROR: {e}', file=sys.stderr)
        sys.exit(1)


if __name__ == '__main__':
    main(sys.argv[1:])
