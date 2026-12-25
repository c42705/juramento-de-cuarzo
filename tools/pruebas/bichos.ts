import * as THREE from 'three';
import { BichoRig } from '../../src/systems/bichoRig';
declare const HOJA: string, FILAS: [string, string][], CEL: number;
const N = 9, A = CEL, B = Math.round(CEL * 0.8), W = N * A + 10, H = FILAS.length * B;
(async () => {
  const r = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true });
  r.setSize(W, H); r.setClearColor(0x6d7686); r.outputColorSpace = THREE.SRGBColorSpace; document.body.append(r.domElement); r.autoClear = false; r.clear(); r.setScissorTest(true);
  const t = await new THREE.TextureLoader().loadAsync(HOJA); t.colorSpace = THREE.SRGBColorSpace;
  FILAS.forEach(([kind, que], fi) => {
    const rig = new BichoRig(kind), sc = new THREE.Scene(), an = kind === 'sabueso' ? 1.45 : 1.05, cam = new THREE.OrthographicCamera(-an, an, an * 1.6 - 0.12, -0.12, -5, 5), clip = rig.lib.clips[que];
    const me = new THREE.Mesh(rig.geometry, new THREE.MeshBasicMaterial({ map: t, transparent: true, alphaTest: 0.35, side: THREE.DoubleSide })); me.frustumCulled = false; if (que === 'salto') me.position.x = -0.5; sc.add(me);
    const su = new THREE.Mesh(new THREE.PlaneGeometry(9, 0.012), new THREE.MeshBasicMaterial({ color: 0x333333 })); su.position.set(0, -0.006, -1); sc.add(su);
    const v = que === 'anda' ? rig.lib.veloz : que === 'corre' ? rig.lib.veloz * 1.4 : 0;
    const pasa = (s: number) => { for (let q = 0; q < Math.max(1, Math.round(s * 120)); q++) rig.update(1 / 120, { metros: v / 120, dirX: 1, aturdido: que === 'aturdido' }); };
    pasa(1.2); if (clip) rig.preparar(que, 0.5); if (que === 'cae') { rig.herir(-1, 1.4); rig.caer(); }
    for (let k = 0; k < N; k++) {
      if (clip) { if (k === 3) rig.soltar(); pasa(k < 3 ? 0.16 : k === 3 ? 0.05 : k < 7 ? 0.06 : 0.16); } else if (que === 'cae') pasa(k < 5 ? 0.11 : 0.22); else if (que === 'golpe') { if (k === 1) rig.herir(-1, 1.3); pasa(0.05); } else pasa(que === 'quieto' ? 0.3 : 0.075);
      r.setViewport(k * A, H - (fi + 1) * B, A, B); r.setScissor(k * A, H - (fi + 1) * B, A, B); r.render(sc, cam);
    }
    const l = document.createElement('div'); l.textContent = `${kind} ${que}`; l.style.cssText = `position:absolute;left:3px;top:${fi * B + 3}px;font:bold 13px sans-serif;color:#fff;background:#0008`; document.body.append(l);
  });
})();
