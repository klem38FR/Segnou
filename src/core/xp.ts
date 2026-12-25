/**
 * Expérience : une seule source de vérité pour le coût des niveaux et ce que rapporte chaque activité.
 * Coût : U(1) = 60, puis U(n+1) = U(n) + 10 n. Gains : ils montent avec le coût, un peu moins vite, pour que l'effort croisse en douceur.
 */
export const XP_BASE = 60, XP_STEP = 10;
/** XP pour passer du niveau n au suivant : 60, 70, 90, 120, 160... soit 60 + 5 n (n - 1). */
export const xpFor = (n: number) => { const l = Math.max(1, n); return XP_BASE + (XP_STEP * l * (l - 1)) / 2; };
/** Adversaires ordinaires de son niveau à vaincre pour un niveau : environ 12 au début, 19 au niveau 20, 33 au niveau 59. */
export const foesPerLevel = (l: number) => 12 + 0.35 * l;
/** XP d'un adversaire ordinaire de niveau l. */
export const foeXp = (l: number) => xpFor(l) / foesPerLevel(l);
/** XP d'une créature amenée du niveau « own » au niveau « level ». */
export const scaledFoeXp = (xp: number, own: number, level: number) => Math.max(1, Math.round((xp * foeXp(level)) / foeXp(own)));
/** Gestes simples (un chêne) pour un niveau : 12 au début, 42 au niveau 20, 105 au niveau 59. */
export const gesturesPerLevel = (l: number) => 12 + 1.6 * (l - 1);
/** Récolte, fabrication, construction, culture, découverte. « base » est la valeur écrite dans les données, « own » le niveau de l'activité : 5 vaut un geste simple au niveau 1, 62 au niveau 20. */
export const activityXp = (base: number, own: number, level: number) => Math.max(1, Math.round((base / (5 * (1 + 0.6 * (own - 1)))) * (xpFor(Math.max(1, level)) / gesturesPerLevel(Math.max(1, level)))));
