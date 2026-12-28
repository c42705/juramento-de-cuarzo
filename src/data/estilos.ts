import { t as _t } from '../i18n/index';
/** Estilos del mundo que el jugador elige en Ajustes. El id es la carpeta de assets/world/pieles/ ('hoy' = texturas pintadas originales) */
export const ESTILOS = [
  { id: 'hoy', get nombre() { return _t('estilos_mundo.pintado'); }, get nota() { return _t('estilos_mundo.texturas_detalladas_y_arboles_con'); } },
  { id: 'a', get nombre() { return _t('estilos_mundo.pixel_fino'); }, get nota() { return _t('estilos_mundo.el_mismo_mundo_pintado_reducido'); } },
  { id: 'b', get nombre() { return _t('estilos_mundo.16_bits'); }, get nota() { return _t('estilos_mundo.piedra_madera_y_tejas_dibujadas'); } },
  { id: 'c', get nombre() { return _t('estilos_mundo.retro'); }, get nota() { return _t('estilos_mundo.pixel_grande_y_colores_planos'); } },
] as const;
export type EstiloMundo = (typeof ESTILOS)[number]['id'];
export const ESTILO_INICIAL: EstiloMundo = 'b';
export const estiloValido = (v: unknown): EstiloMundo => ESTILOS.find((e) => e.id === v)?.id ?? ESTILO_INICIAL;
