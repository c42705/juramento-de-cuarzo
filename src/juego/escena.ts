import { imagenesDePersonajes } from './historia';
import { quitaMarcas } from './nocturnos';
import { desmonta } from './practica';
import { ENEMY_ARCHETYPES } from '../systems/combat';
import { refuerza } from './refuerzos';
import * as THREE from 'three';
import { RIG_W, RIG_H, RIG_M_POR_PX, RIG_PAD } from '../systems/selaRig';
import { saveProgress } from '../systems/storage';
import { loadStatusParticleTextures, StatusParticleRig } from '../systems/statusParticles';
import { daForma, FORMA } from '../systems/formas';
import type { EstiloMundo } from '../data/estilos';
import { atlasJefe, atlasesJefe } from '../systems/jefeRig';
import { ATLAS_BICHO, ATLAS_SUBJEFE } from '../systems/bichoRig';
import type { ZoneId } from '../types';
import type { MusicaZona } from '../systems/audio';
import { muestraLogoZona } from '../ui/hud/logos';
import { NIVEL_ZONA } from '../systems/nivel';
import { MAP_ROOMS } from '../world/mapData';
import { subjefeDeZona } from '../data/subjefes';
import { createProceduralPropTextures } from '../world/proceduralTextures';
import { buildZone, type BuiltZone } from '../world/zones';
import { Scenery, disposeObject, disposeZoneGroup, addRimLight } from '../world/scenery';
import { liberaProyectil } from '../systems/proyectiles';
import { GROUNDED_BILLBOARD_Q, createGroundedSpriteGeometry, createContactShadow, createOcclusionSilhouetteMaterial, acercaProfundidad } from './comun';
import { sesionMaz } from './mazmorra';
import type { JuramentoGame } from '../main';
import { cubierta } from '../world/zonas/piezas';
import { brilloCristal } from '../systems/jefeRig';
import type { Obra } from '../world/zonas/comun';

/** Escena: luces, carga de texturas, estilo del mundo, zonas y Sela */

const AMBIENTE_ZONA: Record<ZoneId, string> = {
  vado_ceniza: 'amb_vado',
  prados_ceniza: 'amb_prados',
  vega_cuarzo: 'amb_vega',
  sendero_molino: 'amb_molino',
  sima_cuarzo: 'amb_sima',
  alto_sello: 'amb_alto_sello',
  cripta_ceniza: 'amb_cripta',
  capilla_escarcha: 'amb_capilla',
  claustro_juicio: 'amb_claustro',
  bosque_petrificado: 'amb_bosque',
  marisma_sal: 'amb_marisma',
  cumbres_heladas: 'amb_cumbres',
  minas_cuarzo: 'amb_minas',
  balsa_hundida: 'amb_marisma',
  camara_horno: 'amb_cripta',
  abside_coro: 'amb_capilla',
};

/** Los pueblos tienen su musica; el resto comparte la de siempre hasta que haya mas */
// las salas de subjefe llevan la musica de su mazmorra
const MUSICA_ZONA: Partial<Record<ZoneId, 'pueblo' | MusicaZona>> = { vado_ceniza: 'pueblo', alto_sello: 'pueblo', prados_ceniza: 'prados', vega_cuarzo: 'vega', sendero_molino: 'molino', sima_cuarzo: 'sima', cripta_ceniza: 'cripta', capilla_escarcha: 'capilla', claustro_juicio: 'claustro', minas_cuarzo: 'minas', cumbres_heladas: 'cumbres', bosque_petrificado: 'bosque', marisma_sal: 'marisma', balsa_hundida: 'marisma', camara_horno: 'cripta', abside_coro: 'capilla' };
export const musicaDeZona = (zona: ZoneId): 'pueblo' | 'vado' | MusicaZona => MUSICA_ZONA[zona] ?? 'vado';
export const ambienteDeZona = (zona: ZoneId): string => AMBIENTE_ZONA[zona] ?? null;

