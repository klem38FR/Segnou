/** Tri et filtre des cases : l'inventaire de base, le sac porté et les coffres. */
import type { ItemCat, ItemDef } from './types';

export type SortKey = 'recent' | 'nom' | 'nomInverse' | 'puissance' | 'puissanceInverse' | 'type' | 'rarete' | 'quantite';
export const SORTS: Record<SortKey, string> = { recent: 'Derniers récupérés', nom: 'Nom, A à Z', nomInverse: 'Nom, Z à A', puissance: 'Puissance, forte en tête', puissanceInverse: 'Puissance, faible en tête', type: 'Type', rarete: 'Rareté', quantite: 'Quantité' };
/** Ordre des catégories, dans le tri par type comme dans la liste du filtre. */
export const CATS: ItemCat[] = ['arme', 'bouclier', 'armure', 'bijou', 'munition', 'outil', 'potion', 'nourriture', 'livre', 'quete', 'graine', 'composant', 'ressource'];

export type Matter = 'bois' | 'pierre' | 'minerai' | 'metal' | 'textile' | 'bete' | 'plante' | 'gemme';
export const MATTER: Record<Matter, string> = { bois: 'Bois', pierre: 'Pierre et terre', minerai: 'Minerais et charbon', metal: 'Métaux', textile: 'Fibres et étoffes', bete: 'Peaux et bêtes', plante: 'Plantes', gemme: 'Gemmes et magie' };
const IDS: Record<Matter, string> = {
  bois: 'branche bois bois_dur planche', pierre: 'pierre silex argile brique sel', minerai: 'charbon charbon_bois minerai_cuivre minerai_fer minerai_argent minerai_or',
  metal: 'lingot_cuivre lingot_fer lingot_acier lingot_argent lingot_or lingot_runique lingot_ancien lingot_lunaire lingot_solaire lingot_royal alliage_or_argent alliage_or_runique alliage_or_solaire cloche_or_argent cloche_or_runique cloche_or_solaire clous',
  textile: 'fibre roseau lin soie corde toile etoffe', bete: 'peau fourrure cuir cuir_bouilli os plume suif venin', plante: 'herbe fleur_lune resine farine',
  gemme: 'cristal gemme essence ecaille noyau eclat_rune ame_ancienne poussiere_lune ambre_solaire fragment_couronne',
};
const OF = new Map((Object.keys(IDS) as Matter[]).flatMap(m => IDS[m].split(' ').map((id): [string, Matter] => [id, m])));
/** Matière d'une ressource ou d'un composant ; rien pour le reste. */
export const matterOf = (id: string): Matter | undefined => OF.get(id);
/** Filtre : '' (tout), une catégorie, ou une matière précédée de « m: ». */
export const passes = (d: ItemDef, f: string) => !f || (f.startsWith('m:') ? matterOf(d.id) === f.slice(2) : d.cat === f);
