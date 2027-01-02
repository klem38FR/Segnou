import { foeXp } from '../core/xp';
import type { Content } from '../core/types';
import { items as baseItems } from './items';
import { baseRecipes } from './recipes';
import { completeWeapons } from './weapons';
import { alignGear, completeGear, toolReq } from './gear';
import { REWORK, story } from './story';
import { dungeons } from './dungeons';
import { powers, UNIQUE_POWERS } from './powers';
for (const u of Object.values(uniques)) u.powers = UNIQUE_POWERS[u.id];
import { byId } from './util';
import { nodes } from './nodes';
import { biomes } from './biomes';
import { builds } from './builds';
import { crops } from './crops';
import { classes, specs, start, weapons } from './classes';
import { skills } from './skills';
import { dressSkills } from './skillicons';
import { profs } from './profs';
import { enemies } from './enemies';
import { affixes } from './affixes';
import { uniques } from './uniques';
import { settlements } from './settlements';
import { npcs } from './npcs';
import { quests } from './quests';
import { caves } from './caves';
import { ranks } from './ranks';
import { raids } from './raids';
import { arena } from './arena';
import { annexes, SIDE_LEVEL, STORY_LEVEL } from './annexes';
import { villagerNames, tips, intro } from './text';

const more = completeWeapons(baseItems), gear = completeGear(baseItems), items = byId([...Object.values(baseItems), ...more.items, ...gear.items]), recipes = [...baseRecipes, ...more.recipes, ...gear.recipes];
alignGear(items); dressSkills(skills, specs, weapons);
for (const d of Object.values(items)) if (d.tool && !d.req) { const q = toolReq(d.tool.kind, d.tool.power); if (q) d.req = q; }
/** Toute créature sauvage peut porter quelque chose : un voyageur est passé par là. */
for (const e of Object.values(enemies)) if (e.family !== 'allie') e.gearChance = Math.max(e.gearChance, e.ai === 'fuyard' ? 0.012 : 0.04);
for (const id in REWORK) { const { part, ...x } = REWORK[id], q = quests[id]; Object.assign(q, x); if (part) { q.rewards.part = part; q.rewards.xp = 0; delete q.reqLevel; } }
for (const q of [...story, ...annexes]) { quests[q.id] = q; (npcs[q.giver].quests ??= []).push(q.id); }
/** Qui donne ou reçoit l'histoire ne sert qu'à elle (orange) ; qui tient une quête unique ne tient que cela (jaune). Vérifié par validate.ts. */
for (const q of Object.values(quests)) for (const id of [q.giver, q.turnIn ?? q.giver]) npcs[id].role = q.kind === 'principale' ? 'principal' : npcs[id].role ?? 'secondaire';
/**
 * Valeurs d'expérience écrites avant la courbe arithmétique (coût d'un niveau : 60 x n^1,55). On garde leur poids relatif :
 * une créature vaut toujours tant d'adversaires ordinaires, une quête toujours telle part de son niveau.
 */
const before = (l: number) => 60 * Math.pow(l, 1.55);
for (const e of Object.values(enemies)) if (e.xp > 0) e.xp = Math.max(1, Math.round((e.xp / before(e.level)) * 20 * foeXp(e.level)));
for (const q of Object.values(quests)) if (q.rewards.xp > 0 && q.id !== 'q01' && q.id !== 'q02') { q.rewards.part = Math.round(Math.max(0.3, Math.min(0.9, q.rewards.xp / before(q.reqLevel ?? 2))) * 20) / 20; q.rewards.xp = 0; }
/** Niveau de chaque quête : il fixe sa récompense, et l'ouverture des quêtes uniques. */
for (const q of Object.values(quests)) { q.level = STORY_LEVEL[q.id] ?? SIDE_LEVEL[q.id]; if (q.kind === 'secondaire') { if (q.when) delete q.reqLevel; /* la suite d'une décision vient aussitôt */ else q.reqLevel = q.level; } }
/** Les quêtes secondaires d'un certain niveau offrent aussi une pièce d'équipement. */
for (const q of Object.values(quests)) if (q.kind === 'secondaire' && (q.reqLevel ?? 0) >= 3 && !q.rewards.gear && !q.rewards.unique) q.rewards.gear = [{ level: 0, rarity: 'magique' }];
/** Chaque atelier (hors feux) offre un rangement ; ses matériaux servent aussi à fabriquer. */
for (const b of Object.values(builds)) if (b.station && b.sprite !== 'campfire' && !b.storage) b.storage = 12;
/**
 * Un début en peu de choix : ce que demandent les premières quêtes d'abord, tout le reste au niveau 3 au moins.
 * La planche suit l'établi et le coffre : le coffre en demande six, et elles ne se font qu'à l'établi. La viande rôtie suit le feu de camp.
 */
const START = { recipes: { hache_pierre: 1, pioche_pierre: 1, viande_cuite: 1, planche: 2 } as Record<string, number>, builds: { feu_camp: 1, paillasse: 1, etabli: 2, coffre: 2 } as Record<string, number>, rest: 3 };
for (const r of recipes) r.level = START.recipes[r.id] ?? START.rest;
for (const b of Object.values(builds)) { b.xpLevel = b.reqLevel; /* l'expérience gagnée ne change pas */ b.reqLevel = START.builds[b.id] ?? Math.max(START.rest, b.reqLevel ?? 0); }
export const CONTENT: Content = { items, recipes, nodes, biomes, builds, crops, start, weapons, specs, classes, skills, profs, enemies, affixes, powers, uniques, settlements, npcs, quests, caves: [...caves, ...dungeons], ranks, raids, arena, villagerNames, tips, intro };
