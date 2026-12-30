import { t as _t } from '../i18n/index';
import * as THREE from 'three';
import { buildEquipmentAcquisitionPayload, buildItemAcquisitionPayload, buildWeaponAcquisitionPayload, EQUIPMENT, ITEMS, WEAPONS } from '../data/items';
import { playerEconomy } from '../systems/economy';
import { RAREZAS } from '../systems/lootTable';
import { ordenArma } from '../systems/equipos';
import { NIVELES_OJOS } from '../systems/nivel';
import { saveProgress } from '../systems/storage';
import { uneEsquirla } from './abadesa';
import { revisaMisiones } from './historia';
import type { ArmorId, AccessoryId, PendingBossDrop, WeaponId, ZoneId } from '../types';
import { nombreConRareza, precio, rarezaBotin } from '../ui/objetos';
import { disposeObject, warningTexture } from '../world/scenery';
import { GROUNDED_BILLBOARD_Q, empujarDeColisionadores } from './comun';
import type { JuramentoGame } from '../main';

const COIN_GEO = new THREE.CylinderGeometry(0.24, 0.24, 0.065, 16);
COIN_GEO.rotateX(Math.PI / 2);
COIN_GEO.userData.shared = true;
const COIN_MAT = new THREE.MeshStandardMaterial({
  color: 0xe6b554,
  emissive: 0x6b430e,
  emissiveIntensity: 0.55,
  metalness: 0.75,
  roughness: 0.28,
});
COIN_MAT.userData.shared = true;
const COIN_RING_GEO = new THREE.RingGeometry(0.18, 0.36, 18);
COIN_RING_GEO.userData.shared = true;
const COIN_RING_MAT = new THREE.MeshBasicMaterial({
  color: 0xffd56e,
  transparent: true,
  opacity: 0.65,
  side: THREE.DoubleSide,
  forceSinglePass: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
});
COIN_RING_MAT.userData.shared = true;
const DROP_UNIT_PLANE = new THREE.PlaneGeometry(1, 1);
DROP_UNIT_PLANE.userData.shared = true;
const DROP_RING_GEO = new THREE.CircleGeometry(0.66, 32);
DROP_RING_GEO.userData.shared = true;

const LOOT_GLOW_VERT = `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;
const LOOT_GLOW_FRAG = `
  uniform vec3 uColor;
  uniform float uPulse;
  varying vec2 vUv;
  void main() {
    float d = length(vUv - 0.5) * 2.0;
    float glow = pow(max(0.0, 1.0 - d), 2.15) * 0.56 * uPulse;
    gl_FragColor = vec4(uColor * 1.15, glow);
  }
