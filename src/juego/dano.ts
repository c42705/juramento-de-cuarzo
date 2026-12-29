import { damageEnemy } from './danoEnemigo';
import { devuelveRingMat } from './efectos';
import { cancelaEscenaPuerta } from './puertaAltoSello';
export { damageEnemy };
import { t as _t } from '../i18n/index';
import { revisaMisiones } from './historia';
import { caeEnRush, caidaRush } from './bossRush';
import { tonoRival } from './bichos';
import { RADIO_ASCUA } from '../systems/ascuaVfx';
import { muestraLogoDerrota } from '../ui/hud/logos';
import * as THREE from 'three';
import { buildItemAcquisitionPayload, ITEMS } from '../data/items';
import { ZONE_META } from '../data/narrative';
import { isCustodianKind } from '../systems/audio';
import { applyStatus, hasStatus, type LiveEnemy } from '../systems/combat';
import { rollEnemyCoinDrop } from '../systems/economy';
import { BOTIN_POR_ZONA, ENEMY_LOOT_TABLES, RAREZAS } from '../systems/lootTable';
import { aguante, DANO_MAX, golpeRival, potencia, EXP, topeDanoComun } from '../systems/nivel';
import { subjefeDeZona } from '../data/subjefes';
import { claveDeMarcaLlave, tieneLlave } from './llaves';
import { getElementalMultiplier, getStatusDurationDefault, hasAmplifyingStatus } from '../systems/progression';
import { saveProgress } from '../systems/storage';
import { ESTADO_NUEVO_ENEMIGO } from '../systems/estados';
import type { ElementType, PendingBossDrop, StatusType } from '../types';
import { elementoDe } from '../data/combos';
import { NUM_ELEM } from '../systems/legendVfx';
import { liberaProyectil } from '../systems/proyectiles';
import { disposeObject } from '../world/scenery';
import { WEAPON_VFX_PROFILES, type ActiveVfx, empujarDeColisionadores } from './comun';
import { musicaDeZona } from './escena';
import { pierdeLlamaPorGolpe, alMorirAltar, alReiniciarAltar } from './altarHelado';
import type { JuramentoGame } from '../main';

/** Reparto de dano: a enemigos, a Sela, y muertes */

