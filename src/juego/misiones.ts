import { abreRush } from './bossRush';
import { precio } from '../ui/objetos';
import * as THREE from 'three';
import { buildItemAcquisitionPayload, buildWeaponAcquisitionPayload, EQUIPMENT, ITEMS } from '../data/items';
import { DIALOGUES, ZONE_META } from '../data/narrative';
import { SUBJEFES } from '../data/subjefes';
import { activateQuestInSlot, getCompletedQuests, getTrackedQuests } from '../data/quests';
import { playerEconomy } from '../systems/economy';
import { crecimiento, ganaExp, NIVEL_CUSTODIO } from '../systems/nivel';
import { abiertosDe } from '../data/hechizosArma';
import { SPELLS } from '../data/spells';
import { RECETA_ALTAR_HELADO } from '../data/recipes';
import { descubreReceta } from './recetas';
import { ordenArma, refrescaHechizos } from '../systems/equipos';
import { vidaMaxima } from '../systems/progression';
import { saveProgress } from '../systems/storage';
import type { EndingId, PersistentProgress } from '../types';
import { evaluateGateUnlocked } from '../world/mapData';
import { disposeObject } from '../world/scenery';
import type { ZoneInteractable } from '../world/zonas/comun';
import type { QuestMarkerEntry } from './comun';
import type { JuramentoGame } from '../main';

const XP_COFRE_O_MISION = 80;

/** Ids de las misiones secundarias completadas, para premiar solo las que acaban de cumplirse */
export function misionesSecundariasHechas(p: PersistentProgress): string[] {
  return getCompletedQuests(p).filter((q) => q.type === 'side').map((q) => q.id);
}

/** Da la EXP de mision secundaria una sola vez por cada mision recien completada */
export function premiaMisionesSecundarias(g: JuramentoGame, antes: string[]): void {
  const nuevas = misionesSecundariasHechas(g.progress).filter((id) => !antes.includes(id));
  for (let i = 0; i < nuevas.length; i++) g.ganaExperiencia(XP_COFRE_O_MISION);
}

