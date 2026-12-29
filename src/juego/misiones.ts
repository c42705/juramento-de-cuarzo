import { t as _t } from '../i18n/index';
import { DIALOGOS } from '../contenido/carga';
import { cumple, rellena } from '../contenido/motor';
import { hazEfectos, nivelDeDialogo, ponAlDia, revisaMisiones, terminaCharla } from './historia';
import { precio } from '../ui/objetos';
import * as THREE from 'three';
import { buildItemAcquisitionPayload, buildWeaponAcquisitionPayload, EQUIPMENT, ITEMS } from '../data/items';
import { SUBJEFES_SELLO } from '../data/subjefes';
import { activateQuestInSlot, formatRichText, getTrackedQuests } from '../data/quests';
import { pistasFaltantes } from './fragmentos';
import { playerEconomy } from '../systems/economy';
import { crecimiento, expParaSubir, ganaExp, NIVEL_MAX } from '../systems/nivel';
import { abiertosDe } from '../data/hechizosArma';
import { mejorasNuevasDeEspecial } from '../data/especiales';
import { SPELLS } from '../data/spells';
import { RECETA_ALTAR_HELADO } from '../data/recipes';
import { descubreReceta } from './recetas';
import { interactuaAltar, interactuaReliquiaAltar, portalCerradoAltar } from './altarHelado';
import { abrePagina, enciendeVela, razonPuertaAltoSello } from './abadesa';
import { aceptaGrieta, GRIETA_DIALOGO_EXAMINAR, ocultaBarraGrieta } from './capillaGrieta';
import {
  escenaPuertaActiva,
  iniciaEscenaPuerta,
  llavesPorColocar,
  puertaCompleta,
  textoMirarPuerta,
} from './puertaAltoSello';
import { ordenArma, refrescaHechizos } from '../systems/equipos';
import { estadoFundido, transicionZona } from '../ui/fundido';
import { vidaMaxima } from '../systems/progression';
import { multVidaAscenso } from './ascenso';
import { saveProgress } from '../systems/storage';
import type { PersistentProgress } from '../types';
import { evaluateGateUnlocked } from '../world/mapData';
import { disposeObject } from '../world/scenery';
import type { ZoneInteractable } from '../world/zonas/comun';
import type { QuestMarkerEntry } from './comun';
import type { JuramentoGame } from '../main';

function aplicaSubidaNivel(this: JuramentoGame, nivelAntes: number, abiertosAntes: string[], avisar: boolean): string[] {
  const mult = multVidaAscenso(this.progress.equippedAccessory);
  this.progress.maxHp = vidaMaxima(
    this.progress.level,
    EQUIPMENT[this.progress.equippedArmor]?.hpBonus ?? 0,
    EQUIPMENT[this.progress.equippedAccessory]?.hpBonus ?? 0,
    mult
  );
  const subeVida = Math.round((crecimiento(this.progress.level).hp - crecimiento(nivelAntes).hp) * mult);
  this.progress.hp = Math.max(this.progress.hp > 0 ? 1 : 0, Math.min(this.progress.maxHp, this.progress.hp + subeVida));
  refrescaHechizos(this.progress);
  const nuevos = abiertosDe(this.progress.equippedWeapon, this.progress.level).filter((sid) => !abiertosAntes.includes(sid));
  const nombres = nuevos.map((sid) => SPELLS[sid]?.name).filter(Boolean);
  const mejoras = mejorasNuevasDeEspecial(this.progress.equippedWeapon, nivelAntes, this.progress.level);
  const avisos = [...nombres, ...mejoras];
  this.audio.suena('curacion', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('heal'));
  this.spawnWorldFloatingText(this.playerGroup.position.x, 2.6, this.playerGroup.position.z, _t('juego.misiones.sube_de_nivel'), 'parry');
  if (avisar) {
    this.hud.toast(_t('juego.misiones.nivel', { p0: this.progress.level, p1: avisos.length ? ` · ${avisos.join(' · ')}` : '' }), 2.4);
  }
  return avisos;
}

