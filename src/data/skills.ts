/**
 * Arbres de compétences. Une spécialisation : barre de maîtrise (24 rangs) qui ouvre six paliers, puis
 * actives, passives, améliorations d'actives, auras et effets déclenchés. Une arme : deux passives qui montent dès le premier rang de sa nature, puis une déclenchée et une active, en milieu et en fin de partie (page Armes).
 * La compétence de départ, elle, est portée par l'arme : voir armskills.ts.
 */
import type { ActiveEffect, DamageType, IconShape, SkillDef, SkillKind, SkillMod, StatMods, StatusApply, TreeId } from '../core/types';
import { PORTEE_ALLIES } from '../core/bonus';
import { ARMES, NATURE_MAX, natureId, natureLevel } from '../core/skills';
import { byId } from './util';
import { specs } from './classes';
import { weapons } from './weapons';

export const TIERS = [1, 4, 8, 12, 17, 22], WEAPON_TIERS = [1, 1, natureLevel(12), natureLevel(16)];
let tree: TreeId = 'epee', out: SkillDef[] = [];
const spec = (t: TreeId) => t in specs;
type X = Partial<SkillDef>;
const add = (kind: SkillKind, row: number, col: number, id: string, name: string, shape: IconShape, maxRank: number, desc: string, x: X) => {
  const color = spec(tree) ? specs[tree as 'foi'].color : weapons[tree as 'epee'].color;
  out.push({ id, tree, name, desc, kind, maxRank, row, col, need: (spec(tree) ? TIERS : WEAPON_TIERS)[row], icon: { shape, color }, ...x });
};
type C = { m?: number; e?: number }; // coût : mana, endurance
/** Active. */ const A = (r: number, c: number, id: string, name: string, sh: IconShape, cost: C, cooldown: number, effect: ActiveEffect, desc: string, x: X = {}) => add('actif', r, c, id, name, sh, x.maxRank ?? 8, desc, { mana: cost.m, stamina: cost.e, cooldown, effect, ...x });
/** Passive. */ const P = (r: number, c: number, id: string, name: string, sh: IconShape, mods: StatMods, desc: string, x: X = {}) => add('passif', r, c, id, name, sh, x.maxRank ?? 6, desc, { mods, ...x });
/** Amélioration d'une active. */ const M = (r: number, c: number, of: string, id: string, name: string, sh: IconShape, mod: SkillMod, desc: string, x: X = {}) => add('modif', r, c, id, name, sh, x.maxRank ?? 6, desc, { of, mod, requires: [of], ...x });
/** Aura. */ const U = (r: number, c: number, id: string, name: string, sh: IconShape, reserve: number, mods: StatMods, desc: string, x: X = {}) => add('aura', r, c, id, name, sh, x.maxRank ?? 6, desc, { reserve, mods, cooldown: 1, ...x });
/** Déclenchée. */ const D = (r: number, c: number, id: string, name: string, sh: IconShape, on: 'frappe' | 'blesse', chance: number, chancePerRank: number, cooldown: number, effect: ActiveEffect, desc: string, x: X = {}) => add('declenche', r, c, id, name, sh, x.maxRank ?? 6, desc, { proc: { on, chance, chancePerRank }, cooldown, effect, ...x });

const mel = (range: number, arc: number, mult: number, multPerRank: number, o: Partial<Extract<ActiveEffect, { type: 'melee' }>> = {}): ActiveEffect => ({ type: 'melee', range, arc, mult, multPerRank, dmgType: 'physique', ...o });
const tir = (dmgType: DamageType, count: number, spread: number, speed: number, range: number, mult: number, multPerRank: number, o: Partial<Extract<ActiveEffect, { type: 'projectile' }>> = {}): ActiveEffect => ({ type: 'projectile', count, spread, speed, range, mult, multPerRank, dmgType, ...o });
const soi = (dmgType: DamageType, radius: number, mult: number, multPerRank: number, o: Partial<Extract<ActiveEffect, { type: 'aoe' }>> = {}): ActiveEffect => ({ type: 'aoe', at: 'self', range: 0, radius, mult, multPerRank, dmgType, ...o });
const zone = (dmgType: DamageType, radius: number, range: number, mult: number, multPerRank: number, o: Partial<Extract<ActiveEffect, { type: 'aoe' }>> = {}): ActiveEffect => ({ type: 'aoe', at: 'cursor', radius, range, mult, multPerRank, dmgType, ...o });
const buff = (name: string, duration: number, mods: StatMods, modsPerRank: StatMods): ActiveEffect => ({ type: 'buff', name, duration, mods, modsPerRank });
const bond = (distance: number, mult: number, multPerRank: number, dmgType: DamageType = 'physique', status?: StatusApply): ActiveEffect => ({ type: 'dash', distance, mult, multPerRank, dmgType, status });
const st = (id: StatusApply['id'], chance: number, duration: number, dps?: number): StatusApply => ({ id, chance, duration, ...(dps ? { dps } : {}) });

