import '../i18n/contenido';
import finales from '../../contenido/finales.json';
import zonas from '../../contenido/zonas.json';
import type { ZoneId } from '../types';
import { ARCHIVOS } from './indice';
import type { CofreDatos, DialogoDatos, Finales, MisionDatos, PersonajeDatos, RivalDatos, SalidaDatos, VozDatos, ZonaDatos } from './tipos';

/** Todo lo escrito en contenido/, ya junto. Si dos archivos repiten un id, lo avisa npm run contenido */
export const VOCES: Record<string, VozDatos> = {};
export const PERSONAJES: Record<string, PersonajeDatos> = {};
export const DIALOGOS: Record<string, DialogoDatos> = {};
export const MISIONES: Record<string, MisionDatos> = {};
export const RIVALES: Record<string, RivalDatos> = {};
export const COFRES: Record<string, CofreDatos> = {};
export const SALIDAS: Record<string, SalidaDatos> = {};
for (const [, a] of ARCHIVOS) {
  Object.assign(VOCES, a.voces);
  Object.assign(PERSONAJES, a.personajes);
  Object.assign(DIALOGOS, a.dialogos);
  Object.assign(MISIONES, a.misiones);
  Object.assign(RIVALES, a.rivales);
  Object.assign(COFRES, a.cofres);
  Object.assign(SALIDAS, a.salidas);
}
for (const [, a] of ARCHIVOS) {
  for (const [id, L] of Object.entries(a.amplia?.personajes ?? {})) {
    const p = PERSONAJES[id];
    if (p) PERSONAJES[id] = { ...p, dialogo: [...L, ...(typeof p.dialogo === 'string' ? [{ pon: p.dialogo }] : p.dialogo)] };
  }
  for (const [id, L] of Object.entries(a.amplia?.dialogos ?? {})) {
    const d = DIALOGOS[id];
    if (d) DIALOGOS[id] = { ...d, opciones: [...d.opciones.slice(0, -1), ...L, ...d.opciones.slice(-1)] };
  }
}
export const FINALES = finales as unknown as Finales;
export const ZONAS_DATOS = zonas as Record<ZoneId, ZonaDatos>;
