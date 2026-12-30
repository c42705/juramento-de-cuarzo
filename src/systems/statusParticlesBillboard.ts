import * as THREE from 'three';
import { BILLBOARD_VERTEX_SHADER, BILLBOARD_FRAGMENT_SHADER } from './statusParticlesShaders';
import { ATLAS_FORMAS } from './formas';

export interface BillboardLayer {
  mesh: THREE.Mesh;
  geo: THREE.InstancedBufferGeometry;
  mat: THREE.ShaderMaterial;
  offsets: Float32Array;
  colors: Float32Array;
  params: Float32Array;
  formas: Float32Array;
  extras: Float32Array;
  count: number;
  additive: boolean;
}

const BASE_QUAD = new THREE.PlaneGeometry(1, 1);
BASE_QUAD.userData.shared = true;

function creaMat(additive: boolean): THREE.ShaderMaterial {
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
    forceSinglePass: true,
    blending: additive ? THREE.AdditiveBlending : THREE.NormalBlending,
  });
  mat.userData.shared = true;
  return mat;
}

// Materiales compartidos entre todos los rigs: evita decodificar/cambiar shaders por enemigo
const BASE_MAT = creaMat(false);
const SPARK_MAT = creaMat(true);

// Pool de capas InstancedBufferGeometry por tamaño y mezcla (cero geometrias nuevas al reponer enemigos)
const poolCapas = new Map<string, BillboardLayer[]>();
const MAX_POOL_POR_CLAVE = 40;

export function materialesEstadoCompartidos(): THREE.ShaderMaterial[] {
  return [BASE_MAT, SPARK_MAT];
}

export function capasEstadoPrecalentar(cantidadEnemigos = 12): BillboardLayer[] {
  const capas: BillboardLayer[] = [];
  for (let i = 0; i < cantidadEnemigos; i++) {
    capas.push(createBillboardLayer(18, false));
    capas.push(createBillboardLayer(8, true));
  }
  return capas;
}

export function createBillboardLayer(
  count: number,
  additive: boolean
): BillboardLayer {
  const clave = `${count}:${additive ? 1 : 0}`;
  const bucket = poolCapas.get(clave);
  if (bucket && bucket.length > 0) {
    const reutilizada = bucket.pop()!;
    reutilizada.mesh.visible = true;
    return reutilizada;
  }

  const geo = new THREE.InstancedBufferGeometry();
  geo.index = BASE_QUAD.index;
  geo.attributes.position = BASE_QUAD.attributes.position;
  geo.attributes.uv = BASE_QUAD.attributes.uv;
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

  const mat = additive ? SPARK_MAT : BASE_MAT;
  const mesh = new THREE.Mesh(geo, mat);
  mesh.frustumCulled = false;
  mesh.renderOrder = additive ? 11 : 10;

  return { mesh, geo, mat, offsets, colors, params, formas, extras, count, additive };
}

export function liberaBillboardLayer(layer: BillboardLayer): void {
  layer.params.fill(0);
  (layer.geo.getAttribute('aParams') as THREE.InstancedBufferAttribute).needsUpdate = true;
  layer.mesh.visible = false;
  const clave = `${layer.count}:${layer.additive ? 1 : 0}`;
  let bucket = poolCapas.get(clave);
  if (!bucket) {
    bucket = [];
    poolCapas.set(clave, bucket);
  }
  if (bucket.length < MAX_POOL_POR_CLAVE) {
    bucket.push(layer);
  } else {
    layer.geo.dispose();
  }
}

/**
 * Reusable 2-layer billboarded pixel-art status particle rig (mirroring Godot GPUParticles3D):
 * - Layer 1 (Base): Alpha-blended 4-frame pixel-art flame/wisp flipbook with Color Ramp & scale curve.
 * - Layer 2 (Sparks): Additive-blended pixel-art embers/crystals for active shimmer & damage tick bursts.
 * Attached as a child of a character/enemy/boss Group for true local_coords tracking.
 */
