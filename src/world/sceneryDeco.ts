import * as casas from './sceneryCasas';
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { rutaAsset } from '../systems/rutas';

/**
 * Escenario pintado: suelo que mezcla materiales con una mascara, matas con viento que Sela aparta,
 * arboles y arbustos de hojas recortadas, rocas, muros, casas y faroles.
 * Los recursos salen de tools/mundo/exportar.py -> assets/world/
 */
import { seeded, MaskPainter, planaNormal, sceneryUniforms, type GroundSpec, type SolidMat } from './sceneryComun';
const UP = new THREE.Vector3(0, 1, 0);
import type { Scenery } from './scenery';

/** Decorado de una zona: se declara con llamadas sueltas y al final se agrupa en pocas mallas */
export class Deco {
  readonly inst = new Map<string, { geo: THREE.BufferGeometry; mat: THREE.Material; m: THREE.Matrix4[]; c: THREE.Color[]; shadow: boolean }>();
  readonly solids = new Map<SolidMat, THREE.BufferGeometry[]>();
  readonly blocked: Array<[number, number, number]> = [];
  mask?: MaskPainter;
  spec?: GroundSpec;
  readonly rnd = seeded(77);
  readonly tmp = new THREE.Object3D();

  constructor(readonly s: Scenery, readonly group: THREE.Group) {}

  put(key: string, geo: THREE.BufferGeometry, mat: THREE.Material, x: number, y: number, z: number, scale: number | [number, number, number], ry: number, tint?: THREE.Color, shadow = true): void {
    let e = this.inst.get(key);
    if (!e) this.inst.set(key, (e = { geo, mat, m: [], c: [], shadow }));
    this.tmp.position.set(x, y, z);
    this.tmp.rotation.set(0, ry, 0);
    if (Array.isArray(scale)) this.tmp.scale.set(...scale);
    else this.tmp.scale.setScalar(scale);
    this.tmp.updateMatrix();
    e.m.push(this.tmp.matrix.clone());
    e.c.push(tint ?? new THREE.Color(1, 1, 1));
  }
  tint(v = 0.14): THREE.Color {
    const k = 1 - v + this.rnd() * v * 2;
    return new THREE.Color(k * (0.95 + this.rnd() * 0.14), k, k * (0.9 + this.rnd() * 0.1));
  }
  /** Reserva un circulo: sombra de contacto y sin hierba dentro */
  stand(x: number, z: number, r: number, shade = 1.7): void {
    this.blocked.push([x, z, r]);
    this.mask?.shade(x, z, r * shade);
  }

  ground(spec: GroundSpec): void {
    this.spec = spec;
    this.mask = new MaskPainter(spec.size ?? 60);
    spec.paint(this.mask);
  }