export function killEnemy(this: JuramentoGame, enemy: LiveEnemy): void {
  if (enemy.dead) return;
  const isMarked = hasStatus(enemy.statuses, 'marked');
  enemy.dead = true;
  if (enemy.rig) {
    enemy.agonia = 0;
    enemy.rig.cancelar();
    enemy.rig.caer();
    enemy.salto = undefined;
    enemy.statuses = [];
    enemy.statusParticles?.dispose();
    enemy.statusParticles = undefined;
    for (const m of [enemy.telegraphRing, enemy.parryTellRing, enemy.repulsionRing]) if (m) m.visible = false;
    this.fijaSlowMo(0.68);
    this.zoomGolpe = 1;
  } else if (enemy.bicho) {
    this.mataBicho(enemy, enemy.x - this.playerGroup.position.x);
  } else {
    enemy.statusParticles?.dispose();
    enemy.statusParticles = undefined;
    this.scene.remove(enemy.group);
    disposeObject(enemy.group);
  }
  if (enemy.arch.isBoss) {
    this.audio.stopCustodianPhaseVoice();
    this.syncArenaNpcsForBossBattle();
    // Neutraliza proyectiles/ondas del jefe derrotado para que no hieran a Sela tras la victoria
    for (let i = this.vfxList.length - 1; i >= 0; i--) {
      const v = this.vfxList[i];
      if (v.fromEnemy && v.owner === enemy) {
        this.vfxGroup.remove(v.mesh);
        if (!liberaProyectil(v.mesh) && !devuelveRingMat(v.mesh)) disposeObject(v.mesh);
        v.retirado = true;
        this.vfxList.splice(i, 1);
      }
    }
  }

  if (this.rush) { caeEnRush(this, enemy); return; }
  revisaMisiones(this, { que: 'derrota', tipo: enemy.arch.kind, zona: this.currentZone?.id ?? this.progress.zone });

  // los jefes sueltan una bolsa de verdad; los rivales de zonas altas, algo mas
  const droppedCoins = enemy.arch.isBoss ? 100 + enemy.nivel : enemy.esSubjefe ? (60 + enemy.nivel) * (enemy.nocturno ? 2 : 1) : Math.round(rollEnemyCoinDrop(enemy.arch.enemyTier, isMarked) * (1 + enemy.nivel / 90));
  this.progress.score += enemy.arch.score;

  const zoneId = this.currentZone?.id ?? this.progress.zone;
  const [dropX, dropZ] = this.puntoLibreDeBotin(enemy.x, enemy.z);
  const isNight = this.isNightTime() || ZONE_META[zoneId].isNight;

  // Physical CoinPickup drop on the ground (Sela must walk over them to collect)
  if (droppedCoins > 0) {
    this.spawnCoinDropCluster(dropX, dropZ, droppedCoins);
  }

  // LootTableResource drop rolls for regular/elite enemies (LEGENDARY strictly blocked)
  if (!enemy.arch.isBoss) {
    const table = ENEMY_LOOT_TABLES[enemy.arch.lootTier] ?? ENEMY_LOOT_TABLES.minor;
    const drops = table.generateLoot({ isNight, isMarked });
    const botinZona = BOTIN_POR_ZONA[zoneId];
    if (botinZona && Math.random() < botinZona.prob) {
      drops.push({
        itemId: botinZona.itemId,
        quantity: 1,
        rarity: ITEMS[botinZona.itemId].rarity,
        colorHex: RAREZAS[ITEMS[botinZona.itemId].rarity].hex,
      });
    }
    for (let i = 0; i < drops.length; i++) {
      const d = drops[i];
      const jitterX = i === 0 ? 0 : (Math.random() - 0.5) * 1.4;
      const jitterZ = i === 0 ? 0 : (Math.random() - 0.5) * 1.4;
      this.spawnWorldLootDrop({
        x: dropX + jitterX,
        z: dropZ + jitterZ,
        itemId: d.itemId,
        quantity: d.quantity,
        colorHex: d.colorHex,
      });
    }
  }

  if (enemy.arch.kind === 'centinela') {
    this.progress.bossesDefeated.centinela = true;
    this.progress.centinelaEnfurecido = false;
    this.progress.barreraVegaAbierta = true;
    const zv = this.currentZone;
    if (zv && zv.id === 'vega_cuarzo') {
      zv.colliders = zv.colliders.filter((c) => c.id !== 'barrera_vega');
      zv.interactables = zv.interactables.filter((i) => i.accion !== 'barrera_vega');
      zv.group.traverse((o) => { if (o.userData?.barreraVega) o.visible = false; });
    }
    const drop: PendingBossDrop = {
      id: 'drop_centinela',
      custodian: 'centinela',
      zone: zoneId,
      x: dropX,
      z: dropZ,
      get label() { return _t('combate.recoger_reliquia_del_centinela_filo'); },
      colorHex: 0xffb347,
      iconPath: 'assets/icons/weapon_sun_edge.png',
      itemIds: [],
      weaponId: 'weapon.sun_edge',
      armorId: 'armor.sentinel_cuirass',
    };
    if (!this.progress.pendingBossDrops.some((d) => d.id === drop.id)) {
      this.progress.pendingBossDrops.push(drop);
      this.spawnBossDropMesh(drop);
    }
    this.progress.journalNotes.push(
      _t('combate.centinela_de_cuarzo_derrotado_la')
    );
    this.hud.toast(_t('combate.centinela_derrotado_recoge_su_reliquia'), 3.8);
    this.audio.playCustodianVoice('centinela', 'death', enemy.phase);
    this.audio.playBgm(musicaDeZona(this.progress.zone), 1600);
  } else if (enemy.arch.kind === 'maren') {
    this.progress.bossesDefeated.maren = true;
    const drop: PendingBossDrop = {
      id: 'drop_maren',
      custodian: 'maren',
      zone: zoneId,
      x: dropX,
      z: dropZ,
      get label() { return _t('combate.recoger_esquirla_del_sello_y'); },
      colorHex: 0x72e8ff,
      iconPath: ITEMS.shard_half_maren.icon,
      itemIds: ['shard_half_maren'],
      armorId: 'armor.frost_mantle',
    };
    if (!this.progress.pendingBossDrops.some((d) => d.id === drop.id)) {
      this.progress.pendingBossDrops.push(drop);
      this.spawnBossDropMesh(drop);
    }
    this.progress.journalNotes.push(
      _t('combate.maren_nodriza_de_la_sima')
    );
    this.hud.toast(_t('combate.maren_derrotada_recoge_la_esquirla'), 3.8);
    this.audio.playCustodianVoice('maren', 'death', enemy.phase);
    this.audio.playBgm(musicaDeZona(this.progress.zone), 1600);
  } else if (enemy.arch.kind === 'rey_ciego') {
    this.progress.bossesDefeated.rey_ciego = true;
    const drop: PendingBossDrop = {
      id: 'drop_rey_ciego',
      custodian: 'rey_ciego',
      zone: zoneId,
      x: dropX,
      z: dropZ,
      get label() { return _t('combate.recoger_corona_del_rey_ciego'); },
      colorHex: 0xd896ff,
      iconPath: ITEMS.blind_king_crown.icon,
      itemIds: ['blind_king_crown'],
      armorId: 'armor.eternal_regalia',
    };
    if (!this.progress.pendingBossDrops.some((d) => d.id === drop.id)) {
      this.progress.pendingBossDrops.push(drop);
      this.spawnBossDropMesh(drop);
    }
    this.progress.journalNotes.push(
      _t('combate.el_rey_ciego_derrotado_recoge')
    );
    this.hud.toast(_t('combate.el_rey_ciego_cae_recoge'), 4.0);
    this.audio.playCustodianVoice('rey_ciego', 'death', enemy.phase);
    this.audio.playBgm(musicaDeZona(this.progress.zone), 1600);
  } else {
    this.hud.toast(`${enemy.arch.name} derrotado`, 1.5);
  }

  if (enemy.arch.isBoss || enemy.esSubjefe) muestraLogoDerrota();
  const subCaido = enemy.esSubjefe ? subjefeDeZona(zoneId) : undefined;
  if (enemy.esSubjefe && subCaido) {
    this.progress.subjefesVencidos[subCaido.fragmento] = true;
    this.progress.subjefeCayo[subCaido.fragmento] = this.progress.horasMundo;
    const fragSello = subCaido.fragmento as 'garza' | 'mastin' | 'confesor';
    const claveLlave = subCaido.llave ? claveDeMarcaLlave(subCaido.llave) : undefined;
    if (
      (!subCaido.llave && !this.progress.fragmentos?.[fragSello]) ||
      (claveLlave && !tieneLlave(this.progress, claveLlave))
    ) {
      this.hud.toast(_t('fragmentos.derrotado_aviso', { p0: enemy.arch.name }), 3.5);
    } else {
      this.hud.toast(`${enemy.arch.name} derrotado`, 2.4);
    }
    if (enemy.nocturno) {
      this.progress.inventory.vein_core = (this.progress.inventory.vein_core ?? 0) + 1;
      this.hud.enqueueAcquisitionPopup(buildItemAcquisitionPayload('vein_core'));
    }
    this.audio.playBgm(musicaDeZona(zoneId), 1600);
  }
  const xp = enemy.esSubjefe
    ? EXP.subjefe(enemy.nivel, Boolean(subCaido?.llave)) * (enemy.nocturno ? 2 : 1)
    : enemy.arch.isBoss
    ? EXP.custodio(enemy.nivel)
    : EXP.comun(enemy.nivel);
  this.ganaExperiencia(xp);

  this.refreshQuestMarkers();
  void saveProgress(this.snapshotProgress());
}

