import datos from '../../contenido/dibujos.json';

/** Nombres de dibujos registrados en contenido/dibujos.json. Las rutas de siempre siguen valiendo igual. */
export type TipoDibujo = 'retrato' | 'personaje' | 'icono';
const DIBUJOS = datos as unknown as Record<TipoDibujo, Record<string, string>>;

const esRuta = (v: string): boolean => /[\\/]/.test(v) || /\.(png|jpe?g|webp|gif)$/i.test(v);

function busca(v: string, tipo?: TipoDibujo): string | undefined {
  const mapas = tipo ? [DIBUJOS[tipo]] : [DIBUJOS.retrato, DIBUJOS.personaje, DIBUJOS.icono];
  for (const m of mapas) if (m?.[v]) return m[v];
  const corto = tipo === 'retrato' && v.startsWith('portrait_') ? v.slice('portrait_'.length)
    : tipo === 'personaje' && v.startsWith('npc_') ? v.slice('npc_'.length) : v;
  for (const m of mapas) if (m?.[corto]) return m[corto];
  return undefined;
}

/** Si el valor ya es una ruta se deja tal cual; si es un nombre, se traduce con contenido/dibujos.json. */
export function rutaDibujo(v: string | undefined, tipo?: TipoDibujo): string | undefined {
  if (!v || esRuta(v)) return v;
  return busca(v, tipo) ?? v;
}
