/**
 * Expérience : une seule source de vérité pour le coût des niveaux et ce que rapporte chaque activité.
 * Coût : suite arithmétique, 100 de plus à chaque niveau. Gains : ils montent aussi, un peu moins vite, pour que l'effort croisse en douceur.
 */
export const XP_BASE = 60, XP_STEP = 100;
/** XP pour passer du niveau n au suivant : 60, 160, 260... */
export const xpFor = (n: number) => XP_BASE + XP_STEP * (Math.max(1, n) - 1);
/** Adversaires ordinaires de son niveau à vaincre pour un niveau : environ 12 au début, 19 au niveau 20, 33 au niveau 59. */
export const foesPerLevel = (l: number) => 12 + 0.35 * l;
/** XP d'un adversaire ordinaire de niveau l. */
export const foeXp = (l: number) => xpFor(l) / foesPerLevel(l);
/** XP d'une créature amenée du niveau « own » au niveau « level ». */
export const scaledFoeXp = (xp: number, own: number, level: number) => Math.max(1, Math.round((xp * foeXp(level)) / foeXp(own)));
/** Récolte, fabrication, construction, culture, découverte : +18 % de la valeur de base par niveau au-dessus de celui de l'activité. */
export const activityXp = (base: number, own: number, level: number) => Math.max(1, Math.round((base * (1 + 0.18 * (Math.max(level, own) - 1))) / (1 + 0.18 * (own - 1))));
