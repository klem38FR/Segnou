/** Rareté : une seule table pour tous les objets (armes, boucliers, armures, bijoux, outils). Elle fixe base, bonus, capacités et valeur. */
import type { AttrKey, ItemDef, ItemStack, ModKey, Rarity } from './types';
export interface RarityDef { id: Rarity; label: string; color: string; base: number /* multiplie dégâts et statistiques de base */; affixes: [number, number]; power: number /* multiplie les bonus */; powers: number /* capacités */; value: number }
export const RARITIES: RarityDef[] = [
  { id: 'commun', label: 'Commun', color: '#d8cdb4', base: 1, affixes: [0, 0], power: 1, powers: 0, value: 1 },
  { id: 'magique', label: 'Magique', color: '#6fa3e8', base: 1.05, affixes: [1, 2], power: 1, powers: 0, value: 2.2 },
  { id: 'rare', label: 'Rare', color: '#f0cc4a', base: 1.1, affixes: [3, 4], power: 1.1, powers: 1, value: 4.5 },
  { id: 'epique', label: 'Épique', color: '#b98af0', base: 1.16, affixes: [4, 5], power: 1.25, powers: 2, value: 7.5 },
  { id: 'unique', label: 'Légendaire' /* « runique » est déjà le nom d'un palier de matière */, color: '#f0823a', base: 1.2, affixes: [0, 0] /* bonus fixes, écrits à la main */, power: 1, powers: 1, value: 10 },
];
export const RARITY = Object.fromEntries(RARITIES.map(r => [r.id, r])) as Record<Rarity, RarityDef>;
export const rank = (r: Rarity | undefined) => RARITIES.findIndex(x => x.id === (r ?? 'commun'));
/** Multiplicateur des statistiques de base d'un exemplaire : qualité (matière, facture) x rareté. */
export const baseMult = (s: ItemStack) => (s.quality ?? 1) * RARITY[s.rarity ?? 'commun'].base;

/** Lignée d'un objet : lourd (Force), léger (Dextérité), étoffe (Intelligence). Oriente bonus et capacités. */
export type Line = 'str' | 'dex' | 'int';
export function lineOf(d: ItemDef): Line | null {
  if (d.weapon) return d.weapon.style === 'magie' ? 'int' : d.weapon.style === 'tir' ? 'dex' : d.equip?.reqAttr?.dex && !d.equip.reqAttr.str ? 'dex' : 'str';
  const r = d.equip?.reqAttr; if (r?.int) return 'int'; if (r?.dex) return 'dex'; if (r?.str) return 'str';
  const m = d.equip?.mods ?? {}, best = (['str', 'dex', 'int'] as AttrKey[]).filter(k => (m[k] ?? 0) > 0)[0]; return (best as Line) ?? (d.icon.shape === 'robe' || d.icon.shape === 'hood' ? 'int' : null);
}
const LIKES: Record<Line, ModKey[]> = {
  str: ['str', 'vit', 'hpMax', 'armor', 'dmgFlat', 'dmgPct', 'meleePct', 'blockPct', 'penPct', 'letalite', 'epines', 'hpRegen'],
  dex: ['dex', 'critPct', 'critDmgPct', 'dodgePct', 'moveSpeedPct', 'atkSpeedPct', 'rangedPct', 'letalite', 'staMax', 'lifestealPct', 'poisonPct'],
  int: ['int', 'spi', 'spellPct', 'manaMax', 'manaRegen', 'cdrPct', 'penMagPct', 'feuPct', 'givrePct', 'sacrePct', 'soinPct', 'invocPct'],
};
const ONLY: Partial<Record<ModKey, (d: ItemDef) => boolean>> = { // un bonus inutile à l'arme n'y apparaît jamais
  meleePct: d => !d.weapon || d.weapon.style === 'melee', rangedPct: d => !d.weapon || d.weapon.style === 'tir', spellPct: d => !d.weapon || d.weapon.style === 'magie', penMagPct: d => !d.weapon || d.weapon.style === 'magie', penPct: d => !d.weapon || d.weapon.style !== 'magie', letalite: d => !d.weapon || d.weapon.style !== 'magie',
};
/** Poids d'un bonus sur un objet : 0 = jamais, 4 = dans la lignée, 1 = neutre ; l'attribut principal d'une autre lignée est exclu. */
export function affinity(d: ItemDef, m: ModKey): number {
  if (ONLY[m] && !ONLY[m]!(d)) return 0; const l = lineOf(d); if (!l) return 1; if (LIKES[l].includes(m)) return 4;
  return (['str', 'dex', 'int'] as Line[]).some(o => o !== l && (o === m || (LIKES[o].includes(m) && ['meleePct', 'rangedPct', 'spellPct', 'manaMax', 'manaRegen', 'cdrPct', 'penMagPct'].includes(m)))) ? 0 : 1;
}
