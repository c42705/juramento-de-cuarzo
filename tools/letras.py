"""Letras propias de daño y anuncios. Dibuja cada signo por trazos y saca PNG en gris (se tiñen en el juego).
Uso: python3 -I tools/letras.py borrador   -> .pruebas/letras/{A,B,C}.jpg y comparativa.jpg"""
import sys, math, colorsys
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
# rejilla 0..6 x 0..10, y hacia abajo. 'z' al final = trazo cerrado
G = {
'0':['1.6,0 4.4,0 6,2 6,8 4.4,10 1.6,10 0,8 0,2 z'],'1':['0.8,2.2 2.8,0 2.8,10','0.6,10 5,10'],
'2':['0,2.2 1.6,0 4.4,0 6,1.8 6,3.8 0,10 6,10'],'3':['0,0 6,0 2.8,4 4.6,4 6,5.6 6,8.2 4.4,10 1.5,10 0,8.4'],
'4':['4.4,10 4.4,0 0,6.8 6.2,6.8'],'5':['5.8,0 0.6,0 0.4,4.4 4.4,4.2 6,5.8 6,8.2 4.4,10 1.5,10 0,8.6'],
'6':['5.2,0 2.6,0.6 0,4.4 0,8.2 1.5,10 4.5,10 6,8.2 6,6.2 4.6,4.6 1.6,4.6 0,6'],'7':['0,0 6,0 2,10'],
'8':['1.6,0 4.4,0 5.7,1.5 5.7,3.2 4.3,4.7 1.7,4.7 0.3,3.2 0.3,1.5 z','1.7,4.7 4.3,4.7 6,6.4 6,8.3 4.4,10 1.6,10 0,8.3 0,6.4 z'],
'9':['0.8,10 3.4,9.4 6,5.6 6,1.8 4.5,0 1.5,0 0,1.8 0,3.8 1.4,5.4 4.4,5.4 6,4'],
'A':['0,10 3.1,0 6.2,10','1.1,6.6 5.1,6.6'],'B':['0.4,10 0.4,0 4.2,0 5.6,1.5 5.6,3.2 4.2,4.7 0.4,4.7','4.2,4.7 6,6.4 6,8.4 4.4,10 0.4,10'],
'C':['6,2 4.4,0 1.6,0 0,2 0,8 1.6,10 4.4,10 6,8'],'D':['0.4,10 0.4,0 3.8,0 6,2.4 6,7.6 3.8,10 z'],
'E':['5.6,0 0.4,0 0.4,10 5.6,10','0.4,4.8 4.4,4.8'],'F':['5.6,0 0.4,0 0.4,10','0.4,4.8 4.4,4.8'],
'G':['6,2 4.4,0 1.6,0 0,2 0,8 1.6,10 4.4,10 6,8.2 6,5.4 3.4,5.4'],'H':['0.3,0 0.3,10','5.9,0 5.9,10','0.3,4.9 5.9,4.9'],
'I':['1.2,0 1.2,10'],'J':['4.6,0 4.6,8 3,10 1.4,10 0,8.4'],'K':['0.4,0 0.4,10','5.8,0 0.6,5.4','2.2,4 6,10'],
'L':['0.4,0 0.4,10 5.4,10'],'M':['0,10 0.4,0 3.7,6.4 7,0 7.4,10'],'N':['0.3,10 0.3,0 5.9,10 5.9,0'],
'O':['1.7,0 4.6,0 6.3,2 6.3,8 4.6,10 1.7,10 0,8 0,2 z'],'P':['0.4,10 0.4,0 4.2,0 6,1.7 6,4 4.2,5.7 0.4,5.7'],
'Q':['1.7,0 4.6,0 6.3,2 6.3,8 4.6,10 1.7,10 0,8 0,2 z','3.6,7.2 6.8,11'],'R':['0.4,10 0.4,0 4.2,0 6,1.6 6,3.8 4.2,5.4 0.4,5.4','2.8,5.4 6.2,10'],
'S':['5.8,1.8 4.4,0 1.6,0 0.2,1.6 0.2,3.4 1.6,4.7 4.4,5.1 6,6.5 6,8.3 4.4,10 1.5,10 0,8.4'],'T':['0,0 6.2,0','3.1,0 3.1,10'],
'U':['0.2,0 0.2,8 1.8,10 4.4,10 6,8 6,0'],'V':['0,0 3.1,10 6.2,0'],'W':['0,0 1.9,10 4.2,3 6.5,10 8.4,0'],
'X':['0,0 6,10','6,0 0,10'],'Y':['0,0 3.1,5 6.2,0','3.1,5 3.1,10'],'Z':['0,0 6,0 0,10 6,10'],
'!':['1.2,0 1.2,6.6','1.2,9 1.2,10'],'¡':['1.2,3.4 1.2,10','1.2,0 1.2,1'],'?':['0,2 1.5,0 4,0 5.4,1.8 5.4,3.6 2.7,5.4 2.7,7','2.7,9 2.7,10'],
'¿':['5.4,8 3.9,10 1.4,10 0,8.2 0,6.4 2.7,4.6 2.7,3','2.7,1 2.7,0'],'+':['3,2.4 3,8.4','0,5.4 6,5.4'],'-':['0.4,5.4 4.8,5.4'],
'×':['0.4,3 5,8','5,3 0.4,8'],'%':['5.8,0 0.6,10','0.4,1 1.8,1 1.8,3 0.4,3 z','4.6,7 6,7 6,9 4.6,9 z'],'.':['1,9.2 1,10'],',':['1.3,9.2 0.6,11.4'],':':['1,3 1,4','1,8.4 1,9.4'],
}
for a,b in {'Á':'A','É':'E','Í':'I','Ó':'O','Ú':'U'}.items():
    x=1.2 if b=='I' else 3.1; G[a]=G[b]+[f'{x+1.2},-3.2 {x-.2},-1.7']
