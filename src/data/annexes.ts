/**
 * Niveau de chaque quête et quêtes uniques des niveaux 20 à 60. Bible : docs/LORE.md. Contrôle arithmétique : `npm run equilibrage:xp`.
 * L'expérience d'une quête unique ou de l'histoire se lit à SON niveau, pas à celui du joueur : prendre de l'avance ne la gonfle plus. Une quête unique s'ouvre à son niveau, sauf la suite d'une décision, qui vient aussitôt ; l'histoire, elle, ne se ferme qu'à ses paliers (champ floor).
 */
import type { Objective, QuestDef } from '../core/types';
import { costs } from './util';
/** Histoire : actes I à III du niveau 1 au 14, puis chaque acte remplit la dizaine qui suit son serment. */
export const STORY_LEVEL: Record<string, number> = {
  q01: 1, q02: 1, q03: 2, q04: 3, m01: 4, q05: 5, m02: 6, q06: 6, m03: 7, q07: 8, m04: 9, q08: 10, q09: 12, m05: 13, q10: 14, m06: 15, m11: 16, m12: 17, m13: 18,
  s14: 20, m07: 22, m14: 24, m15: 27, s15: 30, m16: 32, m17: 34, m18: 37, s16: 40, m08: 42, m19: 44, m20: 47, s17: 50, q11: 50, m09: 52, m21: 54, m22: 57, s18: 60, m10: 60,
};
/** Quêtes uniques : niveau où elles s'ouvrent. Au moins trois par tranche de cinq niveaux jusqu'à 20, puis trois par dizaine au moins. */
export const SIDE_LEVEL: Record<string, number> = {
  s01: 1, s02: 1, s05: 2, s03: 3, s04: 4, s07: 5, s06: 6, s28: 7, s29: 9,
  // derrière une porte gardée, ou qui y mènent : jamais avant le niveau qu'elle exige (Col-Transi 10, Roselières 12, Fontforge 15)
  s08: 12, s09: 12, s32: 12, s21: 13, s27: 13, s12: 14, s22: 15, s23: 15, s26: 15, s25: 16, s19: 16, s33: 16, s20: 17, s24: 17, s10: 18, s30: 18, s31: 19, s13: 21, s11: 22,
  s34: 20, s35: 23, s36: 26, s37: 30, s38: 33, s39: 36, s40: 40, s41: 43, s42: 46, s43: 50, s44: 53, s45: 56,
};
type O = Objective & { text: string; note?: string; say?: string; after?: number[] };
const kill = (family: string, qty: number, text: string): O => ({ type: 'kill', family, qty, text }), purge = (place: string, qty: number, text: string): O => ({ type: 'purge', place, qty, text }), talk = (npc: string, text: string, say: string): O => ({ type: 'talk', npc, text, say });
const livrer = (npc: string, id: string, qty: number, text: string, say: string): O => ({ type: 'livrer', npc, id, qty, text, say }), veille = (place: string, from: number, to: number, text: string, note?: string): O => ({ type: 'veille', place, from, to, text, note });
const assaut = (place: string, foes: string, text: string): O => { const f = costs(foes); return { type: 'assaut', place, foes: f, qty: f.reduce((a, q) => a + q.qty, 0), text }; }, apres = (k: number[], o: O): O => ({ ...o, after: k });
const S = (q: Omit<QuestDef, 'kind'>): QuestDef => ({ ...q, kind: 'secondaire' });
const gear = (rarity: 'rare' | 'epique') => [{ level: 0, rarity }];

