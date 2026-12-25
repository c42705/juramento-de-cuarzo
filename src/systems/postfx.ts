import * as THREE from 'three';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/addons/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

/**
 * Enhanced HD-2D Tilt-Shift Depth of Field (dual-ring 17-tap bokeh disc blur) + warm cinematic vignette.
 * Blurs the far top and near bottom bands of the isometric viewport while keeping
 * Sela's focal band razor-sharp, scaling dramatically with the user's DOF intensity setting.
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
    varying vec2 vUv;

    void main() {
      float dist = abs(vUv.y - uFocusY);
      float coc = smoothstep(uFocusBand, uFocusBand + 0.28, dist) * uBlurStrength;
      vec3 col;

      if (coc < 0.05) {
        col = texture2D(tDiffuse, vUv).rgb;
      } else {
        vec2 texel = (1.0 / max(uResolution, vec2(1.0))) * coc;

        // Dual-ring bokeh disc kernel (1 center + 8 inner ring + 8 outer ring = 17 taps)
        vec4 sum = texture2D(tDiffuse, vUv) * 0.16;

        // Inner ring (radius 0.45)
        vec2 r1 = texel * 0.45;
        vec2 r1d = r1 * 0.7071;
        sum += texture2D(tDiffuse, vUv + vec2( r1.x,  0.0)) * 0.065;
        sum += texture2D(tDiffuse, vUv + vec2(-r1.x,  0.0)) * 0.065;
        sum += texture2D(tDiffuse, vUv + vec2( 0.0,  r1.y)) * 0.065;
        sum += texture2D(tDiffuse, vUv + vec2( 0.0, -r1.y)) * 0.065;
        sum += texture2D(tDiffuse, vUv + vec2( r1d.x,  r1d.y)) * 0.065;
        sum += texture2D(tDiffuse, vUv + vec2(-r1d.x,  r1d.y)) * 0.065;
        sum += texture2D(tDiffuse, vUv + vec2( r1d.x, -r1d.y)) * 0.065;
        sum += texture2D(tDiffuse, vUv + vec2(-r1d.x, -r1d.y)) * 0.065;

        // Outer ring (radius 0.90, rotated 22.5 deg for smooth bokeh without ringing)
        vec2 r2 = texel * 0.90;
        sum += texture2D(tDiffuse, vUv + vec2( r2.x * 0.9239,  r2.y * 0.3827)) * 0.04;
        sum += texture2D(tDiffuse, vUv + vec2(-r2.x * 0.9239,  r2.y * 0.3827)) * 0.04;
        sum += texture2D(tDiffuse, vUv + vec2( r2.x * 0.9239, -r2.y * 0.3827)) * 0.04;
        sum += texture2D(tDiffuse, vUv + vec2(-r2.x * 0.9239, -r2.y * 0.3827)) * 0.04;
        sum += texture2D(tDiffuse, vUv + vec2( r2.x * 0.3827,  r2.y * 0.9239)) * 0.04;
        sum += texture2D(tDiffuse, vUv + vec2(-r2.x * 0.3827,  r2.y * 0.9239)) * 0.04;
        sum += texture2D(tDiffuse, vUv + vec2( r2.x * 0.3827, -r2.y * 0.9239)) * 0.04;
        sum += texture2D(tDiffuse, vUv + vec2(-r2.x * 0.3827, -r2.y * 0.9239)) * 0.04;

        col = sum.rgb;
      }

      // Subtle quartz storm crystalline haze tint
      if (uStormTint > 0.001) {
        col = mix(col, col * vec3(0.74, 0.98, 1.14) + vec3(0.012, 0.028, 0.04), uStormTint * 0.85); // enfria sin velar: los negros siguen negros
      }

      // Soft warm-dark cinematic vignette
      vec2 centered = (vUv - 0.5) * vec2(1.25, 1.0);
      float vig = 1.0 - smoothstep(0.42, 0.96, length(centered)) * uVignette;
      col *= vig;

      gl_FragColor = vec4(col, 1.0);
    }
  `,
};

export interface PostFxRig {
  composer: EffectComposer;
  dofPass: ShaderPass;
  bloomPass: UnrealBloomPass;
  setDofIntensity: (percent: number) => void;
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
  dofPass.uniforms.uResolution.value.set(width, height);
  dofPass.uniforms.uFocusY.value = 0.48;
  composer.addPass(dofPass);

  const outputPass = new OutputPass();
  composer.addPass(outputPass);

  const setDofIntensity = (percent: number): void => {
    const p = Math.max(0, Math.min(200, percent));
    const norm = p / 100; // 0.0 .. 2.0
    // Strong, unmistakable cinematic tilt-shift progression: 0 -> 0px, 100% -> 5.0px, 200% -> 11.5px
    dofPass.uniforms.uBlurStrength.value = norm <= 0.001 ? 0.0 : norm * 5.0 + norm * norm * 0.375;
    // Narrow the razor-sharp focal band slightly as DOF increases for stronger miniature diorama feel
    dofPass.uniforms.uFocusBand.value = Math.max(0.11, 0.23 - norm * 0.055);
  };

  setDofIntensity(120);

  return {
    composer,
    dofPass,
    bloomPass,
    setDofIntensity,
    resize(w: number, h: number) {
      composer.setSize(w, h);
      bloomPass.resolution.set(Math.max(1, Math.floor(w * 0.5)), Math.max(1, Math.floor(h * 0.5)));
      dofPass.uniforms.uResolution.value.set(w, h);
    },
  };
}
