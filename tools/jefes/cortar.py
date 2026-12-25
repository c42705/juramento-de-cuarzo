"""Corta los dibujos de los custodios en piezas con hueso: python3 tools/jefes/cortar.py
Cada pieza: nombre, hueso, blanda (0 rigida, 1 tela), poligono. Orden = de atras a delante.
Salida: assets/jefes/<id>.png (atlas), src/data/jefesHuesos.ts y .pruebas/despiece.png"""
import json, numpy as np
from PIL import Image, ImageDraw
P=lambda s:[tuple(map(float,q.split(','))) for q in s.split()]
F={
'centinela':dict(src='boss_centinela',suelo=248,alto=216,tipo='asta',
 huesos=dict(raiz=(None,130,140),torso=('raiz',130,140),cabeza=('torso',134,76),brazoA=('torso',98,84),manoA=('brazoA',88,116),arma=('manoA',87,156),brazoB=('torso',160,84),manoB=('brazoB',164,118),musloA=('raiz',112,146),piernaA=('musloA',104,188),musloB=('raiz',152,148),piernaB=('musloB',149,196),falda=('raiz',137,150)),
 piezas=[('brazoB',0,'150,64 166,48 180,70 174,96 172,120 156,122 152,112 154,96 152,80'),('manoB',0,'152,114 172,112 178,100 184,130 186,162 168,164 162,146 152,126'),
 ('piernaB',0,'138,196 160,196 160,215 164,226 180,242 140,242'),('musloB',0,'146,136 160,140 168,170 160,182 160,200 140,200 138,176 146,160'),('falda',1,'125,150 149,150 148,186 126,190'),
 ('piernaA',0,'90,178 117,180 113,205 104,232 104,252 78,252 80,232 88,210'),('musloA',0,'100,137 124,140 126,165 118,182 112,194 92,194 88,172 96,160'),('torso',0,''),('cabeza',0,'114,38 118,28 150,28 150,58 146,66 143,75 138,81 128,79 124,66 118,60'),
 ('arma',0,'30,128 52,134 58,138 78,146 78,155 55,146 48,146 30,136 _ 95,152 140,171 150,173 168,178 172,176 180,160 192,160 190,178 184,186 192,189 208,194 226,208 206,210 190,204 186,203 200,217 186,224 170,224 160,217 150,211 132,193 136,189 158,197 163,196 160,189 140,179 95,161'),
 ('brazoA',0,'72,42 100,50 116,60 119,80 116,98 102,98 99,112 96,119 82,113 76,92 66,70'),('manoA',0,'64,98 82,108 97,117 95,135 98,166 82,166 76,152 76,130 62,120')]),
'centinela_2':dict(src='boss_centinela_awakened',suelo=508,alto=361,tipo='asta',
 huesos=dict(raiz=(None,262,330),torso=('raiz',262,330),cabeza=('torso',290,224),brazoA=('torso',212,238),manoA=('brazoA',186,290),arma=('manoA',180,362),brazoB=('torso',338,246),manoB=('brazoB',334,292),musloA=('raiz',232,342),piernaA=('musloA',218,398),musloB=('raiz',306,344),piernaB=('musloB',308,424),falda=('raiz',274,352)),
 piezas=[('brazoB',0,'318,196 362,180 374,222 360,250 352,280 342,292 318,294 314,262 326,250 316,222'),('manoB',0,'314,290 340,284 356,266 376,290 382,320 400,360 392,390 350,380 350,344 324,326'),
 ('piernaB',0,'294,420 326,420 320,456 326,470 358,496 290,496'),('musloB',0,'290,322 312,330 336,374 326,400 322,432 296,436 292,400 298,370'),('falda',1,'254,350 294,350 292,422 252,422'),
 ('piernaA',0,'182,386 242,392 238,420 214,470 212,512 168,512 174,480 190,430'),('musloA',0,'210,318 252,322 258,352 242,380 238,412 198,412 190,380 206,350'),('torso',0,''),('cabeza',0,'250,170 256,140 320,146 320,186 306,200 308,230 290,242 278,224 272,200 256,186'),
 ('arma',0,'78,312 118,324 132,334 162,349 162,363 124,348 78,332 _ 198,352 270,384 310,381 330,386 344,364 360,364 358,404 350,410 370,414 400,422 434,452 394,454 358,442 352,436 382,468 340,480 308,472 280,452 248,418 296,424 322,424 316,408 276,399 198,373'),
 ('brazoA',0,'156,152 200,176 222,184 246,196 248,240 250,262 226,270 212,268 206,290 192,298 168,282 164,250 146,206'),('manoA',0,'134,260 170,284 204,286 204,300 196,330 200,376 178,378 160,364 160,322 130,300')]),
'maren':dict(src='boss_maren',suelo=246,alto=214,tipo='baston',
 huesos=dict(raiz=(None,132,134),torso=('raiz',132,134),cabeza=('torso',134,77),brazoA=('torso',108,100),manoA=('brazoA',90,112),arma=('manoA',83,110),incensario=('arma',64,68),brazoB=('torso',154,99),manoB=('brazoB',172,104),falda=('raiz',132,134)),
 piezas=[('falda',1,'104,133 156,133 170,190 174,205 164,242 118,246 58,232 42,212 44,184 90,166'),('brazoB',1,'150,92 160,98 172,100 186,110 200,140 182,180 170,150 160,146 152,126 146,108'),('manoB',0,'166,86 178,72 198,78 198,92 178,106 168,105'),
 ('torso',0,''),('cabeza',0,'84,84 90,60 114,60 114,40 152,40 152,72 142,78 132,78 122,70 114,76 102,80 98,106 86,100'),
 ('brazoA',1,'98,98 114,92 118,110 106,140 94,148 74,158 46,180 48,150 62,132 80,126 88,116 96,108'),('incensario',0,'26,66 52,84 60,68 68,70 71,110 56,126 40,120 38,100 26,88'),
 ('arma',0,'58,26 96,45 94,64 80,73 85,103 76,103 74,84 64,66 48,62 48,48 _ 80,117 87,117 97,158 105,200 114,248 102,250 98,222 90,172'),('manoA',0,'73,100 93,100 95,120 77,121')]),
'maren_2':dict(src='boss_maren_awakened',suelo=508,alto=406,tipo='baston',
 huesos=dict(raiz=(None,288,312),torso=('raiz',288,312),cabeza=('torso',284,214),alaA=('torso',216,214),alaB=('torso',322,214),brazoA=('torso',240,254),manoA=('brazoA',204,276),arma=('manoA',192,274),incensario=('arma',156,196),brazoB=('torso',318,256),manoB=('brazoB',352,264),falda=('raiz',288,312)),
 piezas=[('alaA',1,'80,94 150,110 214,140 222,176 212,180 206,210 212,248 196,252 160,234 118,214 80,164'),('alaB',1,'318,214 318,170 330,140 370,116 432,94 428,170 400,214 350,240 330,246 322,230'),
 ('falda',1,'240,308 322,308 342,390 352,430 336,482 256,508 136,482 126,432 136,388 210,350'),('brazoB',1,'312,240 332,246 354,256 368,270 392,310 384,350 362,384 350,330 336,326 324,296 308,262'),('manoB',0,'346,222 362,204 396,220 388,248 358,274 344,264'),
 ('torso',0,''),('cabeza',0,'198,212 210,174 246,180 234,128 316,128 318,200 306,212 288,217 262,200 244,206 230,218 222,264 202,252'),
 ('brazoA',1,'222,240 250,240 254,262 240,300 210,320 180,340 136,390 132,360 138,320 176,296 204,290 212,268'),('incensario',0,'100,194 130,236 148,194 164,196 173,240 171,262 152,296 126,292 118,250 98,228'),
 ('arma',0,'150,124 178,128 198,150 214,168 208,186 192,208 197,262 181,262 176,230 158,200 128,196 128,174 152,166 _ 194,280 205,284 217,360 231,420 246,512 228,512 220,450 205,360'),('manoA',0,'176,250 208,260 216,292 196,298 178,282')]),
'rey_ciego':dict(src='boss_rey_ciego',suelo=242,alto=220,tipo='espada',
 huesos=dict(raiz=(None,126,130),torso=('raiz',126,130),cabeza=('torso',126,69),capa=('torso',156,84),brazoA=('torso',100,82),manoA=('brazoA',94,114),arma=('manoA',87,146),brazoB=('torso',156,80),manoB=('brazoB',160,112),musloA=('raiz',110,146),piernaA=('musloA',107,182),musloB=('raiz',142,146),piernaB=('musloB',146,182),falda=('raiz',128,142)),
 piezas=[('capa',1,'160,86 232,98 236,150 222,212 198,214 184,200 180,222 166,214 154,170 150,140 160,110'),('falda',1,'78,218 98,160 98,140 154,140 160,170 172,212 150,200 146,190 122,206 98,200 96,216'),('piernaB',0,'138,180 156,180 160,212 172,244 146,246 146,214'),('piernaA',0,'98,180 118,180 114,214 118,232 80,238 82,226 98,214'),('musloB',0,'134,148 150,152 153,184 137,186'),('musloA',0,'100,148 114,150 117,188 98,190 98,170'),
 ('torso',0,''),('cabeza',0,'106,20 144,20 144,42 170,40 170,62 140,58 138,66 128,71 118,69 114,56 106,44'),
 ('arma',0,'4,232 4,200 30,160 46,134 76,132 87,147 98,168 90,192 60,214 14,234'),('brazoA',0,'88,86 96,70 106,62 110,84 106,92 102,112 98,120 84,117 88,100'),('manoA',0,'82,112 102,116 99,138 95,153 84,151 78,138'),
 ('brazoB',0,'138,64 158,58 174,84 174,108 170,114 152,113 146,96 138,84'),('manoB',0,'150,108 172,110 167,136 163,160 146,155 145,138 152,126')]),
'rey_ciego_2':dict(src='boss_rey_ciego_awakened',suelo=508,alto=410,tipo='espada',
 huesos=dict(raiz=(None,264,270),torso=('raiz',264,270),cabeza=('torso',268,156),corona=('cabeza',266,104),capa=('torso',330,190),brazoA=('torso',218,176),manoA=('brazoA',214,238),arma=('manoA',198,306),brazoB=('torso',318,180),manoB=('brazoB',336,234),musloA=('raiz',232,318),piernaA=('musloA',232,378),musloB=('raiz',296,320),piernaB=('musloB',298,378),falda=('raiz',264,306)),
 piezas=[('capa',1,'346,186 476,206 476,412 440,444 400,370 384,442 338,454 322,380 314,330 342,334 348,290 356,240'),('falda',1,'184,440 214,360 214,300 318,300 330,370 344,452 318,400 300,390 250,410 214,400 210,446'),('piernaB',0,'276,374 318,374 306,440 308,512 268,512 278,440'),('piernaA',0,'216,370 248,370 258,420 274,440 270,470 236,498 234,440'),('musloB',0,'282,326 311,330 316,382 278,386'),('musloA',0,'218,318 242,322 246,378 220,386 214,350'),
 ('torso',0,''),('cabeza',0,'230,107 352,102 354,142 294,142 288,154 270,162 252,156 234,140'),('corona',0,'216,38 316,28 316,105 230,106'),
 ('arma',0,'34,480 56,400 84,326 144,296 146,286 166,286 187,310 208,342 200,392 130,444 46,484'),('brazoA',0,'186,128 206,122 226,150 232,180 226,200 226,236 204,242 200,200 186,172'),('manoA',0,'182,222 204,232 226,238 214,270 207,300 196,322 182,314 184,290 190,264'),
 ('brazoB',0,'290,160 310,140 370,112 372,162 352,200 344,232 324,236 316,200 292,190'),('manoB',0,'322,230 346,228 374,228 360,282 346,300 342,342 316,334 312,310 328,296 330,262')]),
}
def grow(m,n):
    for _ in range(n): q=m.copy(); q[1:]|=m[:-1]; q[:-1]|=m[1:]; q[:,1:]|=m[:,:-1]; q[:,:-1]|=m[:,1:]; m=q
    return m
