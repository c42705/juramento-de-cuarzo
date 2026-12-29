import * as THREE from 'three';
import { t as _t } from '../../i18n/index';
import { rutaAsset } from '../../systems/rutas';
import { CASILLA, LADO, PLANOS } from '../../data/mazmorras';
import { createPortalBeacon, type Obra } from './comun';
import { alturas, azar, caja, cajaUv, cubierta, junta, macizo, mate, memoGeoFija, motas, pon, roca, suaves, tieneGeoFija } from './piezas';
import { centro, levantaPlano, type Mazmorra, type Ropa } from './plano';

/** Altar Helado: sala alta de columnas con nieve, braseros de hierro y el altar del norte. Reglas en src/juego/altarHelado.ts */
const FUEGO = 0xff9a40;
const GIRO_COLMILLO = Math.PI / 4;
let fuegoMats: THREE.MeshBasicMaterial[] | null = null;
let texColmilloCache: THREE.Texture | null = null;
const matsFuego = (): THREE.MeshBasicMaterial[] =>
  (fuegoMats ??= [0xff7a22, 0xffb648, 0xffe9a0].map((k) => {
    const m = new THREE.MeshBasicMaterial({ color: k });
    m.userData.shared = true;
    return m;
  }));

export function altarHelado(o: Obra): void {
  const { group, deco, esc, progress } = o;
  const M = PLANOS.altar_helado!.mapa;
  const libre = (c: number, f: number): boolean => (M[f]?.[c] ?? '#') !== '#';
  const r = azar(67);
  o.fogColor = 0x0e1824;
  o.fogDensity = 0.017;
  o.ambientSky = 0x628eb8;
  o.ambientGround = 0x182534;
  o.ambientIntensity = 1.35;
  o.sunColor = 0xa8e8ff;
  o.sunIntensity = 1.75;

  deco.ground({
    base: 'nieve16', mid: 'losa', path: 'losa', scale: [0.2, 0.2, 0.2], rough: 0.78, tint: 0xdfe8f0,
    paint: (m) => {
      // sala de losas; la nieve se cuela solo al pie de los muros
      m.rect(-10.2, -17.2, 10.2, 18.6, 1.5);
      for (const [x, z] of [[-3, 15], [-9, 7], [9, 1], [-9, -5], [9, -11]]) m.disc(x, z, 2.1, 1.0);
      // sombra al pie de los muros nevados
      for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) if (M[f][c] === '#') for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) if (libre(c + a, f + b)) m.shade(centro(c) + a * 1.15, centro(f) + b * 1.15, 1.2, 0.55);
    },
  });

  const KP = `ah_${esc.piel?.id ?? ''}`;
  const ya = tieneGeoFija(`${KP}_mac`) && tieneGeoFija(`${KP}_nieve`) && tieneGeoFija(`${KP}_arcos`) && tieneGeoFija(`${KP}_carambanos`);
  const nieveGeos: THREE.BufferGeometry[] = [];
  const arcos: THREE.BufferGeometry[] = [];
  const carambanos: THREE.BufferGeometry[] = [];
  const columnas: Array<[number, number]> = [];
  const nieveMat = mate(o, 'nieve16', { roughness: 0.82, color: 0xe6eefc });
  const hieloMat = mate(o, 'hielo', { color: 0xc8ecff, emissive: 0x2c6ea0, emissiveIntensity: 0.4, roughness: 0.12, transparent: true, opacity: 0.72 });
  const carambanoMat = mate(o, 'hielo', { color: 0xc8ecff, emissive: 0x4a9ac8, emissiveIntensity: 0.35, roughness: 0.15 });
  const piedraMat = mate(o, 'muro', { color: 0xb8c4dc, roughness: 0.9 });
  const troncoMat = mate(o, 'madera', { color: 0x8a7468, roughness: 0.95 });

  levantaPlano(o, [0, 17], (m: Mazmorra): Ropa => {
    const lado = esc.bioma.pared_monte;
    const monte = cubierta(o, 'pared_monte', 'nieve16', { vertexColors: true, color: 0xb4bed6 }, 0.7, 0xe2ebff);
    return {
      muros: () => {
        const g = memoGeoFija(`${KP}_mac`, () => suaves(macizo(libre, LADO, CASILLA, { alto: 3.05, bajo: 0.72, rugoso: 0.8, semilla: 41, lado, sube: 0.24, apaga: 0.12, sur: 0.86 })));
        pon(o, g, monte);
        if (ya) return;
        // nieve apilada al pie de la pared
        const alto = alturas(g);
        let k = 60;
        for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) if (!libre(c, f)) for (const [a, b] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) {
          if (!libre(c + a, f + b) || r() < 0.62) continue;
          const s = 0.3 + r() * 0.4, t = (r() - 0.5) * 1.2, x = centro(c) + a * 0.95 + (a ? 0 : t), z = centro(f) + b * 0.95 + (b ? 0 : t);
          nieveGeos.push(roca(x, z, s * (0.8 + r() * 0.5), 0.14 + r() * 0.12, ++k, 9, 0.25));
        }
        // remates de nieve sobre el muro
        for (let f = 0; f < LADO; f++) for (let c = 0; c < LADO; c++) if (M[f][c] === '#' && r() < 0.28) {
          const x = centro(c) + (r() - 0.5) * 1.1, z = centro(f) + (r() - 0.5) * 0.8, y = alto(x, z);
          if (y > 0.5) nieveGeos.push(roca(x, z, 0.45 + r() * 0.5, 0.18 + r() * 0.1, ++k, 8, 0.3).translate(0, y - 0.15, 0));
        }
      },
      farol: () => undefined,
      mueble: (c, f) => {
        const x = centro(c), z = centro(f);
        // columna redonda de piedra con base y capitel nevados
        deco.bloque('cantera', 0.94, 0.24, 0.94, x, 0.12, z);
        deco.cilindro('cantera', 0.58, 0.46, 0.22, x, 0.24, z, 12);
        deco.cilindro('cantera', 0.36, 0.31, 2.36, x, 0.46, z, 12);
        deco.cilindro('cantera', 0.31, 0.54, 0.28, x, 2.82, z, 12);
        deco.bloque('cantera', 1.0, 0.16, 1.0, x, 3.04, z);
        deco.sombra(x, z, 0.78);
        if (!ya) {
          nieveGeos.push(roca(x, z + 0.06, 0.76, 0.16, 700 + c * 11 + f * 3, 10, 0.3));
          nieveGeos.push(roca(x, z, 0.66, 0.14, 720 + c * 13 + f * 5, 9, 0.2).translate(0, 3.1, 0));
        }
        columnas.push([x, z]);
      },
      pieza: (p, c, f) => {
        const mete = (q: THREE.BufferGeometry, mat: THREE.Material, sombra = true): THREE.Mesh => {
          const k = new THREE.Mesh(q, mat);
          k.castShadow = sombra;
          k.receiveShadow = k.userData.own = true;
          p.g.add(k);
          return k;
        };
        if (p.tipo !== 'i') return false;
        const esEntrada = c === 9 && f === 18;
        group.add(p.g);
        p.g.position.set(p.x, 0, p.z);
        deco.sombra(p.x, p.z, 0.78);
        const hierroGeo = memoGeoFija('ah_brasero_hierro', () => {
          const hierro: THREE.BufferGeometry[] = [];
          for (let i = 0; i < 3; i++) {
            const a = (i / 3) * Math.PI * 2 + 0.5, px = Math.cos(a) * 0.42, pz = Math.sin(a) * 0.42;
            hierro.push(caja(0.14, 0.06, 0.14, px * 1.12, 0.03, pz * 1.12));
            hierro.push(caja(0.1, 0.86, 0.1, px, 0.46, pz));
            hierro.push(caja(0.08, 0.08, 0.24, px * 0.84, 0.78, pz * 0.84, 0, -a, 0));
          }
          const cuenco = new THREE.CylinderGeometry(0.6, 0.36, 0.34, 10);
          cuenco.translate(0, 1.03, 0);
          const aro = new THREE.TorusGeometry(0.57, 0.06, 5, 14);
          aro.rotateX(Math.PI / 2);
          aro.translate(0, 1.21, 0);
          hierro.push(cuenco, aro);
          return junta(hierro);
        });
        mete(hierroGeo, esc.mats.hierro);
        const brasasGeo = memoGeoFija('ah_brasero_brasas', () => {
          const g = new THREE.CircleGeometry(0.47, 10);
          g.rotateX(-Math.PI / 2);
          g.translate(0, 1.205, 0);
          return g;
        });
        mete(brasasGeo, troncoMat, false);
        const lenosGeo = memoGeoFija('ah_brasero_lenos', () =>
          junta([caja(0.12, 0.1, 0.72, 0.08, 1.26, 0, 0.12, 0.2, 0), caja(0.11, 0.1, 0.64, -0.1, 1.27, 0.02, -0.15, -0.35, 0)])
        );
        mete(lenosGeo, troncoMat);
        // llama: mismos colores que los braseros de las Cumbres
        const fuego = new THREE.Group();
        const mats = matsFuego();
        for (let i = 0; i < 6; i++) {
          const q = memoGeoFija(`ah_llama_${i}`, () => {
            const g = new THREE.ConeGeometry(0.22 - i * 0.015, 1.05 - i * 0.07, 6);
            g.translate(0, 0.47, 0);
            return g;
          });
          const k = new THREE.Mesh(q, mats[i < 3 ? 0 : i < 5 ? 1 : 2]);
          k.position.set(Math.cos(i * 2.1) * 0.2 * (i < 5 ? 1 : 0), 1.2, Math.sin(i * 2.1) * 0.16 * (i < 5 ? 1 : 0));
          k.userData.own = true;
          fuego.add(k);
        }
        fuego.userData.llama = true;
        fuego.userData.entrada = esEntrada;
        fuego.visible = esEntrada;
        p.g.add(fuego);
        p.parte = fuego;
        p.hecha = esEntrada;
        m.faroles.push({ x: p.x, z: p.z + 0.35, color: FUEGO, k: 1.8, con: p });
        return true;
      },
      cierra: () => {
        if (!ya) {
          // arcos entre columnas consecutivas de cada fila, con carambanos colgando
          for (const x of [-7, 7]) {
            const zs = columnas.filter(([cx]) => Math.abs(cx - x) < 0.01).map(([, cz]) => cz).sort((a, b) => a - b);
            for (let i = 0; i < zs.length - 1; i++) {
              const z0 = zs[i], z1 = zs[i + 1], span = z1 - z0, radio = span / 2, zm = (z0 + z1) / 2;
              const arco = new THREE.TorusGeometry(radio, 0.36, 4, 12, Math.PI);
              arco.scale(1, 0.34, 1);
              arco.rotateY(Math.PI / 2);
              arco.translate(x, 3.1, zm);
              arcos.push(arco);
              for (let j = 0; j < 8; j++) {
                const t = -radio + 0.55 + (j * (span - 1.1)) / 7;
                const h = 0.28 + r() * 0.46;
                const y = 3.1 + 0.34 * Math.sqrt(Math.max(0, radio * radio - t * t));
                const cono = new THREE.ConeGeometry(0.065 + r() * 0.035, h, 5);
                cono.rotateX(Math.PI);
                cono.translate(x, y - h / 2 - 0.2, zm + t);
                carambanos.push(cono);
              }
            }
          }
        }
        if (ya || arcos.length) pon(o, memoGeoFija(`${KP}_arcos`, () => junta(arcos)), piedraMat, false);
        if (ya || carambanos.length) pon(o, memoGeoFija(`${KP}_carambanos`, () => junta(carambanos)), carambanoMat, false);
        if (ya || nieveGeos.length) pon(o, memoGeoFija(`${KP}_nieve`, () => suaves(junta(nieveGeos))), nieveMat);
      },
    };
  });

  const m = o.mazmorra!;

  // altar de piedra tallada al norte, con tres escalones
  deco.bloque('cantera', 10.4, 0.1, 1.0, 0, 0.05, -12.2);
  deco.bloque('cantera', 9.0, 0.1, 1.0, 0, 0.13, -13.2);
  deco.bloque('cantera', 7.6, 0.12, 1.0, 0, 0.22, -14.2);
  deco.bloque('cantera', 3.8, 0.9, 1.4, 0, 0.45, -16.0);
  deco.bloque('cantera', 4.2, 0.18, 1.7, 0, 0.99, -16.0);
  for (const s of [-1, 1]) {
    deco.bloque('cantera', 0.32, 1.12, 1.5, s * 1.72, 0.56, -16.0);
    deco.bloque('cantera', 0.16, 0.42, 1.2, s * 1.2, 1.12, -16.0);
  }
  deco.bloque('cantera', 1.3, 0.14, 0.18, 0, 1.15, -16.8);
  deco.bloque('cantera', 0.8, 0.12, 0.2, 0, 0.72, -15.28);
  deco.sombra(0, -15.7, 2.1);
  o.colliders.push({ x: 0, z: -16.0, r: 1.7 });

  // bloque de hielo celeste translucido sobre el altar
  const bloque = new THREE.Mesh(
    memoGeoFija('ah_bloque_hielo', () => junta([roca(0, 0, 0.92, 2.3, 903, 15, 0.12), roca(-0.75, 0.2, 0.42, 0.9, 904, 11, 0.15), roca(0.72, 0.25, 0.46, 1.1, 905, 11, 0.15)])),
    mate(o, 'hielo', { color: 0xc8ecff, emissive: 0x2c6ea0, emissiveIntensity: 0.55, roughness: 0.12, transparent: true, opacity: 0.5, depthWrite: false })
  );
  bloque.position.set(0, 1.05, -16.0);
  bloque.renderOrder = 2;
  bloque.castShadow = false;
  bloque.receiveShadow = true;
  bloque.userData.own = true;
  group.add(bloque);

  // espada vertical dentro del hielo
  const espada = new THREE.Group();
  // el dibujo del Colmillo, el mismo del inventario, de pie y con la punta hacia arriba
  if (!texColmilloCache) {
    texColmilloCache = new THREE.TextureLoader().load(rutaAsset('assets/icons/weapon_frost_fang.png'));
    texColmilloCache.colorSpace = THREE.SRGBColorSpace;
    texColmilloCache.userData.shared = true;
  }
  const hoja = new THREE.Mesh(
    memoGeoFija('ah_espada_plane', () => new THREE.PlaneGeometry(1.9, 1.9)),
    new THREE.MeshBasicMaterial({ map: texColmilloCache, transparent: true, alphaTest: 0.2, side: THREE.DoubleSide })
  );
  hoja.rotation.z = GIRO_COLMILLO;
  hoja.userData.own = true;
  espada.add(hoja);
  espada.position.set(0, 2.2, -16.0);
  group.add(espada);

  // trozos de hielo a los pies del altar, que aparecen al romperse el bloque
  const trozos = new THREE.Group();
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2 + 0.4, rad = 0.7 + (i % 3) * 0.55;
    const x = Math.cos(a) * rad, z = -14.25 + Math.sin(a) * rad * 0.55;
    const q = new THREE.Mesh(memoGeoFija(`ah_trozo_${i}`, () => roca(x, z, 0.18 + (i % 3) * 0.08, 0.28 + (i % 4) * 0.08, 910 + i, 7, 0.12)), hieloMat);
    q.position.y = 0.05;
    q.castShadow = true;
    q.receiveShadow = true;
    q.userData.own = true;
    trozos.add(q);
  }
  trozos.visible = false;
  group.add(trozos);

  // haz celeste que baja sobre la espada
  const haz = createPortalBeacon(0, -15.7, 0x72e0ee);
  haz.scale.set(0.95, 2.2, 0.95);
  haz.visible = false;
  group.add(haz);

  // reja de hielo que cierra la salida durante las oleadas
  const reja = new THREE.Group();
  for (let i = -3; i <= 3; i++) {
    const q = new THREE.Mesh(memoGeoFija(`ah_reja_${i}`, () => roca(i * 0.82, 19.05, 0.3 + (i % 3) * 0.04, 1.8 + Math.abs(i % 2) * 0.3, 940 + i, 7, 0.15)), hieloMat);
    q.position.y = 0.05;
    q.castShadow = false;
    q.receiveShadow = true;
    q.userData.own = true;
    reja.add(q);
  }
  reja.visible = false;
  group.add(reja);

  m.altar = { hielo: bloque, trozos, haz, espada, reja, yEspada: 2.2 };

  // reliquia al pie del altar
  const yaRecogido = progress.unlockedWeapons.includes('weapon.frost_fang') || progress.mazmorras.includes('altar_helado:resuelto');
  o.interactables.push({
    id: 'shrine_frost_fang',
    x: 0,
    z: -14.4,
    radius: 3.0,
    label: yaRecogido ? _t('mundo.senderoMolino.altar_helado_colmillo_ya_recogido') : _t('mundo.altarHelado.altar_helado'),
    accion: 'altar_helado',
  });

  // salida de vuelta al Sendero del Molino
  o.portals.push({
    x: 0, z: 19.5, radius: 2.2, targetZone: 'sendero_molino', targetX: 16.4, targetZ: 0,
    label: _t('mundo.altarHelado.volver_sendero'),
  });
  group.add(createPortalBeacon(0, 19.2, 0x72e0ee));

  // la luz calida la ponen solo los braseros encendidos (updateMazmorra la recoloca)
  o.lanternPositions.length = 0;

  // nevada
  const N = 280, points = motas(o, N, 0xffffff, 0.11, 0.9, r), vel = new Float32Array(N);
  for (let i = 0; i < N; i++) vel[i] = 0.7 + r() * 1.1;
  m.caida = { points, vel, alto: 8 };
}
