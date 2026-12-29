import * as THREE from 'three';
import { CASILLA, LADO, PLANOS } from '../../data/mazmorras';
import { createCrystalSpire, type Obra } from './comun';
import { azar, caja, cajaUv, candil, capa, encola, encolaGeoFija, encolaMacizoSuave, junta, macizo, mate, memoGeoFija, motas, pieDeMuro, pon, roca, tieneGeoFija, V3 } from './piezas';
import { centro, levantaPlano, type Mazmorra, type PiezaMaz, type Ropa, type Via } from './plano';

/** Minas de Cuarzo: galerias en roca viva, vias con vagonetas y el salon de la geoda. Reglas en src/juego/biomas.ts */
const CIAN = 0x55dcff, VIOLETA = 0xa778ff, AMBAR = 0xffa648;
/** de donde sale y a donde llega cada via, en metros */
const NORTE = [V3(-20.5, 0, -13), V3(17.5, 0, -13)], OESTE = [V3(7, 0, 1), V3(-11.6, 0, 1)];
const RAMAL = [V3(4, 0, -13), V3(4, 0, -7), V3(3.2, 0, -3.4), V3(0.4, 0, -0.4), V3(-4, 0, 1)];

/** Vagoneta con su carga de cuarzo; farol: la que rueda sola lleva luz delante */
function vagoneta(o: Obra, farol: boolean): THREE.Group {
  const g = new THREE.Group(), madera: THREE.BufferGeometry[] = [], hierro: THREE.BufferGeometry[] = [];
  for (const s of [-1, 1]) {
    madera.push(caja(1.75, 0.72, 0.09, 0, 0.86, s * 0.52, s * 0.16), caja(0.09, 0.72, 1.06, s * 0.86, 0.86, 0, 0, 0, s * -0.16));
    for (const e of [-1, 1]) { const w = new THREE.CylinderGeometry(0.23, 0.23, 0.09, 12); w.rotateX(Math.PI / 2); w.translate(e * 0.52, 0.36, s * 0.46); hierro.push(w); }
    hierro.push(caja(1.95, 0.1, 0.12, 0, 1.22, s * 0.6), caja(0.12, 0.1, 1.2, s * 0.93, 1.22, 0));
    for (const e of [-0.55, 0.55]) hierro.push(caja(0.09, 0.76, 0.06, e, 0.86, s * 0.6, s * 0.16));
  }
  madera.push(caja(1.6, 0.1, 0.96, 0, 0.52, 0));
  const mete = (q: THREE.BufferGeometry, m: THREE.Material): void => { const k = new THREE.Mesh(q, m); k.castShadow = k.receiveShadow = k.userData.own = true; g.add(k); };
  mete(cajaUv(junta(madera), 1.67), o.esc.mats.madera);
  mete(junta(hierro), o.esc.mats.hierro);
  for (const [x, z, k, c, t] of [[-0.42, 0, 0.42, CIAN, 0.2], [0.38, 0.1, 0.38, CIAN, -0.25], [0, -0.18, 0.4, VIOLETA, 0.1]]) { const m = createCrystalSpire(x, z, c, o.esc, k); m.position.y = 0.72; m.rotation.set(t, x * 3, t * 0.6); g.add(m); }
  if (farol) { const l = new THREE.Mesh(new THREE.SphereGeometry(0.17, 8, 6), o.esc.mats.luz); l.position.set(1.05, 0.95, 0); l.userData.own = true; g.add(l); }
  o.group.add(g);
  return g;
}

