"""Despieza las hojas de referencia de un custodio: python3 tools/jefes/hoja.py [centinela] [maren]
Coordenadas en pixeles de la hoja (1344x756). Cada vista: huesos (padre,x,y) y piezas de atras a delante
(hueso, blanda, poligono, opciones). Las vistas dibujadas mirando a la derecha se voltean: todo mira a la izquierda.
Salida: assets/jefes/<id>_f{1,2,3}.webp (mismo atlas en las tres fases), src/data/jefesVistas.ts y .pruebas/hoja_*.png"""
import json,os,re,sys
import numpy as np
from PIL import Image, ImageDraw
from mate import Z,crece,inunda,fases,CENT
esp=lambda s,c:' '.join('_' if q=='_' else '%g,%s'%(2*c-float(q.split(',')[0]),q.split(',')[1]) for q in s.split())
V={}
V['frente']=dict(suelo=419,raiz=(258,272),huesos=dict(torso=('raiz',258,268),cabeza=('torso',258,192),homA=('torso',208,206),brazoA=('torso',207,216),manoA=('brazoA',196,250),arma=('manoA',149,253),
  homB=('torso',306,208),brazoB=('torso',314,218),manoB=('brazoB',326,250),punoB=('manoB',338,294),tasA=('raiz',224,266),tasB=('raiz',292,266),falda=('raiz',258,284),
  musloA=('raiz',221,296),piernaA=('musloA',219,346),pieA=('piernaA',214,400),musloB=('raiz',296,296),piernaB=('musloB',298,346),pieB=('piernaB',302,400)),
 piezas=[('brazoB',0,'300,212 340,214 344,238 338,244 330,252 318,256 310,246 300,228'),('manoB',0,'312,250 322,246 338,240 346,232 364,232 368,262 356,274 354,298 320,298 318,284 312,264'),('punoB',0,'318,293 358,293 356,334 316,334'),
  ('falda',1,'239,284 278,284 281,345 258,368 238,346'),
  ('musloB',0,'276,280 314,280 316,340 300,358 278,350'),('pieB',0,'286,402 290,394 316,390 322,400 331,412 330,420 296,420 286,412'),('piernaB',0,'277,346 286,338 300,326 318,332 319,352 315,376 321,396 312,405 287,405 281,374 277,360'),
  ('musloA',0,'202,280 240,280 240,350 222,358 202,340'),('pieA',0,'185,420 185,412 199,398 204,390 230,394 231,412 222,420'),('piernaA',0,'199,332 213,326 232,338 239,346 239,360 236,374 231,404 206,405 199,396 203,375 199,352'),
  ('raiz',0,'214,256 302,256 300,284 278,284 258,301 239,284 216,284'),
  ('tasA',0,'217,260 234,263 243,281 236,295 230,301 227,313 214,323 196,326 199,300 207,276'),('tasB',0,'299,260 284,263 275,281 280,295 288,301 291,315 304,323 321,327 317,300 309,276'),
  ('torso',0,'210,172 232,170 240,166 276,166 286,170 306,174 306,250 298,266 258,276 220,266 208,240'),
  ('cabeza',0,'228,113 291,113 291,160 282,178 277,187 266,197 250,197 240,187 235,178 228,160'),
  ('brazoA',0,'174,214 216,212 220,236 210,258 196,262 184,246 172,234'),('arma',0,'*'),('manoA',0,'158,226 178,226 190,236 202,236 214,248 206,262 196,270 160,270 155,272 133,270 132,236 158,236'),
  ('homB',0,'286,165 300,160 306,170 306,162 344,152 353,186 342,208 352,217 330,223 306,216 304,221 288,221 289,200'),
  ('homA',0,'168,143 205,143 215,155 222,160 230,175 230,205 226,221 208,220 196,220 182,215 168,216 168,200 166,180')])
