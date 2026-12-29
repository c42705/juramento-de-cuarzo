import type { JuramentoGame } from '../main';
import { t as _t } from '../i18n/index';
import * as THREE from 'three';
import { isCustodianKind } from '../systems/audio';
import { applyStatus, ENEMY_ARCHETYPES, hasStatus, type LiveEnemy } from '../systems/combat';
import { ATK_CUSTODIO, escalaNivel, NIVEL_CUSTODIO, NIVEL_MAX, nivelCustodio, nivelDeZona, potencia, VIDA_CUSTODIO, vidaComun } from '../systems/nivel';
import { enfurece, vencidos } from './refuerzos';
import { ATAQUE_NOCTURNO, NIVELES_DE_MAS, NOCTURNOS, nombreNocturno, VIDA_NOCTURNA } from './nocturnos';
import { nocheEspecial, subjefeDeZona } from '../data/subjefes';
import { ZONE_META } from '../data/narrative';
import { StatusParticleRig } from '../systems/statusParticles';
import { ATLAS_BICHO, ATLAS_SUBJEFE, esSubjefeBicho, figuraBicho } from '../systems/bichoRig';
import { creaBicho, LUZ_BICHO } from './bichos';
import { atlasJefe, brilloCristal, creaRig } from '../systems/jefeRig';
import type { ElementType, StatusInstance, StatusType } from '../types';
import { warningTexture, addRimLight } from '../world/scenery';
import { SPRITE_BOTTOM_PAD, BOSS_TALLA, BOSS_ALCANCE, BOSS_CUERPO, GROUNDED_BILLBOARD_Q, createGroundedSpriteGeometry, createContactShadow, createOcclusionSilhouetteMaterial, colorJefe, BRILLO, COLOR_DESPERTAR, CADENA, empujarDeColisionadores } from './comun';
import { SALITRE_ENEMIGO, esJefeOSubjefe } from '../data/especiales';
import { cargaTexturaSprite } from './escena';

const _estadosCopia: StatusInstance[] = [];

export function tickEstadoEnemigo(g: JuramentoGame, e: LiveEnemy, dt: number): void {
    // La escarcha apaga las brasas del Mastin durante 6 s
    if (e.sinQuemadura && e.sinQuemadura > 0) {
      e.sinQuemadura = Math.max(0, e.sinQuemadura - dt);
      for (let i = e.statuses.length - 1; i >= 0; i--) {
        if (e.statuses[i].type === 'burn') e.statuses.splice(i, 1);
      }
    }
    // Status ticks + billboarded status particles sync
    const ne = e.statuses.length;
    if (ne > 0) {
      _estadosCopia.length = ne;
      for (let i = 0; i < ne; i++) _estadosCopia[i] = e.statuses[i];
      try {
        for (let i = 0; i < ne; i++) {
          const st = _estadosCopia[i];
          if (!e.statuses.includes(st)) continue; // la quemadura puede cerrar una fase y dejarlo sin estados a mitad de la vuelta
          const decayMult = st.type === 'burn' && g.weather === 'lluvia' && !e.arch.isBoss ? 2.5 : 1.0;
          st.remaining -= dt * decayMult;
          if (st.type === 'burn' && !(e.sinQuemadura && e.sinQuemadura > 0)) {
            st.tickTimer = (st.tickTimer ?? 1) - dt;
            if (st.tickTimer <= 0) {
              st.tickTimer = 1.0;
              const burnDmg = Math.max(4, Math.round(0.35 * g.getStats().atk));
              g.damageEnemy(e, burnDmg, 'fire', undefined, true);
              e.statusParticles?.triggerTickBurst('burn', e.arch.isBoss ? 10 : 6);
              if (e.arch.isBoss) {
                g.hud.pulseBossStatus('burn');
              }
            }
          }
          if (st.type === 'brine' && !e.invulnerable) {
            st.tickTimer = (st.tickTimer ?? 1) - dt;
            if (st.tickTimer <= 0) {
              st.tickTimer = 1.0;
              const jefe = esJefeOSubjefe(e);
              const pct = jefe ? SALITRE_ENEMIGO.jefe : SALITRE_ENEMIGO.comun;
              let dmg = e.maxHp * pct;
              if (jefe) dmg = Math.min(dmg, Math.max(0, e.hp - 1)); // jefes y subjefes no mueren de Salitre
              if (dmg > 0) {
                e.hp -= dmg;
                e.flashTimer = 0.14;
                e.flashColor = 0xcfe3d8;
                g.spawnWorldFloatingText(e.x, e.rig ? Math.min(3.8, e.talla * 0.85 + 0.3) : 1.75, e.z, `${Math.max(1, Math.round(dmg))}`, 'normal');
                e.statusParticles?.triggerTickBurst('brine', e.arch.isBoss ? 10 : 6);
                if (e.arch.isBoss) g.hud.pulseBossStatus('brine');
                if (e.hp <= 0) {
                  g.vfxParticles.ringBurst(e.x, 1.0, e.z, 2.6, 0x72e0ee, 20);
                  g.vfxParticles.flash(e.x, 2.0, e.z, 0x72e0ee, 22, 0.42);
                  g.killEnemy(e);
                }
              }
            }
          }
          if (st.remaining <= 0) {
            const idx = e.statuses.indexOf(st);
            if (idx >= 0) e.statuses.splice(idx, 1);
          }
        }
      } finally {
        _estadosCopia.length = 0;
      }
    }
}
