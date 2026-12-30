// Capturas reales del juego para las laminas de decision (.pruebas/laminas/).
// Solo usa un navegador a la vez. No modifica la partida normal ni src/.
// Uso: export PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH; node --experimental-websocket tools/pruebas/laminas.mjs [plus|correr|confesor|noche|todo]
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process';
import fs from 'fs';
import path from 'path';

const R = path.resolve(import.meta.dirname, '../..');
const RAW = path.join(R, '.pruebas/laminas_raw');
fs.mkdirSync(RAW, { recursive: true });
const modo = process.argv[2] ?? 'todo';
const w = (ms) => new Promise((r) => setTimeout(r, ms));

const PW = 9400 + (process.pid % 200);
const PD = PW + 350;
const perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', String(PW), '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', [
  '--headless=new',
  `--remote-debugging-port=${PD}`,
  `--user-data-dir=${perfil}`,
  '--window-size=1280,807',
  '--mute-audio',
  '--no-first-run',
  '--ignore-gpu-blocklist',
  '--use-angle=gl',
  'about:blank',
], { stdio: 'ignore' });
registrarNavegador(ch);

let id = 0;
const pend = {};
const logs = [];
let ws, c, ev, J, foto, carga;

async function esperaPagina(url, waitSel = '#btn-start') {
  await c('Page.navigate', { url });
  for (let i = 0; i < 150; i++) {
    await w(200);
    const ok = await ev(`!!window.game && !!document.querySelector('${waitSel}')?.offsetParent`).catch(() => false);
    if (ok) break;
  }
  await w(600);
}

async function arrancaJuego(url) {
  await esperaPagina(url, '#btn-start');
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 80; i++) {
    const s = await ev(`game.state.screen`).catch(() => 'title');
    if (s !== 'title') break;
    await w(200);
  }
  await w(700);
  await ev(`(()=>{const g=game.interno;for(let i=0;i<8&&g.hud.isAcquisitionPopupOpen();i++)g.hud.dismissAcquisitionPopup();g.closeDialogue?.();g.closeMenu?.(false);g.screen='playing';g.updateTouchControls?.();return g.screen;})()`);
  await w(250);
}

