"""Marioneta de recortes: piezas pixel de la hoja de Sela -> ataque. Rotacion estilo RotSprite (escala EPX x8 + vecino)."""
import numpy as np; from PIL import Image,ImageDraw
import os; B=os.path.dirname(os.path.abspath(__file__)); S=B+'/piezas/'; R_=B+'/../../referencias/'; INK=(14,18,27)
L=lambda n:np.asarray(Image.open(S+f'n_{n}.png')).copy()
src={n:L(n) for n in('frente','tres','lado','espalda','st3','espada')}
src['espada'][:12]=0
allp=np.concatenate([v[v[...,3]>0][:,:3] for v in src.values()]); PAL=np.asarray(Image.fromarray(allp[None].astype(np.uint8)).quantize(56,method=Image.Quantize.MEDIANCUT,kmeans=3).getpalette()[:168]).reshape(-1,3)
def snap(a):
    f=a[...,:3].reshape(-1,3).astype(int); i=((f[:,None]-PAL[None])**2).sum(2).argmin(1); o=a.copy(); o[...,:3]=PAL[i].reshape(a[...,:3].shape); o[o[...,3]==0]=0; return o
src={k:snap(v) for k,v in src.items()}
def epx(a):
    k=(a.astype(np.int64)*np.array([1,256,65536,16777216])).sum(2); p=np.pad(k,1); q=np.pad(a,((1,1),(1,1),(0,0))); A,B,C,D=p[:-2,1:-1],p[1:-1,2:],p[1:-1,:-2],p[2:,1:-1]; a_,b_,c_,d_=q[:-2,1:-1],q[1:-1,2:],q[1:-1,:-2],q[2:,1:-1]
    o=np.repeat(np.repeat(a,2,0),2,1)
    for (y,x),m,v in(((0,0),(C==A)&(C!=D)&(A!=B),a_),((0,1),(A==B)&(A!=C)&(B!=D),b_),((1,0),(D==C)&(D!=B)&(C!=A),c_),((1,1),(B==D)&(B!=A)&(D!=C),d_)): s=o[y::2,x::2]; s[m]=v[m]
    return o
class Part:
    def __init__(s,n,poly,a,b=None,extra=None):
        A=src[n]; h,w=A.shape[:2]; m=Image.new('L',(w*4,h*4)); ImageDraw.Draw(m).polygon([(x*4,y*4) for x,y in poly],fill=255); m=np.asarray(m.resize((w,h),Image.BOX))>127; q=np.where(m[...,None],A,0).astype(np.uint8)
        if extra: q=extra(q)
        s.im=np.pad(q,((2,2),(2,2),(0,0))); s.big=epx(epx(epx(s.im))); s.a=np.array(a,float); s.b=np.array(b if b else (a[0],a[1]+10),float)
    def draw(s,C,Z,p,ang,sc=1.,dark=0):
        """ang: giro en grados (horario en pantalla) alrededor de a -> p"""
        H,W=C.shape[:2]; yy,xx=np.mgrid[0:H,0:W]; c,n=np.cos(np.radians(ang)),np.sin(np.radians(ang)); dx,dy=(xx+.5-p[0])/sc,(yy+.5-p[1])/sc; u=c*dx+n*dy+s.a[0]+2; v=-n*dx+c*dy+s.a[1]+2; i,j=np.floor(v*8).astype(int),np.floor(u*8).astype(int); ok=(i>=0)&(j>=0)&(i<s.big.shape[0])&(j<s.big.shape[1]); q=np.zeros_like(C); q[ok]=s.big[i[ok],j[ok]]; m=q[...,3]>0
        if dark: q[m,:3]=(q[m,:3]*(1-dark)).astype(np.uint8)
        C[m]=q[m]
    def seg(s,C,Z,p,q,**k): r=s.b-s.a; t=np.array(q,float)-p; s.draw(C,Z,p,np.degrees(np.arctan2(t[1],t[0])-np.arctan2(r[1],r[0])),**k)
