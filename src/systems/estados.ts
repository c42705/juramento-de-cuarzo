import type { StatusType } from '../types';

/** Datos de los estados nuevos: nombre, explicacion y objeto que los quita. */
export const ESTADO_DB: Record<string, { nombre: string; explicacion: string; objeto?: string; color: string }> = {
  brine: { nombre: 'Salitre', explicacion: 'Pierde un 1 % de la vida máxima por segundo durante 8 s; las curas valen la mitad.', objeto: 'balsamo_sal', color: '#cfe3d8' },
  petrify: { nombre: 'Petrificación', explicacion: 'Tres cargas: frena ×0,85 y ×0,7; la tercera deja de piedra 1,2 s. Dura 8 s por carga.', objeto: 'resina_templada', color: '#d99a2b' },
  silence: { nombre: 'Silencio', explicacion: 'No puede lanzar hechizos durante 5 s; el arma sí.', objeto: 'diapason_cuarzo', color: '#8d7bb5' },
  bleed: { nombre: 'Sangrado', explicacion: 'Pierde un 0,5 % de la vida máxima por metro corrido y un 2 % por esquiva durante 8 s; quieta, nada.', objeto: 'venda_ceniza', color: '#a8323e' },
};

/** Objeto que quita cada estado nuevo y da 20 s de proteccion contra el. */
export const OBJETO_ESTADO: Record<string, { estado: StatusType; nombre: string }> = {
  balsamo_sal: { estado: 'brine', nombre: 'Salitre' },
  resina_templada: { estado: 'petrify', nombre: 'Petrificación' },
  diapason_cuarzo: { estado: 'silence', nombre: 'Silencio' },
  venda_ceniza: { estado: 'bleed', nombre: 'Sangrado' },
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
