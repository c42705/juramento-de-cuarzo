import * as THREE from 'three';
import { CASILLA, LADO, PLANOS } from '../../data/mazmorras';
import { createCrystalSpire, type Obra } from './comun';
import { alturas, azar, caja, cajaUv, candil, charco, cubierta, encola, encolaGeoFija, encolaMacizoSuave, junta, laminas, macizo, mate, memoGeoFija, motas, pieDeMuro, pon, roca, suaves, tieneGeoFija, V3 } from './piezas';
import { centro, levantaPlano, type Mazmorra, type Ropa } from './plano';

/** Marisma de Sal: agua que frena, costra que cede y una balsa que se vacia con dos compuertas. Reglas en src/juego/tierras.ts y clima.ts */
const ROSA = 0xff9ab8;

/** Casco de tablas con un boquete, bancos y palo partido */
function barca(): THREE.BufferGeometry {
  const casco = (u: number, v: number): THREE.Vector3 => { const k = Math.pow(Math.max(0, 1 - Math.abs(u) ** 2.4), 0.6), a = v * Math.PI * 0.5; return V3(u * 2.3, 0.86 * (1 - Math.cos(a)) + 0.36 * u * u, Math.sin(a) * 0.95 * k); };
  const P: number[] = [], tablas = 5;
  for (const lado of [-1, 1]) for (let j = 0; j < tablas; j++) for (let i = 0; i < 14; i++) {
    if (lado > 0 && j > 1 && i > 5 && i < 10) continue; // boquete por donde se ve la carga
    const q = (a: number, b: number, e: number): THREE.Vector3 => { const c = casco(-0.98 + (1.96 * a) / 14, b / tablas); c.z = c.z * lado * (1 + e); c.y -= e * 0.4; return c; };
    const a = q(i, j, 0.03), b = q(i + 1, j, 0.03), c = q(i, j + 1.12, 0.07), d = q(i + 1, j + 1.12, 0.07); for (const k of lado > 0 ? [a, c, b, b, c, d] : [a, b, c, b, d, c]) P.push(k.x, k.y, k.z);
  }
  const l: THREE.BufferGeometry[] = [new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(P, 3))];
  for (const u of [-0.62, 0.6]) l.push(caja(0.26, 0.07, 1.62 * Math.pow(1 - Math.abs(u) ** 2.4, 0.6), u * 2.3, 0.72 + 0.3 * u * u, 0).toNonIndexed());
  l.push(caja(0.13, 2.4, 0.13, -1.05, 1.5, -0.1, 0, 0, 0.2).toNonIndexed(), caja(1.5, 0.09, 0.09, -1.25, 2.25, -0.1, 0, 0.2, 0.34).toNonIndexed());
  return junta(l.map((g) => cajaUv(g, 1.67)));
}

