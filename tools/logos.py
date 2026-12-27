"""Prepara los logotipos y los números de daño a partir de los dibujos de arte/logotipos (fondo magenta).
Uso: python3 tools/logos.py [nombre ...]   sin nombres, todos. Para cambiar un diseño: sustituye su PNG en arte/logotipos y vuelve a pasarlo.
Salen a assets/ui/logos: palabras y zonas recortadas, zonas también en pequeño (_s) y una tira 0-9 ! + - por color (num_*.png) con su fuego y su ceniza."""
import sys, os, glob, colorsys, numpy as np
from PIL import Image, ImageDraw, ImageFilter
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); E=R+'/arte/logotipos/'; S=R+'/assets/ui/logos/'
ZONAS='vado_ceniza prados_ceniza vega_cuarzo sendero_molino sima_cuarzo alto_sello cripta_ceniza capilla_escarcha claustro_juicio bosque_petrificado marisma_sal cumbres_heladas minas_cuarzo balsa_hundida camara_horno abside_coro'.split()
# color de cada tira de cifras (tono, saturacion); la natural es el metal del dibujo, sin teñir
TIRAS={'natural':None,'critico':(.142,.9),'rojo':(.995,.92),'cura':(.38,.68)}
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
def signos(uno,cuatro):
    """!, + y - tallados con el mismo bisel y el metal de las cifras: el dibujo de Gemini solo trae numeros"""
    h=uno.height; tex=np.asarray(uno.crop((uno.width*4//10,h//4,uno.width*7//10,h*3//4)).resize((h,h),Image.BICUBIC).filter(ImageFilter.GaussianBlur(1))).astype(float)[...,:3]
    formas={'!':[[(.30,.03),(.70,.03),(.60,.66),(.40,.66)],[(.5,.74),(.66,.86),(.5,.98),(.34,.86)]],'+':[[(.38,.22),(.62,.22),(.62,.42),(.82,.42),(.82,.66),(.62,.66),(.62,.86),(.38,.86),(.38,.66),(.18,.66),(.18,.42),(.38,.42)]],'-':[[(.2,.43),(.8,.43),(.86,.54),(.8,.65),(.2,.65),(.14,.54)]]}
    r=[]
    for k in '!+-':
        m=Image.new('L',(h,h)); d=ImageDraw.Draw(m)
        for f in formas[k]: d.polygon([(x*h,y*h) for x,y in f],fill=255)
        alto=np.zeros((h,h)); q=m
        for _ in range(h//13): alto+=np.asarray(q)/255.; q=q.filter(ImageFilter.MinFilter(3))
        alto=np.asarray(Image.fromarray((alto*8).clip(0,255).astype('uint8')).filter(ImageFilter.GaussianBlur(2.2))).astype(float)/8
        gy,gx=np.gradient(alto); luz=np.clip(1-.42*(gx*.6+gy)-.0,.42,1.35)[...,None]
        g=Image.fromarray(np.dstack([(tex*luz*1.02).clip(0,255),np.asarray(m)]).astype('uint8'),'RGBA')
        o=Image.new('RGBA',(h,h),(26,22,26,0)); o.putalpha(m.filter(ImageFilter.MaxFilter(9))); o.alpha_composite(g); r.append(o.crop(o.getbbox()) if k=='!' else o.crop((h//10,0,h*9//10,h)))
    return r
def humo(nombre,fuego,colores,cuadros=10,w=192,h=144):
    """tira animada para poner detras del numero: llamas (fuego) o ceniza que sube"""
    az=np.random.default_rng(7); y,x=np.mgrid[0:h,0:w]; u=1-y/h; hoja=Image.new('RGBA',(w*cuadros,h))
    ruido=lambda nx,ny:np.asarray(Image.fromarray((az.random((ny,nx))*255).astype('uint8')).resize((w,h*3),Image.BICUBIC)).astype(float)/255
    r1,r2=ruido(13,18),ruido(27,40); motas=az.random((46,5))
    for c in range(cuadros):
        t=c/cuadros; borde=np.clip(np.minimum(x,w-1-x)/(w*.16),0,1)
        if fuego:
            n=r1[int(t*h*1.3):][:h]*.62+r2[int(t*h*1.9):][:h]*.38
            v=np.clip((n*1.5+.12-u*1.05)*borde**.6*1.35,0,1)*np.clip(u*9,0,1)
        else:
            v=np.zeros((h,w))
            for px,py,vel,tam,fa in motas:
                q=(py+t*(.5+vel*.6))%1; cx=(px*.86+.07+.035*np.sin(6.3*(q+fa)))*w; cy=(1-q)*h; k=1.3+tam*2.6
                v+=np.exp(-(((x-cx)/k)**2+((y-cy)/(k*.8))**2))*np.sin(np.pi*q)*1.3
            v=np.clip(v+.0,0,1)
        P=np.array(colores,float); e=v*(len(P)-1); i=np.clip(e.astype(int),0,len(P)-2); f=(e-i)[...,None]
        rgb=P[i]*(1-f)+P[i+1]*f; hoja.paste(Image.fromarray(np.dstack([rgb,np.clip(v*1.7,0,1)*(235 if fuego else 255)]).clip(0,255).astype('uint8'),'RGBA'),(c*w,0))
    hoja.save(f'{S}{nombre}.png',optimize=True)
def tiras(im):
    g=digitos(im); fila=Image.new('RGBA',(CW*13,CH),(0,0,0,0))
    for n,d in enumerate(g+signos(g[1],g[4])): q=cabe(d,CW-2,CH-6); fila.alpha_composite(q,(n*CW+(CW-q.width)//2,(CH-q.height)//2))
    a=np.asarray(fila).astype(float); v=np.clip(a[...,:3].mean(2)/255*1.08,0,1)
    borde=np.asarray(fila.getchannel('A').filter(ImageFilter.MaxFilter(5)).filter(ImageFilter.GaussianBlur(.6))).astype(float)
    for k,hs in TIRAS.items():
        h,s=hs or (0,0); c=np.array(colorsys.hsv_to_rgb(h,s,1)); m=np.clip((v-.72)/.28,0,1)[...,None]*.75; w=np.clip(v*1.3,0,1)[...,None]**(np.array([.55,1.05,1.6]) if k=='critico' else 1); rgb=(w if k=='critico' else v[...,None])*(c*(1-m)+m)*255 if hs else a[...,:3]*1.12
        cara=Image.fromarray(np.dstack([np.clip(rgb,0,255),a[...,3]]).astype('uint8'),'RGBA')
        o=Image.fromarray(np.dstack([np.full(v.shape,12),np.full(v.shape,10),np.full(v.shape,18),borde]).astype('uint8'),'RGBA'); o.alpha_composite(cara); o.save(f'{S}num_{k}.png',optimize=True)
    humo('fuego',True,[(120,20,0),(206,54,4),(246,104,8),(255,150,24),(255,204,80)])
    humo('fuego_rojo',True,[(60,0,4),(150,8,8),(220,34,14),(250,86,26),(255,150,60)])
    humo('ceniza_verde',False,[(10,70,34),(38,170,84),(120,240,150),(226,255,226)])
if __name__=='__main__':
    os.makedirs(S,exist_ok=True)
    for n in sys.argv[1:] or [os.path.basename(f)[:-4] for f in glob.glob(E+'*.png')]:
        i=limpia(E+n+'.png')
        if n=='critical': # la hoja llega cortada arriba en el dibujo: se desvanece en vez de acabar en seco
            a=np.asarray(i).astype(float); a[...,3]*=np.clip(np.arange(i.height)/(i.height*.16),0,1)[:,None]; i=Image.fromarray(a.astype('uint8'),'RGBA')
        if n=='digits': tiras(i)
        elif n in ZONAS: cabe(i,760,540).save(S+n+'.png',optimize=True); cabe(i,150,112).save(S+n+'_s.png',optimize=True)
        else: cabe(i,460,300).save(S+n+'.png',optimize=True)
        print(n)
