import { t as _t } from './i18n/index';
import { compruebaRush, empiezaRush, sale as saleRush, type Rush } from './juego/bossRush';
import { alVolverAlTitulo } from './juego/altarHelado';
import type { Marca } from './juego/nocturnos';
import { empiezaTutorial, type Practica } from './juego/practica';
import * as THREE from 'three';
import { aperturaActiva, reproduceApertura } from './ui/apertura';
import { SelaRig } from './systems/selaRig';
import { ImpactVfx } from './systems/impactVfx';
import { setTouchControls } from '@pillowfort/web-kit/platform';
import { GameAudio } from './systems/audio';
import { aplicaHtml, esIdiomaVisible, idiomaActual, idiomaInicial, setIdioma } from './i18n';
import type { LiveEnemy } from './systems/combat';
import { playerEconomy } from './systems/economy';
import { createPostFx, type PostFxRig } from './systems/postfx';
import { bindAutoSave, saveProgress, clampCameraDistance, clampDofIntensity, clampFontScale, clampMusicVolume, clampPostFxLevel, clampSfxVolume, clampTimeScale, clampUiSfxVolume, clampVoiceVolume, clearProgress, createDefaultProgress, loadProgress, loadSettings, saveSettings } from './systems/storage';
import { StatusParticleRig, type StatusParticleTextures } from './systems/statusParticles';
import { ESTILO_INICIAL, type EstiloMundo } from './data/estilos';
import { NPC_PATRULLAN } from './data/npcPatrulla';
import { ParticleVfxSystem } from './systems/vfx';
import { AscuaVfx } from './systems/ascuaVfx';
import { ShieldVfx } from './systems/shieldVfx';
import type { PendingBossDrop, PersistentProgress, PostFxLevel, ScreenMode, StatusInstance, WeatherType } from './types';
import { GameHUD } from './ui/hud';
import type { Pulso } from './data/combos';
import { LegendVfx } from './systems/legendVfx';
import { creaProyectil, liberaProyectil } from './systems/proyectiles';
import { ComboGuia } from './ui/comboGuia';
import { BotonArte } from './ui/botonArte';
import { estadoFundido, transicionZona } from './ui/fundido';
import { inputProfile } from './systems/inputProfile';
import type { BuiltZone, SharedTextures } from './world/zones';
import { Scenery, disposeObject, warningTexture } from './world/scenery';
import { type ActiveVfx, type DashAfterimage, type QuestMarkerEntry, GROUNDED_BILLBOARD_Q } from './juego/comun';
import * as escena from './juego/escena';
import * as misiones from './juego/misiones';
import * as botin from './juego/botin';
import * as entrada from './juego/entrada';
import * as combateSela from './juego/combateSela';
import * as dano from './juego/dano';
import * as enemigos from './juego/enemigos';
import * as custodios from './juego/custodios';
import * as bichos from './juego/bichos';
import * as efectos from './juego/efectos';
import * as menus from './juego/menus';
import * as simulacion from './juego/simulacion';
import * as consola from './juego/consola';
import * as mazmorra from './juego/mazmorra';
import * as npcs from './juego/npcs';
import * as estadosSela from './juego/estadosSela';