G['Ü']=G['U']+['1.7,-2.8 1.7,-1.9','4.5,-2.8 4.5,-1.9']; G['Ñ']=G['N']+['1,-1.9 2.3,-2.8 3.9,-1.9 5.2,-2.8']
EST = {'A':dict(w=.84,h=.58,ab=2.15,punta=.0,incl=0,nombre='A - SELLO FORJADO'),
       'B':dict(w=.98,h=.8,ab=.8,punta=2.3,incl=0,nombre='B - CRISTAL TALLADO'),
       'C':dict(w=1.08,h=.86,ab=1.0,punta=.0,incl=.2,nombre='C - FILO')}
LUZ=np.array([-.55,-.83]); SS=3; ALTO=120
def trazo(d,s,e,E,ox,oy):
    p=s.split(); z=p[-1]=='z'; P=[np.array(tuple(map(float,q.split(',')))) for q in (p[:-1] if z else p)]
    if not z:  # un vertice muy agudo (M, N, V, Z, 4, 7) se arma con dos trazos solapados: asi no adelgaza
        ini=0; partes=[]
        for i in range(1,len(P)-1):
            u=P[i]-P[i-1]; v=P[i+1]-P[i]
            if u@v/np.linalg.norm(u)/np.linalg.norm(v)<-.25: partes.append((ini,i)); ini=i
        if partes:
            partes.append((ini,len(P)-1))
            for a,b in partes: tramo(d,P[a:b+1],False,e,E,ox,oy,a>0,b<len(P)-1)
            return
    tramo(d,P,z,e,E,ox,oy,False,False)
