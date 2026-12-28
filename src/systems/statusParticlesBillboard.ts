import * as THREE from 'three';
import { BILLBOARD_VERTEX_SHADER, BILLBOARD_FRAGMENT_SHADER } from './statusParticlesShaders';
import { ATLAS_FORMAS } from './formas';

const _cStart = new THREE.Color();
const _cMid = new THREE.Color();
const _cEnd = new THREE.Color();
const _cOut = new THREE.Color();

export function createBillboardLayer(
  count: number,
  additive: boolean
): {
  mesh: THREE.Mesh;
  geo: THREE.InstancedBufferGeometry;
  mat: THREE.ShaderMaterial;
  offsets: Float32Array;
  colors: Float32Array;
  params: Float32Array;
  formas: Float32Array;
  extras: Float32Array;
} {
  const baseQuad = new THREE.PlaneGeometry(1, 1);
  const geo = new THREE.InstancedBufferGeometry();
  geo.index = baseQuad.index;
  geo.attributes.position = baseQuad.attributes.position;
  geo.attributes.uv = baseQuad.attributes.uv;
  geo.instanceCount = count;

  const offsets = new Float32Array(count * 3);
  const colors = new Float32Array(count * 4);
  const params = new Float32Array(count * 3);
  const formas = new Float32Array(count);
  const extras = new Float32Array(count * 3);

  const offsetAttr = new THREE.InstancedBufferAttribute(offsets, 3);
  offsetAttr.setUsage(THREE.DynamicDrawUsage);
  const colorAttr = new THREE.InstancedBufferAttribute(colors, 4);
  colorAttr.setUsage(THREE.DynamicDrawUsage);
  const paramAttr = new THREE.InstancedBufferAttribute(params, 3);
  paramAttr.setUsage(THREE.DynamicDrawUsage);
  const formaAttr = new THREE.InstancedBufferAttribute(formas, 1);
  formaAttr.setUsage(THREE.DynamicDrawUsage);
  const extraAttr = new THREE.InstancedBufferAttribute(extras, 3);
  extraAttr.setUsage(THREE.DynamicDrawUsage);

  geo.setAttribute('aOffset', offsetAttr);
  geo.setAttribute('aColor', colorAttr);
  geo.setAttribute('aParams', paramAttr);
  geo.setAttribute('aForma', formaAttr);
  geo.setAttribute('aExtra', extraAttr);

  const mat = new THREE.ShaderMaterial({
    uniforms: {
      uFormas: { value: ATLAS_FORMAS },
      uAditivo: { value: additive ? 1 : 0 },
    },
    vertexShader: BILLBOARD_VERTEX_SHADER,
    fragmentShader: BILLBOARD_FRAGMENT_SHADER,
    transparent: true,
    depthWrite: false,
    side: THREE.DoubleSide,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });

  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = additive ? 11 : 10;

  return { mesh, geo, mat, offsets, colors, params, formas, extras };
}

/**
 * Reusable 2-layer billboarded pixel-art status particle rig (mirroring Godot GPUParticles3D):
 * - Layer 1 (Base): Alpha-blended 4-frame pixel-art flame/wisp flipbook with Color Ramp & scale curve.
 * - Layer 2 (Sparks): Additive-blended pixel-art embers/crystals for active shimmer & damage tick bursts.
 * Attached as a child of a character/enemy/boss Group for true local_coords tracking.
 */
