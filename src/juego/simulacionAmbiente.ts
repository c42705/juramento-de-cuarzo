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
import { liberaDashMat } from './efectos';
import { muestraDerrota, tickAscua } from './dano';
import { actualizaCamara } from './simulacionCamara';
import { updateQuartzStorm } from './simulacionTormenta';
import { idPaso } from './simulacionPaso';

export function actualizaAmbiente(g: JuramentoGame, rawDt: number): void {
  const t = performance.now() * 0.001;
  const bossActivo = g.hasActiveBoss();
  for (const qm of g.questMarkers) {
    if (qm.follow) {
      qm.group.position.x = qm.follow.x;
      qm.group.position.z = qm.follow.z;
      qm.group.visible = !(qm.follow.isArenaNpc && bossActivo);
    }
    qm.group.position.y = qm.baseY + Math.sin(t * (qm.prioritized ? 3.8 : 2.4) + qm.phase) * (qm.prioritized ? 0.22 : 0.12);
    qm.group.rotation.y += rawDt * (qm.prioritized ? 2.6 : 1.4);
  }

  // Fade out dash afterimages
  for (let i = g.dashAfterimages.length - 1; i >= 0; i--) {
    const ghost = g.dashAfterimages[i];
    ghost.life -= rawDt;
    if (ghost.life <= 0) {
      g.vfxGroup.remove(ghost.mesh);
      const gm = ghost.mesh.material as THREE.MeshBasicMaterial;
      gm.map?.dispose();
      gm.map = null;
      liberaDashMat(ghost.mesh);
      g.dashAfterimages.splice(i, 1);
    } else {
      (ghost.mesh.material as THREE.MeshBasicMaterial).opacity = (ghost.life / ghost.maxLife) * 0.58;
    }
  }

  if (g.currentZone) {
    for (const a of g.currentZone.animatedObjects) {
      if (a.update) a.update(rawDt);
      if (a.quiet) continue;
      a.mesh.position.y = a.baseY + Math.sin(t * 2.2 + a.phase) * 0.14;
      if (a.spin) a.mesh.rotation.y += rawDt * a.spin;
    }
    for (let i = 0; i < g.pooledLights.length; i++) {
      const base = g.baseLightIntensities[i] ?? 0;
      if (base > 0) {
        const lp = g.currentZone.lanternPositions[i];
        if (lp?.pulse) {
          const pSpd = lp.pulseSpeed ?? 2.4;
          g.pooledLights[i].intensity =
            base * g.lanternNightMult * (0.68 + 0.36 * Math.sin(t * pSpd + i * 1.7));
        } else {
          g.pooledLights[i].intensity =
            base * g.lanternNightMult * (0.9 + 0.12 * Math.sin(t * 7.4 + i * 2.1));
        }
      }
    }
    if (g.currentZone.quartzDust) {
      const dust = g.currentZone.quartzDust;
      const posAttr = dust.points.geometry.getAttribute('position') as THREE.BufferAttribute;
      const arr = posAttr.array as Float32Array;
      const n = dust.baseY.length;
      for (let i = 0; i < n; i++) {
        const ph = dust.phases[i];
        const sp = dust.speeds[i];
        arr[i * 3 + 1] = dust.baseY[i] + Math.sin(t * sp + ph) * 0.65;
        arr[i * 3] += Math.cos(t * 0.45 + ph) * rawDt * 0.18;
        arr[i * 3 + 2] += Math.sin(t * 0.38 + ph) * rawDt * 0.18;
      }
      posAttr.needsUpdate = true;
    }
    const activeBoss = g.getActiveBoss();
    g.vfxParticles.emitAmbient(
      rawDt,
      g.currentZone.lanternPositions,
      g.playerGroup.position,
      activeBoss ? { x: activeBoss.x, z: activeBoss.z, phase: activeBoss.phase } : null
    );
  }

}
