import { t as _t } from '../i18n/index';
import { MISIONES, ZONAS_DATOS } from '../contenido/carga';
import { completada } from '../contenido/motor';
import { ESTILO_INICIAL, estiloValido, type EstiloMundo } from '../data/estilos';
import { EQUIPMENT, ITEMS, WEAPONS } from '../data/items';
import { ordenValido } from '../data/hechizosArma';
import { CRAFT_RECIPES, idCofreDe, RECETAS_COFRE, RECETAS_INICIALES, recetasHeredadas } from '../data/recipes';
import { deleteState, loadState, saveState } from '@pillowfort/web-kit/platform';
import { idiomaInicial } from '../i18n';
import { reparaLlaves } from '../juego/llaves';
import { ACC_ASCENSO, MARCA_ASCENSO, multVidaAscenso, puertaLlavesCompletas } from '../juego/ascenso';
import type { AccessoryId, ArmorId, ElementType, PersistentProgress, PostFxLevel, SpellId, UserSettings, WeaponId, ZoneId } from '../types';
import { cargaMaxDe, leeEquipos } from './equipos';
import { deEscalaVieja, expParaSubir, nivelInicial, NIVEL_MAX } from './nivel';
import { vidaMaxima } from './progression';

const SAVE_KEY = 'juramento_cuarzo_save_v1';
const SETTINGS_KEY = 'juramento_cuarzo_settings_v1';

export const VALID_ZONES = Object.keys(ZONAS_DATOS) as ZoneId[];

export function createDefaultProgress(): PersistentProgress {
  const inicial = ordenValido('weapon.cracked_sword', 1, []);
  return {
    schemaVersion: 1,
    zone: 'vado_ceniza',
    playerX: 0,
    playerZ: 5.5,
    hp: 120,
    maxHp: 120,
    atb: 1.5,
    coins: 0,
    score: 0,
    level: 1,
    escala: 99,
    xp: 0,
    equippedWeapon: 'weapon.cracked_sword',
    unlockedWeapons: ['weapon.cracked_sword'],
    equippedArmor: 'armor.marked_rags',
    equippedAccessory: 'acc.none',
    ownedEquipment: ['armor.marked_rags', 'acc.none'],
    equippedSpells: inicial,
    equipos: [],
    ordenHechizos: { 'weapon.cracked_sword': [...inicial] },
    equipoActivo: 0,
    quickItems: ['potion_minor', 'antidote', 'crystal_splinter', 'resurrection_ember'],
    inventory: {
      potion_minor: 3,
      antidote: 2,
      crystal_splinter: 1,
      resurrection_ember: 1,
      quartz_dust: 4,
      cracked_bolt: 2,
    },
    discoveredRecipes: [...RECETAS_INICIALES],
    wellOpened: false,
    pozoForzado: false,
    millToll: 'unresolved',
    bossesDefeated: {
      centinela: false,
      maren: false,
      rey_ciego: false,
    },
    fragmentos: { garza: false, mastin: false, confesor: false },
    subjefesVencidos: { garza: false, mastin: false, confesor: false, viejo: false, perforador: false, juez: false },
    barreraVegaAbierta: false,
    centinelaEnfurecido: false,
    pendingBossDrops: [],
    journalNotes: [
      _t('sistemas.storage.llegada_a_vado_ceniza_el'),
    ],
    prioritizedQuestId: 'mq_well',
    activeMainQuestId: 'mq_well',
    activeSideQuestId: 'sq_mill_toll',
    worldTimeHours: 10.5,
    horasMundo: 0,
    subjefeCayo: { garza: -99, mastin: -99, confesor: -99, viejo: -99, perforador: -99, juez: -99 },
    discoveredRooms: ['vado_ceniza'],
    zonasPresentadas: [],
    tutorialArmas: false,
    unlockedFastTravelPois: ['poi_vado_plaza'],
    endingReached: null,
    mazmorras: [],
    marcas: [],
    misionPasos: {},
    misionesHechas: [],
    ojosAbiertos: false,
    ojosAbiertosNiveles: false,
  };
}

