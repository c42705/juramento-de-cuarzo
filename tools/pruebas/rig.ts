import * as THREE from 'three';
import { HojaRig } from '../../src/systems/hojaRig';
declare const HOJAS: string[], KIND: string, FILAS: [string, string, number][];
// fila: [nombre, que, fase]; que = clip, o 'quieto|andar' + rumbo, o estado
declare const CEL: number;
const N = 10, A = CEL, B = Math.round(CEL * 0.915), W = 1900, H = FILAS.length * B;
(async () => {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H); r.setClearColor(0x6d7686); r.outputColorSpace = THREE.SRGBColorSpace; document.body.append(r.domElement); r.autoClear = false; r.clear(); r.setScissorTest(true);
  const tex = await Promise.all(HOJAS.map((u) => new THREE.TextureLoader().loadAsync(u)));
  tex.forEach((t) => { t.colorSpace = THREE.SRGBColorSpace; });
  FILAS.forEach(([nom, que, fase], fi) => {
    const rig = new HojaRig(KIND), sc = new THREE.Scene() as THREE.Scene, cam = new THREE.OrthographicCamera(-0.98, 0.98, 1.5, -0.29, -5, 5);
    const me = new THREE.Mesh(rig.geometry, new THREE.MeshBasicMaterial({ map: tex[fase - 1], transparent: true, alphaTest: 0.3, side: THREE.DoubleSide })); me.frustumCulled = false; sc.add(me);
    rig.furia = fase === 4;
    const su = new THREE.Mesh(new THREE.PlaneGeometry(4, 0.01), new THREE.MeshBasicMaterial({ color: 0x333333 })); su.position.z = -1; sc.add(su);
    const [b, d] = que.split('|'), ver = CEL > 200 ? [1, 3, 4, 5, 6, 8] : [0, 1, 2, 3, 4, 5, 6, 7, 8, 9], dir = { i: [-3, 0], d: [3, 0], f: [0, 3], a: [0, -3] }[d ?? 'i']!, andar = b === 'andar', est = ['arrodillado', 'aturdido', 'guardia'].includes(b) ? b : 'reposo', clip = !andar && est === 'reposo' && !['quieto', 'rugido', 'caer', 'gira', 'golpe'].includes(b);
    let dx = dir[0], dz = dir[1];
    const pasa = (s: number, m = 0, e = 'reposo') => { for (let q = 0; q < Math.round(s * 60); q++) rig.update(1 / 60, { metros: m / 60, dirX: dx, dirZ: dz, talla: 2.6, fase, estado: e as 'reposo' }); };
    pasa(1.5, andar ? 2.2 : 0);
    if (clip) rig.preparar(b as 'tajo', 0.6); if (b === 'rugido') rig.rugido(1.4); if (b === 'caer') rig.caer(); if (b === 'golpe') rig.herir(1, 1.2);
    for (let k = 0; k < N; k++) {
      if (clip) { if (k === 4) rig.soltar(); pasa(k === 0 ? 0.1 : k < 4 ? 0.165 : k === 4 ? 0.02 : k < 8 ? 0.075 : 0.2); }
      else { if (b === 'gira' && k === 2) dx = -dx; if (b === 'gira' && k === 6) { dx = 0; dz = -3; } pasa(b === 'caer' ? 0.42 : b === 'gira' ? 0.07 : b === 'golpe' ? 0.05 : 0.12, andar ? 2.2 : 0, est); }
      const kk = ver.indexOf(k); if (kk < 0) continue;
      r.setViewport(20 + kk * A, H - (fi + 1) * B, A, B); r.setScissor(20 + kk * A, H - (fi + 1) * B, A, B); r.render(sc, cam);
    }
    const l = document.createElement('div'); l.textContent = `${nom} f${fase}`; l.style.cssText = `position:absolute;left:2px;top:${fi * B + 2}px;font:bold 13px sans-serif;color:#fff;background:#0008`; document.body.append(l);
  });
})();