function reintentoDerrota(this: JuramentoGame): void {
  if (this.rush) { caidaRush(this); return; }
  this.resetCombatState(true);
  this.progress.hp = this.progress.maxHp;
  this.progress.atb = 1.5;
  // El Centinela enfurecido vuelve a la barrera; las astillas gastadas no se devuelven
  this.progress.centinelaEnfurecido = false;
  this.screen = 'playing';
  this.updateTouchControls();
  if (this.progress.zone === 'altar_helado') {
    alReiniciarAltar(this, false);
    this.loadZone('altar_helado', 0, 17);
  } else {
    this.loadZone('vado_ceniza', 0, 5.5);
  }
}

/** Muestra la pantalla de derrota cuando ya ha terminado la caida de Sela. */
export function muestraDerrota(this: JuramentoGame): void {
  this.caidaMuerte = 0;
  this.derrotaPedida = false;
  const ascuas = this.progress.inventory.resurrection_ember ?? 0;
  if (ascuas > 0) this.hud.showCaida(ascuas, () => renaceConAscua.call(this), () => reintentoDerrota.call(this));
  else if (this.rush) caidaRush(this);
  else this.hud.showGameOver(true, () => reintentoDerrota.call(this));
}

/** Lo que dura la escena de la luz antes de devolver el mando, y el campo que queda despues */
const RENACER_S = 2.7, CAMPO_S = 5;

