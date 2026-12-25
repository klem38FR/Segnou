import type { Content } from '../core/types';
import { items as baseItems } from './items';
import { baseRecipes } from './recipes';
import { completeWeapons } from './weapons';
import { byId } from './util';
import { nodes } from './nodes';
import { biomes } from './biomes';
import { builds } from './builds';
import { crops } from './crops';
import { classes, specs, start, weapons } from './classes';
import { skills } from './skills';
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
import { villagerNames, tips, intro } from './text';

const more = completeWeapons(baseItems), items = byId([...Object.values(baseItems), ...more.items]), recipes = [...baseRecipes, ...more.recipes];
/** Chaque atelier (hors feux) offre un rangement ; ses matériaux servent aussi à fabriquer. */
for (const b of Object.values(builds)) if (b.station && b.sprite !== 'campfire' && !b.storage) b.storage = 12;
export const CONTENT: Content = { items, recipes, nodes, biomes, builds, crops, start, weapons, specs, classes, skills, profs, enemies, affixes, uniques, settlements, npcs, quests, caves, ranks, raids, villagerNames, tips, intro };
