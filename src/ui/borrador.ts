import { t as _t } from '../i18n/index';

let estiloPuesto = false;

const CSS_INTERFAZ = `
/* --- Fundido de zona (0.25 s salir / 0.25 s entrar) --- */
#fundido-zona {
  position: fixed;
  inset: 0;
  z-index: 45;
  background: #07080c;
  opacity: 0;
  pointer-events: none;
  will-change: opacity;
  transition: opacity 0.25s ease;
}
#fundido-zona.activo {
  opacity: 1;
}
@media (prefers-reduced-motion: reduce) {
  #fundido-zona {
    transition: none !important;
  }
}

/* --- Minimapa compacto en la esquina superior izquierda --- */
#minimapa {
  position: fixed;
  top: max(46px, calc(env(safe-area-inset-top) + 42px));
  left: max(16px, env(safe-area-inset-left));
  width: 196px;
  padding: 6px 8px 7px;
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
#minimapa[hidden] {
  display: none !important;
}
.mm-titulo {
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
.mm-lienzo {
  display: block;
  width: 180px;
  height: 108px;
  border-radius: 2px;
  background: rgba(8, 10, 15, 0.72);
  border: 1px solid rgba(181, 147, 83, 0.22);
}
.mm-leyenda {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: flex-start;
  gap: 3px 8px;
  margin-top: 5px;
  font-size: calc(9.5px * var(--ui-font-scale, 1));
  line-height: 1.25;
  color: #d6ceb8;
  white-space: nowrap;
}
.mm-leyenda > span {
  display: inline-flex;
  align-items: center;
  gap: 3px;
}
.mm-ico {
  display: inline-block;
  width: 6px;
  height: 6px;
  flex-shrink: 0;
}
.mm-ico.salida {
  border: 1px solid #d9c08a;
  background: rgba(217, 192, 138, 0.28);
  transform: rotate(45deg);
}
.mm-ico.principal {
  background: #ffd700;
  box-shadow: 0 0 4px rgba(255, 215, 0, 0.55);
  transform: rotate(45deg);
}
.mm-ico.secundaria {
  background: #4da6ff;
  box-shadow: 0 0 4px rgba(77, 166, 255, 0.55);
  transform: rotate(45deg);
}
.mm-ico.jefe {
  background: #d95d52;
  border: 1px solid #f0cfa0;
  transform: rotate(45deg);
}
.mm-ico-svg {
  display: inline-block;
  width: 10px;
  height: 9px;
  flex-shrink: 0;
}
@media (max-width: 860px), (pointer: coarse) {
  #minimapa {
    top: max(40px, calc(env(safe-area-inset-top) + 34px));
    left: max(10px, env(safe-area-inset-left));
    width: 170px;
    padding: 4px 6px 5px;
  }
  .mm-titulo {
    font-size: 10px;
    margin-bottom: 3px;
    padding-bottom: 2px;
  }
  .mm-lienzo {
    width: 156px;
    height: 78px;
  }
  .mm-leyenda {
    font-size: 10px;
    line-height: 1.25;
    gap: 2px 6px;
    margin-top: 3px;
  }
  .mm-ico {
    width: 6px;
    height: 6px;
  }
  .mm-ico-svg {
    width: 9px;
    height: 8.5px;
  }
  #hud:has(#boss-hud.visible) #minimapa {
    opacity: 0;
    visibility: hidden;
  }
  body:has(#quest-tracker.visible):not(:has(#boss-hud.visible)) #toast-banner {
    top: max(126px, calc(env(safe-area-inset-top) + 126px));
    max-width: min(320px, 46%);
    font-size: calc(11.5px * var(--ui-font-scale, 1));
    line-height: 1.25;
    padding: 4px 10px;
  }
}
@container stage (max-height: 260px) {
  #minimapa {
    top: 26px;
    left: 6px;
    width: 126px;
    padding: 3px 4px;
  }
  .mm-titulo {
    font-size: 10px;
    margin-bottom: 2px;
    padding-bottom: 1px;
  }
  .mm-lienzo {
    width: 116px;
    height: 46px;
  }
  .mm-leyenda {
    font-size: 10px;
    line-height: 1.15;
    gap: 1px 4px;
    margin-top: 2px;
  }
}

/* --- Número de postura y debilidades ocultas --- */
.rotura-num {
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
#boss-hud.staggered .rotura-num {
  color: #ffe88a;
  border-color: rgba(255, 214, 96, 0.88);
  box-shadow: 0 0 8px rgba(255, 200, 60, 0.45);
}
.rombo-elemento.rombo-oculto {
  opacity: 0.92;
}
@media (max-width: 860px), (pointer: coarse) {
  .rotura-num {
    font-size: 9px;
    padding: 0 3px;
    top: 61.5%;
  }
}
`;

/** Inyecta una sola vez los estilos de fundido, minimapa y rotura. */
export function aseguraEstiloInterfaz(): void {
  if (estiloPuesto || typeof document === 'undefined') return;
  estiloPuesto = true;
  if (document.getElementById('interfaz-css')) return;
  const st = document.createElement('style');
  st.id = 'interfaz-css';
  st.textContent = CSS_INTERFAZ;
  document.head.appendChild(st);
}

export const textoInterfaz = _t;