/** Bola de roca partida por delante, con el hueco lleno de cuarzo */
function geoda(o: Obra, x: number, z: number, R: number): void {
  const d = V3(-0.25, 0.62, 0.74).normalize();
  const build = (): THREE.BufferGeometry => {
    const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position as THREE.BufferAttribute, v = V3(0, 0, 0), col: number[] = [], CORTE = 0.36;
    for (let i = 0; i < p.count; i++) {
      v.fromBufferAttribute(p, i);
      const h = v.dot(d), n = 1 + 0.07 * Math.sin(v.x * 7 + 1) * Math.sin(v.y * 6) + 0.05 * Math.sin(v.z * 11);
      if (h > CORTE) { v.addScaledVector(d, -2 * (h - CORTE)).multiplyScalar(0.92); const q = Math.min(1, (h - CORTE) * 5); col.push(0.55 + q * 0.2, 0.42, 0.75 + q * 0.6); } else { v.multiplyScalar(n); col.push(1, 1, 1); }
      p.setXYZ(i, v.x * R + x, Math.max(-0.1, (v.y + 0.72) * R), v.z * R + z);
    }
    g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    return cajaUv(g, o.esc.bioma.pared_mina);
  };
  const gk = `mq_geo_${x}_${z}_${R}_${o.esc.piel?.id ?? ''}`;
  if (o.recoge) { encolaGeoFija(o, gk, build); return; }
  pon(o, memoGeoFija(gk, build), mate(o, 'pared_mina', { vertexColors: true, flatShading: true }));
  const c = V3(x, 0.72 * R, z), a = azar(5), lx = V3(1, 0, 0).cross(d).normalize(), ly = d.clone().cross(lx);
  for (let i = 0; i < 11; i++) {
    const t = i * 2.4, r = Math.sqrt((i + 0.5) / 11) * 0.72 * R, k = createCrystalSpire(0, 0, i % 4 ? 0x8f5cf0 : 0xe07ad0, o.esc, 0.5 + a() * 0.34 - (r / R) * 0.2);
    k.position.copy(c).addScaledVector(d, R * (0.36 - 0.62 * (1 - (r / R) ** 2)) ).addScaledVector(lx, Math.cos(t) * r).addScaledVector(ly, Math.sin(t) * r);
    k.quaternion.setFromUnitVectors(V3(0, 1, 0), d.clone().addScaledVector(lx, -Math.cos(t) * r * 0.4 / R).addScaledVector(ly, -Math.sin(t) * r * 0.4 / R).normalize());
    k.rotateY(i * 2);
    o.group.add(k);
  }
}

