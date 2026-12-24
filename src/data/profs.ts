import type { IconShape, ProfDef, ProfId, StatMods } from '../core/types';
const P = (id: ProfId, name: string, shape: IconShape, color: string, perLevel: StatMods, desc: string): ProfDef => ({ id, name, desc, icon: { shape, color }, perLevel });
/** perLevel est cumulé à chaque niveau de pratique (plafond conseillé : 30). */
export const profs: Record<ProfId, ProfDef> = {
  bucheronnage: P('bucheronnage', 'Bûcheronnage', 'axe', '#8a6238', { harvestPct: 1, staMax: 0.5 }, "Abattre, débiter, recommencer."),
  minage: P('minage', 'Minage', 'pickaxe', '#8f8d86', { harvestPct: 1, carry: 0.5 }, "Lire la pierre avant de la casser."),
  cueillette: P('cueillette', 'Cueillette', 'herb', '#5c9a4a', { harvestPct: 1, hungerPct: -0.3 }, "Savoir ce qui se mange, surtout avant de le manger."),
  chasse: P('chasse', 'Chasse', 'bow', '#6f4526', { dodgePct: 0.15, rangedPct: 0.3 }, "Pister, approcher, dépecer proprement."),
  peche: P('peche', 'Pêche', 'fishingrod', '#7fa0b0', { thirstPct: -0.4, staRegen: 0.05 }, "L'art de ne rien faire avec sérieux."),
  agriculture: P('agriculture', 'Agriculture', 'wheat', '#d9b44a', { hungerPct: -0.4, hpMax: 0.5 }, "Semer, arroser, pester contre la grêle."),
  construction: P('construction', 'Construction', 'hammer', '#b98a55', { carry: 1 }, "Faire tenir droit ce qui voudrait tomber."),
  forge: P('forge', 'Forge', 'ingot', '#8b9097', { craftQualityPct: 0.6, resFeu: 0.3 }, "Du fer, du feu et des avant-bras."),
  menuiserie: P('menuiserie', 'Menuiserie', 'plank', '#b98a55', { craftQualityPct: 0.6 }, "Mesurer deux fois, scier une fois, jurer une fois."),
  couture: P('couture', 'Couture', 'cloth', '#d8cdb0', { craftQualityPct: 0.6, warmth: 0.1 }, "Tanner, tisser, assembler."),
  cuisine: P('cuisine', 'Cuisine', 'stew', '#b98a3c', { hungerPct: -0.5 }, "Donner envie de vivre avec des navets."),
  alchimie: P('alchimie', 'Alchimie', 'potion', '#7b5bc4', { resPoison: 0.5, manaMax: 0.5 }, "Distiller le bon du mauvais, et se rappeler lequel est lequel."),
  melee: P('melee', 'Mêlée', 'sword', '#c0503a', { meleePct: 0.8 }, "Frapper sans se faire frapper, dans cet ordre."),
  tir: P('tir', 'Tir', 'arrow', '#4f8a4a', { rangedPct: 0.8 }, "Viser là où la cible sera."),
  magie: P('magie', 'Magie', 'star', '#5a6fd0', { spellPct: 0.8 }, "Dire les mots justes au bon moment."),
  commerce: P('commerce', 'Commerce', 'coin', '#f0c544', { pricePct: 0.5, goldPct: 0.5 }, "Acheter bas, vendre haut, sourire entre les deux."),
};
