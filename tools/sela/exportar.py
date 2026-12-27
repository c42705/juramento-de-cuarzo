"""Hojas para prueba/: Sela en dos capas (detras/delante del arma), una hoja por arma y el fondo. Sin efectos pintados."""
import json,sys,os; os.environ['OPENBLAS_NUM_THREADS']='1'; sys.path.insert(0,os.path.dirname(os.path.abspath(__file__)))
from multiprocessing import Pool
from ataque import *
O=B+'/../../prueba/anterior/'; IC=B+'/../../assets/icons/weapon_'
def mix(a,b,t):
    o=dict(a if t<.5 else b); o.pop('arc',None)
    for k in('pel','lean','fR','fL','hR','hL','w','sw'): o[k]=a[k]*(1-t)+b[k]*t
    for k in('hd','tR','tL'): o[k]=a.get(k,0)*(1-t)+b.get(k,0)*t
    return o
def D(b,**k): o=dict(b); o.pop('arc',None); o.update(k); return o
sn=np.sin; A={}
A['idle']=[D(G,pel=v(0,6+.9*sn(t)),lean=5+.8*sn(t-.6),hR=v(-3,24+.7*sn(t-.8)),sw=-14+1.5*sn(t-1),hL=v(9,22+.6*sn(t-.8)),w=.13+.05*sn(t-1.2)) for t in np.arange(8)*np.pi/4]
def ciclo(k,t): # interpolacion cubica periodica de 8 poses clave
    k=np.array(k,float); n=len(k); x=t%1*n; i=int(x); f=x-i; a,b,c,d=(k[(i+j)%n] for j in(-1,0,1,2)); return b+.5*f*(c-a+f*(2*a-5*b+4*c-d+f*(3*(b-c)+d-a)))
# por pierna: x adelante, y (negativo = levantado), giro del pie. Apoyo, amortigua, paso, empuje, recoge, talon arriba, rodilla al frente, alcanza
CORRE=[(16,-1,-14),(6,0,0),(-6,0,4),(-17,-4,38),(-21,-13,72),(-12,-20,66),(5,-17,26),(16,-9,-6)]; C_Y=[5,8.5,6,2.5]*2
ANDA=[(13,0,-14),(6.5,0,0),(0,0,0),(-6.5,0,6),(-13,-2,26),(-9,-7,34),(2,-6,8),(11,-3.5,-10)]; A_Y=[4,4.6,2.4,2.2]*2
def paso(k,ky,t,an,lean,w,pw):
    r,l=ciclo(k,t),ciclo(k,t+.5); c=np.cos(2*np.pi*t); q=np.cos(2*np.pi*(t-.06))
    return D(G,side=1,pel=v(2 if an>8 else 0,ciclo([[y] for y in ky],t)[0]),lean=lean+.02*an*np.cos(4*np.pi*t),fR=v(*r[:2]),fL=v(*l[:2]),tR=r[2],tL=l[2],hR=v(-6-an*.6*q,20-.18*an*abs(q)),sw=(198 if an>8 else 206)+an*.35*q,back=1,hL=v(4+an*q,20-(.55*an*max(q,0)+.1*an)),bL=1,bR=1,w=w+pw*np.cos(4*np.pi*t+1),head='head2',hd=-lean*.45)
