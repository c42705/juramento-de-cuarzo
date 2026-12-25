"""Ilustracion + profundidad -> capas para la camara 3D: fondo sin Sela, Sela recortada y sus mapas de profundidad."""
import sys,numpy as np; from PIL import Image,ImageFilter
P,D=sys.argv[1:]; O=P+'/cine/capas/'; W,H=1344,756
SEL=dict(shatter_1=(.245,.43,.385,.835),shatter_2=(.05,.32,.60,1.),shatter_3=(.03,.21,.375,.855),seal_2=(.118,.34,.375,.835),ash_2=(.225,.56,.385,.925),ash_3=(.505,.55,.625,.875))
def _bb(a,r):
    p=np.pad(a.astype(float),r,mode='edge'); k=2*r+1
    for ax in(0,1): c=np.cumsum(np.insert(p,0,0,ax),ax); p=(np.take(c,range(k,c.shape[ax]),ax)-np.take(c,range(0,c.shape[ax]-k),ax))/k
    return p
def caja(a,r): return np.asarray(_bb(a,r)) if a.ndim==2 else np.dstack([caja(a[...,i],r) for i in range(a.shape[2])])
def rellena(c,m): # piramide: de lo grueso a lo fino, mas grano del entorno
    o=c.copy(); w=1-m; niv=[]
    a,b=c*w[...,None],w
    while min(b.shape)>6: niv.append((a,b)); h,l=b.shape[0]//2*2,b.shape[1]//2*2; q=lambda z:(z[0:h:2,0:l:2]+z[1:h:2,0:l:2]+z[0:h:2,1:l:2]+z[1:h:2,1:l:2])/4; a,b=q(a),q(b)
    r=a/np.maximum(b,1e-4)[...,None]
    for a,b in niv[::-1]:
        h,l=b.shape; r=np.dstack([np.asarray(Image.fromarray(r[...,i].astype(np.float32),'F').resize((l,h),Image.BICUBIC)) for i in range(r.shape[2])]); k=np.clip(b*4,0,1)[...,None]; r=r*(1-k)+a/np.maximum(b,1e-4)[...,None]*k
    return o*w[...,None]+r*m[...,None]
def comp(m): # componente mayor, por relajacion en baja
    from collections import deque
    s=m[::3,::3]; L=np.zeros(s.shape,int); n=0; best=(0,0)
    for y,x in zip(*np.where(s)):
        if L[y,x]: continue
        n+=1; q=deque([(y,x)]); L[y,x]=n; c=0
        while q:
            a,b=q.popleft(); c+=1
            for i,j in((a+1,b),(a-1,b),(a,b+1),(a,b-1)):
                if 0<=i<s.shape[0] and 0<=j<s.shape[1] and s[i,j] and not L[i,j]: L[i,j]=n; q.append((i,j))
        best=max(best,(c,n))
    z=(L==best[1]); z=np.repeat(np.repeat(z,3,0),3,1)[:H,:W]; return m&np.asarray(Image.fromarray((z*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(5)))[:H,:W].astype(bool)
prev=[]
for e in('shatter','seal','ash'):
    for n in'123':
        k=f'{e}_{n}'; im=Image.open(f'{P}/assets/ui/ending_{e}{"" if n=="1" else "_"+n}.png').convert('RGB'); d=Image.fromarray(np.load(f'{D}/{k}.npy').astype(np.float32),'F')
        if k=='ash_2': im=im.crop((32,30,1312,738)).resize((W,H),Image.LANCZOS); d=d.resize((W,H),Image.BICUBIC).crop((32,30,1312,738)).resize((W,H),Image.BICUBIC)
        c=np.asarray(im).astype(np.float32); d=np.clip(np.asarray(d.resize((W,H),Image.BICUBIC)),0,1); m=np.zeros((H,W),bool)
        if k in SEL:
            x0,y0,x1,y1=[int(v*s) for v,s in zip(SEL[k],(W,H,W,H))]
            if k=='shatter_2': m[y0:y1,x0:x1]=d[y0:y1,x0:x1]>.545; yy,xx=np.mgrid[0:H,0:W]; m&=~((yy>H*.80)&(xx>W*.505))
            elif k=='shatter_3': m[y0:y1,x0:x1]=d[y0:y1,x0:x1]>.55; yy,xx=np.mgrid[0:H,0:W]; m&=~((yy>H*.77)&((xx<W*.205)|(xx>W*.30)))&~((yy>H*.835)&(xx<W*.225))
            else:
                for y in range(y0,y1): a,b=np.median(d[y,x0-6:x0+4]),np.median(d[y,x1-4:x1+6]); m[y,x0:x1]=d[y,x0:x1]>np.linspace(a,b,x1-x0)+(.05 if k!='ash_3' else .04)
                yy,xx=np.mgrid[0:H,0:W]
                if k=='seal_2': m&=~((xx<W*.185)&(yy<H*.55)&~((yy<H*.47)&(yy>H*.40)&(xx>W*.19)))&~((yy>H*.70)&(xx<W*.235))
                if k=='shatter_1': m&=~((xx<W*.30)&(yy<H*.53))&~((xx>W*.36)&(yy<H*.52))
            m=comp(m); f=np.clip(caja(m.astype(float),1)*1.5-.35,0,1); g=np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(15))).astype(float)/255; 
            if k=='shatter_2': G=np.asarray(Image.fromarray((m*255).astype(np.uint8)).filter(ImageFilter.MaxFilter(75))).astype(float)/255; G[:,int(W*.49):]=0; g=np.maximum(g,G) # mechones y contornos sueltos
            g=np.clip(caja(g,2),0,1)
            bg=rellena(c,g); rng=np.random.default_rng(1); bg+=(rng.normal(0,7,(H,W))[...,None]*g[...,None]); bd=rellena(d[...,None],np.clip(g,0,1))[...,0]
            # color de Sela extendido un poco hacia fuera, para que el borde no arrastre fondo
            fc=rellena(c,1-(caja(m.astype(float),1)>.98).astype(float)); fd=rellena(d[...,None],1-m.astype(float))[...,0]
            Image.fromarray(np.dstack([np.clip(np.where(f[...,None]>.98,c,fc),0,255),f*255]).astype(np.uint8)).save(O+k+'_sela.png'); Image.fromarray((np.clip(fd,0,1)*255).astype(np.uint8)).save(O+k+'_sela_z.png')
        else: bg,bd=c,d
        Image.fromarray(np.clip(bg,0,255).astype(np.uint8)).save(O+k+'.jpg',quality=93); Image.fromarray((np.clip(bd,0,1)*255).astype(np.uint8)).save(O+k+'_z.png')
        if k in SEL: v=np.dstack([c*(.25+.75*f[...,None])])*1.; prev+=[v,bg]
Z=Image.new('RGB',(4*480,3*270))
for i,v in enumerate(prev): Z.paste(Image.fromarray(np.clip(v,0,255).astype(np.uint8)).resize((480,270)),(i%4*480,i//4*270))
Z.save(D+'/capas.png')
