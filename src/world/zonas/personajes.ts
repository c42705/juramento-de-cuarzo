import { t as _t } from '../../i18n/index';
import { COFRES, PERSONAJES, RIVALES, SALIDAS } from '../../contenido/carga';
import { rutaDibujo } from '../../contenido/dibujos';
import { cumple, segun } from '../../contenido/motor';
import type { EnemyKind } from '../../systems/combat';
import { createPortalBeacon, type Obra } from './comun';
import { armaCofre } from './plano';

/** Lo que contenido/historia/ pone en esta zona: rivales corrientes, cofres sueltos y salidas. Los jefes y las mazmorras de plano van aparte */
export function colocaLugares(o: Obra): void {
  const p = o.progress;
  for (const id in RIVALES) {
    const r = RIVALES[id];
    if (r.zona === o.zoneId && cumple(p, r.aparece)) o.enemySpawns.push({ id, kind: r.tipo as EnemyKind, x: r.x, z: r.z });
  }
  for (const id in COFRES) {
    const c = COFRES[id], corto = c.clave ?? id, clave = `${c.zona}:${corto}`;
    if (c.zona !== o.zoneId || !cumple(p, c.aparece)) continue;
    const abierto = p.mazmorras.includes(clave) || (c.vacio !== undefined && cumple(p, c.vacio)), { g, tapa } = armaCofre(o.deco, c.x, c.z);
    g.rotation.y = c.giro ?? 0;
    o.group.add(g);
    if (abierto) tapa.rotation.x = -1.9;
    o.colliders.push({ x: c.x, z: c.z, r: 0.75 });
    if (!abierto && !cumple(p, c.abre)) continue;
    o.interactables.push({
      id: corto, x: c.x, z: c.z, radius: c.radio ?? 2, label: abierto ? _t('mundo.personajes.cofre_vacio') : c.etiqueta ?? _t('mundo.personajes.abrir_el_cofre'),
      cofre: abierto ? undefined : { item: c.objeto, cantidad: c.cantidad ?? 1, monedas: c.monedas, clave, tapa },
      esCofre: true,
      cofreAbierto: abierto,
    });
  }
  for (const id in SALIDAS) {
    const s = SALIDAS[id];
    if (s.zona !== o.zoneId || !cumple(p, s.aparece)) continue;
    o.portals.push({
      x: s.x, z: s.z, radius: s.radio ?? 2.2, targetZone: s.a, targetX: s.llegaX, targetZ: s.llegaZ, label: s.etiqueta,
      gateId: s.puerta, requiresKeyItem: (s.pide && segun(p, s.pide)) || undefined, lockedReason: s.cerrado && segun(p, s.cerrado),
    });
    if (s.luz) o.group.add(createPortalBeacon(s.x, s.z, parseInt(s.luz.slice(1), 16)));
  }
}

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
    const imagen = rutaDibujo(d.imagen, 'personaje');
    o.interactables.push({
      id, x: d.x, z: d.z, radius: d.radio ?? (imagen ? 2.5 : 1.4), label: segun(o.progress, d.etiqueta), dialogueId: segun(o.progress, d.dialogo),
      spritePath: imagen, spriteScale: imagen ? d.tamano ?? 2 : undefined, isArenaNpc: d.enRuedo, ficha: d,
    });
  }
}