/** Unico metodo que reparte experiencia: sube nivel, vida maxima y actual, avisa y guarda */
export function ganaExperiencia(this: JuramentoGame, cantidad: number): number {
  const nivelAntes = this.progress.level;
  const arma = this.progress.equippedWeapon;
  const abiertosAntes = abiertosDe(arma, nivelAntes);
  const subidos = ganaExp(this.progress, cantidad);
  if (subidos > 0) {
    this.progress.maxHp = vidaMaxima(
      this.progress.level,
      EQUIPMENT[this.progress.equippedArmor]?.hpBonus ?? 0,
      EQUIPMENT[this.progress.equippedAccessory]?.hpBonus ?? 0
    );
    const subeVida = crecimiento(this.progress.level).hp - crecimiento(nivelAntes).hp;
    this.progress.hp = Math.max(0, Math.min(this.progress.maxHp, this.progress.hp + subeVida));
    refrescaHechizos(this.progress);
    const nuevos = abiertosDe(this.progress.equippedWeapon, this.progress.level).filter((sid) => !abiertosAntes.includes(sid));
    const nombres = nuevos.map((sid) => SPELLS[sid]?.name).filter(Boolean);
    this.audio.suena('curacion', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('heal'));
    this.spawnWorldFloatingText(this.playerGroup.position.x, 2.6, this.playerGroup.position.z, '¡SUBE DE NIVEL!', 'parry');
    this.hud.toast(`Nivel ${this.progress.level}${nombres.length ? ` · ${nombres.join(' · ')}` : ''}`, 2.4);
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
  const slotLabel = res.quest.type === 'main' ? 'Principal activa' : 'Secundaria activa';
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

    if (q.targetZone === zoneId && q.targetInteractableId) {
      const inter = this.currentZone.interactables.find((i) => i.id === q.targetInteractableId);
      if (inter) {
        const markerY = inter.spritePath ? (inter.spriteScale ?? 2.0) + 0.75 : 3.2;
        this.questMarkers.push(
          this.createFloatingQuestMarker(inter.x, markerY, inter.z, colorHex, true, inter.spritePath ? inter : undefined)
        );
      }
      if (q.id === 'mq_well') {
        const elder = this.currentZone.interactables.find((i) => i.id === 'vado_elder');
        if (elder) {
          this.questMarkers.push(this.createFloatingQuestMarker(elder.x, 2.85, elder.z, 0xffd700, true, elder));
        }
      }
    } else if (q.targetZone !== zoneId) {
      const directPortal = this.currentZone.portals.find((p) => p.targetZone === q.targetZone);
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
  if (this.screen !== 'playing' || !this.nearestInteractAction) return;
  this.audio.sfx('ui');
  this.nearestInteractAction();
}

/** Aviso discreto de nivel recomendado (solo si faltan 5 o mas niveles) */
export function avisaNivel(this: JuramentoGame, recomendado: number): void {
  if (recomendado - this.progress.level >= 5) this.hud.toast(`Nivel recomendado ${recomendado}`, 2.8);
}

export function openDialogue(this: JuramentoGame, nodeId: string, npcId?: string): void {
  const recAltar =
    nodeId === 'vado_well_sealed' || nodeId === 'vado_well_confirm'
      ? NIVEL_CUSTODIO.centinela
      : nodeId === 'vado_well_key'
      ? NIVEL_CUSTODIO.maren
      : nodeId === 'altar_locked' || nodeId === 'altar_ready'
      ? NIVEL_CUSTODIO.rey_ciego
      : undefined;
  if (recAltar !== undefined) this.avisaNivel(recAltar);
  this.activeDialogueId = nodeId;
  if (npcId !== undefined) this.activeNpcId = npcId;
  this.screen = 'dialogue';
  this.enfocaNpcEnDialogo();
  this.updateTouchControls();
  this.hud.showDialogue(nodeId, this.progress);
}

export function closeDialogue(this: JuramentoGame, playCancelSfx = false, keepNpc = false): void {
  this.menuHeldDirX = 0;
  this.menuHeldDirY = 0;
  if (playCancelSfx) this.audio.uiSfx('cancel');
  this.activeDialogueId = null;
  if (!keepNpc) this.activeNpcId = null;
  this.hud.showDialogue(null, this.progress);
  this.screen = 'playing';
  this.updateTouchControls();
}

export function handleDialogueChoice(this: JuramentoGame, choiceIndex: number): void {
  if (!this.activeDialogueId) return;
  const node = DIALOGUES[this.activeDialogueId];
  const choice = node?.choices[choiceIndex];
  if (!choice) return;
  this.audio.uiSfx('confirm');

  if (choice.action === 'force_well') {
    const p = this.progress, tengo = p.inventory.crystal_splinter ?? 0;
    if (tengo < 3) {
      this.audio.uiSfx('cancel');
      this.hud.toast(`Faltan Astillas de cristal (tienes ${tengo}/3)`, 2.8);
      return;
    }
    p.inventory.crystal_splinter = tengo - 3;
    p.centinelaEnfurecido = true;
    p.wellOpened = true;
    p.pozoForzado = true;
    p.score += 150;
    p.journalNotes.push(
      'Pozo de Vado forzado: La astilla de tu palma respondió a la veta y el Centinela despertó enfurecido en Vega de Cuarzo.'
    );
    this.closeDialogue();
    this.hud.toast('El Pozo te arrastra al ruedo de Vega · Centinela enfurecido', 3.2);
    this.loadZone('vega_cuarzo', 0, 5.2);
    return;
  }

  if (choice.action === 'descend_well') {
    if ((this.progress.inventory.quartz_key ?? 0) < 1) return;
    if (!this.progress.wellOpened) this.progress.score += 150;
    this.progress.wellOpened = true;
    this.closeDialogue();
    this.loadZone('sima_cuarzo', 0, 16);
    return;
  }

  if (choice.action === 'open_shop_vado') {
    this.closeDialogue(false, true);
    this.openShop('shop_vado');
    return;
  }

  if (choice.action === 'open_shop_alto') {
    this.closeDialogue(false, true);
    this.openShop('shop_alto_sello');
    return;
  }

  if (choice.action === 'toll_pay') {
    if (playerEconomy.removeCoins(150)) {
      const misionesAntes = misionesSecundariasHechas(this.progress);
      this.progress.millToll = 'paid';
      this.progress.inventory.seal_pass = 1;
      this.progress.score += 250;
      this.progress.journalNotes.push(
        'Peaje del Molino pagado (150 monedas): Recibiste el Salvoconducto del Sello y tu nombre consta ahora en el Libro del Sello.'
      );
      this.hud.toast('Peaje pagado · Salvoconducto del Sello obtenido', 2.8);
      this.closeDialogue();
      this.loadZone('sendero_molino', this.playerGroup.position.x, this.playerGroup.position.z);
      this.hud.enqueueAcquisitionPopup(buildItemAcquisitionPayload('seal_pass'));
      premiaMisionesSecundarias(this, misionesAntes);
      return;
    }
  }

  if (choice.action === 'toll_refuse') {
    const misionesAntes = misionesSecundariasHechas(this.progress);
    this.progress.millToll = 'refused';
    this.progress.score += 250;
    this.progress.journalNotes.push(
      'Peaje del Molino rechazado: Te negaste a pagar a la Iglesia. Quedas fuera del Libro del Sello.'
    );
    this.hud.toast('Peaje rechazado · Quedas fuera del Libro del Sello', 2.8);
    this.closeDialogue();
    this.loadZone('sendero_molino', this.playerGroup.position.x, this.playerGroup.position.z);
    premiaMisionesSecundarias(this, misionesAntes);
    return;
  }

  if (choice.action === 'trigger_ending') {
    this.closeDialogue();
    const ending: EndingId =
      this.progress.millToll === 'paid'
        ? 'ending_shatter'
        : this.progress.millToll === 'refused'
        ? 'ending_seal'
        : 'ending_ash';
    const primeraVez = !this.progress.endingReached;
    this.progress.endingReached = ending;
    if (primeraVez) this.progress.score += 1000;
    abreRush(this);
    this.screen = 'ending';
    this.updateTouchControls();
    this.audio.playBgm('title', 1400);
    this.audio.playEndingVoice(ending);
    this.hud.showEnding(ending, this.progress.score);
    void saveProgress(this.snapshotProgress());
    return;
  }

  if (choice.nextNode) {
    this.openDialogue(choice.nextNode);
  } else {
    this.closeDialogue();
  }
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
    g.hud.toast(`Cofre: ${precio(c.monedas, { signo: '+' })}`, 2, true);
  }
  inter.label = 'Cofre vacío';
  g.hud.enqueueAcquisitionPopup(buildItemAcquisitionPayload(c.item));
  g.audio.suena('cofre', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('heal'));
  g.impactVfx.ring(inter.x, inter.z, 2.6, 0xffd46a);
  g.vfxParticles.burst(inter.x, 0.8, inter.z, 0xffd46a, 22, { speed: 2.4, upward: 3.2, gravity: 5, life: 0.8, spread: 0.4 });
  const tapa = c.tapa, t0 = performance.now();
  const gira = (): void => {
    const k = Math.min(1, (performance.now() - t0) / 500);
    if (tapa) tapa.rotation.x = -1.9 * (1 - (1 - k) ** 3);
    if (k < 1) requestAnimationFrame(gira);
  };
  gira();
  void saveProgress(g.snapshotProgress());
}

export function abreBarreraVega(this: JuramentoGame): void {
  const p = this.progress, faltan = SUBJEFES.filter((s) => !p.fragmentos?.[s.fragmento]);
  if (faltan.length) {
    this.audio.uiSfx('cancel');
    const donde = faltan.map((s) => `${s.nombre} (${ZONE_META[s.zona].name})`).join(', ');
    this.hud.toast(`Faltan ${faltan.length} fragmento${faltan.length > 1 ? 's' : ''}: ${donde}`, 3.8);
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
    this.hud.toast('La barrera de cristal se abre: el Centinela despierta', 3);
  }
  void saveProgress(this.snapshotProgress());
}

/** Los letreros se reconocen por su rotulo: «Leer el tablon», «Mirar el lago»... */
const LETRERO = /^(Leer|Mirar) /;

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
    if (bossActive && (inter.isArenaNpc || inter.id === 'vado_well' || inter.id === 'vado_altar_custodian')) continue;
    if (aEspadazos || (batalla && LETRERO.test(inter.label))) continue;
    const dInter = Math.hypot(px - inter.x, pz - inter.z);
    // un NPC que pasea no tapa la salida: si Sela esta mas cerca del portal, manda el portal
    if (inter.spritePath && this.currentZone.portals.some((p) => { const d = Math.hypot(px - p.x, pz - p.z); return d <= p.radius && d < dInter; })) continue;
    if (dInter <= inter.radius) {
      this.nearestInteractLabel = inter.label;
      if (inter.accion === 'barrera_vega') {
        this.nearestInteractAction = () => abreBarreraVega.call(this);
        return;
      }
      this.nearestInteractAction = () => {
        if (inter.chestWeapon) {
          if (!this.progress.unlockedWeapons.includes(inter.chestWeapon)) {
            ordenArma(this.progress, inter.chestWeapon);
            const misionesAntes = misionesSecundariasHechas(this.progress);
            this.progress.unlockedWeapons.push(inter.chestWeapon);
            this.progress.score += 300;
            this.progress.journalNotes.push(
              'Colmillo de Escarcha obtenido: Reliquia hallada junto al Sendero del Molino.'
            );
            this.audio.suena('cofre', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('heal'));
            this.hud.toast('¡Obtienes Colmillo de Escarcha!', 2.6);
            this.hud.enqueueAcquisitionPopup(buildWeaponAcquisitionPayload(inter.chestWeapon));
            inter.label = 'Altar helado (Colmillo ya recogido)';
            this.refreshQuestMarkers();
            premiaMisionesSecundarias(this, misionesAntes);
            descubreReceta(this, RECETA_ALTAR_HELADO);
            void saveProgress(this.snapshotProgress());
          } else {
            this.hud.toast('Ya llevas Colmillo de Escarcha en tu equipo.', 1.8);
          }
        } else if (inter.cofre) {
          abreCofreSuelto(this, inter);
        } else if (inter.dialogueId) {
          this.openDialogue(inter.dialogueId, inter.spritePath ? inter.id : undefined);
        }
      };
      return;
    }
  }

  if (this.interactuaMazmorra(px, pz)) return;

  // Check portals (enforcing gate.* and key-item progression gates)
  for (const portal of this.currentZone.portals) {
    if (Math.hypot(px - portal.x, pz - portal.z) <= portal.radius) {
      const gateUnlocked = portal.gateId
        ? evaluateGateUnlocked(portal.gateId, this.progress)
        : !portal.requiresKeyItem || (this.progress.inventory[portal.requiresKeyItem] ?? 0) > 0;
      if (!gateUnlocked) {
        const reqKey = portal.requiresKeyItem;
        const keyName = reqKey ? ITEMS[reqKey]?.name ?? 'Objeto Clave' : 'romper antes su sello';
        this.nearestInteractLabel = `Sellado · ${portal.gateId ? `Requiere ${keyName}` : keyName}`;
        this.nearestInteractAction = () => {
          this.audio.uiSfx('cancel', 1.0, 'puerta_cerrada');
          this.hud.toast(portal.lockedReason ?? `Paso sellado: requiere ${keyName} para avanzar.`, 2.8);
        };
        return;
      }
      this.nearestInteractLabel = portal.label;
      this.nearestInteractAction = () => {
        this.loadZone(portal.targetZone, portal.targetX, portal.targetZ);
      };
      return;
    }
  }
}
