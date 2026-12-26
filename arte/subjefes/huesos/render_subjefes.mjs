// Renderiza laminas (6 instantes/fila, >=220 px figura, linea de suelo) y GIFs (~10 s, <3 MB)
// de los tres primeros subjefes usando BichoRig real en .pruebas/dia/subjefes/.
// Uso: PATH=$HOME/.nvm/versions/node/v24.24.0/bin:$PATH node .pruebas/dia/subjefes/render_subjefes.mjs [filtro]
import { buildSync } from 'esbuild';
import { mkdirSync, rmSync, readFileSync, writeFileSync, existsSync, statSync } from 'node:fs';
import { spawn, execFileSync } from 'node:child_process';
import http from 'node:http';
import path from 'node:path';

const ROOT = process.cwd();
const DIR = path.join(ROOT, '.pruebas/dia/subjefes');
const FRAMES = path.join(DIR, '_frames');
const FILTRO = process.argv[2] || 'todo';
mkdirSync(FRAMES, { recursive: true });

const cliente = `
import * as THREE from 'three';
import { BichoRig } from './.pruebas/dia/subjefes/bichoRig_subjefes';
import { SUBJEFES } from './.pruebas/dia/subjefes/subjefesVistas';

declare const FILTRO: string;

async function postBin(name: string, cv: HTMLCanvasElement): Promise<void> {
  const blob: Blob = await new Promise((ok) => cv.toBlob((b) => ok(b!), 'image/png'));
  const buf = await blob.arrayBuffer();
  await fetch('/save?name=' + encodeURIComponent(name), { method: 'POST', body: buf });
}

async function logMsg(msg: string): Promise<void> {
  await fetch('/log?msg=' + encodeURIComponent(msg), { method: 'POST' });
}

function label(ctx: CanvasRenderingContext2D, text: string, x: number, y: number, bg = 'rgba(0,0,0,0.72)', fg = '#fff', size = 14) {
  ctx.font = 'bold ' + size + 'px sans-serif';
  const tw = ctx.measureText(text).width + 12;
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, tw, size + 8);
  ctx.fillStyle = fg;
  ctx.fillText(text, x + 6, y + size + 2);
}

const glRenderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true });
glRenderer.outputColorSpace = THREE.SRGBColorSpace;
glRenderer.setClearColor(0x000000, 0);

const loader = new THREE.TextureLoader();
let atlasTex: THREE.Texture | null = null;
async function getAtlas(): Promise<THREE.Texture> {
  if (atlasTex) return atlasTex;
  const t = await loader.loadAsync('/.pruebas/dia/subjefes/subjefes.webp');
  if (t.image && typeof t.image.decode === 'function') await t.image.decode().catch(() => {});
  t.colorSpace = THREE.SRGBColorSpace;
  t.needsUpdate = true;
  atlasTex = t;
  return t;
}

function makeScene(mesh: THREE.Mesh) {
  const sc = new THREE.Scene();
  mesh.frustumCulled = false;
  sc.add(mesh);
  return sc;
}

function paintBackdrop(ctx: CanvasRenderingContext2D, x0: number, y0: number, cw: number, ch: number, camTop: number, camBot: number) {
  const sueloPy = Math.round((camTop / (camTop - camBot)) * ch);
  ctx.fillStyle = '#586272';
  ctx.fillRect(x0, y0, cw, sueloPy);
  ctx.fillStyle = '#454d5b';
  ctx.fillRect(x0, y0 + sueloPy, cw, ch - sueloPy);
  // Linea de suelo determinista en 2D bajo la figura para que nunca desaparezca en ninguna celda
  ctx.fillStyle = '#1b2028';
  ctx.fillRect(x0, y0 + sueloPy - 1, cw, 3);
}

async function renderAndCopy(
  sc: THREE.Scene,
  cam: THREE.Camera,
  ctx: CanvasRenderingContext2D,
  x0: number,
  y0: number,
  cw: number,
  ch: number,
  camTop: number,
  camBot: number,
) {
  for (let intento = 0; intento < 6; intento++) {
    paintBackdrop(ctx, x0, y0, cw, ch, camTop, camBot);
    glRenderer.render(sc, cam);
    glRenderer.getContext().finish();
    ctx.drawImage(glRenderer.domElement, x0, y0);
    const m = measureCanvasBounds(ctx, x0, y0, camTop, camBot, cw, ch);
    if (m.figPx >= 80) break;
    await new Promise((r) => requestAnimationFrame(r));
  }
  await new Promise((r) => setTimeout(r, 0));
}

function stepRig(rig: BichoRig, dt: number, opts: { metros: number; dirX: number; aturdido?: boolean }) {
  const n = Math.max(1, Math.ceil(dt / 0.008));
  const h = dt / n;
  // Reparte o.metros entre los n subpasos para no multiplicar el avance por n
  const subOpts = opts.metros ? { ...opts, metros: opts.metros / n } : opts;
  for (let i = 0; i < n; i++) rig.update(h, subOpts);
}

function measureCanvasBounds(ctx: CanvasRenderingContext2D, x0: number, y0: number, camTop: number, camBot: number, cw: number, ch: number) {
  const data = ctx.getImageData(x0, y0, cw, ch).data;
  // Color de fondo sobre suelo: #586272 = (88, 98, 114), bajo suelo: #454d5b = (69, 77, 91), linea: #1b2028 = (27, 32, 40)
  const sueloPy = Math.round((camTop / (camTop - camBot)) * ch);
  let minY = ch, maxY = -1;
  let linePx = 0;
  for (let x = 0; x < cw; x++) {
    const idx = ((sueloPy) * cw + x) * 4;
    const r = data[idx], g = data[idx + 1], b = data[idx + 2];
    if (Math.abs(r - 27) + Math.abs(g - 32) + Math.abs(b - 40) <= 12) linePx++;
  }
  for (let y = 0; y < ch; y++) {
    if (Math.abs(y - sueloPy) <= 2) continue;
    for (let x = 0; x < cw; x++) {
      const idx = (y * cw + x) * 4;
      const r = data[idx], g = data[idx + 1], b = data[idx + 2];
      const dAbove = Math.abs(r - 88) + Math.abs(g - 98) + Math.abs(b - 114);
      const dBelow = Math.abs(r - 69) + Math.abs(g - 77) + Math.abs(b - 91);
      const dLine  = Math.abs(r - 27) + Math.abs(g - 32) + Math.abs(b - 40);
      if (dAbove > 8 && dBelow > 8 && dLine > 8) {
        if (y < minY) minY = y;
        if (y > maxY) maxY = y;
      }
    }
  }
  const belowPx = maxY > sueloPy + 2 ? maxY - (sueloPy + 2) : 0;
  return { figPx: maxY >= minY ? maxY - minY + 1 : 0, belowPx, minY, maxY, sueloPy, hasLine: linePx > 20 };
}

interface SubjefeSpec {
  id: string;
  titulo: string;
  cam: [number, number, number, number]; // left, right, top, bottom
  cw: number;
  ch: number;
  ataques: { clip: string; label: string; aviso: number; tiempos: number[]; tags: string[]; quedaOffset?: number }[];
}

const SPECS: SubjefeSpec[] = [
  {
    id: 'garza_blanca',
    titulo: 'Subjefe 1 · La Garza Blanca del Salar — BichoRig (2048x724 atlas)',
    cam: [-1.05, 1.15, 1.48, -0.18],
    cw: 340,
    ch: 390,
    ataques: [
      { clip: 'picotazo', label: 'Ataque 1: Picotazo (aviso 0,55 s)', aviso: 0.42, tiempos: [0.16, 0.38, 0.48, 0.58, 0.72, 0.90], tags: ['aviso 1', 'aviso 2', 'lanza', 'impacto', 'recoge', 'vuelve'] },
      { clip: 'aletazo',  label: 'Ataque 2: Aletazo (aviso 0,75 s)',  aviso: 0.55, tiempos: [0.22, 0.50, 0.64, 0.80, 0.96, 1.14], tags: ['aviso 1', 'aviso 2', 'bate', 'impacto', 'recoge', 'vuelve'] },
      { clip: 'picado',   label: 'Ataque 3: Picado y clavada en la sal (aviso 1,05 s)', aviso: 0.60, tiempos: [0.24, 0.54, 0.72, 0.88, 1.05, 1.38], tags: ['aviso', 'despegue', 'vuelo alto', 'cae picado', 'clavada sal', 'forcejeo'], quedaOffset: -0.45 },
    ],
  },
  {
    id: 'mastin_brasas',
    titulo: 'Subjefe 2 · El Mastin de Brasas — BichoRig (2048x724 atlas)',
    cam: [-1.18, 1.18, 1.24, -0.16],
    cw: 368,
    ch: 356,
    ataques: [
      { clip: 'mordisco',  label: 'Ataque 1: Mordisco (aviso 0,50 s)', aviso: 0.38, tiempos: [0.14, 0.34, 0.46, 0.58, 0.72, 0.90], tags: ['aviso 1', 'fauces', 'lanza', 'dentellada', '2o cierre', 'vuelve'] },
      { clip: 'embestida', label: 'Ataque 2: Embestida (aviso 0,85 s)', aviso: 0.52, tiempos: [0.20, 0.48, 0.64, 0.82, 1.04, 1.28], tags: ['aviso 1', 'agazapa', 'arranca', 'carga', 'frenada', 'asienta'], quedaOffset: -0.38 },
      { clip: 'aullido',   label: 'Ataque 3: Aullido (aviso 1,10 s)',  aviso: 0.55, tiempos: [0.22, 0.50, 0.68, 0.98, 1.38, 1.68], tags: ['aviso 1', 'toma aire', 'alza fauces', 'aullido', 'sostiene', 'baja'] },
    ],
  },
  {
    id: 'confesor_pendulo',
    titulo: 'Subjefe 3 · El Confesor del Pendulo — BichoRig (2048x724 atlas)',
    cam: [-0.95, 1.10, 1.44, -0.18],
    cw: 350,
    ch: 390,
    ataques: [
      { clip: 'pendulo',     label: 'Ataque 1: Pendulo largo (aviso 0,70 s)', aviso: 0.54, tiempos: [0.22, 0.48, 0.62, 0.80, 1.05, 1.35], tags: ['aviso atras', 'tension', 'lanza abajo', 'vuelo largo', 'oscila', 'pendulo'] },
      { clip: 'barrido',     label: 'Ataque 2: Barrido (aviso 0,65 s)',       aviso: 0.50, tiempos: [0.20, 0.46, 0.58, 0.74, 0.94, 1.18], tags: ['aviso frente', 'tensa', 'barre bajo', 'corte atras', 'reves', 'pendulo'] },
      { clip: 'golpe_suelo', label: 'Ataque 3: Golpe al suelo (aviso 0,85 s)', aviso: 0.60, tiempos: [0.24, 0.54, 0.68, 0.86, 1.12, 1.40], tags: ['alza alto', 'cenit', 'descarga', 'impacto suelo', 'rebote', 'recoge'] },
    ],
  },
];

async function renderSpec(spec: SubjefeSpec) {
  const tex = await getAtlas();
  const { cw, ch } = spec;
  const HDR = 44;
  const [cL, cR, cT, cB] = spec.cam;
  const cam = new THREE.OrthographicCamera(cL, cR, cT, cB, -5, 5);
  glRenderer.setSize(cw, ch);

  const filas: { nom: string; color: string; renderRow: (ctx: CanvasRenderingContext2D, y0: number) => Promise<void> }[] = [];

  // 1. Quieto (6 instantes a lo largo de 2.5s)
  filas.push({
    nom: 'Quieto (respiracion / pendulo)',
    color: '#d8ecff',
    renderRow: async (ctx, y0) => {
      const rig = new BichoRig(spec.id);
      const me = new THREE.Mesh(rig.geometry, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
      const sc = makeScene(me);
      stepRig(rig, 0.5, { metros: 0, dirX: 1 });
      const ts = [0.0, 0.45, 0.90, 1.35, 1.80, 2.25];
      let prev = 0;
      let maxFig = 0, maxBelow = 0, noLine = 0;
      for (let k = 0; k < 6; k++) {
        if (ts[k] > prev) stepRig(rig, ts[k] - prev, { metros: 0, dirX: 1 });
        prev = ts[k];
        if (k === 0) glRenderer.render(sc, cam);
        const x0 = k * cw;
        await renderAndCopy(sc, cam, ctx, x0, y0, cw, ch, cT, cB);
        const m = measureCanvasBounds(ctx, x0, y0, cT, cB, cw, ch);
        maxFig = Math.max(maxFig, m.figPx); maxBelow = Math.max(maxBelow, m.belowPx); if (!m.hasLine) noLine++;
        label(ctx, 't=' + ts[k].toFixed(2) + 's', x0 + 6, y0 + ch - 24, 'rgba(0,0,0,0.62)', '#e6eef9', 12);
      }
      await logMsg(spec.id + ' [quieto] figPx=' + maxFig + ' belowPx=' + maxBelow + ' noLine=' + noLine);
      rig.dispose();
    },
  });

  // 2. Andar (6 instantes repartidos por todo el ciclo)
  filas.push({
    nom: 'Andar (ciclo de marcha)',
    color: '#9ee8c4',
    renderRow: async (ctx, y0) => {
      const rig = new BichoRig(spec.id);
      const me = new THREE.Mesh(rig.geometry, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
      const sc = makeScene(me);
      const vel = rig.lib.veloz * 0.88;
      // Acelera hasta marcha estable
      for (let q = 0; q < 60; q++) stepRig(rig, 1 / 60, { metros: vel / 60, dirX: 1 });
      const ciclo = rig.lib.zancada / vel;
      const dt = ciclo / 6;
      let maxFig = 0, maxBelow = 0, noLine = 0;
      for (let k = 0; k < 6; k++) {
        if (k > 0) stepRig(rig, dt, { metros: vel * dt, dirX: 1 });
        if (k === 0) glRenderer.render(sc, cam);
        const x0 = k * cw;
        await renderAndCopy(sc, cam, ctx, x0, y0, cw, ch, cT, cB);
        const m = measureCanvasBounds(ctx, x0, y0, cT, cB, cw, ch);
        maxFig = Math.max(maxFig, m.figPx); maxBelow = Math.max(maxBelow, m.belowPx); if (!m.hasLine) noLine++;
        label(ctx, 'paso ' + (k + 1) + '/6', x0 + 6, y0 + ch - 24, 'rgba(0,0,0,0.62)', '#e6eef9', 12);
      }
      await logMsg(spec.id + ' [andar] figPx=' + maxFig + ' belowPx=' + maxBelow + ' noLine=' + noLine);
      rig.dispose();
    },
  });

  // 3. Golpe recibido (herir)
  filas.push({
    nom: 'Golpe recibido (retroceso y recuperacion)',
    color: '#ffd280',
    renderRow: async (ctx, y0) => {
      const rig = new BichoRig(spec.id);
      const me = new THREE.Mesh(rig.geometry, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
      const sc = makeScene(me);
      stepRig(rig, 0.5, { metros: 0, dirX: 1 });
      const ts = [0.0, 0.04, 0.10, 0.18, 0.30, 0.48];
      let prev = 0;
      let maxFig = 0, maxBelow = 0, noLine = 0;
      for (let k = 0; k < 6; k++) {
        if (k === 1) rig.herir(-1, 1.5);
        if (ts[k] > prev) stepRig(rig, ts[k] - prev, { metros: 0, dirX: 1 });
        prev = ts[k];
        if (k === 0) glRenderer.render(sc, cam);
        const x0 = k * cw;
        await renderAndCopy(sc, cam, ctx, x0, y0, cw, ch, cT, cB);
        const m = measureCanvasBounds(ctx, x0, y0, cT, cB, cw, ch);
        maxFig = Math.max(maxFig, m.figPx); maxBelow = Math.max(maxBelow, m.belowPx); if (!m.hasLine) noLine++;
        label(ctx, k === 0 ? 'reposo' : 'impacto +' + ts[k].toFixed(2) + 's', x0 + 6, y0 + ch - 24, 'rgba(0,0,0,0.62)', '#e6eef9', 12);
      }
      await logMsg(spec.id + ' [golpe] figPx=' + maxFig + ' belowPx=' + maxBelow + ' noLine=' + noLine);
      rig.dispose();
    },
  });

  // 4. Aturdido
  filas.push({
    nom: 'Aturdido (postura quebrada)',
    color: '#d4b4ff',
    renderRow: async (ctx, y0) => {
      const rig = new BichoRig(spec.id);
      const me = new THREE.Mesh(rig.geometry, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
      const sc = makeScene(me);
      stepRig(rig, 0.4, { metros: 0, dirX: 1 });
      const ts = [0.0, 0.15, 0.35, 0.65, 1.05, 1.45];
      let prev = 0;
      let maxFig = 0, maxBelow = 0, noLine = 0;
      for (let k = 0; k < 6; k++) {
        if (ts[k] > prev) stepRig(rig, ts[k] - prev, { metros: 0, dirX: 1, aturdido: k >= 1 });
        prev = ts[k];
        if (k === 0) glRenderer.render(sc, cam);
        const x0 = k * cw;
        await renderAndCopy(sc, cam, ctx, x0, y0, cw, ch, cT, cB);
        const m = measureCanvasBounds(ctx, x0, y0, cT, cB, cw, ch);
        maxFig = Math.max(maxFig, m.figPx); maxBelow = Math.max(maxBelow, m.belowPx); if (!m.hasLine) noLine++;
        label(ctx, k === 0 ? 'entra' : 't=' + ts[k].toFixed(2) + 's', x0 + 6, y0 + ch - 24, 'rgba(0,0,0,0.62)', '#e6eef9', 12);
      }
      await logMsg(spec.id + ' [aturdido] figPx=' + maxFig + ' belowPx=' + maxBelow + ' noLine=' + noLine);
      rig.dispose();
    },
  });

  // 5..7 Ataques
  for (const atq of spec.ataques) {
    filas.push({
      nom: atq.label,
      color: '#ff9e8a',
      renderRow: async (ctx, y0) => {
        const rig = new BichoRig(spec.id);
        const me = new THREE.Mesh(rig.geometry, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
        if (atq.quedaOffset) me.position.x = atq.quedaOffset;
        const sc = makeScene(me);
        stepRig(rig, 0.5, { metros: 0, dirX: 1 });
        rig.preparar(atq.clip, atq.aviso);
        let prev = 0, soltado = false;
        let maxFig = 0, maxBelow = 0, noLine = 0;
        for (let k = 0; k < 6; k++) {
          const tgt = atq.tiempos[k];
          // Avanza en pasos finos y suelta justo en atq.aviso
          while (prev < tgt - 1e-5) {
            const step = Math.min(0.016, tgt - prev);
            if (!soltado && prev + step >= atq.aviso - 1e-5) {
              const before = atq.aviso - prev;
              if (before > 1e-5) stepRig(rig, before, { metros: 0, dirX: 1 });
              rig.soltar();
              soltado = true;
              const rem = prev + step - atq.aviso;
              if (rem > 1e-5) stepRig(rig, rem, { metros: 0, dirX: 1 });
            } else {
              stepRig(rig, step, { metros: 0, dirX: 1 });
            }
            prev += step;
          }
          if (k === 0) glRenderer.render(sc, cam);
          const x0 = k * cw;
          await renderAndCopy(sc, cam, ctx, x0, y0, cw, ch, cT, cB);
          const m = measureCanvasBounds(ctx, x0, y0, cT, cB, cw, ch);
          maxFig = Math.max(maxFig, m.figPx); maxBelow = Math.max(maxBelow, m.belowPx); if (!m.hasLine) noLine++;
          label(ctx, atq.tags[k] + ' (' + tgt.toFixed(2) + 's)', x0 + 6, y0 + ch - 24, 'rgba(0,0,0,0.62)', '#e6eef9', 12);
        }
        await logMsg(spec.id + ' [' + atq.clip + '] figPx=' + maxFig + ' belowPx=' + maxBelow + ' noLine=' + noLine);
        rig.dispose();
      },
    });
  }

  // Renderiza la lamina completa (6 columnas x 7 filas)
  const cv = document.createElement('canvas');
  cv.width = 6 * cw;
  cv.height = HDR + filas.length * ch;
  const ctx = cv.getContext('2d')!;
  ctx.fillStyle = '#4c5563';
  ctx.fillRect(0, 0, cv.width, cv.height);
  label(ctx, spec.titulo, 12, 9, 'rgba(15,20,28,0.88)', '#f5e7c4', 18);

  for (let fi = 0; fi < filas.length; fi++) {
    const y0 = HDR + fi * ch;
    await filas[fi].renderRow(ctx, y0);
    // Separador sutil entre celdas
    ctx.fillStyle = 'rgba(20,24,32,0.35)';
    for (let k = 1; k < 6; k++) ctx.fillRect(k * cw, y0, 1, ch);
    ctx.fillRect(0, y0, cv.width, 2);
    label(ctx, filas[fi].nom, 10, y0 + 8, 'rgba(12,16,22,0.80)', filas[fi].color, 14);
  }
  await postBin(spec.id + '.png', cv);

  // =========================================================================
  // GIF (~10 s, todas las animaciones seguidas, < 3 MB)
  // =========================================================================
  const GW = 420, GH = 368;
  const gcv = document.createElement('canvas');
  gcv.width = GW; gcv.height = GH;
  const gctx = gcv.getContext('2d')!;
  glRenderer.setSize(GW, GH);
  const gT = cT * 1.04, gB = cB * 1.05;
  const camG = new THREE.OrthographicCamera(cL * 1.15, cR * 1.15, gT, gB, -5, 5);
  const rigG = new BichoRig(spec.id);
  const meG = new THREE.Mesh(rigG.geometry, new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
  const scG = makeScene(meG);
  stepRig(rigG, 0.5, { metros: 0, dirX: 1 });
  glRenderer.render(scG, camG);

  const andaFrames: HTMLCanvasElement[] = [];
  const fps = 12, dt = 1 / fps;
  // Secuencia total: 120 cuadros a 12 fps = 10.00 s
  // 0..13  (1.17s): quieto
  // 14..35 (1.83s): andar
  // 36..47 (1.00s): golpe recibido
  // 48..62 (1.25s): aturdido
  // 63..81 (1.58s): ataque 1
  // 82..100 (1.58s): ataque 2
  // 101..119 (1.58s): ataque 3
  const N_FR = 120;
  for (let fr = 0; fr < N_FR; fr++) {
    let estadoTxt = 'Quieto';
    let metros = 0;
    let aturdido = false;
    let colTag = '#d8ecff';

    if (fr < 14) {
      estadoTxt = '1. Quieto';
    } else if (fr < 36) {
      estadoTxt = '2. Andar';
      colTag = '#9ee8c4';
      metros = rigG.lib.veloz * 0.88 * dt;
    } else if (fr < 48) {
      estadoTxt = '3. Golpe recibido';
      colTag = '#ffd280';
      if (fr === 37) rigG.herir(-1, 1.5);
    } else if (fr < 63) {
      estadoTxt = '4. Aturdido';
      colTag = '#d4b4ff';
      aturdido = true;
    } else {
      const idx = fr < 82 ? 0 : fr < 101 ? 1 : 2;
      const start = idx === 0 ? 63 : idx === 1 ? 82 : 101;
      const localFr = fr - start;
      const atq = spec.ataques[idx];
      const avisoFr = Math.max(2, Math.round(atq.aviso * fps));
      if (localFr === 0) {
        if (atq.quedaOffset) meG.position.x = atq.quedaOffset;
        else meG.position.x = 0;
        rigG.preparar(atq.clip, atq.aviso);
      }
      if (localFr === avisoFr) rigG.soltar();
      if (localFr === 18 && rigG.avance !== 0) rigG.avance = 0;
      estadoTxt = (5 + idx) + '. ' + atq.label + (localFr < avisoFr ? ' [AVISO]' : ' [GOLPE]');
      colTag = localFr < avisoFr ? '#ffe082' : '#ff8a75';
    }
    if (fr === 36 || fr === 48 || fr === 63) meG.position.x = 0;

    stepRig(rigG, dt, { metros, dirX: 1, aturdido });
    await renderAndCopy(scG, camG, gctx, 0, 0, GW, GH, gT, gB);
    label(gctx, spec.id.replace('_', ' ').toUpperCase() + '  |  t=' + (fr * dt).toFixed(2) + 's', 8, 8, 'rgba(12,16,22,0.84)', '#f5e7c4', 12);
    label(gctx, estadoTxt, 8, GH - 26, 'rgba(12,16,22,0.84)', colTag, 12);
    await postBin('_frames/' + spec.id + '_' + String(fr).padStart(3, '0') + '.png', gcv);
    if (fr >= 18 && fr < 26) {
      const snap = document.createElement('canvas');
      snap.width = 300; snap.height = 263;
      snap.getContext('2d')!.drawImage(gcv, 0, 0, 300, 263);
      andaFrames.push(snap);
    }
  }
  rigG.dispose();
  return andaFrames;
}

(async () => {
  try {
    const allAnda: HTMLCanvasElement[][] = [];
    for (const s of SPECS) {
      if (FILTRO === 'todo' || FILTRO === s.id || s.id.includes(FILTRO)) {
        allAnda.push(await renderSpec(s));
      }
    }
    if (allAnda.length === 3 && allAnda.every((a) => a.length === 8)) {
      const acv = document.createElement('canvas');
      acv.width = 300 * 8;
      acv.height = 263 * 3;
      const actx = acv.getContext('2d')!;
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 8; c++) {
          actx.drawImage(allAnda[r][c], c * 300, r * 263);
        }
      }
      await postBin('_anda.png', acv);
    }
    await fetch('/done', { method: 'POST' });
  } catch (err) {
    await fetch('/err?msg=' + encodeURIComponent(String(err && (err as Error).stack || err)), { method: 'POST' });
  }
})();
`;

