import * as THREE from 'three';
import { CASILLA, LADO, PLANOS } from '../../data/mazmorras';
import { createCrystalSpire, type Obra } from './comun';
import { alturas, arbol, azar, candil, cubierta, encola, junta, macizo, mate, memoGeoFija, pieDeMuro, pon, roca, suaves } from './piezas';
import { centro, levantaPlano, type Mazmorra, type Ropa } from './plano';

const AMBAR = 0xff9a30;

/** Raíz del Árbol Padre: ruedo de corteza y savia ámbar para el Viejo del Ámbar */
export function raizPadre(o: Obra): void {
  const { group, deco, esc } = o;
  const M = PLANOS.raiz_padre!.mapa;
  const r = azar(61);
  const libre = (c: number, f: number): boolean => (M[f]?.[c] ?? '#') !== '#';
  o.fogColor = 0x5c5668;
  o.fogDensity = 0.019;
  o.ambientSky = 0x8e9cc8;
  o.ambientGround = 0x4a4048;
  o.ambientIntensity = 1.65;
  o.sunColor = 0xffdcb8;
  o.sunIntensity = 3.0;
  o.grassCount = 260;
  o.grassLook = { dry: 1, tint: 0xc4b8b0 };

  deco.ground({
    base: 'ceniza', mid: 'ceniza2', path: 'rodajas', scale: [0.2, 0.3, 0.2], rough: 0.9, tint: 0xeae4e8,
    paint: (m) => {
      pieDeMuro(m, libre, LADO, CASILLA, 1);
      m.disc(0, -1, 8.5, 0.2);
      m.road([[0, 21], [0, 12], [0, -12]], 2.0, 0);
      m.disc(0, -16, 2.8, 0);
      for (const [x, z] of [[-5, -4], [5, -4], [-5, 4], [5, 4]]) m.dirt(x, z, 2.0, 1);
    },
  });

  const KP = `rp_${esc.piel?.id ?? ''}`;
  const corteza = mate(o, 'corteza_piedra', { emissiveMap: esc.map.corteza_piedra_luz, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.88, color: 0xc8c4cc, side: THREE.DoubleSide });
  const troncos: THREE.BufferGeometry[] = [];
  const piedras: THREE.BufferGeometry[] = [];

  levantaPlano(o, [0, 17], (m: Mazmorra): Ropa => {
    const ambar = (x: number, z: number, k: number, y = 0): void => {
      const q = createCrystalSpire(x, z, AMBAR, esc, k);
      q.position.y = y;
      group.add(q);
      if (k > 0.42) m.faroles.push({ x, z: z + 0.7, color: AMBAR, k: 0.7 });
    };
    return {
      muros: () => {
        const rel = { alto: 1.5, bajo: 0.45, rugoso: 0.8, semilla: 19, lado: esc.bioma.pared_raiz, sube: 0.22, apaga: 0.4, sur: 0.72 };
        const g = memoGeoFija(`${KP}_mac`, () => suaves(macizo(libre, LADO, CASILLA, rel)));
        const alto = alturas(g);
        pon(o, g, cubierta(o, 'pared_raiz', 'ceniza', { vertexColors: true, color: 0x8f8490 }, 0.66, 0xd8d0d6));
        let idx = 0;
        for (let f = -1; f < LADO + 1; f++) for (let c = -1; c < LADO + 1; c++) {
          if (libre(c, f)) continue;
          let cerca = 99, tapa = false;
          for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) {
            if (libre(c + a, f + b)) { cerca = Math.min(cerca, Math.max(Math.abs(a), Math.abs(b))); if (b < 0 && Math.abs(a) < 2) tapa = true; }
          }
          if (cerca > 1) continue;
          const x = centro(c) + (r() - 0.5) * 0.8, z = centro(f) + (r() - 0.5) * 0.8, y = alto(x, z) - 0.2, u = r();
          if (!tapa && u < 0.38) {
            const n = ++idx, h = 4.5 + r() * 2.4, gr = 0.4 + r() * 0.16;
            encola(o, () => { const q = arbol(x, z, h, 300 + n, gr); q.translate(0, y, 0); troncos.push(q); });
          } else if (u > 0.68) {
            ambar(x, z, tapa ? 0.24 + r() * 0.12 : 0.38 + r() * 0.26, y);
          } else if (r() < 0.45) {
            const n = ++idx, s = 0.3 + r() * 0.35;
            encola(o, () => { piedras.push(roca(x, z, s * 1.1, s, n, 11, 0.2)); });
          }
        }
        for (const [x, z, k] of [[-12, -8, 0.65], [12, -8, 0.65], [-12, 8, 0.6], [12, 8, 0.6], [-4, -17, 0.55], [4, -17, 0.55]]) ambar(x, z, k);
      },
      farol: (x, z) => { const q = candil(o, x, z, x > 0 ? -1 : 1); group.add(q.g); deco.sombra(x, z, 0.45); return { x: x + (x > 0 ? -0.7 : 0.7), z: z + 0.5, color: AMBAR }; },
      mueble: (c, f) => { const x = centro(c), z = centro(f); encola(o, () => { troncos.push(arbol(x, z, 1.5, 390 + c, 0.42, true)); }); deco.sombra(x, z, 0.8); },
      pieza: () => false,
      cierra: () => {
        if (troncos.length) pon(o, junta(troncos), corteza);
        if (piedras.length) pon(o, junta(piedras), mate(o, 'pared_raiz', { color: 0xb8aeb2, flatShading: true }));
      },
    };
  });

}
