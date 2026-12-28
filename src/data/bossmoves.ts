/**
 * Attaques annoncées des maîtres de l'histoire, par phase. Une zone se remplit, puis frappe : elle s'évite à pied, en roulade, ou se bloque.
 * Trois formes : cercle (chute, choc au sol), arc (balayage), rectangle (tir, estoc, charge). Les angles sont en degrés, 0 = devant le boss.
 * `mult` s'applique au coup le plus fort du maître, déjà relevé par bossMight (core/scaling.ts).
 */
import type { BossMove, BossPhases, BossZone } from '../core/types';
/** Cercle sous la cible ; `late` : secondes d'attente, il vise alors où elle se trouve à ce moment. */
const cible = (r: number, late = 0): BossZone => ({ form: 'cercle', on: 'cible', r, late });
const soi = (r: number, late = 0): BossZone => ({ form: 'cercle', on: 'soi', r, late });
const arc = (r: number, deg: number, turn = 0, late = 0): BossZone => ({ form: 'arc', r, deg, turn, late });
const rect = (len: number, w: number, turn = 0, late = 0): BossZone => ({ form: 'rect', len, w, turn, late });
/** Plusieurs rectangles aux angles donnés. */
const rayons = (len: number, w: number, ...turns: number[]) => turns.map(t => rect(len, w, t));
const M = (name: string, wind: number, mult: number, zones: BossZone[], dash = false): BossMove => ({ name, wind, mult, zones, ...(dash ? { dash } : {}) });
const CROIX = [0, 90, 180, 270], SAUTOIR = [45, 135, 225, 315];

