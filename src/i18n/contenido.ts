import { ARCHIVOS } from '../contenido/indice';
import objetos from '../../contenido/objetos.json';
import enemigos from '../../contenido/enemigos.json';
import finales from '../../contenido/finales.json';
import zonas from '../../contenido/zonas.json';
import enMapas from './indiceEn';
import { alCambiarIdioma, idiomaActual, tTexto } from './index';

/** Carga y superpone las traducciones de contenido/idiomas/en/ARCHIVO.json sobre los JSON en español. */

const CAMPOS = new Set([
  'name', 'description', 'passive', 'popupCategory', 'weaknessLabel', 'titulo', 'subtitulo', 'resumen',
  'descripcion', 'frase', 'texto', 'nextAction', 'cerrado', 'greeting', 'etiqueta', 'nombre', 'aviso',
  'custodianTitle', 'weaponAttackName',
]);
const LISTAS_TEXTO = new Set(['phaseNames', 'parrafos']);
const LISTAS_EFECTO = new Set(['haz', 'alCompletar']);

type Nodo = Record<string, unknown> | unknown[] | string | number | boolean | null;

interface Archivo { nombre: string; vivo: Nodo; base: Nodo; }
const archivos: Archivo[] = [];
function registra(nombre: string, vivo: unknown): void {
  archivos.push({ nombre, vivo: vivo as Nodo, base: structuredClone(vivo) as Nodo });
}
registra('objetos.json', objetos);
registra('enemigos.json', enemigos);
registra('finales.json', finales);
registra('zonas.json', zonas);
for (const [nombre, datos] of ARCHIVOS) registra(nombre, datos);

function fingeContenido(texto: string): string {
  if (/^(nota|aviso):/.test(texto)) {
    const i = texto.indexOf(':');
    return texto.slice(0, i + 1) + `[[${texto.slice(i + 1)}]]`;
  }
  return `[[${texto}]]`;
}

/** Recorre vivo y base en paralelo; aplica la traducción o el idioma de mentira en los textos. */
function recorre(vivo: Nodo, base: Nodo, ruta: string[], padreClave: string, archivo: Archivo, mapa: Record<string, string>): void {
  if (typeof vivo === 'string' && typeof base === 'string') {
    const clave = ruta.join('.');
    const ultima = ruta[ruta.length - 1] ?? '';
    const claveCampo = /^\d+$/.test(ultima) ? padreClave : ultima;
    const enListaTexto = LISTAS_TEXTO.has(padreClave) && /^\d+$/.test(ultima);
    const esEtiquetaPon = ultima === 'pon' && ruta.includes('etiqueta');
    const esEfecto = LISTAS_EFECTO.has(padreClave) && /^\d+$/.test(ultima) && /^(nota|aviso):/.test(base);
    const traducible = CAMPOS.has(claveCampo) || enListaTexto || esEtiquetaPon || esEfecto;
    if (!traducible) return;
    if (idiomaActual() === 'zz') {
      vivoActualizar(archivo, ruta, fingeContenido(base));
    } else {
      const tr = mapa[clave];
      vivoActualizar(archivo, ruta, tr !== undefined ? tr : base);
    }
    return;
  }
  if (Array.isArray(vivo) && Array.isArray(base)) {
    for (let i = 0; i < vivo.length; i++) {
      recorre(vivo[i] as Nodo, base[i] as Nodo, [...ruta, String(i)], padreClave, archivo, mapa);
    }
    return;
  }
  if (vivo && base && typeof vivo === 'object' && typeof base === 'object') {
    for (const k of Object.keys(vivo as Record<string, Nodo>)) {
      recorre((vivo as Record<string, Nodo>)[k] as Nodo, (base as Record<string, Nodo>)[k] as Nodo, [...ruta, k], k, archivo, mapa);
    }
  }
}

function vivoActualizar(archivo: Archivo, ruta: string[], valor: string): void {
  let n: any = archivo.vivo;
  for (let i = 0; i < ruta.length - 1; i++) n = n[ruta[i]];
  n[ruta[ruta.length - 1]] = valor;
}

export function aplicaContenido(): void {
  const idioma = idiomaActual();
  for (const a of archivos) {
    const mapa = idioma === 'en' ? ((enMapas as Record<string, Record<string, string>>)[a.nombre] ?? {}) : {};
    recorre(a.vivo, a.base, [], '', a, idioma === 'en' ? mapa : {});
  }
}

aplicaContenido();
alCambiarIdioma(() => aplicaContenido());
