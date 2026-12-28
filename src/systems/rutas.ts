declare const __RUTAS_ASSETS__: Record<string, string> | undefined;

/**
 * Ruta real de un asset. En desarrollo devuelve la misma ruta; al publicar
 * (tools/publica.mjs) la tabla inyectada traduce las rutas dinamicas a los
 * archivos con huella de dist/web.
 */
export function rutaAsset(ruta: string): string {
  return typeof __RUTAS_ASSETS__ !== 'undefined' ? (__RUTAS_ASSETS__[ruta] ?? ruta) : ruta;
}
