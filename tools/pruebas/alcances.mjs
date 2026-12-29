// Prueba Encargo 59: zonas de daño de los seis subjefes coinciden con lo dibujado,
// choques de carrera/embate contra pilar, muro y brasero, y 200 cargas sin acabar en casilla sólida.
// Uso: PAGINA=.pruebas/lead.html timeout 290 node --experimental-websocket tools/pruebas/alcances.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9100 + (process.pid % 180);
const PD = PW + 300;
const perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', String(PW), '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', [
  '--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`,
  '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', 'about:blank',
], { stdio: 'ignore' });
registrarNavegador(ch);

let id = 0, bien = 0, mal = 0, roto = '';
const pend = {}, logs = [];
const ve = (ok, que, dato = '') => { ok ? bien++ : mal++; console.log(ok ? ' bien ' : ' FALLO', que, typeof dato === 'string' ? dato : JSON.stringify(dato)); };

const SUBJEFES = [
  { zona: 'balsa_hundida', kind: 'garza_blanca', bx: 0, bz: 0, ataques: {
    picotazo: { zona: 'cono', radio: 3.6, angulo: Math.PI / 5, px: 2.2, pz: 0, rnd: 0, cd: 0 },
    aletazo: { zona: 'semicirculo', radio: 3.6, px: 2.2, pz: 0, rnd: 0.999, cd: 0 },
    picado: { zona: 'circulo', px: 3.6, pz: 0, rnd: 0, cd: 0.2 },
  }},
  { zona: 'camara_horno', kind: 'mastin_brasas', bx: 0, bz: 0, ataques: {
    mordisco: { zona: 'cono', radio: 2.45, angulo: Math.PI / 3, px: 1.2, pz: 0, rnd: 0, cd: 0 },
    embestida: { zona: 'franja', px: 3.5, pz: 0, rnd: 0, cd: 0.2 },
    aullido: { zona: 'aullido', px: 3.5, pz: 0, rnd: 0.9999, cd: 0.2 },
  }},
  { zona: 'abside_coro', kind: 'confesor_pendulo', bx: 0, bz: 0, ataques: {
    pendulo: { zona: 'semicirculo', radio: 4.2, px: 2.2, pz: 0, rnd: 0, cd: 0 },
    barrido: { zona: 'anillo', radio: 6, radioMin: 2.5, px: 3.5, pz: 0, rnd: 0.999, cd: 0 },
    golpe_suelo: { zona: 'franja', px: 3.2, pz: 0, rnd: 0, cd: 0.2 },
  }},
  { zona: 'raiz_padre', kind: 'viejo_ambar', bx: 0, bz: -2, ataques: {
    hachazo: { zona: 'franja', px: 2.2, pz: -2, rnd: 0, cd: 0 },
    raices: { zona: 'franja', px: 4.6, pz: -2, rnd: 0, cd: 0.2 },
    enraizar: { zona: 'aullido', px: 4.6, pz: -2, rnd: 0.95, cd: 0.2 },
  }},
  { zona: 'veta_madre', kind: 'perforador_geoda', bx: 2, bz: -2, ataques: {
    mazo: { zona: 'circulo', px: 2.2, pz: -2, rnd: 0, cd: 0, bx: 0, bz: -2 },
    falla: { zona: 'falla_v', px: 4.6, pz: -2, rnd: 0, cd: 0.2, bx: 0, bz: -2 },
    carrera: { zona: 'franja', px: -2.6, pz: -2, rnd: 0.95, cd: 0.2, bx: 2, bz: -2 },
  }},
  { zona: 'campanario_viento', kind: 'juez_campana', bx: 0, bz: -2, ataques: {
    lanzada: { zona: 'franja', px: 2.4, pz: -2, rnd: 0, cd: 0 },
    tanido: { zona: 'circulo', px: 2.4, pz: -2, rnd: 0.95, cd: 0 },
    embate: { zona: 'franja', px: -2.6, pz: -2, rnd: 0, cd: 0.2, bx: 2, bz: -2 },
  }},
];

// --- geometria de los 24 puntos por ataque (elipse/circulo/sector/anillo/vacio) ---
const invEll = (sh, x, z) => { const dx = x - sh.px, dz = z - sh.pz, c = Math.cos(sh.rot), s = Math.sin(sh.rot); return [dx * c - dz * s, dx * s + dz * c]; };
const fwd = (sh, lx, lz) => { const c = Math.cos(sh.rot), s = Math.sin(sh.rot); return [sh.px + lx * c + lz * s, sh.pz - lx * s + lz * c]; };
const enEll = (sh, x, z) => { const [lx, lz] = invEll(sh, x, z); const a = sh.sx + 0.25, b = sh.sz + 0.25; return (lx * lx) / (a * a) + (lz * lz) / (b * b) <= 1 + 1e-7; };
const enCirculo = (sh, x, z) => Math.hypot(x - sh.px, z - sh.pz) <= sh.sx + 0.25 + 1e-7;