/** El jugador acepta el ascua: luz, plumas y estrellas; Sela se levanta con el 30 % de la vida y las barras de sus tres equipos llenas. */
function renaceConAscua(this: JuramentoGame): void {
  const p = this.progress;
  if (this.screen !== 'gameover' || (p.inventory.resurrection_ember ?? 0) <= 0) return;
  const deEspaldas = this.rig.busy === 'caidaAtras';
  p.inventory.resurrection_ember -= 1;
  this.resetCombatState(true);
  p.hp = Math.max(1, Math.round(p.maxHp * 0.3));
  p.atb = this.maxAtb;
  for (const e of p.equipos) e.atb = this.maxAtb;
  this.lastAtbSegment = this.maxAtb;
  this.renacer = RENACER_S;
  this.campoAscua = CAMPO_S;
  this.rig.play(deEspaldas ? 'levantaAtras' : 'levanta');
  this.ascua.empieza();
  this.audio.suena('resurreccion', { volume: 1, rate: 1, minGapMs: 40 }, () => this.audio.sfx('heal'));
  const o = this.playerGroup.position;
  this.vfxParticles.flash(o.x, 2.4, o.z, 0xffe2a0, 34, 1.6);
  void saveProgress(this.snapshotProgress());
}

/** Nadie cabe dentro del campo del ascua */
function apartaRivales(g: JuramentoGame, dt: number): void {
  const o = g.playerGroup.position;
  for (const e of g.enemies) {
    if (e.dead) continue;
    const dx = e.x - o.x, dz = e.z - o.z, d = Math.hypot(dx, dz), falta = RADIO_ASCUA + 0.35 - d;
    if (falta <= 0) continue;
    const paso = Math.min(falta, dt * 11), nx = d > 0.05 ? dx / d : g.rig.side, nz = d > 0.05 ? dz / d : 0;
    [e.x, e.z] = empujarDeColisionadores(g.currentZone, e.x + nx * paso, e.z + nz * paso, 0.4);
    e.group.position.x = e.x;
    e.group.position.z = e.z;
  }
}

