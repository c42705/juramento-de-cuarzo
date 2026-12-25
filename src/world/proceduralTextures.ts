import * as THREE from 'three';

export interface ProceduralPropTextures {
  wood: THREE.CanvasTexture;
  bark: THREE.CanvasTexture;
  foliage: THREE.CanvasTexture;
  slateRoof: THREE.CanvasTexture;
  awning: THREE.CanvasTexture;
  boulder: THREE.CanvasTexture;
  crystal: THREE.CanvasTexture;
  iron: THREE.CanvasTexture;
}

function makeCanvas(size = 128): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  return { canvas, ctx };
}

function finalizeTex(canvas: HTMLCanvasElement, repeatX = 1, repeatY = 1): THREE.CanvasTexture {
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.magFilter = THREE.NearestFilter;
  tex.minFilter = THREE.LinearMipmapLinearFilter;
  tex.needsUpdate = true;
  return tex;
}

function seededRand(seed: number): () => number {
  let s = seed % 2147483647;
  if (s <= 0) s += 2147483646;
  return () => {
    s = (s * 16807) % 2147483647;
    return (s - 1) / 2147483646;
  };
}

/**
 * Generates handcrafted pixel-art / diorama procedural textures for all 3D world props
 * (wood planks, pine bark, dappled pine needles, slate tiles, woven merchant awning,
 * mossy basalt boulders, faceted crystal veins, and forged dark iron).
 */
