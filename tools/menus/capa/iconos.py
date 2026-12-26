# Variantes de icono para la capa: talla (plata), bronce (talla tenida) y color (E). Los elementos de talla y bronce toman su color.
# Uso: python3 -I tools/menus/capa/iconos.py   ->  prueba/menus3/ic/<estilo>/<nombre>.png
import os
from PIL import Image, ImageOps
R=os.path.abspath(os.path.join(os.path.dirname(__file__),'../../..')); S=R+'/arte/iconos/'; O=R+'/prueba/menus3/ic/'
TIT='mapa bitacora objetos atributos equipo habilidades forja sistema'.split(); ELE={'fuego':(255,138,58),'escarcha':(120,214,255),'tormenta':(255,214,92),'sombra':(182,120,255),'cuarzo':(126,240,190),'fisico':(214,206,190)}
def tine(im,c):
    g=ImageOps.autocontrast(im.convert('L')); m=tuple(int(x*.92) for x in c); k=ImageOps.colorize(g,black=tuple(int(x*.10) for x in c),mid=m,white=tuple(int(x+(255-x)*.72) for x in c),midpoint=165).convert('RGBA'); k.putalpha(im.getchannel('A')); return k
for e in ('talla','bronce','color'): os.makedirs(O+e,exist_ok=True)
for n in TIT+list(ELE):
    t=Image.open(S+f'c_talla/{n}_96.png').convert('RGBA'); el=n in ELE
    (tine(t,ELE[n]) if el else t).save(O+f'talla/{n}.png'); tine(t,ELE[n] if el else (206,164,92)).save(O+f'bronce/{n}.png'); Image.open(S+f'd_union/{n}_96.png').save(O+f'color/{n}.png')
print('listos',len(TIT+list(ELE))*3)
