// Comprueba todo lo escrito en contenido/ y juega cada mision de objetivos sin graficos. Uso: npm run contenido
//   npm run contenido -- lee 20_mi_historia     la cuenta como un guion corto, para revisarla
import fs from 'fs'; import path from 'path';
import { carga } from './foto.mjs'; import { indice } from './indice.mjs'; import { vocabulario } from './vocabulario.mjs';
import { revisaIdiomas } from './idiomas.mjs';
const R = path.resolve(import.meta.dirname, '../..'), H = R + '/contenido/historia/', [orden, que] = process.argv.slice(2);
const errores = [], avisos = [], mal = (d, t) => errores.push(`${d}: ${t}`), ojo = (d, t) => avisos.push(`${d}: ${t}`);
const fin = () => {
  if (errores.length) console.log(`ERRORES (${errores.length}): hay que arreglarlos todos\n` + errores.slice(0, 30).map((e) => '  - ' + e).join('\n') + (errores.length > 30 ? `\n  ... y ${errores.length - 30} mas` : ''));
  if (avisos.length) console.log(`AVISOS (${avisos.length}): mirar si son a proposito\n` + avisos.slice(0, 20).map((e) => '  - ' + e).join('\n'));
  console.log(errores.length ? 'RESULTADO: MAL' : 'RESULTADO: BIEN'); process.exit(errores.length ? 1 : 0);
};

// ---------- 1. los archivos se leen ----------
const A = {};
for (const f of fs.readdirSync(H).sort()) {
  if (!/^[a-z0-9_]+\.json$/.test(f)) { mal('historia/' + f, 'el nombre del archivo solo puede llevar minusculas, numeros y _ y acabar en .json'); continue; }
  const t = fs.readFileSync(H + f, 'utf8');
  try { A[f] = JSON.parse(t); } catch (e) {
    const p = Number(/position (\d+)/.exec(e.message)?.[1] ?? t.length), l = t.slice(0, p).split('\n').length;
    mal(`historia/${f}`, `el JSON esta roto en la linea ${l} o la anterior (${e.message.split(' in JSON')[0]}). Suele ser una coma de mas o de menos, o unas comillas " dentro de un texto: usa « ». Linea: ${t.split('\n')[l - 1]?.trim().slice(0, 90)}`);
  }
}
if (errores.length) fin();
indice();
const m = await carga(`export * from './src/contenido/motor'; export * from './src/contenido/carga'; export { ITEMS, WEAPONS, EQUIPMENT, SHOPS } from './src/data/items'; export { CRAFT_RECIPES } from './src/data/recipes'; export { ENEMY_ARCHETYPES } from './src/systems/combat'; export { createDefaultProgress } from './src/systems/storage';`);
const mundo = JSON.parse(fs.readFileSync(import.meta.dirname + '/mundo.json', 'utf8'));

// ---------- 1b. cifras de enemigos y objetos ----------
const DATOS = {};
for (const f of ['enemigos.json', 'objetos.json']) {
  try { DATOS[f] = JSON.parse(fs.readFileSync(R + '/contenido/' + f, 'utf8')); } catch (e) { mal('contenido/' + f, `el JSON esta roto (${e.message.split(' in JSON')[0]}). Arreglo: revisa comas y comillas alrededor de esa posicion`); }
}
const numero = (d, v, campo, sugerencia = 1) => {
  if (typeof v !== 'number' || !Number.isFinite(v)) { mal(d, `falta el numero "${campo}". Arreglo: anade "${campo}": ${sugerencia}`); return; }
  if (v < 0) mal(d, `"${campo}" es ${v} y no puede ser negativo. Arreglo: pon "${campo}": 0 (o un numero mayor)`);
};
const revisaNum = (d, x, obligatorios, opcionales = []) => {
  for (const c of obligatorios) numero(d, x?.[c], c);
  for (const c of opcionales) if (x?.[c] !== undefined) numero(d, x[c], c);
};
const sinRepetir = (d, pares, conClave = true) => {
  const vistos = new Map();
  for (const [clave, x] of pares) {
    const id = x?.id ?? clave, antes = vistos.get(id);
    if (antes !== undefined) mal(d, `el id "${id}" esta repetido (ya sale en ${antes}). Arreglo: renombra uno de los dos`);
    else vistos.set(id, clave);
    if (conClave && x?.id !== undefined && x.id !== clave) mal(`${d} › ${clave}`, `el "id" es "${x.id}" pero la clave es "${clave}". Arreglo: iguala los dos a "${clave}"`);
  }
};
const EN = DATOS['enemigos.json'], OB = DATOS['objetos.json'];
// avisa de cualquier texto "PENDIENTE" que quede por decidir (en objetos, enemigos o historia)
const buscaPendientes = (d, v, ruta = '') => {
  if (typeof v === 'string') { if (v.includes('PENDIENTE')) ojo(`${d}${ruta ? ' › ' + ruta : ''}`, `queda "${v}" por decidir (PENDIENTE)`); }
  else if (Array.isArray(v)) v.forEach((x, i) => buscaPendientes(d, x, `${ruta}[${i}]`));
  else if (v && typeof v === 'object') for (const k in v) buscaPendientes(d, v[k], ruta ? `${ruta}.${k}` : k);
};
for (const f of Object.keys(DATOS)) if (DATOS[f]) buscaPendientes('contenido/' + f, DATOS[f]);
for (const f in A) buscaPendientes('historia/' + f, A[f]);

// ---------- 1c. registro de dibujos (contenido/dibujos.json) ----------
const DIBUJOS = { retrato: {}, personaje: {}, icono: {} };
try {
  const crudo = JSON.parse(fs.readFileSync(R + '/contenido/dibujos.json', 'utf8'));
  if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) mal('contenido/dibujos.json', 'tiene que ser un objeto { "retrato": { ... }, "personaje": { ... }, "icono": { ... } }');
  else for (const tipo of ['retrato', 'personaje', 'icono']) {
    const mapa = crudo[tipo] ?? {};
    if (!mapa || typeof mapa !== 'object' || Array.isArray(mapa)) { mal(`contenido/dibujos.json › ${tipo}`, 'tiene que ser un objeto con "nombre": "ruta"'); continue; }
    for (const [nombre, ruta] of Object.entries(mapa)) {
      if (typeof ruta !== 'string' || !ruta) { mal(`dibujos.json › ${tipo} › ${nombre}`, 'la ruta del dibujo tiene que ser un texto. Arreglo: pon "assets/...png"'); continue; }
      DIBUJOS[tipo][nombre] = ruta;
      if (!fs.existsSync(R + '/' + ruta)) mal(`dibujos.json › ${tipo} › ${nombre}`, `no existe el dibujo "${nombre}" en ${ruta}. Arreglo: vuelve a crearlo con: python3 -I tools/contenido/dibujo.py ${tipo} ${nombre} archivo.png --reemplaza (o corrige la ruta en contenido/dibujos.json)`);
    }
  }
} catch (e) { mal('contenido/dibujos.json', `el JSON esta roto (${e.message.split(' in JSON')[0]}). Arreglo: revisa comas y comillas alrededor de esa posicion`); }
const parecida = (x, lista) => {
  const d = (a, b) => { const f = Array.from({ length: b.length + 1 }, (_, i) => i); for (let i = 1; i <= a.length; i++) { let q = f[0]; f[0] = i; for (let j = 1; j <= b.length; j++) { const t = f[j]; f[j] = Math.min(f[j] + 1, f[j - 1] + 1, q + (a[i - 1] === b[j - 1] ? 0 : 1)); q = t; } } return f[b.length]; };
  const c = [...lista].map((k) => [d(String(x), k) - (k.includes(String(x)) || String(x).includes(k) ? 3 : 0), k]).sort((a, b) => a[0] - b[0])[0];
  return c && c[0] <= Math.max(3, String(x).length / 2) ? ` ¿Querias "${c[1]}"?` : '';
};

