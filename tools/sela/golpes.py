"""Ataques de frente (S) y de espalda (N), sacados de las poses de perfil: lo que alli es adelante, aqui viene hacia la camara o se aleja.
Y tres cuartos: hacia abajo en diagonal (D) y hacia arriba en diagonal (U)."""
from exportar import *; import vistas; from vistas import ropa,pega,filas
KM,KE,KP=.42,.68,.3 # cuanto baja en pantalla un paso adelante: mano, espada, pies
# barrido de la hoja a lo ancho, por cuadro: -1 lado de la mano que la lleva, 1 el otro
LAT=dict(
 atk1=[-.3,-.55,-.7,-.75,-.35,.25,.7,.8,.75,.45,-.1],atk2=[.5,.85,.8,.15,-.45,-.5,-.35,-.1],atk3=[-.2,-.25,-.25,-.2,.05,.05,.05,0,-.1,-.2],
 heavy=[-.4,-.5,-.25,-.1,-.1,.1,.12,.12,.12,0,-.1],reves=[.4,.8,.95,-.2,-.7,-.85,-.7,-.3],alza=[.3,.55,.6,.1,-.15,-.2,-.2,-.2],
 rafaga=[-.2,-.2,.05,-.2,-.25,-.2,.3,-.2,.05,-.2,-.3,.05,.05,-.1],martillo=[-.4,-.4,-.2,-.2,-.1,0,.05,.05,.05,.05,0,-.1],clavar=[-.4,-.4,-.1,0,0,0,0,0,0,0,-.05,-.1],
 arte=[-.1,0,0,0,0,0,0,0,-.1],cast=[-.4,-.5,-.6,-.6,-.7,-.7,-.7,-.4],dash=[-.6]*4,hurt=[-.7,-.6,-.4],caida=[-.6]*8,caidaAtras=[-.6]*7)
# mano que cruza por delante del cuerpo: 1 del todo
CRUZA=dict(atk1=1.,atk2=1.,atk3=.75,heavy=.9,reves=1.,alza=.8,rafaga=.75,martillo=.9,clavar=.95,arte=1.,cast=.2,dash=.1,hurt=.2,caida=.2,caidaAtras=.2)
class Pz(Part): # como Part, pero de una prenda ya vestida
    def __init__(s,A,filas_,a,b=None):
        q=A.copy(); q[:filas_[0]]=0; q[filas_[1]:]=0; s.im=np.pad(q,((2,2),(2,2),(0,0))); s.big=epx(epx(epx(s.im))); s.a=np.array(a,float); s.b=np.array(b if b else (a[0],a[1]+10),float)
VP={}
def piezas(k):
    if k in VP: return VP[k]
    q=ropa(k); o=dict(q=q); cr=8 if ARMADURAS[k].get('corona') else 0
    o['cab']=Pz(q['cab'],(0,45),(27,31+cr)); o['cabN']=Pz(q['cabN'],(0,45),(28,31+cr)); o['tor']=Pz(q['tor'],(0,110),(27,66))
    if 'dorso' in q: o['dorso']=Pz(q['dorso'],(0,110),(27,66))
    for v_,s,h_,e,m in(('','R',(13,37),(9,53),(7,71)),('','L',(42,37),(47,53),(48,71)),('N','L',(12,37),(8,53),(7,70)),('N','R',(43,37),(46,53),(48,70))):
        a=q['bra'+v_+s]; o['up'+v_+s]=Pz(a,(0,56),h_,e); o['fo'+v_+s]=Pz(a,(50,110),e,m)
        if 'hom'+s in q: H_=q['hom'+s]; H_=H_[:,::-1] if v_ else H_; o['pd'+v_+s]=Pz(H_,(0,99),(H_.shape[1]/2,H_.shape[0]*.42))
    VP[k]=o; return o
