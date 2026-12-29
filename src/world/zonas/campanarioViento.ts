import * as THREE from 'three';
import { CASILLA, LADO, PLANOS } from '../../data/mazmorras';
import { createCrystalSpire, type Obra } from './comun';
import { alturas, azar, caja, cajaUv, capa, cubierta, encola, junta, macizo, mate, memoGeoFija, motas, pieDeMuro, pon, roca, suaves, tieneGeoFija } from './piezas';
import { centro, levantaPlano, type Mazmorra, type Ropa } from './plano';

const AZUL = 0x8ad8ff;
const FUEGO = 0xff9a40;

/** Campanario del Viento: ruedo helado en la cumbre con 2 braseros ya encendidos para aturdir al Juez de la Campana */
export function campanarioViento(o: Obra): void {
  const { group, deco, esc } = o;
  const M = PLANOS.campanario_viento!.mapa;
  const r = azar(89);
  const libre = (c: number, f: number): boolean => (M[f]?.[c] ?? '#') !== '#';
  o.fogColor = 0x8fa6c8;
  o.fogDensity = 0.019;
  o.ambientSky = 0x8fb0ea;
  o.ambientGround = 0x4e5c86;
  o.ambientIntensity = 1.25;
  o.sunColor = 0xffe2c0;
  o.sunIntensity = 1.75;

  deco.ground({
    base: 'nieve16', mid: 'hielo', path: 'losa_nieve', scale: [0.2, 0.2, 0.2], rough: 0.8, firme: 0.14, tint: 0xdfe8fa,
    paint: (m) => {
      pieDeMuro(m, libre, LADO, CASILLA, 0.6);
      m.disc(0, -1, 8.8, 0.1);
      m.road([[0, 21], [0, 12], [0, -12]], 2.2, 0);
      m.disc(0, -16, 2.8, 0);
    },
  });

  const KP = `cv_${esc.piel?.id ?? ''}`;
  const lado = esc.bioma.pared_monte;
  const monte = cubierta(o, 'pared_monte', 'nieve16', { vertexColors: true, color: 0xb4bed6 }, 0.7, 0xe2ebff);
  const piedra = mate(o, 'pared_monte', { flatShading: true, color: 0xaab4cc });
  const nieve = mate(o, 'nieve16', { roughness: 0.82, color: 0xe6eefc });
  const ya = tieneGeoFija(`${KP}_piedras`) && tieneGeoFija(`${KP}_piedras_cap`) && tieneGeoFija(`${KP}_madera`);
  const piedras: THREE.BufferGeometry[] = [];
  const muro: THREE.BufferGeometry[] = [];
  const madera: THREE.BufferGeometry[] = [];
  const metal: THREE.BufferGeometry[] = [];

  levantaPlano(o, [0, 17], (m: Mazmorra): Ropa => {
    const tela = (x: number, z: number, y: number, w: number, h: number): void => {
      const g = new THREE.PlaneGeometry(w, h, 2, 6);
      g.translate(0, h / 2, 0);
      const q = pon(o, g, mate(o, 'pendon', { side: THREE.DoubleSide, alphaTest: 0.5 }));
      q.position.set(x, y, z);
      q.userData.base = Float32Array.from(g.attributes.position.array);
      q.userData.alto = h;
      m.telas.push(q);
    };
    const pendon = (x: number, z: number): void => {
      if (!ya) encola(o, () => { madera.push(caja(0.11, 3.9, 0.11, x, 1.95, z), caja(1.1, 0.09, 0.09, x, 3.7, z + 0.05)); });
      tela(x, z + 0.12, 1.62, 0.9, 2.05);
      deco.sombra(x, z, 0.35);
    };
    return {
      muros: () => {
        const rel = { alto: 2.7, bajo: 0.8, semilla: 37, lado, sube: 0.38, apaga: 0, sur: 0.84 };
        const g = memoGeoFija(`${KP}_mac`, () => suaves(macizo(libre, LADO, CASILLA, rel)));
        void alturas(g);
        pon(o, g, monte);
        let k = 100;
        for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) if (!libre(c, f)) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!libre(c + a, f + b) || r() < 0.65) continue;
          const s = 0.32 + r() * 0.42, t = (r() - 0.5) * 1.1, x = centro(c) + a * 0.9 + (a ? 0 : t), z = centro(f) + b * 0.9 + (b ? 0 : t);
          const idx = ++k;
          if (!ya) encola(o, () => { piedras.push(roca(x, z, s * 1.1, s * (b < 0 ? 0.7 : 1.1), idx, 11, 0.2)); });
        }
        pendon(-4.6, -11.4);
        pendon(4.6, -11.4);
        for (const [x, z, q] of [[-12, -9, 0.8], [12, -9, 0.8], [-12, 7, 0.75], [12, 7, 0.75]]) {
          const sp = createCrystalSpire(x, z, AZUL, esc, q);
          group.add(sp);
          m.faroles.push({ x, z: z + 0.8, color: AZUL, k: 0.65 });
        }
      },
      // Los 2 braseros encendidos: chocarse con ellos derrite la escarcha del Juez (aturdido 3,5 s)
      farol: (x, z) => {
        const bg = new THREE.Group();
        bg.position.set(x, 0, z);
        bg.userData.braseroEncendido = true;
        group.add(bg);
        deco.sombra(x, z, 0.8);
        o.colliders.push({ x, z, r: 0.75 });
        const hierroGeo = memoGeoFija('cv_brasero_hierro', () => {
          const cuenco = new THREE.CylinderGeometry(0.56, 0.32, 0.34, 9);
          const pie = new THREE.CylinderGeometry(0.11, 0.26, 0.88, 7);
          const aro = new THREE.TorusGeometry(0.54, 0.055, 5, 14);
          cuenco.translate(0, 1.04, 0);
          pie.translate(0, 0.5, 0);
          aro.rotateX(Math.PI / 2);
          aro.translate(0, 1.24, 0);
          return junta([cuenco, pie, aro]);
        });
        let hMat = esc.mats._cv_brasero_hierro as THREE.MeshStandardMaterial | undefined;
        if (!hMat) {
          hMat = new THREE.MeshStandardMaterial({ color: 0x7a6656, roughness: 0.48, metalness: 0.48 });
          hMat.userData.shared = true;
          esc.mats._cv_brasero_hierro = hMat;
        }
        const hm = new THREE.Mesh(hierroGeo, hMat);
        hm.castShadow = hm.receiveShadow = hm.userData.own = true;
        bg.add(hm);
        const baseGeo = memoGeoFija('cv_brasero_base', () =>
          cajaUv(junta([caja(0.96, 0.22, 0.96, 0, 0.11, 0), caja(0.7, 0.14, 0.7, 0, 0.28, 0)]), 64 * 0.0348)
        );
        const base = new THREE.Mesh(baseGeo, esc.mats.muro);
        base.castShadow = base.receiveShadow = base.userData.own = true;
        bg.add(base);
        const mats = ([0xff7a22, 0xffb648, 0xffe9a0] as const).map((col, idx) => {
          const mk = `_cv_fuego_${idx}`;
          let fm = esc.mats[mk] as THREE.MeshBasicMaterial | undefined;
          if (!fm) {
            fm = new THREE.MeshBasicMaterial({ color: col });
            fm.userData.shared = true;
            esc.mats[mk] = fm;
          }
          return fm;
        });
        for (let i = 0; i < 6; i++) {
          const q = memoGeoFija(`cv_llama_${i}`, () => {
            const g = new THREE.ConeGeometry(0.22 - i * 0.015, 1.08 - i * 0.07, 6);
            g.translate(0, 0.48, 0);
            return g;
          });
          const fl = new THREE.Mesh(q, mats[i < 3 ? 0 : i < 5 ? 1 : 2]);
          fl.position.set(Math.cos(i * 2.1) * 0.2 * (i < 5 ? 1 : 0), 1.22, Math.sin(i * 2.1) * 0.16 * (i < 5 ? 1 : 0));
          fl.userData.own = true;
          bg.add(fl);
        }
        return { x, z: z + 0.5, color: FUEGO, k: 1.9 };
      },
      mueble: (c, f) => { const x = centro(c), z = centro(f); if (!ya) encola(o, () => { piedras.push(roca(x, z, 0.6, 1.0, c * 7 + f, 9, 0.15)); }); deco.sombra(x, z, 0.7); },
      pieza: () => false,
      cierra: () => {
        if (muro.length) pon(o, junta(muro.map((g) => cajaUv(g, 64 * 0.0348))), mate(o, 'muro', { color: 0xb8c4dc, roughness: 0.9 }));
        if (ya || piedras.length) {
          const R = memoGeoFija(`${KP}_piedras`, () => junta(piedras));
          pon(o, R, piedra);
          pon(o, memoGeoFija(`${KP}_piedras_cap`, () => capa(R, 0.06, 0.74)), nieve);
        }
        if (ya || madera.length) pon(o, memoGeoFija(`${KP}_madera`, () => cajaUv(junta(madera), 1.67)), esc.mats.madera);
        if (metal.length) pon(o, junta(metal), esc.mats.hierro);
      },
    };
  });

  const N = 280, points = motas(o, N, 0xffffff, 0.11, 0.85, r), vel = new Float32Array(N);
  for (let i = 0; i < N; i++) vel[i] = 0.7 + r() * 1.0;
  o.mazmorra!.caida = { points, vel, alto: 8 };
}