export function initLightsAndParticles(this: JuramentoGame): void {
  this.scene.add(this.hemiLight);

  const isMobile =
    window.matchMedia?.('(pointer: coarse)').matches ||
    Math.min(window.innerWidth, window.innerHeight) < 500;

  this.dirLight.position.set(9, 18, 10);
  this.dirLight.castShadow = true;
  const shadowRes = isMobile ? 1024 : 1536;
  this.dirLight.shadow.mapSize.set(shadowRes, shadowRes);
  this.dirLight.shadow.camera.near = 2;
  this.dirLight.shadow.camera.far = 58;
  this.dirLight.shadow.camera.left = -21;
  this.dirLight.shadow.camera.right = 21;
  this.dirLight.shadow.camera.top = 21;
  this.dirLight.shadow.camera.bottom = -19;
  this.dirLight.shadow.bias = -0.0004;
  this.dirLight.shadow.normalBias = 0.035;
  this.dirLight.shadow.radius = isMobile ? 4.5 : 3.4; // Soft PCF diorama shadow edges
  this.scene.add(this.dirLight);
  this.scene.add(this.dirLight.target);

  // Pooled PointLights kept always visible to avoid mid-game shader recompiles (2 on mobile, 3 on desktop + 1 spell flashLight = max 4)
  const maxLights = isMobile ? 2 : 3;
  for (let i = 0; i < maxLights; i++) {
    const pl = new THREE.PointLight(0xffaa44, 0, 18, 1.6);
    pl.position.set(0, 2.5, 0);
    this.scene.add(pl);
    this.pooledLights.push(pl);
  }

  // Quartz storm floating crystal dust particles
  const count = 260;
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    positions[i * 3] = (Math.random() - 0.5) * 44;
    positions[i * 3 + 1] = Math.random() * 6 + 0.3;
    positions[i * 3 + 2] = (Math.random() - 0.5) * 44;
  }
  const vida = new Float32Array(count), datos = new Float32Array(count * 4), giro = new Float32Array(count), vel = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    vida[i] = Math.random();
    datos[i * 4] = Math.random(); datos[i * 4 + 1] = Math.random() * 6.283; datos[i * 4 + 2] = 1; datos[i * 4 + 3] = 1;
    giro[i] = 1;
    vel[i * 3] = 1; vel[i * 3 + 1] = -0.3;
  }
  const pGeo = new THREE.BufferGeometry();
  pGeo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  pGeo.setAttribute('aVida', new THREE.BufferAttribute(vida, 1));
  pGeo.setAttribute('aDatos', new THREE.BufferAttribute(datos, 4));
  pGeo.setAttribute('aGiro', new THREE.BufferAttribute(giro, 1));
  pGeo.setAttribute('aVel', new THREE.BufferAttribute(vel, 3));
  const pMat = new THREE.PointsMaterial({
    color: 0x9ceeff,
    size: 0.2,
    transparent: true,
    opacity: 0.25,
    depthWrite: false,
  });
  this.formaClima = daForma(pMat, false);
  this.stormPoints = new THREE.Points(pGeo, pMat);
  this.scene.add(this.stormPoints);

  // Rain streaks (LineSegments) for Rain (Lluvia) weather state
  const rainCount = 220;
  const rainPositions = new Float32Array(rainCount * 2 * 3);
  for (let i = 0; i < rainCount; i++) {
    const rx = (Math.random() - 0.5) * 42;
    const ry = Math.random() * 8.5 + 0.4;
    const rz = (Math.random() - 0.5) * 42;
    const base = i * 6;
    rainPositions[base] = rx;
    rainPositions[base + 1] = ry;
    rainPositions[base + 2] = rz;
    rainPositions[base + 3] = rx - 0.14;
    rainPositions[base + 4] = ry - 0.56;
    rainPositions[base + 5] = rz;
  }
  const rGeo = new THREE.BufferGeometry();
  rGeo.setAttribute('position', new THREE.BufferAttribute(rainPositions, 3));
  const rMat = new THREE.LineBasicMaterial({
    color: 0xb4dcf5,
    transparent: true,
    opacity: 0.0,
    depthWrite: false,
  });
  this.rainLines = new THREE.LineSegments(rGeo, rMat);
  this.rainLines.visible = false;
  this.scene.add(this.rainLines);
}
/** Cada estilo del mundo se carga la primera vez que se pide */
export function cargaEscenario(this: JuramentoGame, id: EstiloMundo, sima = this.textures.sima, bark = this.textures.pineBark): Promise<Scenery> {
  let p = this.escenarios.get(id);
  if (!p) {
    p = Scenery.load(sima, bark, Math.min(8, this.renderer.capabilities.getMaxAnisotropy()), id === 'hoy' ? undefined : id);
    p.catch(() => this.escenarios.delete(id));
    this.escenarios.set(id, p);
  }
  return p;
}
/** Cambia el decorado sin tocar nada mas: posicion, enemigos y combate siguen como estaban */
export async function cambiaEstilo(this: JuramentoGame, id: EstiloMundo): Promise<void> {
  if (id === this.estilo) return;
  const antes = this.estilo;
  this.estilo = id;
  this.hud.applyWorldStyle(id);
  try {
    const esc = await this.cargaEscenario(id);
    if (this.estilo !== id) return; // ya se pidio otro
    this.textures.scenery = esc;
    if (this.currentZone) this.montaDecorado(this.currentZone.id);
    this.persistSettings();
  } catch {
    this.estilo = antes;
    this.hud.applyWorldStyle(antes);
    this.hud.toast('No se pudo cargar ese estilo del mundo', 2.6);
  }
}

