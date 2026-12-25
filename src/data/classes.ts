/** Départ, armes de prédilection, spécialisations et classes (paires de spécialisations). */
import type { ClassDef, SpecDef, SpecId, StartDef, StatMods } from '../core/types';
import { costs } from './util';

export const start: StartDef = { attrs: { str: 6, dex: 6, int: 6, vit: 6, spi: 6 }, items: costs('baies:6 outre:2 bandage:2 torche:1'), equip: ['couteau_simple', 'sabots'] };

export { weapons } from './weapons';

const S = (id: SpecId, name: string, title: string, shape: SpecDef['icon']['shape'], color: string, bar: StatMods, style: string, desc: string): SpecDef => ({ id, name, title, desc, style, color, bar, icon: { shape, color } });
export const specs: Record<SpecId, SpecDef> = {
  guerre: S('guerre', 'Guerre', "Homme d'armes", 'greatsword', '#c0503a', { str: 1, hpMax: 4, staMax: 1.5 }, 'Mêlée offensive : balayages, saignement, coups redoublés.', "Tu as compris que la meilleure défense, c'est qu'il n'y ait plus personne en face."),
  rempart: S('rempart', 'Rempart', 'Défenseur', 'shield', '#9a8350', { vit: 0.8, armor: 2.4, hpMax: 4 }, 'Tenir et rendre : bouclier, étourdissement, épines.', "Les murs ne gagnent pas les guerres. Ils sont juste encore là après."),
  chasse: S('chasse', 'Chasse', 'Chasseur', 'bow', '#6a9a45', { dex: 1, hpMax: 2.5, staMax: 1 }, "À distance : volées, pièges et loup compagnon.", "La patience, le vent, et un loup qui a décidé que tu étais de la famille."),
  ombre: S('ombre', 'Ombre', 'Rôdeur', 'poison', '#8a62ae', { dex: 1, critPct: 0.3, hpMax: 2 }, 'Vite et mal : poison, critiques, esquive.', "Le meilleur combat est celui dont l'autre n'a pas été prévenu."),
  braise: S('braise', 'Braise', 'Porte-feu', 'fire', '#dd6a35', { int: 1, manaMax: 2.5, hpMax: 1.5 }, 'Dégâts de feu : explosions, brûlure, zones qui durent.', "Le feu obéit à celui qui n'a pas peur de se brûler. Ou qui a l'habitude."),
  givre: S('givre', 'Givre', 'Porte-givre', 'frost', '#64acd0', { int: 0.8, manaMax: 2.5, hpMax: 2.5 }, 'Contrôle : ralentir, geler, frapper quand rien ne bouge.', "L'hiver ne court après personne. Il attend."),
  foi: S('foi', 'Foi', 'Frère lai', 'light', '#dcb650', { spi: 1, hpMax: 3, manaMax: 1.5 }, 'Soins, bénédictions et lumière qui brûle les morts.', "Tu ne sais pas toujours qui écoute. Mais quelque chose répond."),
  sylve: S('sylve', 'Sylve', 'Homme des bois', 'herb', '#7fa04a', { spi: 0.7, vit: 0.4, hpMax: 2.5, manaMax: 1.5 }, 'Invocations, ronces et poison des bois.', "La forêt a de la mémoire, des racines, et un avis sur tes voisins."),
};