`;
const LOOT_GLOW_MAT_SAMPLE = new THREE.ShaderMaterial({
  transparent: true,
  depthWrite: false,
  blending: THREE.AdditiveBlending,
  uniforms: { uColor: { value: new THREE.Color(0xffffff) }, uPulse: { value: 1.0 } },
  vertexShader: LOOT_GLOW_VERT,
  fragmentShader: LOOT_GLOW_FRAG,
});
LOOT_GLOW_MAT_SAMPLE.userData.shared = true;

const poolLootGlow: THREE.ShaderMaterial[] = [];
const poolLootRing: THREE.MeshBasicMaterial[] = [];

function sacaLootGlow(color: number): THREE.ShaderMaterial {
  const m = poolLootGlow.pop() ?? LOOT_GLOW_MAT_SAMPLE.clone();
  m.userData.shared = true;
  m.uniforms.uColor.value.setHex(color);
  m.uniforms.uPulse.value = 1.0;
  return m;
}
function sacaLootRing(color: number): THREE.MeshBasicMaterial {
  const m = poolLootRing.pop() ?? new THREE.MeshBasicMaterial({
    map: warningTexture(),
    color,
    transparent: true,
    opacity: 0.78,
    side: THREE.DoubleSide,
    forceSinglePass: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  m.userData.shared = true;
  m.color.setHex(color);
  m.opacity = 0.78;
  return m;
}
export function materialesBotinPrecalentar(): THREE.Material[] {
  return [COIN_MAT, COIN_RING_MAT, LOOT_GLOW_MAT_SAMPLE];
}
export function geometriasBotinPrecalentar(): THREE.BufferGeometry[] {
  return [COIN_GEO, COIN_RING_GEO, DROP_UNIT_PLANE, DROP_RING_GEO];
}

const ICONOS_BOTIN_COMUNES = [
  'balsamo_sal', 'resina_templada', 'diapason_cuarzo', 'venda_ceniza',
  'quartz_dust', 'potion_minor', 'cracked_bolt', 'antidote',
  'potion_major', 'crystal_splinter', 'elemental_catalyst', 'resurrection_ember', 'vein_core',
];

export function precalientaIconosBotin(this: JuramentoGame): void {
  for (const id of ICONOS_BOTIN_COMUNES) {
    const icon = ITEMS[id]?.icon;
    if (!icon || this.spriteTexCache.has(icon)) continue;
    const tex = this.texLoader.load(icon, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      this.renderer.initTexture(t);
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.userData.shared = true;
    this.spriteTexCache.set(icon, tex);
  }
}

/** Monedas, objetos sueltos y trofeos de los custodios */

/** Proyecta un punto de botin fuera de colisionadores y muros de mazmorra para que siempre sea recogible */
export function puntoLibreDeBotin(this: JuramentoGame, x: number, z: number): [number, number] {
  let bx = Math.max(-16.5, Math.min(16.5, x));
  let bz = Math.max(-16.5, Math.min(16.5, z));
  if (this.currentZone) {
    [bx, bz] = empujarDeColisionadores(this.currentZone, bx, bz, 0.7, 1.2);
    if (this.currentZone.mazmorra) [bx, bz] = this.sueloLibre(bx, bz);
  }
  return [bx, bz];
}

/** Guarda para reutilizar los materiales del brillo y del aro de un botin que se quita del suelo */
function guardaMatsBotin(entry: { glowDisc: THREE.Mesh; ring: THREE.Mesh }): void {
  const gMat = entry.glowDisc.material as THREE.ShaderMaterial, rMat = entry.ring.material as THREE.MeshBasicMaterial;
  if (poolLootGlow.length < 32 && gMat?.uniforms?.uPulse) poolLootGlow.push(gMat);
  if (poolLootRing.length < 32 && rMat?.map) poolLootRing.push(rMat);
}

export function rebuildBossDropsForZone(this: JuramentoGame, zoneId: ZoneId): void {
  for (const d of this.liveBossDrops) guardaMatsBotin(d);
  while (this.bossDropsGroup.children.length > 0) {
    const ch = this.bossDropsGroup.children[0];
    this.bossDropsGroup.remove(ch);
    disposeObject(ch);
  }
  this.liveBossDrops = [];
  this.clearCoinPickups();
  for (const drop of this.progress.pendingBossDrops ?? []) {
    if (drop.zone === zoneId) {
      [drop.x, drop.z] = this.puntoLibreDeBotin(drop.x, drop.z);
      this.spawnBossDropMesh(drop);
    }
  }
}

export function clearCoinPickups(this: JuramentoGame): void {
  while (this.coinPickupsGroup.children.length > 0) {
    const ch = this.coinPickupsGroup.children[0];
    this.coinPickupsGroup.remove(ch);
    disposeObject(ch);
  }
  this.liveCoinPickups = [];
}

export function spawnCoinDropCluster(this: JuramentoGame, x: number, z: number, totalValue: number): void {
  const safeTotal = Math.max(0, Math.floor(totalValue));
  if (safeTotal <= 0) return;
  const coinCount = safeTotal <= 3 ? safeTotal : safeTotal <= 8 ? 3 : 4;
  const baseEach = Math.floor(safeTotal / coinCount);
  let remainder = safeTotal - baseEach * coinCount;

  for (let i = 0; i < coinCount; i++) {
    const value = baseEach + (remainder > 0 ? 1 : 0);
    if (remainder > 0) remainder--;
    const angle = (i / coinCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.7;
    const dist = 0.75 + Math.random() * 1.15;
    const [targetX, targetZ] = this.puntoLibreDeBotin(x + Math.cos(angle) * dist, z + Math.sin(angle) * dist);
    this.spawnCoinPickup(x, z, targetX, targetZ, value);
  }
}

export function spawnCoinPickup(this: JuramentoGame,
  startX: number,
  startZ: number,
  targetX: number,
  targetZ: number,
  value: number
): void {
  const g = new THREE.Group();
  g.position.set(startX, 0, startZ);

  // Gleaming bronze-and-gold physical coin disc
  const coinMesh = new THREE.Mesh(COIN_GEO, COIN_MAT);
  coinMesh.position.y = 0.34;
  coinMesh.renderOrder = 13;
  g.add(coinMesh);

  // Warm golden ground ring so coins stand out cleanly on dark stone/ash floors
  const glowRing = new THREE.Mesh(COIN_RING_GEO, COIN_RING_MAT);
  glowRing.rotation.x = -Math.PI / 2;
  glowRing.position.y = 0.055;
  glowRing.renderOrder = 5;
  g.add(glowRing);

  this.coinPickupsGroup.add(g);
  this.liveCoinPickups.push({
    group: g,
    coinMesh,
    glowRing,
    value,
    startX,
    startZ,
    targetX,
    targetZ,
    x: startX,
    z: startZ,
    spawnElapsed: 0,
    spawnDuration: 0.34 + Math.random() * 0.1,
    peakY: 1.05 + Math.random() * 0.45,
    phase: Math.random() * Math.PI * 2,
    collected: false,
    collectElapsed: 0,
  });
}

export function updateCoinPickups(this: JuramentoGame, dt: number): void {
  if (this.liveCoinPickups.length === 0) return;
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;

  for (let i = this.liveCoinPickups.length - 1; i >= 0; i--) {
    const c = this.liveCoinPickups[i];
    c.phase += dt * 4.2;

    if (c.collected) {
      c.collectElapsed += dt;
      const t = Math.min(1, c.collectElapsed / 0.15);
      const s = Math.max(0.001, 1 - t);
      c.group.scale.setScalar(s);
      c.group.position.x = THREE.MathUtils.lerp(c.x, px, t);
      c.group.position.z = THREE.MathUtils.lerp(c.z, pz, t);
      c.coinMesh.position.y = 0.34 + t * 0.65;
      if (t >= 1) {
        this.coinPickupsGroup.remove(c.group);
        disposeObject(c.group);
        this.liveCoinPickups.splice(i, 1);
      }
      continue;
    }

    if (c.spawnElapsed < c.spawnDuration) {
      c.spawnElapsed = Math.min(c.spawnDuration, c.spawnElapsed + dt);
      const t = c.spawnElapsed / c.spawnDuration;
      // Ease-out quad horizontal scatter + parabolic hop arc
      const ease = 1 - (1 - t) * (1 - t);
      c.x = THREE.MathUtils.lerp(c.startX, c.targetX, ease);
      c.z = THREE.MathUtils.lerp(c.startZ, c.targetZ, ease);
      c.group.position.set(c.x, 0, c.z);
      c.coinMesh.position.y = 0.34 + 4 * t * (1 - t) * c.peakY;
      c.coinMesh.rotation.y += dt * 11.0;
    } else {
      c.coinMesh.position.y = 0.34 + Math.sin(c.phase) * 0.08;
      c.coinMesh.rotation.y += dt * 3.4;
    }

    const pulse = 0.85 + Math.sin(c.phase * 1.3) * 0.2;
    c.glowRing.scale.setScalar(pulse);

    // Walk-over physical collection (after brief initial scatter arc)
    if (this.screen === 'playing' && c.spawnElapsed >= 0.16) {
      const dist = Math.hypot(px - c.x, pz - c.z);
      if (dist <= 1.85) {
        c.collected = true;
        c.collectElapsed = 0;
        playerEconomy.addCoins(c.value);
        this.audio.playDropChime('monedas');
        this.vfxParticles.burst(c.x, 0.45, c.z, 0xffd86b, 10, {
          speed: 2.6,
          upward: 2.8,
          life: 0.42,
          spread: 0.3,
        });
        const pt = this.projectToScreen(c.x, 1.2, c.z);
        if (pt) this.hud.spawnFloatingNumber(pt.sx, pt.sy, precio(c.value, { signo: '+', grande: true }), 'moneda');
        void saveProgress(this.snapshotProgress());
      }
    }
  }
}

export function getOrLoadIconTexture(this: JuramentoGame, path: string): THREE.Texture {
  let tex = this.spriteTexCache.get(path);
  if (!tex) {
    tex = this.texLoader.load(path);
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.LinearFilter;
    tex.minFilter = THREE.LinearMipmapLinearFilter;
    tex.userData.shared = true;
    this.spriteTexCache.set(path, tex);
  }
  return tex;
}

export function resolveDropIconPath(this: JuramentoGame, drop: PendingBossDrop): string {
  if (drop.iconPath) return drop.iconPath;
  if (drop.weaponId && WEAPONS[drop.weaponId]?.icon) return WEAPONS[drop.weaponId].icon;
  if (drop.itemIds && drop.itemIds.length > 0 && ITEMS[drop.itemIds[0]]?.icon) {
    return ITEMS[drop.itemIds[0]].icon;
  }
  if (drop.armorId && EQUIPMENT[drop.armorId]?.icon) return EQUIPMENT[drop.armorId].icon;
  if (drop.accessoryId && EQUIPMENT[drop.accessoryId]?.icon) return EQUIPMENT[drop.accessoryId].icon;
  return 'assets/icons/item_crystal_splinter.png';
}

export function spawnWorldLootDrop(this: JuramentoGame, opts: {
  x: number;
  z: number;
  itemId?: string;
  quantity?: number;
  weaponId?: WeaponId;
  armorId?: ArmorId;
  accessoryId?: AccessoryId;
  colorHex?: number;
}): void {
  const zone = this.currentZone?.id ?? this.progress.zone;
  const [clampedX, clampedZ] = this.puntoLibreDeBotin(opts.x, opts.z);
  let name = _t('juego.botin.botin');
  let iconPath = 'assets/icons/item_quartz_dust.png';
  if (opts.weaponId && WEAPONS[opts.weaponId]) {
    name = WEAPONS[opts.weaponId].name;
    iconPath = WEAPONS[opts.weaponId].icon;
  } else if (opts.armorId && EQUIPMENT[opts.armorId]) {
    name = EQUIPMENT[opts.armorId].name;
    iconPath = EQUIPMENT[opts.armorId].icon;
  } else if (opts.accessoryId && EQUIPMENT[opts.accessoryId]) {
    name = EQUIPMENT[opts.accessoryId].name;
    iconPath = EQUIPMENT[opts.accessoryId].icon;
  } else if (opts.itemId && ITEMS[opts.itemId]) {
    const qty = opts.quantity ?? 1;
    name = qty > 1 ? `${ITEMS[opts.itemId].name} ×${qty}` : ITEMS[opts.itemId].name;
    iconPath = ITEMS[opts.itemId].icon;
  }
  const drop: PendingBossDrop = {
    id: `world_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
    custodian: 'world',
    zone,
    x: clampedX,
    z: clampedZ,
    get label() { return _t('juego.botin.recoger', { p0: name }); },
    colorHex: opts.colorHex ?? RAREZAS[rarezaBotin(opts.itemId ? { ...opts, itemIds: [opts.itemId] } : opts)].hex,
    iconPath,
    itemIds: opts.itemId ? [opts.itemId] : undefined,
    quantity: opts.quantity ?? 1,
    weaponId: opts.weaponId,
    armorId: opts.armorId,
    accessoryId: opts.accessoryId,
  };
  this.progress.pendingBossDrops.push(drop);
  this.spawnBossDropMesh(drop);
}