async function capturaPlus() {
  console.log('=== Capturando plus ===');
  const url = `http://127.0.0.1:${PW}/.pruebas/lead.html`;
  await esperaPagina(url, '#btn-start');
  // Espera a que cargue el logo y parallax
  await w(800);

  // A: Título con opción Partida nueva + (después de haber alcanzado un final)
  await ev(`(()=>{
    const menu = document.getElementById('title-menu');
    const cont = document.getElementById('btn-continue');
    const rush = document.getElementById('btn-rush');
    const opts = document.getElementById('btn-title-options');
    cont.style.display = '';
    rush.style.display = '';
    document.querySelectorAll('.title-btn').forEach(b=>b.classList.remove('focused'));
    document.getElementById('lamina-ngp-btn')?.remove();
    document.getElementById('lamina-ngp-badge')?.remove();
    const b = document.createElement('button');
    b.id = 'lamina-ngp-btn';
    b.className = 'title-btn focused';
    b.type = 'button';
    b.textContent = 'Partida nueva +';
    menu.insertBefore(b, rush);
    return true;
  })()`);
  await foto('plus_title_a.png');

  // Título con insignia discreta NG+ (para Distintivo A/B)
  await ev(`(()=>{
    const wrap = document.querySelector('.title-logo-wrap');
    const badge = document.createElement('span');
    badge.id = 'lamina-ngp-badge';
    badge.className = 'ending-voice-pill';
    badge.textContent = 'NG+ · Ciclo 1';
    badge.style.cssText = 'position:absolute;bottom:24px;right:12px;z-index:10;font-size:15px;letter-spacing:0.12em;padding:5px 14px;border:1px solid #d6b67c;background:rgba(14,16,22,0.88);color:#f3d89b;box-shadow:0 4px 16px rgba(0,0,0,0.85);';
    wrap.appendChild(badge);
    return true;
  })()`);
  await foto('plus_title_badge.png');
  await ev(`document.getElementById('lamina-ngp-badge')?.remove();document.getElementById('lamina-ngp-btn')?.remove();`);

  // Entrar al juego para créditos, estado y Vado Ceniza
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 80 && (await ev('game.state.screen')) === 'title'; i++) await w(200);
  await w(700);
  await ev(`(()=>{const g=game.interno;for(let i=0;i<8&&g.hud.isAcquisitionPopupOpen();i++)g.hud.dismissAcquisitionPopup();g.closeDialogue?.();g.screen='playing';g.progress.worldTimeHours=10.5;g.progress.ojosAbiertos=true;g.progress.bossesDefeated={centinela:true,maren:true,rey_ciego:true};game.nivel(89);g.progress.hp=g.progress.maxHp;g.loadZone('vado_ceniza',0,5.5);document.getElementById('hud')?.classList.add('visible');return 1;})()`);
  await w(500);

  // B: Créditos al acabar con pregunta y botón Partida nueva +
  await ev(`(()=>{
    const g = game.interno;
    g.screen = 'ending';
    g.hud.showEnding('ending_shatter', 3450);
    g.hud.endingSlideIdx = 99;
    g.hud.renderEndingSlide();
    const row = g.hud.endingBody.querySelector('.ending-actions-row');
    const card = g.hud.endingBody.querySelector('.ending-credits-card');
    if (card && !document.getElementById('lamina-ngp-ask')) {
      const p = document.createElement('p');
      p.id = 'lamina-ngp-ask';
      p.style.cssText = 'margin:4px 0 0;padding:8px 16px;border:1px solid rgba(214,182,124,0.55);border-radius:4px;background:rgba(181,147,83,0.12);color:#f4e3b8;font-size:15px;';
      p.textContent = '¿Empezar Partida nueva + conservando tu nivel, armas y equipo?';
      card.insertBefore(p, row);
    }
    if (row && !document.getElementById('btn-ending-ngp')) {
      const b = document.createElement('button');
      b.id = 'btn-ending-ngp';
      b.className = 'rpg-action-btn';
      b.type = 'button';
      b.style.cssText = 'border-color:#e6c27a;color:#ffe6a8;box-shadow:0 0 14px rgba(214,182,124,0.35);';
      b.textContent = 'Partida nueva +';
      row.appendChild(b);
    }
    return true;
  })()`);
  await w(350);
  await foto('plus_credits_b.png');
  await ev(`(()=>{const g=game.interno;g.hud.showEnding(null,0);g.screen='playing';return 1;})()`);
  await w(200);

  // Estado (atributos) SIN insignia (Distintivo C)
  await ev(`(()=>{const g=game.interno;g.openMenu('attributes');return 1;})()`);
  await w(300);
  await foto('plus_estado_normal.png');

  // Estado (atributos) CON insignia discreta NG+ (Distintivo A/B)
  await ev(`(()=>{
    const sub = document.getElementById('menu-subbar');
    const niv = sub?.querySelector('.nivel b');
    if (niv && !document.getElementById('lamina-estado-ngp')) {
      const badge = document.createElement('span');
      badge.id = 'lamina-estado-ngp';
      badge.className = 'ending-voice-pill';
      badge.style.cssText = 'margin-left:10px;padding:2px 10px;font-size:13px;letter-spacing:0.1em;border:1px solid #d6b67c;background:rgba(181,147,83,0.18);color:#f3d89b;vertical-align:middle;';
      badge.textContent = 'NG+';
      niv.insertAdjacentElement('afterend', badge);
    }
    return true;
  })()`);
  await w(200);
  await foto('plus_estado_badge.png');
  await ev(`(()=>{const g=game.interno;g.closeMenu(false);g.screen='playing';document.getElementById('hud')?.classList.add('visible');return 1;})()`);
  await w(400);

  // Mundo Vado Ceniza normal (Distintivo C)
  await ev(`(()=>{
    const g = game.interno;
    for(let i=0;i<8&&g.hud.isAcquisitionPopupOpen();i++)g.hud.dismissAcquisitionPopup();
    // En Vado Ceniza la luz se muestra sin popups
    g.progress.worldTimeHours = 10.5;
    g.weather = 'clear';
    document.getElementById('ui-root')?.style.setProperty('opacity','1');
    g.enemies.forEach(e=>{e.dead=true;e.group.visible=false;});
    g.playerGroup.position.set(0, 0, 5.5);
    g.camera.position.set(0, 4.8, 13.8);
    g.camera.lookAt(0, 1.5, -1.5);
    const pill = document.getElementById('hud-env-pill');
    if (pill) pill.textContent = '10:30 · Despejado';
    g.paused = true;
    g.alignAllBillboardsToCamera();
    g.renderer.render(g.scene, g.camera);
    return JSON.stringify({fog: g.fog.color.getHexString(), density: g.fog.density});
  })()`);
  await w(400);
  await foto('plus_world_normal.png');

  // Mundo Vado Ceniza normal + insignia discreta en HUD (Distintivo A)
  await ev(`(()=>{
    const pill = document.getElementById('hud-env-pill');
    if (pill) {
      pill.innerHTML = '10:30 · Despejado <span style="margin-left:6px;padding:1px 7px;border:1px solid #d6b67c;border-radius:10px;background:rgba(181,147,83,0.22);color:#f3d89b;font-size:11px;letter-spacing:0.08em;">NG+</span>';
    }
    return true;
  })()`);
  await w(250);
  await foto('plus_world_badge.png');

  // Mundo Vado Ceniza con luz y niebla ligeramente distintas + insignia (Distintivo B)
  await ev(`(()=>{
    const g = game.interno;
    // Niebla mas fria/plateada-azulada y algo mas densa, con toque sutil en la luz ambiente
    const prevFog = g.fog.color.getHex();
    const prevDen = g.fog.density;
    g.fog.color.setHex(0x283652);
    g.fog.density = Math.max(prevDen * 1.65, 0.029);
    g.scene.background.setHex(0x283652);
    g.scene.traverse((obj)=>{
      if (obj.isHemisphereLight) {
        obj.color.setHex(0x9fb8e8);
        obj.groundColor.setHex(0x2b2438);
      } else if (obj.isDirectionalLight) {
        obj.color.setHex(0xc8d8ff);
      }
    });
    g.renderer.render(g.scene, g.camera);
    // Congela step de luz de zona para que no sobrescriba el tinte durante la captura
    return JSON.stringify({prevFog: prevFog.toString(16), newFog: g.fog.color.getHexString(), prevDen, newDen: g.fog.density});
  })()`);
  await w(450);
  await foto('plus_world_ngp.png');
}