export async function loadProgress(clave = SAVE_KEY): Promise<{ hasSave: boolean; data: PersistentProgress }> {
  const def = createDefaultProgress();
  try {
    const raw = await loadState<Partial<PersistentProgress> | null>(clave, null);
    if (!raw || typeof raw !== 'object') {
      return { hasSave: false, data: def };
    }
    const zone = VALID_ZONES.includes(raw.zone as ZoneId) ? (raw.zone as ZoneId) : def.zone;
    const rawOwned = Array.isArray(raw.ownedEquipment) ? raw.ownedEquipment : def.ownedEquipment;
    const ownedEq: Array<ArmorId | AccessoryId> = Array.from(
      new Set(rawOwned.filter((id): id is ArmorId | AccessoryId => Boolean(EQUIPMENT[id as ArmorId | AccessoryId])))
    );
    if (!ownedEq.includes('acc.none')) ownedEq.push('acc.none');
    const pendingDrops = Array.isArray(raw.pendingBossDrops) ? [...raw.pendingBossDrops] : [];
    const hasPending = (c: 'centinela' | 'maren' | 'rey_ciego') => pendingDrops.some((d) => d.custodian === c);
    if (raw.bossesDefeated?.centinela && !hasPending('centinela') && !ownedEq.includes('armor.sentinel_cuirass')) {
      ownedEq.push('armor.sentinel_cuirass');
    }
    if (raw.bossesDefeated?.maren && !hasPending('maren') && !ownedEq.includes('armor.frost_mantle')) {
      ownedEq.push('armor.frost_mantle');
    }
    if (raw.bossesDefeated?.rey_ciego && !hasPending('rey_ciego') && !ownedEq.includes('armor.eternal_regalia')) {
      ownedEq.push('armor.eternal_regalia');
    }
    // Solo garantiza armadura inicial si el guardado no tiene ninguna (evita monedas infinitas al vender Harapos)
    if (!ownedEq.some((id) => EQUIPMENT[id]?.slot === 'armor')) ownedEq.unshift('armor.marked_rags');

    const rawWeapons = Array.isArray(raw.unlockedWeapons) ? raw.unlockedWeapons : def.unlockedWeapons;
    const unlockedWeapons: WeaponId[] = Array.from(
      new Set(rawWeapons.filter((w): w is WeaponId => Boolean(WEAPONS[w as WeaponId])))
    );
    if (unlockedWeapons.length === 0) unlockedWeapons.push(...def.unlockedWeapons);
    const equippedWeapon: WeaponId =
      WEAPONS[raw.equippedWeapon as WeaponId] && unlockedWeapons.includes(raw.equippedWeapon as WeaponId)
        ? (raw.equippedWeapon as WeaponId)
        : unlockedWeapons[0];

    const firstArmor = (ownedEq.find((id) => EQUIPMENT[id]?.slot === 'armor') ?? 'armor.marked_rags') as ArmorId;
    const equippedArmor: ArmorId =
      EQUIPMENT[raw.equippedArmor as ArmorId]?.slot === 'armor' && ownedEq.includes(raw.equippedArmor as ArmorId)
        ? (raw.equippedArmor as ArmorId)
        : firstArmor;
    const equippedAccessory: AccessoryId =
      EQUIPMENT[raw.equippedAccessory as AccessoryId]?.slot === 'accessory' &&
      ownedEq.includes(raw.equippedAccessory as AccessoryId)
        ? (raw.equippedAccessory as AccessoryId)
        : 'acc.none';

    const bossesDefeated = {
      centinela: Boolean(raw.bossesDefeated?.centinela),
      maren: Boolean(raw.bossesDefeated?.maren),
      rey_ciego: Boolean(raw.bossesDefeated?.rey_ciego),
    };
    const fragRaw = raw.fragmentos ?? ({} as Partial<PersistentProgress['fragmentos']>);
    const fragmentos = {
      garza: Boolean(fragRaw.garza),
      mastin: Boolean(fragRaw.mastin),
      confesor: Boolean(fragRaw.confesor),
    };
    const vencRaw = raw.subjefesVencidos ?? ({} as Partial<PersistentProgress['subjefesVencidos']>);
    const subjefesVencidos = {
      garza: Boolean(vencRaw.garza),
      mastin: Boolean(vencRaw.mastin),
      confesor: Boolean(vencRaw.confesor),
      viejo: Boolean(vencRaw.viejo),
      perforador: Boolean(vencRaw.perforador),
      juez: Boolean(vencRaw.juez),
    };
    const level = Math.max(
      1,
      Math.min(
        NIVEL_MAX,
        typeof raw.level === 'number' && Number.isFinite(raw.level)
          ? raw.escala === 99 ? Math.round(raw.level) : deEscalaVieja(Math.max(1, Math.round(raw.level)))
          : nivelInicial(bossesDefeated)
      )
    );
    const xpMax = level >= NIVEL_MAX ? 0 : expParaSubir(level);
    const xp = Math.max(
      0,
      Math.min(
        xpMax,
        typeof raw.xp === 'number' && Number.isFinite(raw.xp) ? Math.floor(raw.xp) : 0
      )
    );

    const maxHp = vidaMaxima(
      level,
      EQUIPMENT[equippedArmor]?.hpBonus ?? 0,
      EQUIPMENT[equippedAccessory]?.hpBonus ?? 0,
      multVidaAscenso(equippedAccessory)
    );
    const hp = raw.escala === 99 && Number.isFinite(raw.hp) && raw.hp! > 0 ? Math.max(1, Math.min(maxHp, raw.hp!)) : maxHp;

    const ordenHechizos: Partial<Record<WeaponId, (SpellId | null)[]>> = {};
    const rawOrden = raw.ordenHechizos && typeof raw.ordenHechizos === 'object' ? (raw.ordenHechizos as Record<string, unknown>) : {};
    for (const [k, v] of Object.entries(rawOrden)) {
      const w = k as WeaponId;
      if (WEAPONS[w]) ordenHechizos[w] = ordenValido(w, level, (Array.isArray(v) ? v : []) as (SpellId | null)[]);
    }
    const quickItems: string[] =
      Array.isArray(raw.quickItems) && raw.quickItems.length === 4
        ? raw.quickItems.map((iid, i) => (typeof iid === 'string' && ITEMS[iid] ? iid : def.quickItems[i]))
        : [...def.quickItems];

    const inventory: Record<string, number> = {};
    const rawInv = raw.inventory && typeof raw.inventory === 'object' ? raw.inventory : def.inventory;
    for (const [k, v] of Object.entries(rawInv)) {
      if (!ITEMS[k] || !Number.isFinite(v)) continue;
      const n = Math.floor(v);
      if (n >= 0) inventory[k] = n;
    }
    // Ningún camino deja al jugador sin Esquirla: quien ya venció a Maren sin su reliquia recibe su mitad al cargar.
    if (
      bossesDefeated.maren &&
      !hasPending('maren') &&
      !(inventory.crystal_shard_main > 0) &&
      !(inventory.shard_half_maren > 0)
    ) {
      inventory.shard_half_maren = 1;
    }
    if (
      (inventory.shard_half_maren ?? 0) > 0 &&
      (inventory.shard_half_abadesa ?? 0) > 0 &&
      !(inventory.crystal_shard_main > 0)
    ) {
      inventory.crystal_shard_main = 1;
      inventory.shard_half_maren = 0;
      inventory.shard_half_abadesa = 0;
    }

    const discoveredSet = new Set<ZoneId>(
      Array.isArray(raw.discoveredRooms)
        ? raw.discoveredRooms.filter((z): z is ZoneId => VALID_ZONES.includes(z as ZoneId))
        : ['vado_ceniza']
    );
    discoveredSet.add('vado_ceniza');
    discoveredSet.add(zone);
    const unlockedPoisSet = new Set<string>(
      Array.isArray(raw.unlockedFastTravelPois)
        ? raw.unlockedFastTravelPois.filter((p): p is string => typeof p === 'string')
        : ['poi_vado_plaza']
    );
    unlockedPoisSet.add('poi_vado_plaza');
    const mazmorras = Array.isArray(raw.mazmorras) ? raw.mazmorras.filter((p): p is string => typeof p === 'string') : [];
    const recetasRaw = Array.isArray(raw.discoveredRecipes) ? raw.discoveredRecipes : null;
    const recetasValidas = new Set(CRAFT_RECIPES.map((r) => r.id));
    const discoveredRecipes = recetasRaw
      ? Array.from(new Set(recetasRaw.filter((id): id is string => typeof id === 'string' && recetasValidas.has(id))))
      : recetasHeredadas(unlockedWeapons, ownedEq, mazmorras, unlockedWeapons.includes('weapon.frost_fang'));
    // Las recetas iniciales nuevas tambien entran en partidas guardadas antiguas
    for (const id of RECETAS_INICIALES) if (!discoveredRecipes.includes(id)) discoveredRecipes.push(id);
    // Partidas de antes de las armas de los subjefes: quien ya tiene un fragmento recibe su receta
    for (const [frag, receta] of [['garza', 'craft_salt_saber_t2'], ['mastin', 'craft_ash_greatsword_t2'], ['confesor', 'craft_quartz_estoc_t3']] as const)
      if (fragmentos[frag] && !discoveredRecipes.includes(receta)) discoveredRecipes.push(receta);
    if (((inventory.verdict_part_1 ?? 0) > 0 || (inventory.verdict_part_2 ?? 0) > 0 || (inventory.verdict_part_3 ?? 0) > 0) && !discoveredRecipes.includes('craft_night_verdict')) {
      discoveredRecipes.push('craft_night_verdict');
    }
    // Partidas viejas que ya abrieron cofres con receta reciben las recetas correspondientes
    for (const [clave, recId] of Object.entries(RECETAS_COFRE)) {
      const [z, idx] = clave.split(':');
      const id = idCofreDe(z as ZoneId, Number(idx));
      if (id && mazmorras.includes(`${z}:${id}`) && recetasValidas.has(recId) && !discoveredRecipes.includes(recId)) {
        discoveredRecipes.push(recId);
      }
    }
    const reyVencidoAntes = bossesDefeated.rey_ciego && !hasPending('rey_ciego');
    const ojosAbiertos = Boolean(raw.ojosAbiertos) || reyVencidoAntes;
    // Partidas viejas que ya vencieron al Rey reciben el poder y el 5.º segmento, no el salto de niveles.
    const ojosAbiertosNiveles = raw.ojosAbiertosNiveles === true || (raw.ojosAbiertosNiveles === undefined && reyVencidoAntes);
    const maxAtb = cargaMaxDe({ ojosAbiertos });
    const merged: PersistentProgress = {
      ...def,
      ...raw,
      zone,
      playerX: Number.isFinite(raw.playerX) ? raw.playerX! : def.playerX,
      playerZ: Number.isFinite(raw.playerZ) ? raw.playerZ! : def.playerZ,
      hp,
      maxHp,
      atb: Number.isFinite(raw.atb) ? Math.max(0, Math.min(maxAtb, raw.atb!)) : def.atb,
      ojosAbiertos,
      ojosAbiertosNiveles,
      coins: Number.isFinite(raw.coins) ? Math.max(0, Math.floor(raw.coins!)) : def.coins,
      score: Number.isFinite(raw.score) ? Math.max(0, Math.floor(raw.score!)) : def.score,
      level,
      escala: 99,
      xp,
      equippedWeapon,
      unlockedWeapons,
      equippedArmor,
      equippedAccessory,
      ownedEquipment: ownedEq,
      quickItems,
      inventory,
      discoveredRecipes,
      bossesDefeated,
      fragmentos,
      subjefesVencidos,
      barreraVegaAbierta: Boolean(raw.barreraVegaAbierta) || bossesDefeated.centinela,
      // antes de la llave del molino, el Pozo solo se abria a la fuerza
      pozoForzado: Boolean(raw.pozoForzado ?? raw.wellOpened),
      centinelaEnfurecido: Boolean(raw.centinelaEnfurecido) && !bossesDefeated.centinela,
      pendingBossDrops: pendingDrops,
      journalNotes:
        Array.isArray(raw.journalNotes) && raw.journalNotes.length > 0
          ? raw.journalNotes
          : [...def.journalNotes],
      prioritizedQuestId:
        typeof raw.prioritizedQuestId === 'string' || raw.prioritizedQuestId === null
          ? raw.prioritizedQuestId
          : def.prioritizedQuestId,
      activeMainQuestId:
        typeof raw.activeMainQuestId === 'string' || raw.activeMainQuestId === null
          ? raw.activeMainQuestId
          : def.activeMainQuestId,
      activeSideQuestId:
        typeof raw.activeSideQuestId === 'string' || raw.activeSideQuestId === null
          ? raw.activeSideQuestId
          : def.activeSideQuestId,
      horasMundo: Number.isFinite(raw.horasMundo) ? Math.max(0, raw.horasMundo!) : 0,
      subjefeCayo: { ...def.subjefeCayo, ...Object.fromEntries(Object.entries(raw.subjefeCayo ?? {}).filter(([k, v]) => k in def.subjefeCayo && Number.isFinite(v))) },
      worldTimeHours:
        Number.isFinite(raw.worldTimeHours)
          ? ((raw.worldTimeHours! % 24) + 24) % 24
          : def.worldTimeHours,
      mazmorras,
      discoveredRooms: Array.from(discoveredSet),
      // partidas anteriores a los emblemas: lo ya descubierto cuenta como visto
      tutorialArmas: Boolean(raw.tutorialArmas),
      zonasPresentadas: Array.isArray(raw.zonasPresentadas) ? raw.zonasPresentadas.filter((z) => VALID_ZONES.includes(z)) : Array.from(discoveredSet),
      unlockedFastTravelPois: Array.from(unlockedPoisSet),
    };
    merged.equipos = leeEquipos(raw.equipos, merged.unlockedWeapons, level, ordenHechizos, maxAtb);
    merged.equipoActivo = merged.equipos[raw.equipoActivo ?? 0] ? raw.equipoActivo ?? 0 : 0;
    const activo = merged.equipos[merged.equipoActivo];
    if (activo) {
      merged.equippedWeapon = activo.arma;
      merged.equippedSpells = ordenValido(activo.arma, level, ordenHechizos[activo.arma] ?? activo.habilidades);
      ordenHechizos[activo.arma] = merged.equippedSpells;
      activo.habilidades = merged.equippedSpells;
      merged.atb = activo.atb;
    } else {
      if (!ordenHechizos[equippedWeapon]) {
        const base = Array.isArray(raw.equippedSpells) ? (raw.equippedSpells as (SpellId | null)[]) : [];
        ordenHechizos[equippedWeapon] = ordenValido(equippedWeapon, level, base);
      }
      merged.equippedWeapon = equippedWeapon;
      merged.equippedSpells = ordenHechizos[equippedWeapon]!;
    }
    merged.ordenHechizos = ordenHechizos;
    merged.marcas = Array.isArray(raw.marcas) ? raw.marcas.filter((x) => typeof x === 'string') : [];
    reparaLlaves(merged.marcas, merged.inventory);
    if (puertaLlavesCompletas(merged) && !merged.marcas.includes(MARCA_ASCENSO)) {
      merged.marcas.push(MARCA_ASCENSO);
      if (!merged.ownedEquipment.includes(ACC_ASCENSO)) merged.ownedEquipment.push(ACC_ASCENSO);
    }
    merged.misionPasos = Object.fromEntries(Object.entries(raw.misionPasos ?? {}).filter(([k, v]) => k in MISIONES && Number.isInteger(v?.paso) && Number.isFinite(v?.cuenta)));
    // partidas de antes: lo ya cumplido cuenta como premiado
    merged.misionesHechas = Array.isArray(raw.misionesHechas)
      ? raw.misionesHechas.filter((x) => typeof x === 'string')
      : Object.keys(MISIONES).filter((k) => completada(merged, k, MISIONES[k]));
    if (raw.debilidadesVistas && typeof raw.debilidadesVistas === 'object' && !Array.isArray(raw.debilidadesVistas)) {
      const validos = new Set<string>(['physical', 'fire', 'frost', 'lightning', 'night', 'crystal']);
      const limpio: Record<string, ElementType[]> = {};
      for (const [k, v] of Object.entries(raw.debilidadesVistas)) {
        if (!Array.isArray(v)) continue;
        const elems = Array.from(new Set(v.filter((x): x is ElementType => typeof x === 'string' && validos.has(x))));
        if (elems.length > 0) limpio[k] = elems;
      }
      if (Object.keys(limpio).length > 0) merged.debilidadesVistas = limpio;
    } else {
      delete merged.debilidadesVistas;
    }
    if (Array.isArray(raw.jefesVistos)) {
      const vistos = Array.from(new Set(raw.jefesVistos.filter((x): x is string => typeof x === 'string' && x.length > 0)));
      if (vistos.length > 0) merged.jefesVistos = vistos;
      else delete merged.jefesVistos;
    } else {
      delete merged.jefesVistos;
    }
    return { hasSave: true, data: merged };
  } catch {
    return { hasSave: false, data: def };
  }
}