export const annexes: QuestDef[] = [
  // ==================== NIVEAUX 20 À 30 ====================
  S({ id: 's34', name: "Le péage d'en dessous", giver: 'hugon', requires: ['s25'],
    intro: "Mes gaillards ont enfin des outils. Alors ils ont bâti un pont. Un beau. Sauf qu'il n'était pas sec que quelqu'un s'est installé dessous, et ce quelqu'un prend une vache par passage. On n'a plus de vaches. Va expliquer aux trolls que c'est un pont communal. Et rapporte de quoi refaire la pile gauche, ils l'ont mangée.",
    progress: "Cinq trolls : ils tiennent la montagne et la neige. Quinze briques et dix paquets de clous pour la pile gauche. La droite, ils n'en ont pas voulu.",
    outro: "Le pont tient. Les gars l'ont baptisé « Pont-Sans-Dessous ». J'ai essayé de discuter le nom. Ils étaient douze.",
    objectives: [kill('troll', 5, 'Chasser 5 trolls'), livrer('hugon', 'brique', 15, 'Remettre 15 briques à Hugon, à Fontforge', "Quinze. Parfait. Pose-les loin de l'eau, il y en a un qui regarde encore."), livrer('hugon', 'clous', 10, 'Remettre 10 paquets de clous à Hugon, à Fontforge', "Des clous ! Pas des chevilles, des clous ! Les gars vont pleurer.")],
    rewards: { xp: 0, part: 1.5, gold: 420, rep: 10, gear: gear('rare') } }),
  S({ id: 's35', name: 'Solde de tout compte', giver: 'hermeline', requires: ['s06'],
    intro: "Tu te rappelles les brigands de Gaspard ? C'étaient des amateurs. Depuis que le Bastion est vide, il descend des compagnies entières. Des routiers. Ils ont des piques, des grades et une facture : ils disent que la ville leur doit une guerre. Éclaircis les bois, puis reviens tenir les abords avec le guet. Le conseil a fait rouler les tapis.",
    progress: "Quinze brigands dans les bois et la montagne, puis la compagnie elle-même, aux abords de Tisseranges. Ils marchent en rang. C'est commode pour compter.",
    outro: "J'ai lu leur facture. Trois guerres, dont une que nous aurions perdue. Je l'ai encadrée. Tiens, ta solde à toi. Celle-là, au moins, est due.",
    objectives: [kill('bandit', 15, 'Mettre hors de nuire 15 brigands'), apres([0], assaut('tisseranges', 'piquier_routier:2 routier:3 arbaletrier_routier:2', 'Tenir les abords de Tisseranges contre la compagnie'))],
    rewards: { xp: 0, part: 1.5, gold: 520, rep: 12, gear: gear('rare') } }),
  S({ id: 's36', name: 'Soixante noms propres', giver: 'blaise', requires: ['s11', 's14'],
    intro: "On m'a confié une marge entière. Une marge ! Il faut y écrire les noms des soixante du Bastion, et personne ne les a. Ils sont gravés là-bas, sous la crasse, au pied des murs. Mais ceux que vous n'avez pas relevés montent la garde dessus. Et, pardon, il me faudrait encore de l'essence. J'ai fait un pâté sur le numéro sept.",
    progress: "Le Bastion Sans-Roi est {au:bastion_sans_roi:fontforge} de Fontforge. Faites-y de la place, vingt occupants, et je lirai le frottis que vous rapporterez. Quatre essences aussi. Le numéro sept attend.",
    outro: "Le numéro sept s'appelait Blaise. ... Comme moi. J'ai recommencé son nom onze fois. Il est très bien, maintenant. Il est même un peu mieux que les autres. Ne le dites pas au maître.",
    objectives: [purge('bastion_sans_roi', 20, 'Vaincre 20 occupants du Bastion Sans-Roi'), livrer('blaise', 'essence', 4, 'Remettre 4 essences spectrales à Blaise, à Fontforge', "Merci. Je la range en hauteur. La précédente a essayé de signer.")],
    rewards: { xp: 0, part: 1.6, gold: 600, rep: 10, gear: gear('rare') } }),
  // ==================== NIVEAUX 30 À 40 ====================
  S({ id: 's37', name: 'Celles qui rêvent mal', giver: 'perpetue', requires: ['s07', 's15'],
    intro: "Les sœurs de l'Abbaye dorment, et la moitié rêvent. Quatre-vingts ans de cauchemars en retard, tous à la fois. Cela se promène dans les couloirs, et cela descend jusqu'à mes malades. Allez-y mettre de l'ordre. Je prépare de quoi rendre les suivants plus doux, si vous m'apportez les herbes. Et les mains, toujours, avant d'entrer.",
    progress: "Vingt occupants de l'Abbaye des Veilleurs, {au:abbaye_veilleurs:tisseranges} de Tisseranges. Quinze herbes à plaies et trois potions de soin fortes pour mes lits. Et si l'une des sœurs vous parle en dormant, dites oui.",
    outro: "Cette nuit, une malade a ri dans son sommeil. J'ai noté l'heure. En trente ans, je n'avais jamais eu à noter cela.",
    objectives: [purge('abbaye_veilleurs', 20, "Vaincre 20 occupants de l'Abbaye des Veilleurs"), livrer('perpetue', 'herbe', 15, 'Remettre 15 herbes à plaies à Novice Perpétue, à Tisseranges', "Bien. Feuilles entières, et propres. Vous apprenez."), livrer('perpetue', 'potion_soin_forte', 3, 'Remettre 3 potions de soin fortes à Novice Perpétue, à Tisseranges', "Une par couloir. On commencera par le bout qui crie.")],
    rewards: { xp: 0, part: 1.5, gold: 700, rep: 12, gear: gear('rare') } }),
  S({ id: 's38', name: 'La quatrième barque', giver: 'nestor', requires: ['s08'],
    intro: "La troisième a coulé. Je l'aimais bien. Ce n'est pas l'eau qui l'a prise, c'est ce qui est dedans : depuis que le gouffre a rendu son argenterie, les dracs ne mangent plus de poisson. Ils mangent des barques. J'en ai une autre sur cales. Il me manque de la corde, une voile, et moins de dracs.",
    progress: "Douze dracs, dans les paluds, ou sur les grèves la nuit. Dix cordes et six toiles pour gréer la barque. La mienne n'a pas de nom. Je lui en donnerai un si elle revient.",
    outro: "Elle est revenue. Deux fois. Je l'ai appelée comme toi. Ça ne se fait pas, de donner un nom de vivant à une barque, il paraît que ça porte malheur. Alors reste vivant.",
    objectives: [kill('drac', 12, 'Tuer 12 dracs des eaux'), livrer('nestor', 'corde', 10, 'Remettre 10 cordes au vieux Nestor, à Roselières', "Bonne corde. Elle ne parle pas quand on tire dessus."), livrer('nestor', 'toile', 6, 'Remettre 6 toiles de lin au vieux Nestor, à Roselières', "Trop blanche. Ça se verra de loin. ... Tant mieux, au fond.")],
    rewards: { xp: 0, part: 1.6, gold: 760, rep: 12, gear: gear('rare') } }),
  S({ id: 's39', name: 'La pierre qui marche', giver: 'gontran', requires: ['s03'],
    intro: "Golems. Dedans, un noyau. Ça chauffe sans charbon. J'en veux quatre. Tu casses, tu trouves. Et de l'acier. Dix. Pour voir ce que ça donne ensemble.",
    progress: "Montagne, neige. Huit golems. Quatre noyaux, dix lingots d'acier. C'est tout.",
    outro: "... Écoute la forge. Elle ronfle toute seule, maintenant. Je n'ai plus rien à faire le matin. ... Je n'aime pas ça. C'est du beau travail, quand même.",
    objectives: [kill('golem', 8, 'Briser 8 golems'), livrer('gontran', 'noyau', 4, 'Remettre 4 noyaux à Gontran, au Gué-Perdu', "Mmh. Tièdes. Bien."), livrer('gontran', 'lingot_acier', 10, "Remettre 10 lingots d'acier à Gontran, au Gué-Perdu", "Droits. Tu progresses. ... Ne souris pas.")],
    rewards: { xp: 0, part: 1.6, gold: 820, rep: 10, gear: gear('rare') } }),
  // ==================== NIVEAUX 40 À 50 ====================
  S({ id: 's40', name: 'Cent ans de vaisselle', giver: 'jacquemin', requires: ['s19', 's16'],
    intro: "Le Marquis n'est plus, paix à ses invités. Mais sa CAVE ! Un siècle de fête, et personne n'a jamais fini une bouteille ! J'ai proposé d'en débarrasser les héritiers. Il n'y a pas d'héritiers. Il y a le personnel, et il refuse de quitter le service. Congédiez-le. Et portez-leur un festin de ma part : on ne renvoie pas des gens le ventre vide, même quand ils n'ont plus de ventre.",
    progress: "Vingt domestiques à congédier au Manoir de Haute-Brume, {au:manoir_haute_brume:gue} du Gué-Perdu. Et deux festins, que je ferai porter là-haut. Ne goûtez rien sur place.",
    outro: "J'ai ouvert la première bouteille. Vide. La deuxième aussi. Toutes. Bouchées, cirées, étiquetées, et vides. ... Ils trinquaient à quoi, là-haut ? Tenez. Prenez votre part. Et prenez une bière. Une vraie.",
    objectives: [purge('manoir_haute_brume', 20, 'Vaincre 20 occupants du Manoir de Haute-Brume'), livrer('jacquemin', 'festin', 2, 'Remettre 2 festins à Jacquemin, à Tisseranges', "Magnifique. C'est presque dommage de le donner à des gens qui ne sentent plus rien.")],
    rewards: { xp: 0, part: 1.6, gold: 1000, rep: 12, gear: gear('epique') } }),
  S({ id: 's41', name: 'Trop haut pour moi', giver: 'ulric', requires: ['s30'],
    intro: "... Il y a une ombre sur la neige. Pas la mienne. Elle vole. Les loups ne chassent plus, ils se cachent. ... J'ai plus les yeux pour tirer si haut. Toi, si. Deux. Et les ours qui descendent à cause d'elles. Huit. ... Après, reste au col, la nuit. Pour voir si le ciel est vide.",
    progress: "Les wyvernes sont dans la neige. Tu les verras quand elles te verront. Les ours, partout où ça descend.",
    outro: "... Les loups ont chanté. T'as entendu ? Non. Ils attendaient que tu sois couché. ... Je garde une plume. Une écaille. Je sais pas comment on dit.",
    objectives: [kill('wyverne', 2, 'Abattre 2 wyvernes'), kill('ours', 8, 'Tuer 8 ours'), apres([0], veille('col_transi', 21, 5, 'Regarder le ciel au Col-Transi (21 h à 5 h)', "Rien que des étoiles. Puis, au loin, un premier hurlement, et d'autres qui répondent."))],
    rewards: { xp: 0, part: 1.6, gold: 1100, rep: 12, gear: gear('epique') } }),
  S({ id: 's42', name: 'Labour profond', giver: 'bertrade', requires: ['s05'],
    intro: "Depuis que la colline a bougé, mes sillons ne sont plus où je les ai laissés. Et ce qui dort sous la terre s'est réveillé de mauvaise humeur : des taureaux noirs, et un aurochs. Un AUROCHS. Ma grand-mère en parlait pour nous faire finir la soupe. Ils viennent droit sur la ville. Arrête-les, puis aide-moi à resemer. Quarante de blé, vingt de courge.",
    progress: "La harde d'abord, aux abords de Tisseranges. Ensuite le grain : quarante mesures de blé, vingt courges. La terre rend toujours, mais elle ne fait pas crédit.",
    outro: "Regarde. Droit comme un fil d'Anselme. L'aurochs a labouré mieux que mes bœufs, je dois dire. J'ai semé dans ses traces. On verra ce qui pousse.",
    objectives: [assaut('tisseranges', 'taureau_noir:4 aurochs:1', 'Arrêter la harde aux abords de Tisseranges'), livrer('bertrade', 'ble', 40, 'Remettre 40 blés à Bertrade, à Tisseranges', "Pèse-le. Non, avec les mains. Voilà. Tu sens ? C'est du bon."), livrer('bertrade', 'courge', 20, 'Remettre 20 courges à Bertrade, à Tisseranges', "Vingt. Et pas une creuse. Tu sais écouter une courge, toi.")],
    rewards: { xp: 0, part: 1.7, gold: 1200, rep: 14, gear: gear('epique') } }),
  // ==================== NIVEAUX 50 À 60 ====================
  S({ id: 's43', name: 'La mule a perdu le nord', giver: 'perrin', requires: ['s20', 's17'],
    intro: "Le Cartographe est tombé, bon. Mais ses apprentis continuent. Ils gomment, ils retracent, ils sont appliqués. Hier, la route de Fontforge m'a ramené chez moi. La mule n'a rien dit. Elle me regarde. Va fermer cette école, là-haut, et refais la tournée derrière, pour voir si les villes sont restées à leur place.",
    progress: "Vingt occupants de la Tour du Cartographe, {au:tour_cartographe:gue} du Gué-Perdu. Ensuite, passe à Tisseranges, à Fontforge et au Col-Transi. Si elles sont là, dis-le-moi. Doucement, elle écoute.",
    outro: "Elles sont là ? Toutes ? ... Tu entends ça, ma belle ? Elle a soufflé. C'est la première fois depuis l'été. Tiens. C'est ce que le Cartographe me devait pour les livraisons. Il payait bien, pour quelqu'un qui effaçait l'adresse.",
    objectives: [purge('tour_cartographe', 20, 'Vaincre 20 occupants de la Tour du Cartographe'), apres([0], veille('tisseranges', 0, 24, 'Vérifier que Tisseranges est à sa place')), apres([0], veille('fontforge', 0, 24, 'Vérifier que Fontforge est à sa place')), apres([0], veille('col_transi', 0, 24, 'Vérifier que le Col-Transi est à sa place'))],
    rewards: { xp: 0, part: 1.7, gold: 1500, rep: 14, gear: gear('epique') } }),
  S({ id: 's44', name: 'Le puits sans numéro', giver: 'thibaud', requires: ['s31'],
    intro: "On a retrouvé un puits, dans la Mine Sourde. Pas sur les plans. Il descend plus bas que le père, plus bas que le père du père. Et ça remonte. Je mets pas les gars là-dedans. Toi, je te demande. Fais-moi de la place, et rapporte de quoi le murer : de l'argent pour le sceau, de la brique pour le reste. Les morts passent pas l'argent. Enfin. C'est ce qu'on dit au fond.",
    progress: "Vingt-cinq occupants de la Mine Sourde, {au:mine_sourde:fontforge} de Fontforge, dix morts à rendre au repos dehors. Dix lingots d'argent, trente briques. Et regarde le plafond.",
    outro: "C'est muré. J'ai collé l'oreille. Ça tape encore, mais ça tape comme quelqu'un qui dit au revoir. ... On va boire. Toi, moi, et la chaise vide. Elle a l'habitude, maintenant.",
    objectives: [purge('mine_sourde', 25, 'Vaincre 25 occupants de la Mine Sourde'), kill('mort', 10, 'Rendre 10 morts au repos'), livrer('thibaud', 'lingot_argent', 10, "Remettre 10 lingots d'argent à Thibaud, à Fontforge", "Ça fait mal au cœur, de mettre ça dans un mur. Moins que de pas le mettre."), livrer('thibaud', 'brique', 30, 'Remettre 30 briques à Thibaud, à Fontforge', "Pose. Le mur, c'est nous qu'on le fait. Tu nous as assez portés.")],
    rewards: { xp: 0, part: 1.7, gold: 1700, rep: 14, gear: gear('epique') } }),
  S({ id: 's45', name: 'La longue table', giver: 'odile', requires: ['s02', 'm09'],
    intro: "Après ce que je t'ai dit, sur la mer, j'ai pas dormi. J'ai compté les chaises. J'en ai quarante, et je n'ai jamais fait asseoir tout le monde en même temps. Alors je le fais. Demain. Il me faut trois festins. Mais il y a des gens qui n'ont pas mangé depuis très, très longtemps, là-bas, du côté de la Citadelle. Et l'odeur porte loin.",
    progress: "Trois festins, et puis tiens-toi devant le Gué-Perdu. Ils viendront à l'odeur. S'ils s'assoient, on les sert. S'ils tirent l'épée, je te laisse faire.",
    outro: "Quarante chaises. Trente-neuf d'assises, et la tienne. Tu manges froid, tant pis, tu manges. ... Tu entends ce bruit ? Tout le monde parle en même temps. On dirait des vagues.",
    objectives: [livrer('odile', 'festin', 3, 'Remettre 3 festins à Odile, au Gué-Perdu', "Pose ça au milieu. Non, garde ta place. On se bat pour les places, ici, ce soir."), apres([0], assaut('gue', 'champion_creux:3 arbaletrier_creux:3', 'Tenir devant le Gué-Perdu pendant le repas'))],
    rewards: { xp: 0, part: 1.8, gold: 2000, rep: 20, gear: gear('epique') } }),
];