def fill(rgb,own,want):
    rgb=rgb.astype(float).copy(); k=own.copy()
    for _ in range(90):
        if not (want&~k).any(): break
        s=np.zeros(rgb.shape); c=np.zeros(k.shape)
        for dy,dx in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1),(1,-1),(-1,1)):
            r=np.roll(np.where(k[...,None],rgb,0),(dy,dx),(0,1)); q=np.roll(k,(dy,dx),(0,1)); s+=r; c+=q
        n=want&~k&(c>0)
        if not n.any(): break
        rgb[n]=s[n]/c[n][:,None]*.965; k|=n
    return rgb,k
def cortar(fid):
    f=F[fid]
    im=np.array(Image.open(f'assets/sprites/{f["src"]}.png').convert('RGBA')); N=im.shape[0]; k=N//256; A=im[...,3]>70; rgb=im[...,:3].astype(float)
    # contraluz horneado: borde superior derecho del dibujo entero
    v=sum((~np.roll(A,(d*1,-e*1),(0,1))).astype(float) for d,e in ((1,0),(1,1),(0,1))); rim=np.clip(v,0,1)*A; rgb=np.clip(rgb+rim[...,None]*np.array([70,60,44])*(.4+rgb/255),0,255)
    masks=[]
    for n,b,pol in f['piezas']:
        I=Image.new('L',(N,N)); D=ImageDraw.Draw(I)
        for q in pol.split(' _ ') if pol else []: D.polygon(P(q),fill=1)
        masks.append(np.array(I)>0)
    resto=A.copy(); own=[None]*len(masks)
    for i in reversed(range(len(masks))):
        if f['piezas'][i][2]: own[i]=masks[i]&resto; resto&=~masks[i]
    it=[p[0] for p in f['piezas']].index('torso'); own[it]=resto.copy()
    # islas sueltas y restos bajo la cintura: a la pieza mas cercana
    m=np.zeros_like(A); hx,hy=f['huesos']['raiz'][1:]; m[int(hy-14*k):int(hy-6*k),int(hx-4*k):int(hx+4*k)]=1; m&=own[it]; lim=np.arange(N)[:,None]<hy+16*k
    while True:
        q=grow(m,4)&own[it]&lim
        if (q==m).all(): break
        m=q
    suelto=own[it]&~m; own[it]=m; lab=np.full((N,N),-1)
    for i in range(len(own)): lab[own[i]]=i
    for _ in range(90*k):
        if not (suelto&(lab<0)).any(): break
        for d in ((1,0),(-1,0),(0,1),(0,-1)): q=np.roll(lab,d,(0,1)); lab=np.where(lab<0,q,lab)
    for i in range(len(own)): own[i]=own[i]|(suelto&(lab==i))
    yy,xx=np.mgrid[:N,:N]; H=f['huesos']; pz=[]
    arma=own[[p[0] for p in f['piezas']].index('arma')]
    for i,(n,b,pol) in enumerate(f['piezas']):
        o=own[i]; ext=o.copy(); want=o.copy()
        for h,(par,hx,hy) in H.items():       # solape en la articulacion
            if n in (h,par) and h not in ('arma','raiz','incensario','corona') and par not in (None,'raiz') or (n==h and par=='raiz' and h!='torso'):
                want|=((xx-hx)**2+(yy-hy)**2<(9*k)**2)&A
        if n=='torso': want|=grow(o,9*k)&A
        elif n!='arma':
            want|=masks[i]&A&grow(o,12*k)
        if n=='arma' and f['tipo']!='espada':  # tramo del asta tapado por el puno
            hx,hy=H['arma'][1:]; I=Image.new('L',(N,N)); a={'asta':(-13,-6,13,6),'baston':(-1,-10,2,10)}[f['tipo']]; ImageDraw.Draw(I).line((hx+a[0]*k,hy+a[1]*k,hx+a[2]*k,hy+a[3]*k),fill=1,width=4*k); want|=np.array(I)>0
        for j in range(i): want&=~own[j]
        want|=o; ys,xs=np.where(want|o); Y0,Y1,X0,X1=max(ys.min()-1,0),ys.max()+2,max(xs.min()-1,0),xs.max()+2; S_=np.s_[Y0:Y1,X0:X1]; c=rgb.copy(); kk=o.copy(); c[S_],kk[S_]=fill(rgb[S_],o[S_],want[S_]); al=np.where(o,im[...,3],np.where(kk,255,0)).astype(np.uint8); L=np.dstack([np.where(kk[...,None],c,0).astype(np.uint8),al])
        ys,xs=np.where(kk); x0,x1,y0,y1=max(xs.min()-1,0),min(xs.max()+2,N),max(ys.min()-1,0),min(ys.max()+2,N); pz.append((n,b,x0,y0,L[y0:y1,x0:x1]))
    W=2*N if False else int(N*1.5); X=Y=R=1; pos={}
    for q in sorted(range(len(pz)),key=lambda q:-pz[q][4].shape[0]):
        h,w=pz[q][4].shape[:2]
        if X+w+1>W: X=1; Y+=R+1; R=0
        pos[q]=(X,Y); X+=w+1; R=max(R,h)
    Hh=Y+R+1; at=np.zeros((Hh,W,4),np.uint8); lst=[]
    for q,(n,b,x0,y0,L) in enumerate(pz): X,Y=pos[q]; at[Y:Y+L.shape[0],X:X+L.shape[1]]=L; lst.append([n,b,x0,y0,L.shape[1],L.shape[0],X,Y])
    Image.fromarray(at).save(f'assets/jefes/{fid}.png',optimize=True); return fid,dict(n=N,atlas=[W,Hh],suelo=f['suelo'],alto=f['alto'],tipo=f['tipo'],huesos={h:list(v) for h,v in H.items()},piezas=lst),at
from multiprocessing import Pool
with Pool(4) as pool: R_=pool.map(cortar,list(F))
out={a:b for a,b,_ in R_}; hojas=[Image.fromarray(c) for *_,c in R_]
open('src/data/jefesHuesos.ts','w').write('// Generado por tools/jefes/cortar.py: no editar a mano\nexport interface JefeFigura { n: number; atlas: number[]; suelo: number; alto: number; tipo: string; huesos: Record<string, [string | null, number, number]>; piezas: [string, number, number, number, number, number, number, number][] }\nexport const JEFES: Record<string, JefeFigura> = '+json.dumps(out,default=int)+' as unknown as Record<string, JefeFigura>;\n')
S=Image.new('RGB',(1920,1300),(92,92,108))
for i,h in enumerate(hojas): z=min(630/h.width,640/h.height); h=h.resize((int(h.width*z),int(h.height*z)),Image.LANCZOS); S.paste(h,(i//2*640,i%2*650),h)
S.save('.pruebas/despiece.png')