/** En el Boss Rush pelea una copia de Sela: nada de lo que pase alli toca la partida */
let pausado = false;
export function pausaGuardado(si: boolean): void { pausado = si; }

const HEROINA_KEY = 'juramento_cuarzo_heroina_v1', MARCA_KEY = 'juramento_cuarzo_rush_v1';
/** La Sela que llego a un final, aparte de la partida; mientras exista, el Boss Rush esta abierto */
export async function guardaHeroina(p: PersistentProgress): Promise<void> {
  try { await saveState(HEROINA_KEY, p); } catch { /* sin almacenamiento no se recuerda */ }
}
export async function cargaHeroina(): Promise<PersistentProgress | null> {
  const r = await loadProgress(HEROINA_KEY);
  return r.hasSave ? r.data : null;
}
export async function cargaMarca(): Promise<number | null> {
  try { const t = await loadState<number | null>(MARCA_KEY, null); return typeof t === 'number' && t > 0 ? t : null; } catch { return null; }
}
export async function guardaMarca(t: number): Promise<void> {
  try { await saveState(MARCA_KEY, t); } catch { /* sin almacenamiento no se recuerda */ }
}

export async function saveProgress(data: PersistentProgress): Promise<void> {
  if (pausado) return;
  try {
    await saveState(SAVE_KEY, data);
  } catch {
    // Fallback handled internally by web-kit
  }
}

