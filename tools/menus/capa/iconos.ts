// Iconos de la propuesta: titulos de seccion y elementos en cuatro variantes, y los estados del combate
import { statusIcon, type StatusIconType } from '../../../src/ui/glyphs';
import { imagenEstado } from '../../../src/ui/iconosEstado';
export const ESTILOS = ['linea', 'talla', 'bronce', 'color'] as const, NOMBRE = { linea: 'Línea fina', talla: 'Talla en plata', bronce: 'Talla en bronce', color: 'En color' };
export type Estilo = (typeof ESTILOS)[number];
const rombo = (x: number, y: number, r = 5.5) => `<path d="M${x} ${y - r}L${x + r * 0.62} ${y}L${x} ${y + r}L${x - r * 0.62} ${y}Z" class="cz"/>`;
const diente = Array.from({ length: 8 }, (_, i) => { const a = (i * Math.PI) / 4, p = (r: number, d: number) => `${(24 + r * Math.cos(a + d)).toFixed(1)} ${(24 + r * Math.sin(a + d)).toFixed(1)}`; return `${i ? 'L' : 'M'}${p(14, -0.24)}L${p(19, -0.16)}L${p(19, 0.16)}L${p(14, 0.24)}`; }).join('') + 'Z';
// mismo lenguaje que el ojo de hoy: trazo de bronce y un cristal
const LINEA: Record<string, string> = {
  mapa: `<path d="M6 12 18 7.5 30 12 42 7.5V36L30 40.5 18 36 6 40.5ZM18 7.5V36M30 12V40.5"/>${rombo(24, 23)}`,
  bitacora: `<path d="M24 13.5C19 9.5 11 9.5 5 11.5V37.5C11 35.5 19 35.5 24 39.5 29 35.5 37 35.5 43 37.5V11.5C37 9.5 29 9.5 24 13.5ZM24 13.5V39.5"/><path class="cz" d="M31 10.8V23L34 20 37 23V10.4C35 10.2 33 10.4 31 10.8Z"/>`,
  objetos: `<path d="M9 19H39L42 38C42 40 40.5 41 38.5 41H9.5C7.5 41 6 40 6 38ZM9 19C10.5 28 17 30.5 24 30.5S37.5 28 39 19M16 19C16 7.5 32 7.5 32 19"/>${rombo(24, 30.5, 6)}`,
  atributos: `<path d="M24 5C14.5 8 12.5 17 12.5 26 9 30 7 35 6 42H42C41 35 39 30 35.5 26 35.5 17 33.5 8 24 5ZM24 13.5C19 16.5 18 22 19.5 27.5 21.5 31 26.5 31 28.5 27.5 30 22 29 16.5 24 13.5Z"/>${rombo(24, 37)}`,
  equipo: `<path d="M10.5 21C10.5 11 17 5.5 24 5.5S37.5 11 37.5 21V35.5L28.5 42.5V31L33.5 24.5H14.5L19.5 31V42.5L10.5 35.5Z"/>${rombo(24, 14.5, 6)}`,
  habilidades: `<path d="M24 4.5C25.5 17.5 30.5 22.5 43.5 24 30.5 25.5 25.5 30.5 24 43.5 22.5 30.5 17.5 25.5 4.5 24 17.5 22.5 22.5 17.5 24 4.5ZM11 11 15.5 15.5M37 11 32.5 15.5M11 37 15.5 32.5M37 37 32.5 32.5"/>${rombo(24, 24)}`,
  forja: `<path d="M15 18.5H42C41.5 24.5 35 26.5 30 26.5V32L35 40H15L20 32V26.5C15 26.5 7 25 5.5 18.5Z"/>${rombo(27, 9.5)}<path d="M18 13.5 15 10M36 13.5 39 10"/>`,
  sistema: `<path d="${diente}"/>${rombo(24, 24, 7)}` };