// ==================== ARMES DE PRÉDILECTION ====================
tree = 'epee';
P(0, 1, 'poignet_souple', 'Poignet souple', 'sword', { meleePct: 4, atkSpeedPct: 1 }, "La lame pèse moins quand on cesse de la serrer.", { maxRank: 10 });
P(1, 1, 'garde_haute', 'Garde haute', 'shield', { blockPct: 3, armor: 4 }, "La moitié de l'escrime consiste à ne pas être coupé.", { maxRank: 10 });
D(2, 0, 'contretemps', 'Contretemps', 'star', 'frappe', 0.08, 0.02, 2, mel(1.9, 120, 0.8, 0.1), "Le second coup part avant que l'autre ait compris le premier.", { maxRank: 5 });
A(3, 1, 'moulinet', 'Moulinet', 'whirl', { e: 26 }, 7, mel(2.2, 360, 1.5, 0.2), "Un tour complet, lame à l'horizontale. Prévenir les amis.", { maxRank: 5 });
tree = 'masse';
P(0, 1, 'bras_lourd', 'Bras lourd', 'fist', { meleePct: 4, str: 0.5 }, "Ce n'est pas l'outil qui pèse, c'est l'intention.", { maxRank: 10 });
P(1, 1, 'fend_armure', "Fend-l'armure", 'waraxe', { critDmgPct: 7, critPct: 0.8 }, "Tu frappes là où la plaque s'attache.", { maxRank: 10 });
D(2, 0, 'onde_de_choc', 'Onde de choc', 'wall', 'frappe', 0.07, 0.015, 3, soi('physique', 2, 0.6, 0.08, { status: st('etourdi', 0.5, 0.8) }), "Le sol prend une partie du coup, et la partage.", { maxRank: 5 });
A(3, 1, 'fracas', 'Fracas', 'hammer', { e: 30 }, 9, soi('physique', 3, 1.7, 0.22, { status: st('etourdi', 0.6, 1.2) }), "À deux mains, au sol, avec conviction.", { maxRank: 5 });
tree = 'lance';
P(0, 1, 'allonge', 'Allonge', 'spear', { meleePct: 3, atkSpeedPct: 2 }, "Être loin, c'est déjà être en avance.", { maxRank: 10 });
P(1, 1, 'oeil_du_piquier', 'Œil du piquier', 'eye', { critPct: 1.6, dodgePct: 0.8 }, "Tu regardes les pieds. Les pieds ne mentent pas.", { maxRank: 10 });
D(2, 0, 'pointe_seconde', 'Seconde pointe', 'star', 'frappe', 0.1, 0.02, 2, mel(3.2, 25, 0.75, 0.1), "On retire la lance. On la remet.", { maxRank: 5 });
A(3, 1, 'grand_balayage', 'Grand balayage', 'whirl', { e: 25 }, 7, mel(3, 220, 1.35, 0.18, { knockback: 1.4 }), "La hampe couche tout ce qui tenait debout devant toi.", { maxRank: 5 });
tree = 'arc';
P(0, 1, 'corde_tendue', 'Corde tendue', 'bow', { rangedPct: 4, atkSpeedPct: 1 }, "Cirée le matin, vérifiée à midi.", { maxRank: 10 });
P(1, 1, 'pas_de_tireur', 'Pas de tireur', 'boots', { moveSpeedPct: 1, dodgePct: 1 }, "La meilleure armure d'un archer, c'est l'autre bout du pré.", { maxRank: 10 });
D(2, 0, 'fleche_soeur', 'Flèche sœur', 'arrow', 'frappe', 0.08, 0.02, 1.5, tir('physique', 2, 14, 18, 9, 0.55, 0.07), "Elles étaient trois sur la corde. Tu n'avais pas remarqué.", { maxRank: 5 });
A(3, 1, 'eventail_de_fleches', 'Éventail de flèches', 'arrow', { e: 26 }, 7, tir('physique', 5, 44, 17, 9, 0.8, 0.1), "Cinq flèches, un geste, beaucoup de surprise.", { maxRank: 5, style: 'tir' });
tree = 'baton';
P(0, 1, 'bois_savant', 'Bois savant', 'staff', { spellPct: 4, manaMax: 3 }, "Il a lu plus de livres que toi, à force d'y être appuyé.", { maxRank: 10 });
P(1, 1, 'souffle_long', 'Souffle long', 'potion', { manaRegen: 0.25, cdrPct: 1 }, "Une phrase, une respiration, un sort.", { maxRank: 10 });
D(2, 0, 'reflux', 'Reflux', 'star', 'frappe', 0.1, 0.02, 6, buff('Reflux', 4, { manaRegen: 3 }, { manaRegen: 0.8 }), "Ce que tu as lancé te revient, un peu.", { maxRank: 5 });
A(3, 1, 'coup_de_tonnerre', 'Coup de tonnerre', 'staff', { m: 24 }, 9, soi('physique', 3.2, 1.6, 0.2, { status: st('etourdi', 0.8, 1.2) }), "Le pied du bâton touche terre. La terre répond.", { maxRank: 5 });
tree = 'dague';
P(0, 1, 'doigts_agiles', 'Doigts agiles', 'knife', { critPct: 1.5, atkSpeedPct: 1.5 }, "Ils savaient déjà couper les bourses.", { maxRank: 10 });
P(1, 1, 'pas_feutre', 'Pas feutré', 'boots', { dodgePct: 1.5, moveSpeedPct: 1 }, "Les planches ne grincent que pour les honnêtes gens.", { maxRank: 10 });
D(2, 0, 'revers', 'Revers', 'star', 'frappe', 0.1, 0.02, 1.5, mel(1.6, 120, 0.7, 0.1), "L'autre main avait aussi une idée.", { maxRank: 5 });
A(3, 1, 'jet_de_lames', 'Jet de lames', 'arrow', { e: 20 }, 6, tir('physique', 3, 22, 16, 7, 0.9, 0.12, { status: st('saignement', 0.5, 4, 3) }), "Tu en avais donc combien ?", { maxRank: 5, lance: 'couteau' });

