import * as THREE from 'three';

/** Láminas cuadro a cuadro de Corriente del Vado, Marea Blanca y Derrumbe.
 *  Cada hoja de 1536x768 trae 8 cuadros en 4x2 (izquierda a derecha y arriba abajo),
 *  dibujados mirando a la derecha. Se pintan como carteles verticales de cara a la cámara
 *  con la base en el suelo; si el golpe va hacia la izquierda de la pantalla se voltean.
 *  Máximo 4 llamadas de dibujo por especial (láminas, resplandor, luz del suelo y sal). */

export type TipoHoja = 'corriente' | 'marea' | 'derrumbe';

export const HOJAS_INFO: Record<TipoHoja, {
  url: string; alto: number; planoH: number; base: number; cuadros: readonly number[];
}> = {
  // alto = altura visible del cuadro más alto (cuadro 4); planoH = alto del cuadro completo de la lámina.
  // base = margen inferior transparente del cuadro 4 sobre el alto de la lámina (para apoyarla en el suelo).
  corriente: {
    url: 'assets/efectos/corriente.png', alto: 2.8,
    planoH: 2.8 / (318 / 384), base: 29 / 384,
    // 1 y 2 rapidísimos; 3 y 4 se sostienen; 6-8 ya vienen rotos (sin fundido de transparencia)
    cuadros: [25, 25, 50, 70, 50, 50, 50, 40],
  },
  marea: {
    url: 'assets/efectos/marea.png', alto: 4.0,
    planoH: 4.0 / (349 / 384), base: 15 / 384,
    // 60, 60, 90, 200, 120, 90, 90, 80 ms: suma 790 ms ~ 8 m a 10 m/s del daño (se ajusta a p.dur)
    cuadros: [60, 60, 90, 200, 120, 90, 90, 80],
  },
  derrumbe: {
    url: 'assets/efectos/derrumbe.png', alto: 3.0,
    planoH: 3.0 / (363 / 384), base: 8 / 384,
    // 50, 40, 60, 160, 80, 80, 80, 60 ms: el cuadro 4 se sostiene; 6-8 ya vienen rotos
    cuadros: [50, 40, 60, 160, 80, 80, 80, 60],
  },
};

const CAPACIDAD: Record<TipoHoja, number> = { corriente: 5, marea: 1, derrumbe: 5 };
const ORDEN: TipoHoja[] = ['marea', 'corriente', 'derrumbe'];
const EJE_Z = new THREE.Vector3(0, 0, 1);
const EJE_Y = new THREE.Vector3(0, 1, 0);
const Q_SUELO = new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2, 0, 0));
const GLOW_ESCALA = 1.15;
const GLOW_INTENSIDAD = 0.5;
const GLOW_SESGO = 2.5;
const MAX_SAL_ALFA = 0.20; // la sal que ya existía, más tenue

const sumaCuadros = (t: readonly number[]): number => t.reduce((a, b) => a + b, 0);

/** Dirección de pantalla: la cámara mira siempre en diagonal desde (+x, +z); derecha = (1, -1). */
export const haciaIzquierdaPantalla = (fx: number, fz: number): boolean => fx - fz < -1e-4;

let mqReducido: MediaQueryList | null | undefined;
export function efectosReducidos(): boolean {
  if (mqReducido === undefined) mqReducido = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  return Boolean(mqReducido?.matches);
}

const HOJA_V = `
  attribute vec4 aHoja;
  varying vec2 vLocal;
  varying vec4 vHoja;
  void main() {
    vLocal = uv;
    vHoja = aHoja;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const ATLAS_FN = `
  // 1536x768 = 4x2 cuadros de 384x384; medio píxel de recorte por lado para no pisar al vecino
  vec2 uvAtlas(vec2 uv, float cuadro, float flipV, float flipH) {
    if (flipH > 0.5) uv.x = 1.0 - uv.x;
    if (flipV > 0.5) uv.y = 1.0 - uv.y;
    float col = mod(cuadro, 4.0), fila = floor(cuadro / 4.0);
    return vec2(
      (col * 384.0 + 0.5 + uv.x * 383.0) / 1536.0,
      ((1.0 - fila) * 384.0 + 0.5 + uv.y * 383.0) / 768.0
    );
  }
