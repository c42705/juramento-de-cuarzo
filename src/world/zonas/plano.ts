import * as THREE from 'three';
import { CASILLA, LADO, PLANOS, type Plano, type Tema } from '../../data/mazmorras';
import { nocheEspecial, subjefeDeZona } from '../../data/subjefes';
import type { ZoneId } from '../../types';
import type { Deco } from '../scenery';
import { ALTO, ALTO2, visteInterior } from './interiores';
import { createCrystalSpire, createLanternPillar, type Obra } from './comun';

/** Levanta una mazmorra a partir de su plano de letras (src/data/mazmorras.ts). Las reglas viven en src/juego/mazmorra.ts */
export type TipoPieza = 'o' | 'q' | 'h' | 'l' | 'V' | 'v' | 'X' | 'x' | 'b' | 'D' | 'S' | 'W' | 'A' | 'B' | 'k' | 'c' | 'i' | 't' | '^' | 'f' | 'e';
export interface PiezaMaz {
  id: string;
  tipo: TipoPieza;
  celdas: Array<[number, number]>;
  x: number;
  z: number;
  g: THREE.Group;
  /** rota, abierta, recogida o encendida */
  hecha: boolean;
  /** 0 cerrada o alzada, 1 abierta o hundida: hacia donde va lo decide hecha */
  anim: number;
  golpes: number;
  espera: number;
  parte?: THREE.Object3D;
  brillo?: THREE.MeshBasicMaterial;
  premio?: number;
  /** anillos de un tocon */
  anos?: number;
  /** lo que desaparece al fundirse */
  hielo?: THREE.Object3D;
}
/** Copos o polvo que caen alrededor de Sela */
export interface Caida { points: THREE.Points; vel: Float32Array; alto: number }
export interface Mazmorra {
  zona: ZoneId;
  plano: Plano;
  /** por casilla: 0 libre, 1 tapa el paso y la vista, 2 estorba pero deja ver */
  solido: Uint8Array;
  piezas: PiezaMaz[];
  guardas: Set<string>;
  faroles: Array<{ x: number; z: number; color?: number; /** fuerza: los cristales alumbran menos que un farol */ k?: number; /** se apaga cuando esta pieza este hecha */ de?: PiezaMaz; /** solo alumbra con esta pieza hecha */ con?: PiezaMaz }>;
  vias: Via[];
  viento?: { reloj: number; fase: 'calma' | 'aviso' | 'sopla'; dir: 1 | -1; f: number };
  caida?: Caida;
  telas: THREE.Mesh[];
  /** raices que salen de la tierra rota */
  brotes: Array<{ g: THREE.Group; aro: THREE.Mesh; t: number }>;
  /** textura del agua, para que corra */
  agua?: THREE.Texture;
  color: number;
  luz: number;
  entrada: [number, number];
  /** piezas propias del Altar Helado: bloque de hielo, trozos, haz y espada */
  altar?: { hielo: THREE.Mesh; trozos: THREE.Group; haz: THREE.Group; espada: THREE.Group; reja: THREE.Group; yEspada: number };
}
/** Recorrido de una vagoneta. paso: va y viene sola; empuje: espera a que Sela la lance contra el tapon */
export interface Via {
  tipo: 'paso' | 'empuje';
  curva: THREE.CurvePath<THREE.Vector3> | THREE.Curve<THREE.Vector3>;
  largo: number;
  carro: THREE.Group;
  brillo?: THREE.MeshBasicMaterial;
  s: number;
  v: number;
  sentido: 1 | -1;
  reloj: number;
  fase: 'espera' | 'aviso' | 'rueda' | 'fin';
  tocados: Set<string>;
}
/** Como se viste un bioma: sustituye a los muros de silleria y a los muebles de interior */
export interface Ropa {
  muros(): void;
  /** lo monta y dice donde y cuanto alumbra, si no es justo encima */
  farol(x: number, z: number): { x?: number; z?: number; k?: number } | void;
  mueble(c: number, r: number): void;
  /** monta una pieza a su manera; false deja la de siempre */
  pieza(p: PiezaMaz, c: number, r: number): boolean;
  cierra?(): void;
}
export const centro = (i: number): number => (i - LADO / 2 + 0.5) * CASILLA;
export const casilla = (v: number): number => Math.max(0, Math.min(LADO - 1, Math.floor(v / CASILLA + LADO / 2)));
export const COLOR_BARRERA = { A: 0xff5a78, B: 0x58d0ff };
export const APAGADO = 0x59626e;
const TEMA: Record<Tema, { color: number; techo: number; luz: number }> = {
  brasa: { color: 0xff7a30, techo: 0x17100d, luz: 17 },
  escarcha: { color: 0x6ce8ff, techo: 0x0d141d, luz: 16 },
  cuarzo: { color: 0xc87aff, techo: 0x130f1b, luz: 17 },
  mina: { color: 0xffa648, techo: 0x07080d, luz: 24 },
  cumbre: { color: 0xff9a40, techo: 0x9fb4d4, luz: 11 },
  bosque: { color: 0xffa24a, techo: 0x3a3436, luz: 15 },
  sal: { color: 0xffb070, techo: 0xb8a4a4, luz: 12 },
};
const techos = new Map<Tema, THREE.Material>();
const brillos = new Map<string, THREE.MeshBasicMaterial>();
let oro: THREE.Material | undefined;
const negroHueco = new THREE.MeshBasicMaterial({ color: 0x0a0c12 });
negroHueco.userData.shared = true;

