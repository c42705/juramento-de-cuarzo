import * as THREE from 'three';
import { FORMA, FORMAS_PARTICULA, daForma, resuelveForma } from './formas';

/** Radio del campo que deja el ascua: los enemigos no pasan de aqui */
export const RADIO_ASCUA = 2.7;
const PLUMAS = 34, ESTRELLAS = 30, N = PLUMAS + ESTRELLAS;
const RES_ORO = resuelveForma('chispa');
const COLOR = { pluma: new THREE.Color(0xfff6e2), dorada: new THREE.Color(0xffe2a0), estrella: new THREE.Color(0xffd77a), clara: new THREE.Color(0xd8f6ff) };
const sube = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

/** Resurreccion por el ascua: cae la luz, bajan plumas, suben estrellas, asoma el halo y queda un campo de fuerza. */
export class AscuaVfx {
  readonly group = new THREE.Group();
  private readonly u = { uT: { value: 0 }, uLuz: { value: 0 }, uCampo: { value: 0 } };
  private readonly rayo: THREE.Mesh;
  private readonly halo: THREE.Group;
  private readonly haloMat: THREE.MeshBasicMaterial;
  private readonly brilloMat: THREE.MeshBasicMaterial;
  private readonly cupula: THREE.Mesh;
  private readonly suelo: THREE.Mesh;
  private readonly puntos: THREE.Points;
  private readonly pos = new Float32Array(N * 3).fill(-99);
  private readonly col = new Float32Array(N * 3);
  private readonly vidas = new Float32Array(N).fill(1);
  private readonly datos = new Float32Array(N * 4);
  private readonly giros = new Float32Array(N);
  private readonly vels = new Float32Array(N * 3);
  private readonly dat: { x: number; z: number; y: number; v: number; f: number; t0: number; vida: number }[] = [];
  private t = -1;

  constructor() {
    const brilla = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide } as const;
    this.rayo = new THREE.Mesh(new THREE.PlaneGeometry(4.2, 11), new THREE.ShaderMaterial({
      ...brilla, uniforms: this.u,
      vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
      fragmentShader: `uniform float uT, uLuz; varying vec2 vUv;
        void main(){
          float x = (vUv.x - 0.5) * 2.0, y = vUv.y, ancho = mix(0.62, 0.34, y), d = abs(x) / ancho;
          float haz = exp(-d * d * 2.2), nucleo = exp(-d * d * 14.0) * 0.55;
          float vetas = 0.72 + 0.28 * sin(x / ancho * 9.0 + sin(uT * 0.9) * 1.4) * sin(x / ancho * 17.0 - uT * 1.3);
          float cae = smoothstep(1.0 - uLuz * 1.35, 1.0 - uLuz * 1.35 + 0.3, y); // la luz baja desde arriba
          float a = (haz * vetas + nucleo) * cae * smoothstep(0.0, 0.07, y) * smoothstep(1.0, 0.75, y) * smoothstep(0.0, 0.3, uLuz);
          gl_FragColor = vec4(mix(vec3(1.0, 0.66, 0.24), vec3(1.0, 0.90, 0.66), nucleo + 0.2 * haz) * a * 0.4, 1.0);
        }`,
    }));
    this.rayo.position.set(0, 5.4, -0.15);
    this.rayo.renderOrder = 9; // detras de Sela

    this.haloMat = new THREE.MeshBasicMaterial({ color: 0xffd070, ...brilla, opacity: 0 });
    this.brilloMat = new THREE.MeshBasicMaterial({ color: 0xff9a2a, ...brilla, opacity: 0 });
    this.halo = new THREE.Group();
    for (const [r, m] of [[0.03, this.haloMat], [0.085, this.brilloMat]] as const) {
      const aro = new THREE.Mesh(new THREE.TorusGeometry(0.36, r, 8, 36), m);
      aro.rotation.x = -Math.PI / 2; aro.renderOrder = 27; this.halo.add(aro);
    }