const js = buildSync({
  stdin: { contents: cliente, resolveDir: ROOT, loader: 'ts' },
  bundle: true,
  write: false,
  format: 'iife',
}).outputFiles[0].text;

const html = `<!doctype html><body style="margin:0;background:#586272"><script>navigator.getGamepads=()=>[];var FILTRO=${JSON.stringify(FILTRO)};</script><script>${js.replaceAll('</script', '<\\/script')}</script></body>`;

let doneResolve, doneReject;
const doneP = new Promise((ok, mal) => { doneResolve = ok; doneReject = mal; });

const srv = http.createServer((req, res) => {
  const u = new URL(req.url || '/', 'http://127.0.0.1');
  if (u.pathname === '/' || u.pathname === '/subjefes.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(html);
    return;
  }
  if (u.pathname === '/log' && req.method === 'POST') {
    console.log('[CHECK]', u.searchParams.get('msg') || '');
    res.writeHead(200); res.end('ok'); return;
  }
  if (u.pathname === '/save' && req.method === 'POST') {
    const name = u.searchParams.get('name') || '';
    const dst = path.resolve(DIR, name);
    if (!dst.startsWith(DIR)) { res.writeHead(403); res.end(); return; }
    mkdirSync(path.dirname(dst), { recursive: true });
    const chunks = [];
    req.on('data', (c) => chunks.push(c));
    req.on('end', () => {
      writeFileSync(dst, Buffer.concat(chunks));
      res.writeHead(200); res.end('ok');
    });
    return;
  }
  if (u.pathname === '/done') { res.writeHead(200); res.end('ok'); doneResolve(); return; }
  if (u.pathname === '/err') { res.writeHead(200); res.end('err'); doneReject(new Error(u.searchParams.get('msg') || 'browser error')); return; }

  const f = path.resolve(ROOT, u.pathname.replace(/^\/+/, ''));
  if (!f.startsWith(ROOT) || !existsSync(f)) { res.writeHead(404); res.end(); return; }
  const ct = f.endsWith('.png') ? 'image/png' : f.endsWith('.webp') ? 'image/webp' : 'application/octet-stream';
  res.writeHead(200, { 'Content-Type': ct });
  res.end(readFileSync(f));
});