function llave(): THREE.Group {
  if (!oro) {
    oro = new THREE.MeshStandardMaterial({ color: 0xffd46a, emissive: 0xd08a20, emissiveIntensity: 0.7, roughness: 0.3, metalness: 0.4 });
    oro.userData.shared = true;
  }
  const g = new THREE.Group(), pon = (q: THREE.BufferGeometry, x: number, y: number): void => { const m = new THREE.Mesh(q, oro); m.position.set(x, y, 0); m.castShadow = m.userData.own = true; g.add(m); };
  pon(new THREE.TorusGeometry(0.2, 0.065, 8, 6), 0, 0.42);
  pon(new THREE.BoxGeometry(0.1, 0.62, 0.1), 0, -0.05);
  pon(new THREE.BoxGeometry(0.24, 0.09, 0.09), 0.13, -0.3);
  pon(new THREE.BoxGeometry(0.18, 0.09, 0.09), 0.11, -0.13);
  return g;
}

/** El cofre de siempre: caja fija y tapa que gira por detras (abierta: rotation.x = -1.9) */
export function armaCofre(deco: Deco, x: number, z: number): { g: THREE.Group; tapa: THREE.Group } {
  const g = deco.pieza(x, z, (d) => {
    d.bloque('madera', 1.15, 0.5, 0.72, 0, 0.25, 0);
    for (const a of [-0.45, 0.45]) d.bloque('hierro', 0.1, 0.54, 0.78, a, 0.27, 0);
  });
  const tapa = new THREE.Group();
  tapa.add(deco.pieza(0, 0, (d) => {
    d.bloque('madera', 1.18, 0.26, 0.76, 0, 0.13, 0.38);
    for (const a of [-0.45, 0.45]) d.bloque('hierro', 0.12, 0.3, 0.82, a, 0.14, 0.38);
    d.bloque('luz', 0.18, 0.2, 0.08, 0, 0.02, 0.8);
  }));
  tapa.position.set(0, 0.5, -0.38);
  g.add(tapa);
  return { g, tapa };
}

