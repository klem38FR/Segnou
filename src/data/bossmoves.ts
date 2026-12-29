/**
 * Attaques annoncées des maîtres de l'histoire, par phase. Une zone se remplit, puis frappe : elle s'évite à pied, en roulade, ou se bloque.
 * Quatre formes : cercle (chute, choc au sol), anneau (à l'abri tout contre le maître), arc (balayage), rectangle (tir, estoc, charge). Les angles sont en degrés, 0 = devant le boss.
 * Chaque maître a sa manière, reconnaissable : deux ou trois attaques par phase, dont une à lui seul. Les magiciens (Abbé, Abbesse, Cartographe) se téléportent et se dédoublent.
 * `mult` s'applique au coup le plus fort du maître, déjà relevé par bossMight (core/scaling.ts).
 */
import type { BossMove, BossPhases, BossZone } from '../core/types';
/** Cercle sous la cible ; `late` : secondes d'attente, il vise alors où elle se trouve à ce moment. `reste` : secondes où le sol brûle. */
const cible = (r: number, late = 0, reste = 0): BossZone => ({ form: 'cercle', on: 'cible', r, late, ...(reste ? { reste } : {}) });
const soi = (r: number, late = 0): BossZone => ({ form: 'cercle', on: 'soi', r, late });
/** Couronne autour du maître : on est à l'abri à moins de `r0`. */
const anneau = (r0: number, r: number, late = 0): BossZone => ({ form: 'anneau', r0, r, late });
const arc = (r: number, deg: number, turn = 0, late = 0): BossZone => ({ form: 'arc', r, deg, turn, late });
const rect = (len: number, w: number, turn = 0, late = 0): BossZone => ({ form: 'rect', len, w, turn, late });
/** Rectangle tardif, qui vise la cible où elle se trouve alors. */
const suit = (len: number, w: number, late: number): BossZone => ({ form: 'rect', len, w, turn: 0, late, vise: true });
/** Plusieurs rectangles aux angles donnés. */
const rayons = (len: number, w: number, turns: number[], late = 0) => turns.map(t => rect(len, w, t, late));
/** Cercles à des places fixes de la salle, comptées depuis son centre. */
const places = (r: number, late: number, ...l: [number, number][]): BossZone[] => l.map(at => ({ form: 'cercle', on: 'soi', r, late, at }));
/** Bandes qui traversent la salle, d'ouest en est ou du nord au sud, à la distance donnée du centre. */
const rangs = (w: number, late: number, ...l: number[]): BossZone[] => l.map(y => ({ form: 'rect', len: 19, w, turn: 0, late, at: [-9.5, y] }));
const colonnes = (w: number, late: number, ...l: number[]): BossZone[] => l.map(x => ({ form: 'rect', len: 15, w, turn: 90, late, at: [x, -7.5] }));
const M = (name: string, wind: number, mult: number, zones: BossZone[], x: Partial<BossMove> = {}): BossMove => ({ name, wind, mult, zones, ...x });
const CROIX = [0, 90, 180, 270], SAUTOIR = [45, 135, 225, 315];

