import * as THREE from 'three';
import { t as _t } from '../../i18n/index';
import { createPortalBeacon, colisionaTramo, type Obra } from './comun';
import { brilloSuaveTex, capillaExterior } from './capillaExterior';
import { armaMuroAgrietado } from './plano';

export const GRIETA_CAPILLA_X = -4.2;
export const GRIETA_CAPILLA_Z = 15.8;

export function senderoMolino(o: Obra): void {
  const { textures, progress, group, portals, colliders, lanternPositions, deco } = o;
  // Meadow 3: Sendero del Molino (Mill Toll road + complete Capilla de la Escarcha)
  o.fogColor = 0x1d1c22;
  o.fogDensity = 0.015;
  o.grassCount = 5000;
  o.grassLook = { dry: 0.34, tint: 0xfff0d0 };
  deco.ground({
    base: 'hierba', mid: 'tierra', path: 'adoquin', scale: [0.24, 0.26, 0.26], tint: 0xfff2dc,
    paint: (m) => {
      // Calzada principal oeste-este (Prados <-> Ordo <-> Altar Helado)
      m.road([[-26, 0], [-12, 0.4], [-4, -0.4], [5, 0.3], [14, 0], [26, 0]], 3.9, 1.9);
      // Ramal hacia la Capilla de la Escarcha: rodea el costado este y muere en la portada
      m.road([[0, 0], [3.4, 4.2], [5.8, 9.6], [5.6, 15.2], [3.6, 18.2], [0, 18.2]], 2.5, 1.8);
      m.disc(0, 17.8, 3.5, 1.7);
      m.disc(GRIETA_CAPILLA_X, GRIETA_CAPILLA_Z + 1.15, 2.1, 1.2);
      for (const [x, z, r] of [[-8, -6, 2.6], [9.5, 8.2, 2.2], [-13, 8, 2.2], [9, -7, 2.4]]) m.dirt(x, z, r);
    },
  });

  // Faroles del camino (solo 2 se registran como luz dinamica; los otros 2 los pone la puerta de la Capilla)
  for (const [lx, lz] of [[3.2, -3.8], [3.2, 3.8], [-10.5, -3.8], [-10.5, 3.8], [13.5, -3.8], [13.5, 3.8]]) {
    deco.lamp(lx, lz);
    colliders.push({ x: lx, z: lz, r: 0.65 });
    if (lanternPositions.length < 2) {
      lanternPositions.push({ x: lx, y: 2.5, z: lz, color: 0xffa840, intensity: 14 });
    }
  }
  for (const [fx, fz, fl, ry] of [
    [3.2, -10.8, 11.5, Math.PI / 2],
    [8.4, 10.6, 9.5, Math.PI / 2],
  ]) {
    deco.fence(fx, fz, fl, ry);
    colisionaTramo(colliders, fx, fz, fl, ry, 0.22);
  }

  for (const [tx, tz, sc] of [
    [-13.5, -12.5, 1.35], [-11.8, 14.2, 1.25], [13.5, -12.0, 1.3], [14.0, 12.2, 1.35],
    [-4.5, -11.8, 1.2], [-10.2, 10.8, 1.2], [9.5, -9.8, 1.15], [9.8, 10.2, 1.15],
  ]) {
    deco.pine(tx, tz, sc);
    colliders.push({ x: tx, z: tz, r: 1.15 });
  }
  for (const [bx, bz, sc] of [
    [-7.5, -7.8, 1.15], [-7.8, 8.2, 1.1], [7.2, -7.5, 1.2], [7.8, 7.2, 1.15],
    [16.2, -6.5, 1.1], [16.5, 6.8, 1.15],
  ]) {
    deco.bush(bx, bz, sc);
    colliders.push({ x: bx, z: bz, r: 0.8 * sc });
  }
  for (const [rx, rz, sc] of [[-14.5, 7.2, 1.15], [11.2, -6.8, 1.05]]) {
    deco.boulder(rx, rz, sc);
    colliders.push({ x: rx, z: rz, r: 0.95 * sc });
  }

  // Edificio completo de la Capilla de la Escarcha (nave principal, reja funcional y ala oeste)
  capillaExterior(o);

  // Grieta lateral integrada en el muro sur del ala oeste de la Capilla
  const gx = GRIETA_CAPILLA_X;
  const gz = GRIETA_CAPILLA_Z;
  const rota = (progress.marcas ?? []).includes('capilla_grieta');

  // Hueco oscuro helado dentro del muro del edificio para que se lea que hay paso detras
  const huecoMat = new THREE.MeshBasicMaterial({ color: 0x050912, side: THREE.DoubleSide });
  const hueco = new THREE.Mesh(new THREE.PlaneGeometry(2.04, 2.2), huecoMat);
  hueco.position.set(gx, 1.1, gz - 0.44);
  hueco.userData.own = true;
  group.add(hueco);

  // Resplandor radial suave dentro del hueco (detras de la piedra) y derrame discreto al pie del muro
  const softTex = brilloSuaveTex();
  const brillo = new THREE.MeshBasicMaterial({
    map: softTex,
    color: 0x6ee8ff,
    transparent: true,
    opacity: rota ? 0.36 : 0.24,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  const halo = new THREE.Mesh(new THREE.CircleGeometry(1.18, 28), brillo);
  halo.position.set(gx, 0.96, gz - 0.32);
  halo.userData.own = true;
  group.add(halo);

  const derrameMat = brillo.clone();
  derrameMat.opacity = 0.24;
  const derrame = new THREE.Mesh(new THREE.CircleGeometry(1.75, 28), derrameMat);
  derrame.rotation.x = -Math.PI / 2;
  derrame.position.set(gx, 0.055, gz + 0.78);
  derrame.userData.own = true;
  group.add(derrame);

  // Reutiliza el muro agrietado de las mazmorras (ajustado al fondo del muro de la Capilla)
  const grupoGrieta = armaMuroAgrietado(deco, textures.scenery, 0x6ee8ff, gx, gz - 0.24, 1, 2);
  grupoGrieta.scale.z = 0.56;
  grupoGrieta.visible = !rota;

  // Trozo superior que se desprende al bajar del 75 % de vida
  const tapaSup = deco.pieza(0, 0, (d) => {
    d.bloque('muro', 0.92, 0.42, 1.56, -0.05, 1.62, 0, 0.06, -0.08);
  });
  group.remove(tapaSup);
  grupoGrieta.add(tapaSup);

  const cristalAlto = grupoGrieta.children.find((ch) => ch instanceof THREE.Mesh && ch.position.y > 0.7);
  const etapas: THREE.Object3D[] = [tapaSup];
  if (cristalAlto) etapas.push(cristalAlto);

  // Fisuras oscuras quebradas con filo helado sobre la cara frontal (+Z); la principal se nota desde lejos
  const grietas: THREE.Object3D[] = [];
  const crackDefs: Array<Array<[number, number, number, number, number]>> = [
    // Grieta principal en dos tramos quebrados (se lee como fractura real en la piedra)
    [[-0.14, 1.38, 0.14, 0.88, 0.26], [0.02, 0.78, 0.16, 0.74, -0.32]],
    [[0.34, 1.05, 0.13, 0.72, -0.44], [0.22, 0.56, 0.11, 0.62, 0.22]],
    [[-0.44, 0.96, 0.15, 0.76, 0.42], [-0.32, 0.48, 0.12, 0.58, -0.28]],
  ];
  const darkMatBase = new THREE.MeshBasicMaterial({ color: 0x050912, side: THREE.DoubleSide });
  const glowMatBase = new THREE.MeshBasicMaterial({
    color: 0x7ef2ff,
    transparent: true,
    opacity: 0.78,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });
  for (let i = 0; i < crackDefs.length; i++) {
    const gFisura = new THREE.Group();
    for (const [cx, cy, w, h, rz] of crackDefs[i]) {
      const seg = new THREE.Group();
      const sombra = new THREE.Mesh(new THREE.PlaneGeometry(w, h), i === 0 ? darkMatBase : darkMatBase.clone());
      sombra.userData.own = true;
      const filo = new THREE.Mesh(new THREE.PlaneGeometry(w * 0.42, h * 0.94), i === 0 ? glowMatBase : glowMatBase.clone());
      filo.position.set(0, 0, 0.01);
      filo.userData.own = true;
      seg.add(sombra, filo);
      seg.position.set(cx, cy, 0);
      seg.rotation.z = rz;
      gFisura.add(seg);
    }
    gFisura.position.set(0, 0, 0.9);
    gFisura.visible = i === 0; // la grieta principal siempre es visible de lejos
    grupoGrieta.add(gFisura);
    grietas.push(gFisura);
  }

  // Paso abierto detras de la grieta (visible solo cuando se rompe)
  const portalVisual = createPortalBeacon(gx, gz - 0.35, 0x6ee8ff);
  portalVisual.visible = rota;
  group.add(portalVisual);

  if (!rota) {
    colliders.push({ x: gx, z: gz, r: 0.98, id: 'grieta_capilla' });
  } else {
    portals.push({
      x: gx,
      z: gz - 0.35,
      radius: 2.1,
      targetZone: 'capilla_escarcha',
      targetX: 0,
      targetZ: -16.2,
      label: _t('mundo.senderoMolino.entrar_boquete_capilla'),
    });
  }

  o.grieta = { x: gx, z: gz, grupo: grupoGrieta, etapas, grietas, brillo, halo, hueco, portalVisual };

  // Entrada al Altar Helado en el extremo este del Sendero
  const portalX = 20.2, portalZ = 0;
  group.add(createPortalBeacon(portalX, portalZ, 0x72e0ee));
  portals.push({
    x: portalX, z: portalZ, radius: 2.2, targetZone: 'altar_helado', targetX: 0, targetZ: 17,
    label: _t('mundo.senderoMolino.entrar_altar_helado'),
  });
}
