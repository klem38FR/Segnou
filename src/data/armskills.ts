/**
 * Compétence portée par l'arme elle-même : une par famille, en trois versions selon le modèle (courant, léger, lourd).
 * Elle ne s'apprend pas : qui tient l'arme s'en sert. Son rang suit le palier et la rareté de l'objet (powerRank, core/skills.ts).
 */
import type { ActiveEffect, IconShape, PowerDef, WeaponFam } from '../core/types';
import { gripOf } from '../core/skills';
import { TINT } from './skillicons';
import { weapons } from './weapons';

const r2 = (n: number) => Math.round(n * 100) / 100;
/** Modèle léger : petit coup, souvent. Modèle lourd : gros coup qui étourdit, rarement. */
const MODEL = [{ mult: 1, cooldown: 1, cost: 1 }, { mult: 0.72, cooldown: 0.6, cost: 0.65 }, { mult: 1.5, cooldown: 1.6, cost: 1.4 }];
type Hit = Extract<ActiveEffect, { type: 'melee' | 'projectile' }>;
/** was : l'active de l'ancien arbre d'arme et son amélioration, pour reprendre les sauvegardes. */
const S = (fam: WeaponFam, was: string, wasMod: string, shape: IconShape, names: [string, string, string], cost: { mana?: number; stamina?: number }, cooldown: number, e: Hit): PowerDef[] => MODEL.map((m, form) => {
  const effect: Hit = { ...e, mult: r2(e.mult * m.mult), multPerRank: r2(e.multPerRank * m.mult) }, own = Array.isArray(e.status) ? e.status : e.status ? [e.status] : [];
  if (form === 2 && !own.some(s => s.id === 'etourdi')) effect.status = [...own, { id: 'etourdi', chance: 0.5, duration: 1 }];
  const pay = Object.fromEntries(Object.entries(cost).map(([k, v]) => [k, Math.round(v * m.cost)]));
  return { id: gripOf(fam, form), name: names[form], kind: 'actif', slots: [], grip: fam, was: [was, wasMod], icon: { shape, color: TINT[e.dmgType], ground: weapons[fam].color }, cooldown: Math.round(cooldown * m.cooldown * 10) / 10, ...pay, effect };
});

