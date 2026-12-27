"""Paquete para probar en otro equipo: python3 -I tools/empaqueta.py NOMBRE   -> .pruebas/entrega/NOMBRE.zip  (antes: node tools/build.mjs)
Lleva solo lo que el juego usa y revisa que no se cuele ninguna ruta, correo ni clave."""
import sys,os,re,zipfile,time
R=os.path.join(os.path.dirname(os.path.abspath(__file__)),'..'); N=sys.argv[1]; D=R+'/.pruebas/entrega'; os.makedirs(D,exist_ok=True); Z=f'{D}/{N}.zip'; v=time.strftime('%m%d%H%M')
JUGAR='''#!/bin/sh
# Abre el juego en este equipo: sh jugar.sh   (Ctrl+C para cerrar)
cd "$(dirname "$0")" || exit 1
(sleep 1; xdg-open http://localhost:8123/ >/dev/null 2>&1) &
python3 -m http.server 8123 --bind 127.0.0.1
'''
MAL=(r'/home/\w+',r'/media/\w+',r'sk_[a-f0-9]{20,}',r'gh[opsu]_\w{20,}',r'AIza[\w-]{30,}',r'[\w.]+@(gmail|hotmail|outlook)\.')
fs=['LICENSES.txt','dist/bundle.js']+[os.path.relpath(os.path.join(d,f),R) for b in ('assets','estilos') for d,_,l in os.walk(f'{R}/{b}') for f in l]
# el sello evita que el navegador ensene la version anterior guardada
h=re.sub(r'((?:src|href)="(?:dist|estilos)/[\w.]+)"',rf'\1?v={v}"',open(R+'/index.html',encoding='utf-8').read())
with zipfile.ZipFile(Z,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
    P='juramento-de-cuarzo/'; z.writestr(P+'index.html',h); i=zipfile.ZipInfo(P+'jugar.sh',time.localtime()[:6]); i.external_attr=0o755<<16; z.writestr(i,JUGAR)
    for f in sorted(fs): z.write(f'{R}/{f}',P+f)
with zipfile.ZipFile(Z) as z:
    assert z.testzip() is None
    for n in z.namelist():
        if n.endswith(('.js','.html','.css','.json','.sh','.txt')):
            t=z.read(n).decode('utf8','ignore')
            for p in MAL:
                m=re.search(p,t); assert not m or 'OFL' in n,(n,m and m[0][:12])
    print(Z,len(z.namelist()),'archivos',os.path.getsize(Z)//10**6,'MB · sello',v,h.count('?v='))
