import { compruebaRush } from './bossRush';
import { guardaHeroina } from '../systems/storage';
import { playerEconomy } from '../systems/economy';
import * as THREE from 'three';
import { buildEquipmentAcquisitionPayload, buildItemAcquisitionPayload, buildWeaponAcquisitionPayload, EQUIPMENT } from '../data/items';
import { getActiveMainQuest, getActiveSideQuest, getPrioritizedQuest } from '../data/quests';
import { applyStatus, hasStatus } from '../systems/combat';
import { escalaNivel, NIVEL_MAX } from '../systems/nivel';
import { ponArma, refrescaHechizos } from '../systems/equipos';
import { calculateEquipmentIP, vidaMaxima } from '../systems/progression';
import { multVidaAscenso } from './ascenso';
import { clampCameraDistance, clampDofIntensity, clampFontScale, clampMusicVolume, clampPostFxLevel, clampSfxVolume, clampTimeScale, clampUiSfxVolume, clampVoiceVolume } from '../systems/storage';
import type { EstiloMundo } from '../data/estilos';
import type { ArmorId, AccessoryId, EndingId, MenuTabId, StatusType, WeaponId, ZoneId } from '../types';
import { inputProfile, type GameActionId, type PsButtonId } from '../systems/inputProfile';
import { BOSS_TALLA, colorJefe } from './comun';
import type { JuramentoGame } from '../main';

/** window.game: lo que usan las pruebas y la demo */

