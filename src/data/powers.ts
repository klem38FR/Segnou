/**
 * Capacités portées par les objets rares (1), épiques (2) et uniques (la leur). Une arme ou un bouclier porte déjà la compétence de sa famille (armskills.ts) : sa rareté n'en ajoute qu'une.
 * passif : agit tant que l'objet est porté ; declenche : part seul, sur un coup donné ou reçu ; actif : touche Y ou bouton.
 * Le rang d'une capacité est le palier de l'objet (1 à 9), un peu plus sur une arme rare (powerRank). slots vide : réservée à des objets uniques.
 */
import type { EquipSlot, ModKey, PowerDef, StatMods, ActiveEffect } from '../core/types';
import type { Line } from '../core/rarity';
import { PORTEE_ALLIES } from '../core/bonus';
import { armSkills } from './armskills';
import { byId } from './util';
type S = EquipSlot | 'outil';
const ARME: S[] = ['arme'], CORPS: S[] = ['tete', 'torse', 'jambes', 'pieds'], TETE: S[] = ['tete', 'anneau', 'amulette'], BIJOU: S[] = ['anneau', 'amulette'], GRAND: S[] = ['torse', 'bouclier', 'amulette'], OUTIL: S[] = ['outil'];
const passif = (id: string, name: string, slots: S[], mods: StatMods, perRank: StatMods, line?: Line[]): PowerDef => ({ id, name, kind: 'passif', slots, mods, perRank, line });
const proc = (id: string, name: string, on: 'frappe' | 'blesse', chance: number, cooldown: number, slots: S[], effect: ActiveEffect, line?: Line[]): PowerDef => ({ id, name, kind: 'declenche', slots, proc: { on, chance }, cooldown, effect, line });
const actif = (id: string, name: string, cooldown: number, cost: { mana?: number; stamina?: number }, slots: S[], effect: ActiveEffect, line?: Line[]): PowerDef => ({ id, name, kind: 'actif', slots, cooldown, ...cost, effect, line });
const zone = (at: 'self' | 'cursor', radius: number, mult: number, multPerRank: number, dmgType: 'physique' | 'feu' | 'givre' | 'poison' | 'sacre', x: object = {}): ActiveEffect => ({ type: 'aoe', at, radius, range: 9, mult, multPerRank, dmgType, ...x });
const buff = (name: string, duration: number, mods: StatMods, modsPerRank: StatMods = {}): ActiveEffect => ({ type: 'buff', name, duration, mods, modsPerRank });
/** Le même, pour soi et ses alliés proches. */
const cri = (name: string, duration: number, mods: StatMods, modsPerRank: StatMods = {}): ActiveEffect => ({ type: 'buff', name, duration, mods, modsPerRank, allies: PORTEE_ALLIES });

