import { t as _t } from '../i18n/index';
// Iconos de los menus: variante talla en plata (la aprobada), elementos y estados del combate
import { statusIcon, type StatusIconType } from './glyphs';
import { imagenEstado } from './iconosEstado';
import { rutaAsset } from '../systems/rutas';

export const TITULOS: Record<string, string> = { map: 'mapa', journal: 'bitacora', inventory: 'objetos', attributes: 'atributos', equipment: 'equipo', skills: 'habilidades', craft: 'forja', system: 'sistema' };
export const ELE: Record<string, string[]> = { get fire() { return [_t('menu.fuego'), 'fuego']; }, get frost() { return [_t('menu.escarcha'), 'escarcha']; }, get lightning() { return [_t('menu.tormenta'), 'tormenta']; }, get night() { return [_t('menu.sombra'), 'sombra']; }, get crystal() { return [_t('menu.cuarzo'), 'cuarzo']; }, get physical() { return [_t('menu.fisico'), 'fisico']; } };
export const titulo = (n: string) => `<img class="tit" src="${rutaAsset(`assets/ui/menus/talla/${n}.png`)}" alt="">`;
export const elemento = (k: string) => `<img class="ele" src="${rutaAsset(`assets/ui/menus/talla/${ELE[k][1]}.png`)}" alt="">`;
// lo que hace cada estado, sacado de systems/progression.ts, juego/dano.ts, enemigos.ts y simulacion.ts
export const ESTADO: Record<string, string[]> = {
  get burn() { return [_t('menu.quemadura'), _t('menu.quita_vida_cada_segundo_durante')]; },
  get chill() { return [_t('menu.frio'), _t('menu.frena_durante_3_segundos_si')]; },
  get frozen() { return [_t('menu.congelado'), _t('menu.no_se_mueve_en_1')]; },
  get stagger() { return [_t('menu.tambaleo'), _t('menu.sela_queda_0_5_s')]; },
  get marked() { return [_t('menu.marcado'), _t('menu.sela_recibe_un_20_mas')]; },
  get haste() { return [_t('menu.celeridad'), _t('menu.sela_se_mueve_un_tercio')]; },
  get brine() { return [_t('menu.salitre'), _t('menu.pierde_un_1_de_la')]; },
  get petrify() { return [_t('menu.petrificacion'), _t('menu.petrificacion_texto')]; },
  get silence() { return [_t('menu.silencio'), _t('menu.no_puede_lanzar_hechizos_durante')]; },
  get bleed() { return [_t('menu.sangrado'), _t('menu.pierde_un_0_5_de')]; },
};
const dibujo = (k: string, glifo: string) => { const src = imagenEstado(k); return src ? `<img class="est-icono" src="${src}" alt="">` : statusIcon(k as StatusIconType, glifo); };
export const estado = (k: string, nombre = true) => `<span class="est s-${k}">${dibujo(k, '1.15em')}${nombre ? ESTADO[k][0] : ''}</span>`;
const PAL: Record<string, string> = { Quemadura: 'burn', Congelado: 'frozen', 'Frío': 'chill', Tambaleo: 'stagger', Marcado: 'marked', Celeridad: 'haste', Prisa: 'haste', Salitre: 'brine', 'Petrificación': 'petrify', Silencio: 'silence', Sangrado: 'bleed',
  Burn: 'burn', Frozen: 'frozen', Cold: 'chill', Stagger: 'stagger', Marked: 'marked', Haste: 'haste', Brine: 'brine', Petrification: 'petrify', Silence: 'silence', Bleeding: 'bleed' };
/** pone el icono delante de cada estado nombrado en un texto */
export const conEstados = (html: string) => html.replace(/(<[^>]*>)|(Quemadura|Congelado|Frío|Tambaleo|Marcado|Celeridad|Prisa|Salitre|Petrificación|Silencio|Sangrado|\b(?:Burn|Frozen|Cold|Stagger|Marked|Haste|Brine|Petrification|Silence|Bleeding)\b)/g, (_, t, p) => t ?? `<span class="est s-${PAL[p]}">${dibujo(PAL[p], '1.1em')}${p}</span>`);