export function registerWindowGame(this: JuramentoGame): void {
  const self = this;
  window.game = {
    get state() {
      const defeated =
        (self.progress.bossesDefeated.centinela ? 1 : 0) +
        (self.progress.bossesDefeated.maren ? 1 : 0) +
        (self.progress.bossesDefeated.rey_ciego ? 1 : 0);
      const ab = self.getActiveBoss();
      const px = self.playerGroup.position.x, pz = self.playerGroup.position.z;
      const cercano = self.enemies.filter((e) => !e.dead).sort((a, b) => Math.hypot(a.x - px, a.z - pz) - Math.hypot(b.x - px, b.z - pz))[0] ?? null;
      const ref = ab ?? cercano;
      const diff = escalaNivel(ref?.nivel ?? 1);
      const comboBonusPct = self.hitComboCount >= 2 ? Math.min(40, self.hitComboCount * 4) : 0;
      return {
        screen: self.screen,
        score: self.progress.score,
        nivel: self.progress.level,
        xp: self.progress.xp,
        lives: Math.max(0, Math.ceil(self.progress.hp)),
        zone: self.progress.zone,
        hp: Math.ceil(self.progress.hp),
        maxHp: self.progress.maxHp,
        atb: Number(self.progress.atb.toFixed(2)),
        coins: self.progress.coins,
        millToll: self.progress.millToll,
        bossesDefeated: defeated,
        prioritizedQuestId: getPrioritizedQuest(self.progress)?.id ?? null,
        activeMainQuestId: getActiveMainQuest(self.progress)?.id ?? null,
        activeSideQuestId: getActiveSideQuest(self.progress)?.id ?? null,
        activeBoss: ab
          ? {
              name: ab.arch.name,
              nivel: ab.nivel,
              hp: Math.max(0, Math.ceil(ab.hp)),
              maxHp: ab.maxHp,
              atk: ab.scaledAtk,
              phase: ab.phase,
              weakness: ab.arch.weaknessLabel,
            }
          : null,
        enemy: cercano
          ? {
              name: cercano.arch.name,
              kind: cercano.arch.kind,
              nivel: cercano.nivel,
              hp: Math.max(0, Math.ceil(cercano.hp)),
              maxHp: cercano.maxHp,
              atk: cercano.scaledAtk,
            }
          : null,
        calidad: Number(self.calidad.toFixed(2)),
        attackReady: self.attackCooldown <= 0.02,
        cadena: self.cadena,
        player: {
          x: Number(self.playerGroup.position.x.toFixed(2)),
          y: Number(self.playerGroup.position.y.toFixed(2)),
          z: Number(self.playerGroup.position.z.toFixed(2)),
        },
        stormActive: self.stormActive,
        weather: self.weather,
        worldTimeHours: Number(self.progress.worldTimeHours.toFixed(2)),
        timePhase: self.getTimePhaseLabel(),
        timeScale: self.timeScale,
        fontScale: self.hud.getFontScale(),
        cameraDistance: self.cameraDistancePercent,
        dofIntensity: self.dofIntensityPercent,
        filmGrain: self.filmGrainLevel,
        chromaticAberration: self.chromaticAberrationLevel,
        audioMuted: self.audio.isMuted(),
        musicVolume: self.musicVolumePercent,
        voiceVolume: self.voiceVolumePercent,
        uiSfxEnabled: self.uiSfxEnabled,
        uiSfxVolume: self.uiSfxVolumePercent,
        sfxVolume: self.sfxVolumePercent,
        acquisitionPopupOpen: self.hud.isAcquisitionPopupOpen(),
        elementalAdvantageTimer: Number(self.frostDiscountTimer.toFixed(2)),
        perfectDodgeSlowMo: Number(self.perfectDodgeSlowMo.toFixed(2)),
        discoveredRooms: [...(self.progress.discoveredRooms ?? ['vado_ceniza'])],
        unlockedFastTravelPois: [...(self.progress.unlockedFastTravelPois ?? ['poi_vado_plaza'])],
        inputBindings: inputProfile.getProfileSnapshot().bindings,
        menuRepeatDelayMs: inputProfile.menu_repeat_delay_ms,
        shieldActiveTimer: Number(self.shieldActiveTimer.toFixed(2)),
        shieldCooldownTimer: Number(self.shieldCooldownTimer.toFixed(2)),
        shieldPoise: Math.round(self.shieldPoise),
        comboHits: self.hitComboCount,
        comboBonusPct,
        difficultyScale: diff.hpMult,
        equipmentIP: calculateEquipmentIP({
          atk: self.getStats().atk,
          mag: self.getStats().mag,
          def: self.getStats().def,
          hp: self.progress.maxHp,
          spd: Math.round(self.getStats().spd),
        }),
        maxAtb: self.maxAtb,
        npcPatrullan: self.npcPatrullan,
      };
    },
    sim(seconds: number) {
      const steps = Math.max(1, Math.round(seconds * 60));
      for (let i = 0; i < steps; i++) {
        self.stepSimulation(1 / 60);
      }
    },
    pause() {
      self.paused = true;
    },
    resume() {
      self.paused = false;
    },
    estiloMundo(id?: EstiloMundo) {
      return id ? self.cambiaEstilo(id) : self.estilo;
    },
    npcPatrullan(activo?: boolean) {
      if (activo !== undefined) self.setNpcPatrullan(activo);
      return self.npcPatrullan;
    },
    debugBoss(fase: number, accion?: string) {
      const b = self.enemies.find((e) => e.rig && !e.dead);
      if (!b) return null;
      if (fase && fase !== b.phase) {
        if (fase >= 2 && b.phase === 1) {
          b.maxHp = b.hp = b.maxHp * 2;
        }
        b.phase = fase as 1 | 2 | 3;
        b.talla = BOSS_TALLA[fase - 1];
        b.furia = false;
        self.vesteJefe(b);
      }
      if (accion === 'muerte') { b.phase = 3; b.invulnerable = false; b.phaseTransitionState = 'none'; }
      if (accion === 'arrodillado' || accion === 'muerte') { b.hp = 1; self.damageEnemy(b, 9999, 'crystal'); }
      else if (accion === 'furia') b.hp = b.maxHp * 0.149;
      else if (accion) {
        b.telegraph = 0.75;
        b.rigAviso = 0;
        b.rigEspera = undefined;
        b.cadena = 0;
        b.unblockableTelegraph = false;
        (b.telegraphRing.material as THREE.MeshBasicMaterial).color.setHex(colorJefe(b) ?? 0xff5a4a);
        b.telegraphType = accion as typeof b.telegraphType;
        if (accion === 'salto') b.salto = { x0: b.x, z0: b.z, tx: self.playerGroup.position.x, tz: self.playerGroup.position.z, dur: 0.75 };
      }
      return { furia: Boolean(b.furia), fase: b.phase, talla: +b.talla.toFixed(2), aviso: b.telegraph, tipo: b.telegraphType, cadena: b.cadena, roto: hasStatus(b.statuses, 'stagger'), x: b.x, z: b.z, vida: b.hp / b.maxHp, estados: b.statuses.map((s) => s.type), carga: Math.round(b.cargaArma ?? 0), transicion: b.phaseTransitionState ?? 'none' };
    },
    restoreHealth() {
      self.progress.hp = self.progress.maxHp;
    },
    nivel(n: number) {
      if (!Number.isFinite(n)) return;
      const maxAntes = self.progress.maxHp;
      self.progress.level = Math.max(1, Math.min(NIVEL_MAX, Math.round(n)));
      self.progress.xp = 0;
      self.progress.maxHp = vidaMaxima(
        self.progress.level,
        EQUIPMENT[self.progress.equippedArmor]?.hpBonus ?? 0,
        EQUIPMENT[self.progress.equippedAccessory]?.hpBonus ?? 0,
        multVidaAscenso(self.progress.equippedAccessory)
      );
      self.progress.hp = Math.max(
        self.progress.hp > 0 ? 1 : 0,
        Math.min(self.progress.maxHp, self.progress.hp + (self.progress.maxHp - maxAntes))
      );
      refrescaHechizos(self.progress);
    },
    equipa(weapon: WeaponId, armor?: ArmorId) {
      ponArma(self.progress, weapon);
      if (armor) self.progress.equippedArmor = armor;
      self.progress.maxHp = vidaMaxima(
        self.progress.level,
        EQUIPMENT[self.progress.equippedArmor]?.hpBonus ?? 0,
        EQUIPMENT[self.progress.equippedAccessory]?.hpBonus ?? 0,
        multVidaAscenso(self.progress.equippedAccessory)
      );
      if (self.progress.hp > 0) self.progress.hp = Math.max(1, Math.min(self.progress.hp, self.progress.maxHp));
      self.applyEquippedArmorSprite();
    },
    /** Combate de prueba contra el custodio de una zona, aunque ya este vencido */
    combate(zone: ZoneId, x: number, z: number) {
      self.progress.bossesDefeated = { centinela: false, maren: false, rey_ciego: false };
      self.progress.pendingBossDrops = [];
      self.progress.atb = 3;
      self.diferidos = [];
      self.loadZone(zone, x, z);
    },
    danoJefe(frac: number) {
      const b = self.getActiveBoss();
      if (b && !b.invulnerable) b.hp = Math.max(1, Math.min(b.hp, b.maxHp * frac));
    },
    /** Solo para medir en tools/pruebas */
    get interno(): unknown {
      return self;
    },
    get altar() {
      return self.altar;
    },
    cargaAtb() {
      self.progress.atb = self.maxAtb;
    },
    rush: { recuerda: () => guardaHeroina(self.snapshotProgress()), comprueba: () => compruebaRush(self) },
    monedas(n: number) {
      playerEconomy.setCoins(n);
    },
    teleport(zone: ZoneId, x = 0, z = 5.5) {
      self.loadZone(zone, x, z);
    },
    setFontScale(percent: number) {
      const clamped = clampFontScale(percent);
      self.hud.applyFontScale(clamped);
      self.persistSettings();
    },
    setCameraDistance(percent: number) {
      const clamped = clampCameraDistance(percent);
      self.cameraDistancePercent = clamped;
      self.hud.applyCameraDistance(clamped);
      self.persistSettings();
    },
    setDofIntensity(percent: number) {
      const clamped = clampDofIntensity(percent);
      self.dofIntensityPercent = clamped;
      self.postfx.setDofIntensity(clamped);
      self.hud.applyDofIntensity(clamped);
      self.persistSettings();
    },
    setFilmGrain(level: number) {
      const clamped = clampPostFxLevel(level);
      self.filmGrainLevel = clamped;
      self.postfx.setFilmGrain(clamped);
      self.hud.applyFilmGrain(clamped);
      self.persistSettings();
    },
    setChromaticAberration(level: number) {
      const clamped = clampPostFxLevel(level);
      self.chromaticAberrationLevel = clamped;
      self.postfx.setChromaticAberration(clamped);
      self.hud.applyChromaticAberration(clamped);
      self.persistSettings();
    },
    setTimeScale(scale: number) {
      const clamped = clampTimeScale(scale);
      self.timeScale = clamped;
      self.hud.applyTimeScale(clamped);
      self.persistSettings();
    },
    setWorldTime(hours: number) {
      if (!Number.isFinite(hours)) return;
      self.progress.worldTimeHours = ((hours % 24) + 24) % 24;
      self.updateQuartzStorm(0.016);
    },
    setMusicVolume(percent: number) {
      const clamped = clampMusicVolume(percent);
      self.musicVolumePercent = clamped;
      self.audio.setMusicVolume(clamped);
      self.hud.applyMusicVolume(clamped);
      self.persistSettings();
    },
    setVoiceVolume(percent: number) {
      const clamped = clampVoiceVolume(percent);
      self.voiceVolumePercent = clamped;
      self.audio.setVoiceVolume(clamped);
      self.hud.applyVoiceVolume(clamped);
      self.persistSettings();
    },
    setUiSfxEnabled(enabled: boolean) {
      self.uiSfxEnabled = Boolean(enabled);
      self.audio.setUiSfxEnabled(self.uiSfxEnabled);
      self.hud.applyUiSfxEnabled(self.uiSfxEnabled);
      self.persistSettings();
    },
    setUiSfxVolume(percent: number) {
      const clamped = clampUiSfxVolume(percent);
      self.uiSfxVolumePercent = clamped;
      self.audio.setUiSfxVolume(clamped);
      self.hud.applyUiSfxVolume(clamped);
      self.persistSettings();
    },
    setSfxVolume(percent: number) {
      const clamped = clampSfxVolume(percent);
      self.sfxVolumePercent = clamped;
      self.audio.setSfxVolume(clamped);
      self.hud.applySfxVolume(clamped);
      self.persistSettings();
    },
    getAudioMix() {
      return self.audio.getMixSnapshot();
    },
    previewAcquisitionPopup(id: string) {
      const payload =
        buildItemAcquisitionPayload(id) ??
        buildWeaponAcquisitionPayload(id as WeaponId) ??
        buildEquipmentAcquisitionPayload(id as ArmorId | AccessoryId);
      if (payload) {
        self.hud.enqueueAcquisitionPopup(payload);
      }
    },
    openMenuTab(tab: MenuTabId) {
      self.openMenu(tab, self.screen === 'title');
    },
    openMap() {
      self.openMenu('map', self.screen === 'title');
    },
    openShop(shopId: 'shop_vado' | 'shop_alto_sello') {
      self.openShop(shopId);
    },
    craftRecipe(recipeId: string) {
      return self.craftRecipe(recipeId);
    },
    prioritizeQuest(questId: string) {
      self.prioritizeQuest(questId);
    },
    previewEnding(endingId: EndingId) {
      self.screen = 'ending';
      self.updateTouchControls();
      self.audio.playBgm('title', 1200);
      self.audio.playEndingVoice(endingId);
      self.hud.showEnding(endingId, self.progress.score);
    },
    previewStatus(target: 'player' | 'boss' | 'enemy', status: StatusType, duration = 6.0) {
      if (target === 'player') {
        self.aplicaEstadoSela(status, duration);
      } else if (target === 'boss') {
        const boss = self.getActiveBoss();
        if (boss) {
          applyStatus(boss.statuses, status, duration);
          boss.statusParticles?.syncStatuses(boss.statuses);
          boss.statusParticles?.triggerTickBurst(status, 10);
        }
      } else {
        const en = self.enemies.find((e) => !e.dead);
        if (en) {
          applyStatus(en.statuses, status, duration);
          en.statusParticles?.syncStatuses(en.statuses);
          en.statusParticles?.triggerTickBurst(status, 6);
        }
      }
    },
    previewPerfectDodge() {
      const attacker = self.enemies.find((e) => !e.dead);
      self.triggerPerfectDodge(attacker);
    },
    previewDialogue(nodeId: string) {
      if (self.screen === 'title') {
        self.hud.showTitle(false);
      }
      self.openDialogue(nodeId);
    },
    getGlyphForAction(actionName: string) {
      return inputProfile.get_glyph_for_action(actionName as GameActionId);
    },
    getActionForButton(buttonId: string) {
      return inputProfile.get_action_for_button(buttonId as PsButtonId);
    },
  };
}
