import type { GameHUD } from '../hud';
import { t as _t } from '../../i18n/index';
import { emblemaZona } from './logos';
import { colorArma } from '../../systems/equipos';
import { EQUIPMENT, getArmorSpriteSheet, ITEMS, WEAPONS } from '../../data/items';
import { ZONE_META } from '../../data/narrative';
import { pistasAbadesa } from '../../juego/abadesa';
import { formatRichText, getActiveMainQuest, getActiveQuests, getActiveSideQuest, getCompletedQuests } from '../../data/quests';
import { canCraftRecipe, CRAFT_RECIPES, type CraftRecipeDef } from '../../data/recipes';
import { huecosDe } from '../../data/hechizosArma';
import { SPELLS } from '../../data/spells';
import { getItemSellPrice } from '../../systems/economy';
import { calculateAbilityEffect, ELEMENT_LABELS_ES, getTierMultiplier, nivelArma, nivelConjunto, nivelEquipo, poderArma, poderEquipo, ProgressionTier, VETA_LABELS } from '../../systems/progression';
import { crecimiento, expParaSubir, NIVEL_MAX } from '../../systems/nivel';
import { cargaMaxDe } from '../../systems/equipos';
import type { ArmorId, AccessoryId, PersistentProgress, WeaponId } from '../../types';
import { psGlyph, uiIcon } from '../glyphs';
import { bloqueEspecial, bonos, cabeceraObjeto, colorRareza, comparaNivel, nivelPuesto, nombreConRareza, precio, rareza, teFaltan, type Ranura } from '../objetos';
import { ELE, ESTADO, elemento, estado } from '../menuIconos';
import { HACE, ROM, cargas } from './capa';
import { huecoDe } from './huecos';
import { inputProfile } from '../../systems/inputProfile';
import { isDoorLocked, MAP_ROOM_IDS, MAP_ROOMS, type FogState } from '../../world/mapData';
import { Map25DView, type MapSelectionState } from '../map25d';
import type { EquipSubCat, InvSubCat, JournalSubCat, ListEntry } from './comun';

export function buildCraftEntries(this: GameHUD, p: PersistentProgress, buttonAttr: 'data-insp-primary' | 'data-shop-primary'): ListEntry[] {
  const descubiertas = new Set(p.discoveredRecipes ?? []);
  return CRAFT_RECIPES.map((rec: CraftRecipeDef) => {
    if (!descubiertas.has(rec.id)) {
      return {
        id: rec.id,
        name: '???',
        sub: '???',
        badge: '???',
        cardClass: 'apagada',
        sortValue: rec.tier * 100 + rec.coinCost,
        primaryDisabled: true,
        renderInspector: () => this.wrapInspector('<p class="insp-lore">???</p>'),
      };
    }
    const check = canCraftRecipe(rec, p.coins, p.inventory, p.unlockedWeapons, p.ownedEquipment);
    const matLines = Object.entries(rec.requiredMaterials)
      .map(([matId, needed]) => {
        const owned = p.inventory[matId] ?? 0;
        const matName = ITEMS[matId]?.name ?? matId;
        const okCol = owned >= needed ? '#88e8a8' : '#ff8a8a';
        return `<span style="color:${okCol};">${matName}: ${owned}/${needed}</span>`;
      })
      .join(' · ');

    // la receta se presenta con la rareza y el nivel de lo que sale de ella
    const falta = p.coins < rec.coinCost;
    const arma = rec.resultKind === 'weapon' ? WEAPONS[rec.resultId as WeaponId] : undefined;
    const pieza = rec.resultKind === 'equip' ? EQUIPMENT[rec.resultId as ArmorId | AccessoryId] : undefined;
    const rarity = (arma ?? pieza ?? ITEMS[rec.resultId]).rarity;
    const ranura: Ranura | null = arma ? 'weapon' : (pieza?.slot ?? null);
    const nivel = arma ? nivelArma(arma) : pieza ? nivelEquipo(pieza) : 0;
    const clase = arma ? _t('menu.arma') : pieza ? (pieza.slot === 'armor' ? _t('menu.armadura') : _t('menu.reliquia')) : _t('menu.consumible');
    const tuya = arma ? p.unlockedWeapons.includes(arma.id) : pieza ? p.ownedEquipment.includes(pieza.id) : false;
    const pega = tuya ? check.reason! : falta ? teFaltan(rec.coinCost, p.coins) : (check.reason ?? _t('menu.no_disponible'));

    return {
      id: rec.id,
      name: rec.name,
      rareza: rarity,
      sub: `${rareza(rarity)} · ${nivel ? _t('menu.nv', { p0: nivel }) : clase} · ${precio(rec.coinCost, { falta: falta && !tuya })}`,
      badge: check.ok ? _t('menu.forjar') : tuya ? _t('menu.adquirida') : falta ? _t('menu.falta_oro') : _t('menu.faltan_mat'),
      badgeGold: check.ok,
      icon: rec.icon,
      sortValue: rec.tier * 100 + rec.coinCost,
      primaryLabel: check.ok ? _t('menu.forjar__2', { p0: precio(rec.coinCost) }) : pega,
      primaryDisabled: !check.ok,
      onPrimary: () => this.cb.onCraftRecipe(rec.id),
      get triangleLabel() { return _t('menu.ficha_de_material'); },
      onTriangle: () => this.abreFicha(rec.id),
      renderInspector: () =>
        this.wrapInspector(_t('menu.div_class_insp_stats_row', { p0: cabeceraObjeto({ name: rec.name, icon: rec.icon, rarity }, `${clase}${ranura ? _t('menu.nivel_strong_strong', { p0: nivel, p1: tuya ? '' : comparaNivel(nivel, nivelPuesto(p, ranura)) }) : ''}`), p1: precio(rec.coinCost, { falta: falta && !tuya }), p2: precio(p.coins), p3: matLines, p4: rec.description, p5: buttonAttr, p6: check.ok ? '' : 'disabled', p7: psGlyph('cross'), p8: check.ok ? _t('menu.forjar_por', { p0: precio(rec.coinCost) }) : pega })),
    };
  });
}

