import * as THREE from 'three';
import { Scenery, sceneryUniforms, type Deco } from '../../src/world/scenery';
import { SelaRig, RIG_W, RIG_H, RIG_M_POR_PX, RIG_PAD } from '../../src/systems/selaRig';
import { atlasJefe, brilloCristal, creaRig } from '../../src/systems/jefeRig';

/** Comparador de estilos del mundo: el mismo decorado del juego con las texturas de hoy y con las propuestas A, B y C */
type Id = 'hoy' | 'a' | 'b' | 'c';
const IDS: Id[] = ['hoy', 'a', 'b', 'c'], $ = <T extends HTMLElement>(q: string): T => document.querySelector(q) as T;
const lienzo = $<HTMLCanvasElement>('#escena'), ren = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, alpha: true, preserveDrawingBuffer: true });
ren.shadowMap.enabled = true;
ren.shadowMap.type = THREE.PCFShadowMap;
ren.toneMapping = THREE.ACESFilmicToneMapping;
ren.toneMappingExposure = 1.18;
const Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.24, 0, 0)), L = new THREE.TextureLoader();

const sela = new SelaRig(), jefe = creaRig('centinela');
let matSela: THREE.Material, matJefe: THREE.MeshStandardMaterial;
const uT = { value: 0 };
sceneryUniforms.uPlayer.value.set(0, -80, 40); // que ninguna copa se abra por Sela
function figura(cual: 'sela' | 'jefe', x: number, z: number): THREE.Object3D {
  if (cual === 'jefe') {
    const m = new THREE.Mesh(jefe.geometry, matJefe);
    m.scale.set(2.25, 2.25, 1); m.position.set(x, 0.04, z); m.quaternion.copy(Q); m.castShadow = true; m.frustumCulled = false; return m;
  }
  const w = RIG_W * RIG_M_POR_PX, h = RIG_H * RIG_M_POR_PX, g = new THREE.PlaneGeometry(w, h); g.translate(0, h / 2 - RIG_PAD * h, 0);
  const m = new THREE.Mesh(g, matSela); m.position.set(x, 0.04, z); m.quaternion.copy(Q); m.castShadow = true; return m;
}
interface Mundo { s: THREE.Scene; luces: { hemi: THREE.HemisphereLight; sol: THREE.DirectionalLight; faroles: THREE.PointLight[] } }
function mundo(lado = 21, res = 2048): Mundo {
  const s = new THREE.Scene(), hemi = new THREE.HemisphereLight(0x6f849c, 0x2c2926, 1.35), sol = new THREE.DirectionalLight(0xffd7a8, 2.3);
  sol.position.set(9, 18, 10); sol.castShadow = true; sol.shadow.mapSize.set(res, res); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.035; sol.shadow.radius = 4.5;
  Object.assign(sol.shadow.camera, { left: -lado, right: lado, top: lado, bottom: -lado, near: 2, far: 58 });
  s.add(hemi, sol, sol.target); s.background = new THREE.Color(0x161b22); s.fog = new THREE.FogExp2(0x161b22, 0.014); return { s, luces: { hemi, sol, faroles: [] } };
}
function farol(m: Mundo, d: Deco, x: number, z: number): void {
  d.lamp(x, z); const p = new THREE.PointLight(0xffaa44, 9, 14, 1.6); p.position.set(x, 2.5, z); m.s.add(p); m.luces.faroles.push(p);
}
/** Rincon de Vado Ceniza: un poco de todo */
function aldea(sc: Scenery): Mundo {
  const m = mundo(), g = new THREE.Group(), d = sc.begin(g);
  d.ground({ base: 'hierba', mid: 'tierra', path: 'adoquin', scale: [0.24, 0.26, 0.24], paint: (p) => { p.rect(-6.4, -5.4, 6.4, 3.4, 2); p.road([[0, 3], [0.6, 20]], 3.4, 2); p.road([[-6, 0], [-24, 1.6]], 2.6, 2.2); p.road([[6, -1], [24, -2]], 2.6, 2.2); } });
  d.house(-5.2, -8.4, 5.2, 4.4, 0, true); d.house(5.4, -9, 5.6, 4.4, 0, false); d.well(0.2, -5.4);
  d.wall(-9.4, 3.9, 4.6); d.wall(9.2, 3.6, 4.4); d.fence(-11.8, -3.4, 4.2); d.fence(11.4, -4, 4);
  farol(m, d, -3.2, -2.6); farol(m, d, 5.2, 1.6);
  d.barrel(-2.3, -6.4); d.barrel(-1.7, -5.7, 1.2); d.crate(2.5, -6.6, 0.2); d.crate(3.5, -6.1, -0.3);
  for (const [x, z, k] of [[-11.6, -8.2, 1.05], [-14, -5, 0.95], [11.8, -8.6, 1.1], [14.4, -5, 1], [-14.6, 7.5, 1], [0.2, -13, 1.1]]) d.pine(x, z, k);
  for (const [x, z, k] of [[-10.2, 0.4, 0.92], [10.4, 0.2, 0.95], [13.6, 7.8, 1]]) d.tree(x, z, k);
  for (const [x, z] of [[-6.9, 5.3], [6.6, 5.4], [-8.6, -4.4], [8.7, -3.8], [4.3, 8.2]]) d.bush(x, z);
  d.boulder(-4.4, 7.4, 0.9); d.boulder(8.6, 8.4, 1); d.finish(3000); m.s.add(g, figura('sela', -0.9, 1.6), figura('jefe', 2.1, 0.4)); return m;
}
const PIEZAS: [string, string, number, (d: Deco, m: Mundo) => void][] = [
  ['Pino', 'pinos del bosque', 8.6, (d) => d.pine(0.5, 0)], ['Árbol', 'copa ancha', 8.6, (d) => d.tree(0.5, 0)], ['Arbusto y helecho', '', 4, (d) => { d.bush(0.5, 0); d.fern(1.7, 0.7); }],
  ['Casa', 'zócalo, yeso, vigas y teja', 9.4, (d) => d.house(0.6, -2.4, 5, 4.2, 0, true)], ['Muro de piedra', '', 5, (d) => d.wall(0.6, -0.4, 4)], ['Valla', '', 4.6, (d) => d.fence(0.6, -0.3, 3.6)],
  ['Pozo', 'brocal y tejadillo', 6.8, (d) => d.well(0.9, -0.8)], ['Farol', '', 5, (d, m) => farol(m, d, 0.9, 0)], ['Rocas', '', 4.4, (d) => { d.boulder(0.6, -0.2); d.stone(1.9, 0.7, 0.5); }], ['Barriles y cajas', '', 4, (d) => { d.barrel(0.1, -0.2); d.barrel(0.9, -0.5, 1.2); d.crate(1.9, 0, 0.2); }],
];
const MATS: [string, string, number][] = [['adoquin', 'Adoquín', 0.24], ['losa', 'Losa', 0.2], ['tierra', 'Tierra', 0.26], ['hierba', 'Hierba', 0.24], ['hojarasca', 'Hojarasca', 0.24], ['muro', 'Muro', 0.45], ['madera', 'Madera', 0.8], ['yeso', 'Yeso', 0.3], ['teja', 'Teja', 0.55], ['sima', 'Suelo de la Sima', 0.2]];

