/**
 * Instances (grottes, tours, donjons) : elles prennent le niveau de qui entre et la taille du groupe, au lieu d'un niveau fixe.
 * Le jeu est solo : le groupe vaut 1. La formule est prête pour plusieurs joueurs, et testée de 1 à 4.
 */
import type { EnemyDef, RefTier } from './types';
/** Courbes de référence des créatures. Un rapport entre deux niveaux suffit : chaque créature garde son caractère. */
const HP = (l: number) => 14 + 9 * l + 1.05 * l * l, DMG = (l: number) => 4 + 1.3 * l + 0.055 * l * l;
export interface Adapt { hp: number; dmg: number; armor: number; gold: number }
export function adapt(d: Pick<EnemyDef, 'level'> & Partial<Pick<EnemyDef, 'ai'>>, level: number, party = 1, might = 1): Adapt {
  const l = Math.max(1, level), b = d.level, n = Math.max(1, party) - 1;
  const hp = HP(l) / HP(b);
  return { hp: (d.ai === 'fuyard' ? hp ** 0.6 : hp) /* le gibier reste du gibier */ * (1 + 0.7 * n) * might, dmg: (DMG(l) / DMG(b)) * (1 + 0.1 * n), armor: (l > b ? 1 + 0.4 * ((l + 8) / (b + 8) - 1) : (l + 8) / (b + 8)) /* au-dessus de son niveau d'espèce, elle monte moins vite : sinon l'acier ne mord plus, et les sorts si */ * might, gold: (l + 2) / (b + 2) };
}
/** Occupants en plus pour un groupe : un quart par joueur supplémentaire. */
export const extraFoes = (party: number) => 0.25 * (Math.max(1, party) - 1);
/**
 * Vigueur des maîtres, tous visés par l'histoire, en plus de l'adaptation au niveau. Vie : x2 jusqu'au niveau 10, x3 au niveau 30, x4 au niveau 60, car l'équipement creuse l'écart. Coups : x3, puis x4,5 au niveau 60.
 * Les maîtres des cinq grands donjons partaient déjà de plus haut : `grand` donne leur vie (x1,5, le Roi Creux x0,8 : il est déjà au bout de l'échelle), et leurs coups font x2,25.
 */
export function bossMight(level: number, grand?: number): { hp: number; dmg: number } {
  if (grand) return { hp: grand, dmg: 2.25 }; const l = Math.max(10, Math.min(60, level)), k = Math.max(0, l - 30) / 30; return { hp: l < 30 ? 2 + (l - 10) / 20 : 3 + k, dmg: 3 + 1.5 * k };
}
/** Un maître frappe plus fort mais moins souvent : temps entre deux coups ordinaires, et préparation visible, en secondes. */
export const BOSS_SLOW = 4.5, BOSS_WIND = 0.6;
/** Niveau de référence d'un groupe : à mi-chemin entre la moyenne et le plus haut. Seul, c'est ton niveau. */
export function groupLevel(levels: number[]): number { if (!levels.length) return 1; const mean = levels.reduce((a, l) => a + l, 0) / levels.length; return (mean + Math.max(...levels)) / 2; }
/** Niveau de référence d'une instance : son minimum s'il y en a un, puis celui du groupe dès qu'il le dépasse. */
export const instanceRef = (min: number | undefined, levels: number[]) => Math.max(1, min ?? 1, Math.round(groupLevel(levels)));
/** Couleur du niveau minimum, du plus abordable au plus rude : vert, jaune, orange, rouge, violet. */
export const TIER_COLOR: Record<RefTier, string> = { 30: '#74d653', 40: '#ffdc3c', 50: '#ff9a2e', 60: '#ff5548', 70: '#c78bff' };
/** Mention affichée au-dessus du nom. Le « + » dit que l'instance monte ensuite avec le joueur. */
export const tierLabel = (min: RefTier) => `Niveau ${min}+`;
/** Renfort de vie et de résistance : 10 % composés par joueur au-dessus de la moyenne. Seul ou à niveaux égaux : aucun. */
export function groupMight(levels: number[]): number { const mean = levels.reduce((a, l) => a + l, 0) / Math.max(1, levels.length); return 1.1 ** levels.filter(l => l > mean + 1e-9).length; }
/**
 * Endurance des adversaires : chaque dizaine atteinte par le niveau de référence ajoute 10 % de vie et 5 % de résistance à tous les dégâts.
 * Les dizaines s'additionnent : au niveau 60, +60 % de vie et 30 % de dégâts en moins. Le niveau de référence est celui du groupe, ou de l'instance ; pas celui de la créature.
 */
export const tensOf = (ref: number) => Math.max(0, Math.floor(ref / 10));
export const tensHp = (tens = 0) => 1 + 0.1 * tens;
/** Part des dégâts qui passe, après armure et pénétration. */
export const tensTaken = (tens = 0) => Math.max(0.1, 1 - 0.05 * tens);
/** Écart maximal d'une instance avec le joueur : 7 niveaux, mais atteint peu à peu (un +7 au niveau 3 serait un mur). */
export const topGap = (ref: number) => Math.max(2, Math.min(7, 2 + Math.floor(ref / 3)));
/**
 * Écart de niveau dans une grotte ou un donjon, de -1 à +7. `depth` : 0 au premier étage, 1 au dernier. `roll` : hasard de 0 à 1.
 * Les occupants montent avec les étages, un gardien les dépasse, le maître des lieux tient le haut de l'échelle.
 */
export function instanceGap(kind: 'commun' | 'gardien' | 'maitre', ref: number, depth: number, plus = 0, roll = 0.5): number {
  const top = topGap(ref), v = kind === 'maitre' ? top - 2 + plus : kind === 'gardien' ? top * (0.3 + 0.3 * depth) + plus : -1 + roll * 2 + depth * top * 0.4 + plus;
  return Math.max(-1, Math.min(top, Math.round(v)));
}
/** Écart de niveau au grand air, de -3 à +2 : doux près du départ, rude au loin. `far` : 0 au départ, 1 aux confins. */
export const wildGap = (far: number, roll = 0.5) => Math.max(-3, Math.min(2, Math.round(-3 + 4 * Math.min(1, Math.max(0, far)) + roll * 2 - 0.5)));
/** Matières rares, selon le niveau de l'adversaire et non son espèce : trouvables partout. */
/** Un peu avant chaque palier, pour avoir de quoi forger en y arrivant. */
export const RARES = [{ from: 18, id: 'eclat_rune' }, { from: 27, id: 'ame_ancienne' }, { from: 36, id: 'poussiere_lune' }, { from: 46, id: 'ambre_solaire' }, { from: 55, id: 'fragment_couronne' }];
