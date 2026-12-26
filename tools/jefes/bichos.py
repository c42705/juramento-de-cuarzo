"""Despieza a los enemigos comunes desde su dibujo original (256x256): python3 tools/jefes/bichos.py
Coordenadas en pixeles del dibujo. huesos: (padre,x,y). piezas de atras a delante: (hueso, blanda, poligono[, opciones]).
Salida: assets/jefes/bichos.webp (un atlas para todos; los rivales de los biomas se definen en rivales.py), src/data/bichosVistas.ts y .pruebas/bichos/piezas_*.png"""
import json,sys
import numpy as np
from multiprocessing import Pool
from PIL import Image
import hoja,rivales
from hoja import despieza,rellena,crece
hoja.Z=Z=2
V={}
V['sabueso']=dict(mira=-1,suelo=207,alto=138,raiz=(142,122),huesos=dict(lomo=('raiz',142,120),pecho=('raiz',138,120),cabeza=('pecho',82,126),boca=('cabeza',61,143),
  brazoB=('pecho',88,150),manoB=('brazoB',80,170),brazoA=('pecho',108,130),manoA=('brazoA',122,158),
  musloB=('lomo',152,136),piernaB=('musloB',156,166),musloA=('lomo',172,122),piernaA=('musloA',182,158),cola=('lomo',182,116)),
 pies=['manoB:44,199','manoA:104,207','piernaB:140,191','piernaA:194,199'],
 piezas=[('cola',1,'176,108 186,112 192,120 192,126 200,132 210,130 214,136 219,129 223,134 230,122 234,124 234,142 226,154 219,159 208,161 198,156 189,150 186,140 183,128 178,120'),
  ('piernaB',0,'147,162 164,162 164,174 157,182 153,193 131,193 131,186 139,181 149,178 151,172'),('musloB',0,'134,136 164,134 162,150 158,158 163,166 160,173 150,172 147,164 136,156 134,146'),
  ('manoB',0,'70,170 74,164 94,162 88,172 80,178 73,190 64,201 38,201 38,193 47,186 56,187 60,178'),('brazoB',0,'76,144 100,148 98,162 90,170 80,174 72,172 76,164 79,157'),
  ('lomo',0,'132,98 142,98 150,101 160,96 174,94 180,106 185,112 188,130 186,146 176,152 164,152 158,140 148,132 141,142 134,150 126,146 126,104'),
  ('pecho',0,'62,108 66,94 76,86 84,76 93,75 96,84 103,74 114,67 118,82 130,79 138,90 141,102 146,106 146,136 140,146 128,154 122,160 106,163 88,160 76,152 64,150'),
  ('boca',0,'41,150 45,152 49,150 52,145 57,140 63,140 65,146 60,152 57,158 53,163 44,160 41,154'),
  ('cabeza',0,'32,140 38,130 38,118 43,112 44,100 48,100 55,109 64,106 75,97 79,102 79,118 84,132 81,143 72,146 63,147 60,144 57,140 52,145 49,150 38,150 36,146'),
  ('piernaA',0,'168,156 186,150 193,158 200,163 201,180 202,188 205,192 205,201 184,201 184,193 190,188 191,178 186,169 176,164'),
  ('musloA',0,'160,112 172,108 181,114 188,130 188,146 187,154 192,160 184,166 170,162 162,148 159,136'),
  ('manoA',0,'111,156 134,152 134,163 126,172 122,184 120,194 118,204 113,211 92,211 92,202 98,195 103,194 108,184 110,172'),
  ('brazoA',0,'98,120 114,118 121,134 125,146 132,151 135,156 128,166 113,166 111,156 104,150 98,142')])