export async function loadCoreAssets(this: JuramentoGame): Promise<void> {
  const [cobble, grass, sima, stoneWall, pineFoliage, pineBark, bushFoliage, moss] = await Promise.all([
    this.loadTexture('assets/textures/tex_cobble.png'),
    this.loadTexture('assets/textures/tex_grass.png'),
    this.loadTexture('assets/textures/tex_sima.png'),
    this.loadTexture('assets/textures/tex_stone_wall.png'),
    this.loadTexture('assets/textures/tex_pine_foliage.png'),
    this.loadTexture('assets/textures/tex_pine_bark.png'),
    this.loadTexture('assets/textures/tex_bush_foliage.png'),
    this.loadTexture('assets/textures/tex_moss.png'),
  ]);
  const props = createProceduralPropTextures();
  for (const t of [cobble, grass, sima, stoneWall, pineFoliage, pineBark, bushFoliage, moss, ...Object.values(props)]) {
    t.userData.shared = true;
    this.renderer.initTexture(t);
  }
  const scenery = await this.cargaEscenario(this.estilo, sima, pineBark);
  this.textures = { cobble, grass, sima, stoneWall, pineFoliage, pineBark, bushFoliage, moss, props, scenery };
  await this.rig.equip(this.progress.equippedArmor, this.progress.equippedWeapon);

  // Lo justo para el titulo: atlas de los enemigos comunes, primera forma del Centinela (calienta shaders) y NPCs.
  // Cualquier custodio de fase posterior, sus hojas y los finales se cargan al entrar en partida (precargaDiferida).
  const spritePaths = [
    atlasJefe('centinela', 1),
    ATLAS_BICHO,
    ...imagenesDePersonajes(),
  ];
  await Promise.all(
    spritePaths.map(async (p) => {
      const tex = await this.loadTexture(p, true);
      tex.userData.shared = true;
      this.renderer.initTexture(tex);
      this.spriteTexCache.set(p, tex);
    })
  );

  // Láminas cuadro a cuadro de los especiales: carga anticipada y subida a la GPU antes de empezar
  const [hojaCorriente, hojaMarea, hojaDerrumbe] = await Promise.all([
    this.loadTexture('assets/efectos/corriente.png'),
    this.loadTexture('assets/efectos/marea.png'),
    this.loadTexture('assets/efectos/derrumbe.png'),
  ]);
  for (const t of [hojaCorriente, hojaMarea, hojaDerrumbe]) {
    t.colorSpace = THREE.SRGBColorSpace;
    t.magFilter = THREE.LinearFilter;
    t.minFilter = THREE.LinearMipmapLinearFilter;
    t.generateMipmaps = true;
    t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping;
    t.needsUpdate = true;
    this.renderer.initTexture(t);
  }
  this.magia.asignarTexturasHojas({ corriente: hojaCorriente, marea: hojaMarea, derrumbe: hojaDerrumbe });

  // Iconos de habilidad (pequenos): calentar ya para que el HUD de combate no parpadee
  for (const url of [
    'assets/ui/atb/icon_ember.png',
    'assets/ui/atb/icon_frost_ring.png',
    'assets/ui/atb/icon_mend.png',
    'assets/ui/atb/icon_storm_lash.png',
    'assets/ui/atb/icon_night_veil.png',
    'assets/ui/atb/icon_crystal_judgment.png',
    'assets/ui/atb/icon_guard_break.png',
    'assets/ui/atb/icon_whirl.png',
  ]) {
    const img = new Image();
    img.src = url;
  }
}

/** Textura de sprite bajo demanda: si aun no estaba en cache la empieza a cargar y la devuelve ya para el material. */
export function cargaTexturaSprite(this: JuramentoGame, p: string): THREE.Texture {
  let tex = this.spriteTexCache.get(p);
  if (!tex) {
    tex = this.texLoader.load(p, (t) => {
      t.colorSpace = THREE.SRGBColorSpace;
      t.magFilter = THREE.NearestFilter;
      t.minFilter = THREE.NearestFilter;
      t.generateMipmaps = false;
      this.renderer.initTexture(t);
    });
    tex.colorSpace = THREE.SRGBColorSpace;
    tex.magFilter = THREE.NearestFilter;
    tex.minFilter = THREE.NearestFilter;
    tex.generateMipmaps = false;
    tex.userData.shared = true;
    this.spriteTexCache.set(p, tex);
  }
  return tex;
}

