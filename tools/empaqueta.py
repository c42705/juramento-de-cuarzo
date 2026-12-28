"""Paquete para probar en otro equipo: python3 -I tools/empaqueta.py NOMBRE [--web]   -> .pruebas/entrega/NOMBRE.zip
Sin --web: antes node tools/build.mjs; lleva index.html, bundle, assets y estilos de la raiz.
Con --web: empaqueta directamente dist/web/ (generado por node tools/publica.mjs), ya optimizado y con huellas.
En ambos casos revisa que no se cuele ninguna ruta, correo o clave."""
import sys,os,re,zipfile,time
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..')
web='--web' in sys.argv[1:]
N=[a for a in sys.argv[1:] if a!='--web'][0]
D=R+'/.pruebas/entrega'; os.makedirs(D,exist_ok=True); Z=f'{D}/{N}.zip'; v=time.strftime('%m%d%H%M')
JUGAR='''#!/bin/sh
# Abre el juego en este equipo: sh jugar.sh   (Ctrl+C para cerrar)
cd "$(dirname "$0")" || exit 1
(sleep 1; xdg-open http://localhost:8123/ >/dev/null 2>&1) &
python3 -m http.server 8123 --bind 127.0.0.1
'''
MAL=(r'/home/\w+',r'/media/\w+',r'sk_[a-f0-9]{20,}',r'gh[opsu]_\w{20,}',r'AIza[\w-]{30,}',r'[\w.]+@(gmail|hotmail|outlook)\.')
if web:
    W=R+'/dist/web'
    if not os.path.isfile(W+'/index.html'):
        raise SystemExit('Falta dist/web/index.html: ejecuta antes node tools/publica.mjs')
    h=open(W+'/index.html',encoding='utf-8').read()
    fs=[os.path.relpath(os.path.join(d,f),W) for d,_,l in os.walk(W) for f in l if os.path.relpath(os.path.join(d,f),W)!='index.html']
    sello=h.count('?v=')
else:
    fs=['LICENSES.txt','dist/bundle.js']+[os.path.relpath(os.path.join(d,f),R) for b in ('assets','estilos') for d,_,l in os.walk(f'{R}/{b}') for f in l]
    # el sello evita que el navegador ensene la version anterior guardada
    h=re.sub(r'((?:src|href)="(?:dist|estilos)/[\w.]+)"',rf'\1?v={v}"',open(R+'/index.html',encoding='utf-8').read())
    sello=h.count('?v=')
with zipfile.ZipFile(Z,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    P='juramento-de-cuarzo/'; z.writestr(P+'index.html',h); i=zipfile.ZipInfo(P+'jugar.sh',time.localtime()[:6]); i.external_attr=0o755<<16; z.writestr(i,JUGAR)
    base=W if web else R
    for f in sorted(fs): z.write(f'{base}/{f}',P+f)
with zipfile.ZipFile(Z) as z:
    assert z.testzip() is None
    for n in z.namelist():
        if n.endswith(('.js','.html','.css','.json','.sh','.txt')):
            t=z.read(n).decode('utf8','ignore')
            for p in MAL:
                m=re.search(p,t); assert not m or 'OFL' in n,(n,m and m[0][:12])
    print(Z,len(z.namelist()),'archivos',os.path.getsize(Z)//10**6,'MB · sello',v if not web else f'huellas ({sello} ?v=)',sello)
