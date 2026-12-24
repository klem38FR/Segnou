import type { ActiveEffect, ClassId, IconShape, SkillDef, StatMods } from '../core/types';
import { byId } from './util';
const LV = [1, 3, 6, 10, 14];
const COL: Record<ClassId, string> = { guerrier: '#d0644a', rodeur: '#6aa85c', mage: '#6f86e6', clerc: '#e2bf5a' };
type Pos = [ClassId, number, number]; // classe, ligne, colonne
const req = (r?: string) => (r ? { requires: r.split(' ') } : {});
const A = (id: string, name: string, [cls, row, col]: Pos, shape: IconShape, cost: { mana?: number; stamina?: number }, cooldown: number, effect: ActiveEffect, desc: string, r?: string, color = COL[cls]): SkillDef =>
  ({ id, cls, name, desc, icon: { shape, color }, kind: 'actif', maxRank: 5, row, col, reqLevel: LV[row], ...req(r), ...cost, cooldown, effect });
const Pa = (id: string, name: string, [cls, row, col]: Pos, shape: IconShape, mods: StatMods, desc: string, r?: string, maxRank = 5): SkillDef =>
  ({ id, cls, name, desc, icon: { shape, color: COL[cls] }, kind: 'passif', maxRank, row, col, reqLevel: LV[row], ...req(r), mods });