export function spawnBossDropMesh(this: JuramentoGame, drop: PendingBossDrop): void {
  if (this.liveBossDrops.some((d) => d.drop.id === drop.id)) return;
  const g = new THREE.Group();
  g.position.set(drop.x, 0, drop.z);
  // luz, anillo y chispas en el color de la rareza; se mira el contenido porque una partida guardada trae colores viejos
  const color = RAREZAS[rarezaBotin(drop)].hex;

  // Real PNG item / weapon / relic sprite grounded on the floor (no giant crystal meshes!)
  const iconPath = this.resolveDropIconPath(drop);
  const iconTex = this.getOrLoadIconTexture(iconPath);
  const isMajorRelic = drop.custodian !== 'world' || Boolean(drop.weaponId || drop.armorId);
  const spriteSize = isMajorRelic ? 1.18 : 0.92;
  const spriteMat = new THREE.MeshBasicMaterial({
    map: iconTex,
    transparent: true,
    alphaTest: 0.1,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  const sprite = new THREE.Mesh(DROP_UNIT_PLANE, spriteMat);
  sprite.scale.set(spriteSize, spriteSize, 1);
  sprite.position.y = 0.68;
  sprite.quaternion.copy(GROUNDED_BILLBOARD_Q);
  sprite.renderOrder = 14;
  g.add(sprite);

  // Soft radial expanding ground light disc (~2.8 m diameter luminous aura on the ground)
  const glowMat = sacaLootGlow(color);
  const glowSize = isMajorRelic ? 5.2 : 3.8;
  const glowDisc = new THREE.Mesh(DROP_UNIT_PLANE, glowMat);
  glowDisc.scale.set(glowSize, glowSize, 1);
  glowDisc.rotation.x = -Math.PI / 2;
  glowDisc.position.y = 0.055;
  glowDisc.renderOrder = 4;
  g.add(glowDisc);

  // Expanding rarity-colored floor ring (expands outward a few meters and resets smoothly)
  const ringMat = sacaLootRing(color);
  const ring = new THREE.Mesh(DROP_RING_GEO, ringMat);
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.062;
  ring.renderOrder = 5;
  g.add(ring);

  this.bossDropsGroup.add(g);
  this.liveBossDrops.push({
    drop,
    group: g,
    sprite,
    ring,
    glowDisc,
    sparkleTimer: 0.12,
    chimeCooldown: 0,
    phase: Math.random() * Math.PI * 2,
  });
}

export function updateBossDrops(this: JuramentoGame, dt: number): void {
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;
  for (const entry of this.liveBossDrops) {
    entry.phase += dt * 2.6;
    entry.sprite.position.y = 0.66 + Math.sin(entry.phase) * 0.11;

    // Expanding ground light ring wave (up to ~2.8m radius)
    const waveT = (entry.phase * 0.42) % 1;
    const ringScale = 0.65 + waveT * 3.1;
    entry.ring.scale.setScalar(ringScale);
    (entry.ring.material as THREE.MeshBasicMaterial).opacity = (1 - waveT) * 0.72;

    const glowMat = entry.glowDisc.material as THREE.ShaderMaterial;
    glowMat.uniforms.uPulse.value = 0.85 + Math.sin(entry.phase * 1.4) * 0.2;

    // Spark stars rising around the item sprite, in its rarity color
    entry.sparkleTimer -= dt;
    if (entry.sparkleTimer <= 0) {
      entry.sparkleTimer = 0.26;
      this.vfxParticles.burst(entry.drop.x, 0.42, entry.drop.z, RAREZAS[rarezaBotin(entry.drop)].hex, 6, {
        forma: 'chispa',
        speed: 0.9,
        upward: 2.1,
        gravity: -0.6,
        life: 0.6,
        spread: 0.55,
      });
    }

    // Crystalline proximity chime as Sela approaches within ~4.8m
    if (entry.chimeCooldown > 0) {
      entry.chimeCooldown = Math.max(0, entry.chimeCooldown - dt);
    } else if (this.screen === 'playing' && Math.hypot(px - entry.drop.x, pz - entry.drop.z) <= 4.8) {
      entry.chimeCooldown = 4.5;
      this.audio.playDropChime();
    }
  }
}

export function collectBossDrop(this: JuramentoGame, drop: PendingBossDrop): void {
  const idx = this.progress.pendingBossDrops.findIndex((d) => d.id === drop.id);
  if (idx >= 0) {
    this.progress.pendingBossDrops.splice(idx, 1);
  }
  const liveIdx = this.liveBossDrops.findIndex((d) => d.drop.id === drop.id);
  if (liveIdx >= 0) {
    const entry = this.liveBossDrops[liveIdx];
    guardaMatsBotin(entry);
    const grp = entry.group;
    this.bossDropsGroup.remove(grp);
    disposeObject(grp);
    this.liveBossDrops.splice(liveIdx, 1);
  }

  this.audio.playDropChime();
  if (drop.custodian !== 'world') {
    this.audio.suena('reliquia', { volume: 0.78, rate: 1, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('atb_full', { volume: 0.78 }));
  }
  this.vfxParticles.ringBurst(drop.x, 0.55, drop.z, 3.2, 0xffd86b, 26);
  this.vfxParticles.burst(drop.x, 0.95, drop.z, RAREZAS[rarezaBotin(drop)].hex, 22, { forma: 'chispa', speed: 3.2, upward: 3.0, life: 0.6 });

  const grantedNames: string[] = [];
  const qty = Math.max(1, drop.quantity ?? 1);
  if (drop.itemIds) {
    for (const itemId of drop.itemIds) {
      const itemDef = ITEMS[itemId];
      const isKey = itemDef?.category === 'key';
      const had = (this.progress.inventory[itemId] ?? 0) > 0;
      if (isKey) {
        this.progress.inventory[itemId] = Math.max(1, (this.progress.inventory[itemId] ?? 0) + (had ? 0 : 1));
        if (!had) {
          if (itemDef) grantedNames.push(nombreConRareza(itemDef));
          this.hud.enqueueAcquisitionPopup(buildItemAcquisitionPayload(itemId));
        }
      } else {
        this.progress.inventory[itemId] = (this.progress.inventory[itemId] ?? 0) + qty;
        if (itemDef) grantedNames.push(nombreConRareza(itemDef, qty > 1 ? ` ×${qty}` : ''));
      }
    }
  }
  if (drop.weaponId && !this.progress.unlockedWeapons.includes(drop.weaponId)) {
    this.progress.unlockedWeapons.push(drop.weaponId);
    ordenArma(this.progress, drop.weaponId);
    const w = WEAPONS[drop.weaponId];
    if (w) grantedNames.push(nombreConRareza(w));
    this.hud.enqueueAcquisitionPopup(buildWeaponAcquisitionPayload(drop.weaponId));
  }
  if (drop.armorId && !this.progress.ownedEquipment.includes(drop.armorId)) {
    this.progress.ownedEquipment.push(drop.armorId);
    const eq = EQUIPMENT[drop.armorId];
    if (eq) grantedNames.push(nombreConRareza(eq));
    this.hud.enqueueAcquisitionPopup(buildEquipmentAcquisitionPayload(drop.armorId));
  }
  if (drop.accessoryId && !this.progress.ownedEquipment.includes(drop.accessoryId)) {
    this.progress.ownedEquipment.push(drop.accessoryId);
    const eq = EQUIPMENT[drop.accessoryId];
    if (eq) grantedNames.push(nombreConRareza(eq));
    this.hud.enqueueAcquisitionPopup(buildEquipmentAcquisitionPayload(drop.accessoryId));
  }

  let toastOjos: string | null = null;
  if (drop.custodian === 'rey_ciego') {
    const yaTeniaOjos = Boolean(this.progress.ojosAbiertos);
    this.progress.ojosAbiertos = true;
    if (!yaTeniaOjos) {
      this.progress.atb = Math.min(this.maxAtb, this.progress.atb + 1);
      for (const e of this.progress.equipos) e.atb = Math.min(this.maxAtb, e.atb + 1);
    }
    let subidosOjos = 0;
    if (!this.progress.ojosAbiertosNiveles) {
      this.progress.ojosAbiertosNiveles = true;
      subidosOjos = this.subeNiveles(NIVELES_OJOS);
    }
    if (!yaTeniaOjos || subidosOjos > 0) {
      grantedNames.push(_t('juego.botin.ojos_abiertos'));
      toastOjos = subidosOjos > 0
        ? _t('juego.botin.ojos_abiertos_niveles', { p0: subidosOjos, p1: this.progress.level })
        : _t('juego.botin.ojos_abiertos_poder');
    }
    if (this.currentZone?.id === 'alto_sello') {
      const altar = this.currentZone.interactables.find((i) => i.id === 'mother_altar');
      if (altar) {
        altar.label = _t('juego.botin.tocar_el_altar_del_cristal');
        altar.dialogueId = 'altar_ready';
      }
    }
  }

  if (toastOjos) {
    this.hud.toast(toastOjos, 4.0, true);
  } else if (grantedNames.length > 0) {
    this.hud.toast(_t('juego.botin.recogido', { p0: grantedNames.join(', ') }), 3.0, true);
  }
  uneEsquirla(this);
  revisaMisiones(this);
  this.refreshQuestMarkers();
  void saveProgress(this.snapshotProgress());
}
