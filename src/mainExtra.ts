import { t as _t } from './i18n/index';
import { compruebaRush, empiezaRush, sale as saleRush, type Rush } from './juego/bossRush';
import type { Marca } from './juego/nocturnos';
import { empiezaTutorial, type Practica } from './juego/practica';
import { vaciaAltar } from './juego/altarHelado';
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
import { getCalidadVfx, setCalidadVfx, totalVivasVfx } from './systems/presupuestoVfx';
import { AscuaVfx } from './systems/ascuaVfx';
import { ShieldVfx } from './systems/shieldVfx';
import type { PendingBossDrop, PersistentProgress, PostFxLevel, ScreenMode, StatusInstance, WeatherType } from './types';
import { GameHUD } from './ui/hud';
import type { Pulso } from './data/combos';
import { LegendVfx } from './systems/legendVfx';
import { creaProyectil, liberaProyectil } from './systems/proyectiles';
import { ComboGuia } from './ui/comboGuia';
import { BotonArte } from './ui/botonArte';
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

import { cancelaPreparacion } from './world/zonas/preparador';
import type { JuramentoGame } from './main';
export function measureStageSize(this: JuramentoGame): { w: number; h: number } {
    const stageEl = document.getElementById('viewport-16x9');
    if (stageEl) {
      const rect = stageEl.getBoundingClientRect();
      if (rect.width >= 2 && rect.height >= 2) {
        this.stageW = Math.round(rect.width);
        this.stageH = Math.round(rect.height);
        return { w: this.stageW, h: this.stageH };
      }
    }
    const vw = Math.max(1, window.innerWidth);
    const vh = Math.max(1, window.innerHeight);
    const w = Math.min(vw, (vh * 16) / 9);
    const h = Math.min(vh, (vw * 9) / 16);
    this.stageW = Math.max(1, Math.round(w));
    this.stageH = Math.max(1, Math.round(h));
    return { w: this.stageW, h: this.stageH };
  }

export function getStageSize(this: JuramentoGame): { w: number; h: number } {
    if (this.stageW >= 2 && this.stageH >= 2) return { w: this.stageW, h: this.stageH };
    return this.measureStageSize();
  }

export function initRenderer(this: JuramentoGame): void {
    this.renderer = new THREE.WebGLRenderer({
      canvas: this.canvas,
      antialias: false, // EffectComposer renderiza a un RenderTarget sin MSAA; evitar MSAA en el backbuffer ahorra VRAM y resolve
      powerPreference: 'high-performance',
    });
    this.renderer.debug.checkShaderErrors = false;
    try { this.rescate = sessionStorage.getItem('rescate'); sessionStorage.removeItem('rescate'); if (sessionStorage.getItem('rescates')) this.graficaJusta = true; } catch { /* sin almacenamiento no hay rescate */ }
    const dpr = Math.min(window.devicePixelRatio || 1, this.graficaJusta ? 1 : 1.5);
    const { w, h } = this.getStageSize();
    this.renderer.setPixelRatio(dpr);
    this.renderer.setSize(w, h, false);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.18;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFShadowMap;

    // Strictly locked 16:9 horizontal camera aspect (fit-to-bounds letterbox/pillarbox)
    this.camera = new THREE.PerspectiveCamera(36, 16 / 9, 0.5, 120);
    this.camera.position.set(0, 12.5, 16.5);
    this.camera.lookAt(0, 0.8, 3);

    this.scene.fog = this.fog;
    this.scene.background = new THREE.Color(0x0d1017);
    this.scene.add(this.vfxGroup);
    this.vfxGroup.add(this.relampago.group);

    this.postfx = createPostFx(this.renderer, this.scene, this.camera, w, h);

    window.addEventListener('resize', () => this.onResize());
    document.addEventListener('fullscreenchange', () => this.onResize());
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      if (!this.contextoPerdido) this.pausaPrevia = this.paused;
      this.contextoPerdido = true;
      cancelaPreparacion();
      this.paused = true;
      this.canvas.style.visibility = 'hidden'; // sin contexto el navegador lo pinta de blanco
      window.clearTimeout(this.esperaGrafica);
      if (this.alVolverGrafica) {
        document.removeEventListener('visibilitychange', this.alVolverGrafica);
        this.alVolverGrafica = null;
      }
      this.esperaGrafica = window.setTimeout(() => void this.rescataGrafica(), 3000);
    });
    this.canvas.addEventListener('webglcontextrestored', () => {
      this.contextoPerdido = false;
      window.clearTimeout(this.esperaGrafica);
      this.esperaGrafica = 0;
      if (this.alVolverGrafica) {
        document.removeEventListener('visibilitychange', this.alVolverGrafica);
        this.alVolverGrafica = null;
      }
      this.canvas.style.visibility = '';
      this.paused = this.pausaPrevia;
    });
  }