/** Reutiliza la geometría del muro agrietado de las mazmorras (caso 'x'). */
export function armaMuroAgrietado(
  deco: Deco,
  scenery: import('../scenery').Scenery,
  color: number,
  cx: number,
  cz: number,
  c = 0,
  r = 0,
  alCrearBloque?: (m: THREE.Object3D) => void
): THREE.Group {
  const g = deco.pieza(cx, cz, (d) => {
    const v = ((c * 5 + r * 3) % 4) * 0.04;
    d.bloque('muro', 1.0, 0.72, 1.7, -0.47, 0.36, 0, 0.03, 0.04);
    d.bloque('muro', 0.86, 0.6 + v, 1.62, 0.5, 0.3, 0.03, -0.04, -0.05);
    d.bloque('muro', 0.72, 0.55, 1.5, -0.55, 1.0, -0.04, -0.07, -0.06);
    d.bloque('muro', 1.05, 0.5, 1.45, 0.38, 0.92 + v, 0.02, 0.08, 0.05);
    d.bloque('muro', 0.8, 0.34, 1.1, -0.1, 1.38, -0.1, 0.12, 0.2);
  });
  if (alCrearBloque) for (const ch of g.children) alCrearBloque(ch);
  const s1 = createCrystalSpire(0, 0, color, scenery, 0.34, true);
  s1.position.set(0.02, 0.35, 0.86);
  g.add(s1);
  const s2 = createCrystalSpire(0, 0, color, scenery, 0.26, true);
  s2.position.set(-0.2, 0.9, 0.7);
  g.add(s2);
  if (alCrearBloque) { alCrearBloque(s1); alCrearBloque(s2); }
  return g;
}

