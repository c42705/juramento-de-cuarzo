import * as THREE from 'three';
import type { Deco } from './sceneryDeco';

export function house(this: Deco, x: number, z: number, w = 5, d = 4.2, ry = 0, gable = true): void {
    const M = this.at(x, z, ry);
    const H = 3.1;
    const F = d / 2;
    this.box('muro', M, w + 0.16, 0.95, d + 0.16, 0, 0.47, 0, 0, 0, 0, 0.45);
    this.box('yeso', M, w, H - 0.9, d, 0, 0.9 + (H - 0.9) / 2, 0, 0, 0, 0, 0.3);
    const beam = (bw: number, bh: number, bx: number, by: number, rz = 0): void => {
      for (const e of [1, -1]) this.box('madera', M, bw, bh, 0.13, bx, by, e * (F + 0.03), rz * e, 0, 0, 0.8);
    };
    for (const e of [-1, 0, 1]) beam(0.2, H - 0.9, e * (w / 2 - 0.08), 0.9 + (H - 0.9) / 2);
    beam(w + 0.3, 0.2, 0, 1.0);
    beam(w + 0.3, 0.22, 0, H);
    for (const e of [-1, 1]) beam(0.15, 1.9, e * w * 0.36, 2.02, e * 0.62);
    for (const sx of [-1, 1]) {
      for (const e of [-1, 0, 1]) this.box('madera', M, 0.13, H - 0.9, 0.2, sx * (w / 2 + 0.03), 0.9 + (H - 0.9) / 2, e * (F - 0.08), 0, 0, 0, 0.8);
      this.box('madera', M, 0.13, 0.22, d + 0.3, sx * (w / 2 + 0.03), H, 0, 0, 0, 0, 0.8);
    }
    // tejado: gable = la fachada muestra el hastial
    const R = gable ? this.at(0, 0, Math.PI / 2) : new THREE.Matrix4();
    const rw = gable ? d : w;
    const rd = gable ? w : d;
    const rise = rd * 0.48;
    const pitch = Math.atan2(rise, rd / 2);
    const slope = rd / 2 / Math.cos(pitch) + 0.5;
    const RM = M.clone().multiply(R);
    for (const e of [-1, 1]) this.tiles(RM, rw + 0.9, slope, pitch, H + rise + 0.12, 0, e);
    this.box('teja', RM, rw + 0.95, 0.16, 0.34, 0, H + rise + 0.16, 0, 0, 0, 0, 0.55);
    for (const e of [-1, 1]) {
      const g = new THREE.BufferGeometry();
      const q = (e * rw) / 2;
      const A = [q, H, -rd / 2], B = [q, H, rd / 2], C = [q, H + rise, 0];
      g.setAttribute('position', new THREE.Float32BufferAttribute(e > 0 ? [...B, ...A, ...C] : [...A, ...B, ...C], 3));
      this.solid('yeso', g, RM, 0.3);
      this.box('madera', RM, 0.13, rise, 0.18, q + e * 0.03, H + rise / 2, 0, 0, 0, 0, 0.8);
      for (const s of [-1, 1]) {
        this.box('madera', RM, 0.14, slope + 0.05, 0.2, q + e * 0.4, H + rise - (Math.sin(pitch) * slope) / 2, (s * Math.cos(pitch) * slope) / 2, 0, 0, -s * (Math.PI / 2 - pitch), 0.8);
        this.box('madera', RM, 0.13, rise * 0.62, 0.14, q + e * 0.03, H + rise * 0.3, s * rd * 0.17, 0, 0, -s * 0.62, 0.8);
      }
    }
    // ventanas y puerta de la fachada
    const win = (wx: number, wy: number, s = 1): void => {
      this.box('madera', M, 0.92 * s, 1.0 * s, 0.1, wx, wy, F + 0.05, 0, 0, 0, 0.8);
      for (const a of [-1, 1]) for (const b of [-1, 1]) this.box('luz', M, 0.32 * s, 0.36 * s, 0.06, wx + a * 0.19 * s, wy + b * 0.21 * s, F + 0.1);
      this.box('madera', M, 1.1 * s, 0.1, 0.24, wx, wy - 0.55 * s, F + 0.1, 0, 0, 0, 0.8);
    };
    win(-w * 0.27, 2.05);
    if (gable) win(0, H + rise * 0.36, 0.72);
    this.box('muro', M, 1.42, 2.3, 0.16, w * 0.23, 1.15, F + 0.09, 0, 0, 0, 0.45);
    this.box('puerta', M, 1.06, 2.05, 0.12, w * 0.23, 1.03, F + 0.16, 0, 0, 0, 0.6);
    this.box('muro', M, 1.7, 0.16, 0.7, w * 0.23, 0.08, F + 0.4, 0, 0, 0, 0.3);
    this.box('muro', M, 0.7, 1.7, 0.7, -w * 0.3, H + rise * 0.75, -d * 0.18, 0, 0, 0, 0.5);
    this.box('muro', M, 0.86, 0.16, 0.86, -w * 0.3, H + rise * 0.75 + 0.9, -d * 0.18, 0, 0, 0, 0.3);
    for (let i = 0; i < 9; i++) {
      const p = new THREE.Vector3(((i % 3) - 1) * w * 0.36, 0, (Math.floor(i / 3) - 1) * d * 0.36).applyMatrix4(M);
      this.stand(p.x, p.z, Math.max(w, d) * 0.24, 1.8);
    }
  }
