import { ZONAS } from '../../src/world/zones';
import * as biomas from './biomas';
import { carga } from './piezas';
import '../../src/main';
/** Pagina de pruebas del borrador: el juego de siempre, con Prados de Ceniza cambiado por el bioma que se pida */
const w = window as unknown as { BIOMA: keyof typeof biomas; ponBioma: (n: string) => Promise<void> };
ZONAS.prados_ceniza = (o) => biomas[w.BIOMA](o);
let listo: Promise<void> | undefined;
w.ponBioma = async (n) => { await (listo ??= carga()); w.BIOMA = n as keyof typeof biomas; };
