/**
 * Expérience : une seule source de vérité pour le coût des niveaux et ce que rapporte chaque activité.
 * Coût : 120 + 15 n (n - 1), multiplié par une hausse de 6 % par niveau au-delà du cinquième. Le début reste rapide, la fin demande un vrai effort.
 * Gains des combats et activités : calés sur une courbe plus basse (pas de 10), sans rapport avec COST_RAISE. Pour changer le rythme de la partie, changer COST_RAISE seul : aucun gain de farm ne bouge.
 */
export const XP_BASE = 60, XP_STEP = 15, GAIN_STEP = 10, LEVEL_COST = 2, COST_FROM = 5, COST_RAISE = 0.06;
/** Multiplicateur du coût au-delà du niveau COST_FROM : x1,3 au niveau 10, x1,9 au niveau 20, x2,5 au niveau 30, x3,1 au niveau 40, x4,24 au niveau 59. */
export const costRaise = (n: number) => 1 + COST_RAISE * Math.max(0, n - COST_FROM);
/** XP pour passer du niveau n au suivant : 120, 150, 210, 300, 420... 1 911 au niveau 10, 11 058 au niveau 20, 217 733 au niveau 59. */
export const xpFor = (n: number) => { const l = Math.max(1, n); return Math.round(LEVEL_COST * (XP_BASE + (XP_STEP * l * (l - 1)) / 2) * costRaise(l)); };
/** Base des récompenses de quête : cette part du coût d'un niveau. Une quête unique ou de l'histoire la lit à SON niveau, une annonce à celui du joueur. */
export const QUEST_SHARE = 0.4;
export const shareXp = (n: number) => QUEST_SHARE * xpFor(n);
/** Base des affaires qui reviennent (annonces, doléances, assauts repoussés), au niveau du joueur : la moitié du coût d'un niveau. Elles gardent leur poids quand l'histoire perd du sien. */
export const BOARD_SHARE = 0.5;
export const boardXp = (n: number) => BOARD_SHARE * xpFor(n);
/** Courbe de référence des gains. */
const gainFor = (l: number) => XP_BASE + (GAIN_STEP * l * (l - 1)) / 2;
/** Diviseur de la courbe de référence. En jeu, avec le coût réel : 25 adversaires ordinaires au début, 75 au niveau 20, 151 au niveau 35, 418 au niveau 59. */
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