export const skills = byId<SkillDef>([
  // ----- Guerrier -----
  Pa('peau_dure', 'Peau dure', ['guerrier', 0, 0], 'shield', { armor: 2, hpMax: 5 }, "Les coups s'usent sur toi avant que tu t'uses sous eux."),
  A('frappe_lourde', 'Frappe lourde', ['guerrier', 0, 1], 'slash', { stamina: 16 }, 3, { type: 'melee', range: 1.8, arc: 90, mult: 1.6, multPerRank: 0.2, dmgType: 'physique', knockback: 0.8 }, "Un coup, mais un vrai. Repousse la cible."),
  Pa('poigne', 'Poigne de laboureur', ['guerrier', 0, 2], 'fist', { meleePct: 4, carry: 3 }, "Dix ans de charrue dans les avant-bras."),
  A('coup_epaule', "Coup d'épaule", ['guerrier', 1, 0], 'wall', { stamina: 18 }, 7, { type: 'melee', range: 1.6, arc: 100, mult: 0.9, multPerRank: 0.12, dmgType: 'physique', knockback: 1.6, status: { id: 'etourdi', chance: 1, duration: 1.4 } }, "Bouscule et étourdit tout ce qui se trouve devant.", 'peau_dure'),
  A('fauchage', 'Fauchage', ['guerrier', 1, 1], 'whirl', { stamina: 24 }, 6, { type: 'melee', range: 2.1, arc: 360, mult: 1.2, multPerRank: 0.17, dmgType: 'physique' }, "Un tour complet, comme aux foins. Touche tout autour.", 'frappe_lourde'),
  A('cri_guerre', 'Cri de guerre', ['guerrier', 1, 2], 'shout', { stamina: 15 }, 24, { type: 'buff', name: 'Cri de guerre', duration: 12, mods: { dmgPct: 12, staRegen: 2 }, modsPerRank: { dmgPct: 4 } }, "Renforce les dégâts et réveille les morts, parfois au sens propre.", 'poigne'),
  A('rempart', 'Rempart', ['guerrier', 2, 0], 'shield', { stamina: 20 }, 28, { type: 'buff', name: 'Rempart', duration: 10, mods: { armor: 12, blockPct: 12 }, modsPerRank: { armor: 4, blockPct: 3 } }, "Tu plantes les pieds. Le reste du monde s'arrange autour.", 'coup_epaule'),
  A('charge', 'Charge', ['guerrier', 2, 1], 'dash', { stamina: 22 }, 9, { type: 'dash', distance: 5.5, mult: 1.3, multPerRank: 0.2, dmgType: 'physique' }, "Traverse les rangs, tête baissée.", 'fauchage'),
  Pa('lame_large', 'Large entaille', ['guerrier', 2, 2], 'sword', { critPct: 2, critDmgPct: 6 }, "Tu sais maintenant où ça fait mal.", 'cri_guerre'),
  Pa('constitution', 'Constitution de bœuf', ['guerrier', 3, 0], 'heart', { hpMax: 16, hpRegen: 0.4 }, "Il faudra s'y mettre à plusieurs.", 'rempart'),
  Pa('fureur', 'Fureur sourde', ['guerrier', 3, 2], 'fist', { atkSpeedPct: 4, lifestealPct: 1 }, "Tu frappes plus vite et chaque blessure rendue te rend un peu.", 'lame_large'),
  A('seisme', 'Séisme', ['guerrier', 4, 1], 'star', { stamina: 40 }, 20, { type: 'aoe', at: 'self', radius: 4.2, range: 0, mult: 2.6, multPerRank: 0.4, dmgType: 'physique', status: { id: 'etourdi', chance: 0.8, duration: 1.8 } }, "La molasse se fend sous ton arme. Tout le monde trébuche, sauf toi.", 'charge'),
  // ----- Rôdeur -----
  Pa('pied_leger', 'Pied léger', ['rodeur', 0, 0], 'boots', { moveSpeedPct: 2, dodgePct: 2 }, "Les feuilles mortes n'ont rien entendu."),
  A('tir_ajuste', 'Tir ajusté', ['rodeur', 0, 1], 'arrow', { stamina: 14 }, 3, { type: 'projectile', count: 1, spread: 0, speed: 20, range: 11, mult: 1.7, multPerRank: 0.2, dmgType: 'physique' }, "Un souffle, une flèche, un problème de moins."),
  Pa('oeil_vif', 'Œil vif', ['rodeur', 0, 2], 'eye', { critPct: 2, rangedPct: 2 }, "Tu vois le défaut avant le visage."),
  A('bond_chevreuil', 'Bond du chevreuil', ['rodeur', 1, 0], 'dash', { stamina: 18 }, 6, { type: 'dash', distance: 5, mult: 0.6, multPerRank: 0.12, dmgType: 'physique' }, "Un saut pour sortir du mauvais pas, ou pour y entrer en premier.", 'pied_leger'),
  A('volee', 'Volée', ['rodeur', 1, 1], 'feather', { stamina: 22 }, 6, { type: 'projectile', count: 3, spread: 24, speed: 16, range: 9, mult: 0.85, multPerRank: 0.1, dmgType: 'physique' }, "Trois flèches en éventail. L'une d'elles aura raison.", 'tir_ajuste'),
  A('trait_venimeux', 'Trait venimeux', ['rodeur', 1, 2], 'poison', { stamina: 18 }, 8, { type: 'projectile', count: 1, spread: 0, speed: 17, range: 10, mult: 1, multPerRank: 0.15, dmgType: 'poison', status: { id: 'poison', chance: 1, duration: 6, dps: 6 } }, "La pointe a trempé où il ne fallait pas.", 'oeil_vif', '#8cc04a'),
  A('collet', 'Collet', ['rodeur', 2, 0], 'trap', { stamina: 20 }, 13, { type: 'aoe', at: 'cursor', radius: 2.2, range: 7, mult: 0.8, multPerRank: 0.15, dmgType: 'physique', status: { id: 'etourdi', chance: 1, duration: 2.2 } }, "Un lacet bien placé cloue sur place tout un groupe.", 'bond_chevreuil'),
  Pa('main_sure', 'Main sûre', ['rodeur', 2, 1], 'bow', { rangedPct: 5, atkSpeedPct: 2 }, "La corde ne tremble plus. Toi non plus.", 'volee'),
  Pa('point_faible', 'Point faible', ['rodeur', 2, 2], 'knife', { critDmgPct: 10 }, "Entre deux côtes, il y a toujours la place.", 'trait_venimeux'),
  A('appel_loup', 'Appel du loup', ['rodeur', 3, 0], 'summon', { stamina: 30 }, 45, { type: 'summon', enemy: 'loup_allie', count: 1, duration: 30 }, "Il ne t'obéit pas. Il est d'accord avec toi.", 'collet'),
  Pa('chasseur_patient', 'Chasseur patient', ['rodeur', 3, 2], 'eye', { rangedPct: 4, critPct: 2, staRegen: 0.5 }, "Tu attends mieux que la plupart des gens agissent.", 'point_faible'),
  A('pluie_fleches', 'Pluie de flèches', ['rodeur', 4, 1], 'arrow', { stamina: 42 }, 20, { type: 'aoe', at: 'cursor', radius: 3.4, range: 10, mult: 0.8, multPerRank: 0.12, dmgType: 'physique', ticks: 5 }, "Le ciel se couvre par endroits, et uniquement là.", 'main_sure'),
  // ----- Mage -----
  Pa('memoire', 'Bonne mémoire', ['mage', 0, 0], 'book', { manaMax: 10, xpPct: 1 }, "Tu as gardé les livres dans la tête, personne ne peut les reprendre."),
  A('trait_feu', 'Trait de feu', ['mage', 0, 1], 'fire', { mana: 9 }, 1.6, { type: 'projectile', count: 1, spread: 0, speed: 13, range: 9, mult: 1.5, multPerRank: 0.18, dmgType: 'feu', status: { id: 'brulure', chance: 0.35, duration: 3, dps: 4 } }, "La première page de tous les grimoires, et la plus tachée.", undefined, '#e8763a'),
  Pa('concentration', 'Concentration', ['mage', 0, 2], 'star', { spellPct: 4 }, "Plus rien n'existe, sauf ce qui va brûler."),
  A('eclats_givre', 'Éclats de givre', ['mage', 1, 0], 'frost', { mana: 15 }, 5, { type: 'projectile', count: 5, spread: 40, speed: 12, range: 7, mult: 0.6, multPerRank: 0.08, dmgType: 'givre', status: { id: 'gel', chance: 0.4, duration: 2.5 } }, "Une poignée d'hiver jetée au visage.", 'memoire', '#8fd3ea'),
  A('boule_feu', 'Boule de feu', ['mage', 1, 1], 'fire', { mana: 24 }, 6, { type: 'projectile', count: 1, spread: 0, speed: 10, range: 9, mult: 2, multPerRank: 0.28, dmgType: 'feu', aoe: 2.2, status: { id: 'brulure', chance: 0.6, duration: 3, dps: 5 } }, "Explose à l'impact. Ne pas utiliser près des granges.", 'trait_feu', '#e8563a'),
  A('ecorce', 'Écorce de pierre', ['mage', 1, 2], 'shield', { mana: 20 }, 28, { type: 'buff', name: 'Écorce de pierre', duration: 18, mods: { armor: 9, resFeu: 10, resGivre: 10 }, modsPerRank: { armor: 3, resFeu: 3, resGivre: 3 } }, "La peau se durcit. L'humour aussi.", 'concentration'),
  A('anneau_givre', 'Anneau de givre', ['mage', 2, 0], 'frost', { mana: 26 }, 11, { type: 'aoe', at: 'self', radius: 3.4, range: 0, mult: 1.4, multPerRank: 0.2, dmgType: 'givre', status: { id: 'gel', chance: 1, duration: 3 } }, "Tout gèle autour de toi. C'est l'heure de reculer.", 'eclats_givre', '#8fd3ea'),
  Pa('source_vive', 'Source vive', ['mage', 2, 1], 'heart', { manaRegen: 0.7, manaMax: 6 }, "Le puits se remplit pendant que tu parles.", 'boule_feu'),
  A('pas_brume', 'Pas de brume', ['mage', 2, 2], 'dash', { mana: 18 }, 8, { type: 'dash', distance: 6, mult: 0.7, multPerRank: 0.1, dmgType: 'givre' }, "Ici, puis plus loin, et rien de clair entre les deux.", 'ecorce'),
  Pa('morsure', 'Morsure des éléments', ['mage', 3, 0], 'frost', { spellPct: 4, critDmgPct: 6 }, "Le froid et le feu ont trouvé un terrain d'entente : l'ennemi.", 'anneau_givre'),
  Pa('verbe_bref', 'Verbe bref', ['mage', 3, 2], 'scroll', { cdrPct: 4, critPct: 1 }, "Tu as retiré les mots inutiles des formules.", 'pas_brume'),
  A('pluie_braises', 'Pluie de braises', ['mage', 4, 1], 'fire', { mana: 48 }, 18, { type: 'aoe', at: 'cursor', radius: 3.6, range: 10, mult: 1, multPerRank: 0.15, dmgType: 'feu', ticks: 5, status: { id: 'brulure', chance: 0.5, duration: 3, dps: 7 } }, "Le dernier chapitre. Le livre conseille d'être loin.", 'source_vive', '#f08a2c'),
  // ----- Clerc -----
  Pa('foi_tenace', 'Foi tenace', ['clerc', 0, 0], 'light', { manaMax: 6, manaRegen: 0.4 }, "Une prière courte, répétée longtemps."),
  A('eclat_sacre', 'Éclat sacré', ['clerc', 0, 1], 'light', { mana: 9 }, 2.2, { type: 'projectile', count: 1, spread: 0, speed: 13, range: 8, mult: 1.4, multPerRank: 0.17, dmgType: 'sacre' }, "Une lumière franche, lancée sans trop de douceur."),
  Pa('bras_seculier', 'Bras séculier', ['clerc', 0, 2], 'mace', { dmgPct: 3, str: 1 }, "La patience a des limites, et un manche."),
  A('imposition', 'Imposition des mains', ['clerc', 1, 0], 'heart', { mana: 24 }, 10, { type: 'heal', pct: 22, pctPerRank: 4 }, "Referme les plaies. Pique un peu, c'est signe que ça marche.", 'foi_tenace'),
  A('chatiment', 'Châtiment', ['clerc', 1, 1], 'mace', { mana: 14 }, 4, { type: 'melee', range: 1.9, arc: 100, mult: 1.6, multPerRank: 0.2, dmgType: 'sacre', status: { id: 'etourdi', chance: 0.25, duration: 1 } }, "La sentence et le coup arrivent ensemble.", 'eclat_sacre'),
  A('benediction', 'Bénédiction', ['clerc', 1, 2], 'star', { mana: 22 }, 32, { type: 'buff', name: 'Bénédiction', duration: 22, mods: { dmgPct: 8, hpRegen: 2, armor: 4 }, modsPerRank: { dmgPct: 3, hpRegen: 0.6, armor: 1 } }, "Du courage à crédit, remboursable en bonnes actions.", 'bras_seculier'),
  Pa('sang_pur', 'Sang pur', ['clerc', 2, 0], 'heart', { resPoison: 5, resGivre: 3, resFeu: 3, hpRegen: 0.3 }, "La maladie passe, regarde, et s'en va.", 'imposition'),
  A('cercle_sacre', 'Cercle sacré', ['clerc', 2, 1], 'light', { mana: 28 }, 12, { type: 'aoe', at: 'self', radius: 3.2, range: 0, mult: 0.7, multPerRank: 0.1, dmgType: 'sacre', ticks: 4 }, "Le sol s'éclaire autour de toi. Les morts regrettent d'être venus.", 'chatiment'),
  Pa('robuste', 'Robuste comme un chêne', ['clerc', 2, 2], 'shield', { armor: 2, hpMax: 9 }, "L'abbaye nourrissait mal, mais elle endurcissait.", 'benediction'),
  A('gardien', 'Gardien des seuils', ['clerc', 3, 0], 'summon', { mana: 40 }, 50, { type: 'summon', enemy: 'gardien_allie', count: 1, duration: 28 }, "Une âme en paix accepte de se battre pour toi, sans rancune.", 'sang_pur'),
  Pa('ferveur', 'Ferveur', ['clerc', 3, 2], 'fire', { atkSpeedPct: 3, critPct: 2, spi: 1 }, "Tu pries plus vite. Tu frappes aussi plus vite.", 'robuste'),
  A('jugement', 'Jugement', ['clerc', 4, 1], 'light', { mana: 50 }, 20, { type: 'aoe', at: 'cursor', radius: 3.4, range: 9, mult: 3, multPerRank: 0.45, dmgType: 'sacre', status: { id: 'etourdi', chance: 0.7, duration: 1.6 } }, "La lumière tombe d'un bloc. Aucun appel n'est prévu.", 'cercle_sacre'),
]);