tree = 'hachette';
P(0, 1, 'main_calleuse', 'Main calleuse', 'fist', { meleePct: 4, critPct: 0.6 }, "Le manche a fini par prendre ta forme. Ou l'inverse.", { maxRank: 10 });
P(1, 1, 'mauvaise_foi', 'Mauvaise foi', 'eye', { critDmgPct: 6, letalite: 1.5 }, "Tu vises ce que l'armure ne couvre pas.", { maxRank: 10 });
D(2, 0, 'coup_en_travers', 'Coup en travers', 'star', 'frappe', 0.09, 0.02, 2, mel(1.8, 160, 0.8, 0.1), "Celui-là n'était pas prévu.", { maxRank: 5 });
A(3, 1, 'lancer_de_hachette', 'Lancer de hachette', 'waraxe', { e: 22 }, 6, tir('physique', 1, 0, 15, 8, 2.3, 0.28, { pierce: true, status: st('saignement', 1, 5, 6) }), "Elle revient toujours. À pied, avec toi.", { maxRank: 5, lance: 'hachette' });
tree = 'bouclier';
P(0, 1, 'garde_sure', 'Garde sûre', 'shield', { blockPct: 3, armor: 4 }, "Il se lève avant que tu y penses.", { maxRank: 10 });
P(1, 1, 'dos_au_mur', 'Dos au mur', 'wall', { hpMax: 8, epines: 2 }, "Acculé, tu es à ton aise.", { maxRank: 10 });
D(2, 0, 'rebond', 'Rebond', 'star', 'blesse', 0.14, 0.03, 3, mel(1.8, 160, 0.9, 0.12, { knockback: 1.6 }), "Ce qui tape dedans repart.", { maxRank: 5 });
A(3, 1, 'mur_mobile', 'Mur mobile', 'wall', { e: 26 }, 12, bond(5, 1.4, 0.2, 'physique', st('etourdi', 0.9, 1.2)), "Tu avances. Ce qui est devant aussi.", { maxRank: 5 });
tree = 'espadon';
P(0, 1, 'poigne_double', 'Poigne double', 'fist', { meleePct: 5, staMax: 3 }, "Deux mains, une seule idée.", { maxRank: 10 });
P(1, 1, 'pas_de_cote', 'Pas de côté', 'boots', { dodgePct: 1.2, atkSpeedPct: 1.5 }, "Lourde, oui. Toi, non.", { maxRank: 10 });
D(2, 0, 'retour_de_lame', 'Retour de lame', 'star', 'frappe', 0.1, 0.02, 2.5, mel(2.4, 180, 0.7, 0.09), "Elle allait bien revenir à un moment.", { maxRank: 5 });
A(3, 1, 'tour_de_force', 'Tour de force', 'whirl', { e: 32 }, 8, mel(2.8, 360, 1.7, 0.22, { knockback: 1 }), "Tout le monde recule, volontairement ou non.", { maxRank: 5 });
tree = 'marteau';
P(0, 1, 'dos_de_carrier', 'Dos de carrier', 'chest', { meleePct: 4, carry: 4 }, "Porter le marteau est déjà un métier.", { maxRank: 10 });
P(1, 1, 'brise_plaque', 'Brise-plaque', 'helmet', { penPct: 3, letalite: 1 }, "Tu entends la soudure avant de la voir.", { maxRank: 10 });
D(2, 0, 'secousse', 'Secousse', 'wall', 'frappe', 0.1, 0.02, 3, soi('physique', 2.4, 0.6, 0.08, { status: st('etourdi', 0.6, 0.8) }), "Le sol prend parti.", { maxRank: 5 });
A(3, 1, 'enclume', 'Enclume du ciel', 'warhammer', { e: 36 }, 11, zone('physique', 2.4, 4, 2.6, 0.32, { status: st('etourdi', 1, 1.6) }), "Tu sautes. Le marteau arrive avant toi.", { maxRank: 5 });
tree = 'hache';
P(0, 1, 'sang_de_bucheron', 'Sang de bûcheron', 'log', { meleePct: 3, critDmgPct: 6 }, "Les arbres ne se plaignaient jamais.", { maxRank: 10 });
P(1, 1, 'rancune', 'Rancune', 'fire', { atkSpeedPct: 2, lifestealPct: 0.5 }, "Tu comptes les coups. Les tiens aussi.", { maxRank: 10 });
D(2, 0, 'ebranchage', 'Ébranchage', 'star', 'frappe', 0.1, 0.02, 2.5, mel(2.1, 200, 0.8, 0.1, { status: st('saignement', 0.6, 4, 4) }), "Les membres d'abord. C'est la méthode.", { maxRank: 5 });
A(3, 1, 'abattage', 'Abattage', 'greataxe', { e: 34 }, 9, mel(2.3, 60, 3.4, 0.42), "Attention, ça tombe.", { maxRank: 5 });
tree = 'faux';
P(0, 1, 'dos_de_faucheur', 'Dos de faucheur', 'wheat', { meleePct: 3, lifestealPct: 0.5 }, "Du lever au coucher, sans se plaindre.", { maxRank: 10 });
P(1, 1, 'grand_andain', 'Grand andain', 'whirl', { critPct: 1.2, atkSpeedPct: 1.2 }, "Plus large, plus vite, plus rien debout.", { maxRank: 10 });
D(2, 0, 'glanage', 'Glanage', 'heart', 'frappe', 0.1, 0.02, 6, { type: 'heal', pct: 3, pctPerRank: 0.7 }, "Ce qui reste au sol est à toi.", { maxRank: 5 });
A(3, 1, 'heure_des_moissons', 'Heure des moissons', 'scythe', { e: 32 }, 9, mel(3.2, 360, 1.6, 0.22, { status: st('saignement', 1, 5, 6) }), "Elle vient pour tout le monde. Aujourd'hui, elle est en avance.", { maxRank: 5 });
tree = 'griffes';
P(0, 1, 'instinct', 'Instinct', 'eye', { atkSpeedPct: 2, critPct: 1 }, "Tu bouges avant d'avoir décidé.", { maxRank: 10 });
P(1, 1, 'peau_de_bete', 'Peau de bête', 'hide', { dodgePct: 1.2, lifestealPct: 0.5 }, "On te sent venir, mais trop tard.", { maxRank: 10 });
D(2, 0, 'double_griffure', 'Double griffure', 'star', 'frappe', 0.08, 0.015, 1.2, mel(1.5, 120, 1, 0.12), "Gauche, droite, gauche.", { maxRank: 5 });
A(3, 1, 'bond_du_lynx', 'Bond du lynx', 'dash', { e: 20 }, 6, bond(5, 2, 0.25, 'physique', st('saignement', 1, 5, 5)), "Court, bas, et déjà sur eux.", { maxRank: 5 });
tree = 'arbalete';
P(0, 1, 'manivelle', 'Manivelle graissée', 'gear', { atkSpeedPct: 2.5, rangedPct: 2 }, "Trois tours au lieu de cinq.", { maxRank: 10 });
P(1, 1, 'point_faible', 'Point faible', 'eye', { penPct: 3, critPct: 0.8 }, "Il y a toujours une couture.", { maxRank: 10 });
D(2, 0, 'second_cran', 'Second cran', 'bolt', 'frappe', 0.12, 0.02, 3, tir('physique', 1, 0, 24, 11, 0.8, 0.1), "Tu l'avais armée deux fois.", { maxRank: 5 });
A(3, 1, 'carreau_explosif', 'Carreau de poix', 'fire', { e: 28 }, 9, tir('feu', 1, 0, 18, 11, 2.2, 0.28, { aoe: 2, status: st('brulure', 0.9, 4, 6) }), "De la poix, une mèche, et beaucoup de confiance.", { maxRank: 5, style: 'tir' });
tree = 'pistolet';
P(0, 1, 'ressort_huile', 'Ressort huilé', 'gear', { atkSpeedPct: 2, rangedPct: 3 }, "Il ne grince plus. Les autres, si.", { maxRank: 10 });
P(1, 1, 'pas_chasse', 'Pas chassé', 'boots', { moveSpeedPct: 1, dodgePct: 1.2 }, "Tirer en reculant, c'est encore avancer.", { maxRank: 10 });
D(2, 0, 'carreau_perdu', 'Carreau perdu', 'star', 'frappe', 0.1, 0.02, 1.5, tir('physique', 1, 0, 21, 8, 0.8, 0.1), "Perdu pour toi. Pas pour lui.", { maxRank: 5 });
A(3, 1, 'salve_tournante', 'Salve tournante', 'salve', { e: 28 }, 8, tir('physique', 10, 324, 18, 6.5, 0.9, 0.11), "Un tour sur soi-même, et plus personne debout autour.", { maxRank: 5, style: 'tir' });
tree = 'grimoire';
P(0, 1, 'lecture_du_soir', 'Lecture du soir', 'book', { spellPct: 3, manaMax: 5 }, "Une chandelle, une couverture, un pacte.", { maxRank: 10 });
P(1, 1, 'notes_de_bas_de_page', 'Notes de bas de page', 'scroll', { cdrPct: 1.6, penMagPct: 2 }, "Le plus important est écrit en petit.", { maxRank: 10 });
D(2, 0, 'relecture', 'Relecture', 'star', 'frappe', 0.09, 0.02, 3, soi('feu', 2.4, 0.7, 0.09), "Le livre a tourné la page tout seul.", { maxRank: 5 });
A(3, 1, 'chapitre_interdit', 'Chapitre interdit', 'tome', { m: 34 }, 12, zone('feu', 2.8, 9, 0.8, 0.1, { ticks: 4, status: st('brulure', 0.6, 3, 4) }), "Quelqu'un avait collé ces pages ensemble. Pour une raison.", { maxRank: 5 });
tree = 'baguette';
P(0, 1, 'poignet_vif', 'Poignet vif', 'wand', { spellPct: 2.5, atkSpeedPct: 2 }, "Tout est dans le poignet. Et dans l'intention.", { maxRank: 10 });
P(1, 1, 'economie_de_gestes', 'Économie de gestes', 'potion', { manaRegen: 0.25, critPct: 0.8 }, "Moins on en fait, moins on se trompe.", { maxRank: 10 });
D(2, 0, 'echo', 'Écho', 'bolt', 'frappe', 0.08, 0.015, 1.5, tir('givre', 2, 20, 15, 8, 0.6, 0.08), "Le sort se répète, un peu plus loin.", { maxRank: 5 });
A(3, 1, 'arabesque', 'Arabesque', 'wand', { m: 26 }, 8, tir('givre', 8, 360, 12, 6, 0.9, 0.12, { status: st('gel', 0.7, 2) }), "Un tour sur soi-même, et tout autour gèle.", { maxRank: 5 });

