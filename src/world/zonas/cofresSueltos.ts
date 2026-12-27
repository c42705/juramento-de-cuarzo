import type { ZoneId } from '../../types';
import { armaCofre } from './plano';
import type { Obra } from './comun';

/**
 * Cofres escondidos fuera de los planos: premian salirse del camino. Se recuerdan en progress.mazmorras como 'zona:suelto_N', asi
 * que el orden de cada lista no debe cambiar. Los sitios los elige tools/pruebas/cofres_sitios.mjs y los comprueba cofres.mjs.
 */
export interface CofreSuelto { x: number; z: number; item: string; cantidad: number; monedas: number }

type Fila = [x: number, z: number, item: string, cantidad: number, monedas: number];
export const COFRES_SUELTOS: Partial<Record<ZoneId, Fila[]>> = {
  vado_ceniza: [[-17, -18.5, 'potion_minor', 2, 20], [18, -17.5, 'antidote', 2, 25]],
  prados_ceniza: [[-13.5, -18.5, 'potion_minor', 2, 30], [18.5, -14, 'quartz_dust', 3, 25], [12.5, 19, 'crystal_splinter', 1, 40]],
  sendero_molino: [[17.5, 18.5, 'potion_minor', 2, 35], [18.5, -12, 'cracked_bolt', 1, 30], [-14.5, 18, 'quartz_dust', 4, 45]],
  vega_cuarzo: [[-18.5, -15, 'potion_major', 1, 50], [16.5, -18.5, 'cracked_bolt', 1, 60], [-15.5, 18.5, 'crystal_splinter', 2, 40]],
  sima_cuarzo: [[-18, -17, 'potion_major', 2, 70], [18.5, -13.5, 'elemental_catalyst', 1, 60], [-13.5, 18.5, 'crystal_splinter', 2, 80]],
  alto_sello: [[-18.5, -14.5, 'potion_major', 2, 90], [15.5, -18.5, 'elemental_catalyst', 1, 110]],
  cripta_ceniza: [[-15, -7, 'quartz_dust', 4, 35], [-11, 1, 'potion_minor', 2, 30]],
  capilla_escarcha: [[-5, 11, 'cracked_bolt', 1, 45], [9, -7, 'potion_major', 1, 40]],
  claustro_juicio: [[19, -5, 'potion_major', 2, 90], [13, -13, 'elemental_catalyst', 1, 90]],
  minas_cuarzo: [[-9, -17, 'elemental_catalyst', 1, 55], [15, -15, 'quartz_dust', 5, 60]],
  marisma_sal: [[-17, -5, 'antidote', 2, 45], [-13, 11, 'cracked_bolt', 1, 50]],
  cumbres_heladas: [[-5, -17, 'potion_major', 1, 60], [5, -17, 'crystal_splinter', 2, 65]],
  bosque_petrificado: [[15, 11, 'potion_major', 1, 55], [-5, 11, 'cracked_bolt', 1, 60]],
};

export function cofresSueltos(o: Obra): void {
  (COFRES_SUELTOS[o.zoneId] ?? []).forEach(([x, z, item, cantidad, monedas], i) => {
    const clave = `${o.zoneId}:suelto_${i}`, abierto = o.progress.mazmorras.includes(clave), { g, tapa } = armaCofre(o.deco, x, z);
    g.rotation.y = ((i * 0.9) % 1.2) - 0.5;
    o.group.add(g);
    if (abierto) tapa.rotation.x = -1.9;
    o.colliders.push({ x, z, r: 0.75 });
    o.interactables.push({ id: `suelto_${i}`, x, z, radius: 2, label: abierto ? 'Cofre vacío' : 'Abrir el cofre', cofre: abierto ? undefined : { item, cantidad, monedas, clave, tapa } });
  });
}
