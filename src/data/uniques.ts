import type { StatMods, UniqueDef } from '../core/types';
import { byId } from './util';
const U = (id: string, base: string, name: string, mods: StatMods, lore: string): UniqueDef => ({ id, base, name, lore, mods });
export const uniques = byId<UniqueDef>([
  U('tranche_dime', 'epee_fer', 'Tranche-Dîme', { dmgFlat: 4, goldPct: 20, critPct: 4 }, "Appartenait à un collecteur d'impôts. Il ne collecte plus."),
  U('dernier_mot', 'masse_fer', 'Le Dernier Mot', { dmgPct: 15, str: 3, hpMax: 20 }, "Met fin aux débats de bornage depuis quatre générations."),
  U('faux_du_beau_pere', 'espadon_acier', 'La Grande Moisson', { dmgPct: 18, lifestealPct: 4, moveSpeedPct: -4 }, "On l'a trouvée plantée dans un champ. Rien n'y repoussait, sauf elle."),
  U('dent_de_guigard', 'epee_acier', 'Parole de Guigard', { dmgFlat: 10, critDmgPct: 30, spi: 5, resGivre: 15 }, "Il avait juré de ne jamais lâcher la terre. Il tenait surtout l'épée."),
  U('murmure', 'arc_composite', 'Murmure', { rangedPct: 14, critPct: 6, dex: 3 }, "Le gibier entend la corde. Trop tard, mais il l'entend."),
  U('ligne_de_crete', 'arc_coeur_chene', 'Ligne de Crête', { rangedPct: 20, atkSpeedPct: 8, warmth: 8 }, "Taillé au-dessus des nuages par quelqu'un qui n'aimait pas les gens."),
  U('chandelle', 'baton_resine', 'La Chandelle Têtue', { spellPct: 12, manaRegen: 2, resFeu: 10 }, "Éteinte cent fois. Compte bien recommencer."),
  U('marge', 'baton_cristal', 'Note de Marge', { spellPct: 18, cdrPct: 8, int: 5 }, "Le texte principal était faux. L'annotation, elle, fonctionne."),
  U('pelisse_vieille_griffe', 'manteau_fourrure', 'Pelisse de Vieille-Griffe', { hpMax: 30, warmth: 10, str: 3, resPoison: 10 }, "Une griffe est restée dans la doublure. Elle a l'air de choisir son moment."),
  U('bottes_passeur', 'bottes_cuir', 'Bottes du Passeur', { moveSpeedPct: 8, dodgePct: 4, thirstPct: -15 }, "Jamais sèches, jamais trouées, jamais expliquées."),
  U('ecu_des_communs', 'bouclier_fer', 'Écu des Communs', { armor: 20, blockPct: 6, vit: 4 }, "Chaque village y a mis un clou. Certains y ont mis leur nom."),
  U('anneau_promesse', 'anneau_or', 'Anneau de la Promesse', { hpMax: 25, xpPct: 8, pricePct: 6, spi: 4 }, "Gravé à l'intérieur : « À celui qui restera. »"),
]);