`;
const HOJA_F_NORMAL = `
  uniform sampler2D uMap; uniform float uOpacidad;
  varying vec2 vLocal; varying vec4 vHoja;
  ${ATLAS_FN}
  void main() {
    vec2 t = uvAtlas(vLocal, vHoja.x, vHoja.y, vHoja.z);
    vec4 c = texture2D(uMap, t);
    if (c.a < 0.01) discard;
    gl_FragColor = vec4(c.rgb, c.a * uOpacidad);
  }
`;
const HOJA_F_GLOW = `
  uniform sampler2D uMap; uniform vec3 uColor; uniform float uIntensidad; uniform float uSesgo;
  varying vec2 vLocal; varying vec4 vHoja;
  ${ATLAS_FN}
  void main() {
    vec2 t = uvAtlas(vLocal, vHoja.x, vHoja.y, vHoja.z);
    vec4 c = texture2D(uMap, t, uSesgo);
    if (c.a < 0.01) discard;
    float a = c.a * uIntensidad;
    gl_FragColor = vec4(uColor * a, a);
  }
`;
const LUZ_V = `varying vec2 vLocal; void main() { vLocal = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`;
const LUZ_F = `
  uniform vec3 uColor; uniform float uAlpha; varying vec2 vLocal;
  void main() {
    vec2 p = vLocal * 2.0 - 1.0;
    float a = pow(max(0.0, 1.0 - length(p)), 2.2) * uAlpha;
    if (a < 0.004) discard;
    gl_FragColor = vec4(uColor * a, a);
  }
`;
const SAL_F = `
  uniform sampler2D uN; uniform vec2 uP; uniform float uT, uAvance, uSem;
  uniform vec3 uA, uB, uC; varying vec2 vLocal;
  float h2(vec2 p) { return fract(sin(dot(p, vec2(127.1, 311.7)) + uSem) * 43758.5453); }
  float ruido(vec2 p) { return texture2D(uN, (p + uSem) / 64.0).r; }
  void main() {
    vec2 p = vLocal * 2.0 - 1.0;
    float L = max(uP.x, 0.1), W = max(uP.y, 0.1);
    float a = (p.x + 1.0) * 0.5 * L, b = p.y * 0.5 * W;
    float an = clamp(a / L, 0.0, 1.0);
    float borde = smoothstep(0.0, 0.10, min(min(vLocal.x, 1.0 - vLocal.x), min(vLocal.y, 1.0 - vLocal.y)));
    float semi = 0.5 * W * (0.56 + 0.13 * sin(an * 5.2 + 1.0 + uSem * 0.2) + 0.08 * sin(an * 11.0 - 0.7));
    float perfil = pow(max(sin(3.1416 * an), 0.0), 0.46);
    float radioB = max(semi * perfil, 0.01);
    float aExt = smoothstep(0.0, 0.14, an) * (1.0 - smoothstep(0.86, 1.0, an));
    float detras = 1.0 - smoothstep(uAvance - 0.05, uAvance + 0.02, an);
    float n1 = ruido(vec2(a * 1.2 + uSem, b * 1.6));
    float n2 = ruido(vec2(a * 3.0 - uSem, b * 4.2 + 3.0));
    float n3 = ruido(vec2(a * 9.0, b * 9.0 + uSem));
    float mancha = n1 * 0.45 + n2 * 0.35 + n3 * 0.20;
    float lobo = 0.72 + 0.34 * ruido(vec2(a * 1.5 + uSem * 0.3, b * 1.8 + 4.0)) + 0.20 * ruido(vec2(a * 3.0 - 2.0, b * 3.3 + uSem));
    float radioEff = max(radioB * max(lobo, 0.25), 0.05);
    float radial = 1.0 - pow(clamp(abs(b) / radioEff, 0.0, 1.6), 1.45);
    float dentro = smoothstep(0.08, 0.34, radial * 0.86 + (ruido(vec2(a * 2.2 + 1.0, b * 2.5 - uSem)) - 0.5) * 0.55) * aExt * detras;
    if (dentro < 0.004) discard;
    float densAtras = mix(1.0, 0.16, smoothstep(0.04, 0.92, an));
    float vetas = smoothstep(0.42, 0.68, ruido(vec2(a * 0.85 - uT * 1.4, b * 5.2 + 1.0)));
    float cuerpo = dentro * smoothstep(0.40, 0.60, mancha + 0.13 * vetas);
    vec3 agua = uA * vec3(0.84, 0.97, 1.04);
    vec3 col = mix(agua * 0.86, uB, smoothstep(0.30, 0.76, n2) * 0.42 + vetas * 0.38);
    col = mix(col, uC, 0.18 * smoothstep(0.55, 0.9, n3));
    float dry = clamp(uT * 1.08 - 0.04, 0.0, 1.0);
    float score = mancha * 0.40 + n2 * 0.32 + vetas * 0.28;
    float keep = smoothstep(dry - 0.10, dry + 0.08, score);
    float aCuerpo = min(cuerpo * (0.22 + 0.38 * smoothstep(0.35, 0.85, mancha)) * (0.30 + 0.70 * densAtras) * (0.35 + 0.65 * vetas) * keep, MAX_SAL_ALFA);
    vec3 acc = col * aCuerpo; float al = aCuerpo;
    vec2 cg = vec2(a, b) * 3.8; vec2 idg = floor(cg);
    vec2 fg = fract(cg) - 0.5 - (vec2(h2(idg + 1.3), h2(idg + 4.7)) - 0.5) * 0.45;
    float rg = 0.07 + 0.11 * h2(idg + 7.1);
    float gr = 1.0 - smoothstep(rg - 0.03, rg + 0.03, length(fg));
    float racimos = smoothstep(0.50, 0.68, ruido(vec2(a * 1.5 + uSem, b * 1.7 + 5.0)));
    float aGran = gr * dentro * racimos * smoothstep(0.20, 0.60, dry) * smoothstep(0.25, 0.62, mancha) * 0.22;
    vec3 cGran = mix(uB, uA * 1.05, 0.25 + 0.25 * n3);
    acc = acc * (1.0 - aGran) + cGran * aGran; al = al * (1.0 - aGran) + aGran;
    float fade = (1.0 - smoothstep(0.82, 1.0, uT)) * borde;
    al = min(al, MAX_SAL_ALFA) * fade;
    if (al < 0.01) discard;
    gl_FragColor = vec4(acc / max(al, 0.001), al);
  }
`;

interface Hoja {
  activa: boolean; tipo: TipoHoja;
  x0: number; z0: number; fx: number; fz: number;
  t: number; espera: number; dur: number; tabla: readonly number[];
  escala: number; viaL: number;
  flipV: boolean; flipH: boolean; roll: number;
  color: number;
}
interface SistemaHoja {
  normal: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  glow: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  aHoja: THREE.InstancedBufferAttribute;
  matNormal: THREE.ShaderMaterial;
  matGlow: THREE.ShaderMaterial;
}
interface LuzSuelo {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  activa: boolean; tipo: TipoHoja; x: number; z: number; largo: number; ancho: number; yaw: number;
  color: number; alpha: number;
}
interface SalSuelo {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  activa: boolean; t: number; dur: number; waveDur: number;
}

const cuadroDe = (t: number, dur: number, tabla: readonly number[]): number => {
  const total = sumaCuadros(tabla);
  const tt = Math.min(total - 1e-4, Math.max(0, (t / dur) * total));
  let acc = 0;
  for (let i = 0; i < tabla.length; i++) {
    if (tt < acc + tabla[i]) return i;
    acc += tabla[i];
  }
  return tabla.length - 1;
};

export class HojasEspeciales {
  readonly group = new THREE.Group();
  private readonly billboard: THREE.Quaternion;
  private readonly qRoll = new THREE.Quaternion();
  private readonly tmp = new THREE.Object3D();
  private readonly sistemas: Record<TipoHoja, SistemaHoja>;
  private readonly hojas: Record<TipoHoja, Hoja[]>;
  private readonly texturas: Partial<Record<TipoHoja, THREE.Texture>> = {};
  private readonly luz: LuzSuelo;
  private readonly sal: SalSuelo;

  constructor(billboard: THREE.Quaternion, ruido: THREE.Texture) {
    this.billboard = billboard;
    const vacia = new THREE.DataTexture(new Uint8Array([255, 255, 255, 0]), 1, 1);
    vacia.needsUpdate = true;
    const crear = (tipo: TipoHoja): SistemaHoja => {
      const cap = CAPACIDAD[tipo];
      const geo = new THREE.PlaneGeometry(1, 1);
      geo.translate(0, 0.5, 0); // base en y=0: la lámina se apoya en el suelo
      const arr = new Float32Array(cap * 4);
      const aHoja = new THREE.InstancedBufferAttribute(arr, 4);
      aHoja.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aHoja', aHoja);
      const matNormal = new THREE.ShaderMaterial({
        vertexShader: HOJA_V, fragmentShader: HOJA_F_NORMAL,
        uniforms: { uMap: { value: vacia }, uOpacidad: { value: 1 } },
        transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
        blending: THREE.NormalBlending, toneMapped: true,
      });
      const matGlow = new THREE.ShaderMaterial({
        vertexShader: HOJA_V, fragmentShader: HOJA_F_GLOW,
        uniforms: { uMap: { value: vacia }, uColor: { value: new THREE.Color(0xffffff) }, uIntensidad: { value: GLOW_INTENSIDAD }, uSesgo: { value: GLOW_SESGO } },
        transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
        blending: THREE.AdditiveBlending, premultipliedAlpha: true, toneMapped: true,
      });
      const normal = new THREE.InstancedMesh(geo, matNormal, cap);
      const glow = new THREE.InstancedMesh(geo, matGlow, cap);
      normal.frustumCulled = false; glow.frustumCulled = false;
      normal.renderOrder = 41; glow.renderOrder = 40;
      normal.count = 0; glow.count = 0;
      normal.visible = false; glow.visible = false;
      normal.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      glow.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
      this.group.add(glow, normal);
      return { normal, glow, aHoja, matNormal, matGlow };
    };
    this.sistemas = { corriente: crear('corriente'), marea: crear('marea'), derrumbe: crear('derrumbe') };
    this.hojas = { corriente: [], marea: [], derrumbe: [] };
    for (const tipo of ORDEN) for (let i = 0; i < CAPACIDAD[tipo]; i++) {
      this.hojas[tipo].push({
        activa: false, tipo, x0: 0, z0: 0, fx: 1, fz: 0, t: 0, espera: 0, dur: 0,
        tabla: HOJAS_INFO[tipo].cuadros, escala: 1, viaL: 0, flipV: false, flipH: false, roll: 0, color: 0xffffff,
      });
    }
    const luzMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      vertexShader: LUZ_V, fragmentShader: LUZ_F,
      uniforms: { uColor: { value: new THREE.Color(0xffffff) }, uAlpha: { value: 0 } },
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, premultipliedAlpha: true, toneMapped: true,
    }));
    luzMesh.visible = false; luzMesh.renderOrder = 10;
    this.group.add(luzMesh);
    this.luz = { mesh: luzMesh, activa: false, tipo: 'marea', x: 0, z: 0, largo: 2, ancho: 2, yaw: 0, color: 0xffffff, alpha: 0 };
    const salMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      vertexShader: LUZ_V, fragmentShader: SAL_F,
      uniforms: {
        uN: { value: ruido }, uP: { value: new THREE.Vector2(8, 5) }, uT: { value: 0 }, uAvance: { value: 0 }, uSem: { value: 0 },
        uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uC: { value: new THREE.Color() },
      },
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.NormalBlending, toneMapped: true,
    }));
    salMesh.visible = false; salMesh.renderOrder = 11;
    this.group.add(salMesh);
    this.sal = { mesh: salMesh, activa: false, t: 0, dur: 0, waveDur: 0.8 };
  }

  asignarTexturas(texs: Record<TipoHoja, THREE.Texture>): void {
    for (const tipo of ORDEN) {
      const t = texs[tipo];
      t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.LinearFilter;
      t.minFilter = THREE.LinearMipmapLinearFilter;
      t.generateMipmaps = true;
      t.wrapS = THREE.ClampToEdgeWrapping;
      t.wrapT = THREE.ClampToEdgeWrapping;
      t.needsUpdate = true;
      this.texturas[tipo] = t;
      const s = this.sistemas[tipo];
      s.matNormal.uniforms.uMap.value = t;
      s.matGlow.uniforms.uMap.value = t;
      s.matNormal.needsUpdate = true;
      s.matGlow.needsUpdate = true;
    }
  }

  infoTexturas(): Record<TipoHoja, { listo: boolean; ancho: number; alto: number; colorSpace: string; minFilter: number; magFilter: number; mipmaps: boolean }> {
    const out = {} as Record<TipoHoja, { listo: boolean; ancho: number; alto: number; colorSpace: string; minFilter: number; magFilter: number; mipmaps: boolean }>;
    for (const tipo of ORDEN) {
      const t = this.texturas[tipo];
      const img = t?.image as { width?: number; height?: number } | undefined;
      out[tipo] = {
        listo: Boolean(t && img && img.width && img.height), ancho: img?.width ?? 0, alto: img?.height ?? 0,
        colorSpace: t?.colorSpace ?? '', minFilter: t?.minFilter ?? -1, magFilter: t?.magFilter ?? -1, mipmaps: Boolean(t?.generateMipmaps),
      };
    }
    return out;
  }

  private libre(tipo: TipoHoja): Hoja {
    const arr = this.hojas[tipo];
    for (const h of arr) if (!h.activa) return h;
    let vieja = arr[0], peor = Infinity;
    for (const h of arr) {
      const r = h.espera > 0 ? h.espera : h.dur - h.t;
      if (r < peor) { peor = r; vieja = h; }
    }
    return vieja;
  }

  /** Marea Blanca: una lámina recorre los 8 m siguiendo el avance real del daño y rompe al final. */
  lanzarMarea(x: number, z: number, fx: number, fz: number, largo: number, ancho: number, dur: number, color: number, color2: number, color3: number): void {
    const cfg = HOJAS_INFO.marea;
    const total = sumaCuadros(cfg.cuadros);
    const d = dur > 0 ? dur : total / 1000;
    const h = this.libre('marea');
    h.activa = true; h.tipo = 'marea'; h.x0 = x; h.z0 = z; h.fx = fx; h.fz = fz;
    h.t = 0; h.espera = 0; h.dur = d; h.tabla = cfg.cuadros;
    h.escala = 1; h.viaL = largo;
    h.flipV = false; h.roll = 0; h.flipH = haciaIzquierdaPantalla(fx, fz); h.color = color;
    // sal en el suelo detrás de la ola, más tenue; dura lo que la ola más el secado
    const yaw = Math.atan2(-fz, fx);
    this.sal.activa = true; this.sal.t = 0; this.sal.dur = d + 2.0; this.sal.waveDur = d;
    const sm = this.sal.mesh;
    sm.position.set(x + fx * largo * 0.5, 0.045, z + fz * largo * 0.5);
    sm.quaternion.setFromAxisAngle(EJE_Y, yaw).multiply(Q_SUELO);
    sm.scale.set(largo, ancho, 1);
    const u = sm.material.uniforms;
    u.uP.value.set(largo, ancho); u.uT.value = 0; u.uAvance.value = 0; u.uSem.value = Math.random() * 40;
    u.uA.value.setHex(color); u.uB.value.setHex(color2); u.uC.value.setHex(color3);
  }

  /** Corriente del Vado: una lámina por tajo, cuando golpea cada uno. */
  lanzarCorriente(x: number, z: number, fx: number, fz: number, color: number, indice: number, cuantos: number): void {
    const cfg = HOJAS_INFO.corriente;
    const h = this.libre('corriente');
    const escalas = [0.9, 1.15, 0.95, 1.05, 1.4];
    const ultimo = indice === cuantos - 1;
    const escala = ultimo ? 1.4 : escalas[indice % 4];
    const signo = indice % 2 === 0 ? 1 : -1;
    h.activa = true; h.tipo = 'corriente'; h.x0 = x; h.z0 = z; h.fx = fx; h.fz = fz;
    h.t = 0; h.espera = 0; h.dur = sumaCuadros(cfg.cuadros) / 1000; h.tabla = cfg.cuadros;
    h.escala = escala; h.viaL = 0;
    h.flipV = indice % 2 === 1; h.flipH = haciaIzquierdaPantalla(fx, fz);
    h.roll = signo * (25 * Math.PI / 180); h.color = color;
  }

  /** Derrumbe: cinco láminas en fila cada 1,5 m que brotan cada 60 ms alejándose de Sela. */
  lanzarDerrumbe(x: number, z: number, fx: number, fz: number, largo: number, color: number): void {
    const cfg = HOJAS_INFO.derrumbe;
    const escalas = [0.6, 0.8, 1.3, 0.9, 0.7];
    const inclinaciones = [-9, 8, -7, 10, -8];
    const paso = largo * (1.5 / 7);
    const inicio = largo * (0.75 / 7);
    const mirar = haciaIzquierdaPantalla(fx, fz);
    for (let i = 0; i < 5; i++) {
      const h = this.libre('derrumbe');
      const d = inicio + i * paso;
      h.activa = true; h.tipo = 'derrumbe'; h.x0 = x + fx * d; h.z0 = z + fz * d; h.fx = fx; h.fz = fz;
      h.t = 0; h.espera = i * 0.06; h.dur = sumaCuadros(cfg.cuadros) / 1000; h.tabla = cfg.cuadros;
      h.escala = escalas[i]; h.viaL = 0;
      h.flipV = i % 2 === 1; h.flipH = mirar;
      h.roll = inclinaciones[i] * Math.PI / 180; h.color = color;
    }
  }

  activas(tipo: TipoHoja): number {
    let n = 0;
    for (const h of this.hojas[tipo]) if (h.activa) n++;
    return n;
  }

  llamadasDibujo(tipo: TipoHoja): number {
    let n = 0;
    if (this.sistemas[tipo].normal.visible) n++;
    if (this.sistemas[tipo].glow.visible) n++;
    if (this.luz.mesh.visible && this.luz.tipo === tipo) n++;
    if (tipo === 'marea' && this.sal.mesh.visible) n++;
    return n;
  }

  estado(tipo: TipoHoja): { activas: number; enPantalla: number; visibles: number; dibujos: number; resplandor: boolean; luz: boolean; sal: boolean; volteoH: boolean[] } {
    const arr = this.hojas[tipo];
    let activas = 0, enPantalla = 0;
    const volteoH: boolean[] = [];
    for (const h of arr) if (h.activa) {
      activas++;
      if (h.espera <= 0) { enPantalla++; volteoH.push(h.flipH); }
    }
    const s = this.sistemas[tipo];
    return {
      activas, enPantalla,
      visibles: (s.normal.visible ? s.normal.count : 0) + (s.glow.visible ? s.glow.count : 0) + (this.luz.mesh.visible && this.luz.tipo === tipo ? 1 : 0) + (tipo === 'marea' && this.sal.mesh.visible ? 1 : 0),
      dibujos: this.llamadasDibujo(tipo), resplandor: s.glow.visible,
      luz: this.luz.mesh.visible && this.luz.tipo === tipo, sal: tipo === 'marea' && this.sal.mesh.visible, volteoH,
    };
  }

  reset(): void {
    for (const tipo of ORDEN) {
      for (const h of this.hojas[tipo]) h.activa = false;
      const s = this.sistemas[tipo];
      s.normal.visible = false; s.glow.visible = false; s.normal.count = 0; s.glow.count = 0;
    }
    this.sal.activa = false; this.sal.mesh.visible = false;
    this.luz.activa = false; this.luz.mesh.visible = false;
  }

  update(dt: number): void {
    const reducido = efectosReducidos();
    let tipoLuz: TipoHoja | null = null;
    let luzAlpha = 0, luzX = 0, luzZ = 0, luzL = 0, luzW = 0, luzYaw = 0, luzColor = 0xffffff;
    for (const tipo of ORDEN) {
      const cfg = HOJAS_INFO[tipo];
      const sys = this.sistemas[tipo];
      const arr = this.hojas[tipo];
      let k = 0;
      let minA = Infinity, maxA = -Infinity, sumX = 0, sumZ = 0, nLuz = 0, maxRest = 0, dirX = 1, dirZ = 0, colLuz = 0xffffff, maxEsc = 1;
      for (const h of arr) {
        if (!h.activa) continue;
        // la luz del suelo cuenta también las láminas que aún esperan su turno
        if (h.espera > 0) {
          if (h.tipo === 'derrumbe' && h.espera < 0.25) {
            const a = h.x0 * h.fx + h.z0 * h.fz;
            if (a < minA) minA = a; if (a > maxA) maxA = a;
            sumX += h.x0; sumZ += h.z0; nLuz++;
            const rest = (h.espera + h.dur) / h.dur;
            if (rest > maxRest) maxRest = rest;
            dirX = h.fx; dirZ = h.fz; colLuz = h.color;
          }
          h.espera -= dt;
          if (h.espera > 0) continue;
          h.t = -h.espera;
          h.espera = 0;
        } else h.t += dt;
        if (h.t >= h.dur) { h.activa = false; h.espera = 0; continue; }
        if (k >= CAPACIDAD[tipo]) continue;
        const idx = cuadroDe(h.t, h.dur, h.tabla);
        let x = h.x0, z = h.z0;
        if (h.viaL > 0) {
          const frac = Math.min(1, h.t / h.dur);
          x += h.fx * h.viaL * frac;
          z += h.fz * h.viaL * frac;
        }
        const H = cfg.planoH * h.escala;
        const y = -cfg.base * H + 0.02;
        this.tmp.position.set(x, y, z);
        this.qRoll.setFromAxisAngle(EJE_Z, h.roll);
        this.tmp.quaternion.copy(this.billboard).multiply(this.qRoll);
        this.tmp.scale.set(H, H, 1);
        this.tmp.updateMatrix();
        sys.normal.setMatrixAt(k, this.tmp.matrix);
        const Hg = H * GLOW_ESCALA;
        const yg = -cfg.base * Hg + 0.02;
        this.tmp.position.set(x, yg, z);
        this.tmp.scale.set(Hg, Hg, 1);
        this.tmp.updateMatrix();
        sys.glow.setMatrixAt(k, this.tmp.matrix);
        const datos = sys.aHoja.array as Float32Array;
        datos[k * 4] = idx; datos[k * 4 + 1] = h.flipV ? 1 : 0; datos[k * 4 + 2] = h.flipH ? 1 : 0; datos[k * 4 + 3] = 0;
        k++;
        // datos para la luz del suelo
        const a = h.x0 * h.fx + h.z0 * h.fz;
        if (a < minA) minA = a; if (a > maxA) maxA = a;
        sumX += x; sumZ += z; nLuz++;
        const rest = 1 - h.t / h.dur;
        if (rest > maxRest) maxRest = rest;
        dirX = h.fx; dirZ = h.fz; colLuz = h.color;
        if (h.escala > maxEsc) maxEsc = h.escala;
      }
      sys.normal.count = k; sys.glow.count = k;
      sys.normal.visible = k > 0;
      sys.glow.visible = k > 0 && !reducido;
      if (k > 0) {
        sys.normal.instanceMatrix.needsUpdate = true;
        sys.glow.instanceMatrix.needsUpdate = true;
        sys.aHoja.needsUpdate = true;
        sys.matGlow.uniforms.uColor.value.setHex(colLuz);
      }
      if (k > 0 && !tipoLuz && !reducido) {
        tipoLuz = tipo;
        const span = Math.max(0, maxA - minA);
        luzX = sumX / Math.max(1, nLuz); luzZ = sumZ / Math.max(1, nLuz);
        luzL = span + (tipo === 'marea' ? 2.6 : tipo === 'derrumbe' ? 2.4 : 2.0);
        luzW = tipo === 'marea' ? Math.min(4.6, 2.4 + maxEsc) : tipo === 'corriente' ? 2.2 + maxEsc * 1.1 : 3.3;
        luzYaw = Math.atan2(-dirZ, dirX);
        luzColor = colLuz;
        luzAlpha = 0.5 * Math.min(1, maxRest * 1.4 + 0.1);
      }
    }
    // luz ovalada en el suelo (sin resplandor si hay efectos reducidos)
    const l = this.luz;
    if (tipoLuz && luzAlpha > 0.01) {
      l.activa = true; l.tipo = tipoLuz; l.x = luzX; l.z = luzZ; l.largo = luzL; l.ancho = luzW; l.yaw = luzYaw; l.color = luzColor; l.alpha = luzAlpha;
      l.mesh.visible = true;
      l.mesh.position.set(l.x, 0.04, l.z);
      l.mesh.quaternion.setFromAxisAngle(EJE_Y, l.yaw).multiply(Q_SUELO);
      l.mesh.scale.set(l.largo, l.ancho, 1);
      l.mesh.material.uniforms.uColor.value.setHex(l.color);
      l.mesh.material.uniforms.uAlpha.value = l.alpha;
    } else {
      l.activa = false; l.mesh.visible = false;
    }
    // sal del suelo de Marea (más tenue)
    const s = this.sal;
    if (s.activa) {
      s.t += dt;
      if (s.t >= s.dur) { s.activa = false; s.mesh.visible = false; }
      else {
        s.mesh.visible = true;
        const u = s.mesh.material.uniforms;
        u.uT.value = s.t / s.dur;
        u.uAvance.value = Math.min(1, s.t / Math.max(0.001, s.waveDur));
      }
    } else s.mesh.visible = false;
  }
}
