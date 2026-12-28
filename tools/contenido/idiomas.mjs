// Traducciones: extrae lo que falta, aplica una traducción y revisa la que hay.
//   node tools/contenido/idiomas.mjs extrae
//   node tools/contenido/idiomas.mjs aplica traduccion.json
//   node tools/contenido/idiomas.mjs revisa
import fs from 'fs'; import path from 'path';
const R = path.resolve(import.meta.dirname, '../..');
const DIR = R + '/contenido/idiomas', EN = DIR + '/en';

const CAMPOS = ['name', 'description', 'passive', 'popupCategory', 'weaknessLabel', 'titulo', 'subtitulo', 'resumen', 'descripcion', 'frase', 'texto', 'nextAction', 'cerrado', 'greeting', 'etiqueta', 'nombre', 'aviso', 'custodianTitle', 'weaponAttackName'];
const LISTAS_TEXTO = ['phaseNames', 'parrafos'];
const LISTAS_EFECTO = ['haz', 'alCompletar'];
const MAX_CAMPO = {
  titulo: 60, subtitulo: 80, resumen: 110, descripcion: 360, texto: 360, frase: 200, etiqueta: 120,
  aviso: 110, name: 80, nombre: 50, description: 360, passive: 360, nextAction: 360, cerrado: 360,
  greeting: 200, popupCategory: 50, weaknessLabel: 40, custodianTitle: 90, weaponAttackName: 90,
  phaseNames: 90, parrafos: 360,
};

export function archivosContenido() {
  const L = [];
  for (const f of ['objetos.json', 'enemigos.json', 'finales.json', 'zonas.json']) if (fs.existsSync(R + '/contenido/' + f)) L.push({ nombre: f, ruta: R + '/contenido/' + f });
  const H = R + '/contenido/historia';
  if (fs.existsSync(H)) for (const f of fs.readdirSync(H).filter((x) => /^[a-z0-9_]+\.json$/.test(x)).sort()) L.push({ nombre: f, ruta: H + '/' + f });
  return L;
}

/** Recorre un JSON y devuelve [{ ruta, texto, max }] de todos los textos visibles traducibles */
export function extraeContenido(obj) {
  const out = [];
  const esEfecto = (t) => /^(nota|aviso):/.test(t);
  const rec = (v, ruta, padreClave) => {
    const ultima = ruta[ruta.length - 1] ?? '';
    const campo = /^\d+$/.test(ultima) ? padreClave : ultima;
    if (typeof v === 'string') {
      const enListaTexto = LISTAS_TEXTO.includes(padreClave) && /^\d+$/.test(ultima);
      const esEtiquetaPon = ultima === 'pon' && ruta.includes('etiqueta');
      const ef = LISTAS_EFECTO.includes(padreClave) && /^\d+$/.test(ultima) && esEfecto(v);
      if (CAMPOS.includes(campo) || enListaTexto || esEtiquetaPon || ef) {
        const max = ef ? 280 : (MAX_CAMPO[campo] ?? MAX_CAMPO[ultima] ?? 360);
        out.push({ ruta: ruta.join('.'), texto: v, max });
      }
      return;
    }
    if (Array.isArray(v)) { v.forEach((x, i) => rec(x, [...ruta, String(i)], padreClave)); return; }
    if (v && typeof v === 'object') for (const k of Object.keys(v)) rec(v[k], [...ruta, k], k);
  };
  rec(obj, [], '');
  return out;
}

function leeJson(f, def = {}) { try { return JSON.parse(fs.readFileSync(f, 'utf8')); } catch { return def; } }
function escribeJson(f, o) { fs.mkdirSync(path.dirname(f), { recursive: true }); fs.writeFileSync(f, JSON.stringify(o, null, 2) + '\n'); }

const CONTEXTO = { html: 'index.html', menu: 'menú', sistema: 'menú › Sistema', tienda: 'tienda', dialogo: 'diálogo', finales: 'finales', tutorial: 'tutorial', controles: 'controles', mapa: 'mapa', hud: 'HUD', recetas: 'Forja', hechizos: 'habilidades', combos: 'combos', objetos_ui: 'objetos', estados: 'estados', progreso: 'progreso', principal: 'juego' };
export function maxInterfaz(es) {
  const visible = es.replace(/<[^>]*>/g, '').replace(/\{[^}]*\}/g, 'x');
  return Math.max(60, Math.ceil(visible.length * 1.7 + (es.length - visible.length) * 0.5));
}
export function contextoInterfaz(key) { const z = key.split('.')[0]; return `${CONTEXTO[z] ?? z} (${key})`; }

