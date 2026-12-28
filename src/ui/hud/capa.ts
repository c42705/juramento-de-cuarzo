import { EQUIPMENT, ITEMS, WEAPONS } from '../../data/items';
import type { PersistentProgress } from '../../types';
import { colorRareza } from '../objetos';
import { conEstados } from '../menuIconos';

/** Piezas de la capa de menus aprobada: numeros romanos, cargas, estados y comparacion de equipo */

export const ROM = ['I', 'II', 'III'];
export const cargas = (n: number) => `<span class="cargas" aria-label="${n} de carga">${'<i></i>'.repeat(n)}</span>`;
// descripciones breves del prototipo (las indica el encargo)
export const HACE: Record<string, string> = { ember: 'Bola de fuego que quema al enemigo.', frost_ring: 'Onda de hielo alrededor de Sela.', mend: 'Sela se cura.', storm_lash: 'Rayo que salta entre enemigos.', night_veil: 'Durante 8 segundos, Sela se mueve y recarga más rápido.', inferno_wave: 'Llamarada en abanico delante de Sela.', ice_wall: 'Muro de hielo que frena y congela.', shock_burst: 'Rayo largo que atraviesa a todos en línea.', crystal_judgment: 'Lluvia de cristal sobre el enemigo.', abyssal_eclipse: 'Un sol negro que golpea a todos.', guard_break: 'Golpe que rompe la guardia.', whirl: 'Giro que alcanza a todos los que rodean a Sela.' };
export const DICE: Record<string, string> = { buy: 'Si traes polvo de cuarzo, te lo compro sin preguntar.', sell: 'A ver qué traes. Pago poco, pero pago hoy.', craft: 'Tú pones la veta. Yo, el martillo.' };

/** estados con su icono dentro del texto y recuadro con el color de la rareza */
export function adorna(caja: HTMLElement, id?: string): void {
  caja.querySelectorAll('.insp-passive,.insp-lore').forEach((e) => { e.innerHTML = conEstados(e.innerHTML); });
  const x = id ? (ITEMS[id] ?? WEAPONS[id as keyof typeof WEAPONS] ?? EQUIPMENT[id as keyof typeof EQUIPMENT]) : undefined;
  const b = caja.querySelector<HTMLElement>('.insp-icon-box');
  if (x && b) b.style.cssText += colorRareza(x.rarity);
}

/** En Equipo y tienda, los cambios se leen: nombre, valor y diferencia con lo puesto */
export function comparaEquipo(id: string, caja: HTMLElement, p: PersistentProgress): void {
  const f = caja.querySelector('.insp-stats-row');
  const T = { ...WEAPONS, ...EQUIPMENT } as unknown as Record<string, Record<string, number> & { id: string }>;
  const x = T[id];
  const y = T[id.startsWith('weapon') ? p.equippedWeapon : id.startsWith('armor') ? p.equippedArmor : p.equippedAccessory];
  if (!f || !x) return;
  const filas = [['hpBonus', 'Vida'], ['atk', 'Ataque'], ['def', 'Defensa'], ['mag', 'Magia'], ['spd', 'Velocidad']]
    .map(([k, n]) => [n, x[k] ?? 0, (x[k] ?? 0) - (y?.[k] ?? 0)] as [string, number, number])
    .filter(([, v, d]) => v || d);
  f.outerHTML = `<div class="cuenta compara">${filas.map(([n, v, d]) => `<div>${n}<b>${v ? '+' + v : '0'}${d ? `<small class="${d > 0 ? 'sube' : 'baja'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}</small>` : ''}</b></div>`).join('')}</div>`;
}