R2=lambda x,y:np.array([x+77,y+60],float) # sprite de frente o espalda -> lienzo
def golpe(p,k):
    n,i,V=p['g'],p['i'],p['v']; b=A[n][i]; N=V=='N'; s=-1 if N else 1; z=piezas(k); q=z['q']; l=LAT[n][min(i,len(LAT[n])-1)]; cr=CRUZA[n]; fw0=np.cos(np.radians(b['sw']))
    if n in('caida','caidaAtras'): return _golpe_caida(b,i,V,k)
    if N and fw0>.35: l=(1 if l>=-.05 else -1)*max(abs(l),.62*min(1,fw0*1.4)) # de espaldas, la hoja que se aleja asoma por un lado: si no, la tapa la capa
    C=np.zeros((H,W,4),np.uint8); D=C.copy()
    px,py=b['pel']; by=py+px*KP*s; lean=b['lean']; rol=(l*7)*(-1 if N else 1)*(1 if n not in('hurt','dash','cast') else .4); m=-1 if N else 1 # m: lado de pantalla de la mano derecha al reves
    cen=R2(27,66)+v(0,by); sh=lean*.16 if not N else -lean*.05; T=lambda x,y:rot(R2(x,y)+v(0,by),cen,rol)+v(0,sh)
    sR,sL=(T(43,37),T(12,37)) if N else (T(13,37),T(42,37)); lado=1 if not N else -1 # +1: la mano derecha queda a la izquierda de la pantalla
    def pie(C,t):
        fx,fy=b['f'+t]; an=3 if abs(fx)>8 else 1; dx=(-an if t=='R' else an)*lado; Y=108+fy+fx*KP*s*.75; hy=70+by; a=q[('pieN' if N else 'pie')+t]
        r=max(Y-19-(abs(b['f'+t][1])*.15),hy+9); pega(C,filas(a,[(70,89,hy,r),(89,109,r,max(Y,r+8)+1)]),dx,0,.16 if (fx*s<-6) else 0)
    def capa(C,som):
        if 'capa' not in q: return
        a=q['capa']; o=np.zeros_like(a); w=max(b['w'],-.3); 
        for y in range(30,97):
            t=(y-30)/66; dx=int(round((np.sin(i*1.9-t*3.4)*(1.2+1.6*abs(w))+rol*-.7)*t)); fl=1+(.10+.26*max(w,0))*t
            for x in range(3,51):
                X=int(round(27+(x-27)/fl))-dx
                if 0<=X<a.shape[1] and a[y,X,3]: o[y,x]=a[y,X]
        sube=(16*max(w,0) if N else 12*max(w,0))+(-6 if w<0 else 0); pega(C,filas(o,[(30,58,30+sh,58+sh*.6),(58,97,58+sh*.6,max(min(97-sube,107-by),70))]),0,by,som)
    def mano(t):
        S_=sR if t=='R' else sL; hx,hy=b['h'+t]; dentro=(1 if t=='R' else -1)*lado; c=cr if t=='R' else .55
        baja=np.clip((hy+14)/22,0,1); lx=dentro*(-5-(1-baja)*4+max(hx,0)*.62*c*baja-max(-hx,0)*.22)+(l*(9 if N else 6)*lado if t=='R' else 0); return S_,S_+v(lx,hy+hx*KM*s)
    def dobla(t): # el codo apenas se abre: lo que falta de largo es brazo que viene hacia la camara
        a,h_=mano(t); u=h_-a; L=max(np.hypot(*u),9.); u=u/max(np.hypot(*u),1e-6); L=min(L,33.5); m_=L*.47; al=min(np.sqrt(max(16*16-m_*m_,0)),5.5); e=a+u*m_+(1 if t=='R' else -1)*lado*al*np.array([-u[1],u[0]]); w=a+u*L-e; return a,e,e+w/max(np.hypot(*w),1e-6)*18
    def brazo(C,t,som=0):
        a,e,h_=dobla(t); Nn='N' if N else ''; z['fo'+Nn+t].seg(C,0,e,h_,dark=som); z['up'+Nn+t].seg(C,0,a,e,dark=som)
        if 'pd'+Nn+t in z: z['pd'+Nn+t].draw(C,0,a+v(0,-1),pdang(a,e)*.6,dark=som)
        return h_+(h_-e)/18*1.5
    a=np.radians(b['sw']); fw,up=np.cos(a),np.sin(a); d=v(l*lado,-up+fw*KE*s)
    if not N and fw>.45: d[1]=max(d[1],.42) # el golpe que viene de cara nunca se queda en un punto
    f=np.clip(np.hypot(*d),.5,1.08); ang=np.degrees(np.arctan2(-d[1],d[0]))
    lejos=(fw*s<-.12) # la hoja queda detras del cuerpo
    adel={t:b['h'+t][0]*s>-6 for t in'RL'}; X=C # el brazo que va hacia la camara, por delante del torso
    if not N: capa(C,.42)
    for t in('RL' if b['fR'][0]*s<b['fL'][0]*s else 'LR'): pie(C,t)
    cuerpo_=D if lejos else C
    # brazos que quedan detras del cuerpo
    for t in'LR':
        if not adel[t]: brazo(C if not lejos or t=='R' else D,t,.1)
    if N:
        if 'dorso' in z: z['dorso'].draw(cuerpo_,0,cen+v(0,sh),rol)
        capa(cuerpo_,0)
    else: z['tor'].draw(cuerpo_,0,cen+v(0,sh*.5),rol)
    hd=b.get('hd',0); nk=T(28 if N else 27,31)+v(0,(lean*.1-hd*.12)*(1 if not N else -.5)); z['cabN' if N else 'cab'].draw(cuerpo_,0,nk,rol*.5)
    for t in'LR':
        if adel[t]: 
            g=brazo(D if t=='R' or lejos else C,t)
            if t=='R': hR=g
    if not adel['R']: _,e,h_=dobla('R'); hR=h_+(h_-e)/18*1.5
    if d[1]<0: f=max(.4,min(f,(hR[1]-3)/(64*max(-d[1]/np.hypot(*d),.1)))) # sin salirse del lienzo
    else: f=max(.4,min(f,(211-hR[1])/(64*max(d[1]/np.hypot(*d),.1))))
    return contorno(C),(hR,ang,f),contorno(D)