def tramo(d,P,z,e,E,ox,oy,liso0,liso1):
    if z: P=P+[P[0]]
    corto=np.linalg.norm(P[-1]-P[0])<1.3 and len(P)==2
    # extremos libres: se abren (forja) o acaban en punta (cristal)
    Q=[];W=[]
    if z or corto:
        Q=P;W=[1.0]*len(P)
        if corto and E['punta']:
            u=(P[1]-P[0])/np.linalg.norm(P[1]-P[0]); m=(P[0]+P[1])/2; Q=[m-u*1.35,m,m+u*1.35];W=[0.02,.8,0.02]
        elif corto: Q=P;W=[1.0,.7]
    else:
        n=len(P)-1
        for i in range(len(P)):
            if (i==0 and liso0) or (i==n and liso1): Q.append(P[i]); W.append(.92 if not E['punta'] else .8)
            elif i==0 or i==n:
                q=P[1] if i==0 else P[n-1]; L=np.linalg.norm(q-P[i]); u=(q-P[i])/L; c=min(1.5,L*.36)
                ex=[(P[i]-u*E['punta']*.42,.03),(P[i]+u*c*.7,E['ab'])] if E['punta'] else [(P[i]-u*.12,E['ab']),(P[i]+u*c,1.0)]
                if E['punta']: ex[1]=(ex[1][0],1.3)
                ex=ex if i==0 else ex[::-1]
                Q+= [a for a,_ in ex]; W+=[b for _,b in ex]
            else: Q.append(P[i]);W.append(1.0)
    N=len(Q); nor=[]
    for i in range(N-1):
        u=Q[i+1]-Q[i]; u=u/np.linalg.norm(u); nor.append(np.array([u[1],-u[0]]))
    gros=lambda v: E['w']*abs(v[0])+E['h']*abs(v[1])   # asta vertical mas gruesa que la horizontal
    lado={1:[],-1:[]}
    for i in range(N):
        a=nor[i-1] if i>0 else (nor[-1] if z else nor[0]); b=nor[i] if i<N-1 else (nor[0] if z else nor[-1])
        m=a+b; m=m/max(1e-6,np.linalg.norm(m)); k=1/max(.62,float(m@b)); g=(gros(a)+gros(b))/2*W[i]*k
        for s_ in (1,-1): lado[s_].append(Q[i]+m*g*s_)
    T=lambda q:((q[0]+(10-q[1])*E['incl'])*e+ox,q[1]*e+oy)
    for i in range(N-1):
        for s_ in (1,-1):
            v=float((nor[i]*s_)@LUZ); t=int(150+92*v) if E is not EST['C'] else int(205+34*v)
            if E is EST['B'] : t=int(np.clip(158+100*v+(14 if i%2 else -8),40,255))
            d.polygon([T(Q[i]),T(Q[i+1]),T(lado[s_][i+1]),T(lado[s_][i])],fill=(t,255))
def ancho(c): return max(float(q.split(',')[0]) for s in G[c] for q in s.split() if q!='z')
def signo(c,E,alto=ALTO):
    e=alto*SS/10; m=2.2; w=int((ancho(c)+2*m+10*E['incl'])*e); h=int((10+3.6+2*m)*e)
    im=Image.new('LA',(w,h),(0,0)); d=ImageDraw.Draw(im)
    for s in G[c]: trazo(d,s,e,E,m*e,(m+3.4)*e)
    return im.resize((w//SS,h//SS),Image.LANCZOS)
_c={}
def texto(t,k,alto):
    """capa de relleno en gris + alfa, con las letras ya juntas"""
    E=EST[k]; x=0; ps=[]
    for c in t:
        if c==' ': x+=alto*.42; continue
        g=_c.get((k,c)) or _c.setdefault((k,c),signo(c,E)); r=alto/ALTO; ps.append((g,x,r)); x+=(ancho(c)+2.75)*alto/10
    W=int(x+alto*.9); im=Image.new('LA',(W,int(alto*1.8)),(0,0))
    for g,px,r in ps:
        q=g.resize((max(1,int(g.width*r)),max(1,int(g.height*r))),Image.LANCZOS); im.alpha_composite(q,(int(px),0)) if im.mode=='RGBA' else im.paste(q,(int(px),0),q.getchannel('A'))
    return im
def rampa(hue,sat,luz=1.0):
    """gris -> color: sombra con el tono girado hacia frio, brillo casi blanco"""
    L=np.zeros((256,3))
    for i in range(256):
        v=i/255; h=(hue+(.5-v)*(-.035))%1; s=sat*(1-max(0,v-.62)/.38*.82); L[i]=np.array(colorsys.hsv_to_rgb(h,s,min(1,(.24+v*.92)*luz)))*255
    return L
def pinta(t,k,alto,hue,sat,halo=None,luz=1.0):
    g=texto(t,k,alto); a=np.asarray(g); L=rampa(hue,sat,luz); rgb=L[a[...,0]]
    yy=np.linspace(1.1,.86,a.shape[0])[:,None,None]; rgb=np.clip(rgb*yy,0,255)
    cara=Image.fromarray(np.dstack([rgb,a[...,1]]).astype('uint8'),'RGBA')
    m=int(alto*.42); W,H=g.width+2*m,g.height+2*m; A=Image.new('L',(W,H)); A.paste(g.getchannel('A'),(m,m))
    def gordo(px): return A.filter(ImageFilter.GaussianBlur(px*.8)).point(lambda v:min(255,int(max(0,v-14)*5)))
    o=Image.new('RGBA',(W,H),(0,0,0,0))
    if halo: 
        c=tuple(int(q*255) for q in colorsys.hsv_to_rgb(hue,min(1,sat+.15),1)); b=A.filter(ImageFilter.GaussianBlur(alto*.16)).point(lambda v:int(min(255,v*halo))); o.paste(c+(255,),(0,0),b)
    r=max(1.6,alto*.07); cl=gordo(r*1.55); osc=gordo(r)          # borde claro fino por fuera y oscuro grueso por dentro
    o.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),v) for v in (232,214,176)]+[cl.point(lambda v:int(v*.42))]))
    o.alpha_composite(Image.merge('RGBA',[Image.new('L',(W,H),v) for v in (14,11,20)]+[osc])); o.alpha_composite(cara,(m,m)); return o