A['run']=[paso(CORRE,C_Y,t,15,14,.8,.07) for t in np.arange(12)/12]
A['walk']=[paso(ANDA,A_Y,t,8,5,.3,.04) for t in np.arange(12)/12]
over=D(K[3],pel=v(4,7),lean=6,hR=v(8,-27),sw=82,fL=v(18,-5),w=.3,back=1,bR=-1,head='head',hL=v(2,14))
A['atk1']=[mix(K[0],K[1],.6),K[1],mix(K[1],K[2],.7),K[2],over,K[3],K[4],mix(K[4],K[5],.5),K[5],mix(K[5],K[6],.6),K[6]]
u0=D(K[5],pel=v(9,13),lean=17,hR=v(-10,25),sw=-128,hL=v(12,16),fL=v(24,0),w=.5,back=1); u1=D(u0,pel=v(6,14),lean=15,hR=v(-18,20),sw=-158,w=.4); u2=D(K[3],pel=v(15,11),lean=12,hR=v(27,17),sw=-22,w=.6); u3=D(K[3],pel=v(18,6),lean=-5,hR=v(31,-11),sw=50,hL=v(-13,17),fL=v(29,0),fR=v(-8,0),tR=22,w=.55,bR=-1,hd=4); u4=D(u3,pel=v(18,5),lean=-8,hR=v(27,-20),sw=74,w=.25)
A['atk2']=[mix(K[5],u0,.6),u1,u2,u3,u4,D(u4,w=.1),mix(u4,K[6],.55),K[6]]
t0=D(G,pel=v(-4,10),lean=2,hR=v(-20,9),sw=4,hL=v(23,3),fR=v(-13,0),fL=v(6,0),w=.15); t1=D(t0,pel=v(-9,13),lean=-3,hR=v(-26,8),sw=3,w=.05,hd=3); t2=D(K[3],pel=v(25,14),lean=24,hR=v(34,3),sw=0,fR=v(-6,0),tR=20,fL=v(41,0),hL=v(-20,8),w=1.,hd=-9)
A['atk3']=[mix(K[6],t0,.6),t0,t1,D(t1,pel=v(-10,13.5)),t2,D(t2,pel=v(27,14.5)),D(t2,w=.85),mix(t2,K[6],.4),mix(t2,K[6],.75),K[6]]
h0=D(G,pel=v(-2,17),lean=20,hR=v(-14,20),sw=-160,hL=v(-8,18),w=.1,back=1); h1=D(G,pel=v(3,-15),lean=-9,hR=v(2,-31),sw=112,hL=v(-6,-25),fR=v(-3,-22),fL=v(9,-28),tR=35,tL=10,w=-.25,back=1,bR=-1,bL=1,hd=2); h2=D(h1,pel=v(7,-20),lean=-14,hR=v(-5,-31),sw=142,fR=v(-4,-28),fL=v(11,-35),w=-.1,hd=6); h3=D(K[3],pel=v(15,-7),lean=17,hR=v(30,-10),sw=40,hL=v(20,-10),fR=v(-6,-19),fL=v(24,-15),tR=30,w=.95); h4=D(K[4],pel=v(19,18),lean=30,hR=v(27,17),sw=-27,hL=v(16,20),fR=v(-9,0),fL=v(33,0),w=1.15,hd=-12)
A['heavy']=[mix(G,h0,.6),h0,h1,h2,D(h2,pel=v(9,-19)),h3,h4,D(h4,w=.9),D(h4,w=.6,pel=v(18,16.5)),mix(h4,K[6],.55),K[6]]
d0=D(G,pel=v(5,15),lean=34,hR=v(-21,9),sw=184,hL=v(-9,17),fR=v(-13,-4),fL=v(21,-1),tR=38,w=1.05,back=1,head='head2',hd=-18)
A['dash']=[d0,D(d0,pel=v(8,17),lean=40,w=1.25,hd=-22),D(d0,pel=v(7,13),lean=22,w=.9,hd=-10,fL=v(18,0)),mix(d0,G,.7)]
q0=D(G,pel=v(-9,7),lean=-22,hR=v(-15,14),sw=-66,hL=v(17,-3),fR=v(-15,0),fL=v(5,-5),tL=-18,w=-.35,hd=12)
A['hurt']=[q0,D(q0,pel=v(-10,11),lean=-12,hd=16,w=.1,fL=v(5,0),tL=0),mix(q0,G,.65)]
C0=D(G,pel=v(-3,9),lean=-4,hR=v(-14,20),sw=-150,hL=v(8,16),w=.25,back=1); C1=D(C0,pel=v(-6,11),lean=-10,hR=v(-24,2),sw=-172,hL=v(14,8),w=.45,hd=5,fR=v(-13,0)); C2=D(C1,pel=v(7,10),lean=13,hR=v(-22,10),sw=-160,hL=v(31,-3),fL=v(20,0),w=.95,head='head2',hd=-6)
A['cast']=[C0,mix(C0,C1,.6),C1,D(C1,w=.6),C2,D(C2,w=1.),D(C2,w=.8),mix(C2,K[0],.6)]
# --- combos largos: reves a dos manos, tajo ascendente con salto, rafaga de estocadas, molinete, mazazo desde el aire, clavar la hoja, arte del arma
r0=D(G,pel=v(-6,14),lean=-6,hR=v(-25,8),sw=172,hL=v(-12,14),fR=v(-13,0),fL=v(8,0),w=.1,back=1,hd=6); r1=D(K[3],pel=v(12,14),lean=15,hR=v(33,5),sw=-4,hL=v(20,8),w=.95); r2=D(K[3],pel=v(16,12),lean=8,hR=v(24,-20),sw=96,hL=v(14,-10),fL=v(30,0),w=.8,bR=-1,hd=2,head='head')
A['reves']=[mix(K[6],r0,.7),r0,D(r0,pel=v(-8,16),lean=-10),r1,D(r1,pel=v(16,15),sw=22,hR=v(32,-4)),r2,D(r2,w=.45,sw=104),mix(r2,K[6],.6)]
z0=D(u1,pel=v(5,18),lean=24,hR=v(-14,22),sw=-150); z1=D(u3,pel=v(14,-4),lean=-6,hR=v(26,-18),sw=62,fL=v(20,-14),fR=v(-4,-9),tR=34,tL=8); z2=D(u3,pel=v(14,-16),lean=-14,hR=v(14,-32),sw=98,fL=v(17,-30),fR=v(1,-24),tR=42,tL=14,w=-.1,hd=8,head='head'); z3=D(z2,pel=v(14,-12),sw=112,hR=v(8,-31),w=-.3)
A['alza']=[mix(K[6],z0,.7),z0,u2,z1,z2,z3,D(z3,pel=v(12,2),fL=v(18,-8),fR=v(-4,-4),w=-.1,tR=12,tL=0),mix(z3,K[6],.75)]
e1=D(t2,hR=v(33,-9),sw=15,lean=18,pel=v(22,13),head='head2'); e2=D(t2,hR=v(31,13),sw=-17,lean=30,pel=v(24,17)); ex=D(t1,pel=v(4,13),lean=8,hR=v(-14,7),sw=3,fR=v(-8,0),fL=v(30,0),w=.7); ey=D(ex,hR=v(-12,0),sw=10,lean=5)
A['rafaga']=[t0,ex,t2,ey,e1,ex,e2,ey,D(t2,pel=v(24,13)),ex,D(ex,pel=v(-2,15),lean=0,hR=v(-26,8)),D(t2,pel=v(30,15.5),lean=28,fL=v(46,0)),D(t2,pel=v(29,15),w=.8),mix(t2,K[6],.6)]
m1=D(K[3],pel=v(8,14),lean=9,hR=v(33,2),sw=0,hL=v(-24,4),fR=v(-14,0),fL=v(20,0),w=1.); m2=D(m1,lean=4,hR=v(33,-3),sw=6,w=1.15)
A['molinete']=[r0,D(r0,pel=v(-6,17),lean=-12),m1,m2,D(m1,pel=v(6,15)),D(m2,pel=v(4,14),w=.8),mix(m2,K[6],.6)]
s1=D(h1,pel=v(4,-20),lean=-16,hR=v(-6,-31),sw=136,hL=v(-2,-29)); s2=D(h1,pel=v(8,-22),lean=8,hR=v(12,-31),sw=96,hL=v(10,-29),fR=v(-6,-34),fL=v(12,-40),tR=50,tL=30,w=-.5,hd=-4)
A['martillo']=[h0,D(h0,pel=v(-2,20)),s1,D(s1,w=-.45),s2,h3,D(h4,pel=v(20,21),lean=34),D(h4,pel=v(20,20),w=.9),D(h4,pel=v(19,18.5),w=.6),D(h4,pel=v(18,16),w=.45),mix(h4,K[6],.6),K[6]]
c0=D(h1,pel=v(4,-20),lean=-4,hR=v(13,-24),sw=-84,hL=v(11,-20),bR=-1,back=0,fR=v(-4,-32),fL=v(8,-38),tR=48,tL=26,w=-.5,hd=-6); c1=D(c0,pel=v(8,-6),lean=8,hR=v(20,-12),sw=-88,hL=v(18,-8),fR=v(-6,-16),fL=v(14,-14),w=-.7); c2=D(G,pel=v(8,25),lean=16,hR=v(22,-4),sw=-89,hL=v(20,-1),fR=v(-20,0),fL=v(20,0),tR=30,bR=1,w=-.45,hd=-14)
A['clavar']=[h0,D(h0,pel=v(-2,20)),mix(h1,c0,.5),c0,c1,c2,D(c2,pel=v(8,26),w=-.2,hd=-16),D(c2,w=.35,hd=-10),D(c2,w=.55,lean=12,hd=2),D(c2,pel=v(8,22),w=.45,hd=4),mix(c2,K[6],.65),K[6]]
b0=D(G,pel=v(0,8),lean=0,hR=v(14,2),sw=88,hL=v(14,6),fR=v(-10,0),fL=v(10,0),w=.35,bR=1,head='head'); b1=D(b0,pel=v(0,6),lean=-6,hR=v(12,-26),sw=90,hL=v(-18,4),w=.7,hd=8,bR=-1)
A['arte']=[mix(K[6],b0,.6),b0,D(b0,w=.6),D(b0,w=.75,hd=-4),b1,D(b1,w=.9),D(b1,w=1.),D(b1,w=.8),mix(b1,K[0],.6)]

