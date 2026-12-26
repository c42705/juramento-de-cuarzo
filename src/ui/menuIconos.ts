// Iconos de los menus: variante talla en plata (la aprobada), elementos y estados del combate
import { statusIcon, type StatusIconType } from './glyphs';

export const TITULOS: Record<string, string> = { map: 'mapa', journal: 'bitacora', inventory: 'objetos', attributes: 'atributos', equipment: 'equipo', skills: 'habilidades', craft: 'forja', system: 'sistema' };
export const ELE: Record<string, [string, string]> = { fire: ['Fuego', 'fuego'], frost: ['Escarcha', 'escarcha'], lightning: ['Tormenta', 'tormenta'], night: ['Sombra', 'sombra'], crystal: ['Cuarzo', 'cuarzo'], physical: ['Físico', 'fisico'] };
export const titulo = (n: string) => `<img class="tit" src="assets/ui/menus/talla/${n}.png" alt="">`;
export const elemento = (k: string) => `<img class="ele" src="assets/ui/menus/talla/${ELE[k][1]}.png" alt="">`;
// lo que hace cada estado, sacado de systems/progression.ts, juego/dano.ts, enemigos.ts y simulacion.ts
export const ESTADO: Record<string, [string, string]> = { burn: ['Quemadura', 'Quita vida cada segundo durante 4 segundos.'], chill: ['Frío', 'Frena durante 3 segundos. Si se repite, congela.'], frozen: ['Congelado', 'No se mueve en 1,5 segundos y recibe un 25 % más de daño.'], stagger: ['Tambaleo', 'Queda indefenso 2,5 segundos y recibe un 25 % más de daño.'], marked: ['Marcado', 'Recibe un 25 % más de daño durante 6 segundos y suelta más monedas.'], haste: ['Celeridad', 'Sela se mueve un tercio más rápido durante 8 segundos.'] };
export const estado = (k: string, nombre = true) => `<span class="est s-${k}">${statusIcon(k as StatusIconType, '1.15em')}${nombre ? ESTADO[k][0] : ''}</span>`;
const PAL: Record<string, string> = { Quemadura: 'burn', Congelado: 'frozen', 'Frío': 'chill', Tambaleo: 'stagger', Marcado: 'marked', Celeridad: 'haste', Prisa: 'haste' };
/** pone el icono delante de cada estado nombrado en un texto */
export const conEstados = (html: string) => html.replace(/(<[^>]*>)|(Quemadura|Congelado|Frío|Tambaleo|Marcado|Celeridad|Prisa)/g, (_, t, p) => t ?? `<span class="est s-${PAL[p]}">${statusIcon(PAL[p] as StatusIconType, '1.1em')}${p}</span>`);
