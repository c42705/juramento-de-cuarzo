import { t as _t } from '../i18n/index';

export type BanderaBorrador = 'fundido' | 'minimapa' | 'rotura';

let activas: Set<BanderaBorrador> | null = null;
let estiloPuesto = false;

function leer(): Set<BanderaBorrador> {
  if (activas) return activas;
  activas = new Set();
  if (typeof location === 'undefined') return activas;
  const raw = new URLSearchParams(location.search).get('borrador') ?? '';
  for (const parte of raw.split(',')) {
    const k = parte.trim().toLowerCase();
    if (k === 'fundido' || k === 'minimapa' || k === 'rotura') activas.add(k);
  }
  return activas;
}

export function borradorActivo(bandera: BanderaBorrador): boolean {
  return leer().has(bandera);
}

export function hayBorrador(): boolean {
  return leer().size > 0;
}

const CSS_BORRADOR = `
/* --- Borrador 1: fundido de zona (0.25 s salir / 0.25 s entrar) --- */
#borrador-fundido {
  position: fixed;
  inset: 0;
  z-index: 45;
  background: #07080c;
  opacity: 0;
  pointer-events: none;
  will-change: opacity;
  transition: opacity 0.25s ease;
}
#borrador-fundido.activo {
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
  #borrador-fundido {
    transition: none !important;
  }
}

/* --- Borrador 2: minimapa compacto en la esquina superior izquierda --- */
#borrador-minimapa {
  position: fixed;
  top: max(46px, calc(env(safe-area-inset-top) + 42px));
  left: max(16px, env(safe-area-inset-left));
  width: 158px;
  padding: 6px 7px 6px;
  background: linear-gradient(180deg, rgba(14, 16, 23, 0.86) 0%, rgba(10, 11, 16, 0.82) 100%);
  border: 1px solid rgba(181, 147, 83, 0.48);
  border-radius: 3px;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.56), inset 0 1px 0 rgba(243, 225, 190, 0.1);
  color: #f3e1be;
  font-family: var(--font-display, 'Spectral', Georgia, serif);
  pointer-events: none;
  z-index: 12;
  user-select: none;
}
#borrador-minimapa[hidden] {
  display: none !important;
}
.bm-titulo {
  font-size: calc(11px * var(--ui-font-scale, 1));
  font-weight: 700;
  letter-spacing: 0.03em;
  line-height: 1.15;
  color: #f3e1be;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
  margin-bottom: 4px;
  padding-bottom: 3px;
  border-bottom: 1px solid rgba(181, 147, 83, 0.25);
}
.bm-lienzo {
  display: block;
  width: 144px;
  height: 98px;
  border-radius: 2px;
  background: rgba(8, 10, 15, 0.72);
  border: 1px solid rgba(181, 147, 83, 0.22);
}
.bm-leyenda {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 5px;
  margin-top: 4px;
  font-size: calc(9.5px * var(--ui-font-scale, 1));
  line-height: 1.1;
  color: #c9c0ac;
  white-space: nowrap;
}
.bm-leyenda > span {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.bm-ico {
  display: inline-block;
  width: 6px;
  height: 6px;
  transform: rotate(45deg);
  flex-shrink: 0;
}
.bm-ico.salida {
  border: 1px solid #d9c08a;
  background: rgba(217, 192, 138, 0.25);
}
.bm-ico.mision {
  background: #ecca86;
  box-shadow: 0 0 4px rgba(236, 202, 134, 0.55);
}
.bm-ico.jefe {
  background: #d95d52;
  border: 1px solid #f0cfa0;
}
@media (max-width: 860px), (pointer: coarse) {
  #borrador-minimapa {
    top: max(40px, calc(env(safe-area-inset-top) + 34px));
    left: max(10px, env(safe-area-inset-left));
    width: 122px;
    padding: 4px 5px 4px;
  }
  .bm-titulo {
    font-size: 9.5px;
    margin-bottom: 3px;
    padding-bottom: 2px;
  }
  .bm-lienzo {
    width: 112px;
    height: 76px;
  }
  .bm-leyenda {
    font-size: 8px;
    gap: 3px;
    margin-top: 3px;
  }
  #hud:has(#boss-hud.visible) #borrador-minimapa {
    opacity: 0;
    visibility: hidden;
  }
}

/* --- Borrador 3: número de postura y debilidades ocultas --- */
.borrador-rotura-num {
  position: absolute;
  left: 76.0%;
  top: 62.0%;
  z-index: 6;
  padding: 0 5px;
  font-family: var(--font-display, 'Spectral', Georgia, serif);
  font-size: calc(10.5px * var(--ui-font-scale, 1));
  font-weight: 700;
  line-height: 1.25;
  letter-spacing: 0.03em;
  font-variant-numeric: tabular-nums;
  color: #e9d9b4;
  background: rgba(12, 13, 18, 0.86);
  border: 1px solid rgba(181, 147, 83, 0.5);
  border-radius: 2px;
  text-shadow: 0 1px 2px #000;
  white-space: nowrap;
  pointer-events: none;
}
#boss-hud.staggered .borrador-rotura-num {
  color: #ffe88a;
  border-color: rgba(255, 214, 96, 0.88);
  box-shadow: 0 0 8px rgba(255, 200, 60, 0.45);
}
.rombo-elemento.rombo-oculto {
  opacity: 0.92;
}
@media (max-width: 860px), (pointer: coarse) {
  .borrador-rotura-num {
    font-size: 9px;
    padding: 0 3px;
    top: 61.5%;
  }
}
`;

/** Inyecta el estilo una sola vez y únicamente cuando hay alguna bandera ?borrador activa. */
export function aseguraEstiloBorrador(): void {
  if (estiloPuesto || !hayBorrador() || typeof document === 'undefined') return;
  estiloPuesto = true;
  if (document.getElementById('borrador-css')) return;
  const st = document.createElement('style');
  st.id = 'borrador-css';
  st.textContent = CSS_BORRADOR;
  document.head.appendChild(st);
}

/** Ayuda de traducción para mantener coherencia en los módulos de borrador. */
export const textoBorrador = _t;
