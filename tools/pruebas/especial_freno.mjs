// Mide el especial con freno (sin devolver ATB y gastando el anillo del escudo) contra los tres custodios.
// Compara ANTES (simulando la regla vieja en la prueba) y DESPUÉS, con tres robots: solo R2, solo golpes y mezclado.
// Uso: PAGINA=.pruebas/lead.html node --experimental-websocket tools/pruebas/especial_freno.mjs
import { crearPerfil, registrarNavegador, limpiarPerfil } from './perfil.mjs';
import { spawn } from 'child_process'; import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..'), w = (ms) => new Promise((r) => setTimeout(r, ms));
const PW = 9700 + (process.pid % 200), PD = PW + 300, perfil = crearPerfil();
const srv = spawn('python3', ['-I', '-m', 'http.server', PW, '--bind', '127.0.0.1', '--directory', R], { stdio: 'ignore' });
const ch = spawn('google-chrome', ['--headless=new', `--remote-debugging-port=${PD}`, `--user-data-dir=${perfil}`, '--window-size=1280,807', '--mute-audio', '--no-first-run', '--ignore-gpu-blocklist', '--use-angle=gl', '--host-resolver-rules=MAP * ~NOTFOUND , EXCLUDE 127.0.0.1', 'about:blank'], { stdio: 'ignore' });
registrarNavegador(ch);
let id = 0, fallos = 0; const pend = {}, logs = [];
const ok = (titulo, bien, detalle = '') => { if (!bien) fallos++; console.log(`[${bien ? ' bien ' : ' FALLO'}] ${titulo}${detalle !== '' ? ' -> ' + (typeof detalle === 'string' ? detalle : JSON.stringify(detalle)) : ''}`); };

// Armas que un jugador puede tener antes de cada custodio (sin contar la que suelta él mismo ni las de después).
const JEFES = [
  {
    kind: 'centinela', nombre: 'Centinela', nivel: 28,
    armas: ['weapon.cracked_sword', 'weapon.vado_blade', 'weapon.quartz_dagger', 'weapon.salt_saber', 'weapon.ash_greatsword', 'weapon.quartz_estoc', 'weapon.frost_fang'],
  },
  {
    kind: 'maren', nombre: 'Maren', nivel: 50,
    armas: ['weapon.cracked_sword', 'weapon.vado_blade', 'weapon.quartz_dagger', 'weapon.salt_saber', 'weapon.ash_greatsword', 'weapon.quartz_estoc', 'weapon.frost_fang', 'weapon.sun_edge'],
  },
  {
    kind: 'rey_ciego', nombre: 'Rey Ciego', nivel: 80,
    armas: ['weapon.cracked_sword', 'weapon.vado_blade', 'weapon.quartz_dagger', 'weapon.salt_saber', 'weapon.ash_greatsword', 'weapon.quartz_estoc', 'weapon.frost_fang', 'weapon.sun_edge', 'weapon.night_verdict'],
  },
];
const BOTS = [['a', 'solo R2'], ['b', 'golpes'], ['c', 'mezclado']];
const ARMADURA_PUNTO = { centinela: 'armor.ash_vest', maren: 'armor.sentinel_cuirass', rey_ciego: 'armor.frost_mantle' };
const MAX_SIM = 600, MAX_REAL_MS = 60000;

