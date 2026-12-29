import * as THREE from 'three';
import { CODIGO_FORMA, FORMA, daForma, formaDe, resuelveElemento, resuelveForma, type ConfigElemento, type ElementoParticula, type Forma, type FormaResuelta } from './formas';
import { escalaCantidad, factorGlobalVfx, factorSistema, reportaVivasVfx } from './presupuestoVfx';

interface BurstParticle {
  active: boolean;
  x: number;
  y: number;
  z: number;
  vx: number;
  vy: number;
  vz: number;
  gravity: number;
  life: number;
  maxLife: number;
  size: number;
  r: number;
  g: number;
  b: number;
  /** 0 normal, 1 sube (hielo), 2 cae (cuarzo) */
  mov: number;
  age: number;
  ox: number;
  oy: number;
  oz: number;
  ang: number;
  sd: number;
  hv: number;
  up: number;
  hx: number;
  hz: number;
  sv: number;
  h0: number;
  vy0: number;
  t1: number;
  t2: number;
  v1: number;
  giroCfg: number;
  destello: boolean;
  baseSize: number;
  halo: boolean;
  reducido: boolean;
  capa: number;
  protegido: boolean;
}

/**
 * Pooled GPU-friendly 3D particle system + dynamic spell flash light.
 * Zero per-frame allocations and constant light count (no WebGL shader recompiles).
 */
const _col = new THREE.Color();
/** Escala del juego: 1 metro = 160 px de duo3 (64 px = 0.4 m del emisor actual) */
const PX_A_M = 1 / 160;
const GRAVEDAD_PX = 1500;
const SUELO = 0.05;
const REDUCIDO_MEDIA = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;

export class ParticleVfxSystem {
  private readonly maxParticles = 380;
  private particles: BurstParticle[] = [];
  private positions: Float32Array;
  private crystalPositions: Float32Array;
  private colors: Float32Array;
  private formas!: Float32Array;
  private vidas: Float32Array;
  private datos: Float32Array;
  private giros: Float32Array;
  private vels: Float32Array;
  private avfx: Float32Array;
  private geo: THREE.BufferGeometry;
  private crystalGeo: THREE.BufferGeometry;
  private points: THREE.Points;
  private crystalPoints: THREE.Points;
  private accDestello = 0;

  // Dedicated stylized crimson blood droplets (NormalBlending so deep red pops cleanly)
  private readonly maxBlood = 160;
  private blood: BurstParticle[] = [];
  private bloodPositions: Float32Array;
  private bloodColors: Float32Array;
  private bloodVidas: Float32Array;
  private bloodDatos: Float32Array;
  private bloodGiros: Float32Array;
  private bloodVels: Float32Array;
  private bloodGeo: THREE.BufferGeometry;
  private bloodPoints: THREE.Points;

  // Dynamic pooled spell/impact flash light (always in scene, intensity 0 when idle)
  private flashLight: THREE.PointLight;
  private flashLife = 0;
  private flashMaxLife = 0.25;
  private flashPeakIntensity = 0;

  // Ambient ember timer
  private ambientAccum = 0;
  private aliveCount = 0;
  private aliveBloodCount = 0;
  private lastFlashTime = 0;

