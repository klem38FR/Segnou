/**
 * Niveau requis d'un exemplaire. La base donne un seuil (un palier tous les dix niveaux à partir de 10) ; ce qu'un objet a de spécial
 * (rareté, bonus, capacités, qualité, facture) forme un score de 0 à 1, qui le place entre son palier et le suivant.
 */
import { GEAR_LEVEL } from '../core/types';
import type { ItemStack, ModKey } from '../core/types';
import { rank } from '../core/rarity';
import type { Sim } from './game';

/** Niveaux qui séparent un palier du suivant ; 0 pour le dernier. */
export const span = (tier: number) => (GEAR_LEVEL[tier + 1] ?? GEAR_LEVEL[tier]) - GEAR_LEVEL[tier];
/** Croissance d'un bonus écrit pour le palier `from` quand il paraît sur le palier `t`. */
export const growth = (mod: string, from: number, t: number) => 1 + Math.max(0, t - from) * (mod.endsWith('Pct') || mod === 'sac' ? 0.05 : 0.16);
/** Plus forte valeur ordinaire d'un bonus à ce palier, d'après la table des affixes. */
function best(g: Sim, mod: ModKey, t: number): number { let v = 0; for (const a of g.content.affixes) if (a.mod === mod && a.tier <= t) v = Math.max(v, a.max * growth(mod, a.tier, t)); return v; }
/** Score de bonus, de 0 (pièce de base) à 1 (chef-d'œuvre). */
export function bonusScore(g: Sim, s: ItemStack): number {
  const d = g.content.items[s.id]; if (!d) return 0; let v = [0, 0.04, 0.1, 0.2, 0.25][rank(s.rarity)] + Math.max(0, (s.quality ?? 1) - 1) * 0.45 + (s.powers?.length ?? 0) * 0.05;
  for (const k in s.mods) { const ref = best(g, k as ModKey, d.tier), n = s.mods[k as ModKey] ?? 0; if (n > 0) v += ref ? Math.min(1.6, n / ref) * 0.1 : 0.05; }
  return Math.min(1, v);
}
/** Fixe le niveau requis d'un objet spécial. `cap` : niveau de la source, pour qu'un butin serve à qui l'a gagné. */
export function setItemLevel(g: Sim, s: ItemStack, cap = 99): ItemStack {
  const d = g.content.items[s.id], base = d?.equip?.reqLevel; if (!d || !base || !d.equip) return s;
  const n = base + Math.round(bonusScore(g, s) * Math.max(0, span(d.tier) - 1)), lv = Math.min(n, Math.max(base, cap)); if (lv > base) s.lvl = lv; else delete s.lvl; return s;
}
export const reqLevel = (g: Sim, s: ItemStack): number => s.lvl ?? g.content.items[s.id]?.equip?.reqLevel ?? 1;