export function extrae() {
  const es = leeJson(DIR + '/es.json', {});
  const enInterfaz = leeJson(EN + '/interfaz.json', {});
  const pendiente = {};
  for (const [clave, texto] of Object.entries(es)) {
    if (typeof texto !== 'string' || enInterfaz[clave] !== undefined) continue;
    pendiente[clave] = { clave, es: texto, contexto: contextoInterfaz(clave), max: maxInterfaz(texto) };
  }
  for (const a of archivosContenido()) {
    const datos = leeJson(a.ruta, {});
    const mapa = leeJson(`${EN}/${a.nombre}`, {});
    for (const x of extraeContenido(datos)) {
      if (mapa[x.ruta] !== undefined) continue;
      const clave = `contenido/${a.nombre}:${x.ruta}`;
      pendiente[clave] = { clave, es: x.texto, contexto: `contenido/${a.nombre} › ${x.ruta}`, max: x.max, archivo: a.nombre, ruta: x.ruta };
    }
  }
  escribeJson(DIR + '/pendiente_en.json', pendiente);
  return Object.keys(pendiente).length;
}

export async function aplica(archivo) {
  const datos = leeJson(path.resolve(archivo), null);
  if (!datos || typeof datos !== 'object') throw new Error('No se pudo leer la traducción: ' + archivo);
  const es = leeJson(DIR + '/es.json', {});
  const enInterfaz = leeJson(EN + '/interfaz.json', {});
  const mapas = new Map();
  let n = 0;
  const mete = (clave, valor) => {
    if (valor && typeof valor === 'object') valor = valor.en ?? valor.texto ?? valor.traduccion ?? valor.es_nuevo;
    if (typeof valor !== 'string') return;
    if (clave.startsWith('contenido/')) {
      const tac = clave.slice('contenido/'.length), i = tac.indexOf(':');
      if (i < 0) return;
      const nombre = path.basename(tac.slice(0, i)), ruta = tac.slice(i + 1);
      if (!mapas.has(nombre)) mapas.set(nombre, leeJson(`${EN}/${nombre}`, {}));
      mapas.get(nombre)[ruta] = valor; n++;
    } else if (clave in es) {
      enInterfaz[clave] = valor; n++;
    } else if (clave.includes(':')) {
      const i = clave.indexOf(':');
      const nombre = path.basename(clave.slice(0, i)), ruta = clave.slice(i + 1);
      if (!mapas.has(nombre)) mapas.set(nombre, leeJson(`${EN}/${nombre}`, {}));
      mapas.get(nombre)[ruta] = valor; n++;
    } else {
      enInterfaz[clave] = valor; n++;
    }
  };
  for (const [k, v] of Object.entries(datos)) {
    if (k === 'interfaz' && v && typeof v === 'object') for (const [a, b] of Object.entries(v)) mete(a, b);
    else if (k === 'contenido' && v && typeof v === 'object') {
      for (const [arch, mapa] of Object.entries(v)) {
        const nombre = path.basename(arch);
        if (!mapas.has(nombre)) mapas.set(nombre, leeJson(`${EN}/${nombre}`, {}));
        for (const [ruta, texto] of Object.entries(mapa ?? {})) { mapas.get(nombre)[ruta] = texto; n++; }
      }
    } else if (k === 'pendiente' && v && typeof v === 'object') { /* formato pendiente no es traduccion */ }
    else mete(k, v);
  }
  escribeJson(EN + '/interfaz.json', enInterfaz);
  for (const [nombre, mapa] of mapas) escribeJson(`${EN}/${nombre}`, mapa);
  try { const { indice } = await import('./indice.mjs'); indice(); } catch { /* sin indice */ }
  return n;
}