def noghost(q): return q
P=dict(
 head=Part('tres',[(18,0),(53,0),(53,29),(47,31),(43,32),(39,34),(35,34),(31,31),(24,30),(18,27)],(36,32)),
 head2=Part('lado',[(17,0),(50,0),(50,28),(43,31),(35,31),(31,30),(24,30),(17,27)],(34,31)),
 torso=Part('tres',[(24,31),(31,30),(35,33),(40,33),(44,30),(48,32),(48,50),(47,57),(49,66),(47,72),(29,72),(24,67),(24,57),(27,54),(28,44)],(37,64)),
 thR=Part('tres',[(28,66),(38,66),(37,80),(34,86),(26,86),(26,80)],(32,69),(30,84)), shR=Part('tres',[(25,80),(34,80),(34,92),(31,95),(30,102),(21,102),(21,96),(23,93),(24,87)],(29,84),(25.5,103)), ftR=Part('tres',[(20,100),(30,100),(30,110),(20,110)],(25.5,103)),
 thL=Part('tres',[(39,66),(50,66),(50,84),(43,86),(40,82)],(43.5,69),(46,84)), shL=Part('tres',[(42,80),(50,80),(50,92),(48,93),(48,102),(39,102),(39,93),(37,91),(38,87),(42,87)],(46,84),(43.5,103)), ftL=Part('tres',[(39,99),(48,99),(53,102),(53,108),(39,108)],(43.5,103)),
 upR=Part('tres',[(16,31),(26,31),(31,34),(31,42),(27,46),(25,54),(14,54),(14,48),(17,44)],(25,38),(20,53)), foR=Part('tres',[(13,50),(25,50),(24,75),(14,75)],(19.5,53),(20,71)),
 upL=Part('frente',[(35,30),(48,30),(48,54),(38,54),(37,44),(35,42)],(40.5,37),(44,53)), foL=Part('frente',[(38,51),(52,51),(52,75),(42,75),(42,66)],(44.5,53),(47,71)))
sw=src['espada']; swp=np.asarray(Image.fromarray(sw))
def sword(C,h,ang,sc=.40):
    H,W=C.shape[:2]; k=4; yy,xx=np.mgrid[0:H*k,0:W*k]; dx,dy=((xx+.5)/k-h[0])/sc,((yy+.5)/k-h[1])/sc; a=np.radians(-ang); c,n=np.cos(a),np.sin(a); u=c*dx+n*dy+27; v=(-n*dx+c*dy)*.86+20.5; i,j=np.floor(v).astype(int),np.floor(u).astype(int); ok=(i>=12)&(j>=0)&(i<sw.shape[0])&(j<sw.shape[1]); q=np.zeros((H*k,W*k,4)); q[ok]=sw[i[ok],j[ok]]; m=(q[...,3]>0).astype(float); f=lambda z:z.reshape(H,k,W,k,-1).mean((1,3)); cov=f(m[...,None])[...,0]; col=f(q[...,:3]*m[...,None])/np.maximum(cov,1e-6)[...,None]; g=cov>=.45; o=np.dstack([np.clip((col-90)*1.18+108,0,255),np.full((H,W),255)]).astype(np.uint8); C[g]=snap(o[None,g])[0]
def cape(C,top,w,ph,wd=22,ln=50,cdir=1,caida=False):
    E=src['espalda']; H,W=C.shape[:2]; nu,nv=60,150
    if not caida:
        ang=lambda v:np.radians(8+w*66*(.55+.45*v)+7*np.sin(ph+v*4.2)*(.3+w)); x,y=top; k=np.linspace(0,1,nv); pos=[np.array([x,y],float)]
        for v in k[1:]: a=ang(v); pos.append(pos[-1]+np.array([-np.sin(a),np.cos(a)])*ln/nv)
    else:
        ang=lambda v:np.radians(8+w*66*(.55+.45*v)+7*np.sin(ph+v*4.2)*(.3+abs(w))); x,y=top; k=np.linspace(0,1,nv); pos=[np.array([x,min(y,165.)],float)]
        for v in k[1:]:
            a=ang(v); nxt=pos[-1]+np.array([-np.sin(a),np.cos(a)])*ln/nv
            if nxt[1]>166.: nxt=np.array([pos[-1][0]-cdir*ln/nv*.85,166.])
            pos.append(nxt)
    zb=np.full((H,W),-9.)
    for iv,v in enumerate(k):
        a=ang(v); per=np.array([np.cos(a),np.sin(a)]); q=pos[iv]; ww=wd*(1+v*(.55-.15*w)); sl,sr=17-13*v,40+9*v; sy=int(41+53*v)
        for u in np.linspace(0,1,nu):
            sx=int(sl+(sr-sl)*u); c=E[sy,sx]
            if c[3]==0: continue
            r=q+per*(u-.5)*ww; X,Y=int(r[0]),int(r[1])
            if 0<=X<W and 0<=Y<(min(H,168) if caida else H): C[Y,X]=c
