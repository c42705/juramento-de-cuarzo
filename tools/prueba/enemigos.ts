import * as THREE from 'three';
import { Scenery, sceneryUniforms } from '../../src/world/scenery';
import { SelaRig, RIG_W, RIG_H, RIG_M_POR_PX, RIG_PAD } from '../../src/systems/selaRig';
import { brilloCristal, cenizaDe } from '../../src/systems/jefeRig';
import { ATLAS_BICHO, BichoRig } from '../../src/systems/bichoRig';
import { BICHOS } from '../../src/data/bichosVistas';
import { ImpactVfx } from '../../src/systems/impactVfx';
import { LegendVfx } from '../../src/systems/legendVfx';

/** Borrador de los enemigos comunes con huesos: cada ataque con su aviso, frente a Sela, con el motor y los efectos del juego */
const $ = <T extends HTMLElement>(q: string): T => document.querySelector(q) as T, R = Math.random;
type Kind = 'sabueso' | 'errante' | 'acolito';
interface Accion { id: string; n: string; d: string; dist?: number; aviso?: number; dura: number }
const FICHA: Record<Kind, { n: string; escala: number; vel: number; tinte: [string, number]; ac: Accion[] }> = {
  sabueso: { n: 'Sabueso', escala: 1.9, vel: 3.6, tinte: ['de tormenta', 0xd8f0ff], ac: [
    { id: 'mordisco', n: 'Mordisco', d: 'Se agazapa, abre la boca y se lanza. Es rápido: se para con el escudo.', dist: 1.75, aviso: 0.45, dura: 1.5 },
    { id: 'salto', n: 'Salto', d: 'Nuevo. Recoge las patas, vuela y cae en el círculo. Se esquiva rodando por debajo.', dist: 3.6, aviso: 0.7, dura: 1.9 },
    { id: 'aullido', n: 'Aullido', d: 'Nuevo. Llama a la manada: los que lo oyen atacan antes. Se corta golpeándolo.', dist: 4, aviso: 0.6, dura: 2 },
  ] },
  errante: { n: 'Errante', escala: 2.15, vel: 1.9, tinte: ['de ceniza', 0xffb38a], ac: [
    { id: 'picazo', n: 'Picazo', d: 'Alza el pico con las dos manos y lo descarga. Lento y fuerte.', dist: 2, aviso: 0.6, dura: 1.6 },
    { id: 'barrido', n: 'Barrido', d: 'Nuevo. Suelta una mano y siega de lado a lado. Alcanza también a los flancos.', dist: 2.1, aviso: 0.55, dura: 1.5 },
    { id: 'brote', n: 'Brote de cuarzo', d: 'Nuevo. Clava el pico y los cristales corren por el suelo hacia Sela. Se sale de la línea.', dist: 4.4, aviso: 0.8, dura: 2.3 },
  ] },
  acolito: { n: 'Acólito', escala: 2.15, vel: 2.4, tinte: ['inquisidor', 0xd8a8ff], ac: [
    { id: 'mazazo', n: 'Mazazo de farol', d: 'La cadena da la vuelta por encima y el farol estalla en el suelo.', dist: 2.3, aviso: 0.6, dura: 1.6 },
    { id: 'reves', n: 'Revés ardiente', d: 'Nuevo. Farol de abajo arriba, con estela de brasas. Llega más lejos que el mazazo.', dist: 2.3, aviso: 0.5, dura: 1.5 },
    { id: 'conjuro', n: 'Llamarada', d: 'Nuevo. Levanta el farol y marca el suelo bajo Sela; luego sube el fuego. Hay que moverse.', dist: 4.6, aviso: 0.95, dura: 2.3 },
  ] },
};
const COMUN: Accion[] = [{ id: 'anda', n: 'Avanza', d: 'Se acerca a Sela.', dura: 2.2 }, { id: 'golpe', n: 'Recibe golpes', d: 'Cada golpe lo dobla hacia atrás y le salta el cristal.', dist: 2, dura: 1.9 }, { id: 'cae', n: 'Derrota', d: 'Se desploma y el viento se lo lleva en ceniza, como a los custodios.', dist: 2.2, dura: 3.6 }];
const COMO: Record<Kind, string> = { sabueso: 'Galopa: el lomo se encoge y se estira, y la cola le sigue.', errante: 'Cojea bajo el peso del cristal y arrastra la capa.', acolito: 'Camina solemne; el farol se balancea y va iluminando el suelo.' };

