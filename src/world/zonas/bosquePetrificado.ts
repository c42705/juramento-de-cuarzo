import * as THREE from 'three';
import { CASILLA, LADO, PLANOS } from '../../data/mazmorras';
import { createCrystalSpire, type Obra } from './comun';
import { alturas, arbol, azar, caja, cajaUv, candil, cubierta, encola, encolaGeoFija, encolaMacizoSuave, junta, macizo, mate, memoGeoFija, motas, pieDeMuro, pon, ponCeldasCache, raices, roca, suaves, tieneCeldas, tieneGeoFija, tronco } from './piezas';
import { centro, levantaPlano, type Mazmorra, type Ropa } from './plano';

/** Bosque Petrificado: claros entre arboles de piedra, tierra rota donde brotan raices y el Arbol Padre. Reglas en src/juego/tierras.ts */
const AMBAR = 0xff9a30;

export function bosquePetrificado(o: Obra): void {
  const { group, portals, deco, esc } = o, M = PLANOS.bosque_petrificado!.mapa, r = azar(37), libre = (c: number, f: number): boolean => (M[f]?.[c] ?? '#') !== '#';
  o.fogColor = 0x5c5668;
  o.fogDensity = 0.021;
  o.ambientSky = 0x8e9cc8;
  o.ambientGround = 0x4a4048;
  o.ambientIntensity = 1.65;
  o.sunColor = 0xffdcb8;
  o.sunIntensity = 3.1;
  o.grassCount = 620;
  o.grassLook = { dry: 1, tint: 0xc4b8b0 };

  if (!o.recoge) deco.ground({
    base: 'ceniza', mid: 'ceniza2', path: 'rodajas', scale: [0.2, 0.3, 0.2], rough: 0.9, tint: 0xeae4e8,
    paint: (m) => {
      pieDeMuro(m, libre, LADO, CASILLA, 1);
      m.road([[0, -21], [0.4, -15], [0, -13]], 1.7, 0);
      m.road([[-1, -12.4], [-6, -11.4], [-8.4, -8], [-9.6, -4], [-10, 1]], 1.4, 0);
      m.road([[2.6, -12.4], [8, -11], [10.6, -7]], 1.4, 0);
      m.road([[-8, 13.6], [0, 13.4], [8, 13]], 1.5, 0); m.disc(0, 13.4, 2.1, 0);
      for (const [x, z] of [[-3.4, 16.4], [3.4, 16.4], [-3.6, 19], [3.6, 19], [0, 20.8], [0, 17.6]]) m.shade(x, z, 2.2, 0.45);
      for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) if (M[f][c] === '%' || (M[f][c] === 'c' && M[f][c - 1] === '%')) m.dirt(centro(c), centro(f), 2.4, 1);
    },
  });

  const KP = `bp_${esc.piel?.id ?? ''}`;
  const ya = tieneCeldas(`${KP}_troncos`) && tieneCeldas(`${KP}_piedras`) && tieneGeoFija(`${KP}_cortes`) && tieneGeoFija(`${KP}_madera`) && tieneGeoFija(`${KP}_hierro`);
  const troncos: THREE.BufferGeometry[] = [], cortes: THREE.BufferGeometry[] = [], piedras: THREE.BufferGeometry[] = [], madera: THREE.BufferGeometry[] = [], hierro: THREE.BufferGeometry[] = [];
  const corteza = mate(o, 'corteza_piedra', { emissiveMap: esc.map.corteza_piedra_luz, emissive: 0xffffff, emissiveIntensity: 0.8, roughness: 0.88, color: 0xc8c4cc, side: THREE.DoubleSide });
  const corte = mate(o, 'corte', { emissiveMap: esc.map.corte_luz, emissive: 0xffffff, emissiveIntensity: 0.7, roughness: 0.65, color: 0xd8c8b8 });

  levantaPlano(o, [0, -17], (m: Mazmorra): Ropa => {
    const ambar = (x: number, z: number, k: number, y = 0): void => {
      if (o.recoge) return;
      const q = createCrystalSpire(x, z, AMBAR, esc, k); q.position.y = y; group.add(q); if (k > 0.42) m.faroles.push({ x, z: z + 0.7, color: AMBAR, k: 0.6 });
    };
    const cae = (x: number, z: number, largo: number, rad: number, giro: number, s: number): void => { if (!ya) encola(o, () => { const t = tronco(x, z, largo, rad, giro, s); troncos.push(t.corteza); cortes.push(...t.cortes); }); for (let i = -1; i <= 1; i++) { const a = x + Math.cos(giro) * i * largo * 0.32, b = z - Math.sin(giro) * i * largo * 0.32; deco.sombra(a, b, rad * 1.3); o.colliders.push({ x: a, z: b, r: rad }); } };
    return {
      muros: () => {
        const hueco = (c: number, f: number): boolean => libre(c, f) || (centro(c) / 5.6) ** 2 + ((centro(f) - 18) / 4.9) ** 2 < 1; // el Arbol Padre hace de pared: sin roca dentro
        const macK = `${KP}_mac`, rel = { alto: 1.25, bajo: 0.42, rugoso: 0.8, semilla: 7, lado: esc.bioma.pared_raiz, sube: 0.2, apaga: 0.45, sur: 0.7 };
        if (o.recoge && !tieneGeoFija(macK)) { encolaMacizoSuave(o, macK, hueco, LADO, CASILLA, rel); return; }
        const g = memoGeoFija(macK, () => suaves(macizo(hueco, LADO, CASILLA, rel))), alto = alturas(g);
        pon(o, g, cubierta(o, 'pared_raiz', 'ceniza', { vertexColors: true, color: 0x8f8490 }, 0.66, 0xd8d0d6));
        // arboles sobre los ribazos: enteros donde no tapan un claro, partidos donde si
        const tocones: Array<[number, number]> = []; for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) if (M[f][c] === 'o') tocones.push([centro(c), centro(f)]);
        let n = 0;
        for (let f = -1; f < LADO + 1; f++) for (let c = -1; c < LADO + 1; c++) {
          if (libre(c, f)) continue;
          let cerca = 99, tapa = false; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (libre(c + a, f + b)) { cerca = Math.min(cerca, Math.max(Math.abs(a), Math.abs(b))); if (b < 0 && Math.abs(a) < 2) tapa = true; }
          if (cerca > 2) continue;
          const x = centro(c) + (r() - 0.5) * 1.1, z = centro(f) + (r() - 0.5), y = alto(x, z) - 0.2, u = r();
          if (Math.hypot(x, z - 18) < 7 || tocones.some(([a, b]) => Math.hypot(x - a, z - b) < 3)) continue;
          if (!tapa && u < 0.5) { const h = 5.6 + r() * 2.8, gr = 0.42 + r() * 0.2; const idx = ++n; if (!ya) encola(o, () => { const q = arbol(x, z, h, 60 + idx, gr); q.translate(0, y, 0); troncos.push(q); }); }
          else if (u > 0.82) { const h = 1.3 + r() * 1.1, gr = 0.34 + r() * 0.12; const idx = ++n; if (!ya) encola(o, () => { const q = arbol(x, z, h, 160 + idx, gr, true); q.translate(0, y, 0); troncos.push(q); }); }
          else if (u > 0.68 && cerca === 1) ambar(x, z, tapa ? 0.24 + r() * 0.12 : 0.34 + r() * 0.34, y);
        }
        let k = 0;
        for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) if (!libre(c, f)) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!libre(c + a, f + b) || r() < 0.66 || (f > 17 && Math.abs(c - 10.5) < 4)) continue;
          const s = 0.26 + r() * 0.4, t = (r() - 0.5) * 1.3, x = centro(c) + a * 0.92 + (a ? 0 : t), z = centro(f) + b * 0.92 + (b ? 0 : t), sx = 0.8 + r() * 0.8;
          const idx = ++k; if (!ya) encola(o, () => { piedras.push(roca(x, z, s * sx, s, idx, 9, 0.25)); }); deco.sombra(x, z, s);
        }
        // troncos caidos: uno hace de arco sobre el paso del este
        cae(-1.9, -6, 3.4, 0.58, 0.2, 9); cae(14, 13.2, 3, 0.55, 2.7, 12); cae(-14.4, 8.5, 2.6, 0.46, 0.15, 14);
        // el Arbol Padre: tronco hueco, bajo por el sur para ver dentro
        const hacePadre = (): [THREE.BufferGeometry, THREE.BufferGeometry] => {
          const P: number[] = [], U: number[] = [], C = 88, cz = 18, dentro: number[] = [], du: number[] = [];
          const borde = (i: number): { a: number; h: number; R: number; hueco: boolean } => { const a = (i / C) * Math.PI * 2, s = Math.sin(a), hueco = s < -0.86; return { a, h: hueco ? 0.5 : 0.7 + 2.2 * Math.max(0, Math.abs(Math.cos(a)) - 0.42) * (s < 0.5 ? 1 : 0.6) + 0.34 * Math.sin(a * 5.3 + 1) ** 2 + 0.22 * Math.sin(a * 13) ** 2, R: 5.5 + 0.32 * Math.sin(a * 6) + 0.18 * Math.sin(a * 13), hueco }; };
          for (let i = 0; i < C; i++) {
            const p = borde(i), q = borde(i + 1); if (p.hueco || q.hueco) continue;
            for (const [e, L, V, S] of [[0.55, P, U, 1], [-0.75, dentro, du, -1]] as const) {
              const v = (k: typeof p, y: number): number[] => { const R = k.R + e * (S > 0 ? 1 - y / 6 : 1) + (S > 0 && y < 0.1 ? 0.7 : 0); return [Math.cos(k.a) * R, y, cz + Math.sin(k.a) * R * 0.86]; };
              const A = v(p, 0), B = v(q, 0), D = v(q, q.h), E = v(p, p.h), u0 = i / 6, u1 = (i + 1) / 6;
              for (const [w, a, b] of (S > 0 ? [[A, u0, 0], [D, u1, q.h / 3.3], [B, u1, 0], [A, u0, 0], [E, u0, p.h / 3.3], [D, u1, q.h / 3.3]] : [[A, u0, 0], [B, u1, 0], [D, u1, q.h / 3.3], [A, u0, 0], [D, u1, q.h / 3.3], [E, u0, p.h / 3.3]]) as Array<[number[], number, number]>) { L.push(...w); V.push(a, b); }
              // canto roto del tronco
              if (S > 0) { const F = [Math.cos(p.a) * (p.R - 0.75), p.h, cz + Math.sin(p.a) * (p.R - 0.75) * 0.86], G = [Math.cos(q.a) * (q.R - 0.75), q.h, cz + Math.sin(q.a) * (q.R - 0.75) * 0.86]; for (const w of [E, F, D, D, F, G]) { dentro.push(...w); du.push(w[0] / 3, w[2] / 3); } }
            }
          }
          const g1 = new THREE.BufferGeometry(); g1.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g1.setAttribute('uv', new THREE.Float32BufferAttribute(U, 2)); g1.computeVertexNormals();
          const g2 = new THREE.BufferGeometry(); g2.setAttribute('position', new THREE.Float32BufferAttribute(dentro, 3)); g2.setAttribute('uv', new THREE.Float32BufferAttribute(du, 2)); g2.computeVertexNormals();
          return [g1, g2];
        };
        if (o.recoge) {
          if (!tieneGeoFija(`${KP}_padre`) || !tieneGeoFija(`${KP}_padre_in`)) o.recoge.push(() => { const [g1, g2] = hacePadre(); memoGeoFija(`${KP}_padre`, () => g1); memoGeoFija(`${KP}_padre_in`, () => g2); });
        } else {
          let padreOut: THREE.BufferGeometry, padreIn: THREE.BufferGeometry;
          if (tieneGeoFija(`${KP}_padre`) && tieneGeoFija(`${KP}_padre_in`)) {
            padreOut = memoGeoFija(`${KP}_padre`, () => new THREE.BufferGeometry());
            padreIn = memoGeoFija(`${KP}_padre_in`, () => new THREE.BufferGeometry());
          } else {
            const [g1, g2] = hacePadre();
            padreOut = memoGeoFija(`${KP}_padre`, () => g1);
            padreIn = memoGeoFija(`${KP}_padre_in`, () => g2);
          }
          pon(o, padreOut, corteza); pon(o, padreIn, mate(o, 'pared_raiz', { color: 0xf0c08c, emissiveMap: esc.map.corteza_piedra_luz, emissive: 0xffffff, emissiveIntensity: 0.4, side: THREE.DoubleSide, roughness: 0.85 }));
        }
        if (!ya) {
          for (const [x, z, s, e] of [[-6.4, 14.4, 0.8, 71], [6.4, 14.5, 0.8, 72], [-7, 19, 0.9, 73], [7.2, 19.4, 0.9, 74]]) encola(o, () => { troncos.push(arbol(x, z, 0.5, e, s, true)); });
        }
        for (const [x, z, s, h] of [[-2.7, 14.3, 61, 1.5], [2.7, 14.3, 62, 1.4], [-2.6, 21.3, 63, 0.7], [0.4, 21.7, 64, 0.6], [3, 21.1, 65, 0.8]]) { if (!ya) encola(o, () => { const q = raices(s, 6, 0.6, h); q.translate(x, 0, z); troncos.push(q); }); deco.sombra(x, z, 0.8); }
        ambar(-2.6, 17.2, 0.62); ambar(3, 17.6, 0.75); ambar(1.6, 16.8, 0.36);
        // campamento de los que vinieron a cortarlo: sierra encajada, cunas y un hacha
        cae(-14.6, -3.2, 2.6, 0.62, 0.15, 21);
        if (!ya) encola(o, () => {
          hierro.push(caja(1.9, 0.34, 0.03, -14.9, 1.05, -3.1, 0.1, 1.35, 0.04)); for (const s of [-1, 1]) madera.push(caja(0.07, 0.42, 0.07, -14.9 + s * 0.2, 1.18, -3.1 - s * 0.93));
          madera.push(caja(0.07, 1, 0.07, -11.2, 0.55, 0.9, 0, 0, 0.5)); hierro.push(caja(0.34, 0.2, 0.05, -11.5, 0.98, 0.9, 0, 0, 0.5));
        });
        if (o.recoge) {
          for (let i = 0; i < 4; i++) o.recoge.push(() => { raices(40 + i, 7, 0.9, 2); });
          for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) {
            const q = M[f][c];
            if (q === 'o') o.recoge.push(() => { arbol(0, 0, 0.72, 200 + c, 0.74, true); });
            else if (q === 'S') for (const s of [81, 82, 83, 84]) o.recoge.push(() => { raices(s, 5, 0.55, 2.1); });
            else if (q === 'x') o.recoge.push(() => { tronco(0, 0, 2.3, 0.72, 1.45, 33); });
          }
          return;
        }
        const f = candil(o, -13.1, -5.4, 1, 2.1); group.add(f.g); m.faroles.push({ x: -12.4, z: -4.8, k: 0.9 }); deco.sombra(-13.1, -5.4, 0.4); o.colliders.push({ x: -13.1, z: -5.4, r: 0.3 });
        // raices escondidas
        for (let i = 0; i < 4; i++) {
          const b = new THREE.Group(), q = new THREE.Mesh(raices(40 + i, 7, 0.9, 2), corteza), aro = new THREE.Mesh(new THREE.CircleGeometry(1.1, 26), new THREE.MeshBasicMaterial({ color: 0xff7a2a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
          q.castShadow = q.userData.own = aro.userData.own = true; b.add(q); b.visible = aro.visible = false; aro.rotation.x = -Math.PI / 2; group.add(b, aro); m.brotes.push({ g: b, aro, t: -1 });
        }
      },
      farol: (x, z) => { const q = candil(o, x, z, -1); group.add(q.g); deco.sombra(x, z, 0.45); return { x: x - 0.7, z: z + 0.5 }; },
      mueble: (c, f) => { const x = centro(c), z = centro(f); if (!ya) encola(o, () => { troncos.push(arbol(x, z, 2, 90 + c, 0.46, true)); }); deco.sombra(x, z, 0.9); ambar(x + 0.8, z + 0.5, 0.45); },
      pieza: (p, c, f) => {
        const mete = (q: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh => { const k = new THREE.Mesh(q, mat); k.castShadow = k.receiveShadow = k.userData.own = true; p.g.add(k); return k; };
        switch (p.tipo) {
          case 'o': {
            p.anos = m.plano.anillos![m.piezas.filter((q) => q.tipo === 'o').length];
            p.g.position.set(p.x, 0, p.z); group.add(p.g); deco.sombra(p.x, p.z, 1.3);
            const cuerpo = arbol(0, 0, 0.72, 200 + c, 0.74, true), tapa = new THREE.CylinderGeometry(0.8, 0.86, 0.12, 22); mete(cuerpo, corteza); tapa.translate(0, 0.78, 0); mete(tapa, new THREE.MeshStandardMaterial({ color: 0x3a2c26, roughness: 0.9 }));
            p.brillo = new THREE.MeshBasicMaterial({ color: 0xffa040 }); p.anim = 0.34;
            const A: THREE.BufferGeometry[] = []; for (let i = 0; i < p.anos; i++) { const R = 0.09 + ((i + 0.5) / p.anos) * 0.66, t = new THREE.TorusGeometry(R, 0.021, 4, 30); t.rotateX(-Math.PI / 2); t.translate(0.02 * Math.sin(i * 2), 0.85, 0.02 * Math.cos(i * 3)); A.push(t); }
            const aros = mete(junta(A), p.brillo); aros.castShadow = false; p.parte = aros;
            m.faroles.push({ x: p.x, z: p.z + 0.8, color: AMBAR, k: 0.9, con: p });
            return true;
          }
          case 'S': {
            p.g.position.set(p.x, 0, p.z); group.add(p.g);
            for (const [x, s] of [[-1.5, 81], [-0.5, 82], [0.5, 83], [1.5, 84]]) { const q = raices(s, 5, 0.55, 2.1); q.translate(x, 0, (s % 2) * 0.35 - 0.2); mete(q, corteza); }
            return true;
          }
          case 'x': {
            p.g.position.set(p.x, 0, p.z); group.add(p.g); const t = tronco(0, 0, 2.3, 0.72, 1.45, 33); mete(t.corteza, corteza); mete(junta(t.cortes), corte); deco.sombra(p.x, p.z, 1);
            return true;
          }
          default: void f; return false;
        }
      },
      cierra: () => {
        if (o.recoge && !tieneGeoFija(`${KP}_mac`)) return;
        ponCeldasCache(o, `${KP}_troncos`, () => troncos, corteza);
        if (o.recoge) encolaGeoFija(o, `${KP}_cortes`, () => junta(cortes));
        else pon(o, memoGeoFija(`${KP}_cortes`, () => junta(cortes)), corte);
        ponCeldasCache(o, `${KP}_piedras`, () => piedras, cubierta(o, 'pared_raiz', 'ceniza', { color: 0xb8aeb2 }, 0.78, 0xc8c0c6), true, true);
        if (o.recoge) {
          encolaGeoFija(o, `${KP}_madera`, () => cajaUv(junta(madera), 1.67));
          encolaGeoFija(o, `${KP}_hierro`, () => junta(hierro));
        } else {
          pon(o, memoGeoFija(`${KP}_madera`, () => cajaUv(junta(madera), 1.67)), esc.mats.madera);
          pon(o, memoGeoFija(`${KP}_hierro`, () => junta(hierro)), new THREE.MeshStandardMaterial({ color: 0x8a8480, roughness: 0.45, metalness: 0.6 }));
        }
      },
    };
  });

  if (o.recoge) return;
  {
    const x = 2.8, z = -14.2; // letrero bosque_anillos (contenido/)
    { deco.bloque('madera', 0.13, 1.3, 0.13, x, 0.65, z - 0.5); deco.bloque('madera', 0.95, 0.62, 0.08, x, 1.15, z - 0.42, 0.05); deco.sombra(x, z - 0.5, 0.4); o.colliders.push({ x, z: z - 0.5, r: 0.2 }); }
  }

  // ceniza que cae y chispas de ambar que suben
  const N = 170, points = motas(o, N, 0xd8c8c0, 0.075, 0.6, r), vel = new Float32Array(N); for (let i = 0; i < N; i++) vel[i] = 0.22 + r() * 0.35;
  o.mazmorra!.caida = { points, vel, alto: 7 };
}
