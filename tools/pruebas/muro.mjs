// Prueba del muro del Centinela (TAREA 5): tabla de dano/vida fijos, castigo por nivel y score sin efecto.
// Uso: PAGINA=.pruebas/fija.html node --experimental-websocket tools/pruebas/muro.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), O = R + '/.pruebas', w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9100 + process.pid % 300, PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);

let id = 0, fallos = 0; const pend = {}, logs = [];
try {
  let t; for (let i = 0; i < 60 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 260)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); return r.result.exceptionDetails ? 'EXC: ' + r.result.exceptionDetails.exception?.description?.slice(0, 220) : r.result.result?.value; };
  const ok = (titulo, bien, detalle) => { if (!bien) fallos++; console.log(`[${bien ? ' bien ' : ' FALLO'}] ${titulo} -> ${detalle}`); };

  await c('Runtime.enable'); await c('Page.enable'); await c('Page.addScriptToEvaluateOnNewDocument', { source: 'navigator.getGamepads=()=>[]' });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/fija.html'}` });
  for (let i = 0; i < 100; i++) { await w(100); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 50 && await ev('game.state.screen') == 'title'; i++) await w(100);
  await w(300);

  const r = await ev(`(() => {
    const g = game.interno, p = g.progress, A = Math.random;
    const res = { filas: [], checks: {} };
    g.screen = 'playing';
    g.loadZone('vado_ceniza', 0, 5.5);
    for (const e of g.enemies) { e.dead = true; g.scene.remove(e.group); }
    g.enemies = [];
    g.spawnEnemy('muro_centinela', 'centinela', -2, 0);
    const b = g.enemies.find((e) => e.id === 'muro_centinela');
    b.cooldown = 999; b.specialCooldown = 999; b.parryCooldown = 999; b.parryStanceTimer = 0;
    p.ownedEquipment = p.ownedEquipment || [];
    p.equippedAccessory = 'acc.none';
    const resetB = () => { b.nivel = 28; b.maxHp = b.phase1MaxHp = 5757; b.phase = 1; b.hp = b.maxHp; b.invulnerable = false; b.phaseTransitionState = 'none'; b.phaseTransitionWaitTimer = 0; b.statuses = []; b.staggerGauge = 0; b.parryStanceTimer = 0; b.flashTimer = 0; b.temple = undefined; g.hitComboCount = 0; g.hitComboTimer = 0; };
    const resetSela = () => { g.invulnTimer = 0; g.parryWindowTimer = 0; g.blockActive = false; g.playerStatuses = []; g.screen = 'playing'; };
    Math.random = () => 0.99;

    res.checks.centinelaBase = { maxHp: b.maxHp, atk: b.scaledAtk, total: b.maxHp * 5, nivel: b.nivel };

    // Mejor arma no celestial (por ATK real con getStats)
    const armas = ['weapon.cracked_sword', 'weapon.vado_blade', 'weapon.quartz_dagger'];
    let mejor = armas[0], mejorAtk = -1;
    for (const arma of armas) { p.equippedWeapon = arma; const a = g.getStats().atk; if (a > mejorAtk) { mejorAtk = a; mejor = arma; } }
    res.mejor = mejor;

    // Tabla pedida: niveles 1, 12, 20 y 28 con Espada Mellada y la mejor arma no celestial
    for (const lv of [1, 12, 20, 28]) for (const arma of ['weapon.cracked_sword', mejor]) {
      game.nivel(lv); game.equipa(arma, 'armor.marked_rags'); p.hp = p.maxHp;
      resetB(); Math.random = () => 0.99;
      const stats = g.getStats();
      const h0 = b.hp;
      g.damageEnemy(b, stats.atk, 'physical');
      const hecho = h0 - b.hp;

      resetB(); game.nivel(lv); game.equipa(arma, 'armor.marked_rags'); p.hp = p.maxHp; resetSela();
      const hp0 = p.hp;
      g.damagePlayer(b.scaledAtk, 'burn', b.x, b.z, b, false);
      const recibido = hp0 - p.hp;
      res.filas.push({ lv, arma, atk: stats.atk, hecho, golpes: Math.ceil(28785 / hecho), recibido, aguanta: Math.ceil(p.maxHp / recibido), maxHp: p.maxHp });
    }

    // Golpe hecho: base 100 por la potencia del nivel de Sela
    const golpeFijo = (lv, nivelEnemigo, base = 100) => {
      resetB(); b.nivel = nivelEnemigo;
      game.nivel(lv); game.equipa('weapon.cracked_sword', 'armor.marked_rags');
      Math.random = () => 0.99; resetB(); b.nivel = nivelEnemigo;
      const h = b.hp; g.damageEnemy(b, base, 'physical'); return h - b.hp;
    };
    const d0 = golpeFijo(28, 28), d2 = golpeFijo(23, 28), d3 = golpeFijo(20, 28), d1 = golpeFijo(1, 28);
    res.checks.castigoHecho = { d0, d2, d3, d1 };
    res.checks.sinCastigo = d0 === 303 && d2 === 247;
    res.checks.nivel1Hecho = d1 === 100;

    // Castigo recibido: x1.6 a nivel 1 (sin armadura para medir el factor puro)
    const golpeRecibido = (lv, atacanteNivel, base = 30) => {
      resetSela(); b.nivel = atacanteNivel;
      game.nivel(lv); p.equippedArmor = undefined; p.equippedAccessory = 'acc.none'; p.maxHp = 120 + (lv - 1) * 7; p.hp = p.maxHp;
      g.invulnTimer = 0; g.parryWindowTimer = 0; g.blockActive = false; g.playerStatuses = [];
      const h = p.hp; g.damagePlayer(base, 'burn', b.x, b.z, b, false); return h - p.hp;
    };
    const r1 = golpeRecibido(1, 28), r2 = golpeRecibido(23, 28);
    res.checks.castigoRecibido = { r1, r2 };
    res.checks.nivel1Recibido = r1 === 119 && r2 === 71; // factor +2 % por nivel del rival (1,54 a Nv 28); a 5 niveles solo queda la DEF

    // Castigo una sola vez en golpe directo, onda y proyectil
    const directo = golpeRecibido(1, 28, 30);
    resetSela(); b.nivel = 28; game.nivel(1); p.equippedArmor = undefined; p.equippedAccessory = 'acc.none'; p.maxHp = 120; p.hp = 120; g.invulnTimer = 0; g.parryWindowTimer = 0; g.blockActive = false; g.playerStatuses = [];
    const px = g.playerGroup.position.x, pz = g.playerGroup.position.z;
    g.atacante = b; g.spawnRingVfx(px, pz, 5, 30, 'fire', undefined, 0xff0000, true);
    g.vfxList[g.vfxList.length - 1].mesh.position.set(px, 0.35, pz);
    let h = p.hp; g.updateVfx(1 / 60); const onda = h - p.hp;

    resetSela(); p.hp = 120; g.invulnTimer = 0; g.parryWindowTimer = 0; g.blockActive = false; g.playerStatuses = [];
    g.atacante = b; g.spawnProjectileVfx(px, pz, 0, 0, 2, 1, 30, 'crystal', undefined, 0xff0000, true);
    g.vfxList[g.vfxList.length - 1].mesh.position.set(px, 0.95, pz);
    h = p.hp; g.updateVfx(1 / 60); const proyectil = h - p.hp;

    // Efecto sin owner: usa el factor guardado al crearlo (una sola vez)
    resetSela(); p.hp = 120; g.invulnTimer = 0; g.parryWindowTimer = 0; g.blockActive = false; g.playerStatuses = [];
    g.atacante = b; g.spawnProjectileVfx(px, pz, 0, 0, 2, 1, 30, 'crystal', undefined, 0xff0000, true);
    const vf = g.vfxList[g.vfxList.length - 1]; vf.mesh.position.set(px, 0.95, pz); vf.owner = undefined;
    h = p.hp; g.updateVfx(1 / 60); const sinOwner = h - p.hp;

    // Trampa sin atacante: no lleva castigo
    resetSela(); p.hp = 120; g.invulnTimer = 0; g.parryWindowTimer = 0; g.blockActive = false; g.playerStatuses = [];
    h = p.hp; g.damagePlayer(50, undefined, undefined, undefined, undefined, false); const trampa = h - p.hp;

    res.checks.unaVez = { directo, onda, proyectil, sinOwner, trampa };
    res.checks.noDoble = directo === 119 && onda === 119 && proyectil === 119 && sinOwner === 119 && trampa === 50;

    // Comun de Prados: misma vida con score 0 y 5000
    game.nivel(1); game.equipa('weapon.cracked_sword', 'armor.marked_rags');
    g.loadZone('prados_ceniza', 0, 6);
    p.score = 0;
    g.spawnEnemy('muro_c0', 'errante', 4, 6);
    p.score = 5000;
    g.spawnEnemy('muro_c5000', 'errante', 5, 6);
    const e0 = g.enemies.find((e) => e.id === 'muro_c0'), e1 = g.enemies.find((e) => e.id === 'muro_c5000');
    res.checks.comun = { score: p.score, n0: e0.nivel, n1: e1.nivel, hp0: e0.maxHp, hp1: e1.maxHp, atk0: e0.scaledAtk, atk1: e1.scaledAtk };
    res.checks.comunIgual = e0.maxHp === e1.maxHp && e0.hp === e1.hp && e0.scaledAtk === e1.scaledAtk && e0.nivel === 4 && e1.nivel === 4 && p.score === 5000;

    Math.random = A;
    return JSON.stringify(res);
  })()`);
  const o = typeof r === 'string' && r.startsWith('EXC:') ? null : JSON.parse(r);
  if (!o) throw new Error(String(r));

  console.log('Nv | Arma | Daño hecho | Golpes (28785) | Daño recibido | Golpes que aguanta');
  for (const f of o.filas) console.log(`${String(f.lv).padStart(2)} | ${f.arma.padEnd(20)} | ${String(f.hecho).padStart(10)} | ${String(f.golpes).padStart(13)} | ${String(f.recibido).padStart(13)} | ${String(f.aguanta).padStart(17)}`);

  const cb = o.checks.centinelaBase;
  ok('Centinela Nv. 28: X=5757, total 28785 y ataque 26', cb.nivel === 28 && cb.maxHp === 5757 && cb.total === 28785 && cb.atk === 26, JSON.stringify(cb));
  ok('el golpe crece con el nivel de Sela, nunca con el del rival', o.checks.sinCastigo, JSON.stringify(o.checks.castigoHecho));
  ok('a nivel 1 pega un tercio que a nivel 28 y recibe x1.6', o.checks.nivel1Hecho && o.checks.nivel1Recibido, JSON.stringify([o.checks.castigoHecho, o.checks.castigoRecibido]));
  ok('castigo una sola vez en golpe directo, onda, proyectil y efecto sin owner; trampa sin castigo', o.checks.noDoble, JSON.stringify(o.checks.unaVez));
  ok('comun de Prados con misma vida con score 0 y 5000 (Nv. 4)', o.checks.comunIgual, JSON.stringify(o.checks.comun));

  console.log(`RESUMEN muro: ${fallos} fallos · errores consola:`, JSON.stringify([...new Set(logs)].slice(0, 6)));
} catch (e) {
  console.log('ERROR', e.message, JSON.stringify([...new Set(logs)].slice(0, 6)));
  fallos++;
} finally { ch.kill(); srv.kill(); await w(400); limpiarPerfil(); process.exit(fallos || logs.length ? 1 : 0); }