async function capturaCorrerVariante(slug, paginaHtml, frames = 40) {
  console.log(`=== Capturando correr ${slug} ===`);
  const url = `http://127.0.0.1:${PW}/${paginaHtml}`;
  await arrancaJuego(url);
  await ev(`(()=>{
    const g = game.interno;
    g.progress.worldTimeHours = 12.0;
    g.weather = 'clear';
    g.enemies.forEach(e=>{e.dead=true;e.group.visible=false;});
    g.progress.equippedArmor = 'armor.worn_coat';
    g.progress.equippedWeapon = 'weapon.cracked_sword';
    g.progress.equippedAccessory = 'acc.none';
    g.loadZone('vado_ceniza', -4.2, 9.2);
    g.enemies.forEach(e=>{e.dead=true;e.group.visible=false;});
    document.getElementById('hud')?.classList.remove('visible');document.getElementById('ui-root')?.style.setProperty('opacity','0');
    g.rig.side = 1;
    g.rig.face(1, 0);
    g.playerGroup.position.set(-4.2, 0, 9.2);
    g.velSela.set(5.4, 0);
    return true;
  })()`);
  await w(500);
  const dt = 1 / 20;
  const speed = 5.4;
  const dir = path.join(RAW, `correr_${slug}`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  // Pone la simulacion en pausa del bucle de RAF y avanza manualmente paso a paso
  await ev(`(()=>{const g=game.interno;g.paused=true;document.getElementById('hud')?.classList.remove('visible');document.getElementById('ui-root')?.style.setProperty('opacity','0');return true;})()`);
  for (let i = 0; i < frames; i++) {
    await ev(`(()=>{
      const g = game.interno;
      const x = -2.8 + ${i} * ${speed * dt};
      const z = 9.4;
      g.playerGroup.position.set(x, 0, z);
      g.rig.side = 1;
      g.rig.face(1, 0);
      g.rig.update(${dt}, ${speed * dt}, false);
      g.camera.position.set(x, 3.2, z + 5.6);
      g.camera.lookAt(x, 1.0, z);
      g.alignAllBillboardsToCamera();
      g.renderer.render(g.scene, g.camera);
      return true;
    })()`);
    const b64 = (await c('Page.captureScreenshot', { format: 'png' })).result.data;
    fs.writeFileSync(path.join(dir, `f_${String(i).padStart(3, '0')}.png`), Buffer.from(b64, 'base64'));
  }
}

async function capturaConfesorVariante(slug, paginaHtml, frames = 36) {
  console.log(`=== Capturando confesor ${slug} ===`);
  const url = `http://127.0.0.1:${PW}/${paginaHtml}`;
  await arrancaJuego(url);
  await ev(`(()=>{
    const g = game.interno;
    g.progress.worldTimeHours = 12.0;
    g.weather = 'clear';
    g.progress.subjefesVencidos.confesor = false;
    g.progress.hp = 9999; g.progress.maxHp = 9999;
    game.nivel(40);
    g.progress.hp = g.progress.maxHp;
    g.loadZone('abside_coro', 0, 17);
    for(let i=0;i<8&&g.hud.isAcquisitionPopupOpen();i++)g.hud.dismissAcquisitionPopup();
    document.getElementById('hud')?.classList.remove('visible');document.getElementById('ui-root')?.style.setProperty('opacity','0');
    g.paused = true;
    const e = g.enemies.find(q => q.esSubjefe);
    window.__CE = e;
    window.__HP0 = g.progress.hp;
    // Posicion fija: Confesor en (0, 0), Sela en (1.85, 1.05) -> dist=2.13m (dentro de 3.2m viejo y dentro del hueco seguro <2.5m nuevo), delante del incensario
    e.x = 0; e.z = 0; e.antesX = 0; e.antesZ = 0; e.group.position.set(0, 0, 0);
    e.cooldown = 0; e.specialCooldown = 99; e.telegraph = 0; e.ataque = undefined;
    g.playerGroup.position.set(1.85, 0, 1.05);
    g.mazSesion?.ult?.set('sela', [1.85, 1.05]);
    g.rig.side = -1;
    g.rig.face(-1, 0);
    // Fuerza barrido en eligeAtaqueSubjefe (rnd=0.999) via stepSimulation como subjefes.mjs
    const origR = Math.random;
    Math.random = () => 0.999;
    g.paused = false;
    try {
      for (let k = 0; k < 6 && !e.ataque; k++) g.stepSimulation(1/60);
    } finally {
      Math.random = origR;
    }
    g.invulnTimer = 0;
    e.telegraphRing.visible = true;
    // Congela camara amplia para ver todo el anillo de 6m sin recortar
    g.paused = true;
    g.camera.position.set(0.3, 12.2, 11.8);
    g.camera.lookAt(0.3, 0.7, 0.0);
    g.alignAllBillboardsToCamera();
    g.renderer.render(g.scene, g.camera);
    return JSON.stringify({ id: e.ataque?.id, dur: e.ataque?.dur, hp0: window.__HP0 });
  })()`);
  const info = await J(`JSON.stringify({ id: window.__CE?.ataque?.id, dur: window.__CE?.ataque?.dur, ringScale: window.__CE?.telegraphRing?.scale?.x, hasHole: Boolean(window.__CE?.telegraphRing?.children?.[0]?.visible) })`);
  console.log(`confesor ${slug} init:`, info);

  const dir = path.join(RAW, `confesor_${slug}`);
  fs.rmSync(dir, { recursive: true, force: true });
  fs.mkdirSync(dir, { recursive: true });
  const dt = 1 / 20;
  let dano = 0;
  const framesMeta = [];
  for (let i = 0; i < frames; i++) {
    const step = await J(`(()=>{
      const g = game.interno;
      const e = window.__CE;
      g.paused = false;
      // Mantiene a Sela quieta en (1.85, 1.05) y al Confesor en (0, 0) durante el aviso y golpe
      g.playerGroup.position.set(1.85, 0, 1.05);
      g.mazSesion?.ult?.set('sela', [1.85, 1.05]);
      g.invulnTimer = 0;
      g.playerStatuses = [];
      if (e.telegraph > 0) {
        e.x = 0; e.z = 0; e.group.position.set(0, 0, 0);
      }
      e.cooldown = 99; e.specialCooldown = 99;
      g.stepSimulation(${dt});
      g.paused = true;
      g.camera.position.set(0.3, 12.2, 11.8);
      g.camera.lookAt(0.3, 0.7, 0.0);
      g.alignAllBillboardsToCamera();
      g.renderer.render(g.scene, g.camera);
      return JSON.stringify({ t: +(${i}*${dt}).toFixed(2), hp: g.progress.hp, delta: Math.max(0, window.__HP0 - g.progress.hp), tele: +(e.telegraph||0).toFixed(2), atq: e.ataque?.id||'', ringVis: e.telegraphRing.visible, ringS: +e.telegraphRing.scale.x.toFixed(2), hole: !!e.telegraphRing.children[0]?.visible });
    })()`);
    dano = Math.max(dano, step.delta || 0);
    framesMeta.push(step);
    const b64 = (await c('Page.captureScreenshot', { format: 'png' })).result.data;
    fs.writeFileSync(path.join(dir, `f_${String(i).padStart(3, '0')}.png`), Buffer.from(b64, 'base64'));
  }
  console.log(`confesor ${slug} max dano recibido:`, dano);
  fs.writeFileSync(path.join(dir, 'meta.json'), JSON.stringify({ ...info, dano, framesMeta }));
}

async function capturaNoche() {
  console.log('=== Capturando noche ===');
  const url = `http://127.0.0.1:${PW}/.pruebas/lead.html`;
  await arrancaJuego(url);
  const specs = [
    {
      zona: 'raiz_padre', kind: 'viejo_ambar', slug: 'viejo',
      variantes: [
        { id: 'hoy', luz: null, el: null },
        { id: 'a', luz: 0xffb84d, el: 'fuego' },
        { id: 'b', luz: 0x6ce0a8, el: 'cuarzo' },
        { id: 'c', luz: 0xa882ff, el: 'noche' },
      ],
    },
    {
      zona: 'veta_madre', kind: 'perforador_geoda', slug: 'perforador',
      variantes: [
        { id: 'hoy', luz: null, el: null },
        { id: 'a', luz: 0x54e8d8, el: 'cuarzo' },
        { id: 'b', luz: 0xff5c70, el: 'fuego' },
        { id: 'c', luz: 0xf2c95c, el: 'acero' },
      ],
    },
    {
      zona: 'campanario_viento', kind: 'juez_campana', slug: 'juez',
      variantes: [
        { id: 'hoy', luz: null, el: null, intensity: 0.26 },
        { id: 'a', luz: 0x82d8ff, el: 'escarcha', intensity: 0.72 },
        { id: 'b', luz: 0xe8b25a, el: 'fuego', intensity: 0.62 },
        { id: 'c', luz: 0x7c8cff, el: 'noche', intensity: 0.64 },
      ],
    },
  ];
  for (const s of specs) {
    await ev(`(()=>{
      const g = game.interno;
      g.paused = false;
      g.progress.worldTimeHours = 23.0;
      g.weather = 'clear';
      g.progress.subjefesVencidos = { garza:false, mastin:false, confesor:false, viejo:false, perforador:false, juez:false };
      game.nivel(70);
      g.progress.hp = g.progress.maxHp;
      g.loadZone('${s.zona}', 0, 17);
      for(let i=0;i<8&&g.hud.isAcquisitionPopupOpen();i++)g.hud.dismissAcquisitionPopup();
      document.getElementById('hud')?.classList.remove('visible');document.getElementById('ui-root')?.style.setProperty('opacity','0');
      const e = g.enemies.find(q => q.esSubjefe);
      window.__NE = e;
      e.x = 0; e.z = 0; e.antesX = 0; e.antesZ = 0; e.group.position.set(0, 0, 0);
      e.cooldown = 99; e.specialCooldown = 99; e.telegraph = 0;
      e.arch = { ...e.arch, speed: 0 };
      e.bicho?.rig?.mira !== undefined && (e.bicho.rig.mira = 1);
      g.playerGroup.position.set(-2.9, 0, 1.4);
      g.mazSesion?.ult?.set('sela', [-2.9, 1.4]);
      g.rig.side = 1;
      g.rig.face(1, -0.3);
      return JSON.stringify({ has: !!e, kind: e?.arch?.kind, talla: e?.talla });
    })()`);
    await w(500);
    for (const v of s.variantes) {
      await ev(`(()=>{
        const g = game.interno;
        const e = window.__NE;
        const mat = e.spriteMesh.material;
        // Limpia particulas previas
        g.vfxParticles.update(10);
        // Sela y jefe fijos, camara cerrada y limpia
        e.x = 0; e.z = 0; e.group.position.set(0, 0, 0);
        e.cooldown = 99; e.specialCooldown = 99; e.telegraph = 0;
        e.nocturno = ${v.luz !== null ? '{ espera: 99 }' : 'undefined'};
        if (${v.luz !== null}) {
          mat.color.setHex(${v.luz ?? 0xffffff}).lerp(g.fog.color.clone().setHex(0xffffff), 0.4);
          mat.emissive.setHex(${v.luz ?? 0x000000});
          mat.emissiveIntensity = ${v.intensity ?? 0.62};
          // Soltar rafaga visible de particulas del elemento como en llevaNocturnos
          for (let i = 0; i < 24; i++) {
            g.magia.soltar('${v.el ?? 'noche'}', (Math.random() - 0.5) * e.talla * 0.85, 0.25 + Math.random() * e.talla * 0.85, 0.25, 1, 0, 0.9, 0.7, 0.25);
          }
          g.relojJefe.value = 1.0;
        } else {
          mat.color.setHex(0xffffff);
          mat.emissive.setHex(0xffffff);
          mat.emissiveIntensity = 0.26;
        }
        g.paused = false;
        for (let k = 0; k < 4; k++) { g.vfxParticles.update(0.03); g.magia.update?.(0.03); }
        e.bicho?.rig?.update(0.02, { metros: 0, dirX: 1 });
        g.paused = true;
        g.camera.position.set(-0.6, 4.4, 7.6);
        g.camera.lookAt(-0.5, 1.5, 0.0);
        g.alignAllBillboardsToCamera();
        g.renderer.render(g.scene, g.camera);
        return true;
      })()`);
      await w(250);
      await foto(`noche_${s.slug}_${v.id}.png`);
    }
  }
}

try {
  let t;
  for (let i = 0; i < 300 && !t; i++) {
    await w(200);
    try {
      t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type === 'page');
    } catch {}
  }
  if (!t) throw new Error('Chrome CDP no respondio');
  ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => {
    const d = JSON.parse(m.data);
    if (d.id) pend[d.id]?.(d);
    else if (d.method === 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260));
  };
  ev = async (e) => {
    const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true });
    if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + r.result.exceptionDetails.exception?.description);
    return r.result.result?.value;
  };
  J = async (e) => {
    const r = await ev(e);
    try { return JSON.parse(r); } catch { return r; }
  };
  foto = async (name) => {
    await w(200);
    const b64 = (await c('Page.captureScreenshot', { format: 'png' })).result.data;
    fs.writeFileSync(path.join(RAW, name), Buffer.from(b64, 'base64'));
    console.log('  foto:', name);
  };

  await c('Runtime.enable');
  await c('Page.enable');
  await c('Network.enable');
  await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `
    navigator.getGamepads=()=>[];
    const st = document.createElement('style');
    st.textContent = '#toast-banner, .toast, #toast { display:none !important; opacity:0 !important; visibility:hidden !important; }';
    document.addEventListener('DOMContentLoaded', () => document.head.appendChild(st));
  ` });
  await c('Emulation.setDeviceMetricsOverride', { width: 1280, height: 720, deviceScaleFactor: 1, mobile: false });

  if (modo === 'todo' || modo === 'plus') await capturaPlus();
  if (modo === 'todo' || modo === 'noche') await capturaNoche();
  if (modo === 'todo' || modo === 'correr') {
    await capturaCorrerVariante('235', '.pruebas/lead.html', 28);
    await capturaCorrerVariante('175', '.pruebas/laminas_tmp/z_175.html', 28);
    await capturaCorrerVariante('115', '.pruebas/laminas_tmp/z_115.html', 28);
  }
  if (modo === 'todo' || modo === 'confesor') {
    await capturaConfesorVariante('antes', '.pruebas/laminas_tmp/confesor_antes.html', 36);
    await capturaConfesorVariante('despues', '.pruebas/lead.html', 36);
  }
  console.log('EXCEPCIONES:', logs.length, logs.slice(0, 5));
} catch (e) {
  console.error('ERROR:', e);
  process.exitCode = 1;
} finally {
  ch.kill();
  srv.kill();
  await w(400);
  limpiarPerfil();
}