// ==================== GUERRE ====================
tree = 'guerre';
A(0, 0, 'frappe_lourde', 'Frappe lourde', 'slash', { e: 15 }, 3, mel(1.9, 90, 1.95, 0.2, { knockback: 0.8 }), "Un coup, mais un vrai. Repousse la cible.");
P(0, 1, 'poigne', 'Poigne de laboureur', 'fist', { meleePct: 3, carry: 3 }, "Dix ans de charrue dans les avant-bras.", { maxRank: 8 });
A(0, 2, 'cri_guerre', 'Cri de guerre', 'shout', { e: 15 }, 24, { ...buff('Cri de guerre', 12, { dmgPct: 10, staRegen: 2 }, { dmgPct: 3 }), allies: PORTEE_ALLIES } as ActiveEffect, "Renforce les dégâts et réveille les morts, parfois au sens propre.");
M(1, 0, 'frappe_lourde', 'lame_dentelee', 'Lame dentelée', 'gem', { mult: 0.05, status: st('saignement', 0.8, 5, 1.8) }, "Ce qui entre facilement ressort moins bien.");
P(1, 1, 'jambes_de_route', 'Jambes de route', 'boots', { staMax: 6, staRegen: 0.6 }, "Trois nuits de marche, et encore du souffle pour se battre.");
M(1, 2, 'cri_guerre', 'cri_qui_porte', 'Cri qui porte', 'shout', { duration: 1.5, cdPct: 3, mods: { critPct: 1.2 } }, "On l'entend jusqu'au prochain village. On le comprend très bien.");
A(1, 3, 'charge', 'Charge', 'dash', { e: 20 }, 8, bond(5.5, 1.3, 0.16), "Traverse les rangs, tête baissée.");
M(2, 0, 'frappe_lourde', 'large_entaille', 'Large entaille', 'greatsword', { arc: 14, range: 0.06, mult: 0.05 }, "Pourquoi un seul, quand ils se tiennent si bien côte à côte ?");
A(2, 1, 'tourbillon', 'Tourbillon', 'whirl', { e: 24 }, 6, mel(2.2, 360, 1.25, 0.14), "Un tour complet, comme aux foins. Touche tout autour.");
M(2, 3, 'charge', 'charge_brutale', 'Charge brutale', 'helmet', { mult: 0.12, status: st('etourdi', 0.9, 1.1) }, "Le casque en premier. C'est à ça qu'il sert.", { maxRank: 5 });
D(3, 0, 'coup_double', 'Coup double', 'star', 'frappe', 0.12, 0.025, 1.2, mel(2, 110, 1, 0.12), "Le bras repart tout seul. Tu ne vas pas le contrarier.");
M(3, 1, 'tourbillon', 'oeil_du_cyclone', 'Œil du cyclone', 'eye', { range: 0.12, cdPct: 4, mult: 0.05 }, "Au centre, tout est calme. C'est toi, le centre.");
P(3, 2, 'soif_de_sang', 'Soif de sang', 'heart', { lifestealPct: 0.7, meleePct: 1.5 }, "Chaque blessure rendue te rend un peu.");
P(3, 3, 'geste_du_bourreau', 'Geste du bourreau', 'waraxe', { critDmgPct: 7, critPct: 0.7 }, "Propre, net, professionnel.");
A(4, 0, 'rage', 'Rage', 'fire', { e: 20 }, 34, buff('Rage', 10, { atkSpeedPct: 18, moveSpeedPct: 8, armor: -16 }, { atkSpeedPct: 4, lifestealPct: 0.4 }), "Tu ne sens plus les coups. Tu ne sens plus rien, d'ailleurs.", { maxRank: 6 });
M(4, 1, 'tourbillon', 'moisson_rouge', 'Moisson rouge', 'sickle', { mult: 0.04, status: st('saignement', 0.8, 5, 2.4) }, "Les épis tombent, puis continuent de tomber.");
U(4, 2, 'fureur_froide', 'Fureur froide', 'frost', 26, { dmgPct: 3.5, critPct: 0.7 }, "Aucun cri, aucune hâte. C'est bien pire.");
M(5, 0, 'rage', 'rage_sans_fin', 'Rage sans fin', 'fire', { duration: 1.2, cdPct: 5, mods: { dmgPct: 2.5 } }, "Il faudra bien que ça s'arrête. Pas aujourd'hui.", { maxRank: 5 });
A(5, 1, 'seisme', 'Séisme', 'hammer', { e: 42 }, 20, soi('physique', 4.4, 3, 0.4, { status: st('etourdi', 1, 1.8) }), "La colline s'en souvient encore.", { maxRank: 6 });
M(5, 2, 'seisme', 'repliques', 'Répliques', 'wall', { ticks: 0.5, radius: 0.15 }, "Une secousse de plus tous les deux rangs.", { maxRank: 4 });

// ==================== REMPART ====================
tree = 'rempart';
A(0, 0, 'coup_bouclier', 'Coup de bouclier', 'shield', { e: 14 }, 5, mel(1.7, 100, 1.45, 0.15, { knockback: 1.4, status: st('etourdi', 0.8, 1.1) }), "Le bouclier est une arme que l'on tient à l'envers.", { shield: true });
P(0, 1, 'peau_dure', 'Peau dure', 'chest', { armor: 6.4, hpMax: 4 }, "Les coups s'usent sur toi avant que tu t'uses sous eux.", { maxRank: 8 });
P(0, 2, 'bras_ferme', 'Bras ferme', 'wall', { blockPct: 2.5, staMax: 3 }, "On peut taper longtemps. On peut aussi tenir longtemps.");
M(1, 0, 'coup_bouclier', 'choc_sourd', 'Choc sourd', 'helmet', { mult: 0.08, cdPct: 4 }, "Ça résonne dans l'os. Pas dans le tien.");
A(1, 1, 'tenir', 'Tenir', 'wall', { e: 18 }, 28, buff('Tenir', 10, { armor: 40, blockPct: 10 }, { armor: 10, blockPct: 1.5 }), "Tu plantes les pieds. Le reste du monde s'arrange autour.");
P(1, 2, 'sang_froid', 'Sang-froid', 'frost', { resFeu: 3, resGivre: 3, resPoison: 3 }, "Le feu, le gel, le venin : du mauvais temps, rien d'autre.");
A(1, 3, 'ruee', 'Ruée', 'dash', { e: 20 }, 9, bond(4.5, 1.1, 0.12, 'physique', st('etourdi', 0.7, 1)), "Une porte de grange lancée à pleine course.");
M(2, 0, 'coup_bouclier', 'bord_de_fer', 'Bord de fer', 'ring', { arc: 16, mult: 0.06, status: st('saignement', 0.6, 4, 2) }, "Le cerclage n'est pas là que pour faire joli.");
M(2, 1, 'tenir', 'muraille', 'Muraille', 'brick', { duration: 1, mods: { armor: 6, hpRegen: 0.6 } }, "On a essayé de passer. On a fini par faire le tour.");
P(2, 2, 'represailles', 'Représailles', 'trap', { epines: 2.2, armor: 2.4 }, "Qui frappe un hérisson apprend vite.");
D(3, 0, 'riposte', 'Riposte', 'star', 'blesse', 0.18, 0.03, 2, mel(2, 160, 1, 0.12), "Il avait la garde ouverte. Il ne l'a plus.");
P(3, 1, 'corps_de_ferme', 'Corps de ferme', 'heart', { hpMax: 14, hpRegen: 0.25 }, "Nourri à la soupe, bâti pour l'hiver.");
A(3, 2, 'coup_de_talon', 'Coup de talon', 'boots', { e: 26 }, 10, soi('physique', 3, 1.2, 0.14, { status: st('etourdi', 0.8, 1.3) }), "Un pas en avant, très appuyé.");
M(3, 3, 'ruee', 'belier', 'Bélier', 'log', { mult: 0.14, cdPct: 4 }, "Les portes ont des gonds. Les gens aussi, si on cherche.");
U(4, 1, 'banniere', 'Sous la bannière', 'cloth', 24, { armor: 8.8, hpRegen: 0.4, resFeu: 1.5, resGivre: 1.5, resPoison: 1.5 }, "Un bout de tissu sur une perche. Et tout le monde se redresse.", { allies: PORTEE_ALLIES });
M(4, 2, 'coup_de_talon', 'sol_fendu', 'Sol fendu', 'stone', { radius: 0.18, mult: 0.1 }, "La fissure va jusqu'à eux. Elle connaît le chemin.");
A(4, 3, 'second_souffle', 'Second souffle', 'heart', { e: 30 }, 40, { type: 'heal', pct: 26, pctPerRank: 4 }, "À genoux, oui. Mais un seul.", { maxRank: 6 });
A(5, 1, 'forteresse', 'Forteresse', 'brick', { e: 36 }, 60, buff('Forteresse', 9, { armor: 160, blockPct: 20, moveSpeedPct: -20 }, { armor: 32, epines: 3 }), "Il n'y a plus d'homme ici. Il y a une tour, et elle est de mauvaise humeur.", { maxRank: 6 });
M(5, 2, 'forteresse', 'meurtrieres', 'Meurtrières', 'arrow', { duration: 0.8, mods: { epines: 4, dmgPct: 4 } }, "Une tour, ça se défend aussi vers l'extérieur.", { maxRank: 5 });
M(5, 3, 'second_souffle', 'jamais_couche', 'Jamais couché', 'bone', { pct: 3, cdPct: 6 }, "Ils recomptent. Tu es toujours là.", { maxRank: 5 });