// ---------- 1d. particulas (contenido/particulas.json) ----------
const ELEMENTOS_PART = ['fuego', 'hielo', 'cuarzo', 'noche', 'oro', 'curacion'];
const FORMAS_PART = ['luz', 'estela', 'cristal', 'voluta', 'destello'];
const MOVIMIENTOS_PART = ['normal', 'sube', 'cae'];
const CAMPOS_PART = ['forma', 'tamano', 'brillo', 'duracion', 'cantidad', 'giro'];
const CAMPOS_PART_OPC = ['destellos', 'color', 'colorDestello', 'movimiento'];
const TODOS_CAMPOS_PART = [...CAMPOS_PART, ...CAMPOS_PART_OPC];
try {
  const crudo = JSON.parse(fs.readFileSync(R + '/contenido/particulas.json', 'utf8'));
  if (!crudo || typeof crudo !== 'object' || Array.isArray(crudo)) mal('contenido/particulas.json', 'tiene que ser un objeto con los elementos fuego, hielo, cuarzo, noche, oro y curacion');
  else {
    for (const el of ELEMENTOS_PART) if (!(el in crudo)) mal('contenido/particulas.json', `falta el elemento "${el}". Arreglo: anade "${el}": { "forma": "${el === 'fuego' || el === 'noche' ? 'voluta' : el === 'hielo' || el === 'cuarzo' ? 'cristal' : el === 'oro' ? 'estela' : 'luz'}", "tamano": 1, "brillo": 1, "duracion": 1, "cantidad": 1, "giro": 1 }`);
    for (const el of Object.keys(crudo)) if (!ELEMENTOS_PART.includes(el)) mal('contenido/particulas.json', `el elemento "${el}" no existe. Los elementos son: ${ELEMENTOS_PART.join(', ')}`);
    for (const el of ELEMENTOS_PART) {
      const x = crudo[el], d = `contenido/particulas.json › ${el}`;
      if (!x || typeof x !== 'object' || Array.isArray(x)) { if (el in crudo) mal(d, 'tiene que ser un objeto con forma, tamano, brillo, duracion, cantidad y giro'); continue; }
      for (const c of CAMPOS_PART) if (!(c in x)) mal(d, `falta el campo "${c}". Arreglo: anade "${c}": ${c === 'forma' ? `"${el === 'fuego' || el === 'noche' ? 'voluta' : el === 'hielo' || el === 'cuarzo' ? 'cristal' : el === 'oro' ? 'estela' : 'luz'}"` : '1'}`);
      for (const c of Object.keys(x)) if (!TODOS_CAMPOS_PART.includes(c)) mal(d, `no se admite el campo "${c}".${parecida(c, TODOS_CAMPOS_PART)} Los campos son: ${CAMPOS_PART.join(', ')} y opcionales ${CAMPOS_PART_OPC.join(', ')}`);
      if ('forma' in x && !FORMAS_PART.includes(x.forma)) mal(`${d} › forma`, `"${x.forma}" no es una forma valida. Las formas son: ${FORMAS_PART.join(', ')}`);
      for (const c of ['tamano', 'brillo', 'duracion', 'cantidad', 'giro']) if (c in x) {
        if (typeof x[c] !== 'number' || !Number.isFinite(x[c])) mal(`${d} › ${c}`, `tiene que ser un numero multiplicador (empieza en 1), no "${x[c]}"`);
        else if (x[c] < 0) mal(`${d} › ${c}`, `es ${x[c]} y no puede ser negativo. Es un multiplicador y empieza en 1`);
        else if (c !== 'giro' && x[c] === 0) mal(`${d} › ${c}`, `es 0 y dejaria sin efecto ese elemento. Es un multiplicador y empieza en 1`);
      }
      if ('destellos' in x) {
        if (typeof x.destellos !== 'number' || !Number.isFinite(x.destellos) || x.destellos < 0 || x.destellos > 1) mal(`${d} › destellos`, `tiene que ser una proporcion entre 0 y 1 (por ejemplo 0.7), no "${x.destellos}"`);
      }
      for (const c of ['color', 'colorDestello']) if (c in x) {
        if (typeof x[c] !== 'string' || !/^#[0-9a-fA-F]{6}$/.test(x[c])) mal(`${d} › ${c}`, `tiene que ser un color "#rrggbb" de seis cifras hexadecimales, no "${x[c]}"`);
      }
      if ('movimiento' in x && !MOVIMIENTOS_PART.includes(x.movimiento)) mal(`${d} › movimiento`, `"${x.movimiento}" no es un movimiento valido. Los movimientos son: ${MOVIMIENTOS_PART.join(', ')}`);
    }
  }
} catch (e) { mal('contenido/particulas.json', `no se pudo leer o el JSON esta roto (${e.message.split(' in JSON')[0]}). Arreglo: revisa comas y comillas alrededor de esa posicion`); }
if (EN) {
  for (const [id, a] of Object.entries(EN.arquetipos ?? {})) {
    const d = `enemigos.json › arquetipos › ${id}`;
    if (a?.kind !== id) mal(d, `el "kind" es "${a?.kind}" pero la clave es "${id}". Arreglo: iguala los dos a "${id}"`);
    revisaNum(d, a, ['enemyTier', 'scale', 'maxHp', 'atk', 'speed', 'attackRange', 'aggroRange', 'attackCooldown', 'telegraphTime', 'coins', 'score'], ['bossTierMult', 'parryChance', 'parryCooldownBase', 'overloadTime']);
  }
  sinRepetir('enemigos.json › subjefes', (EN.subjefes ?? []).map((s, i) => [s?.id ?? String(i), s]), false);
  (EN.subjefes ?? []).forEach((s, i) => revisaNum(`enemigos.json › subjefes › ${s?.id ?? i}`, s, ['nivel', 'vida', 'ataque', 'escala']));
  numero('enemigos.json › horasRegreso', EN.horasRegreso, 'horasRegreso', 24);
}
if (OB) {
  sinRepetir('objetos.json › armas', Object.entries(OB.armas ?? {}));
  sinRepetir('objetos.json › equipos', Object.entries(OB.equipos ?? {}));
  sinRepetir('objetos.json › objetos', Object.entries(OB.objetos ?? {}));
  for (const [id, w] of Object.entries(OB.armas ?? {})) revisaNum(`objetos.json › armas › ${id}`, w, ['tier', 'atk', 'mag', 'spd'], ['price']);
  for (const [id, e] of Object.entries(OB.equipos ?? {})) revisaNum(`objetos.json › equipos › ${id}`, e, ['tier', 'def', 'hpBonus', 'mag', 'spd', 'price']);
  for (const [id, o] of Object.entries(OB.objetos ?? {})) revisaNum(`objetos.json › objetos › ${id}`, o, ['price', 'sellPrice'], ['tier', 'baseValue']);
}

// ---------- 2. forma ----------
const S = 'texto', N = 'numero', B = 'si o no', L = 'lista', O = 'objeto', C = 'condicion', E = 'efectos', G = 'segun';
const FORMA = {
  archivo: { voces: [O], personajes: [O], dialogos: [O], misiones: [O], amplia: [O], rivales: [O], cofres: [O], salidas: [O] },
  rival: { zona: [S, 1], tipo: [S, 1], x: [N, 1], z: [N, 1], aparece: [C] },
  cofre: { zona: [S, 1], x: [N, 1], z: [N, 1], objeto: [S, 1], cantidad: [N], monedas: [N], radio: [N], etiqueta: [S], giro: [N], aparece: [C], vacio: [C], abre: [C], clave: [S] },
  salida: { zona: [S, 1], x: [N, 1], z: [N, 1], radio: [N], a: [S, 1], llegaX: [N, 1], llegaZ: [N, 1], etiqueta: [S, 1], luz: [S], puerta: [S], pide: [G], cerrado: [G], aparece: [C] },
  amplia: { personajes: [O], dialogos: [O] },
  voz: { nombre: [S, 1], retrato: [S] },
  personaje: { zona: [S, 1], x: [N, 1], z: [N, 1], radio: [N], etiqueta: [G, 1], dialogo: [G, 1], imagen: [S], tamano: [N], enRuedo: [B], aparece: [C], soporte: [S] },
  dialogo: { lineas: [L, 1], opciones: [L, 1], avisaNivel: [S] },
  linea: { quien: [S, 1], gesto: [S], texto: [S, 1] },
  opcion: { texto: [S, 1], va: [S], si: [C], exige: [O], haz: [E], aplaza: [B] },
  mision: { tipo: [S, 1], titulo: [S, 1], resumen: [S, 1], descripcion: [S, 1], zona: [S, 1], senala: [S], tambienSenala: [S], jefe: [S], disponible: [C], objetivos: [L], completa: [C], pasos: [L], alCompletar: [E] },
  objetivo: { texto: [S, 1], derrotar: [S], hablar: [S], reunir: [S], llegar: [S], cumplir: [C], cantidad: [N], zona: [S] },
  paso: { si: [C], texto: [S, 1], cuenta: [L] },
};
const existe = (d, que, x, lista) => { if ([...lista].includes(x)) return true; mal(d, `no existe ${que} "${x}".${parecida(x, lista)}`); return false; };
const lista = (v) => (Array.isArray(v) ? v : [v]);
const tipoDe = { [S]: (v) => typeof v === 'string' && v.trim() !== '', [N]: (v) => Number.isFinite(v), [B]: (v) => typeof v === 'boolean', [L]: Array.isArray, [O]: (v) => v && typeof v === 'object' && !Array.isArray(v), [C]: (v) => lista(v).length > 0 && lista(v).every((x) => typeof x === 'string'), [E]: Array.isArray, [G]: (v) => typeof v === 'string' || Array.isArray(v) };
const forma = (d, v, k) => {
  if (!tipoDe[O](v)) { mal(d, `tiene que ser un objeto { ... } de tipo ${k}`); return false; }
  let bien = true; const F = FORMA[k];
  for (const c in v) if (!F[c]) { mal(d, `no se admite el campo "${c}".${parecida(c, Object.keys(F))} Los de ${k} son: ${Object.keys(F).join(', ')}`); bien = false; } else if (!tipoDe[F[c][0]](v[c])) { mal(`${d} › ${c}`, `tiene que ser ${F[c][0]} y no puede ir vacio`); bien = false; }
  for (const c in F) if (F[c][1] && !(c in v)) { mal(d, `falta el campo "${c}"`); bien = false; }
  return bien;
};
const T = { voces: {}, personajes: {}, dialogos: {}, misiones: {}, rivales: {}, cofres: {}, salidas: {} }, DE = {};
for (const f in A) {
  if (!forma('historia/' + f, A[f], 'archivo')) continue;
  for (const s in T) for (const id in A[f][s] ?? {}) {
    const d = `historia/${f} › ${s} › ${id}`; DE[s + id] ??= d;
    if (!/^[a-z0-9_]+$/.test(id)) mal(d, 'el id solo puede llevar minusculas sin acentos, numeros y _');
    if (T[s][id]) mal(d, `ese id ya se usa en ${DE[s + id].split(' › ')[0]}. Cambialo por otro`); else if (forma(d, A[f][s][id], { voces: 'voz', personajes: 'personaje', dialogos: 'dialogo', misiones: 'mision', rivales: 'rival', cofres: 'cofre', salidas: 'salida' }[s])) T[s][id] = A[f][s][id];
  }
}

// ---------- 3. condiciones, efectos y textos ----------
const ZONAS = Object.keys(m.ZONAS_DATOS), COSAS = [...Object.keys(m.ITEMS), ...Object.keys(m.WEAPONS), ...Object.keys(m.EQUIPMENT)], MIS = new Set(Object.values(A).flatMap((a) => Object.keys(a.misiones ?? {}))), DIA = new Set(Object.values(A).flatMap((a) => Object.keys(a.dialogos ?? {}))), PER = new Set(Object.values(A).flatMap((a) => Object.keys(a.personajes ?? {}))), VOZ = new Set(Object.values(A).flatMap((a) => Object.keys(a.voces ?? {})));
const lee = new Map(), pone = new Set(m.MARCAS_DE_LA_CASA), empieza = new Set(), entero = (d, v, min = 1) => { if (v !== undefined && (!/^-?\d+(\.\d+)?$/.test(v) || Number(v) < min)) mal(d, `"${v}" tiene que ser un numero${min > 0 ? ` de ${min} en adelante` : ''}`); };
const MARCA = (d, x) => { if (!/^[a-z0-9_]+$/.test(x ?? '')) mal(d, 'una marca solo puede llevar minusculas sin acentos, numeros y _'); };
const DATO = {
  vencido: (d, [k]) => existe(d, 'el jefe', k, m.VENCIBLES), tiene: (d, [i, c]) => { existe(d, 'el objeto', i, COSAS); entero(d, c); }, monedas: (d, [c]) => entero(d, c ?? '?'), nivel: (d, [c]) => entero(d, c ?? '?'),
  visitada: (d, [z]) => existe(d, 'la zona', z, ZONAS), en: (d, [z]) => existe(d, 'la zona', z, ZONAS), marca: (d, [x]) => { MARCA(d, x); if (!lee.has(x)) lee.set(x, d); },
  empezada: (d, [i]) => existe(d, 'la mision', i, MIS), hecha: (d, [i]) => existe(d, 'la mision', i, MIS), por_recoger: (d, [k]) => existe(d, 'el custodio', k, m.VENCIBLES.slice(0, 3)),
  objetivo: (d, [i, c]) => { if (!existe(d, 'la mision', i, MIS)) return; const n = T.misiones[i]?.objetivos?.length ?? 0; if (!(Number(c) >= 1 && Number(c) <= n)) mal(d, `la mision ${i} tiene ${n} objetivos: escribe objetivo:${i}:1 a objetivo:${i}:${n}`); },
  mecanismo: (d, [z, k]) => { if (existe(d, 'la zona', z, ZONAS)) { const P = mundo[z].piezas.map((p) => p[0]); if (!P.includes(k) && !/^[A-Za-z]+\d+_\d+$/.test(k) && !Object.entries(T.cofres).some(([c, v]) => v.zona === z && (v.clave ?? c) === k)) mal(d, `no existe la pieza "${k}" en ${z}`); } },
};
const cond = (d, c) => { for (const x of lista(c)) for (let t of x.split(' o ')) { t = t.trim().replace(/^no /, '').trim(); const [k, ...a] = t.split(':'); if (!m.CONDICIONES[k]) mal(d, `no existe la condicion "${k}" (en "${x}").${parecida(k, Object.keys(m.CONDICIONES))} Mira la lista en VOCABULARIO.md`); else DATO[k]?.(d, a); } };
const OBRA = {
  dar: (d, [i, c]) => { existe(d, 'el objeto', i, COSAS); entero(d, c); }, quitar: (d, [i, c]) => { existe(d, 'el objeto', i, Object.keys(m.ITEMS)); entero(d, c); }, monedas: (d, [c]) => entero(d, c ?? '?', -1e6), exp: (d, [c]) => entero(d, c ?? '?'), puntos: (d, [c]) => entero(d, c ?? '?'),
  marca: (d, [x]) => { MARCA(d, x); pone.add(x); }, desmarca: (d, [x]) => MARCA(d, x), empieza: (d, [i]) => { if (existe(d, 'la mision', i, MIS)) { empieza.add(i); if (T.misiones[i] && !T.misiones[i].objetivos) mal(d, `la mision ${i} no tiene objetivos: empieza solo sirve con misiones de objetivos`); } },
  receta: (d, [i]) => existe(d, 'la receta', i, m.CRAFT_RECIPES.map((r) => r.id)), tienda: (d, [i]) => existe(d, 'la tienda', i, Object.keys(m.SHOPS)), viaje: (d, [z, x, y]) => { if (existe(d, 'la zona', z, ZONAS)) { entero(d, x ?? '?', -99); entero(d, y ?? '?', -99); } },
  aviso: (d, a) => { texto(d, a.join(':'), 90); }, nota: (d, a) => texto(d, a.join(':'), 260),
};
const efectos = (d, l) => l.forEach((e, i) => {
  const q = `${d}[${i}]`;
  if (typeof e === 'object' && e) { if (!e.si || !Array.isArray(e.haz)) mal(q, 'un grupo se escribe { "si": condicion, "haz": [efectos] }'); else { cond(q, e.si); efectos(q, e.haz); } return; }
  const [k, ...a] = String(e).split(':');
  if (!m.EFECTOS[k]) mal(q, `no existe el efecto "${k}".${parecida(k, Object.keys(m.EFECTOS))} Mira la lista en VOCABULARIO.md`); else OBRA[k]?.(q, a);
});
const HUECOS = ['monedas', 'tengo', 'nivel', 'hechas', 'llevas', 'cantidad'];
function texto(d, t, max) {
  if (/[<>]/.test(t)) mal(d, 'los textos no pueden llevar < ni >');
  if (/"/.test(t)) mal(d, 'usa « » y no comillas rectas');
  const limpio = t.replace(/\[\[q:([^:\]]+):([^\]]+)\]\]/g, (_, id, x) => { if (id !== '') existe(d, 'la mision', id, MIS); return x; });
  if (/\[\[|\]\]/.test(limpio)) mal(d, 'un resalte se escribe [[q:id_de_la_mision:palabras]]');
  for (const [, k] of t.matchAll(/\{(\w*)[^}]*\}/g)) existe(d, 'el hueco', k, HUECOS);
  if (limpio.length > max) mal(d, `es demasiado largo: ${limpio.length} letras y caben ${max}. Acortalo o partelo en dos`);
  return limpio;
}
const segun = (d, v, mira) => {
  if (typeof v === 'string') return mira(d, v);
  v.forEach((x, i) => { if (typeof x?.pon !== 'string') mal(`${d}[${i}]`, 'cada entrada se escribe { "si": condicion, "pon": "..." }'); else { if (x.si !== undefined) cond(`${d}[${i}]`, x.si); mira(`${d}[${i}]`, x.pon); if (x.si === undefined && i < v.length - 1) mal(`${d}[${i}]`, 'sin "si" siempre se cumple, asi que las de debajo nunca salen: ponla la ultima'); } });
  if (v.at(-1)?.si !== undefined) mal(d, 'la ultima entrada no puede llevar "si": es la que sale cuando no se cumple ninguna');
};
const sinPrefijoDibujo = (tipo, nombre) => tipo === 'retrato' && nombre.startsWith('portrait_') ? nombre.slice('portrait_'.length) : tipo === 'personaje' && nombre.startsWith('npc_') ? nombre.slice('npc_'.length) : nombre;
const rutaDibujo = (f, tipo = '') => {
  if (typeof f !== 'string' || !f) return null;
  if (/[\\/]/.test(f) || /\.(png|jpe?g|webp|gif)$/i.test(f)) return f;
  const mapas = tipo ? [DIBUJOS[tipo]] : [DIBUJOS.retrato, DIBUJOS.personaje, DIBUJOS.icono];
  for (const m of mapas) if (m?.[f]) return m[f];
  const corto = sinPrefijoDibujo(tipo, f);
  for (const m of mapas) if (m?.[corto]) return m[corto];
  return null;
};
const IMG = (d, f, tipo = '') => {
  const ruta = rutaDibujo(f, tipo), t = tipo || 'TIPO';
  const nombre = typeof f === 'string' ? sinPrefijoDibujo(tipo, /[\\/]/.test(f) ? f.split('/').pop().replace(/\.[^.]+$/, '') : f) : '?';
  const arreglo = `Arreglo: anade el dibujo con: python3 -I tools/contenido/dibujo.py ${t} ${nombre} archivo.png (o corrige su ruta en contenido/dibujos.json)`;
  if (!ruta) { mal(d, `no existe el dibujo nombrado "${f}". ${arreglo}`); return; }
  if (!fs.existsSync(R + '/' + ruta)) mal(d, `no existe la imagen ${ruta}. ${arreglo}`);
};
const GESTOS = ['solemne', 'serio', 'cauteloso', 'inquieto', 'severo', 'reverente'];