/** Resto de hojas de custodios y finales: no bloquea el titulo, se carga al empezar/continuar partida. */
export function precargaDiferida(this: JuramentoGame): Promise<void> {
  if (this.cargaDiferida) return this.cargaDiferida;
  const spritePaths = [
    'assets/sprites/boss_centinela.png',
    'assets/sprites/boss_centinela_awakened.png',
    'assets/sprites/boss_maren.png',
    'assets/sprites/boss_maren_awakened.png',
    'assets/sprites/boss_rey_ciego.png',
    'assets/sprites/boss_rey_ciego_awakened.png',
    ...['centinela', 'maren', 'rey_ciego'].flatMap(atlasesJefe),
  ];
  this.cargaDiferida = (async () => {
    await Promise.all(spritePaths.map(async (p) => {
      if (this.spriteTexCache.has(p)) return;
      const tex = await this.loadTexture(p, true);
      tex.userData.shared = true;
      this.renderer.initTexture(tex);
      this.spriteTexCache.set(p, tex);
    }));
  })();
  return this.cargaDiferida;
}

export function buildPlayerRig(this: JuramentoGame): void {
  const mat = new THREE.MeshStandardMaterial({
    map: this.selaTex,
    emissiveMap: this.selaTex,
    transparent: true,
    alphaTest: 0.45,
    side: THREE.DoubleSide,
    roughness: 0.85,
    metalness: 0.05,
    emissive: new THREE.Color(0x000000),
    emissiveIntensity: 0,
  });
  addRimLight(mat, 1.2 / RIG_W);
  acercaProfundidad(mat);
  const planeGeo = createGroundedSpriteGeometry(RIG_W * RIG_M_POR_PX, RIG_H * RIG_M_POR_PX, RIG_PAD);
  const plane = new THREE.Mesh(planeGeo, mat);
  plane.position.y = 0.04;
  plane.castShadow = true;
  plane.renderOrder = 10;
  this.selaMesh = plane;
  this.playerGroup.add(plane);

  // Reusable 2-layer billboarded pixel-art status particles (local_coords = true, attached to Sela)
  this.statusParticleTextures = loadStatusParticleTextures(this.texLoader);
  this.playerStatusParticles = new StatusParticleRig(this.statusParticleTextures, {
    baseAmount: 18,
    sparkAmount: 8,
    emissionShape: 'box',
    boxSize: [0.76, 0.95, 0.42],
    centerY: 1.05,
    sizeMultiplier: 1.0,
  });
  this.playerGroup.add(this.playerStatusParticles.group);

  // Occlusion silhouette mesh: pivoted at feet, offset slightly toward camera (+z) so it never self-occludes
  this.selaSilMat = createOcclusionSilhouetteMaterial(this.selaTex, 0x72e8ff, 0.68, 1, 1, true);
  this.selaSilhouetteMesh = new THREE.Mesh(planeGeo, this.selaSilMat);
  this.selaSilhouetteMesh.position.set(0, 0.04, 0.05);
  this.selaSilhouetteMesh.renderOrder = 25;
  this.playerGroup.add(this.selaSilhouetteMesh);

  this.playerGroup.add(createContactShadow(0.68));

  // Charge attack ring around Sela's feet
  const ringGeo = new THREE.RingGeometry(0.65, 0.85, 24);
  ringGeo.rotateX(-Math.PI / 2);
  const ringMat = new THREE.MeshBasicMaterial({
    color: 0x72e0ee,
    transparent: true,
    opacity: 0,
    side: THREE.DoubleSide,
    depthWrite: false,
  });
  this.chargeRing = new THREE.Mesh(ringGeo, ringMat);
  this.chargeRing.position.y = 0.08;
  this.playerGroup.add(this.chargeRing);

  this.playerGroup.add(this.escudo.mesh);
  this.playerGroup.add(this.ascua.group);

  this.scene.add(this.playerGroup);
  this.scene.add(this.impactVfx.group);
  this.scene.add(this.magia.group);
  this.magia.alRomper = (x, y, z, color) => this.impactVfx.shatter(x, y, z, 0, 1, 2, color);
  this.rig.update(0, 0, false);
}

export function applyEquippedArmorSprite(this: JuramentoGame): void {
  void this.rig.equip(this.progress.equippedArmor, this.progress.equippedWeapon);
}

export function updateDirectionRow(this: JuramentoGame, dx: number, dz: number): void {
  const angle = Math.atan2(dz, dx); // 0 = +X (East), PI/2 = +Z (South)
  // Map to 8 rows: 0=S, 1=SW, 2=W, 3=NW, 4=N, 5=NE, 6=E, 7=SE
  const octant = Math.round(angle / (Math.PI / 4));
  const map: Record<number, number> = {
    2: 0,  // S
    3: 1,  // SW
    4: 2,  // W
    [-4]: 2, // W
    [-3]: 3, // NW
    [-2]: 4, // N
    [-1]: 5, // NE
    0: 6,  // E
    1: 7,  // SE
  };
  this.playerDirRow = map[octant] ?? 0;
}