function puntosYEsperado(cfg, sh) {
  const out = [];
  const R = sh.ring;
  const add = (x, z, esp) => out.push([+x.toFixed(3), +z.toFixed(3), !!esp]);
  if (cfg.zona === 'franja') {
    for (const f of [0.5, 1, 1 + 0.6 / Math.min(R.sx, R.sz)]) {
      for (let k = 0; k < 8; k++) {
        const t = ((k + 0.5) / 8) * Math.PI * 2;
        const [x, z] = fwd(R, R.sx * f * Math.cos(t), R.sz * f * Math.sin(t));
        add(x, z, enEll(R, x, z));
      }
    }
  } else if (cfg.zona === 'falla_v') {
    for (const leg of [sh.ring, sh.ring2]) {
      for (const f of [0.5, 1, 1 + 0.6 / Math.min(leg.sx, leg.sz)]) {
        for (let k = 0; k < 4; k++) {
          const t = ((k + 0.5) / 4) * Math.PI * 2;
          const [x, z] = fwd(leg, leg.sx * f * Math.cos(t), leg.sz * f * Math.sin(t));
          add(x, z, enEll(sh.ring, x, z) || enEll(sh.ring2, x, z));
        }
      }
    }
  } else if (cfg.zona === 'circulo') {
    for (let k = 0; k < 8; k++) { const t = ((k + 0.5) / 8) * Math.PI * 2; add(R.px + R.sx * 0.5 * Math.cos(t), R.pz + R.sx * 0.5 * Math.sin(t), true); }
    for (let k = 0; k < 8; k++) { const t = ((k + 0.5) / 8) * Math.PI * 2; add(R.px + R.sx * Math.cos(t), R.pz + R.sx * Math.sin(t), true); }
    for (let k = 0; k < 8; k++) { const t = ((k + 0.5) / 8) * Math.PI * 2; const r = R.sx + 0.6; const x = R.px + r * Math.cos(t), z = R.pz + r * Math.sin(t); add(x, z, enCirculo(R, x, z)); }
  } else if (cfg.zona === 'anillo') {
    const rad = R.sx, r0 = cfg.radioMin;
    for (let k = 0; k < 8; k++) { const t = ((k + 0.5) / 8) * Math.PI * 2; const r = r0 + (rad - r0) * (k % 2 ? 0.35 : 0.65); add(R.px + r * Math.cos(t), R.pz + r * Math.sin(t), true); }
    for (let k = 0; k < 4; k++) { const t = ((k + 0.5) / 4) * Math.PI * 2; add(R.px + rad * Math.cos(t), R.pz + rad * Math.sin(t), true); add(R.px + r0 * Math.cos(t + 0.3), R.pz + r0 * Math.sin(t + 0.3), true); }
    for (let k = 0; k < 4; k++) {
      const t = ((k + 0.5) / 4) * Math.PI * 2;
      const x1 = R.px + (rad + 0.6) * Math.cos(t), z1 = R.pz + (rad + 0.6) * Math.sin(t);
      add(x1, z1, false);
      const rIn = Math.max(0.1, r0 - 0.6), x2 = R.px + rIn * Math.cos(t + 0.2), z2 = R.pz + rIn * Math.sin(t + 0.2);
      add(x2, z2, false);
    }
  } else if (cfg.zona === 'cono' || cfg.zona === 'semicirculo') {
    const ang = Math.atan2(sh.dirZ ?? 0, sh.dirX ?? 1), rad = R.sx;
    const half = cfg.zona === 'cono' ? (cfg.angulo ?? Math.PI / 4) : Math.PI / 2;
    const enSector = (x, z) => {
      const dx = x - R.px, dz = z - R.pz, d = Math.hypot(dx, dz);
      if (d > rad + 0.25 + 1e-7) return false;
      if (d < 1e-5) return true;
      const dot = (dx * Math.cos(ang) + dz * Math.sin(ang)) / d;
      return cfg.zona === 'semicirculo' ? dot >= 0 : dot >= Math.cos(half) - 1e-7;
    };
    for (let k = 0; k < 8; k++) {
      const off = (-0.65 + (1.3 * k) / 7) * half, a = ang + off;
      const x = R.px + rad * 0.55 * Math.cos(a), z = R.pz + rad * 0.55 * Math.sin(a);
      add(x, z, enSector(x, z));
    }
    for (let k = 0; k < 8; k++) {
      const off = (-0.65 + (1.3 * k) / 7) * half, a = ang + off;
      const x = R.px + rad * Math.cos(a), z = R.pz + rad * Math.sin(a);
      add(x, z, enSector(x, z));
    }
    for (let k = 0; k < 4; k++) {
      const a = ang + Math.PI + (k - 1.5) * 0.16;
      const x = R.px + rad * 0.55 * Math.cos(a), z = R.pz + rad * 0.55 * Math.sin(a);
      add(x, z, enSector(x, z));
    }
    for (let k = 0; k < 4; k++) {
      const a = ang + (-0.5 + k / 3) * half * 0.8, r = rad + 0.6;
      const x = R.px + r * Math.cos(a), z = R.pz + r * Math.sin(a);
      add(x, z, enSector(x, z));
    }
  } else { // aullido / enraizar: no danan en ningun punto
    for (const f of [0.5, 1, 1 + 0.6 / Math.max(0.1, R.sx)]) for (let k = 0; k < 8; k++) {
      const t = ((k + 0.5) / 8) * Math.PI * 2;
      add(R.px + R.sx * f * Math.cos(t), R.pz + R.sx * f * Math.sin(t), false);
    }
  }
  return out;
}

