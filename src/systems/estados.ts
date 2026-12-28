import { t as _t } from '../i18n/index';
import type { StatusType } from '../types';

/** Datos de los estados nuevos: nombre, explicacion y objeto que los quita. */
export const ESTADO_DB: Record<string, { nombre: string; explicacion: string; objeto?: string; color: string }> = {
  brine: { get nombre() { return _t('estados.salitre'); }, get explicacion() { return _t('estados.pierde_un_1_de_la'); }, objeto: 'balsamo_sal', color: '#cfe3d8' },
  petrify: { get nombre() { return _t('estados.petrificacion'); }, get explicacion() { return _t('estados.petrificacion_texto'); }, objeto: 'resina_templada', color: '#d99a2b' },
  silence: { get nombre() { return _t('estados.silencio'); }, get explicacion() { return _t('estados.no_puede_lanzar_hechizos_durante'); }, objeto: 'diapason_cuarzo', color: '#8d7bb5' },
  bleed: { get nombre() { return _t('estados.sangrado'); }, get explicacion() { return _t('estados.pierde_un_0_5_de'); }, objeto: 'venda_ceniza', color: '#a8323e' },
};

/** Objeto que quita cada estado nuevo y da 20 s de proteccion contra el. */
export const OBJETO_ESTADO: Record<string, { estado: StatusType; nombre: string }> = {
  balsamo_sal: { estado: 'brine', get nombre() { return _t('estados.salitre'); } },
  resina_templada: { estado: 'petrify', get nombre() { return _t('estados.petrificacion'); } },
  diapason_cuarzo: { estado: 'silence', get nombre() { return _t('estados.silencio'); } },
  venda_ceniza: { estado: 'bleed', get nombre() { return _t('estados.sangrado'); } },
};

/** Estados nuevos que causan los rivales y trampas al golpear a Sela. En comunes, 25-35 % por golpe. */
export const ESTADO_NUEVO_ENEMIGO: Record<string, { estado: StatusType; prob: number }> = {
  garza: { estado: 'brine', prob: 0.30 },
  garza_vieja: { estado: 'brine', prob: 0.30 },
  garza_blanca: { estado: 'brine', prob: 1.0 },
  lenador: { estado: 'petrify', prob: 0.25 },
  talador: { estado: 'petrify', prob: 0.30 },
  acolito_inquisidor: { estado: 'silence', prob: 0.30 },
  confesor_pendulo: { estado: 'silence', prob: 1.0 },
  minero: { estado: 'bleed', prob: 0.25 },
  capataz: { estado: 'bleed', prob: 0.35 },
};