# caida (propuesta 1): golpe recibido -> rodillas apoyada -> desplome frontal en suelo
A['caida']=[
 D(q0,fby=7,frol=-6,fsw=-134,fsw_len=.76),
 D(q0,pel=v(-10,12),lean=-10,hd=14,hR=v(-12,16),sw=-56,hL=v(14,4),fR=v(-14,0),fL=v(6,0),tL=0,w=.05,fby=12,frol=-4,fsw=-132,fsw_len=.76),
 D(G,pel=v(2,23),lean=14,hd=10,hR=v(16,6),sw=-34,hL=v(10,16),fR=v(-18,-1),fL=v(14,0),tR=36,tL=0,w=.18,head='head',fby=22,frol=4,fhR=(-10,14),fhL=(12,16),fsw=-146,fsw_len=.74),
 D(G,pel=v(5,29),lean=22,hd=16,hR=v(18,4),sw=-26,hL=v(16,16),fR=v(-22,-2),fL=v(-4,0),tR=52,tL=30,w=.08,head='head',fby=28,frol=7,fhR=(-12,12),fhL=(10,18),fsw=-156,fsw_len=.74),
 D(G,pel=v(6,30),lean=28,hd=22,hR=v(19,6),sw=-20,hL=v(18,18),fR=v(-24,-2),fL=v(-6,0),tR=55,tL=34,w=.02,head='head',fby=30,frol=12,fhR=(-13,14),fhL=(10,20),fsw=-160,fsw_len=.74),
 D(G,pel=v(4,34),lean=56,hd=10,hR=v(24,10),sw=-14,hL=v(22,14),fR=v(-28,-2),fL=v(-14,-1),tR=68,tL=55,w=-.1,head='head2',suelo_clip=1,fby=34,fdx=4,frol=42,fpR=-22,fpL=-12,fhR=(-18,10),fhL=(14,14),fsw=-168,fsw_len=.78),
 D(G,pel=v(0,38),lean=80,hd=-14,hR=v(24,5),sw=-6,hL=v(20,9),fR=v(-34,-3),fL=v(-22,-2),tR=78,tL=70,w=-.15,head='head2',suelo_clip=1,fby=37,fdx=8,frol=74,fpR=-28,fpL=-16,fhR=(-22,2),fhL=(14,6),fsw=-176,fsw_len=.86),
 D(G,pel=v(-1,39),lean=85,hd=-18,hR=v(25,4),sw=-3,hL=v(19,7),fR=v(-36,-3),fL=v(-25,-2),tR=82,tL=75,w=-.18,head='head2',suelo_clip=1,fby=38,fdx=10,frol=82,fpR=-30,fpL=-18,fhR=(-24,0),fhL=(12,5),fsw=-179,fsw_len=.88)]
