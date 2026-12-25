/**
 * Instances (grottes, tours, donjons) : elles prennent le niveau de qui entre et la taille du groupe, au lieu d'un niveau fixe.
 * Le jeu est solo : le groupe vaut 1. La formule est prête pour plusieurs joueurs, et testée de 1 à 4.
 */
import type { EnemyDef } from './types';
/** Courbes de référence des créatures. Un rapport entre deux niveaux suffit : chaque créature garde son caractère. */
const HP = (l: number) => 14 + 9 * l + 1.05 * l * l, DMG = (l: number) => 4 + 1.3 * l + 0.055 * l * l;
export interface Adapt { hp: number; dmg: number; xp: number; armor: number; gold: number }
export function adapt(d: Pick<EnemyDef, 'level'>, level: number, party = 1): Adapt {
  const l = Math.max(1, level), b = d.level, n = Math.max(1, party) - 1;
  return { hp: (HP(l) / HP(b)) * (1 + 0.7 * n), dmg: (DMG(l) / DMG(b)) * (1 + 0.1 * n), xp: Math.pow(l / b, 1.55), armor: (l + 8) / (b + 8), gold: (l + 2) / (b + 2) };
}
/** Occupants en plus pour un groupe : un quart par joueur supplémentaire. */
export const extraFoes = (party: number) => 0.25 * (Math.max(1, party) - 1);
/** Niveau d'un occupant : celui de l'instance, plus l'écart prévu entre étages et boss, borné. */
export const foeLevel = (instance: number, gap: number) => Math.max(1, instance + Math.max(0, Math.min(3, gap)));
