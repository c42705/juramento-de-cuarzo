"""Lamina de revision de poses: python3 tools/sela/poses.py .pruebas/poses.png reves,alza,... [arma] [ropa]"""
import sys; A_=sys.argv[1:]; from juego import *
if __name__=='__main__':
    ar,ro=(A_[2:]+['alba','abrigo'][len(A_[2:]):])[:2] if len(A_)>2 else ('alba','abrigo'); L=A_[1].split(','); J=[(ro,AN[n][0]+i) for n in L for i in range(AN[n][1])]
    with Pool(6) as po: X=po.map(cu,J); G=po.map(fi,[(ar,*x[2]) for x in X])
    c=max(AN[n][1] for n in L); Z=Image.new('RGB',(c*200,len(L)*176),(70,78,76)); k=0
    for y,n in enumerate(L):
        for x in range(AN[n][1]):
            im=Image.new('RGBA',(W,H)); [im.alpha_composite(Image.fromarray(l)) for l in(X[k][0],G[k],X[k][1])]; im=im.crop((36,0,236,176)); Z.paste(im,(x*200,y*176),im); k+=1
    Z.save(A_[0]); print(Z.size)
