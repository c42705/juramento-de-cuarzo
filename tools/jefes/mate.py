"""Quita el fondo de una hoja de referencia (fondo liso oscuro, contorno negro) y la amplia x2. Devuelve RGBA float."""
import numpy as np
from PIL import Image, ImageDraw
Z=2
def crece(m,n=1):
    for _ in range(n): q=m.copy(); q[1:]|=m[:-1]; q[:-1]|=m[1:]; q[:,1:]|=m[:,:-1]; q[:,:-1]|=m[:,1:]; m=q
    return m
def difum(a,n=1):
    for _ in range(n): p=np.pad(a,1,mode='edge'); a=(p[:-2,1:-1]+p[2:,1:-1]+p[1:-1,:-2]+p[1:-1,2:]+4*p[1:-1,1:-1])/8
    return a
def inunda(paso,semilla):
    """relleno por barridos: rapido sin scipy"""
    m=semilla&paso
    while True:
        a=m.sum()
        for eje in (0,1):
            for s in (1,-1):
                M=(m if eje==0 else m.T)[::s]; Q=(paso if eje==0 else paso.T)[::s]
                f=np.zeros(M.shape[1],bool); R=np.empty_like(M)
                for i in range(M.shape[0]): f=(f|M[i])&Q[i]; R[i]=f
                R=R[::s]; m=m|(R if eje==0 else R.T)
        if m.sum()==a: return m
def mate(ruta,brillo=58,negro=7,semillas=()):
    im=Image.open(ruta).convert('RGB'); im=im.resize((im.width*Z,im.height*Z),Image.LANCZOS); a=np.asarray(im).astype(float)
    H,W=a.shape[:2]; yy,xx=np.mgrid[:H,:W]; u,v=xx/W-.5,yy/H-.5; L=a.max(2); med=np.median(L)
    ok=(abs(L-med)<9); B=np.stack([np.ones_like(u),u,v,u*u,v*v,u*v],-1); fondo=np.empty_like(a)
    for c in range(3): k,*_=np.linalg.lstsq(B[ok][::37],a[...,c][ok][::37],rcond=None); fondo[...,c]=B@k
    d=a.max(2)-fondo.max(2); lin=crece(d<-negro,1); paso=~lin&(d<brillo)
    sem=np.zeros((H,W),bool); sem[[100,-100]]=1; sem[:,[90,-90]]=1
    for x,y in semillas: sem[y*Z-2:y*Z+3,x*Z-2:x*Z+3]=1
    ancho=~crece(~paso,3); fuera=crece(inunda(ancho,sem),3)&paso   # solo pasa por huecos anchos: no se cuela en la armadura
    fuera=crece(fuera,1)&(d>-negro-4)&(d<brillo+20)
    # fondo encerrado (entre brazo y torso, sombra del suelo): liso, oscuro y azulado; la armadura es gris o parda
    liso=np.abs(L-difum(L,4))<3.2; az=(a[...,2]-a[...,0]>4.5)&(L<66)&liso; az=~crece(~crece(az,1),1); az=crece(~crece(~az,3),4)&(a[...,2]-a[...,0]>3)&(L<70)
    return a,fuera,az
def alfa(a,fuera):
    den=~fuera; q=crece(~crece(fuera,1),1)&den   # quita motas
    return np.dstack([a,np.clip(difum(q.astype(float),1)*1.6-.45,0,1)*255])
def fases(rutas,semillas,libres,azul=(),quita=()):
    """Las fases comparten calco: lo macizo en una lo es en todas, salvo en las zonas libres (x0,y0,x1,y1) de la ultima."""
    from multiprocessing import Pool
    with Pool(3) as p: R=p.starmap(mate,[(r,58,7,semillas) for r in rutas])
    com=R[0][1]
    M=lambda pol:(lambda I:(ImageDraw.Draw(I).polygon([tuple(float(c)*Z for c in q.split(',')) for q in pol.split()],fill=1),np.array(I)>0)[1])(Image.new('L',com.shape[::-1]))
    for x0,y0,x1,y1 in azul:   # reflejos azules de la armadura: ahi no se busca fondo encerrado
        for q in R: q[2][y0*Z:y1*Z,x0*Z:x1*Z]=0
    com=(R[0][1]&R[1][1])|(R[0][2]&R[1][2]); F=[com,com,com.copy()]
    for pol in quita: F[2]|=M(pol)
    for pol in libres:
        m=M(pol); F[2][m]=(R[2][1]|R[2][2])[m]
    for pol in quita: F[2]|=M(pol)
    return [alfa(q[0],f) for q,f in zip(R,F)]
CENT=dict(rutas=[f'referencias/centinela/fase{i}.jpeg' for i in (1,2,3)],
 semillas=[(258,395),(225,395),(815,385),(400,655),(370,660),(195,300),(312,300)],
 libres=['318,238 346,238 346,262 372,262 372,335 318,335','226,112 246,112 248,138 258,133 266,138 272,112 289,112 291,150 284,168 228,168',
  '774,112 792,112 798,146 814,134 830,146 836,112 854,112 854,170 774,170','536,150 560,140 566,112 594,112 594,170 536,170',
  '420,440 484,440 484,494 420,484','808,480 870,480 870,530 808,530','876,585 942,575 942,668 876,668'],
 azul=[(434,596,492,672),(512,326,580,420),(300,590,400,682)],quita=['341,232 374,230 374,292 354,292 347,264 342,252'])
if __name__=='__main__':
    S=Image.new('RGB',(1900,3*560),(150,90,150))
    for i,r in enumerate(fases(**CENT)):
        g=Image.fromarray(r.clip(0,255).astype('uint8'),'RGBA')
        for k,(c,x) in enumerate((((160,140,760,860),0),((900,220,1860,860),420),((540,860,1980,1390),1180))):
            I=g.crop(c); z=min((420,760,720)[k]/I.width,560/I.height); I=I.resize((int(I.width*z),int(I.height*z)),Image.LANCZOS); S.paste(I,(x,i*560),I)
    S.save('.pruebas/mate.png')