/** Construye el decorado de la zona (suelo, casas, luces, niebla) y retira el anterior */
export function montaDecorado(this: JuramentoGame, zoneId: ZoneId): BuiltZone {
  if (this.currentZone) {
    this.scene.remove(this.currentZone.group);
    disposeZoneGroup(this.currentZone.group);
  }
  const built = buildZone(zoneId, this.textures, this.progress);
  this.currentZone = built;
  this.scene.add(built.group);

  // Apply zone lighting & fog
  this.fog.color.setHex(built.fogColor);
  this.fog.density = built.fogDensity;
  (this.scene.background as THREE.Color).setHex(built.fogColor);
  this.hemiLight.color.setHex(built.ambientSky);
  this.hemiLight.groundColor.setHex(built.ambientGround);
  this.hemiLight.intensity = built.ambientIntensity;
  this.dirLight.color.setHex(built.sunColor);
  this.dirLight.intensity = built.sunIntensity;

  this.baseLightIntensities = [];
  for (let i = 0; i < this.pooledLights.length; i++) {
    const lp = built.lanternPositions[i];
    if (lp) {
      this.pooledLights[i].position.set(lp.x, lp.y, lp.z);
      this.pooledLights[i].color.setHex(lp.color);
      this.pooledLights[i].intensity = lp.intensity;
      this.baseLightIntensities[i] = lp.intensity;
    } else {
      this.pooledLights[i].intensity = 0;
      this.baseLightIntensities[i] = 0;
    }
  }
  this.empiezaMazmorra();
  return built;
}

/** El atlas de los subjefes solo vive mientras se esta en su sala */
export function cargaAtlasSubjefes(this: JuramentoGame): THREE.Texture {
  let tex = this.spriteTexCache.get(ATLAS_SUBJEFE);
  if (!tex) {
    tex = this.texLoader.load(ATLAS_SUBJEFE, (t) => { t.colorSpace = THREE.SRGBColorSpace; this.renderer.initTexture(t); });
    tex.colorSpace = THREE.SRGBColorSpace;
    this.spriteTexCache.set(ATLAS_SUBJEFE, tex);
  }
  return tex;
}
function liberaAtlasSubjefes(this: JuramentoGame): void {
  const tex = this.spriteTexCache.get(ATLAS_SUBJEFE);
  if (!tex) return;
  this.spriteTexCache.delete(ATLAS_SUBJEFE);
  tex.dispose();
}

export function loadZone(this: JuramentoGame, zoneId: ZoneId, spawnX: number, spawnZ: number): void {
  desmonta(this);
  quitaMarcas(this);
  this.limpiaNpcs();
  this.audio.stopCustodianPhaseVoice();
  for (const e of this.enemies) {
    e.statusParticles?.dispose();
    this.scene.remove(e.group);
    e.bicho?.rig.dispose();
    disposeObject(e.group);
  }
  this.enemies = [];
  liberaAtlasSubjefes.call(this);
  for (const v of this.vfxList) {
    this.vfxGroup.remove(v.mesh);
    if (!liberaProyectil(v.mesh)) disposeObject(v.mesh);
  }
  this.vfxList = [];
  for (const a of this.dashAfterimages) {
    this.vfxGroup.remove(a.mesh);
    disposeObject(a.mesh);
  }
  this.dashAfterimages = [];
  this.resetCombatState(false);

  const cambiaDeZona = this.currentZone?.id !== zoneId || !this.progress.zonasPresentadas.includes(zoneId);
  this.nivelEntradaZona = this.progress.level;
  this.progress.zone = zoneId;
  if (!Array.isArray(this.progress.discoveredRooms)) {
    this.progress.discoveredRooms = ['vado_ceniza'];
  }
  if (!Array.isArray(this.progress.unlockedFastTravelPois)) {
    this.progress.unlockedFastTravelPois = ['poi_vado_plaza'];
  }
  const newlyDiscovered = !this.progress.discoveredRooms.includes(zoneId);
  if (newlyDiscovered) {
    this.progress.discoveredRooms.push(zoneId);
  }
  const roomDef = MAP_ROOMS[zoneId];
  let unlockedNewPoi = false;
  if (roomDef) {
    for (const poi of roomDef.fast_travel_points) {
      if (!this.progress.unlockedFastTravelPois.includes(poi.poi_id)) {
        this.progress.unlockedFastTravelPois.push(poi.poi_id);
        unlockedNewPoi = true;
      }
    }
  }
  this.mazSesion = sesionMaz();
  this.mazGuardas = false;
  const built = this.montaDecorado(zoneId);
  [spawnX, spawnZ] = this.entraMazmorra(spawnX, spawnZ);

  // Spawn NPCs
  this.creaNpcs(built);

  // El atlas de subjefes se carga solo al entrar en su sala
  if (subjefeDeZona(zoneId)) cargaAtlasSubjefes.call(this);

  // Spawn enemies & bosses
  for (const sp of refuerza(built, this.progress, [spawnX, spawnZ], (s) => ENEMY_ARCHETYPES[s.kind].isBoss)) {
    this.spawnEnemy(sp.id, sp.kind, sp.x, sp.z);
  }

  this.syncArenaNpcsForBossBattle();
  this.refreshQuestMarkers();

  this.playerGroup.position.set(spawnX, 0, spawnZ);
  this.camFocusX = spawnX;
  this.camFocusZ = spawnZ;
  this.smoothCamDist = 11.8 * (this.cameraDistancePercent / 100);
  // Strict 45-degree diorama camera perspective (dy = dz = camDist -> atan2(camDist, camDist) = 45°)
  this.camera.position.set(spawnX, 0.85 + this.smoothCamDist, spawnZ + this.smoothCamDist);
  this.camera.lookAt(spawnX, 0.85, spawnZ);
  this.alignAllBillboardsToCamera();

  this.stormActive = false;
  this.weather = 'despejado';
  this.stormClock = 0;
  this.audio.setRainAmbience(false);
  this.audio.ambiente(this.screen === 'playing' ? ambienteDeZona(zoneId) : null);
  this.rebuildBossDropsForZone(zoneId);

  // en el Boss Rush el rotulo taparia al jefe; su musica y su aviso los pone entra()
  if (this.screen === 'playing' && !this.rush) {
    if (this.hasActiveBoss() || this.getActiveSubjefe()) {
      this.audio.playBossPhaseBgm(1);
    } else {
      this.audio.playBgm(musicaDeZona(zoneId), 1200);
    }
    if (newlyDiscovered) {
      if (unlockedNewPoi) this.hud.toast('Región descubierta · Viaje rápido desbloqueado', 2.8);
    }
    if (cambiaDeZona) {
      const primera = !this.progress.zonasPresentadas.includes(zoneId);
      if (primera) this.progress.zonasPresentadas.push(zoneId);
      muestraLogoZona(zoneId, primera);
    }
    this.avisaNivel(NIVEL_ZONA[zoneId][0]);
    void saveProgress(this.snapshotProgress());
  }
}

