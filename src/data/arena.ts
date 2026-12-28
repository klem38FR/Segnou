import type { Content } from '../core/types';
import { drops } from './util';
/**
 * Arène. Chaque vague tire une troupe parmi les quatre plus rudes que son niveau permet (`min` : niveau des adversaires, pas du joueur).
 * `chief` mène une vague sur cinq. Aucun maître de donjon ni personnage de l'histoire : ils ne reviennent pas pour le spectacle.
 */
export const arena: Content['arena'] = {
  packs: [
    { min: 1, name: 'La ménagerie', foes: ['rat', 'loup', 'rat'], chief: 'ours' },
    { min: 4, name: 'Les coupe-bourses', foes: ['detrousseur', 'archer_brigand', 'detrousseur'], chief: 'brute' },
    { min: 6, name: 'Les mal enterrés', foes: ['squelette', 'archer_squelette', 'goule'], chief: 'garde_creux' },
    { min: 9, name: 'Les pénitents', foes: ['cultiste', 'spectre', 'squelette'], chief: 'golem' },
    { min: 11, name: 'La meute pâle', foes: ['loup_spectral', 'spectre', 'loup_spectral'], chief: 'troll' },
    { min: 14, name: 'Les bêtes des cols', foes: ['drac', 'araignee', 'drac'], chief: 'wyverne' },
    { min: 20, name: 'Les Sans-Roi', foes: ['garde_noir', 'arbaletrier_noir', 'limier'], chief: 'sergent_noir' },
    { min: 25, name: 'Les veilleurs', foes: ['moine_veilleur', 'ombre_cloitre', 'gargouille'], chief: 'chantre' },
    { min: 30, name: 'La maisonnée', foes: ['valet_creux', 'armure_vide', 'valet_creux'], chief: 'majordome' },
    { min: 36, name: 'Les arpenteurs', foes: ['apprenti', 'armure_vide', 'apprenti'], chief: 'armure_scellee' },
    { min: 42, name: 'La garde de la Citadelle', foes: ['champion_creux', 'arbaletrier_creux', 'champion_creux'], chief: 'heraut_creux' },
  ],
  // matériaux de construction et de forge, selon le niveau du joueur
  loot: [
    ...drops('bois:4-8 pierre:5-9 planche:4-7 clous:6-10').map(l => ({ ...l, from: 1 })), ...drops('brique:3-6 corde:1-3').map(l => ({ ...l, from: 4 })),
    ...drops('lingot_fer:1-2 bois_dur:2-3').map(l => ({ ...l, from: 8 })), ...drops('etoffe:1-2').map(l => ({ ...l, from: 14 })), ...drops('lingot_acier:1-2').map(l => ({ ...l, from: 18 })), ...drops('lingot_or:1-1').map(l => ({ ...l, from: 30 })),
  ],
};
