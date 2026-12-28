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
import type { ElementType, StatusType } from '../types';
import { warningTexture, addRimLight } from '../world/scenery';
import { SPRITE_BOTTOM_PAD, BOSS_TALLA, BOSS_ALCANCE, BOSS_CUERPO, GROUNDED_BILLBOARD_Q, createGroundedSpriteGeometry, createContactShadow, createOcclusionSilhouetteMaterial, colorJefe, BRILLO, COLOR_DESPERTAR, CADENA, empujarDeColisionadores } from './comun';
import { SALITRE_ENEMIGO, esJefeOSubjefe } from '../data/especiales';
import { cargaTexturaSprite } from './escena';

export function sobrecargaJefe(g: JuramentoGame, e: LiveEnemy, px: number, pz: number, dt: number): void {
    // Boss time-pressure quartz overload (Unblockable crimson pulse!)
    if (e.arch.isBoss) {
      // Furia Abisal: con un ultimo hilo de vida Maren despliega las alas moradas y no da tregua
      if (e.arch.kind === 'maren' && e.phase === 3 && !e.furia && e.hp > 0 && e.hp <= e.maxHp * 0.15) {
        e.furia = true;
        e.cadenceMult *= 0.72;
        e.telegraph = 0;
        e.salto = undefined;
        e.lungeTimer = 0;
        e.unblockableTelegraph = false;
        e.rigEspera = undefined;
        e.telegraphRing.position.set(0, 0.27, 0);
        e.cadena = 0;
        e.cooldown = 1.2;
        g.vesteJefe(e);
        e.rig?.rugido(1.3);
        g.audio.suena('jefe_fase', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('boss_phase'));
        if (isCustodianKind(e.arch.kind)) g.audio.playCustodianVoice(e.arch.kind, 'attack', 3);
        g.shakeTimer = 0.45;
        g.vfxParticles.ringBurst(e.x, 0.7, e.z, 7.2, 0xb45cff, 54);
        g.vfxParticles.flash(e.x, 3.0, e.z, 0xb45cff, 48, 0.56);
        g.magia.soltar('noche', e.x, e.talla * 0.55, e.z, 40, 0, 2.2, 2.6, 1.4);
        g.hud.toast(_t('juego.enemigos.furia_abisal', { p0: e.arch.name }), 2.6);
      }
      e.overloadTimer -= dt;
      if (e.overloadTimer <= 0) {
        const nextOv = e.phase === 3 ? (e.arch.kind === 'rey_ciego' ? 18 : 22) : e.phase === 2 ? 28 : 38;
        e.overloadTimer = nextOv;
        e.maxOverloadTime = nextOv;
        g.audio.suena('jefe_fase', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('boss_phase'));
        if (isCustodianKind(e.arch.kind)) {
          g.audio.playCustodianVoice(e.arch.kind, 'attack', e.phase);
        }
        const ovCol = e.arch.kind === 'maren' ? 0x72e0ee : e.arch.kind === 'rey_ciego' ? 0xb558ff : 0xff4655;
        g.vfxParticles.ringBurst(e.x, 0.5, e.z, 7.8, ovCol, 42);
        g.vfxParticles.flash(e.x, 2.2, e.z, ovCol, 42, 0.48);
        g.hud.toast(_t('juego.enemigos.sobrecarga_imparable_de', { p0: e.arch.name }), 2.0);
        if (Math.hypot(px - e.x, pz - e.z) < 8.2) {
          const ovStatus = e.arch.kind === 'maren' ? 'chill' : e.arch.kind === 'rey_ciego' ? 'marked' : 'burn';
          g.damagePlayer(e.scaledAtk * 1.15, ovStatus, e.x, e.z, e, true);
        }
      }
    }

}
