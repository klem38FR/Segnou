/**
 * Icônes des compétences. Règle : dans la barre (actives et auras), un symbole n'appartient qu'à une compétence ;
 * dans un arbre, aucun symbole ne revient ; une passive porte l'emblème de son arbre, une amélioration celui de l'active qu'elle change.
 */
import type { IconShape, SkillDef, SpecDef, SpecId, WeaponFam, WeaponFamDef } from '../core/types';
const parse = (s: string) => Object.fromEntries(s.trim().split(/\s+/).map(p => p.split(':'))) as Record<string, IconShape>;
const SHAPES = parse(`
  taille:slash moulinet:whirl assommoir:mace fracas:impact estoc:thrust grand_balayage:sweep tir_franc:arrow eventail_de_fleches:fan trait_lueur:bolt coup_de_tonnerre:lightning
  entaille:knife jet_de_lames:blades fente:waraxe lancer_de_hachette:axethrow heurt:shield mur_mobile:wall grand_fendant:greatsword tour_de_force:doublespin ecrasement:warhammer enclume:anvil
  fendoir:greataxe abattage:timber fauchaison:scythe heure_des_moissons:hourglass lacerer:scratch bond_du_lynx:paw carreau_lourd:crossbow carreau_explosif:bomb double_detente:handbow salve_tournante:salve carreau_perdu:arrow ambidextrie:blades page_arrachee:page chapitre_interdit:tome etincelle:wand arabesque:spiral
  frappe_lourde:cleave cri_guerre:shout charge:bull tourbillon:tornado rage:angry fureur_froide:fist seisme:quake
  coup_bouclier:shieldbash tenir:tower ruee:dash coup_de_talon:boots banniere:banner second_souffle:breath forteresse:castle
  tir_ajuste:target appel_loup:wolf piege_machoires:trap volee:volley marque_du_gibier:eye pluie_de_fleches:arrowrain fleche_du_destin:comet
  coup_bas:backstab pas_ombre:footsteps lancer_de_lames:shuriken nuage_acre:cloud voile_de_nuit:moon danse_des_lames:crossblades double_obscur:mask
  trait_feu:fireball cercle_de_braises:firering gerbe:sparks flammeche:imp manteau_de_flammes:robe pluie_braises:meteor embrasement:explosion
  eclat_de_givre:shard anneau_givre:frostring armure_de_glace:chest pic_de_glace:icicles bise:wind blizzard:snow gardien_de_glace:golem
  eclat_sacre:light imposition:hand benediction:halo marteau_de_lumiere:hammer sol_consacre:sunring aura_de_grace:candle colonne_de_lumiere:pillar asile:temple
  ronces:thorns gardien:treant ecorce:log essaim:bee renouveau:sprout bosquet:tree colere_de_la_foret:roots

  contretemps:hourglass garde_haute:shield onde_de_choc:quake allonge:spear pointe_seconde:knife oeil_du_piquier:eye fleche_soeur:volley reflux:spiral coup_en_travers:crossblades revers:backstab doigts_agiles:hand jet_de_lames:blades
  fer_ebreche:sickle mauvaise_foi:mask garde_sure:tower umbo:ring dos_au_mur:brick rebond:shieldbash retour_de_lame:slash secousse:quake ebranchage:tree glanage:heart double_griffure:claws instinct:eye
  second_cran:bolt relecture:eye poignet_vif:hand etincelles_jumelles:star echo:lightning economie_de_gestes:hourglass grand_andain:sweep
  poigne:hand cri_qui_porte:wind jambes_de_route:footsteps coup_double:crossblades oeil_du_cyclone:eye rage_sans_fin:fire repliques:impact large_entaille:sweep
  bras_ferme:fist choc_sourd:helmet sang_froid:frost represailles:thorns riposte:crossblades corps_de_ferme:heart second_souffle:breath
  oeil_vif:feather meute:paw pieges_enfouis:roots volee_dense:fan chef_de_meute:heart curee:meat pas_leger:footsteps chasseur_patient:hourglass
  plaie_ouverte:scratch sangsue:heart ombre_portee:spiral opportuniste:coin pas_double:boots point_vital:target derobade:wind
  sang_chaud:heart cercle_large:ring tison:torch trait_ardent:coal braises_tenaces:candle brasier:brick grande_gerbe:fan flammes_soeurs:volley retour_de_flamme:spiral coeur_fourneau:anvil
  calme_hiver:moon anneau_large:ring peau_de_verglas:shield lame_froide:sword pic_fendu:spear souffle_blanc:cloud vieux_glacier:stone patience:hourglass nuit_blanche:eye tombeau:brick eclats_multiples:gem
  ferveur:fire eclat_large:star vigile:torch mains_sures:bandage arme_benie:mace benediction_ample:scroll marteau_eclatant:explosion jugement:bolt abnegation:chest sol_profond:quake psalmodie:book eblouissement:eye
  seve:potion second_gardien:golem renouveau:sprout spores:cloud sang_vert:light printemps:flower ecorce_epineuse:trap simples:herb nid_furieux:mushroom
`);
const TINT: Record<string, string> = { physique: '#e6d9c2', feu: '#f58a3c', givre: '#9fdcf2', poison: '#a6cf4f', sacre: '#ffe08a' };
/** Couleur d'après l'effet : on reconnaît le feu, le givre, le soin, avant de lire. */
const tint = (s: SkillDef): string => { const e = s.effect ?? s.pulse ?? s.hit; return e && 'dmgType' in e && e.dmgType ? TINT[e.dmgType] : s.effect?.type === 'heal' ? '#8fd67a' : s.effect?.type === 'summon' ? '#c9b8e8' : '#e8cf9a'; };
export function dressSkills(skills: Record<string, SkillDef>, specs: Record<SpecId, SpecDef>, weapons: Record<WeaponFam, WeaponFamDef>) {
  const emblem = (t: string): IconShape => t === 'mains' ? 'hand' : (specs[t as SpecId] ?? weapons[t as WeaponFam]).icon.shape;
  for (const s of Object.values(skills)) { s.icon.shape = SHAPES[s.id] ?? s.icon.shape; s.icon.ground = s.icon.color; }
  for (const s of Object.values(skills)) {
    s.icon.color = tint(s.kind === 'modif' ? skills[s.of!] : s); if (s.kind === 'passif' || s.kind === 'declenche') s.icon.mark = emblem(s.tree); else if (s.kind === 'modif') s.icon.mark = skills[s.of!].icon.shape;
  }
}