# caida de espaldas/costado (propuesta 2): golpe seco -> rodilla atras -> caida de espaldas
A['caidaAtras']=[
 D(q0,fby=7,frol=-8,fsw=-138,fsw_len=.76),
 D(q0,pel=v(-14,15),lean=-28,hd=18,hR=v(-16,8),sw=-148,hL=v(16,-2),fR=v(-16,0),fL=v(8,-4),tL=-20,w=-.45,fby=14,frol=-12,fhR=(-10,12),fhL=(12,6),fsw=-152,fsw_len=.76),
 D(G,pel=v(-12,26),lean=-18,hd=14,hR=v(-14,10),sw=-162,hL=v(14,12),fR=v(-22,-1),fL=v(16,0),tR=38,tL=-8,w=-.35,head='head',fby=25,frol=-16,fhR=(-11,14),fhL=(12,10),fsw=-164,fsw_len=.78),
 D(G,pel=v(-10,32),lean=-42,hd=8,hR=v(-16,8),sw=-172,hL=v(12,14),fR=v(-12,-2),fL=v(20,-2),tR=-18,tL=-26,kR=1,kL=1,w=-.25,head='head',suelo_clip=1,cdir=-1,fby=32,fdx=-4,frol=-46,fpR=20,fpL=12,fhR=(-14,8),fhL=(14,8),fsw=-172,fsw_len=.80),
 D(G,pel=v(-6,37),lean=-70,hd=-10,hR=v(-18,4),sw=-177,hL=v(10,10),fR=v(12,-3),fL=v(28,-2),tR=-54,tL=-64,kR=1,kL=1,w=-.2,head='head',suelo_clip=1,cdir=-1,fby=37,fdx=-8,frol=-74,fpR=28,fpL=16,fhR=(-16,2),fhL=(14,4),fsw=176,fsw_len=.84),
 D(G,pel=v(-4,39),lean=-82,hd=-18,hR=v(-20,2),sw=179,hL=v(8,7),fR=v(16,-3),fL=v(33,-2),tR=-68,tL=-76,kR=1,kL=1,w=-.18,head='head',suelo_clip=1,cdir=-1,fby=39,fdx=-10,frol=-82,fpR=32,fpL=20,fhR=(-18,-2),fhL=(14,2),fsw=174,fsw_len=.86),
 D(G,pel=v(-4,39.5),lean=-84,hd=-20,hR=v(-21,1),sw=178,hL=v(6,6),fR=v(18,-3),fL=v(35,-2),tR=-72,tL=-80,kR=1,kL=1,w=-.18,head='head',suelo_clip=1,cdir=-1,fby=39,fdx=-10,frol=-84,fpR=34,fpL=22,fhR=(-18,-2),fhL=(14,2),fsw=175,fsw_len=.86)]
