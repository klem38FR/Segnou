import type { DamageType } from './types';

/**
 * Multiplicateur de dégâts, même logique que League of Legends :
 * résistance R >= 0 : 100 / (100 + R) ; R < 0 : 2 - 100 / (100 - R).
 * Ordre appliqué à la cible : réduction en %, pénétration en %, puis pénétration plate. La pénétration ne descend jamais sous 0.
 * Sources : https://wiki.leagueoflegends.com/en-us/Armor et https://wiki.leagueoflegends.com/en-us/Armor_penetration
 */
export const multiplier = (r: number) => (r >= 0 ? 100 / (100 + r) : 2 - 100 / (100 - r));
export function effective(r: number, o: { shred?: number; penPct?: number; pen?: number } = {}): number {
  let v = r > 0 ? r * (1 - (o.shred ?? 0) / 100) : r; if (v <= 0) return v;
  v *= 1 - Math.min(80, Math.max(0, o.penPct ?? 0)) / 100; return Math.max(0, v - Math.max(0, o.pen ?? 0));
}
/** Part des dégâts qu'armure et résistances retirent au plus, au joueur comme à ses gardes, en %. Les créatures suivent `multiplier`, sans plafond. */
export const MITIG_MAX = 80;
/** Armure du joueur et de ses gardes : chaque point retire un millième des dégâts physiques. 163 d'armure : -16,3 %. */
export const ARMOR_SCALE = 1000;
/** Armure où le plafond est atteint : au-delà, rien de plus. */
export const ARMOR_CAP = ARMOR_SCALE * MITIG_MAX / 100;
/** Ce que l'armure retire aux coups élémentaires et sacrés, par rapport à ce qu'elle retire au physique : la moitié, donc 40 % au plus. */
export const ELEM_SHARE = 0.5;
type Guard = { armor: number; resFeu: number; resGivre: number; resPoison: number };
/** Part d'un coup direct reçu par le joueur ou un garde. Contre les éléments, la part de l'armure et la résistance (100 / (100 + R), même plafond) se multiplient : -40 % et -45 % laissent 0,6 x 0,55 = 33 %. Le sacré n'a pas de résistance. */
export function taken(type: DamageType, m: Guard): number {
  const off = Math.min(ARMOR_CAP, Math.max(0, m.armor)) / ARMOR_SCALE; if (type === 'physique') return 1 - off;
  return (1 - off * ELEM_SHARE) * Math.max(1 - MITIG_MAX / 100, multiplier(type === 'feu' ? m.resFeu : type === 'givre' ? m.resGivre : type === 'poison' ? m.resPoison : 0));
}
/** Part d'un coup direct évitée, en %, plafonds compris. */
export const avoided = (type: DamageType, m: Guard) => Math.round((1 - taken(type, m)) * 1000) / 10;
/**
 * Coups des ennemis adoucis selon le niveau du joueur : l'armure en millièmes protège peu tant que l'équipement n'est pas complet.
 * [niveau, part du coup physique gardée], en ligne droite entre deux points. Le creux couvre les niveaux 20 à 40 ; la part remonte ensuite, car les bonnes tenues approchent du plafond.
 */
export const EASE: [number, number][] = [[1, 0.85], [10, 0.65], [20, 0.55], [40, 0.5], [60, 0.8]];
/** Part gardée d'un coup direct. Les coups élémentaires et sacrés, où l'armure compte moitié moins, sont adoucis moitié moins. */
export function ease(type: DamageType, level: number): number {
  const l = Math.max(EASE[0][0], Math.min(EASE[EASE.length - 1][0], level)), i = Math.max(1, EASE.findIndex(q => l <= q[0])), [a, u] = EASE[i - 1], [b, v] = EASE[i], k = u + (v - u) * (l - a) / (b - a);
  return type === 'physique' ? k : 1 - (1 - k) * ELEM_SHARE;
}
