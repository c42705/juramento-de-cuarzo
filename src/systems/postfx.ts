import { t as _t } from '../i18n/index';
import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import type { PostFxLevel } from '../types';

const POSTFX_CLAVES = ['sistemas.postfx.no', 'sistemas.postfx.suave', 'sistemas.postfx.medio', 'sistemas.postfx.fuerte'];
export const POSTFX_NIVELES = new Proxy(['', '', '', ''], { get: (t, p) => (typeof p === 'string' && /^[0-3]$/.test(p) ? _t(POSTFX_CLAVES[Number(p)]) : Reflect.get(t, p)) }) as unknown as readonly [string, string, string, string];
const CHROMA_VALS = [0.0, 0.0018, 0.0036, 0.0064] as const;
const GRAIN_VALS = [0.0, 0.045, 0.095, 0.17] as const;

/**
 * Enhanced HD-2D Tilt-Shift Depth of Field (dual-ring 9-tap bokeh disc blur) + warm cinematic vignette,
 * con aberracion cromatica radial y grano monocromo opcionales en la misma pasada.
 */
const TiltShiftDOFShader = {
  uniforms: {
    tDiffuse: { value: null },
    uResolution: { value: new THREE.Vector2(1280, 720) },
    uFocusY: { value: 0.48 },
    uFocusBand: { value: 0.17 },
    uBlurStrength: { value: 5.4 },
    uVignette: { value: 0.36 },
    uStormTint: { value: 0.0 },
    uChroma: { value: 0.0 },
    uGrain: { value: 0.0 },
    uGrainSeed: { value: new THREE.Vector2(0, 0) },
  },
  vertexShader: /* glsl */ `
    varying vec2 vUv;
    void main() {
      vUv = uv;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
    }
  `,
  fragmentShader: /* glsl */ `
    uniform sampler2D tDiffuse;
    uniform vec2 uResolution;
    uniform float uFocusY;
    uniform float uFocusBand;
    uniform float uBlurStrength;
    uniform float uVignette;
    uniform float uStormTint;
    #ifdef USE_CHROMA
    uniform float uChroma;
    #endif
    #ifdef USE_GRAIN
    uniform float uGrain;
    uniform vec2 uGrainSeed;
    float grainHash(vec2 p) {
      vec3 p3 = fract(vec3(p.xyx) * 0.1031);
      p3 += dot(p3, p3.yzx + 33.33);
      return fract((p3.x + p3.y) * p3.z);
    }
    #endif
    varying vec2 vUv;

    void main() {
      float dist = abs(vUv.y - uFocusY);
      float coc = smoothstep(uFocusBand, uFocusBand + 0.28, dist) * uBlurStrength;
      vec3 col;

      if (coc < 0.05) {
        col = texture2D(tDiffuse, vUv).rgb;
      } else {
        vec2 texel = (1.0 / max(uResolution, vec2(1.0))) * coc;

        // Disco de 9 muestras: centro, 3 en el anillo interior y 5 en el exterior, en angulos que no caen sobre la rejilla de pixeles (si no, deja trama)
        vec4 sum = texture2D(tDiffuse, vUv) * 0.16;
        sum += texture2D(tDiffuse, vUv + texel * vec2(0.4016, 0.1228)) * 0.1733;
        sum += texture2D(tDiffuse, vUv + texel * vec2(-0.3072, 0.2864)) * 0.1733;
        sum += texture2D(tDiffuse, vUv + texel * vec2(-0.0945, -0.4092)) * 0.1733;
        sum += texture2D(tDiffuse, vUv + texel * vec2(0.6588, 0.5528)) * 0.0640;
        sum += texture2D(tDiffuse, vUv + texel * vec2(-0.3222, 0.7974)) * 0.0640;
        sum += texture2D(tDiffuse, vUv + texel * vec2(-0.8579, -0.0600)) * 0.0640;
        sum += texture2D(tDiffuse, vUv + texel * vec2(-0.2081, -0.8345)) * 0.0640;
        sum += texture2D(tDiffuse, vUv + texel * vec2(0.7293, -0.4557)) * 0.0640;

        col = sum.rgb;
      }

      #ifdef USE_CHROMA
        // Aberracion radial: nula en la zona central de Sela y creciente hacia bordes y esquinas
        vec2 delta = vUv - vec2(0.5, uFocusY);
        float distC = length(delta);
        float edge = smoothstep(0.14, 0.68, distC);
        float radial = edge * edge;
        if (radial > 0.0005) {
          vec2 shift = (delta / max(distC, 0.0001)) * (radial * uChroma);
          vec2 uvR = clamp(vUv + shift, vec2(0.001), vec2(0.999));
          vec2 uvB = clamp(vUv - shift, vec2(0.001), vec2(0.999));
          if (coc < 0.05) {
            col.r = texture2D(tDiffuse, uvR).r;
            col.b = texture2D(tDiffuse, uvB).b;
          } else {
            vec2 bOff = (1.0 / max(uResolution, vec2(1.0))) * coc * vec2(0.42, 0.32);
            col.r = 0.5 * (texture2D(tDiffuse, clamp(uvR + bOff, vec2(0.001), vec2(0.999))).r
                         + texture2D(tDiffuse, clamp(uvR - bOff, vec2(0.001), vec2(0.999))).r);
            col.b = 0.5 * (texture2D(tDiffuse, clamp(uvB + bOff, vec2(0.001), vec2(0.999))).b
                         + texture2D(tDiffuse, clamp(uvB - bOff, vec2(0.001), vec2(0.999))).b);
          }
        }
      #endif

      // Subtle quartz storm crystalline haze tint
      if (uStormTint > 0.001) {
        col = mix(col, col * vec3(0.74, 0.98, 1.14) + vec3(0.012, 0.028, 0.04), uStormTint * 0.85); // enfria sin velar: los negros siguen negros
      }

      // Soft warm-dark cinematic vignette
      vec2 centered = (vUv - 0.5) * vec2(1.25, 1.0);
      float vig = 1.0 - smoothstep(0.42, 0.96, length(centered)) * uVignette;
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>

      #ifdef USE_GRAIN
        // Grano monocromo animado con mascara de luminancia: cero en negros profundos
        float luma = dot(gl_FragColor.rgb, vec3(0.299, 0.587, 0.114));
        float mask = smoothstep(0.025, 0.20, luma) * (1.0 - 0.35 * smoothstep(0.75, 1.0, luma));
        if (mask > 0.001) {
          vec2 gp = floor(gl_FragCoord.xy) + uGrainSeed;
          float n = (grainHash(gp) + grainHash(gp + vec2(17.0, 31.0))) - 1.0;
          gl_FragColor.rgb = clamp(gl_FragColor.rgb + vec3(n * uGrain * mask), 0.0, 1.0);
        }
      #endif
    }
  `,
};

