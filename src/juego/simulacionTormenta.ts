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
const _cBase = new THREE.Color();
const _cNight = new THREE.Color();
const _cDusk = new THREE.Color();
const _cCur = new THREE.Color();
const _cSkyNight = new THREE.Color(0x6f8fd0);
const _cSkyDusk = new THREE.Color(0xa86448);
const _cSunNight = new THREE.Color(0x9dbcf5);
const _cSunDusk = new THREE.Color(0xff8e4c);
const _cFogNight = new THREE.Color(0x141e33);
const _cFogDusk = new THREE.Color(0x281b1a);

export function updateQuartzStorm(this: JuramentoGame, dt: number): void {
  const g = this;
  const zm = ZONE_META[g.progress.zone];

  // 1. Advance internal 24h clock: 1 full day = 5 real minutes (300s) at 1x -> 24/300 = 0.08 h/s
  g.progress.worldTimeHours = (g.progress.worldTimeHours + dt * 0.08 * g.timeScale) % 24;
  g.progress.horasMundo += dt * 0.08 * g.timeScale;
  const h = g.progress.worldTimeHours;

  // 2. Smooth Day/Night lighting, fog & lantern cycle (exterior zones follow clock; cavern/sanctuary stay moody)
  if (g.currentZone) {
    // Compute smooth daylight factor in [0..1] (0 = deep night, 1 = midday)
    let dayFactor = 1.0;
    let duskFactor = 0.0;
    if (h >= 5.0 && h < 7.5) {
      dayFactor = (h - 5.0) / 2.5; // Dawn
      duskFactor = Math.sin(dayFactor * Math.PI);
    } else if (h >= 7.5 && h < 17.5) {
      dayFactor = 1.0; // Day
    } else if (h >= 17.5 && h < 20.0) {
      dayFactor = 1.0 - (h - 17.5) / 2.5; // Dusk
      duskFactor = Math.sin(dayFactor * Math.PI);
    } else {
      dayFactor = 0.0; // Night
    }

    if (!zm.isNight) {
      _cBase.setHex(g.currentZone.ambientSky);
      _cCur.copy(_cSkyNight).lerp(_cBase, dayFactor).lerp(_cSkyDusk, duskFactor * 0.55);
      g.hemiLight.color.copy(_cCur);
      g.hemiLight.intensity = THREE.MathUtils.lerp(1.25, g.currentZone.ambientIntensity, dayFactor); // luna clara: de noche se tiene que ver a Sela

      _cBase.setHex(g.currentZone.sunColor);
      _cCur.copy(_cSunNight).lerp(_cBase, dayFactor).lerp(_cSunDusk, duskFactor * 0.65);
      g.dirLight.color.copy(_cCur);
      g.dirLight.intensity = THREE.MathUtils.lerp(1.45, g.currentZone.sunIntensity, dayFactor);

      _cBase.setHex(g.currentZone.fogColor);
      _cCur.copy(_cFogNight).lerp(_cBase, dayFactor).lerp(_cFogDusk, duskFactor * 0.45);
      g.fog.color.copy(_cCur);
      (g.scene.background as THREE.Color).copy(_cCur);

      // Lanterns & torches burn brighter at dusk and night
      g.lanternNightMult = THREE.MathUtils.lerp(1.48, 0.72, dayFactor);
    } else {
      g.lanternNightMult = 1.15;
    }
  }

  // 3. Weather progression (despejado -> ceniza -> lluvia -> tormenta in storm zones; despejado -> lluvia -> ceniza in settlements)
  g.stormClock += dt * g.timeScale;
  let nextWeather: WeatherType = 'despejado';
  if (zm.hasQuartzStorm) {
    const cycle = g.stormClock % 64;
    if (cycle >= 46) nextWeather = 'tormenta';
    else if (cycle >= 30) nextWeather = 'lluvia';
    else if (cycle >= 16) nextWeather = 'ceniza';
    else nextWeather = 'despejado';
  } else {
    const cycle = g.stormClock % 60;
    if (cycle >= 40) nextWeather = 'ceniza';
    else if (cycle >= 22) nextWeather = 'lluvia';
    else nextWeather = 'despejado';
  }

  // bajo techo no llueve ni hay tormenta
  if (g.currentZone?.mazmorra) nextWeather = 'despejado';

  const prevWeather = g.weather;
  const wasStorm = g.stormActive;
  g.weather = nextWeather;
  g.stormActive = nextWeather === 'tormenta';
  const isRain = nextWeather === 'lluvia';

  if (isRain !== (prevWeather === 'lluvia')) {
    g.audio.suena('lluvia', { bucle: isRain }, () => g.audio.setRainAmbience(isRain));
    if (isRain) {
      g.hud.toast(_t('simulacion.lluvia_las_quemaduras_se_extinguen'), 2.5);
    }
  }

  if (g.stormActive && !wasStorm) {
    g.audio.suena('tormenta');
    g.hud.toast(_t('simulacion.tormenta_de_cuarzo_visibilidad_reducida'), 2.4);
    if (!g.practica && !g.rush && g.enemies.filter((e) => !e.dead).length < 4) {
      const ang = Math.random() * Math.PI * 2;
      const ex = Math.max(-19, Math.min(19, g.playerGroup.position.x + Math.cos(ang) * 8.5));
      const ez = Math.max(-19, Math.min(19, g.playerGroup.position.z + Math.sin(ang) * 8.5));
      g.spawnEnemy(`storm_${Date.now()}`, 'errante', ...g.sueloLibre(ex, ez));
    }
  }
  if (!g.stormActive && wasStorm) g.audio.suena('tormenta', { bucle: false });

  // Animate airborne particles for clear dust / drifting ash / quartz storm
  const pos = g.stormPoints.geometry.getAttribute('position') as THREE.BufferAttribute;
  const pArr = pos.array as Float32Array;
  const geom = g.stormPoints.geometry as THREE.BufferGeometry;
  const vidaAttr = geom.getAttribute('aVida') as THREE.BufferAttribute, vidaArr = vidaAttr.array as Float32Array;
  const datosAttr = geom.getAttribute('aDatos') as THREE.BufferAttribute, datosArr = datosAttr.array as Float32Array;
  const giroAttr = geom.getAttribute('aGiro') as THREE.BufferAttribute, giroArr = giroAttr.array as Float32Array;
  const velAttr = geom.getAttribute('aVel') as THREE.BufferAttribute, velArr = velAttr.array as Float32Array;
  const dxWind = (g.weather === 'tormenta' ? 6.8 : g.weather === 'ceniza' ? 2.2 : 0.9) * dt;
  const dyFall = (g.weather === 'ceniza' ? 0.65 : 0.4) * dt;
  for (let i = 0, len = pos.count * 3; i < len; i += 3) {
    let x = pArr[i] + dxWind;
    let y = pArr[i + 1] - dyFall;
    if (x > 22) x = -22;
    if (y < 0.2) y = 6.2;
    pArr[i] = x;
    pArr[i + 1] = y;
    vidaArr[i / 3] = (vidaArr[i / 3] + dt * 0.35) % 1;
  }
  pos.needsUpdate = true;
  vidaAttr.needsUpdate = true;

  const pMat = g.stormPoints.material as THREE.PointsMaterial;
  // cuarzo en la tormenta, ceniza que cae, gotas con lluvia y polen en calma
  const viejaFora = g.weather === 'tormenta' ? 'esquirla' : g.weather === 'ceniza' ? 'ceniza' : g.weather === 'lluvia' ? 'gota' : 'mota';
  const resClima = resuelveForma(viejaFora);
  if (g.formaClima.value !== resClima.codigo || g.climaPintado !== g.weather) {
    g.formaClima.value = resClima.codigo;
    g.climaPintado = g.weather;
    const vvx = (g.weather === 'tormenta' ? 6.8 : g.weather === 'ceniza' ? 2.2 : 0.9);
    const vvy = -(g.weather === 'ceniza' ? 0.65 : 0.4);
    pMat.size = 0.2 * resClima.cfg.tamano;
    for (let i = 0; i < giroArr.length; i++) giroArr[i] = resClima.cfg.giro;
    for (let i = 0; i < datosArr.length; i += 4) { datosArr[i + 2] = resClima.cfg.tamano; datosArr[i + 3] = resClima.cfg.brillo; }
    for (let i = 0; i < velArr.length; i += 3) { velArr[i] = vvx; velArr[i + 1] = vvy; velArr[i + 2] = 0; }
    giroAttr.needsUpdate = true; datosAttr.needsUpdate = true; velAttr.needsUpdate = true;
    const brillo = resClima.cfg.brillo;
    if (g.weather === 'tormenta') {
      pMat.color.setHex(resClima.cfg.color ?? 0x9ceeff);
      pMat.opacity = Math.min(1, 0.86 * brillo);
    } else if (g.weather === 'ceniza') {
      pMat.color.setHex(0xd8cfc4);
      pMat.opacity = Math.min(1, 0.44 * brillo);
    } else if (g.weather === 'lluvia') {
      pMat.color.setHex(0x9ec8e8);
      pMat.opacity = Math.min(1, 0.14 * brillo);
    } else {
      pMat.color.setHex(0x9ceeff);
      pMat.opacity = Math.min(1, 0.16 * brillo);
    }
  }

  // Animate falling rain streaks when Rain (Lluvia) is active
  const rMat = g.rainLines.material as THREE.LineBasicMaterial;
  const targetRainOpacity = isRain ? 0.52 : 0.0;
  rMat.opacity += (targetRainOpacity - rMat.opacity) * Math.min(1, dt * 3.0);
  g.rainLines.visible = rMat.opacity > 0.01;
  if (g.rainLines.visible) {
    const rPos = g.rainLines.geometry.getAttribute('position') as THREE.BufferAttribute;
    const rArr = rPos.array as Float32Array;
    const rainVx = -2.4 * dt;
    const rainVy = -13.8 * dt;
    for (let i = 0, len = rPos.count * 3; i < len; i += 6) {
      let rx = rArr[i] + rainVx;
      let ry = rArr[i + 1] + rainVy;
      const rz = rArr[i + 2];
      if (rx < -21) rx += 42;
      if (ry < 0.15) {
        ry = 8.4 + Math.random() * 1.4;
        rx = (Math.random() - 0.5) * 42;
      }
      rArr[i] = rx;
      rArr[i + 1] = ry;
      rArr[i + 3] = rx - 0.14;
      rArr[i + 4] = ry - 0.56;
      rArr[i + 5] = rz;
    }
    rPos.needsUpdate = true;
  }

  const baseFogDens = g.currentZone?.fogDensity ?? 0.015;
  const targetFog =
    g.weather === 'tormenta'
      ? baseFogDens + 0.012 // la pelea se tiene que ver
      : g.weather === 'lluvia'
      ? baseFogDens + 0.009
      : g.weather === 'ceniza'
      ? baseFogDens + 0.006
      : baseFogDens;
  g.fog.density += (targetFog - g.fog.density) * Math.min(1, dt * 2.5);
  const targetTint =
    g.weather === 'tormenta' ? 1.0 : g.weather === 'lluvia' ? 0.36 : g.weather === 'ceniza' ? 0.22 : 0.0;
  g.postfx.dofPass.uniforms.uStormTint.value +=
    (targetTint - g.postfx.dofPass.uniforms.uStormTint.value) * Math.min(1, dt * 2.5);
}
