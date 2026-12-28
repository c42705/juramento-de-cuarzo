import { t as _t } from '../i18n/index';
import { CRAFT_RECIPES, nombreResultado } from '../data/recipes';
import type { JuramentoGame } from '../main';

/** Descubrir una receta: aviso existente, sonido de cofre y se guarda en el progreso */
export function descubreReceta(g: JuramentoGame, recipeId: string): boolean {
  const rec = CRAFT_RECIPES.find((r) => r.id === recipeId);
  if (!rec) return false;
  const p = g.progress;
  if (!Array.isArray(p.discoveredRecipes)) p.discoveredRecipes = [];
  if (p.discoveredRecipes.includes(recipeId)) return false;
  p.discoveredRecipes.push(recipeId);
  g.hud.toast(_t('juego.recetas.receta', { p0: nombreResultado(rec) }), 2.4);
  g.audio.suena('cofre', { volume: 0.82, rate: 1, jitter: 0.06, minGapMs: 40 }, () => g.audio.sfx('heal'));
  return true;
}