const K = (a: SpecId, b: SpecId, name: string, mods: StatMods, desc: string): ClassDef => ({ a, b, name, mods, desc });
/** 28 classes : toutes les paires. Le bonus est acquis dès le choix de la seconde spécialisation. */
export const classes: ClassDef[] = [
  K('guerre', 'rempart', 'Chevalier', { meleePct: 8, armor: 20 }, "Frappe fort, encaisse mieux, salue parfois avant."),
  K('guerre', 'chasse', 'Veneur', { meleePct: 6, rangedPct: 6, moveSpeedPct: 4 }, "Traque à l'arc, achève à l'épieu."),
  K('guerre', 'ombre', 'Spadassin', { critPct: 4, atkSpeedPct: 5 }, "Une lame pour le duel, l'autre pour en finir."),
  K('guerre', 'braise', 'Boutefeu', { meleePct: 6, feuPct: 10 }, "Entre dans la mêlée en y mettant le feu."),
  K('guerre', 'givre', 'Brise-glace', { meleePct: 6, givrePct: 8, resGivre: 8 }, "Gèle les rangs, puis les traverse."),
  K('guerre', 'foi', 'Templier', { meleePct: 6, sacrePct: 8, hpRegen: 0.5 }, "Une foi simple, un bras lourd."),
  K('guerre', 'sylve', 'Berserker', { atkSpeedPct: 6, lifestealPct: 2 }, "La bête en lui n'a jamais été très loin."),
  K('rempart', 'chasse', 'Garde-chasse', { armor: 20, rangedPct: 7 }, "Personne ne passe. Pas même à cent pas."),
  K('rempart', 'ombre', 'Sentinelle', { dodgePct: 4, blockPct: 6 }, "On ne la voit qu'une fois le coup paré."),
  K('rempart', 'braise', 'Forgefer', { armor: 20, feuPct: 8, resFeu: 10 }, "Son armure sort de la forge. Lui aussi."),
  K('rempart', 'givre', 'Gardien des cols', { hpMax: 25, resGivre: 12, armor: 12 }, "L'hiver à sa gauche, le vide à sa droite."),
  K('rempart', 'foi', 'Paladin', { armor: 16, soinPct: 15 }, "Se tient devant les autres, et tient debout grâce à eux."),
  K('rempart', 'sylve', 'Gardien du chêne', { epines: 5, hpRegen: 0.8 }, "Enraciné. Et couvert d'épines."),
  K('chasse', 'ombre', 'Braconnier', { rangedPct: 6, critPct: 3 }, "Le gibier du seigneur a toujours eu meilleur goût."),
  K('chasse', 'braise', 'Archer ardent', { rangedPct: 6, feuPct: 10 }, "Chaque flèche est une nouvelle, et elle est mauvaise."),
  K('chasse', 'givre', 'Trappeur des neiges', { rangedPct: 6, givrePct: 8, warmth: 8 }, "Suit des traces que la neige a déjà recouvertes."),
  K('chasse', 'foi', 'Justicier', { rangedPct: 6, sacrePct: 10 }, "Vise juste, dans tous les sens du mot."),
  K('chasse', 'sylve', 'Coureur des bois', { moveSpeedPct: 5, invocPct: 15 }, "La meute court avec lui, et la forêt s'écarte."),
  K('ombre', 'braise', 'Incendiaire', { feuPct: 8, critDmgPct: 12 }, "On a trouvé les cendres, jamais le coupable."),
  K('ombre', 'givre', 'Lame pâle', { critPct: 3, givrePct: 10 }, "Le froid d'abord. La douleur ensuite."),
  K('ombre', 'foi', 'Inquisiteur', { critPct: 3, sacrePct: 10 }, "Pose des questions dont il a déjà les réponses."),
  K('ombre', 'sylve', 'Empoisonneur', { poisonPct: 16 }, "Connaît chaque plante du sous-bois, et surtout les mauvaises."),
  K('braise', 'givre', 'Élémentaliste', { feuPct: 8, givrePct: 8 }, "Une main brûle, l'autre gèle. Il évite d'applaudir."),
  K('braise', 'foi', 'Thaumaturge', { spellPct: 6, soinPct: 10 }, "Miracle ou incendie, la différence tient au vent."),
  K('braise', 'sylve', 'Sorcier', { spellPct: 6, poisonPct: 8 }, "Ce que la forêt fait pousser, il le fait bouillir."),
  K('givre', 'foi', 'Ermite', { manaRegen: 0.8, cdrPct: 5 }, "Trente hivers de silence, et une réponse prête."),
  K('givre', 'sylve', 'Chaman', { invocPct: 12, givrePct: 8 }, "Les esprits du froid lui doivent un service."),
  K('foi', 'sylve', 'Druide', { soinPct: 12, invocPct: 12 }, "Soigne la terre, et parfois les gens qui marchent dessus."),
];
