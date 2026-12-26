// Vuelve a recortar y medir las opciones ya generadas, desde sus crudos y sin gastar creditos:  node tools/sonido/relimpia.mjs [id,id]
import path from 'node:path';
import { readdirSync } from 'node:fs';
import { ARTE, leeJson, opciones, guardaOpciones, limpia, mide } from './motor.mjs';
const I = leeJson(path.join(ARTE, 'sonidos.json')).sonidos, pide = process.argv[2]?.split(',');
for (const id of pide ?? readdirSync(path.join(ARTE, 'opciones'))) {
  const s = I.find((q) => q.id === id), l = opciones(id), dir = path.join(ARTE, 'opciones', id);
  if (!s || !l.length) continue;
  for (const o of l) {
    await limpia(path.join(dir, `${o.n}_crudo.mp3`), path.join(dir, o.archivo), { bucle: s.pedido.bucle, tope: s.pedido.tope, voz: s.tipo === 'voz', musica: s.tipo === 'musica' });
    Object.assign(o, await mide(path.join(dir, o.archivo), s.tipo === 'efecto' && !s.pedido.bucle ? 'corto' : 'largo'));
  }
  guardaOpciones(id, l);
  console.log(id, l.map((o) => `${o.duracion}s ${o.volumen}`).join(' | '));
}