# temperatura: de frio y pequeño a caliente y grande; (tope, alto, tono, saturacion, halo)
NIV=[(99,30,.57,.16,None),(499,36,.12,.22,None),(1999,44,.125,.68,None),(5999,54,.075,.88,.5),(9998,66,.02,.92,.8),(9999,78,.97,.88,1.1),(99999,92,.79,.62,1.4)]
def dano(n,k):
    q=next(v for v in NIV if n<=v[0]); return pinta(str(n),k,q[1],q[2],q[3],q[4])
def pega(b,i,cx,cy): b.alpha_composite(i,(max(0,int(cx-i.width/2)),max(0,int(cy-i.height/2))))
def fondo(f,caja,w,h): return Image.open(f).convert('RGB').crop(caja).resize((w,h),Image.LANCZOS).convert('RGBA')
def lamina(k):
    W=1500; o=Image.new('RGBA',(W,1500),(27,25,34,255)); pega(o,pinta(EST[k]['nombre'],k,40,.12,.35),W/2,50)
    for i,l in enumerate(['0123456789+-×%','ABCDEFGHIJKLM','NÑOPQRSTUVWXYZ','ÁÉÍÓÚÜ¡!¿?.,:']): pega(o,pinta(l,k,58,.12,.28),W/2,155+i*112)
    fs=[Image.new('RGBA',(W//4,300),c) for c in ((238,234,222,255),(16,15,22,255),(176,52,40,255),(52,138,190,255))]
    for i,f in enumerate(fs):
        for n,y in ((86,42),(1480,112),(9999,218)): pega(f,dano(n,k),f.width/2,y)
        o.paste(f,(i*W//4,580))
    j=[('.pruebas/vista_0.jpg',),('.pruebas/vista_1.jpg',),('.pruebas/vista_2.jpg',)]
    for i,(f,) in enumerate(j):
        im=Image.open(f); w,h=im.size; b=fondo(f,(int(w*.2),int(h*.12),int(w*.75),int(h*.86)),500,380)
        if i==0: [pega(b,dano(n,k),x,y) for n,x,y in ((24,90,70),(310,220,120),(1560,370,75))]; pega(b,pinta('¡PARRY!',k,46,.5,.55,.6),250,265)
        if i==1: [pega(b,dano(n,k),x,y) for n,x,y in ((4820,150,80),(8640,340,170))]; pega(b,pinta('¡ROTURA!',k,60,.09,.85,.9),250,290)
        if i==2: pega(b,dano(99999,k),250,100); pega(b,pinta('DERROTADO',k,52,.0,.0,.3),250,280)
        o.paste(b,(i*500,900))
    x=60
    for n in (24,310,1560,4820,8640,9999,99999):
        i=dano(n,k); 
        i=i.resize((int(i.width*.8),int(i.height*.8)),Image.LANCZOS); o.alpha_composite(i,(int(x),1395-i.height//2)); x+=i.width*.84
    return o.convert('RGB')
if __name__=='__main__':
    L=[lamina(k) for k in 'ABC']
    for k,l in zip('ABC',L): l.save(f'.pruebas/letras/{k}.jpg',quality=92)
