// Medidas, iconos y botones que comparten las pantallas del borrador
import TAM from './tam.json';
export const A = 'prueba/menus/', $ = <T extends HTMLElement>(s: string) => document.querySelector<T>('#esc ' + s), esc = () => document.getElementById('esc')!;
export const medidas = { w: 0, h: 0, p: 3, g: 2, s: 4 };
/** El escenario es 16:9. Textos a escala continua (--u); marcos, iconos y Sela, a pixel entero */
export function mide() {
  const m = document.getElementById('marco')!, W = m.clientWidth, H = m.clientHeight, w = Math.min(W, (H * 16) / 9), h = (w * 9) / 16, M = medidas; Object.assign(M, { w, h, p: Math.max(1, Math.round(h / 360 - .1)), g: h >= 680 ? 2 : 1, s: Math.max(2, Math.round(h / 270 - .12)) });
  const e = esc(); e.style.width = w + 'px'; e.style.height = h + 'px'; for (const [k, v] of [['--u', h / 1080 + 'px'], ['--p', M.p], ['--g', M.g], ['--b', h >= 600 ? 2 : 1], ['--k', h >= 850 ? 2 : 1], ['--k2', h >= 600 ? 2 : 1], ['--p2', h >= 850 ? 6 : 4]] as const) e.style.setProperty(k, String(v));
}
const T = TAM as unknown as Record<string, [number, number]>; // tamano de cada PNG
/** dibujo de prueba/menus a multiplo entero: ic(nombre, clase, lado, variable con el multiplo) */
export const ic = (n: string, c = '', lado = 16, z = '--g') => { const f = n.startsWith('sube') || n.startsWith('baja') ? 'i_' + n : n, t = T[f] ?? [lado, lado], k = !z ? 'var(--b2,2)' : z.startsWith('--') ? `var(${z})` : z; return `<img class="px ${c}" src="${A}${f}.png" alt="" style="width:calc(${t[0]}px*${k});height:calc(${t[1]}px*${k});flex:none">`; };
/** objeto: 64 px a 1080 (32x2) y 48 a 768 (48x1); grande, 144 y 96 (48x3 y 48x2) */
export const obj = (n: string, grande = false) => { const g = medidas.h >= 850, [l, k] = grande ? [48, g ? 2 : 2] : g ? [32, 2] : [48, 1]; return `<img class="px obj" src="${A}o_${n}_${l}.png" alt="" style="width:${l * k}px;height:${l * k}px;flex:none">`; };
export const moneda = (n: number, falta = false, grande = false) => `<span class="moneda${falta ? ' falta' : ''}"><img class="px" src="assets/ui/${n >= 200 ? 'moneda_monton' : grande ? 'moneda_grande' : 'moneda'}.png" alt="" style="width:calc(${n >= 200 || grande ? 24 : 16}px*var(${grande ? '--b' : n >= 200 ? '--k' : '--g'}))">${n}</span>`;
let d = 'mando'; export const disp = () => d; export const ponDisp = (x: string) => { const c = d !== x; d = x; return c; };
const BOT: Record<string, [string[], string[]]> = { ok: [['equis'], ['kintro']], no: [['circulo'], ['kesc']], 'tab-': [['l1'], ['kq']], 'tab+': [['r1'], ['ke']], 'sub-': [['l2'], ['kabre']], 'sub+': [['r2'], ['kcierra']], sub: [['l2', 'r2'], ['kabre', 'kcierra']], cruz: [['cruceta'], ['kflechas']], lado: [['cruceta'], ['kflechas']], izq: [['izq'], ['izq']], der: [['der'], ['der']], h1: [['l1', 'circulo'], ['k1']], h2: [['l1', 'triangulo'], ['k2']], h3: [['l1', 'cuadro'], ['k3']], h4: [['l1', 'equis'], ['k4']], h5: [['r1', 'circulo'], ['k5']], h6: [['r1', 'triangulo'], ['k6']], h7: [['r1', 'cuadro'], ['k7']], h8: [['r1', 'equis'], ['k8']], c1: [['circulo'], ['k1']], c2: [['triangulo'], ['k2']], c3: [['cuadro'], ['k3']], c4: [['equis'], ['k4']], c5: [['circulo'], ['k5']], c6: [['triangulo'], ['k6']], c7: [['cuadro'], ['k7']], c8: [['equis'], ['k8']], habs: [['l1'], ['k1', 'k4']], objs: [['r1'], ['k5', 'k8']], atq: [['equis'], ['kj']], esq: [['circulo'], ['kesp']], esc: [['l2'], ['kf']], car: [['triangulo'], ['kk']], arte: [['r2'], ['kl']] };
export const bot = (b: string) => `<span class="linea" style="gap:calc(5*var(--u))">${(BOT[b]?.[d === 'mando' ? 0 : 1] ?? [b]).map((n) => ic('b_' + n, '', 17, '--b')).join('')}</span>`;
export const escapa = (t: string) => t.replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]!);
export const aviso = (h: string) => { $('.aviso')?.remove(); setTimeout(() => { const n = document.createElement('div'); n.className = 'aviso panel oro mk'; n.innerHTML = h; esc().append(n); setTimeout(() => n.remove(), 1700); }, 0); };