# arma: icono, giro para dejarla horizontal, largo desde la mano, donde se agarra (fraccion), grosor
ARM=dict(mellada=('cracked_sword',-45,57,.14,.84),vado=('vado_blade',-45,60,.12,.95),daga=('quartz_dagger',-45,45,.15,.72),alba=('sun_edge',45,62,.13,.72),escarcha=('frost_fang',-45,60,.12,.86),nocturno=('night_verdict',-45,64,.13,1.),sable=('salt_saber',-45,61,.13,.95),mandoble=('ash_greatsword',-45,67,.17,1.05),estoque=('quartz_estoc',-45,65,.13,.9))
def carga(n):
    f,a,l,gr,th=ARM[n]; i=Image.open(IC+f+'.png').convert('RGBA').rotate(a,expand=True,resample=Image.BICUBIC); i=i.crop(i.getbbox()); q=np.asarray(i).astype(float); return q,l/(q.shape[1]*(1-gr)),q.shape[1]*gr,th
def arma(q,sc,gx,th,h,ang,f=1.): # f: largo aparente, por perspectiva
    C=np.zeros((H,W,4),np.uint8); k=4; yy,xx=np.mgrid[0:H*k,0:W*k]; dx,dy=((xx+.5)/k-h[0])/sc,((yy+.5)/k-h[1])/sc; a=np.radians(-ang); c,s=np.cos(a),np.sin(a); u=(c*dx+s*dy)/f+gx; w=(-s*dx+c*dy)/th+cy(q); i,j=np.floor(w).astype(int),np.floor(u).astype(int); ok=(i>=0)&(j>=0)&(i<q.shape[0])&(j<q.shape[1]); z=np.zeros((H*k,W*k,4)); z[ok]=q[i[ok],j[ok]]; m=z[...,3:]/255; f=lambda e:e.reshape(H,k,W,k,-1).mean((1,3)); cov=f(m)[...,0]; col=f(z[...,:3]*m)/np.maximum(cov,1e-6)[...,None]; g=cov>=.42; C[g]=np.dstack([np.clip((col-70)*1.2+88,0,255),np.full((H,W),255)]).astype(np.uint8)[g]
    a=C[...,3]>0
    for y,x in((0,1),(0,-1),(1,0),(-1,0)): s=np.roll(np.roll(a,y,0),x,1)&~(C[...,3]>0); C[s]=[*INK,255]
    return C
