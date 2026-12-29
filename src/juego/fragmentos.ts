import { t as _t } from '../i18n/index';
import type { AcquisitionPopupPayload, PersistentProgress } from '../types';

/** Los tres fragmentos del sello que abren la barrera de la Vega de Cuarzo */
export type ClaveFragmento = 'garza' | 'mastin' | 'confesor';

export const CLAVES_FRAGMENTO: ClaveFragmento[] = ['garza', 'mastin', 'confesor'];

const PISTA: Record<ClaveFragmento, string> = {
  garza: 'fragmentos.pista_garza',
  mastin: 'fragmentos.pista_mastin',
  confesor: 'fragmentos.pista_confesor',
};

const MISION: Record<ClaveFragmento, string> = {
  garza: 'fragmentos.mision_garza',
  mastin: 'fragmentos.mision_mastin',
  confesor: 'fragmentos.mision_confesor',
};

/** Claves de los fragmentos que Sela todavía no tiene, en el orden de los subjefes */
export function faltanFragmentos(p: PersistentProgress): ClaveFragmento[] {
  return CLAVES_FRAGMENTO.filter((k) => !p.fragmentos?.[k]);
}

/** Cuántos fragmentos del sello lleva Sela (0..3) */
export function cuantosFragmentos(p: PersistentProgress): number {
  return CLAVES_FRAGMENTO.length - faltanFragmentos(p).length;
}

/** Primera clave conseguida (para pedir la ficha de la bolsa cuando ya hay alguna) */
export function claveConseguida(p: PersistentProgress): ClaveFragmento | undefined {
  return CLAVES_FRAGMENTO.find((k) => p.fragmentos?.[k]);
}

const mayuscula = (s: string): string => s.charAt(0).toUpperCase() + s.slice(1);

/** Pista de dónde está un fragmento; con mayúscula inicial si abre frase */
export function pistaFragmento(clave: ClaveFragmento, inicioFrase = false): string {
  const t = _t(PISTA[clave]);
  return inicioFrase ? mayuscula(t) : t;
}

/** Texto del siguiente paso para un fragmento, calculado con lo que ya lleva Sela */
export function siguientePasoFragmentos(p: PersistentProgress): string {
  const faltan = faltanFragmentos(p);
  const llevas = CLAVES_FRAGMENTO.length - faltan.length;
  if (faltan.length === 0) return _t('fragmentos.siguiente_tres');
  if (faltan.length === 2) {
    return _t('fragmentos.siguiente_dos', {
      p0: llevas,
      p1: pistaFragmento(faltan[0], false),
      p2: pistaFragmento(faltan[1], true),
    });
  }
  if (faltan.length === 1) {
    return _t('fragmentos.siguiente_uno', { p0: llevas, p1: pistaFragmento(faltan[0], false) });
  }
  return _t('fragmentos.siguiente_uno', { p0: llevas, p1: pistaFragmento(faltan[0], false) });
}

/**
 * Ficha de obtención del fragmento `clave`. Cuenta ese fragmento como recién conseguido
 * (aunque el progreso todavía no lo tenga marcado) y calcula el siguiente paso con el resto.
 */
export function fichaFragmento(p: PersistentProgress, clave: ClaveFragmento): AcquisitionPopupPayload {
  const conEste: PersistentProgress = p.fragmentos?.[clave]
    ? p
    : { ...p, fragmentos: { ...(p.fragmentos ?? { garza: false, mastin: false, confesor: false }), [clave]: true } };
  return {
    id: 'fragmento_sello',
    name: _t('fragmentos.nombre'),
    rarity: 'LEGENDARY',
    categoryLabel: _t('fragmentos.categoria'),
    kind: 'key',
    icon: 'assets/icons/item_seal_pass.png',
    description: _t('fragmentos.descripcion'),
    nextAction: siguientePasoFragmentos(conEste),
    nextActionQuestType: 'main',
  };
}

/** Lista de los tres fragmentos para la misión (tachados los conseguidos), como pistasAbadesa */
export function pistasFragmentos(p: PersistentProgress): Array<{ clave: ClaveFragmento; label: string; hecha: boolean }> {
  return CLAVES_FRAGMENTO.map((clave) => ({
    clave,
    label: _t(MISION[clave]),
    hecha: Boolean(p.fragmentos?.[clave]),
  }));
}

/** Mismo marcado que la lista de pistas de la Abadesa: ✓ tachado si ya se tiene, ○ si falta */
export function listaPistasFragmentosHtml(p: PersistentProgress): string {
  const pistas = pistasFragmentos(p);
  return (
    `<ul class="pistas-abadesa pistas-fragmentos" style="list-style:none;padding:0;margin:10px 0 0;display:flex;flex-direction:column;gap:6px;">` +
    pistas
      .map((x) => `<li data-fragmento="${x.clave}" style="${x.hecha ? 'text-decoration:line-through;opacity:0.65;' : ''}">${x.hecha ? '✓' : '○'} ${x.label}</li>`)
      .join('') +
    `</ul>`
  );
}

/** Aviso de la barrera: cuántos lleva y solo los que faltan, con su sitio; frases en mayúscula */
export function pistasFaltantes(p: PersistentProgress): string {
  return faltanFragmentos(p)
    .map((k, i) => pistaFragmento(k, i > 0))
    .join(' ');
}