V['errante']=dict(mira=1,suelo=236,alto=204,raiz=(118,146),huesos=dict(torso=('raiz',116,140),cabeza=('torso',152,92),bufanda=('torso',146,84),capa=('torso',104,88),falda=('raiz',120,144),bolsa=('raiz',92,140),
  brazoA=('torso',119,96),manoA=('brazoA',108,132),arma=('manoA',126,178),brazoB=('torso',156,112),manoB=('brazoB',160,132),
  musloB=('raiz',102,158),piernaB=('musloB',88,190),musloA=('raiz',132,150),piernaA=('musloA',156,180)),
 pies=['piernaB:69,239','piernaA:160,231'],agarre=(184,157),punta=(228,188),
 piezas=[('capa',1,'106,78 106,100 98,112 92,126 80,130 74,142 76,152 92,156 102,152 100,164 86,172 82,186 66,198 56,198 50,211 43,207 43,186 34,180 42,164 58,156 54,148 36,166 35,138 40,122 58,116 76,106 88,92'),
  ('piernaB',0,'71,190 78,184 102,184 98,200 90,207 84,216 81,222 82,242 57,242 57,228 62,216 62,203 71,199'),('musloB',0,'78,156 110,154 114,176 106,192 98,198 80,196 74,190 80,178'),
  ('piernaA',0,'142,174 170,172 170,194 163,198 166,210 163,217 178,223 180,234 158,234 140,229 141,203 147,198 142,190'),('musloA',0,'116,138 140,136 154,149 165,164 170,176 168,190 144,190 145,178 134,172 120,168'),
  ('falda',1,'94,140 142,134 148,150 138,170 128,172 124,192 126,204 119,206 104,212 106,196 112,188 108,170 96,166'),
  ('torso',0,'70,78 82,54 96,50 99,31 113,35 123,46 136,40 142,52 149,54 150,70 142,92 150,104 152,122 146,136 142,146 128,150 110,146 94,142 86,130 92,112 98,98 88,106 74,106'),
  ('bolsa',0,'72,128 80,124 88,130 90,138 100,142 97,153 80,155 73,149'),
  ('bufanda',1,'134,66 152,64 156,92 164,106 176,108 174,130 163,122 155,134 148,138 146,120 138,104 130,90'),
  ('cabeza',0,'147,54 160,50 172,51 182,58 190,74 190,92 184,112 172,114 160,108 151,96 146,84 144,66'),
  ('brazoB',0,'148,114 166,112 170,126 172,136 160,144 150,134'),
  ('arma',0,'99,187 118,180 134,173 174,155.5 196,146 211,139 214,134 208,125 202,115 195,107 198,102 209,106 223,123 228,131 235,133 235,146 231,149 234,165 233,178 227,192 223,170 219,153 210,154 216,160 208,174 200,172 201,157 190,158 174,164 134,181.5 118,188.5 104,197'),
  ('manoB',0,'152,128 170,124 183,145 191,147 196,162 188,171 176,168 173,158 164,152 157,146'),
  ('manoA',0,'89,134 102,126 119,128 121,140 122,150 128,163 136,169 140,186 128,193 115,190 113,171 106,167 100,158 95,154 97,146',dict(piel=1)),
  ('brazoA',0,'104,82 124,82 128,92 132,108 124,118 120,132 106,138 99,130 99,114 106,108 102,98',dict(piel=1))])
V['acolito']=dict(mira=1,suelo=233,alto=190,raiz=(120,140),huesos=dict(torso=('raiz',119,136),cabeza=('torso',130,92),homB=('torso',98,96),brazoB=('torso',90,104),manoB=('brazoB',79,121),
  brazoA=('torso',151,100),manoA=('brazoA',157,124),arma=('manoA',174,134),cadena=('arma',198,109),farol=('cadena',199,149),
  faldaB=('raiz',102,142),faldaC=('raiz',126,140),faldaA=('raiz',142,142),musloB=('raiz',106,146),piernaB=('musloB',90,188),musloA=('raiz',138,146),piernaA=('musloA',150,188)),
 pies=['piernaB:80,236','piernaA:156,229'],punta=(199,176),
 piezas=[('piernaB',0,'70,206 92,204 92,224 91,240 69,240 70,222'),('piernaA',0,'140,206 160,206 163,217 174,223 174,232 160,232 140,227'),
  ('faldaB',1,'98,132 114,134 114,212 105,222 88,214 66,214 58,204 72,190 78,178 74,174 84,160 88,146'),
  ('faldaA',1,'136,132 144,134 152,148 160,164 166,184 169,208 160,212 138,216 136,180'),
  ('faldaC',1,'108,136 140,136 142,170 140,204 130,212 118,222 114,202'),
  ('torso',0,'112,84 150,82 148,104 144,116 142,130 142,144 134,146 134,174 128,172 130,146 116,143 104,150 84,152 86,144 96,138 94,126 96,114 98,98'),
  ('brazoA',0,'142,80 152,74 160,84 162,100 160,112 166,120 156,132 144,130 142,110'),
  ('arma',0,'151,146 160,138 172,127.5 186,113 194,103 204,103 204,113 197,114 190,119 184,128 172,139 162,149 153,153'),
  ('manoA',0,'150,116 166,115 178,123 184,132 178,143 166,142 152,136'),
  ('cadena',0,'195,109 204,109 205,152 193,152'),('farol',0,'180,151 218,151 218,208 180,208'),
  ('manoB',0,'64,118 80,114 88,124 88,136 82,141 87,147 85,157 81,156 82,164 64,158 64,148 67,138'),
  ('brazoB',0,'74,104 98,102 98,116 90,124 86,130 78,126 69,120 70,110'),
  ('homB',0,'78,92 88,76 99,66 110,68 116,82 119,92 118,105 108,101 109,120 102,116 94,108 74,108 76,98'),
  ('cabeza',0,'108,68 115,60 115,49 128,42 143,45 149,60 151,78 148,90 138,96 124,96 116,90 111,78')])