export function vestirMarisma(o: Obra, m: Mazmorra): Ropa {
  const { group, deco, esc } = o, M = m.plano.mapa, r = azar(91), en = (c: number, f: number): string => M[f]?.[c] ?? '#', libre = (c: number, f: number): boolean => en(c, f) !== '#';
  const agua = (c: number, f: number): boolean => '~='.includes(en(c, f));
  const KP = `${o.zoneId}_${esc.piel?.id ?? ''}`;
  const ya = tieneGeoFija(`${KP}_W`) && tieneGeoFija(`${KP}_hierro`) && tieneGeoFija(`${KP}_pilares`) && tieneGeoFija(`${KP}_sal`) && tieneGeoFija(`${KP}_montones`);
  const madera: THREE.BufferGeometry[] = [], hierro: THREE.BufferGeometry[] = [], sal: THREE.BufferGeometry[] = [], montones: THREE.BufferGeometry[] = [], pilares: THREE.BufferGeometry[] = [], juncos: Array<[number, number, number, number]> = [];
  const vieja = new THREE.MeshStandardMaterial({ map: esc.map.madera, color: 0x8a7468, roughness: 0.95, side: THREE.DoubleSide }), blanca = mate(o, 'sal', { color: 0xe2d8d4, roughness: 0.8 });

    const honda = o.recoge ? esc.map.agua : (esc.map.agua as THREE.Texture).clone();
    if (!o.recoge) honda.needsUpdate = true;
    m.agua = honda;
    const cristal = (x: number, z: number, k: number, y = 0): void => {
      if (o.recoge) return;
      const q = createCrystalSpire(x, z, ROSA, esc, k); q.position.y = y; group.add(q); if (k > 0.5) m.faroles.push({ x, z: z + 0.8, color: ROSA, k: 0.5 });
    };
    const pilar = (x: number, z: number, h: number, w: number, s: number, y = 0): void => { if (!ya) for (const [a, b, e, t] of [[0, 0, 1, 0.62], [0.14, 0.06, 0.68, 0.97], [-0.3, 0.2, 0.5, 0.4]]) encola(o, () => { const g = roca(x + a * w, z + b * w, w * e, h * t, s + Math.round(e * 50), 16, 0.1); g.translate(0, y, 0); pilares.push(g); }); deco.sombra(x, z, w * 1.3); };
    return {
      muros: () => {
        const macK = `${KP}_mac`, rel = { alto: 1.05, bajo: 0.36, rugoso: 0.75, semilla: 13, lado: esc.bioma.pared_sal, sube: 0.16, apaga: 0.25, sur: 0.8 };
        if (o.recoge && !tieneGeoFija(macK)) { encolaMacizoSuave(o, macK, libre, LADO, CASILLA, rel); return; }
        const g = memoGeoFija(macK, () => suaves(macizo(libre, LADO, CASILLA, rel))), alto = alturas(g);
        pon(o, g, cubierta(o, 'pared_sal', 'sal', { vertexColors: true, color: 0xa89a9c }, 0.68, 0xe4dad8));
        // agujas de sal sobre los ribazos y juncos en las orillas
        let n = 0;
        for (let f = -1; f < LADO + 1; f++) for (let c = -1; c < LADO + 1; c++) {
          if (libre(c, f)) continue;
          let cerca = 99, tapa = false; for (let a = -3; a <= 3; a++) for (let b = -3; b <= 3; b++) if (libre(c + a, f + b)) { cerca = Math.min(cerca, Math.max(Math.abs(a), Math.abs(b))); if (b < 0 && Math.abs(a) < 2) tapa = true; }
          if (cerca > 2) continue;
          const x = centro(c) + (r() - 0.5), z = centro(f) + (r() - 0.5) * 0.8, y = alto(x, z) - 0.25, u = r();
          if (!tapa && u < 0.3) pilar(x, z, 1.9 + r() * 2.3, 0.7 + r() * 0.5, 100 + ++n * 3, y);
          else if (u > 0.86) cristal(x, z, 0.24 + r() * 0.34, y);
          else if (u > 0.7) juncos.push([x, z, (r() < 0.5 ? -1 : 1) * (1.6 + r() * 0.5), y]);
        }
        for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) {
          if (en(c, f) === '~') for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
            const v = en(c + a, f + b); if (agua(c + a, f + b)) continue;
            if (r() < (v === '#' ? 0.75 : 0.3)) juncos.push([centro(c) + a * (0.7 + r() * 0.3) + (a ? 0 : (r() - 0.5) * 1.4), centro(f) + b * (0.6 + r() * 0.3) + (b ? 0 : (r() - 0.5) * 1.4), (r() < 0.5 ? -1 : 1) * (1.5 + r() * 0.8), 0]);
            // reborde de sal
            for (let t = -0.8; t < 1; t += 0.42) if (v !== '#' && r() < 0.6) { const s = 0.12 + r() * 0.17, dx = r() * 0.25, dz = r() * 0.25; if (!ya) encola(o, () => { sal.push(roca(centro(c) + a * (1.02 + dx) + (a ? 0 : t), centro(f) + b * (1.02 + dz) + (b ? 0 : t), s, s * 0.55, 400 + c * 17 + f * 3 + Math.round(t * 10), 7, 0.3)); }); }
          }
        }
        // pasarela sobre el agua, con tablas que faltan
        const pz = centro(8);
        for (let x = -8.2; x < 2.3; x += 0.44) { if (r() < 0.12) continue; const zw = r() * 0.26, yw = r() * 0.03, oz = (r() - 0.5) * 0.12, rx = (r() - 0.5) * 0.05, ry = (r() - 0.5) * 0.1, rz = (r() - 0.5) * 0.07; if (!ya) encola(o, () => { madera.push(caja(0.39, 0.08, 1.62 + zw, x, 0.2 + yw, pz + oz, rx, ry, rz)); }); }
        for (let i = 0; i < 6; i++) for (const s of [-1, 1]) { const h = 0.8 + r() * 0.7, ry = r(), rz = (r() - 0.5) * 0.12; if (!ya) encola(o, () => { madera.push(caja(0.17, h, 0.17, -8 + i * 2, h / 2 - 0.1, pz + s * 0.98, 0, ry, rz)); }); }
        for (let x = -8; x < 2.4; x += 0.8) deco.sombra(x, pz + 0.35, 1);
        if (!ya) encola(o, () => { for (const s of [-1, 1]) madera.push(caja(10.4, 0.11, 0.12, -3, 0.12, pz + s * 0.6)); });
        // eras viejas: diques bajos en cuadricula, palas y un monton recogido
        for (const [x, z, w, d] of [[13.4, 4.4, 3.2, 2.2], [13.6, -5.4, 2.6, 1.8]]) { if (!ya) encola(o, () => { for (const s of [-1, 1]) madera.push(caja(w, 0.2, 0.12, x, 0.1, z + (s * d) / 2), caja(0.12, 0.2, d, x + (s * w) / 2, 0.1, z)); });
          if (!o.recoge) pon(o, charco(x, z, w * 0.47, d * 0.46, x, 0.03, 3), new THREE.MeshStandardMaterial({ map: esc.map.agua, color: 0xe8a8b0, roughness: 0.15 }), false); // salmuera rosada
          for (const [a, b, h] of [[-0.3 * w, -0.1, 0.62], [0.02 * w, 0.12, 0.85], [0.31 * w, -0.14, 0.54]]) { if (!ya) encola(o, () => { const q = new THREE.ConeGeometry(h * 0.72, h, 11, 3), p = q.attributes.position; for (let i = 0; i < p.count; i++) { const k = 1 + 0.1 * Math.sin(p.getX(i) * 9 + p.getZ(i) * 7 + a * 5); p.setXYZ(i, p.getX(i) * k, p.getY(i), p.getZ(i) * k); } q.computeVertexNormals(); q.translate(x + a, h / 2, z + b); montones.push(q); }); deco.sombra(x + a, z + b, h * 0.8); }
          o.colliders.push({ x, z, r: 0.8 }); }
        if (!ya) encola(o, () => {
          madera.push(caja(0.06, 1.2, 0.06, 14.3, 0.62, 3.9, 0.2, 0, -0.35)); hierro.push(caja(0.3, 0.34, 0.04, 14.08, 0.12, 3.76, 0.2, 0, -0.35));
          // espinazo de un pez enorme, medio comido por la sal
          for (let i = 0; i < 9; i++) { const u = i / 8, h = 0.5 + 0.95 * Math.sin(0.5 + u * 2.3), x = -15.4 + i * 0.5, z = -1.2 + Math.sin(u * 2) * 0.5; for (const s of [-1, 1]) { const t = new THREE.TorusGeometry(h * 0.62, 0.05, 5, 9, 1.75); t.rotateY(Math.PI / 2); t.scale(1, 1, s); t.translate(x, 0.02, z); pilares.push(t.toNonIndexed()); } }
        });
        o.colliders.push({ x: -13.4, z: -0.9, r: 0.7 });
      },
      farol: (x, z) => { if (!ya) encola(o, () => { sal.push(roca(x, z, 0.32, 0.26, 33, 8, 0.3)); }); if (o.recoge) return; const q = candil(o, x, z, x > 0 ? -1 : 1, 2.3); group.add(q.g); deco.sombra(x, z, 0.4); return { x: x + (x > 0 ? -0.7 : 0.7), z: z + 0.5 }; },
      mueble: (c, f) => { pilar(centro(c), centro(f), 2.1, 0.78, c * 5); cristal(centro(c) + 0.6, centro(f) + 0.6, 0.55); },
      pieza: (p, c, f) => {
        const mete = (q: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh => { const k = new THREE.Mesh(q, mat); k.castShadow = k.receiveShadow = k.userData.own = true; p.g.add(k); return k; };
        p.g.position.set(p.x, 0, p.z);
        switch (p.tipo) {
          case 'q': { // costra en placas sobre salmuera negra
            group.add(p.g); pon(o, charco(p.x, p.z, 1.06, 1.06, c + f, 0.022, 3), new THREE.MeshStandardMaterial({ map: esc.map.agua, color: 0x34505a, roughness: 0.15 }), false);
            // las juntas coinciden con las de la casilla vecina: el corte de cada lado sale de su posicion
            const j = (x: number, z: number): number => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5; return (s - Math.floor(s) - 0.5) * 0.9; }, P: number[] = [];
            const e: Array<[number, number]> = [[j(p.x, p.z - 1), -1], [1, j(p.x + 1, p.z)], [j(p.x, p.z + 1), 1], [-1, j(p.x - 1, p.z)]], n: [number, number] = [j(p.x, p.z) * 0.8, j(p.z, p.x) * 0.8], q: Array<[number, number]> = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
            for (let i = 0; i < 4; i++) {
              const l = [q[i], e[i], n, e[(i + 3) % 4]], mx = l.reduce((a, k) => a + k[0], 0) / 4, mz = l.reduce((a, k) => a + k[1], 0) / 4, y = 0.05 + 0.035 * Math.abs(j(mx, mz + p.x)), v = l.map(([a, b]) => [mx + (a - mx) * 0.94, mz + (b - mz) * 0.94]).map(([a, b]) => [a + 0.42 * j(Math.round((p.x + a) * 2) / 2, Math.round((p.z + b) * 2) / 2 + 9), b + 0.42 * j(Math.round((p.z + b) * 2) / 2 + 5, Math.round((p.x + a) * 2) / 2)]);
              for (const [a, b, d] of [[0, 2, 1], [0, 3, 2]]) for (const k of [a, b, d]) P.push(v[k][0], y + (k === i ? 0.03 : 0), v[k][1]);
              for (let k = 0; k < 4; k++) { const A = v[k], B = v[(k + 1) % 4]; P.push(A[0], y, A[1], B[0], y, B[1], A[0], 0, A[1], B[0], y, B[1], B[0], 0, B[1], A[0], 0, A[1]); }
            }
            const G = new THREE.BufferGeometry(); G.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
            mete(cajaUv(G, esc.bioma.sal * 0.6), mate(o, 'sal', { color: 0xc8f0fc, roughness: 0.4, side: THREE.DoubleSide })); return true;
          }
          case 'S': { // el agua de la balsa: al abrir las dos compuertas, baja
            group.add(p.g); const L: THREE.BufferGeometry[] = [];
            for (const [a, b] of [...p.celdas, [9, 18] as [number, number]]) L.push(charco(centro(a) - p.x, centro(b) - p.z, 1.42, 1.42, a * 3 + b, 0.1 + ((a + b) % 2) * 0.004, 5));
            mete(junta(L), new THREE.MeshStandardMaterial({ map: honda, color: 0x40707c, roughness: 0.1, metalness: 0.1 })).castShadow = false;
            return true;
          }
          case 'i': { // compuerta: marco de madera con volante
            group.add(p.g); deco.sombra(p.x, p.z, 0.9);
            const G: THREE.BufferGeometry[] = [caja(0.2, 1.7, 0.2, -0.62, 0.85, 0), caja(0.2, 1.7, 0.2, 0.62, 0.85, 0), caja(1.6, 0.2, 0.26, 0, 1.68, 0), caja(1.1, 0.8, 0.09, 0, 0.42, -0.02)]; mete(cajaUv(junta(G), 1.67), vieja);
            const v = new THREE.TorusGeometry(0.36, 0.05, 6, 18), rad = [0, 1, 2].map((i) => caja(0.66, 0.05, 0.05, 0, 0, 0, 0, 0, (i * Math.PI) / 3)), volante = new THREE.Mesh(junta([v, ...rad]), new THREE.MeshStandardMaterial({ color: 0x9a5a3a, roughness: 0.6, metalness: 0.5 }));
            volante.position.set(0, 1.16, 0.2); volante.castShadow = volante.userData.own = true; volante.userData.volante = true; p.g.add(volante); p.parte = volante;
            m.faroles.push({ x: p.x, z: p.z + 1, color: 0x8fe0ff, k: 0.9, con: p });
            return true;
          }
          default: return false;
        }
      },
      cierra: () => {
        if (o.recoge && !tieneGeoFija(`${KP}_mac`)) return;
        const buildW = (): THREE.BufferGeometry => {
          const B = barca().applyMatrix4(new THREE.Matrix4().compose(V3(-3, 0.02, 15.2), new THREE.Quaternion().setFromEuler(new THREE.Euler(0.12, 0.12, 0.05)), V3(1.25, 1.2, 1.35)));
          return junta([B, cajaUv(junta(madera), 1.67)]);
        };
        for (const [g0, cuantas] of [[2.5, 6], [3.5, 3], [0.5, 5], [5.1, 4]]) for (let i = 0; i < cuantas; i++) { const a = g0 + (r() - 0.5) * 0.9, k = 1 + r() * 0.22, t = 0.16 + r() ** 2 * 0.52; if (!ya) encola(o, () => { sal.push(roca(-3 + Math.cos(a) * 3.05 * k, 15.2 + Math.sin(a) * 1.5 * k, t, t * 0.62, 850 + i + Math.round(g0 * 9), 8, 0.35)); }); } // la sal se acumulo contra el casco
        for (const x of [-5, -3, -1]) deco.sombra(x, 15.3, 1.2); for (const [x, z] of [[-5, 15], [-1, 15.2]]) o.colliders.push({ x, z, r: 0.8 });
        if (o.recoge) {
          encolaGeoFija(o, `${KP}_W`, buildW);
          encolaGeoFija(o, `${KP}_hierro`, () => junta(hierro));
          encolaGeoFija(o, `${KP}_pilares`, () => suaves(junta(pilares.map((g) => cajaUv(g, esc.bioma.pared_sal)))));
          encolaGeoFija(o, `${KP}_sal`, () => junta(sal));
          encolaGeoFija(o, `${KP}_montones`, () => junta(montones.map((g) => cajaUv(g, esc.bioma.sal * 0.5))));
          return;
        }
        pon(o, memoGeoFija(`${KP}_W`, buildW), vieja);
        pon(o, memoGeoFija(`${KP}_hierro`, () => junta(hierro)), esc.mats.hierro);
        pon(o, memoGeoFija(`${KP}_pilares`, () => suaves(junta(pilares.map((g) => cajaUv(g, esc.bioma.pared_sal))))), cubierta(o, 'pared_sal', 'sal', { color: 0xe0d6d2 }, 0.8, 0xe8dedc)); pon(o, memoGeoFija(`${KP}_sal`, () => junta(sal)), blanca); pon(o, memoGeoFija(`${KP}_montones`, () => junta(montones.map((g) => cajaUv(g, esc.bioma.sal * 0.5)))), mate(o, 'sal', { color: 0xfffaf8, roughness: 0.7 }));
        laminas(o, 'juncos', juncos, 0.15, `${KP}_juncos`);
      },
    }
}