/** Sube niveles directos (sin pasar por EXP), respeta NIVEL_MAX y actualiza vida y hechizos. */
export function subeNiveles(this: JuramentoGame, cuantos: number): number {
  const nivelAntes = this.progress.level;
  const abiertosAntes = abiertosDe(this.progress.equippedWeapon, nivelAntes);
  const meta = Math.max(1, Math.min(NIVEL_MAX, nivelAntes + Math.max(0, Math.round(cuantos))));
  const subidos = meta - nivelAntes;
  if (subidos <= 0) return 0;
  this.progress.level = meta;
  this.progress.xp = meta >= NIVEL_MAX ? 0 : Math.min(this.progress.xp, expParaSubir(meta));
  aplicaSubidaNivel.call(this, nivelAntes, abiertosAntes, false);
  return subidos;
}

/** Unico metodo que reparte experiencia: sube nivel, vida maxima y actual, avisa y guarda */
export function ganaExperiencia(this: JuramentoGame, cantidad: number): number {
  const nivelAntes = this.progress.level;
  const arma = this.progress.equippedWeapon;
  const abiertosAntes = abiertosDe(arma, nivelAntes);
  const subidos = ganaExp(this.progress, cantidad);
  if (subidos > 0) {
    aplicaSubidaNivel.call(this, nivelAntes, abiertosAntes, true);
    // la muerte, el cofre y la mision ya guardan por su cuenta
    void saveProgress(this.snapshotProgress());
  }
  return subidos;
}

const MARKER_DIAMOND_GEO = new THREE.OctahedronGeometry(0.26, 0);
MARKER_DIAMOND_GEO.userData.shared = true;
const MARKER_RING_GEO = new THREE.TorusGeometry(0.38, 0.04, 8, 20);
MARKER_RING_GEO.userData.shared = true;

/** Misiones, dialogos e interaccion con el mundo */

export function prioritizeQuest(this: JuramentoGame, questId: string): void {
  const res = activateQuestInSlot(this.progress, questId);
  if (!res) return;
  this.audio.sfx('ui');
  this.refreshQuestMarkers();
  const slotLabel = res.quest.type === 'main' ? _t('juego.misiones.principal_activa') : _t('juego.misiones.secundaria_activa');
  const msg = res.replacedTitle
    ? `${slotLabel}: ${res.quest.title} (reemplaza a ${res.replacedTitle})`
    : `${slotLabel}: ${res.quest.title}`;
  this.hud.toast(msg, 2.4);
  void saveProgress(this.snapshotProgress());
}

export function createFloatingQuestMarker(
  this: JuramentoGame,
  x: number,
  y: number,
  z: number,
  colorHex: number,
  prioritized: boolean,
  follow?: { x: number; z: number; isArenaNpc?: boolean }
): QuestMarkerEntry {
  const g = new THREE.Group();
  const scale = prioritized ? 1.25 : 0.85;
  const mat = new THREE.MeshStandardMaterial({
    color: colorHex,
    emissive: colorHex,
    emissiveIntensity: prioritized ? 2.4 : 1.35,
    roughness: 0.15,
    metalness: 0.2,
  });
  const diamond = new THREE.Mesh(MARKER_DIAMOND_GEO, mat);
  diamond.scale.set(0.85 * scale, 1.45 * scale, 0.85 * scale);
  g.add(diamond);

  if (prioritized) {
    const ring = new THREE.Mesh(
      MARKER_RING_GEO,
      new THREE.MeshBasicMaterial({ color: colorHex, transparent: true, opacity: 0.9 })
    );
    ring.rotation.x = Math.PI / 2;
    g.add(ring);
  }

  g.position.set(x, y, z);
  this.questMarkersGroup.add(g);
  return { group: g, baseY: y, prioritized, phase: x * 0.7 + z * 0.5, follow };
}