def _golpe_caida(b,i,V,k):
    N=V=='N'; s=-1 if N else 1; z=piezas(k); q=z['q']; C=np.zeros((H,W,4),np.uint8); D=C.copy()
    frol=b.get('frol',0.)*(-1 if N else 1); fby=b.get('fby',b['pel'][1]); fdx=b.get('fdx',0.)*(-1 if N else 1)
    sh=b.get('fsh',b['lean']*(.14 if not N else -.05)); cen=R2(27,66)+v(fdx,fby)
    T=lambda x,y:rot(R2(x,y)+v(fdx,fby),cen,frol)+v(0,sh*np.cos(np.radians(frol)))
    sR,sL=(T(40,38),T(15,38)) if N else (T(14,38),T(41,38)); lado=1 if not N else -1
    def pie(Tgt,t):
        a=q[('pieN' if N else 'pie')+t]
        if abs(frol)>20:
            ox=18 if t=='R' else 37; ox=55-ox if N else ox
            Pz(a,(70,109),(ox,70),(ox,106)).draw(Tgt,0,T(ox,70),frol+b.get('fp'+t,0)*(-1 if N else 1),dark=.14 if t=='L' else 0); return
        fx,fy=b['f'+t]; an=3 if abs(fx)>8 else 1; dx=(-an if t=='R' else an)*lado+fdx; Y=min(108,108+fy+fx*KP*s*.4); hy=min(98,70+fby); r=max(min(Y-12,hy+16),hy+6)
        pega(Tgt,filas(a,[(70,89,hy,r),(89,109,r,max(Y,r+6)+1)]),dx,0,.12 if fx*s<-6 else 0)
    def capa(Tgt,som):
        if 'capa' not in q: return
        if abs(frol)>20: Pz(q['capa'],(30,97),(27,40)).draw(Tgt,0,T(27,40),frol*.92,dark=som); Tgt[169:]=0; return
        a=q['capa']; o=np.zeros_like(a); w=max(b['w'],-.3)
        for y in range(30,97):
            t_=(y-30)/66; dx=int(round((np.sin(i*1.9-t_*3.4)*(1.+1.2*abs(w))+frol*-.4)*t_)); fl=1+(.08+.2*max(w,0))*t_
            for x in range(3,51):
                X=int(round(27+(x-27)/fl))-dx
                if 0<=X<a.shape[1] and a[y,X,3]: o[y,x]=a[y,X]
        top_y=max(30,30+sh); bot_y=min(97,max(68,107-fby)); mid_y=(top_y+bot_y)*.5
        pega(Tgt,filas(o,[(30,58,top_y,mid_y),(58,97,mid_y,bot_y)]),fdx,fby,som)
    def brazo(Tgt,t,som=0):
        S_=sR if t=='R' else sL
        if 'fh'+t in b: hx,hy=b['fh'+t]; h_=S_+v(hx*(-1 if N else 1),hy)
        else: hx,hy=b['h'+t]; dentro=(1 if t=='R' else -1)*lado; baja=np.clip((hy+14)/22,0,1); h_=S_+v(dentro*(-5-(1-baja)*4+max(hx,0)*.25*baja),hy+hx*KM*s*.4)
        h_[1]=min(h_[1],165.); u=h_-S_; L_=min(max(np.hypot(*u),9.),33.5); u=u/max(np.hypot(*u),1e-6); m_=L_*.47; al=min(np.sqrt(max(16*16-m_*m_,0)),5.5)
        e=S_+u*m_+(1 if t=='R' else -1)*lado*al*np.array([-u[1],u[0]]); e[1]=min(e[1],165.); w_=S_+u*L_-e; h2=e+w_/max(np.hypot(*w_),1e-6)*18; h2[1]=min(h2[1],165.)
        Nn='N' if N else ''; z['fo'+Nn+t].seg(Tgt,0,e,h2,dark=som); z['up'+Nn+t].seg(Tgt,0,S_,e,dark=som)
        if 'pd'+Nn+t in z: z['pd'+Nn+t].draw(Tgt,0,S_+v(0,-1),pdang(S_,e)*.6,dark=som)
        return h2+(h2-e)/18*1.5
    if not N: capa(C,.42)
    for t in('RL' if not N else 'LR'): pie(C,t)
    if N:
        if 'dorso' in z: z['dorso'].draw(C,0,cen+v(0,sh),frol)
        capa(C,0)
    else: z['tor'].draw(C,0,cen+v(0,sh*.5),frol)
    hd=b.get('fhd',b.get('hd',0)*.3)*(-1 if N else 1); z['cabN' if N else 'cab'].draw(C,0,T(28 if N else 27,31),frol*.85+hd)
    brazo(C,'L',.1); hR=brazo(D,'R',0); sw=b.get('fsw',-120); sw=180-sw if N else sw; C[169:]=0; D[169:]=0
    return contorno(C),(hR,sw,b.get('fsw_len',.82)),contorno(D)

