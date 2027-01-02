/** Bonus passagers reçus de plusieurs personnes : ils ne se cumulent pas. */
import type { Buff } from './types';

/** Portée des bonus partagés avec les alliés et les compagnons, en cases. */
export const PORTEE_ALLIES = 8;
const force = (b: Buff) => Object.values(b.mods).reduce((n: number, v) => n + (v ?? 0), 0);
/** Ceux qui comptent : d'un même bonus donné par plusieurs joueurs, seul le plus fort. */
export function actifs(l: readonly Buff[]): readonly Buff[] { return l.length < 2 ? l : l.filter((b, i) => !l.some((o, j) => j !== i && o.name === b.name && (force(o) > force(b) || (force(o) === force(b) && (o.t > b.t || (o.t === b.t && j < i)))))); }
/** Ajoute un bonus : il remplace le même venu de la même personne. */
export const poser = (l: readonly Buff[], b: Buff): Buff[] => [...l.filter(o => o.name !== b.name || o.de !== b.de), { ...b, mods: { ...b.mods } }];
