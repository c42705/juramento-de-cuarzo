import * as THREE from 'three';
import { FORMA, CONFIG_NEUTRA, daForma, formaDe, resuelveForma, type Forma } from './formas';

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
}

/**
 * Pooled GPU-friendly 3D particle system + dynamic spell flash light.
 * Zero per-frame allocations and constant light count (no WebGL shader recompiles).
 */
const _col = new THREE.Color();

export class ParticleVfxSystem {
  private readonly maxParticles = 380;
  private particles: BurstParticle[] = [];
  private positions: Float32Array;
  private colors: Float32Array;
  private formas!: Float32Array;
  private vidas: Float32Array;
  private datos: Float32Array;
  private giros: Float32Array;
  private vels: Float32Array;
  private geo: THREE.BufferGeometry;
  private points: THREE.Points;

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

  constructor(scene: THREE.Scene) {
    this.positions = new Float32Array(this.maxParticles * 3);
    this.colors = new Float32Array(this.maxParticles * 3);
    this.formas = new Float32Array(this.maxParticles);
    this.vidas = new Float32Array(this.maxParticles);
    this.datos = new Float32Array(this.maxParticles * 4);
    this.giros = new Float32Array(this.maxParticles);
    this.vels = new Float32Array(this.maxParticles * 3);

    for (let i = 0; i < this.maxParticles; i++) {
      this.particles.push({
        active: false,
        x: 0,
        y: -99,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 0,
        life: 0,
        maxLife: 1,
        size: 1,
        r: 1,
        g: 1,
        b: 1,
      });
      this.positions[i * 3 + 1] = -99;
      this.vidas[i] = 1;
      this.datos[i * 4 + 2] = 1;
      this.datos[i * 4 + 3] = 1;
    }

    this.geo = new THREE.BufferGeometry();
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.positions, 3));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.colors, 3));
    this.geo.setAttribute('aForma', new THREE.BufferAttribute(this.formas, 1));
    this.geo.setAttribute('aVida', new THREE.BufferAttribute(this.vidas, 1));
    this.geo.setAttribute('aDatos', new THREE.BufferAttribute(this.datos, 4));
    this.geo.setAttribute('aGiro', new THREE.BufferAttribute(this.giros, 1));
    this.geo.setAttribute('aVel', new THREE.BufferAttribute(this.vels, 3));

    const mat = new THREE.PointsMaterial({
      size: 0.4,
      vertexColors: true,
      transparent: true,
      opacity: 0.96,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
    });

    daForma(mat, true);
    this.points = new THREE.Points(this.geo, mat);
    this.points.frustumCulled = false;
    scene.add(this.points);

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
        x: 0,
        y: -99,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: 11.5,
        life: 0,
        maxLife: 0.6,
        size: 1,
        r: 0.85,
        g: 0.08,
        b: 0.12,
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
    let spawned = 0;
    for (let i = 0; i < this.maxBlood && spawned < count; i++) {
      const p = this.blood[i];
      if (p.active) continue;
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
      (this.bloodGeo.getAttribute('aDatos') as THREE.BufferAttribute).needsUpdate = true;
      (this.bloodGeo.getAttribute('aGiro') as THREE.BufferAttribute).needsUpdate = true;
      (this.bloodGeo.getAttribute('aVida') as THREE.BufferAttribute).needsUpdate = true;
      (this.bloodGeo.getAttribute('aVel') as THREE.BufferAttribute).needsUpdate = true;
    }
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
    }
  ): void {
    const col = _col.setHex(colorHex);
    const res = resuelveForma(opts?.forma ?? formaDe(colorHex));
    const cfg = res.cfg;
    const total = Math.max(0, Math.round(count * cfg.cantidad));
    const speed = opts?.speed ?? 4.2;
    const upward = opts?.upward ?? 2.8;
    const gravity = opts?.gravity ?? 6.5;
    const baseLife = opts?.life ?? 0.55;
    const spread = opts?.spread ?? 0.35;

    let spawned = 0;
    for (let i = 0; i < this.maxParticles && spawned < total; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      const ang = Math.random() * Math.PI * 2;
      const spd = speed * (0.45 + Math.random() * 0.75);
      p.active = true;
      this.formas[i] = res.codigo;
      this.datos[i * 4] = Math.random();
      this.datos[i * 4 + 1] = Math.random() * Math.PI * 2;
      this.datos[i * 4 + 2] = cfg.tamano;
      this.datos[i * 4 + 3] = cfg.brillo;
      this.giros[i] = res.silueta && res.codigo === FORMA.gota ? 0 : cfg.giro;
      p.x = x + (Math.random() - 0.5) * spread;
      p.y = y + (Math.random() - 0.5) * spread * 0.5;
      p.z = z + (Math.random() - 0.5) * spread;
      p.vx = Math.cos(ang) * spd;
      p.vy = upward * (0.4 + Math.random() * 0.85);
      p.vz = Math.sin(ang) * spd;
      p.gravity = gravity;
      p.maxLife = baseLife * cfg.duracion * (0.65 + Math.random() * 0.6);
      p.life = p.maxLife;
      p.r = Math.min(1, col.r * (0.85 + Math.random() * 0.35));
      p.g = Math.min(1, col.g * (0.85 + Math.random() * 0.35));
      p.b = Math.min(1, col.b * (0.85 + Math.random() * 0.35));
      this.vidas[i] = 0;
      this.vels[i * 3] = p.vx; this.vels[i * 3 + 1] = p.vy; this.vels[i * 3 + 2] = p.vz;
      spawned++;
    }
    if (spawned) {
      for (const k of ['aForma', 'aDatos', 'aGiro', 'aVida', 'aVel']) (this.geo.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  ringBurst(x: number, y: number, z: number, radius: number, colorHex: number, count = 24): void {
    const col = _col.setHex(colorHex);
    const res = resuelveForma(formaDe(colorHex));
    const cfg = res.cfg;
    const total = Math.max(0, Math.round(count * cfg.cantidad));
    let spawned = 0;
    for (let i = 0; i < this.maxParticles && spawned < total; i++) {
      const p = this.particles[i];
      if (p.active) continue;
      const ang = (spawned / Math.max(1, total)) * Math.PI * 2 + Math.random() * 0.15;
      p.active = true;
      this.formas[i] = res.codigo;
      this.datos[i * 4] = Math.random();
      this.datos[i * 4 + 1] = Math.random() * Math.PI * 2;
      this.datos[i * 4 + 2] = cfg.tamano;
      this.datos[i * 4 + 3] = cfg.brillo;
      this.giros[i] = res.silueta && res.codigo === FORMA.gota ? 0 : cfg.giro;
      p.x = x + Math.cos(ang) * radius * 0.3;
      p.y = y + Math.random() * 0.25;
      p.z = z + Math.sin(ang) * radius * 0.3;
      p.vx = Math.cos(ang) * (radius * 2.2);
      p.vy = 1.2 + Math.random() * 1.4;
      p.vz = Math.sin(ang) * (radius * 2.2);
      p.gravity = 3.2;
      p.maxLife = (0.52 + Math.random() * 0.22) * cfg.duracion;
      p.life = p.maxLife;
      p.r = col.r;
      p.g = col.g;
      p.b = col.b;
      this.vidas[i] = 0;
      this.vels[i * 3] = p.vx; this.vels[i * 3 + 1] = p.vy; this.vels[i * 3 + 2] = p.vz;
      spawned++;
    }
    if (spawned) {
      for (const k of ['aForma', 'aDatos', 'aGiro', 'aVida', 'aVel']) (this.geo.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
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

    let dirty = false;
    for (let i = 0; i < this.maxParticles; i++) {
      const p = this.particles[i];
      if (!p.active) continue;
      dirty = true;
      p.life -= dt;
      if (p.life <= 0) {
        p.active = false;
        this.positions[i * 3 + 1] = -99;
        this.vidas[i] = 1;
        continue;
      }
      p.vy -= p.gravity * dt;
      p.x += p.vx * dt;
      p.y = Math.max(0.05, p.y + p.vy * dt);
      p.z += p.vz * dt;

      const fade = Math.max(0, p.life / p.maxLife);
      this.positions[i * 3] = p.x;
      this.positions[i * 3 + 1] = p.y;
      this.positions[i * 3 + 2] = p.z;
      this.colors[i * 3] = p.r * fade;
      this.colors[i * 3 + 1] = p.g * fade;
      this.colors[i * 3 + 2] = p.b * fade;
      this.vidas[i] = Math.min(1, Math.max(0, 1 - fade));
      this.vels[i * 3] = p.vx; this.vels[i * 3 + 1] = p.vy; this.vels[i * 3 + 2] = p.vz;
    }

    if (dirty) {
      for (const k of ['position', 'color', 'aVida', 'aVel']) (this.geo.getAttribute(k) as THREE.BufferAttribute).needsUpdate = true;
    }

    let bloodDirty = false;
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
  }
}