V['perfil']=dict(voltea=1,suelo=418,raiz=(552,272),huesos=dict(torso=('raiz',550,266),cabeza=('torso',562,190),homA=('torso',534,204),brazoA=('torso',524,212),manoA=('brazoA',520,250),punoA=('manoA',535,297),arma=('manoA',536,310),
  brazoB=('torso',556,212),manoB=('brazoB',552,250),punoB=('manoB',567,297),tasA=('raiz',556,268),falda=('raiz',577,288),faldaT=('raiz',514,288),
  musloA=('raiz',548,300),piernaA=('musloA',544,346),pieA=('piernaA',534,400),musloB=('raiz',556,300),piernaB=('musloB',552,346),pieB=('piernaB',542,400)),
 piezas=[('manoB',0,'=manoA'),('brazoB',0,'=brazoA'),('faldaT',1,'500,262 526,266 524,332 512,346 502,354'),('pieB',0,'=pieA'),('piernaB',0,'=piernaA'),('musloB',0,'=musloA'),
  ('falda',1,'568,282 587,288 585,362 570,346'),
  ('musloA',0,'522,296 571,296 570,338 552,356 522,352'),('pieA',0,'515,402 552,392 562,401 577,414 574,420 515,420'),('piernaA',0,'534,338 556,338 568,330 571,354 556,374 552,400 540,406 516,402 518,362 526,352'),
  ('raiz',0,'498,250 592,260 589,300 560,302 504,300'),('tasA',0,'538,262 572,266 577,286 570,302 567,318 540,328 528,324 528,300 540,290'),
  ('torso',0,'464,192 500,196 540,186 556,184 586,194 600,225 594,262 588,276 540,276 502,272 476,248'),
  ('brazoA',0,'496,218 542,220 540,236 544,246 534,256 516,258 502,246'),('arma',0,'*'),('manoA',0,'492,256 500,250 500,238 506,238 518,247 522,245 530,250 537,254 538,262 540,272 541,290 538,297 546,299 549,306 547,318 538,321 524,320 520,312 520,300 512,290 507,280 498,272'),
  ('homA',0,'470,152 490,156 506,170 508,152 520,153 532,166 556,174 564,200 569,210 566,223 552,222 538,227 493,223 496,208 488,196 474,178'),
  ('cabeza',0,'526,110 594,110 592,150 586,180 581,197 566,194 558,186 553,176 538,167 532,140')])
A=dict(hom='716,150 742,150 762,166 766,162 780,175 782,216 764,227 744,225 721,221 724,204 713,190',brazo='724,216 780,212 774,248 758,258 742,256 726,240',mano='710,236 728,250 742,240 758,244 766,262 757,276 753,300 718,304 717,284 707,262',puno='717,297 754,297 754,322 716,322',
 tas='780,260 796,268 801,284 791,298 785,304 781,317 766,323 751,327 755,304 766,276',muslo='757,290 797,286 797,352 776,364 756,352',pierna='749,338 758,334 780,342 799,346 795,372 787,406 760,409 753,398 755,370 749,352',pie='745,413 752,399 764,398 787,402 789,420 748,420')
H=dict(hom=('torso',765,205),brazo=('torso',760,214),mano=('brazo',745,256),puno=('mano',736,298),tas=('raiz',780,266),muslo=('raiz',783,296),pierna=('muslo',776,350),pie=('pierna',773,402))
hb=dict(torso=('raiz',814,268),cabeza=('torso',814,180),falda=('raiz',814,288),arma=('manoA',736,310))
for k,(p,x,y) in H.items():
    q=p if p in('torso','raiz') else p+'A'; hb[k+'A']=(q,x,y); hb[k+'B']=(q.replace('A','B'),1628-x,y)
ab=lambda *n:[(k+s,0,A[k] if s=='A' else esp(A[k],814)) for k in n for s in 'BA']
V['espalda']=dict(suelo=418,raiz=(814,272),huesos=hb,piezas=[('cabeza',0,'774,112 854,112 854,160 842,182 786,182 774,160')]+ab('muslo','pie','pierna')+[('falda',1,'789,284 839,284 841,342 814,369 788,346'),('raiz',0,'766,256 862,256 854,284 814,303 776,284')]+ab('tas')
  +[('torso',0,'768,170 786,176 842,176 860,170 866,210 860,262 814,280 768,262 762,210')]+ab('brazo','mano')+[('arma',0,'*')]+ab('puno','hom'))