export async function rescataGrafica(this: JuramentoGame): Promise<void> {
    if (!this.contextoPerdido) return;
    if (document.hidden) {
      if (!this.alVolverGrafica) {
        this.alVolverGrafica = () => {
          this.alVolverGrafica = null;
          if (!this.contextoPerdido) return;
          window.clearTimeout(this.esperaGrafica);
          this.esperaGrafica = window.setTimeout(() => void this.rescataGrafica(), 3000);
        };
        document.addEventListener('visibilitychange', this.alVolverGrafica, { once: true });
      }
      return;
    }
    let veces = 2;
    try {
      veces = Number(sessionStorage.getItem('rescates') ?? 0);
      if (veces < 2) {
        const jugando = this.screen === 'playing' && this.progress.hp > 0;
        if (jugando) await saveProgress(this.snapshotProgress());
        if (!this.contextoPerdido) return;
        sessionStorage.setItem('rescates', String(veces + 1));
        sessionStorage.setItem('rescate', jugando ? 'seguir' : 'titulo');
      }
    } catch { veces = 2; }
    if (!this.contextoPerdido) return;
    if (veces < 2) location.reload();
    else this.hud.toast(_t('principal.la_tarjeta_grafica_dejo_de'), 600);
  }

export function onResize(this: JuramentoGame): void {
    const { w, h } = this.measureStageSize();
    this.camera.aspect = 16 / 9;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
    this.postfx.resize(w, h);
  }

export function loadTexture(this: JuramentoGame, path: string, pixelArt = false): Promise<THREE.Texture> {
    return new Promise((resolve) => {
      this.texLoader.load(
        path,
        (tex) => {
          tex.colorSpace = THREE.SRGBColorSpace;
          if (pixelArt) {
            tex.magFilter = THREE.NearestFilter;
            tex.minFilter = THREE.NearestFilter;
            tex.generateMipmaps = false;
          }
          resolve(tex);
        },
        undefined,
        () => {
          const fallback = new THREE.DataTexture(new Uint8Array([120, 120, 130, 255]), 1, 1);
          fallback.needsUpdate = true;
          resolve(fallback);
        }
      );
    });
  }

export async function startGame(this: JuramentoGame, reset: boolean): Promise<void> {
    if (!this.textures || this.startingGame) return;
    this.startingGame = true;
    try {
      this.audio.unlock();
      void this.audio.init().then(() => {
        if (reset) {
          this.audio.playNewGameStart();
        } else {
          this.audio.uiSfx('confirm');
        }
        this.audio.playBgm(this.hasActiveBoss() || this.getActiveSubjefe() ? 'boss' : escena.musicaDeZona(this.progress.zone));
      });

      void escena.precargaDiferida.call(this);
      if (reset) {
        await clearProgress();
        this.avisosEspecialPendientes = [];
        this.resetCombatState(true);
        this.hud.dlgHistory = [];
        this.progress = createDefaultProgress();
        vaciaAltar(this);
        this.progress.coins = 0;
        this.progress.equippedArmor = 'armor.marked_rags';
        playerEconomy.syncFromProgress(this.progress);
        playerEconomy.notifyEquipmentChanged('armor', this.progress.equippedArmor);
        this.applyEquippedArmorSprite();
        this.loadZone(this.progress.zone, this.progress.playerX, this.progress.playerZ);
      } else {
        playerEconomy.syncFromProgress(this.progress);
        this.applyEquippedArmorSprite();
      }

      this.caidaMuerte = 0;
      this.derrotaPedida = false;
      this.rig.cancel();
      this.rig.update(0, 0, false);
      this.screen = 'playing';
      this.audio.ambiente(escena.ambienteDeZona(this.progress.zone));
      this.hud.showTitle(false);
      this.updateTouchControls();

      if (!this.unsubAutoSave) {
        this.unsubAutoSave = bindAutoSave(
          () => this.snapshotProgress(),
          () => this.screen === 'playing' && this.progress.hp > 0
        );
      }
    } finally {
      this.startingGame = false;
    }
  }

