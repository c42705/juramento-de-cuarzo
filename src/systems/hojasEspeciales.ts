import * as THREE from 'three';
import type { ParticleVfxSystem } from './vfx';

/** Láminas cuadro a cuadro de Corriente del Vado, Marea Blanca y Derrumbe.
 *  Cada hoja de 1536x768 trae 8 cuadros en 4x2 (izquierda a derecha y arriba abajo),
 *  dibujados mirando a la derecha. Se pintan como carteles de cara a la cámara.
 *  Marea y Derrumbe apoyan la base en el suelo (sin volteo vertical).
 *  Los tajos de Corriente son aéreos: se centran a 1,3 m de altura y alternan volteo vertical.
 *  Máximo 5 llamadas de dibujo por especial (láminas, resplandor, luz del suelo y sal, más un punto ligero reutilizado). */

export type TipoHoja = 'corriente' | 'marea' | 'derrumbe';

export const HOJAS_INFO: Record<TipoHoja, {
  url: string; alto: number; planoH: number; base: number; cuadros: readonly number[];
}> = {
  // alto = altura visible del cuadro más alto (cuadro 4); planoH = alto del cuadro completo de la lámina.
  // base = margen inferior transparente del cuadro 4 sobre el alto de la lámina (para apoyarla en el suelo).
  corriente: {
    // Tajo aéreo: alto visible a escala 1. El centro sube con la escala (centroTajo) para que
    // quede entero por encima del suelo en los dos volteos.
    url: 'assets/efectos/corriente.png', alto: 2.10,
    planoH: 2.10 / (318 / 384), base: 0,
    // 1 y 2 rapidísimos; 3 y 4 se sostienen; 6-8 ya vienen rotos (sin fundido de transparencia)
    cuadros: [25, 25, 50, 70, 50, 50, 50, 40],
  },
  marea: {
    url: 'assets/efectos/marea.png', alto: 4.0,
    planoH: 4.0 / (349 / 384), base: 12 / 384,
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
const GLOW_INTENSIDAD = 0.25; // máximo 0,25, solo en trazos claros
const GLOW_SESGO = 2.5;
const MAX_SAL_ALFA = 0.20; // la sal que ya existía, más tenue
const COLOR_ESCALA = 0.78; // deja el dibujo por debajo del umbral de bloom (0,82)
const LUZ_MAX = 0.35; // mancha suave del suelo, máximo 0,35
const MAX_LUCES_SUELO = 11;
const ALTURA_TAJO = 1.3;
/** Altura del centro de un tajo: 1,3 m, o lo que haga falta para no meterse en el suelo. */
const centroTajo = (escala: number): number => Math.max(ALTURA_TAJO, HOJAS_INFO.corriente.alto * escala * 0.64 + 0.2);

const sumaCuadros = (t: readonly number[]): number => t.reduce((a, b) => a + b, 0);

/** Caja de contenido opaca de cada lámina (unión de los 8 cuadros) en UV, para comprobar que no se corta. */
const CONTENIDO: Record<TipoHoja, { u0: number; u1: number; v0: number; v1: number }> = {
  corriente: { u0: 45 / 384, u1: 349 / 384, v0: 1 - 355 / 384, v1: 1 - 36 / 384 },
  marea: { u0: 16 / 384, u1: 375 / 384, v0: 1 - 372 / 384, v1: 1 - 20 / 384 },
  derrumbe: { u0: 39 / 384, u1: 350 / 384, v0: 1 - 376 / 384, v1: 1 - 26 / 384 },
};

/** Dirección de pantalla: la cámara mira siempre en diagonal desde (+x, +z); derecha = (1, -1). */
export const haciaIzquierdaPantalla = (fx: number, fz: number): boolean => fx - fz < -1e-4;

let mqReducido: MediaQueryList | null | undefined;
export function efectosReducidos(): boolean {
  if (mqReducido === undefined) mqReducido = typeof matchMedia === 'function' ? matchMedia('(prefers-reduced-motion: reduce)') : null;
  return Boolean(mqReducido?.matches);
}

/** UV de atlas para una esquina (u,v) de un cuadro. Redondea el cuadro ANTES de calcular el atlas,
 *  así no se interpola entre dos cuadros ni se parte la lámina en líneas. */
export function uvAtlasCuadro(cuadroCrudo: number, flipV: number, flipH: number, uIn: number, vIn: number): [number, number] {
  const cuadro = Math.floor(cuadroCrudo + 0.5);
  let u = uIn, v = vIn;
  if (flipH > 0.5) u = 1 - u;
  if (flipV > 0.5) v = 1 - v;
  const col = ((cuadro % 4) + 4) % 4, fila = Math.floor(cuadro / 4) % 2;
  return [
    (col * 384 + 0.5 + u * 383) / 1536,
    ((1 - fila) * 384 + 0.5 + v * 383) / 768,
  ];
}

const HOJA_V = `
  attribute vec4 aHoja;
  varying vec2 vAtlas;
  void main() {
    // El número de cuadro se redondea en el vértice y la UV de atlas se calcula aquí:
    // el fragmento ya no hace floor/mod sobre un varying interpolado (no hay rayas entre cuadros).
    float cuadro = floor(aHoja.x + 0.5);
    float flipV = aHoja.y > 0.5 ? 1.0 : 0.0;
    float flipH = aHoja.z > 0.5 ? 1.0 : 0.0;
    vec2 u = uv;
    if (flipH > 0.5) u.x = 1.0 - u.x;
    if (flipV > 0.5) u.y = 1.0 - u.y;
    float col = mod(cuadro, 4.0), fila = floor(cuadro / 4.0);
    // 1536x768 = 4x2 cuadros de 384x384; medio píxel de recorte por lado para no pisar al vecino
    vAtlas = vec2(
      (col * 384.0 + 0.5 + u.x * 383.0) / 1536.0,
      ((1.0 - fila) * 384.0 + 0.5 + u.y * 383.0) / 768.0
    );
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const HOJA_F_NORMAL = `
  uniform sampler2D uMap; uniform float uOpacidad; uniform float uLuz;
  varying vec2 vAtlas;
  void main() {
    vec4 c = texture2D(uMap, vAtlas);
    if (c.a < 0.004) discard;
    // Mezcla normal con alfa una sola vez; luminancia por debajo del umbral de bloom del juego.
    gl_FragColor = vec4(c.rgb * uLuz, c.a * uOpacidad);
  }
`;
const HOJA_F_GLOW = `
  uniform sampler2D uMap; uniform vec3 uColor; uniform float uIntensidad; uniform float uSesgo;
  varying vec2 vAtlas;
  void main() {
    vec4 c = texture2D(uMap, vAtlas, uSesgo);
    // Solo los trazos claros generan resplandor: las piedras oscuras y el cuerpo no se lavan.
    float lum = max(c.r, max(c.g, c.b));
    float m = smoothstep(0.52, 0.95, lum) * c.a;
    if (m < 0.004) discard;
    vec3 col = uColor * (m * uIntensidad);
    gl_FragColor = vec4(col, m * uIntensidad);
  }
`;
const LUZ_V = `
  attribute vec4 aColor;
  varying vec2 vLocal; varying vec4 vColor;
  void main() {
    vLocal = uv; vColor = aColor;
    gl_Position = projectionMatrix * modelViewMatrix * instanceMatrix * vec4(position, 1.0);
  }
`;
const LUZ_F = `
  varying vec2 vLocal; varying vec4 vColor;
  void main() {
    vec2 p = vLocal * 2.0 - 1.0;
    float a = pow(max(0.0, 1.0 - length(p)), 2.2) * vColor.a;
    if (a < 0.004) discard;
    gl_FragColor = vec4(vColor.rgb * a, a);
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
    float aCuerpo = min(cuerpo * (0.22 + 0.38 * smoothstep(0.35, 0.85, mancha)) * (0.30 + 0.70 * densAtras) * (0.35 + 0.65 * vetas) * keep, ${MAX_SAL_ALFA.toFixed(2)});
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
    al = min(al, ${MAX_SAL_ALFA.toFixed(2)}) * fade;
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
  nacio: boolean;
  emitAcc: number; emitidos: number;
}
interface SistemaHoja {
  normal: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  glow: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  aHoja: THREE.InstancedBufferAttribute;
  matNormal: THREE.ShaderMaterial;
  matGlow: THREE.ShaderMaterial;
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
  /** Sistema de partículas del juego (se inyecta al arrancar; sin él los especiales siguen funcionando). */
  vfx?: ParticleVfxSystem;
  private readonly billboard: THREE.Quaternion;
  private readonly qRoll = new THREE.Quaternion();
  private readonly tmp = new THREE.Object3D();
  private readonly luzTmp = new THREE.Object3D();
  private readonly colTmp = new THREE.Color();
  private readonly sistemas: Record<TipoHoja, SistemaHoja>;
  private readonly hojas: Record<TipoHoja, Hoja[]>;
  private readonly texturas: Partial<Record<TipoHoja, THREE.Texture>> = {};
  private readonly luzMesh: THREE.InstancedMesh<THREE.PlaneGeometry, THREE.ShaderMaterial>;
  private readonly luzColor: THREE.InstancedBufferAttribute;
  private readonly luzPorTipo: Record<TipoHoja, boolean> = { corriente: false, marea: false, derrumbe: false };
  private readonly sal: SalSuelo;

  constructor(billboard: THREE.Quaternion, ruido: THREE.Texture) {
    this.billboard = billboard;
    const vacia = new THREE.DataTexture(new Uint8Array([255, 255, 255, 0]), 1, 1);
    vacia.needsUpdate = true;
    const crear = (tipo: TipoHoja): SistemaHoja => {
      const cap = CAPACIDAD[tipo];
      const geo = new THREE.PlaneGeometry(1, 1);
      // Marea y Derrumbe apoyan la base en el suelo; los tajos de Corriente van centrados (aéreos).
      if (tipo !== 'corriente') geo.translate(0, 0.5, 0);
      const arr = new Float32Array(cap * 4);
      const aHoja = new THREE.InstancedBufferAttribute(arr, 4);
      aHoja.setUsage(THREE.DynamicDrawUsage);
      geo.setAttribute('aHoja', aHoja);
      const matNormal = new THREE.ShaderMaterial({
        vertexShader: HOJA_V, fragmentShader: HOJA_F_NORMAL,
        uniforms: { uMap: { value: vacia }, uOpacidad: { value: 1 }, uLuz: { value: COLOR_ESCALA } },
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
        nacio: false, emitAcc: 0, emitidos: 0,
      });
    }
    // Mancha suave en el suelo: una instancia por lámina activa (ola, cada tajo y cada columna).
    const luzGeo = new THREE.PlaneGeometry(1, 1);
    const colores = new Float32Array(MAX_LUCES_SUELO * 4);
    this.luzColor = new THREE.InstancedBufferAttribute(colores, 4);
    this.luzColor.setUsage(THREE.DynamicDrawUsage);
    luzGeo.setAttribute('aColor', this.luzColor);
    this.luzMesh = new THREE.InstancedMesh(luzGeo, new THREE.ShaderMaterial({
      vertexShader: LUZ_V, fragmentShader: LUZ_F,
      transparent: true, depthWrite: false, depthTest: true, side: THREE.DoubleSide,
      blending: THREE.AdditiveBlending, premultipliedAlpha: true, toneMapped: true,
    }), MAX_LUCES_SUELO);
    this.luzMesh.frustumCulled = false;
    this.luzMesh.renderOrder = 10;
    this.luzMesh.count = 0;
    this.luzMesh.visible = false;
    this.luzMesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    this.group.add(this.luzMesh);
    const salMesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({
      vertexShader: `varying vec2 vLocal; void main() { vLocal = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: SAL_F,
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
    h.nacio = false; h.emitAcc = 0; h.emitidos = 0;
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
    // luz puntual reutilizable, una sola vez por especial y tenue (la misma del sistema de partículas)
    this.vfx?.luzSutil(x + fx * largo * 0.5, 1.5, z + fz * largo * 0.5, color, 2.0, d);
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
    h.nacio = false; h.emitAcc = 0; h.emitidos = 0;
    const reducido = efectosReducidos();
    // gotas en la dirección del golpe (forma del arma: luz de curacion) y pocos destellos de latón (oro: estela)
    const gotas = reducido ? 2 : 6, laton = reducido ? 1 : 3;
    this.vfx?.burst(x, ALTURA_TAJO, z, color, gotas, {
      elemento: 'curacion', colorPropio: true, dir: { x: fx, y: 0.55, z: fz },
      speed: 7.0, upward: 2.0, life: 0.5, spread: 0.8, factorReducido: 1,
    });
    this.vfx?.burst(x, ALTURA_TAJO + 0.15, z, color, laton, {
      elemento: 'oro', colorPropio: true, dir: { x: fx, y: 0.45, z: fz },
      speed: 8.5, upward: 2.4, life: 0.4, spread: 0.55, factorReducido: 1,
    });
    // un destello tenue de la misma luz reutilizable en cada tajo
    this.vfx?.luzSutil(x, 1.5, z, color, 1.6, 0.3);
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
      // Solo volteo horizontal: la base SIEMPRE en el suelo y la punta arriba (el vertical es solo de los tajos).
      h.flipV = false; h.flipH = mirar;
      h.roll = inclinaciones[i] * Math.PI / 180; h.color = color;
      h.nacio = false; h.emitAcc = 0; h.emitidos = 0;
    }
    this.vfx?.luzSutil(x + fx * largo * 0.5, 1.5, z + fz * largo * 0.5, color, 2.0, Math.max(0.6, sumaCuadros(cfg.cuadros) / 1000));
  }

  /** Solo para las pruebas: instancias activas con su matriz, volteo, cuadro y borde inferior del contenido. */
  inspeccion(tipo: TipoHoja): { x: number; y: number; z: number; scaleY: number; flipV: boolean; flipH: boolean; cuadro: number; uvs: [number, number][]; minY: number }[] {
    const s = this.sistemas[tipo];
    const arr = s.normal.instanceMatrix.array as Float32Array;
    const datos = s.aHoja.array as Float32Array;
    const cont = CONTENIDO[tipo];
    const out: { x: number; y: number; z: number; scaleY: number; flipV: boolean; flipH: boolean; cuadro: number; uvs: [number, number][]; minY: number }[] = [];
    for (let i = 0; i < s.normal.count; i++) {
      const e = arr.subarray(i * 16, i * 16 + 16);
      const flipV = datos[i * 4 + 1] > 0.5, flipH = datos[i * 4 + 2] > 0.5, cuadro = datos[i * 4];
      const uvs: [number, number][] = [];
      for (const [u, v] of [[0, 0], [1, 0], [0, 1], [1, 1]]) uvs.push(uvAtlasCuadro(cuadro, flipV ? 1 : 0, flipH ? 1 : 0, u, v));
      const u0 = flipH ? 1 - cont.u1 : cont.u0, u1 = flipH ? 1 - cont.u0 : cont.u1;
      const v0 = flipV ? 1 - cont.v1 : cont.v0, v1 = flipV ? 1 - cont.v0 : cont.v1;
      let minY = Infinity;
      for (const u of [u0, u1]) for (const v of [v0, v1]) {
        const lx = u - 0.5;
        const ly = tipo === 'corriente' ? v - 0.5 : v;
        const wy = e[1] * lx + e[5] * ly + e[13];
        if (wy < minY) minY = wy;
      }
      out.push({ x: e[12], y: e[13], z: e[14], scaleY: Math.hypot(e[4], e[5], e[6]), flipV, flipH, cuadro, uvs, minY });
    }
    return out;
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
    if (this.luzPorTipo[tipo]) n++;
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
      visibles: (s.normal.visible ? s.normal.count : 0) + (s.glow.visible ? s.glow.count : 0) + (this.luzPorTipo[tipo] ? 1 : 0) + (tipo === 'marea' && this.sal.mesh.visible ? 1 : 0),
      dibujos: this.llamadasDibujo(tipo), resplandor: s.glow.visible,
      luz: this.luzPorTipo[tipo], sal: tipo === 'marea' && this.sal.mesh.visible, volteoH,
    };
  }

  reset(): void {
    for (const tipo of ORDEN) {
      for (const h of this.hojas[tipo]) h.activa = false;
      const s = this.sistemas[tipo];
      s.normal.visible = false; s.glow.visible = false; s.normal.count = 0; s.glow.count = 0;
    }
    this.sal.activa = false; this.sal.mesh.visible = false;
    this.luzMesh.visible = false; this.luzMesh.count = 0;
    for (const tipo of ORDEN) this.luzPorTipo[tipo] = false;
  }

  update(dt: number): void {
    const reducido = efectosReducidos();
    let luzK = 0;
    const luzCols = this.luzColor.array as Float32Array;
    for (const tipo of ORDEN) {
      this.luzPorTipo[tipo] = false;
    }
    for (const tipo of ORDEN) {
      const cfg = HOJAS_INFO[tipo];
      const sys = this.sistemas[tipo];
      const arr = this.hojas[tipo];
      let k = 0;
      let colLuz = 0xffffff;
      for (const h of arr) {
        if (!h.activa) continue;
        if (h.espera > 0) {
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
        // Tajos aéreos centrados a 1,3 m; Marea y Derrumbe con la base en el suelo (sin volteo vertical).
        const yBase = h.tipo === 'corriente' ? centroTajo(h.escala) : -cfg.base * H + 0.02;
        const centroY = h.tipo === 'corriente' ? centroTajo(h.escala) : yBase + H / 2;
        this.tmp.position.set(x, yBase, z);
        this.qRoll.setFromAxisAngle(EJE_Z, h.roll);
        this.tmp.quaternion.copy(this.billboard).multiply(this.qRoll);
        this.tmp.scale.set(H, H, 1);
        this.tmp.updateMatrix();
        sys.normal.setMatrixAt(k, this.tmp.matrix);
        // El resplandor crece desde el CENTRO del dibujo y se dibuja detrás (renderOrder 40 < 41).
        const Hg = H * GLOW_ESCALA;
        this.tmp.position.set(x, h.tipo === 'corriente' ? centroY : centroY - Hg / 2, z);
        this.tmp.scale.set(Hg, Hg, 1);
        this.tmp.updateMatrix();
        sys.glow.setMatrixAt(k, this.tmp.matrix);
        const datos = sys.aHoja.array as Float32Array;
        datos[k * 4] = idx; datos[k * 4 + 1] = h.flipV ? 1 : 0; datos[k * 4 + 2] = h.flipH ? 1 : 0; datos[k * 4 + 3] = 0;
        k++;
        colLuz = h.color;
        // Mancha suave en el suelo: sigue a la ola, a cada tajo y a cada columna, sube y baja con el efecto.
        if (!reducido && luzK < MAX_LUCES_SUELO) {
          const frac = Math.min(1, Math.max(0, h.t / h.dur));
          const env = Math.sin(Math.PI * frac);
          const alpha = LUZ_MAX * env;
          if (alpha > 0.004) {
            const yaw = Math.atan2(-h.fz, h.fx);
            const largoL = tipo === 'marea' ? 2.6 : tipo === 'corriente' ? 2.2 : 2.0;
            const anchoL = tipo === 'marea' ? 2.4 : tipo === 'corriente' ? 2.0 * Math.min(1.3, h.escala) : 1.9;
            this.luzTmp.position.set(x, 0.045, z);
            this.luzTmp.quaternion.setFromAxisAngle(EJE_Y, yaw).multiply(Q_SUELO);
            this.luzTmp.scale.set(largoL, anchoL, 1);
            this.luzTmp.updateMatrix();
            this.luzMesh.setMatrixAt(luzK, this.luzTmp.matrix);
            this.colTmp.setHex(h.color);
            luzCols[luzK * 4] = this.colTmp.r; luzCols[luzK * 4 + 1] = this.colTmp.g;
            luzCols[luzK * 4 + 2] = this.colTmp.b; luzCols[luzK * 4 + 3] = alpha;
            luzK++;
            this.luzPorTipo[tipo] = true;
          }
        }
        // Partículas 3D propias (mismo sistema de src/systems/vfx.ts), con volumen delante y detrás.
        if (h.tipo === 'marea' && this.vfx) {
          h.emitAcc += dt;
          const paso = 0.14;
          while (h.emitAcc >= paso && h.emitidos < 5) {
            h.emitAcc -= paso;
            h.emitidos++;
            const frac = Math.min(1, h.t / h.dur);
            const wx = h.x0 + h.fx * h.viaL * frac, wz = h.z0 + h.fz * h.viaL * frac;
            const lado = (Math.random() - 0.5) * 1.7, delante = (Math.random() - 0.35) * 2.6;
            const px = wx + h.fx * delante - h.fz * lado, pz = wz + h.fz * delante + h.fx * lado;
            const py = 0.9 + Math.random() * 1.8;
            // sal: gotas y destellos que saltan de la cresta y caen (cuarzo de GOLPE_ARMA: cae y rebota)
            const n = reducido ? 2 : 6;
            this.vfx.burst(px, py, pz, h.color, n, {
              elemento: 'cuarzo', colorPropio: true, speed: 1.4, upward: 1.5, life: 0.9, spread: 0.6, factorReducido: 1,
            });
          }
        } else if (h.tipo === 'derrumbe' && this.vfx && !h.nacio) {
          h.nacio = true;
          // ceniza lenta que sube (fuego de GOLPE_ARMA: voluta) y piedrecitas que saltan y rebotan (esquirla: cae)
          const ceniza = reducido ? 2 : 6, piedras = reducido ? 1 : 3;
          this.vfx.burst(h.x0, 0.35, h.z0, h.color, ceniza, {
            elemento: 'fuego', colorPropio: true, speed: 0.65, upward: 0.9, gravity: -0.35, life: 1.35, spread: 1.1, factorReducido: 1,
          });
          this.vfx.burst(h.x0, 0.22, h.z0, h.color, piedras, {
            forma: 'esquirla', colorPropio: true, speed: 2.2, upward: 3.2, gravity: 9.5, life: 0.9, spread: 0.7, factorReducido: 1,
          });
        }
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
    }
    // Mancha del suelo (una llamada de dibujo para todas las instancias)
    if (luzK > 0) {
      this.luzMesh.visible = true;
      this.luzMesh.count = luzK;
      this.luzMesh.instanceMatrix.needsUpdate = true;
      this.luzColor.needsUpdate = true;
    } else {
      this.luzMesh.visible = false;
      this.luzMesh.count = 0;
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