# --- tres cuartos
def tresq(p,k):
    V,mo,t=p['v'],p['k'],p['t']
    if V=='D':
        vestir(k); b=dict(A[mo][p['i']]); b['head']='head'
        for s in'RL': x,y=b['f'+s]; b['f'+s]=v(x*.82,y+x*.2)
        b['lean']=b['lean']*.8; g=frame(b,p['i']*.785,1); return g[0],(*g[1],1.),g[2]
    vestir(k); z=piezas(k); q=z['q']; D=np.zeros((H,W,4),np.uint8); E=D.copy(); b=A[mo][p['i']]; an=dict(idle=0,walk=.45,run=1.)[mo]; c=np.cos(2*np.pi*t); py=b['pel'][1]-(2 if mo=='idle' else 0); cen=R2(27,66)+v(0,py); rol=[2,4,9][int(an*2)]; T=lambda x,y:rot(R2(x,y)+v(0,py),cen,rol)
    for s,hx,dk in(('L',30,.24),('R',23,.05)): # piernas de perfil, un poco cerradas; el pie que avanza queda mas arriba
        x,y=b['f'+s] if mo!='idle' else ((-6,0) if s=='R' else (7,0)); hp=T(hx,69); a=R2(hx-1,103)+v(x*.8,y-x*.2); kn,a=ik(hp,a,15,19,-1); P['ft'+s].draw(D,0,a,b.get('t'+s,0),dark=dk); P['th'+s].seg(D,0,hp,kn,dark=dk); P['sh'+s].seg(D,0,kn,a,dark=dk)
    def brazo(D,s,som=0):
        a=T(40,37) if s=='R' else T(15,37); g=c*(-1 if s=='R' else 1)*an; h_=a+v((3 if s=='R' else -3)+g*9,27-abs(g)*6); e,h_=ik(a,h_,16,18,-1 if s=='R' else 1); z['foN'+s].seg(D,0,e,h_,dark=som); z['upN'+s].seg(D,0,a,e,dark=som)
        if 'pdN'+s in z: z['pdN'+s].draw(D,0,a,pdang(a,e)*.6,dark=som)
        return h_+(h_-e)/18*1.5
    brazo(D,'L',.12) # la espada cuelga hacia atras, por delante de la capa
    if 'dorso' in z: z['dorso'].draw(D,0,cen,rol)
    if 'capa' in q:
        a=q['capa']; o=np.zeros_like(a)
        for y in range(30,97):
            u=(y-30)/66; dx=int(round(-(2+an*13)*u**1.3+np.sin(2*np.pi*(2*t if an else t)-u*3.2)*(1.8*an+.5)*u)); fl=(.93+an*.12*u)
            for x in range(0,55):
                X=int(round(27+(x-27)/fl-dx))
                if 0<=X<a.shape[1] and a[y,X,3]: o[y,x]=a[y,X]
        pega(D,filas(o,[(30,62,30,62),(62,97,62,97-an*(6+2*abs(c)))]),1,py)
    z['cabN'].draw(D,0,T(29,31)+v(an*2,0),rol*.4)
    hR=brazo(E,'R'); return contorno(D),(hR,-128-26*an+6*c*an,1.),contorno(E)
def cuadro(p,k): return golpe(p,k) if 'g' in p else tresq(p,k)
if __name__=='__main__':
    ar,ro=(sys.argv[3:]+['alba','abrigo'][len(sys.argv[3:]):])[:2]; L=sys.argv[2].split(','); J=[]
    for n in L: J.append([dict(g=n[:-1],i=i,v=n[-1]) if n[:-1] in LAT else dict(k=n[:-1],i=i,v=n[-1],t=i/len(A[n[:-1]])) for i in range(len(A[n[:-1]]))])
    c=max(map(len,J)); Z=Image.new('RGB',(c*150,len(L)*H),(70,78,76))
    with Pool(6) as po: X=po.starmap(cuadro,[(p,ro) for l in J for p in l]); G=po.map(filo,[(ar,*x[1]) for x in X])
    k=0
    for y,l in enumerate(J):
        for x in range(len(l)): im=Image.new('RGBA',(W,H)); [im.alpha_composite(Image.fromarray(q)) for q in(X[k][0],G[k],X[k][2])]; im=im.crop((29,0,179,H)); Z.paste(im,(x*150,y*H),im); k+=1
    Z.save(sys.argv[1]); print(Z.size)
