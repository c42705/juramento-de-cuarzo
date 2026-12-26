import * as THREE from 'three';
import { CASILLA, LADO, PLANOS } from '../../data/mazmorras';
import { createCrystalSpire, createPortalBeacon, type Obra } from './comun';
import { azar, caja, cajaUv, capa, charco, cubierta, fracturas, junta, laminas, macizo, mate, motas, pieDeMuro, pon, roca, suaves } from './piezas';
import { centro, levantaPlano, type Mazmorra, type Ropa } from './plano';

/** Cumbres Heladas: cornisas nevadas, el lago que resbala y el santuario que solo abren tres fuegos. Reglas en src/juego/clima.ts */
const AZUL = 0x8ad8ff, FUEGO = 0xff9a40;

export function cumbresHeladas(o: Obra): void {
  const { group, portals, deco, esc } = o, M = PLANOS.cumbres_heladas!.mapa, r = azar(53), libre = (c: number, f: number): boolean => (M[f]?.[c] ?? '#') !== '#';
  o.fogColor = 0x8fa6c8;
  o.fogDensity = 0.02;
  o.ambientSky = 0x8fb0ea;
  o.ambientGround = 0x4e5c86;
  o.ambientIntensity = 1.2;
  o.sunColor = 0xffe2c0;
  o.sunIntensity = 1.7;

  deco.ground({
    base: 'nieve16', mid: 'hielo', path: 'losa_nieve', scale: [0.2, 0.2, 0.2], rough: 0.8, firme: 0.14, tint: 0xdfe8fa,
    paint: (m) => {
      pieDeMuro(m, libre, LADO, CASILLA, 0.6);
      m.road([[0, 21], [0, 14], [-1, 9], [-2, 4], [0, -3], [0, -9], [0, -17]], 2.3, 0);
      m.road([[-2, -4], [-8, -4], [-13, -5]], 1.7, 0);
      m.road([[0, 10], [4, 10.5], [7.6, 12], [9, 14]], 1.5, 0);
      m.disc(0, -15, 3.4, 0); m.disc(-0.5, -4, 3, 0);
      for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) {
        if (M[f][c] === '~' || 'ih'.includes(M[f][c]) && M[f][c + 1] === '~') m.dirt(centro(c), centro(f), 2.5, 1);
        // la orilla se hunde un poco: sombra donde la nieve deja paso al hielo
        if (M[f][c] === '~') for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if ('.p3^'.includes(M[f + b][c + a])) m.shade(centro(c) + a * 1.1, centro(f) + b * 1.1, 0.8, 0.4);
      }
    },
  });

  const muro: THREE.BufferGeometry[] = [], madera: THREE.BufferGeometry[] = [], hierro: THREE.BufferGeometry[] = [], piedras: THREE.BufferGeometry[] = [], pinos: Array<Array<[number, number, number, number]>> = [[], [], []];
  const nieve = mate(o, 'nieve16', { roughness: 0.82, color: 0xe6eefc });

  levantaPlano(o, [0, 17], (m: Mazmorra): Ropa => {
    const lado = esc.bioma.pared_monte, monte = cubierta(o, 'pared_monte', 'nieve16', { vertexColors: true, color: 0xb4bed6 }, 0.7, 0xe2ebff), piedra = mate(o, 'pared_monte', { flatShading: true, color: 0xaab4cc });
    const hielo = new THREE.MeshStandardMaterial({ map: esc.map.hielo, color: 0xc8ecff, emissive: 0x2c6ea0, emissiveIntensity: 0.4, roughness: 0.12, transparent: true, opacity: 0.72 });
    const tela = (x: number, z: number, y: number, w: number, h: number, map: string, color = 0xffffff): void => {
      const g = new THREE.PlaneGeometry(w, h, 2, 6); g.translate(0, h / 2, 0);
      const q = pon(o, g, mate(o, map, { side: THREE.DoubleSide, alphaTest: 0.5, color })); q.position.set(x, y, z);
      q.userData.base = Float32Array.from(g.attributes.position.array); q.userData.alto = h; m.telas.push(q);
    };
    const pendon = (x: number, z: number): void => {
      madera.push(caja(0.11, 3.9, 0.11, x, 1.95, z), caja(1.1, 0.09, 0.09, x, 3.7, z + 0.05)); tela(x, z + 0.12, 1.62, 0.9, 2.05, 'pendon'); deco.sombra(x, z, 0.35);
    };
    /** hito de piedras apiladas con banderines: marca la senda de los monjes */
    const hito = (x: number, z: number, s = 1): void => {
      let y = 0; for (let i = 0; i < 5; i++) { const w = (0.62 - i * 0.1) * s, h = (0.42 - i * 0.05) * s, g = roca(x + (r() - 0.5) * 0.1, z + (r() - 0.5) * 0.08, w, h, 300 + i * 7 + Math.round(x * 5 + z), 9, 0.1); g.translate(0, y, 0); piedras.push(g); y += h * 0.9; }
      const q = createCrystalSpire(x, z + 0.1, AZUL, esc, 0.26 * s); q.position.y = y - 0.05; group.add(q);
      madera.push(caja(0.06, 2.1 * s, 0.06, x + 0.5 * s, 1.05 * s, z - 0.12, 0, 0, -0.1)); deco.sombra(x, z, 0.75 * s);
      for (let i = 0; i < 3; i++) tela(x + 0.62 * s, z - 0.08, (1.86 - i * 0.42) * s - 0.3, 0.34, 0.34, 'nieve16', [0xc23c40, 0xe2b34c, 0x4c86c8][i]);
      o.colliders.push({ x, z, r: 0.5 * s });
    };
    /** farol de piedra de los monjes, con su sombrero de nieve */
    const linterna = (x: number, z: number): { z: number; k: number } => {
      muro.push(caja(0.72, 0.24, 0.72, x, 0.12, z), caja(0.34, 0.8, 0.34, x, 0.62, z), caja(0.66, 0.14, 0.66, x, 1.08, z), caja(0.94, 0.16, 0.94, x, 1.62, z), caja(0.5, 0.14, 0.5, x, 1.76, z));
      for (const [a, b] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) muro.push(caja(0.1, 0.42, 0.1, x + a * 0.24, 1.34, z + b * 0.24));
      pon(o, caja(0.3, 0.34, 0.3, x, 1.33, z), esc.mats.luz, false); deco.sombra(x, z, 0.6); return { z: z + 1.3, k: 0.7 };
    };
    return {
      muros: () => {
        const g = macizo(libre, LADO, CASILLA, { alto: 2.9, bajo: 0.85, semilla: 29, lado, sube: 0.42, apaga: 0, sur: 0.86 }), p = g.attributes.position, S = 1, H = new Map<number, number>();
        for (let i = 0; i < p.count; i++) { const k = Math.round(p.getX(i) / S) * 1000 + Math.round(p.getZ(i) / S); H.set(k, Math.max(H.get(k) ?? -1, p.getY(i))); }
        const alto = (x: number, z: number): number => H.get(Math.round(x / S) * 1000 + Math.round(z / S)) ?? 0;
        pon(o, suaves(g), monte);
        // pinos donde no tapan el paso: detras de ellos solo puede haber mas monte
        for (let f = -3; f < LADO + 3; f++) for (let c = -3; c < LADO + 3; c++) {
          if (libre(c, f)) continue;
          let tapa = false; for (let a = -3; a <= 3; a++) for (let b = 1; b <= 10; b++) if (libre(c + a, f - b)) tapa = true;
          if (tapa || r() < 0.42) continue;
          const x = centro(c) + (r() - 0.5) * 1.1, z = centro(f) + (r() - 0.5) * 0.8;
          pinos[Math.floor(r() * 3)].push([x, z, (r() < 0.5 ? -1 : 1) * (2.3 + r() * 1.1), alto(x, z) - 0.25]);
        }
        // rocas al pie de la pared
        let k = 40;
        for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) if (!libre(c, f)) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!libre(c + a, f + b) || r() < 0.6) continue;
          const s = 0.34 + r() * 0.5, t = (r() - 0.5) * 1.2, x = centro(c) + a * 0.9 + (a ? 0 : t), z = centro(f) + b * 0.9 + (b ? 0 : t);
          piedras.push(roca(x, z, s * (0.8 + r() * 0.7), s * (b < 0 ? 0.7 : 1.2), ++k, 11, 0.2)); deco.sombra(x + a * 0.2, z + b * 0.2, s);
        }
        // puerta del santuario: columnas, dintel con carambanos y escalon
        const az = centro(5);
        for (const s of [-1, 1]) {
          for (let i = 0; i < 5; i++) muro.push(caja(0.86 - (i % 2) * 0.07, 0.56, 0.86 - (i % 2) * 0.07, s * 2.35 + (r() - 0.5) * 0.05, 0.5 + i * 0.56, az + 0.75, 0, (r() - 0.5) * 0.06));
          muro.push(caja(1.2, 0.26, 1.2, s * 2.35, 0.13, az + 0.75), caja(1.16, 0.24, 1.16, s * 2.35, 3.1, az + 0.75)); deco.sombra(s * 2.35, az + 0.9, 0.9);
          pendon(s * 3.75, az + 3.5);
        }
        muro.push(caja(6.4, 0.5, 1, 0, 3.46, az + 0.75, 0, 0, 0.01), caja(5.2, 0.3, 0.8, 0, 3.86, az + 0.75));
        const C: THREE.BufferGeometry[] = []; for (let i = 0; i < 18; i++) { const h = 0.2 + r() * 0.6, q = new THREE.ConeGeometry(0.06 + r() * 0.035, h, 5); q.rotateX(Math.PI); q.translate(-2.9 + i * 0.34, 3.24 - h / 2, az + 1.2); C.push(q); }
        pon(o, junta(C), new THREE.MeshStandardMaterial({ color: 0xc8ecff, emissive: 0x4a9ac8, emissiveIntensity: 0.35, roughness: 0.15 }));
        // dentro: altar bajo entre dos linternas
        muro.push(caja(2.3, 0.5, 0.9, 1, 0.25, -18.2), caja(2.6, 0.14, 1.1, 1, 0.57, -18.2)); for (const x of [-4.2, 4.2]) linterna(x, -16.8);
        for (const [x, z, k] of [[-3.4, -18, 0.9], [3.5, -18.1, 1.1], [1, -18.2, 0.8]]) { const q = createCrystalSpire(x, z, AZUL, esc, k); if (x === 1) q.position.y = 1.9; group.add(q); m.faroles.push({ x, z: z + 1, color: AZUL, k: 0.7 }); }
        { const g = roca(1, -18.5, 0.62, 2.5, 91, 12, 0.02); piedras.push(g, roca(0.35, -18.2, 0.4, 1.2, 92, 9, 0.1), roca(1.75, -18.3, 0.42, 0.95, 93, 9, 0.1)); }
        // senda: hitos, una estela medio enterrada y pendones en el mirador
        hito(-3.2, 14.6); hito(4.7, 8.4, 0.9); hito(-5.4, -5.6, 0.95); hito(-14.6, -3, 0.85); hito(5.1, -6.7, 0.8);
        { const g = roca(0, 0, 0.72, 2.1, 77, 12, 0.02); g.scale(1, 1, 0.42); g.rotateZ(0.13); g.rotateX(-0.08); g.translate(3.6, -0.15, 5.6); piedras.push(g); } { const q = createCrystalSpire(3.6, 6, AZUL, esc, 0.34, false); q.position.y = 0.9; group.add(q); } deco.sombra(3.6, 5.7, 0.9); o.colliders.push({ x: 3.6, z: 5.6, r: 0.6 });
        pendon(11.2, 13.2); pendon(-14.9, -8.6);
        // fracturas que nacen del brasero del lago y de la orilla; piedras bajas que la dibujan
        const agua = (x: number, z: number): boolean => '~ih'.includes(M[Math.floor(z / 2 + 11)]?.[Math.floor(x / 2 + 11)] ?? '#');
        pon(o, fracturas([[11, 0.4, 2.4], [11.6, 1, -0.5], [10.4, 1.8, 3.6], [11, 1.8, 1.3], [5.6, -4.4, 0.7], [15.6, 3.4, 2.7], [5, 4.4, -0.2]], agua, 17), new THREE.MeshStandardMaterial({ color: 0xe4f4ff, transparent: true, opacity: 0.72, roughness: 0.5, depthWrite: false }), false);
        for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) if (M[f][c] === '~') for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if ('.p3^'.includes(M[f + b][c + a])) for (const t of [-0.6, 0.1, 0.7]) if (r() < 0.62) {
          const s = 0.16 + r() * 0.24; piedras.push(roca(centro(c) + a * (1.05 + r() * 0.3) + (a ? 0 : t), centro(f) + b * (1.05 + r() * 0.3) + (b ? 0 : t), s, s * 0.7, 900 + c * 31 + f * 7 + Math.round(t * 9), 8, 0.25));
        }
        // placas de hielo levantadas en la orilla
        const L: THREE.BufferGeometry[] = [];
        for (const [x, z, a] of [[6.1, -4.6, 0.4], [4.2, 0.8, 1.2], [13.9, 4.6, -0.5], [4.6, 5.2, 0.9], [12.6, -5, 0.2]]) for (let i = 0; i < 3; i++) L.push(cajaUv(caja(0.8 - i * 0.2, 0.1, 0.5 + r() * 0.3, x + (r() - 0.5) * 0.9, 0.1 + r() * 0.12, z + (r() - 0.5) * 0.7, (r() - 0.5) * 0.7, a + r(), (r() - 0.3) * 0.8), 3));
        pon(o, junta(L), new THREE.MeshStandardMaterial({ map: esc.map.hielo, color: 0xd8f0ff, roughness: 0.15 }));
      },
      farol: linterna,
      mueble: (c, f) => { pinos[(c + f) % 3].push([centro(c), centro(f) - 0.2, c % 2 ? 2.9 : -2.7, -0.05]); deco.sombra(centro(c), centro(f), 1.2); },
      pieza: (p, c, f) => {
        const mete = (q: THREE.BufferGeometry, mat: THREE.Material): THREE.Mesh => { const k = new THREE.Mesh(q, mat); k.castShadow = k.receiveShadow = k.userData.own = true; p.g.add(k); return k; };
        void f;
        switch (p.tipo) {
          case 'S': { // losa de hielo: al arder los tres fuegos, se hunde
            p.g.position.set(p.x, 0, p.z); group.add(p.g);
            const G: THREE.BufferGeometry[] = []; for (let i = 0; i < 9; i++) { const h = 1.9 + 0.7 * Math.sin(i * 2.2) + r() * 0.3; G.push(roca(-1.75 + i * 0.44, 0.6 + (i % 2) * 0.22, 0.42, h, 500 + i, 8, 0.05)); }
            mete(junta(G), hielo).castShadow = false; return true;
          }
          case 'i': {
            p.g.position.set(p.x, 0, p.z); group.add(p.g); deco.sombra(p.x, p.z, 0.7);
            const cuenco = new THREE.CylinderGeometry(0.52, 0.3, 0.32, 9), pie = new THREE.CylinderGeometry(0.1, 0.24, 0.85, 7), aro = new THREE.TorusGeometry(0.5, 0.05, 5, 14); cuenco.translate(0, 1.02, 0); pie.translate(0, 0.5, 0); aro.rotateX(Math.PI / 2); aro.translate(0, 1.22, 0);
            mete(junta([cuenco, pie, aro]), new THREE.MeshStandardMaterial({ color: 0x7a6656, roughness: 0.5, metalness: 0.45 })); mete(cajaUv(junta([caja(0.9, 0.2, 0.9, 0, 0.1, 0), caja(0.66, 0.12, 0.66, 0, 0.26, 0)]), 64 * 0.0348), esc.mats.muro);
            const ascua = new THREE.CircleGeometry(0.44, 12); ascua.rotateX(-Math.PI / 2); ascua.translate(0, 1.2, 0); mete(ascua, new THREE.MeshStandardMaterial({ color: 0xcdd8ea, roughness: 1 }));
            mete(cajaUv(junta([[0.1, 0.3], [-0.12, -0.5], [0.02, 1.4]].map(([q, a], i) => caja(0.86, 0.13, 0.13, q, 1.27 + i * 0.05, (i - 1) * 0.12, 0, a, 0.08))), 1.67), new THREE.MeshStandardMaterial({ map: esc.map.madera, color: 0xc8a888 }));
            const fuego = new THREE.Group(), mat = [0xff7a22, 0xffb648, 0xffe9a0].map((k) => new THREE.MeshBasicMaterial({ color: k }));
            for (let i = 0; i < 6; i++) { const q = new THREE.ConeGeometry(0.21 - i * 0.014, 1.02 - i * 0.07, 6); q.translate(0, 0.46, 0); const k = new THREE.Mesh(q, mat[i < 3 ? 0 : i < 5 ? 1 : 2]); k.position.set(Math.cos(i * 2.1) * 0.2 * (i < 5 ? 1 : 0), 1.2, Math.sin(i * 2.1) * 0.16 * (i < 5 ? 1 : 0)); k.userData.own = true; fuego.add(k); }
            fuego.userData.llama = true; fuego.visible = false; p.g.add(fuego); p.parte = fuego;
            m.faroles.push({ x: p.x, z: p.z + 0.5, color: FUEGO, k: 1.7, con: p });
            return true;
          }
          case 'h': { // el cofre ya esta puesto; esto es el bloque que lo encierra
            const q = mete(roca(0, 0, 1.05, 1.5, 611, 12, 0.02), hielo); q.castShadow = false; p.hielo = q; return true;
          }
          case '^': { // boca de escarcha: el hielo respira antes de soltar las puas
            p.g.position.set(p.x, 0, p.z); group.add(p.g);
            const boca = charco(0, 0, 0.86, 0.8, c * 3, 0.03, 2.4); mete(boca, new THREE.MeshStandardMaterial({ map: esc.map.hielo, color: 0x4a6f92, roughness: 0.2 })).castShadow = false;
            p.brillo = new THREE.MeshBasicMaterial({ color: 0x6cd8ff, transparent: true, opacity: 0.08, depthWrite: false, blending: THREE.AdditiveBlending });
            const luz = mete(charco(0, 0, 0.8, 0.74, c * 3, 0.05), p.brillo); luz.castShadow = luz.receiveShadow = false;
            const B: THREE.BufferGeometry[] = []; for (let i = 0; i < 7; i++) { const a = i * 0.9 + c; B.push(roca(Math.cos(a) * 0.9, Math.sin(a) * 0.84, 0.17 + r() * 0.1, 0.2, 700 + i + c, 7, 0.3)); }
            mete(junta(B), nieve); return true;
          }
          default: return false;
        }
      },
      cierra: () => {
        const G = junta(muro.map((g) => cajaUv(g, 64 * 0.0348))); pon(o, G, new THREE.MeshStandardMaterial({ map: esc.map.muro, color: 0xb8c4dc, roughness: 0.9 }));
        const R = junta(piedras); pon(o, R, piedra);
        pon(o, junta([capa(G, 0.09, 0.9), capa(R, 0.06, 0.74)]), nieve);
        pon(o, cajaUv(junta(madera), 1.67), esc.mats.madera); if (hierro.length) pon(o, junta(hierro), esc.mats.hierro);
        pinos.forEach((l, i) => laminas(o, `pino_nieve${i}`, l, 0.3));
      },
    };
  });

  for (const [x, z, id, label] of [[-2.6, 11.4, 'cumbres_losa', 'Leer la losa'], [5.2, 3.4, 'cumbres_lago', 'Mirar el lago']] as const) {
    if (id === 'cumbres_losa') { const g = cajaUv(caja(1.1, 1.15, 0.26, x, 0.5, z - 0.5, -0.2, 0.1), 64 * 0.0348); pon(o, g, new THREE.MeshStandardMaterial({ map: esc.map.muro, color: 0xb8c4dc })); deco.sombra(x, z - 0.4, 0.7); o.colliders.push({ x, z: z - 0.5, r: 0.5 }); }
    o.interactables.push({ id, x, z, radius: 1.4, label, dialogueId: id });
  }

  // nevada
  const N = 420, points = motas(o, N, 0xffffff, 0.11, 0.9, r), vel = new Float32Array(N); for (let i = 0; i < N; i++) vel[i] = 0.7 + r() * 1.1;
  o.mazmorra!.caida = { points, vel, alto: 8 };

  portals.push({ x: 0, z: 19.5, radius: 2.2, targetZone: 'claustro_juicio', targetX: -10, targetZ: -16.4, label: 'Bajar al Claustro del Juicio' });
  group.add(createPortalBeacon(0, 19.5, 0xc87aff));
}