  lamina(n: string, x: number, z: number, k: number, t: THREE.Color): void {
    this.put(n, this.s.geos[n], this.s.mats[n], x, 0, z, [this.rnd() < 0.5 ? k : -k, k, k], 0, t);
  }
  pine(x: number, z: number, k = 1): void {
    const v = Math.floor(this.rnd() * 3);
    const ry = (this.rnd() - 0.5) * 6;
    const t = this.tint();
    if (this.s.piel?.sprites) this.lamina(`pino${v}`, x, z, k, t);
    else this.put(`pino${v}`, this.s.geos[`pino${v}`], this.s.mats.pino, x, 0, z, k, ry, t);
    if (!this.s.piel?.sprites) this.put('troncoPino', this.s.geos.troncoPino, this.s.mats.corteza, x, -0.03, z, k, ry);
    this.stand(x, z, 0.75 * k, 2.6);
    this.mask?.dirt(x, z, 1.9 * k, 0.75);
  }
  tree(x: number, z: number, k = 1): void {
    const v = Math.floor(this.rnd() * 2);
    if (this.s.piel?.sprites) this.lamina(`arbol${v}`, x, z, k, this.tint());
    else this.put(`arbol${v}`, this.s.geos[`arbol${v}`], this.s.mats.hoja, x, 0, z, k, (this.rnd() - 0.5) * 0.9, this.tint());
    if (!this.s.piel?.sprites) this.put('troncoArbol', this.s.geos.troncoArbol, this.s.mats.corteza, x, -0.03, z, k, this.rnd() * 6);
    this.stand(x, z, 0.7 * k, 2.6);
    this.mask?.dirt(x, z, 1.7 * k, 0.7);
  }
  bush(x: number, z: number, k = 1): void {
    const v = Math.floor(this.rnd() * 2);
    if (this.s.piel?.sprites) this.lamina(`arbusto${v}`, x, z, k * 1.1, this.tint(0.1));
    else this.put(`arbusto${v}`, this.s.geos[`arbusto${v}`], this.s.mats.hoja, x, 0, z, k * 1.12, (this.rnd() - 0.5) * 0.9, this.tint(0.18));
    this.stand(x, z, 0.8 * k, 1.8);
    if (this.rnd() < 0.7) this.fern(x + (this.rnd() < 0.5 ? -1 : 1) * 1.15 * k, z + 0.35 + this.rnd() * 0.4, 0.9);
  }
  fern(x: number, z: number, k = 1): void {
    const v = Math.floor(this.rnd() * 4);
    this.put(`helecho${v}`, this.s.models[`helecho${v}`], this.s.mats.helecho, x, 0, z, k * (v > 1 ? 1.5 : 1.05), this.rnd() * 6, new THREE.Color(1.25, 1.2, 1.0), false);
    this.mask?.shade(x, z, 0.6 * k, 0.6);
  }
  boulder(x: number, z: number, k = 1, tint = 0xffffff): void {
    const v = Math.floor(this.rnd() * 3);
    this.put(`roca${v}`, this.s.models[`roca${v}`], this.s.mats.roca, x, -0.14, z, k * [1.05, 0.95, 0.95][v], this.rnd() * 6, new THREE.Color(tint));
    this.stand(x, z, 0.95 * k, 1.8);
    const n = 1 + Math.floor(this.rnd() * 2);
    for (let i = 0; i < n; i++) {
      const a = this.rnd() * 6.28;
      this.stone(x + Math.cos(a) * 1.45 * k, z + Math.sin(a) * 1.35 * k, 0.3 + this.rnd() * 0.28, tint);
    }
  }
  stone(x: number, z: number, k = 0.3, tint = 0xffffff): void {
    const v = Math.floor(this.rnd() * 4);
    this.put(`piedra${v}`, this.s.models[`piedra${v}`], this.s.mats.piedra, x, -0.05 * k, z, k, this.rnd() * 6, new THREE.Color(tint), false);
    this.stand(x, z, 0.5 * k, 2);
  }
  barrel(x: number, z: number, k = 1.35): void {
    this.put('barril', this.s.models.barril, this.s.mats.barril, x, 0, z, k, this.rnd() * 6);
    this.stand(x, z, 0.4 * k, 1.9);
  }
  crate(x: number, z: number, ry = 0, y = 0, k = 1.5): void {
    this.put('caja', this.s.models.caja, this.s.mats.caja, x, y, z, [k * 1.35, k * 1.1, k * 0.72], ry + Math.PI / 2);
    if (!y) this.stand(x, z, 0.5 * k, 1.9);
  }

  /** Bloque con textura a escala real; m coloca el bloque en el mundo */
  solid(mat: SolidMat, g: THREE.BufferGeometry, m: THREE.Matrix4, uvScale = 0.4, grain: 'y' | 'x' = 'y'): void {
    const q = g.index ? g.toNonIndexed() : g;
    if (!q.attributes.normal) q.computeVertexNormals();
    const p = q.attributes.position;
    const n = q.attributes.normal;
    const uv = new Float32Array(p.count * 2);
    const off = this.rnd() * 5, piel = this.s.piel, lado = piel?.tam[mat === 'puerta' ? 'madera' : mat === 'cantera' ? 'yeso' : mat];
    if (piel && lado) uvScale = 1 / (lado * piel.px);
    const pArr = p.array, nArr = n.array, pCnt = p.count;
    for (let i = 0, i3 = 0, i2 = 0; i < pCnt; i++, i3 += 3, i2 += 2) {
      const ax = Math.abs(nArr[i3]);
      const ay = Math.abs(nArr[i3 + 1]);
      const az = Math.abs(nArr[i3 + 2]);
      let u = pArr[i3];
      let v = pArr[i3 + 1];
      if (ay > ax && ay > az) v = pArr[i3 + 2];
      else if (ax > az) u = pArr[i3 + 2];
      if (grain === 'x') { const t = u; u = v; v = t; }
      uv[i2] = u * uvScale + off;
      uv[i2 + 1] = v * uvScale + off * 0.37;
    }
    q.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    q.applyMatrix4(m);
    let l = this.solids.get(mat);
    if (!l) { l = []; this.solids.set(mat, l); }
    l.push(q);
  }
  private readonly _boxM = new THREE.Matrix4();
  private readonly _boxP = new THREE.Vector3();
  private readonly _boxQ = new THREE.Quaternion();
  private readonly _boxE = new THREE.Euler();
  private readonly _boxS = new THREE.Vector3(1, 1, 1);
  private readonly _idM = new THREE.Matrix4();
  box(mat: SolidMat, M: THREE.Matrix4, w: number, h: number, d: number, x: number, y: number, z: number, rz = 0, ry = 0, rx = 0, uvs = 0.4): void {
    this._boxP.set(x, y, z);
    this._boxE.set(rx, ry, rz);
    this._boxQ.setFromEuler(this._boxE);
    this._boxM.compose(this._boxP, this._boxQ, this._boxS).premultiply(M);
    this.solid(mat, new THREE.BoxGeometry(w, h, d), this._boxM, uvs, mat === 'madera' && w > h ? 'x' : 'y');
  }
  at(x: number, z: number, ry = 0): THREE.Matrix4 {
    return new THREE.Matrix4().compose(new THREE.Vector3(x, 0, z), new THREE.Quaternion().setFromAxisAngle(UP, ry), new THREE.Vector3(1, 1, 1));
  }

