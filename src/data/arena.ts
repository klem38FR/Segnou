import type { Content } from '../core/types';
import { drops } from './util';
/**
 * Arène. Les vagues reviennent par trois : une troupe du dehors (bêtes, brigands, squelettes), une troupe de donjon, plus résistante, puis un meneur et sa suite. Voir `troupe` dans sim/arene.ts.
 * `min` : niveau des adversaires, pas du joueur. On tire parmi les plus rudes que le niveau permet, sans revoir les dernières passées.
 * `foes` est distribué à tour de rôle : une espèce écrite deux fois vient deux fois plus. `chief` mène la troisième vague de chaque série.
 * Aucun maître de donjon ni personnage de l'histoire : ils ne reviennent pas pour le spectacle.
 */
export const arena: Content['arena'] = {
  packs: [
    { min: 1, lieu: 'dehors', kind: 'betes', name: 'La ménagerie', foes: ['rat', 'loup', 'chauve_souris'], chief: 'ours' },
    { min: 1, lieu: 'dehors', kind: 'betes', name: 'La meute', foes: ['loup', 'loup_affame', 'loup'], chief: 'chef_meute' },
    { min: 1, lieu: 'dehors', kind: 'hommes', name: 'Les rôdeurs', foes: ['detrousseur', 'coupe_jarret'], chief: 'brute' },
    { min: 1, lieu: 'donjon', kind: 'betes', name: 'Les rampants', foes: ['araignee', 'vipere', 'araignee'], chief: 'troll' },
    { min: 1, lieu: 'donjon', kind: 'morts', name: 'Les mineurs impayés', foes: ['squelette', 'goule', 'squelette'], chief: 'golem' },
    { min: 3, lieu: 'dehors', kind: 'betes', name: 'La battue', foes: ['sanglier', 'lynx', 'sanglier'], chief: 'taureau' },
    { min: 4, lieu: 'dehors', kind: 'hommes', name: 'Les coupe-bourses', foes: ['detrousseur', 'archer_brigand', 'coupe_jarret'], chief: 'brute' },
    { min: 5, lieu: 'dehors', kind: 'betes', name: 'Les ours de foire', foes: ['ours_dresse', 'loup_affame', 'ours_dresse'], chief: 'ours_cavernes' },
    { min: 6, lieu: 'dehors', kind: 'morts', name: 'Les mal enterrés', foes: ['squelette', 'archer_squelette', 'goule'], chief: 'garde_creux' },
    { min: 6, lieu: 'donjon', kind: 'morts', name: 'Les pénitents', foes: ['cultiste', 'spectre', 'squelette'], chief: 'golem' },
    { min: 8, lieu: 'dehors', kind: 'hommes', name: 'Les déserteurs', foes: ['piquier', 'incendiaire', 'piquier', 'detrousseur'], chief: 'capitaine_bande' },
    { min: 9, lieu: 'donjon', kind: 'betes', name: 'Les noyés du gouffre', foes: ['drac', 'goule', 'drac'], chief: 'troll' },
    { min: 10, lieu: 'dehors', kind: 'betes', name: 'Le belluaire et ses fauves', foes: ['loup_affame', 'ours_dresse', 'lynx', 'taureau'], chief: 'belluaire' },
    { min: 11, lieu: 'dehors', kind: 'morts', name: 'La meute pâle', foes: ['loup_spectral', 'spectre', 'loup_spectral'], chief: 'troll' },
    { min: 12, lieu: 'donjon', kind: 'morts', name: 'La maison de Guigard', foes: ['garde_creux', 'spectre', 'garde_creux'], chief: 'golem' },
    { min: 14, lieu: 'dehors', kind: 'betes', name: 'Les bêtes des cols', foes: ['drac', 'araignee', 'drac'], chief: 'wyverne' },
    { min: 18, lieu: 'donjon', kind: 'hommes', name: 'Les Sans-Roi', foes: ['garde_noir', 'arbaletrier_noir', 'limier'], chief: 'sergent_noir' },
    { min: 20, lieu: 'dehors', kind: 'betes', name: 'La meute de guerre', foes: ['loup_guerre', 'ours_guerre', 'loup_guerre'], chief: 'ours_blanc' },
    { min: 22, lieu: 'dehors', kind: 'hommes', name: 'Les routiers', foes: ['routier', 'arbaletrier_routier', 'piquier_routier'], chief: 'capitaine_routier' },
    { min: 22, lieu: 'donjon', kind: 'morts', name: 'Les veilleurs', foes: ['moine_veilleur', 'ombre_cloitre', 'gargouille'], chief: 'chantre' },
    { min: 25, lieu: 'dehors', kind: 'morts', name: 'Les morts en marche', foes: ['squelette', 'archer_squelette', 'goule', 'garde_creux'], chief: 'garde_creux' },
    { min: 27, lieu: 'dehors', kind: 'betes', name: 'La grande battue', foes: ['taureau_noir', 'lynx_neiges', 'loup_guerre'], chief: 'aurochs' },
    { min: 28, lieu: 'donjon', kind: 'betes', name: 'Le nid des balmes', foes: ['araignee_geante', 'vipere_noire', 'araignee_geante'], chief: 'mere_balmes' },
    { min: 30, lieu: 'donjon', kind: 'morts', name: 'La maisonnée', foes: ['valet_creux', 'armure_vide', 'valet_creux'], chief: 'majordome' },
    { min: 33, lieu: 'dehors', kind: 'hommes', name: 'Les tueurs à gages', foes: ['tueur_gages', 'arbaletrier_routier', 'tueur_gages'], chief: 'maitre_armes' },
    { min: 36, lieu: 'donjon', kind: 'morts', name: 'Les arpenteurs', foes: ['apprenti', 'armure_vide', 'apprenti'], chief: 'armure_scellee' },
    { min: 38, lieu: 'dehors', kind: 'betes', name: 'Le grand belluaire', foes: ['ours_guerre', 'lynx_neiges', 'loup_guerre', 'taureau_noir'], chief: 'grand_belluaire' },
    { min: 42, lieu: 'donjon', kind: 'morts', name: 'La garde de la Citadelle', foes: ['champion_creux', 'arbaletrier_creux', 'champion_creux'], chief: 'heraut_creux' },
  ],
  // matériaux de construction et de forge, selon le niveau du joueur
  loot: [
    ...drops('bois:4-8 pierre:5-9 planche:4-7 clous:6-10').map(l => ({ ...l, from: 1 })), ...drops('brique:3-6 corde:1-3').map(l => ({ ...l, from: 4 })),
    ...drops('lingot_fer:1-2 bois_dur:2-3').map(l => ({ ...l, from: 8 })), ...drops('etoffe:1-2').map(l => ({ ...l, from: 14 })), ...drops('lingot_acier:1-2').map(l => ({ ...l, from: 18 })), ...drops('lingot_or:1-1').map(l => ({ ...l, from: 30 })),
  ],
};
