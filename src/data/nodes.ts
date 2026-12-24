import type { NodeDef } from '../core/types';
import { byId, drops } from './util';
/** Convention d'équilibrage : un coup d'outil retire environ 10 x puissance (main nue : 5) ; hp 10 = ramassage immédiat au 1er ou 2e geste. */
const N = (id: string, name: string, sprite: NodeDef['sprite'], tool: NodeDef['tool'], minPower: number, hp: number, d: string, prof: NodeDef['prof'], xp: number, respawnDays: number, solid: boolean, x: Partial<NodeDef> = {}): NodeDef =>
  ({ id, name, sprite, tool, minPower, hp, drops: drops(d), prof, xp, respawnDays, solid, ...x });
export const nodes = byId<NodeDef>([
  N('chene', 'Chêne', 'oak', 'hache', 1, 45, 'bois:3-5 branche:1-2', 'bucheronnage', 5, 5, true),
  N('pin', 'Pin', 'pine', 'hache', 1, 40, 'bois:3-4 resine:1-2@60 branche:1@60', 'bucheronnage', 5, 5, true),
  N('bouleau', 'Bouleau', 'birch', 'hache', 1, 30, 'bois:2-3 branche:1-3 fibre:1-2@40', 'bucheronnage', 4, 4, true),
  N('vieux_chene', 'Chêne ancien', 'oak', 'hache', 3, 160, 'bois_dur:2-4 bois:2-4', 'bucheronnage', 16, 9, true, { tint: '#3f5a2c' }),
  N('arbre_mort', 'Arbre mort', 'deadtree', 'hache', 1, 25, 'bois:1-2 branche:2-3', 'bucheronnage', 3, 5, true, { handAllowed: true }),
  N('souche', 'Vieille souche', 'stump', 'hache', 1, 25, 'bois:1-2 champignon:1@30', 'bucheronnage', 3, 6, true, { handAllowed: true }),
  N('pommier', 'Pommier sauvage', 'oak', null, 0, 10, 'pomme:2-4 branche:1@40', 'cueillette', 3, 3, true, { tint: '#6f9c3f' }),
  N('buisson', 'Buisson', 'bush', null, 0, 10, 'branche:2-3 fibre:1-3', 'cueillette', 2, 2, false),
  N('ortie', 'Touffe d\'orties', 'herb', null, 0, 10, 'fibre:3-5', 'cueillette', 2, 2, false, { tint: '#7f9f4f' }),
  N('buisson_baies', 'Buisson à baies', 'berrybush', null, 0, 10, 'baies:3-5 graine_navet:1@12 graine_oignon:1@12', 'cueillette', 2, 2, false),
  N('cailloux', 'Cailloux', 'rock', null, 0, 10, 'pierre:2-3 silex:1@50', 'minage', 2, 2, false, { tint: '#a5a297' }),
  N('bois_flotte', 'Bois flotté', 'driftwood', null, 0, 10, 'branche:2-4 bois:1@50', 'cueillette', 2, 2, false),
  N('rocher', 'Rocher', 'rock', 'pioche', 1, 40, 'pierre:4-6 silex:1-2@50', 'minage', 4, 5, true),
  N('filon_cuivre', 'Filon de cuivre', 'copperrock', 'pioche', 1, 50, 'minerai_cuivre:3-5 pierre:1-2', 'minage', 7, 5, true),
  N('filon_charbon', 'Filon de houille', 'coalrock', 'pioche', 1, 45, 'charbon:3-5 pierre:1', 'minage', 6, 5, true),
  N('filon_fer', 'Filon de fer', 'ironrock', 'pioche', 2, 80, 'minerai_fer:3-5 pierre:1-2', 'minage', 10, 6, true),
  N('filon_argent', "Filon d'argent", 'silverrock', 'pioche', 3, 130, 'minerai_argent:2-4 pierre:1', 'minage', 16, 8, true),
  N('filon_or', "Filon d'or", 'goldrock', 'pioche', 4, 190, 'minerai_or:2-3 pierre:1', 'minage', 24, 10, true),
  N('cristaux', 'Grappe de cristaux', 'crystal', 'pioche', 3, 120, 'cristal:1-3', 'minage', 16, 8, true),
  N('roche_sel', 'Banc de sel gemme', 'saltrock', 'pioche', 1, 40, 'sel:3-5', 'minage', 5, 5, true),
  N('argiliere', 'Argile affleurante', 'claypit', null, 0, 20, 'argile:3-5', 'minage', 3, 3, false),
  N('roseliere', 'Roseaux', 'reeds', null, 0, 10, 'roseau:4-6', 'cueillette', 2, 2, false),
  N('lin_sauvage', 'Lin sauvage', 'flax', null, 0, 10, 'lin:2-3 graine_lin:1@35', 'cueillette', 3, 3, false),
  N('ble_sauvage', 'Épis sauvages', 'flax', null, 0, 10, 'ble:1-2 orge:1-2 graine_ble:1@35 graine_orge:1@35', 'cueillette', 3, 3, false, { tint: '#d9b44a' }),
  N('potager_abandonne', 'Potager à l\'abandon', 'bush', null, 0, 10, 'chou:1@50 oignon:1@50 graine_chou:1-2@45 graine_courge:1-2@40 graine_navet:1-2@40 graine_oignon:1@40', 'cueillette', 4, 6, false, { tint: '#9ab35a' }),
  N('herbe_plaies', 'Herbe à plaies', 'herb', null, 0, 10, 'herbe:1-3', 'cueillette', 3, 2, false),
  N('fleurs_lune', 'Fleurs de lune', 'flower', null, 0, 10, 'fleur_lune:1-3', 'cueillette', 3, 3, false),
  N('champignons', 'Champignons', 'mushroom', null, 0, 10, 'champignon:1-3', 'cueillette', 3, 2, false),
  N('banc_poissons', 'Remous poissonneux', 'fishspot', 'canne', 1, 30, 'poisson:1-3', 'peche', 6, 1, false),
  N('tas_os', "Tas d'os", 'bonepile', null, 0, 10, 'os:2-4', 'cueillette', 2, 4, false),
  N('toiles', "Toiles d'araignée", 'web', null, 0, 10, 'soie:1-3', 'cueillette', 4, 4, false),
  N('coffre_ancien', 'Coffre oublié', 'chestloot', null, 0, 10, 'potion_soin:1-2@50 torche:1-3@40 clous:4-10@40 corde:1-2@40 lingot_cuivre:1-2@30 lingot_fer:1@15 gemme:1@6 anneau_cuivre:1@8', 'cueillette', 10, 12, true),
]);
