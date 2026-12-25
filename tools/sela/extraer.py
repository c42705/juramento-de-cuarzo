import numpy as np; from PIL import Image,ImageDraw
from collections import deque
import os; B=os.path.dirname(os.path.abspath(__file__)); S=B+'/piezas/'; R=B+'/../../referencias/'
a=np.asarray(Image.open(R+'sela_hoja.png').convert('RGB')).astype(int)
# mediana del centro de cada pixel original
N=np.zeros((270,480,3),int)
for y in range(270):
    for x in range(480):
        cy,cx=(y+.5)*2.8-.5,(x+.5)*2.8-.5; b=a[max(0,round(cy-.6)):round(cy+.6)+1,max(0,round(cx-.6)):round(cx+.6)+1].reshape(-1,3); N[y,x]=np.median(b,0)
Image.fromarray(N.astype(np.uint8)).save(S+'native.png')
def cut(n,x0,y0,x1,y1):
    b=N[y0:y1,x0:x1]; h,w=b.shape[:2]; bg=np.median(np.concatenate([b[0],b[:,0],b[:,-1]]),0); print(n,bg)
    d=np.abs(b-bg).max(2); L=b.sum(2); bgL=bg.sum()
    free=(d<9)|((np.abs((b-bg)-(b-bg).mean(2,keepdims=True)).max(2)<5)&(L<bgL)&(L>bgL-42)&(np.arange(h)[:,None]>h*.86))
    vis=np.zeros((h,w),bool); q=deque([(y,x) for y in range(h) for x in range(w) if (y in(0,h-1) or x in(0,w-1)) and free[y,x]])
    for p in q: vis[p]=1
    while q:
        y,x=q.popleft()
        for v,u in((y+1,x),(y-1,x),(y,x+1),(y,x-1)):
            if 0<=v<h and 0<=u<w and not vis[v,u] and free[v,u]: vis[v,u]=1; q.append((v,u))
    o=np.dstack([b,np.where(vis,0,255)]).astype(np.uint8); Image.fromarray(o).save(S+f'n_{n}.png'); return o
P={n:cut(n,*b) for n,b in dict(frente=(44,70,99,180),tres=(113,70,173,180),lado=(188,70,238,180),espalda=(265,70,318,180),st1=(277,196,308,252),st2=(323,196,366,252),st3=(377,200,430,252),espada=(50,206,216,246)).items()}
