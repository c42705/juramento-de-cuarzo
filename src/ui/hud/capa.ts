import { t as _t } from '../../i18n/index';
import { EQUIPMENT, ITEMS, WEAPONS } from '../../data/items';
import type { PersistentProgress } from '../../types';
import { colorRareza } from '../objetos';
import { conEstados } from '../menuIconos';

/** Piezas de la capa de menus aprobada: numeros romanos, cargas, estados y comparacion de equipo */

export const ROM = ['I', 'II', 'III'];
export const cargas = (n: number) => _t('menu.span_class_cargas_aria_label', { p0: n, p1: '<i></i>'.repeat(n) });
// descripciones breves del prototipo (las indica el encargo)
export const HACE: Record<string, string> = { get ember() { return _t('menu.bola_de_fuego_que_quema'); }, get frost_ring() { return _t('menu.onda_de_hielo_alrededor_de'); }, get mend() { return _t('menu.sela_se_cura'); }, get storm_lash() { return _t('menu.rayo_que_salta_entre_enemigos'); }, get night_veil() { return _t('menu.durante_8_segundos_sela_se'); }, get inferno_wave() { return _t('menu.llamarada_en_abanico_delante_de'); }, get ice_wall() { return _t('menu.muro_de_hielo_que_frena'); }, get shock_burst() { return _t('menu.rayo_largo_que_atraviesa_a'); }, get crystal_judgment() { return _t('menu.lluvia_de_cristal_sobre_el'); }, get abyssal_eclipse() { return _t('menu.un_sol_negro_que_golpea'); }, get guard_break() { return _t('menu.golpe_que_rompe_la_guardia'); }, get whirl() { return _t('menu.giro_que_alcanza_a_todos'); } };
export const DICE: Record<string, string> = { get buy() { return _t('menu.si_traes_polvo_de_cuarzo'); }, get sell() { return _t('menu.a_ver_que_traes_pago'); }, get craft() { return _t('menu.tu_pones_la_veta_yo'); } };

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
  const filas = [['hpBonus', _t('menu.vida')], ['atk', _t('menu.ataque')], ['def', _t('menu.defensa')], ['mag', _t('menu.magia')], ['spd', _t('menu.velocidad')]]
    .map(([k, n]) => [n, x[k] ?? 0, (x[k] ?? 0) - (y?.[k] ?? 0)] as [string, number, number])
    .filter(([, v, d]) => v || d);
  f.outerHTML = `<div class="cuenta compara">${filas.map(([n, v, d]) => `<div>${n}<b>${v ? '+' + v : '0'}${d ? `<small class="${d > 0 ? 'sube' : 'baja'}">${d > 0 ? '▲' : '▼'} ${Math.abs(d)}</small>` : ''}</b></div>`).join('')}</div>`;
}