def ik(a,b,l1,l2,s):
    a,b=np.array(a,float),np.array(b,float); d=b-a; L=np.hypot(*d); u=d/max(L,1e-6); L=np.clip(L,abs(l1-l2)+.5,l1+l2-.3); b=a+u*L; c=(l1*l1+L*L-l2*l2)/(2*L); return a+u*c+s*np.array([-u[1],u[0]])*np.sqrt(max(l1*l1-c*c,0)),b
W,H,OX,OY=250,216,68,60 # los pies en y=168; debajo hay sitio para la hoja cuando apunta a la camara
R=lambda x,y:np.array([x+OX,y+OY],float)
def rot(p,o,a): c,s=np.cos(np.radians(a)),np.sin(np.radians(a)); d=np.array(p)-o; return o+np.array([c*d[0]-s*d[1],s*d[0]+c*d[1]])
VEST=dict(capa=True)
def pdang(a,b): d=b-a; g=(np.degrees(np.arctan2(d[1],d[0]))-90+180)%360-180; return np.clip(g,-150,150)*.45 # la hombrera acompana al brazo a medias
def frame(p,i,arma=None):
    """arma=None: compuesto con la espada mellada. Si no: devuelve [detras, mano+angulo, delante]"""
    C=np.zeros((H,W,4),np.uint8); D=C.copy(); pel=R(37,64)+p['pel']; T=lambda x,y:rot(R(x,y)+p['pel'],pel,p['lean'])
    sR,sL,nk=T(25,38),T(46,37),T(36,32)
    escaida='fby' in p or 'frol' in p or 'fsw' in p
    if VEST['capa']: cape(C,T(29,36),p['w'],i*1.3,cdir=p.get('cdir',1),caida=escaida)
    eL,hL=ik(sL,sL+p['hL'],16,18,p.get('bL',1)); P['foL'].seg(C,0,eL,hL,dark=.12); P['upL'].seg(C,0,sL,eL,dark=.12)
    if 'pdL' in P: P['pdL'].draw(C,0,sL,pdang(sL,eL),dark=.2)
    if p.get('side'): # carrera/paso: las dos piernas de perfil, la lejana mas oscura
        for s,hx,dk in(('L',41,.24),('R',36,0)):
            hp=T(hx,69); an=R(hx+p['pel'][0],103)+p['f'+s]; kn,an=ik(hp,an,15,19,-1); P['ftL'].draw(C,0,an,p.get('t'+s,0),dark=dk); P['thL'].seg(C,0,hp,kn,dark=dk); P['shL'].seg(C,0,kn,an,dark=dk)
    for s,hx,ax in(() if p.get('side') else (('L',43.5,43.5),('R',32,25.5))):
        hp=T(hx,69); an=R(ax,103)+p['f'+s]; kn,an=ik(hp,an,15,19,p.get('k'+s,-1)); kn[1]=min(kn[1],165.) if escaida else kn[1]; an[1]=min(an[1],165.) if escaida else an[1]; P['ft'+s].draw(C,0,an,p.get('t'+s,0)); P['sh'+s].seg(C,0,kn,an); P['th'+s].seg(C,0,hp,kn); 
        if s=='R': P['shR'].seg(C,0,kn,an)
        else: P['shL'].seg(C,0,kn,an)
    eR,hR=ik(sR,sR+p['hR'],16,18,p.get('bR',1))
    grip=(hR+(hR-eR)/18*1.5,p['sw']); bk=bool(p.get('back'))
    if arma is None and bk: sword(C,*grip)
    U=D if (arma is not None and bk) else C
    P['torso'].draw(U,0,pel,p['lean']); P[p.get('head','head')].draw(U,0,nk,p['lean']*.45+p.get('hd',0))
    if arma is None and not bk: sword(C,*grip)
    U=D if arma is not None else C
    P['foR'].seg(U,0,eR,hR); P['upR'].seg(U,0,sR,eR)
    if 'pdR' in P: P['pdR'].draw(U,0,sR,pdang(sR,eR))
    if p.get('suelo_clip'): C[169:]=0; D[169:]=0
    if arma is not None: return [contorno(C),grip,contorno(D)]
    contorno(C)
    if 'arc' in p: arc(C,sR+np.array([1,2]),*p['arc'])
    return C
def contorno(C):
    a=C[...,3]>0; dk=C[...,:3].astype(int).sum(2)<130
    for dy,dx in((0,1),(0,-1),(1,0),(-1,0)): s=np.roll(np.roll(a&~dk,dy,0),dx,1)&~a; s[0]=s[-1]=False; s[:,0]=s[:,-1]=False; C[s]=[*INK,255]
    return C