// ==================== CHASSE ====================
tree = 'chasse';
A(0, 0, 'tir_ajuste', 'Tir ajusté', 'arrow', { e: 13 }, 3, tir('physique', 1, 0, 20, 12, 1.6, 0.12), "Un tir lent qui arrive vite.", { style: 'tir' });
P(0, 1, 'oeil_vif', 'Œil vif', 'eye', { critPct: 1, rangedPct: 1.5 }, "Tu vois le lièvre avant que le lièvre se voie.", { maxRank: 8 });
A(0, 2, 'appel_loup', 'Appel du loup', 'summon', { m: 18 }, 30, { type: 'summon', enemy: 'loup_allie', count: 1, duration: 90 }, "Un loup gris qui a choisi son camp. Personne ne lui a demandé pourquoi.");
M(1, 0, 'tir_ajuste', 'pointe_barbelee', 'Pointe barbelée', 'nail', { mult: 0.05, status: st('saignement', 0.9, 6, 1.8) }, "Facile à recevoir, difficile à rendre.");
P(1, 1, 'pas_leger', 'Pas léger', 'boots', { moveSpeedPct: 1.2, dodgePct: 0.8 }, "Même les feuilles mortes te laissent tranquille.");
M(1, 2, 'appel_loup', 'crocs', 'Crocs', 'bone', { power: 12 }, "Nourris-le bien. Ça se voit au combat.");
A(1, 3, 'piege_machoires', 'Piège à mâchoires', 'trap', { e: 18 }, 9, zone('physique', 1.6, 7, 1.3, 0.14, { status: [st('saignement', 1, 5, 3), st('gel', 1, 2.5)] }), "Il n'attend qu'un pas de travers. Mord et retient.");
M(2, 0, 'tir_ajuste', 'tir_percant', 'Tir perçant', 'spear', { pierce: true, mult: 0.08 }, "La flèche traverse. Elle n'avait pas fini.", { maxRank: 5 });
A(2, 1, 'volee', 'Volée', 'arrow', { e: 22 }, 6, tir('physique', 3, 24, 18, 10, 0.85, 0.09), "Trois flèches qui se sont mises d'accord.", { style: 'tir' });
M(2, 2, 'appel_loup', 'meute', 'Meute', 'summon', { count: 0.34, duration: 5 }, "Un loup de plus tous les trois rangs. Ils ont le sens de la famille.");
M(2, 3, 'piege_machoires', 'pieges_enfouis', 'Pièges enfouis', 'trap', { radius: 0.12, mult: 0.1, cdPct: 3 }, "Sous les feuilles, il y en avait un autre.");
M(3, 1, 'volee', 'volee_dense', 'Volée dense', 'feather', { count: 0.5, spread: 3 }, "Une flèche de plus tous les deux rangs.");
P(3, 0, 'chasseur_patient', 'Chasseur patient', 'bow', { rangedPct: 4, critDmgPct: 3 }, "Une heure sans bouger pour une seconde de travail.");
D(3, 2, 'curee', 'Curée', 'meat', 'frappe', 0.08, 0.015, 9, buff('Curée', 6, { atkSpeedPct: 12, moveSpeedPct: 6 }, { atkSpeedPct: 2.5 }), "L'odeur du sang donne des ailes. Aux loups comme à toi.");
U(4, 0, 'marque_du_gibier', 'Marque du gibier', 'eye', 24, { critPct: 1, critDmgPct: 5, rangedPct: 2 }, "Une fois que tu l'as choisi, il ne court plus vraiment.");
A(4, 1, 'pluie_de_fleches', 'Pluie de flèches', 'arrow', { e: 34 }, 15, zone('physique', 3, 11, 0.6, 0.07, { ticks: 4 }), "Le ciel se couvre. Puis il tombe.", { style: 'tir' });
P(4, 2, 'camouflage', 'Camouflage', 'hood', { dodgePct: 1.5, resPoison: 2 }, "Couleur de talus, odeur de talus.");
M(5, 1, 'pluie_de_fleches', 'pluie_noire', 'Pluie noire', 'poison', { ticks: 0.5, status: st('poison', 0.8, 5, 2.2) }, "Quelqu'un a trempé les pointes. Quelqu'un de consciencieux.", { maxRank: 5 });
A(5, 0, 'fleche_du_destin', 'Flèche du destin', 'star', { e: 40 }, 22, tir('physique', 1, 0, 26, 14, 4.4, 0.5, { pierce: true, status: st('etourdi', 1, 1.5) }), "Taillée pour quelqu'un en particulier.", { maxRank: 6, style: 'tir' });
M(5, 2, 'appel_loup', 'chef_de_meute', 'Chef de meute', 'heart', { power: 22, duration: 10, cdPct: 5 }, "Ils te suivent. Ils ont compris qui chassait le mieux.", { maxRank: 5 });

// ==================== OMBRE ====================
tree = 'ombre';
A(0, 0, 'coup_bas', 'Coup bas', 'knife', { e: 12 }, 3, mel(1.6, 80, 2.1, 0.2), "Personne n'a dit que c'était un duel.");
P(0, 1, 'lame_enduite', 'Lame enduite', 'poison', { poisonPct: 2 }, "Une pellicule verdâtre. Ne pas lécher.", { maxRank: 8, hit: { dmgType: 'poison', pct: 4, status: st('poison', 0.35, 5, 1) } });
A(0, 2, 'pas_ombre', "Pas de l'ombre", 'dash', { e: 16 }, 6, bond(5, 0.8, 0.1), "Tu étais là. Tu n'y es plus. Il manque une bourse.");
M(1, 0, 'coup_bas', 'plaie_ouverte', 'Plaie ouverte', 'heart', { mult: 0.06, status: st('saignement', 1, 5, 2) }, "Rien de vital. Pas tout de suite.");
P(1, 1, 'venin_tenace', 'Venin tenace', 'potion', { poisonPct: 5, resPoison: 2 }, "Recette de famille. Une famille peu nombreuse.");
M(1, 2, 'pas_ombre', 'pas_double', 'Pas double', 'boots', { range: 0.3, cdPct: 6 }, "Ton ombre a un peu de retard sur toi.");
P(1, 3, 'souplesse', 'Souplesse', 'hood', { dodgePct: 1.8 }, "On ne frappe que ce qui reste en place.");
M(2, 0, 'coup_bas', 'point_vital', 'Point vital', 'eye', { mult: 0.1, status: st('etourdi', 0.6, 1) }, "Entre la troisième et la quatrième côte. À gauche.");
A(2, 1, 'lancer_de_lames', 'Lancer de lames', 'arrow', { e: 18 }, 5, tir('physique', 3, 26, 16, 8, 0.75, 0.08, { status: st('poison', 0.7, 5, 3) }), "Des couteaux qui ont trempé là où il ne fallait pas.", { jet: true, lance: 'couteau_poison' });
P(2, 2, 'opportuniste', 'Opportuniste', 'coin', { critPct: 1, critDmgPct: 6, goldPct: 3 }, "Une faille, une bourse, un ourlet : tout s'ouvre.");
M(3, 1, 'lancer_de_lames', 'eventail_mortel', 'Éventail mortel', 'feather', { count: 0.5, spread: 5 }, "Une lame de plus tous les deux rangs.");
A(3, 0, 'nuage_acre', 'Nuage âcre', 'poison', { m: 20 }, 11, zone('poison', 2.4, 8, 0.45, 0.06, { ticks: 5, status: st('poison', 0.8, 4, 3) }), "Une fiole, un caillou, et le vent dans le bon sens.");
D(3, 3, 'derobade', 'Dérobade', 'dash', 'blesse', 0.2, 0.03, 8, buff('Dérobade', 3, { dodgePct: 20, moveSpeedPct: 15 }, { dodgePct: 2.5 }), "Le second coup ne trouve que ta cape.");
M(4, 0, 'nuage_acre', 'brume_epaisse', 'Brume épaisse', 'cloth', { radius: 0.15, ticks: 0.5, mult: 0.03 }, "On entend tousser, puis on n'entend plus.");
U(4, 1, 'voile_de_nuit', 'Voile de nuit', 'hood', 24, { dodgePct: 1.6, critPct: 1, moveSpeedPct: 1 }, "La nuit, tous les chats sont gris. Toi, tu es noir.");
P(4, 2, 'sangsue', 'Sangsue', 'heart', { lifestealPct: 0.9 }, "Rien ne se perd.");
A(5, 1, 'danse_des_lames', 'Danse des lames', 'whirl', { e: 38 }, 18, mel(2.6, 360, 3.2, 0.42, { status: [st('saignement', 1, 5, 5), st('poison', 1, 5, 5)] }), "Trois pas, douze coupures, une révérence.", { maxRank: 6 });
A(5, 2, 'double_obscur', 'Double obscur', 'summon', { m: 34 }, 45, { type: 'summon', enemy: 'double_allie', count: 1, duration: 35 }, "Ton ombre en a eu assez d'être derrière.", { maxRank: 6 });
M(5, 3, 'double_obscur', 'ombre_portee', 'Ombre portée', 'eye', { power: 18, duration: 4, cdPct: 4 }, "Plus la lumière baisse, plus elle est grande.", { maxRank: 5 });

