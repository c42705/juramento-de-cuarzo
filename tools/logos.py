"""Prepara los logotipos y los números de daño a partir de los dibujos de arte/logotipos (fondo magenta).
Uso: python3 tools/logos.py [nombre ...]   sin nombres, todos. Para cambiar un diseño: sustituye su PNG en arte/logotipos y vuelve a pasarlo.
Salen a assets/ui/logos: palabras y zonas recortadas, zonas también en pequeño (_s) y una tira de diez cifras por color (num_*.png)."""
import sys, os, glob, colorsys, numpy as np
from PIL import Image, ImageFilter
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); E=R+'/arte/logotipos/'; S=R+'/assets/ui/logos/'
ZONAS='vado_ceniza prados_ceniza vega_cuarzo sendero_molino sima_cuarzo alto_sello cripta_ceniza capilla_escarcha claustro_juicio bosque_petrificado marisma_sal cumbres_heladas minas_cuarzo balsa_hundida camara_horno abside_coro'.split()
# color de cada tramo de daño, de frio a caliente (tono, saturacion); los tres ultimos son golpe recibido, cura y bloqueo
TIRAS={'0':(.57,.18),'1':(.12,.2),'2':(.12,.72),'3':(.07,.9),'4':(.015,.9),'5':(.96,.88),'6':(.78,.6),'herida':(.0,.8),'cura':(.38,.6),'bloqueo':(.53,.5)}
CW,CH=74,104
def limpia(f):
    a=np.asarray(Image.open(f).convert('RGB')).astype(float); M=np.array([255.,0,255.])
    fondo=np.sqrt(((a-M)**2).sum(2))<95
    cerca=np.asarray(Image.fromarray((fondo*255).astype('uint8')).filter(ImageFilter.MaxFilter(7)))>0
    k=np.clip((np.minimum(a[...,0],a[...,2])-a[...,1])/255,0,1)     # cuanta magenta hay mezclada
    al=np.where(fondo,0,np.where(cerca,1-k,1)); al=np.where(al<.08,0,al)
    s=np.maximum(al,.08)[...,None]; c=np.where(cerca[...,None],(a-M*(1-al[...,None]))/s,a)
    im=Image.fromarray(np.dstack([np.clip(c,0,255),al*255]).astype('uint8'),'RGBA'); return im.crop(im.getchannel('A').point(lambda v:255*(v>40)).getbbox())
def cabe(i,w,h):
    r=min(w/i.width,h/i.height,1); return i.resize((max(1,round(i.width*r)),max(1,round(i.height*r))),Image.LANCZOS)
def digitos(im):
    """parte la fila de numeros en diez, por las columnas vacias"""
    v=(np.asarray(im)[...,3]>40).any(0); r=[];i=None
    for x,q in enumerate(list(v)+[False]):
        if q and i is None: i=x
        if not q and i is not None:
            if x-i>12: r.append(im.crop((i,0,x,im.height)))
            i=None
    assert len(r)==10,f'salen {len(r)} cifras'; return r
def tiras(im):
    fila=Image.new('RGBA',(CW*10,CH),(0,0,0,0))
    for n,d in enumerate(digitos(im)): q=cabe(d,CW-2,CH-6); fila.alpha_composite(q,(n*CW+(CW-q.width)//2,(CH-q.height)//2))
    a=np.asarray(fila).astype(float); v=np.clip(a[...,:3].mean(2)/255*1.08,0,1)
    borde=np.asarray(fila.getchannel('A').filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(.6))).astype(float)
    for k,(h,s) in TIRAS.items():
        c=np.array(colorsys.hsv_to_rgb(h,s,1)); m=np.clip((v-.72)/.28,0,1)[...,None]*.75; rgb=v[...,None]*(c*(1-m)+m)*255
        cara=Image.fromarray(np.dstack([np.clip(rgb,0,255),a[...,3]]).astype('uint8'),'RGBA')
        o=Image.fromarray(np.dstack([np.full(v.shape,12),np.full(v.shape,10),np.full(v.shape,18),borde]).astype('uint8'),'RGBA'); o.alpha_composite(cara); o.save(f'{S}num_{k}.png',optimize=True)
if __name__=='__main__':
    os.makedirs(S,exist_ok=True)
    for n in sys.argv[1:] or [os.path.basename(f)[:-4] for f in glob.glob(E+'*.png')]:
        i=limpia(E+n+'.png')
        if n=='digits': tiras(i)
        elif n in ZONAS: cabe(i,760,540).save(S+n+'.png',optimize=True); cabe(i,150,112).save(S+n+'_s.png',optimize=True)
        else: cabe(i,460,300).save(S+n+'.png',optimize=True)
        print(n)