const lienzo = $<HTMLCanvasElement>('#escena'), ren = new THREE.WebGLRenderer({ canvas: lienzo, antialias: true, preserveDrawingBuffer: true });
ren.shadowMap.enabled = true; ren.shadowMap.type = THREE.PCFShadowMap; ren.toneMapping = THREE.ACESFilmicToneMapping; ren.toneMappingExposure = 1.18;
const Q = new THREE.Quaternion().setFromEuler(new THREE.Euler(-0.24, 0, 0)), L = new THREE.TextureLoader(), uT = { value: 0 };
const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(36, 1, 0.5, 120), foco = new THREE.Vector3(0, 1, 0), sela = new SelaRig(), impacto = new ImpactVfx(Q), magia = new LegendVfx(Q);
const SX = 1.7, SZ = 1.2, E = { quien: 'sabueso' as Kind, hoy: false, lento: false, todo: true, variante: false };
let mirX = 0, selaM: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>, selaX = 0, selaRojo = 0, tiembla = 0;
interface Bicho { rig: BichoRig; m: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>; viejo: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshStandardMaterial>; talla: number; x: number; luz?: THREE.PointLight; destello: number }
const B = {} as Record<Kind, Bicho>;
const anillo = new THREE.Mesh(new THREE.RingGeometry(0.93, 1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff5a3c, transparent: true, opacity: 0, depthWrite: false })), disco = new THREE.Mesh(new THREE.CircleGeometry(1, 48).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xff3a22, transparent: true, opacity: 0, depthWrite: false }));
anillo.position.y = 0.075; disco.position.y = 0.07;