const ELE_L: Record<string, string> = { fire: '<path d="M24 6C25.5 14 35 18 35 28A11 11 0 0 1 13 28C13 23 15.5 20.5 18 18 18.5 21.5 19.5 23 22 24 23 17 21.5 12 24 6Z"/>', frost: '<path d="M24 6V42M8.5 15 39.5 33M39.5 15 8.5 33M18.5 9 24 14 29.5 9M18.5 39 24 34 29.5 39"/>', lightning: '<path d="M28 5 12.5 27H22.5L20 43 36 20.5H25Z"/>', night: '<path d="M31 8A17 17 0 1 0 40.5 31 15.5 15.5 0 0 1 31 8Z"/>', crystal: '<path d="M24 5 35 17 24 43 13 17ZM13 17H35"/>', physical: '<path d="M40 8 38 17 20 35 13 28 31 10ZM10.5 25.5 22.5 37.5M16.5 31.5 8 40"/>' };
export const ELE: Record<string, [string, string]> = { fire: ['Fuego', 'fuego'], frost: ['Escarcha', 'escarcha'], lightning: ['Tormenta', 'tormenta'], night: ['Sombra', 'sombra'], crystal: ['Cuarzo', 'cuarzo'], physical: ['Físico', 'fisico'] };

export const titulo = (n: string, e: Estilo) => (e === 'linea' ? `<svg class="tit linea" viewBox="0 0 48 48" aria-hidden="true">${LINEA[n]}</svg>` : `<img class="tit" src="/prueba/menus3/ic/${e}/${n}.png" alt="">`);
export const elemento = (k: string, e: Estilo) => (e === 'linea' ? `<svg class="ele linea e-${k}" viewBox="0 0 48 48" aria-hidden="true">${ELE_L[k]}</svg>` : `<img class="ele" src="/prueba/menus3/ic/${e}/${ELE[k][1]}.png" alt="">`);
// lo que hace cada estado, sacado de systems/progression.ts, juego/dano.ts, enemigos.ts y simulacion.ts
export const ESTADO: Record<string, [string, string]> = { burn: ['Quemadura', 'Quita vida cada segundo durante 4 segundos.'], chill: ['Frío', 'Frena durante 3 segundos. Si se repite, congela.'], frozen: ['Congelado', 'No se mueve en 1,5 segundos y recibe un 25 % más de daño.'], stagger: ['Tambaleo', 'Sela queda 0,5 s sin moverse ni atacar y 3 s inmune después.'], marked: ['Marcado', 'Sela recibe un 20 % más de daño durante 5 segundos.'], haste: ['Celeridad', 'Sela se mueve un tercio más rápido durante 8 segundos.'], brine: ['Salitre', 'Pierde un 1 % de la vida máxima por segundo durante 8 s; las curas valen la mitad.'], petrify: ['Petrificación', 'Tres cargas: frena ×0,85 y ×0,7; la tercera deja de piedra 1,2 s. Dura 8 s por carga.'], silence: ['Silencio', 'No puede lanzar hechizos durante 5 s; el arma sí.'], bleed: ['Sangrado', 'Pierde un 0,5 % de la vida máxima por metro corrido y un 2 % por esquiva durante 8 s; quieta, nada.'] };
const dibujo = (k: string, glifo: string) => { const src = imagenEstado(k); return src ? `<img class="est-icono" src="${src}" alt="">` : statusIcon(k as StatusIconType, glifo); };
export const estado = (k: string, nombre = true) => `<span class="est s-${k}">${dibujo(k, '1.15em')}${nombre ? ESTADO[k][0] : ''}</span>`;
const PAL: Record<string, string> = { Quemadura: 'burn', Congelado: 'frozen', 'Frío': 'chill', Tambaleo: 'stagger', Marcado: 'marked', Celeridad: 'haste', Prisa: 'haste', Salitre: 'brine', 'Petrificación': 'petrify', Silencio: 'silence', Sangrado: 'bleed' };
/** pone el icono delante de cada estado nombrado en un texto */
export const conEstados = (html: string) => html.replace(/(<[^>]*>)|(Quemadura|Congelado|Frío|Tambaleo|Marcado|Celeridad|Prisa|Salitre|Petrificación|Silencio|Sangrado)/g, (_, t, p) => t ?? `<span class="est s-${PAL[p]}">${dibujo(PAL[p], '1.1em')}${p}</span>`);