export function isNightTime(this: JuramentoGame): boolean {
  const h = this.progress.worldTimeHours;
  return h >= 20.0 || h < 5.0;
}

export function getTimePhaseLabel(this: JuramentoGame): string {
  const h = this.progress.worldTimeHours;
  if (h >= 5.0 && h < 7.5) return 'Amanecer';
  if (h >= 7.5 && h < 17.5) return 'Día';
  if (h >= 17.5 && h < 20.0) return 'Atardecer';
  return 'Noche';
}

export function formatClockText(this: JuramentoGame): string {
  const totalMins = Math.floor(((this.progress.worldTimeHours % 24) + 24) % 24 * 60);
  const hh = String(Math.floor(totalMins / 60)).padStart(2, '0');
  const mm = String(totalMins % 60).padStart(2, '0');
  return `${hh}:${mm}`;
}

export function getWeatherLabel(this: JuramentoGame): string {
  if (this.weather === 'tormenta') return 'Tormenta de cuarzo';
  if (this.weather === 'lluvia') return 'Lluvia';
  if (this.weather === 'ceniza') return 'Ceniza ligera';
  return 'Despejado';
}

export function alignAllBillboardsToCamera(this: JuramentoGame): void {
  const q = GROUNDED_BILLBOARD_Q;
  if (this.selaMesh) this.selaMesh.quaternion.copy(q);
  if (this.selaSilhouetteMesh) this.selaSilhouetteMesh.quaternion.copy(q);
  for (const sp of this.npcSprites) {
    sp.quaternion.copy(q);
  }
  for (const e of this.enemies) {
    if (e.dead) continue;
    e.spriteMesh.quaternion.copy(q);
    if (e.silhouetteMesh) e.silhouetteMesh.quaternion.copy(q);
  }
  for (const ghost of this.dashAfterimages) {
    ghost.mesh.quaternion.copy(q);
  }
}

/**
 * Precompila con compileAsync los programas de todas las zonas (incluidos los materiales propios de cada
 * bioma, los de profundidad de sombras y el cristal de los rivales) antes de mostrar el titulo, para que no
 * se compile ningun shader al entrar en una zona o en pleno combate. Los materiales de muestra se conservan
 * para no liberar los programas de la cache de Three.
 */
