/**
 * Difficulté : tout ce qui oppose la puissance du joueur à celle des adversaires, au même endroit. Contrôle : `npm run equilibrage:difficulte`.
 * Trois règles : les bonus de dégâts s'additionnent avec un rendement décroissant, les adversaires durcissent de façon composée avec le niveau, et chaque famille a ses résistances et ses faiblesses.
 */
import type { DamageType, Difficulty, EnemyDef } from './types';

// ---------- Joueur ----------
/** Dégâts, critique et vitesse qu'apporte un point d'attribut, en %. */
export const PER_ATTR = { melee: 0.8, tir: 0.8, magie: 0.9, crit: 0.1, vitesse: 0.12 };
/** Chances de critique au plus, en %. */
export const CRIT_MAX = 60;
/** Bonus de dégâts en % : pleins jusqu'à SOFT_FROM, puis de moins en moins. +100 % en donne 87, +200 % en donne 133, +400 % en donne 177. Rien n'est jamais perdu, mais empiler paie de moins en moins. */
export const SOFT_FROM = 40, SOFT_HALF = 220;
export const softPct = (s: number) => (s <= SOFT_FROM ? s : SOFT_FROM + (s - SOFT_FROM) / (1 + (s - SOFT_FROM) / SOFT_HALF));
/** Force de compétence : (dégâts par seconde de l'arme + attribut, qui la double au plus) x ce coefficient, selon que le coup est physique ou non. Les dégâts moyens d'avant la règle correspondaient à 0,67 et 0,38. */
export const SKILL_K = { physique: 0.7, magie: 0.4 };
/** Effets sur la durée (poison, brûlure, saignement) infligés par le joueur : ce qu'ajoute chaque niveau. */
export const DOT_LEVEL = 0.025;
/** Gardes : ils partagent les formules du joueur, mais le domaine doit tenir comme avant. Leurs coups regagnent ce que les nouvelles règles leur retirent, soit jusqu'à +60 % au niveau 25. */
export const guardKeep = (level: number) => 1 + 0.6 * Math.min(1, level / 25);
/** Créatures invoquées : part de leurs dégâts d'espèce, depuis que ceux du joueur ont baissé. */
export const ALLY_DMG = 0.55;

// ---------- Adversaires ----------
/** Durcissement composé au-delà du niveau 10 : vie +0,8 % et coups +0,6 % par niveau. x1,22 et x1,16 au niveau 35, x1,49 et x1,35 au niveau 60. */
const over = (level: number) => Math.max(0, level - 10);
/** Un maître a déjà sa vigueur, vie et coups (`bossMight`) : il ne reçoit ni l'un ni l'autre. Les espèces du grand air (niveau d'espèce sous 20) gagnent en plus jusqu'à 60 % de vie entre les niveaux 4 et 12 : elles tombaient d'un coup. Celles des cinq grands donjons partent déjà de bien plus haut. */
export const WILD_HP = 0.6;
export const foeHp = (d: Pick<EnemyDef, 'level' | 'ai'>, level: number) => (d.ai === 'boss' ? 1 : 1.008 ** over(level)) * (d.level < 20 && d.ai !== 'boss' && d.ai !== 'fuyard' ? 1 + WILD_HP * Math.max(0, Math.min(1, (level - 4) / 8)) : 1), foeDmg = (level: number) => 1.006 ** over(level);
/** Mode de jeu. En rude, l'écart se creuse avec le niveau : vie x1,2 à x1,5 et coups x1,25 à x1,5 du niveau 1 au 60. */
export function mode(d: Difficulty, level: number): { hp: number; dmg: number } {
  const k = Math.max(0, Math.min(1, (level - 1) / 59)); return d === 'paisible' ? { hp: 0.7, dmg: 0.6 } : d === 'rude' ? { hp: 1.2 + 0.3 * k, dmg: 1.25 + 0.25 * k } : { hp: 1, dmg: 1 };
}
/** Résistances par famille, en % des dégâts retirés ; négatif : faiblesse. Un maître peut avoir les siennes (BOSS_RES). */
type Res = Partial<Record<DamageType, number>>;
export const RES: Record<string, Res> = {
  loup: { givre: 20, feu: -20 }, ours: { givre: 25, feu: -10 }, sanglier: { physique: 10 }, taureau: { physique: 15, feu: -15 }, felin: { givre: 20, feu: -20 }, vermine: { poison: 40, feu: -20 }, araignee: { poison: 60, feu: -25 },
  bandit: { physique: 5, poison: -10 }, deserteur: { feu: 15, poison: -10 }, routier: { physique: 15, poison: -15 }, tueur: { poison: 40, givre: -15 }, belluaire: { poison: 25, givre: -10 }, culte: { sacre: 30, poison: 20, feu: -15 },
  mort: { poison: 60, givre: 25, feu: -15, sacre: -35 }, loup_spectral: { physique: 25, givre: 50, poison: 60, feu: -20, sacre: -35 }, drac: { feu: 35, givre: 10, poison: -15 }, golem: { physique: 15, feu: 30, poison: 80, givre: -20 }, troll: { givre: 30, poison: 20, feu: -30 }, wyverne: { feu: 40, physique: 10, givre: -25 },
  sansroi: { poison: 60, givre: 30, sacre: -25 }, limier: { physique: 15, poison: 60, sacre: -25 }, veilleur: { sacre: 40, poison: 40, feu: -20 }, gargouille: { physique: 20, feu: 30, poison: 80, givre: -15 }, maisonnee: { poison: 60, givre: 30, feu: -20 }, armure: { physique: 15, poison: 80, givre: 20, feu: -15 }, arpenteur: { givre: 25, feu: 15, poison: -20 }, royaume: { poison: 60, givre: 25, feu: 20, sacre: -25 },
};
export const BOSS_RES: Record<string, Res> = {
  vieille_griffe: { givre: 25, feu: -10 }, contremaitre: { poison: 60, feu: 20, sacre: -20 }, gaspard: { physique: 10, poison: -10 }, abbe_creux: { poison: 60, givre: 25, sacre: -20 }, grand_drac: { feu: 40, givre: 15, poison: -15 }, sire_guigard: { givre: 40, poison: 60, feu: -15 }, borgne: { physique: 10, feu: -10 }, fileuse: { poison: 60, givre: 20, feu: -20 }, meuniere: { givre: 30, poison: 60, feu: -10 },
  connetable: { poison: 60, givre: 30, sacre: -20 }, abbesse: { sacre: 40, poison: 60, givre: 20, feu: -15 }, marquis: { poison: 60, givre: 30, feu: -15 }, cartographe: { feu: 25, givre: 25, poison: -15 }, roi_creux: { poison: 60, givre: 30, feu: 20, sacre: -20 },
};
/** Résistance d'une créature, en %. Les résistances montent jusqu'au niveau 20 (la moitié au début, pour ne pas punir une arme qu'on n'a pas choisie) ; les faiblesses comptent toujours en plein. */
export function resist(d: Pick<EnemyDef, 'id' | 'family'>, type: DamageType, level: number): number {
  const v = (BOSS_RES[d.id] ?? RES[d.family])?.[type] ?? 0; return v > 0 ? Math.round(v * Math.min(1, 0.5 + level / 40)) : v;
}
/** Part d'un coup qui passe la résistance. La pénétration entame la résistance, jamais la faiblesse. */
export const passes = (res: number, pen = 0) => 1 - (res > 0 ? res * (1 - Math.min(80, Math.max(0, pen)) / 100) : res) / 100;
