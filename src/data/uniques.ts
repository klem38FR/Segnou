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
  U('hotte_du_colporteur', 'sac_grand_2', 'Hotte du Colporteur', { sac: 5, carry: 25, pricePct: 5 }, "Il vendait de tout, sauf la hotte."),
  U('sac_sans_fond', 'sac_besace_5', 'Le Sac sans Fond', { sac: 8, moveSpeedPct: 5, dodgePct: 4, dex: 10 }, "Il a un fond. Personne n'a encore pris le temps de vérifier."),
  // ----- Donjons -----
  U('dernier_ordre', 'espadon_runique', 'Dernier Ordre', { dmgPct: 16, str: 12, atkSpeedPct: 8, armor: 40 }, "L'ordre était : tenez. Personne n'a précisé jusqu'à quand."),
  U('clef_de_garnison', 'marteau2_runique', 'Clef de Garnison', { penPct: 20, vit: 12, hpMax: 80 }, "Ouvre toutes les portes du Bastion. Une seule fois chacune."),
  U('oeil_ouvert', 'baton_runique', "L'Œil qui ne ferme pas", { spellPct: 22, sacrePct: 20, manaRegen: 3, cdrPct: 6 }, "Il te regarde quand tu dors. Il te trouve paresseux."),
  U('voile_abbesse', 'tissu_tete_5', "Voile de l'Abbesse", { int: 12, spi: 12, manaMax: 60, soinPct: 15 }, "On y voit très bien au travers. C'est bien le problème."),
  U('couvert_du_marquis', 'dague_ancien', 'Couvert du Marquis', { critPct: 10, critDmgPct: 40, lifestealPct: 5, dex: 14 }, "La fourchette a été perdue. Les invités aussi."),
  U('gants_de_reception', 'griffes_ancien', 'Tenue de Réception', { atkSpeedPct: 14, poisonPct: 25, dodgePct: 6, dex: 12 }, "On se serre la main, on se dit au revoir."),
  U('meridien', 'arc_ancien', 'Le Méridien', { rangedPct: 25, letalite: 30, critPct: 8, dex: 14 }, "La flèche va toujours droit. C'est le monde qui se plie."),
  U('table_des_distances', 'grimoire_ancien', 'Table des Distances', { spellPct: 26, penMagPct: 18, int: 16, manaMax: 90 }, "Donne la distance exacte entre toi et ta fin."),
  U('couronne_creuse', 'plaque_tete_6', 'La Couronne Creuse', { str: 14, vit: 16, hpMax: 150, dmgPct: 10 }, "Elle va à tout le monde. C'est ce qui l'a perdue."),
  U('mur_du_royaume', 'bouclier_pavois_6', 'Mur du Royaume', { armor: 90, blockPct: 12, epines: 30, vit: 14 }, "Le dernier pan encore debout. Il compte le rester."),
]);
