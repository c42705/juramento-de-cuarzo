"""Vestuario modular: cada armadura = rampas de color por material + torso y hombreras tomados de su icono."""
from ataque import *; import ataque
from PIL import ImageFilter
IC=B+'/../../assets/icons/armor_'
h=lambda s:[tuple(int(x[i:i+2],16) for i in(0,2,4)) for x in s.split()]
PIEL=h('6b3a30 a8644c d6936c efbd92 f7d3ad')
# tela, metal, cuero, capa(tela, borde) | torso: caja del icono (x0,y0,x1,y1) | hombrera: caja, tamano en px, ancla
ARMADURAS=dict(
 harapos=dict(icono='marked_rags',tela='2a2018 44352a 5f4b38 7a6349 96805f',metal='5b4a38 7d6a50 a08c6c c2b08e',cuero='4a382a 6b5440 8c7355',torso=(.23,.05,.77,.93),capa=0,descalza=1),
 chaleco=dict(icono='ash_vest',tela='1f2226 33373b 4b4f50 686a66 88877d',metal='5a5448 857c6a b0a68e d8cfb6',cuero='2e1d16 4c2f20 6e452c 91623f',torso=(.2,.02,.8,.95),capa=0),
 abrigo=dict(icono='worn_coat'),
 centinela=dict(icono='sentinel_cuirass',tela='15161b 22242b 32343c 474850 60605f',metal='2e2723 57493c 8a6c4a c0925a f0cf94',cuero='1d1816 332a26 5a4433 a87440',capa=('14161c 22252e 323640 454a55','4a3222 8a5f36 c08a4c'),vira=(.45,0),torso=(.27,.05,.73,.9),hombro=(.12,.1,.38,.43),tam=(17,17)),
 escarcha=dict(icono='frost_mantle',tela='16203a 23345a 35507e 5078a6 82aed0',metal='2f6288 5b9cc0 9ad2e8 d4f4fc ffffff',cuero='24445e 4680a0 86bcd4 c8ecf6',capa=('141a38 212a54 303d72 465690','5c8cb8 9cd0ea dff6ff'),vira=(.72,0),torso=(.26,.06,.74,.93),hombro=(.1,.03,.38,.42),tam=(20,20)),
 regia=dict(icono='eternal_regalia',tela='121a3c 1c2b62 2a4190 4564bc 7090dc',metal='5a3510 a06a1c dca03a f8d470 fff4c0',cuero='43270f 84551a c48a30 f0c45c',capa=('121c4c 1c2f7c 2a48ac 4468d0','7a4e14 c8902e f8d470'),vira=(.72,1),torso=(.29,.04,.71,.95),hombro=(.12,.08,.38,.43),tam=(17,17),corona=1))
ORIG_SRC={k:x.copy() for k,x in src.items()}; BASE=dict(P); LISTO={}
lum=lambda c:c[...,0]*.3+c[...,1]*.55+c[...,2]*.15
def clase(a): # 0 tinta/vacio 1 tela 2 metal 3 cuero 4 piel
    c=a[...,:3].astype(float); l=lum(c); rb=c[...,0]-c[...,2]; k=np.where((rb>38)&(l>128),4,np.where((rb>7)&(l<=140),3,np.where(l>84,2,1))); k[(l<27)|(a[...,3]==0)]=0; return k,l
def rampa(a,m,l,cols,lo,hi):
    c=np.array(cols); i=np.clip(((l-lo)/(hi-lo)*len(c)).astype(int),0,len(c)-1); a[m]=np.dstack([c[i],np.full(l.shape,255)])[m].astype(np.uint8)
def tinte(im,d,desc=0):
    a=im.copy(); k,l=clase(a); rampa(a,k==1,l,h(d['tela']),27,84); rampa(a,k==2,l,h(d['metal']),84,215); rampa(a,k==3,l,PIEL if desc else h(d['cuero']),27,120); return a
def pieza(im,a,b=None): q=Part.__new__(Part); q.im=np.pad(im,((2,2),(2,2),(0,0))); q.big=epx(epx(epx(q.im))); q.a=np.array(a,float); q.b=np.array(b if b is not None else (a[0],a[1]+10),float); return q
def de(p,f): return pieza(f(p.im)[2:-2,2:-2],p.a,p.b)
def reduce(ic,caja,w,hh,cols=18): # icono grande -> pocos pixeles nitidos
    i=ic.crop([round(z*ic.width) for z in caja]); pm=np.asarray(i).astype(float); al=pm[...,3:]/255; pre=Image.fromarray(np.dstack([pm[...,:3]*al,pm[...,3]]).round().astype(np.uint8)); q=np.asarray(pre.resize((w,hh),Image.BOX)).astype(float); A_=q[...,3:]/255; c=q[...,:3]/np.maximum(A_,1e-3)
    s=Image.fromarray(np.clip(c,0,255).astype(np.uint8)).filter(ImageFilter.UnsharpMask(1,110,0)); c=np.asarray(s).astype(float); m=lum(c)[A_[...,0]>.5].mean(); c=np.clip((c-m)*1.25+m*1.12+6,0,255).astype(np.uint8); c=np.asarray(Image.fromarray(c).quantize(cols,method=Image.Quantize.MEDIANCUT,dither=0).convert('RGB')); return np.dstack([c,np.where(A_[...,0]>.5,255,0)]).astype(np.uint8)
