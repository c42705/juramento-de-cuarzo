import { ZONAS } from '../../src/world/zones';
import * as biomas from './biomas';
import '../../src/main';
/** Pagina de pruebas del borrador: el juego de siempre, con Prados de Ceniza cambiado por el bioma que se pida */
const w = window as unknown as { BIOMA: keyof typeof biomas; ponBioma: (n: string) => Promise<void> };
ZONAS.prados_ceniza = (o) => biomas[w.BIOMA](o);
w.ponBioma = async (n) => { w.BIOMA = n as keyof typeof biomas; };
