"""Vistas de frente (S) y de espalda (N): reposo, paso y carrera, con el mismo vestuario que el perfil."""
from armaduras import *; import armaduras
def limpia():
    f,e=src0['frente'].copy(),src0['espalda'].copy()
    e[106:]=np.where((np.arange(e.shape[0])[106:,None,None]>106)|(np.arange(e.shape[1])[None,:,None]<11),0,e[106:])
    m=e[50:78,2:12].copy(); e[50:78,42:]=0; e[50:78,42:52]=m[:,::-1] # mano derecha: espejo de la izquierda (tapaba un recuadro)
    # huecos del pelo
    c=[tuple(x) for x in((44,52,66),(52,61,76),(37,44,57))]
    for a,(x0,x1,y0,y1) in((e,(14,40,12,31)),(f,(12,17,12,28))):
        for y in range(y0,y1):
            r=np.where(a[y,:,3]>0)[0]
            for x in range(max(x0,r.min()+1),min(x1,r.max())):
                if a[y,x,3]==0: a[y,x]=[*(c[2] if (x*7+y//5)%5==0 else c[1] if (x*3+y//7)%7==1 else c[0]),255]
    return snap(f),snap(e)
src0={k:v.copy() for k,v in ORIG_SRC.items()}; FR,ES=limpia(); ES=np.pad(ES,((0,0),(0,55-ES.shape[1]),(0,0))); VL={}
def rec(a,poly): h_,w_=a.shape[:2]; m=Image.new('L',(w_*4,h_*4)); ImageDraw.Draw(m).polygon([(x*4,y*4) for x,y in poly],fill=255); return np.where((np.asarray(m.resize((w_,h_),Image.BOX))>127)[...,None],a,0).astype(np.uint8)
def ropa(n):
    if n in VL: return VL[n]
    d=ARMADURAS[n]; orig=n=='abrigo'; ds=d.get('descalza'); T=(lambda a,**k:a.copy()) if orig else (lambda a,desc=0,**k:tinte(a,{**d,**k},desc)); q={}
    q['cab']=rec(FR,[(10,0),(44,0),(44,29),(36,31),(33,34),(22,34),(19,31),(10,29)]); q['cabN']=rec(ES,[(11,0),(45,0),(45,29),(38,31),(17,31),(11,29)])
    t0=rec(FR,[(17,31),(38,31),(40,44),(37,58),(41,73),(13,73),(17,58),(15,44)]); t=T(t0)
    if not orig:
        ic=Image.open(IC+d['icono']+'.png').convert('RGBA'); al=t0[...,3]>0; I=virar(reduce(ic,d['torso'],28,42,22),d,d.get('vira')); z=np.zeros_like(t); z[31:73,13:41]=I; m=(z[...,3]>0)&al; t[m]=z[m]
        sh=np.where(np.roll(al,2,1)&np.roll(al,-2,1),1.,.6); t[...,:3]=(t[...,:3]*sh[...,None]).astype(np.uint8)
    q['tor']=t; vend=dict(cuero='4a3c2c 7d6a50 a08c6c c2b08e') if ds else {}; man=dict(metal='5f4b38 7a6349 8a7455 96805f') if ds else {}
    for s,x0,x1 in(('R',12,24),('L',30,44)):
        a=rec(FR,[(x0,70),(min(x1,40),70),(min(x1,40),90),(x1,96),(x1,109),(x0,109)]); p=T(a,**vend); pie=T(a,desc=1) if ds else p; p[101:]=pie[101:]; q['pie'+s]=p
        b=a.copy(); k,l=clase(a); g=(k==2); b[g,:3]=np.array([44,50,64]); b=T(b,**vend); e=rec(ES,[(x0-2,88),(x1,88),(x1,107),(x0-2,107)]); e=T(e,desc=1) if ds else T(e); m=(np.arange(110)[:,None]>=94); b=np.where(m[...,None],np.roll(e,1,0)[:110],b); q['pieN'+s]=b.astype(np.uint8)
    for s,po in(('R',[(1,31),(18,31),(18,45),(13,56),(12,76),(1,76)]),('L',[(36,31),(53,31),(53,76),(42,76),(41,56),(37,45)])):
        a=rec(FR,po); u=T(a,**man); v_=T(a,desc=ds); u[50:]=v_[50:]; q['bra'+s]=u
        if d.get('hombro'): I=virar(reduce(ic,d['hombro'],d['tam'][0]-1,d['tam'][1]-1,16),d,d.get('vira')); q['hom'+s]=I if s=='R' else I[:,::-1]
    for s,po in(('L',[(2,31),(15,31),(14,48),(11,60),(9,75),(2,75)]),('R',[(38,31),(53,31),(53,75),(44,75),(42,60),(40,48)])): a=rec(ES,po); u=T(a,**man); v_=T(a,desc=ds); u[50:]=v_[50:]; q['braN'+s]=u
    cp=rec(ES,[(15,30),(39,30),(41,44),(44,60),(50,80),(50,96),(3,96),(3,80),(10,60),(13,44)])
    if orig: q['capa']=cp
    elif d['capa']: E=cp.copy(); ks,l=clase(E); rampa(E,(ks==1)|(ks==2),l,h(d['capa'][0]),27,75); rampa(E,ks==3,l,h(d['capa'][1]),27,85); q['capa']=E
    else: # sin capa: espalda de la prenda, con cinturon
        E=T(rec(ES,[(15,30),(39,30),(41,44),(38,58),(42,74),(12,74),(16,58),(13,44)]),**(dict(tela='33373b 4b5054 646a6c 83867f') if n=='chaleco' else {})); al=E[...,3]>0
        for y,c in((56,1),(57,2),(58,1)): E[y][al[y]]=[*h(d['cuero'])[c],255]
        q['dorso']=E
    if d.get('corona'):
        for k in('cab','cabN'): z=np.pad(q[k],((8,0),(0,0),(0,0))); q[k]=corona(z,20 if k=='cab' else 21,7,0)
    VL[n]=q; return q
def pega(C,a,dx,dy,sombra=0): # a: sprite 0..110 -> lienzo (pies en 168, centro x 104)
    ys,xs=np.where(a[...,3]>0); Y,X=ys+60+int(round(dy)),xs+77+int(round(dx)); g=(Y>=0)&(Y<H)&(X>=0)&(X<W); c=a[ys[g],xs[g]].copy(); c[:,:3]=(c[:,:3]*(1-sombra)).astype(np.uint8); C[Y[g],X[g]]=c
def filas(a,tramos): # remuestrea franjas verticales: [(y0,y1,Y0,Y1)]
    o=np.zeros_like(a)
    for y0,y1,Y0,Y1 in tramos:
        n=int(round(Y1))-int(round(Y0))
        for j in range(max(n,0)):
            y=int(y0+(j+.5)*(y1-y0)/n); t=int(round(Y0))+j
            if 0<=t<o.shape[0]: m=a[y,:,3]>0; o[t][m]=a[y][m]
    return o
# rodilla arriba (px), pie arriba (px) en 8 fases
RK=[2,0,0,0,1,3,9,7]; RF=[1,0,0,3,13,19,17,8]; WK=[1,0,0,0,0,1,4,3]; WF=[0,0,0,1,4,7,6,2]
def ciclo1(k,t): n=len(k); x=t%1*n; i=int(x); f=x-i; return k[i%n]*(1-f)+k[(i+1)%n]*f
def vista(p,n):
    q=ropa(n); N=p['v']=='N'; k=p['k']; t=p['t']; C=np.zeros((H,W,4),np.uint8); D=C.copy(); an=dict(idle=0,walk=.45,run=1.)[k]; c=np.cos(2*np.pi*t)
    bob={'idle':.6*np.sin(2*np.pi*t)+.4,'walk':1.2*abs(c),'run':2.8*abs(c)}[k]; vuelo=0 if k!='run' else -2.2*abs(np.sin(2*np.pi*t)); by=bob+vuelo+(1 if k=='run' else 0); sw=an*1.3*np.sin(2*np.pi*t)
    def pierna(C,s):
        u=t+(.5 if s=='L' else 0); K,F=(RK,RF) if k=='run' else (WK,WF); r,f=(ciclo1(K,u),ciclo1(F,u)) if k!='idle' else (0,0); r=r*(.45 if N else 1); a=q[('pieN' if N else 'pie')+s]; ky=89-r; fy=108-f
        pega(C,filas(a,[(70,89,70+by,ky),(89,109,ky,max(fy,ky+7)+1)]),(1 if s=='R' else -1)*an*1.5,0,.22*min(f,12)/12 if not N else .1)
    def capa(C,som):
        if 'capa' not in q: return
        a=q['capa']; o=np.zeros_like(a)
        for y in range(30,97):
            v_=(y-30)/66; dx=int(round((np.sin(2*np.pi*(2*t if an else t)-v_*3.2)*(1.6*an+.5)+sw*1.2)*v_)); fl=1+an*.16*v_*(1 if N else .6)
            for x in range(3,51):
                X=int(round(27+(x-27)/fl))-dx
                if 0<=X<a.shape[1] and a[y,X,3]: o[y,x]=a[y,X]
        sub=an*(5+2.5*abs(c)); pega(C,filas(o,[(30,62,30,62),(62,97,62,97-sub)]),sw*.4,by,som)
    def brazo(C,s):
        a=q[('braN' if N else 'bra')+s]; g=c*(-1 if s=='R' else 1)*an; L=1-.24*max(g,0)-.1*max(-g,0); a=filas(a,[(30,50,30,50),(50,76,50,50+26*L)]); 
        o=np.zeros_like(a); sg=1 if (s=='R')!=N else -1
        for y in range(110): o[y]=np.roll(a[y],int(round(sg*max(y-44,0)/30*(3.4*max(g,0)-1.2*max(-g,0)))),0)
        pega(C,o,sw*.6,by,.1 if g<-.3 else 0); hx=(6 if s=='R' else 47); hx=53-hx if N else hx; hy=50+21*L
        if 'hom'+s in q: h_=q['hom'+s]; h_=h_[:,::-1] if N else h_; cx=12 if hx<27 else 42; z=np.zeros((110,55,4),np.uint8); y0,x0=30,max(0,min(55-h_.shape[1],cx-h_.shape[1]//2)); z[y0:y0+h_.shape[0],x0:x0+h_.shape[1]]=h_; pega(C,z,sw*.6,by)
        dx=sg*max(hy-44,0)/30*(3.4*max(g,0)-1.2*max(-g,0)); return np.array([77+hx+dx+sw*.6,60+hy+by])
    cab=q['cabN' if N else 'cab']; cy_=60 if not ARMADURAS[n].get('corona') else 52; hb=by+(.5 if k=='run' else 0)
    if N:
        for s in'RL': pierna(D,s)
        if 'dorso' in q: pega(D,q['dorso'],sw*.4,by); hs={s:brazo(D,s) for s in'LR'}
        else: hs={s:brazo(D,s) for s in'LR'}; capa(D,0)
        pega(D,cab,sw*.7,hb+cy_-60); m=hs['R']; ang=-44+7*c*an
        return contorno(C),(m,ang),contorno(D)
    capa(C,.42)
    for s in('RL' if np.sin(2*np.pi*t)<0 else 'LR'): pierna(C,s)
    pega(C,q['tor'],sw*.4,by); hs={s:brazo(C,s) for s in'LR'}; pega(C,cab,sw*.7,hb+cy_-60); m=hs['R']; ang=-136-7*c*an; contorno(C)
    y,x=int(m[1]),int(m[0]); D[y-3:y+3,x-3:x+4]=C[y-3:y+3,x-3:x+4]
    return C,(m,ang),D