V['ataque']=dict(voltea=1,suelo=673,raiz=(408,574),huesos=dict(torso=('raiz',410,568),cabeza=('torso',446,510),homA=('torso',396,502),arma=('torso',424,560),manoA=('arma',352,540),manoB=('arma',490,604),brazoA=('torso',380,512),brazoB=('torso',478,500),tasA=('raiz',374,562),falda=('raiz',410,588),
  musloA=('raiz',374,590),piernaA=('musloA',356,620),pieA=('piernaA',330,660),musloB=('raiz',440,588),piernaB=('musloB',456,618),pieB=('piernaB',456,656)),
 piezas=[('musloA',0,'338,592 378,578 394,592 392,622 370,642 350,640 336,612'),('pieA',0,'310,666 322,653 344,658 341,677 312,677'),('piernaA',0,'337,603 377,603 374,640 354,646 341,666 318,664 324,640 336,622'),
  ('falda',1,'386,584 430,580 430,622 398,650 382,630'),('musloB',0,'418,566 464,582 482,600 478,634 460,628 440,618 422,608'),('pieB',0,'437,652 466,648 480,658 491,671 437,672'),('piernaB',0,'436,612 456,604 466,597 485,600 481,634 473,641 468,658 438,664 437,636'),
  ('raiz',0,'374,536 462,540 452,574 428,590 412,599 394,584'),('tasA',0,'352,546 380,554 399,564 398,582 378,600 339,600 343,578'),
  ('brazoB',0,'460,490 478,482 508,490 508,522 498,546 504,568 501,592 494,600 476,600 457,576 454,548 460,520'),
  ('torso',0,'372,500 410,476 474,484 478,520 474,545 462,560 420,574 376,556'),('cabeza',0,'424,445 480,445 478,480 467,502 452,520 440,517 432,500 425,482'),
  ('brazoA',0,'346,488 384,500 388,524 368,532 350,520'),('arma',0,'276,510 312,524 342,538 362,545 400,559 478,590 500,602 530,608 545,612 551,604 566,585 575,602 572,624 571,632 584,630 602,638 630,659 602,662 580,653 566,650 588,672 560,680 540,680 500,658 480,626 520,634 540,632 518,626 490,618 475,604 398,574 340,551 305,538'),
  ('manoB',0,'478,590 506,590 507,614 480,618'),('manoA',0,'320,478 350,488 366,506 366,540 367,560 344,565 337,545 328,520'),('homA',0,'360,455 372,436 414,434 418,462 422,490 409,514 396,518 372,514 350,506 348,488 356,472')])
V['rodilla']=dict(suelo=672,raiz=(856,604),huesos=dict(torso=('raiz',858,602),cabeza=('torso',842,556),homA=('torso',816,556),brazoA=('torso',808,566),arma=('raiz',792,618),homB=('torso',882,556),brazoB=('torso',914,590),musloA=('raiz',836,612),musloB=('raiz',890,620),falda=('raiz',862,612)),
 piezas=[('arma',0,'664,655 700,634 716,638 714,603 738,603 742,628 770,616 800,612 842,600 842,613 800,626 778,633 762,640 790,641 778,660 735,679 702,677 716,660 700,658 667,665 _ 920,574 944,566 975,560 975,577 948,584 920,588'),
  ('musloB',0,'874,622 912,638 926,628 946,628 961,660 952,672 922,680 900,673 878,656'),('falda',1,'846,608 882,608 884,672 850,673'),('raiz',0,'834,586 896,586 898,614 886,624 862,632 842,618'),
  ('musloA',0,'800,598 846,596 851,630 849,662 830,677 804,673 797,640'),('torso',0,'812,518 880,514 886,560 900,572 896,592 862,610 838,600 820,580'),
  ('cabeza',0,'811,484 868,484 868,520 861,546 846,558 832,553 822,540 812,520'),
  ('brazoA',0,'778,566 800,560 824,570 824,592 808,606 800,633 773,633 775,608 782,590'),('homA',0,'784,498 812,503 820,520 824,550 822,567 790,569 783,545'),
  ('homB',0,'874,512 895,504 922,498 934,530 924,550 934,558 927,592 900,588 892,576 867,574 867,530'),('brazoB',0,'904,592 928,582 940,580 940,606 927,612 926,640 902,666 878,652 882,638 895,632 895,604')])
def ambar(im):
    """fase I (Vigilia de Ambar): el cristal azul de la hoja pasa a ambar dorado; el acero no cambia"""
    c=im[...,:3]; l=c.max(2); k=np.clip((c[...,2]-c[...,0]-12)/22,0,1)[...,None]
    q=np.stack([np.interp(l,(0,70,140,205,240,255),v) for v in ((0,84,186,246,255,255),(0,42,112,184,226,246),(0,8,18,48,128,212))],-1); return np.dstack([c*(1-k)+q*k,im[...,3]])
