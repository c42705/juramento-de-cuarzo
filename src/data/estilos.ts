/** Estilos del mundo que el jugador elige en Ajustes. El id es la carpeta de assets/world/pieles/ ('hoy' = texturas pintadas originales) */
export const ESTILOS = [
  { id: 'hoy', nombre: 'Pintado', nota: 'Texturas detalladas y árboles con volumen, como en las primeras versiones.' },
  { id: 'a', nombre: 'Píxel fino', nota: 'El mismo mundo pintado, reducido al píxel de Sela y a pocos colores.' },
  { id: 'b', nombre: '16 bits', nota: 'Piedra, madera y tejas dibujadas con contorno. El mundo y los personajes parecen de la misma mano.' },
  { id: 'c', nombre: 'Retro', nota: 'Píxel grande y colores planos. El más limpio: los personajes destacan más en combate.' },
] as const;
export type EstiloMundo = (typeof ESTILOS)[number]['id'];
export const ESTILO_INICIAL: EstiloMundo = 'b';
export const estiloValido = (v: unknown): EstiloMundo => ESTILOS.find((e) => e.id === v)?.id ?? ESTILO_INICIAL;
