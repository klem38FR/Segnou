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
/** Part des dégâts évitée, en %. */
export const reduction = (r: number) => Math.round((1 - multiplier(r)) * 1000) / 10;
