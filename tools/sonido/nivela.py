"""Iguala lo que se oye en la partida: mide cada archivo y escribe en src/data/nivelesSonido.ts cuanto subir o bajar cada banco y cada tema.
Uso: python3 tools/sonido/nivela.py   (tras aplica.mjs, o al cambiar los objetivos). Necesita ffmpeg y numpy. Los dB son los que salen con los ajustes de fabrica."""
import re,json,subprocess,glob,os,numpy as np
from concurrent.futures import ThreadPoolExecutor
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'../..')+'/'; A=R+'assets/audio/'
EF,VO,MU=.8*.85,.9,.75*.56
MUSICA,AMBIENTE=-18,-27
# patron de banco -> (dB en la partida, volumen con el que lo pide el juego)
OBJ=[(r'espada_mazazo',-14,.8),(r'espada_(silbido|barrido)_\d',-15,.8),(r'espada_flor',-16,.7),(r'tajo_\w+',-16,.6),(r'impacto',-14.5,.82),(r'critico',-13,.82),(r'bloqueo',-14,.88),(r'desvio',-14,.95),
(r'(sabueso|errante|acolito_farol|acolito_runas|minero|guardian_(lanza|embate)|lenador|garza)\w*',-14,.5),(r'rival_(dolor|muerte)',-14.5,.82),(r'aviso_ataque',-15,.82),
(r'(gblanca|mastin|confesor|viejo|perforador|juez)_paso',-20,.82),(r'(gblanca|mastin|confesor|viejo|perforador|juez)_\w+',-14,.82),(r'jefe_(tajo|pisoton|nova|ceniza)',-14,.96)]
def mide(f):
    x=np.frombuffer(subprocess.run(['ffmpeg','-v','error','-t','90','-i',f,'-ac','1','-ar','22050','-f','f32le','-'],capture_output=True).stdout,'<f4')
    n=1102; k=max(1,len(x)//n); e=np.sqrt((x[:k*n].reshape(k,-1)**2).mean(1)) if len(x)>=n else np.array([np.sqrt((x**2).mean())])
    return 20*np.log10(np.sort(e)[-max(1,k//10):].mean()+1e-9)
B={}
for l in open(R+'src/data/bancosSonido.ts',encoding='utf-8'):
    m=re.match(r'\s+(\w+): (\{.*\}),?\s*$',l)
    if m: B[m[1]]=json.loads(m[2])
quiere={}
for k,b in B.items():
    if k.startswith('amb_'): quiere[k]=(AMBIENTE,1)
    else:
        for p,db,v in OBJ:
            if re.fullmatch(p,k): quiere[k]=(db,v); break
temas=sorted(glob.glob(A+'bgm_*.mp3')); fs=sorted({A+a for k in quiere for a in B[k]['archivos']})+temas
with ThreadPoolExecutor(6) as p: M=dict(zip(fs,p.map(mide,fs)))
f=lambda db: round(float(np.clip(10**(db/20),.15,4)),2)
N={k:f(db-np.mean([M[A+a] for a in B[k]['archivos']])-20*np.log10(v*EF*max(B[k]['volumen'],1e-3))) for k,(db,v) in quiere.items()}
T={os.path.basename(t):min(2.2,f(MUSICA-M[t]-20*np.log10(MU))) for t in temas}
open(R+'src/data/nivelesSonido.ts','w',encoding='utf-8').write('// Generado por tools/sonido/nivela.py. No editar a mano: los objetivos estan alli.\nexport const NIVEL: Record<string, number> = '+json.dumps(N,indent=1)+';\nexport const NIVEL_TEMA: Record<string, number> = '+json.dumps(T,indent=1)+';\n')
print(len(N),'bancos y',len(T),'temas; al limite:',[k for k,v in {**N,**T}.items() if v in(4,.15,2.2)])
