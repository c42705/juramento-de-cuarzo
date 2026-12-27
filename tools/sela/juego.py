"""Exporta Sela para el juego: assets/sela/*.png (cuadros recortados) + src/data/selaAnim.ts. 'ver RUTA' = lamina de revision."""
import sys,os; sys.argv,ARG=[sys.argv[0]],sys.argv[1:]
from exportar import *; import vistas; from vistas import vista as vv; from golpes import LAT,cuadro
PRO=B+'/../../'; ID=dict(mellada='cracked_sword',vado='vado_blade',daga='quartz_dagger',alba='sun_edge',escarcha='frost_fang',nocturno='night_verdict',sable='salt_saber',mandoble='ash_greatsword',estoque='quartz_estoc'); IA=dict(harapos='marked_rags',abrigo='worn_coat',chaleco='ash_vest',centinela='sentinel_cuirass',escarcha='frost_mantle',regia='eternal_regalia')
F=[(n,i,p) for n,l in A.items() for i,p in enumerate(l)]; AN={n:list(x) for n,x in an.items()}
for v_ in'SN':
    for k,n in(('idle',8),('walk',12),('run',12)): AN[k+v_]=[len(F),n]; F+=[(k+v_,i,dict(v=v_,k=k,t=i/n)) for i in range(n)]
for v_ in'SN': # los ataques, con los mismos cuadros que de perfil: el juego solo cambia de donde los toma
    for k in LAT: assert k in('caida','caidaAtras') or len(LAT[k])==len(A[k]),k; AN[k+v_]=[len(F),len(A[k])]; F+=[(k+v_,i,dict(g=k,i=i,v=v_)) for i in range(len(A[k]))]
for v_,l in(('D',('walk','run')),('U',('idle','walk','run'))):
    for k in l: AN[k+v_]=[len(F),len(A[k])]; F+=[(k+v_,i,dict(k=k,i=i,v=v_,t=i/len(A[k]))) for i in range(len(A[k]))]
def cu(x):
    k,j=x; n,i,p=F[j]
    if 'i' in p: b,g,d=cuadro(p,k)
    elif 'v' in p: b,g,d=vv(p,k)
    else: vestir(k); b,g,d=frame(p,i*.785,1)
    return b,d,g
def fi(x):
    r=filo(x[:-1])
    if x[-1]: r[169:]=0
    return r
def atlas(L,ruta): # empaqueta por estantes, ancho 1024; rect: x,y,w,h,ox,oy
    R_=[]; it=[]
    for i,f in enumerate(L):
        ys,xs=np.where(f[...,3]>0)
        if len(ys)==0: R_.append([0]*6); continue
        a,b,c,d=xs.min(),ys.min(),xs.max()+1,ys.max()+1; R_.append([0,0,int(c-a),int(d-b),int(a),int(b)]); it.append(i)
    it.sort(key=lambda i:-R_[i][3]); x=y=hh=0
    for i in it:
        w,h_=R_[i][2:4]
        if x+w+1>1024: x=0; y+=hh+1; hh=0
        R_[i][0],R_[i][1]=x,y; x+=w+1; hh=max(hh,h_)
    Z=np.zeros((y+hh,1024,4),np.uint8)
    for i in it: x,y,w,h_,a,b=R_[i]; Z[y:y+h_,x:x+w]=L[i][b:b+h_,a:a+w]
    Image.fromarray(Z).save(ruta,optimize=True); return [z for r in R_ for z in r]
if __name__=='__main__':
    with Pool(6) as po:
        if ARG[:1]==['ver']:
            J=[('abrigo',AN['runS'][0]+i) for i in range(0,12,2)]+[('abrigo',AN['runN'][0]+i) for i in range(0,12,2)]+[(k,AN[n][0]) for n in('idleS','idleN') for k in ARMADURAS]; X=po.map(cu,J); G=po.map(fi,[('mellada',*x[2]) for x in X]); Z=Image.new('RGB',(6*330,4*390),(70,78,76))
            for n,((b,d,_),f) in enumerate(zip(X,G)):
                im=Image.new('RGBA',(W,H)); [im.alpha_composite(Image.fromarray(l)) for l in(b,f,d)]; im=im.crop((50,46,160,176)).resize((330,390),0); Z.paste(im,(n%6*330,n//6*390),im)
            Z.save(ARG[1]); sys.exit()
        X=po.map(cu,[(k,j) for k in ARMADURAS for j in range(len(F))],chunksize=5); N=len(F); M=[x[2] for x in X[N*2:N*3]]; Y=po.map(fi,[(k,*m,F[j][0].startswith('caida')) for k in ARM for j,m in enumerate(M)],chunksize=5)
    O2=PRO+'assets/sela/'; os.makedirs(O2,exist_ok=True); RC={}
    for q_,k in enumerate(ARMADURAS):
        for s,l in((0,'a'),(1,'b')): RC[f'cuerpo_{IA[k]}_{l}']=atlas([x[s] for x in X[q_*N:q_*N+N]],O2+f'cuerpo_{IA[k]}_{l}.png')
    for q_,k in enumerate(ARM): RC['arma_'+ID[k]]=atlas(Y[q_*N:q_*N+N],O2+f'arma_{ID[k]}.png')
    P_=[round(float(z),2) for (m,a,*f) in M for z in(*(m-[104,168]),np.cos(np.radians(a))*(f or [1])[0],-np.sin(np.radians(a))*(f or [1])[0])]
    open(PRO+'src/data/selaAnim.ts','w').write('// Generado por tools/sela/juego.py: no editar a mano\nexport const SELA_CELDA = { w: %d, h: %d, ox: 104, oy: 168 };\nexport const SELA_ANIMS: Record<string, [number, number]> = %s;\n/** Largo de cada arma en pixeles, desde la mano */\nexport const SELA_LARGO: Record<string, number> = %s;\n/** Por cuadro: mano x, y (respecto a los pies) y direccion del arma */\nexport const SELA_PUNTOS: number[] = %s;\n/** Por hoja y cuadro: x, y, w, h en la hoja; x, y en la celda */\nexport const SELA_RECT: Record<string, number[]> = %s;\n'%(W,H,json.dumps(AN),json.dumps({ID[k]:x[2] for k,x in ARM.items()}),json.dumps(P_),json.dumps(RC,separators=(',',':'))))