def _hsv(rgb):
    r,g,b=rgb[...,0]/255.,rgb[...,1]/255.,rgb[...,2]/255.; mx=np.maximum(np.maximum(r,g),b); mn=np.minimum(np.minimum(r,g),b); d=mx-mn
    s=np.where(mx>1e-6,d/np.maximum(mx,1e-6),0.); h=np.zeros_like(mx); ok=d>1e-6
    h=np.where(ok&(mx==r),(60.*((g-b)/np.where(ok,d,1.)))%360.,h)
    h=np.where(ok&(mx==g)&(mx!=r),(60.*((b-r)/np.where(ok,d,1.))+120.)%360.,h)
    h=np.where(ok&(mx==b)&(mx!=r)&(mx!=g),(60.*((r-g)/np.where(ok,d,1.))+240.)%360.,h)
    return h,s,mx
def _rgb(h,s,v):
    h=h%360.; c=v*s; x=c*(1.-np.abs((h/60.)%2.-1.)); m=v-c; z=np.zeros_like(h)
    r=np.select([h<60,h<120,h<180,h<240,h<300],[c,x,z,z,x],c)
    g=np.select([h<60,h<120,h<180,h<240,h<300],[x,c,c,x,z],z)
    b=np.select([h<60,h<120,h<180,h<240,h<300],[z,z,x,c,c],x)
    return np.stack([(r+m)*255.,(g+m)*255.,(b+m)*255.],-1)
def _paso(a,b,x): t=np.clip((x-a)/(b-a),0.,1.); return t*t*(3.-2.*t)
_AC_NEUTRO={'piernaA','piernaB','manoB','cabeza','cadena'}
_ER_NEUTRO={'arma','piernaA','piernaB','musloA','musloB','manoB','brazoB'}
def _acolito_var(im,hueso,tono,es,ev):
    """Rota solo la tunica carmesi y el brillo del farol; conserva piel, bronce, cuero y acero."""
    out=im.copy()
    if hueso in _AC_NEUTRO: return out
    rgb=im[...,:3].astype(np.float32); h,s,v=_hsv(rgb); hs=np.where(h>180.,h-360.,h)
    if hueso=='farol':
        w=np.maximum(_paso(-45,-25,hs)*(1.-_paso(10,18,hs))*_paso(.16,.28,s),_paso(.62,.78,v)*(1.-_paso(10,20,hs))*_paso(.08,.18,s))
    else:
        w=np.maximum(_paso(-45,-28,hs)*(1.-_paso(2,11,hs))*_paso(.16,.28,s),_paso(-20,-5,hs)*(1.-_paso(9,15,hs))*_paso(.38,.50,s))
    w*=_paso(.08,.14,v)*(im[...,3]>20)
    if w.max()<1e-3: return out
    nh=(tono+np.clip(hs*.45,-10.,10.))%360.; q=_rgb(nh,np.clip(s*es,0.,1.),np.clip(v*ev,0.,1.))
    out[...,:3]=rgb*(1.-w[...,None])+q*w[...,None]; return out