  constructor(scene: THREE.Scene) {
    this.positions = new Float32Array(this.maxParticles * 3);
    this.crystalPositions = new Float32Array(this.maxParticles * 3);
    this.colors = new Float32Array(this.maxParticles * 3);
    this.formas = new Float32Array(this.maxParticles);
    this.vidas = new Float32Array(this.maxParticles);
    this.datos = new Float32Array(this.maxParticles * 4);
    this.giros = new Float32Array(this.maxParticles);
    this.vels = new Float32Array(this.maxParticles * 3);
    this.avfx = new Float32Array(this.maxParticles * 2);

    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, gravity: 0, life: 0, maxLife: 1, size: 1,
        r: 1, g: 1, b: 1,
        mov: 0, age: 0, ox: 0, oy: 0, oz: 0, ang: 0, sd: 0, hv: 0, up: 0, hx: 0, hz: 0, sv: 0,
        h0: 0, vy0: 0, t1: 0, t2: 0, v1: 0, giroCfg: 1, destello: false, baseSize: 1, halo: false, reducido: false, capa: 0, protegido: false,
      });
      this.positions[i * 3 + 1] = -99;
      this.crystalPositions[i * 3 + 1] = -99;
      this.vidas[i] = 1;
      this.datos[i * 4 + 2] = 1;
      this.datos[i * 4 + 3] = 1;
      this.avfx[i * 2] = -1;
    }

    this.geo = new THREE.BufferGeometry();
    const attrColor = new THREE.BufferAttribute(this.colors, 3);
    const attrForma = new THREE.BufferAttribute(this.formas, 1);
    const attrVida = new THREE.BufferAttribute(this.vidas, 1);
    const attrDatos = new THREE.BufferAttribute(this.datos, 4);
    const attrGiro = new THREE.BufferAttribute(this.giros, 1);
    const attrVel = new THREE.BufferAttribute(this.vels, 3);
    const attrVfx = new THREE.BufferAttribute(this.avfx, 2);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('color', attrColor);
    this.geo.setAttribute('aForma', attrForma);
    this.geo.setAttribute('aVida', attrVida);
    this.geo.setAttribute('aDatos', attrDatos);
    this.geo.setAttribute('aGiro', attrGiro);
    this.geo.setAttribute('aVel', attrVel);
    this.geo.setAttribute('aVfx', attrVfx);

    const mat = new THREE.PointsMaterial({
      size: 0.4,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    daForma(mat, true, { vfx: true });
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    this.points.renderOrder = 1;
    scene.add(this.points);

    // Cristales: mezcla normal para que tapen lo que hay detras y no se quemen a blanco (una sola llamada extra)
    this.crystalGeo = new THREE.BufferGeometry();
    this.crystalGeo.setAttribute('position', new THREE.BufferAttribute(this.crystalPositions, 3));
    this.crystalGeo.setAttribute('color', attrColor);
    this.crystalGeo.setAttribute('aForma', attrForma);
    this.crystalGeo.setAttribute('aVida', attrVida);
    this.crystalGeo.setAttribute('aDatos', attrDatos);
    this.crystalGeo.setAttribute('aGiro', attrGiro);
    this.crystalGeo.setAttribute('aVel', attrVel);
    this.crystalGeo.setAttribute('aVfx', attrVfx);
    const crystalMat = new THREE.PointsMaterial({
      size: 0.4,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    daForma(crystalMat, true, { vfx: true });
    this.crystalPoints = new THREE.Points(this.crystalGeo, crystalMat);
    this.crystalPoints.frustumCulled = false;
    this.crystalPoints.renderOrder = 0;
    scene.add(this.crystalPoints);

    // Crimson blood droplets pool
    this.bloodPositions = new Float32Array(this.maxBlood * 3);
    this.bloodColors = new Float32Array(this.maxBlood * 3);
    this.bloodVidas = new Float32Array(this.maxBlood);
    this.bloodDatos = new Float32Array(this.maxBlood * 4);
    this.bloodGiros = new Float32Array(this.maxBlood);
    this.bloodVels = new Float32Array(this.maxBlood * 3);
    for (let i = 0; i < this.maxBlood; i++) {
      this.blood.push({
        active: false,
        x: 0, y: -99, z: 0, vx: 0, vy: 0, vz: 0, gravity: 11.5, life: 0, maxLife: 0.6, size: 1,
        r: 0.85, g: 0.08, b: 0.12,
        mov: 0, age: 0, ox: 0, oy: 0, oz: 0, ang: 0, sd: 0, hv: 0, up: 0, hx: 0, hz: 0, sv: 0,
        h0: 0, vy0: 0, t1: 0, t2: 0, v1: 0, giroCfg: 1, destello: false, baseSize: 1, halo: false, reducido: false, capa: 0, protegido: false,
      });
      this.bloodPositions[i * 3 + 1] = -99;
      this.bloodVidas[i] = 1;
      this.bloodDatos[i * 4 + 2] = 1;
      this.bloodDatos[i * 4 + 3] = 1;
    }
    this.bloodGeo = new THREE.BufferGeometry();
    this.bloodGeo.setAttribute('position', new THREE.BufferAttribute(this.bloodPositions, 3));
    this.bloodGeo.setAttribute('color', new THREE.BufferAttribute(this.bloodColors, 3));
    this.bloodGeo.setAttribute('aVida', new THREE.BufferAttribute(this.bloodVidas, 1));
    this.bloodGeo.setAttribute('aDatos', new THREE.BufferAttribute(this.bloodDatos, 4));
    this.bloodGeo.setAttribute('aGiro', new THREE.BufferAttribute(this.bloodGiros, 1));
    this.bloodGeo.setAttribute('aVel', new THREE.BufferAttribute(this.bloodVels, 3));
    const bloodMat = new THREE.PointsMaterial({
      size: 0.3,
      vertexColors: true,
      transparent: true,
      opacity: 0.94,
      blending: THREE.NormalBlending,
      depthWrite: false,
    });
    daForma(bloodMat, false).value = FORMA.gota;
    this.bloodPoints = new THREE.Points(this.bloodGeo, bloodMat);
    this.bloodPoints.frustumCulled = false;
    scene.add(this.bloodPoints);

    this.flashLight = new THREE.PointLight(0x72e0ee, 0, 22, 1.5);
    this.flashLight.position.set(0, 2.2, 0);
    scene.add(this.flashLight);
  }

  flash(x: number, y: number, z: number, colorHex: number, intensity = 28, duration = 0.28): void {
    if (REDUCIDO_MEDIA?.matches) return; // efectos reducidos: sin destello de luz
    const now = performance.now();
    // Si ya hay un destello mas fuerte en el mismo instante, no sobrescribirlo
    if (now - this.lastFlashTime < 40 && this.flashLife > 0 && intensity < this.flashPeakIntensity) return;
    this.lastFlashTime = now;
    this.flashLight.position.set(x, y, z);
    this.flashLight.color.setHex(colorHex);
    this.flashPeakIntensity = intensity;
    this.flashMaxLife = Math.max(0.05, duration);
    this.flashLife = this.flashMaxLife;
    this.flashLight.intensity = intensity;
  }

  /** Luz puntual reutilizable y tenue para los especiales (la misma linterna del sistema, sin crear luces). */
  luzSutil(x: number, y: number, z: number, colorHex: number, intensity = 2.2, duration = 0.5): void {
    if (REDUCIDO_MEDIA?.matches) return;
    this.flashLight.position.set(x, y, z);
    this.flashLight.color.setHex(colorHex);
    this.flashPeakIntensity = intensity;
    this.flashMaxLife = Math.max(0.05, duration);
    this.flashLife = this.flashMaxLife;
    this.flashLight.intensity = intensity;
  }

  /**
   * Stylized crimson blood droplets bursting directionally on impact.
   */
  bloodBurst(
    x: number,
    y: number,
    z: number,
    dirX = 0,
    dirZ = 0,
    count = 16,
    intensity = 1.0
  ): void {
    const fPres = this.aliveBloodCount > 12 ? factorGlobalVfx(x, y, z) * factorSistema(this.aliveBloodCount, 56, 100, 0.12) : 1.0;
    const target = fPres >= 0.999 ? count : escalaCantidad(count, fPres, count >= 4 ? 1 : 0);
    if (target <= 0) return;
    let spawned = 0;
    for (let i = 0; i < this.maxBlood && spawned < target; i++) {
      const p = this.blood[i];
      if (p.active) continue;
      this.aliveBloodCount++;
      const ang = Math.random() * Math.PI * 2;
      const spd = (2.2 + Math.random() * 4.2) * intensity;
      p.active = true;
      p.x = x + (Math.random() - 0.5) * 0.35;
      p.y = y + (Math.random() - 0.4) * 0.45;
      p.z = z + (Math.random() - 0.5) * 0.35;
      p.vx = Math.cos(ang) * spd + dirX * (2.6 * intensity);
      p.vy = (2.4 + Math.random() * 3.4) * intensity;
      p.vz = Math.sin(ang) * spd + dirZ * (2.6 * intensity);
      p.gravity = 12.5;
      p.maxLife = 0.42 + Math.random() * 0.36;
      p.life = p.maxLife;
      const bright = Math.random();
      p.r = 0.72 + bright * 0.28;
      p.g = 0.04 + bright * 0.1;
      p.b = 0.07 + bright * 0.09;
      this.bloodDatos[i * 4] = Math.random();
      this.bloodDatos[i * 4 + 1] = Math.random() * 6.283;
      this.bloodDatos[i * 4 + 2] = 1;
      this.bloodDatos[i * 4 + 3] = 1;
      this.bloodGiros[i] = 0;
      this.bloodVidas[i] = 0;
      this.bloodVels[i * 3] = p.vx; this.bloodVels[i * 3 + 1] = p.vy; this.bloodVels[i * 3 + 2] = p.vz;
      spawned++;
    }
    if (spawned) {
      reportaVivasVfx(this.aliveCount, this.aliveBloodCount);
      (this.bloodGeo.getAttribute('aDatos') as THREE.BufferAttribute).needsUpdate = true;
      (this.bloodGeo.getAttribute('aGiro') as THREE.BufferAttribute).needsUpdate = true;
      (this.bloodGeo.getAttribute('aVida') as THREE.BufferAttribute).needsUpdate = true;
      (this.bloodGeo.getAttribute('aVel') as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  private tocaDestello(proporcion: number): boolean {
    if (proporcion <= 0) return false;
    if (proporcion >= 1) return true;
    this.accDestello += proporcion;
    if (this.accDestello >= 1) {
      this.accDestello -= 1;
      return true;
    }
    return false;
  }

  private buscaHueco(protegido: boolean): number {
    for (let i = 0; i < this.maxParticles; i++) {
      if (!this.particles[i].active) return i;
    }
    if (!protegido) return -1;
    // Si el cupo está lleno, los efectos no protegidos (enemigos/ambiente) ceden antes que los poderes de Sela
    let mejor = -1, menorVida = Infinity;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.protegido && p.life < menorVida) {
        menorVida = p.life;
        mejor = i;
      }
    }
    if (mejor >= 0) {
      this.particles[mejor].active = false;
      this.aliveCount = Math.max(0, this.aliveCount - 1);
    }
    return mejor;
  }

  private nace(
    i: number,
    p: BurstParticle,
    colorHex: number,
    res: FormaResuelta,
    x: number,
    y: number,
    z: number,
    vx0: number,
    vy0: number,
    vz0: number,
    baseLife: number,
    gravity: number,
    vidaDirecta = false,
    colorPropio = false,
    protegido = false,
    escalaTam = 1
  ): void {
    const cfg = res.cfg;
    const esDest = this.tocaDestello(cfg.destellos);
    const codigo = esDest ? CODIGO_FORMA.destello : res.codigo;
    const colHex = colorPropio ? colorHex : esDest ? (cfg.colorDestello ?? colorHex) : (cfg.color ?? colorHex);
    const col = _col.setHex(colHex);
    const exacto = colorPropio || (esDest ? cfg.colorDestello !== undefined : cfg.color !== undefined);
    const mov = cfg.movimiento === 'sube' ? 1 : cfg.movimiento === 'cae' ? 2 : 0;
    const reducido = REDUCIDO_MEDIA?.matches ?? false;
    const esFormaCristal = res.codigo === CODIGO_FORMA.cristal;
    const esCristal = codigo === CODIGO_FORMA.cristal;
    const ta = mov !== 0 ? 0.6 + Math.random() * 0.6 : 1;
    const size = (mov !== 0
      ? cfg.tamano * ta * (esDest ? 1 : esFormaCristal ? 52 / 64 : 1)
      : cfg.tamano) * escalaTam;

    p.active = true;
    p.protegido = protegido;
    p.mov = mov;
    p.age = 0;
    p.ox = x; p.oy = y; p.oz = z;
    p.destello = esDest;
    p.baseSize = size;
    p.giroCfg = cfg.giro;
    p.reducido = reducido;
    p.capa = esCristal ? 1 : 0;
    p.halo = !reducido && res.elemento === 'hielo' && esDest;
    p.ang = 0; p.sd = 0; p.hv = 0; p.up = 0; p.hx = 0; p.hz = 0; p.sv = 0;
    p.h0 = 0; p.vy0 = 0; p.t1 = 0; p.t2 = 0; p.v1 = 0;
    p.r = exacto ? col.r : Math.min(1, col.r * (0.85 + Math.random() * 0.35));
    p.g = exacto ? col.g : Math.min(1, col.g * (0.85 + Math.random() * 0.35));
    p.b = exacto ? col.b : Math.min(1, col.b * (0.85 + Math.random() * 0.35));
    p.size = size;

    this.formas[i] = codigo;
    this.datos[i * 4] = Math.random();
    this.datos[i * 4 + 1] = Math.random() * Math.PI * 2;
    this.datos[i * 4 + 2] = size;
    this.datos[i * 4 + 3] = cfg.brillo;
    this.giros[i] = res.silueta && res.codigo === FORMA.gota ? 0 : cfg.giro;
    this.avfx[i * 2] = -1;
    this.avfx[i * 2 + 1] = p.halo ? 1 : 0;
    this.vidas[i] = 0;

    if (mov === 0) {
      p.x = x; p.y = y; p.z = z;
      p.vx = vx0; p.vy = vy0; p.vz = vz0;
      p.gravity = gravity;
      p.maxLife = vidaDirecta ? baseLife * cfg.duracion : baseLife * cfg.duracion * (0.65 + Math.random() * 0.6);
      p.life = p.maxLife;
    } else {
      const ang = Math.random() * Math.PI * 2;
      const sd = Math.random();
      const hv = (60 + Math.random() * 190) * PX_A_M;
      const up = (150 + Math.random() * 270) * PX_A_M;
      p.ang = ang; p.sd = sd; p.hv = hv; p.up = up;
      p.hx = Math.cos(ang); p.hz = Math.sin(ang); p.sv = Math.sin(ang);
      const vi = (0.9 + Math.random() * 0.85) * cfg.duracion;
      if (mov === 1) {
        p.maxLife = vi;
        p.x = x; p.y = y; p.z = z;
        p.vx = 0; p.vy = 0; p.vz = 0; p.gravity = 0;
      } else {
        const g = GRAVEDAD_PX * PX_A_M;
        const h0 = Math.max(0, y - SUELO);
        const vy0 = up * 1.45 - p.sv * hv * 0.5;
        const t1 = (vy0 + Math.sqrt(vy0 * vy0 + 2 * g * h0)) / g;
        const vHit = Math.max(0, g * t1 - vy0);
        const v1 = vHit * 0.36;
        const t2 = (2 * v1) / g;
        p.h0 = h0; p.vy0 = vy0; p.t1 = t1; p.t2 = t2; p.v1 = v1; p.gravity = g;
        p.maxLife = Math.max(vi, t1 + t2 + 0.35);
        p.x = x; p.y = y; p.z = z;
        p.vx = 0; p.vy = 0; p.vz = 0;
      }
      p.life = p.maxLife;
    }
    this.vels[i * 3] = p.vx; this.vels[i * 3 + 1] = p.vy; this.vels[i * 3 + 2] = p.vz;
  }

  burst(
    x: number,
    y: number,
    z: number,
    colorHex: number,
    count = 16,
    opts?: {
      speed?: number;
      upward?: number;
      gravity?: number;
      life?: number;
      spread?: number;
      forma?: Forma;
      elemento?: ElementoParticula | 'escarcha';
      /** conserva el color pedido aunque el JSON del elemento traiga otro */
      colorPropio?: boolean;
      /** direccion del golpe para las particulas normales (gota), con cono alrededor */
      dir?: { x: number; y: number; z: number };
      /** factor que multiplica la cantidad con efectos reducidos (por defecto 0,5; los especiales usan 1 para controlar su 1/3) */
      factorReducido?: number;
      /** poderes de Sela: no pierden particulas por presupuesto compartido ni calidad automatica */
      protegido?: boolean;
      /** escala visual opcional solo para el tamaño dibujado (?poderes=...) */
      escalaTam?: number;
    }
  ): void {
    const res = opts?.elemento ? resuelveElemento(opts.elemento) : resuelveForma(opts?.forma ?? formaDe(colorHex));
    const cfg = res.cfg;
    const reducido = REDUCIDO_MEDIA?.matches ?? false;
    const protegido = Boolean(opts?.protegido);
    const escalaTam = opts?.escalaTam ?? 1;
    const baseTotal = Math.max(0, Math.round(count * cfg.cantidad * (reducido ? (opts?.factorReducido ?? 0.5) : 1)));
    const fPres = protegido || this.aliveCount <= 24 ? 1.0 : factorGlobalVfx(x, y, z) * factorSistema(this.aliveCount, 150, 260, 0.1);
    const total = fPres >= 0.999 ? baseTotal : escalaCantidad(baseTotal, fPres, baseTotal >= 4 ? 1 : 0);
    if (total <= 0) return;
    const speed = opts?.speed ?? 4.2;
    const upward = opts?.upward ?? 2.8;
    const gravity = opts?.gravity ?? 6.5;
    const baseLife = opts?.life ?? 0.55;
    const spread = opts?.spread ?? 0.35;
    const dir = opts?.dir;
    const dirLen = dir ? Math.max(0.001, Math.hypot(dir.x, dir.y, dir.z)) : 1;

    let spawned = 0;
    for (let s = 0; s < total; s++) {
      const i = this.buscaHueco(protegido);
      if (i < 0) break;
      const p = this.particles[i];
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      const px = x + (Math.random() - 0.5) * spread;
      const py = y + (Math.random() - 0.5) * spread * 0.5;
      const pz = z + (Math.random() - 0.5) * spread;
      let vx = Math.cos(ang) * spd, vy = upward * (0.4 + Math.random() * 0.85), vz = Math.sin(ang) * spd;
      if (dir) {
        const d = spd / dirLen;
        vx = dir.x * d + (Math.random() - 0.5) * spread * 2.2;
        vy = dir.y * d + upward * (0.25 + Math.random() * 0.55);
        vz = dir.z * d + (Math.random() - 0.5) * spread * 2.2;
      }
      this.nace(i, p, colorHex, res, px, py, pz, vx, vy, vz, baseLife, gravity, false, Boolean(opts?.colorPropio), protegido, escalaTam);
      this.aliveCount++;
      spawned++;
    }
    if (spawned) {
      reportaVivasVfx(this.aliveCount, this.aliveBloodCount);
      for (const k of ['aForma', 'aDatos', 'aGiro', 'aVida', 'aVel', 'aVfx']) (this.geo.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  ringBurst(x: number, y: number, z: number, radius: number, colorHex: number, count = 24, opts?: { elemento?: ElementoParticula | 'escarcha'; forma?: Forma; colorPropio?: boolean; protegido?: boolean; escalaTam?: number }): void {
    const res = opts?.elemento ? resuelveElemento(opts.elemento) : resuelveForma(opts?.forma ?? formaDe(colorHex));
    const cfg = res.cfg;
    const reducido = REDUCIDO_MEDIA?.matches ?? false;
    const protegido = Boolean(opts?.protegido);
    const escalaTam = opts?.escalaTam ?? 1;
    const baseTotal = Math.max(0, Math.round(count * cfg.cantidad * (reducido ? 0.5 : 1)));
    const fPres = protegido || this.aliveCount <= 24 ? 1.0 : factorGlobalVfx(x, y, z) * factorSistema(this.aliveCount, 150, 260, 0.1);
    const total = fPres >= 0.999 ? baseTotal : escalaCantidad(baseTotal, fPres, baseTotal >= 6 ? 2 : 0);
    if (total <= 0) return;
    let spawned = 0;
    for (let s = 0; s < total; s++) {
      const i = this.buscaHueco(protegido);
      if (i < 0) break;
      const p = this.particles[i];
      const ang = (spawned / Math.max(1, total)) * Math.PI * 2 + Math.random() * 0.15;
      const px = x + Math.cos(ang) * radius * 0.3;
      const py = y + Math.random() * 0.25;
      const pz = z + Math.sin(ang) * radius * 0.3;
      this.nace(i, p, colorHex, res, px, py, pz, Math.cos(ang) * (radius * 2.2), 1.2 + Math.random() * 1.4, Math.sin(ang) * (radius * 2.2), 0.52 + Math.random() * 0.22, 3.2, true, Boolean(opts?.colorPropio), protegido, escalaTam);
      this.aliveCount++;
      spawned++;
    }
    if (spawned) {
      reportaVivasVfx(this.aliveCount, this.aliveBloodCount);
      for (const k of ['aForma', 'aDatos', 'aGiro', 'aVida', 'aVel', 'aVfx']) (this.geo.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  emitAmbient(
    dt: number,
    lanterns: Array<{ x: number; y: number; z: number; color: number }>,
    playerPos: THREE.Vector3,
    bossPos: { x: number; z: number; phase: number } | null
  ): void {
    this.ambientAccum += dt;
    if (this.ambientAccum < 0.09) return;
    this.ambientAccum = 0;

    // Warm torch embers rising from lanterns
    if (lanterns.length > 0) {
      const l = lanterns[Math.floor(Math.random() * lanterns.length)];
      this.burst(l.x, l.y + 0.15, l.z, l.color, 1, {
        speed: 0.45,
        upward: 1.5,
        gravity: -0.35,
        life: 0.9,
        spread: 0.35,
      });
    }

    // Subtle cold quartz shimmer from Sela's left palm
    if (Math.random() < 0.45) {
      this.burst(playerPos.x + 0.32, 0.95, playerPos.z + 0.12, 0x8ce8ff, 1, {
        elemento: 'cuarzo',
        speed: 0.3,
        upward: 0.7,
        gravity: -0.15,
        life: 0.65,
        spread: 0.18,
      });
    }

    // Dramatic boss aura motes
    if (bossPos) {
      const auraColor = bossPos.phase >= 3 ? 0xff4655 : bossPos.phase === 2 ? 0xff9b38 : 0x72e0ee;
      this.burst(bossPos.x, 0.8, bossPos.z, auraColor, bossPos.phase >= 2 ? 3 : 2, {
        speed: 1.6,
        upward: 2.4,
        gravity: -0.4,
        life: 0.75,
        spread: 1.4,
      });
    }
  }

  update(dt: number): void {
    // Update dynamic flash light
    if (this.flashLife > 0) {
      this.flashLife = Math.max(0, this.flashLife - dt);
      const t = this.flashLife / this.flashMaxLife;
      this.flashLight.intensity = this.flashPeakIntensity * t * t;
    } else if (this.flashLight.intensity !== 0) {
      this.flashLight.intensity = 0;
    }

    let dirty = false, datosDirty = false, vfxDirty = false, vivas = 0;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        p.protegido = false;
        this.positions[i * 3 + 1] = -99;
        this.crystalPositions[i * 3 + 1] = -99;
        this.vidas[i] = 1;
        this.avfx[i * 2] = -1;
        vfxDirty = true;
        continue;
      }
      vivas++;
      if (p.mov === 0) {
        p.vy -= p.gravity * dt;
        p.x += p.vx * dt;
        p.y = Math.max(0.05, p.y + p.vy * dt);
        p.z += p.vz * dt;
      } else if (p.mov === 1) {
        p.age += dt;
        const t = p.age, k = 1 - Math.exp(-3.2 * t);
        const swayK = p.reducido ? 0 : Math.min(1, t * 2);
        const sway = swayK > 0 ? Math.sin(t * 2.1 + p.sd * 9) * (0.1 + 0.0875 * p.sd) * swayK : 0;
        p.x = p.ox + p.hx * p.hv * 0.75 * k + sway;
        p.z = p.oz + p.hz * p.hv * 0.75 * k;
        p.y = p.oy - p.sv * p.hv * 0.28 * k + 70 * PX_A_M * k + p.up * 0.33 * t;
        const ek = 3.2 * Math.exp(-3.2 * t);
        const swayD = swayK > 0 ? Math.cos(t * 2.1 + p.sd * 9) * 2.1 * (0.1 + 0.0875 * p.sd) * swayK : 0;
        p.vx = p.hx * p.hv * 0.75 * ek + swayD;
        p.vz = p.hz * p.hv * 0.75 * ek;
        p.vy = p.up * 0.33 + 70 * PX_A_M * ek - p.sv * p.hv * 0.28 * ek;
        const f = t / p.maxLife;
        const anim = f < 0.72 ? f * 0.55 : f;
        this.avfx[i * 2] = anim * p.giroCfg;
        vfxDirty = true;
      } else {
        p.age += dt;
        const t = p.age, tLand = p.t1 + p.t2;
        let h: number;
        if (t < p.t1) h = Math.max(0, p.h0 + p.vy0 * t - 0.5 * p.gravity * t * t);
        else { const tau = t - p.t1; h = Math.max(0, p.v1 * tau - 0.5 * p.gravity * tau * tau); }
        const td = Math.min(t, p.t1) + Math.max(0, Math.min(t - p.t1, p.t2)) * 0.5;
        p.x = p.ox + p.hx * p.hv * 1.15 * td;
        p.z = p.oz + p.hz * p.hv * 1.15 * td;
        p.y = Math.max(SUELO, SUELO + h);
        if (t < tLand) {
          const vh = t < p.t1 ? p.vy0 - p.gravity * t : p.v1 - p.gravity * (t - p.t1);
          const hspd = t < p.t1 ? 1 : 0.5;
          p.vy = vh; p.vx = p.hx * p.hv * 1.15 * hspd; p.vz = p.hz * p.hv * 1.15 * hspd;
        } else {
          p.y = SUELO; p.vx = 0; p.vy = 0; p.vz = 0;
        }
        const anim = Math.min(t, tLand) / p.maxLife * 0.55;
        this.avfx[i * 2] = anim * p.giroCfg;
        vfxDirty = true;
      }
      const fade = Math.max(0, p.life / p.maxLife);
      if (p.mov !== 0 && this.formas[i] === CODIGO_FORMA.cristal) {
        const lifeFrac = 1 - fade;
        const shrink = lifeFrac >= 0.72 ? Math.max(0.001, 1 - (lifeFrac - 0.72) * 2.6) : 1;
        const sz = p.baseSize * shrink;
        if (sz !== this.datos[i * 4 + 2]) { this.datos[i * 4 + 2] = sz; datosDirty = true; }
      }
      if (p.capa === 1) {
        this.crystalPositions[i * 3] = p.x;
        this.crystalPositions[i * 3 + 1] = p.y;
        this.crystalPositions[i * 3 + 2] = p.z;
        this.positions[i * 3 + 1] = -99;
      } else {
        this.positions[i * 3] = p.x;
        this.positions[i * 3 + 1] = p.y;
        this.positions[i * 3 + 2] = p.z;
        this.crystalPositions[i * 3 + 1] = -99;
      }
      this.colors[i * 3] = p.r * fade;
      this.colors[i * 3 + 1] = p.g * fade;
      this.colors[i * 3 + 2] = p.b * fade;
      this.vidas[i] = Math.min(1, Math.max(0, 1 - fade));
      this.vels[i * 3] = p.vx; this.vels[i * 3 + 1] = p.vy; this.vels[i * 3 + 2] = p.vz;
    }

    if (dirty) {
      for (const k of ['color', 'aVida', 'aVel']) (this.geo.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
      (this.geo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
      (this.crystalGeo.getAttribute('position') as THREE.BufferAttribute).needsUpdate = true;
    }
    if (datosDirty) (this.geo.getAttribute('aDatos') as THREE.BufferAttribute).needsUpdate = true;
    if (vfxDirty) (this.geo.getAttribute('aVfx') as THREE.BufferAttribute).needsUpdate = true;

    let bloodDirty = false, bloodVivas = 0;
    for (let i = 0; i < this.maxBlood; i++) {
      const p = this.blood[i];
      if (!p.active) continue;
      bloodDirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.bloodPositions[i * 3 + 1] = -99;
        this.bloodVidas[i] = 1;
        continue;
      }
      bloodVivas++;
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      if (p.y <= 0.06) {
        p.y = 0.06;
        p.vx *= 0.45;
        p.vz *= 0.45;
        p.vy = 0;
      }
      p.z += p.vz * dt;

      const fade = Math.max(0.25, p.life / p.maxLife);
      this.bloodPositions[i * 3] = p.x;
      this.bloodPositions[i * 3 + 1] = p.y;
      this.bloodPositions[i * 3 + 2] = p.z;
      this.bloodColors[i * 3] = p.r * fade;
      this.bloodColors[i * 3 + 1] = p.g * fade;
      this.bloodColors[i * 3 + 2] = p.b * fade;
      this.bloodVidas[i] = Math.min(1, Math.max(0, 1 - p.life / p.maxLife));
      this.bloodVels[i * 3] = p.vx; this.bloodVels[i * 3 + 1] = p.vy; this.bloodVels[i * 3 + 2] = p.vz;
    }

    if (bloodDirty) {
      for (const k of ['position', 'color', 'aVida', 'aVel']) (this.bloodGeo.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
    }
    this.aliveCount = vivas;
    this.aliveBloodCount = bloodVivas;
    reportaVivasVfx(vivas, bloodVivas);
  }
}
