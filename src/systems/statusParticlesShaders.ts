import { GLSL_FORMAS } from './formas';

export const BILLBOARD_VERTEX_SHADER = `
  attribute vec3 aOffset;
  attribute vec4 aColor;
  attribute vec3 aParams; // x = escala, y = giro (rad), z = vida (0-1)
  attribute float aForma;
  attribute vec3 aExtra; // x = semilla, y = giro, z = brillo

  varying vec2 vUv;
  varying vec4 vColor;
  varying float vForma;
  varying float vVida;
  varying float vAng;
  varying float vGiro;
  varying float vBrillo;
  varying float vSeed;

  void main() {
    float scale = aParams.x;
    float rot = aParams.y;
    vUv = uv;
    vColor = aColor;
    vForma = aForma;
    vVida = aParams.z;
    vAng = rot;
    vGiro = aExtra.y;
    vBrillo = aExtra.z;
    vSeed = fract(aExtra.x);
    if (scale <= 0.0001) {
      gl_Position = vec4(2.0, 2.0, 2.0, 1.0);
      return;
    }
    float c = cos(rot);
    float s = sin(rot);
    vec2 localPos = vec2(position.x * c - position.y * s, position.x * s + position.y * c) * scale;
    vec4 mvCenter = modelViewMatrix * vec4(aOffset, 1.0);
    mvCenter.xy += localPos;
    gl_Position = projectionMatrix * mvCenter;
  }
`;

export const BILLBOARD_FRAGMENT_SHADER = `
  uniform float uAditivo;
  varying vec2 vUv;
  varying vec4 vColor;
  varying float vForma;
  varying float vVida;
  varying float vAng;
  varying float vGiro;
  varying float vBrillo;
  varying float vSeed;
  ${GLSL_FORMAS}
  void main() {
    float cod = floor(vForma + 0.5);
    vec2 q = vec2(vUv.x, 1.0 - vUv.y);
    if (cod < 50.0) {
      vec2 fg = figura(cod, q, vAng);
      if (fg.y < 0.02) discard;
      vec3 col = (vColor.rgb * (0.35 + 0.75 * fg.x) + vColor.rgb * liso(0.7, 1.0, fg.x) * 0.5) * vBrillo;
      gl_FragColor = vec4(col, fg.y * vColor.a);
    } else {
      vec2 fw = formaLisa(cod - 100.0, q * 2.0 - 1.0, vVida, vSeed, vAng, vGiro, vVida * vGiro);
      if (fw.x + fw.y < 0.004) discard;
      vec3 raw = (vColor.rgb * (fw.x * 0.9) + vec3(1.0) * fw.y) * vBrillo;
      float inten = clamp(fw.x * 0.9 + fw.y, 0.0, 1.0);
      float a = clamp(inten * vColor.a, 0.0, 1.0);
      gl_FragColor = vec4(uAditivo > 0.5 ? raw : raw / max(inten, 0.001), a);
    }
  }
`;
