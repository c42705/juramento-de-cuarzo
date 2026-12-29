import { t as _t } from '../i18n/index';
import { alCambiarArma, alLanzar, alLanzarEspecial } from './practica';
import { playerEconomy } from '../systems/economy';
import { abiertosDe } from '../data/hechizosArma';
import { cambiaEquipo, colorArma } from '../systems/equipos';
import * as THREE from 'three';
import { EQUIPMENT, WEAPONS } from '../data/items';
import { ZONE_META } from '../data/narrative';
import { SPELLS } from '../data/spells';
import { applyStatus, hasStatus, type LiveEnemy } from '../systems/combat';
import { calculateAbilityEffect, ProgressionTier } from '../systems/progression';
import { aguante, crecimiento } from '../systems/nivel';
import type { ElementType } from '../types';
import { COMBOS, CONTRA, FUGAZ, LEGENDARIAS, elementoDe, encadena, type Efecto, type Golpe, type Pulso } from '../data/combos';
import { NUM_ELEM, efectosReducidos } from '../systems/legendVfx';
import { elementoDeTipo } from '../systems/formas';
import { WEAPON_VFX_PROFILES, SON_ARMA, GOLPE_ARMA, type ActiveVfx, BOSS_ALCANCE, BOSS_CUERPO, empujarDeColisionadores } from './comun';
import { ESPECIALES, danoBaseEspecial, multDanoEspecial, multAlcanceEspecial, recargaEspecial, escalaFinalEspecial, multUltimoFilo, reparteDano, PASIVA_VADO } from '../data/especiales';
import type { JuramentoGame } from '../main';

/** Lo que hace Sela en combate: cadenas, remates, escudo, esquiva, armas legendarias y hechizos */


import { getStats, encarar, deactivateShield } from './combateSelaBase';

