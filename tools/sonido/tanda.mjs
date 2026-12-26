// Genera una tanda de opciones desde la terminal (gasta creditos). Tope de la tanda en TOPE
//   node tools/sonido/tanda.mjs [cuantas] id,id,...        SECO=1 delante: solo dice lo que costaria
import path from 'node:path';
import { ARTE, leeJson, genera, plan, opciones, gastado } from './motor.mjs';
const TOPE = Number(process.env.TOPE ?? 10000), [cuantas = '3', ids = ''] = process.argv.slice(2), I = leeJson(path.join(ARTE, 'sonidos.json')), quien = process.env.QUIEN ?? 'tanda';
const suyo = () => gastado((a) => a.quien !== 'tablero'), lista = ids.split(',').map((id) => I.sonidos.find((s) => s.id === id) ?? (() => { throw new Error('no existe ' + id); })()).filter((s) => process.env.OTRA || !opciones(s.id).length);
const mas = { cuantas: +cuantas, personajes: I.personajes, nota: process.env.NOTA ?? '', fuente: process.env.FUENTE ?? 'libres' };
console.log(`${lista.length} sonidos, unos ${lista.reduce((t, s) => t + plan(s, mas).creditos, 0)} creditos; ya gastados ${suyo()} de ${TOPE}`);
if (!process.env.SECO) {
  let mal = 0; const cola = [...lista];
  await Promise.all([0, 1].map(async () => { for (let s; (s = cola.shift());) {
    if (suyo() + plan(s, mas).creditos > TOPE) { console.log('TOPE alcanzado, me paro en', s.id); cola.length = 0; break; }
    const { nuevas, errores } = await genera(s, { quien, ...mas });
    if (errores.length) mal++;
    console.log(s.id, nuevas.map((o) => `${o.duracion}s ${o.volumen} (${o.creditos})`).join(' | '), errores.join('; '));
  } }));
  console.log('gastado en total', suyo(), 'con fallos', mal);
}
