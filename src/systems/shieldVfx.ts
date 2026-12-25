import * as THREE from 'three';

/** Escudo de cuarzo: casquete de celdas hexagonales que se forma, encaja golpes, se agrieta y estalla. */
export class ShieldVfx {
  readonly mesh: THREE.Mesh;
  private readonly u = {
    uTime: { value: 0 }, uForma: { value: 0 }, uRotura: { value: 0 }, uParry: { value: 0 }, uGrieta: { value: 0 },
    uGolpe: { value: new THREE.Vector2(0.5, 0.5) }, uOnda: { value: 9 }, uColor: { value: new THREE.Color(0x72e0ee) },
  };
  private yaw = 0;
  private activo = false;
  private roto = 0;

  constructor() {
    const g = new THREE.SphereGeometry(1.22, 36, 24, Math.PI - 1.15, 2.3, 0.62, 1.5);
    const m = new THREE.ShaderMaterial({
      uniforms: this.u, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending,
      vertexShader: `uniform float uRotura; varying vec2 vUv; varying float vBorde;
        void main(){ vUv = uv; vec3 n = normalize(normalMatrix * normal); vec3 p = position + normal * uRotura * 0.55; vec4 mv = modelViewMatrix * vec4(p, 1.0);
          vBorde = 1.0 - abs(dot(n, normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `uniform float uTime, uForma, uRotura, uParry, uGrieta, uOnda; uniform vec2 uGolpe; uniform vec3 uColor; varying vec2 vUv; varying float vBorde;
        float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
        void main(){
          vec2 p = vUv * vec2(9.0, 7.0), r = vec2(1.0, 1.732), a = mod(p, r) - r * 0.5, b = mod(p - r * 0.5, r) - r * 0.5, g = dot(a, a) < dot(b, b) ? a : b, id = p - g;
          vec2 q = abs(g); float hx = max(dot(q, normalize(vec2(1.0, 1.732))), q.x); float al = h(id), dist = length((id / vec2(9.0, 7.0) - 0.5) * vec2(1.0, 1.1));
          float nace = smoothstep(dist * 1.3 + al * 0.15, dist * 1.3 + al * 0.15 + 0.22, uForma * 1.3);
          float tam = 0.5 * nace * (1.0 - uRotura * (0.5 + al)); if (hx > tam) discard;
          float linea = smoothstep(tam - 0.085, tam - 0.015, hx), faceta = 0.10 + 0.13 * h(id + 3.0) + 0.05 * sin(uTime * 2.2 + al * 6.3);
          float onda = exp(-pow((length((vUv - uGolpe) * vec2(1.3, 1.0)) - uOnda * 1.5) * 9.0, 2.0)) * exp(-uOnda * 4.5);
          float gr = smoothstep(0.10, 0.0, abs(sin(p.x * 1.9 + sin(p.y * 2.7) * 1.6) * 0.5 + sin(p.y * 1.3 + p.x) * 0.3)) * step(al, uGrieta * 1.15);
          float brillo = linea * (0.42 + (1.0 - nace) * 1.3) + faceta * (0.55 + vBorde * 1.4) + onda * 2.6 + gr * 0.9 + uParry * (0.16 + linea * 1.1);
          float borde = smoothstep(0.0, 0.10, min(min(vUv.x, 1.0 - vUv.x), min(vUv.y, 1.0 - vUv.y)));
          vec3 c = mix(uColor, vec3(1.0, 0.83, 0.42), clamp(uParry, 0.0, 1.0)); c = mix(c, vec3(1.0, 0.42, 0.34), gr * 0.7);
          gl_FragColor = vec4(c * brillo * mix(0.55, 1.0, borde) * (1.0 - uRotura * uRotura), 1.0);
        }`,
    });
    this.mesh = new THREE.Mesh(g, m);
    this.mesh.position.y = 0.88;
    this.mesh.renderOrder = 26;
    this.mesh.visible = false;
    this.mesh.rotation.order = 'YXZ';
  }
  levantar(): void { this.activo = true; this.roto = 0; this.u.uForma.value = 0; this.u.uRotura.value = 0; this.u.uGrieta.value = 0; this.u.uOnda.value = 9; this.u.uParry.value = 0.55; }
  bajar(): void { this.activo = false; }
  /** El golpe llega por delante: onda desde el punto de impacto */
  golpe(postura: number): void { this.u.uGolpe.value.set(0.35 + Math.random() * 0.3, 0.4 + Math.random() * 0.25); this.u.uOnda.value = 0; this.u.uGrieta.value = 1 - postura / 100; }
  parry(): void { this.activo = false; this.roto = 0.42; this.u.uForma.value = 1; this.u.uParry.value = 0.7; this.u.uOnda.value = 0; this.u.uGolpe.value.set(0.5, 0.5); }
  romper(): void { this.activo = false; this.roto = 0.5; this.u.uParry.value = 0; this.u.uGrieta.value = 1; }
  /** dx, dz: direccion hacia la que protege */
  update(dt: number, dx: number, dz: number): void {
    const u = this.u; u.uTime.value += dt; u.uOnda.value += dt * 1.6;
    const meta = Math.atan2(-dz, dx); let d = meta - this.yaw; d = Math.atan2(Math.sin(d), Math.cos(d)); this.yaw += d * Math.min(1, dt * 14);
    this.mesh.rotation.y = this.yaw; this.mesh.position.x = Math.cos(this.yaw) * 0.12; this.mesh.position.z = -Math.sin(this.yaw) * 0.12;
    if (this.roto > 0) { this.roto = Math.max(0, this.roto - dt); u.uRotura.value = Math.min(1, u.uRotura.value + dt * 2.5); }
    else { u.uForma.value = Math.max(0, Math.min(1, u.uForma.value + (this.activo ? dt / 0.17 : -dt / 0.14))); u.uRotura.value = 0; u.uParry.value *= Math.exp(-6 * dt); }
    this.mesh.visible = this.roto > 0 || u.uForma.value > 0.02;
  }
}