export function updateTouchControls(this: JuramentoGame): void {
    const enJuego = this.screen === 'playing' && !this.hud?.isAcquisitionPopupOpen();
    this.botonArte.ver(enJuego);
    if (enJuego) {
      setTouchControls({
        dpad: 'wasd',
        a: { get label() { return _t('principal.atacar'); }, key: 'KeyJ' },
        b: { get label() { return _t('principal.dash'); }, key: 'Space' },
        x: { get label() { return _t('principal.usar'); }, key: 'KeyE' },
        y: { get label() { return _t('principal.parry'); }, key: 'KeyF' },
      });
    } else {
      setTouchControls(null);
    }
  }

export function snapshotProgress(this: JuramentoGame): PersistentProgress {
    return {
      ...this.progress,
      playerX: Math.round(this.playerGroup.position.x * 100) / 100,
      playerZ: Math.round(this.playerGroup.position.z * 100) / 100,
    };
  }

export function ajustaCalidad(this: JuramentoGame, dt: number): void {
    if (dt > 0.2) return;
    this.msMedio += (dt * 1000 - this.msMedio) * Math.min(1, dt * 0.9);
    const muchasParticulas = totalVivasVfx() > 300;
    this.calidadEspera -= dt * (muchasParticulas && this.msMedio > 20 ? 1.6 : 1);
    if (this.calidadEspera > 0) return;
    let q = this.calidad;
    if (this.msAntes > 0) {
      const mejora = this.msMedio < this.msAntes * 0.92;
      this.msAntes = 0;
      this.calidadEspera = mejora ? 3 : 45;
      if (mejora) return;
      q = Math.min(1, q + 0.14);
      if (muchasParticulas) setCalidadVfx(Math.max(0.55, getCalidadVfx() - 0.15));
    } else if (this.msMedio > 20 && q > 0.7) {
      this.msAntes = this.msMedio;
      this.calidadEspera = 4;
      q -= 0.14;
      if (muchasParticulas) setCalidadVfx(Math.max(0.5, getCalidadVfx() - 0.2));
    } else if (this.msMedio > 20 && muchasParticulas && getCalidadVfx() > 0.5) {
      this.calidadEspera = 2.5;
      setCalidadVfx(Math.max(0.5, getCalidadVfx() - 0.15));
      return;
    } else if (this.msMedio < 17.1 && (q < 1 || getCalidadVfx() < 1) && this.calidadEspera < -20) {
      this.calidadEspera = 6;
      q = Math.min(1, q + 0.14);
      setCalidadVfx(Math.min(1.0, getCalidadVfx() + 0.15));
    } else return;
    this.calidad = q;
    this.postfx.composer.setPixelRatio(this.renderer.getPixelRatio() * q);
  }

export function loop(this: JuramentoGame, time: number): void {
    requestAnimationFrame((t) => this.loop(t));
    this.timer.update(time);
    if (this.screen === 'playing') this.ajustaCalidad(this.timer.getDelta());
    this.magia.escala(this.renderer.domElement.height * this.calidad);
    const dt = Math.min(this.timer.getDelta(), 0.05);
    this.stepSimulation(dt);
    // con la calidad bajada, las sombras se rehacen un cuadro si y otro no
    this.renderer.shadowMap.autoUpdate = this.calidad >= 1 || (this.cuadro = !this.cuadro);
    this.postfx.advanceGrain(time * 0.001);
    this.postfx.composer.render();
  }