export function refreshQuestMarkers(this: JuramentoGame): void {
  while (this.questMarkersGroup.children.length > 0) {
    const ch = this.questMarkersGroup.children[0];
    this.questMarkersGroup.remove(ch);
    disposeObject(ch);
  }
  this.questMarkers = [];
  if (!this.currentZone) return;

  // Only place world markers for the currently active tracked quests (max 1 Main + 1 Side)
  const trackedQuests = getTrackedQuests(this.progress);
  const zoneId = this.currentZone.id;

  for (const q of trackedQuests) {
    const isMain = q.type === 'main';
    const colorHex = isMain ? 0xffd700 : 0x4da6ff;

    const t = q.target(this.progress);
    if (t.zone === zoneId && t.interactable) {
      const inter = this.currentZone.interactables.find((i) => i.id === t.interactable);
      if (inter) {
        const markerY = inter.spritePath ? (inter.spriteScale ?? 2.0) + 0.75 : 3.2;
        this.questMarkers.push(
          this.createFloatingQuestMarker(inter.x, markerY, inter.z, colorHex, true, inter.spritePath ? inter : undefined)
        );
      }
      if (q.alsoMark) {
        const elder = this.currentZone.interactables.find((i) => i.id === q.alsoMark);
        if (elder) {
          this.questMarkers.push(this.createFloatingQuestMarker(elder.x, 2.85, elder.z, colorHex, true, elder));
        }
      }
    } else if (t.zone !== zoneId) {
      const directPortal = this.currentZone.portals.find((p) => p.targetZone === t.zone);
      const guidePortal = directPortal ?? this.currentZone.portals[0];
      if (guidePortal) {
        this.questMarkers.push(
          this.createFloatingQuestMarker(guidePortal.x, 2.25, guidePortal.z, colorHex, isMain)
        );
      }
    }
  }
}

export function triggerInteract(this: JuramentoGame): void {
  if (this.screen !== 'playing' || !this.nearestInteractAction || estadoFundido() === 'salir') return;
  this.audio.sfx('ui');
  this.nearestInteractAction();
}

/** Aviso discreto de nivel recomendado (solo si faltan 5 o mas niveles) */
export function avisaNivel(this: JuramentoGame, recomendado: number): void {
  if (recomendado - this.progress.level >= 5) this.hud.toast(_t('juego.misiones.nivel_recomendado', { p0: recomendado }), 2.8);
}

export function openDialogue(this: JuramentoGame, nodeId: string, npcId?: string, inter?: string): void {
  if (this.screen === 'playing' && estadoFundido() === 'salir') return;
  const recAltar = nivelDeDialogo(nodeId);
  if (recAltar !== undefined) this.avisaNivel(recAltar);
  this.activeDialogueId = nodeId;
  if (npcId !== undefined) this.activeNpcId = npcId;
  if (inter !== undefined) this.hablaCon = inter;
  this.screen = 'dialogue';
  ocultaBarraGrieta();
  this.enfocaNpcEnDialogo();
  this.updateTouchControls();
  this.hud.showDialogue(nodeId, this.progress);
}

export function closeDialogue(this: JuramentoGame, playCancelSfx = false, keepNpc = false): void {
  this.menuHeldDirX = 0;
  this.menuHeldDirY = 0;
  if (playCancelSfx) this.audio.uiSfx('cancel');
  this.activeDialogueId = null;
  this.hablaCon = null;
  if (!keepNpc) this.activeNpcId = null;
  this.hud.showDialogue(null, this.progress);
  this.screen = 'playing';
  this.updateTouchControls();
}

export function handleDialogueChoice(this: JuramentoGame, choiceIndex: number): void {
  if (!this.activeDialogueId) return;
  const o = DIALOGOS[this.activeDialogueId]?.opciones[choiceIndex];
  if (!o) return;
  if (o.exige && !cumple(this.progress, o.exige.cond)) {
    this.audio.uiSfx('cancel');
    this.hud.toast(rellena(this.progress, o.exige.aviso), 2.8);
    return;
  }
  this.audio.uiSfx('confirm');
  if (o.va) {
    hazEfectos(this, o.haz);
    this.openDialogue(o.va);
    return;
  }
  const quien = this.hablaCon;
  const dialogo = this.activeDialogueId;
  // la tienda conserva a quien atiende
  this.closeDialogue(false, Boolean(o.haz?.some((e) => typeof e === 'string' && e.startsWith('tienda:'))));
  if (dialogo === GRIETA_DIALOGO_EXAMINAR && choiceIndex === 0) {
    aceptaGrieta(this);
    return;
  }
  hazEfectos(this, o.haz);
  if (!o.aplaza) terminaCharla(this, quien);
}