def virar(I,d,f): # acerca los colores del icono a las rampas de la armadura: calido -> metal, frio -> tela/metal
    if not f: return I
    o=I.copy(); l=lum(I.astype(float)); w=I[...,0].astype(int)-I[...,2]>6; w=w if f[1] else np.ones_like(w); m=I[...,3]>0; lo,hi=np.percentile(l[m],[4,97]); c=I.copy(); rampa(c,m&w,l,[h(d['tela'])[0]]+h(d['metal']),lo,hi); rampa(c,m&~w,l,h(d['tela']),lo,hi*.8); o[m,:3]=(I[m,:3]*(1-f[0])+c[m,:3]*f[0]).astype(np.uint8); return o
def corona(im,ox,oy,lado): # diadema de oro y cristal, a mano
    a=im; pal={'o':(248,212,112),'d':(160,106,28),'b':(110,216,255),'w':(236,252,255),'k':INK,'n':(48,120,200)}
    dib=["......k......",".....kwk.....","..k..kbk..k..",".kwk.kbk.kwk.",".kbk.kbk.kbk.",".kbkknbnkkbk.","koookobokoook","kddodondodddk",".kkkkkkkkkkk."]
    for y,f in enumerate(dib):
        for x,c in enumerate(f):
            if c!='.' and 0<=y+oy<a.shape[0] and 0<=x+ox<a.shape[1]: a[y+oy,x+ox]=[*pal[c],255]
    return a
YC=dict(head=8,head2=8)
def hacer(n):
    d=ARMADURAS[n]
    if n=='abrigo': return dict(BASE),ORIG_SRC['espalda'],True
    q={}; ic=Image.open(IC+d['icono']+'.png').convert('RGBA'); ds=d.get('descalza')
    for k,p in BASE.items():
        if k.startswith('head'):
            def f(a,k=k):
                b=tinte(a,d); y=np.arange(a.shape[0])[:,None]; keep=(y<30)|(clase(a)[0]==4); o=np.where(keep[...,None],a,b)
                return o
            q[k]=de(p,f)
        elif k=='torso':
            t=tinte(p.im,d); al=p.im[...,3]>0; ys,xs=np.where(al); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1; I=virar(reduce(ic,d['torso'],x1-x0,y1-y0,22),d,d.get('vira'))
            # leve giro a 3/4: el centro del pecho queda un poco a la derecha
            wd=x1-x0; u=np.arange(wd)/(wd-1); g=np.clip((u**1.18)*(wd-1),0,wd-1).round().astype(int); I=I[:,g]; z=np.zeros_like(t); z[y0:y1,x0:x1]=I; m=(z[...,3]>0)&al; t[m]=z[m]
            sh=np.ones(t.shape[:2]); 
            for y in range(y0,y1):
                r=np.where(al[y])[0]
                if len(r): sh[y,r[0]:r[0]+3]=.62; sh[y,r[-1]-1:r[-1]+1]=.7; sh[y,r[0]]=.35; sh[y,r[-1]]=.35
            t[...,:3]=(t[...,:3]*sh[...,None]).astype(np.uint8); q[k]=pieza(t[2:-2,2:-2],p.a,p.b)
        else:
            e=dict(d)
            if ds and k[:2]=='sh': e['cuero']='4a3c2c 7d6a50 a08c6c c2b08e' # vendas
            if ds and k[:2]=='up': e['metal']='5f4b38 7a6349 8a7455 96805f'
            q[k]=de(p,lambda a,k=k,e=e:tinte(a,e,ds and k[:2] in('ft','fo')))
    if d.get('hombro'):
        w,hh=d['tam']; I=virar(reduce(ic,d['hombro'],w,hh,16),d,d.get('vira')); q['pdR']=pieza(I,(w*.56,hh*.42)); q['pdL']=pieza(I[:,::-1].copy(),(w*.44,hh*.42))
    if d.get('corona'): 
        for k,ox in(('head',30),('head2',31)): im=np.pad(q[k].im[2:-2,2:-2],((8,0),(0,0),(0,0))); q[k]=pieza(corona(im,ox,YC[k],0),q[k].a+[0,8])
    E=ORIG_SRC['espalda'].copy()
    if d['capa']: ks,l=clase(E); rampa(E,(ks==1)|(ks==2),l,h(d['capa'][0]),27,75); rampa(E,ks==3,l,h(d['capa'][1]),27,85)
    return q,E,bool(d['capa'])
def vestir(n):
    if n not in LISTO: LISTO[n]=hacer(n)
    q,E,c=LISTO[n]; P.clear(); P.update(q); src['espalda']=E; ataque.VEST['capa']=c