export function buildCraftTab(this: GameHUD, p: PersistentProgress): void {
  this.menuSubbar.innerHTML = _t('menu.forja_subbar', { p0: precio(p.coins) });
  this.menuEntries = this.sortEntries(this.buildCraftEntries(p, 'data-insp-primary'));
}

export function buildAttributesTab(this: GameHUD, p: PersistentProgress): void {
  const stats = this.cb.getComputedStats();
  const arma = WEAPONS[p.equippedWeapon] as unknown as Record<string, number> & { id: string; name: string; rarity: import('../../types').ItemRarity; icon: string };
  const arm = EQUIPMENT[p.equippedArmor] as unknown as Record<string, number> & { id: string; name: string; rarity: import('../../types').ItemRarity; icon: string };
  const acc = EQUIPMENT[p.equippedAccessory] as unknown as Record<string, number> & { id: string; name: string; rarity: import('../../types').ItemRarity; icon: string };
  const expMax = expParaSubir(p.level);
  const expPct = p.level >= NIVEL_MAX ? 100 : Math.max(0, Math.min(100, (p.xp / Math.max(1, expMax)) * 100));
  const defeated = (p.bossesDefeated.centinela ? 1 : 0) + (p.bossesDefeated.maren ? 1 : 0) + (p.bossesDefeated.rey_ciego ? 1 : 0);
  this.menuSubbar.innerHTML = _t('menu.div_class_nivel_b_nivel', { p0: p.level, p1: p.level >= NIVEL_MAX ? _t('menu.nivel_maximo') : _t('menu.faltan_de_experiencia', { p0: Math.max(0, expMax - p.xp) }), p2: expPct.toFixed(1) });
  const cr1 = crecimiento(p.level), cr2 = crecimiento(p.level + 1);
  const sube: Record<string, string> = { vida: cr2.hp > cr1.hp ? `+${cr2.hp - cr1.hp}` : '', ataque: cr2.atk > cr1.atk ? `+${cr2.atk - cr1.atk}` : '', defensa: cr2.def > cr1.def ? `+${cr2.def - cr1.def}` : '', magia: cr2.mag > cr1.mag ? `+${cr2.mag - cr1.mag}` : '', velocidad: '' };
  const cab = (n: string, tipo: string) => `<div class="insp-header"><div class="insp-title-block"><h3 class="insp-name">${n}</h3><div class="insp-type">${tipo}</div></div></div>`;
  const A: [string, string, number, string, string][] = [
    ['vida', _t('menu.vida'), p.maxHp, 'hpBonus', _t('menu.lo_que_aguanta_sela_antes')],
    ['ataque', _t('menu.ataque'), stats.atk, 'atk', _t('menu.fuerza_de_cada_tajo_y')],
    ['defensa', _t('menu.defensa'), stats.def, 'def', _t('menu.lo_que_la_armadura_resta')],
    ['magia', _t('menu.magia'), stats.mag, 'mag', _t('menu.fuerza_de_los_conjuros_y')],
    ['velocidad', _t('menu.velocidad'), (arma.spd ?? 0) + (arm.spd ?? 0) + (acc.spd ?? 0), 'spd', _t('menu.lo_que_el_equipo_anade')],
  ];
  const attrEntries: ListEntry[] = A.map(([ic, n, total, k, que]) => {
    const de = [arma, arm, acc].filter((x) => x.id !== 'acc.none').map((x) => [x, x[k] ?? 0] as [typeof arma, number]);
    const eq = de.reduce((a, [, v]) => a + v, 0);
    return {
      id: 'at_' + ic,
      name: n,
      sub: !eq ? _t('menu.solo_de_sela') : total - eq ? _t('menu.de_sela_del_equipo', { p0: total - eq, p1: eq }) : _t('menu.todo_del_equipo'),
      badge: `<span class="cifra">${total}</span>`,
      badgeGold: true,
      get primaryLabel() { return _t('menu.cambiar_equipo'); },
      onPrimary: () => this.setMenuTab('equipment'),
      renderInspector: () =>
        this.wrapInspector(
          cab(n, que) +
          _t('menu.div_class_cuenta_div_sela', { p0: p.level, p1: total - eq }) +
          de.map(([x, v]) => `<div class="${v ? '' : 'nada'}"><span style="${colorRareza(x.rarity)};color:var(--rareza)">${x.name}</span><b>${v ? '+' + v : '—'}</b></div>`).join('') +
          _t('menu.div_class_total_total_b', { p0: total }) +
          `<p class="crece">${sube[ic] ? _t('menu.al_llegar_al_nivel', { p0: p.level + 1, p1: sube[ic] }) : ic === 'velocidad' ? _t('menu.no_crece_con_el_nivel') : p.level >= NIVEL_MAX ? _t('menu.sela_ha_llegado_a_su') : _t('menu.crece_cada_pocos_niveles_el')}</p>` +
          _t('menu.button_class_rpg_action_btn__2')
        ),
    };
  });
  this.menuEntries = [
    ...attrEntries,
    {
      id: 'attr_elementos',
      get name() { return _t('menu.elementos'); },
      get sub() { return _t('menu.cual_vence_a_cual'); },
      cardClass: 'aparte',
      renderInspector: () =>
        this.wrapInspector(cab(_t('menu.elementos'), _t('menu.el_que_vence_hace_la')) + `<div class="cuenta">${[['fire', 'frost'], ['frost', 'lightning'], ['lightning', 'fire'], ['night', 'crystal'], ['crystal', 'night']].map(([a, b]) => `<div class="duelo"><span>${elemento(a)}${ELE[a][0]}</span><i>vence a</i><span>${elemento(b)}${ELE[b][0]}</span></div>`).join('')}</div>`),
    },
    {
      id: 'attr_estados',
      get name() { return _t('menu.estados'); },
      get sub() { return _t('menu.que_significa_cada_senal_del'); },
      renderInspector: () =>
        this.wrapInspector(cab(_t('menu.estados'), _t('menu.aparecen_sobre_sela_y_sobre')) + `<div class="cuenta">${Object.keys(ESTADO).map((k) => `<div class="glosa">${estado(k)}<small>${ESTADO[k][1]}</small></div>`).join('')}</div>`),
    },
    {
      id: 'attr_vigil',
      get name() { return _t('menu.estado_de_la_vigilia'); },
      get sub() { return _t('menu.custodios_vencidos_3', { p0: defeated }); },
      renderInspector: () =>
        this.wrapInspector(_t('menu.div_class_insp_header_div__4', { p0: uiIcon('eye', '38px'), p1: p.bossesDefeated.centinela ? _t('menu.derrotado') : _t('menu.en_vigilia'), p2: p.bossesDefeated.maren ? _t('menu.derrotada') : _t('menu.en_espera'), p3: p.bossesDefeated.rey_ciego ? _t('menu.derrotado') : _t('menu.en_juicio') })),
    },
    ...(p.ojosAbiertos
      ? [
          {
            id: 'attr_ojos_abiertos',
            get name() { return _t('menu.ojos_abiertos_titulo'); },
            get sub() { return _t('menu.ojos_abiertos_sub', { p0: cargaMaxDe(p) }); },
            get badge() { return _t('menu.ojos_abiertos_badge'); },
            badgeGold: true,
            renderInspector: () =>
              this.wrapInspector(cab(_t('menu.ojos_abiertos_titulo'), _t('menu.ojos_abiertos_sub', { p0: cargaMaxDe(p) })) + `<p class="insp-lore">${_t('menu.ojos_abiertos_desc')}</p>`),
          },
        ]
      : []),
  ];
}