def _errante_ceniza(im,hueso):
    """Cristales cian a naranja-brasa y tunica fria ahumada; piel, madera, cuero y acero sin tocar."""
    out=im.copy()
    if hueso in _ER_NEUTRO: return out
    rgb=im[...,:3].astype(np.float32); h,s,v=_hsv(rgb); op=im[...,3]>20
    mc=_paso(140,160,h)*(1.-_paso(205,228,h))*np.maximum(_paso(.20,.34,s)*_paso(.18,.32,v),_paso(.08,.18,s)*_paso(.65,.80,v))*op
    mt=_paso(160,180,h)*(1.-_paso(250,275,h))*(1.-mc)*(1.-_paso(.35,.50,v))*op
    if mc.max()<1e-3 and mt.max()<1e-3: return out
    nh=7.+28.*np.clip((v-.24)/.74,0.,1.); ns=np.clip(s*(1.30-.30*_paso(.75,.98,v)),0.,.96)
    res=rgb*(1.-mt[...,None])+_rgb(h,s*.22,v*.86)*mt[...,None]
    out[...,:3]=res*(1.-mc[...,None])+_rgb(nh,ns,np.clip(v*1.02,0.,1.))*mc[...,None]; return out
def _sabueso_var(im,hueso,tormenta):
    """Cristales y ojos del sabueso: brasa incandescente (fuego) o azul electrico (tormenta); pelaje y boca intactos."""
    out=im.copy(); rgb=im[...,:3].astype(np.float32); h,s,v=_hsv(rgb)
    w=_paso(140,160,h)*(1.-_paso(208,232,h))*np.maximum(_paso(.14,.26,s)*_paso(.14,.26,v),_paso(.06,.14,s)*_paso(.62,.78,v))*(im[...,3]>20)
    if w.max()<1e-3: return out
    t=np.clip((v-.22)/.74,0.,1.)
    if tormenta: nh,ns,nv=224.-22.*t,np.clip(s*(1.42-.35*_paso(.80,.98,v)),0.,.95),np.clip(v*1.04,0.,1.)
    else: nh,ns,nv=8.+27.*t,np.clip(s*(1.38-.32*_paso(.76,.98,v)),0.,.96),np.clip(v*1.02,0.,1.)
    out[...,:3]=rgb*(1.-w[...,None])+_rgb(nh,ns,nv)*w[...,None]; return out
VARIANTES={
    'vigia_escarcha':('acolito',lambda im,h:_acolito_var(im,h,200.,1.15,1.08)),
    'acolito_inquisidor':('acolito',lambda im,h:_acolito_var(im,h,266.,1.18,1.02)),
    'errante_ceniza':('errante',_errante_ceniza),
    'sabueso_tormenta':('sabueso',lambda im,h:_sabueso_var(im,h,True)),
}
def x2(a):
    """Scale2x: agranda sin emborronar los bordes del pixel"""
    p=np.pad(a,((1,1),(1,1),(0,0)),'edge'); e=p[1:-1,1:-1]; b,d,f,h=p[:-2,1:-1],p[1:-1,:-2],p[1:-1,2:],p[2:,1:-1]; q=lambda u,v:(np.abs(u.astype(int)-v).max(-1)<10)[...,None]
    c=~q(b,h)&~q(d,f); o=np.zeros((a.shape[0]*2,a.shape[1]*2,4),a.dtype)
    o[::2,::2]=np.where(c&q(d,b),d,e); o[::2,1::2]=np.where(c&q(b,f),f,e); o[1::2,::2]=np.where(c&q(d,h),d,e); o[1::2,1::2]=np.where(c&q(h,f),f,e); return o
