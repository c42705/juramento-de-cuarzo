import { ZONE_META } from '../../data/narrative';
import type { ZoneId } from '../../types';

/** Logotipos dibujados y números de daño en PNG. Los dibujos se preparan con tools/logos.py. */

const BASE = 'assets/ui/logos/';
export type TipoFlotante = 'normal' | 'crit' | 'weak' | 'player-hit' | 'parry' | 'guard-break' | 'block' | 'cura' | 'moneda';

/** Desde aquí el golpe sale rojo y gigante, y desde aquí además arde. En partida nueva + se multiplican (tope 99.999). */
export const DANO_GIGANTE = 5000;
export const DANO_ARDE = 8000;

/** Palabras pequeñas que acompañan al número, y su ancho en pantalla */
const PALABRAS: Record<string, { img: string; ancho: number }> = {
  '¡DÉBIL!': { img: 'weak', ancho: 84 },
  RES: { img: 'resist', ancho: 84 },
  INVULNERABLE: { img: 'immune', ancho: 130 },
  ESCUDO: { img: 'block', ancho: 96 },
  BLOQUEO: { img: 'block', ancho: 88 },
};

/**
 * Anuncios grandes: salen siempre en el mismo sitio, bajo la barra del custodio. tono distingue lo que logra Sela
 * de lo que le hacen: el parry propio estalla en claro y el del enemigo entra de golpe, en rojo y temblando.
 */
const ANUNCIOS: Record<string, { img: string; tono?: 'propio' | 'enemigo'; respaldo?: string }> = {
  '¡GUARDIA ROTA!': { img: 'break', tono: 'propio' },
  '¡CRÍTICO!': { img: 'critical', tono: 'propio' },
  '¡PARRY PERFECTO!': { img: 'perfect_parry', tono: 'propio', respaldo: 'parry' },
  '¡PARRY ENEMIGO!': { img: 'countered', tono: 'enemigo' },
  '¡DERRETIDO!': { img: 'melt', tono: 'propio' },
  '¡ESCUDO QUEBRADO!': { img: 'shield_break', tono: 'enemigo' },
  '¡ATAQUE IMPARABLE!': { img: 'unstoppable', tono: 'enemigo' },
  '¡SUBE DE NIVEL!': { img: 'level_up', tono: 'propio' },
};
/** Cada cifra sale este tiempo despues de la anterior: cinco cifras, 180 ms */
const PASO_CIFRA_MS = 45;
const REPITE_MS = 650;
const ultima = new Map<string, number>();

/** Tira de color, fondo animado y alto de un número según qué lo causa */
function aspecto(n: number, tipo: TipoFlotante): { tira: string; fondo: string; alto: number } {
  const alto = 24 + 7 * Math.log10(Math.max(1, n));
  if (tipo === 'cura') return { tira: 'cura', fondo: 'ceniza_verde', alto };
  if (tipo === 'player-hit' || tipo === 'block') return { tira: 'rojo', fondo: '', alto };
  if (n >= DANO_ARDE) return { tira: 'rojo', fondo: 'fuego_rojo', alto: 96 };
  if (n >= DANO_GIGANTE) return { tira: 'rojo', fondo: '', alto: 80 };
  return tipo === 'crit' ? { tira: 'critico', fondo: 'fuego', alto: alto + 9 } : { tira: 'natural', fondo: '', alto };
}

const GLIFOS = '0123456789!+-';

/** Cifras de un número, una por una; suben de abajo arriba, de izquierda a derecha, con un retraso por cifra (ver .cifra en combate.css) */
function cifras(n: number, tipo: TipoFlotante): HTMLElement {
  const caja = document.createElement('span'), { tira, fondo, alto } = aspecto(n, tipo);
  caja.className = `cifras ${tira}`;
  caja.style.setProperty('--alto', `${Math.round(alto)}px`);
  if (fondo) {
    const f = document.createElement('b');
    f.className = `cifras-fondo ${fondo}`;
    f.style.backgroundImage = `url(${BASE}${fondo}.png)`;
    caja.append(f);
  }
  const signo = tipo === 'cura' ? '+' : tipo === 'player-hit' || tipo === 'block' ? '-' : '';
  [...`${signo}${n}${tipo === 'crit' ? '!' : ''}`].forEach((c, i) => {
    const s = document.createElement('i');
    s.className = c === '!' ? 'cifra fina' : 'cifra';
    s.style.backgroundImage = `url(${BASE}num_${tira}.png)`;
    s.style.backgroundPositionX = `${(GLIFOS.indexOf(c) / (GLIFOS.length - 1)) * 100}%`;
    s.style.animationDelay = `${i * PASO_CIFRA_MS}ms`;
    caja.append(s);
  });
  return caja;
}