export const armSkills: PowerDef[] = [
  S('dague', 'entaille', 'lame_souillee', 'knife', ['Entaille', 'Piqûre', 'Éventration'], { stamina: 10 }, 2,
    { type: 'melee', range: 1.5, arc: 70, mult: 1.5, multPerRank: 0.11, dmgType: 'physique', status: [{ id: 'saignement', chance: 0.5, duration: 4, dps: 2 }, { id: 'poison', chance: 0.7, duration: 5, dps: 4.8 }] }),
  S('epee', 'taille', 'fil_vif', 'slash', ['Taille', 'Botte secrète', 'Coup de glaive'], { stamina: 14 }, 3,
    { type: 'melee', range: 1.9, arc: 110, mult: 1.63, multPerRank: 0.1, dmgType: 'physique', knockback: 0.5, status: [{ id: 'saignement', chance: 0.6, duration: 4, dps: 4.2 }] }),
  S('hachette', 'fente', 'fer_ebreche', 'waraxe', ['Fente', 'Coup sec', 'Équarrissage'], { stamina: 14 }, 3,
    { type: 'melee', range: 1.7, arc: 80, mult: 1.65, multPerRank: 0.11, dmgType: 'physique', status: [{ id: 'saignement', chance: 0.8, duration: 5, dps: 8.4 }] }),
  S('masse', 'assommoir', 'elan', 'mace', ['Assommoir', 'Revers de plomb', "Chute de l'étoile"], { stamina: 16 }, 4.1,
    { type: 'melee', range: 1.7, arc: 80, mult: 1.86, multPerRank: 0.11, dmgType: 'physique', knockback: 0.8, status: { id: 'etourdi', chance: 0.7, duration: 1 } }),
  S('lance', 'estoc', 'embrocher', 'thrust', ['Estoc', 'Pique vive', 'Embrochement'], { stamina: 13 }, 2.8,
    { type: 'melee', range: 3.36, arc: 30, mult: 1.65, multPerRank: 0.11, dmgType: 'physique', status: [{ id: 'saignement', chance: 0.6, duration: 5, dps: 3.6 }] }),
  S('bouclier', 'heurt', 'umbo', 'shield', ['Heurt', 'Coup de rondelle', 'Coup de pavois'], { stamina: 13 }, 4.1,
    { type: 'melee', range: 1.7, arc: 100, mult: 1.46, multPerRank: 0.08, dmgType: 'physique', knockback: 1.6, status: { id: 'etourdi', chance: 0.7, duration: 0.9 } }),
  S('espadon', 'grand_fendant', 'plein_elan', 'greatsword', ['Grand fendant', 'Demi-volte', 'Fendant de flamberge'], { stamina: 18 }, 4,
    { type: 'melee', range: 2.55, arc: 166, mult: 1.74, multPerRank: 0.11, dmgType: 'physique', knockback: 0.8 }),
  S('marteau', 'ecrasement', 'poids_mort', 'warhammer', ['Écrasement', 'Coup de bec', 'Coup de siège'], { stamina: 20 }, 4.7,
    { type: 'melee', range: 2, arc: 90, mult: 2.12, multPerRank: 0.12, dmgType: 'physique', knockback: 0.6, status: { id: 'etourdi', chance: 0.8, duration: 1.2 } }),
  S('hache', 'fendoir', 'entaille_beante', 'greataxe', ['Fendoir', 'Taillade', 'Coup de doloire'], { stamina: 19 }, 4.5,
    { type: 'melee', range: 2, arc: 70, mult: 2.08, multPerRank: 0.13, dmgType: 'physique', status: [{ id: 'saignement', chance: 0.9, duration: 6, dps: 6.6 }] }),
  S('faux', 'fauchaison', 'pierre_a_faux', 'scythe', ['Fauchaison', 'Coup de regain', 'Coupe rase'], { stamina: 17 }, 4,
    { type: 'melee', range: 2.6, arc: 220, mult: 1.48, multPerRank: 0.1, dmgType: 'physique', status: [{ id: 'saignement', chance: 0.7, duration: 5, dps: 4.8 }] }),
  S('griffes', 'lacerer', 'crochets', 'scratch', ['Lacérer', 'Coup de serres', 'Coup de crocs'], { stamina: 11 }, 2,
    { type: 'melee', range: 1.4, arc: 90, mult: 2, multPerRank: 0.13, dmgType: 'physique', status: { id: 'saignement', chance: 0.7, duration: 4, dps: 2.5 } }),
  S('arc', 'tir_franc', 'empennage', 'arrow', ['Tir franc', 'Tir à la volée', 'Tir de guerre'], { stamina: 12 }, 2.3,
    { type: 'projectile', count: 1, spread: 0, speed: 19, range: 11.9, mult: 1.79, multPerRank: 0.11, dmgType: 'physique' }),
  S('arbalete', 'carreau_lourd', 'pointe_carree', 'crossbow', ['Carreau lourd', 'Carreau vif', 'Carreau de siège'], { stamina: 14 }, 3.5,
    { type: 'projectile', count: 1, spread: 0, speed: 24, range: 12, mult: 1.79, multPerRank: 0.11, dmgType: 'physique', status: { id: 'etourdi', chance: 0.4, duration: 0.8 }, pierce: true }),
  S('pistolet', 'double_detente', 'troisieme_cran', 'handbow', ['Double détente', 'Détente rapide', 'Grosse détente'], { stamina: 12 }, 2.4,
    { type: 'projectile', count: 2, spread: 10, speed: 21, range: 8.5, mult: 0.89, multPerRank: 0.06, dmgType: 'physique' }),
  S('baton', 'trait_lueur', 'double_lueur', 'bolt', ['Trait de lueur', 'Lueur vive', 'Grande lueur'], { mana: 7 }, 2,
    { type: 'projectile', count: 1, spread: 0, speed: 14, range: 9, mult: 1.54, multPerRank: 0.11, dmgType: 'sacre' }),
  S('grimoire', 'page_arrachee', 'encre_vive', 'page', ['Page arrachée', 'Page volante', 'Page ferrée'], { mana: 10 }, 3,
    { type: 'projectile', count: 1, spread: 0, speed: 11, range: 8, mult: 1.58, multPerRank: 0.11, dmgType: 'feu', aoe: 1.86, status: { id: 'brulure', chance: 0.3, duration: 3, dps: 3 } }),
  S('baguette', 'etincelle', 'etincelles_jumelles', 'wand', ['Étincelle', 'Pichenette', 'Grande étincelle'], { mana: 6 }, 1.4,
    { type: 'projectile', count: 1, spread: 0, speed: 17, range: 9, mult: 1.49, multPerRank: 0.11, dmgType: 'givre', status: { id: 'gel', chance: 0.3, duration: 1.5 } }),
].flat();