export const powers = byId<PowerDef>([
  // ----- Armes, déclenchées -----
  proc('braise', 'Braise vive', 'frappe', 0.16, 3, ARME, zone('cursor', 1.8, 0.45, 0.07, 'feu', { status: { id: 'brulure', chance: 0.6, duration: 3, dps: 6 } })),
  proc('morsure_gel', 'Morsure du gel', 'frappe', 0.16, 3.5, ARME, zone('cursor', 1.7, 0.4, 0.06, 'givre', { status: { id: 'gel', chance: 0.8, duration: 2 } })),
  proc('jugement', 'Jugement', 'frappe', 0.12, 4, ARME, zone('cursor', 1.5, 0.7, 0.09, 'sacre')),
  proc('venin', 'Trait de venin', 'frappe', 0.18, 3, ARME, { type: 'projectile', count: 3, spread: 30, speed: 13, range: 7, mult: 0.3, multPerRank: 0.05, dmgType: 'poison', status: { id: 'poison', chance: 0.7, duration: 4, dps: 6 } }, ['dex']),
  proc('soif', 'Soif de sang', 'frappe', 0.12, 6, ARME, { type: 'heal', pct: 3, pctPerRank: 0.5 }, ['str', 'dex']),
  proc('cadence', 'Cadence', 'frappe', 0.14, 9, ARME, buff('Cadence', 4, { atkSpeedPct: 14 }, { atkSpeedPct: 2 }), ['str', 'dex']),
  proc('resonance', 'Résonance', 'frappe', 0.16, 9, ARME, buff('Résonance', 5, { spellPct: 12, manaRegen: 2 }, { spellPct: 2, manaRegen: 0.5 }), ['int']),
  // ----- Armes, actives -----
  actif('fauchage', 'Grand fauchage', 14, { stamina: 18 }, ARME, { type: 'melee', range: 2.6, arc: 360, mult: 1.6, multPerRank: 0.12, dmgType: 'physique', knockback: 0.7 }, ['str']),
  actif('volee', 'Volée', 14, { stamina: 16 }, ARME, { type: 'projectile', count: 5, spread: 40, speed: 17, range: 10, mult: 0.6, multPerRank: 0.05, dmgType: 'physique', pierce: true }, ['dex']),
  actif('pluie_astres', "Pluie d'astres", 18, { mana: 22 }, ARME, zone('cursor', 2.8, 0.65, 0.06, 'sacre', { ticks: 4 }), ['int']),
  actif('pas_ombre', "Pas de l'ombre", 12, { stamina: 14 }, ARME, { type: 'dash', distance: 5, mult: 1.1, multPerRank: 0.1, dmgType: 'physique' }, ['dex', 'str']),
  // ----- Protections, déclenchées -----
  proc('rempart_reflexe', 'Rempart réflexe', 'blesse', 0.2, 12, [...CORPS, 'bouclier'], buff('Rempart réflexe', 5, { armor: 24 }, { armor: 14 }), ['str']),
  proc('represailles', 'Représailles', 'blesse', 0.2, 6, [...CORPS, 'bouclier'], zone('self', 2.2, 0.5, 0.07, 'physique'), ['str']),
  proc('derobade', 'Dérobade', 'blesse', 0.2, 12, CORPS, buff('Dérobade', 3, { dodgePct: 14, moveSpeedPct: 10 }, { dodgePct: 1.5 }), ['dex']),
  proc('nova_givre', 'Nova de givre', 'blesse', 0.2, 8, CORPS, zone('self', 2.6, 0.45, 0.07, 'givre', { status: { id: 'gel', chance: 1, duration: 2 } }), ['int']),
  proc('second_souffle', 'Second souffle', 'blesse', 0.12, 20, [...CORPS, 'bouclier', ...BIJOU], { type: 'heal', pct: 7, pctPerRank: 1 }),
  // ----- Protections et bijoux, passives -----
  passif('peau_pierre', 'Peau de pierre', [...CORPS, 'bouclier'], { armor: 8, vit: 1 }, { armor: 5, vit: 1 }, ['str']),
  passif('ronces', 'Ronces', [...CORPS, 'bouclier'], { epines: 3 }, { epines: 3 }, ['str']),
  passif('pas_leger', 'Pas léger', ['jambes', 'pieds', 'anneau', 'dos'], { moveSpeedPct: 3, dodgePct: 1 }, { moveSpeedPct: 0.6, dodgePct: 0.4 }, ['dex']),
  passif('oeil_faucon', 'Œil du faucon', [...TETE, 'torse'], { critPct: 2, critDmgPct: 5 }, { critPct: 0.6, critDmgPct: 2 }, ['dex']),
  passif('esprit_clair', 'Esprit clair', [...TETE, 'torse', 'jambes'], { cdrPct: 3, manaRegen: 0.5 }, { cdrPct: 0.6, manaRegen: 0.3 }, ['int']),
  passif('courants', 'Courants profonds', [...CORPS, ...BIJOU, 'dos'], { manaMax: 12, spellPct: 2 }, { manaMax: 7, spellPct: 1 }, ['int']),
  passif('grand_marcheur', 'Grand marcheur', [...CORPS, ...BIJOU, 'dos'], { hungerPct: -8, thirstPct: -8, carry: 8 }, { carry: 4 }),
  passif('coeur_vaillant', 'Cœur vaillant', [...CORPS, ...BIJOU, 'bouclier', 'dos'], { hpMax: 10, hpRegen: 0.4 }, { hpMax: 9, hpRegen: 0.2 }),
  // ----- Protections et bijoux, actives -----
  actif('barriere', 'Barrière', 40, { stamina: 20 }, GRAND, buff('Barrière', 6, { armor: 60, blockPct: 10 }, { armor: 22 }), ['str']),
  actif('eclipse', 'Éclipse', 35, { stamina: 18 }, GRAND, buff('Éclipse', 4, { dodgePct: 28, moveSpeedPct: 20 }, { critPct: 2 }), ['dex']),
  actif('surcharge', 'Surcharge', 35, { mana: 15 }, GRAND, buff('Surcharge', 6, { spellPct: 18, cdrPct: 15 }, { spellPct: 4 }), ['int']),
  actif('benediction', 'Bénédiction', 50, { mana: 14 }, GRAND, { type: 'heal', pct: 18, pctPerRank: 2 }),
  actif('ralliement', 'Cri de ralliement', 40, { stamina: 15 }, GRAND, cri('Cri de ralliement', 8, { dmgPct: 10, armor: 15 }, { dmgPct: 1.5, armor: 5 })),
  // ----- Sacs -----
  passif('fourre_tout', 'Fourre-tout', ['dos'], { carry: 15, harvestPct: 3 }, { carry: 5, harvestPct: 1 }), passif('poche_secrete', 'Poche secrète', ['dos'], { goldPct: 8, pricePct: 2 }, { goldPct: 2, pricePct: 0.5 }),
  // ----- Outils -----
  { id: 'abondance', name: 'Abondance', kind: 'passif', slots: OUTIL, tool: { doublePct: 10, doublePerRank: 3 } },
  { id: 'inlassable', name: 'Inlassable', kind: 'passif', slots: OUTIL, tool: { free: true } },
  { id: 'trempe', name: 'Trempe parfaite', kind: 'passif', slots: OUTIL, tool: { wearPct: -50 } },
  // ----- Réservées aux objets uniques -----
  proc('ordre_dernier', 'Tenez !', 'frappe', 0.2, 10, [], cri('Tenez !', 6, { dmgPct: 12, armor: 30 }, { armor: 8 })),
  proc('moisson', 'Moisson', 'frappe', 0.25, 5, [], { type: 'melee', range: 3, arc: 360, mult: 0.7, multPerRank: 0.08, dmgType: 'physique' }),
  actif('veille', 'Veille éternelle', 30, { mana: 25 }, [], zone('self', 4, 0.6, 0.07, 'sacre', { ticks: 5 })),
  actif('invitation', 'Invitation à dîner', 16, { stamina: 14 }, [], { type: 'dash', distance: 6, mult: 1.8, multPerRank: 0.15, dmgType: 'poison', status: { id: 'poison', chance: 1, duration: 5, dps: 16 } }),
  actif('meridien', 'Ligne du méridien', 16, { stamina: 16 }, [], { type: 'projectile', count: 1, spread: 0, speed: 24, range: 16, mult: 2.6, multPerRank: 0.2, dmgType: 'physique', pierce: true }),
  actif('couronnement', 'Couronnement', 60, { stamina: 25 }, [], cri('Couronnement', 10, { dmgPct: 15, armor: 40, hpRegen: 6 }, { dmgPct: 2 })),
  actif('rempart_royaume', 'Dernier rempart', 60, { stamina: 25 }, [], { type: 'summon', enemy: 'golem_allie', count: 1, duration: 30, power: 60 }),
  passif('promesse', 'Promesse tenue', [], { hpRegen: 1.5, dmgPct: 3 }, { hpRegen: 0.4 }),
  ...armSkills,
]);
/** Sur une arme, la seconde compétence répond aux bonus tirés avec elle : une lame torride a plus de chances de porter Braise vive. */
const LIKES: Record<string, ModKey[]> = {
  braise: ['feuPct', 'dmgFlat'], morsure_gel: ['givrePct', 'spi'], jugement: ['sacrePct', 'penPct'], venin: ['poisonPct', 'letalite'], soif: ['lifestealPct', 'vit'], cadence: ['atkSpeedPct', 'dex'], resonance: ['spellPct', 'cdrPct'],
  fauchage: ['dmgPct', 'meleePct', 'str'], volee: ['rangedPct', 'dmgPct'], pluie_astres: ['int', 'penMagPct'], pas_ombre: ['critPct', 'critDmgPct'],
  rempart_reflexe: ['str', 'armor'], represailles: ['blockPct'], second_souffle: ['spi'], peau_pierre: ['armor', 'resFeu'], ronces: ['epines'], coeur_vaillant: ['hpMax', 'vit'], barriere: ['blockPct', 'armor'], eclipse: ['dex'], surcharge: ['int'], benediction: ['spi', 'staMax'], ralliement: ['str', 'hpMax'],
};
for (const id in LIKES) powers[id].likes = LIKES[id];
/** Capacité de chaque objet unique. */
export const UNIQUE_POWERS: Record<string, string[]> = {
  tranche_dime: ['cadence'], dernier_mot: ['jugement'], faux_du_beau_pere: ['moisson'], dent_de_guigard: ['morsure_gel'], murmure: ['oeil_faucon'], ligne_de_crete: ['volee'], chandelle: ['braise'], marge: ['resonance'], pelisse_vieille_griffe: ['represailles'], bottes_passeur: ['pas_leger'], ecu_des_communs: ['barriere'], anneau_promesse: ['promesse'],
  hotte_du_colporteur: ['poche_secrete'], sac_sans_fond: ['fourre_tout'],
  dernier_ordre: ['ordre_dernier'], clef_de_garnison: ['fauchage'], oeil_ouvert: ['veille'], voile_abbesse: ['nova_givre'], couvert_du_marquis: ['invitation'], gants_de_reception: ['venin'], meridien: ['meridien'], table_des_distances: ['pluie_astres'], couronne_creuse: ['couronnement'], mur_du_royaume: ['rempart_royaume'],
};
