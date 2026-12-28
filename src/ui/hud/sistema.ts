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
      name: 'Controles PlayStation',
      sub: this.controlsDiagramFocused
        ? 'Editando esquema interactivo (O para volver)'
        : 'Esquema visual DualSense · Reasignación y swap',
      badge: inputProfile.hasPendingChanges() ? 'Sin guardar' : 'PS5',
      badgeGold: inputProfile.hasPendingChanges(),
      primaryLabel: this.controlsDiagramFocused ? 'Reasignar botón' : 'Configurar mando',
      onPrimary: () => {
        this.controlsDiagramFocused = true;
        this.controllerDiagram.enterEditMode();
        this.cb.onUiSfx('confirm');
        this.renderMenuSelection();
      },
      triangleLabel: 'Predeterminados',
      onTriangle: () => {
        this.controllerDiagram.restoreDefaults();
        this.refreshMenuView();
      },
      renderInspector: () =>
        this.wrapInspector(this.controllerDiagram.renderHtml(this.controlsDiagramFocused)),
    },
    ...(this.enRush ? [{
      id: 'sys_sale_rush',
      name: 'Abandonar el Boss Rush',
      sub: 'Volver al menú principal',
      badge: '',
      primaryLabel: 'Abandonar',
      onPrimary: () => this.cb.onSaleRush(),
      renderInspector: () => this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-title-block">
                <h3 class="insp-name">Abandonar el Boss Rush</h3>
                <div class="insp-type">Volver al menú principal</div>
              </div>
            </div>
            <p class="insp-lore">Pierdes los tiempos de este intento. Tu partida sigue como la dejaste.</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" data-insp-primary type="button">
                ${psGlyph('cross')} Abandonar
              </button>
            </div>
          `),
    }] : []),
    ...(!this.enRush && (this.lastProgress?.equipos.length ?? 0) > 1 ? [{
      id: 'sys_tutorial_armas',
      name: 'Tutorial de armas',
      sub: 'Cambiar de arma y encadenar habilidades',
      badge: '',
      primaryLabel: 'Ver y practicar',
      onPrimary: () => this.cb.onTutorialArmas(),
      renderInspector: () => this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-title-block">
                <h3 class="insp-name">Tutorial de armas</h3>
                <div class="insp-type">El vídeo y la práctica con el muñeco</div>
              </div>
            </div>
            <p class="insp-lore">Cada arma trae sus propias habilidades y su propia carga. Repite aquí cómo se cambia y cómo se encadenan. Al terminar, vuelves donde estabas.</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" data-insp-primary type="button">
                ${psGlyph('cross')} Ver y practicar
              </button>
            </div>
          `),
    }] : []),
    {
      id: 'sys_timescale',
      name: 'Velocidad del tiempo',
      sub: 'Ciclo día/noche y clima (1× = 5 min reales por día)',
      badge: `${this.timeScale}×`,
      primaryLabel: 'Restablecer 1×',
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
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('speed', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Velocidad del tiempo</h3>
                <div class="insp-type">Reloj interno · 1× equivale a ~5 min reales por día completo</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Velocidad actual</span>
                <span id="timescale-readout" class="settings-value-pill">${this.timeScale}×</span>
              </div>
              <div class="settings-presets">
                ${timeScalePresets
                .map(
                  (sc) =>
                    `<button class="preset-chip ${this.timeScale === sc ? 'active' : ''}" data-timescale-preset="${sc}" type="button">${sc}×</button>`
                )
                .join('')}
              </div>
            </div>
            <p class="insp-lore">Regula qué tan rápido transcurren el amanecer, el día, el atardecer, la noche y los cambios de clima. De noche, Veredicto Nocturno obtiene +20 % ATK.</p>
          `),
    },
    {
      id: 'sys_estilo',
      name: 'Estilo del mundo',
      sub: 'Cómo se dibujan suelos, casas, árboles y rocas',
      badge: ESTILOS.find((e) => e.id === this.estilo)!.nombre,
      primaryLabel: 'Siguiente estilo',
      onPrimary: () => this.saltaEstilo(1),
      onLeft: () => this.saltaEstilo(-1),
      onRight: () => this.saltaEstilo(1),
      renderInspector: () =>
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Estilo del mundo</h3>
                <div class="insp-type">Se aplica al momento, sin perder la partida</div>
              </div>
            </div>
            <div class="estilos-mundo">
              ${ESTILOS.map((e) => `<button type="button" data-estilo="${e.id}" class="${e.id === this.estilo ? 'active' : ''}" aria-pressed="${e.id === this.estilo}"><img src="${rutaAsset(`assets/ui/estilos/${e.id}.webp`)}" alt=""><span>${e.nombre}</span></button>`).join('')}
            </div>
            <p class="insp-lore">${ESTILOS.find((e) => e.id === this.estilo)!.nota}</p>
          `),
    },
    {
      id: 'sys_dof',
      name: 'Profundidad de campo (DOF)',
      sub: 'Intensidad del desenfoque cinematográfico HD-2D (0% – 200%)',
      badge: `${this.dofIntensityPercent}%`,
      primaryLabel: 'Restablecer 120%',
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
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Profundidad de campo (DOF)</h3>
                <div class="insp-type">Enfoque diorama HD-2D · 0% (nítido) a 200% (intenso)</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Intensidad DOF</span>
                <span id="dof-readout" class="settings-value-pill">${this.dofIntensityPercent}%</span>
              </div>
              <input id="dof-slider" class="rpg-range" type="range" min="0" max="200" step="10" value="${this.dofIntensityPercent}">
              <div class="settings-presets">
                ${dofPresets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.dofIntensityPercent === pct ? 'active' : ''}" data-dof-preset="${pct}" type="button">${pct}%</button>`
                )
                .join('')}
              </div>
            </div>
            <p class="insp-lore">Intensifica el desenfoque cinematográfico de primer y último plano manteniendo a Sela siempre nítida.</p>
          `),
    },
    {
      id: 'sys_grain',
      name: 'Grano',
      sub: 'Ruido fílmico monocromo en movimiento (No / Suave / Medio / Fuerte)',
      badge: POSTFX_NIVELES[grainLevel],
      primaryLabel: 'Restablecer No',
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
      triangleLabel: 'No',
      onTriangle: () => {
        this.cb.onFilmGrainChange(0);
        this.refreshMenuView();
      },
      renderInspector: () =>
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Grano</h3>
                <div class="insp-type">Textura fílmica monocroma · No a Fuerte</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Intensidad del grano</span>
                <span id="grain-readout" class="settings-value-pill">${POSTFX_NIVELES[grainLevel]}</span>
              </div>
              <input id="grain-slider" class="rpg-range" type="range" min="0" max="3" step="1" value="${grainLevel}">
              <div class="settings-presets">
                ${postFxPresets
                .map(
                  (lv) =>
                    `<button class="preset-chip ${grainLevel === lv ? 'active' : ''}" data-grain-preset="${lv}" type="button">${POSTFX_NIVELES[lv]}</button>`
                )
                .join('')}
              </div>
            </div>
            <p class="insp-lore">Añade grano monocromo en movimiento para dar aire antiguo a la imagen sin ensuciar los negros.</p>
          `),
    },
    {
      id: 'sys_chroma',
      name: 'Aberración cromática',
      sub: 'Desfase óptico en los bordes (No / Suave / Medio / Fuerte)',
      badge: POSTFX_NIVELES[chromaLevel],
      primaryLabel: 'Restablecer No',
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
      triangleLabel: 'No',
      onTriangle: () => {
        this.cb.onChromaticAberrationChange(0);
        this.refreshMenuView();
      },
      renderInspector: () =>
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Aberración cromática</h3>
                <div class="insp-type">Lente antigua radial · No a Fuerte</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Intensidad óptica</span>
                <span id="chroma-readout" class="settings-value-pill">${POSTFX_NIVELES[chromaLevel]}</span>
              </div>
              <input id="chroma-slider" class="rpg-range" type="range" min="0" max="3" step="1" value="${chromaLevel}">
              <div class="settings-presets">
                ${postFxPresets
                .map(
                  (lv) =>
                    `<button class="preset-chip ${chromaLevel === lv ? 'active' : ''}" data-chroma-preset="${lv}" type="button">${POSTFX_NIVELES[lv]}</button>`
                )
                .join('')}
              </div>
            </div>
            <p class="insp-lore">Separa suavemente los canales de color hacia los bordes de la pantalla manteniendo a Sela siempre nítida.</p>
          `),
    },
    {
      id: 'sys_camera',
      name: 'Distancia de cámara',
      sub: 'Ajusta qué tan cerca sigue la cámara a Sela (65% – 150%)',
      badge: `${this.cameraDistancePercent}%`,
      primaryLabel: 'Restablecer 100%',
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
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Distancia de cámara (45°)</h3>
                <div class="insp-type">Encuadre diorama · 65% (cerca) a 150% (lejos)</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Distancia actual</span>
                <span id="cam-dist-readout" class="settings-value-pill">${this.cameraDistancePercent}%</span>
              </div>
              <input id="cam-dist-slider" class="rpg-range" type="range" min="65" max="150" step="5" value="${this.cameraDistancePercent}">
              <div class="settings-presets">
                ${camPresets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.cameraDistancePercent === pct ? 'active' : ''}" data-cam-preset="${pct}" type="button">${pct}%</button>`
                )
                .join('')}
              </div>
            </div>
            <p class="insp-lore">Acerca o aleja la cámara respecto a Sela manteniendo la perspectiva fija de diorama a 45 grados.</p>
          `),
    },
    {
      id: 'sys_font',
      name: 'Tamaño de fuente',
      sub: 'Ajusta el texto de toda la interfaz (50% – 400%)',
      badge: `${this.fontScalePercent}%`,
      primaryLabel: 'Restablecer 100%',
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
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Tamaño de fuente</h3>
                <div class="insp-type">Accesibilidad y lectura · 50% a 400%</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Escala tipográfica actual</span>
                <span id="font-scale-readout" class="settings-value-pill">${this.fontScalePercent}%</span>
              </div>
              <input id="font-scale-slider" class="rpg-range" type="range" min="50" max="400" step="5" value="${this.fontScalePercent}">
              <div class="settings-presets">
                ${presets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.fontScalePercent === pct ? 'active' : ''}" data-font-preset="${pct}" type="button">${pct}%</button>`
                )
                .join('')}
              </div>
            </div>
            <p class="insp-lore">Usa ${psGlyph('dpad')} Izquierda / Derecha o arrastra el deslizador para ajustar el tamaño en tiempo real.</p>
          `),
    },
    {
      id: 'sys_audio',
      name: 'Mezcla de Audio (Maestro)',
      sub: muted
        ? 'Audio maestro silenciado'
        : `Música ${this.musicVolumePercent}% · Voces ${this.voiceVolumePercent}% · UI ${this.uiSfxEnabled ? `${this.uiSfxVolumePercent}%` : 'Off'} · SFX ${this.sfxVolumePercent}%`,
      badge: muted ? 'Silencio' : 'Activo',
      badgeGold: !muted,
      primaryLabel: muted ? 'Activar sonido' : 'Silenciar todo',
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
      triangleLabel: 'Restablecer mezcla',
      onTriangle: () => {
        this.cb.onResetAudioMix?.();
        this.cb.onUiSfx('confirm');
        this.refreshMenuView();
      },
      renderInspector: () =>
        this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('resonance', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Mezcla de Audio</h3>
                <div class="insp-type">Estado maestro: ${muted ? 'Silenciado' : 'Activo'} · 4 canales independientes</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header"><span>Música</span><span class="settings-value-pill">${this.musicVolumePercent}%</span></div>
              <div class="settings-slider-header"><span>Voces y Diálogos</span><span class="settings-value-pill">${this.voiceVolumePercent}%</span></div>
              <div class="settings-slider-header"><span>Sonidos de UI</span><span class="settings-value-pill">${this.uiSfxEnabled ? `${this.uiSfxVolumePercent}%` : 'Desactivado'}</span></div>
              <div class="settings-slider-header"><span>Efectos (SFX)</span><span class="settings-value-pill">${this.sfxVolumePercent}%</span></div>
            </div>
            <p class="insp-lore">Ajusta cada canal de forma independiente abajo para crear tu propia mezcla. Usa ${psGlyph('cross')} para silenciar todo o ${psGlyph('triangle')} para volver a la mezcla predeterminada.</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" data-insp-primary type="button">
                ${psGlyph('cross')} ${muted ? 'Activar sonido' : 'Silenciar todo'}
              </button>
              <button class="rpg-action-btn" data-reset-audio-mix type="button">
                ${psGlyph('triangle')} Restablecer mezcla
              </button>
            </div>
          `),
    },
    {
      id: 'sys_vol_music',
      name: 'Música',
      sub:
        this.musicVolumePercent > 0
          ? `Banda sonora, exploración y jefes: ${this.musicVolumePercent}%`
          : 'Canal de música silenciado (0%)',
      badge: this.musicVolumePercent > 0 ? `${this.musicVolumePercent}%` : '0%',
      badgeGold: this.musicVolumePercent > 0 && !muted,
      primaryLabel: this.musicVolumePercent > 0 ? 'Silenciar música' : 'Restaurar 75%',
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
        return this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('resonance', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Música</h3>
                <div class="insp-type">Canal independiente · Título, exploración, fases de jefe y finales</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Volumen de música</span>
                <span id="music-vol-readout" class="settings-value-pill">${this.musicVolumePercent}%</span>
              </div>
              <input id="music-vol-slider" class="rpg-range" type="range" min="0" max="100" step="5" value="${this.musicVolumePercent}">
              <div class="settings-presets">
                ${musicPresets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.musicVolumePercent === pct ? 'active' : ''}" data-music-vol-preset="${pct}" type="button">${pct}%</button>`
                )
                .join('')}
              </div>
            </div>
            <p class="insp-lore">Controla únicamente la banda sonora del título, la exploración en Vado Ceniza, las fases de los Custodios y la música de los finales. Usa ${psGlyph('dpad')} Izquierda / Derecha para mezclar en tiempo real.</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" data-insp-primary type="button">
                ${psGlyph('cross')} ${this.musicVolumePercent > 0 ? 'Silenciar música' : 'Restaurar música (75%)'}
              </button>
            </div>
          `);
      },
    },
    {
      id: 'sys_vol_voices',
      name: 'Voces y Diálogos',
      sub:
        this.voiceVolumePercent > 0
          ? `Voces, narración y diálogos: ${this.voiceVolumePercent}%`
          : 'Canal de voces silenciado (0%)',
      badge: this.voiceVolumePercent > 0 ? `${this.voiceVolumePercent}%` : '0%',
      badgeGold: this.voiceVolumePercent > 0 && !muted,
      primaryLabel: this.voiceVolumePercent > 0 ? 'Silenciar voces' : 'Restaurar 90%',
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
        return this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('eye', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Voces y Diálogos</h3>
                <div class="insp-type">Canal independiente · Custodios, Sela, narración y texto de diálogo</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Volumen de voces y diálogos</span>
                <span id="voice-vol-readout" class="settings-value-pill">${this.voiceVolumePercent}%</span>
              </div>
              <input id="voice-vol-slider" class="rpg-range" type="range" min="0" max="100" step="5" value="${this.voiceVolumePercent}">
              <div class="settings-presets">
                ${voicePresets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.voiceVolumePercent === pct ? 'active' : ''}" data-voice-vol-preset="${pct}" type="button">${pct}%</button>`
                )
                .join('')}
              </div>
            </div>
            <p class="insp-lore">Controla de forma separada las voces y fases de los Custodios, los quejidos de Sela, las narraciones de los finales y el pulso de texto en diálogos.</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" data-insp-primary type="button">
                ${psGlyph('cross')} ${this.voiceVolumePercent > 0 ? 'Silenciar voces' : 'Restaurar voces (90%)'}
              </button>
            </div>
          `);
      },
    },
    {
      id: 'sys_ui_sfx',
      name: 'Sonidos de UI',
      sub: this.uiSfxEnabled
        ? `Navegación, confirmación y avisos: ${this.uiSfxVolumePercent}%`
        : 'Sonidos de UI desactivados',
      badge: this.uiSfxEnabled ? `${this.uiSfxVolumePercent}%` : 'Desactivado',
      badgeGold: this.uiSfxEnabled && this.uiSfxVolumePercent > 0 && !muted,
      primaryLabel: this.uiSfxEnabled ? 'Silenciar UI' : 'Activar UI',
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
        return this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('seal', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Sonidos de UI</h3>
                <div class="insp-type">Canal independiente · Cursor, aceptar, cancelar, inicio y avisos</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Volumen de UI (${this.uiSfxEnabled ? 'Activo' : 'Silenciado'})</span>
                <span id="ui-sfx-readout" class="settings-value-pill">${this.uiSfxVolumePercent}%</span>
              </div>
              <input id="ui-sfx-slider" class="rpg-range" type="range" min="0" max="100" step="5" value="${this.uiSfxVolumePercent}">
              <div class="settings-presets">
                ${uiPresets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.uiSfxVolumePercent === pct ? 'active' : ''}" data-ui-sfx-preset="${pct}" type="button">${pct}%</button>`
                )
                .join('')}
              </div>
            </div>
            <p class="insp-lore">Regula el volumen o silencia únicamente los sonidos de la interfaz: movimiento de cursor, aceptar, cancelar, inicio de partida y ventanas de objetos obtenidos.</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" data-insp-primary type="button">
                ${psGlyph('cross')} ${this.uiSfxEnabled ? 'Desactivar sonidos UI' : 'Activar sonidos UI'}
              </button>
            </div>
          `);
      },
    },
    {
      id: 'sys_vol_sfx',
      name: 'Efectos (SFX)',
      sub:
        this.sfxVolumePercent > 0
          ? `Combate, conjuros, clima y botín: ${this.sfxVolumePercent}%`
          : 'Canal de efectos silenciado (0%)',
      badge: this.sfxVolumePercent > 0 ? `${this.sfxVolumePercent}%` : '0%',
      badgeGold: this.sfxVolumePercent > 0 && !muted,
      primaryLabel: this.sfxVolumePercent > 0 ? 'Silenciar efectos' : 'Restaurar 80%',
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
        return this.wrapInspector(`
            <div class="insp-header">
              <div class="insp-icon-box">${uiIcon('sword', '36px')}</div>
              <div class="insp-title-block">
                <h3 class="insp-name">Efectos (SFX)</h3>
                <div class="insp-type">Canal independiente · Espada, impactos, bloqueos, esquivas, conjuros y lluvia</div>
              </div>
            </div>
            <div class="settings-slider-wrap">
              <div class="settings-slider-header">
                <span>Volumen de efectos</span>
                <span id="sfx-vol-readout" class="settings-value-pill">${this.sfxVolumePercent}%</span>
              </div>
              <input id="sfx-vol-slider" class="rpg-range" type="range" min="0" max="100" step="5" value="${this.sfxVolumePercent}">
              <div class="settings-presets">
                ${sfxPresets
                .map(
                  (pct) =>
                    `<button class="preset-chip ${this.sfxVolumePercent === pct ? 'active' : ''}" data-sfx-vol-preset="${pct}" type="button">${pct}%</button>`
                )
                .join('')}
              </div>
            </div>
            <p class="insp-lore">Controla los impactos metálicos, cortes de espada, desvíos, esquivas, conjuros elementales, lluvia de tormentas y destellos de botín.</p>
            <div class="insp-actions">
              <button class="rpg-action-btn" data-insp-primary type="button">
                ${psGlyph('cross')} ${this.sfxVolumePercent > 0 ? 'Silenciar efectos' : 'Restaurar efectos (80%)'}
              </button>
            </div>
          `);
      },
    },
  ];
}
