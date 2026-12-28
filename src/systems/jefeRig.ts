import * as THREE from 'three';
import { HojaRig } from './hojaRig';
import { RUIDO } from './legendVfx';

/** Custodio cortado de sus hojas de referencia: varias vistas y un atlas por forma (la 4 es la Furia Abisal de Maren). */
export type JefeRig = HojaRig;
export const creaRig = (kind: string): JefeRig => new HojaRig(kind);
import { rutaAsset } from './rutas';

export const atlasJefe = (kind: string, forma: number): string => rutaAsset(`assets/jefes/${kind}_f${forma}.webp`);
export const atlasesJefe = (kind: string): string[] => (kind === 'maren' ? [1, 2, 3, 4] : [1, 2, 3]).map((f) => atlasJefe(kind, f));

/** Muerte: el cuerpo se vuelve ceniza y se deshace hacia donde sopla el viento. `t` va de 0 a 1; el frente sigue la misma formula que HojaRig.frente */
export interface Ceniza { t: { value: number }; viento: { value: number }; color: { value: THREE.Color } }
export const cenizaDe = (mat: THREE.Material): Ceniza => mat.userData.ceniza as Ceniza;

/** El cristal (claro y saturado) emite luz propia que late; el metal no. */
export function brilloCristal(mat: THREE.MeshStandardMaterial, uTime: { value: number }): void {
  const cz: Ceniza = (mat.userData.ceniza = { t: { value: 0 }, viento: { value: 1 }, color: { value: new THREE.Color(0xffa040) } });
  mat.onBeforeCompile = (s) => {
    s.uniforms.uTime = uTime;
    s.uniforms.uCeniza = cz.t;
    s.uniforms.uViento = cz.viento;
    s.uniforms.uAscua = cz.color;
    s.uniforms.uRuido = { value: RUIDO };
    s.vertexShader = 'varying vec3 vCen;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n vCen = position;');
    s.fragmentShader = 'uniform float uTime, uCeniza, uViento; uniform vec3 uAscua; uniform sampler2D uRuido; varying vec3 vCen;\n' + s.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      { vec3 q = diffuseColor.rgb; float hi = max(q.r, max(q.g, q.b)), lo = min(q.r, min(q.g, q.b));
        float k = smoothstep(0.3, 0.85, hi) * smoothstep(0.12, 0.42, hi - lo), l = dot(q, vec3(0.3, 0.55, 0.15));
        vec3 viva = max(vec3(0.0), mix(vec3(l), q, 1.75));
        diffuseColor.rgb = mix(q, viva * 0.55, k); // la luz calida no lava el color del cuarzo
        totalEmissiveRadiance += q * 0.2 + viva * k * (0.36 + 0.14 * sin(uTime * 2.6 + vMapUv.x * 40.0)); }
      if (uCeniza > 0.0) {
        vec2 g = floor(vCen.xy * 190.0) / 190.0 * 44.0, ip = floor(g), c = ip; float mejor = 9.0; // laminas irregulares, no cuadros
        for (int i = -1; i <= 1; i++) for (int j = -1; j <= 1; j++) { vec2 e = ip + vec2(float(i), float(j)); e += texture2D(uRuido, (e + 0.5) / 64.0).rg; float q = dot(e - g, e - g); if (q < mejor) { mejor = q; c = e; } }
        c /= 44.0;
        float n = texture2D(uRuido, c * 0.22).r * 0.55 + texture2D(uRuido, c * 0.7 + 0.31).r * 0.3 + texture2D(uRuido, c * 1.875 + 0.13).r * 0.15;
        float d = 0.62 - 0.42 * uViento * c.x - 0.42 * (c.y - 0.35) + (n - 0.5) * 0.55 - (uCeniza * 1.6 - 0.2);
        if (d < 0.0) discard;
        float gris = (1.0 - smoothstep(0.12, 0.62, d)) * smoothstep(0.11, 0.22, uCeniza), borde = 1.0 - smoothstep(0.0, 0.035, d), grieta = (1.0 - smoothstep(0.0, 0.025, abs(n - 0.5))) * (1.0 - smoothstep(0.05, 0.4, d));
        float l = dot(diffuseColor.rgb, vec3(0.35, 0.5, 0.15));
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.13, 0.125, 0.13) + l * vec3(0.5, 0.48, 0.47), gris);
        totalEmissiveRadiance = totalEmissiveRadiance * (1.0 - gris) + uAscua * (borde * 1.5 + grieta * 0.7) / (0.6 + dot(uAscua, vec3(0.35, 0.8, 0.35)));
      }`);
  };
  mat.customProgramCacheKey = () => 'cristal-ceniza';
}
