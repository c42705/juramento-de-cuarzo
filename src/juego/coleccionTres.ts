import { t as _t } from '../i18n/index';

export const mayuscula = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

export interface TextosSiguientePaso {
  tres: string;
  dos: string;
  uno: string;
}

/** Construye la frase «Llevas N de 3...» con las pistas de los elementos que faltan. */
export function textoSiguientePaso<K extends string>(
  faltan: K[],
  total: number,
  pista: (clave: K, inicioFrase: boolean) => string,
  textos: TextosSiguientePaso
): string {
  const llevas = total - faltan.length;
  if (faltan.length === 0) return _t(textos.tres, { p0: llevas });
  if (faltan.length === 2) {
    return _t(textos.dos, {
      p0: llevas,
      p1: pista(faltan[0], false),
      p2: pista(faltan[1], true),
    });
  }
  return _t(textos.uno, {
    p0: llevas,
    p1: faltan.map((k, i) => pista(k, i > 0)).join(' '),
  });
}

/** Une las pistas faltantes como frases separadas por espacio. */
export function unePistas<K extends string>(
  faltan: K[],
  pista: (clave: K, inicioFrase: boolean) => string
): string {
  return faltan.map((k, i) => pista(k, i > 0)).join(' ');
}