export interface PostFxRig {
  composer: EffectComposer;
  dofPass: ShaderPass;
  bloomPass: UnrealBloomPass;
  setDofIntensity: (percent: number) => void;
  setFilmGrain: (level: PostFxLevel) => void;
  setChromaticAberration: (level: PostFxLevel) => void;
  advanceGrain: (timeSec: number) => void;
  resize: (width: number, height: number) => void;
}

export function createPostFx(
  renderer: THREE.WebGLRenderer,
  scene: THREE.Scene,
  camera: THREE.Camera,
  width: number,
  height: number
): PostFxRig {
  const composer = new EffectComposer(renderer);
  const renderPass = new RenderPass(scene, camera);
  composer.addPass(renderPass);

  const bloomPass = new UnrealBloomPass(
    new THREE.Vector2(Math.max(1, Math.floor(width * 0.5)), Math.max(1, Math.floor(height * 0.5))),
    0.42, // crisp selective glow on hits, blocks, crystals, lanterns, and quest beacons
    0.48,
    0.82 // high threshold so terrain stays clean while impacts and crystals bloom
  );
  composer.addPass(bloomPass);

  const dofPass = new ShaderPass(TiltShiftDOFShader);
  dofPass.material.toneMapped = true;
  dofPass.uniforms.uResolution.value.set(width, height);
  dofPass.uniforms.uFocusY.value = 0.48;
  composer.addPass(dofPass);

  let grainOn = false;
  let chromaOn = false;
  let lastGrainTick = -1;

  const setDefine = (key: string, on: boolean): void => {
    const defs = dofPass.material.defines as Record<string, unknown>;
    if (on) {
      if (!(key in defs)) {
        defs[key] = 1;
        dofPass.material.needsUpdate = true;
      }
    } else if (key in defs) {
      delete defs[key];
      dofPass.material.needsUpdate = true;
    }
  };

  const setDofIntensity = (percent: number): void => {
    const p = Math.max(0, Math.min(200, percent));
    const norm = p / 100; // 0.0 .. 2.0
    // Strong, unmistakable cinematic tilt-shift progression: 0 -> 0px, 100% -> 5.0px, 200% -> 11.5px
    dofPass.uniforms.uBlurStrength.value = norm <= 0.001 ? 0.0 : norm * 5.0 + norm * norm * 0.375;
    // Narrow the razor-sharp focal band slightly as DOF increases for stronger miniature diorama feel
    dofPass.uniforms.uFocusBand.value = Math.max(0.11, 0.23 - norm * 0.055);
  };

  const setFilmGrain = (level: PostFxLevel): void => {
    const idx = Math.max(0, Math.min(3, Math.round(level))) as PostFxLevel;
    dofPass.uniforms.uGrain.value = GRAIN_VALS[idx];
    const nextOn = idx > 0;
    if (nextOn !== grainOn) {
      grainOn = nextOn;
      setDefine('USE_GRAIN', grainOn);
    }
  };

  const setChromaticAberration = (level: PostFxLevel): void => {
    const idx = Math.max(0, Math.min(3, Math.round(level))) as PostFxLevel;
    dofPass.uniforms.uChroma.value = CHROMA_VALS[idx];
    const nextOn = idx > 0;
    if (nextOn !== chromaOn) {
      chromaOn = nextOn;
      setDefine('USE_CHROMA', chromaOn);
    }
  };

  const advanceGrain = (timeSec: number): void => {
    if (!grainOn) return;
    // Cadencia cinematografica de 24 fps para el movimiento del grano
    const tick = Math.floor(timeSec * 24);
    if (tick === lastGrainTick) return;
    lastGrainTick = tick;
    dofPass.uniforms.uGrainSeed.value.set(
      ((tick * 0.754877666) % 1) * 512,
      ((tick * 0.569840291) % 1) * 512
    );
  };

  setDofIntensity(120);

  return {
    composer,
    dofPass,
    bloomPass,
    setDofIntensity,
    setFilmGrain,
    setChromaticAberration,
    advanceGrain,
    resize(w: number, h: number) {
      composer.setSize(w, h);
      bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
      dofPass.uniforms.uResolution.value.set(w, h);
    },
  };
}
