import { t as _t } from '../i18n/index';
import { revisaMisiones } from './historia';
import { llevaRush } from './bossRush';
import { llevaNocturnos } from './nocturnos';
import { tutorialAbierto } from '../ui/tutorial';
import { llevaPractica } from './practica';
import { aguante } from '../systems/nivel';
import { efectosReducidos } from '../systems/legendVfx';
import { preparaEquipos, RECARGA_ACTIVA, recargaReserva } from '../systems/equipos';
import { agarre, lastre } from './clima';
import * as THREE from 'three';
import { ZONE_META } from '../data/narrative';
import { hasStatus } from '../systems/combat';
import { resuelveForma } from '../systems/formas';
import type { WeatherType } from '../types';
import type { BossHudInfo, EnvHudInfo } from '../ui/hud';
import { sceneryUniforms } from '../world/scenery';
import { casilla } from '../world/zonas/plano';
import { BOSS_TALLA, GROUNDED_BILLBOARD_Q, COLOR_DESPERTAR, uAcerca, empujarDeColisionadores } from './comun';
import type { JuramentoGame } from '../main';
import { muestraDerrota, tickAscua } from './dano';
import { actualizaCamara } from './simulacionCamara';
import { updateQuartzStorm } from './simulacionTormenta';
/** Paso segun el suelo o la zona; los ids existen en sonidos.json */
export function idPaso(g: JuramentoGame): string {
  const z = g.currentZone, id = z?.id ?? g.progress.zone, m = z?.mazmorra;
  if (m) {
    const q = m.plano.mapa[casilla(g.playerGroup.position.z)]?.[casilla(g.playerGroup.position.x)] ?? '#';
    if (m.plano.tema === 'sal') return q === '~' ? 'paso_agua' : 'paso_ceniza';
    if (m.plano.tema === 'bosque') return 'paso_hierba';
    if (m.plano.tema === 'cumbre') return q === '~' ? 'paso' : 'paso_nieve';
    if (m.plano.tema === 'brasa') return 'paso_ceniza';
    if (m.plano.tema === 'escarcha') return 'paso_nieve';
    return 'paso';
  }
  if (id === 'prados_ceniza' || id === 'bosque_petrificado') return 'paso_hierba';
  if (id === 'cumbres_heladas') return 'paso_nieve';
  if (id === 'vado_ceniza' || id === 'vega_cuarzo' || id === 'sendero_molino' || id === 'marisma_sal') return 'paso_ceniza';
  return 'paso';
}
