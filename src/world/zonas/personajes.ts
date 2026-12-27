import { PERSONAJES } from '../../contenido/carga';
import { cumple, segun } from '../../contenido/motor';
import type { Obra } from './comun';

/** Coloca a quien este escrito en contenido/historia/ para esta zona: personajes, letreros y altares */
export function colocaPersonajes(o: Obra): void {
  for (const id in PERSONAJES) {
    const d = PERSONAJES[id];
    if (d.zona !== o.zoneId || !cumple(o.progress, d.aparece)) continue;
    if (d.soporte === 'tablon') {
      o.deco.bloque('madera', 0.12, 1.3, 0.12, d.x, 0.65, d.z - 0.5);
      o.deco.bloque('madera', 0.95, 0.62, 0.08, d.x, 1.15, d.z - 0.42, 0.05);
      o.deco.sombra(d.x, d.z - 0.5, 0.4);
      o.colliders.push({ x: d.x, z: d.z - 0.5, r: 0.2 });
    }
    o.interactables.push({
      id, x: d.x, z: d.z, radius: d.radio ?? (d.imagen ? 2.5 : 1.4), label: segun(o.progress, d.etiqueta), dialogueId: segun(o.progress, d.dialogo),
      spritePath: d.imagen, spriteScale: d.imagen ? d.tamano ?? 2 : undefined, isArenaNpc: d.enRuedo, ficha: d,
    });
  }
}