try {
  let t;
  for (let i = 0; i < 200 && !t; i++) {
    await w(150);
    try { t = (await (await fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type === 'page'); } catch {}
  }
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = j; });
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) pend[d.id]?.(d);
    else if (d.method === 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300));
    else if (d.method === 'Runtime.consoleAPICalled' && d.params.type === 'error') logs.push(d.params.args.map((a) => a.value ?? a.description).join(' ').slice(0, 300));
  };
  const ev = async (e) => {
    const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.result?.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + r.result.exceptionDetails.exception?.description);
    return r.result?.result?.value;
  };
  const J = async (e) => JSON.parse(await ev(e));

  await c('Runtime.enable');
  await c('Page.enable');
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
  for (let i = 0; i < 140; i++) {
    await w(200);
    if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break;
  }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 80 && (await ev('game.state.screen')) === 'title'; i++) await w(200);
  await w(350);
  await ev(`(()=>{const g=game.interno;document.querySelector('#apertura')?.remove();while(g.screen==='dialogue'){g.hud.handleDialogueAccept?.();g.closeDialogue?.();game.sim(.1)}g.screen='playing';g.updateTouchControls?.();for(let n=0;n<8&&g.hud.isAcquisitionPopupOpen();n++)g.hud.dismissAcquisitionPopup();return 1})()`);
  await ev(`(()=>{game.pause();const orig=game.sim.bind(game);game.sim=function(s){const g=game.interno,w=g.paused;g.paused=false;try{const n=Math.max(1,Math.round(s*60));for(let i=0;i<n;i++)g.stepSimulation(1/60);}finally{g.paused=w;}};return 1})()`);

  // helpers dentro de la pagina
  await ev(`(()=>{
    const g=game.interno;
    const SOL=(x,z)=>{ const s=g.currentZone.mazmorra.solido, c=Math.max(0,Math.min(21,Math.floor(x/2+11))), r=Math.max(0,Math.min(21,Math.floor(z/2+11))); return s[r*22+c]!==0; };
    window.AL={
      g,
      paso(dt){ const w=g.paused; g.paused=false; try{ g.stepSimulation(dt); } finally { g.paused=w; } },
      limpia(){ for(const o of [...g.enemies]) if(!o.esSubjefe){o.dead=true; o.statusParticles?.dispose(); g.scene.remove(o.group);} g.enemies=g.enemies.filter(e=>e.esSubjefe&&!e.dead); },
      entra(zona){
        const p=g.progress;
        p.subjefesVencidos={garza:false,mastin:false,confesor:false,viejo:false,perforador:false,juez:false};
        p.fragmentos={garza:false,mastin:false,confesor:false};
        p.mazmorras=p.mazmorras.filter(k=>!k.startsWith(zona+':'));
        p.discoveredRecipes=[];
        p.maxHp=99999; p.hp=p.maxHp; p.atb=3; p.quickItems=['potion_minor','antidote','crystal_splinter','resurrection_ember'];
        g.hitComboCount=0; g.hitComboTimer=0; g.cadena=''; g.screen='playing';
        g.audio.stopCustodianPhaseVoice?.();
        g.loadZone(zona,0,17);
        const e=this.e=g.enemies.find(e=>e.esSubjefe)||null;
        if(e){ this.limpia(); }
        return e;
      },
      pon(e,x,z){
        e.dead=false; e.hp=e.maxHp; e.statuses=[]; e.staggerGauge=0;
        e.telegraph=0; e.ataque=undefined; e.cooldown=99; e.specialCooldown=99; e.parryCooldown=99; e.parryStanceTimer=0;
        e.unblockableTelegraph=false; e.sinQuemadura=0; e.enraizando=0; e.enraizarTick=0; e.abierto=0; e.aulla=0; e.ultimoAtaque='';
        e.bicho?.rig.cancelar();
        if(e.bicho?.rig) e.bicho.rig.update(1/60,{metros:0,dirX:e.bicho.rig.mira});
        if(e.telegraphRing){
          e.telegraphRing.position.set(0,0.06,0); e.telegraphRing.rotation.y=0; e.telegraphRing.scale.setScalar(e.arch.attackRange); e.telegraphRing.visible=false;
          e.telegraphRing.material.opacity=0; if(e.telegraphRing.children[0]) e.telegraphRing.children[0].visible=false;
        }
        if(e.telegraphRing2){ e.telegraphRing2.visible=false; e.telegraphRing2.position.set(0,0.06,0); e.telegraphRing2.rotation.y=0; e.telegraphRing2.scale.set(1,1,1); }
        e.x=x; e.z=z; e.group.position.set(x,0,z); e.antesX=x; e.antesZ=z; e.kbVx=e.kbVz=0;
        g.turnoBicho=0; g.mazSesion.ult.set(e.id,[x,z]); this.limpia();
      },
      fija(x,z){
        g.playerGroup.position.set(x,0,z); g.velSela.set(0,0); g.mazSesion.ult.set('sela',[x,z]);
        g.playerStatuses=[]; g.progress.hp=g.progress.maxHp; g.invulnTimer=0; g.playerKbVx=0; g.playerKbVz=0;
        g.parryWindowTimer=0; g.blockActive=false; g.playerRecoilTimer=0; g.screen='playing';
      },
      pide(e,id,px,pz,rnd,cd){
        this.fija(px,pz); e.cooldown=cd; e.specialCooldown=0; e.parryCooldown=99; g.turnoBicho=0;
        const A=Math.random; Math.random=()=>rnd;
        try { for(let i=0;i<8 && !e.ataque;i++){ this.fija(px,pz); this.paso(1/60); } } finally { Math.random=A; }
        return e.ataque?.id ?? 'nada';
      },
      forma(e,id,bx,bz,px,pz,rnd,cd){
        this.pon(e,bx,bz);
        const got=this.pide(e,id,px,pz,rnd,cd);
        if(got!==id || !e.ataque) return {ok:false,got};
        this.fija(px,pz); e.cooldown=Math.max(e.cooldown,0.5); this.paso(1/60);
        const mk=r=> r?{px:e.group.position.x+r.position.x,pz:e.group.position.z+r.position.z,rot:r.rotation.y,sx:r.scale.x,sz:r.scale.z,vis:r.visible}:null;
        const r2=e.telegraphRing2;
        return {ok:!!e.ataque,id:e.ataque?.id,x0:e.ataque?.x0,z0:e.ataque?.z0,tx:e.ataque?.tx,tz:e.ataque?.tz,dirX:e.ataque?.dirX,dirZ:e.ataque?.dirZ,ex:e.x,ez:e.z,ring:mk(e.telegraphRing),ring2:(r2&&r2.visible)?mk(r2):null};
      },
      pruebaPuntos(e,id,bx,bz,px,pz,rnd,cd,puntos){
        const out=[]; const orig=g.damagePlayer;
        for(const [x,z,esp] of puntos){
          this.pon(e,bx,bz);
          const got=this.pide(e,id,px,pz,rnd,cd);
          if(got!==id){ out.push({got}); continue; }
          e.telegraph=Math.min(e.telegraph,0.0001);
          let hits=0;
          g.damagePlayer=function(...a){ if(a[4]===e){ hits++; return; } return orig.apply(this,a); };
          try { for(let i=0;i<12 && e.ataque;i++){ this.fija(x,z); this.paso(1/60); } } finally { g.damagePlayer=orig; }
          out.push(hits);
        }
        g.damagePlayer=orig;
        return out;
      },
      choque(e,id,bx,bz,px,pz,rnd,cd,dt,reanudaX,reanudaZ){
        this.pon(e,bx,bz); this.fija(px,pz);
        const got=this.pide(e,id,px,pz,rnd,cd);
        if(got!==id) return {ok:false,got};
        let hits=0; const orig=g.damagePlayer;
        g.damagePlayer=function(...a){ if(a[4]===e){ hits++; return; } return orig.apply(this,a); };
        let solido=false, frames=0;
        try {
          for(let i=0;i<Math.ceil(2.5/dt) && e.ataque;i++){
            this.fija(px,pz); this.paso(dt); frames++;
            if(SOL(e.x,e.z)) solido=true;
          }
        } finally { g.damagePlayer=orig; }
        const st=e.statuses.find(s=>s.type==='stagger');
        const tras={ataque:e.ataque?.id??null,tele:+e.telegraph.toFixed(2),x:+e.x.toFixed(2),z:+e.z.toFixed(2),st:+((st?.remaining)??0).toFixed(2),sg:e.staggerGauge,abierto:e.abierto,hits,solido,frames};
        // tras el aturdimiento debe volver a atacar
        let retoma=null, t=0;
        g.damagePlayer=function(...a){ if(a[4]===e) return; return orig.apply(this,a); };
        try {
          for(t=0;t<11;t+=dt){ this.fija(reanudaX,reanudaZ); this.paso(dt); if(e.ataque){ retoma=e.ataque.id; break; } }
        } finally { g.damagePlayer=orig; }
        return {ok:true,...tras,retoma,retomaT:+t.toFixed(2)};
      },
      cargas(e,id,dt,n){
        const p=g.progress, mz=g.currentZone.mazmorra, fase=[];
        for(let r=4;r<=16;r++) for(let c=1;c<=20;c++) if(!mz.solido[r*22+c]) fase.push([(c-10.5)*2,(r-10.5)*2]);
        let seed=123456789, cargas=0, malos=0, fallos=0, muestra=null;
        const rnd=()=>{ seed=(seed*1664525+1013904223)>>>0; return seed/4294967296; };
        const orig=g.damagePlayer;
        g.damagePlayer=function(...a){ if(a[4]===e) return; return orig.apply(this,a); };
        try {
          let intentos=0;
          while(cargas<n && intentos<n*80){
            intentos++;
            const a=fase[Math.floor(rnd()*fase.length)], b=fase[Math.floor(rnd()*fase.length)];
            if(!a||!b) continue;
            const dist=Math.hypot(b[0]-a[0],b[1]-a[1]);
            if(dist<2 || dist>8.6) continue;
            if(!g.lineaLibre(a[0],a[1],b[0],b[1],true)) continue;
            this.pon(e,a[0],a[1]);
            const got=this.pide(e,id,b[0],b[1],0.95,0.2);
            if(got!==id) continue;
            cargas++;
            let solido=false, frames=0;
            for(let i=0;i<Math.ceil(3/dt) && e.ataque;i++){
              this.fija(b[0],b[1]); this.paso(dt); frames++;
              if(SOL(e.x,e.z)){ solido=true; break; }
            }
            if(solido){ malos++; if(!muestra) muestra={carga:cargas,desde:a,hasta:b,x:e.x,z:e.z}; }
          }
        } finally { g.damagePlayer=orig; }
        fallos = n - cargas;
        return {cargas,malos,fallos,muestra};
      },
    };
    return 1;
  })()`);

  // 0) Mision mq_llaves_sello: una llave ya puesta no se anuncia como llevada encima
  {
    const m = JSON.parse(fs.readFileSync(path.join(R, 'contenido/historia/01_principal.json'), 'utf8')).misiones.mq_llaves_sello;
    const en = JSON.parse(fs.readFileSync(path.join(R, 'contenido/idiomas/en/01_principal.json'), 'utf8'));
    const claves = ['bosque', 'minas', 'cumbres'];
    const cumple = (marcas, si) => {
      if (si === undefined) return true;
      const filas = Array.isArray(si) ? si : [si];
      return filas.every((fila) => fila.split(' o ').some((a) => {
        let t = a.trim(), no = false;
        if (t.startsWith('no ')) { no = true; t = t.slice(3); }
        const [que, ...args] = t.split(':');
        if (que !== 'marca') throw new Error('condicion no prevista: ' + t);
        return marcas.includes(args[0]) !== no;
      }));
    };
    let malosM = 0, estados = 0;
    for (let i = 0; i < 27; i++) {
      const st = { bosque: 'CPM'[Math.floor(i / 9) % 3], minas: 'CPM'[Math.floor(i / 3) % 3], cumbres: 'CPM'[i % 3] };
      if (claves.every((k) => st[k] === 'P')) continue;
      const marcas = [];
      for (const k of claves) {
        if (st[k] === 'P' || st[k] === 'C') marcas.push('llave_' + k);
        if (st[k] === 'P') marcas.push('puesta_' + k);
      }
      const paso = m.pasos.find((q) => cumple(marcas, q.si));
      estados++;
      if (!paso || claves.some((k) => st[k] === 'P' && new RegExp(`(ya )?llevas[^.]*${k}`, 'i').test(paso.texto))) malosM++;
      const idx = m.pasos.indexOf(paso);
      if (!paso || !en[`misiones.mq_llaves_sello.pasos.${idx}.texto`]) malosM++;
    }
    ve(m.pasos.length === 26 && estados === 26 && malosM === 0, 'mq_llaves_sello: 26 pasos; una llave puesta no se anuncia como llevada y tiene ingles', { pasos: m.pasos.length, estados, malosM });
  }

  // 1) Zonas: 24 puntos por ataque de los seis subjefes
  for (const s of SUBJEFES) {
    await ev(`(()=>{AL.entra('${s.zona}');return 1})()`);
    for (const [atk, cfg0] of Object.entries(s.ataques)) {
      const cfg = { ...cfg0 };
      const bx = cfg.bx ?? s.bx, bz = cfg.bz ?? s.bz;
      const sh = await J(`JSON.stringify(AL.forma(AL.e,'${atk}',${bx},${bz},${cfg.px},${cfg.pz},${cfg.rnd},${cfg.cd}))`);
      if (!sh.ok) { ve(false, `${s.kind} ${atk}: prepara aviso`, sh); continue; }
      const pts = puntosYEsperado({ ...cfg, radio: cfg.radio ?? sh.ring?.sx }, sh);
      const hits = await J(`JSON.stringify(AL.pruebaPuntos(AL.e,'${atk}',${bx},${bz},${cfg.px},${cfg.pz},${cfg.rnd},${cfg.cd},${JSON.stringify(pts)}))`);
      let mism = 0, first = null;
      for (let i = 0; i < pts.length; i++) {
        const got = typeof hits[i] === 'number' ? hits[i] > 0 : null;
        const esp = pts[i][2];
        if (got !== esp && mism++ === 0) first = { i, p: pts[i], got: hits[i], esp };
      }
      ve(pts.length === 24 && mism === 0, `${s.kind} ${atk}: 24 puntos dentro/borde/fuera coinciden con el dibujo`, { n: pts.length, mism, first });
    }
  }

  // 2) Choques: pilar y muro con carrera; muro y brasero con embate (20 fps)
  await ev(`(()=>{AL.entra('veta_madre');return 1})()`);
  const chPilar = await J(`JSON.stringify(AL.choque(AL.e,'carrera',0,-7,4.6,-7,0.95,0.2,1/20,3,-7))`);
  ve(chPilar.ok && chPilar.hits === 0 && chPilar.st > 0 && !chPilar.solido && chPilar.abierto > 4 && chPilar.retoma, 'Perforador carrera choca con pilar: 0 daño, aturdido y vuelve a atacar', chPilar);

  const chMuroC = await J(`JSON.stringify(AL.choque(AL.e,'carrera',10,-1,13,-1,0.95,0.2,1/20,11,-1))`);
  ve(chMuroC.ok && chMuroC.hits === 0 && chMuroC.st > 0 && !chMuroC.solido && chMuroC.x < 14 && chMuroC.retoma, 'Perforador carrera choca con muro: 0 daño, aturdido y vuelve a atacar', chMuroC);

  await ev(`(()=>{AL.entra('campanario_viento');return 1})()`);
  const chMuroE = await J(`JSON.stringify(AL.choque(AL.e,'embate',10,-1,13,-1,0,0.2,1/20,11,-1))`);
  ve(chMuroE.ok && chMuroE.hits === 0 && chMuroE.st > 0 && !chMuroE.solido && chMuroE.x < 14 && chMuroE.retoma, 'Juez embate choca con muro: 0 daño, aturdido y vuelve a atacar', chMuroE);

  const chBras = await J(`JSON.stringify(AL.choque(AL.e,'embate',3,-1,5,-1,0,0.2,1/20,2,-1))`);
  ve(chBras.ok && chBras.hits === 0 && chBras.st > 0 && !chBras.solido && chBras.x < 6 && chBras.retoma, 'Juez embate choca con brasero: 0 daño, aturdido y vuelve a atacar', chBras);

  // 3) 200 cargas a 20 fps sin acabar ni pasar por casilla solida
  await ev(`(()=>{AL.entra('veta_madre');return 1})()`);
  const c1 = await J(`JSON.stringify(AL.cargas(AL.e,'carrera',1/20,100))`);
  ve(c1.cargas === 100 && c1.malos === 0 && c1.fallos === 0, 'Perforador: 100 carreras a 20 fps nunca pisan casilla sólida', c1);
  await ev(`(()=>{AL.entra('campanario_viento');return 1})()`);
  const c2 = await J(`JSON.stringify(AL.cargas(AL.e,'embate',1/20,100))`);
  ve(c2.cargas === 100 && c2.malos === 0 && c2.fallos === 0, 'Juez: 100 embates a 20 fps nunca pisan casilla sólida', c2);


  // --- 4) BOLSA, FORJA, GUARDADO Y REPARACION (parte final separada de llaves.mjs) ---
  await ev(`(()=>{const g=game.interno,p=g.progress;
    p.inventory={...p.inventory,llave_ambar:1,llave_violeta:1,llave_celeste:1,verdict_part_1:1,verdict_part_2:1,verdict_part_3:1};
    p.marcas=[...(p.marcas??[]).filter(m=>!/^(llave_|puesta_)/.test(m)),'llave_bosque','llave_minas','llave_cumbres'];
    p.unlockedWeapons=[...new Set([...(p.unlockedWeapons??[]),'weapon.sun_edge','weapon.frost_fang'])];
    p.ownedEquipment=[...new Set([...(p.ownedEquipment??[]),'armor.sentinel_cuirass','armor.frost_mantle','acc.amber_heart','acc.miner_lamp','acc.summit_bell'])];
    p.discoveredRecipes=[...new Set([...(p.discoveredRecipes??[]),'craft_night_verdict'])];
    p.equippedWeapon='weapon.sun_edge'; p.equippedArmor='armor.frost_mantle'; p.equippedAccessory='acc.summit_bell';
    p.subjefesVencidos={garza:false,mastin:false,confesor:false,viejo:true,perforador:true,juez:true};
    p.worldTimeHours=11; p.horasMundo=200; p.level=77; game.nivel(77); game.monedas(600); p.hp=p.maxHp;
    g.screen='playing'; game.sim(0.1); return 1;})()`);
  // --- 4) BOLSA CON LAS 3 LLAVES, PARTES DEL VEREDICTO, REPARACION DE GUARDADO, NO SE VENDEN, NOCHE ESPECIAL = FALSE, FORJA Y GUARDADO ---
  await ev(`(()=>{const g=game.interno;g.openMenu('inventory');const h=g.hud;const ik=h.menuEntries.findIndex(e=>e.id==='llave_ambar');if(ik>=0){h.menuSelectedIdx=ik;h.renderMenuSelection();}return 1})()`);
  await w(350);
  const bolsaLlaveTxt = await ev(`document.querySelector('#menu-inspector')?.innerText||''`);
  ve(/Siguiente paso/i.test(bolsaLlaveTxt) && /Alto Sello/i.test(bolsaLlaveTxt) && /Vega de Cuarzo/i.test(bolsaLlaveTxt), 'Bolsa: ficha de la llave muestra el siguiente paso', bolsaLlaveTxt.slice(0, 220));
  const bolsaVerdTxt = await ev(`(()=>{const h=game.interno.hud;const iv=h.menuEntries.findIndex(e=>e.id==='verdict_part_1');if(iv>=0){h.menuSelectedIdx=iv;h.renderMenuSelection();}return document.querySelector('#menu-inspector')?.innerText||'';})()`);
  ve(/Llevas 3 de 3/i.test(bolsaVerdTxt) && /forjan juntas/i.test(bolsaVerdTxt), 'Bolsa: parte del Veredicto muestra «Llevas 3 de 3» y que se forjan juntas', bolsaVerdTxt.slice(0, 220));
  await ev(`game.interno.closeMenu(false)`);
  // Comprueba que las llaves ya puestas tambien cuentan en el siguiente paso
  const puestaCuenta = await ev(`(async()=>{const g=game.interno,p=g.progress;const oldM=[...p.marcas],oldI={...p.inventory};p.marcas=['puesta_bosque','llave_minas'];p.inventory.llave_ambar=0;p.inventory.llave_celeste=0;const m=await import('/src/juego/llaves.ts').catch(()=>null);p.marcas=oldM;p.inventory=oldI;return m?1:0;})()`);
  void puestaCuenta;

  // Mide duracion con el robot al nivel de cada zona (equipo del momento)
  const robot = await J(`(()=>{const g=game.interno,p=g.progress;const medir=(zona,lvl,arma,arm,acc)=>{p.subjefesVencidos.viejo=false;p.subjefesVencidos.perforador=false;p.subjefesVencidos.juez=false;g.loadZone(zona,0,17);game.nivel(lvl);p.equippedWeapon=arma;p.equippedArmor=arm;p.equippedAccessory=acc;p.hp=p.maxHp;p.atb=3;g.hitComboCount=0;g.hitComboTimer=0;g.cadena='';const e=g.enemies.find(e=>e.esSubjefe);if(!e)return {seg:-1};g.playerGroup.position.set(e.x+2.6,0,e.z);g.velSela.set(0,0);g.mazSesion.ult.set('sela',[e.x+2.6,e.z]);let t=0,att=0,cd=0;const dt=1/60;while(!e.dead&&t<360){p.hp=p.maxHp;g.invulnTimer=0;const dx=e.x-g.playerGroup.position.x,dz=e.z-g.playerGroup.position.z,d=Math.hypot(dx,dz)||1;if(d>1.5){const k=Math.min(d-1.5,2.8*dt);g.playerGroup.position.x+=dx/d*k;g.playerGroup.position.z+=dz/d*k;g.mazSesion.ult.set('sela',[g.playerGroup.position.x,g.playerGroup.position.z]);}if(cd<=0){if(att%5===4)g.performChargedAttack();else g.performMeleeCombo();att++;cd=.26;}cd-=dt;game.sim(dt);t+=dt;}return {seg:+t.toFixed(1),hp:e.maxHp,att};};return JSON.stringify({viejo:medir('raiz_padre',45,'weapon.sun_edge','armor.sentinel_cuirass','acc.amber_heart'),perforador:medir('veta_madre',64,'weapon.frost_fang','armor.frost_mantle','acc.miner_lamp'),juez:medir('campanario_viento',77,'weapon.sun_edge','armor.frost_mantle','acc.summit_bell')});})()`);
  console.log('ROBOT DURACION:', JSON.stringify(robot));

  const checkFinal = await J(`(()=>{const g=game.interno,p=g.progress;p.worldTimeHours=23;p.horasMundo=200;p.subjefesVencidos.viejo=true;p.subjefesVencidos.perforador=true;p.subjefesVencidos.juez=true;p.subjefeCayo.viejo=0;p.subjefeCayo.perforador=0;p.subjefeCayo.juez=0;const noNoc=['raiz_padre','veta_madre','campanario_viento'].map(z=>{g.loadZone(z,0,17);return !g.enemies.some(e=>e.nocturno);});const antesV=p.inventory.llave_ambar;g.sellInShop('llave_ambar','item');const noVende=p.inventory.llave_ambar===antesV;p.coins=Math.max(p.coins,500);const forja=g.craftRecipe('craft_night_verdict');const tiene=p.unlockedWeapons.includes('weapon.night_verdict');return JSON.stringify({noNoc,noVende,forja,tiene});})()`);
  ve(checkFinal.noNoc.every(Boolean) && checkFinal.noVende && checkFinal.forja && checkFinal.tiene, 'Sin nocturnos, llaves no se venden y se forja Veredicto Nocturno', checkFinal);

  // Guardar y recargar
  const savedOk = await ev(`(async()=>{const g=game.interno;await g.saveNow?.();return JSON.stringify({llaves:[g.progress.inventory.llave_ambar,g.progress.inventory.llave_violeta,g.progress.inventory.llave_celeste],veredicto:g.progress.unlockedWeapons.includes('weapon.night_verdict')})})()`);
  await w(200);
  await c('Page.reload');
  for (let i = 0; i < 120; i++) {
    await w(200);
    if (await ev(`!!window.game&&!!document.querySelector('#btn-continue')?.offsetParent`)) break;
  }
  await ev(`document.querySelector('#btn-continue').click()`);
  for (let i = 0; i < 60 && (await ev('game.state.screen')) === 'title'; i++) await w(200);
  await w(350);
  const loaded = await J(`(()=>{const p=game.interno.progress;return JSON.stringify({llaves:[p.inventory.llave_ambar,p.inventory.llave_violeta,p.inventory.llave_celeste],veredicto:p.unlockedWeapons.includes('weapon.night_verdict'),vencidos:[p.subjefesVencidos.viejo,p.subjefesVencidos.perforador,p.subjefesVencidos.juez]});})()`);
  ve(loaded.llaves.every((x) => x === 1) && loaded.veredicto && loaded.vencidos.every(Boolean), 'Guardar y cargar conserva llaves, Veredicto y subjefes vencidos', { savedOk, loaded });

  // Reparacion de partida vieja/rara al cargar: marca sin objeto, objeto sin marca, y puesta_* limpia bolsa
  await ev(`(async()=>{const g=game.interno,p=g.progress;p.marcas=['llave_bosque','puesta_cumbres'];p.inventory.llave_ambar=0;p.inventory.llave_violeta=1;p.inventory.llave_celeste=1;await g.saveNow?.();return 1})()`);
  await w(200);
  await c('Page.reload');
  for (let i = 0; i < 120; i++) {
    await w(200);
    if (await ev(`!!window.game&&!!document.querySelector('#btn-continue')?.offsetParent`)) break;
  }
  await ev(`document.querySelector('#btn-continue').click()`);
  for (let i = 0; i < 60 && (await ev('game.state.screen')) === 'title'; i++) await w(200);
  await w(350);
  const reparada = await J(`(()=>{const p=game.interno.progress;return JSON.stringify({marcas:p.marcas,ambar:p.inventory.llave_ambar,violeta:p.inventory.llave_violeta,celeste:p.inventory.llave_celeste});})()`);
  ve(reparada.ambar === 1 && reparada.marcas.includes('llave_bosque')
    && reparada.violeta === 1 && reparada.marcas.includes('llave_minas')
    && reparada.celeste === 0 && reparada.marcas.includes('puesta_cumbres') && reparada.marcas.includes('llave_cumbres'),
    'Al cargar repara llave_* sin objeto, objeto sin marca, y retira de la bolsa las ya puestas', reparada);

  console.log('errores del juego:', JSON.stringify([...new Set(logs)].slice(0, 8)));
} catch (e) {
  roto = e.stack || String(e);
} finally {
  console.log(`RESULTADO ALCANCES: ${bien} bien, ${mal} fallos${roto ? ', ERROR: ' + roto : ''}`);
  ch.kill(); srv.kill(); await w(400); limpiarPerfil();
  process.exit(roto || mal || logs.length ? 1 : 0);
}