export function buildJournalTab(this: GameHUD, p: PersistentProgress): void {
  const tollLabel =
    p.millToll === 'paid'
      ? _t('menu.pagado_registrada_en_el_libro')
      : p.millToll === 'refused'
      ? _t('menu.rechazado_fuera_del_libro_del')
      : (p.marcas ?? []).includes('peaje_plazos')
      ? _t('menu.peaje_plazos_pendiente')
      : _t('menu.sin_resolver');

  const availableQuests = getActiveQuests(p);
  const completedQuests = getCompletedQuests(p);
  const activeMain = getActiveMainQuest(p);
  const activeSide = getActiveSideQuest(p);
  const totalQuestsCount = availableQuests.length + completedQuests.length;

  this.menuSubbar.innerHTML = _t('menu.div_class_rpg_subbar_label__2', { p0: activeMain ? activeMain.title : _t('menu.ninguna'), p1: activeSide ? activeSide.title : _t('menu.ninguna'), p2: psGlyph('l2'), p3: this.journalSubCat === 'pending' ? 'active' : '', p4: this.journalSubCat === 'pending', p5: availableQuests.length, p6: this.journalSubCat === 'completed' ? 'active' : '', p7: this.journalSubCat === 'completed', p8: completedQuests.length, p9: this.journalSubCat === 'all' ? 'active' : '', p10: this.journalSubCat === 'all', p11: totalQuestsCount, p12: psGlyph('r2') });
  this.menuSubbar.querySelectorAll<HTMLButtonElement>('.rpg-slot-btn').forEach((b) => {
    b.addEventListener('click', () => {
      const nextCat = b.dataset.cat as JournalSubCat;
      if (nextCat && nextCat !== this.journalSubCat) {
        this.journalSubCat = nextCat;
        this.menuSelectedIdx = 0;
        this.cb.onUiSfx('move');
        this.refreshMenuView();
      }
    });
  });

  const entries: ListEntry[] = [];
  const showPending = this.journalSubCat === 'pending' || this.journalSubCat === 'all';
  const showCompleted = this.journalSubCat === 'completed' || this.journalSubCat === 'all';

  if (showPending) {
    for (const q of availableQuests) {
      const isMain = q.type === 'main';
      const isSlotActive = isMain ? activeMain?.id === q.id : activeSide?.id === q.id;
      const stepText = q.nextStep(p), zona = q.target(p).zone;
      entries.push({
        id: `quest_${q.id}`,
        name: `${isMain ? '<i class="m1"></i>' : '<i class="m2"></i>'}${q.title}`,
        sub: `${ZONE_META[zona].name} · ${q.shortObjective}`,
        targetZone: zona,
        badge: isSlotActive ? _t('menu.mision_activa') : isMain ? _t('menu.principal') : _t('menu.secundaria'),
        badgeClass: isMain ? 'quest-main' : 'quest-side',
        cardClass: isMain ? 'quest-main-card' : 'quest-side-card',
        primaryLabel: isSlotActive
          ? _t('menu.mision_activa')
          : isMain
          ? _t('menu.activar_principal_reemplaza')
          : _t('menu.activar_secundaria_reemplaza'),
        primaryDisabled: isSlotActive,
        onPrimary: () => {
          this.cb.onPrioritizeQuest(q.id);
          this.refreshMenuView();
        },
        renderInspector: () =>
          this.wrapInspector(_t('menu.div_class_insp_header_div__2', { p0: isMain ? '#FFD700' : '#4DA6FF', p1: uiIcon('eye', '36px'), p2: isMain ? '#FFD700' : '#4DA6FF', p3: q.title, p4: isMain ? _t('menu.mision_principal') : _t('menu.mision_secundaria'), p5: ZONE_META[zona].name, p6: isMain ? '#FFD700' : '#4DA6FF', p7: stepText, p8: formatRichText(q.description, p), p9: isSlotActive ? 'disabled' : '', p10: inputProfile.get_glyph_for_action('menu_confirm'), p11: isSlotActive
                    ? isMain
                      ? _t('menu.principal_activa_en_hud')
                      : _t('menu.secundaria_activa_en_hud')
                    : isMain
                    ? _t('menu.activar_como_principal')
                    : _t('menu.activar_como_secundaria') })),
      });
    }
  }

  if (showCompleted) {
    for (const q of completedQuests) {
      const isMain = q.type === 'main';
      entries.push({
        id: `quest_done_${q.id}`,
        name: `✓ ${q.title}`,
        get sub() { return _t('menu.completada', { p0: ZONE_META[q.targetZone].name }); },
        targetZone: q.targetZone,
        get badge() { return _t('menu.completada__2'); },
        badgeClass: isMain ? 'quest-main' : 'quest-side',
        cardClass: isMain ? 'quest-main-card' : 'quest-side-card',
        renderInspector: () =>
          this.wrapInspector(_t('menu.div_class_insp_header_div__3', { p0: isMain ? '#FFD700' : '#4DA6FF', p1: uiIcon('seal', '36px'), p2: q.title, p3: isMain ? _t('menu.mision_principal') : _t('menu.mision_secundaria'), p4: formatRichText(q.description, p) })),
      });
    }
  }

  if ((p.marcas ?? []).includes('abadesa_pistas')) {
    const pistas = pistasAbadesa(p);
    const hechas = pistas.filter((x) => x.hecha).length;
    entries.push({
      id: 'abadesa_pistas_lista',
      get name() { return _t('abadesa.pistas_titulo'); },
      sub: _t('abadesa.pistas_sub', { p0: hechas }),
      get badge() { return _t('abadesa.pistas_badge'); },
      badgeClass: 'quest-side',
      cardClass: 'quest-side-card',
      renderInspector: () =>
        this.wrapInspector(
          `<div class="insp-header"><div class="insp-icon-box">${uiIcon('seal', '36px')}</div><div class="insp-title-block"><h3 class="insp-name">${_t('abadesa.pistas_titulo')}</h3><div class="insp-type">${_t('abadesa.pistas_sub', { p0: hechas })}</div></div></div>` +
          `<p class="insp-lore">${_t('abadesa.pistas_desc')}</p>` +
          `<ul class="pistas-abadesa" style="list-style:none;padding:0;margin:10px 0 0;display:flex;flex-direction:column;gap:6px;">` +
          pistas.map((x) => `<li style="${x.hecha ? 'text-decoration:line-through;opacity:0.65;' : ''}">${x.hecha ? '✓' : '○'} ${x.label}</li>`).join('') +
          `</ul>`
        ),
    });
  }

  if (this.journalSubCat === 'all') {
    const notes = [...p.journalNotes].reverse();
    notes.forEach((note, idx) => {
      entries.push({
        id: `note_${idx}`,
        get name() { return _t('menu.cronica', { p0: notes.length - idx }); },
        sub: note.slice(0, 56) + (note.length > 56 ? '…' : ''),
        renderInspector: () =>
          this.wrapInspector(_t('menu.div_class_insp_header_div', { p0: uiIcon('eye', '36px'), p1: tollLabel, p2: note })),
      });
    });
  }

  this.menuEntries = entries;
}