def main():
    todas=[]; D={}; todo={**V,**rivales.V}
    IM={k:(np.asarray(Image.open(f'arte/rivales/recorte/{k}.png').convert('RGBA')) if k in rivales.V else x2(np.asarray(Image.open(f'assets/sprites/enemy_{k}.png').convert('RGBA')))).astype(np.float32) for k in todo}
    for v in rivales.V.values(): v['reparte']=1
    with Pool(4) as pool: PZ=dict(zip(todo,pool.map(hoja._hilo,[(v,[IM[k]]) for k,v in todo.items()],chunksize=1)))
    # PRUEBA B (Encargo E): alas de garza retenidas y escaladas x1.08 en garza_vieja y flanco del torso parcheado con su ala plegada
    if 'garza' in PZ and 'garza_vieja' in PZ:
        gP,vP=PZ['garza'],PZ['garza_vieja']
        gA=[q for q in gP if q[0]=='alaA'][0]; gB=[q for q in gP if q[0]=='alaB'][0]
        vA=[q for q in vP if q[0]=='alaA'][0]; vT=[q for q in vP if q[0]=='torso'][0]
        def _pl(im): m=(im[...,3]>200)&((im[...,0]-im[...,1])<18)&(im[...,:3].max(2)>25); return im[m,:3].mean(0),im[m,:3].std(0)
        mg,sg=_pl(gA[6][0]); mv,sv=_pl(vA[6][0]); esc=1.08
        def _ret(im,base=False):
            o=im.copy(); L=o[...,:3].max(2); k=np.clip((L-26.)/28.,0.,1.)[...,None]
            o[...,:3]=np.clip(o[...,:3]*(1-k)+((o[...,:3]-mg)*(sv/np.maximum(sg,1.))*.90+mv*.94)*k,0,255)
            if base:
                h_,w_=o.shape[:2]; yy,xx=np.mgrid[:h_,:w_]; d=np.hypot((xx-(w_-26))/38.,(yy-(h_-24))/36.)
                o[...,:3]*=np.clip(1.-np.clip(1.-d,0.,1.)*.34,.66,1.)[...,None]
            I=Image.fromarray(o.clip(0,255).astype('uint8'),'RGBA')
            return np.asarray(I.resize((round(I.width*esc),round(I.height*esc)),Image.LANCZOS)).astype(np.float32)
        # el flanco oculto bajo el ala plegada se pinta con las plumas de esa ala, sin pisar los cristales rosa
        ox,oy=round((vA[2]-vT[2])*2),round((vA[3]-vT[3])*2); ta=vT[6][0]; aa=vA[6][0]
        for y in range(aa.shape[0]):
            ty=oy+y
            if 0<=ty<ta.shape[0]:
                for x in range(aa.shape[1]):
                    tx=ox+x
                    if 0<=tx<ta.shape[1] and aa[y,x,3]>80 and ta[ty,tx,3]>80 and (ta[ty,tx,0]-ta[ty,tx,1])<=18:
                        ta[ty,tx,:3]=aa[y,x,:3]*.86
        gh=todo['garza']['huesos']; vh=todo['garza_vieja']['huesos']; vh['alaB']=('torso',130,74)
        nA=_ret(gA[6][0],True); nB=_ret(gB[6][0],False)
        vA[2:7]=[118+(gA[2]-gh['alaA'][1])*esc,86+(gA[3]-gh['alaA'][2])*esc,gA[4]*esc,gA[5]*esc,[nA]]
        vP.insert(0,['alaB',1,130+(gB[2]-gh['alaB'][1])*esc,74+(gB[3]-gh['alaB'][2])*esc,gB[4]*esc,gB[5]*esc,[nB]])
        todo['garza_vieja']['piezas'].insert(0,('alaB',1,''))
    base_ims={}
    for k,v in todo.items():
        im=IM[k]; P=PZ[k]; lst=[]; base_ims[k]=[]
        for i,q in enumerate(v['piezas']):
            if len(q)>3 and 'piel' in q[3]:   # solo carne y cristal, sin la tela que hay detras
                a=P[i][6][0]; r,g,b_=a[...,0],a[...,1],a[...,2]; ok=(a[...,3]>40)&(((r>b_+14)&(r>84))|((g>r+18)&(g>70))); ok=crece(~crece(~crece(ok,3),2),0); a[...,3]*=ok
        for i,(h,b,x,y,w,al,ims) in enumerate(P):
            orig=ims[0]; base_ims[k].append(orig)
            pieza=_sabueso_var(orig,h,False) if k=='sabueso' else orig
            todas.append((f'{k}{i}',pieza)); lst.append([f'{k}{i}',h,b,round(float(x),1),round(float(y),1),round(float(w),1),round(float(al),1)])
        D[k]=dict(mira=v['mira'],suelo=v['suelo'],alto=v['alto'],huesos={'raiz':[None,*v['raiz']],**{a:list(b) for a,b in v['huesos'].items()}},pies=[[q.split(':')[0],*map(float,q.split(':')[1].split(','))] for q in v['pies']],piezas=lst,**{q:v[q] for q in ('agarre','punta','espejo') if q in v})
        cub=np.zeros(im.shape[:2],bool)
        for q in v['piezas']:
            if q[2]: cub|=hoja.poli(im.shape[:2],q[2])
        print(k,len(P),'piezas; pixeles sin cubrir',int(((im[...,3]>60)&~cub).sum()//4))
    # Variantes con entrada propia: solo empaquetan las piezas que cambian de color respecto a su base
    for vk,(bk,fn) in VARIANTES.items():
        v=todo[bk]; P=PZ[bk]; lst=[]; nuevas=0
        for i,(h,b,x,y,w,al,_) in enumerate(P):
            orig=base_ims[bk][i]; ref=dict(todas)[f'{bk}{i}']; var=fn(orig,h)
            m=(var[...,3]>8)|(ref[...,3]>8)
            if m.any() and np.abs(var[m,:3]-ref[m,:3]).max()>1.5:
                clave=f'{vk}{i}'; todas.append((clave,var)); nuevas+=1
            else: clave=f'{bk}{i}'
            lst.append([clave,h,b,round(float(x),1),round(float(y),1),round(float(w),1),round(float(al),1)])
        D[vk]=dict(mira=v['mira'],suelo=v['suelo'],alto=v['alto'],huesos={'raiz':[None,*v['raiz']],**{a:list(b) for a,b in v['huesos'].items()}},pies=[[q.split(':')[0],*map(float,q.split(':')[1].split(','))] for q in v['pies']],piezas=lst,**{q:v[q] for q in ('agarre','punta','espejo') if q in v})
        print(vk,f'{nuevas}/{len(P)} piezas nuevas (resto reutilizadas de {bk})')
    AW=2048; X=Y=2; alto=0; pos={}
    for k,im in sorted(todas,key=lambda q:-q[1].shape[0]):
        h,w=im.shape[:2]
        if X+w+2>AW: X=2; Y+=alto+3; alto=0
        pos[k]=(X,Y,w,h); X+=w+3; alto=max(alto,h)
    AH=(Y+alto+2+3)//4*4; at=np.zeros((AH,AW,4),np.float32)
    for k,im in todas: X,Y,w,h=pos[k]; m=im[...,3]>1; at[Y:Y+h,X:X+w]=im; at[Y:Y+h,X:X+w,:3]=rellena(im[...,:3],m,crece(m,3))[0]
    A=Image.fromarray(at.clip(0,255).astype('uint8'),'RGBA'); A.save('assets/jefes/bichos.webp',lossless=True,exact=True,method=5)
    for k,d in D.items():
        S=Image.new('RGB',(1500,560),(120,120,140))
        for p in d['piezas']: n=p.pop(0); p+=[*pos[n]]
        for h,b,x,y,w,al,X,Y,pw,ph in d['piezas']: I=A.crop((X,Y,X+pw,Y+ph)); S.paste(I,(round((x-30)*2),round((y-25)*2)),I)
        x0,y0,fila=440,8,0
        for h,b,x,y,w,al,X,Y,pw,ph in d['piezas']:
            I=A.crop((X,Y,X+pw,Y+ph))
            if x0+pw>1490: x0=440; y0+=fila+8; fila=0
            S.paste(I,(x0,y0),I); x0+=pw+10; fila=max(fila,ph)
        S.save(f'.pruebas/bichos/piezas_{k}.png')
    open('src/data/bichosVistas.ts','w').write('// Generado por tools/jefes/bichos.py: no editar a mano\n/** pieza: hueso, blanda, x, y, ancho, alto en el dibujo y rectangulo en el atlas */\nexport type PiezaBicho = [string, number, number, number, number, number, number, number, number, number];\nexport interface VistaBicho { mira: number; suelo: number; alto: number; huesos: Record<string, [string | null, number, number]>; pies: [string, number, number][]; piezas: PiezaBicho[]; agarre?: [number, number]; punta?: [number, number, string?]; /** pieza que se dibuja reflejada respecto a la recta de estos dos puntos */ espejo?: Record<string, [number, number, number, number]> }\nexport const ATLAS_BICHOS = [%d, %d];\nexport const BICHOS = %s as never as Record<string, VistaBicho>;\n'%(AW,AH,json.dumps(D)))
    print('atlas',AW,AH)
if __name__=='__main__': main()
