import * as THREE from 'three';
import { CASILLA, LADO, PLANOS } from '../../data/mazmorras';
import { createCrystalSpire, type Obra } from './comun';
import { azar, caja, cajaUv, encola, junta, macizo, mate, memoGeoFija, motas, pieDeMuro, pon, roca, V3 } from './piezas';
import { centro, levantaPlano, type Mazmorra, type Ropa } from './plano';

const CIAN = 0x55dcff;
const VIOLETA = 0xa778ff;

/** Cámara de la Veta Madre: ruedo subterráneo con 4 pilares de cuarzo para frenar al Perforador de la Geoda */
export function vetaMadre(o: Obra): void {
  const { group, deco, esc } = o;
  const M = PLANOS.veta_madre!.mapa;
  const r = azar(73);
  const libre = (c: number, f: number): boolean => (M[f]?.[c] ?? '#') !== '#';
  o.fogColor = 0x10131f;
  o.fogDensity = 0.018;
  o.ambientSky = 0x8a9ad0;
  o.ambientGround = 0x2c2830;
  o.ambientIntensity = 2.05;
  o.sunColor = 0xc2b8ff;
  o.sunIntensity = 1.6;

  deco.ground({
    base: 'mina', mid: 'mina2', path: 'grava', scale: [0.2, 0.3, 0.3], glow: 0.38, rough: 0.74,
    paint: (m) => {
      pieDeMuro(m, libre, LADO, CASILLA);
      m.disc(0, -1, 8.5, 0.65);
      m.road([[0, 21], [0, 12], [0, -12]], 2.1, 0.8);
      m.disc(0, -16, 2.8, 0.7);
    },
  });

  const KP = `vm_${esc.piel?.id ?? ''}`;
  const lado = esc.bioma.pared_mina;
  const pared = mate(o, 'pared_mina', { vertexColors: true, flatShading: true, roughness: 0.88 });
  const piedra = mate(o, 'pared_mina', { flatShading: true, roughness: 0.88 });
  const pilares: THREE.BufferGeometry[] = [];
  const baseMadera: THREE.BufferGeometry[] = [];

  levantaPlano(o, [0, 17], (m: Mazmorra): Ropa => {
    const cristal = (x: number, z: number, k: number, c: number, y = -0.05): void => {
      const q = createCrystalSpire(x, z, c, esc, k);
      q.position.y = y;
      q.rotation.set((r() - 0.5) * 0.25, r() * 6, (r() - 0.5) * 0.25);
      group.add(q);
    };
    return {
      muros: () => {
        const rel = { alto: 3.4, bajo: 1.1, semilla: 23, lado };
        pon(o, memoGeoFija(`${KP}_mac`, () => macizo(libre, LADO, CASILLA, rel)), pared);
        const negro = new THREE.BufferGeometry();
        const n: number[] = [];
        const lejos = (c: number, f: number): boolean => {
          for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (libre(c + a, f + b)) return false;
          return true;
        };
        for (let f = -6; f < LADO + 6; f++) for (let c = -6; c < LADO + 6; c++) if (lejos(c, f)) {
          const x = centro(c), z = centro(f);
          for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) n.push(x + a, 2.2, z + b);
        }
        negro.setAttribute('position', new THREE.Float32BufferAttribute(n, 3));
        negro.computeVertexNormals();
        pon(o, negro, new THREE.MeshBasicMaterial({ color: 0x05060a }), false);
        for (const [x, z, k, c] of [
          [-14, -8, 1.0, VIOLETA], [14, -8, 1.0, CIAN], [-14, 6, 1.0, CIAN], [14, 6, 1.0, VIOLETA],
          [-5, -17, 0.9, VIOLETA], [5, -17, 0.9, CIAN], [-5, 16, 0.85, VIOLETA], [5, 16, 0.85, CIAN],
        ]) {
          cristal(x, z, k, c);
          m.faroles.push({ x, z: z + (z < 0 ? 1 : -1), color: c, k: 0.45 });
        }
      },
      // Los 4 pilares de cuarzo: detienen la Carrera ciega del Perforador
      farol: (x, z) => {
        encola(o, () => {
          pilares.push(roca(x, z, 0.82, 2.6, Math.round(x * 13 + z * 7), 12, 0.08));
          baseMadera.push(cajaUv(caja(1.7, 0.28, 1.7, x, 0.14, z), 1.67));
        });
        cristal(x, z, 1.15, VIOLETA, 1.5);
        cristal(x + 0.42, z + 0.35, 0.55, CIAN, 0.15);
        cristal(x - 0.38, z + 0.38, 0.45, VIOLETA, 0.15);
        deco.sombra(x, z, 1.15);
        o.colliders.push({ x, z, r: 0.85 });
        return { x, z: z + 1.0, color: VIOLETA, k: 0.85 };
      },
      mueble: (c, f) => { const x = centro(c), z = centro(f); encola(o, () => { pilares.push(roca(x, z, 0.8, 1.3, c * 9 + f, 10, 0.15)); }); deco.sombra(x, z, 0.9); },
      pieza: () => false,
      cierra: () => {
        if (pilares.length) pon(o, junta(pilares), piedra);
        if (baseMadera.length) pon(o, junta(baseMadera), esc.mats.madera);
      },
    };
  });

  const N = 120, points = motas(o, N, 0xb896ff, 0.09, 0.72, r), P = points.geometry.attributes.position;
  const baseY = new Float32Array(N), phases = new Float32Array(N), speeds = new Float32Array(N);
  for (let i = 0; i < N; i++) {
    P.setX(i, (r() - 0.5) * 34);
    P.setZ(i, (r() - 0.5) * 34);
    baseY[i] = 0.5 + r() * 2.4;
    phases[i] = r() * 6.28;
    speeds[i] = 0.3 + r() * 0.6;
  }
  o.quartzDust = { points, baseY, phases, speeds };
  void V3;
}