import type { JuramentoGame } from './main';
export async function boot(this: JuramentoGame): Promise<void> {
    setIdioma(idiomaInicial());
    aplicaHtml();
    this.initRenderer();
    this.initLightsAndParticles();
    this.vfxParticles = new ParticleVfxSystem(this.scene);
    this.magia.hojas.vfx = this.vfxParticles;
    this.scene.add(this.questMarkersGroup);
    this.scene.add(this.bossDropsGroup);
    this.scene.add(this.coinPickupsGroup);

    this.hud = new GameHUD({
      onStartNew: () => { if (this.textures && !this.startingGame && !aperturaActiva()) void reproduceApertura().then(() => this.startGame(true)); },
      onContinue: () => void this.startGame(false),
      onOpenTitleOptions: () => {
        this.audio.uiSfx('confirm', 1.0, 'menu_abrir');
        this.openMenu('system', true);
      },
      onAttack: () => { if (this.screen === 'playing' && estadoFundido() === 'salir') return; this.performMeleeCombo(); },
      onChargedAttack: () => { if (this.screen === 'playing' && estadoFundido() === 'salir') return; this.performChargedAttack(); },
      onDodge: () => { if (this.screen === 'playing' && estadoFundido() === 'salir') return; this.performDodge(); },
      onBlock: () => { if (this.screen === 'playing' && estadoFundido() === 'salir') return; this.triggerBlockParry(); },
      onCastSpell: (slot) => { if (this.screen === 'playing' && estadoFundido() === 'salir') return; this.castSpellSlot(slot); },
      onUseQuickItem: (slot) => { if (this.screen === 'playing' && estadoFundido() === 'salir') return; this.useQuickItemSlot(slot); },
      onCambiaEquipo: () => { if (this.screen === 'playing' && estadoFundido() === 'salir') return; this.cambiaDeEquipo(1); },
      onBossRush: () => { if (this.textures && !aperturaActiva()) void empiezaRush(this, this.hud.btnContinue.style.display !== 'none'); },
      onSaleRush: () => { this.closeMenu(false); saleRush(this); },
      onTutorialArmas: () => { this.closeMenu(false); empiezaTutorial(this); },
      onEligeEquipo: (i) => { if (this.screen === 'playing' && estadoFundido() === 'salir') return; this.eligeEquipo(i); },
      onInteractClick: () => this.triggerInteract(),
      onOpenMenu: (tab) => {
        if (this.screen === 'playing' && estadoFundido() === 'salir') return;
        this.audio.uiSfx('confirm', 1.0, 'menu_abrir');
        this.openMenu(tab);
      },
      onCloseMenu: () => this.closeMenu(),
      onToggleMute: () => this.audio.toggleMute(),
      isMuted: () => this.audio.isMuted(),
      onUiSfx: (kind) => this.audio.uiSfx(kind),
      onUiPopupChime: () => this.audio.playUiPopupChime(),
      onMusicVolumeChange: (percent) => {
        const clamped = clampMusicVolume(percent);
        this.musicVolumePercent = clamped;
        this.audio.setMusicVolume(clamped);
        this.hud.applyMusicVolume(clamped);
        this.persistSettings();
      },
      onVoiceVolumeChange: (percent) => {
        const clamped = clampVoiceVolume(percent);
        this.voiceVolumePercent = clamped;
        this.audio.setVoiceVolume(clamped);
        this.hud.applyVoiceVolume(clamped);
        this.persistSettings();
      },
      onUiSfxEnabledChange: (enabled) => {
        this.uiSfxEnabled = Boolean(enabled);
        this.audio.setUiSfxEnabled(this.uiSfxEnabled);
        this.hud.applyUiSfxEnabled(this.uiSfxEnabled);
        this.persistSettings();
      },
      onUiSfxVolumeChange: (percent) => {
        const clamped = clampUiSfxVolume(percent);
        this.uiSfxVolumePercent = clamped;
        this.audio.setUiSfxVolume(clamped);
        this.hud.applyUiSfxVolume(clamped);
        this.persistSettings();
      },
      onSfxVolumeChange: (percent) => {
        const clamped = clampSfxVolume(percent);
        this.sfxVolumePercent = clamped;
        this.audio.setSfxVolume(clamped);
        this.hud.applySfxVolume(clamped);
        this.persistSettings();
      },
      onPreviewVoice: () => this.audio.playVoicePreview(),
      onPreviewSfx: () => this.audio.playSfxPreview(),
      onResetAudioMix: () => {
        this.musicVolumePercent = 75;
        this.voiceVolumePercent = 90;
        this.uiSfxEnabled = true;
        this.uiSfxVolumePercent = 85;
        this.sfxVolumePercent = 80;
        this.audio.setMusicVolume(75);
        this.audio.setVoiceVolume(90);
        this.audio.setUiSfxEnabled(true);
        this.audio.setUiSfxVolume(85);
        this.audio.setSfxVolume(80);
        this.hud.applyMusicVolume(75);
        this.hud.applyVoiceVolume(90);
        this.hud.applyUiSfxEnabled(true);
        this.hud.applyUiSfxVolume(85);
        this.hud.applySfxVolume(80);
        this.persistSettings();
      },
      onEquiparDesdeAviso: (id) => this.abreEquipoCon(id),
      onAcquisitionPopupStateChange: (open) => {
        if (open) {
          this.keys.clear();
          this.attackHeld = false;
          this.blockActive = false;
          this.chargeTime = 0;
        }
        this.updateTouchControls();
      },
      onFontScaleChange: (percent) => {
        const clamped = clampFontScale(percent);
        this.hud.applyFontScale(clamped);
        this.persistSettings();
      },
      onCameraDistanceChange: (percent) => {
        const clamped = clampCameraDistance(percent);
        this.cameraDistancePercent = clamped;
        this.hud.applyCameraDistance(clamped);
        this.persistSettings();
      },
      onDofIntensityChange: (percent) => {
        const clamped = clampDofIntensity(percent);
        this.dofIntensityPercent = clamped;
        this.postfx.setDofIntensity(clamped);
        this.hud.applyDofIntensity(clamped);
        this.persistSettings();
      },
      onFilmGrainChange: (level) => {
        const clamped = clampPostFxLevel(level);
        this.filmGrainLevel = clamped;
        this.postfx.setFilmGrain(clamped);
        this.hud.applyFilmGrain(clamped);
        this.persistSettings();
      },
      onChromaticAberrationChange: (level) => {
        const clamped = clampPostFxLevel(level);
        this.chromaticAberrationLevel = clamped;
        this.postfx.setChromaticAberration(clamped);
        this.hud.applyChromaticAberration(clamped);
        this.persistSettings();
      },
      onWorldStyleChange: (estilo) => void this.cambiaEstilo(estilo),
      onIdiomaChange: (lang) => {
        if (!esIdiomaVisible(lang)) return;
        setIdioma(lang);
        aplicaHtml();
        this.persistSettings();
        this.hud.refrescaTextosIdioma();
      },
      onTimeScaleChange: (scale) => {
        const clamped = clampTimeScale(scale);
        this.timeScale = clamped;
        this.hud.applyTimeScale(clamped);
        this.persistSettings();
      },
      onInputBindingsSaved: () => {
        this.persistSettings();
      },
      onDialogueChoice: (idx) => this.handleDialogueChoice(idx),
      onCloseDialogue: () => this.closeDialogue(true),
      onDialogueTick: () => this.audio.playDialogueTick(),
      onUseItem: (id) => this.useInventoryItem(id),
      onAssignQuickItem: (id, slot) => this.assignQuickItem(id, slot),
      onEquipWeapon: (wid) => this.equipWeapon(wid),
      onPonArma: (wid, hueco) => this.equipWeapon(wid, hueco),
      onEquipGear: (gid) => this.equipGear(gid),
      onAssignSpell: (sid, slot) => this.assignSpell(sid, slot),
      onCraftRecipe: (recipeId) => {
        this.craftRecipe(recipeId);
      },
      onPrioritizeQuest: (qid) => this.prioritizeQuest(qid),
      onFastTravel: (zid, spawnX = 0, spawnZ = 5.5, poiTitle) => {
        if (this.menuOpenedFromTitle) return;
        if (this.rush) {
          this.audio.uiSfx('cancel');
          this.hud.toast(_t('principal.sin_viaje_rapido_durante_el'), 2.6);
          return;
        }
        const oleadaAltar = this.currentZone?.id === 'altar_helado' && this.altarSesion.fase !== 'ninguna' && this.altarSesion.fase !== 'hielo' && !this.altar.resuelto;
        if (this.hasActiveBoss() || oleadaAltar) {
          this.audio.uiSfx('cancel');
          this.hud.toast(_t('principal.viaje_rapido_bloqueado_durante_combate'), 2.6);
          return;
        }
        this.audio.uiSfx('confirm', 1.0, 'viaje');
        this.closeMenu(false);
        transicionZona(() => {
          this.loadZone(zid, spawnX, spawnZ);
          if (poiTitle) {
            this.hud.toast(_t('principal.viaje_rapido', { p0: poiTitle }), 2.4);
          }
        }, () => this.screen === 'playing');
      },
      onBuyItem: (shopId, itemId, kind) => this.buyFromShop(shopId, itemId, kind),
      onSellItem: (itemId, kind) => this.sellInShop(itemId, kind),
      onCloseShop: () => this.closeShop(),
      onRestartFromEnding: () => {
        this.audio.saleFinal();
        this.hud.showEnding(null, this.progress.score);
        void this.startGame(true);
      },
      onReturnToTitleFromEnding: () => {
        this.audio.saleFinal();
        this.hud.showEnding(null, this.progress.score);
        alVolverAlTitulo(this);
        this.screen = 'title';
        this.updateTouchControls();
        this.audio.ambiente(null);
        this.audio.playBgm('title', 1200);
        this.hud.setReady(true);
        this.hud.showTitle(true);
      },
      onReplayEndingVoice: (endingId) => {
        this.audio.unlock();
        this.audio.playEndingVoice(endingId);
      },
      getComputedStats: () => this.getStats(),
    });

    const settings = await loadSettings();
    if (esIdiomaVisible(settings.idioma)) { setIdioma(settings.idioma); aplicaHtml(); }
    inputProfile.loadBindings(settings.inputBindings);
    this.cameraDistancePercent = settings.cameraDistance;
    this.dofIntensityPercent = settings.dofIntensity;
    this.filmGrainLevel = settings.filmGrain;
    this.chromaticAberrationLevel = settings.chromaticAberration;
    this.estilo = settings.worldStyle;
    this.hud.applyWorldStyle(this.estilo);
    this.timeScale = settings.timeScale;
    this.musicVolumePercent = settings.musicVolume;
    this.voiceVolumePercent = settings.voiceVolume;
    this.uiSfxEnabled = settings.uiSfxEnabled;
    this.uiSfxVolumePercent = settings.uiSfxVolume;
    this.sfxVolumePercent = settings.sfxVolume;
    this.smoothCamDist = 11.8 * (this.cameraDistancePercent / 100);
    this.audio.setMusicVolume(settings.musicVolume);
    this.audio.setVoiceVolume(settings.voiceVolume);
    this.audio.setUiSfxEnabled(settings.uiSfxEnabled);
    this.audio.setUiSfxVolume(settings.uiSfxVolume);
    this.audio.setSfxVolume(settings.sfxVolume);
    this.postfx.setDofIntensity(settings.dofIntensity);
    this.postfx.setFilmGrain(settings.filmGrain);
    this.postfx.setChromaticAberration(settings.chromaticAberration);
    this.hud.applyFontScale(settings.fontScale);
    this.hud.applyCameraDistance(settings.cameraDistance);
    this.hud.applyDofIntensity(settings.dofIntensity);
    this.hud.applyFilmGrain(settings.filmGrain);
    this.hud.applyChromaticAberration(settings.chromaticAberration);
    this.hud.applyTimeScale(settings.timeScale);
    this.hud.applyMusicVolume(settings.musicVolume);
    this.hud.applyVoiceVolume(settings.voiceVolume);
    this.hud.applyUiSfxEnabled(settings.uiSfxEnabled);
    this.hud.applyUiSfxVolume(settings.uiSfxVolume);
    this.hud.applySfxVolume(settings.sfxVolume);
    this.hud.syncMuteButton(this.audio.isMuted());

    await this.loadCoreAssets();
    this.buildPlayerRig();
    await this.precalientaMateriales();

    const loaded = await loadProgress();
    this.progress = loaded.data;
    playerEconomy.syncFromProgress(this.progress);
    this.loadZone(this.progress.zone, this.progress.playerX, this.progress.playerZ);

    this.bindInputs();

    // Precalentado de texturas y shaders criticos antes de mostrar el boton de inicio (evita tirones en primer golpe/conjuro/derrota/clima)
    this.renderer.initTexture(warningTexture());

    const ocultos: THREE.Object3D[] = [];
    for (const g of [this.impactVfx.group, this.magia.group, this.escudo.mesh, this.ascua.group, this.rainLines, this.playerStatusParticles.group]) g.traverse((o) => {
      if (!o.visible) {
        o.visible = true;
        ocultos.push(o);
      }
    });
    // Proyectil, anillo y un enemigo de cada clase + un custodio para compilar todos sus shaders antes de empezar
    const { x: jx, z: jz } = this.playerGroup.position, hay = this.enemies.length;
    const tmpCal: THREE.Mesh[] = [];
    const proy = creaProyectil('fire', 0xff6820, 1, 0, 1.6, this.camera.quaternion);
    proy.position.set(jx, 0.9, jz);
    this.scene.add(proy);
    tmpCal.push(proy);
    const aroCal = new THREE.Mesh(
      new THREE.CircleGeometry(1, 16),
      new THREE.MeshBasicMaterial({ map: warningTexture(), blending: THREE.AdditiveBlending, color: 0x72e0ee, transparent: true, opacity: 0.5, side: THREE.DoubleSide, depthWrite: false })
    );
    aroCal.position.set(jx, 0.3, jz);
    this.scene.add(aroCal);
    tmpCal.push(aroCal);
    for (const k of ['sabueso', 'errante', 'acolito', 'centinela'] as const) this.spawnEnemy('calienta', k, jx, jz);
    const previoRt = this.renderer.getRenderTarget();
    const rtCal = new THREE.WebGLRenderTarget(1, 1);
    this.renderer.setRenderTarget(rtCal);
    await this.renderer.compileAsync(this.scene, this.camera);
    this.renderer.setRenderTarget(previoRt);
    rtCal.dispose();
    this.postfx.composer.render();
    escena.calientaProgramas.call(this, escena.materialesDeEscena.call(this));
    this.renderer.getContext().finish();
    for (const m of tmpCal) {
      this.scene.remove(m);
      if (m === proy) liberaProyectil(m);
      else {
        m.geometry.dispose();
        (m.material as THREE.Material).dispose();
      }
    }
    // Mantener vivos 2 materiales de referencia (brilloCristal y anillo) evita que Three.js borre el programa WebGL al salir de una zona sin enemigos
    for (const e of this.enemies.splice(hay)) {
      if (e.arch.kind === 'errante' || e.arch.kind === 'centinela') {
        (e.spriteMesh.material as THREE.Material).userData.shared = true;
        (e.silhouetteMesh?.material as THREE.Material | undefined) && ((e.silhouetteMesh!.material as THREE.Material).userData.shared = true);
      }
      e.statusParticles?.dispose();
      e.bicho?.rig.dispose();
      this.scene.remove(e.group);
      disposeObject(e.group);
    }
    for (const o of ocultos) o.visible = false;
    await compruebaRush(this);
    this.registerWindowGame();
    this.hud.setReady(loaded.hasSave);

    this.timer.reset();
    requestAnimationFrame((t) => this.loop(t));
    void escena.calientaPorPartes.call(this);
    if (this.rescate === 'seguir') void this.startGame(false);
  }