export async function clearProgress(): Promise<void> {
  try {
    await deleteState(SAVE_KEY);
  } catch {
    // Ignore
  }
}

export function bindAutoSave(
  getSnapshot: () => PersistentProgress,
  shouldSave: () => boolean = () => true
): () => void {
  const flush = () => {
    if (shouldSave()) void saveProgress(getSnapshot());
  };
  const id = window.setInterval(flush, 12000);
  const onHide = () => { if (document.visibilityState === 'hidden') flush(); };
  window.addEventListener('pagehide', flush);
  document.addEventListener('visibilitychange', onHide);
  return () => {
    window.clearInterval(id);
    window.removeEventListener('pagehide', flush);
    document.removeEventListener('visibilitychange', onHide);
  };
}

export function clampFontScale(percent: number): number {
  if (!Number.isFinite(percent)) return 100;
  return Math.max(50, Math.min(400, Math.round(percent)));
}

export function clampCameraDistance(percent: number): number {
  if (!Number.isFinite(percent)) return 100;
  return Math.max(65, Math.min(150, Math.round(percent)));
}

export function clampDofIntensity(percent: number): number {
  if (!Number.isFinite(percent)) return 120;
  return Math.max(0, Math.min(200, Math.round(percent)));
}

export function clampPostFxLevel(level: number): PostFxLevel {
  if (!Number.isFinite(level)) return 0;
  return Math.max(0, Math.min(3, Math.round(level))) as PostFxLevel;
}