def arc(C,o,a0,a1,r,th,al,seed):
    yy,xx=np.mgrid[0:H,0:W]; dx,dy=xx+.5-o[0],(yy+.5-o[1])*1.12; q=np.hypot(dx,dy); a=np.degrees(np.arctan2(-dy,dx)); u=(a0-a)/(a0-a1); t=th*np.clip(u,0,1)**.8*np.clip((1-u)*7,0,1)**.5; n=np.random.default_rng(seed).random((H,W)); g=(u>0)&(u<1)&(q<r)&(q>r-t)&(n>al); e=(r-q)/np.maximum(t,.1); f=C[...,3]>0
    for lim,c in((1.,(78,120,158)),(.66,(150,196,216)),(.34,(240,250,250))): m=g&(e<=lim)&(~f|(e<.8)); C[m]=[*c,255]
v=lambda x,y:np.array([x,y],float)
G=dict(pel=v(0,6),lean=5,fR=v(-9,0),fL=v(9,0),hR=v(-3,24),sw=-14,hL=v(9,22),w=.12)
K=[dict(G),dict(G,pel=v(-4,7),lean=-6,hR=v(-15,-15),sw=118,hL=v(20,10),w=.05,back=1,bR=-1,hd=2),dict(G,pel=v(-7,9),lean=-11,hR=v(-19,-13),sw=152,hL=v(22,4),fL=v(5,0),w=.0,back=1,bR=-1,hd=4),
 dict(G,pel=v(13,11),lean=17,hR=v(30,-1),sw=6,hL=v(-14,14),fR=v(-13,0),fL=v(27,0),w=.75,bL=-1,head='head2',hd=-6,arc=(150,0,86,24,0,1)),
 dict(G,pel=v(15,13),lean=23,hR=v(24,19),sw=-38,hL=v(-15,11),fR=v(-13,0),fL=v(27,0),w=.95,bL=-1,head='head2',hd=-8,arc=(95,-40,84,13,.45,2)),
 dict(G,pel=v(14,12),lean=19,hR=v(17,25),sw=-48,hL=v(-9,17),fR=v(-12,0),fL=v(27,0),w=.6,bL=-1,head='head2',hd=-6),
 dict(G,pel=v(6,8),lean=10,hR=v(4,26),sw=-30,hL=v(4,22),fL=v(17,0),w=.32)]

if __name__=='__main__':
    from PIL import ImageFont
    f=lambda n:ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf',n); OUT=B+'/../../'
    F=[frame(k,i) for i,k in enumerate(K)]; BG=(70,78,76); pt=lambda c,z:c.resize((round(c.width*z),round(c.height*z)),0)
    # hoja de cuadros
    z=4; cw=150; X=Image.new('RGB',(4*cw*z,2*H*z-100),BG); d=ImageDraw.Draw(X)
    for i,q in enumerate(F): im=pt(Image.fromarray(q).crop((0 if i==2 else 22 if i<3 else 52,0,(178 if i==2 else 220 if i<3 else 250),H)),z*.86); X.paste(im,(i%4*cw*z,i//4*(H*z-60)),im); d.text((i%4*cw*z+20,i//4*(H*z-60)+560),['1 guardia','2 arma','3 carga','4 IMPACTO','5 sigue','6 frena','7 vuelve'][i],font=f(24),fill=(215,220,214))
    X.save(OUT+'sela_ataque_cuadros.png')
    # comparativa animada
    A=Image.open(B+'/../../assets/sprites/sela_walk.png').convert('RGBA'); hs=Image.fromarray(src['tres']); fr=[]; dur=[]
    seq=[(0,420),(1,70),(2,130),(3,50),(3,90),(4,60),(5,150),(6,100),(0,300)]
    for n,(i,ms) in enumerate(seq):
        X=Image.new('RGB',(1500,760),BG); d=ImageDraw.Draw(X); o=A.crop((n%4*144,6*216,n%4*144+144,1512)); o=pt(o,2.1); X.paste(o,(30,190),o); q=pt(hs,4); X.paste(q,(390,205),q); sh=(6,-4) if n==4 else (0,0); q=pt(Image.fromarray(F[i]),4); X.paste(q,(560+sh[0],-31+sh[1]),q)
        for x,t in((60,'ACTUAL'),(390,'TU HOJA'),(860,'ATAQUE NUEVO')): d.text((x,700),t,font=f(26),fill='white')
        fr.append(X.quantize(128,dither=0)); dur.append(ms)
    fr[0].save(OUT+'sela_ataque.gif',save_all=True,append_images=fr[1:],duration=dur,loop=0)
