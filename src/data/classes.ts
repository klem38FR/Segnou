import type { ClassDef, ClassId } from '../core/types';
import { costs } from './util';
const commun = 'baies:6 outre:2 bandage:2 torche:1';
export const classes: Record<ClassId, ClassDef> = {
  guerrier: { id: 'guerrier', name: 'Guerrier', desc: "Tu as porté les coffres des autres, puis leurs lances. Solide, direct, au contact.", base: { str: 9, dex: 6, int: 3, vit: 8, spi: 4 }, startItems: costs(commun), startEquip: ['epee_ebrechee', 'rondache', 'sabots'], startSkill: 'frappe_lourde', icon: { shape: 'sword', color: '#c0503a' }, color: '#c0503a' },
  rodeur: { id: 'rodeur', name: 'Rôdeur', desc: "Tu as braconné pour manger et couru pour vivre. Rapide, précis, jamais là où on frappe.", base: { str: 5, dex: 10, int: 4, vit: 6, spi: 5 }, startItems: costs(commun + ' fleche:40'), startEquip: ['arc_court', 'capuche_toile', 'sabots'], startSkill: 'tir_ajuste', icon: { shape: 'bow', color: '#4f8a4a' }, color: '#4f8a4a' },
  mage: { id: 'mage', name: 'Mage', desc: "Tu balayais une bibliothèque. Personne n'a pensé que tu lisais. Fragile, mais tout brûle.", base: { str: 3, dex: 5, int: 10, vit: 5, spi: 7 }, startItems: costs(commun + ' potion_mana:2'), startEquip: ['baton_noueux', 'capuche_toile', 'sabots'], startSkill: 'trait_feu', icon: { shape: 'staff', color: '#5a6fd0' }, color: '#5a6fd0' },
  clerc: { id: 'clerc', name: 'Clerc', desc: "Tu as soigné les malades que l'abbaye ne voulait plus voir. Endurant, secourable, moins doux qu'il n'y paraît.", base: { str: 6, dex: 4, int: 5, vit: 7, spi: 8 }, startItems: costs(commun + ' herbe:3'), startEquip: ['gourdin', 'tunique_toile', 'sabots'], startSkill: 'eclat_sacre', icon: { shape: 'light', color: '#d8b24a' }, color: '#d8b24a' },
};
