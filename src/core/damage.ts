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
/** Part des dégâts qu'armure et résistances retirent au plus, au joueur comme à ses gardes, en %. Les créatures n'ont pas de plafond. */
export const MITIG_MAX = 80;
/** Total d'armure et de résistance où ce plafond est atteint : au-delà, rien de plus. */
export const ARMOR_CAP = Math.round(100 * MITIG_MAX / (100 - MITIG_MAX));
/** Ce que l'armure retire aux coups élémentaires et sacrés, par rapport à ce qu'elle retire au physique : la moitié, donc 40 % au plus. */
export const ELEM_SHARE = 0.5;
type Guard = { armor: number; resFeu: number; resGivre: number; resPoison: number };
const capped = (r: number) => multiplier(Math.min(ARMOR_CAP, r));
/** Part d'un coup direct reçu par le joueur ou un garde. Contre les éléments, la part de l'armure et la résistance se multiplient : -40 % et -45 % laissent 0,6 x 0,55 = 33 %. Le sacré n'a pas de résistance. */
export function taken(type: DamageType, m: Guard): number {
  const a = capped(m.armor); return type === 'physique' ? a : (1 - (1 - a) * ELEM_SHARE) * capped(type === 'feu' ? m.resFeu : type === 'givre' ? m.resGivre : type === 'poison' ? m.resPoison : 0);
}
/** Part d'un coup direct évitée, en %, plafonds compris. */
export const avoided = (type: DamageType, m: Guard) => Math.round((1 - taken(type, m)) * 1000) / 10;
/** Part des dégâts évitée par le joueur, en %, plafond compris. */
export const reduction = (r: number) => Math.round((1 - multiplier(Math.min(ARMOR_CAP, r))) * 1000) / 10;