export const MOVES: Record<string, BossPhases> = {
  // L'ourse : son poids. Elle bondit, et se cogne au bout de sa charge
  vieille_griffe: { one: [M('Coup de griffes', 1.2, 1.2, [arc(3, 120)]), M('Bond', 1.3, 1.4, [cible(2.3)], { saut: 'bond' })],
    two: [M('Griffes croisées', 1.1, 1.2, [arc(3.2, 120, -50), arc(3.2, 120, 50, 0.6)]), M('Bonds en série', 1.2, 1.3, [cible(2.2), cible(2.2, 1.25)], { saut: 'bond' }), M('Charge aveugle', 1.25, 1.7, [rect(8.5, 2)], { dash: true, sonne: 1.8 })] },
  // Le veilleur : la poix et le feu. Le sol brûle, et le feu de guet épargne qui se colle à lui
  borgne: { one: [M('Grand revers', 1.2, 1.2, [arc(2.9, 130)]), M('Tonneau de poix', 1.25, 1.3, [cible(2.1, 0, 4)])],
    two: [M('Aller et retour', 1.1, 1.2, [arc(3, 130), arc(3, 130, 180, 0.6)]), M('Tonneaux de poix', 1.2, 1.3, [cible(1.9, 0, 4), cible(1.9, 0.7, 4)]), M('Feu de guet', 1.5, 1.6, [anneau(2.3, 6)])] },
  // L'araignée : le plafond et les fils
  fileuse: { one: [M('Jet de soie', 1.2, 1.25, [rect(8, 1.4)]), M('Chute du plafond', 1.35, 1.45, [cible(2.6)], { saut: 'plafond' })],
    two: [M('Trois fils', 1.2, 1.25, rayons(8, 1.2, [-32, 0, 32])), M('Toile rayonnante', 1.4, 1.5, rayons(7.5, 1, [...CROIX, ...SAUTOIR])), M('Chutes en série', 1.15, 1.35, [cible(2.1), cible(2.1, 0.75), cible(2.1, 1.5)], { saut: 'plafond' })] },
  // Le mineur : la pioche et la poudre. Les charges sautent en deux temps, toujours aux mêmes places
  contremaitre: { one: [M('Coup de pioche', 1.2, 1.35, [rect(4.8, 1.5)]), M('Éboulement', 1.25, 1.3, [cible(2.3), cible(2.3, 0.7)])],
    two: [M('Charges de mine', 1.4, 1.6, [...places(2.2, 0, [-5.2, -3.2], [0, -3.6], [5.2, -3.2], [-5.2, 3.2], [0, 3.6], [5.2, 3.2]), ...places(2.2, 1, [-2.6, 0], [2.6, 0], [-7, 0], [7, 0])]), M('Pioche en croix', 1.2, 1.35, [...rayons(6, 1.4, CROIX), ...rayons(6, 1.4, SAUTOIR, 0.85)]), M('Plafond qui lâche', 1.15, 1.3, [cible(2.1), cible(2.1, 0.6), cible(2.1, 1.2)])] },
  // Le voleur : il disparaît dans la fumée et frappe dans le dos, ou enchaîne trois ruées
  gaspard: { one: [M('Estoc', 1.1, 1.35, [rect(5.5, 1.3)], { dash: true }), M('Lames en éventail', 1.15, 1.2, rayons(6.5, 1.1, [-32, 0, 32]))],
    two: [M('Écran de fumée', 1.1, 1.55, [arc(3.4, 160)], { tp: 'dos' }), M('Trois ruées', 1, 1.35, [rect(8, 1.5), suit(8, 1.5, 1.15), suit(8, 1.5, 2.3)], { dash: true, sonne: 1 }), M('Fioles de poudre', 1.15, 1.3, [cible(2.2), cible(2.2, 0.65)])] },
  // Magicien. La procession : trois abbés, un seul vrai. Le silence : seul l'abri de sa robe
  abbe_creux: { one: [M('Trait de cire', 1.25, 1.3, [rect(11, 1.5)], { tp: 'loin' }), M('Cierges renversés', 1.2, 1.3, [cible(2.3, 0, 3), cible(2.3, 0.7, 3)])],
    two: [M('Procession', 1.45, 1.35, [rect(11, 1.4)], { tp: 'loin', doubles: 2 }), M('Vœu de silence', 1.55, 1.65, [anneau(2.5, 7.5)], { tp: 'centre' }), M('Croix de cire', 1.25, 1.35, rayons(8, 1.6, CROIX), { tp: 'dos' })] },
  // La roue du moulin : les ailes tournent, il faut tourner avec elles
  meuniere: { one: [M('Les ailes tournent', 1.3, 1.3, [...rayons(7, 1.2, CROIX), ...rayons(7, 1.2, CROIX.map(a => a + 28), 0.7)]), M('Sacs qui tombent', 1.2, 1.3, [cible(2.3), cible(2.3, 0.7)])],
    two: [M('Les grandes ailes', 1.3, 1.4, [0, 1, 2, 3].flatMap(k => rayons(8, 1.2, CROIX.map(a => a + 28 * k), 0.7 * k))), M('Remous', 1.3, 1.5, [soi(3), anneau(2.8, 7, 1.1)]), M('Farine et pierre', 1.1, 1.3, [cible(2.1), cible(2.1, 0.6), cible(2.1, 1.2)])] },
  // Le dragon des eaux : il plonge et ressort sous vos pieds
  grand_drac: { one: [M('Mâchoire puis queue', 1.2, 1.3, [arc(3.9, 140), arc(4.3, 170, 180, 0.7)]), M('Jet du gouffre', 1.25, 1.4, [rect(10, 2.2)])],
    two: [M('Plongeon', 1.4, 1.6, [cible(3), cible(3, 1.3)], { saut: 'plongeon' }), M('Trois torrents', 1.25, 1.35, rayons(10, 1.7, [-36, 0, 36])), M('Tourbillon', 1.5, 1.6, [anneau(2.9, 7.5)])] },
  // Le suzerain : la grande épée, et une croix qui ferme la salle
  sire_guigard: { one: [M('Taille', 1.15, 1.3, [arc(3.8, 150)]), M('Fente', 1.15, 1.4, [rect(6.5, 1.6)]), M('Jugement', 1.25, 1.4, [cible(3.1)])],
    two: [M('Tour de lame', 1.05, 1.35, [arc(4, 190), arc(4, 190, 180, 0.7)]), M('Croix du Creux', 1.3, 1.55, [...rayons(9, 1.6, CROIX), ...rayons(9, 1.6, SAUTOIR, 0.95)]), M('Charge du suzerain', 1.15, 1.7, [rect(9.5, 2.1)], { dash: true, sonne: 1.5 })] },
  // Le soldat : des ordres de tir, rang par rang, dans toute la salle
  connetable: { one: [M('Coup de hampe', 1.15, 1.35, [rect(7, 1.5)]), M('Balayage', 1.15, 1.25, [arc(3.7, 160)])],
    two: [M('Tirez par rangs', 1.4, 1.45, [...rangs(1.9, 0, -5.4, -1.8, 1.8, 5.4), ...rangs(1.9, 1.05, -3.6, 0, 3.6)]), M('Charge de relève', 1.1, 1.55, [rect(9, 1.9), suit(9, 1.9, 1.3)], { dash: true, sonne: 1 }), M('Aller et retour', 1.05, 1.25, [arc(3.9, 180), arc(3.9, 180, 180, 0.7)])] },
  // Magicienne. Ses images ouvrent les yeux toutes ensemble ; la paupière se ferme du centre au bord
  abbesse: { one: [M('Regard', 1.2, 1.3, [rect(12, 1.6)], { tp: 'loin' }), M('Veilleuses brisées', 1.2, 1.25, [cible(2.4, 0, 3), cible(2.4, 0.7, 3)])],
    two: [M('Les yeux ouverts', 1.5, 1.35, [rect(12, 1.4)], { tp: 'loin', doubles: 3 }), M('La paupière', 1.4, 1.5, [soi(3.1), anneau(2.9, 8, 1.15)], { tp: 'centre' }), M('Regard qui tourne', 1.2, 1.35, [0, 1, 2, 3].flatMap(k => rayons(9, 1.3, [k * 30 - 30, k * 30 + 150], 0.6 * k)))] },
  // Le danseur : il change de cavalier, et les lustres tombent en mesure
  marquis: { one: [M('Botte secrète', 1.05, 1.35, [rect(6.5, 1.3)], { dash: true }), M('Révérence', 1.05, 1.25, [arc(3.2, 140)])],
    two: [M('Changement de cavalier', 1.1, 1.45, [arc(3.6, 170), arc(3.6, 170, 180, 0.75)], { tp: 'dos' }), M('Les lustres', 1.4, 1.5, [...places(2.4, 0, [-6, -3.5], [0, 0], [6, -3.5], [-6, 3.5], [6, 3.5]), ...places(2.4, 1.05, [0, -4.2], [-4, 0], [4, 0], [0, 4.2])]), M('Valse', 1, 1.3, [0, 1, 2, 3].map(k => arc(3.6, 110, k * 90, 0.45 * k)))] },
  // Magicien. Il quadrille la salle, et trace son itinéraire depuis plusieurs endroits à la fois
  cartographe: { one: [M('Méridiens', 1.3, 1.3, [...colonnes(2, 0, -7.2, -3.6, 0, 3.6, 7.2)]), M('Point sur la carte', 1.2, 1.35, [cible(2.8)], { tp: 'loin' })],
    two: [M('Quadrillage', 1.4, 1.4, [...colonnes(1.8, 0, -7.2, -3.6, 0, 3.6, 7.2), ...rangs(1.8, 1.1, -5.4, -1.8, 1.8, 5.4)]), M('Projections', 1.5, 1.35, [rect(12, 1.4)], { tp: 'loin', doubles: 3 }), M('Rose des vents', 1.3, 1.45, [...rayons(9.5, 1.4, CROIX), ...rayons(9.5, 1.4, SAUTOIR, 0.9)], { tp: 'centre' })] },
  // Le roi : la couronne se resserre et s'élargit, dehors puis dedans
  roi_creux: { one: [M('Fauchage royal', 1.15, 1.25, [arc(4.4, 160)]), M('Coup de sceptre', 1.15, 1.4, [rect(8, 1.9)]), M('Poids de la couronne', 1.25, 1.35, [cible(3), cible(2.4, 0.8)])],
    two: [M('La couronne', 1.4, 1.5, [soi(3.3), anneau(3.1, 8.5, 1.15), soi(3.3, 2.3)]), M('Les quatre marches', 1.25, 1.4, [...rayons(10, 1.7, CROIX), ...rayons(10, 1.7, SAUTOIR, 0.95)]), M('Congé', 1.1, 1.55, [rect(10, 2.2), suit(10, 2.2, 1.3)], { dash: true, sonne: 1.4 })] },
};