/** Cofre de una zona exterior: mismo premio, sonido y brillo que los de mazmorra */
function abreCofreSuelto(g: JuramentoGame, inter: ZoneInteractable): void {
  const c = inter.cofre!;
  if (g.progress.mazmorras.includes(c.clave)) return;
  g.progress.mazmorras.push(c.clave);
  g.progress.inventory[c.item] = (g.progress.inventory[c.item] ?? 0) + c.cantidad;
  g.progress.score += 120;
  if (c.monedas) {
    playerEconomy.addCoins(c.monedas);
    g.hud.toast(_t('juego.misiones.cofre', { p0: precio(c.monedas, { signo: '+' }) }), 2, true);
  }
  inter.label = _t('juego.misiones.cofre_vacio');
  inter.cofreAbierto = true;
  g.hud.enqueueAcquisitionPopup(buildItemAcquisitionPayload(c.item));
  g.audio.suena('cofre', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('heal'));
  g.impactVfx.ring(inter.x, inter.z, 2.6, 0xffd46a);
  g.vfxParticles.burst(inter.x, 0.8, inter.z, 0xffd46a, 22, { speed: 2.4, upward: 3.2, gravity: 5, life: 0.8, spread: 0.4 });
  const tapa = c.tapa, t0 = performance.now();
  if (tapa) {
    const gira = (): void => {
      let o: THREE.Object3D | null = tapa;
      while (o && o !== g.scene) o = o.parent;
      if (o !== g.scene) return;
      const k = Math.min(1, (performance.now() - t0) / 500);
      tapa.rotation.x = -1.9 * (1 - (1 - k) ** 3);
      if (k < 1) requestAnimationFrame(gira);
    };
    gira();
  }
  void saveProgress(g.snapshotProgress());
}

export function abreBarreraVega(this: JuramentoGame): void {
  const p = this.progress, faltan = SUBJEFES_SELLO.filter((s) => !p.fragmentos?.[s.fragmento]);
  if (faltan.length) {
    this.audio.uiSfx('cancel');
    const texto = _t('fragmentos.barrera_llevas', {
      p0: SUBJEFES_SELLO.length - faltan.length,
      p1: faltan.length,
      p2: pistasFaltantes(p),
    });
    this.hud.toast(formatRichText(texto, p), 6, true);
    return;
  }
  p.barreraVegaAbierta = true;
  const z = this.currentZone;
  if (z && z.id === 'vega_cuarzo') {
    z.colliders = z.colliders.filter((c) => c.id !== 'barrera_vega');
    z.interactables = z.interactables.filter((i) => i.accion !== 'barrera_vega');
    z.group.traverse((o) => { if (o.userData?.barreraVega) o.visible = false; });
    for (const e of this.enemies) if (e.arch.kind === 'centinela') {
      e.pasiva = false;
      e.invulnerable = false;
      e.awakenedVoiced = true;
    }
    this.syncArenaNpcsForBossBattle();
    this.audio.playBossPhaseBgm(1);
    this.hud.toast(_t('juego.misiones.la_barrera_de_cristal_se'), 3);
  }
  void saveProgress(this.snapshotProgress());
}

/** Los letreros se reconocen por su rotulo: «Leer el tablon», «Mirar el lago»... */
const LETRERO = /^(Leer|Mirar|Read|Look|Gaze|Examine) /; // tambien en ingles

/** ¿Hay un rival despierto a menos de `metros` de Sela? */
export function rivalCerca(g: JuramentoGame, metros: number): boolean {
  const o = g.playerGroup.position;
  return g.enemies.some((e) => !e.dead && !e.pasiva && Math.hypot(e.x - o.x, e.z - o.z) <= metros);
}