def _prep_centinela(P):
    R=fases(**CENT); R[0]=ambar(R[0]); x0,y0,x1,y1=1104,128,1256,596; L=[]
    for r in R:
        q=r[y0*Z:y1*Z,x0*Z:x1*Z].copy(); q[:36*Z,:32*Z]=0; q[-34*Z:,-32*Z:]=0; k=q[...,3]>60; s=np.zeros_like(k); s[k.shape[0]//2]=1; q[...,3]*=crece(inunda(k,s),2)
        I=Image.fromarray(q.clip(0,255).astype('uint8'),'RGBA'); L.append(np.asarray(I.resize((round((x1-x0)*Z*.745),round((y1-y0)*Z*.745)),Image.LANCZOS)).astype(float))
    return {n:R for n in V},dict(arma=dict(ims=L,px=(1180.5-x0)*.745,py=(368-y0)*.745))
def figuras():
    import maren,rey
    return dict(centinela=dict(alto=285,vistas=V,prepara=_prep_centinela,tinta=None,n=3),maren=dict(vistas=maren.V,prepara=maren.prepara,tinta=maren.tinta,n=4),
     rey_ciego_1=dict(vistas=rey.V1,prepara=rey.prepara1,tinta=None,n=1,sale=['rey_ciego_f1']),rey_ciego=dict(vistas=rey.V,prepara=rey.prepara,tinta=rey.tinta,n=2,sale=['rey_ciego_f2','rey_ciego_f3']))
def poli(shape,s):
    I=Image.new('L',shape[::-1]); D=ImageDraw.Draw(I)
    for q in s.split(' _ '): D.polygon([tuple(float(c)*Z for c in p.split(',')) for p in q.split()],fill=1)
    return np.array(I)>0
def rellena(rgb,ok,quiero,tono=.97):
    """extiende el color de ok hasta cubrir quiero, trabajando solo en su recuadro"""
    rgb=rgb.copy(); k=ok.copy()
    if not (ok|quiero).any(): return rgb,k
    ys,xs=np.where(ok|quiero); s=np.s_[max(ys.min()-2,0):ys.max()+3,max(xs.min()-2,0):xs.max()+3]
    rgb[s],k[s]=_rell(rgb[s].astype(np.float32),k[s],quiero[s],tono); return rgb,k
def _rell(rgb,k,quiero,tono):
    rgb=rgb.copy(); k=k.copy()
    for _ in range(70):
        s=np.zeros(rgb.shape); c=np.zeros(k.shape)
        for d in ((1,0),(-1,0),(0,1),(0,-1),(1,1),(-1,-1),(1,-1),(-1,1)): q=np.roll(k,d,(0,1)); s+=np.roll(np.where(k[...,None],rgb,0),d,(0,1)); c+=q
        n=quiero&~k&(c>0)
        if not n.any(): break
        rgb[n]=s[n]/c[n][:,None]*tono; k|=n
    return rgb,k
def despieza(v,R):
    """piezas de una vista en las fases R -> [(hueso, blanda, x0,y0,x1,y1, [rgba por fase])]"""
    todo=[q[2] for q in v['piezas'] if q[2][0] not in '*=~']; n=np.array([float(c) for p in todo for q in p.replace(' _','').split() for c in q.split(',')]).reshape(-1,2)
    bx,by=int(n[:,0].min())-3,int(n[:,1].min())-3; W,Hh=int(n[:,0].max())+4-bx,int(n[:,1].max())+4-by; S=np.s_[by*Z:(by+Hh)*Z,bx*Z:(bx+W)*Z]
    mv=lambda s:' '.join('_' if q=='_' else '%g,%g'%(float(q.split(',')[0])-bx,float(q.split(',')[1])-by) for q in s.split())
    hz=dict(v['huesos']); M={}; out=[None]*len(v['piezas']); T=[r[S] for r in R]; sh=T[0].shape[:2]; yy,xx=np.mgrid[:sh[0],:sh[1]]
    libre=np.ones(sh,bool); own={}
    for i in reversed(range(len(v['piezas']))):
        h,b,p=v['piezas'][i][:3]
        if p[0] in '*=~': continue
        M[i]=poli(sh,mv(p)); own[i]=M[i]&libre; libre&=~M[i]
    if v.get('reparte'):   # lo que ningun contorno cubre pasa a la pieza mas cercana
        falta=(T[0][...,3]>40)&libre
        for _ in range(60):
            if not falta.any(): break
            for i in own: n=crece(own[i],1)&falta; own[i]=own[i]|n; M[i]=M[i]|n; falta=falta&~n
    tira=[M[i] for i in M if v['piezas'][i][0]=='tira']; borde=crece(tira[0],3) if tira else np.zeros(sh,bool)
    for i,(h,b,p,*op) in enumerate(v['piezas']):
        if i not in M or h=='tira': continue   # 'tira': pintado encima que se borra y se rellena
        hx,hy=(np.array(hz[h][1:] if h in hz else v['raiz'])-(bx,by))*Z; art=(xx-hx)**2+(yy-hy)**2<(13*Z)**2
        for k,(q,x,y) in hz.items():
            if q==h: art|=(xx-(x-bx)*Z)**2+(yy-(y-by)*Z)**2<(13*Z)**2
        L=[]
        for t in T:
            A_=t[...,3]>40; o=own[i]&A_; tap=crece(~own[i]&A_,0)&~own[i]          # lo tapado por piezas de delante
            q=(M[i] if op and op[0].get('recto') else M[i]|(art&crece(o,9*Z)))&tap   # recto: un mango no se ensancha en la mano
            for j in own:
                if j<i: q&=~own[j]
            c,k=rellena(t[...,:3],crece(~crece(~o,2),0)&o&~borde if o.sum()>400 else o,(q|o)&~(borde&~own[i]&~q),1. if b==2 else .97); al=np.where(own[i],t[...,3],0)*1.; al=np.where(q&k,255,al)
            u=o&~(borde&k); L.append(np.dstack([np.where(u[...,None],t[...,:3],c),al]))
        m=np.any([l[...,3]>8 for l in L],0); ys,xs=np.where(m); y0,y1,x0,x1=ys.min(),ys.max()+1,xs.min(),xs.max()+1
        out[i]=[h,b,bx+x0/Z,by+y0/Z,(x1-x0)/Z,(y1-y0)/Z,[l[y0:y1,x0:x1] for l in L]]
    for i,(h,b,p,*_) in enumerate(v['piezas']):
        if p[0]=='=':  # brazo o pierna del fondo: copia en sombra
            j=[k for k,q in enumerate(v['piezas']) if q[0]==p[1:]][0]; o=out[j]; dx=hz[h][1]-hz[p[1:]][1]
            out[i]=[h,b,o[2]+dx,*o[3:6],[np.dstack([l[...,:3]*(.52,.54,.62),l[...,3]]) for l in o[6]]]
        if p[0]=='~':  # reflejo de otra pieza respecto a x=c
            j=[k for k,q in enumerate(v['piezas']) if q[0]==p[1:]][0]; o=out[j]; out[i]=[h,b,2*v['piezas'][i][3]['c']-o[2]-o[4],*o[3:6],[l[:,::-1] for l in o[6]]]
    return out
def _hilo(a): return despieza(*a)
def main(ids):
    from multiprocessing import Pool
    J='.pruebas/vistas.json'; datos=json.loads(re.search(r'= (\{"centinela.*\}) as never',open('src/data/jefesVistas.ts').read()).group(1)) if os.path.exists('src/data/jefesVistas.ts') else {}
    for fid,F in figuras().items():
        if ids and fid not in ids: continue
        with Pool(4) as P:
            R,com=F['prepara'](P); PZ=dict(zip(F['vistas'],P.map(_hilo,[(v,R[n]) for n,v in F['vistas'].items()],chunksize=1)))
        todas=[('*'+k,c['ims']) for k,c in com.items()]; D={}; nf=F['n']
        for nv,v in F['vistas'].items():
            hz={'raiz':(None,*v['raiz']),**v['huesos']}; f=v.get('voltea'); w2=1344; lst=[]
            if f: hz={k:(p,w2-x,y) for k,(p,x,y) in hz.items()}
            for i,q in enumerate(PZ[nv]):
                orig=v['piezas'][i]; op=orig[3] if len(orig)>3 else {}
                if q is None and orig[0]=='tira': continue
                if q is None:
                    kc=orig[2][1:] or orig[0]; c=com[kc]; h_,w=c['ims'][0].shape[:2]; w,h_=w/Z,h_/Z; hx,hy=hz[orig[0]][1:]; m=f and fid=='maren'   # el baculo tambien se voltea
                    lst.append(['*'+kc,orig[0],0,hx+c['px'] if m else hx-c['px'],hy-c['py'],-w if m else w,h_]); continue
                h,b,x,y,w,h_,im=q; k=f'{nv}{i}'
                if F['tinta']: im=F['tinta'](nv,op,im)
                if f: x=w2-x-w; im=[l[:,::-1] for l in im]
                todas.append((k,im)); lst.append([k,h,b,x,y,w,h_])
            D[nv]=dict(suelo=v['suelo'],alto=v.get('alto',F.get('alto')),huesos=hz,piezas=lst)
        AW=2048; X=Y=2; alto=0; pos={}
        for k,im in sorted(todas,key=lambda q:-q[1][0].shape[0]):
            h,w=im[0].shape[:2]
            if X+w+2>AW: X=2; Y+=alto+3; alto=0
            pos[k]=(X,Y,w,h); X+=w+3; alto=max(alto,h)
        AH=(Y+alto+2+3)//4*4; at=np.zeros((nf,AH,AW,4),np.float32)
        for k,im in todas:
            X,Y,w,h=pos[k]
            for i in range(nf): at[i,Y:Y+h,X:X+w]=im[i]; m=im[i][...,3]>1; at[i,Y:Y+h,X:X+w,:3]=rellena(im[i][...,:3],m,crece(m,3))[0]
        with Pool(4) as P: P.starmap(_guarda,[(at[i].clip(0,255).astype('uint8'),f"assets/jefes/{F['sale'][i] if 'sale' in F else f'{fid}_f{i+1}'}.webp") for i in range(nf)])
        for d in D.values():
            for p in d['piezas']: k=p.pop(0); p[2:6]=[round(float(c),1) for c in p[2:6]]; p+=[*pos[k]]
        datos[fid]=dict(atlas=[AW,AH],vistas=D); anc=[max(p[2]+max(p[4],0) for p in d['piezas'])-min(p[2]+min(p[4],0) for p in d['piezas'])+16 for d in D.values()]
        S=Image.new('RGB',(int(sum(anc)),470*nf),(120,120,140))   # cada vista recompuesta en cada fase
        for i in range(nf):
            g=Image.fromarray(at[i].clip(0,255).astype('uint8'),'RGBA')
            for c,d in enumerate(D.values()):
                mn=min(p[2]+min(p[4],0) for p in d['piezas'])
                for h,b,x,y,w,h_,X,Y,pw,ph in d['piezas']:
                    I=g.crop((X,Y,X+pw,Y+ph)).resize((max(1,round(abs(w))),max(1,round(h_))),Image.LANCZOS)
                    if w<0: I=I.transpose(0); x+=w
                    S.paste(I,(round(x-mn+8+sum(anc[:c])),round(y-d['suelo']+455+i*470)),I)
        S.save(f'.pruebas/hoja_{fid}.png'); S=Image.new('RGB',(AW,AH),(150,90,150)); g=Image.fromarray(at[min(1,nf-1)].clip(0,255).astype('uint8'),'RGBA'); S.paste(g,(0,0),g); S.save(f'.pruebas/atlas_{fid}.png'); print(fid,AW,AH,sum(len(d['piezas']) for d in D.values()),'piezas')
        open('src/data/jefesVistas.ts','w').write('// Generado por tools/jefes/hoja.py: no editar a mano\n/** pieza: hueso, blanda (1 tela, 2 ala), x, y, ancho (negativo: volteada), alto en la hoja y rectangulo en el atlas */\nexport type PiezaVista = [string, number, number, number, number, number, number, number, number, number];\nexport interface Vista { suelo: number; alto: number; huesos: Record<string, [string | null, number, number]>; piezas: PiezaVista[] }\nexport const VISTAS: Record<string, { atlas: number[]; vistas: Record<string, Vista> }> = '+json.dumps(datos)+' as never;\n')
def _guarda(c,ruta): Image.fromarray(c,'RGBA').save(ruta,quality=88,alpha_quality=95,method=4,exact=True)
if __name__=='__main__': main(sys.argv[1:])
