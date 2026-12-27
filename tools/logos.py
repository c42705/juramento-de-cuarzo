"""Quita el fondo magenta a un logotipo y lo recorta. Uso: python3 -I tools/logos.py entrada.png salida.png"""
import sys, numpy as np
from PIL import Image, ImageFilter
def limpia(f):
    a=np.asarray(Image.open(f).convert('RGB')).astype(float); M=np.array([255.,0,255.])
    d=np.sqrt(((a-M)**2).sum(2)); fondo=d<95
    cerca=np.asarray(Image.fromarray((fondo*255).astype('uint8')).filter(ImageFilter.MaxFilter(7)))>0
    k=np.clip((np.minimum(a[...,0],a[...,2])-a[...,1])/255,0,1)     # cuanta magenta hay mezclada
    al=np.where(fondo,0,np.where(cerca,1-k,1)); al=np.where(al<.08,0,al)
    s=np.maximum(al,.08)[...,None]; c=np.where(cerca[...,None],(a-M*(1-al[...,None]))/s,a)
    im=Image.fromarray(np.dstack([np.clip(c,0,255),al*255]).astype('uint8'),'RGBA'); return im.crop(im.getchannel('A').point(lambda v:255*(v>40)).getbbox())
def digitos(im):
    """parte la fila de numeros en diez, por las columnas vacias"""
    v=(np.asarray(im)[...,3]>40).any(0); r=[];i=None
    for x,q in enumerate(list(v)+[False]):
        if q and i is None: i=x
        if not q and i is not None:
            if x-i>12: r.append(im.crop((i,0,x,im.height)))
            i=None
    return r
if __name__=='__main__': limpia(sys.argv[1]).save(sys.argv[2])
