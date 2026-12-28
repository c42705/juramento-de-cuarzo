import { t as _t, idiomaActual } from '../../i18n/index';
import { rutaAsset } from '../../systems/rutas';
import { ESTILOS } from '../../data/estilos';
import { POSTFX_NIVELES } from '../../systems/postfx';
import { psGlyph, uiIcon } from '../glyphs';
import { inputProfile } from '../../systems/inputProfile';
import type { PostFxLevel } from '../../types';
import type { GameHUD } from '../hud';

/** Pestana Sistema: controles, estilo del mundo, camara, sonido */

export function buildSystemTab(this: GameHUD): void {
  const muted = this.cb.isMuted();
  const presets = [50, 75, 100, 125, 150, 200, 300, 400];
  const camPresets = [65, 80, 100, 120, 145];
  const dofPresets = [0, 60, 100, 150, 200];
  const postFxPresets: PostFxLevel[] = [0, 1, 2, 3];
  const grainLevel: PostFxLevel = this.filmGrainLevel ?? 0;
  const chromaLevel: PostFxLevel = this.chromaticAberrationLevel ?? 0;
  const timeScalePresets = [0.5, 1, 2, 4];

  if (!this.menuInspector.dataset.postfxBound) {
    this.menuInspector.dataset.postfxBound = '1';
    this.menuInspector.addEventListener('click', (e) => {
      const t = e.target as HTMLElement | null;
      const gb = t?.closest<HTMLButtonElement>('[data-grain-preset]');
      if (gb) {
        const lv = Number(gb.dataset.grainPreset) as PostFxLevel;
        if (Number.isFinite(lv)) {
          this.cb.onFilmGrainChange(lv);
          this.refreshMenuView();
        }
        return;
      }
      const ib = t?.closest<HTMLButtonElement>('[data-idioma]');
      if (ib) {
        const lang = ib.dataset.idioma;
        if (lang === 'es' || lang === 'en') {
          this.cb.onIdiomaChange(lang);
          this.refreshMenuView();
        }
        return;
      }
      const cb = t?.closest<HTMLButtonElement>('[data-chroma-preset]');
      if (cb) {
        const lv = Number(cb.dataset.chromaPreset) as PostFxLevel;
        if (Number.isFinite(lv)) {
          this.cb.onChromaticAberrationChange(lv);
          this.refreshMenuView();
        }
      }
    });
    this.menuInspector.addEventListener('input', (e) => {
      const t = e.target as HTMLInputElement | null;
      if (t?.id === 'grain-slider') {
        const lv = Number(t.value) as PostFxLevel;
        this.cb.onFilmGrainChange(lv);
        const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
        if (badge) badge.textContent = POSTFX_NIVELES[lv];
      } else if (t?.id === 'chroma-slider') {
        const lv = Number(t.value) as PostFxLevel;
        this.cb.onChromaticAberrationChange(lv);
        const badge = this.menuList.querySelector('.rpg-item-card.selected .rpg-card-badge');
        if (badge) badge.textContent = POSTFX_NIVELES[lv];
      }
    });
  }

  this.menuEntries = [
    {
      id: 'sys_controls',
      get name() { return _t('sistema.controles_playstation'); },
      sub: this.controlsDiagramFocused
        ? _t('sistema.editando_esquema_interactivo_o_para')
        : _t('sistema.esquema_visual_dualsense_reasignacion_y'),
      badge: inputProfile.hasPendingChanges() ? _t('sistema.sin_guardar') : _t('sistema.ps5'),
      badgeGold: inputProfile.hasPendingChanges(),
      primaryLabel: this.controlsDiagramFocused ? _t('sistema.reasignar_boton') : _t('sistema.configurar_mando'),
      onPrimary: () => {
        this.controlsDiagramFocused = true;
        this.controllerDiagram.enterEditMode();
        this.cb.onUiSfx('confirm');
        this.renderMenuSelection();
      },
      get triangleLabel() { return _t('sistema.predeterminados'); },
      onTriangle: () => {
        this.controllerDiagram.restoreDefaults();
        this.refreshMenuView();
      },
      renderInspector: () =>
        this.wrapInspector(this.controllerDiagram.renderHtml(this.controlsDiagramFocused)),
    },
    ...(this.enRush ? [{
      id: 'sys_sale_rush',
      get name() { return _t('sistema.abandonar_el_boss_rush'); },
      get sub() { return _t('sistema.volver_al_menu_principal'); },
      badge: '',
      get primaryLabel() { return _t('sistema.abandonar'); },
      onPrimary: () => this.cb.onSaleRush(),
      renderInspector: () => this.wrapInspector(_t('sistema.div_class_insp_header_div', { p0: psGlyph('cross') })),
    }] : []),
    ...(!this.enRush && (this.lastProgress?.equipos.length ?? 0) > 1 ? [{
      id: 'sys_tutorial_armas',
      get name() { return _t('sistema.tutorial_de_armas'); },
      get sub() { return _t('sistema.cambiar_de_arma_y_encadenar'); },
      badge: '',
      get primaryLabel() { return _t('sistema.ver_y_practicar'); },
      onPrimary: () => this.cb.onTutorialArmas(),
      renderInspector: () => this.wrapInspector(_t('sistema.div_class_insp_header_div__2', { p0: psGlyph('cross') })),
    }] : []),
    {
      id: 'sys_timescale',
      get name() { return _t('sistema.velocidad_del_tiempo'); },
      get sub() { return _t('sistema.ciclo_dia_noche_y_clima'); },
      badge: `${this.timeScale}×`,
      get primaryLabel() { return _t('sistema.restablecer_1'); },
      onPrimary: () => {
        this.cb.onTimeScaleChange(1);
        this.refreshMenuView();
      },
      onLeft: () => {
        const idx = Math.max(0, timeScalePresets.indexOf(this.timeScale) - 1);
        this.cb.onTimeScaleChange(timeScalePresets[idx]);
        this.refreshMenuView();
      },
      onRight: () => {
        const cur = timeScalePresets.indexOf(this.timeScale);
        const idx = Math.min(timeScalePresets.length - 1, (cur < 0 ? 1 : cur) + 1);
        this.cb.onTimeScaleChange(timeScalePresets[idx]);
        this.refreshMenuView();
      },
      triangleLabel: '1×',
      onTriangle: () => {
        this.cb.onTimeScaleChange(1);
        this.refreshMenuView();
      },
      renderInspector: () =>
        this.wrapInspector(_t('sistema.div_class_insp_header_div__7', { p0: uiIcon('speed', '36px'), p1: this.timeScale, p2: timeScalePresets
                .map(
                  (sc) =>
                    `<button class="preset-chip ${this.timeScale === sc ? 'active' : ''}" data-timescale-preset="${sc}" type="button">${sc}×</button>`
                )
                .join('') })),
    },
    {
      id: 'sys_estilo',
      get name() { return _t('sistema.estilo_del_mundo'); },
      get sub() { return _t('sistema.como_se_dibujan_suelos_casas'); },
      badge: ESTILOS.find((e) => e.id === this.estilo)!.nombre,
      get primaryLabel() { return _t('sistema.siguiente_estilo'); },
      onPrimary: () => this.saltaEstilo(1),
      onLeft: () => this.saltaEstilo(-1),
      onRight: () => this.saltaEstilo(1),
      renderInspector: () =>
        this.wrapInspector(_t('sistema.div_class_insp_header_div__8', { p0: uiIcon('eye', '36px'), p1: ESTILOS.map((e) => `<button type="button" data-estilo="${e.id}" class="${e.id === this.estilo ? 'active' : ''}" aria-pressed="${e.id === this.estilo}"><img src="${rutaAsset(`assets/ui/estilos/${e.id}.webp`)}" alt=""><span>${e.nombre}</span></button>`).join(''), p2: ESTILOS.find((e) => e.id === this.estilo)!.nota })),
    },
    {
      id: 'sys_dof',
      get name() { return _t('sistema.profundidad_de_campo_dof'); },
      get sub() { return _t('sistema.intensidad_del_desenfoque_cinematografico_hd'); },
      badge: `${this.dofIntensityPercent}%`,
      get primaryLabel() { return _t('sistema.restablecer_120'); },
      onPrimary: () => {
        this.cb.onDofIntensityChange(120);
        this.refreshMenuView();
      },
      onLeft: () => {
        this.cb.onDofIntensityChange(Math.max(0, this.dofIntensityPercent - 10));
        this.refreshMenuView();
      },
      onRight: () => {
        this.cb.onDofIntensityChange(Math.min(200, this.dofIntensityPercent + 10));
        this.refreshMenuView();
      },
      triangleLabel: '120%',
      onTriangle: () => {
        this.cb.onDofIntensityChange(120);
        this.refreshMenuView();
      },
      renderInspector: () =>
        this.wrapInspector(_t('sistema.div_class_insp_header_div__9', { p0: uiIcon('eye', '36px'), p1: this.dofIntensityPercent, p2: this.dofIntensityPercent, p3: dofPresets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.dofIntensityPercent === pct ? 'active' : ''}" data-dof-preset="${pct}" type="button">${pct}%</button>`
                )
                .join('') })),
    },
    {
      id: 'sys_grain',
      get name() { return _t('sistema.grano'); },
      get sub() { return _t('sistema.ruido_filmico_monocromo_en_movimiento'); },
      badge: POSTFX_NIVELES[grainLevel],
      get primaryLabel() { return _t('sistema.restablecer_no'); },
      onPrimary: () => {
        this.cb.onFilmGrainChange(0);
        this.refreshMenuView();
      },
      onLeft: () => {
        this.cb.onFilmGrainChange(Math.max(0, grainLevel - 1) as PostFxLevel);
        this.refreshMenuView();
      },
      onRight: () => {
        this.cb.onFilmGrainChange(Math.min(3, grainLevel + 1) as PostFxLevel);
        this.refreshMenuView();
      },
      get triangleLabel() { return _t('sistema.no'); },
      onTriangle: () => {
        this.cb.onFilmGrainChange(0);
        this.refreshMenuView();
      },
      renderInspector: () =>
        this.wrapInspector(_t('sistema.div_class_insp_header_div__10', { p0: uiIcon('eye', '36px'), p1: POSTFX_NIVELES[grainLevel], p2: grainLevel, p3: postFxPresets
                .map(
                  (lv) =>
                    `<button class="preset-chip ${grainLevel === lv ? 'active' : ''}" data-grain-preset="${lv}" type="button">${POSTFX_NIVELES[lv]}</button>`
                )
                .join('') })),
    },
    {
      id: 'sys_chroma',
      get name() { return _t('sistema.aberracion_cromatica'); },
      get sub() { return _t('sistema.desfase_optico_en_los_bordes'); },
      badge: POSTFX_NIVELES[chromaLevel],
      get primaryLabel() { return _t('sistema.restablecer_no'); },
      onPrimary: () => {
        this.cb.onChromaticAberrationChange(0);
        this.refreshMenuView();
      },
      onLeft: () => {
        this.cb.onChromaticAberrationChange(Math.max(0, chromaLevel - 1) as PostFxLevel);
        this.refreshMenuView();
      },
      onRight: () => {
        this.cb.onChromaticAberrationChange(Math.min(3, chromaLevel + 1) as PostFxLevel);
        this.refreshMenuView();
      },
      get triangleLabel() { return _t('sistema.no'); },
      onTriangle: () => {
        this.cb.onChromaticAberrationChange(0);
        this.refreshMenuView();
      },
      renderInspector: () =>
        this.wrapInspector(_t('sistema.div_class_insp_header_div__11', { p0: uiIcon('eye', '36px'), p1: POSTFX_NIVELES[chromaLevel], p2: chromaLevel, p3: postFxPresets
                .map(
                  (lv) =>
                    `<button class="preset-chip ${chromaLevel === lv ? 'active' : ''}" data-chroma-preset="${lv}" type="button">${POSTFX_NIVELES[lv]}</button>`
                )
                .join('') })),
    },
    {
      id: 'sys_camera',
      get name() { return _t('sistema.distancia_de_camara'); },
      get sub() { return _t('sistema.ajusta_que_tan_cerca_sigue'); },
      badge: `${this.cameraDistancePercent}%`,
      get primaryLabel() { return _t('sistema.restablecer_100'); },
      onPrimary: () => {
        this.cb.onCameraDistanceChange(100);
        this.refreshMenuView();
      },
      onLeft: () => {
        this.cb.onCameraDistanceChange(Math.max(65, this.cameraDistancePercent - 5));
        this.refreshMenuView();
      },
      onRight: () => {
        this.cb.onCameraDistanceChange(Math.min(150, this.cameraDistancePercent + 5));
        this.refreshMenuView();
      },
      triangleLabel: '100%',
      onTriangle: () => {
        this.cb.onCameraDistanceChange(100);
        this.refreshMenuView();
      },
      renderInspector: () =>
        this.wrapInspector(_t('sistema.div_class_insp_header_div__12', { p0: uiIcon('eye', '36px'), p1: this.cameraDistancePercent, p2: this.cameraDistancePercent, p3: camPresets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.cameraDistancePercent === pct ? 'active' : ''}" data-cam-preset="${pct}" type="button">${pct}%</button>`
                )
                .join('') })),
    },
    {
      id: 'sys_font',
      get name() { return _t('sistema.tamano_de_fuente'); },
      get sub() { return _t('sistema.ajusta_el_texto_de_toda'); },
      badge: `${this.fontScalePercent}%`,
      get primaryLabel() { return _t('sistema.restablecer_100'); },
      onPrimary: () => {
        this.cb.onFontScaleChange(100);
        this.refreshMenuView();
      },
      onLeft: () => {
        this.cb.onFontScaleChange(Math.max(50, this.fontScalePercent - 10));
        this.refreshMenuView();
      },
      onRight: () => {
        this.cb.onFontScaleChange(Math.min(400, this.fontScalePercent + 10));
        this.refreshMenuView();
      },
      triangleLabel: '100%',
      onTriangle: () => {
        this.cb.onFontScaleChange(100);
        this.refreshMenuView();
      },
      renderInspector: () =>
        this.wrapInspector(_t('sistema.div_class_insp_header_div__13', { p0: uiIcon('eye', '36px'), p1: this.fontScalePercent, p2: this.fontScalePercent, p3: presets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.fontScalePercent === pct ? 'active' : ''}" data-font-preset="${pct}" type="button">${pct}%</button>`
                )
                .join(''), p4: psGlyph('dpad') })),
    },
    {
      id: 'sys_idioma',
      get name() { return _t('sistema.idioma'); },
      get sub() { return _t('sistema.idioma_sub'); },
      get badge() { return idiomaActual() === 'en' ? _t('sistema.idioma_english') : _t('sistema.idioma_espanol'); },
      get primaryLabel() { return idiomaActual() === 'en' ? _t('sistema.idioma_cambiar_a_espanol') : _t('sistema.idioma_cambiar_a_english'); },
      onPrimary: () => {
        this.cb.onIdiomaChange(idiomaActual() === 'en' ? 'es' : 'en');
        this.refreshMenuView();
      },
      onLeft: () => {
        this.cb.onIdiomaChange(idiomaActual() === 'en' ? 'es' : 'en');
        this.refreshMenuView();
      },
      onRight: () => {
        this.cb.onIdiomaChange(idiomaActual() === 'en' ? 'es' : 'en');
        this.refreshMenuView();
      },
      renderInspector: () => {
        const actual = idiomaActual();
        return this.wrapInspector(
          _t('sistema.div_idioma', {
            p0: uiIcon('eye', '36px'),
            p1: actual === 'es' ? 'active' : '',
            p2: actual === 'en' ? 'active' : '',
          })
        );
      },
    },
    {
      id: 'sys_audio',
      get name() { return _t('sistema.mezcla_de_audio_maestro'); },
      sub: muted
        ? _t('sistema.audio_maestro_silenciado')
        : _t('sistema.musica_voces_ui_sfx', { p0: this.musicVolumePercent, p1: this.voiceVolumePercent, p2: this.uiSfxEnabled ? `${this.uiSfxVolumePercent}%` : _t('sistema.off'), p3: this.sfxVolumePercent }),
      badge: muted ? _t('sistema.silencio') : _t('sistema.activo'),
      badgeGold: !muted,
      primaryLabel: muted ? _t('sistema.activar_sonido') : _t('sistema.silenciar_todo'),
      onPrimary: () => {
        const m = this.cb.onToggleMute();
        this.syncMuteButton(m);
        this.refreshMenuView();
      },
      onLeft: () => {
        const m = this.cb.onToggleMute();
        this.syncMuteButton(m);
        this.refreshMenuView();
      },
      onRight: () => {
        const m = this.cb.onToggleMute();
        this.syncMuteButton(m);
        this.refreshMenuView();
      },
      get triangleLabel() { return _t('sistema.restablecer_mezcla'); },
      onTriangle: () => {
        this.cb.onResetAudioMix?.();
        this.cb.onUiSfx('confirm');
        this.refreshMenuView();
      },
      renderInspector: () =>
        this.wrapInspector(_t('sistema.div_class_insp_header_div__14', { p0: uiIcon('resonance', '36px'), p1: muted ? _t('sistema.silenciado') : _t('sistema.activo'), p2: this.musicVolumePercent, p3: this.voiceVolumePercent, p4: this.uiSfxEnabled ? `${this.uiSfxVolumePercent}%` : _t('sistema.desactivado'), p5: this.sfxVolumePercent, p6: psGlyph('cross'), p7: psGlyph('triangle'), p8: psGlyph('cross'), p9: muted ? _t('sistema.activar_sonido') : _t('sistema.silenciar_todo'), p10: psGlyph('triangle') })),
    },
    {
      id: 'sys_vol_music',
      get name() { return _t('sistema.musica'); },
      sub:
        this.musicVolumePercent > 0
          ? _t('sistema.banda_sonora_exploracion_y_jefes', { p0: this.musicVolumePercent })
          : _t('sistema.canal_de_musica_silenciado_0'),
      badge: this.musicVolumePercent > 0 ? `${this.musicVolumePercent}%` : '0%',
      badgeGold: this.musicVolumePercent > 0 && !muted,
      primaryLabel: this.musicVolumePercent > 0 ? _t('sistema.silenciar_musica') : _t('sistema.restaurar_75'),
      onPrimary: () => {
        const next = this.musicVolumePercent > 0 ? 0 : 75;
        this.cb.onMusicVolumeChange(next);
        this.cb.onUiSfx('confirm');
        this.refreshMenuView();
      },
      onLeft: () => {
        const next = Math.max(0, this.musicVolumePercent - 10);
        this.cb.onMusicVolumeChange(next);
        this.cb.onUiSfx('move');
        this.refreshMenuView();
      },
      onRight: () => {
        const next = Math.min(100, this.musicVolumePercent + 10);
        this.cb.onMusicVolumeChange(next);
        this.cb.onUiSfx('move');
        this.refreshMenuView();
      },
      triangleLabel: '75%',
      onTriangle: () => {
        this.cb.onMusicVolumeChange(75);
        this.cb.onUiSfx('confirm');
        this.refreshMenuView();
      },
      renderInspector: () => {
        const musicPresets = [0, 25, 50, 75, 100];
        return this.wrapInspector(_t('sistema.div_class_insp_header_div__3', { p0: uiIcon('resonance', '36px'), p1: this.musicVolumePercent, p2: this.musicVolumePercent, p3: musicPresets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.musicVolumePercent === pct ? 'active' : ''}" data-music-vol-preset="${pct}" type="button">${pct}%</button>`
                )
                .join(''), p4: psGlyph('dpad'), p5: psGlyph('cross'), p6: this.musicVolumePercent > 0 ? _t('sistema.silenciar_musica') : _t('sistema.restaurar_musica_75') }));
      },
    },
    {
      id: 'sys_vol_voices',
      get name() { return _t('sistema.voces_y_dialogos'); },
      sub:
        this.voiceVolumePercent > 0
          ? _t('sistema.voces_narracion_y_dialogos', { p0: this.voiceVolumePercent })
          : _t('sistema.canal_de_voces_silenciado_0'),
      badge: this.voiceVolumePercent > 0 ? `${this.voiceVolumePercent}%` : '0%',
      badgeGold: this.voiceVolumePercent > 0 && !muted,
      primaryLabel: this.voiceVolumePercent > 0 ? _t('sistema.silenciar_voces') : _t('sistema.restaurar_90'),
      onPrimary: () => {
        const next = this.voiceVolumePercent > 0 ? 0 : 90;
        this.cb.onVoiceVolumeChange(next);
        if (next > 0) this.cb.onPreviewVoice?.();
        this.refreshMenuView();
      },
      onLeft: () => {
        const next = Math.max(0, this.voiceVolumePercent - 10);
        this.cb.onVoiceVolumeChange(next);
        if (next > 0) this.cb.onPreviewVoice?.();
        this.refreshMenuView();
      },
      onRight: () => {
        const next = Math.min(100, this.voiceVolumePercent + 10);
        this.cb.onVoiceVolumeChange(next);
        if (next > 0) this.cb.onPreviewVoice?.();
        this.refreshMenuView();
      },
      triangleLabel: '90%',
      onTriangle: () => {
        this.cb.onVoiceVolumeChange(90);
        this.cb.onPreviewVoice?.();
        this.refreshMenuView();
      },
      renderInspector: () => {
        const voicePresets = [0, 35, 65, 90, 100];
        return this.wrapInspector(_t('sistema.div_class_insp_header_div__4', { p0: uiIcon('eye', '36px'), p1: this.voiceVolumePercent, p2: this.voiceVolumePercent, p3: voicePresets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.voiceVolumePercent === pct ? 'active' : ''}" data-voice-vol-preset="${pct}" type="button">${pct}%</button>`
                )
                .join(''), p4: psGlyph('cross'), p5: this.voiceVolumePercent > 0 ? _t('sistema.silenciar_voces') : _t('sistema.restaurar_voces_90') }));
      },
    },
    {
      id: 'sys_ui_sfx',
      get name() { return _t('sistema.sonidos_de_ui'); },
      sub: this.uiSfxEnabled
        ? _t('sistema.navegacion_confirmacion_y_avisos', { p0: this.uiSfxVolumePercent })
        : _t('sistema.sonidos_de_ui_desactivados'),
      badge: this.uiSfxEnabled ? `${this.uiSfxVolumePercent}%` : _t('sistema.desactivado'),
      badgeGold: this.uiSfxEnabled && this.uiSfxVolumePercent > 0 && !muted,
      primaryLabel: this.uiSfxEnabled ? _t('sistema.silenciar_ui') : _t('sistema.activar_ui'),
      onPrimary: () => {
        const next = !this.uiSfxEnabled;
        this.cb.onUiSfxEnabledChange(next);
        if (next) this.cb.onUiSfx('confirm');
        this.refreshMenuView();
      },
      onLeft: () => {
        const next = Math.max(0, this.uiSfxVolumePercent - 10);
        if (!this.uiSfxEnabled && next > 0) this.cb.onUiSfxEnabledChange(true);
        this.cb.onUiSfxVolumeChange(next);
        this.cb.onUiSfx('move');
        this.refreshMenuView();
      },
      onRight: () => {
        const next = Math.min(100, this.uiSfxVolumePercent + 10);
        if (!this.uiSfxEnabled && next > 0) this.cb.onUiSfxEnabledChange(true);
        this.cb.onUiSfxVolumeChange(next);
        this.cb.onUiSfx('move');
        this.refreshMenuView();
      },
      triangleLabel: '85%',
      onTriangle: () => {
        if (!this.uiSfxEnabled) this.cb.onUiSfxEnabledChange(true);
        this.cb.onUiSfxVolumeChange(85);
        this.cb.onUiSfx('confirm');
        this.refreshMenuView();
      },
      renderInspector: () => {
        const uiPresets = [0, 35, 65, 85, 100];
        return this.wrapInspector(_t('sistema.div_class_insp_header_div__5', { p0: uiIcon('seal', '36px'), p1: this.uiSfxEnabled ? _t('sistema.activo') : _t('sistema.silenciado'), p2: this.uiSfxVolumePercent, p3: this.uiSfxVolumePercent, p4: uiPresets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.uiSfxVolumePercent === pct ? 'active' : ''}" data-ui-sfx-preset="${pct}" type="button">${pct}%</button>`
                )
                .join(''), p5: psGlyph('cross'), p6: this.uiSfxEnabled ? _t('sistema.desactivar_sonidos_ui') : _t('sistema.activar_sonidos_ui') }));
      },
    },
    {
      id: 'sys_vol_sfx',
      get name() { return _t('sistema.efectos_sfx'); },
      sub:
        this.sfxVolumePercent > 0
          ? _t('sistema.combate_conjuros_clima_y_botin', { p0: this.sfxVolumePercent })
          : _t('sistema.canal_de_efectos_silenciado_0'),
      badge: this.sfxVolumePercent > 0 ? `${this.sfxVolumePercent}%` : '0%',
      badgeGold: this.sfxVolumePercent > 0 && !muted,
      primaryLabel: this.sfxVolumePercent > 0 ? _t('sistema.silenciar_efectos') : _t('sistema.restaurar_80'),
      onPrimary: () => {
        const next = this.sfxVolumePercent > 0 ? 0 : 80;
        this.cb.onSfxVolumeChange(next);
        if (next > 0) this.cb.onPreviewSfx?.();
        this.refreshMenuView();
      },
      onLeft: () => {
        const next = Math.max(0, this.sfxVolumePercent - 10);
        this.cb.onSfxVolumeChange(next);
        if (next > 0) this.cb.onPreviewSfx?.();
        this.refreshMenuView();
      },
      onRight: () => {
        const next = Math.min(100, this.sfxVolumePercent + 10);
        this.cb.onSfxVolumeChange(next);
        if (next > 0) this.cb.onPreviewSfx?.();
        this.refreshMenuView();
      },
      triangleLabel: '80%',
      onTriangle: () => {
        this.cb.onSfxVolumeChange(80);
        this.cb.onPreviewSfx?.();
        this.refreshMenuView();
      },
      renderInspector: () => {
        const sfxPresets = [0, 35, 65, 80, 100];
        return this.wrapInspector(_t('sistema.div_class_insp_header_div__6', { p0: uiIcon('sword', '36px'), p1: this.sfxVolumePercent, p2: this.sfxVolumePercent, p3: sfxPresets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.sfxVolumePercent === pct ? 'active' : ''}" data-sfx-vol-preset="${pct}" type="button">${pct}%</button>`
                )
                .join(''), p4: psGlyph('cross'), p5: this.sfxVolumePercent > 0 ? _t('sistema.silenciar_efectos') : _t('sistema.restaurar_efectos_80') }));
      },
    },
  ];
}