export async function precalientaMateriales(this: JuramentoGame): Promise<void> {
  const esc = this.textures.scenery;
  const mats = new Set<THREE.Material>();
  for (const m of Object.values(esc.mats)) mats.add(m);
  // cubierta (nieve/sal/ceniza sobre roca) con su onBeforeCompile real, en sus variantes de color y relieve
  const encima = Object.keys(esc.bioma).find((k) => esc.map[k]) ?? Object.keys(esc.map)[0];
  const roca = Object.keys(esc.map).find((k) => k !== encima && esc.map[k]) ?? encima;
  for (const p of [{ color: 0xffffff }, { vertexColors: true }, { flatShading: false }, { vertexColors: true, flatShading: false }]) {
    mats.add(cubierta({ esc } as unknown as Obra, roca, encima, p, 0.5, 0xffffff));
  }

  const mapA = this.textures.cobble, mapB = this.textures.sima;
  const std = (o: THREE.MeshStandardMaterialParameters): THREE.MeshStandardMaterial => new THREE.MeshStandardMaterial({ roughness: 0.9, ...o });
  const basic = (o: THREE.MeshBasicMaterialParameters): THREE.MeshBasicMaterial => new THREE.MeshBasicMaterial(o);
  const lambert = (o: THREE.MeshLambertMaterialParameters): THREE.MeshLambertMaterial => new THREE.MeshLambertMaterial({ map: mapA, ...o });
  const puntos = (o: THREE.PointsMaterialParameters): THREE.PointsMaterial => new THREE.PointsMaterial({ transparent: true, depthWrite: false, ...o });
  const S = THREE.DoubleSide, A = THREE.AdditiveBlending;
  const paleta: THREE.Material[] = [
    std({ map: mapA }), std({ map: mapA, vertexColors: true }), std({ map: mapA, flatShading: true }), std({ map: mapA, vertexColors: true, flatShading: true }),
    std({ map: mapA, side: S }), std({ map: mapA, vertexColors: true, side: S }),
    std({ map: mapA, alphaTest: 0.5, side: S }),
    std({ map: mapA, emissiveMap: mapB, emissive: 0xffffff, emissiveIntensity: 1 }),
    std({ map: mapA, emissiveMap: mapB, emissive: 0xffffff, emissiveIntensity: 1, side: S }),
    std({ map: mapA, transparent: true, depthWrite: true }),
    std({ map: mapA, transparent: true, depthWrite: false }),
    std({ map: mapA, vertexColors: true, transparent: true, side: S, alphaTest: 0.5, emissiveMap: mapB, emissive: 0xffffff }),
    std({ map: mapA, emissiveMap: mapB, emissive: 0xffffff, transparent: true, alphaTest: 0.45, side: S }),
    std({}), std({ vertexColors: true }), std({ transparent: true, depthWrite: true }), std({ transparent: true, depthWrite: false }),
    basic({}), basic({ map: mapA, transparent: true, blending: A, depthWrite: false }),
    basic({ map: mapA, transparent: true, side: S, blending: A, depthWrite: false }),
    basic({ map: mapA, transparent: true, side: S, depthWrite: false }),
    basic({ map: mapA, transparent: true, alphaTest: 0.1, side: S, depthWrite: false }),
    basic({ transparent: true, depthWrite: false }),
    basic({ transparent: true }),
    basic({ vertexColors: true, transparent: true, side: S, blending: A, depthWrite: false }),
    basic({ transparent: true, side: S, blending: A, depthWrite: false }),
    basic({ transparent: true, blending: A, depthWrite: false }),
    lambert({ alphaTest: 0.5, side: S }), lambert({ alphaTest: 0.5, side: S, vertexColors: true }),
    puntos({ vertexColors: true, blending: A }), puntos({ map: mapA, blending: THREE.NormalBlending }),
  ];
  for (const m of paleta) { m.userData.shared = true; mats.add(m); }

  // Cristal de rivales/custodios (brilloCristal): mismo material que crea spawnEnemy
  const matCristal = new THREE.MeshStandardMaterial({ map: mapA, transparent: true, alphaTest: 0.3, side: S, roughness: 0.8, emissive: 0x000000, emissiveMap: mapB });
  brilloCristal(matCristal, this.relojJefe);
  matCristal.userData.shared = true;
  mats.add(matCristal);
  // NPC y enemigos sin esqueleto: material con contraluz (addRimLight)
  const matNpc = new THREE.MeshStandardMaterial({ map: mapA, transparent: true, alphaTest: 0.45, side: S, roughness: 0.85 });
  addRimLight(matNpc);
  matNpc.userData.shared = true;
  mats.add(matNpc);
  if (this.selaMesh) mats.add(this.selaMesh.material as THREE.Material);
  // Siluetas de oclusion (NPC y enemigos) y la de Sela con acercaProfundidad
  const silEnemigo = createOcclusionSilhouetteMaterial(mapA, 0x72e8ff, 0.62);
  silEnemigo.userData.shared = true;
  mats.add(silEnemigo);
  mats.add(createOcclusionSilhouetteMaterial(mapA, 0x72e8ff, 0.62, 1, 1, true));

  // Escena de muestra con las mismas luces que la escena real (la clave de programa incluye su numero)
  const escena = new THREE.Scene();
  escena.fog = new THREE.FogExp2(0x161b22, 0.015);
  const hemi = new THREE.HemisphereLight(0x70849c, 0x2c2926, 1.4);
  const dir = new THREE.DirectionalLight(0xffd7a8, 2.3);
  dir.position.set(2, 4, 3);
  dir.castShadow = true;
  dir.shadow.mapSize.set(256, 256);
  dir.shadow.camera.left = dir.shadow.camera.bottom = -3;
  dir.shadow.camera.right = dir.shadow.camera.top = 3;
  dir.shadow.camera.near = 0.5; dir.shadow.camera.far = 12;
  escena.add(hemi, dir, dir.target);
  for (let i = 0; i < 4; i++) escena.add(new THREE.PointLight(0xffaa44, 0, 18, 1.6));
  const geo = new THREE.PlaneGeometry(1, 1);
  geo.setAttribute('suave', new THREE.BufferAttribute(new Float32Array(12), 3));
  geo.setAttribute('aCell', new THREE.BufferAttribute(new Float32Array(8), 2));
  const geoPuntos = new THREE.BufferGeometry();
  geoPuntos.setAttribute('position', new THREE.BufferAttribute(new Float32Array(3), 3));
  const grupo = new THREE.Group();
  for (const m of mats) {
    const mesh = m instanceof THREE.PointsMaterial ? new THREE.Points(geoPuntos, m) : new THREE.Mesh(geo, m);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    grupo.add(mesh);
  }
  escena.add(grupo);
  const cam = new THREE.PerspectiveCamera(50, 1, 0.1, 50);
  cam.position.set(0, 0, 4);
  cam.lookAt(0, 0, 0);
  // Materiales de profundidad de sombra (alphaTest/mapa) que Three crea al vuelo para los recortes:
  // se compilan en una escena sin niebla, igual que el pase de sombras
  const escenaProf = new THREE.Scene();
  escenaProf.add(new THREE.HemisphereLight(0x70849c, 0x2c2926, 1.4));
  const dirProf = new THREE.DirectionalLight(0xffd7a8, 2.3);
  dirProf.position.set(2, 4, 3);
  dirProf.castShadow = true;
  escenaProf.add(dirProf, dirProf.target);
  for (let i = 0; i < 4; i++) escenaProf.add(new THREE.PointLight(0xffaa44, 0, 18, 1.6));
  for (const alphaTest of [0, 0.5]) for (const side of [THREE.FrontSide, THREE.BackSide, THREE.DoubleSide]) for (const map of [null, mapA]) {
    const dm = new THREE.MeshDepthMaterial({ map, alphaTest, side });
    (dm as unknown as { fog: boolean }).fog = false;
    dm.userData.shared = true;
    mats.add(dm);
    escenaProf.add(new THREE.Mesh(geo, dm));
  }
  // Los materiales de la escena se dibujan en el RenderTarget lineal del compositor: compilamos igual
  const previo = this.renderer.getRenderTarget();
  const rt = new THREE.WebGLRenderTarget(1, 1);
  this.renderer.setRenderTarget(rt);
  await this.renderer.compileAsync(escena, cam);
  // Un dibujo minimo con sombras compila tambien los materiales de profundidad y sube las texturas compartidas
  this.renderer.render(escena, cam);
  await this.renderer.compileAsync(escenaProf, cam);
  this.renderer.setRenderTarget(previo);
  rt.dispose();
  geo.dispose();
  geoPuntos.dispose();
  this.materialesPrecalentados = [...mats];
  calientaProgramas.call(this, mats);
}

/** Fuerza la consulta de uniformes/atributos de cada programa (ACTIVE_UNIFORMS/ACTIVE_ATTRIBUTES)
 *  durante la carga, no en el primer disparo en partida. */
export function calientaProgramas(this: JuramentoGame, mats: Iterable<THREE.Material>): void {
  const props = (this.renderer as unknown as { properties?: { get(m: THREE.Material): { currentProgram?: { getUniforms(): unknown } } } }).properties;
  if (!props) return;
  for (const m of mats) {
    const prog = props.get(m)?.currentProgram;
    if (prog) prog.getUniforms();
  }
}

/** Materiales de todos los objetos de la escena (incluidos los ocultos) */
export function materialesDeEscena(this: JuramentoGame): Set<THREE.Material> {
  const mats = new Set<THREE.Material>();
  this.scene.traverse((o) => {
    const m = (o as THREE.Mesh).material as THREE.Material | THREE.Material[] | undefined;
    if (Array.isArray(m)) for (const x of m) mats.add(x);
    else if (m) mats.add(m);
  });
  return mats;
}
