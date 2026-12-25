import type { AiKind, CreatureSprite, EnemyDef } from '../core/types';
import { byId, drops } from './util';
const E = (id: string, name: string, sprite: CreatureSprite, ai: AiKind, family: string, level: number, hp: number, dmg: [number, number], armor: number, speed: number, range: number, interval: number, aggro: number, xp: number, gold: [number, number], gearChance: number, loot: string, x: Partial<EnemyDef> = {}): EnemyDef =>
  ({ id, name, sprite, ai, level, hp, dmg, armor: armor * 4, speed, range, interval, aggro, xp, gold, loot: drops(loot), gearChance, family, ...x });
export const enemies = byId<EnemyDef>([
  // ----- Faune -----
  E('lapin', 'Lapin', 'rabbit', 'fuyard', 'gibier', 1, 6, [0, 0], 0, 4.6, 0.5, 1, 5, 3, [0, 0], 0, 'viande_crue:1 peau:1@60'),
  E('poule', 'Poule égarée', 'chicken', 'fuyard', 'gibier', 1, 5, [0, 0], 0, 3.2, 0.5, 1, 3, 2, [0, 0], 0, 'viande_crue:1 plume:2-4 oeuf:1@40'),
  E('renard', 'Renard', 'fox', 'fuyard', 'gibier', 1, 14, [2, 3], 0, 4.8, 0.9, 1, 6, 5, [0, 0], 0, 'peau:1 viande_crue:1@60 os:1@30'),
  E('cerf', 'Cerf', 'deer', 'fuyard', 'gibier', 2, 30, [3, 5], 0, 5.4, 1, 1.2, 8, 9, [0, 0], 0, 'viande_crue:2-4 peau:2 os:1-2'),
  E('sanglier', 'Sanglier', 'boar', 'neutre', 'sanglier', 2, 42, [5, 8], 2, 4, 1.1, 1.3, 4, 13, [0, 0], 0, 'viande_crue:3-4 peau:1-2 os:1 suif:1@60'),
  E('loup', 'Loup', 'wolf', 'agressif', 'loup', 2, 35, [5, 8], 1, 4.3, 1.1, 1.1, 7, 15, [0, 0], 0, 'peau:1-2 viande_crue:1 os:1@50 fourrure:1@20', { pack: [1, 3] }),
  E('ours', 'Ours', 'bear', 'neutre', 'ours', 6, 150, [14, 21], 5, 4, 1.5, 1.5, 5, 60, [0, 0], 0, 'fourrure:2-4 viande_crue:4-6 os:2 suif:2', { scale: 1.3 }),
  E('rat', 'Gros rat', 'rat', 'agressif', 'vermine', 1, 13, [2, 4], 0, 3.8, 0.9, 1, 5, 5, [0, 0], 0, 'os:1@40 peau:1@30', { pack: [2, 4] }),
  E('chauve_souris', 'Chauve-souris', 'bat', 'agressif', 'vermine', 2, 16, [3, 5], 0, 4.6, 0.9, 0.9, 6, 7, [0, 0], 0, 'os:1@30 peau:1@25', { pack: [2, 3] }),
  E('vipere', 'Vipère des paluds', 'snake', 'neutre', 'vermine', 4, 30, [6, 9], 0, 3, 1, 1.2, 3, 18, [0, 0], 0, 'venin:1@60 peau:1@50', { dmgType: 'poison', status: { id: 'poison', chance: 0.4, duration: 5, dps: 3 } }),
  E('araignee', 'Araignée des balmes', 'spider', 'agressif', 'araignee', 3, 44, [7, 10], 1, 3.8, 1.1, 1.1, 6, 21, [0, 0], 0, 'soie:1-2 venin:1@40', { pack: [1, 3], status: { id: 'poison', chance: 0.25, duration: 4, dps: 3 } }),
  // ----- Brigands et fanatiques -----
  E('detrousseur', 'Détrousseur', 'bandit', 'agressif', 'bandit', 4, 66, [8, 12], 3, 3.4, 1.4, 1, 7, 30, [3, 9], 0.08, 'epee_ebrechee:1@8 bandage:1@20 pain:1@20 torche:1@15', { pack: [1, 3] }),
  E('archer_brigand', 'Archer brigand', 'banditarcher', 'tireur', 'bandit', 4, 48, [8, 12], 1, 3.2, 7, 1.7, 9, 31, [3, 9], 0.08, 'fleche:3-8@70 corde:1@25 arc_court:1@6', { projectileSpeed: 11 }),
  E('brute', 'Brute à gages', 'banditchief', 'agressif', 'bandit', 7, 170, [16, 24], 6, 3, 1.6, 1.5, 7, 80, [10, 22], 0.18, 'viande_sechee:1-2@50 biere:1@40 clous:3-8@40', { scale: 1.15, status: { id: 'etourdi', chance: 0.12, duration: 0.8 } }),
  E('cultiste', 'Pénitent creux', 'cultist', 'tireur', 'culte', 9, 125, [17, 25], 2, 3, 6.5, 1.8, 9, 84, [6, 16], 0.12, 'essence:1@35 fleur_lune:1-2@40 potion_mana:1@20', { projectileSpeed: 9, dmgType: 'feu', status: { id: 'brulure', chance: 0.25, duration: 3, dps: 4 } }),
  // ----- Morts et choses -----
  E('squelette', 'Mort debout', 'skeleton', 'agressif', 'mort', 5, 78, [10, 15], 4, 3, 1.3, 1.2, 7, 38, [1, 6], 0.07, 'os:1-3 essence:1@8', { pack: [1, 3] }),
  E('archer_squelette', 'Archer sans repos', 'skeletonarcher', 'tireur', 'mort', 6, 64, [11, 16], 2, 2.8, 7.5, 1.8, 9, 44, [1, 6], 0.07, 'os:1-2 fleche:3-6@60 essence:1@8', { projectileSpeed: 11 }),
  E('goule', 'Goule', 'ghoul', 'agressif', 'mort', 7, 110, [14, 20], 2, 4.1, 1.2, 1, 7, 58, [0, 4], 0.05, 'os:1-2 suif:1@40 venin:1@20', { status: { id: 'saignement', chance: 0.25, duration: 4, dps: 4 } }),
  E('spectre', 'Spectre', 'ghost', 'agressif', 'mort', 8, 95, [16, 22], 0, 3.4, 1.3, 1.3, 8, 68, [0, 0], 0.06, 'essence:1-2@75', { dmgType: 'givre', status: { id: 'gel', chance: 0.3, duration: 2 } }),
  E('loup_spectral', 'Loup spectral', 'spiritwolf', 'agressif', 'loup_spectral', 10, 145, [19, 27], 3, 4.8, 1.2, 1, 9, 92, [0, 0], 0.04, 'essence:1@55 fourrure:1-2@50', { pack: [1, 3], dmgType: 'givre' }),
  E('drac', 'Drac des eaux', 'drac', 'agressif', 'drac', 9, 175, [18, 26], 6, 3.6, 1.5, 1.3, 7, 95, [0, 8], 0.08, 'ecaille:1-2@70 poisson:1-2@50', { dmgType: 'givre' }),
  E('golem', 'Golem de molasse', 'golem', 'neutre', 'golem', 11, 330, [26, 36], 16, 2.2, 1.7, 1.9, 4, 150, [0, 0], 0.1, 'pierre:4-8 noyau:1@55 cristal:1@30 minerai_argent:1-2@30', { scale: 1.3 }),
  E('troll', 'Troll des cols', 'troll', 'agressif', 'troll', 12, 390, [28, 40], 8, 3, 1.9, 1.8, 7, 175, [8, 24], 0.18, 'peau:3-4 os:3-5 suif:2-3 viande_crue:2-4', { scale: 1.4 }),
  E('wyverne', 'Wyverne', 'wyvern', 'agressif', 'wyverne', 15, 640, [36, 50], 12, 4.4, 2.2, 1.6, 9, 420, [20, 60], 0.5, 'ecaille:3-5 fourrure:1@20 noyau:1@40 minerai_or:1-3@50', { scale: 1.6, dmgType: 'feu', status: { id: 'brulure', chance: 0.35, duration: 4, dps: 8 } }),
  E('garde_creux', 'Garde creux', 'knight', 'agressif', 'mort', 14, 330, [28, 38], 18, 3, 1.6, 1.3, 8, 190, [8, 20], 0.18, 'essence:1@50 lingot_fer:1@30 lingot_acier:1@12'),
  // ----- Boss -----
  E('vieille_griffe', 'Vieille-Griffe', 'bear', 'boss', 'boss', 3, 210, [9, 14], 3, 3.7, 1.7, 1.5, 9, 130, [20, 35], 0.8, 'fourrure:4-5 viande_crue:5 suif:3 os:3', { scale: 1.6, tint: '#4a3a33', boss: { summons: 'rat', summonEvery: 16, aoeEvery: 9, aoeRadius: 2.4 } }),
  E('contremaitre', 'Le Contremaître', 'skeleton', 'boss', 'boss', 6, 520, [16, 23], 8, 3, 1.8, 1.4, 10, 420, [50, 80], 1, 'registre_mine:1 lingot_fer:3-5 essence:1-2 livre_acier:1@35', { scale: 1.5, tint: '#c9b48a', boss: { summons: 'squelette', summonEvery: 18, aoeEvery: 8, aoeRadius: 2.8 } }),
  E('gaspard', 'Gaspard Main-Courte', 'banditchief', 'boss', 'boss', 8, 780, [21, 30], 9, 3.7, 1.7, 1.1, 11, 700, [110, 170], 1, 'sceau_vole:1 potion_soin:2-3 anneau_argent:1@30 lingot_argent:1-2', { scale: 1.3, boss: { summons: 'detrousseur', summonEvery: 20, aoeEvery: 10, aoeRadius: 2.6 }, status: { id: 'saignement', chance: 0.3, duration: 4, dps: 6 } }),
  E('abbe_creux', "L'Abbé sans visage", 'cultist', 'boss', 'boss', 11, 1250, [28, 38], 6, 3, 7.5, 1.6, 12, 1400, [120, 200], 1, 'charte_scellee:1 essence:4-6 livre_sceptre:1@60 livre_argent:1@40', { scale: 1.4, tint: '#6d5aa6', projectileSpeed: 9, dmgType: 'feu', boss: { summons: 'spectre', summonEvery: 18, aoeEvery: 8, aoeRadius: 3 } }),
  E('grand_drac', 'Le Grand Drac', 'drac', 'boss', 'boss', 14, 2100, [36, 50], 14, 3.8, 2.4, 1.5, 12, 2300, [180, 280], 1, 'coeur_drac:1 ecaille:6-9 gemme:2-3 lingot_or:1-2', { scale: 2, dmgType: 'givre', status: { id: 'gel', chance: 0.3, duration: 2.5 }, boss: { summons: 'drac', summonEvery: 24, aoeEvery: 8, aoeRadius: 3.4 } }),
  E('sire_guigard', 'Sire Guigard le Creux', 'knight', 'boss', 'boss', 17, 3100, [44, 60], 22, 3.4, 2.1, 1.3, 13, 4000, [300, 500], 1, 'essence:6-10 lingot_acier:4-6 lingot_or:2-3 noyau:1-2', { scale: 1.6, tint: '#3c4a5e', dmgType: 'physique', boss: { summons: 'garde_creux', summonEvery: 26, aoeEvery: 7, aoeRadius: 3.6 } }),
  // ----- Alliés invoqués (jamais dans la nature, sans butin) -----
  E('loup_allie', 'Loup compagnon', 'wolf', 'agressif', 'allie', 6, 130, [13, 19], 4, 4.8, 1.2, 0.9, 9, 0, [0, 0], 0, '', { tint: '#7d8a99' }),
  E('flammeche_allie', 'Flammèche', 'ghost', 'tireur', 'allie', 6, 80, [11, 16], 2, 4.2, 6.5, 1.1, 9, 0, [0, 0], 0, '', { tint: '#f08a3a', dmgType: 'feu', projectileSpeed: 11, scale: 0.75, status: { id: 'brulure', chance: 0.3, duration: 3, dps: 3 } }),
  E('moussu_allie', 'Gardien moussu', 'golem', 'agressif', 'allie', 6, 190, [12, 18], 9, 3.8, 1.4, 1.2, 9, 0, [0, 0], 0, '', { tint: '#7f9a5a', scale: 0.85 }),
  E('golem_allie', 'Gardien de glace', 'golem', 'agressif', 'allie', 9, 280, [20, 30], 14, 3.3, 1.5, 1.4, 9, 0, [0, 0], 0, '', { tint: '#9fd4ea', dmgType: 'givre', status: { id: 'gel', chance: 0.5, duration: 2 } }),
  E('double_allie', 'Double obscur', 'cultist', 'agressif', 'allie', 9, 150, [22, 32], 4, 5, 1.3, 0.7, 9, 0, [0, 0], 0, '', { tint: '#4a3a5e', dmgType: 'poison', status: { id: 'poison', chance: 0.4, duration: 4, dps: 4 } }),
]);