def cy(q): # eje de la hoja: centro de la empunadura
    x=int(q.shape[1]*.12); r=np.where(q[:,x-6:x+6,3].max(1)>128)[0]; return (r[0]+r[-1])/2
from armaduras import ARMADURAS,vestir
FR=[(n,i,p) for n,l in A.items() for i,p in enumerate(l)]; Q={n:carga(n) for n in ARM}
def cuerpo(x): k,j=x; vestir(k); n,i,p=FR[j]; b,_,d=frame(p,i*.785,1); return b,d
def mano(j): vestir('abrigo'); n,i,p=FR[j]; _,(h,a),_=frame(p,i*.785,1); return h,a
def filo(x): k,h,a,*f=x; return arma(*Q[k],h,a,*f)
def hoja(L,n):
    c=8; Z=np.zeros((-(-len(L)//c)*H,c*W,4),np.uint8)
    for i,f in enumerate(L): Z[i//c*H:i//c*H+H,i%c*W:i%c*W+W]=f
    im=Image.fromarray(Z); (im.quantize(200,method=Image.Quantize.FASTOCTREE,dither=0) if n.startswith('arma') else im).save(O+n,optimize=n.startswith('arma'))
def vista(po,sel,ruta,arm,cols,rec=(40,40,240,176),z=2): # lamina de revision
    J=[(k,j) for k,j in sel]; X=po.map(cuerpo,J); M=po.map(mano,[j for _,j in J]); F=po.map(filo,[(arm,*m) for m in M]); w,h=(rec[2]-rec[0])*z,(rec[3]-rec[1])*z; Z=Image.new('RGB',(cols*w,-(-len(J)//cols)*h),(70,78,76))
    for n,((b,d),f) in enumerate(zip(X,F)):
        im=Image.new('RGBA',(W,H))
        for l in(b,f,d): im.alpha_composite(Image.fromarray(l))
        im=im.crop(rec).resize((w,h),0); Z.paste(im,(n%cols*w,n//cols*h),im)
    Z.save(ruta)
an={}; s_=0
for n,l in A.items(): an[n]=[s_,len(l)]; s_+=len(l)
if __name__=='__main__':
    with Pool(6) as po:
        if sys.argv[1:2]==['ver']:
            r=sys.argv[2]; vista(po,[('abrigo',an['run'][0]+i) for i in range(12)]+[('abrigo',an['walk'][0]+i) for i in range(12)],r+'/v1.png','mellada',6,(20,55,200,176),2)
            vista(po,[(k,an[n][0]+i) for n,i in(('idle',0),('run',0),('atk3',4)) for k in ARMADURAS],r+'/v2.png','mellada',6,(50,50,170,176),3); sys.exit()
        X=po.map(cuerpo,[(k,j) for k in ARMADURAS for j in range(len(FR))],chunksize=4); M=po.map(mano,range(len(FR))); Y=po.map(filo,[(k,*m) for k in ARM for m in M],chunksize=4)
    N=len(FR)
    for q,k in enumerate(ARMADURAS): hoja([x[0] for x in X[q*N:q*N+N]],f'sela_{k}_a.png'); hoja([x[1] for x in X[q*N:q*N+N]],f'sela_{k}_b.png')
    for q,k in enumerate(ARM): hoja(Y[q*N:q*N+N],f'arma_{k}.png')
    meta=[]
    for (n,i,p),(h,g) in zip(FR,M):
        pel=R(37,64)+p['pel']; T=lambda a,b:rot(R(a,b)+p['pel'],pel,p['lean']); sR,sL=T(25,38),T(46,37); _,hl=ik(sL,sL+p['hL'],16,18,p.get('bL',1)); a=np.radians(g); meta.append([round(float(z),1) for z in(*(h-[104,168]),np.cos(a),-np.sin(a),*(hl-[104,168]),*(sR-[104,168]))])
    open(O+'datos.js','w').write('window.SELA='+json.dumps(dict(w=W,h=H,cols=8,ox=104,oy=168,anims=an,largo={k:x[2] for k,x in ARM.items()},pts=meta))+';\n')
