import * as THREE from 'three';
import { RUTAS_NPC, type RutaNpc } from '../data/npcPatrulla';
import { NpcRig } from '../systems/npcRig';
import { addRimLight, disposeObject } from '../world/scenery';
import type { BuiltZone, ZoneInteractable } from '../world/zonas/comun';
import { SPRITE_BOTTOM_PAD, createContactShadow, createGroundedSpriteGeometry, createOcclusionSilhouetteMaterial, empujarDeColisionadores } from './comun';
import type { JuramentoGame } from '../main';

const NPC_RADIO = 0.45;
const MIN_DIST_SELA = 1.15;
const MIN_DIST_NPC = 1.1;
/** Secuencia cíclica de poses fijas de caminata (paso A, cruce A, paso B, cruce B) */
const CICLO_CAMINATA = [1, 2, 3, 4] as const;
/** Metros por pose del ciclo (4 poses = 2 pasos, ~0,9 m por ciclo) */
const ZANCADA_POSE = 0.225;

export interface NpcPatrulla {
  id: string;
  inter: ZoneInteractable;
  group: THREE.Group;
  rig: NpcRig;
  ruta: RutaNpc | null;
  anclaX: number;
  anclaZ: number;
  x: number;
  z: number;
  indice: number;
  pausa: number;
  estado: 'camina' | 'espera' | 'atento';
  miraX: -1 | 1;
  relojPaso: number;
  atascado: number;
  isArenaNpc: boolean;
}

/** Limpia mallas, siluetas y texturas propias de los NPC de la zona actual */
export function limpiaNpcs(this: JuramentoGame): void {
  for (const p of this.npcPatrols) p.rig.dispose();
  this.npcPatrols = [];
  for (const npc of this.npcMeshes) {
    this.scene.remove(npc);
    disposeObject(npc);
  }
  this.npcMeshes = [];
  this.arenaNpcMeshes = [];
  this.npcSprites = [];
  this.activeNpcId = null;
}

/** Instancia los NPC de la zona con su lienzo de poses fijas y su ruta de patrulla */
export function creaNpcs(this: JuramentoGame, built: BuiltZone): void {
  for (const inter of built.interactables) {
    if (!inter.spritePath) continue;
    const baseTex = this.spriteTexCache.get(inter.spritePath);
    if (!baseTex) continue;
    const rig = new NpcRig(inter.spritePath, baseTex);
    const g = new THREE.Group();
    const s = inter.spriteScale ?? 2.0;
    const pad = SPRITE_BOTTOM_PAD[inter.spritePath] ?? 0.06;
    const mat = new THREE.MeshStandardMaterial({
      map: rig.texture,
      transparent: true,
      alphaTest: 0.45,
      side: THREE.DoubleSide,
      forceSinglePass: true,
      roughness: 0.85,
    });
    addRimLight(mat);
    const planeGeo = createGroundedSpriteGeometry(s, s, pad);
    const plane = new THREE.Mesh(planeGeo, mat);
    plane.position.y = 0.04;
    plane.castShadow = true;
    plane.renderOrder = 10;
    g.add(plane);

    const npcSil = new THREE.Mesh(planeGeo, createOcclusionSilhouetteMaterial(rig.texture, 0xe8d29c, 0.52));
    npcSil.position.set(0, 0.04, 0.05);
    npcSil.renderOrder = 24;
    g.add(npcSil);
    this.npcSprites.push(plane, npcSil);
    g.add(createContactShadow(0.72));
    g.position.set(inter.x, 0, inter.z);
    this.scene.add(g);
    this.npcMeshes.push(g);
    this.arenaNpcMeshes.push({ id: inter.id, group: g, isArenaNpc: Boolean(inter.isArenaNpc) });

    const ruta = RUTAS_NPC[inter.id] ?? null;
    const anclaX = ruta?.puesto?.x ?? inter.x;
    const anclaZ = ruta?.puesto?.z ?? inter.z;
    // Arranca hacia el siguiente punto si la posición inicial coincide con el punto 0
    let indice = 0;
    if (ruta && ruta.puntos.length > 1) {
      const p0 = ruta.puntos[0];
      if (Math.hypot(inter.x - p0.x, inter.z - p0.z) < 0.35) indice = 1;
    }
    this.npcPatrols.push({
      id: inter.id,
      inter,
      group: g,
      rig,
      ruta,
      anclaX,
      anclaZ,
      x: inter.x,
      z: inter.z,
      indice,
      pausa: 0.6,
      estado: 'espera',
      miraX: rig.corte.miraBase,
      relojPaso: 0,
      atascado: 0,
      isArenaNpc: Boolean(inter.isArenaNpc),
    });
  }
}