export function updateProximityPrompts(this: JuramentoGame): void {
  this.nearestInteractLabel = null;
  this.nearestInteractAction = null;
  if (!this.currentZone || this.practica || this.rush) return;

  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;

  // Check persistent glowing Custodian drops on the ground first
  for (const entry of this.liveBossDrops) {
    if (Math.hypot(px - entry.drop.x, pz - entry.drop.z) <= 2.4) {
      this.nearestInteractLabel = entry.drop.label;
      this.nearestInteractAction = () => {
        this.collectBossDrop(entry.drop);
      };
      return;
    }
  }

  // Check interactables first (skip arena NPCs and Vado plaza triggers during active boss battles)
  const bossActive = this.hasActiveBoss();
  // Primero la batalla: con rivales cerca los letreros se apagan; y a espadazos, con uno encima, tampoco se charla ni se abren cofres
  const batalla = bossActive || rivalCerca(this, 7.5), aEspadazos = this.comboResetTimer > 0 && rivalCerca(this, 3.5);
  for (const inter of this.currentZone.interactables) {
    if (inter.id === 'capilla_grieta' && this.grietaSesion.aceptada) continue;
    if (bossActive && (inter.isArenaNpc || inter.id === 'vado_well' || inter.id === 'vado_altar_custodian')) continue;
    if (aEspadazos || (batalla && LETRERO.test(inter.label))) continue;
    const dInter = Math.hypot(px - inter.x, pz - inter.z);
    // un NPC que pasea no tapa la salida ni a otro NPC mas cercano: manda el mas proximo
    if (inter.spritePath && this.currentZone.portals.some((p) => { const d = Math.hypot(px - p.x, pz - p.z); return d <= p.radius && d < dInter; })) continue;
    if (inter.spritePath && this.currentZone.interactables.some((o) => o !== inter && o.spritePath && Math.hypot(px - o.x, pz - o.z) <= o.radius && Math.hypot(px - o.x, pz - o.z) < dInter)) continue;
    if (dInter <= inter.radius) {
      this.nearestInteractLabel = inter.label;
      if (inter.accion === 'barrera_vega') {
        this.nearestInteractAction = () => abreBarreraVega.call(this);
        return;
      }
      if (inter.accion === 'altar_helado') {
        this.nearestInteractAction = () => interactuaReliquiaAltar(this);
        return;
      }
      if (inter.accion === 'vela_vigilia') {
        this.nearestInteractAction = () => enciendeVela(this, inter.id);
        return;
      }
      if (inter.accion === 'pagina_libro_sello') {
        this.nearestInteractAction = () => abrePagina(this);
        return;
      }
      this.nearestInteractAction = () => {
        if (inter.chestWeapon) {
          if (!this.progress.unlockedWeapons.includes(inter.chestWeapon)) {
            ordenArma(this.progress, inter.chestWeapon);
            this.progress.unlockedWeapons.push(inter.chestWeapon);
            this.progress.score += 300;
            this.progress.journalNotes.push(
              _t('juego.misiones.colmillo_de_escarcha_obtenido_reliquia')
            );
            this.audio.suena('cofre', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('heal'));
            this.hud.toast(_t('juego.misiones.obtienes_colmillo_de_escarcha'), 2.6);
            this.hud.enqueueAcquisitionPopup(buildWeaponAcquisitionPayload(inter.chestWeapon));
            inter.label = _t('juego.misiones.altar_helado_colmillo_ya_recogido');
            this.refreshQuestMarkers();
            revisaMisiones(this);
            descubreReceta(this, RECETA_ALTAR_HELADO);
            void saveProgress(this.snapshotProgress());
          } else {
            this.hud.toast(_t('juego.misiones.ya_llevas_colmillo_de_escarcha'), 1.8);
          }
        } else if (inter.cofre) {
          abreCofreSuelto(this, inter);
        } else if (inter.dialogueId) {
          ponAlDia(this, inter);
          this.openDialogue(inter.dialogueId, inter.spritePath ? inter.id : undefined, inter.id);
        }
      };
      return;
    }
  }

  if (escenaPuertaActiva()) return;
  if (interactuaAltar.call(this, px, pz)) return;
  if (this.interactuaMazmorra(px, pz)) return;

  // Puerta del emblema de Alto Sello (Vega de Cuarzo): colocar llaves o mirar los huecos que faltan
  if (this.currentZone.id === 'vega_cuarzo' && !puertaCompleta(this.progress)) {
    const porColocar = llavesPorColocar(this.progress);
    const gateUnlocked = evaluateGateUnlocked('gate.alto_sello_ascent', this.progress);
    const dPuerta = Math.hypot(px, pz + 19.2);
    const dPortal = Math.hypot(px, pz + 19.6);
    const debeMostrarColocar =
      porColocar.length > 0 && dPuerta <= 2.7 && (!gateUnlocked || dPortal > 1.15);
    const debeMostrarMirar =
      porColocar.length === 0 && !gateUnlocked && dPuerta <= 2.7;

    if (debeMostrarColocar) {
      this.nearestInteractLabel = _t('puerta.boton_colocar');
      this.nearestInteractAction = () => {
        iniciaEscenaPuerta(this);
      };
      return;
    }
    if (debeMostrarMirar) {
      this.nearestInteractLabel = _t('puerta.boton_mirar');
      this.nearestInteractAction = () => {
        this.audio.uiSfx('cancel', 1.0, 'puerta_cerrada');
        const msg =
          (this.progress.inventory.crystal_shard_main ?? 0) > 0
            ? textoMirarPuerta(this.progress)
            : razonPuertaAltoSello(this.progress);
        this.hud.toast(msg, 3.2);
      };
      return;
    }
  }

  // Check portals (enforcing gate.* and key-item progression gates)
  for (const portal of this.currentZone.portals) {
    if (Math.hypot(px - portal.x, pz - portal.z) <= portal.radius) {
      if (portalCerradoAltar(this, portal)) {
        this.nearestInteractLabel = _t('mundo.altarHelado.salida_cerrada');
        this.nearestInteractAction = () => {
          this.audio.uiSfx('cancel', 1.0, 'puerta_cerrada');
          this.hud.toast(_t('mundo.altarHelado.salida_cerrada'), 2.6);
        };
        return;
      }
      const gateUnlocked = portal.gateId
        ? evaluateGateUnlocked(portal.gateId, this.progress)
        : !portal.requiresKeyItem || (this.progress.inventory[portal.requiresKeyItem] ?? 0) > 0;
      if (!gateUnlocked) {
        const reqKey = portal.requiresKeyItem;
        const keyName = reqKey ? ITEMS[reqKey]?.name ?? _t('juego.misiones.objeto_clave') : _t('juego.misiones.romper_antes_su_sello');
        const esLlaveSala = portal.gateId === 'gate.raiz_padre' || portal.gateId === 'gate.veta_madre' || portal.gateId === 'gate.campanario_viento';
        this.nearestInteractLabel = esLlaveSala && portal.lockedReason
          ? portal.lockedReason
          : _t('juego.misiones.sellado', { p0: portal.gateId ? _t('juego.misiones.requiere', { p0: keyName }) : keyName });
        this.nearestInteractAction = () => {
          this.audio.uiSfx('cancel', 1.0, 'puerta_cerrada');
          const msg =
            portal.gateId === 'gate.alto_sello_ascent'
              ? razonPuertaAltoSello(this.progress)
              : portal.lockedReason ?? _t('juego.misiones.paso_sellado_requiere_para_avanzar', { p0: keyName });
          this.hud.toast(msg, 3.0);
        };
        return;
      }
      this.nearestInteractLabel = portal.label;
      this.nearestInteractAction = () => {
        transicionZona(
          () => this.loadZone(portal.targetZone, portal.targetX, portal.targetZ),
          () => this.screen === 'playing'
        );
      };
      return;
    }
  }
}
