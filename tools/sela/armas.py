"""Anade hojas de armas nuevas sin rehacer las armaduras: python3 armas.py sable mandoble estoque. Los cuadros de las demas no cambian."""
import sys; NUEVAS=sys.argv[1:]; sys.argv=[sys.argv[0]]
from juego import *
import re
if __name__=='__main__':
    ref=list(ARMADURAS)[2]
    with Pool(4) as po:
        M=[x[2] for x in po.imap(cu,[(ref,j) for j in range(len(F))],chunksize=5)]; print('manos',len(M),flush=True)
        Y=po.map(fi,[(k,*m,F[j][0].startswith('caida')) for k in NUEVAS for j,m in enumerate(M)],chunksize=5)
    N=len(F); T=PRO+'src/data/selaAnim.ts'; s=open(T).read()
    L=json.loads(re.search(r'SELA_LARGO[^=]*= (.*?);\n',s).group(1)); R=json.loads(re.search(r'SELA_RECT[^=]*= (.*?);\n',s).group(1))
    P_=[round(float(z),2) for (m,a,*f) in M for z in(*(m-[104,168]),np.cos(np.radians(a))*(f or [1])[0],-np.sin(np.radians(a))*(f or [1])[0])]
    assert P_==json.loads(re.search(r'SELA_PUNTOS[^=]*= (.*?);\n',s).group(1)),'las manos no coinciden: hay que exportar todo con juego.py'
    for q_,k in enumerate(NUEVAS): L[ID[k]]=ARM[k][2]; R['arma_'+ID[k]]=atlas(Y[q_*N:q_*N+N],PRO+f'assets/sela/arma_{ID[k]}.png')
    s=re.sub(r'(SELA_LARGO[^=]*= ).*?;\n',lambda m:m.group(1)+json.dumps(L)+';\n',s); s=re.sub(r'(SELA_RECT[^=]*= ).*?;\n',lambda m:m.group(1)+json.dumps(R,separators=(',',':'))+';\n',s); open(T,'w').write(s); print('hecho')