/** Activa o desactiva la patrulla en caliente (desde consola de pruebas o configuración) */
export function setNpcPatrullan(this: JuramentoGame, activo: boolean): void {
  this.npcPatrullan = Boolean(activo);
  if (!this.npcPatrullan) {
    for (const p of this.npcPatrols) {
      p.estado = 'espera';
      p.relojPaso = 0;
      p.rig.ponPose(0, p.miraX);
    }
  }
}

/** Asegura que el NPC en diálogo/tienda se quede quieto mirando a Sela */
export function enfocaNpcEnDialogo(this: JuramentoGame): void {
  if (!this.npcPatrullan) return;
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;
  for (const p of this.npcPatrols) {
    const dist = Math.hypot(px - p.x, pz - p.z);
    if (p.id === this.activeNpcId || dist <= (p.ruta?.radioAtencion ?? p.inter.radius + 0.5)) {
      if (Math.abs(px - p.x) > 0.18) p.miraX = px >= p.x ? 1 : -1;
      p.estado = 'atento';
      p.relojPaso = 0;
      p.rig.ponPose(0, p.miraX);
    }
  }
}

/** Actualiza rutas, pausas, orientación hacia Sela, colisionadores y poses fijas de los NPC */
export function updateNpcs(this: JuramentoGame, dt: number): void {
  if (!this.npcPatrullan || this.npcPatrols.length === 0) return;

  const bossActivo = this.hasActiveBoss();
  const px = this.playerGroup.position.x;
  const pz = this.playerGroup.position.z;

  for (const p of this.npcPatrols) {
    // En pelea de jefe: los arena_npcs se ocultan (como ahora) y el resto se detiene en calma
    if (bossActivo) {
      p.relojPaso = 0;
      p.rig.ponPose(0, p.miraX);
      continue;
    }
    const ruta = p.ruta;
    if (!ruta || ruta.puntos.length === 0) {
      p.rig.ponPose(0, p.miraX);
      continue;
    }

    // Asegura que ningún NPC patrullando empiece solapado con un colisionador cercano (ej. brasero de Alto Sello)
    const [cx, cz] = empujarDeColisionadores(this.currentZone, p.x, p.z, NPC_RADIO, 0.5);
    if (Math.hypot(cx - p.x, cz - p.z) > 1e-4) {
      p.x = cx;
      p.z = cz;
      p.group.position.set(p.x, 0, p.z);
      p.inter.x = p.x;
      p.inter.z = p.z;
    }

    const dxSela = px - p.x;
    const dzSela = pz - p.z;
    const distSela = Math.hypot(dxSela, dzSela);
    const umbralSela = p.estado === 'atento' ? ruta.radioAtencion + 0.35 : ruta.radioAtencion;
    const hablando = p.id === this.activeNpcId && (this.screen === 'dialogue' || this.screen === 'shop');

    // Si Sela está cerca o en diálogo con este NPC, se detiene y la mira
    if (hablando || distSela <= umbralSela) {
      p.estado = 'atento';
      p.relojPaso = 0;
      p.atascado = 0;
      if (Math.abs(dxSela) > 0.22) p.miraX = dxSela >= 0 ? 1 : -1;
      p.rig.ponPose(0, p.miraX);
      continue;
    }

    // Sela se alejó: pequeña pausa natural antes de retomar la marcha
    if (p.estado === 'atento') {
      p.estado = 'espera';
      p.pausa = 0.35;
    }

    if (p.estado === 'espera') {
      p.pausa -= dt;
      p.relojPaso = 0;
      p.rig.ponPose(0, p.miraX);
      if (p.pausa <= 0) p.estado = 'camina';
      continue;
    }

    // Estado 'camina': avanzar hacia el punto actual
    const meta = ruta.puntos[p.indice];
    const dx = meta.x - p.x;
    const dz = meta.z - p.z;
    const dist = Math.hypot(dx, dz);

    if (dist <= 0.12) {
      p.estado = 'espera';
      p.pausa = meta.pausa;
      if (meta.miraX) p.miraX = meta.miraX;
      p.indice = (p.indice + 1) % ruta.puntos.length;
      p.relojPaso = 0;
      p.atascado = 0;
      p.rig.ponPose(0, p.miraX);
      continue;
    }

    const ux = dx / dist;
    const uz = dz / dist;
    const paso = Math.min(dist, ruta.velocidad * dt);
    let nx = p.x + ux * paso;
    let nz = p.z + uz * paso;

    // Respetar colisionadores de la zona y límites del mapa
    [nx, nz] = empujarDeColisionadores(this.currentZone, nx, nz, NPC_RADIO, 0.5);

    // No alejarse nunca de su puesto (radio máximo respecto al ancla)
    const dax = nx - p.anclaX;
    const daz = nz - p.anclaZ;
    const da = Math.hypot(dax, daz);
    if (da > ruta.radioPuesto) {
      const k = ruta.radioPuesto / da;
      nx = p.anclaX + dax * k;
      nz = p.anclaZ + daz * k;
    }

    // No cruzarse con Sela ni empujarla
    const distSelaSig = Math.hypot(px - nx, pz - nz);
    if (distSelaSig < MIN_DIST_SELA && distSelaSig < distSela) {
      p.estado = 'atento';
      p.relojPaso = 0;
      if (Math.abs(dxSela) > 0.22) p.miraX = dxSela >= 0 ? 1 : -1;
      p.rig.ponPose(0, p.miraX);
      continue;
    }

    // Ceder el paso si otro NPC ocupa el camino
    let chocaOtro = false;
    for (const otro of this.npcPatrols) {
      if (otro === p) continue;
      const dAhora = Math.hypot(otro.x - p.x, otro.z - p.z);
      const dSig = Math.hypot(otro.x - nx, otro.z - nz);
      if (dSig < MIN_DIST_NPC && dSig < dAhora) {
        chocaOtro = true;
        break;
      }
    }
    if (chocaOtro) {
      p.relojPaso = 0;
      p.rig.ponPose(0, p.miraX);
      continue;
    }

    const movio = Math.hypot(nx - p.x, nz - p.z);
    if (movio < paso * 0.25) {
      p.atascado += dt;
      if (p.atascado > 0.7) {
        p.indice = (p.indice + 1) % ruta.puntos.length;
        p.estado = 'espera';
        p.pausa = 0.6;
        p.atascado = 0;
      }
      p.relojPaso = 0;
      p.rig.ponPose(0, p.miraX);
      continue;
    }
    p.atascado = 0;

    // Mirar hacia donde va (histéresis horizontal para no parpadear en tramos casi verticales)
    if (Math.abs(nx - p.x) > 0.002 && Math.abs(ux) > 0.16) {
      p.miraX = ux > 0 ? 1 : -1;
    }

    p.x = nx;
    p.z = nz;
    p.group.position.set(p.x, 0, p.z);
    // El punto de interacción (y los marcadores que lo siguen) acompaña al NPC
    p.inter.x = p.x;
    p.inter.z = p.z;

    // Animación de caminata por poses fijas: avanza con los metros recorridos de verdad,
    // no con el reloj; al frenar o chocar contra algo se para en vez de patinar.
    p.relojPaso += movio / ZANCADA_POSE;
    const cuadro = CICLO_CAMINATA[Math.floor(p.relojPaso) % CICLO_CAMINATA.length];
    p.rig.ponPose(cuadro, p.miraX);
  }

  // Mantiene los marcadores flotantes sincronizados en el mismo fotograma que el NPC
  for (const qm of this.questMarkers) {
    if (qm.follow) {
      qm.group.position.x = qm.follow.x;
      qm.group.position.z = qm.follow.z;
      qm.group.visible = !(qm.follow.isArenaNpc && bossActivo);
    }
  }
}
