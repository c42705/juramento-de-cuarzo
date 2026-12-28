import esDatos from '../../contenido/idiomas/es.json';
import enDatos from '../../contenido/idiomas/en/interfaz.json';

/** Idiomas del juego. 'zz' es un idioma de mentira solo para pruebas: no sale en el selector. */
export type Idioma = 'es' | 'en' | 'zz';
type Datos = Record<string, string>;

const ES = esDatos as Datos;
const EN = enDatos as Datos;
let actual: Idioma = 'es';
const oyentes = new Set<(idioma: Idioma) => void>();

function guardado(): string | null {
  try {
    const crudo = globalThis.localStorage?.getItem('juramento_cuarzo_settings_v1');
    if (!crudo) return null;
    const x = JSON.parse(crudo) as { idioma?: string };
    return typeof x.idioma === 'string' ? x.idioma : null;
  } catch {
    return null;
  }
}

/** Decidido por el usuario (28-12): sin ajustes guardados se sigue el idioma del navegador. */
const SIGUE_AL_NAVEGADOR = true;
/** El idioma guardado; si no hay, el del navegador (inglés para cualquiera que no sea español). */
export function idiomaInicial(): Idioma {
  const g = guardado();
  if (g === 'es' || g === 'en') return g;
  if (!SIGUE_AL_NAVEGADOR) return 'es';
  const nav = (typeof navigator !== 'undefined' ? navigator.language || '' : 'es').toLowerCase();
  return nav.startsWith('es') ? 'es' : 'en';
}

function ponHtml(lang: Idioma): void {
  if (typeof document === 'undefined') return;
  document.documentElement.lang = lang === 'es' ? 'es' : 'en';
}

actual = typeof window !== 'undefined' ? idiomaInicial() : 'es';

/** Envuelve los trozos de texto visibles de un HTML en [[...]] sin tocar etiquetas ni atributos tecnicos. */
function fingeHtml(html: string): string {
  const marca = (s: string) => (/[A-Za-zÁÉÍÓÚÜÑáéíóúüñ]{2}/.test(s) && !/^\[\[[\s\S]*\]\]$/.test(s.trim()) ? `[[${s}]]` : s);
  return html
    .replace(/(\b(?:title|aria-label|alt|placeholder)=")([^"]+)(")/g, (_m, a, v, b) => a + marca(v) + b)
    .replace(/>([^<]+)</g, (_m, v) => '>' + marca(v) + '<')
    .replace(/^([^<]+)(?=<)/g, (_m, v) => marca(v))
    .replace(/([^>]+)$/g, (_m, v) => (v.includes('>') || /^\s*$/.test(v) ? v : marca(v)));
}

function interpola(texto: string, datos?: Record<string, unknown>): string {
  if (!datos) return texto;
  return texto.replace(/\{(\w+)\}/g, (todo, k: string) => (k in datos ? String(datos[k] ?? '') : todo));
}

/** Traduce una clave de interfaz. Si falta en el idioma actual cae SIEMPRE al español. */
export function t(clave: string, datos?: Record<string, unknown>): string {
  const es = ES[clave];
  if (actual === 'zz') {
    const base = es ?? clave;
    if (!es) return base;
    const conDatos = interpola(base, datos);
    return /<[a-z][\s\S]*>/i.test(conDatos) ? fingeHtml(conDatos) : `[[${conDatos}]]`;
  }
  const traducido = actual === 'en' ? EN[clave] : undefined;
  const texto = traducido ?? es ?? clave;
  return interpola(texto, datos);
}

/** Traduce un texto de contenido (JSON) con respaldo al español. Lo usa el cargador de contenido. */
export function tTexto(es: string, traducido: string | undefined): string {
  if (actual === 'zz') return es;
  return actual === 'en' && traducido !== undefined ? traducido : es;
}

let vuelta: Map<string, string> | null = null;
/** Devuelve el texto español de uno de interfaz ya traducido. Para lo que se busca por texto (rótulos dibujados), no para mostrar. */
export function enEspanol(texto: string): string {
  if (actual !== 'en') return texto;
  vuelta ??= new Map(Object.entries(EN).map(([k, v]) => [v, ES[k] ?? v]));
  return vuelta.get(texto) ?? texto;
}

export function idiomaActual(): Idioma { return actual; }
export function esIdiomaVisible(i: unknown): i is 'es' | 'en' { return i === 'es' || i === 'en'; }

export function setIdioma(lang: Idioma): void {
  if (lang !== 'es' && lang !== 'en' && lang !== 'zz') lang = 'es';
  actual = lang;
  ponHtml(lang);
  for (const f of [...oyentes]) f(lang);
}

export function alCambiarIdioma(f: (idioma: Idioma) => void): () => void {
  oyentes.add(f);
  return () => oyentes.delete(f);
}

/** Rellena los textos marcados con data-i18n y sus atributos en index.html. */
export function aplicaHtml(raiz: ParentNode = document): void {
  raiz.querySelectorAll<HTMLElement>('[data-i18n]').forEach((el) => {
    el.textContent = t(el.dataset.i18n!);
  });
  raiz.querySelectorAll<HTMLElement>('[data-i18n-title]').forEach((el) => el.setAttribute('title', t(el.dataset.i18nTitle!)));
  raiz.querySelectorAll<HTMLElement>('[data-i18n-aria-label]').forEach((el) => el.setAttribute('aria-label', t(el.dataset.i18nAriaLabel!)));
  raiz.querySelectorAll<HTMLElement>('[data-i18n-alt]').forEach((el) => el.setAttribute('alt', t(el.dataset.i18nAlt!)));
  raiz.querySelectorAll<HTMLElement>('[data-i18n-placeholder]').forEach((el) => el.setAttribute('placeholder', t(el.dataset.i18nPlaceholder!)));
}

/** Para el idioma de mentira de las pruebas: envuelve texto visible suelto. */
export function finge(texto: string): string {
  return actual === 'zz' ? `[[${texto}]]` : texto;
}
