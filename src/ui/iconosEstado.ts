/** Dibujos nuevos de los estados (ya traen su marco de bronce), por id del juego. */
const IMAGENES: Record<string, string> = {
  burn: 'assets/ui/estados/burn.png',
  chill: 'assets/ui/estados/chill.png',
  frozen: 'assets/ui/estados/frozen.png',
  marked: 'assets/ui/estados/marked.png',
  stagger: 'assets/ui/estados/stagger.png',
  haste: 'assets/ui/estados/haste.png',
  brine: 'assets/ui/estados/brine.png',
  petrify: 'assets/ui/estados/petrify.png',
  silence: 'assets/ui/estados/silence.png',
  bleed: 'assets/ui/estados/bleed.png',
};

/** Única vía para obtener la imagen de un estado a partir de su id. */
export function imagenEstado(id: string): string | null {
  return IMAGENES[id] ?? null;
}