export function minasCuarzo(o: Obra): void {
  const { group, portals, deco, esc } = o, M = PLANOS.minas_cuarzo!.mapa, r = azar(17);
  o.fogColor = 0x10131f;
  o.fogDensity = 0.019;
  o.ambientSky = 0x8a9ad0;
  o.ambientGround = 0x2c2830;
  o.ambientIntensity = 2.0;
  o.sunColor = 0xb8c8ff;
  o.sunIntensity = 1.5;

  if (!o.recoge) deco.ground({
    base: 'mina', mid: 'mina2', path: 'grava', scale: [0.2, 0.3, 0.3], glow: 0.35, rough: 0.75,
    paint: (m) => {
      pieDeMuro(m, (c, f) => (M[f]?.[c] ?? '#') !== '#', LADO, CASILLA);
      m.road(NORTE.map((p) => [p.x, p.z]), 1.8, 0.8);
      m.road([[9, 1], [-14, 1]], 1.8, 0.8);
      m.road(RAMAL.map((p) => [p.x, p.z]), 1.7, 0.7);
      for (const [x, z, q] of [[-2, -5, 2.2], [3, 7, 2.6], [15, -2, 2.4], [0, 15, 2.4], [-17, 1, 2], [16, 15, 2]]) m.dirt(x, z, q);
    },
  });

  const KP = `mq_${esc.piel?.id ?? ''}`;
  const ya = tieneGeoFija(`${KP}_R`) && tieneGeoFija(`${KP}_madera`) && tieneGeoFija(`${KP}_hierro`) && tieneGeoFija(`${KP}_roto`) && tieneGeoFija(`${KP}_roto_cap`);
  const madera: THREE.BufferGeometry[] = [], hierro: THREE.BufferGeometry[] = [], roto: THREE.BufferGeometry[] = [];
  const cristalesPorColor = new Map<number, THREE.BufferGeometry[]>();
  const meteCristal = (c: number, g: THREE.BufferGeometry, m4: THREE.Matrix4): void => {
    const q = g.index ? g.toNonIndexed() : g;
    q.applyMatrix4(m4);
    let l = cristalesPorColor.get(c);
    if (!l) { l = []; cristalesPorColor.set(c, l); }
    l.push(q);
  };
  const via = (curva: THREE.Curve<THREE.Vector3>): void => {
    const n = Math.round(curva.getLength() / 0.58);
    for (let i = 0; i < n; i++) {
      const p = curva.getPointAt(i / n), q = curva.getPointAt((i + 1) / n), d = q.clone().sub(p), g = -Math.atan2(d.z, d.x), m = p.clone().add(q).multiplyScalar(0.5), nor = V3(-d.z, 0, d.x).normalize();
      const rw = r() * 0.12, rg = (r() - 0.5) * 0.1;
      if (!ya) {
        madera.push(caja(0.24, 0.1, 1.42 + rw, p.x, 0.05, p.z, 0, g + rg));
        for (const s of [-0.46, 0.46]) hierro.push(caja(d.length() + 0.05, 0.09, 0.075, m.x + nor.x * s, 0.15, m.z + nor.z * s, 0, g));
      }
    }
  };
  /** entibado: dos puntales, viga y tornapuntas */
  const marco = (x: number, z: number, deLado: boolean, w = 3.9, h = 2.9): void => {
    const ry = deLado ? Math.PI / 2 : 0, a = (q: number): [number, number] => (deLado ? [x, z + q] : [x + q, z]);
    for (const e of [-1, 1]) {
      const [px, pz] = a((e * w) / 2), [bx, bz] = a(e * (w / 2 - 0.4));
      if (!ya) madera.push(caja(0.34, h, 0.34, px, h / 2, pz, 0, ry), caja(0.16, 1.05, 0.16, bx, h - 0.45, bz, 0, ry, e * (deLado ? 0.8 : -0.8)));
      deco.sombra(px, pz, 0.45);
    }
    if (!ya) madera.push(caja(w + 0.8, 0.34, 0.4, x, h + 0.1, z, 0, ry, 0.014));
  };
  const cristal = (x: number, z: number, k: number, c: number, y = -0.05): void => {
    if (o.recoge) return;
    const rx = (r() - 0.5) * 0.3, ry = r() * 6, rz = (r() - 0.5) * 0.3;
    const g = esc.crystalGeometry(true, Math.round(x * 7 + z * 13));
    const m4 = new THREE.Matrix4().compose(V3(x, y, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(rx, ry, rz)), V3(k, k, k));
    meteCristal(c, g, m4);
  };

  levantaPlano(o, [1, 17], (m: Mazmorra): Ropa => {
    const libre = (c: number, f: number): boolean => (M[f]?.[c] ?? '#') !== '#', lado = esc.bioma.pared_mina, pared = mate(o, 'pared_mina', { vertexColors: true, flatShading: true, roughness: 0.88 }), piedra = mate(o, 'pared_mina', { flatShading: true, roughness: 0.88 });
    return {
      muros: () => {
        const macK = `${KP}_mac`, rel = { alto: 3.5, bajo: 1.15, semilla: 11, lado };
        if (o.recoge && !tieneGeoFija(macK)) { encolaMacizoSuave(o, macK, libre, LADO, CASILLA, rel); return; }
        if (o.recoge) { /* ya listo */ }
        else pon(o, memoGeoFija(macK, () => macizo(libre, LADO, CASILLA, rel)), pared);
        // lejos de las galerias todo es negro
        const buildNeg = (): THREE.BufferGeometry => {
          const n: number[] = [], lejos = (c: number, f: number): boolean => { for (let a = -2; a <= 2; a++) for (let b = -2; b <= 2; b++) if (libre(c + a, f + b)) return false; return true; };
          for (let f = -8; f < LADO + 8; f++) for (let c = -8; c < LADO + 8; c++) if (lejos(c, f)) { const x = centro(c), z = centro(f); for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) n.push(x + a, 2.2, z + b); }
          const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(n, 3)); g.computeVertexNormals();
          return g;
        };
        if (o.recoge) encolaGeoFija(o, `${KP}_negro`, buildNeg);
        else pon(o, memoGeoFija(`${KP}_negro`, buildNeg), new THREE.MeshBasicMaterial({ color: 0x05060a }), false);
        // bloques sueltos al pie de la pared
        const R: THREE.BufferGeometry[] = []; let k = 0;
        for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) if (!libre(c, f)) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!libre(c + a, f + b) || r() < 0.42) continue;
          const s = 0.42 + r() * 0.42, t = (r() - 0.5) * 1.3, x = centro(c) + a * 0.92 + (a ? 0 : t), z = centro(f) + b * 0.92 + (b ? 0 : t);
          const idx = ++k; if (!ya) encola(o, () => { R.push(roca(x, z, s, s * (b < 0 ? 0.9 : 1.5), idx, 11, 0.2)); });
          deco.sombra(x + a * 0.3, z + b * 0.3, s * 1.1);
        }
        if (o.recoge) encolaGeoFija(o, `${KP}_R`, () => junta(R));
        else pon(o, memoGeoFija(`${KP}_R`, () => junta(R)), piedra);
        for (const [x, z, q, c] of [[-14.6, -14.8, 1.1, CIAN], [-3.2, -14.8, 1.3, VIOLETA], [10.4, -15, 1, CIAN], [-15.2, -8.4, 0.7, CIAN], [-8.6, -6, 1.25, CIAN], [8.8, -5.2, 0.9, VIOLETA], [-12.8, -3.2, 0.7, VIOLETA], [-18.9, 0.4, 1.1, CIAN], [-10.8, 5.6, 1.2, VIOLETA], [8.4, 5.4, 0.8, CIAN], [-6.4, 9.4, 0.9, CIAN], [6.6, 8.8, 0.7, CIAN], [-3, 12.6, 0.75, VIOLETA], [-2.9, 17.4, 0.8, CIAN], [3, 14.6, 0.9, CIAN], [13, -6.8, 1, VIOLETA], [20.2, 9.4, 0.9, CIAN], [20.6, 15.6, 1.1, VIOLETA], [12.6, 17, 0.8, CIAN]]) cristal(x, z, q, c);
        for (const [x, z, c] of [[-8, -4.8, CIAN], [-3.2, -13.4, VIOLETA], [-14, -13.6, CIAN], [-10, 4.8, VIOLETA], [-17.6, 1, CIAN], [13.4, -5.4, VIOLETA], [16, 15.4, VIOLETA], [-1.6, 14, CIAN]]) m.faroles.push({ x, z, color: c, k: 0.36 });
        marco(0, 13, false); marco(-12, -6.6, false); marco(4, -6.4, false); marco(-18.3, -13, true, 3.2); marco(15.7, -13, true, 3.2);
        const recta = (p: THREE.Vector3[]): THREE.Curve<THREE.Vector3> => new THREE.LineCurve3(p[0], p[1]);
        via(recta([V3(-19.5, 0, -13), V3(16.8, 0, -13)])); via(recta([V3(9, 0, 1), V3(-14.2, 0, 1)])); via(new THREE.CatmullRomCurve3(RAMAL));
        if (o.recoge) {
          for (const [x, z, w, h, s] of [[-0.2, -0.75, 1.05, 2.3, 71], [0.1, 0.7, 1.0, 1.5, 72], [0.55, 0, 0.75, 1.7, 73], [0.85, 0.75, 0.4, 0.6, 74], [-0.55, 0.1, 0.95, 2.0, 81], [0.6, 0.05, 0.98, 1.9, 82], [0, 0.55, 0.8, 1.2, 83], [0, -0.7, 1.1, 1.7, 84]]) {
            o.recoge.push(() => { roca(x, z, w, h, s, 14, 0.08); });
          }
          return;
        }
        const brillo = new THREE.MeshBasicMaterial({ color: 0xffb060, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
        for (const s of [-0.46, 0.46]) pon(o, caja(36, 0.05, 0.16, -1.4, 0.21, -13 + s), brillo, false).receiveShadow = false;
        const nueva = (tipo: Via['tipo'], p: THREE.Vector3[]): void => {
          const curva = recta(p), carro = vagoneta(o, tipo === 'paso');
          carro.position.copy(p[0]); carro.visible = tipo === 'empuje';
          m.vias.push({ tipo, curva, largo: curva.getLength(), carro, brillo: tipo === 'paso' ? brillo : undefined, s: 0, v: 0, sentido: 1, reloj: 0, fase: 'espera', tocados: new Set() });
        };
        nueva('paso', NORTE); nueva('empuje', OESTE);
      },
      farol: (x, z) => { group.add(candil(o, x, z, x > 0 ? -1 : 1).g); deco.sombra(x, z, 0.45); return { x: x + (x > 0 ? -0.7 : 0.7), z: z + 0.5 }; },
      mueble: (c, f) => {
        const x = centro(c), z = centro(f);
        if (f === 12) { geoda(o, x, z, 1.55); deco.sombra(x, z, 1.7); m.faroles.push({ x: x - 0.6, z: z + 1.4, color: 0xd08aff, k: 0.6 }); return; }
        if (f > 16) { cristal(x, z, 1.15, VIOLETA); cristal(x - 0.7, z + 0.6, 0.6, 0xff9ae0); m.faroles.push({ x: x - 1, z: z + 0.6, color: 0xff9ae0, k: 0.5 }); return; }
        if (!ya) encola(o, () => { roto.push(roca(x, z + 0.1, 0.92, 1.25, c * 7, 13, 0.1), roca(x + 0.55, z + 0.62, 0.42, 0.5, c * 3, 9, 0.2)); });
        deco.sombra(x, z, 1);
        cristal(x - 0.5, z + 0.65, 0.42, c % 2 ? CIAN : VIOLETA);
      },
      pieza: (p: PiezaMaz, c, f) => {
        const rocas = (l: Array<[number, number, number, number, number]>): void => { const k = new THREE.Mesh(junta(l.map(([x, z, w, h, s]) => roca(x, z, w, h, s, 14, 0.08))), piedra); k.castShadow = k.receiveShadow = k.userData.own = true; p.g.add(k); };
        const hijo = (x: number, y: number, z: number, k: number, col: number): void => { const q = createCrystalSpire(0, 0, col, esc, k); q.position.set(x, y, z); q.rotation.set(0, x * 5, x * 0.4); p.g.add(q); };
        switch (p.tipo) {
          case 'l':
            { const q = candil(o, p.x, p.z, p.x > 14 ? -1 : 1); p.g = q.g; p.parte = q.luz; group.add(q.g); deco.sombra(p.x, p.z, 0.45); }
            m.faroles.push({ x: p.x, z: p.z, de: p });
            return true;
          case 'v':
            p.g.position.set(p.x, 0, p.z); // el carro vive en su via
            return true;
          case 'X':
            p.g.position.set(p.x, 0, p.z); group.add(p.g);
            rocas([[-0.2, -0.75, 1.05, 2.3, 71], [0.1, 0.7, 1.0, 1.5, 72], [0.55, 0, 0.75, 1.7, 73], [0.85, 0.75, 0.4, 0.6, 74]]);
            for (const [y, g] of [[0.75, 0.5], [1.25, -0.45]]) { const t = new THREE.Mesh(cajaUv(caja(0.14, 0.24, 2.5, 1.02, y, 0, g), 1.67), esc.mats.madera); t.castShadow = t.userData.own = true; p.g.add(t); }
            hijo(0.75, 0.9, 0.5, 0.42, CIAN); hijo(0.6, 1.5, -0.5, 0.5, CIAN); hijo(0.9, 0.1, -0.9, 0.4, VIOLETA);
            return true;
          case 'V': {
            p.g.position.set(p.x, 0, p.z); group.add(p.g);
            rocas([[-0.55, 0.1, 0.95, 2.0, 81], [0.6, 0.05, 0.98, 1.9, 82], [0, 0.55, 0.8, 1.2, 83], [0, -0.7, 1.1, 1.7, 84]]);
            p.brillo = new THREE.MeshBasicMaterial({ color: 0xd9a0ff, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending });
            // vetas quebradas sobre la roca: se encienden segun se apagan los faroles
            const v = azar(23), Q: THREE.BufferGeometry[] = [];
            for (let i = 0; i < 9; i++) {
              let x = -0.95 + i * 0.24, y = 0.25 + v() * 0.5; const paso = 0.24 + v() * 0.1;
              for (let k = 0; k < 6; k++) { const nx = x + (v() - 0.5) * 0.34, ny = y + paso, L = Math.hypot(nx - x, ny - y), q = new THREE.PlaneGeometry(0.075 - k * 0.009, L * 1.1); q.rotateZ(-Math.atan2(nx - x, ny - y)); q.translate((x + nx) / 2, (y + ny) / 2, 0); q.rotateX(-0.42); q.translate(0, 0, 1.16); Q.push(q); x = nx; y = ny; }
            }
            const luz = new THREE.Mesh(junta(Q), p.brillo); luz.userData.own = true; p.g.add(luz);
            return true;
          }
          case 'x': break;
        }
        void c; void f;
        return false;
      },
      cierra: () => {
        // sin el macizo, muros() volvio antes de poner vias y entibado: cerrar ahora guardaria las piezas a medias
        if (o.recoge && !tieneGeoFija(`${KP}_mac`)) return;
        // lo que dejo la cuadrilla: picos, una carretilla volcada y montones de esquirlas
        const pico = (x: number, z: number, a: number, cae: number): void => {
          const M = new THREE.Matrix4().compose(V3(x, 0.02, z), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, a, cae, 'YXZ')), V3(1, 1, 1));
          madera.push(caja(0.07, 1.15, 0.07, 0, 0.57, 0).applyMatrix4(M)); for (const s of [-1, 1]) hierro.push(caja(0.42, 0.09, 0.08, s * 0.2, 1.07, 0, 0, 0, s * -0.3).applyMatrix4(M));
        };
        if (!ya) encola(o, () => {
          pico(-15.2, -11.9, 0.3, 0.42); pico(-14.6, -11.8, 0.5, 0.55); pico(6.3, -2.2, -0.4, -0.5); pico(-5.3, 5.9, 0.2, 0.45); pico(15.2, 6.2, 0.6, 0.5);
          { const M = new THREE.Matrix4().compose(V3(9.2, 0.42, 5.1), new THREE.Quaternion().setFromEuler(new THREE.Euler(1.15, 0.5, 0.1)), V3(1, 1, 1)), rueda = new THREE.TorusGeometry(0.24, 0.05, 6, 14); rueda.rotateY(Math.PI / 2); rueda.translate(0, -0.12, 0.86);
            for (const q of [caja(0.8, 0.07, 1.05, 0, 0, 0), caja(0.07, 0.4, 1.05, 0.42, 0.18, 0, 0, 0, -0.25), caja(0.07, 0.4, 1.05, -0.42, 0.18, 0, 0, 0, 0.25), caja(0.84, 0.4, 0.07, 0, 0.18, 0.54, 0.25), caja(0.06, 0.06, 2.1, 0.3, -0.06, -0.4), caja(0.06, 0.06, 2.1, -0.3, -0.06, -0.4)]) madera.push(q.applyMatrix4(M));
            hierro.push(rueda.applyMatrix4(M)); }
        });
        deco.sombra(9.2, 5.1, 0.9); o.colliders.push({ x: 9.2, z: 5.1, r: 0.55 });
        for (const [x, z] of [[8.1, 5.6], [-13.6, -11.7], [6.9, -1.7]] as const) { for (let i = 0; i < 4; i++) cristal(x + (r() - 0.5) * 0.7, z + (r() - 0.5) * 0.4, 0.16 + r() * 0.12, i % 3 ? CIAN : VIOLETA, 0); if (!ya) encola(o, () => { roto.push(roca(x, z - 0.1, 0.4, 0.22, Math.round(x * 9 + z), 9, 0.3)); }); }
        if (o.recoge) {
          encolaGeoFija(o, `${KP}_madera`, () => cajaUv(junta(madera), 1.67));
          encolaGeoFija(o, `${KP}_hierro`, () => junta(hierro));
          encolaGeoFija(o, `${KP}_roto`, () => junta(roto));
          encolaGeoFija(o, `${KP}_roto_cap`, () => capa(memoGeoFija(`${KP}_roto`, () => junta(roto)), 0.02, 0.9, lado));
          return;
        }
        pon(o, memoGeoFija(`${KP}_madera`, () => cajaUv(junta(madera), 1.67)), esc.mats.madera);
        pon(o, memoGeoFija(`${KP}_hierro`, () => junta(hierro)), new THREE.MeshStandardMaterial({ color: 0x7a6a64, roughness: 0.45, metalness: 0.5 }));
        const G = memoGeoFija(`${KP}_roto`, () => junta(roto)); pon(o, G, piedra); pon(o, memoGeoFija(`${KP}_roto_cap`, () => capa(G, 0.02, 0.9, lado)), piedra, false);
        for (const [col, lista] of cristalesPorColor) {
          const gk = `${KP}_cris_${col}`;
          const cg = memoGeoFija(gk, () => {
            const merged = junta(lista);
            return merged;
          });
          for (const g of lista) if (!g.userData?.shared) g.dispose();
          pon(o, cg, esc.crystalMaterial(col), true);
        }
      },
    };
  });

  if (o.recoge) return;
  // avisos de la cuadrilla
  for (const [x, z] of [[2.6, -5.2], [8.8, -1.2]] as const) { // letreros minas_* (contenido/)
    deco.bloque('madera', 0.12, 1.3, 0.12, x, 0.65, z);
    deco.bloque('madera', 0.95, 0.62, 0.08, x, 1.15, z + 0.08, 0.05);
    deco.sombra(x, z, 0.4);
    o.colliders.push({ x, z, r: 0.2 });
  }

  // polvo de cuarzo en el aire
  const N = 150, points = motas(o, N, 0x9fe6ff, 0.09, 0.75, r), P = points.geometry.attributes.position, baseY = new Float32Array(N), phases = new Float32Array(N), speeds = new Float32Array(N);
  for (let i = 0; i < N; i++) { P.setX(i, (r() - 0.5) * 40); P.setZ(i, (r() - 0.5) * 40); baseY[i] = 0.5 + r() * 2.4; phases[i] = r() * 6.28; speeds[i] = 0.3 + r() * 0.6; }
  o.quartzDust = { points, baseY, phases, speeds };
}