export function buildMapTab(this: GameHUD, p: PersistentProgress): void {
  const discoveredCount = (p.discoveredRooms ?? ['vado_ceniza']).filter((id) => MAP_ROOM_IDS.includes(id)).length;
  this.menuSubbar.innerHTML = _t('menu.div_class_rpg_subbar_label__3', { p0: discoveredCount, p1: MAP_ROOM_IDS.length, p2: inputProfile.get_glyph_for_action('open_map') });

  this.menuList.innerHTML = _t('menu.div_class_map25d_stage_canvas', { p0: psGlyph('dpad') });

  const canvas = this.menuList.querySelector<HTMLCanvasElement>('#map25d-canvas');
  if (!canvas) return;

  this.map25dView = new Map25DView(canvas, {
    onSelectionChange: (sel) => {
      this.lastMapSelection = sel;
      this.renderMapInspector(sel, p);
      this.renderMenuPrompts();
    },
    onFastTravel: (zone, spawnX, spawnZ, title) => {
      this.cb.onFastTravel(zone, spawnX, spawnZ, title);
    },
    onUiSfx: (kind) => this.cb.onUiSfx(kind),
    onBlockedNotice: (msg) => this.toast(msg, 2.6),
  });

  this.map25dView.syncState(p, this.lastCustodianCombat, true);
}