// ==================== BRAISE ====================
tree = 'braise';
A(0, 0, 'trait_feu', 'Trait de feu', 'fire', { m: 8 }, 1.6, tir('feu', 1, 0, 13, 9, 1.5, 0.13, { status: st('brulure', 0.4, 3, 3) }), "Court, chaud, sans malentendu.");
P(0, 1, 'sang_chaud', 'Sang chaud', 'heart', { feuPct: 4 }, "Il te suffit de penser à ton ancien maître.", { maxRank: 8 });
A(0, 2, 'cercle_de_braises', 'Cercle de braises', 'ring', { m: 18 }, 8, soi('feu', 2.6, 0.8, 0.08, { ticks: 3, status: st('brulure', 0.4, 3, 3) }), "Trois pas de large, et personne pour les franchir.");
M(1, 0, 'trait_feu', 'trait_ardent', 'Trait ardent', 'coal', { mult: 0.05, status: st('brulure', 0.8, 4, 2) }, "Il continue de parler après avoir touché.");
P(1, 1, 'tison', 'Tison', 'torch', { feuPct: 1 }, "L'arme sort du feu, et le feu vient avec.", { hit: { dmgType: 'feu', pct: 5 } });
M(1, 2, 'cercle_de_braises', 'cercle_large', 'Cercle large', 'ring', { radius: 0.16, mult: 0.03 }, "Un peu plus de terrain. Un peu moins d'herbe.");
P(1, 3, 'coeur_fourneau', 'Cœur de fourneau', 'brick', { manaMax: 6, resFeu: 3, warmth: 1 }, "Tu n'as plus jamais vraiment froid.");
M(2, 0, 'trait_feu', 'trait_explosif', 'Trait explosif', 'star', { aoe: 0.28, mult: 0.04 }, "Il touche, puis il touche les voisins.");
A(2, 1, 'gerbe', "Gerbe d'étincelles", 'fire', { m: 18 }, 5, tir('feu', 4, 40, 12, 7, 0.65, 0.07, { status: st('brulure', 0.3, 3, 3) }), "Comme à la forge, en moins sage.");
M(2, 2, 'cercle_de_braises', 'braises_tenaces', 'Braises tenaces', 'coal', { ticks: 0.5, costPct: -4 }, "Un souffle de plus tous les deux rangs.");
A(3, 3, 'flammeche', 'Flammèche', 'summon', { m: 26 }, 32, { type: 'summon', enemy: 'flammeche_allie', count: 1, duration: 60 }, "Un petit feu qui a décidé de te suivre. Il crache.");
M(3, 1, 'gerbe', 'grande_gerbe', 'Grande gerbe', 'fire', { count: 0.67, spread: 5 }, "Deux étincelles de plus tous les trois rangs.");
D(3, 0, 'retour_de_flamme', 'Retour de flamme', 'star', 'frappe', 0.08, 0.015, 3, soi('feu', 2.4, 0.9, 0.1, { status: st('brulure', 0.5, 3, 4) }), "Tu souffles dessus, ça te répond.");
U(3, 2, 'manteau_de_flammes', 'Manteau de flammes', 'robe', 26, { resGivre: 2, feuPct: 1.5 }, "S'approcher est possible. Rester l'est moins.", { pulse: { radius: 2, mult: 0.22, multPerRank: 0.05, dmgType: 'feu' } });
P(4, 0, 'souffleur', 'Souffleur', 'book', { spellPct: 4, critPct: 0.8 }, "Tout l'art tient dans l'air qu'on donne.");
A(4, 1, 'pluie_braises', 'Pluie de braises', 'fire', { m: 40 }, 16, zone('feu', 3.2, 10, 0.75, 0.09, { ticks: 4, status: st('brulure', 0.4, 4, 4) }), "Le ciel s'est souvenu qu'il avait des comptes à régler.");
M(4, 3, 'flammeche', 'flammes_soeurs', 'Flammes sœurs', 'torch', { count: 0.34, power: 8 }, "Une flammèche de plus tous les trois rangs.");
M(5, 1, 'pluie_braises', 'brasier', 'Brasier', 'coal', { ticks: 0.5, radius: 0.2, mult: 0.05 }, "On voit la lueur depuis la vallée.", { maxRank: 5 });
A(5, 0, 'embrasement', 'Embrasement', 'light', { m: 36 }, 45, buff('Embrasement', 12, { spellPct: 25, feuPct: 15, cdrPct: 10 }, { spellPct: 5, manaRegen: 0.6 }), "Un instant, tu ne tiens plus le feu. C'est lui qui te tient.", { maxRank: 6 });
M(5, 2, 'embrasement', 'cendres_fertiles', 'Cendres fertiles', 'seed', { duration: 1.5, cdPct: 4, mods: { manaRegen: 0.8 } }, "Après l'incendie, la terre est meilleure.", { maxRank: 5 });