  /** Bloque suelto con la textura del decorado, centrado en (x, y, z) */
  bloque(mat: SolidMat, w: number, h: number, d: number, x: number, y: number, z: number, rz = 0, ry = 0): void {
    this.box(mat, this._idM, w, h, d, x, y, z, rz, ry);
  }
  /** Fuste o tambor vertical con la base en y */
  cilindro(mat: SolidMat, abajo: number, arriba: number, h: number, x: number, y: number, z: number, lados = 10): void {
    this._boxM.makeTranslation(x, y + h / 2, z);
    this.solid(mat, new THREE.CylinderGeometry(arriba, abajo, h, lados), this._boxM);
  }
  get laminas(): THREE.Material {
    return this.s.mats.interior;
  }
  sombra(x: number, z: number, r: number): void {
    this.stand(x, z, r);
  }
  /** Pieza que se mueve o se rompe: lo que construya f, alrededor del origen, va en un grupo propio */
  pieza(x: number, z: number, f: (d: Deco) => void): THREE.Group {
    const g = new THREE.Group(), d = new Deco(this.s, g);
    f(d);
    d.finish();
    g.position.set(x, 0, z);
    this.group.add(g);
    return g;
  }

  /** Muro bajo de piedra con remates irregulares y pilares en los extremos */
  wall(x: number, z: number, len: number, ry = 0): void {
    const M = this.at(x, z, ry);
    this.box('muro', M, len, 0.72, 0.5, 0, 0.36, 0, 0, 0, 0, 0.5);
    let a = -len / 2;
    while (a < len / 2 - 0.2) {
      const w = Math.min(len / 2 - a, 0.55 + this.rnd() * 0.45);
      this.box('muro', M, w - 0.035, 0.17 + this.rnd() * 0.05, 0.64 + this.rnd() * 0.06, a + w / 2, 0.8, 0, (this.rnd() - 0.5) * 0.04, (this.rnd() - 0.5) * 0.05, 0, 0.3);
      a += w;
    }
    for (const e of [-1, 1]) {
      this.box('muro', M, 0.8, 1.12, 0.8, (e * len) / 2, 0.56, 0, 0, 0, 0, 0.5);
      this.box('muro', M, 0.98, 0.2, 0.98, (e * len) / 2, 1.2, 0, 0, 0.03 * e, 0, 0.3);
    }
    for (let i = 0; i <= len; i += 0.8) this.stand(x + Math.cos(ry) * (i - len / 2), z - Math.sin(ry) * (i - len / 2), 0.42, 1.9);
  }
  fence(x: number, z: number, len: number, ry = 0): void {
    const M = this.at(x, z, ry);
    const n = Math.max(2, Math.round(len / 1.7) + 1);
    for (let i = 0; i < n; i++) {
      this.box('madera', M, 0.17, 1.05 + this.rnd() * 0.15, 0.17, -len / 2 + (len * i) / (n - 1), 0.52, 0, (this.rnd() - 0.5) * 0.09, this.rnd() * 0.4, (this.rnd() - 0.5) * 0.09, 0.9);
      if (i) for (const y of [0.4, 0.78]) this.box('madera', M, len / (n - 1) + 0.16, 0.11, 0.07, -len / 2 + (len * (i - 0.5)) / (n - 1), y, 0.08, (this.rnd() - 0.5) * 0.07, 0, 0, 0.9);
    }
    for (let i = 0; i <= len; i += 0.9) this.stand(x + Math.cos(ry) * (i - len / 2), z - Math.sin(ry) * (i - len / 2), 0.2, 2);
  }
  /** Farol de hierro con brazo: la luz queda en (x, 2.5, z) */
  lamp(x: number, z: number): void {
    const M = this.at(x, z - 0.62);
    this.box('muro', M, 0.62, 0.3, 0.62, 0, 0.15, 0, 0, 0, 0, 0.5);
    this.solid('hierro', new THREE.CylinderGeometry(0.055, 0.09, 2.5, 8), M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 1.5, 0)));
    this.solid('hierro', new THREE.CylinderGeometry(0.13, 0.17, 0.3, 8), M.clone().multiply(new THREE.Matrix4().makeTranslation(0, 0.44, 0)));
    this.put('farol', this.s.models.farol, this.s.mats.farol, x, 1.55, z - 0.2, 1.15, 0);
    this.solid('luz', new THREE.CylinderGeometry(0.13, 0.08, 0.26, 6), this.at(x, z).multiply(new THREE.Matrix4().makeTranslation(0, 2.66, 0.05)));
    this.stand(x, z - 0.62, 0.35, 2);
  }

  /** Pilar de sillares con remate de hierro para el farol */
  pillar(x: number, z: number): void {
    const M = this.at(x, z);
    this.box('muro', M, 1.02, 0.3, 1.02, 0, 0.15, 0, 0, 0.03, 0, 0.4);
    for (let i = 0; i < 4; i++) this.box('muro', M, 0.72 - i * 0.025, 0.4, 0.72 - i * 0.025, (this.rnd() - 0.5) * 0.04, 0.5 + i * 0.4, (this.rnd() - 0.5) * 0.04, 0, (this.rnd() - 0.5) * 0.14, 0, 0.4);
    this.box('muro', M, 0.94, 0.17, 0.94, 0, 1.97, 0, 0, -0.03, 0, 0.3);
    for (const a of [-1, 1]) for (const b of [-1, 1]) this.box('hierro', M, 0.045, 0.46, 0.045, a * 0.19, 2.28, b * 0.19);
    this.solid('hierro', new THREE.ConeGeometry(0.4, 0.32, 4), M.clone().multiply(new THREE.Matrix4().makeRotationY(Math.PI / 4)).multiply(new THREE.Matrix4().makeTranslation(0, 2.66, 0)));
    this.stand(x, z, 0.62, 1.8);
  }

  tiles(M: THREE.Matrix4, w: number, slope: number, pitch: number, y: number, z: number, side: number): void {
    // hileras de tejas solapadas: el escalon entre filas da la sombra
    const rows = Math.max(3, Math.round(slope / 0.42));
    for (let i = 0; i < rows; i++) {
      const s = ((i + 0.5) / rows) * slope;
      this.box('teja', M, w + (i % 2) * 0.05, 0.09, slope / rows + 0.1, (i % 2) * 0.04, y - Math.sin(pitch) * s + 0.02, z + side * Math.cos(pitch) * s, 0, 0, side * (pitch - 0.09), 0.55);
    }
  }
  /** Casa de entramado: zocalo de piedra, yeso, vigas, tejado y ventanas encendidas. La fachada mira a +z antes de girar */
    house = casas.house;

  /** Pozo de la plaza: brocal de sillares, postes y tejadillo a dos aguas */
  well(x: number, z: number): void {
    const M = this.at(x, z);
    for (let f = 0; f < 3; f++) for (let i = 0; i < 14; i++) {
      const a = ((i + (f % 2) * 0.5) / 14) * Math.PI * 2;
      const cap = f === 2;
      this.box('muro', M, 0.68, cap ? 0.22 : 0.46, cap ? 0.62 : 0.46, Math.cos(a) * 1.46, [0.23, 0.69, 1.03][f], Math.sin(a) * 1.46, 0, Math.PI / 2 - a, 0, 0.35);
    }
    for (const e of [-1, 1]) {
      this.box('madera', M, 0.22, 2.7, 0.22, e * 1.5, 2.2, 0, 0, 0, 0, 0.8);
      for (const s of [-1, 1]) this.box('madera', M, 0.13, 0.95, 0.13, e * 1.5, 3.2, s * 0.32, 0, 0, s * 0.75, 0.8);
      this.box('madera', M, 0.18, 0.18, 2.5, e * 1.5, 3.55, 0, 0, 0, 0, 0.8);
    }
    this.box('madera', M, 3.9, 0.2, 0.2, 0, 4.25, 0, 0, 0, 0, 0.8);
    for (const e of [-1, 1]) this.tiles(M, 3.9, 1.75, 0.62, 4.42, 0, e);
    this.box('teja', M, 4.0, 0.15, 0.3, 0, 4.46, 0, 0, 0, 0, 0.55);
    this.stand(x, z, 1.8, 1.6);
  }
  box3(mat: SolidMat, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0): void {
    this.box(mat, this.at(x, z, ry), w, h, d, 0, y, 0);
  }

  /** Cierra la zona: suelo, mallas agrupadas y matas */
  finish(grass = 0, look: { dry?: number; tint?: number; range?: number } = {}): void {
    for (const [k, e] of this.inst) {
      const idxCnt = e.geo.index ? e.geo.index.count : (e.geo.attributes.position?.count ?? 0);
      const trisPerInst = Math.floor(idxCnt / 3);
      // Modelos pesados (farol 20k, barril 11k, roca/piedra 8-10k tris) repartidos en instancias sueltas para permitir frustum culling en camara y sombra
      if (trisPerInst >= 2000 && e.m.length > 1) {
        for (let i = 0; i < e.m.length; i++) {
          const im = new THREE.InstancedMesh(e.geo, e.mat, 1);
          im.setMatrixAt(0, e.m[i]);
          im.setColorAt(0, e.c[i]);
          im.castShadow = e.shadow;
          im.receiveShadow = true;
          im.name = k;
          im.computeBoundingSphere();
          this.group.add(im);
        }
      } else {
        const im = new THREE.InstancedMesh(e.geo, e.mat, e.m.length);
        e.m.forEach((m, i) => { im.setMatrixAt(i, m); im.setColorAt(i, e.c[i]); });
        im.castShadow = e.shadow;
        im.receiveShadow = true;
        im.name = k;
        im.computeBoundingSphere();
        this.group.add(im);
      }
    }
    for (const [k, l] of this.solids) {
      const g = mergeGeometries(l.map((q) => { for (const n of Object.keys(q.attributes)) if (!['position', 'normal', 'uv'].includes(n)) q.deleteAttribute(n); return q; }))!;
      const me = new THREE.Mesh(g, this.s.mats[k]);
      me.castShadow = k !== 'luz';
      me.receiveShadow = true;
      me.userData.own = true;
      this.group.add(me);
    }
    if (this.spec && this.mask) {
      this.group.add(this.groundMesh(this.spec, this.mask));
      if (grass) this.grassChunks(grass, this.mask, look);
    }
  }

  groundMesh(sp: GroundSpec, mask: MaskPainter): THREE.Mesh {
    const size = mask.size;
    const tm = new THREE.CanvasTexture(mask.canvas);
    tm.flipY = false;
    const piel = this.s.piel;
    const blank = this.s.nor.tierra ?? planaNormal();
    const scaleArr = piel
      ? [sp.base, sp.mid, sp.path].map((n) => 1 / (piel.tam[n] * piel.px))
      : [sp.base, sp.mid, sp.path].map((n, i) => (this.s.bioma[n] ? 1 / this.s.bioma[n] : sp.scale[i]));
    const key = `_ground_${piel?.id ?? ''}`;
    let mat = this.s.mats[key] as THREE.MeshStandardMaterial | undefined;
    if (!mat) {
      mat = new THREE.MeshStandardMaterial({ color: sp.tint ?? 0xffffff, roughness: sp.rough ?? 0.93, metalness: 0 });
      const u = {
        uMask: { value: tm }, uNoise: { value: this.s.noise }, uSize: { value: size }, uScale: { value: new THREE.Vector3(scaleArr[0], scaleArr[1], scaleArr[2]) }, uGlow: { value: sp.glow ?? 0 }, uWet: sceneryUniforms.uWet,
        uHierba: { value: sp.base === 'hierba' ? 1.0 : 0.0 }, uPaneles: { value: sp.paneles ?? 0.0 }, uFirme: { value: sp.firme ?? -1.0 },
        tA: { value: this.s.map[sp.base] }, tB: { value: this.s.map[sp.mid] }, tC: { value: this.s.map[sp.path] },
        nA: { value: this.s.nor[sp.base] ?? blank }, nC: { value: this.s.nor[sp.path] ?? blank },
      };
      mat.userData.u = u;
      mat.userData.shared = true;
      mat.onBeforeCompile = (sh) => {
        Object.assign(sh.uniforms, u);
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix * vec4(position, 1.0)).xz;');
        sh.fragmentShader = sh.fragmentShader
          .replace('#include <common>', `#include <common>
            varying vec2 vW; uniform sampler2D uNoise, uMask, tA, tB, tC, nA, nC; uniform float uSize, uGlow, uWet, uHierba, uPaneles, uFirme; uniform vec3 uScale;
            float gC, gD, gPud; vec3 gGlow;`)
          .replace('#include <map_fragment>', `
            ${piel ? `vec2 vWr = vW; vec2 vW = (floor(vWr / ${piel.px.toFixed(4)}) + 0.5) * ${piel.px.toFixed(4)};` : ''}
            vec4 q1 = texture2D(uNoise, vW * 0.0281), q2 = texture2D(uNoise, vW * 0.1156 + 0.3), q3 = texture2D(uNoise, vW * 0.0068 + 0.1); float n1 = q1.x, n2 = q2.x, n3 = q3.x;
            vec2 mu = (vW + (q1.xy - 0.5) * 0.9 + (q2.xy - 0.5) * 0.3) / uSize + 0.5;
            vec3 mk = texture2D(uMask, mu).rgb; float ao = texture2D(uMask, vW / uSize + 0.5).b;
            vec3 cA = texture2D(tA, vW * uScale.x).rgb;
            if (uHierba > 0.5) {
              cA = mix(cA, texture2D(tA, vec2(-vW.y, vW.x) * uScale.x * ${piel ? '1.0' : '0.73'} + ${piel ? '0.5' : '0.37'}).rgb, ${piel ? 'step(0.5, ' : 'smoothstep(0.35, 0.65, '}q3.z * 0.6 + q1.z * 0.4));
            }
            vec3 cB = texture2D(tB, vW * uScale.y).rgb, cC = texture2D(tC, vW * uScale.z).rgb;
            if (uPaneles > 0.0) {
              vec2 pc = floor(vW / uPaneles), pf = vW - pc * uPaneles; float ph = fract(sin(dot(pc, vec2(12.9898, 78.233))) * 43758.5453), pg = fract(ph * 57.31), pk = fract(ph * 91.7);
              vec2 pu = (ph < 0.5 ? vW : vec2(-vW.y, vW.x)) * uScale.x + floor(vec2(pg, pk) * 16.0) / 16.0, gx = dFdx(${piel ? 'vWr' : 'vW'}) * uScale.x, gy = dFdy(${piel ? 'vWr' : 'vW'}) * uScale.x;
              cA = textureGrad(tA, pu, gx, gy).rgb;
              // pannos: tono propio, alguno gastado, junta oscura y canto iluminado al norte y al oeste
              cA *= 0.88 + 0.24 * pk + (mod(pc.x + pc.y, 2.0) - 0.5) * 0.07; if (pg > 0.84) cA = mix(cA, cB, ${piel ? 'step(0.56, n2)' : 'smoothstep(0.48, 0.62, n2)'});
              vec2 pe = min(pf, uPaneles - pf); float pj = min(pe.x, pe.y); cA *= pj < 0.036 ? 0.42 : min(pf.x, pf.y) < 0.075 ? 1.22 : 1.0;
            }
            float hC = dot(cC, vec3(0.6)), hA = dot(cA, vec3(1.0));
            gD = uFirme >= 0.0 ? smoothstep(0.58, 0.74, mk.g + (n2 - 0.5) * 0.22) : smoothstep(0.36, 0.62, mk.g + (n2 - 0.5) * 0.35 - (hA - 0.25) * 0.5);
            gC = smoothstep(0.40, 0.56, mk.r + (clamp(hC * 2.4, 0.0, 1.0) - 0.5) * 0.42);
            ${piel ? `// bordes de pixel: cada cuadro es de un material u otro, con la trama clasica en la frontera
            vec2 bp = mod(floor(vWr / ${piel.px.toFixed(4)}), 4.0); float bay = (mod(bp.x * 2.0 + bp.y * 3.0, 4.0) + 4.0 * mod(bp.x + bp.y * 2.0, 4.0) + 0.5) / 16.0 - 0.5;
            gD = step(0.5, gD + bay * 0.5); gC = step(0.5, gC + bay * 0.2); n3 = floor(n3 * 6.0 + bay * 0.8 + 0.5) / 6.0; n1 = 0.5; ao = floor(ao * 6.0 + bay * 0.9 + 0.5) / 6.0;` : ''}
            vec3 col = mix(mix(cA, cB, gD), cC, gC);
            col *= mix(0.74, 1.2, n3) * mix(0.93, 1.07, n1); col = mix(col, col * vec3(1.1, 1.0, 0.86), q3.y * 0.8);
            col *= 1.0 - 0.62 * ao;
            gPud = uWet * smoothstep(0.52, 0.72, mix(q3.w, q1.w, 0.45) + (0.4 - hC) * 0.35); col *= 1.0 - 0.38 * uWet - 0.14 * gPud;
            gGlow = uGlow * smoothstep(0.10, 0.42, cA.b - cA.r) * cA * (1.0 - gC) * (1.0 - gD) * (0.55 + 0.9 * n3);
            diffuseColor.rgb *= col;`)
          .replace('#include <roughnessmap_fragment>', `float roughnessFactor = mix(roughness, roughness * 0.86, gC); if (uFirme >= 0.0) roughnessFactor = mix(roughnessFactor, uFirme, gD * (1.0 - gC)); roughnessFactor = mix(roughnessFactor, 0.5, uWet * 0.6); roughnessFactor = mix(roughnessFactor, 0.12, gPud);`)
          .replace('#include <normal_fragment_maps>', `
            vec3 tn = mix((texture2D(nA, ${piel ? '(floor(vW / PX) + 0.5) * PX'.replaceAll('PX', piel.px.toFixed(4)) : 'vW'} * uScale.x).xyz * 2.0 - 1.0) * vec3(0.8, 0.8, 1.0), (texture2D(nC, ${piel ? '(floor(vW / PX) + 0.5) * PX'.replaceAll('PX', piel.px.toFixed(4)) : 'vW'} * uScale.z).xyz * 2.0 - 1.0) * vec3(1.15, 1.15, 1.0), gC);
            tn.xy *= 1.0 - 0.9 * gPud; normal = normalize((viewMatrix * vec4(normalize(vec3(tn.x, tn.z, -tn.y)), 0.0)).xyz);`)
          .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += gGlow;');
      };
      mat.customProgramCacheKey = () => `suelo_${piel?.id ?? ''}`;
      this.s.mats[key] = mat;
    } else {
      mat.color.setHex(sp.tint ?? 0xffffff);
      mat.roughness = sp.rough ?? 0.93;
      const u = mat.userData.u as Record<string, { value: unknown }>;
      u.uMask.value = tm;
      u.uSize.value = size;
      (u.uScale.value as THREE.Vector3).set(scaleArr[0], scaleArr[1], scaleArr[2]);
      u.uGlow.value = sp.glow ?? 0;
      u.uHierba.value = sp.base === 'hierba' ? 1.0 : 0.0;
      u.uPaneles.value = sp.paneles ?? 0.0;
      u.uFirme.value = sp.firme ?? -1.0;
      u.tA.value = this.s.map[sp.base];
      u.tB.value = this.s.map[sp.mid];
      u.tC.value = this.s.map[sp.path];
      u.nA.value = this.s.nor[sp.base] ?? blank;
      u.nC.value = this.s.nor[sp.path] ?? blank;
    }
    const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), mat);
    m.rotation.x = -Math.PI / 2;
    m.receiveShadow = true;
    m.userData.own = true;
    m.userData.tex = tm;
    return m;
  }

  /** Reparte las matas en una rejilla 4x4 con frustum culling (misma semilla y mismas matas, ~70% menos triangulos fuera de camara) */
  grassChunks(want: number, mask: MaskPainter, look: { dry?: number; tint?: number; range?: number }): void {
    const at = mask.read();
    const R = look.range ?? 27;
    const r = seeded(5);
    const pos: number[] = [];
    const clump = (x: number, z: number): number => Math.sin(x * 0.61 + 1.3) * Math.cos(z * 0.53) + Math.sin(x * 0.23 - z * 0.31 + 2) * 0.8;
    const blk = this.blocked, blkN = blk.length;
    for (let i = 0; i < want * 5 && pos.length < want * 5; i++) {
      const x = (r() * 2 - 1) * R;
      const z = (r() * 2 - 1) * R;
      const [p, d, s] = at(x, z);
      const edge = d > 0.2 && p < 0.1; // la hierba se espesa al borde del camino
      if (p > 0.12 && r() > 0.012) continue;
      if (d > 0.75 && r() > 0.16) continue;
      if (clump(x, z) < -0.35 + r() * 0.9 - (edge ? 0.7 : 0) - (s > 0.15 ? 0.8 : 0)) continue;
      let hit = false;
      for (let b = 0; b < blkN; b++) {
        const o = blk[b], dx = o[0] - x, dz = o[1] - z;
        if (dx * dx + dz * dz < o[2] * o[2]) { hit = true; break; }
      }
      if (hit) continue;
      const k = r();
      const cell = k < (look.dry ?? 0.05) ? 5 : k > 0.955 ? 6 + (r() < 0.5 ? 0 : 1) : Math.floor(r() * 5);
      pos.push(x, z, cell, p > 0.12 ? 0.32 : 0.55 + r() * 0.42, r());
    }
    const n = pos.length / 5;
    if (!n) return;
    const GRID = 4;
    const buckets: number[][] = Array.from({ length: GRID * GRID }, () => []);
    const span = R * 2;
    for (let i = 0; i < n; i++) {
      const i5 = i * 5;
      const gx = Math.max(0, Math.min(GRID - 1, Math.floor(((pos[i5] + R) / span) * GRID)));
      const gz = Math.max(0, Math.min(GRID - 1, Math.floor(((pos[i5 + 1] + R) / span) * GRID)));
      buckets[gz * GRID + gx].push(i5);
    }
    const mat = this.grassMat();
    const c = new THREE.Color();
    const t = new THREE.Color(look.tint ?? 0xffffff);
    for (let b = 0; b < buckets.length; b++) {
      const list = buckets[b];
      const bn = list.length;
      if (!bn) continue;
      const g = new THREE.PlaneGeometry(1, 1, 1, 3);
      g.translate(0, 0.5, 0);
      const cells = new Float32Array(bn * 2);
      const im = new THREE.InstancedMesh(g, mat, bn);
      for (let j = 0; j < bn; j++) {
        const i5 = list[j], x = pos[i5], z = pos[i5 + 1], cell = pos[i5 + 2], h = pos[i5 + 3], k = pos[i5 + 4];
        this.tmp.position.set(x, -0.02, z);
        this.tmp.rotation.set(-0.3, (k - 0.5) * 0.5, 0);
        this.tmp.scale.set(h * (k > 0.5 ? 1.2 : -1.2), h, h);
        this.tmp.updateMatrix();
        im.setMatrixAt(j, this.tmp.matrix);
        const q = 0.8 + k * 0.45;
        im.setColorAt(j, c.setRGB(q * (1.42 + 0.22 * Math.sin(x * 0.4)), q * 1.6, q * 1.15).multiply(t));
        cells[j * 2] = cell % 4;
        cells[j * 2 + 1] = 1 - Math.floor(cell / 4);
      }
      g.setAttribute('aCell', new THREE.InstancedBufferAttribute(cells, 2));
      im.receiveShadow = true;
      im.computeBoundingSphere();
      if (im.boundingSphere) im.boundingSphere.radius += 1.0; // margen para el viento
      im.userData.own = true;
      im.name = 'matas';
      this.group.add(im);
    }
  }
  grassMat(): THREE.Material {
    if (this.s.mats.mata) return this.s.mats.mata;
    const m = new THREE.MeshLambertMaterial({ map: this.s.map.mata, alphaTest: 0.42, side: THREE.DoubleSide });
    m.onBeforeCompile = (sh) => {
      Object.assign(sh.uniforms, { uTime: sceneryUniforms.uTime, uPlayer: sceneryUniforms.uPlayer });
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nattribute vec2 aCell; uniform float uTime; uniform vec3 uPlayer; varying float vH;')
        .replace('#include <uv_vertex>', '#include <uv_vertex>\nvMapUv = (uv * vec2(0.98, 0.985) + vec2(0.01, 0.0075) + aCell) * vec2(0.25, 0.5); vH = uv.y;')
        .replace('#include <beginnormal_vertex>', 'vec3 objectNormal = vec3(0.0, 1.0, 0.0);')
        .replace('#include <defaultnormal_vertex>', 'vec3 transformedNormal = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz);')
        .replace('#include <project_vertex>', `
          vec4 wp = instanceMatrix * vec4(transformed, 1.0); vec2 o = instanceMatrix[3].xz; float b = uv.y * uv.y;
          float gust = sin(uTime * 0.9 - o.x * 0.35 + o.y * 0.2) * 0.5 + 0.5;
          wp.x += b * (0.05 + 0.1 * gust) * sin(uTime * 2.6 + o.x * 1.7 + o.y * 1.1) + b * gust * 0.09;
          vec2 away = o - uPlayer.xz; float q = 1.0 - smoothstep(0.25, 1.05, length(away)); // Sela aparta la hierba
          wp.xz += normalize(away + 0.001) * q * b * 0.42; wp.y -= q * b * 0.26;
          vec4 mvPosition = modelViewMatrix * wp; gl_Position = projectionMatrix * mvPosition;`);
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vH;')
        .replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb *= mix(0.62, 1.12, vH);')
        .replace('#include <normal_fragment_begin>', 'float faceDirection = 1.0; vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;');
    };
    m.userData.shared = m.userData.soloInstancias = true;
    return (this.s.mats.mata = m);
  }
}