export function createProceduralPropTextures(): ProceduralPropTextures {
  // 1. Weathered Wood Planks (fences, well posts, market counter)
  const wood = (() => {
    const { canvas, ctx } = makeCanvas(128);
    const rand = seededRand(101);
    ctx.fillStyle = '#4e3724';
    ctx.fillRect(0, 0, 128, 128);
    // Horizontal planks
    const plankH = 32;
    for (let py = 0; py < 128; py += plankH) {
      const shade = Math.floor((rand() - 0.5) * 16);
      ctx.fillStyle = `rgb(${78 + shade}, ${55 + Math.floor(shade * 0.7)}, ${36 + Math.floor(shade * 0.5)})`;
      ctx.fillRect(0, py, 128, plankH - 2);
      // Grain lines
      for (let g = 0; g < 18; g++) {
        const gy = py + Math.floor(rand() * (plankH - 3));
        ctx.fillStyle = rand() > 0.5 ? 'rgba(30,18,10,0.28)' : 'rgba(130,96,64,0.18)';
        ctx.fillRect(0, gy, 128, 1 + Math.floor(rand() * 2));
      }
      // Plank seam
      ctx.fillStyle = '#25180e';
      ctx.fillRect(0, py + plankH - 2, 128, 2);
      // Wood knots & nail studs
      const nx = 16 + Math.floor(rand() * 96);
      ctx.fillStyle = '#2c1d12';
      ctx.fillRect(nx, py + 8, 6, 4);
      ctx.fillStyle = '#1f2228';
      ctx.fillRect(8, py + 6, 3, 3);
      ctx.fillRect(116, py + 6, 3, 3);
    }
    return finalizeTex(canvas, 1, 1);
  })();

  // 2. Furrowed Pine Bark
  const bark = (() => {
    const { canvas, ctx } = makeCanvas(128);
    const rand = seededRand(202);
    ctx.fillStyle = '#3c2a1d';
    ctx.fillRect(0, 0, 128, 128);
    for (let x = 0; x < 128; x += 6) {
      const ridge = rand() > 0.4;
      ctx.fillStyle = ridge ? '#4e3727' : '#281b12';
      ctx.fillRect(x, 0, 4 + Math.floor(rand() * 3), 128);
    }
    for (let i = 0; i < 160; i++) {
      const x = Math.floor(rand() * 124);
      const y = Math.floor(rand() * 120);
      ctx.fillStyle = rand() > 0.5 ? 'rgba(22,14,9,0.45)' : 'rgba(98,74,52,0.24)';
      ctx.fillRect(x, y, 4, 8 + Math.floor(rand() * 12));
    }
    // Subtle moss flecks
    for (let i = 0; i < 24; i++) {
      ctx.fillStyle = 'rgba(54,78,52,0.42)';
      ctx.fillRect(Math.floor(rand() * 120), Math.floor(rand() * 120), 6, 4);
    }
    return finalizeTex(canvas, 1, 1);
  })();

  // 3. Layered Pine Foliage (dappled needles + ash-frost tips)
  const foliage = (() => {
    const { canvas, ctx } = makeCanvas(128);
    const rand = seededRand(303);
    ctx.fillStyle = '#1f3322';
    ctx.fillRect(0, 0, 128, 128);
    for (let row = 0; row < 128; row += 8) {
      for (let col = 0; col < 128; col += 8) {
        const v = rand();
        if (v < 0.35) ctx.fillStyle = '#28422b';
        else if (v < 0.72) ctx.fillStyle = '#335335';
        else if (v < 0.9) ctx.fillStyle = '#3f633e';
        else ctx.fillStyle = '#537352'; // ash-dusted needle highlight
        ctx.fillRect(col + (row % 16 === 0 ? 0 : 3), row, 7, 6);
        ctx.fillStyle = 'rgba(12, 20, 14, 0.38)';
        ctx.fillRect(col, row + 6, 8, 2);
      }
    }
    return finalizeTex(canvas, 2, 2);
  })();

  // 4. Overlapping Dark Slate Roof Shingles
  const slateRoof = (() => {
    const { canvas, ctx } = makeCanvas(128);
    const rand = seededRand(404);
    ctx.fillStyle = '#252b34';
    ctx.fillRect(0, 0, 128, 128);
    const tileH = 16;
    const tileW = 24;
    for (let row = 0; row < 8; row++) {
      const y = row * tileH;
      const offset = (row % 2) * (tileW / 2);
      for (let x = -tileW; x < 128 + tileW; x += tileW) {
        const d = Math.floor((rand() - 0.5) * 14);
        ctx.fillStyle = `rgb(${44 + d}, ${51 + d}, ${62 + d})`;
        ctx.fillRect(x + offset + 1, y + 1, tileW - 2, tileH - 3);
        ctx.fillStyle = 'rgba(165, 195, 220, 0.14)';
        ctx.fillRect(x + offset + 2, y + 2, tileW - 4, 2);
        ctx.fillStyle = '#14181e';
        ctx.fillRect(x + offset, y + tileH - 2, tileW, 2);
      }
    }
    return finalizeTex(canvas, 2, 2);
  })();

  // 5. Woven Merchant Awning Fabric (weathered burgundy-ochre stripes)
  const awning = (() => {
    const { canvas, ctx } = makeCanvas(128);
    const rand = seededRand(505);
    const stripeW = 16;
    for (let x = 0; x < 128; x += stripeW) {
      const even = (x / stripeW) % 2 === 0;
      ctx.fillStyle = even ? '#7a4834' : '#a88c66';
      ctx.fillRect(x, 0, stripeW, 128);
    }
    // Woven cloth crosshatch
    for (let y = 0; y < 128; y += 4) {
      ctx.fillStyle = y % 8 === 0 ? 'rgba(20,14,10,0.16)' : 'rgba(255,240,210,0.08)';
      ctx.fillRect(0, y, 128, 2);
    }
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = 'rgba(30,22,16,0.18)';
      ctx.fillRect(Math.floor(rand() * 124), Math.floor(rand() * 124), 4, 4);
    }
    return finalizeTex(canvas, 2, 1);
  })();

  // 6. Cracked Mossy Basalt Boulder
  const boulder = (() => {
    const { canvas, ctx } = makeCanvas(128);
    const rand = seededRand(606);
    ctx.fillStyle = '#53585e';
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 240; i++) {
      const x = Math.floor(rand() * 124);
      const y = Math.floor(rand() * 124);
      const w = 4 + Math.floor(rand() * 10);
      const h = 4 + Math.floor(rand() * 10);
      const v = rand();
      ctx.fillStyle =
        v < 0.35
          ? 'rgba(35,38,44,0.45)'
          : v < 0.75
          ? 'rgba(105,112,118,0.35)'
          : 'rgba(64,84,60,0.36)'; // moss patch
      ctx.fillRect(x, y, w, h);
    }
    // Cracks
    ctx.strokeStyle = 'rgba(20,22,26,0.65)';
    ctx.lineWidth = 2;
    for (let c = 0; c < 6; c++) {
      ctx.beginPath();
      let cx = rand() * 128;
      let cy = rand() * 128;
      ctx.moveTo(cx, cy);
      for (let s = 0; s < 4; s++) {
        cx += (rand() - 0.5) * 36;
        cy += (rand() - 0.5) * 36;
        ctx.lineTo(cx, cy);
      }
      ctx.stroke();
    }
    return finalizeTex(canvas, 1, 1);
  })();

  // 7. Faceted Quartz Crystal Veins
  const crystal = (() => {
    const { canvas, ctx } = makeCanvas(128);
    const rand = seededRand(707);
    const grad = ctx.createLinearGradient(0, 0, 128, 128);
    grad.addColorStop(0, '#d8f8ff');
    grad.addColorStop(0.5, '#8ad8eb');
    grad.addColorStop(1, '#4c9ab8');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 128, 128);
    for (let i = 0; i < 22; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(255,255,255,0.28)' : 'rgba(24,52,72,0.22)';
      ctx.beginPath();
      const x = rand() * 128;
      const y = rand() * 128;
      ctx.moveTo(x, y);
      ctx.lineTo(x + (rand() - 0.5) * 44, y + (rand() - 0.5) * 44);
      ctx.lineTo(x + (rand() - 0.5) * 44, y + (rand() - 0.5) * 44);
      ctx.closePath();
      ctx.fill();
    }
    return finalizeTex(canvas, 1, 1);
  })();

  // 8. Forged Dark Iron
  const iron = (() => {
    const { canvas, ctx } = makeCanvas(64);
    const rand = seededRand(808);
    ctx.fillStyle = '#242830';
    ctx.fillRect(0, 0, 64, 64);
    for (let i = 0; i < 120; i++) {
      ctx.fillStyle = rand() > 0.5 ? 'rgba(130,145,165,0.16)' : 'rgba(10,12,16,0.35)';
      ctx.fillRect(Math.floor(rand() * 62), Math.floor(rand() * 62), 3, 3);
    }
    return finalizeTex(canvas, 1, 1);
  })();

  return { wood, bark, foliage, slateRoof, awning, boulder, crystal, iron };
}