for (const s of ['armas', 'equipos', 'objetos']) for (const [id, x] of Object.entries(OB?.[s] ?? {})) {
  if (typeof x?.icon !== 'string' || !x.icon) mal(`objetos.json › ${s} › ${id}`, 'falta el "icon" del dibujo. Arreglo: pon "icon": "assets/icons/..." o el nombre de un dibujo de contenido/dibujos.json');
  else if (x.icon.trim() === 'PENDIENTE') { /* el aviso de PENDIENTE ya lo da buscaPendientes */ }
  else IMG(`objetos.json › ${s} › ${id} › icon`, x.icon, 'icono');
}
for (const id in T.voces) { const d = DE['voces' + id]; texto(d, T.voces[id].nombre, 40); if (T.voces[id].retrato) IMG(d, T.voces[id].retrato, 'retrato'); }
const usados = new Set();
for (const id in T.dialogos) {
  const x = T.dialogos[id], d = DE['dialogos' + id];
  if (x.avisaNivel) existe(d + ' › avisaNivel', 'el custodio', x.avisaNivel, m.VENCIBLES.slice(0, 3));
  if (!x.lineas.length) mal(d, 'necesita al menos una linea');
  x.lineas.forEach((l, i) => {
    const q = `${d} › lineas[${i}]`; if (!forma(q, l, 'linea')) return;
    existe(q, 'la voz', l.quien, VOZ); if (l.gesto) existe(q, 'el gesto', l.gesto, GESTOS);
    const t = texto(q, l.texto, 340), n = t.split(/\s+/).length; if (n > 55) mal(q, `tiene ${n} palabras y el maximo es 55. Partela en dos lineas`);
    if (l.quien === 'sela' && /\b(vosotr[oa]s|vuestr[oa]s?|sois|estáis|tenéis|habéis|queréis|podéis)\b/i.test(t)) mal(q, 'Sela habla de «ustedes», nunca de «vosotros»');
  });
  x.opciones.forEach((o, i) => opcion(`${d} › opciones[${i}]`, o));
  if (!x.opciones.some((o) => o.si === undefined && !o.exige)) mal(d, 'hace falta al menos una opcion sin "si" y sin "exige", para que siempre se pueda seguir o salir');
}
function opcion(q, o) {
    if (!forma(q, o, 'opcion')) return;
    texto(q, o.texto, 100); if (o.si !== undefined) cond(q + ' › si', o.si);
    if (o.exige) { if (o.exige.cond === undefined || typeof o.exige.aviso !== 'string') mal(q + ' › exige', 'se escribe { "cond": condicion, "aviso": "texto" }'); else { cond(q + ' › exige', o.exige.cond); texto(q + ' › exige', o.exige.aviso, 90); } }
    if (o.haz) efectos(q + ' › haz', o.haz);
    const cobra = (o.haz ?? []).map((e) => /^quitar:([^:]+)(?::(\d+))?/.exec(e) ?? /^(monedas):-(\d+)/.exec(e)).filter(Boolean), mira = JSON.stringify([o.si, o.exige?.cond]);
    for (const [, x, c] of cobra) if (!mira.includes(x)) ojo(q, `se lleva ${c ?? 1} de ${x} sin comprobar que los tiene: añade "exige": { "cond": "${x === 'monedas' ? `monedas:${c}` : `tiene:${x}:${c ?? 1}`}", "aviso": "..." }`);
    if (o.va) { if (existe(q + ' › va', 'el dialogo', o.va, DIA)) usados.add(o.va); if (o.haz?.some((e) => /^(viaje|tienda|recarga|final)\b/.test(e))) mal(q, 'una opcion con viaje, tienda, recarga o final no puede llevar "va"'); }
}
for (const f in A) {
  const a = A[f].amplia, d = `historia/${f} › amplia`; if (!a || !forma(d, a, 'amplia')) continue;
  for (const id in a.personajes ?? {}) { const q = `${d} › personajes › ${id}`; if (!existe(q, 'el personaje', id, PER)) continue; if (!Array.isArray(a.personajes[id])) { mal(q, 'es una lista de { "si": condicion, "pon": "dialogo" }'); continue; }
    a.personajes[id].forEach((x, i) => { if (x?.si === undefined || typeof x.pon !== 'string') mal(`${q}[${i}]`, 'cada entrada lleva "si" y "pon"'); else { cond(`${q}[${i}]`, x.si); if (existe(`${q}[${i}]`, 'el dialogo', x.pon, DIA)) usados.add(x.pon); } }); }
  for (const id in a.dialogos ?? {}) { const q = `${d} › dialogos › ${id}`; if (!existe(q, 'el dialogo', id, DIA)) continue; if (!Array.isArray(a.dialogos[id])) mal(q, 'es una lista de opciones'); else a.dialogos[id].forEach((o, i) => opcion(`${q}[${i}]`, o)); }
}
// las reglas de sitio valen para lo nuevo: los archivos 00 a 09 son los del juego de siempre, con su decorado hecho en codigo
const FIJO = (s, id) => /historia\/0\d_/.test(DE[s + id] ?? '');
const NUEVO = (z) => { const en = (s) => Object.entries(T[s]).filter(([, v]) => v.zona === z), R = en('rivales'), C = en('cofres');
  return [...en('salidas').map(([, p]) => ['la salida a ' + p.a, p.x, p.z, 3.2]), ...mundo[z].cosas.filter((c) => !C.some(([k, v]) => (v.clave ?? k) === c[0])).map((c) => [c[0], c[1], c[2], 2.4]), ...C.map(([k, v]) => [k, v.x, v.z, 2.4]),
    ...mundo[z].guardia.filter((g) => !R.some(([, v]) => Math.hypot(v.x - g[0], v.z - g[1]) < 0.2)).map((g) => ['un rival', g[0], g[1], 2.5]), ...R.map(([k, v]) => ['el rival ' + k, v.x, v.z, 2.5]), ...mundo[z].piezas.map((p) => ['la pieza ' + p[0], p[1], p[2], 1.9])]; };
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
/** comprueba que en ese punto se puede estar y no estorba; si no, propone el mas cercano */
const sitio = (d, s, id, v, extra = []) => {
  const O = [...NUEVO(v.zona).filter((o) => !(o[1] === v.x && o[2] === v.z)), ...Object.entries(T.personajes).filter(([k, p]) => p.zona === v.zona && !(s === 'personajes' && k === id)).map(([k, p]) => [k, p.x, p.z, 2.4]), ...extra], L = mundo[v.zona].libres;
  const vale = (p) => L.some((l) => dist(l, p) <= 0.9) && O.every(([, a, b, r]) => dist(p, [a, b]) >= r); if (vale([v.x, v.z])) return;
  const estorba = O.find(([, a, b, r]) => dist([v.x, v.z], [a, b]) < r), cerca = L.filter(vale).sort((a, b) => dist(a, [v.x, v.z]) - dist(b, [v.x, v.z]))[0];
  mal(d, `en x ${v.x}, z ${v.z} ${estorba ? 'esta demasiado cerca de ' + estorba[0] : 'no hay suelo libre'}. El sitio bueno mas cercano es "x": ${cerca[0]}, "z": ${cerca[1]}`);
};
for (const s of ['rivales', 'cofres', 'salidas']) for (const id in T[s]) {
  const v = T[s][id], d = DE[s + id]; if (!existe(d + ' › zona', 'la zona', v.zona, ZONAS)) { delete T[s][id]; continue; }
  if (v.aparece !== undefined) cond(d + ' › aparece', v.aparece); if (v.vacio !== undefined) cond(d + ' › vacio', v.vacio); if (v.abre !== undefined) cond(d + ' › abre', v.abre); if (typeof v.etiqueta === 'string') texto(d + ' › etiqueta', v.etiqueta, 60);
  if (s === 'rivales') { existe(d + ' › tipo', 'el rival', v.tipo, Object.keys(m.ENEMY_ARCHETYPES)); if (m.ENEMY_ARCHETYPES[v.tipo]?.isBoss || /_(blanca|brasas|pendulo)$/.test(v.tipo)) mal(d, `${v.tipo} es un jefe: solo vive en su sala`); }
  if (s === 'cofres') existe(d + ' › objeto', 'el objeto', v.objeto, Object.keys(m.ITEMS));
  if (s === 'salidas') { existe(d + ' › a', 'la zona', v.a, ZONAS); if (v.luz && !/^#[0-9a-f]{6}$/.test(v.luz)) mal(d + ' › luz', 'el color se escribe como #72e0ee'); if (v.pide) segun(d + ' › pide', v.pide, (q, t) => t && existe(q, 'el objeto', t, Object.keys(m.ITEMS))); if (v.cerrado) segun(d + ' › cerrado', v.cerrado, (q, t) => texto(q, t, 110)); if (v.pide && !v.cerrado) mal(d, 'si pide un objeto necesita "cerrado": lo que se lee cuando no se tiene'); }
}
for (const s of ['rivales', 'cofres']) for (const id in T[s]) if (!FIJO(s, id)) sitio(DE[s + id], s, id, T[s][id], s === 'rivales' ? [['la entrada de la zona', ...mundo[T[s][id].zona].entra, 6]] : []);
const HAY = Object.fromEntries(ZONAS.map((z) => { const h = { ...mundo[z].rivales }; for (const r of Object.values(T.rivales)) if (r.zona === z) h[r.tipo] ??= 1; return [z, h]; }));
for (const id in T.personajes) {
  const x = T.personajes[id], d = DE['personajes' + id];
  segun(d + ' › etiqueta', x.etiqueta, (q, t) => texto(q, t, 60)); segun(d + ' › dialogo', x.dialogo, (q, t) => { if (existe(q, 'el dialogo', t, DIA)) usados.add(t); });
  if (x.aparece !== undefined) cond(d + ' › aparece', x.aparece);
  if (x.imagen) IMG(d, x.imagen, 'personaje'); if (x.soporte) existe(d + ' › soporte', 'el soporte', x.soporte, ['tablon']);
  if (!existe(d + ' › zona', 'la zona', x.zona, ZONAS) || FIJO('personajes', id)) continue;
  if (!x.imagen && !x.soporte) mal(d, 'no se veria nada: pon "imagen" si es una persona o "soporte": "tablon" si es un letrero');
  sitio(d, 'personajes', id, x);
}
for (const id of Object.keys(T.dialogos)) if (!usados.has(id)) ojo(DE['dialogos' + id], 'nadie lleva a este dialogo');
const SITIOS = new Set([...PER, ...Object.entries(T.cofres).map(([k, v]) => v.clave ?? k), ...Object.values(mundo).flatMap((z) => z.cosas.map((c) => c[0]))]);
for (const id in T.misiones) {
  const x = T.misiones[id], d = DE['misiones' + id];
  existe(d + ' › tipo', 'el tipo', x.tipo, ['principal', 'secundaria']); existe(d + ' › zona', 'la zona', x.zona, ZONAS);
  texto(d + ' › titulo', x.titulo, 44); texto(d + ' › resumen', x.resumen, 95); texto(d + ' › descripcion', x.descripcion, 330);
  for (const k of ['senala', 'tambienSenala']) if (x[k]) existe(`${d} › ${k}`, 'el personaje o sitio', x[k], SITIOS);
  if (x.jefe) existe(d + ' › jefe', 'el custodio', x.jefe, m.VENCIBLES); if (x.disponible !== undefined) cond(d + ' › disponible', x.disponible); if (x.completa !== undefined) cond(d + ' › completa', x.completa); if (x.alCompletar) efectos(d + ' › alCompletar', x.alCompletar);
  if (Boolean(x.objetivos) === (x.completa !== undefined)) mal(d, 'lleva "objetivos" o lleva "completa" con "pasos", una de las dos formas');
  if (!x.objetivos && !x.pasos?.length) mal(d, 'sin objetivos necesita "pasos", para decir al jugador que hacer');
  x.pasos?.forEach((p, i) => { const q = `${d} › pasos[${i}]`; if (!forma(q, p, 'paso')) return; texto(q, p.texto, 180); if (p.si !== undefined) cond(q, p.si); if (p.cuenta) cond(q, p.cuenta); });
  if (x.pasos && x.pasos.at(-1)?.si !== undefined) mal(d + ' › pasos', 'el ultimo paso no puede llevar "si"');
  if (x.objetivos && !x.objetivos.length) mal(d + ' › objetivos', 'necesita al menos uno');
  x.objetivos?.forEach((o, i) => {
    const q = `${d} › objetivos[${i}]`; if (!forma(q, o, 'objetivo')) return; texto(q, o.texto, 160); if (o.zona) existe(q + ' › zona', 'la zona', o.zona, ZONAS);
    const K = ['derrotar', 'hablar', 'reunir', 'llegar', 'cumplir'].filter((k) => k in o); if (K.length !== 1) mal(q, `lleva uno y solo uno de: derrotar, hablar, reunir, llegar, cumplir (tiene ${K.length})`);
    if (o.cantidad !== undefined && !(Number.isInteger(o.cantidad) && o.cantidad >= 1 && o.cantidad <= 60)) mal(q + ' › cantidad', 'tiene que ser un numero entero de 1 a 60');
    if ((o.cantidad ?? 1) > 1 && !o.texto.includes('{llevas}')) ojo(q, 'conviene enseñar la cuenta: añade ({llevas}/{cantidad}) al texto');
    if (o.derrotar) { if (o.derrotar !== 'cualquiera') existe(q + ' › derrotar', 'el rival', o.derrotar, Object.keys(m.ENEMY_ARCHETYPES)); const Z = o.zona ? [o.zona] : ZONAS; if (mundo[Z[0]] && m.ENEMY_ARCHETYPES[o.derrotar] && !Z.some((z) => HAY[z][o.derrotar])) mal(q, `en ${o.zona ?? 'ninguna zona'} no hay ${o.derrotar}. Alli hay: ${Object.keys(HAY[Z[0]]).join(', ') || 'nadie'}. Sale en: ${ZONAS.filter((z) => HAY[z][o.derrotar]).join(', ') || 'ningun sitio'}`); }
    if (o.hablar) existe(q + ' › hablar', 'el personaje', o.hablar, PER); if (o.reunir) existe(q + ' › reunir', 'el objeto', o.reunir, COSAS); if (o.llegar) existe(q + ' › llegar', 'la zona', o.llegar, ZONAS); if (o.cumplir !== undefined) cond(q + ' › cumplir', o.cumplir);
  });
}
for (const id in T.misiones) if (T.misiones[id].objetivos && T.misiones[id].disponible === undefined && !empieza.has(id)) mal(DE['misiones' + id], `nadie la pone en marcha: añade "disponible" o el efecto "empieza:${id}" en una opcion de dialogo`);
for (const id in T.misiones) if (T.misiones[id].objetivos && T.misiones[id].disponible !== undefined && empieza.has(id)) ojo(DE['misiones' + id], 'lleva "disponible" y tambien "empieza": con "disponible" se pone en marcha sola antes de hablar con nadie. Quita "disponible" si tiene que empezar en la conversacion');
for (const [x, d] of lee) if (!pone.has(x)) mal(d, `se pregunta por la marca "${x}" pero nadie la pone.${parecida(x, pone)} Se pone con el efecto "marca:${x}"`);
for (const x of pone) if (!lee.has(x) && !m.MARCAS_DE_LA_CASA.includes(x)) ojo('marca ' + x, 'se pone pero nadie pregunta por ella');
for (const k in m.FINALES) {
  if (m.FINALES[k].si !== undefined) cond('finales.json › ' + k, m.FINALES[k].si);
  (m.FINALES[k].paginas ?? []).forEach((x, i) => {
    if (!x.variante) return;
    const q = `finales.json › ${k} › paginas[${i}].variante`;
    cond(q, x.variante.si);
    texto(q, x.variante.texto, 360);
  });
}
if (errores.length) fin();

// ---------- 4. jugar las misiones ----------
const copia = (p) => structuredClone(p);
/** cambia la partida lo justo para que se cumpla la condicion, como haria quien juega */
const fuerza = (p, c) => { for (const f of m.piezas(c)) { if (f.some((t) => m.cumple(p, t))) continue; const t = f.find((x) => !x.startsWith('no ')) ?? f[0], no = t.startsWith('no '), [k, a, b] = t.replace(/^no /, '').split(':'); if (no) { if (k === 'tiene') p.inventory[a] = 0; else if (k === 'monedas') p.coins = 0; else if (k === 'marca') m.aplica(p, ['desmarca:' + a]); else return false; continue; }
  if (k === 'vencido') { if (a in p.bossesDefeated) p.bossesDefeated[a] = true; else p.subjefesVencidos[a] = true; } else if (k === 'tiene') m.aplica(p, [`dar:${a}:${b ?? 1}`]); else if (k === 'monedas') p.coins = Math.max(p.coins, +a); else if (k === 'nivel') p.level = Math.max(p.level, +a); else if (k === 'visitada') p.discoveredRooms.push(a); else if (k === 'en') p.zone = a; else if (k === 'marca') m.aplica(p, ['marca:' + a]); else if (k === 'mecanismo') p.mazmorras.push(`${a}:${b}`); else if (k === 'hecha') p.misionesHechas.push(a); else if (k === 'por_recoger') p.pendingBossDrops.push({ custodian: a }); else return false; } return true; };
/** recorre una conversacion con las opciones que de verdad se ven; devuelve la partida al terminar, si se llega a donde se busca */
const charla = (p0, nodo, busca, vistos = new Set()) => { if (vistos.has(nodo)) return null; vistos.add(nodo); for (const o of m.DIALOGOS[nodo]?.opciones ?? []) { if (!m.cumple(p0, o.si) || (o.exige && !m.cumple(p0, o.exige.cond))) continue; const p = copia(p0); m.aplica(p, o.haz); if (busca(o, p)) return p; if (o.va) { const r = charla(p, o.va, busca, vistos); if (r) return r; } } return null; };
const informe = [];
for (const id in m.MISIONES) {
  const x = m.MISIONES[id], d = DE['misiones' + id]; if (!x.objetivos) continue;
  let p = m.createDefaultProgress(), pide = '';
  if (x.disponible !== undefined) { if (!fuerza(p, x.disponible)) { ojo(d, 'no se pudo preparar la partida para probarla'); continue; } } else {
    let q = null;
    for (const [k, c] of Object.entries(m.PERSONAJES)) for (const v of [undefined, ...(Array.isArray(c.dialogo) ? c.dialogo.map((y) => y.si) : [])]) { if (q) break; const t = copia(p); if (c.aparece !== undefined && !fuerza(t, c.aparece)) continue; if (v !== undefined && !fuerza(t, v)) continue; t.zone = c.zona; q = charla(t, m.segun(t, c.dialogo), (_o, r) => id in r.misionPasos); if (q) pide = ` · la da ${k}${v ? ' (con ' + lista(v).join(' y ') + ')' : ''}`; }
    if (!q) { mal(d, `no hay forma de empezarla: ninguna conversacion llega al efecto "empieza:${id}"`); continue; } p = q;
  }
  m.sucede(p, m.MISIONES, { que: 'mira' }); let va = true, veces = 0;
  while (va && !p.misionesHechas.includes(id) && (p.misionPasos[id]?.paso ?? 0) < x.objetivos.length && veces++ < 40) {
    const i = p.misionPasos[id]?.paso ?? 0, o = x.objetivos[i], q = `${d} › objetivos[${i}]`;
    if (o.derrotar) { const z = o.zona ?? ZONAS.find((k) => o.derrotar === 'cualquiera' ? Object.keys(HAY[k]).length : HAY[k][o.derrotar]); p.zone = z; const tipo = o.derrotar === 'cualquiera' ? Object.keys(HAY[z])[0] : o.derrotar; if (!tipo) { mal(q, `en ${z} no hay rivales`); va = false; break; } for (let k = 0; k < (o.cantidad ?? 1); k++) m.sucede(p, m.MISIONES, { que: 'derrota', tipo, zona: z }); }
    else if (o.hablar) {
      const c = m.PERSONAJES[o.hablar]; p.zone = c.zona;
      if (!m.cumple(p, c.aparece)) { mal(q, `en ese momento ${o.hablar} no esta: su "aparece" no se cumple`); va = false; break; }
      const nodo = m.segun(p, c.dialogo), r = charla(p, nodo, (y) => !y.va && !y.aplaza); if (!r) { mal(q, `la conversacion ${nodo} no tiene un final que valga: alguna opcion tiene que terminar sin "va" y sin "aplaza"`); va = false; break; }
      if (!Array.isArray(c.dialogo) || !c.dialogo.some((y) => lista(y.si ?? []).some((t) => t.includes(`objetivo:${id}:${i + 1}`)))) ojo(q, `${o.hablar} no dice nada propio en este objetivo: en su "dialogo" añade { "si": "objetivo:${id}:${i + 1}", "pon": "..." } al principio`);
      p = r; m.sucede(p, m.MISIONES, { que: 'habla', id: o.hablar });
    } else if (o.reunir) { m.aplica(p, [`dar:${o.reunir}:${o.cantidad ?? 1}`]); m.sucede(p, m.MISIONES, { que: 'mira' }); } else if (o.llegar) { p.zone = o.llegar; m.sucede(p, m.MISIONES, { que: 'mira' }); } else { if (!fuerza(p, o.cumplir)) { ojo(q, 'no se pudo probar este objetivo'); va = false; break; } m.sucede(p, m.MISIONES, { que: 'mira' }); }
    if ((p.misionPasos[id]?.paso ?? 0) === i) { mal(q, 'al jugarlo no avanza'); va = false; }
  }
  if (!va) continue;
  const s = m.cierra(p, id, x); informe.push(`${id}: se empieza y se termina, ${x.objetivos.length} objetivos${pide} · da ${[...(x.alCompletar ?? []).filter((e) => typeof e === 'string' && /^(dar|monedas|exp)/.test(e)), ...(x.alCompletar?.some((e) => /^exp/.test(e)) || x.tipo === 'principal' ? [] : ['exp:' + s.find((y) => y.que === 'exp')?.cantidad])].join(', ') || 'nada'}`);
}

// ---------- 5. salida ----------
if (orden === 'lee') {
  const f = Object.keys(A).find((k) => k.startsWith(que ?? '?')); if (!f) { console.log('Archivos: ' + Object.keys(A).join(', ')); process.exit(1); }
  const a = A[f], c = (v) => (v === undefined ? '' : ` {${lista(v).join(' y ')}}`), ef = (h) => (h?.length ? ' => ' + h.map((e) => (typeof e === 'string' ? e : `si ${lista(e.si).join(' y ')}: ${e.haz.join(', ')}`)).join(' | ') : ''), sg = (v) => (typeof v === 'string' ? v : v.map((y) => y.pon + c(y.si)).join(' / '));
  for (const [id, x] of Object.entries(a.misiones ?? {})) { console.log(`MISION ${id} «${x.titulo}» ${x.tipo}, ${x.zona}${c(x.disponible)}\n  ${x.resumen}\n  ${x.descripcion}`); (x.objetivos ?? x.pasos).forEach((o, i) => console.log(`  ${i + 1}. ${Object.entries(o).filter(([k]) => k !== 'texto').map(([k, v]) => k + ' ' + lista(v).join(' y ')).join(', ')} — ${o.texto}`)); console.log('  al terminar' + ef(x.alCompletar)); }
  for (const [id, x] of Object.entries(a.personajes ?? {})) console.log(`PERSONAJE ${id} en ${x.zona} (${x.x}, ${x.z})${c(x.aparece)}: ${sg(x.dialogo)}`);
  for (const s of ['rivales', 'cofres', 'salidas']) for (const [id, v] of Object.entries(a[s] ?? {})) console.log(`${s.toUpperCase()} ${id}: ${Object.entries(v).map(([k, y]) => k + ' ' + (typeof y === 'object' ? sg(y) : y)).join(', ')}`);
  const op = (L) => { for (const o of L) console.log(`   > ${o.texto}${c(o.si)}${o.exige ? ' [exige ' + lista(o.exige.cond).join(' y ') + ']' : ''}${ef(o.haz)}${o.aplaza ? ' (aplaza)' : ''}${o.va ? ' -> ' + o.va : ''}`); };
  for (const [id, L] of Object.entries(a.amplia?.personajes ?? {})) console.log(`AMPLIA a ${id}: ${sg(L)}`);
  for (const [id, L] of Object.entries(a.amplia?.dialogos ?? {})) { console.log(`AMPLIA el dialogo ${id}`); op(L); }
  for (const [id, x] of Object.entries(a.dialogos ?? {})) { console.log(`— ${id}`); for (const l of x.lineas) console.log(`  ${l.quien}: ${l.texto}`); op(x.opciones); }
}
fs.writeFileSync(R + '/contenido/VOCABULARIO.md', vocabulario(m, mundo, T, NUEVO, HAY));
const avisosIdiomas = revisaIdiomas();
if (avisosIdiomas.length) {
  const faltan = avisosIdiomas.filter((a) => a.includes('falta la traducción')).length;
  ojo('idiomas', `${faltan} textos sin traducir al inglés y ${avisosIdiomas.length - faltan} avisos más (ejecuta node tools/contenido/idiomas.mjs revisa)`);
}
console.log(`${Object.keys(A).length} archivos · ${Object.keys(T.misiones).length} misiones · ${Object.keys(T.personajes).length} personajes · ${Object.keys(T.dialogos).length} dialogos · ${Object.keys(T.rivales).length} rivales · ${Object.keys(T.cofres).length} cofres · ${Object.keys(T.salidas).length} salidas`);
if (informe.length) console.log('MISIONES JUGADAS\n' + informe.map((x) => '  ' + x).join('\n'));
fin();