export const MOVES: Record<string, BossPhases> = {
  vieille_griffe: { one: [M('Coup de griffes', 1.2, 1.2, [arc(3, 120)]), M('Bond', 1.3, 1.3, [cible(2.3)])],
    two: [M('Deux coups de griffes', 1.1, 1.2, [arc(3.2, 120, -50), arc(3.2, 120, 50, 0.6)]), M('Charge', 1.2, 1.4, [rect(7, 1.8)], true), M('Bond', 1.2, 1.3, [cible(2.4)])] },
  borgne: { one: [M('Grand revers', 1.2, 1.2, [arc(2.9, 130)]), M('Coup plongeant', 1.2, 1.3, [rect(4.5, 1.5)])],
    two: [M('Aller et retour', 1.1, 1.2, [arc(3, 130), arc(3, 130, 180, 0.6)]), M('Ruée', 1.2, 1.4, [rect(7, 1.6)], true), M('Tonneau de poix', 1.2, 1.3, [cible(2.3), cible(1.8, 0.7)])] },
  fileuse: { one: [M('Pattes fauchantes', 1.2, 1.2, [arc(3.4, 140)]), M('Jet de soie', 1.2, 1.2, [rect(8, 1.4)]), M('Chute du plafond', 1.3, 1.35, [cible(2.6)])],
    two: [M('Trois fils', 1.2, 1.2, rayons(8, 1.2, -32, 0, 32)), M('Toile tendue', 1.25, 1.3, [soi(3.6)]), M('Chutes en série', 1.1, 1.25, [cible(2), cible(2, 0.6), cible(2, 1.2)])] },
  contremaitre: { one: [M('Coup de pioche', 1.2, 1.3, [rect(4.8, 1.5)]), M('Moulinet', 1.2, 1.2, [arc(3.2, 150)]), M('Éboulement', 1.3, 1.3, [cible(2.6)])],
    two: [M('Plafond qui lâche', 1.1, 1.25, [cible(2.1), cible(2.1, 0.6), cible(2.1, 1.2)]), M('Coup de mine', 1.25, 1.4, [soi(3.6)]), M('Pioche en croix', 1.2, 1.3, rayons(5.5, 1.4, ...CROIX))] },
  gaspard: { one: [M('Estoc', 1.1, 1.3, [rect(5.5, 1.3)], true), M('Taillade', 1.1, 1.2, [arc(2.9, 130)]), M('Fiole de poudre', 1.25, 1.3, [cible(2.5)])],
    two: [M('Lames en éventail', 1.1, 1.2, rayons(6.5, 1.1, -30, 0, 30)), M('Taillades croisées', 1, 1.2, [arc(3.1, 120, -45), arc(3.1, 120, 45, 0.5)]), M('Ruée', 1, 1.4, [rect(8, 1.5)], true)] },
  abbe_creux: { one: [M('Cierge renversé', 1.25, 1.3, [cible(2.9)]), M('Trait de cire', 1.2, 1.25, [rect(9, 1.4)]), M('Geste de silence', 1.2, 1.2, [arc(3.6, 160)])],
    two: [M('Pluie de cierges', 1.1, 1.25, [cible(2.2), cible(2.2, 0.55), cible(2.2, 1.1)]), M('Croix de cire', 1.25, 1.3, rayons(8, 1.5, ...CROIX)), M('Anathème', 1.3, 1.45, [soi(3.8)])] },
  meuniere: { one: [M('Meule', 1.25, 1.3, [cible(2.7)]), M('Courant du bief', 1.2, 1.25, [rect(8, 1.6)]), M('Coup de vanne', 1.2, 1.2, [arc(3.3, 150)])],
    two: [M('Les quatre ailes', 1.25, 1.3, rayons(7.5, 1.4, ...SAUTOIR)), M('Sacs qui tombent', 1.1, 1.25, [cible(2.1), cible(2.1, 0.6), cible(2.1, 1.2)]), M('Remous', 1.3, 1.4, [soi(3.6)])] },
  grand_drac: { one: [M('Morsure', 1.15, 1.25, [arc(3.8, 110)]), M('Coup de queue', 1.2, 1.25, [arc(4.2, 200, 180)]), M('Jet du gouffre', 1.25, 1.3, [rect(9, 2)])],
    two: [M('Mâchoire puis queue', 1.1, 1.25, [arc(4, 170), arc(4.4, 190, 180, 0.65)]), M('Trois torrents', 1.25, 1.3, rayons(9, 1.6, -35, 0, 35)), M('Plongeon', 1.3, 1.45, [cible(3.4)]), M('Charge du fond', 1.15, 1.4, [rect(9, 2.2)], true)] },
  sire_guigard: { one: [M('Taille', 1.15, 1.25, [arc(3.8, 150)]), M('Fente', 1.15, 1.35, [rect(6.5, 1.6)]), M('Jugement', 1.25, 1.35, [cible(3.2)])],
    two: [M('Tour de lame', 1.05, 1.25, [arc(4, 190), arc(4, 190, 180, 0.6)]), M('Charge du suzerain', 1.1, 1.45, [rect(9, 2)], true), M('Croix du Creux', 1.2, 1.35, [...rayons(8, 1.5, ...CROIX), cible(2.2, 0.7)]), M('Sentences', 1.05, 1.25, [cible(2.4), cible(2.4, 0.55), cible(2.4, 1.1)])] },
  connetable: { one: [M('Balayage', 1.15, 1.2, [arc(3.7, 150)]), M('Coup de hampe', 1.15, 1.3, [rect(6.5, 1.5)]), M('Salve ordonnée', 1.25, 1.25, [cible(3)])],
    two: [M('Formation en croix', 1.2, 1.25, rayons(8, 1.5, ...CROIX)), M('Charge de relève', 1.1, 1.4, [rect(9, 1.9)], true), M('Aller et retour', 1.05, 1.2, [arc(3.9, 180), arc(3.9, 180, 180, 0.6)])] },
  abbesse: { one: [M('Regard', 1.2, 1.2, [rect(10, 1.5)]), M('Veilleuse brisée', 1.25, 1.25, [cible(2.9)]), M('Voile', 1.2, 1.2, [arc(3.8, 170)])],
    two: [M('Les yeux ouverts', 1.2, 1.2, rayons(10, 1.3, -40, -13, 13, 40)), M('Veilleuses', 1.1, 1.2, [cible(2.3), cible(2.3, 0.55), cible(2.3, 1.1)]), M('Vigile', 1.3, 1.4, [soi(4)])] },
  marquis: { one: [M('Révérence', 1.05, 1.2, [arc(3.2, 140)]), M('Botte secrète', 1.05, 1.3, [rect(6.5, 1.3)], true), M('Lustre', 1.25, 1.3, [cible(2.8)])],
    two: [M('Danse des lames', 1, 1.15, [arc(3.3, 130, -50), arc(3.3, 130, 50, 0.5), arc(3.3, 130, 180, 1)]), M('Bottes croisées', 1.1, 1.25, rayons(7.5, 1.2, ...SAUTOIR)), M('Lustres', 1.1, 1.2, [cible(2.3), cible(2.3, 0.55), cible(2.3, 1.1)])] },
  cartographe: { one: [M('Méridien', 1.15, 1.2, [rect(11, 1.5)]), M('Point sur la carte', 1.2, 1.25, [cible(3)]), M('Compas', 1.15, 1.2, [arc(4, 160)])],
    two: [M('Rose des vents', 1.2, 1.2, [...rayons(9, 1.3, ...CROIX), ...SAUTOIR.map(t => rect(9, 1.3, t, 0.75))]), M('Relevé de position', 1.05, 1.2, [cible(2.4), cible(2.4, 0.5), cible(2.4, 1), cible(2.4, 1.5)]), M('Blanc de la carte', 1.3, 1.4, [soi(4.2)])] },
  roi_creux: { one: [M('Fauchage royal', 1.15, 1.2, [arc(4.4, 160)]), M('Coup de sceptre', 1.15, 1.3, [rect(7.5, 1.9)]), M('Poids de la couronne', 1.25, 1.3, [cible(3.4)])],
    two: [M('Le tour du royaume', 1.05, 1.2, [arc(4.6, 190), arc(4.6, 190, 180, 0.65)]), M('Les quatre marches', 1.2, 1.25, [...rayons(9, 1.6, ...CROIX), ...SAUTOIR.map(t => rect(9, 1.6, t, 0.8))]), M('Congé', 1.1, 1.4, [rect(10, 2.2)], true), M('Couronnes', 1.05, 1.2, [cible(2.6), cible(2.6, 0.55), cible(2.6, 1.1)])] },
};
