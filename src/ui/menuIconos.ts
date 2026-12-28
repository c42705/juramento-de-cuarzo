// Iconos de los menus: variante talla en plata (la aprobada), elementos y estados del combate
import { statusIcon, type StatusIconType } from './glyphs';
import { imagenEstado } from './iconosEstado';
import { rutaAsset } from '../systems/rutas';

export const TITULOS: Record<string, string> = { map: 'mapa', journal: 'bitacora', inventory: 'objetos', attributes: 'atributos', equipment: 'equipo', skills: 'habilidades', craft: 'forja', system: 'sistema' };
export const ELE: Record<string, [string, string]> = { fire: ['Fuego', 'fuego'], frost: ['Escarcha', 'escarcha'], lightning: ['Tormenta', 'tormenta'], night: ['Sombra', 'sombra'], crystal: ['Cuarzo', 'cuarzo'], physical: ['Físico', 'fisico'] };
export const titulo = (n: string) => `<img class="tit" src="${rutaAsset(`assets/ui/menus/talla/${n}.png`)}" alt="">`;
export const elemento = (k: string) => `<img class="ele" src="${rutaAsset(`assets/ui/menus/talla/${ELE[k][1]}.png`)}" alt="">`;
// lo que hace cada estado, sacado de systems/progression.ts, juego/dano.ts, enemigos.ts y simulacion.ts
export const ESTADO: Record<string, [string, string]> = { burn: ['Quemadura', 'Quita vida cada segundo durante 4 segundos.'], chill: ['Frío', 'Frena durante 3 segundos. Si se repite, congela.'], frozen: ['Congelado', 'No se mueve en 1,5 segundos y recibe un 25 % más de daño.'], stagger: ['Tambaleo', 'Sela queda 0,5 s sin moverse ni atacar y 3 s inmune después.'], marked: ['Marcado', 'Sela recibe un 20 % más de daño durante 5 segundos.'], haste: ['Celeridad', 'Sela se mueve un tercio más rápido durante 8 segundos.'], brine: ['Salitre', 'Pierde un 1 % de la vida máxima por segundo durante 8 s; las curas valen la mitad.'], petrify: ['Petrificación', 'Tres cargas: frena ×0,85 y ×0,7; la tercera deja de piedra 1,2 s. Dura 8 s por carga.'], silence: ['Silencio', 'No puede lanzar hechizos durante 5 s; el arma sí.'], bleed: ['Sangrado', 'Pierde un 0,5 % de la vida máxima por metro corrido y un 2 % por esquiva durante 8 s; quieta, nada.'] };
const dibujo = (k: string, glifo: string) => { const src = imagenEstado(k); return src ? `<img class="est-icono" src="${src}" alt="">` : statusIcon(k as StatusIconType, glifo); };
export const estado = (k: string, nombre = true) => `<span class="est s-${k}">${dibujo(k, '1.15em')}${nombre ? ESTADO[k][0] : ''}</span>`;
const PAL: Record<string, string> = { Quemadura: 'burn', Congelado: 'frozen', 'Frío': 'chill', Tambaleo: 'stagger', Marcado: 'marked', Celeridad: 'haste', Prisa: 'haste', Salitre: 'brine', 'Petrificación': 'petrify', Silencio: 'silence', Sangrado: 'bleed' };
/** pone el icono delante de cada estado nombrado en un texto */
export const conEstados = (html: string) => html.replace(/(<[^>]*>)|(Quemadura|Congelado|Frío|Tambaleo|Marcado|Celeridad|Prisa|Salitre|Petrificación|Silencio|Sangrado)/g, (_, t, p) => t ?? `<span class="est s-${PAL[p]}">${dibujo(PAL[p], '1.1em')}${p}</span>`);