await new Promise((r) => srv.listen(0, '127.0.0.1', r));
const { port } = srv.address();
const prof = path.join(DIR, `_chrome_${process.pid}`);
const ch = spawn('google-chrome', [
  '--headless=new', '--no-first-run', '--disable-extensions',
  `--user-data-dir=${prof}`, '--ignore-gpu-blocklist', '--use-angle=gl',
  '--window-size=640,480', `http://127.0.0.1:${port}/subjefes.html`,
], { stdio: 'ignore' });

try {
  await Promise.race([
    doneP,
    new Promise((_, mal) => setTimeout(() => mal(new Error('Timeout render_subjefes (120s)')), 120000)),
  ]);
} finally {
  try { ch.kill('SIGKILL'); } catch {}
  srv.close();
  rmSync(prof, { recursive: true, force: true, maxRetries: 4 });
}

function makeGif(id, fps = 15) {
  const pat = path.join(FRAMES, `${id}_%03d.png`);
  if (!existsSync(path.join(FRAMES, `${id}_000.png`))) return;
  const out = path.join(DIR, `${id}.gif`);
  execFileSync('ffmpeg', [
    '-y', '-loglevel', 'error', '-framerate', String(fps), '-i', pat,
    '-vf', 'split[s0][s1];[s0]palettegen=max_colors=128:stats_mode=diff[p];[s1][p]paletteuse=dither=bayer:bayer_scale=2',
    '-loop', '0', out,
  ]);
  const kb = (statSync(out).size / 1024).toFixed(1);
  console.log(`GIF generado: ${out} (${kb} KB)`);
}

for (const id of ['garza_blanca', 'mastin_brasas', 'confesor_pendulo']) {
  if (FILTRO === 'todo' || FILTRO === id || id.includes(FILTRO)) makeGif(id, 12);
}
console.log('render_subjefes terminado OK');