export function arteLegendario(this: JuramentoGame): void {
  if (this.staggerBlock > 0 || this.stoneTimer > 0) return;
  if (this.attackCooldown > 0 || this.arteCd > 0 || this.playerRecoilTimer > 0) return;
  const wid = this.progress.equippedWeapon, leg = LEGENDARIAS[wid], def = ESPECIALES[wid], coste = leg ? 2 : 1;
  if (this.shieldCooldownTimer > 0) {
    this.audio.uiSfx('cancel', 0.6);
    this.hud.toast(_t('juego.combateSela.especial_listo_en_s', { p0: Math.ceil(this.shieldCooldownTimer) }), 1.1);
    return;
  }
  if (this.progress.atb < coste) {
    this.hud.toast(_t('juego.combateSela.hacen_falta_tramos_de_atb', { p0: def.nombre, p1: coste }), 1.3);
    return;
  }
  const nivel = this.progress.level;
  const dm = multDanoEspecial(nivel), alc = multAlcanceEspecial(nivel), grande = escalaFinalEspecial(nivel);
  const recarga = recargaEspecial(nivel);
  const token: { hecha: boolean; monto?: number } | undefined = recarga > 0 ? { hecha: false, monto: recarga } : undefined;
  const acerto = () => {
    if (!token || token.hecha || recarga <= 0) return;
    token.hecha = true;
    this.progress.atb = Math.min(this.maxAtb, this.progress.atb + recarga);
  };
  this.progress.atb -= coste;
  // El especial gasta el anillo del escudo: lo baja si estaba alzado y lo deja en su enfriamiento de 10 s
  deactivateShield.call(this, true);
  this.shieldActiveTimer = 0;
  this.shieldCooldownTimer = this.shieldMaxCooldown;
  this.hud.updateShieldSkillHud(0, this.shieldMaxDuration, this.shieldCooldownTimer, this.shieldMaxCooldown, this.shieldPoise);
  alLanzarEspecial(this);
  this.arteCd = 1.2;
  this.dodgeTimer = 0;
  this.cadena = '';
  const el = elementoDe(wid), st = this.getStats(), prof = WEAPON_VFX_PROFILES[wid] ?? WEAPON_VFX_PROFILES['weapon.cracked_sword'], pos = this.playerGroup.position, presa = this.encarar(11), f = this.playerFacing.clone();
  const g: Golpe = { nombre: def.nombre, accion: 'arte', carga: 0, impactos: [], remate: 3 };
  this.attackCooldown = this.rig.cutTime('arte');
  this.guia.golpe('', g, 1.6);
  this.invulnTimer = Math.max(this.invulnTimer, 0.75);
  this.zoomGolpe = 0.8;
  this.impactVfx.configArma(0);
  if (leg) this.magia.runas(pos.x, pos.z, 3.4 * alc, el, 1.2);
  else if (def.tipo !== 'legendario') this.magia.avisoEspecial(def.tipo, pos.x, pos.z, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex);
  this.audio.playSwordSfx('bloom', { volume: 0.8, rate: 0.8 });
  const baseD = danoBaseEspecial(st.atk, st.mag);
  const zona = (x: number, z: number, r: number, mult: number, status?: ActiveVfx['appliesStatus'], remate?: number) =>
    this.spawnSlashVfx(x, z, r, Math.round((st.atk + st.mag * 0.6) * mult * dm), WEAPONS[wid].element, status, prof.outerHex, { coreHex: prof.coreHex, sparkHex: prof.sparkHex, particleCount: 4, breaksParry: true, carga: 0, remate, recargaAtb: token, sinAtb: true });
  const empujaSela = (dx: number, dz: number) => {
    const p0 = this.playerGroup.position, b = this.currentZone?.bounds;
    let tx = p0.x + dx, tz = p0.z + dz;
    if (b) { tx = Math.max(b.minX + 0.45, Math.min(b.maxX - 0.45, tx)); tz = Math.max(b.minZ + 0.45, Math.min(b.maxZ - 0.45, tz)); }
    if (!this.lineaLibre(p0.x, p0.z, tx, tz, true)) return;
    const [rx, rz] = empujarDeColisionadores(this.currentZone, tx, tz, 0.45);
    if (Math.hypot(rx - tx, rz - tz) > 0.25) return;
    p0.x = rx; p0.z = rz;
  };
  this.rig.play('arte', () => {
    const x0 = pos.x, z0 = pos.z;
    const hojasReducidas = efectosReducidos() && (def.tipo === 'corriente' || def.tipo === 'marea' || def.tipo === 'derrumbe');
    if (!hojasReducidas) this.shakeTimer = Math.max(this.shakeTimer, 0.24);
    if (wid === 'weapon.sun_edge') {
      this.magia.soltar(el, x0, 1.8, z0 + 0.1, 40, 0, 1.6, 2.6, 0.5);
      this.impactVfx.ring(x0, z0, 5 * alc, prof.outerHex);
      for (let i = 0; i < 6; i++) this.diferidos.push({ t: i * 0.11, f: () => {
        const big = i === 5 ? grande : 1, d = (1.5 + i * 1.35) * alc, x = x0 + f.x * d, z = z0 + f.y * d;
        this.magia.columna(x, z, (2.8 + i * 0.34) * (i === 5 ? big : 1), 0, i % 2 === 0);
        this.magia.soltar('fuego', x, 0.5, z, 14, 0, 2.4, 2, 0.6);
        this.audio.playSwordSfx('fire', { volume: 0.6, rate: 0.85 + i * 0.05 });
        this.shakeTimer = Math.max(this.shakeTimer, 0.14);
        zona(x, z, 1.7 * alc * big, 1.15, 'burn');
      } });
    } else if (wid === 'weapon.frost_fang') {
      this.magia.soltar(el, x0, 1.8, z0 + 0.1, 40, 0, 1.6, 2.6, 0.5);
      this.impactVfx.ring(x0, z0, 5 * alc, prof.outerHex);
      for (let i = 0; i < 6; i++) this.diferidos.push({ t: i * 0.07, f: () => {
        const big = i === 5 ? grande : 1, d = 1.2 + i * 1.05, ancho = (0.4 + i * 0.32) * alc, x = x0 + f.x * d, z = z0 + f.y * d;
        for (let k = -2; k <= 2; k++) this.magia.pico(x - f.y * k * ancho * 0.6 + (Math.random() - 0.5) * 0.3, z + f.x * k * ancho * 0.6, (1.1 + i * 0.28 + Math.random() * 0.7 - Math.abs(k) * 0.16) * (i === 5 ? big : 1), f.x + k * 0.1, 'escarcha', 0, 1.5 - i * 0.07);
        this.magia.soltar('escarcha', x, 0.6, z, 9, f.x, 1.2, 1.8, ancho);
        this.magia.marca(x, z, (1.6 + (0.4 + i * 0.32) * 2) * alc * big, 'escarcha');
        this.audio.playSwordSfx('frost', { volume: 0.5, rate: 0.9 + i * 0.06 });
        zona(x, z, (1.2 + 0.4 + i * 0.32) * alc * big, i === 5 ? 1.6 : 0.8, i === 3 ? 'frozen' : undefined);
      } });
    } else if (wid === 'weapon.night_verdict') {
      this.magia.soltar(el, x0, 1.8, z0 + 0.1, 40, 0, 1.6, 2.6, 0.5);
      this.impactVfx.ring(x0, z0, 5 * alc, prof.outerHex);
      // desaparece, cruza al rival y los cortes caen cuando ya esta al otro lado (sin atravesar muros ni colisionadores)
      const salto = presa ? Math.hypot(presa.x - x0, presa.z - z0) + (presa.arch.isBoss ? BOSS_CUERPO[presa.phase - 1] : 0.5) + 1.4 : 5.5, cx = presa?.x ?? x0 + f.x * 2.8, cz = presa?.z ?? z0 + f.y * 2.8;
      const pasos = Math.max(4, Math.ceil(salto / 0.45));
      let px = x0, pz = z0;
      for (let i = 1; i <= pasos; i++) {
        const tx = px + (f.x * salto) / pasos, tz = pz + (f.y * salto) / pasos;
        if (!this.lineaLibre(px, pz, tx, tz, true)) break;
        const [rx, rz] = empujarDeColisionadores(this.currentZone, tx, tz, 0.45);
        if (Math.hypot(rx - tx, rz - tz) > 0.28) {
          px = rx;
          pz = rz;
          break;
        }
        px = rx;
        pz = rz;
        if (i % Math.max(1, Math.floor(pasos / 4)) === 0) {
          pos.set(px, pos.y, pz);
          this.spawnDashAfterimage();
          this.magia.soltar('noche', pos.x, 1, pos.z, 10, 0, 0.6, 1.4, 0.5);
        }
      }
      pos.set(px, pos.y, pz);
      this.magia.runas(cx, cz, 5.4 * alc, 'noche', 1.5);
      const h = presa?.talla ?? 1.8;
      for (let i = 0; i < 6; i++) this.diferidos.push({ t: 0.3 + i * 0.085, f: () => {
        const big = i === 5 ? grande : 1, x = presa && !presa.dead ? presa.x : cx, z = presa && !presa.dead ? presa.z : cz, a = [0.5, -0.6, 1.2, -1.1, 0.12, 2.4][i];
        this.magia.corte(x, Math.min(2.4, h * 0.42) + (Math.random() - 0.5) * 0.5, z, (3.6 + h * 0.6) * alc * (i === 5 ? big : 1), a, 'noche');
        this.magia.soltar('noche', x, h * 0.4, z + 0.2, 9, Math.cos(a) * 2, Math.sin(a) * 2, 1.6, 0.4);
        this.audio.playSwordSfx('swish', { volume: 0.7, rate: 0.95 + i * 0.07 });
        zona(x, z, 1.8 * alc * big, i === 5 ? 2 : 0.7, i === 5 ? 'marked' : undefined);
      } });
    } else if (def.tipo === 'ultimoFilo') {
      const ratio = multUltimoFilo(this.progress.hp, this.progress.maxHp, def);
      const dmg = Math.round(baseD * ratio * dm);
      const r = (def.radio ?? 2.6) * alc * grande, cx = x0 + f.x * (def.centro ?? 2) * alc, cz = z0 + f.y * (def.centro ?? 2) * alc;
      const rojo = Math.min(1, Math.max(0, 1 - this.progress.hp / Math.max(1, this.progress.maxHp)) / 0.9);
      this.magia.golpeEspecial('ultimoFilo', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { radio: r * 1.15, rojo });
      this.magia.restoEspecial('ultimoFilo', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { radio: r * 1.15, espera: 0.6 });
      this.audio.playSwordSfx('swoosh', { volume: 0.95, rate: SON_ARMA[wid].rate });
      this.audio.playSwordSfx('blam', { volume: 0.85, rate: 0.92 });
      this.spawnSlashVfx(cx, cz, r, dmg, WEAPONS[wid].element, undefined, prof.outerHex, {
        coreHex: prof.coreHex, sparkHex: prof.sparkHex, particleCount: 0, breaksParry: true, carga: 0, noCombo: true, recargaAtb: token, sinAtb: true, sinVfx: true,
      });
      this.zoomGolpe = Math.max(this.zoomGolpe, 0.9);
    } else if (def.tipo === 'corriente') {
      const total = Math.round(baseD * def.mult * dm), partes = reparteDano(total, def.golpes ?? 5), pasos = def.golpes ?? 5;
      const paso = (def.avance ?? 5) / pasos;
      const rCorr = (def.radio ?? 2.8) * alc * grande;
      this.magia.golpeEspecial('corriente', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: 6.4, ancho: 3.4, radio: rCorr });
      this.magia.restoEspecial('corriente', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: 6.4, ancho: 3.4, radio: rCorr, espera: 0.72 });
      for (let i = 0; i < pasos; i++) this.diferidos.push({ t: i * 0.085, f: () => {
        const big = i === pasos - 1 ? grande : 1;
        const p0 = this.playerGroup.position, sx = p0.x + f.x * 0.35, sz = p0.z + f.y * 0.35, r = (def.radio ?? 2.8) * alc * big;
        this.spawnSlashVfx(sx, sz, r, partes[i], WEAPONS[wid].element, undefined, prof.outerHex, {
          coreHex: prof.coreHex, sparkHex: prof.sparkHex, particleCount: 0, breaksParry: true, carga: 0, noCombo: true, recargaAtb: token, sinAtb: true, sinVfx: true,
        });
        this.magia.tajoCorriente(sx, sz, f.x, f.y, prof.outerHex, i, pasos);
        this.audio.playSwordSfx('swoosh', { volume: 0.78, rate: SON_ARMA[wid].rate * (0.94 + i * 0.03) });
        empujaSela(f.x * paso, f.y * paso);
      } });
    } else if (def.tipo === 'facetas') {
      let objetivo: LiveEnemy | null = null, best = Infinity;
      const maxBusca = (def.buscaRival ?? 6) * alc;
      for (const e of this.enemies) {
        if (e.dead) continue;
        const d = Math.hypot(e.x - x0, e.z - z0);
        if (d <= maxBusca && d < best) { best = d; objetivo = e; }
      }
      let dirX = f.x, dirZ = f.y, trasOk = false;
      if (objetivo) {
        const dx = objetivo.x - x0, dz = objetivo.z - z0, dist = Math.max(0.01, Math.hypot(dx, dz)), ux = dx / dist, uz = dz / dist;
        dirX = ux; dirZ = uz;
        const cuerpo = objetivo.arch.isBoss ? BOSS_CUERPO[objetivo.phase - 1] : 0.5;
        const tx = objetivo.x + ux * (cuerpo + (def.trasRival ?? 0.75)), tz = objetivo.z + uz * (cuerpo + (def.trasRival ?? 0.75));
        const b = this.currentZone?.bounds;
        const dentro = !b || (tx >= b.minX + 0.45 && tx <= b.maxX - 0.45 && tz >= b.minZ + 0.45 && tz <= b.maxZ - 0.45);
        if (dentro && this.lineaLibre(tx, tz, tx, tz, true) && this.lineaLibre(x0, z0, tx, tz, true)) {
          const [rx, rz] = empujarDeColisionadores(this.currentZone, tx, tz, 0.45);
          if (Math.hypot(rx - tx, rz - tz) <= 0.22) {
            trasOk = true;
            // el salto se aplica en el siguiente cuadro, antes de la marcha, para que no lo pise el movimiento
            this.diferidos.push({ t: 0, f: () => {
              pos.set(rx, pos.y, rz);
              this.playerFacing.set(-ux, -uz);
              this.rig.face(-ux, -uz);
              this.rig.apunta(-ux, -uz);
              this.spawnDashAfterimage();
              this.vfxParticles.burst(rx, 1.0, rz, prof.outerHex, 16, { speed: 4.2, upward: 2.0, life: 0.36, elemento: 'cuarzo', colorPropio: true });
            } });
          }
        }
        // sin sitio detras: ataca desde donde esta, mirando al rival
        if (!trasOk) { this.playerFacing.set(ux, uz); this.rig.face(ux, uz); this.rig.apunta(ux, uz); }
      }
      const total = Math.round(baseD * def.mult * dm), partes = reparteDano(total, def.golpes ?? 8), pasos = def.golpes ?? 8;
      const ult = { x: objetivo?.x ?? x0, z: objetivo?.z ?? z0 };
      const radioFac = (def.radio ?? 1.5) * alc * grande;
      const centroX = objetivo ? objetivo.x : x0 + dirX * 2.38, centroZ = objetivo ? objetivo.z : z0 + dirZ * 2.38;
      this.magia.golpeEspecial('facetas', centroX, centroZ, dirX, dirZ, prof.outerHex, prof.coreHex, prof.sparkHex, { tamano: radioFac * 2.1, radio: radioFac, espera: 0.10, dur: 0.52 });
      this.magia.restoEspecial('facetas', centroX, centroZ, dirX, dirZ, prof.outerHex, prof.coreHex, prof.sparkHex, { tamano: radioFac * 2.1, radio: radioFac, espera: 0.62, dur: 0.55 });
      for (let i = 0; i < pasos; i++) this.diferidos.push({ t: 0.12 + i * 0.06, f: () => {
        const big = i === pasos - 1 ? grande : 1, r = (def.radio ?? 1.5) * alc * big;
        let x: number, z: number;
        if (objetivo && trasOk && !objetivo.dead) { x = objetivo.x; z = objetivo.z; ult.x = x; ult.z = z; }
        else if (objetivo && trasOk) { x = ult.x; z = ult.z; }
        else { x = x0 + dirX * (1.6 + i * 0.2); z = z0 + dirZ * (1.6 + i * 0.2); }
        this.spawnSlashVfx(x, z, r, partes[i], WEAPONS[wid].element, undefined, prof.outerHex, {
          coreHex: prof.coreHex, sparkHex: prof.sparkHex, particleCount: 0, breaksParry: true, carga: 0, noCombo: true, recargaAtb: token, sinAtb: true, sinVfx: true,
        });
        this.audio.playSwordSfx('swish', { volume: 0.7, rate: SON_ARMA[wid].rate + i * 0.02 });
        if (i === pasos - 1) this.audio.playSwordSfx('crystal', { volume: 0.82, rate: 1.06 });
      } });
    } else if (def.tipo === 'marea') {
      const total = Math.round(baseD * def.mult * dm), vel = def.velocidad ?? 10, life = ((def.alcance ?? 8) * alc * grande) / vel, r = (def.radio ?? 2.6) * alc * grande;
      this.magia.golpeEspecial('marea', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: (def.alcance ?? 8) * alc * grande, ancho: r * 2, radio: r, dur: life });
      this.magia.restoEspecial('marea', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: (def.alcance ?? 8) * alc * grande, ancho: r * 2, radio: r, espera: life });
      this.spawnProjectileVfx(x0, z0, f.x * vel, f.y * vel, life, r, total, WEAPONS[wid].element, def.estado?.id, prof.outerHex, false, true, false, 'ola', {
        statusDuration: def.estado?.duracion, noCombo: true, recargaAtb: token, sinAtb: true, elementoParticulas: 'cuarzo', colorPropio: true, sinVfx: true,
      });
      this.audio.playSwordSfx('swoosh', { volume: 0.88, rate: SON_ARMA[wid].rate });
      this.audio.playSwordSfx('swish', { volume: 0.6, rate: SON_ARMA[wid].rate * 1.04 });
    } else if (def.tipo === 'derrumbe') {
      const total = Math.round(baseD * def.mult * dm), len = (def.alcance ?? 7) * alc * grande, half = (def.anchura ?? 1.1) * alc * grande;
      this.magia.golpeEspecial('derrumbe', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: len, ancho: half * 2 });
      this.magia.restoEspecial('derrumbe', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: len, ancho: half * 2, espera: 0.55 });
      this.audio.playSwordSfx('swoosh', { volume: 0.92, rate: SON_ARMA[wid].rate });
      this.audio.playSwordSfx('blam', { volume: 0.96, rate: 0.8 });
      for (const e of this.enemies) {
        if (e.dead) continue;
        const ex = e.x - x0, ez = e.z - z0, along = ex * f.x + ez * f.y;
        const cuerpo = e.arch.isBoss ? BOSS_CUERPO[e.phase - 1] : 0.55;
        if (along < -cuerpo || along > len + cuerpo) continue;
        const perp = Math.abs(ex * (-f.y) + ez * f.x);
        if (perp > half + cuerpo) continue;
        if (!this.lineaLibre(x0, z0, e.x, e.z)) continue;
        const inv = Boolean(e.invulnerable);
        this.damageEnemy(e, total, WEAPONS[wid].element, undefined, false, {
          breaksParry: true, carga: 0, poiseMult: def.posturaMult ?? 3, noCombo: true, sinImpacto: true, sinAtb: true,
        });
        if (!inv) acerto();
      }
    } else if (def.tipo === 'aguja') {
      const total = Math.round(baseD * def.mult * dm), len = (def.alcance ?? 9) * alc * grande, vel = def.velocidad ?? 18, life = len / vel, r = (def.anchura ?? 0.9) * alc * grande;
      this.magia.golpeEspecial('aguja', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: len, ancho: r * 2, radio: r, dur: 0.55 });
      this.magia.restoEspecial('aguja', x0, z0, f.x, f.y, prof.outerHex, prof.coreHex, prof.sparkHex, { largo: len, ancho: r * 2, radio: r, espera: 0.55, dur: 1.45 });
      this.spawnProjectileVfx(x0, z0, f.x * vel, f.y * vel, life, r, total, WEAPONS[wid].element, undefined, prof.outerHex, false, true, false, 'esquirla', {
        noCombo: true, recargaAtb: token, sinAtb: true, elementoParticulas: 'oro', colorPropio: true, sinVfx: true,
      });
      this.audio.playSwordSfx('swish', { volume: 0.85, rate: SON_ARMA[wid].rate });
      this.audio.playSwordSfx('crystal', { volume: 0.8, rate: 1.08 });
    }
  });
}