function palabra(texto: string): HTMLElement | null {
  const p = PALABRAS[texto];
  if (!p) return null;
  const ahora = performance.now(), vacio = document.createElement('span');
  // el mismo logotipo no se apila en una rafaga de golpes
  if (ahora - (ultima.get(texto) ?? -1e9) < REPITE_MS) return vacio;
  ultima.set(texto, ahora);
  const im = new Image();
  im.src = `${BASE}${p.img}.png`;
  im.alt = texto;
  im.className = 'logo-palabra';
  im.style.setProperty('--ancho', `${p.ancho}px`);
  im.onerror = () => im.replaceWith(texto);
  return im;
}

/** Rellena un aviso flotante. Devuelve false si el texto no tiene dibujo y debe escribirse tal cual. */
export function dibujaFlotante(el: HTMLElement, texto: string, tipo: TipoFlotante): boolean {
  const m = /^(?:(BLOQUEO) )?[-+]?(\d+)(?: (.+))?$/.exec(texto);
  if (!m) {
    const p = palabra(texto);
    if (!p) return false;
    el.classList.add('con-logo');
    el.append(p);
    return true;
  }
  el.classList.add('numero');
  const p = palabra(m[1] ?? m[3] ?? '');
  if (p) el.append(p);
  // critico enorme: ademas del numero, el logotipo; no pisa un anuncio que ya este en pantalla
  if (tipo === 'crit' && Number(m[2]) >= DANO_GIGANTE && !document.querySelector('#anuncio > *')) muestraAnuncio('¡CRÍTICO!');
  el.append(cifras(Number(m[2]), tipo));
  return true;
}

let quitaAnuncio = 0;

/** Devuelve false si el texto no es un anuncio. El nuevo sustituye al anterior: nunca hay dos a la vez. */
export function muestraAnuncio(texto: string): boolean {
  const a = ANUNCIOS[texto], capa = document.getElementById('anuncio');
  if (!a || !capa) return false;
  window.clearTimeout(quitaAnuncio);
  const im = new Image();
  im.alt = texto;
  im.className = a.tono ?? '';
  im.onerror = () => {
    if (a.respaldo && !im.src.endsWith(`/${a.respaldo}.png`)) {
      im.src = `${BASE}${a.respaldo}.png`;
      return;
    }
    const t = document.createElement('strong');
    t.className = im.className;
    t.textContent = texto;
    im.replaceWith(t);
  };
  im.src = `${BASE}${a.img}.png`;
  capa.replaceChildren(im);
  quitaAnuncio = window.setTimeout(() => capa.replaceChildren(), 1000);
  return true;
}

let quitaZona = 0;

/** Emblema de la zona: grande y al centro la primera visita; pequeño y a la izquierda al volver */
export function muestraLogoZona(zona: ZoneId, primera: boolean): void {
  const capa = document.getElementById('zona-logo');
  if (!capa) return;
  window.clearTimeout(quitaZona);
  capa.replaceChildren();
  const im = new Image();
  im.src = `${BASE}${zona}.png`;
  im.alt = '';
  // zona sin emblema dibujado: su nombre escrito, en el mismo sitio
  im.onerror = () => {
    const t = document.createElement('strong');
    t.className = im.className;
    t.textContent = ZONE_META[zona].name;
    im.replaceWith(t);
  };
  im.className = primera ? 'grande' : 'chico';
  capa.append(im);
  quitaZona = window.setTimeout(() => capa.replaceChildren(), primera ? 3600 : 2300);
}

/** Custodio o subjefe vencido: DEFEATED grande y al centro */
export function muestraLogoDerrota(): void {
  const capa = document.getElementById('zona-logo');
  if (!capa) return;
  window.clearTimeout(quitaZona);
  capa.replaceChildren();
  const im = new Image();
  im.src = `${BASE}defeated.png`;
  im.alt = '';
  im.className = 'derrota';
  im.onerror = () => im.remove();
  capa.append(im);
  quitaZona = window.setTimeout(() => capa.replaceChildren(), 2700);
}

export const emblemaZona = (zona: ZoneId): string => `${BASE}${zona}_s.png`;
