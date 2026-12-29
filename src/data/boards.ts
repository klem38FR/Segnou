/**
 * Panneaux de quêtes : à qui se rend chaque annonce. Le nom est décidé d'avance et affiché avant d'accepter.
 * Jamais un personnage de l'histoire (orange) : ceux-là ne servent qu'à elle. Vérifié par validate.ts.
 */
import type { ItemDef } from '../core/types';

export type Topic = 'armes' | 'metal' | 'vivres' | 'etoffe' | 'bois' | 'divers' | 'route' | 'nuit';
export type Kind = 'prime' | 'commande' | 'ouvrage' | 'livraison' | 'ronde' | 'purge' | 'veillee' | 'embuscade' | 'recolte';
/** taste : ce que ce panneau propose le plus ; takers : qui reçoit quoi ; exile : qui a quitté le village et attend encore des nouvelles. */
export interface BoardDef { taste: Kind[]; takers: Record<Topic, string>; exile: string }

export const boards: Record<string, BoardDef> = {
  gue: { taste: ['prime', 'recolte', 'ronde', 'commande', 'livraison'], exile: 'isnard',
    takers: { armes: 'gontran', metal: 'gontran', vivres: 'odile', etoffe: 'barnabe', bois: 'barnabe', divers: 'barnabe', route: 'perrin', nuit: 'odile' } },
  tisseranges: { taste: ['livraison', 'ronde', 'ouvrage', 'embuscade', 'commande'], exile: 'lubin',
    takers: { armes: 'hermeline', metal: 'hermeline', vivres: 'bertrade', etoffe: 'anselme', bois: 'anselme', divers: 'perpetue', route: 'firmin', nuit: 'jacquemin' } },
  roselieres: { taste: ['veillee', 'recolte', 'prime', 'livraison', 'purge'], exile: 'gildas',
    takers: { armes: 'margot', metal: 'margot', vivres: 'nestor', etoffe: 'nestor', bois: 'nestor', divers: 'margot', route: 'nestor', nuit: 'margot' } },
  fontforge: { taste: ['ouvrage', 'purge', 'embuscade', 'commande', 'prime'], exile: 'arnaud',
    takers: { armes: 'brunehilde', metal: 'thibaud', vivres: 'pernelle', etoffe: 'brunehilde', bois: 'hugon', divers: 'blaise', route: 'hugon', nuit: 'pernelle' } },
  col_transi: { taste: ['veillee', 'prime', 'purge', 'ronde', 'livraison'], exile: 'melisende',
    takers: { armes: 'ulric', metal: 'josse', vivres: 'josse', etoffe: 'ulric', bois: 'josse', divers: 'sans_nom', route: 'sans_nom', nuit: 'josse' } },
};
/** À quel métier du village un objet a affaire. */
export function topicOf(i: ItemDef): Topic {
  if (i.cat === 'nourriture' || i.id === 'farine') return 'vivres';
  if (i.cat === 'arme' || i.cat === 'munition' || i.cat === 'bouclier' || i.cat === 'outil') return 'armes';
  if (i.cat === 'armure') return /^(plaque|casque|cotte|chausses|heaume|plastron|greves|solerets)/.test(i.id) ? 'armes' : 'etoffe';
  if (i.cat === 'bijou' || /^(minerai|lingot|charbon$|clous|pierre|silex|argile|brique|cristal|gemme)/.test(i.id)) return 'metal';
  if (/^(bois|branche|planche|resine|roseau|charbon_bois)/.test(i.id)) return 'bois';
  return /^(lin|fibre|toile|etoffe|soie|fourrure|peau|cuir|corde|plume)/.test(i.id) ? 'etoffe' : 'divers';
}
/** Maison des doléances : ce dont chaque métier manque, et combien. « repos » : villageois sans poste. */
export const wants: Record<string, [string, number][]> = {
  repos: [['baies', 10], ['bois', 8], ['lin', 6]], menuisier: [['resine', 5], ['bois', 14]], fondeur: [['argile', 12], ['charbon', 6]], forgeron: [['minerai_fer', 6], ['charbon', 8]],
  tanneur: [['peau', 6], ['sel', 6]], tisserand: [['lin', 10], ['plume', 8]], cuisinier: [['champignon', 8], ['viande_crue', 6]], apothicaire: [['herbe', 10], ['baies', 12]],
  meunier: [['ble', 12], ['pierre', 12]], cultivateur: [['branche', 12], ['pierre', 10]], bucheron: [['corde', 3], ['silex', 5]], macon: [['corde', 3], ['argile', 10]], carrier: [['torche', 4], ['corde', 3]],
  mineur: [['torche', 5], ['viande_cuite', 4]], chasseur: [['fleche', 20], ['silex', 6]], pecheur: [['corde', 3], ['roseau', 10]], paysan: [['bois', 10], ['silex', 5]],
  fermier: [['branche', 12], ['roseau', 10]], colporteur: [['planche', 8], ['outre', 2]], garde: [['torche', 4], ['bandage', 3]], pretre: [['bandage', 3], ['herbe', 8]], armurier: [['cuir', 3], ['suif', 5]],
};
/** Ce qu'un villageois demande qu'on lui montre. */
export const lessons: [string, number][] = [['torche', 4], ['corde', 3], ['bandage', 3], ['fleche', 20], ['outre', 2], ['viande_cuite', 5], ['galette', 4], ['charbon_bois', 6], ['tisane', 3]];