try {
  let t; for (let i = 0; i < 300 && !t; i++) { await w(200); try { t = (await (await globalThis.fetch(`http://127.0.0.1:${PD}/json`)).json()).find((x) => x.type == 'page'); } catch {} }
  const ws = new WebSocket(t.webSocketDebuggerUrl); await new Promise((r) => (ws.onopen = r));
  const c = (method, params = {}) => new Promise((r) => { pend[++id] = r; ws.send(JSON.stringify({ id, method, params })); });
  ws.onmessage = (m) => { const d = JSON.parse(m.data); if (d.id) pend[d.id]?.(d); else if (d.method == 'Runtime.exceptionThrown') logs.push(d.params.exceptionDetails.exception?.description?.slice(0, 300)); else if (d.method == 'Runtime.consoleAPICalled' && /error|warn/.test(d.params.type)) logs.push(d.params.args.map((a) => a.value).join(' ').slice(0, 300)); };
  const ev = async (e) => { const r = await c('Runtime.evaluate', { expression: e, awaitPromise: true, returnByValue: true }); if (r.result.exceptionDetails) throw new Error(e.slice(0, 120) + ' -> ' + r.result.exceptionDetails.exception?.description?.slice(0, 300)); return r.result.result?.value; };
  const J = async (e) => JSON.parse(await ev(`JSON.stringify((()=>{const g=game.interno,p=g.progress;${e}})())`));
  await c('Runtime.enable'); await c('Page.enable'); await c('Network.enable'); await c('Network.setCacheDisabled', { cacheDisabled: true });
  await c('Page.addScriptToEvaluateOnNewDocument', { source: `navigator.getGamepads=()=>[];try{if(!localStorage.getItem('juramento_cuarzo_settings_v1'))localStorage.setItem('juramento_cuarzo_settings_v1',JSON.stringify({idioma:'es'}))}catch{}` });
  await c('Page.navigate', { url: `http://127.0.0.1:${PW}/${process.env.PAGINA ?? '.pruebas/lead.html'}` });
  for (let i = 0; i < 160; i++) { await w(150); if (await ev(`!!window.game&&!!document.querySelector('#btn-start')?.offsetParent`)) break; }
  await ev(`document.querySelector('#btn-start').click()`);
  for (let i = 0; i < 80 && await ev('game.state.screen') == 'title'; i++) await w(150);
  await w(600);
  await ev(`(()=>{const g=game.interno;if(g.screen==='dialogue')g.closeDialogue?.(true);g.screen='playing';g.paused=false;g.updateTouchControls?.();return 1})()`);
  await w(1200);

  await ev(`(() => {
    window.FRENO = (() => {
      const G = () => game.interno, P = () => G().progress;
      const noop = () => {};
      let preparado = false, seq = 0;
      const prepara = () => {
        if (preparado) return;
        preparado = true;
        const g = G(), p = P();
        g.paused = false; g.screen = 'playing';
        window.SIN_TUTORIAL = true; p.tutorialArmas = true;
        for (let n = 0; n < 5 && g.hud.isAcquisitionPopupOpen(); n++) g.hud.dismissAcquisitionPopup();
        // Ruido visual y sonoro fuera: no cambia vidas, daño, tiempos ni multiplicadores.
        g.audio.suena = noop; g.audio.sfx = noop; g.audio.playSwordSfx = noop; g.audio.uiSfx = noop; g.audio.playCustodianVoice = noop; g.audio.playEnemyParry = noop; g.audio.playBgm = noop; g.audio.playBossPhaseBgm = noop; g.audio.stopCustodianPhaseVoice = noop; g.audio.playSelaHurt = noop;
        g.triggerHaptic = noop;
        g.hud.updateHud = noop; g.hud.updateShieldSkillHud = noop; g.hud.updateComboHud = noop; g.hud.flashBattleCommand = noop; g.hud.toast = noop; g.hud.spawnFloatingNumber = noop; g.hud.tickToast = noop; g.hud.pulsePlayerStatus = noop; g.hud.pulseBossStatus = noop; g.hud.tickMenuVisuals = noop; g.hud.tickDialogue = noop; g.hud.tickEnding = noop; g.hud.tickTitleParallax = noop;
        g.spawnWorldFloatingText = noop; g.spawnDashAfterimage = noop; g.tickKeyboardMenuRepeat = noop;
        g.updateProximityPrompts = noop; g.updateNpcs = noop; g.updateMazmorra = noop; g.updateBichos = noop; g.updateQuartzStorm = noop;
        const v = g.vfxParticles; v.burst = noop; v.flash = noop; v.ringBurst = noop; v.bloodBurst = noop; v.update = noop; v.emitAmbient = noop;
        for (const o of [g.impactVfx, g.magia, g.guia, g.escudo]) {
          let pr = o; while (pr && pr !== Object.prototype) { for (const k of Object.getOwnPropertyNames(pr)) { try { if (k !== 'constructor' && typeof o[k] === 'function') o[k] = noop; } catch {} } pr = Object.getPrototypeOf(pr); }
        }
        // Aisla el flujo de Math.random de combate de las llamadas internas a THREE.MathUtils.generateUUID() y uT visual en VFX.
        for (const k of ['spawnProjectileVfx', 'spawnRingVfx', 'spawnSlashVfx', 'spawnBossWeaponSlashVfx']) {
          const orig = g[k];
          if (typeof orig !== 'function') continue;
          g[k] = function () {
            const saved = Math.random;
            Math.random = () => 0.5;
            try { return orig.apply(this, arguments); }
            finally { Math.random = saved; }
          };
        }
        // Actualizacion minima del rig del jefe: conserva cadena, empuje del cuerpo y salto, sin animaciones.
        g.updateBossRigs = function (dt) {
          for (const e of this.enemies) {
            if (!e.rig || e.dead) continue;
            const roto = e.statuses.some((st) => st.type === 'stagger'), helado = e.statuses.some((st) => st.type === 'frozen');
            const rodillas = e.phaseTransitionState === 'kneeling_voice' || e.phaseTransitionState === 'kneeling_wait';
            if (roto || helado || rodillas) { e.cadena = 0; e.rigEspera = undefined; if (e.salto) e.salto = undefined; }
            if (!e.salto) e.aire = Math.max(0, e.aire - dt * 14);
            const sx = this.playerGroup.position.x - e.x, sz = this.playerGroup.position.z - e.z, sd = Math.hypot(sx, sz);
            const sm = [0.9, 1.45, 2.05][e.phase - 1] * 0.85;
            if (sd < sm && e.aire < 0.6 && this.dodgeTimer <= 0) {
              const k = Math.min(1, dt * 12) * (sm - sd);
              this.playerGroup.position.x += (sd > 0.01 ? sx / sd : 0) * k;
              this.playerGroup.position.z += (sd > 0.01 ? sz / sd : 1) * k;
            }
            e.antesX = e.x; e.antesZ = e.z;
          }
        };
        g.hud.closeMenu?.(false); g.closeShop?.(false);
        g.loadZone('vado_ceniza', 0, 6);
        // Arena abierta y plana para medir el duelo sin que los robots queden acorralados contra el borde.
        if (g.currentZone) {
          g.currentZone.bounds = { minX: -10000, maxX: 10000, minZ: -10000, maxZ: 10000 }; g.currentZone.colliders = [];
          if (g.currentZone.animatedObjects) g.currentZone.animatedObjects.length = 0;
          g.currentZone.quartzDust = undefined;
        }
        if (g.questMarkers) g.questMarkers.length = 0;
        g.dashAfterimages.length = 0; g.pooledLights.length = 0; g.relojMisiones = -1e9;
        for (const e of g.enemies) { e.dead = true; try { e.statusParticles?.dispose?.(); } catch {} try { g.scene.remove(e.group); } catch {} }
        g.enemies = []; g.vfxList = []; g.diferidos = [];
        p.worldTimeHours = 12; g.weather = 'despejado'; g.stormActive = false;
        // Detiene el bucle rAF mientras la prueba no esta dentro de correr(), para que el reloj real no avance estado.
        g.paused = true;
      };
      const semilla = (s) => () => { s |= 0; s = s + 0x6D2B79F5 | 0; let t = Math.imul(s ^ s >>> 15, 1 | s); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
      const limpiaEscena = (g, boss) => {
        for (const e of g.enemies) { e.dead = true; try { e.statusParticles?.dispose?.(); } catch {} try { g.scene.remove(e.group); } catch {} }
        g.enemies = [];
        for (const vx of g.vfxList) { try { g.vfxGroup.remove(vx.mesh); } catch {} }
        g.vfxList = []; g.diferidos = []; g.vfxParticles.update(5);
        if (boss) { try { boss.statusParticles?.dispose?.(); } catch {} try { g.scene.remove(boss.group); } catch {} }
      };
      const correr = (kind, nivel, arma, bot, viejo, armadura, seedOverride) => {
        prepara();
        const g = G(), p = P();
        g.paused = true; g.screen = 'playing';
        g.resetCombatState(true);
        for (const e of g.enemies) { e.dead = true; try { g.scene.remove(e.group); } catch {} }
        g.enemies = []; g.vfxList = []; g.diferidos = [];
        if (!p.unlockedWeapons.includes(arma)) p.unlockedWeapons.push(arma);
        game.nivel(nivel);
        p.equippedArmor = armadura || p.equippedArmor;
        game.equipa(arma, armadura);
        p.hp = p.maxHp; p.atb = g.maxAtb;
        p.inventory.potion_minor = 3; p.inventory.potion_major = 4; p.quickItems = ['potion_major', 'potion_minor', 'antidote', 'crystal_splinter'];
        g.playerStatuses = []; g.statusProtection = {}; g.stoneTimer = 0; g.staggerBlock = 0; g.staggerImmune = 0;
        g.hitComboCount = 0; g.hitComboTimer = 0; g.cadena = ''; g.comboResetTimer = 0; g.ecoEstoque = 0;
        g.vadoRitmo = 0; g.vadoRitmoTimer = 0; g.shieldCooldownTimer = 0; g.shieldActiveTimer = 0; g.blockActive = false; g.shieldPoise = 100;
        g.hitstopTimer = 0; g.shakeTimer = 0; g.zoomGolpe = 0;
        g.attackBuffer = 0; g.attackHeld = false; g.chargeTime = 0;
        g.dodgeTimer = 0; g.lastAtbSegment = 0; g.playerFlashTimer = 0;
        g.caidaMuerte = 0; g.derrotaPedida = false; g.renacer = 0; g.campoAscua = 0;
        g.relojJefe.value = 0; g.relojMisiones = -1e9;
        p.worldTimeHours = 12; g.weather = 'despejado'; g.stormActive = false;
        g.playerStatusParticles?.syncStatuses?.([]); g.playerStatusParticles?.update?.(5);
        if (g.playerStatusParticles && 'kindCursor' in g.playerStatusParticles) g.playerStatusParticles.kindCursor = 0;
        g.playerGroup.position.set(0, 0, 6); g.playerFacing.set(1, 0); g.rig.side = 1; g.velSela.set(0, 0); g.playerKbVx = 0; g.playerKbVz = 0;
        g.rig.cancel?.(); g.keys.clear(); g.nivelEntradaZona = nivel;
        const seed = Number.isFinite(seedOverride)
          ? seedOverride
          : (kind === 'centinela' ? 1 : kind === 'maren' ? 2 : 3) * 10000 + arma.length * 100 + bot.charCodeAt(0);
        // Sembrar ANTES de spawnEnemy: ahi se sortean parryCooldown, selfHasteCooldown y cooldown.
        const rndOrig = Math.random;
        let origD, origK, origA, origDP, boss;
        let totalDamage = 0, specialDamage = 0, normalDamage = 0, casts = 0, casts60 = 0, vencedor = false, derrota = false, timeoutReal = false, hitsRecibidos = 0, ultimoGolpe = 0;
        let dodges = 0, ultimoDodgeT = -99;
        const detalleGolpes = [], ultimosGolpes = [];
        let px0 = 0, pz0 = 0, t = 0, ataques = 0, retirarseHasta = 0, realMs = 0, hpRestante = 0, nivelReal = 0, bossFase = 1, bossFuria = false, bossMaxHp = 0, pocionesMayores = 0, pocionesMenores = 0;
        let hpAntes = p.hp, estadoSela = [];
        try {
          // spawnEnemy crea objetos Three.js (generateUUID consume Math.random segun el pool);
          // se aisla spawnEnemy y se sortean los enfriamientos iniciales y el combate con semillas fijas.
          Math.random = () => 0.5;
          g.spawnEnemy('freno_' + kind + '_' + (++seq), kind, 2.3, 6);
          Math.random = semilla(seed);
          boss = g.enemies[g.enemies.length - 1];
          boss.pasiva = false; boss.invulnerable = false; boss.cooldown = 1.2; boss.specialCooldown = 4.5; boss.telegraph = 0;
          boss.parryCooldown = (boss.arch.parryCooldownBase ?? 7.0) * (0.75 + Math.random() * 0.4);
          boss.selfHasteCooldown = boss.arch.selfHaste ? 2.8 + Math.random() * 2.0 : 999;
          nivelReal = boss.nivel;
          bossMaxHp = boss.maxHp;
          origD = g.damageEnemy; origK = g.killEnemy; origA = g.arteLegendario; origDP = g.damagePlayer;
          g.damagePlayer = function (raw, st, sx, sz, attacker, unblockable) {
            const hp0 = p.hp;
            const r = origDP.apply(this, arguments);
            if (p.hp < hp0) {
              hitsRecibidos++;
              ultimoGolpe = Math.round(hp0 - p.hp);
              const entry = {
                t: +t.toFixed(2), d: ultimoGolpe, hp: Math.round(p.hp), hp0: Math.round(hp0),
                tipo: unblockable ? 'imparable' : (attacker?.telegraphType ?? 'otro'),
                st: st ?? null, cad: attacker?.cadena, fase: attacker?.phase, furia: Boolean(attacker?.furia),
                dist: attacker ? +Math.hypot(attacker.x - px0, attacker.z - pz0).toFixed(2) : 0,
                dc: +g.dodgeCooldown.toFixed(2), dt: +g.dodgeTimer.toFixed(2), inv: +g.invulnTimer.toFixed(2),
                ud: +(t - ultimoDodgeT).toFixed(2),
                estados: g.playerStatuses.map((s) => s.type),
                vfx: g.vfxList.filter((v) => v.fromEnemy).map((v) => ({ r: +v.radius.toFixed(1), d: +Math.hypot(px0 - v.mesh.position.x, pz0 - v.mesh.position.z).toFixed(1), life: +v.life.toFixed(2), hit: v.hitIds.has('player'), ex: !!v.expand, vx: +v.vx.toFixed(1) })),
              };
              if (detalleGolpes.length < 6) detalleGolpes.push(entry);
              ultimosGolpes.push(entry);
              if (ultimosGolpes.length > 10) ultimosGolpes.shift();
            }
            return r;
          };
          const legendaria = arma === 'weapon.sun_edge' || arma === 'weapon.frost_fang' || arma === 'weapon.night_verdict';
          const coste = legendaria ? 2 : 1;
          g.damageEnemy = function (e, dmg, el, st, isDot, opts) {
            if (e === boss && !e.dead) {
              const before = e.hp, inv = e.invulnerable;
              const esEsp = Boolean(opts && opts.sinAtb === true) || bot === 'a';
              const r = origD.apply(this, arguments);
              if (!inv) {
                const dealt = before - e.hp;
                if (dealt > 0) {
                  totalDamage += dealt;
                  if (esEsp) specialDamage += dealt; else normalDamage += dealt;
                }
                if (viejo && opts && opts.sinAtb === true && !isDot) p.atb = Math.min(g.maxAtb, p.atb + 0.18);
              }
              return r;
            }
            return origD.apply(this, arguments);
          };
          g.killEnemy = function (e) {
            if (e === boss) { e.dead = true; vencedor = true; return; }
            return origK.apply(this, arguments);
          };
          g.arteLegendario = function () {
            if (viejo) g.shieldCooldownTimer = 0;
            return origA.apply(this, arguments);
          };
          const keys = g.keys;
          const mueve = (dx, dz, activo) => {
            keys.delete('KeyW'); keys.delete('KeyS'); keys.delete('KeyA'); keys.delete('KeyD');
            if (!activo) return;
            const l = Math.hypot(dx, dz) || 1;
            if (dx / l > 0.32) keys.add('KeyD'); else if (dx / l < -0.32) keys.add('KeyA');
            if (dz / l > 0.32) keys.add('KeyS'); else if (dz / l < -0.32) keys.add('KeyW');
          };
          const dirSegura = (hx, hz) => {
            const b = g.currentZone?.bounds; if (!b) return [hx, hz];
            const px = g.playerGroup.position.x, pz = g.playerGroup.position.z, m = 3;
            const nx = px + hx * m, nz = pz + hz * m;
            if (nx > b.minX + m && nx < b.maxX - m && nz > b.minZ + m && nz < b.maxZ - m) return [hx, hz];
            const cx = (b.minX + b.maxX) / 2 - px, cz = (b.minZ + b.maxZ) / 2 - pz, l = Math.hypot(cx, cz);
            return l > 0.2 ? [cx / l, cz / l] : [hx, hz];
          };
          const dt = 1 / 60;
          const iniReal = Date.now();
          g.paused = false;
          while (t < ${MAX_SIM} && !vencedor) {
            if ((Date.now() - iniReal) > ${MAX_REAL_MS}) { timeoutReal = true; break; }
            if (g.screen !== 'playing' || p.hp <= 0) { derrota = true; break; }
            if (p.hp < p.maxHp * 0.52) {
              if ((p.inventory.potion_major ?? 0) > 0) { g.useQuickItemSlot(0); pocionesMayores++; }
              else if ((p.inventory.potion_minor ?? 0) > 0) { g.useQuickItemSlot(1); pocionesMenores++; }
            }
            if (viejo) g.shieldCooldownTimer = 0;
            if (boss.dead) { vencedor = true; break; }
            const px = g.playerGroup.position.x, pz = g.playerGroup.position.z; px0 = px; pz0 = pz;
            const dx = boss.x - px, dz = boss.z - pz, dist = Math.hypot(dx, dz) || 1;
            // Esquiva cuando el golpe enemigo ya existe y está a punto de tocar (no antes, que el aguante se gasta)
            let peligro = null, urgencia = 99;
            for (const vx of g.vfxList) {
              if (!vx.fromEnemy || vx.hitIds.has('player') || vx.damage <= 0) continue;
              const vpx = vx.mesh.position.x, vpz = vx.mesh.position.z;
              const dvx = px - vpx, dvz = pz - vpz, d = Math.hypot(dvx, dvz) || 0.001;
              let u = 99;
              if (vx.expand) {
                const prog = 1 - vx.life / Math.max(0.01, vx.maxLife);
                const effR = vx.radius * (0.45 + prog * 0.65);
                if (d <= effR + 0.75) u = d - effR;
              } else if (Math.abs(vx.vx) + Math.abs(vx.vz) > 0.01) {
                const sp = Math.hypot(vx.vx, vx.vz);
                if (d <= vx.radius + 0.6 + sp * 0.14) u = (d - vx.radius - 0.6) / sp;
              } else if (d <= vx.radius + 0.75) u = d - vx.radius;
              if (u < urgencia) { urgencia = u; peligro = vx; }
            }
            const sobrecarga = boss.overloadTimer <= 0.08 && dist < 8.2;
            if ((peligro || sobrecarga) && !(g.invulnTimer > 0.28) && g.dodgeCooldown <= 0 && g.dodgeTimer <= 0) {
              let hx, hz;
              if (peligro && Math.hypot(peligro.vx, peligro.vz) > 5) {
                // proyectil radial del jefe: cruzar hacia el centro, donde el abanico ya se abrió
                hx = dx / dist; hz = dz / dist;
              } else {
                // tajo/onda del jefe: salir por la espalda de Sela, lejos del filo
                hx = -dx / dist; hz = -dz / dist;
              }
              [hx, hz] = dirSegura(hx, hz);
              g.playerFacing.set(hx, hz);
              g.performDodge();
              dodges++; ultimoDodgeT = t;
              retirarseHasta = t + 0.6;
            }
            const cuerpoJefe = [0.9, 1.45, 2.05][Math.max(0, Math.min(2, boss.phase - 1))];
            const distObjetivo = 3.05 + cuerpoJefe - 0.12;
            const distAtaque = 3.05 + cuerpoJefe - 0.02;
            const esTajo = boss.telegraph > 0 && (boss.telegraphType === 'weapon_slash' || boss.telegraphType === 'verdugo');
            const tajoCerca = esTajo && boss.telegraph <= 0.5;
            const huyeSobrecarga = boss.overloadTimer <= 1.0 && dist < 9.2;
            const retirada = t < retirarseHasta || g.perfectDodgeSlowMo > 0 || g.dodgeCooldown > 0.12 || tajoCerca || huyeSobrecarga;
            if (retirada) {
              const [rx, rz] = dirSegura(-dx / dist, -dz / dist); mueve(rx, rz, true);
            } else if (dist < distObjetivo - 0.45) {
              const [rx, rz] = dirSegura(-dx / dist, -dz / dist); mueve(rx, rz, true);
            } else mueve(dx, dz, dist > distObjetivo);
            if (!retirada && !boss.invulnerable && g.staggerBlock <= 0 && g.stoneTimer <= 0 && g.dodgeTimer <= 0) {
              if (bot === 'a' || bot === 'c') {
                if (!esTajo && g.attackCooldown <= 0 && g.arteCd <= 0 && g.playerRecoilTimer <= 0 && p.atb >= coste && (viejo || g.shieldCooldownTimer <= 0)) {
                  const atb0 = p.atb;
                  g.arteLegendario();
                  if (p.atb < atb0 - 1e-6 || g.arteCd > 0) {
                    casts++; if (t <= 60 + 1e-6) casts60++;
                    // algunos especiales desplazan a Sela (Corriente, Mil Facetas, Juicio): recupera distancia
                    retirarseHasta = Math.max(retirarseHasta, t + 0.8);
                  }
                }
              }
              if (bot === 'b' || bot === 'c') {
                if (g.attackCooldown <= 0 && g.playerRecoilTimer <= 0 && dist <= distAtaque) {
                  g.golpea(ataques % 5 === 4 ? 'f' : 'd');
                  ataques++;
                }
              }
            }
            hpAntes = p.hp;
            g.stepSimulation(dt);
            t += dt;
          }
          keys.clear();
          realMs = Date.now() - iniReal;
          hpRestante = Math.max(0, boss.hp);
          bossFase = boss.phase;
          bossFuria = Boolean(boss.furia);
          estadoSela = g.playerStatuses.map((s) => s.type);
        } finally {
          g.paused = true;
          if (origD) g.damageEnemy = origD;
          if (origK) g.killEnemy = origK;
          if (origA) g.arteLegendario = origA;
          if (origDP) g.damagePlayer = origDP;
          Math.random = rndOrig;
          limpiaEscena(g, boss);
        }
        const seg = +t.toFixed(2);
        return {
          kind, nivel: nivelReal, arma, bot, viejo, seed,
          seg, vence: vencedor, derrota, timeoutReal, realMs,
          totalDamage: Math.round(totalDamage), specialDamage: Math.round(specialDamage), normalDamage: Math.round(normalDamage),
          dps: +(t > 0 ? totalDamage / t : 0).toFixed(1),
          pctEspecial: +(totalDamage > 0 ? (specialDamage / totalDamage) * 100 : 0).toFixed(1),
          casts, casts60, hpRestante: Math.round(hpRestante), bossFase, bossFuria,
          bossHpPct: +(bossMaxHp > 0 ? (hpRestante / bossMaxHp) * 100 : 0).toFixed(1),
          selaHpFinal: Math.round(p.hp), selaMaxHp: Math.round(p.maxHp),
          pocionesMayores, pocionesMenores, estadoSela,
          hitsRecibidos, ultimoGolpe, detalleGolpes, ultimosGolpes, dodges, ri: bot,
        };
      };
      return { correr };
    })();
    return true;
  })()`);

  const filas = [];
  const filtro = process.env.FRENO_SOLO ? process.env.FRENO_SOLO.split(',').map((s) => s.trim()).filter(Boolean) : null;
  const filtroBot = process.env.FRENO_BOT ? process.env.FRENO_BOT.split(',').map((s) => s.trim()).filter(Boolean) : null;
  const filtroFase = process.env.FRENO_FASE ? process.env.FRENO_FASE.trim().toLowerCase() : null;
  const semillas = process.env.FRENO_SEMILLAS
    ? process.env.FRENO_SEMILLAS.split(',').map((s) => Number(s.trim())).filter(Number.isFinite)
    : [null];
  const fases = filtroFase === 'antes' ? [true] : filtroFase === 'despues' ? [false] : [true, false];
  const soloDetalle = process.env.FRENO_DETALLE === '1';
  for (const jefe of JEFES) {
    if (filtro && !filtro.includes(jefe.kind)) continue;
    for (const arma of jefe.armas) {
      if (filtro && filtro.length > 1 && !filtro.includes(arma)) continue;
      for (const [bot] of BOTS) {
        if (filtroBot && !filtroBot.includes(bot)) continue;
        for (const viejo of fases) {
          for (const seedArg of semillas) {
            const t0 = Date.now();
            const raw = await ev(`JSON.stringify(FRENO.correr(${JSON.stringify(jefe.kind)}, ${jefe.nivel}, ${JSON.stringify(arma)}, ${JSON.stringify(bot)}, ${viejo}, ${JSON.stringify(ARMADURA_PUNTO[jefe.kind])}, ${seedArg === null ? 'undefined' : seedArg}))`);
            const r = JSON.parse(raw);
            r.fase = viejo ? 'ANTES' : 'DESPUÉS';
            r.msTest = Date.now() - t0;
            filas.push(r);
            if (r.nivel !== jefe.nivel) { fallos++; console.log(' FALLO nivel', jefe.kind, 'esperado', jefe.nivel, 'real', r.nivel); }
            if (r.derrota) { fallos++; console.log(' FALLO derrota de Sela', jefe.kind, arma, bot, viejo, 'seed=' + r.seed, JSON.stringify({ t: r.seg, fase: r.bossFase, furia: r.bossFuria, hpJefePct: r.bossHpPct, hits: r.hitsRecibidos, dodges: r.dodges, pocM: r.pocionesMayores, pocm: r.pocionesMenores, est: r.estadoSela, det: soloDetalle ? r.ultimosGolpes : r.detalleGolpes })); }
            if (r.timeoutReal) { fallos++; console.log(' FALLO caso >60 s reales', jefe.kind, arma, bot, viejo, 'seed=' + r.seed); }
          }
        }
      }
    }
    console.log(`  medido ${jefe.nombre} (${jefe.armas.length} armas)`);
  }

  // Tabla literal
  const conSeed = semillas.length > 1 || semillas[0] !== null;
  console.log(`Jefe        Arma                     Bot       Fase    ${conSeed ? 'Seed      ' : ''}Seg     DPS    %Esp  Esp60 Hits Vence`);
  for (const r of filas) {
    console.log(
      `${r.kind.padEnd(11)} ${r.arma.replace('weapon.', '').padEnd(24)} ${r.bot.padEnd(8)} ${r.fase.padEnd(7)} ` +
      `${conSeed ? String(r.seed).padEnd(9) + ' ' : ''}` +
      `${(r.vence ? r.seg.toFixed(1) : '>' + r.seg.toFixed(1)).padStart(6)} ${r.dps.toFixed(0).padStart(7)} ${r.pctEspecial.toFixed(1).padStart(6)} ${String(r.casts60).padStart(5)} ${String(r.hitsRecibidos).padStart(4)} ${r.vence ? 'sí' : 'no'}`
    );
  }

  if (soloDetalle) {
    const modoRes = {
      total: filas.length,
      caidas: filas.filter((r) => r.derrota).length,
      vences: filas.filter((r) => r.vence).length,
      tiemposVence: filas.filter((r) => r.vence).map((r) => r.seg),
      tiemposCaida: filas.filter((r) => r.derrota).map((r) => r.seg),
    };
    console.log('RESUMEN_DETALLE ' + JSON.stringify(modoRes));
  }

  // Condiciones: en DESPUÉS, a) nunca gana más rápido que c); y en 60 s simulados no salen más de 7 especiales.
  const clave = (r) => `${r.kind}|${r.arma}|${r.fase}|${conSeed ? r.seed : 'base'}`;
  const porCaso = new Map();
  for (const r of filas) {
    const k = clave(r);
    if (!porCaso.has(k)) porCaso.set(k, {});
    porCaso.get(k)[r.bot] = r;
  }
  const fallosAC = [], fallosCasts = [], antesMax = { n: 0, donde: '' };
  let hayAC = false, hayAntes = false, hayDespues = false;
  for (const [k, v] of porCaso) {
    const r = v.a ?? v.b ?? v.c;
    if (r.fase === 'DESPUÉS') hayDespues = true;
    if (r.fase === 'ANTES') hayAntes = true;
    if (r.fase === 'DESPUÉS' && v.a && v.c) {
      hayAC = true;
      const a = v.a, c = v.c;
      const masRapido = a.vence && (!c.vence || a.seg < c.seg - 0.05);
      if (masRapido) fallosAC.push(`${k}: a=${a.seg}s c=${c.seg}s`);
    }
    for (const b of ['a', 'b', 'c']) {
      if (!v[b]) continue;
      if (v[b].fase === 'DESPUÉS' && v[b].casts60 > 7) fallosCasts.push(`${k} ${b}: ${v[b].casts60}`);
      if (v[b].fase === 'ANTES' && v[b].casts60 > antesMax.n) { antesMax.n = v[b].casts60; antesMax.donde = `${k} ${b}`; }
    }
  }
  if (hayAC) ok('DESPUÉS: solo R2 (a) nunca gana más rápido que mezclado (c)', fallosAC.length === 0, fallosAC.slice(0, 6));
  if (hayDespues) ok('DESPUÉS: en 60 s simulados no salen más de 7 especiales', fallosCasts.length === 0, fallosCasts.slice(0, 6));
  if (hayAntes) ok('ANTES: la simulación de la regla vieja sí supera 7 especiales en 60 s (control)', antesMax.n > 7, antesMax);
  ok('todos los casos terminan dentro de 60 s reales', filas.every((r) => r.msTest < 60000), filas.reduce((m, r) => Math.max(m, r.msTest), 0));
  ok('sin errores de consola', !logs.length, [...new Set(logs)].slice(0, 4));
  console.log(`RESULTADO especial_freno: ${fallos} fallos · ${filas.length} casos · máximo ${Math.max(...filas.map((r) => r.msTest))} ms por caso`);
} catch (e) {
  fallos++; console.log('ERROR', e.stack || e.message);
} finally {
  try { ch.kill(); srv.kill(); await w(350); limpiarPerfil(); } catch {}
  process.exit(fallos || logs.length ? 1 : 0);
}