export function marismaSal(o: Obra): void {
  const { group, portals, deco, esc } = o, M = PLANOS.marisma_sal!.mapa, r = azar(91), en = (c: number, f: number): string => M[f]?.[c] ?? '#', libre = (c: number, f: number): boolean => en(c, f) !== '#';
  o.fogColor = 0xc2b4bc;
  o.fogDensity = 0.018;
  o.ambientSky = 0xaabbe8;
  o.ambientGround = 0x6a6068;
  o.ambientIntensity = 1.3;
  o.sunColor = 0xffdac0;
  o.sunIntensity = 2.5;

  const agua = (c: number, f: number): boolean => '~='.includes(en(c, f));
  if (!o.recoge) deco.ground({
    base: 'sal', mid: 'agua', path: 'salmuera', scale: [0.2, 0.2, 0.3], rough: 0.8, firme: 0.12, tint: 0xf0ecec,
    paint: (m) => {
      pieDeMuro(m, libre, LADO, CASILLA, 1);
      m.road([[21, 0.4], [14, 0], [8, -1.6], [5, -3]], 1.6, 0); m.road([[-7, -5], [-12, -4], [-14, -9], [-13, -14]], 1.4, 0); m.road([[8, 3], [7.4, 6], [8, 13], [8, 16.6]], 1.5, 0);
      m.disc(-14, -14.4, 1.8, 0); m.disc(7.4, 16.6, 1.7, 0);
      for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) {
        const x = centro(c), z = centro(f);
        if (agua(c, f)) m.dirt(x, z, 2.5, 1);
        if (agua(c, f) && [[1, 0], [-1, 0], [0, 1], [0, -1]].every(([a, b]) => agua(c + a, f + b))) m.shade(x, z, 2.1, 0.5); // mas hondo en medio
        if (en(c, f) === 'S' || (en(c, f) === 'c' && en(c - 1, f) === 'S')) m.disc(x, z, 1.5, 0); // el fondo de la balsa es barro
        // franja mojada en la orilla
        for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if ((agua(c, f) || en(c, f) === 'S') && libre(c + a, f + b) && !agua(c + a, f + b) && en(c + a, f + b) !== 'S') m.shade(x + a * 1.2, z + b * 1.2, 1, 0.5);
      }
    },
  });

  levantaPlano(o, [15, 0], (m: Mazmorra): Ropa => vestirMarisma(o, m));
  if (o.recoge) return;

  for (const [x, z] of [[13, -2.8], [5, 4.6]] as const) { // letreros marisma_* (contenido/)
    deco.bloque('madera', 0.12, 1.2, 0.12, x, 0.6, z - 0.5); deco.bloque('madera', 0.95, 0.6, 0.08, x, 1.08, z - 0.42, 0.05); deco.sombra(x, z - 0.5, 0.4);
    o.colliders.push({ x, z: z - 0.5, r: 0.2 });
  }
  const N = 120, points = motas(o, N, 0xffe8e0, 0.06, 0.55, r), vel = new Float32Array(N); for (let i = 0; i < N; i++) vel[i] = 0.12 + r() * 0.2;
  o.mazmorra!.caida = { points, vel, alto: 6 };
}