/** Escena de la resurreccion (el mundo parado) y, despues, campo de fuerza que aparta a los rivales. rawDt: segundos reales */
export function tickAscua(this: JuramentoGame, rawDt: number): void {
  if (this.renacer > 0) {
    this.renacer -= rawDt;
    this.rig.update(rawDt, 0, false);
    this.impactVfx.update(rawDt);
    if (this.renacer < RENACER_S - 1.2) apartaRivales(this, rawDt);
    if (this.renacer <= 0) {
      this.renacer = 0;
      this.screen = 'playing';
      this.updateTouchControls();
      this.spawnWorldFloatingText(this.playerGroup.position.x, 2.2, this.playerGroup.position.z, `+${this.progress.hp}`, 'cura');
    }
  } else if (this.campoAscua > 0 && this.screen === 'playing' && !this.hud.isAcquisitionPopupOpen()) {
    this.campoAscua = Math.max(0, this.campoAscua - rawDt);
    this.invulnTimer = Math.max(this.invulnTimer, Math.min(0.1, this.campoAscua));
    apartaRivales(this, rawDt);
  } else if (this.screen !== 'playing') return; // en menus o dialogos el campo espera
  this.ascua.update(rawDt, this.campoAscua);
}

export function damagePlayer(this: JuramentoGame,
  rawDmg: number,
  applyStatusType?: StatusType,
  srcX?: number,
  srcZ?: number,
  attacker?: LiveEnemy,
  unblockable = false,
  castigoRecibido?: number,
  extraStatusType?: StatusType
): void {
  if (this.screen !== 'playing' || this.invulnTimer > 0 || this.caidaMuerte > 0 || this.practica) return;
  const danoBase = rawDmg;

  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;

  // 1. Perfect Parry (timed shield activation within 0.28s): 0 damage, stagger attacker, +0.65 ATB!
  // Anti-OP: Unstoppable red attacks CANNOT be parried or blocked by the shield!
  if (this.parryWindowTimer > 0 && !unblockable) {
    this.parryWindowTimer = 0;
    this.invulnTimer = 0.45;
    this.hitstopTimer = 0.065;
    this.shakeTimer = 0.22;
    this.playerFlashTimer = 0.22;
    this.playerFlashColor = 0xfff2a8;
    this.progress.atb = Math.min(this.maxAtb, this.progress.atb + 0.65);
    this.audio.suena('desvio', { volume: 0.95, rate: 1.25, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('block', { volume: 0.95, rate: 1.25 }));
    this.audio.suena('critico', { volume: 0.85, rate: 1.18, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('crit', { volume: 0.85, rate: 1.18 }));
    this.triggerHaptic(0.75, 100);
    // Desvio: la hoja sube, el escudo estalla hacia fuera y el tiempo se frena un instante
    const pdx = (srcX ?? px + this.rig.side) - px, pdz = (srcZ ?? pz) - pz, pd = Math.max(0.001, Math.hypot(pdx, pdz)), ladoP = pdx >= 0 ? 1 : -1;
    this.rig.side = ladoP;
    this.rig.play('riposte');
    this.contraTimer = 0.75; // atacar ahora es un contragolpe
    this.escudo.parry();
    this.blockActive = false;
    this.shieldActiveTimer = 0;
    this.shieldCooldownTimer = 1.2; // acertar el parry casi no cuesta escudo
    this.fijaSlowMo(0.56);
    this.impactVfx.crescent(px + ladoP * 0.3, 1.1, pz + 0.12, ladoP, 1.7, -0.9, 1.5, 0xffd873);
    this.impactVfx.burst(px + (pdx / pd) * 0.8, 1.15, pz + (pdz / pd) * 0.8 + 0.2, 1.35, 0xffd070);
    this.impactVfx.shatter(px + (pdx / pd) * 0.7, 1.0, pz + (pdz / pd) * 0.7, pdx / pd, pdz / pd, 14, 0xffe9b0);
    this.vfxParticles.burst(px, 1.2, pz, 0xffe9b0, 14, { speed: 6.5, upward: 3.0, life: 0.4 });
    attacker?.rig?.herir(ladoP, 1.4);
    attacker?.bicho?.rig.herir(ladoP, 1.4);
    this.spawnWorldFloatingText(px, 1.9, pz, _t('combate.parry_perfecto'), 'parry');
    if (attacker && !attacker.dead) {
      applyStatus(attacker.statuses, 'stagger', 3.0);
      if (attacker.arch.kind === 'confesor_pendulo' && attacker.ultimoAtaque === 'pendulo') {
        attacker.staggerGauge = 100;
        attacker.bicho?.rig.cancelar();
        this.audio.suena('confesor_rebote', { volume: 0.9, rate: 1, jitter: 0.04, minGapMs: 40 }, () => this.audio.sfx('block', { volume: 0.9 }));
      }
      if (isCustodianKind(attacker.arch.kind)) {
        this.audio.playCustodianVoice(attacker.arch.kind, 'hurt', attacker.phase);
      }
      const adx = attacker.x - px;
      const adz = attacker.z - pz;
      const ad = Math.max(0.001, Math.hypot(adx, adz));
      attacker.kbVx += (adx / ad) * 8.5;
      attacker.kbVz += (adz / ad) * 8.5;
    }
    this.hud.toast(_t('combate.parry_perfecto_0_65_atb'), 1.8);
    return;
  }

  pierdeLlamaPorGolpe(this);

  // 2. Escudo de Cuarzo Skill (8s max + cooldown + poise drain; cannot block red/unblockable attacks!)
  const golpe = attacker ? golpeRival(attacker.nivel, this.progress.level) : castigoRecibido;
  rawDmg *= golpe ?? 1;
  const stats = this.getStats();
  let dmg = Math.max(4, Math.round(rawDmg - stats.def * 0.65 * (golpe ? aguante(this.progress.level) : 1)));
  // Suelo de 6 golpes para un comun a la altura de Sela (equipo normal del tramo); los jefes no tienen tope
  if (attacker && !attacker.arch.isBoss && !attacker.esSubjefe && attacker.nivel <= this.progress.level + 1) {
    dmg = Math.min(dmg, topeDanoComun(this.progress.maxHp));
  }
  if (hasStatus(this.playerStatuses, 'marked')) {
    dmg = Math.round(dmg * 1.2);
  }
  if (this.blockActive && !unblockable) {
    const poiseDrain = attacker?.arch.isBoss || danoBase >= 22 ? 34 : 20;
    this.shieldPoise = Math.max(0, this.shieldPoise - poiseDrain);
    dmg = Math.max(2, Math.round(dmg * 0.3));
    this.invulnTimer = 0.4;
    this.shakeTimer = 0.14;
    this.playerFlashTimer = 0.16;
    this.playerFlashColor = 0x72e0ee;
    this.audio.suena('bloqueo', { volume: 0.88, rate: 0.95, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('block', { volume: 0.88, rate: 0.95 }));
    this.triggerHaptic(0.5, 70);
    this.escudo.golpe(this.shieldPoise);
    this.rig.play('encaja');
    this.impactVfx.dust(px, pz, srcX !== undefined && srcX > px ? -1 : 1, 3);
    this.vfxParticles.burst(px + Math.sign((srcX ?? px) - px) * 0.7, 1.1, pz, 0x9ef4ff, 12, { speed: 5, upward: 2.2, life: 0.32 });
    if (srcX !== undefined && srcZ !== undefined) {
      const dx = px - srcX;
      const dz = pz - srcZ;
      const d = Math.max(0.001, Math.hypot(dx, dz));
      this.playerKbVx += (dx / d) * 4.5;
      this.playerKbVz += (dz / d) * 4.5;
    }
    this.progress.hp = Math.max(1, this.progress.hp - dmg);
    if (this.shieldPoise <= 0) {
      // Shield Guard Break! Ends shield early, triggers full cooldown, applies brief stagger
      this.deactivateShield(true);
      this.escudo.romper();
      this.impactVfx.shatter(px, 1.0, pz, this.rig.side, 0, 20, 0x9ef4ff);
      this.aplicaEstadoSela('stagger', 1.25);
      this.playerRecoilTimer = 0.45;
      this.audio.playSwordSfx('blam', { volume: 0.9, rate: 0.78 }, 'escudo_roto');
      this.spawnWorldFloatingText(px, 1.9, pz, _t('combate.escudo_quebrado'), 'guard-break');
      this.hud.toast(_t('combate.escudo_quebrado_por_postura_agotada'), 2.0);
    } else {
      this.spawnWorldFloatingText(px, 1.75, pz, `BLOQUEO -${dmg}`, 'block');
    }
    return;
  }

  if (this.blockActive && unblockable) {
    this.deactivateShield(true);
    this.escudo.romper();
    this.audio.suena('escudo_roto');
    this.spawnWorldFloatingText(px, 2.0, pz, _t('combate.ataque_imparable'), 'guard-break');
    this.hud.toast(_t('combate.ataque_rojo_imparable_el_escudo'), 1.9);
  }

  // 3. Direct Hit on Sela: resets active combo, knockback, pain vocal, blood particles, floating red number!
  this.hitComboCount = 0;
  this.hitComboTimer = 0;
  this.progress.hp = Math.max(0, this.progress.hp - dmg);
  this.invulnTimer = 0.65;
  this.shakeTimer = 0.22;
  this.playerFlashTimer = 0.2;
  this.playerFlashColor = 0xff3b42;
  this.rig.play('hurt');
  this.impactVfx.burst(px, 1.0, pz + 0.3, 2.0, 0xff7a3a);
  this.audio.suena('impacto', { volume: 0.68, rate: 0.72, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('hit', { rate: 0.72, volume: 0.68 }));
  this.audio.playSelaHurt();
  this.triggerHaptic(0.8, 120);
  this.spawnWorldFloatingText(px, 1.75, pz, `-${dmg}`, 'player-hit');

  let kbDirX = -this.playerFacing.x;
  let kbDirZ = -this.playerFacing.y;
  if (srcX !== undefined && srcZ !== undefined) {
    const dx = px - srcX;
    const dz = pz - srcZ;
    const d = Math.max(0.001, Math.hypot(dx, dz));
    kbDirX = dx / d;
    kbDirZ = dz / d;
  }
  this.playerKbVx += kbDirX * 8.2;
  this.playerKbVz += kbDirZ * 8.2;

  this.vfxParticles.bloodBurst(px, 1.1, pz, kbDirX, kbDirZ, 18, 1.05);
  this.vfxParticles.burst(px, 1.1, pz, 0xff5a5a, 12, { speed: 4.2, upward: 2.2, life: 0.35 });
  this.vfxParticles.flash(px, 1.5, pz, 0xff4655, 28, 0.2);

  if (applyStatusType && applyStatusType !== 'haste') {
    this.aplicaEstadoSela(applyStatusType, applyStatusType === 'stagger' ? 2.0 : 5.0);
  }
  if (attacker) {
    const nuevo = ESTADO_NUEVO_ENEMIGO[attacker.arch.kind];
    if (nuevo && Math.random() < nuevo.prob) this.aplicaEstadoSela(nuevo.estado);
  }
  if (extraStatusType) this.aplicaEstadoSela(extraStatusType);

  if (this.progress.hp <= 0) {
    {
      // Golpe pesado de custodio (imparable, verdugo, tajo cargado, nova, pisoton o mas daño que su golpe normal): cae de espaldas
      const cust = Boolean(attacker && isCustodianKind(attacker.arch.kind));
      const fase = attacker?.phase ?? 1, multFase = fase === 3 ? 1.28 : fase === 2 ? 1.15 : 1;
      const normal = (attacker?.scaledAtk ?? 0) * multFase;
      const pesado = cust && (unblockable || danoBase > normal * 1.02);
      const accion = pesado ? 'caidaAtras' : 'caida';
      this.rig.play(accion);
      this.caidaMuerte = Math.min(1.1, this.rig.total(accion));
      this.derrotaPedida = false;
      this.audio.suena('derrota');
      this.screen = 'gameover';
      this.updateTouchControls();
      this.hud.endingActionCb = () => reintentoDerrota.call(this);
      cancelaEscenaPuerta(this);
      if ((this.progress.inventory.resurrection_ember ?? 0) <= 0) alMorirAltar(this);
    }
  }
}
