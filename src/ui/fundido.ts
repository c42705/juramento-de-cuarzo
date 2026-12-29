import { efectosReducidos } from '../systems/hojasEspeciales';
import { aseguraEstiloBorrador, borradorActivo } from './borrador';

export type FaseFundido = 'reposo' | 'salir' | 'carga' | 'entrar';

const DURACION_MS = 250;

let capa: HTMLDivElement | null = null;
let fase: FaseFundido = 'reposo';
let temporizador = 0;
let rafId = 0;

function obtenCapa(): HTMLDivElement | null {
  if (typeof document === 'undefined') return null;
  aseguraEstiloBorrador();
  if (capa && capa.isConnected) return capa;
  const existente = document.getElementById('borrador-fundido') as HTMLDivElement | null;
  if (existente) {
    capa = existente;
    return capa;
  }
  const el = document.createElement('div');
  el.id = 'borrador-fundido';
  el.setAttribute('aria-hidden', 'true');
  el.dataset.fase = 'reposo';
  document.body.appendChild(el);
  capa = el;
  return el;
}

function ponFase(el: HTMLDivElement, nueva: FaseFundido): void {
  fase = nueva;
  el.dataset.fase = nueva;
}

function limpiaPendientes(): void {
  if (temporizador) {
    window.clearTimeout(temporizador);
    temporizador = 0;
  }
  if (rafId) {
    window.cancelAnimationFrame(rafId);
    rafId = 0;
  }
}

export function fundidoEnCurso(): boolean {
  return fase !== 'reposo';
}

export function estadoFundido(): FaseFundido {
  return fase;
}

/**
 * Ejecuta el cambio de zona envuelto en un fundido corto: 0,25 s salir -> ejecuta la carga
 * tapada por el negro (sin añadir espera artificial) -> 0,25 s entrar.
 * Si el borrador está apagado o hay efectos reducidos, ejecuta al instante.
 * `sigue` se mira al terminar de oscurecer: si Sela murió mientras tanto, no se viaja.
 */
export function transicionZona(ejecuta: () => void, sigue: () => boolean = () => true): void {
  if (!borradorActivo('fundido') || efectosReducidos()) {
    ejecuta();
    return;
  }
  const el = obtenCapa();
  if (!el) {
    ejecuta();
    return;
  }
  if (fase === 'salir' || fase === 'carga') return;

  limpiaPendientes();
  ponFase(el, 'salir');
  el.style.transition = `opacity ${DURACION_MS}ms ease-out`;
  void el.offsetWidth;
  el.classList.add('activo');

  temporizador = window.setTimeout(() => {
    temporizador = 0;
    ponFase(el, 'carga');
    try {
      if (sigue()) ejecuta();
    } finally {
      // Un solo frame para que la nueva zona ya esté dibujada detrás del velo negro antes de abrir
      rafId = window.requestAnimationFrame(() => {
        rafId = 0;
        iniciaEntrada(el);
      });
    }
  }, DURACION_MS);
}

/**
 * Para llamadas síncronas a loadZone: destapa suavemente (0,25 s) sin retrasar el cambio de zona.
 * Dentro de transicionZona no interfiere; si había un viaje esperando el negro, esta carga lo anula.
 */
export function destapaFundido(): void {
  if (!borradorActivo('fundido') || efectosReducidos()) return;
  if (fase === 'carga') return;
  const el = obtenCapa();
  if (!el) return;

  limpiaPendientes();
  el.style.transition = 'none';
  el.classList.add('activo');
  ponFase(el, 'carga');
  void el.offsetWidth;

  rafId = window.requestAnimationFrame(() => {
    rafId = 0;
    iniciaEntrada(el);
  });
}

function iniciaEntrada(el: HTMLDivElement): void {
  ponFase(el, 'entrar');
  el.style.transition = `opacity ${DURACION_MS}ms ease-in`;
  void el.offsetWidth;
  el.classList.remove('activo');
  temporizador = window.setTimeout(() => {
    temporizador = 0;
    ponFase(el, 'reposo');
  }, DURACION_MS);
}