export function renderMapInspector(this: GameHUD, sel: MapSelectionState, p: PersistentProgress): void {
  if (!sel.room) {
    this.menuInspector.innerHTML = this.wrapInspector(_t('menu.div_class_insp_header_div__5', { p0: uiIcon('eye', '36px') }));
    return;
  }

  const room = sel.room;
  const fogLabels: Record<FogState, string> = {
    get current() { return _t('menu.ubicacion_actual'); },
    get discovered() { return _t('menu.region_descubierta'); },
    get adjacent_hint() { return _t('menu.indicio_adyacente_niebla_de_guerra'); },
    get undiscovered() { return _t('menu.oculta'); },
  };

  const isHint = sel.fogState === 'adjacent_hint';
  const title = isHint ? _t('menu.region_inexplorada') : room.name;
  const subtitle = isHint ? _t('menu.acceso_conectado_desde_una_region') : room.subtitle;
  const lore = isHint
    ? _t('menu.la_niebla_de_cuarzo_oculta')
    : room.lore;

  const connectionsHtml = room.doors
    .map((door) => {
      const target = MAP_ROOMS[door.target_room_id];
      const locked = isDoorLocked(door, p);
      const targetDiscovered = (p.discoveredRooms ?? ['vado_ceniza']).includes(door.target_room_id);
      const targetName = targetDiscovered ? target.name : _t('menu.region_inexplorada');
      const statusText = locked ? _t('menu.sellada') : _t('menu.abierta');
      return `
          <div class="map25d-conn-row ${locked ? 'locked' : ''}">
            <span>→ ${targetName}</span>
            <strong>${statusText}</strong>
          </div>
        `;
    })
    .join('');

  const poiHtml =
    !isHint && sel.poi
      ? _t('menu.div_class_insp_passive_strong', { p0: sel.poi.title, p1: sel.poi.description })
      : '';

  const blockedHtml =
    !sel.canFastTravel && sel.blockedReason && sel.fogState !== 'current'
      ? `<div class="map25d-warn-box">${sel.blockedReason}</div>`
      : '';

  this.menuInspector.innerHTML = this.wrapInspector(`
      <div class="insp-header">
        <div class="insp-icon-box${isHint ? '' : ' emblema'}">${isHint ? uiIcon('seal', '36px') : (emblemaZona(sel.room.id) ? `<img src="${emblemaZona(sel.room.id)}" alt="" onerror="this.remove()">` : '')}</div>
        <div class="insp-title-block">
          <h3 class="insp-name">${title}</h3>
          <div class="insp-type">${fogLabels[sel.fogState]} · ${subtitle}</div>
        </div>
      </div>
      <p class="insp-lore">${lore}</p>
      ${poiHtml}
      <div class="map25d-conn-list">
        <div style="font-size:calc(12px * var(--ui-font-scale));color:#b59353;font-weight:700;letter-spacing:0.04em;">${_t('menu.conexiones_dinamicas')}</div>
        ${connectionsHtml}
      </div>
      ${blockedHtml}
      <div class="insp-actions">
        <button class="rpg-action-btn" data-map-travel type="button" ${sel.canFastTravel ? '' : 'disabled'}>
          ${inputProfile.get_glyph_for_action('menu_confirm')} ${
          sel.fogState === 'current'
            ? _t('menu.estas_aqui')
            : sel.canFastTravel
            ? _t('menu.viajar_a_este_punto')
            : this.lastCustodianCombat
            ? _t('menu.bloqueado_custodio')
            : _t('menu.viaje_no_disponible')
        }
        </button>
      </div>
    `);

  this.menuInspector.querySelector('[data-map-travel]')?.addEventListener('click', () => {
    this.map25dView?.confirmFastTravel();
  });
}
