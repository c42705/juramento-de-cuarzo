import { enEspanol, t as _t } from '../../i18n/index';
import { ZONE_META } from '../../data/narrative';
import type { ZoneId } from '../../types';
import { rutaAsset } from '../../systems/rutas';

/** Logotipos dibujados y números de daño en PNG. Los dibujos se preparan con tools/logos.py. */

const BASE = 'assets/ui/logos/';
/** Logotipos que existen en assets/ui/logos: los que faltan se escriben con texto, sin pedir un PNG que daria 404 */
const LOGOS_EXISTEN = new Set([
  'abside_coro', 'abside_coro_s', 'alto_sello', 'alto_sello_s', 'balsa_hundida', 'balsa_hundida_s',
  'bosque_petrificado', 'bosque_petrificado_s', 'break', 'camara_horno', 'camara_horno_s',
  'campanario_viento', 'campanario_viento_s', 'capilla_escarcha', 'capilla_escarcha_s',
  'ceniza_verde', 'claustro_juicio', 'claustro_juicio_s', 'countered', 'cripta_ceniza',
  'cripta_ceniza_s', 'critical', 'cumbres_heladas', 'cumbres_heladas_s', 'defeated', 'fuego',
  'fuego_rojo', 'immune', 'level_up', 'marisma_sal', 'marisma_sal_s', 'melt', 'minas_cuarzo',
  'minas_cuarzo_s', 'num_critico', 'num_cura', 'num_natural', 'num_rojo', 'parry',
  'perfect_dodge', 'perfect_parry', 'prados_ceniza', 'prados_ceniza_s', 'raiz_padre',
  'raiz_padre_s', 'resist', 'sendero_molino', 'sendero_molino_s', 'shield_break', 'sima_cuarzo',
  'sima_cuarzo_s', 'unstoppable', 'vado_ceniza', 'vado_ceniza_s', 'vega_cuarzo', 'vega_cuarzo_s',
  'veta_madre', 'veta_madre_s', 'weak',
]);
export type TipoFlotante = 'normal' | 'crit' | 'weak' | 'player-hit' | 'parry' | 'guard-break' | 'block' | 'cura' | 'moneda';

/** Desde aquí el golpe sale rojo y gigante, y desde aquí además arde. En partida nueva + se multiplican (tope 99.999). */
export const DANO_GIGANTE = 5000;
export const DANO_ARDE = 8000;

/**
 * Palabras pequeñas que acompañan al número: ancho en pantalla y silencio en segundos. Salen una vez y callan, aunque el jugador repita
 * el golpe o el hechizo que las provoca: son una pista, no una hazaña.
 */
const PALABRAS: Record<string, { img: string; ancho: number; calla: number }> = {
  '¡DÉBIL!': { img: 'weak', ancho: 84, calla: 10 },
  RES: { img: 'resist', ancho: 78, calla: 12 },
  INVULNERABLE: { img: 'immune', ancho: 120, calla: 5 },
  ESCUDO: { img: 'block', ancho: 84, calla: 8 },
  BLOQUEO: { img: 'block', ancho: 80, calla: 8 },
};

/**
 * Anuncios bajo la barra del custodio. peso = lo grande que es la hazaña: decide el tamaño y quién manda si coinciden (uno menor
 * nunca quita a uno mayor de la pantalla). calla = segundos sin repetirse. tono separa lo que logra Sela de lo que le hacen.
 */