const cam = new THREE.PerspectiveCamera(36, 1, 0.5, 120), foco = new THREE.Vector3(0.4, 0.85, -0.6);
const E = { modo: 'juntas' as Id | 'juntas', noche: false, zoom: 13.5 }, mundos = new Map<Id, Mundo>(), escenarios = new Map<Id, Scenery>();
function luz(m: Mundo, noche: boolean): void {
  const { hemi, sol, faroles } = m.luces; hemi.intensity = noche ? 0.75 : 1.35; hemi.color.setHex(noche ? 0x4a6aa8 : 0x6f849c); sol.intensity = noche ? 0.55 : 2.3; sol.color.setHex(noche ? 0x8fb0ff : 0xffd7a8);
  faroles.forEach((f) => (f.intensity = noche ? 34 : 7)); (m.s.background as THREE.Color).setHex(noche ? 0x0a0f1c : 0x161b22); (m.s.fog as THREE.FogExp2).color.copy(m.s.background as THREE.Color);
}
function pinta(): void {
  const W = lienzo.clientWidth, H = lienzo.clientHeight, dpr = Math.min(devicePixelRatio, 1.5); if (!W) return;
  if (lienzo.width !== Math.round(W * dpr) || lienzo.height !== Math.round(H * dpr)) { ren.setPixelRatio(dpr); ren.setSize(W, H, false); }
  const l = E.modo === 'juntas' ? (['a', 'b', 'c'] as Id[]) : [E.modo], w = W / l.length; ren.setScissorTest(true);
  l.forEach((id, i) => {
    const m = mundos.get(id); if (!m) return; luz(m, E.noche);
    ren.setViewport(i * w, 0, w, H); ren.setScissor(i * w, 0, Math.max(1, w - (i < l.length - 1 ? 3 : 0)), H); cam.aspect = w / H; cam.updateProjectionMatrix();
    cam.position.set(foco.x, foco.y + E.zoom, foco.z + E.zoom); cam.lookAt(foco); ren.render(m.s, cam);
  });
}
/** Foto de una pieza suelta sobre su suelo, con Sela al lado como medida */
function foto(sc: Scenery, i: number, c: HTMLCanvasElement): void {
  const [, , dist, pon] = PIEZAS[i], m = mundo(9, 1024), g = new THREE.Group(), d = sc.begin(g);
  d.ground({ base: 'hierba', mid: 'tierra', path: 'adoquin', scale: [0.24, 0.26, 0.24], paint: (p) => { p.dirt(0.6, 0.4, 2.4); } }); pon(d, m); d.finish(1500, { range: 14 }); m.s.add(g, figura('sela', -1.35, 0.9)); luz(m, false);
  ren.setScissorTest(false); ren.setPixelRatio(1); ren.setSize(c.width, c.height, false); ren.setViewport(0, 0, c.width, c.height);
  const alto = dist > 8 ? 2.9 : dist > 6 ? 1.9 : 0.8; cam.aspect = c.width / c.height; cam.updateProjectionMatrix(); cam.position.set(0.35, alto + dist * 0.92, dist * 1.02); cam.lookAt(0.35, alto, 0); ren.render(m.s, cam); ren.render(m.s, cam);
  c.getContext('2d')!.drawImage(lienzo, 0, 0); m.luces.sol.shadow.map?.dispose();
}
/** Trozo de material a escala: los mismos metros en las cuatro columnas */
function muestra(sc: Scenery, n: string, rep: number, c: HTMLCanvasElement): void {
  const im = sc.map[n].image as HTMLImageElement, m = sc.piel ? sc.piel.tam[n] * sc.piel.px : 1 / rep, x = c.getContext('2d')!, k = c.width / 2.4, lado = m * k; x.imageSmoothingEnabled = !sc.piel; x.imageSmoothingQuality = 'high';
  for (let a = 0; a < c.width; a += lado) for (let b = 0; b < c.height; b += lado) x.drawImage(im, a, b, Math.ceil(lado), Math.ceil(lado));
}
/** Arbol con volumen visto desde la camara del juego (45 grados, sin perspectiva), fondo vacio: base para dibujar las laminas de B y C */
const HORNO = { ppm: 230, w: 6.4, h: 7.4, base: 1.6 };
function hornea(n: string): string {
  const sc = escenarios.get('hoy')!, s = new THREE.Scene(), k = HORNO, c = new THREE.OrthographicCamera(-k.w / 2, k.w / 2, k.h - k.base, -k.base, 0.1, 60), pino = n.startsWith('pino');
  const pon = (g: string, m: string, e: [number, number, number], y: number): void => { const q = new THREE.InstancedMesh(sc.geos[g], sc.mats[m], 1); q.setMatrixAt(0, new THREE.Matrix4().makeRotationY(pino ? 0.35 : 0).premultiply(new THREE.Matrix4().makeScale(...e)).setPosition(0, y, 0)); q.setColorAt(0, new THREE.Color(1, 1, 1)); q.castShadow = q.receiveShadow = true; q.frustumCulled = false; s.add(q); };
  const arbol = n.startsWith('arbol'); pon(n, pino ? 'pino' : 'hoja', pino ? [0.84, 1.06, 0.72] : [1, 1, 1], arbol ? 0.75 : pino ? 0.35 : 0); if (pino) pon('troncoPino', 'corteza', [1, 1.05, 1], 0); else if (arbol) pon('troncoArbol', 'corteza', [0.62, 1.2, 0.62], 0);
  const sol = new THREE.DirectionalLight(0xffffff, 3); sol.position.set(9, 18, 10); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0006; sol.shadow.normalBias = 0.05; Object.assign(sol.shadow.camera, { left: -5, right: 5, top: 7, bottom: -5, near: 2, far: 40 }); s.add(sol, new THREE.HemisphereLight(0xffffff, 0x777777, 0.9));
  c.position.set(0, 20, 20); c.lookAt(0, 0, 0); ren.setScissorTest(false); ren.setPixelRatio(1); ren.setSize(k.w * k.ppm, k.h * k.ppm, false); ren.setViewport(0, 0, k.w * k.ppm, k.h * k.ppm); ren.setClearColor(0, 0); ren.toneMapping = THREE.NoToneMapping; ren.render(s, c); ren.render(s, c);
  const u = lienzo.toDataURL('image/png'); ren.toneMapping = THREE.ACESFilmicToneMapping; return u;
}
const espera = (): Promise<void> => new Promise((r) => setTimeout(r, 0)), aviso = (s: string): void => { $('#carga').textContent = s; };
function fila(cont: HTMLElement, nombre: string, nota: string, w: number, h: number): HTMLCanvasElement[] {
  const f = document.createElement('div'); f.className = 'fila'; f.innerHTML = `<div class="que"><b>${nombre}</b>${nota ? `<span>${nota}</span>` : ''}</div>` + IDS.map((i) => `<button class="celda" data-id="${i}" aria-label="${nombre}, ${i === 'hoy' ? 'como está hoy' : 'opción ' + i.toUpperCase()}. Ampliar"><canvas width="${w}" height="${h}"></canvas></button>`).join(''); cont.append(f); return [...f.querySelectorAll('canvas')];
}
(async () => {
  aviso('Cargando a Sela y al Centinela…');
  await sela.equip('armor.ash_vest' as never, 'weapon.cracked_sword' as never); sela.update(0.016, 0, false);
  matSela = new THREE.MeshStandardMaterial({ map: sela.texture, alphaTest: 0.4, roughness: 0.9, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: sela.texture, emissiveIntensity: 0.1 });
  const at = await L.loadAsync(atlasJefe('centinela', 1)); at.colorSpace = THREE.SRGBColorSpace; at.magFilter = THREE.NearestFilter;
  matJefe = new THREE.MeshStandardMaterial({ map: at, alphaTest: 0.4, roughness: 0.8, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: at, emissiveIntensity: 0.1 }); brilloCristal(matJefe, uT);
  jefe.update(0.4, { metros: 0, dirX: -1, talla: 2.25, estado: 'reposo', fase: 1 });
  const [sima, bark] = await Promise.all(['sima', 'pine_bark'].map(async (n) => { const t = await L.loadAsync(`assets/textures/tex_${n}.png`); t.colorSpace = THREE.SRGBColorSpace; return t; }));
  for (const id of IDS) { aviso(`Levantando el mundo: ${id === 'hoy' ? 'como está hoy' : 'opción ' + id.toUpperCase()}…`); await espera(); const sc = await Scenery.load(sima, bark, 8, id === 'hoy' ? undefined : id); escenarios.set(id, sc); mundos.set(id, aldea(sc)); }
  const lp = PIEZAS.map(([n, t]) => fila($('#piezas'), n, t, 380, 300)), lm = MATS.map(([, n]) => fila($('#materiales'), n, '', 300, 190));
  MATS.forEach(([n, , rep], i) => IDS.forEach((id, j) => muestra(escenarios.get(id)!, n, rep, lm[i][j])));
  for (let i = 0; i < PIEZAS.length; i++) { aviso(`Retratando piezas ${i + 1} de ${PIEZAS.length}…`); IDS.forEach((id, j) => foto(escenarios.get(id)!, i, lp[i][j])); await espera(); }
  document.body.classList.add('lista'); lienzo.width = 1; let antes = performance.now(), visible = true, prev = 0;
  new IntersectionObserver((e) => (visible = e[0].isIntersecting)).observe(lienzo);
  const quieto = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const bucle = (t: number): void => {
    requestAnimationFrame(bucle); if (!visible || t - prev < 30) return; prev = t; const dt = Math.min(0.05, (t - antes) / 1000); antes = t;
    if (!quieto) { uT.value += dt; sceneryUniforms.uTime.value += dt; sela.update(dt, 0, false); jefe.update(dt, { metros: 0, dirX: -1, talla: 2.25, estado: 'reposo', fase: 1 }); }
    pinta();
  };
  requestAnimationFrame(bucle);
  const marca = (): void => { document.querySelectorAll<HTMLElement>('[data-modo]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.modo === E.modo))); $('#rotulos').className = E.modo; $('#noche').setAttribute('aria-pressed', String(E.noche)); };
  document.querySelectorAll<HTMLElement>('[data-modo]').forEach((b) => b.addEventListener('click', () => { E.modo = b.dataset.modo as Id; marca(); })); $('#noche').addEventListener('click', () => { E.noche = !E.noche; marca(); });
  lienzo.addEventListener('wheel', (e) => { if (!e.ctrlKey) return; e.preventDefault(); E.zoom = Math.min(20, Math.max(6, E.zoom + e.deltaY * 0.01)); }, { passive: false }); $<HTMLInputElement>('#zoom').addEventListener('input', (e) => (E.zoom = 26 - +(e.target as HTMLInputElement).value));
  let ar: [number, number] | null = null; lienzo.addEventListener('pointerdown', (e) => { ar = [e.clientX, e.clientY]; lienzo.setPointerCapture(e.pointerId); }); lienzo.addEventListener('pointerup', () => (ar = null));
  lienzo.addEventListener('pointermove', (e) => { if (!ar) return; const k = (E.zoom * 1.3) / lienzo.clientHeight; foco.x = Math.max(-9, Math.min(9, foco.x - (e.clientX - ar[0]) * k)); foco.z = Math.max(-9, Math.min(7, foco.z - (e.clientY - ar[1]) * k * 1.4)); ar = [e.clientX, e.clientY]; });
  const dl = $<HTMLDialogElement>('#grande'); document.querySelectorAll('.fila').forEach((f) => f.addEventListener('click', (e) => { if (!(e.target as HTMLElement).closest('.celda')) return; const v = $('#grande .vistas'); v.innerHTML = ''; $('#grande h3').textContent = f.querySelector('b')!.textContent; f.querySelectorAll('canvas').forEach((c, i) => { const n = document.createElement('figure'), k = document.createElement('canvas'); k.width = c.width; k.height = c.height; k.getContext('2d')!.drawImage(c, 0, 0); const t = document.createElement('figcaption'); t.textContent = ['Hoy', 'A', 'B', 'C'][i]; n.append(k, t); v.append(n); }); dl.showModal(); })); dl.addEventListener('click', (e) => { if (e.target === dl || (e.target as HTMLElement).closest('.cierra')) dl.close(); });
  marca(); (window as unknown as { ESTILOS: unknown }).ESTILOS = { E, foco, marca, pinta, hornea, listo: true };
})().catch((e) => { aviso('No se pudo montar la comparación: ' + (e?.message ?? e)); console.error(e); });
