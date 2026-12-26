// Medidas, iconos y botones que comparten las pantallas del borrador
import { psGlyph } from '../../src/ui/glyphs';
export const A = 'prueba/menus/', $ = <T extends HTMLElement>(s: string) => document.querySelector<T>('#esc ' + s), esc = () => document.getElementById('esc')!;
export const medidas = { w: 0, h: 0, p: 3, g: 2, s: 4 };
/** El escenario es 16:9. Textos a escala continua (--u); marcos, iconos y Sela, a pixel entero */
export function mide() {
  const m = document.getElementById('marco')!, W = m.clientWidth, H = m.clientHeight, w = Math.min(W, (H * 16) / 9), h = (w * 9) / 16, M = medidas; Object.assign(M, { w, h, p: Math.max(1, Math.round(h / 360 - .1)), g: h >= 680 ? 2 : 1, s: Math.max(2, Math.round(h / 180)) });
  const e = esc(); e.style.width = w + 'px'; e.style.height = h + 'px'; for (const [k, v] of [['--u', h / 1080 + 'px'], ['--p', M.p], ['--g', M.g], ['--b', h >= 600 ? 2 : 1], ['--k', h >= 850 ? 2 : 1], ['--k2', h >= 600 ? 2 : 1], ['--p2', h >= 850 ? 6 : 4]] as const) e.style.setProperty(k, String(v));
}
/** dibujo de prueba/menus a multiplo entero: ic(nombre, clase, lado, variable con el multiplo) */
// iconos nuevos (arte/iconos/d_union); los que faltan caen en a_bronce al montar la pagina
const NUEVO: Record<string, string> = { i_pv: 'vida', i_atq: 'ataque', i_def: 'defensa', i_mag: 'magia', i_vel: 'velocidad', i_filo: 'arma', i_principal: 'historia', i_secundaria: 'encargo', i_hecha: 'terminado', i_candado: 'bloqueado', i_puesto: 'equipado', i_aqui: 'atributos', i_imagen: 'pantalla', i_camara: 'pantalla', i_voz: 'sonido', i_bolsa: 'objetos', i_todos: 'objetos', i_consumible: 'vida', i_material: 'cuarzo', i_clave: 'bloqueado', i_cura: 'vida', i_res: 'cuarzo', i_reloj: 'sistema', i_igual: 'equipado' };
const HECHOS = new Set(['item_elemental_catalyst', 'item_vein_core']); // sin dibujo grande todavia
const cosa = (n: string, px: string) => { const h = n.startsWith('icon_'); return `<img class="obj${h ? ' red' : ''}" src="${h ? 'assets/ui/atb/' + n + '.png' : HECHOS.has(n) ? `${A}o_${n}_48.png` : 'assets/icons/' + n + '.png'}" alt="" style="width:${px};height:${px};flex:none">`; };
/** dibujo: ic(nombre, clase, lado, variable con el multiplo) */
export const ic = (n: string, c = '', lado = 16, z = '--g') => {
  const f = n.startsWith('sube') || n.startsWith('baja') ? 'i_' + n : n, k = !z ? 'var(--b2,2)' : z.startsWith('--') ? `var(${z})` : z, px = `calc(${lado}px*${k})`;
  if (f.startsWith('o_')) return cosa(f.slice(2).replace(/_\d+$/, ''), px);
  if (f === 'coste_lleno' || f === 'gema') return '<i class="rb"></i>'; if (f === 'coste_falta') return '<i class="rb v"></i>'; if (f === 'i_vacio') return '<span></span>';
  return `<img class="ico ${c}" src="${A}e/${NUEVO[f] ?? f.replace(/^i_/, '')}.png" alt="" style="width:${px};height:${px}">`; };
export const obj = (n: string, grande = false) => cosa(n, grande ? 'calc(112*var(--u))' : 'calc(62*var(--u))');
export const moneda = (n: number, falta = false, grande = false) => `<span class="moneda${falta ? ' falta' : ''}"><img class="px" src="assets/ui/${n >= 200 ? 'moneda_monton' : grande ? 'moneda_grande' : 'moneda'}.png" alt="" style="width:calc(${n >= 200 || grande ? 24 : 16}px*var(${grande ? '--b' : n >= 200 ? '--k' : '--g'}))">${n}</span>`;
let d = 'mando'; export const disp = () => d; export const ponDisp = (x: string) => { const c = d !== x; d = x; return c; };
const BOT: Record<string, [string[], string[]]> = { ok: [['equis'], ['kintro']], no: [['circulo'], ['kesc']], 'tab-': [['l1'], ['kq']], 'tab+': [['r1'], ['ke']], 'sub-': [['l2'], ['kabre']], 'sub+': [['r2'], ['kcierra']], sub: [['l2', 'r2'], ['kabre', 'kcierra']], cruz: [['cruceta'], ['kflechas']], lado: [['cruceta'], ['kflechas']], izq: [['izq'], ['izq']], der: [['der'], ['der']], h1: [['l1', 'circulo'], ['k1']], h2: [['l1', 'triangulo'], ['k2']], h3: [['l1', 'cuadro'], ['k3']], h4: [['l1', 'equis'], ['k4']], h5: [['r1', 'circulo'], ['k5']], h6: [['r1', 'triangulo'], ['k6']], h7: [['r1', 'cuadro'], ['k7']], h8: [['r1', 'equis'], ['k8']], c1: [['circulo'], ['k1']], c2: [['triangulo'], ['k2']], c3: [['cuadro'], ['k3']], c4: [['equis'], ['k4']], c5: [['circulo'], ['k5']], c6: [['triangulo'], ['k6']], c7: [['cuadro'], ['k7']], c8: [['equis'], ['k8']], habs: [['l1'], ['k1', 'k4']], objs: [['r1'], ['k5', 'k8']], atq: [['equis'], ['kj']], esq: [['circulo'], ['kesp']], esc: [['l2'], ['kf']], car: [['triangulo'], ['kk']], arte: [['r2'], ['kl']] };
const PS: Record<string, string> = { equis: 'cross', circulo: 'circle', cuadro: 'square', triangulo: 'triangle', cruceta: 'dpad' }, TECLA: Record<string, string> = { izq: '◀', der: '▶', kintro: 'Intro', kesc: 'Esc', kabre: '[', kcierra: ']', kflechas: 'Flechas', kesp: 'Espacio' };
const tecla = (n: string) => (PS[n] ?? (/^[lr][12]$/.test(n) ? n : '') ? psGlyph((PS[n] ?? n) as never) : `<kbd>${TECLA[n] ?? n.slice(1).toUpperCase()}</kbd>`);
export const bot = (b: string) => `<span class="linea" style="gap:calc(5*var(--u))">${(BOT[b]?.[d === 'mando' ? 0 : 1] ?? [b]).map((n) => tecla(n)).join('')}</span>`;
export const escapa = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const aviso = (h: string) => { $('.aviso')?.remove(); setTimeout(() => { const n = document.createElement('div'); n.className = 'aviso panel oro mk'; n.innerHTML = h; esc().append(n); setTimeout(() => n.remove(), 1700); }, 0); };