const vars = (s) => [...String(s).matchAll(/\{(\w+)\}/g)].map((m) => m[1]).sort();
const etiquetas = (s) => [...String(s).matchAll(/<\/?([a-zA-Z][a-zA-Z0-9]*)\b[^>]*>/g)].map((m) => m[1].toLowerCase());
const visLen = (s) => String(s).replace(/<[^>]*>/g, '').replace(/\{[^}]*\}/g, 'x').length;

/** Devuelve avisos (nunca errores) sobre las traducciones inglesas */
export function revisaIdiomas() {
  const avisos = [];
  const es = leeJson(DIR + '/es.json', {});
  const en = leeJson(EN + '/interfaz.json', {});
  const compara = (donde, base, tr, max) => {
    const a = vars(base), b = vars(tr);
    if (a.join() !== b.join()) avisos.push(`${donde}: variables distintas (${a.join(', ') || 'ninguna'} → ${b.join(', ') || 'ninguna'})`);
    const ea = etiquetas(base), eb = etiquetas(tr);
    if (ea.join() !== eb.join()) avisos.push(`${donde}: etiquetas HTML distintas (${ea.join(', ') || 'ninguna'} → ${eb.join(', ') || 'ninguna'})`);
    if (max && visLen(tr) > max) avisos.push(`${donde}: texto demasiado largo (${visLen(tr)} > ${max})`);
  };
  for (const k of Object.keys(es)) if (en[k] === undefined) avisos.push(`interfaz: falta la traducción de "${k}"`);
  for (const k of Object.keys(en)) if (es[k] === undefined) avisos.push(`interfaz: sobra la clave "${k}"`);
  for (const k of Object.keys(es)) if (en[k] !== undefined) compara(`interfaz › ${k}`, es[k], en[k], maxInterfaz(es[k]));
  for (const a of archivosContenido()) {
    const datos = leeJson(a.ruta, {});
    const esperado = extraeContenido(datos);
    const mapa = leeJson(`${EN}/${a.nombre}`, {});
    const rutas = new Map(esperado.map((x) => [x.ruta, x]));
    for (const x of esperado) {
      const tr = mapa[x.ruta];
      if (tr === undefined) avisos.push(`${a.nombre}: falta la traducción de "${x.ruta}"`);
      else compara(`${a.nombre} › ${x.ruta}`, x.texto, tr, x.max);
    }
    for (const k of Object.keys(mapa)) if (!rutas.has(k)) avisos.push(`${a.nombre}: sobra la ruta "${k}"`);
  }
  return avisos;
}

if (process.argv[1] === import.meta.filename) {
  const [cmd = 'revisa', arg] = process.argv.slice(2);
  if (cmd === 'extrae') {
    const n = extrae();
    console.log(`pendiente_en.json: ${n} textos por traducir`);
  } else if (cmd === 'aplica') {
    if (!arg) { console.log('Uso: node tools/contenido/idiomas.mjs aplica ARCHIVO.json'); process.exit(1); }
    const n = await aplica(arg);
    console.log(`aplicadas ${n} traducciones`);
  } else if (cmd === 'revisa') {
    const avisos = revisaIdiomas();
    const cuenta = { faltan: 0, sobran: 0, vars: 0, tags: 0, largo: 0, otros: 0 };
    for (const a of avisos) {
      if (a.includes('falta la traducción')) cuenta.faltan++;
      else if (a.includes('sobra la')) cuenta.sobran++;
      else if (a.includes('variables distintas')) cuenta.vars++;
      else if (a.includes('etiquetas HTML distintas')) cuenta.tags++;
      else if (a.includes('demasiado largo')) cuenta.largo++;
      else cuenta.otros++;
    }
    if (avisos.length) console.log(`IDIOMAS: ${avisos.length} avisos · faltan ${cuenta.faltan} · sobran ${cuenta.sobran} · variables ${cuenta.vars} · etiquetas ${cuenta.tags} · largos ${cuenta.largo}\n` + avisos.slice(0, 25).map((a) => '  - ' + a).join('\n') + (avisos.length > 25 ? `\n  ... y ${avisos.length - 25} más` : ''));
    else console.log('IDIOMAS: BIEN');
  } else console.log('Uso: node tools/contenido/idiomas.mjs extrae | aplica ARCHIVO.json | revisa');
}