// ==================== GIVRE ====================
tree = 'givre';
A(0, 0, 'eclat_de_givre', 'Éclat de givre', 'frost', { m: 8 }, 1.8, tir('givre', 1, 0, 14, 9, 1.4, 0.13, { status: st('gel', 0.6, 2) }), "Un glaçon bien lancé vaut un long discours.");
P(0, 1, 'calme_hiver', "Calme d'hiver", 'frost', { givrePct: 4 }, "Rien ne presse. Tout ralentit.", { maxRank: 8 });
A(0, 2, 'anneau_givre', 'Anneau de givre', 'ring', { m: 20 }, 9, soi('givre', 2.8, 1.3, 0.12, { status: st('gel', 1, 3) }), "Le sol blanchit, les bottes collent.");
M(1, 0, 'eclat_de_givre', 'eclats_multiples', 'Éclats multiples', 'gem', { count: 0.5, spread: 5 }, "Un éclat de plus tous les deux rangs.");
A(1, 1, 'armure_de_glace', 'Armure de glace', 'chest', { m: 20 }, 32, buff('Armure de glace', 20, { armor: 32, resGivre: 12 }, { armor: 8 }), "Lourde, froide, et transparente à la bonne lumière.");
M(1, 2, 'anneau_givre', 'anneau_large', 'Anneau large', 'ring', { radius: 0.18, mult: 0.05 }, "Le froid a pris la place qu'on lui laissait.");
P(1, 3, 'source_vive', 'Source vive', 'potion', { manaRegen: 0.3, manaMax: 4 }, "Elle coule sous la glace, même en janvier.");
M(2, 0, 'eclat_de_givre', 'morsure', 'Morsure', 'bone', { mult: 0.08, status: st('gel', 0.8, 2.5) }, "On sent d'abord le froid, puis plus rien.");
M(2, 1, 'armure_de_glace', 'peau_de_verglas', 'Peau de verglas', 'shield', { duration: 2, mods: { epines: 2.5, blockPct: 1 } }, "Celui qui te frappe y laisse un peu de peau.");
P(2, 2, 'lame_froide', 'Lame froide', 'sword', { givrePct: 1 }, "Elle fume au soleil.", { hit: { dmgType: 'givre', pct: 4, status: st('gel', 0.2, 1.5) } });
A(3, 0, 'pic_de_glace', 'Pic de glace', 'spear', { m: 22 }, 6, zone('givre', 1.5, 9, 2.4, 0.24, { status: st('gel', 1, 2) }), "Il pousse d'un coup, comme une mauvaise idée.");
D(3, 1, 'souffle_blanc', 'Souffle blanc', 'cloth', 'blesse', 0.16, 0.03, 5, soi('givre', 2.6, 0.7, 0.08, { status: st('gel', 1, 2.5) }), "Tu expires. Autour, tout se fige.");
P(3, 2, 'vieux_glacier', 'Vieux glacier', 'stone', { hpMax: 10, resGivre: 3, armor: 3.2 }, "Il avance d'un pas par an. Personne ne l'arrête.");
U(3, 3, 'bise', 'Bise', 'feather', 26, { givrePct: 2, resGivre: 1.5 }, "Elle vient du nord et elle connaît ton nom.", { pulse: { radius: 2.6, mult: 0.14, multPerRank: 0.035, dmgType: 'givre', status: st('gel', 0.5, 1.5) } });
M(4, 0, 'pic_de_glace', 'pic_fendu', 'Pic fendu', 'gem', { mult: 0.12, radius: 0.08, status: st('etourdi', 0.8, 1) }, "Un craquement, et tout part en morceaux.");
A(4, 1, 'blizzard', 'Blizzard', 'frost', { m: 40 }, 17, zone('givre', 3.6, 10, 0.55, 0.07, { ticks: 5, status: st('gel', 0.7, 2) }), "On n'y voit plus à trois pas. Eux non plus.");
P(4, 2, 'patience', 'Patience', 'book', { cdrPct: 2.2, spellPct: 1.5 }, "Tu as attendu le dégel plus de fois que tu ne peux compter.");
M(5, 1, 'blizzard', 'nuit_blanche', 'Nuit blanche', 'eye', { ticks: 0.6, radius: 0.2, mult: 0.04 }, "Ceux qui dorment dehors ne se réveillent pas.", { maxRank: 5 });
M(5, 2, 'anneau_givre', 'tombeau', 'Tombeau', 'brick', { mult: 0.15, status: st('etourdi', 0.8, 1.6) }, "La glace se referme. Elle prend son temps pour rouvrir.", { maxRank: 5 });
A(5, 3, 'gardien_de_glace', 'Gardien de glace', 'summon', { m: 40 }, 55, { type: 'summon', enemy: 'golem_allie', count: 1, duration: 60 }, "Un homme de neige, mais que les enfants évitent.", { maxRank: 6 });

// ==================== FOI ====================
tree = 'foi';
A(0, 0, 'eclat_sacre', 'Éclat sacré', 'light', { m: 9 }, 2.2, tir('sacre', 1, 0, 13, 8, 1.7, 0.17), "Une lueur franche. Les morts la détestent.");
P(0, 1, 'ferveur', 'Ferveur', 'fire', { sacrePct: 4 }, "Tu pries plus fort que tu ne parles.", { maxRank: 8 });
A(0, 2, 'imposition', 'Imposition des mains', 'heart', { m: 22 }, 11, { type: 'heal', pct: 18, pctPerRank: 2.2 }, "Referme les plaies. Pique un peu, c'est signe que ça marche.");
M(1, 0, 'eclat_sacre', 'eclat_large', 'Éclat large', 'star', { aoe: 0.26, mult: 0.05 }, "La lumière ne choisit pas. Elle remplit.");
P(1, 1, 'vigile', 'Vigile', 'torch', { hpRegen: 0.25, soinPct: 4 }, "Une prière courte, répétée longtemps.");
M(1, 2, 'imposition', 'mains_sures', 'Mains sûres', 'bandage', { pct: 1.5, cdPct: 4 }, "Elles ne tremblent plus.");
A(1, 3, 'benediction', 'Bénédiction', 'star', { m: 20 }, 34, buff('Bénédiction', 22, { dmgPct: 8, hpRegen: 1.5, armor: 16 }, { dmgPct: 1.5, armor: 3.2 }), "Quelqu'un, quelque part, a dit oui.");
A(2, 0, 'marteau_de_lumiere', 'Marteau de lumière', 'hammer', { m: 18 }, 5, tir('sacre', 1, 0, 12, 9, 2, 0.2, { pierce: true, status: st('etourdi', 0.4, 0.9) }), "Il traverse les rangs et continue sa route.");
P(2, 1, 'arme_benie', 'Arme bénie', 'mace', { sacrePct: 1 }, "Trois gouttes d'eau, deux mots, beaucoup d'effet.", { hit: { dmgType: 'sacre', pct: 5 } });
M(2, 3, 'benediction', 'benediction_ample', 'Bénédiction ample', 'scroll', { duration: 3, mods: { dmgPct: 1.2, resFeu: 2, resGivre: 2, resPoison: 2 } }, "Version longue. Personne n'a osé interrompre.");
M(3, 0, 'marteau_de_lumiere', 'marteau_eclatant', 'Marteau éclatant', 'light', { mult: 0.14, count: 0.34, spread: 6 }, "Un marteau de plus tous les trois rangs.");
A(3, 1, 'sol_consacre', 'Sol consacré', 'ring', { m: 28 }, 13, soi('sacre', 3, 0.55, 0.06, { ticks: 5 }), "Ici, et nulle part ailleurs.");
D(3, 2, 'jugement', 'Jugement', 'bolt', 'frappe', 0.08, 0.015, 3, soi('sacre', 2.2, 0.9, 0.1, { status: st('etourdi', 0.3, 0.8) }), "La sentence tombe avant le procès.");
P(3, 3, 'abnegation', 'Abnégation', 'chest', { armor: 4.8, hpMax: 6, resPoison: 2 }, "L'abbaye nourrissait mal, mais elle endurcissait.");
M(4, 1, 'sol_consacre', 'sol_profond', 'Sol profond', 'brick', { radius: 0.15, ticks: 0.5, mult: 0.03 }, "Les anciens sont enterrés dessous. Ils aident.");
U(4, 2, 'aura_de_grace', 'Aura de grâce', 'light', 26, { hpRegen: 0.7, soinPct: 2, sacrePct: 1.5 }, "On se tient mieux près de toi. Même toi.", { allies: PORTEE_ALLIES });
P(4, 0, 'psalmodie', 'Psalmodie', 'book', { manaMax: 6, manaRegen: 0.25, cdrPct: 1 }, "Toujours les mêmes mots. C'est ce qui les rend forts.");
A(5, 1, 'colonne_de_lumiere', 'Colonne de lumière', 'light', { m: 44 }, 20, zone('sacre', 2.8, 10, 4, 0.5), "Elle descend droit. Elle ne rate pas.", { maxRank: 6 });
M(5, 0, 'colonne_de_lumiere', 'eblouissement', 'Éblouissement', 'eye', { radius: 0.2, status: st('etourdi', 1, 1.8) }, "Ils ont levé les yeux. Mauvaise idée.", { maxRank: 5 });
A(5, 2, 'asile', 'Asile', 'wall', { m: 40 }, 60, buff('Asile', 8, { armor: 120, hpRegen: 8, resFeu: 20, resGivre: 20, resPoison: 20 }, { armor: 20, hpRegen: 1.5 }), "Nul n'a le droit de te toucher ici. Certains essaieront.", { maxRank: 6 });