export function estallaEstado(this: JuramentoGame, enemy: LiveEnemy, remate?: number): number {
  const leg = LEGENDARIAS[this.progress.equippedWeapon];
  if (!remate || !leg) return 1;
  const prendido = hasStatus(enemy.statuses, leg.estado) || (leg.estado === 'chill' && hasStatus(enemy.statuses, 'frozen'));
  if (!prendido) return 1;
  enemy.statuses = enemy.statuses.filter((s) => s.type !== leg.estado && (leg.estado !== 'chill' || s.type !== 'frozen'));
  enemy.cargaArma = 0;
  const alto = enemy.rig ? enemy.talla : 1.8;
  this.spawnWorldFloatingText(enemy.x, Math.min(4.2, alto + 0.7), enemy.z, leg.remate, 'guard-break');
  this.magia.remate(leg.elemento, enemy.x, enemy.z + 0.15, this.rig.side, remate);
  this.magia.soltar(leg.elemento, enemy.x, alto * 0.45, enemy.z + 0.25, 44, 0, 1.6, 3.4, alto * 0.3);
  this.audio.suena('remate_legendario', { volume: 0.9, rate: 0.8, jitter: 0.06, minGapMs: 40 }, () => this.audio.sfx('crit', { rate: 0.8, volume: 0.9 }));
  this.zoomGolpe = 1;
  if (leg.elemento === 'noche') {
    const cura = this.curarSela(Math.round(this.progress.maxHp * 0.05 * remate));
    this.spawnWorldFloatingText(this.playerGroup.position.x, 2.2, this.playerGroup.position.z, `+${cura}`, 'cura');
  }
  return 1.35 + remate * 0.2;
}

export function cargaEstado(this: JuramentoGame, enemy: LiveEnemy, carga: number, remate?: number): void {
  const leg = LEGENDARIAS[this.progress.equippedWeapon];
  if (!leg || enemy.dead || hasStatus(enemy.statuses, leg.estado) || hasStatus(enemy.statuses, 'frozen')) return;
  enemy.cargaArma = (enemy.cargaArma ?? 0) + carga * (remate ? 1.5 : 1);
  if (enemy.cargaArma < 100) return;
  enemy.cargaArma = 0;
  applyStatus(enemy.statuses, leg.estado, leg.dura);
  enemy.statusParticles?.syncStatuses(enemy.statuses);
  enemy.statusParticles?.triggerTickBurst(leg.estado, 10);
  const alto = enemy.rig ? enemy.talla : 1.8;
  this.magia.estado(leg.elemento, enemy.x, enemy.z, alto);
  this.spawnWorldFloatingText(enemy.x, Math.min(4, alto + 0.5), enemy.z, leg.aviso, 'weak');
  this.audio.playSwordSfx(WEAPON_VFX_PROFILES[this.progress.equippedWeapon].sfxKind, { volume: 0.9, rate: 0.8 });
}