export function levantaPlano(o: Obra, entrada: [number, number], viste?: (m: Mazmorra) => Ropa): void {
  const plano = PLANOS[o.zoneId]!, M = plano.mapa, { deco, group, textures: { scenery } } = o, T = TEMA[plano.tema];
  const en = (c: number, r: number): string => M[r]?.[c] ?? '#', muro = (c: number, r: number): boolean => en(c, r) === '#';
  const m: Mazmorra = { zona: o.zoneId, plano, solido: new Uint8Array(LADO * LADO), piezas: [], guardas: new Set(), faroles: [], vias: [], telas: [], brotes: [], viento: plano.viento ? { reloj: 0, fase: 'calma', dir: 1, f: 0 } : undefined, color: T.color, luz: T.luz, entrada };
  o.mazmorra = m;
  const ropa = viste?.(m);
  if (o.recoge && ropa) {
    ropa.muros();
    for (let r = 0; r < LADO; r++) for (let c = 0; c < LADO; c++) {
      const q = en(c, r);
      if (q === 'p') ropa.farol(centro(c), centro(r));
      else if (q === 's') ropa.mueble(c, r);
    }
    ropa.cierra?.();
    return;
  }

  // el muro del fondo de cada sala sube al doble: detras solo hay mas muro, asi que no tapa nada
  const fondo = (c: number, r: number): boolean => muro(c, r) && !muro(c, r + 1) && r + 1 < LADO && muro(c, r - 1), alta = (c: number, r: number): boolean => fondo(c, r) || (muro(c, r) && muro(c, r - 1) && c >= 0 && c < LADO && (fondo(c - 1, r) || fondo(c + 1, r))), lleno = (c: number, r: number): boolean => fondo(c, r) || (alta(c, r) && fondo(c - 1, r) && fondo(c + 1, r));
  // muros: solo se levantan las casillas que dan a algun pasillo; el resto es techo oscuro
  const techo: number[] = [], tonos: number[] = [], negro = new THREE.Color(T.techo), claro = new THREE.Color(T.techo).multiplyScalar(5);
  // el techo se aclara junto a los pasillos, para que se lea como la coronacion del muro
  const tono = (x: number, z: number): THREE.Color => { const c = Math.round(x / 2 + LADO / 2), r = Math.round(z / 2 + LADO / 2); return c > 0 && c < LADO && r > 0 && r < LADO && [0, 1].some((a) => [0, 1].some((b) => !muro(c - a, r - b))) ? claro : negro; };
  const losa = (x0: number, z0: number, x1: number, z1: number, y = ALTO): void => { for (const [x, z] of [[x0, z0], [x0, z1], [x1, z1], [x0, z0], [x1, z1], [x1, z0]]) { techo.push(x, y, z); tonos.push(...tono(x, z).toArray()); } };
  for (let r = 0; r < LADO; r++) {
    let ini = -1;
    for (let c = 0; c <= LADO; c++) {
      const w = c < LADO && muro(c, r), borde = w && [-1, 0, 1].some((a) => [-1, 0, 1].some((b) => r + b >= 0 && r + b < LADO && c + a >= 0 && c + a < LADO && !muro(c + a, r + b)));
      if (w) {
        m.solido[r * LADO + c] = 1;
        if (ropa) continue;
        losa(centro(c) - 1.01, centro(r) - 1.01, centro(c) + 1.01, centro(r) + 1.01);
        if (alta(c, r)) {
          // entero, o solo el grueso de la pared si es la esquina de la sala
          const x0 = lleno(c, r) || !fondo(c + 1, r) ? -1 : 0.3, x1 = lleno(c, r) || !fondo(c - 1, r) ? 1 : -0.3;
          losa(centro(c) + x0, centro(r) - 1, centro(c) + x1, centro(r) + 1, ALTO2);
          deco.bloque('muro', x1 - x0, ALTO2 - ALTO + 0.05, 2, centro(c) + (x0 + x1) / 2, (ALTO2 + ALTO) / 2 - 0.05, centro(r));
        }
      }
      if (borde && ini < 0) ini = c;
      if (!borde && ini >= 0) {
        const n = c - ini;
        deco.bloque('muro', n * 2, ALTO - 0.1, 2, centro(ini) + n - 1, ALTO / 2 - 0.05, centro(r)); // algo mas bajo que el techo: a la misma altura parpadean
        ini = -1;
      }
      if (!w) continue;
      // remate de sillares en los cantos que asoman al pasillo
      for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
        if (c + a < 0 || c + a >= LADO || r + b < 0 || r + b >= LADO || muro(c + a, r + b)) continue;
        for (const s of [-0.5, 0.5]) {
          const v = ((c * 7 + r * 13 + (s > 0 ? 5 : 0)) % 7) / 7, x = centro(c) + a * 0.78 + (a ? 0 : s), z = centro(r) + b * 0.78 + (b ? 0 : s);
          deco.bloque('muro', a ? 0.56 : 0.95, 0.2 + v * 0.12, a ? 0.95 : 0.56, x, (lleno(c, r) ? ALTO2 : ALTO) + 0.09 + v * 0.04, z, 0, (v - 0.5) * 0.07);
          deco.sombra(centro(c) + a * 1.05 + (a ? 0 : s), centro(r) + b * 1.05 + (b ? 0 : s), 0.55);
        }
      }
    }
  }
  const L = LADO, F = 16;
  if (ropa) ropa.muros(); else {
  losa(-L - F, -L - F, L + F, 1 - L, ALTO - 0.03); losa(-L - F, L - 1, L + F, L + F, ALTO - 0.03); losa(-L - F, -L, 1 - L, L, ALTO - 0.03); losa(L - 1, -L, L + F, L, ALTO - 0.03);
  let mt = techos.get(plano.tema);
  if (!mt) {
    mt = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 1 });
    mt.userData.shared = true;
    techos.set(plano.tema, mt);
  }
  const gt = new THREE.BufferGeometry();
  gt.setAttribute('position', new THREE.Float32BufferAttribute(techo, 3));
  gt.setAttribute('color', new THREE.Float32BufferAttribute(tonos, 3));
  gt.computeVertexNormals();
  const tapa = new THREE.Mesh(gt, mt);
  tapa.userData.own = tapa.receiveShadow = true;
  group.add(tapa);
  }
  const interior = ropa ? null : visteInterior(o, plano, muro, fondo, lleno, T.color);

  // casillas con contenido
  const visto = new Set<number>(), cuenta: Record<string, number> = {};
  let cofre = 0;
  for (let r = 0; r < LADO; r++) for (let c = 0; c < LADO; c++) {
    const q = en(c, r), x = centro(c), z = centro(r);
    if (q === '#' || q === '.' || q === '=' || q === '~' || q === '%' || visto.has(r * LADO + c)) continue;
    if (q === 'p') {
      const f = ropa?.farol(x, z);
      if (!ropa) group.add(createLanternPillar(x, z, deco, T.color, !interior!.pilar(x, z)));
      m.solido[r * LADO + c] = 2;
      m.faroles.push({ x, z, ...f });
      continue;
    }
    if (q === 's') {
      (ropa ?? interior!).mueble(c, r);
      m.solido[r * LADO + c] = 2;
      continue;
    }
    const en1 = plano.enemigos[q];
    if (en1) {
      const id = `${o.zoneId}_${q}_${(cuenta[q] = (cuenta[q] ?? 0) + 1)}`;
      const sub = subjefeDeZona(o.zoneId);
      if (!sub || !o.progress.subjefesVencidos?.[sub.fragmento] || nocheEspecial(o.progress, sub)) {
        o.enemySpawns.push({ id, kind: en1.kind, x, z });
        if (en1.guarda) m.guardas.add(id);
      }
      continue;
    }
    // puertas, rejas y barreras: las casillas contiguas iguales forman una sola
    const celdas: Array<[number, number]> = [[c, r]];
    visto.add(r * LADO + c);
    if ('DSWABVX'.includes(q)) for (let i = 0; i < celdas.length; i++) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
      const [e, f] = [celdas[i][0] + a, celdas[i][1] + b];
      if (en(e, f) === q && !visto.has(f * LADO + e)) { visto.add(f * LADO + e); celdas.push([e, f]); }
    }
    const xs = celdas.map((k) => centro(k[0])), zs = celdas.map((k) => centro(k[1])), cx = (Math.min(...xs) + Math.max(...xs)) / 2, cz = (Math.min(...zs) + Math.max(...zs)) / 2;
    const p: PiezaMaz = { id: `${q}${c}_${r}`, tipo: q as TipoPieza, celdas, x: cx, z: cz, g: new THREE.Group(), hecha: false, anim: 0, golpes: 0, espera: 0 };
    const cristal = (color: number, k: number, y: number, dx = 0, dz = 0, racimo = false): THREE.Mesh => { const s = createCrystalSpire(0, 0, color, scenery, k, racimo); s.position.set(dx, y, dz); p.g.add(s); return s; };
    const arma = (f: (d: Deco) => void): void => { p.g = deco.pieza(cx, cz, f); };
    // el paso va de lado a lado (este-oeste) si hay muro al norte y al sur de la puerta
    const lateral = muro(c, r - 1), ancho = (lateral ? Math.max(...zs) - Math.min(...zs) : Math.max(...xs) - Math.min(...xs)) + 2, liso = (d: Deco, mat: 'puerta' | 'hierro' | 'muro' | 'madera', l: number, h: number, e: number, a: number, y: number, k = 0): void => (lateral ? d.bloque(mat, e, h, l, k, y, a) : d.bloque(mat, l, h, e, a, y, k));
    if (q !== 'h' && ropa?.pieza(p, c, r)) { m.piezas.push(p); continue; }
    switch (q) {
      case 'x':
        p.g = armaMuroAgrietado(deco, scenery, T.color, cx, cz, c, r);
        break;
      case 'b':
        arma((d) => ((c + r) % 2 ? d.barrel(0, 0, 1.25) : d.crate(0, 0, (c % 3) * 0.3 - 0.3, 0, 0.95)));
        break;
      case 'D':
        arma((d) => {
          liso(d, 'puerta', ancho, 1.9, 0.34, 0, 0.95);
          for (const y of [0.45, 1.45]) liso(d, 'hierro', ancho, 0.16, 0.42, 0, y);
          for (const a of [-1, 1]) liso(d, 'muro', 0.4, 2.1, 0.7, a * (ancho / 2 - 0.2), 1.05);
        });
        cristal(0xffc84a, 0.3, 2.3);
        break;
      case 'S':
      case 'W':
        arma((d) => {
          for (let a = -ancho / 2 + 0.25; a < ancho / 2; a += 0.42) liso(d, 'hierro', 0.1, 1.95, 0.1, a, 0.97);
          for (const y of [0.3, 1.1, 1.8]) liso(d, 'hierro', ancho, 0.1, 0.16, 0, y);
          for (const a of [-1, 1]) liso(d, 'muro', 0.4, 2.1, 0.7, a * (ancho / 2 - 0.2), 1.05);
        });
        cristal(q === 'S' ? APAGADO : 0xff3a48, 0.32, 2.3);
        break;
      case 'A':
      case 'B': {
        // la base queda en el suelo; lo que sube y baja son los cristales
        let lb = brillos.get(q);
        if (!lb) {
          lb = new THREE.MeshBasicMaterial({ color: COLOR_BARRERA[q], transparent: true, opacity: 0.3, depthWrite: false, blending: THREE.AdditiveBlending });
          lb.userData.shared = true;
          brillos.set(q, lb);
        }
        for (const [a, b] of celdas) {
          for (const s of [-0.9, 0.9]) { deco.bloque('hierro', 1.9, 0.07, 0.1, centro(a), 0.035, centro(b) + s); deco.bloque('hierro', 0.1, 0.07, 1.9, centro(a) + s, 0.035, centro(b)); }
          const luz = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), lb);
          luz.rotation.x = -Math.PI / 2;
          luz.position.set(centro(a), 0.045, centro(b));
          luz.userData.own = true;
          group.add(luz);
        }
        arma(() => undefined);
        for (const [a, b] of celdas) for (const [dx, dz, k] of [[-0.5, 0.2, 0.62], [0.45, 0.35, 0.56], [0.05, -0.45, 0.68]]) cristal(COLOR_BARRERA[q], k, 0, centro(a) - cx + dx, centro(b) - cz + dz, true);
        break;
      }
      case 'k':
        arma(() => undefined);
        p.parte = llave();
        p.parte.position.y = 1;
        p.g.add(p.parte);
        break;
      case 'h':
      case 'c': {
        p.premio = cofre++;
        const armado = armaCofre(deco, cx, cz);
        p.g = armado.g;
        p.parte = armado.tapa;
        if (q === 'h') ropa?.pieza(p, c, r);
        break;
      }
      case 'i':
      case 't':
        arma((d) => { d.bloque('muro', 0.95, 0.22, 0.95, 0, 0.11, 0); d.bloque('muro', 0.62, 0.45, 0.62, 0, 0.44, 0, 0, 0.1); });
        p.parte = cristal(q === 'i' ? APAGADO : COLOR_BARRERA.A, 0.6, 1.45);
        break;
      case '^': {
        { const hueco = new THREE.Mesh(new THREE.PlaneGeometry(1.86, 1.86), negroHueco); hueco.rotation.x = -Math.PI / 2; hueco.position.set(cx, 0.018, cz); hueco.userData.own = true; group.add(hueco); }
        arma((d) => { for (let i = -2; i <= 2; i++) d.bloque('hierro', 1.7, 0.06, 0.12, 0, 0.05, i * 0.36); for (const a of [-0.85, 0.85]) d.bloque('hierro', 0.12, 0.08, 1.8, a, 0.05, 0); });
        p.brillo = new THREE.MeshBasicMaterial({ color: T.color, transparent: true, opacity: 0.1, depthWrite: false, blending: THREE.AdditiveBlending });
        const luz = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 1.7), p.brillo);
        luz.rotation.x = -Math.PI / 2;
        luz.position.y = 0.045;
        luz.userData.own = true;
        p.g.add(luz);
        break;
      }
      default:
        throw new Error(`letra desconocida en el plano: ${q}`);
    }
    if (q === 'B') { p.hecha = true; p.anim = 1; }
    m.piezas.push(p);
  }
  (ropa ?? interior!).cierra?.();
  const cerca = [...m.faroles].sort((a, b) => Math.hypot(a.x - entrada[0], a.z - entrada[1]) - Math.hypot(b.x - entrada[0], b.z - entrada[1]));
  for (const f of cerca.slice(0, 3)) o.lanternPositions.push({ x: f.x, y: 2.6, z: f.z, color: f.color ?? T.color, intensity: T.luz * (f.k ?? 1) });
}
