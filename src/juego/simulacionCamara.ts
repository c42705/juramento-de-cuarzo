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
import { camaraEscenaPuerta } from './puertaAltoSello';
export function actualizaCamara(g: JuramentoGame, rawDt: number, camDist: number): { px: number; pz: number; liveBoss: any } {
  // Strict 45-degree diorama camera scaled by user's cameraDistance setting!
  const px = g.playerGroup.position.x;
  const pz = g.playerGroup.position.z;
  let sx = 0;
  let sz = 0;
  if (g.shakeTimer > 0) {
    g.shakeTimer -= rawDt;
    if (!efectosReducidos()) {
      sx = (Math.random() - 0.5) * 0.36;
      sz = (Math.random() - 0.5) * 0.36;
    }
  }
  const liveBoss = g.getActiveBoss() ?? g.getActiveSubjefe() ?? g.enemies.find((e) => e.agonia !== undefined && e.agonia < 4.9) ?? null;

  // Dynamic boss battle camera: smoothly frame both Sela and the active Custodian/boss
  // (zooming in when close for intense action, zooming out when far) while preserving fixed 45° angle!
  let targetFocusX = px;
  let targetFocusZ = pz;
  let targetCamDist = camDist;
  let targetAlza = 0;
  if (liveBoss) {
    const bossSep = Math.hypot(liveBoss.x - px, liveBoss.z - pz);
    const phaseScale = 1 + (liveBoss.talla - BOSS_TALLA[0]) * 0.42;
    // de lejos la camara es de Sela; el encuadre de los dos entra poco a poco al acercarse al jefe
    // si el jefe queda por debajo de Sela aguanta algo mas: hacia abajo se ve menos suelo
    const debajo = Math.max(0, Math.min(1, (liveBoss.z - pz) / 7));
    const lejos = Math.max(0, Math.min(1, (bossSep - 6.5 - debajo * 3) / 6)), junto = 1 - lejos * lejos * (3 - 2 * lejos);
    targetFocusX = px + (liveBoss.x - px) * 0.42 * junto;
    targetFocusZ = pz + (liveBoss.z - pz) * (0.42 + debajo * 0.16) * junto;
    const closeDist = camDist * 0.84;
    const farDist = camDist * 1.44;
    // Scale smoothly from close-up (<=3.0m) to wide framing (>=15.5m) with phase headroom
    const tSep = Math.max(0, Math.min(1, (bossSep - 3.0) / 12.5));
    const aspectBoost = g.camera.aspect < 1.1 ? 1.16 : 1.0;
    targetCamDist = Math.min(
      farDist * aspectBoost,
      (closeDist + (farDist - closeDist) * tSep) * aspectBoost
    ) + (phaseScale - 1.0) * (liveBoss.arch.kind === 'maren' ? 3.3 : 2.9); // las alas piden mas aire
    targetFocusZ -= (phaseScale - 1.0) * 1.15 * junto;
    targetAlza = (Math.max(0, liveBoss.talla - BOSS_TALLA[0]) * 0.5 + liveBoss.aire * 0.3) * junto; // sube la mirada con el gigante
  }

  // Puerta del emblema: de cerca la camara se aleja por la diagonal de 45 grados y sube la mirada
  // para encuadrar la puerta entera y el roseton, con Sela en el tercio de abajo. 1,2 s suave.
  const enVega = g.currentZone?.id === 'vega_cuarzo';
  if (!enVega) {
    g.camFachadaT = 0;
  } else {
    const distPuerta = Math.hypot(px, pz + 19.6);
    const quiere = distPuerta < 12 && !liveBoss;
    if (efectosReducidos()) g.camFachadaT = quiere ? 1 : 0;
    else {
      const paso = rawDt / 1.2;
      g.camFachadaT = Math.max(0, Math.min(1, g.camFachadaT + (quiere ? paso : -paso)));
    }
  }
  const fc = g.camFachadaT;
  const f = fc * fc * (3 - 2 * fc);
  g.camFachada = f;
  if (f > 0) {
    const D = Math.max(0, pz + 20.6);
    const distCerca = Math.max(camDist, 16.5 + 0.34 * Math.max(0, D - 3.6));
    const alzaCerca = distCerca * 0.536;
    targetCamDist += (distCerca - targetCamDist) * f;
    targetAlza += (alzaCerca - targetAlza) * f;
  }

  const escenaP = camaraEscenaPuerta();
  if (escenaP.activo && escenaP.t > 0) {
    const ke = escenaP.t * escenaP.t * (3 - 2 * escenaP.t);
    targetFocusX += (escenaP.focusX - targetFocusX) * ke;
    targetFocusZ += (escenaP.focusZ - targetFocusZ) * ke;
    targetCamDist += (escenaP.dist - targetCamDist) * ke;
    targetAlza += (escenaP.alza - targetAlza) * ke;
  }

  const camLerp = Math.min(1, rawDt * (liveBoss ? 5.2 : 7.5));
  g.camFocusX += (targetFocusX - g.camFocusX) * camLerp;
  g.camFocusZ += (targetFocusZ - g.camFocusZ) * camLerp;
  g.smoothCamDist += (targetCamDist - g.smoothCamDist) * Math.min(1, rawDt * 4.5);

  g.camAlza += (targetAlza - g.camAlza) * Math.min(1, rawDt * 3);
  if (liveBoss) {
    // pase lo que pase con el jefe, Sela no sale de la zona segura de la pantalla (abajo hay menos suelo a la vista que arriba)
    const c = g.smoothCamDist, mx = c * 0.5 * Math.min(1, g.camera.aspect / 1.78), abajo = Math.max(0.6, c * 0.29 - g.camAlza), arriba = c * 0.42;
    g.camFocusX = Math.max(px - mx, Math.min(px + mx, g.camFocusX));
    g.camFocusZ = Math.max(pz - abajo, Math.min(pz + arriba, g.camFocusZ));
  }
  const desiredCamX = g.camFocusX + sx;
  const cerca3 = g.smoothCamDist * (1 - 0.13 * Math.sin(Math.min(1, g.zoomGolpe) * 1.5708));
  const desiredCamY = 0.85 + g.camAlza + cerca3;
  const desiredCamZ = g.camFocusZ + cerca3 + sz;
  g.camera.position.set(desiredCamX, desiredCamY, desiredCamZ);
  g.camera.lookAt(g.camFocusX, 0.85 + g.camAlza, g.camFocusZ);
  for (const o of g.currentZone?.group.children ?? []) if (o.userData.tapa) o.visible = !(g.camFocusZ < o.position.z && desiredCamZ > o.position.z - 1.5);

  return { px, pz, liveBoss };
}