export function clampTimeScale(scale: number): number {
  const valid = [0.5, 1, 2, 4];
  if (!Number.isFinite(scale)) return 1;
  let best = 1;
  let bestDist = Infinity;
  for (const v of valid) {
    const d = Math.abs(v - scale);
    if (d < bestDist) {
      bestDist = d;
      best = v;
    }
  }
  return best;
}

export function clampAudioVolume(percent: number, fallback: number): number {
  if (!Number.isFinite(percent)) return fallback;
  return Math.max(0, Math.min(100, Math.round(percent)));
}

export function clampMusicVolume(percent: number): number {
  return clampAudioVolume(percent, 75);
}

export function clampVoiceVolume(percent: number): number {
  return clampAudioVolume(percent, 90);
}

export function clampUiSfxVolume(percent: number): number {
  return clampAudioVolume(percent, 85);
}

export function clampSfxVolume(percent: number): number {
  return clampAudioVolume(percent, 80);
}

export async function loadSettings(): Promise<UserSettings> {
  try {
    const raw = await loadState<Partial<UserSettings> | null>(SETTINGS_KEY, null);
    return {
      idioma: raw?.idioma === 'en' ? 'en' : raw?.idioma === 'es' ? 'es' : idiomaInicial() === 'en' ? 'en' : 'es',
      fontScale: clampFontScale(raw?.fontScale ?? 100),
      cameraDistance: clampCameraDistance(raw?.cameraDistance ?? 100),
      dofIntensity: clampDofIntensity(raw?.dofIntensity ?? 120),
      filmGrain: clampPostFxLevel(raw?.filmGrain ?? 1),
      chromaticAberration: clampPostFxLevel(raw?.chromaticAberration ?? 1),
      worldStyle: estiloValido(raw?.worldStyle),
      timeScale: clampTimeScale(raw?.timeScale ?? 1),
      musicVolume: clampMusicVolume(raw?.musicVolume ?? 75),
      voiceVolume: clampVoiceVolume(raw?.voiceVolume ?? 90),
      uiSfxEnabled: typeof raw?.uiSfxEnabled === 'boolean' ? raw.uiSfxEnabled : true,
      uiSfxVolume: clampUiSfxVolume(raw?.uiSfxVolume ?? 85),
      sfxVolume: clampSfxVolume(raw?.sfxVolume ?? 80),
      inputBindings:
        raw?.inputBindings && typeof raw.inputBindings === 'object' ? { ...raw.inputBindings } : undefined,
    };
  } catch {
    return {
      idioma: idiomaInicial() === 'en' ? 'en' : 'es',
      fontScale: 100,
      cameraDistance: 100,
      dofIntensity: 120,
      filmGrain: 1,
      chromaticAberration: 1,
      worldStyle: ESTILO_INICIAL,
      timeScale: 1,
      musicVolume: 75,
      voiceVolume: 90,
      uiSfxEnabled: true,
      uiSfxVolume: 85,
      sfxVolume: 80,
    };
  }
}

export async function saveSettings(settings: UserSettings): Promise<void> {
  try {
    await saveState(SETTINGS_KEY, {
      idioma: settings.idioma === 'en' ? 'en' : 'es',
      fontScale: clampFontScale(settings.fontScale),
      cameraDistance: clampCameraDistance(settings.cameraDistance),
      dofIntensity: clampDofIntensity(settings.dofIntensity),
      filmGrain: clampPostFxLevel(settings.filmGrain),
      chromaticAberration: clampPostFxLevel(settings.chromaticAberration),
      worldStyle: estiloValido(settings.worldStyle),
      timeScale: clampTimeScale(settings.timeScale),
      musicVolume: clampMusicVolume(settings.musicVolume),
      voiceVolume: clampVoiceVolume(settings.voiceVolume),
      uiSfxEnabled: Boolean(settings.uiSfxEnabled),
      uiSfxVolume: clampUiSfxVolume(settings.uiSfxVolume),
      sfxVolume: clampSfxVolume(settings.sfxVolume),
      inputBindings: settings.inputBindings ? { ...settings.inputBindings } : undefined,
    });
  } catch {
    // Ignore
  }
}