// --- reproductor de acciones
let ac: Accion = COMUN[0], t = 0, soltado = false, pego = false, cola: Accion[] = [], hechos = 0;
function empieza(a: Accion): void {
  const b = B[E.quien];
  ac = a; t = 0; soltado = pego = false; hechos = 0; b.rig.cancelar();
  if (b.rig.caido > 0) { b.rig.dispose(); b.rig = new BichoRig(E.quien); b.m.geometry = b.rig.geometry; }
  cenizaDe(b.m.material).t.value = 0; b.m.visible = !E.hoy; b.viejo.visible = E.hoy;
  b.x = a.id === 'anda' ? SX - 6.4 : SX - (a.dist ?? 2.4);
  if (a.aviso) b.rig.preparar(a.id, a.aviso);
  $('#rotulo b').textContent = a.n; $('#rotulo span').textContent = E.hoy ? 'Así está hoy en el juego: un solo dibujo que se desliza.' : a.id === 'anda' ? COMO[E.quien] : a.d;
  document.querySelectorAll<HTMLElement>('[data-ac]').forEach((q) => q.setAttribute('aria-pressed', String(q.dataset.ac === a.id && !E.todo)));
}
const pos = (b: Bicho, h: string): [number, number] => { const p = b.rig.punto(h); return [b.x + p.x * b.talla, 0.04 + p.y * b.talla * 0.97]; };
function dana(fuerza: number, color: number): void { selaRojo = 1; tiembla = fuerza; sela.play('hurt'); impacto.impact(SX - 0.1, 1, SZ + 0.2, 1, 0, color, fuerza); }
function pega(b: Bicho): void {
  const z = SZ + 0.15, [px, py] = pos(b, b.rig.lib === undefined ? 'raiz' : E.quien === 'sabueso' ? 'boca' : 'punta');
  if (ac.id === 'mordisco') { impacto.crescent(px + 0.1, py, z, 1, 0.62, -1.1, 1.1, 0xbff6ff); magia.soltar('cuarzo', px, py, z, 10, 0.6, 0.6, 1); dana(0.7, 0xc8f8ff); }
  else if (ac.id === 'salto') { impacto.ring(SX - 0.3, SZ, 2.6, 0x9ff0e6); impacto.dust(SX - 0.4, SZ, 1, 7); impacto.dust(SX - 0.4, SZ, -1, 7); magia.soltar('cuarzo', SX - 0.4, 0.3, z, 24, 0.4, 1.8, 1.8, 0.5); for (let i = 0; i < 5; i++) magia.pico(SX - 0.9 + i * 0.36, SZ - 0.3 + R() * 0.6, 0.5 + R() * 0.4, i - 2, 'cuarzo', 0.02 * i, 0.7); dana(1, 0x9ff0e6); }
  else if (ac.id === 'picazo') { impacto.crescent(b.x + 0.6, 1.2, z, 1, 1.5, 1.3, -0.75, 0xe8dcc0); impacto.dust(px, SZ, 1, 8); impacto.dust(px, SZ, -1, 5); impacto.shatter(px, 0.2, z, 0.4, 0.2, 10, 0x8a8178); magia.soltar('acero', px, 0.25, z, 12, 0.5, 1); dana(1, 0xffe0a8); }
  else if (ac.id === 'barrido') { impacto.crescent(b.x + 0.15, 0.95, z, 1, 1.75, -1.7, 1.2, 0xe8dcc0, 0.45); impacto.dust(b.x + 0.9, SZ, 1, 8); dana(0.8, 0xffe0a8); }
  else if (ac.id === 'brote') { impacto.dust(px, SZ, 1, 8); impacto.ring(px, SZ, 1.7, 0x6fe6e0); tiembla = 0.6; for (let i = 0; i < 11; i++) { const k = i / 10; magia.pico(px + 0.25 + (SX + 0.2 - px) * k, SZ + (R() - 0.5) * 0.5, 0.7 + k * 1.05 + R() * 0.3, 0.5, 'cuarzo', 0.05 + k * 0.42, 1); } magia.marca((px + SX) / 2, SZ, 3.2, 'cuarzo', 0.1); }
  else if (ac.id === 'mazazo') { impacto.crescent(b.x + 0.5, 1.2, z, 1, 1.7, 1.5, -0.6, 0xff7a4a); magia.soltar('fuego', px, 0.4, z, 34, 0.5, 1.6, 2, 0.35); magia.marca(px, SZ, 2.3, 'fuego'); impacto.ring(px, SZ, 2.3, 0xff8a4a); impacto.dust(px, SZ, 1, 6); dana(1, 0xff9a5a); }
  else if (ac.id === 'reves') { impacto.crescent(b.x + 0.55, 0.95, z, 1, 1.35, -1.3, 0.75, 0xff7a4a); magia.soltar('fuego', SX - 0.3, 1, z, 22, 0.8, 1.4, 1.6, 0.4); dana(0.85, 0xff9a5a); }
  else if (ac.id === 'conjuro') { magia.columna(SX, SZ + 0.05, 3.1); for (const d of [-0.85, 0.85]) magia.columna(SX + d, SZ - 0.15, 2, 0.1, false); magia.soltar('fuego', SX, 0.5, z, 36, 0, 2.4, 2, 0.8); dana(1, 0xff9a5a); }
  else if (ac.id === 'aullido') tiembla = 0.35;
}
function paso(dt: number): void {
  const b = B[E.quien], f = FICHA[E.quien]; let metros = 0;
  t += dt; uT.value += dt; sceneryUniforms.uTime.value += dt;
  if (ac.id === 'anda' && b.x < SX - 1.9) { metros = f.vel * dt; b.x += metros; if (R() < dt * 9) impacto.dust(b.x - 0.3, SZ, -1, 1); }
  const clip = b.rig.lib.clips[ac.id], av = ac.aviso ?? 0;
  if (clip && !soltado && t >= av) { soltado = true; b.rig.soltar(ac.id === 'salto' ? (SX - 1.05 - b.x) / b.talla : undefined); if (ac.id === 'salto') { impacto.dust(b.x - 0.3, SZ, -1, 8); magia.soltar('cuarzo', b.x, 0.3, SZ, 8, -0.6, 0.6); } }
  if (clip && soltado && !pego && t >= av + clip.pega) { pego = true; pega(b); }
  // avisos en el suelo
  const k = clip && !pego ? Math.min(1, t / av) : 0, lejos = ac.id === 'salto' || ac.id === 'conjuro', r = lejos ? 1.25 : ac.id === 'brote' ? 0 : ac.id === 'aullido' ? 1.4 : f.escala * 0.95, ax = lejos ? SX : b.x + (ac.id === 'aullido' ? 0 : 0.3);
  anillo.position.x = disco.position.x = ax; anillo.position.z = disco.position.z = SZ; anillo.scale.setScalar(Math.max(0.01, r)); disco.scale.setScalar(Math.max(0.01, r * k)); anillo.material.opacity = k > 0 ? 0.85 : 0; disco.material.opacity = k > 0 ? 0.16 + 0.2 * k : 0;
  if (k > 0 && ac.id === 'brote' && R() < dt * 34) { const u = R(); magia.soltar('cuarzo', b.x + 1 + (SX - b.x - 0.7) * u, 0.12, SZ + (R() - 0.5) * 0.4, 1, 0, 0.5, 0.4); }
  if (k > 0 && ac.id === 'conjuro') { if (hechos === 0) { hechos = 1; magia.runas(SX, SZ, 2.7, 'fuego', av + 0.25); } if (R() < dt * 40) { const [fx, fy] = pos(b, 'farol'); magia.acude(fx, fy, SZ, 1.1, 0xff6a3a, 'centinela'); } }
  if (k > 0 && ac.id !== 'conjuro' && ac.id !== 'brote' && !E.hoy && R() < dt * 14) { const [hx, hy] = pos(b, E.quien === 'sabueso' ? 'lomo' : 'torso'); magia.soltar(E.quien === 'acolito' ? 'fuego' : 'cuarzo', hx, hy + 0.2, SZ, 1, 0, 0.6, 0.5, 0.4); }
  if (pego && ac.id === 'brote' && hechos === 0 && t > av + clip.pega + 0.44) { hechos = 1; dana(1, 0x9ff0e6); magia.soltar('cuarzo', SX, 0.6, SZ, 20, 0.3, 2, 1.8, 0.4); }
  if (pego && ac.id === 'aullido' && t < av + 1.05 && hechos < Math.floor((t - av) / 0.2)) { hechos++; const [bx, by] = pos(b, 'boca'); impacto.ring(b.x + 0.1, SZ, 2 + hechos * 1.25, 0x8ff0e8); impacto.burst(bx, by, SZ + 0.2, 0.7, 0xaef6f0); magia.soltar('cuarzo', b.x, 1.2, SZ, 8, -0.2, 1.4, 1, 0.5); }
  if (soltado && !E.hoy && E.quien === 'acolito' && t < av + 0.4 && ac.id !== 'conjuro') { const [fx, fy] = pos(b, 'punta'); magia.soltar('fuego', fx, fy, SZ + 0.1, 2, 0, 0, 0.35, 0.12); }
  if (ac.id === 'golpe' && hechos < 3 && t > 0.35 + hechos * 0.42) { hechos++; b.rig.herir(-1, 0.7 + hechos * 0.22); b.destello = 1; b.x -= 0.07; sela.play((['atk1', 'atk2', 'atk3'] as const)[hechos - 1]); impacto.impact(b.x + 0.4, 1, SZ + 0.25, -1, 0, 0xfff0c8, 0.5 + hechos * 0.2); impacto.shatter(b.x, 1.1, SZ + 0.2, -0.6, 0.2, 5, E.quien === 'acolito' ? 0x8a3a3a : 0x7ff0e6); }
  const cz = cenizaDe(b.m.material);
  if (ac.id === 'cae') {
    if (hechos === 0 && t > 0.3) { hechos = 1; b.rig.herir(-1, 1.4); b.rig.caer(); b.destello = 1; sela.play('atk3'); impacto.impact(b.x + 0.4, 1, SZ + 0.25, -1, 0, 0xfff0c8, 1); tiembla = 0.8; }
    if (hechos === 1 && t > 0.98) { hechos = 2; impacto.dust(b.x + 0.4, SZ, 1, 7); impacto.dust(b.x + 0.2, SZ, -1, 7); }
    if (t > 1.45) { cz.t.value = Math.min(1, (t - 1.45) / 1.5); for (let i = 0; i < 3 && cz.t.value < 0.85; i++) if (R() < dt * 60) { const h = b.rig.punto(['torso', 'pecho', 'cabeza', 'raiz', 'musloA'][Math.floor(R() * 5)] === 'x' ? 'raiz' : E.quien === 'sabueso' ? ['lomo', 'cabeza', 'raiz', 'musloA'][Math.floor(R() * 4)] : ['torso', 'cabeza', 'raiz', 'musloA'][Math.floor(R() * 4)]); magia.ceniza(b.x + h.x * b.talla, 0.1 + h.y * b.talla + R() * 0.2, SZ, -1, E.quien === 'acolito' ? 0xff6a4a : 0x7ff0e6, 'centinela'); } if (cz.t.value >= 1) b.m.visible = b.viejo.visible = false; }
  }
  // figuras
  b.rig.update(dt, { metros, dirX: 1 }); b.x += b.rig.avance * b.talla; b.rig.avance = 0;
  b.destello = Math.max(0, b.destello - dt * 7); b.m.position.set(b.x, 0.04, SZ); b.m.material.emissive.setScalar(0.26 + b.destello * 1.6); b.viejo.position.set(b.x, 0.04, SZ); b.viejo.material.emissive.setScalar(0.26 + b.destello * 1.6);
  const tinte = E.variante ? f.tinte[1] : 0xffffff; b.m.material.color.setHex(tinte); b.viejo.material.color.setHex(tinte);
  if (b.luz) { const [fx, fy] = pos(b, 'farol'); b.luz.position.set(fx + 0.25, Math.max(0.5, fy), SZ + 0.35); b.luz.intensity = (b.m.visible && !E.hoy ? 2.6 : 0) * (1 - cz.t.value) * (ac.id === 'conjuro' && !pego ? 1 + k * 2 : 1) * (0.9 + Math.sin(uT.value * 13) * 0.08); }
  selaRojo = Math.max(0, selaRojo - dt * 4); selaX += (selaRojo * 0.28 - selaX) * Math.min(1, dt * 14); sela.face(-1, 0); sela.update(dt, 0, false);
  selaM.position.x = SX + selaX; selaM.material.emissive.setRGB(0.24 + selaRojo * 0.8, 0.24 + selaRojo * 0.05, 0.24);
  mirX += ((Math.max(b.x, SX - 5) + SX) / 2 + 0.1 - mirX) * Math.min(1, dt * 3.5); tiembla = Math.max(0, tiembla - dt * 5); impacto.update(dt); magia.update(dt);
  if (t > ac.dura) { if (E.todo) { if (!cola.length) cola = [COMUN[0], ...FICHA[E.quien].ac, COMUN[1], COMUN[2]]; empieza(cola.shift()!); } else empieza(ac); }
}
function pinta(): void {
  const W = lienzo.clientWidth, H = lienzo.clientHeight, dpr = Math.min(devicePixelRatio, 1.5); if (!W) return;
  if (lienzo.width !== Math.round(W * dpr) || lienzo.height !== Math.round(H * dpr)) { ren.setPixelRatio(dpr); ren.setSize(W, H, false); magia.escala(H * dpr); cam.aspect = W / H; cam.updateProjectionMatrix(); }
  const z = Math.max(4.9, 8.4 / Math.max(0.6, cam.aspect)), q = tiembla * 0.07; foco.set(mirX, 0.95, SZ - 0.1);
  cam.position.set(foco.x + Math.sin(uT.value * 71) * q, foco.y + z * 0.72, foco.z + z + Math.cos(uT.value * 63) * q); cam.lookAt(foco); ren.render(s, cam);
}
function elige(k: Kind): void {
  E.quien = k; cola = []; (Object.keys(B) as Kind[]).forEach((q) => { B[q].m.visible = B[q].viejo.visible = false; if (B[q].luz) B[q].luz!.intensity = 0; });
  $('#acciones').innerHTML = `<button data-todo>Todo seguido</button>` + [COMUN[0], ...FICHA[k].ac, COMUN[1], COMUN[2]].map((a) => `<button data-ac="${a.id}">${a.n}</button>`).join('');
  document.querySelectorAll<HTMLElement>('[data-ac]').forEach((b) => b.addEventListener('click', () => { E.todo = false; empieza([...COMUN, ...FICHA[E.quien].ac].find((a) => a.id === b.dataset.ac)!); marca(); }));
  $('[data-todo]').addEventListener('click', () => { E.todo = true; cola = []; empieza(COMUN[0]); cola = [...FICHA[E.quien].ac, COMUN[1], COMUN[2]]; marca(); });
  empieza(COMUN[0]); cola = [...FICHA[k].ac, COMUN[1], COMUN[2]]; marca();
}
function marca(): void {
  document.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.k === E.quien)));
  $('[data-todo]').setAttribute('aria-pressed', String(E.todo)); for (const o of ['hoy', 'lento', 'variante'] as const) $(`[data-o=${o}]`).setAttribute('aria-pressed', String(E[o])); $('[data-o=variante]').textContent = `Variante ${FICHA[E.quien].tinte[0]}`;
}
(async () => {
  await sela.equip('armor.ash_vest' as never, 'weapon.cracked_sword' as never); sela.update(0.016, 0, false);
  const w = RIG_W * RIG_M_POR_PX, h = RIG_H * RIG_M_POR_PX, g = new THREE.PlaneGeometry(w, h), tx = async (r: string): Promise<THREE.Texture> => { const q = await L.loadAsync(r); q.colorSpace = THREE.SRGBColorSpace; return q; }; g.translate(0, h / 2 - RIG_PAD * h, 0);
  const mat = (m: THREE.Texture): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ map: m, alphaTest: 0.4, roughness: 0.85, side: THREE.DoubleSide, emissive: 0xffffff, emissiveMap: m });
  selaM = new THREE.Mesh(g, mat(sela.texture)); selaM.position.set(SX, 0.04, SZ); selaM.quaternion.copy(Q); selaM.castShadow = true;
  const at = await tx(ATLAS_BICHO); at.magFilter = THREE.NearestFilter;
  for (const k of Object.keys(FICHA) as Kind[]) {
    const rig = new BichoRig(k), v = BICHOS[k], esc = FICHA[k].escala, talla = (esc * v.alto) / 256, m = new THREE.Mesh(rig.geometry, mat(at)), vt = await tx(`assets/sprites/enemy_${k}.png`), vg = new THREE.PlaneGeometry(esc, esc);
    brilloCristal(m.material, uT); cenizaDe(m.material).viento.value = -1; cenizaDe(m.material).color.value.setHex(k === 'acolito' ? 0xff6a3a : 0x7fe8e0); m.scale.set(talla, talla, 1); m.frustumCulled = false; vt.magFilter = THREE.NearestFilter; vg.translate(0, esc * (v.suelo / 256 - 0.5), 0);
    const viejo = new THREE.Mesh(vg, mat(vt)); viejo.scale.x = v.mira; for (const q of [m, viejo]) { q.quaternion.copy(Q); q.castShadow = true; q.visible = false; s.add(q); }
    B[k] = { rig, m, viejo, talla, x: 0, destello: 0 }; if (k === 'acolito') s.add((B[k].luz = new THREE.PointLight(0xff5a3a, 0, 7, 1.7)));
  }
  const [sima, bark] = await Promise.all([tx('assets/textures/tex_sima.png'), tx('assets/textures/tex_pine_bark.png')]), sc = await Scenery.load(sima, bark, 8, 'b'), gr = new THREE.Group(), d = sc.begin(gr); sceneryUniforms.uPlayer.value.set(0, -80, 40);
  d.ground({ base: 'hierba', mid: 'tierra', path: 'adoquin', scale: [0.24, 0.26, 0.24], paint: (p) => { p.road([[-24, 1.8], [-6, 1.2], [6, 1.2], [24, 0]], 4.6, 2.2); } });
  d.wall(-5.4, -3.4, 4.6); d.wall(4.6, -3.6, 4.4); d.lamp(-2.2, -2.5); d.barrel(2.1, -3); d.barrel(6.8, -2.2, 1.2); d.crate(-7.4, -2, 0.2); d.boulder(-6.8, 3.6, 0.9); d.boulder(6.9, 3.4, 0.8);
  for (const [x, z, k] of [[-9, -6.4, 1.05], [-3.4, -8.2, 1], [2.8, -8, 1.1], [8.6, -6.2, 1]]) d.pine(x, z, k); d.tree(-10, 1.6, 0.9); d.tree(10.2, 0.6, 0.95); for (const [x, z] of [[-4, -1.9], [5.6, -1.6], [0.6, -4.2], [-8, 0], [8, 3.8]]) d.bush(x, z); d.finish(3000);
  const hemi = new THREE.HemisphereLight(0x6f849c, 0x2c2926, 1.25), sol = new THREE.DirectionalLight(0xffd7a8, 2.1), fl = new THREE.PointLight(0xffaa44, 9, 14, 1.6); fl.position.set(-2.2, 2.5, -2.3); sol.position.set(9, 18, 10); sol.castShadow = true; sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.035; sol.shadow.radius = 4.5;
  Object.assign(sol.shadow.camera, { left: -14, right: 14, top: 14, bottom: -14, near: 2, far: 50 }); s.background = new THREE.Color(0x161b22); s.fog = new THREE.FogExp2(0x161b22, 0.02); s.add(hemi, sol, sol.target, fl, gr, selaM, anillo, disco, impacto.group, magia.group);
  $('#quien').innerHTML = (Object.keys(FICHA) as Kind[]).map((k) => `<button data-k="${k}">${FICHA[k].n}</button>`).join('') + '<button class="sep" data-o="hoy">Así está hoy</button><button data-o="variante">Variante</button><button data-o="lento">Cámara lenta</button>';
  document.querySelectorAll<HTMLElement>('[data-k]').forEach((b) => b.addEventListener('click', () => elige(b.dataset.k as Kind))); document.querySelectorAll<HTMLElement>('[data-o]').forEach((b) => b.addEventListener('click', () => { const o = b.dataset.o as 'hoy'; E[o] = !E[o]; if (o === 'hoy') empieza(ac); marca(); }));
  elige('sabueso'); document.body.classList.add('lista');
  const video = /video/.test(location.hash); if (video) document.body.classList.add('video');
  Object.assign(window, { BORRADOR: { E, elige, paso, pinta, get ac() { return ac.id; }, get t() { return t; } } });
  let antes = performance.now(); const bucle = (n: number): void => { requestAnimationFrame(bucle); let dt = Math.min(0.05, (n - antes) / 1000) * (E.lento ? 0.25 : 1); antes = n; if (dt <= 0) return; while (dt > 0) { paso(Math.min(dt, 1 / 60)); dt -= 1 / 60; } pinta(); };
  if (!video) requestAnimationFrame(bucle);
})();