const ANUNCIOS: Record<string, { img: string; tono: 'propio' | 'enemigo'; peso: 1 | 2 | 3; calla: number; respaldo?: string }> = {
  '¡PARRY PERFECTO!': { img: 'perfect_parry', tono: 'propio', peso: 3, calla: 0.8, respaldo: 'parry' },
  '¡GUARDIA ROTA!': { img: 'break', tono: 'propio', peso: 3, calla: 0.8 },
  '¡SUBE DE NIVEL!': { img: 'level_up', tono: 'propio', peso: 3, calla: 0 },
  '¡CRÍTICO!': { img: 'critical', tono: 'propio', peso: 2, calla: 4 },
  '¡PARRY ENEMIGO!': { img: 'countered', tono: 'enemigo', peso: 2, calla: 2.5 },
  '¡ESCUDO QUEBRADO!': { img: 'shield_break', tono: 'enemigo', peso: 2, calla: 2.5 },
  '¡DERRETIDO!': { img: 'melt', tono: 'propio', peso: 1, calla: 8 },
  '¡ATAQUE IMPARABLE!': { img: 'unstoppable', tono: 'enemigo', peso: 1, calla: 8 },
};
/** Cada cifra sale este tiempo despues de la anterior: cinco cifras, 180 ms */
const PASO_CIFRA_MS = 45;
const ultima = new Map<string, number>();
/** ¿Toca callar? Si no, apunta que ha salido ahora. */
function repetido(clave: string, calla: number): boolean {
  const ahora = performance.now();
  if (ahora - (ultima.get(clave) ?? -1e9) < calla * 1000) return true;
  ultima.set(clave, ahora);
  return false;
}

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
    f.style.backgroundImage = `url(${rutaAsset(`${BASE}${fondo}.png`)})`;
    caja.append(f);
  }
  const signo = tipo === 'cura' ? '+' : tipo === 'player-hit' || tipo === 'block' ? '-' : '';
  [...`${signo}${n}${tipo === 'crit' ? '!' : ''}`].forEach((c, i) => {
    const s = document.createElement('i');
    s.className = c === '!' ? 'cifra fina' : 'cifra';
    s.style.backgroundImage = `url(${rutaAsset(`${BASE}num_${tira}.png`)})`;
    s.style.backgroundPositionX = `${(GLIFOS.indexOf(c) / (GLIFOS.length - 1)) * 100}%`;
    s.style.animationDelay = `${i * PASO_CIFRA_MS}ms`;
    caja.append(s);
  });
  return caja;
}

function palabra(texto: string): HTMLElement | null {
  const p = PALABRAS[texto];
  if (!p) return null;
  if (repetido(p.img, p.calla)) return document.createElement('span');
  const visto = _t(texto === 'ESCUDO' ? 'rotulo.escudo' : `rotulo.${p.img}`);
  if (!LOGOS_EXISTEN.has(p.img)) {
    const t = document.createElement('span');
    t.className = 'logo-palabra';
    t.style.setProperty('--ancho', `${p.ancho}px`);
    t.textContent = visto;
    return t;
  }
  const im = new Image();
  im.src = rutaAsset(`${BASE}${p.img}.png`);
  im.alt = visto;
  im.className = 'logo-palabra';
  im.style.setProperty('--ancho', `${p.ancho}px`);
  im.onerror = () => im.replaceWith(visto);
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
  // critico enorme: ademas del numero, el logotipo
  if (tipo === 'crit' && Number(m[2]) >= DANO_GIGANTE) muestraAnuncio(_t('hud.critico'));
  el.append(cifras(Number(m[2]), tipo));
  return true;
}

let quitaAnuncio = 0;
let esperaNivel = 0;
let onCambioAnuncio: (() => void) | null = null;
/** Registra una funcion para invalidar la cache de geometria de #anuncio solo cuando cambia */
export function alCambiarAnuncio(cb: () => void): void {
  onCambioAnuncio = cb;
}