    const campo = (suelo: boolean): THREE.ShaderMaterial => new THREE.ShaderMaterial({
      ...brilla, uniforms: this.u,
      vertexShader: `varying vec2 vUv; varying float vB; varying float vY;
        void main(){ vUv = uv; vY = position.y; vec4 mv = modelViewMatrix * vec4(position, 1.0); vB = 1.0 - abs(dot(normalize(normalMatrix * normal), normalize(-mv.xyz))); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: suelo
        ? `uniform float uT, uCampo; varying vec2 vUv; void main(){ vec2 p = (vUv - 0.5) * 2.0; float r = length(p), g = atan(p.y, p.x);
            float aro = smoothstep(0.045, 0.0, abs(r - 0.93)), fino = smoothstep(0.02, 0.0, abs(r - 0.80)) * step(0.35, fract(g * 3.8197 + uT * 0.12));
            float luz = smoothstep(0.95, 0.0, r) * 0.10; gl_FragColor = vec4(vec3(1.0, 0.70, 0.28) * (aro * 0.5 + fino * 0.34 + luz * 0.5) * uCampo, 1.0); }`
        : `uniform float uT, uCampo; varying vec2 vUv; varying float vB; varying float vY; void main(){
            float onda = 0.5 + 0.5 * sin(vY * 5.0 - uT * 3.2); float b = pow(vB, 2.6);
            gl_FragColor = vec4(mix(vec3(1.0, 0.68, 0.28), vec3(1.0, 0.88, 0.62), b) * (b * 0.42 + onda * 0.014) * uCampo, 1.0); }`,
    });
    this.cupula = new THREE.Mesh(new THREE.SphereGeometry(RADIO_ASCUA, 40, 18, 0, Math.PI * 2, 0, Math.PI / 2), campo(false));
    this.cupula.scale.y = 0.95; this.cupula.renderOrder = 26;
    this.suelo = new THREE.Mesh(new THREE.PlaneGeometry(RADIO_ASCUA * 2.15, RADIO_ASCUA * 2.15), campo(true));
    this.suelo.rotation.x = -Math.PI / 2; this.suelo.position.y = 0.06; this.suelo.renderOrder = 8;

    const formas = new Float32Array(N), geo = new THREE.BufferGeometry();
    const cfgPluma = { forma: 'luz' as const, tamano: 1, brillo: 1, duracion: 1, cantidad: 1, giro: 1 };
    for (let i = 0; i < N; i++) {
      const pluma = i < PLUMAS, res = pluma ? { codigo: FORMA.pluma, cfg: cfgPluma, silueta: true } : RES_ORO;
      formas[i] = res.codigo;
      this.datos[i * 4] = Math.random(); this.datos[i * 4 + 1] = Math.random() * 6.283;
      this.datos[i * 4 + 2] = res.cfg.tamano; this.datos[i * 4 + 3] = res.cfg.brillo;
      this.giros[i] = pluma ? res.cfg.giro : res.cfg.giro;
      this.dat.push({ x: 0, y: 0, z: 0, v: 0, f: 0, t0: 0, vida: 1 });
    }
    geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3));
    geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3));
    geo.setAttribute('aForma', new THREE.BufferAttribute(formas, 1));
    geo.setAttribute('aVida', new THREE.BufferAttribute(this.vidas, 1));
    geo.setAttribute('aDatos', new THREE.BufferAttribute(this.datos, 4));
    geo.setAttribute('aGiro', new THREE.BufferAttribute(this.giros, 1));
    geo.setAttribute('aVel', new THREE.BufferAttribute(this.vels, 3));
    const mat = new THREE.PointsMaterial({ size: 0.66, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
    daForma(mat, true);
    this.puntos = new THREE.Points(geo, mat);
    this.puntos.frustumCulled = false; this.puntos.renderOrder = 28;
    this.group.add(this.rayo, this.halo, this.cupula, this.suelo, this.puntos);
    this.group.visible = false;
  }

  empieza(): void {
    this.t = 0;
    this.group.visible = true;
    const estrellas = Math.max(0, Math.min(ESTRELLAS, Math.round(ESTRELLAS * RES_ORO.cfg.cantidad)));
    for (let i = 0; i < N; i++) {
      const p = this.dat[i], g = Math.random() * 6.283, r = Math.sqrt(Math.random());
      p.f = Math.random() * 6.283;
      if (i < PLUMAS) { p.x = Math.cos(g) * r * 2.3; p.z = Math.sin(g) * r * 1.5; p.y = 4.2 + Math.random() * 2; p.v = 0.95 + Math.random() * 0.55; p.t0 = 0.25 + Math.random() * 2.2; p.vida = p.y / p.v + 0.5; }
      else if (i < PLUMAS + estrellas) { p.x = Math.cos(g) * r * 1.5; p.z = Math.sin(g) * r; p.y = 0.1; p.v = 1 + Math.random() * 0.9; p.t0 = 0.8 + Math.random() * 2.4; p.vida = (1.5 + Math.random() * 0.9) * RES_ORO.cfg.duracion; }
      else { p.x = 0; p.z = 0; p.y = 0; p.v = 0; p.t0 = 99; p.vida = 0.001; }
    }
  }

  apaga(): void { this.t = -1; this.group.visible = false; }

  /** campo: segundos que le quedan al campo de fuerza (o total mientras Sela aun se levanta) */
  update(dt: number, campo: number): void {
    if (this.t < 0) return;
    const t = (this.t += dt);
    this.u.uT.value = t;
    this.u.uLuz.value = sube(0, 0.55, t) * (1 - sube(2.5, 3.6, t));
    // el campo avisa antes de irse: late durante el ultimo segundo
    this.u.uCampo.value = sube(1.1, 1.8, t) * Math.min(1, campo * 4) * (campo < 1.1 ? 0.55 + 0.45 * Math.cos(campo * 18) : 1);
    const h = sube(1.2, 1.7, t) * (1 - sube(3.9, 4.8, t));
    this.haloMat.opacity = h; this.brilloMat.opacity = h * 0.4;
    this.halo.position.set(0, 2.2 + Math.sin(t * 2.4) * 0.03 + (1 - sube(1.2, 1.8, t)) * 0.5, 0.05);
    for (let i = 0; i < N; i++) {
      const p = this.dat[i], q = t - p.t0, k = i * 3;
      if (q < 0 || q > p.vida) { this.pos[k + 1] = -99; this.vidas[i] = 1; continue; }
      const pluma = i < PLUMAS, y = pluma ? Math.max(0.12, p.y - p.v * q) : p.y + p.v * q;
      this.vidas[i] = Math.min(1, Math.max(0, q / p.vida));
      this.vels[k] = 0; this.vels[k + 1] = pluma ? -p.v : p.v; this.vels[k + 2] = 0;
      const quieta = pluma && y <= 0.12; // la pluma que llega al suelo se posa y se apaga
      this.pos[k] = p.x + (pluma ? Math.sin((quieta ? (p.y - 0.12) / p.v : q) * 1.9 + p.f) * 0.42 : Math.sin(q * 3 + p.f) * 0.1);
      this.pos[k + 1] = y; this.pos[k + 2] = p.z;
      const a = Math.min(1, q * 5) * sube(0, 0.5, p.vida - q) * (pluma ? 1 : 0.7 + 0.3 * Math.sin(q * 14 + p.f));
      const c = pluma ? (i % 4 ? COLOR.pluma : COLOR.dorada) : i % 3 ? COLOR.estrella : COLOR.clara;
      this.col[k] = c.r * a; this.col[k + 1] = c.g * a; this.col[k + 2] = c.b * a;
    }
    this.puntos.geometry.attributes.position.needsUpdate = true;
    this.puntos.geometry.attributes.color.needsUpdate = true;
    this.puntos.geometry.attributes.aVida.needsUpdate = true;
    this.puntos.geometry.attributes.aVel.needsUpdate = true;
    if (campo <= 0 && t > 5) this.apaga();
  }
}
