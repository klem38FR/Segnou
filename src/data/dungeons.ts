/** Donjons : bâtiments à étages. Un gardien par étage tient l'escalier, un maître tient le trésor. Dernier argument : niveau de référence minimum, s'il y en a un. */
import type { CaveDef, RefTier } from '../core/types';
const w = (s: string) => s.trim().split(/\s+/).map(p => { const [id, d] = p.split(':'); return { id, weight: Number(d) }; });
const D = (id: string, name: string, theme: CaveDef['theme'], level: number, ring: number, angle: number, floors: number, size: number, guard: string, boss: string, enemies: string, desc: string, clues: CaveDef['clues'] = [], plus = 0, min?: RefTier): CaveDef =>
  ({ id, name, theme, level, ring, angle, floors, size, boss, enemies: w(enemies), nodes: [{ id: 'coffre_ferre', density: 0 }, { id: 'coffre_maitre', density: 0 }], desc, clues, plus, ...(min ? { min } : {}), donjon: { guard } });
export const dungeons: CaveDef[] = [
  D('bastion_sans_roi', 'Le Bastion Sans-Roi', 'bastion', 20, 0.72, 200, 3, 46, 'sergent_noir', 'connetable', 'garde_noir:12 arbaletrier_noir:9 limier:6', "Une garnison qui attend des ordres depuis soixante ans. Elle est toujours très bien tenue.", [{ node: 'banniere_passee', qty: 2 }], 0, 30),
  D('abbaye_veilleurs', "L'Abbaye des Veilleurs", 'abbaye', 23, 0.82, 320, 3, 48, 'chantre', 'abbesse', 'moine_veilleur:11 ombre_cloitre:9 gargouille:4', "Ils avaient juré de ne pas dormir avant la fin du monde. Certains commencent à fatiguer.", [{ node: 'veilleuse', qty: 3 }], 0, 40),
  D('manoir_haute_brume', 'Le Manoir de Haute-Brume', 'manoir', 26, 0.88, 70, 3, 46, 'majordome', 'marquis', 'valet_creux:12 ombre_cloitre:5 limier:5 armure_vide:4', "Le dîner est servi. Il l'est depuis longtemps.", [{ node: 'portrait', qty: 3 }], 1, 50),
  D('tour_cartographe', 'La Tour du Cartographe', 'tour', 30, 0.92, 285, 5, 36, 'armure_scellee', 'cartographe', 'apprenti:11 armure_vide:7 gargouille:5', "Chaque étage est plus grand que le précédent. Il vaut mieux ne pas mesurer.", [{ node: 'instrument', qty: 4 }], 1, 60),
  D('citadelle_creuse', 'La Citadelle Creuse', 'citadelle', 35, 0.98, 135, 4, 54, 'heraut_creux', 'roi_creux', 'champion_creux:12 armure_vide:6 arbaletrier_creux:8 gargouille:3', "Un royaume entier tient dedans. Il n'a plus que son roi, et son roi n'a plus que lui.", [{ node: 'plaque_noms', qty: 4 }], 2, 70),
  // Lieux de l'histoire, plus petits : on y apprend l'escalier gardé avant les grands donjons
  D('tour_guet', 'La Tour du Guet-Dormant', 'tour', 3, 0.32, 135, 2, 32, 'guetteur', 'borgne', 'detrousseur:10 rat:6 chauve_souris:5', "On y allumait un feu pour dire que tout allait bien. Le feu est revenu. Pas la phrase.", [{ node: 'ordre_garde', qty: 1 }]),
  D('cellier_metiers', 'Le Cellier aux Métiers', 'manoir', 5, 0.46, 215, 1, 40, 'guetteur', 'fileuse', 'araignee:14 rat:5 squelette:3', "Douze métiers, aucun tisserand, et du drap plié tous les matins.", [{ node: 'bobine_noire', qty: 3 }]),
  D('moulin_noye', 'Le Moulin Noyé', 'abbaye', 8, 0.56, 70, 1, 40, 'guetteur', 'meuniere', 'spectre:10 squelette:6 vipere:5', "La roue tourne sous l'eau. Elle moud quelque chose, et mieux vaut ne pas demander quoi.", [{ node: 'sac_farine', qty: 2 }]),
];