/** Devuelve false si el texto no es un anuncio. El nuevo sustituye al anterior: nunca hay dos a la vez. */
export function muestraAnuncio(texto: string): boolean {
  const a = ANUNCIOS[enEspanol(texto)], capa = document.getElementById('anuncio');
  if (!a || !capa) return false;
  // DEFEATED manda sobre todo: subir de nivel espera su turno y lo demas se calla
  if (document.querySelector('#zona-logo .derrota')) {
    if (texto === _t('hud.sube_de_nivel')) {
      window.clearTimeout(esperaNivel);
      esperaNivel = window.setTimeout(() => {
        esperaNivel = 0;
        if (window.game?.state?.screen === 'playing') muestraAnuncio(texto);
      }, 2750);
    }
    return true;
  }
  if (capa.firstElementChild && Number(capa.dataset.peso) > a.peso) return true;
  if (repetido(texto, a.calla)) return true;
  window.clearTimeout(quitaAnuncio);
  capa.dataset.peso = String(a.peso);
  const archivo = LOGOS_EXISTEN.has(a.img) ? a.img : a.respaldo && LOGOS_EXISTEN.has(a.respaldo) ? a.respaldo : null;
  if (!archivo) {
    const t = document.createElement('strong');
    t.className = a.tono;
    t.textContent = texto;
    capa.replaceChildren(t);
    onCambioAnuncio?.();
    quitaAnuncio = window.setTimeout(() => { capa.replaceChildren(); onCambioAnuncio?.(); }, 1000);
    return true;
  }
  const im = new Image();
  im.alt = texto;
  im.className = a.tono;
  im.onerror = () => {
    const t = document.createElement('strong');
    t.className = im.className;
    t.textContent = texto;
    im.replaceWith(t);
    onCambioAnuncio?.();
  };
  im.src = rutaAsset(`${BASE}${archivo}.png`);
  capa.replaceChildren(im);
  onCambioAnuncio?.();
  quitaAnuncio = window.setTimeout(() => { capa.replaceChildren(); onCambioAnuncio?.(); }, 1000);
  return true;
}

let quitaZona = 0;

/** Zonas con emblema dibujado en assets/ui/logos (el resto muestra su nombre sin pedir un PNG que no existe) */
const LOGOS_ZONA = new Set<ZoneId>([
  'abside_coro', 'alto_sello', 'balsa_hundida', 'bosque_petrificado', 'camara_horno',
  'campanario_viento', 'capilla_escarcha', 'claustro_juicio', 'cripta_ceniza', 'cumbres_heladas',
  'marisma_sal', 'minas_cuarzo', 'prados_ceniza', 'raiz_padre', 'sendero_molino', 'sima_cuarzo',
  'vado_ceniza', 'vega_cuarzo', 'veta_madre',
]);

/** Emblema de la zona: grande y al centro la primera visita; pequeño y a la izquierda al volver */
export function muestraLogoZona(zona: ZoneId, primera: boolean): void {
  const capa = document.getElementById('zona-logo');
  if (!capa) return;
  window.clearTimeout(quitaZona);
  capa.replaceChildren();
  const nombre = (): void => {
    const t = document.createElement('strong');
    t.className = primera ? 'grande' : 'chico';
    t.textContent = ZONE_META[zona].name;
    capa.append(t);
  };
  if (!LOGOS_ZONA.has(zona)) {
    nombre();
    quitaZona = window.setTimeout(() => capa.replaceChildren(), primera ? 3600 : 2300);
    return;
  }
  const im = new Image();
  im.src = rutaAsset(`${BASE}${zona}.png`);
  im.alt = '';
  // zona sin emblema dibujado: su nombre escrito, en el mismo sitio
  im.onerror = () => { capa.replaceChildren(); nombre(); };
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
  document.getElementById('anuncio')?.replaceChildren();
  const im = new Image();
  im.src = rutaAsset(`${BASE}defeated.png`);
  im.alt = '';
  im.className = 'derrota';
  im.onerror = () => im.remove();
  capa.append(im);
  quitaZona = window.setTimeout(() => capa.replaceChildren(), 2700);
}

export const emblemaZona = (zona: ZoneId): string => LOGOS_ZONA.has(zona) ? rutaAsset(`${BASE}${zona}_s.png`) : '';

/** Logotipo dibujado de Esquiva Perfecta para el aviso #perfect-dodge-banner */
export function logoPerfectDodge(alt: string): HTMLImageElement | null {
  if (!LOGOS_EXISTEN.has('perfect_dodge')) return null;
  const im = new Image();
  im.className = 'pd-logo';
  im.alt = alt;
  im.onerror = () => im.replaceWith(alt);
  im.src = rutaAsset(`${BASE}perfect_dodge.png`);
  return im;
}
