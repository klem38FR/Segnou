/**
 * Expérience : une seule source de vérité pour le coût des niveaux et ce que rapporte chaque activité.
 * Coût : U(1) = 120, puis U(n+1) = U(n) + 30 n, soit LEVEL_COST fois la base des récompenses. Gains des combats et activités : calés sur
 * une courbe plus basse (pas de 10), pour que l'effort croisse en douceur. Pour changer le rythme de tout le jeu, changer LEVEL_COST seul : aucun gain ne bouge.
 */
export const XP_BASE = 60, XP_STEP = 15, GAIN_STEP = 10, LEVEL_COST = 2;
/** Base des récompenses en part de niveau (quêtes, annonces, assauts) : 60, 75, 105, 150, 210... soit 60 + 7,5 n (n - 1). */
export const shareXp = (n: number) => { const l = Math.max(1, n); return XP_BASE + (XP_STEP * l * (l - 1)) / 2; };
/** XP pour passer du niveau n au suivant : 120, 150, 210, 300, 420... soit 120 + 15 n (n - 1). */
export const xpFor = (n: number) => LEVEL_COST * shareXp(n);
/** Courbe de référence des gains. */
const gainFor = (l: number) => XP_BASE + (GAIN_STEP * l * (l - 1)) / 2;
/** Diviseur de la courbe de référence. En jeu, avec le coût réel : 25 adversaires ordinaires au début, 56 au niveau 20, 98 au niveau 59. */
const foesPerLevel = (l: number) => 12 + 0.35 * l;
/** XP d'un adversaire ordinaire de niveau l. */
export const foeXp = (l: number) => gainFor(l) / foesPerLevel(l);
/** XP d'une créature amenée du niveau « own » au niveau « level ». */
export const scaledFoeXp = (xp: number, own: number, level: number) => Math.max(1, Math.round((xp * foeXp(level)) / foeXp(own)));
/** Idem pour les gestes simples (un chêne). En jeu : 24 au début, 126 au niveau 20, 314 au niveau 59. */
const gesturesPerLevel = (l: number) => 12 + 1.6 * (l - 1);
/** Récolte, fabrication, construction, culture, découverte. « base » est la valeur écrite dans les données, « own » le niveau de l'activité : 5 vaut un geste simple au niveau 1, 62 au niveau 20. */
export const activityXp = (base: number, own: number, level: number) => Math.max(1, Math.round((base / (5 * (1 + 0.6 * (own - 1)))) * (gainFor(Math.max(1, level)) / gesturesPerLevel(Math.max(1, level)))));
/** Pratiques (forge, minage, mêlée...) : même formule que le niveau général, plus faible. U(1) = 20, puis U(n+1) = U(n) + 12 n. */
export const PROF_BASE = 20, PROF_STEP = 12;
export const profXpFor = (n: number) => { const l = Math.max(1, n); return PROF_BASE + (PROF_STEP * l * (l - 1)) / 2; };
/** Pratiques de combat (mêlée, tir, magie) : +5 % composés par niveau d'écart avec l'adversaire, en plus comme en moins. */
export const rivalFactor = (foe: number, player: number) => Math.pow(1.05, foe - player);