// ==================== SYLVE ====================
tree = 'sylve';
A(0, 0, 'ronces', 'Ronces', 'trap', { m: 14 }, 7, zone('poison', 2, 8, 0.5, 0.06, { ticks: 4, status: st('gel', 0.8, 1.5) }), "Elles sortent du sol et s'accrochent à tout ce qui bouge.");
P(0, 1, 'seve', 'Sève', 'herb', { hpRegen: 0.3, hpMax: 4 }, "Elle monte au printemps. Chez toi aussi.", { maxRank: 8 });
A(0, 2, 'gardien', 'Gardien moussu', 'summon', { m: 24 }, 32, { type: 'summon', enemy: 'moussu_allie', count: 1, duration: 90 }, "Un tas de pierres et de mousse, qui s'est levé quand tu l'as demandé poliment.");
M(1, 0, 'ronces', 'ronces_profondes', 'Ronces profondes', 'fiber', { ticks: 0.5, radius: 0.12 }, "Les racines vont loin. Plus loin qu'on ne creuse.");
A(1, 1, 'ecorce', 'Écorce', 'log', { m: 18 }, 30, buff('Écorce', 20, { armor: 28, resPoison: 12 }, { armor: 7.2 }), "Rugueuse, épaisse, et pleine de fourmis.");
M(1, 2, 'gardien', 'pierres_vives', 'Pierres vives', 'stone', { power: 12 }, "La mousse, c'est l'âge. Et l'âge, c'est la force.");
P(1, 3, 'simples', 'Connaissance des simples', 'flower', { poisonPct: 4, harvestPct: 3 }, "Celle-ci soigne. Celle-là aussi, mais une seule fois.");
A(2, 0, 'essaim', 'Essaim', 'bolt', { m: 15 }, 4, tir('poison', 2, 18, 10, 9, 0.9, 0.09, { status: st('poison', 0.9, 5, 4) }), "Des guêpes. Beaucoup. Elles ont pris ton parti.");
M(2, 1, 'ecorce', 'ecorce_epineuse', 'Écorce épineuse', 'trap', { duration: 2, mods: { epines: 3 } }, "L'églantier t'a donné quelques conseils.");
P(2, 2, 'lien_vivant', 'Lien vivant', 'rope', { invocPct: 6 }, "Ce qui marche avec toi marche mieux.");
M(3, 0, 'essaim', 'nid_furieux', 'Nid furieux', 'mushroom', { count: 0.5, spread: 6, mult: 0.03 }, "Un essaim de plus tous les deux rangs.");
A(3, 1, 'renouveau', 'Renouveau', 'flower', { m: 26 }, 16, { type: 'heal', pct: 16, pctPerRank: 2 }, "Quelque chose repousse là où ça faisait mal.");
M(3, 2, 'gardien', 'second_gardien', 'Second gardien', 'summon', { count: 0.34, duration: 5 }, "Un gardien de plus tous les trois rangs.");
D(3, 3, 'spores', 'Spores', 'mushroom', 'frappe', 0.08, 0.015, 3, soi('poison', 2.6, 0.5, 0.06, { ticks: 2, status: st('poison', 0.7, 4, 4) }), "Le coup soulève une poussière verte. Ne respire pas.");
U(4, 1, 'bosquet', 'Bosquet', 'log', 26, { hpRegen: 0.5, invocPct: 4, poisonPct: 2 }, "Là où tu t'arrêtes, l'herbe se redresse.", { allies: PORTEE_ALLIES });
M(4, 0, 'renouveau', 'printemps', 'Printemps', 'seed', { pct: 2, cdPct: 5 }, "Il revient toujours. C'est même son seul talent.");
P(4, 2, 'sang_vert', 'Sang vert', 'potion', { resPoison: 4, lifestealPct: 0.5, spellPct: 1.5 }, "Tu as arrêté de t'inquiéter le jour où tu as cessé de saigner rouge.");
A(5, 0, 'colere_de_la_foret', 'Colère de la forêt', 'log', { m: 44 }, 20, zone('poison', 3.8, 10, 0.95, 0.12, { ticks: 5, status: [st('gel', 1, 2), st('poison', 1, 5, 6)] }), "Elle avait prévenu.", { maxRank: 6 });
M(5, 1, 'colere_de_la_foret', 'racines_mortes', 'Racines mortes', 'bone', { mult: 0.08, status: st('etourdi', 0.4, 0.9) }, "Certaines serrent plus fort que d'autres.", { maxRank: 5 });
M(5, 2, 'gardien', 'vieux_moussu', 'Vieux moussu', 'heart', { power: 22, duration: 10, cdPct: 5 }, "Il se souvient d'avant les villages.", { maxRank: 5 });

// ==================== PAGE ARMES ====================
const page = (x: Partial<SkillDef> & Pick<SkillDef, 'id' | 'name' | 'maxRank' | 'desc'>, shape: IconShape) => out.push({ tree: 'armes', kind: 'passif', row: 0, col: 0, need: 1, icon: { shape, color: ARMES.color }, ...x });
// les deux mains prises valent plus : elles se privent d'une seconde arme ou d'un bouclier ; pct2 le donne aussi à l'arc et à l'arbalète, pas au bâton
page({ id: 'type_cac1', name: 'Corps à corps à une main', maxRank: 10, type: 'cac1', pct: 2, desc: "Une main pour frapper, l'autre pour ce qu'on veut." }, 'fist');
page({ id: 'type_cac2', name: 'Corps à corps à deux mains', maxRank: 10, type: 'cac2', pct: 4, desc: "Tout le dos passe dans le coup." }, 'cleave');
page({ id: 'type_distance', name: 'Armes à distance', maxRank: 10, type: 'distance', pct: 2, pct2: 4, desc: "Le plus sûr moyen de gagner une dispute." }, 'target');
page({ id: 'type_magie', name: 'Armes de magie', maxRank: 10, type: 'magie', pct: 2, desc: "Bâton, page ou baguette : le geste compte autant que le mot." }, 'spiral');
for (const f of Object.values(weapons)) page({ id: natureId(f.id), name: f.name, maxRank: NATURE_MAX, nature: f.id, desc: f.desc }, f.icon.shape);
page({ id: 'ambidextrie', name: 'Double arme', maxRank: 5, mods: { main2Pct: 10 }, desc: "La main 2 frappe à 50 % des dégâts. Chaque rang ajoute 10 points : 60, 70, 80, 90, puis 100 % au rang 5." }, 'blades');

// ==================== RÉGLAGE DE LA MAGIE ====================
/** Les sorts des quatre voies de magie passaient loin devant les armes : leur multiplicateur de dégâts est réduit ici, et la fiche affiche la valeur réduite. Brûlures, soins, invocations et coups de bâton ne changent pas. */
export const MAGIC_TREES: TreeId[] = ['braise', 'givre', 'foi', 'sylve'], MAGIC_POWER = 0.8;
const less = (o: { mult?: number; multPerRank?: number } | undefined) => { if (!o) return; for (const k of ['mult', 'multPerRank'] as const) if (o[k]) o[k] = Math.round(o[k]! * MAGIC_POWER * 1000) / 1000; };
for (const s of out) if (MAGIC_TREES.includes(s.tree)) { if (s.effect && 'dmgType' in s.effect && s.effect.dmgType !== 'physique') less(s.effect); less(s.mod); less(s.pulse); }

export const skills = byId<SkillDef>(out); out = [];
