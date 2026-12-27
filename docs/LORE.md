# Sègnou - Bible du lore

Tenue par l'agent `lore`. Les voix et les règles d'écriture sont dans `NARRATION.md`. Univers inventé, inspiré du Dauphiné médiéval ; aucun fait historique n'est revendiqué.

## Ce qui est vrai

- Dans ce pays, une chose tenue trop longtemps se creuse. Un homme, une maison, un royaume. On dit « creux ».
- Un serment peut être cloué : écrit, scellé, puis planté. Tant que le clou tient, ce qu'on a juré de garder ne peut ni partir ni mourir. Il ne vit plus non plus.
- Le premier à l'avoir fait est le Roi Creux. Son nom est perdu : il l'a cloué aussi.
- L'Abbé sans visage n'a rien inventé. Il a trouvé la formule du roi, en marge d'un livre, et l'a recopiée pour consoler Guigard.
- Arracher un clou rend au pays ce qui était retenu : du sommeil, des collines, des soldats sur les routes. Ce n'est pas toujours commode.

## Les serments

| Qui | A juré | Ce que cela a cloué | Lieu |
|---|---|---|---|
| Le Roi Creux | que son royaume ne finirait pas | un peuple, fondu dans les murs | La Citadelle Creuse |
| Le Cartographe | que rien ne changerait sans son accord | la forme du pays | La Tour du Cartographe |
| Le Marquis de Haute-Brume | que la fête ne finirait pas | ses invités | Le Manoir de Haute-Brume |
| L'Abbesse | de veiller jusqu'à la fin du monde | le sommeil de ses sœurs | L'Abbaye des Veilleurs |
| Le Connétable | de tenir jusqu'à la relève | soixante gardes, soixante ans | Le Bastion Sans-Roi |
| Sire Guigard | de ne plus rien perdre | sa terre, et lui avec | Malebalme |

Des serments plus petits, sans clou, font les mêmes dégâts à leur échelle : la Fileuse et son linceul, la Meunière et son frère, le Borgne et son feu de guet.

## Chronologie

| Quand | Quoi |
|---|---|
| Avant les registres | Le roi cloue son royaume. Le bon métal du pays vient de là. |
| Il y a plus de cent ans | Le Marquis et le Cartographe font de même. |
| Il y a soixante ans | Le grand-père de Roland tombe malade le jour de la relève. Le bastion attend. |
| Il y a trente ans | Guigard perd son fils, puis son frère, puis son chien. Il refuse un ragoût et prête serment. La Mine Sourde ferme. Nestor revient de la crue sans oser rentrer. |
| Aujourd'hui | Un serf en fuite allume un feu. |

## Comment l'histoire se découvre

Les lieux arrivent un par un, du plus petit au plus grand, chacun avec une raison d'y aller.

| Acte | Lieux | Ce qu'on y apprend |
|---|---|---|
| I. S'installer | Balme aux Renards, Tour du Guet-Dormant | un collier de Malebalme ; un ordre signé hier par un homme que nul n'a vu depuis trente ans |
| II. Comprendre | Cellier aux Métiers, Mine Sourde, Balme aux Coupe-Jarrets, Moulin Noyé | Guigard aurait dû mourir ; d'autres que lui retiennent |
| III. Défaire | Prieuré Muet, Gouffre du Drac, Malebalme | le serment, la charte, et l'homme d'avant |
| IV. Tenir | le domaine | le titre |
| V. Les cinq serments | Bastion, Abbaye, Manoir, Tour du Cartographe, Citadelle | ce que Guigard avait recopié |

Les instances prennent le niveau du joueur ; celles de l'acte V ont en plus un niveau minimum, de 30 (Bastion) à 70 (Citadelle). Rien n'interdit d'y entrer plus tôt : l'ordre vient du récit, pas d'une porte fermée.

## Réponses gardées

- Le Colporteur sans nom est le frère de Gaspard Main-Courte.
- Le fantôme du Pilotis est Nestor, qui vient écouter la roue du moulin.
- Le quarante-troisième fil de la Fileuse est celui qui aurait permis de finir le linceul. Elle l'a ajouté pour ne pas finir.
- Aldegonde n'a jamais jeté le ragoût.

## Décisions

| Quête | Choix | Trace |
|---|---|---|
| Le fil noir | brûler le linceul, ou le garder | gardé : quête « Le jour venu » après Guigard |
| Le moulin noyé | dire la vérité à Nestor, ou lui mentir | vérité : quête « L'anneau qui n'attend plus » |
| Ceux qui rentrent | la solde aux familles, ou au guet | réputation, ou deniers |
| La relève, Laisser dormir, Refuser une invitation, Une carte juste, Le trône de personne | l'un des deux objets uniques du lieu | l'autre reste trouvable en butin rare |
| La querelle des chopes | la meilleure bière | réputation du lieu choisi |
| Rien à déclarer | taire le nom, ou le dire à Roland | deniers, ou réputation |

<!-- TABLEAUX -->
## Quêtes de l'histoire

Tableaux écrits par `npx tsx tests/lore.ts`.

### I. S'installer

| Id | Quête | Donneur | Étapes | Décision |
|---|---|---|---|---|
| q01 | Un feu à soi | Mahaut | Fabriquer une hache de pierre (panneau Artisanat, touche O) ; Fabriquer une pioche de pierre ; Construire un feu de camp (panneau Construction, touche B) ; Construire une paillasse pour dormir |  |
| q02 | L'autre fumée | Mahaut | Trouver le comptoir du Gué-Perdu ; Te présenter à Mahaut, l'intendante |  |
| q03 | Faire ses preuves | Mahaut | Construire un établi ; Construire un coffre ; Tuer 3 loups (à la lisière des bois, surtout la nuit) |  |
| q04 | La Balme aux Renards | Mahaut | Trouver la Balme aux Renards ; Vaincre Vieille-Griffe |  |
| m01 | Le guet qui dort | Mahaut | Observer la tour de guet à la nuit tombée (20 h à 5 h) ; Vaincre le Guetteur, qui tient l'escalier ; Trouver l'ordre de garde ; Vaincre le Borgne, au sommet |  |

### II. Comprendre

| Id | Quête | Donneur | Étapes | Décision |
|---|---|---|---|---|
| q05 | Une place au marché | Mahaut puis Dame Ysolde | Atteindre le rang de Tenancier ; Se rendre à Tisseranges ; Parler à Dame Ysolde |  |
| m02 | Le fil noir | Dame Ysolde puis Maître Anselme | Trouver le Cellier aux Métiers ; Prendre des bobines de fil noir ; Vaincre la Fileuse ; Montrer le fil à Maître Anselme | oui |
| q06 | Les comptes de la Mine Sourde | Dame Ysolde | Vaincre le Contremaître de la Mine Sourde ; Rapporter le registre |  |
| m03 | La nuit des bornes | Capitaine Roland puis Mahaut | Demander à Perrin ce qu'il a vu sur la route ; Défendre la borne du Gué-Perdu |  |
| q07 | La main courte | Dame Ysolde puis Aldegonde | Vaincre Gaspard Main-Courte ; Reprendre le sceau de Malebalme ; Montrer le sceau à Aldegonde, au Col-Transi |  |
| m04 | Le moulin noyé | Guenièvre la Grise puis Vieux Nestor | Remettre 5 fleurs de lune à Guenièvre ; Examiner les sacs de farine du moulin ; Apaiser la Meunière ; Parler au vieux Nestor | oui |

### III. Défaire

| Id | Quête | Donneur | Étapes | Décision |
|---|---|---|---|---|
| q08 | Le serment et la charte | Aldegonde | Vaincre l'Abbé sans visage ; Rapporter la charte de Malebalme |  |
| q09 | Le cœur de l'eau | Aldegonde | Vaincre le Grand Drac ; Rapporter le Cœur du Grand Drac ; Passer le Drac borgne, qui garde les étages |  |
| m05 | Le dernier repas | Aldegonde | Demander à Mahaut qui était Guigard ; Demander à Maître Ferréol ; Demander à Josse ; Apporter 2 ragoûts à Aldegonde |  |
| q10 | Donner congé | Aldegonde | Entrer dans Malebalme ; Vaincre Sire Guigard le Creux |  |

### IV. Tenir

| Id | Quête | Donneur | Étapes | Décision |
|---|---|---|---|---|
| q11 | Sègnou | Mahaut | Dresser une bannière sur ton domaine ; Atteindre le rang de Sègnou |  |

### V. Les cinq serments

| Id | Quête | Donneur | Étapes | Décision |
|---|---|---|---|---|
| m06 | Les cinq clous | Aldegonde puis Eudes | Veiller devant Malebalme (21 h à 5 h) ; Montrer la charte à Eudes, à Fontforge |  |
| s14 | La relève | Capitaine Roland | Obtenir un ordre de relève auprès de Dame Ysolde ; Entrer dans le Bastion Sans-Roi ; Relever le Sergent du Bastion ; Décrocher les bannières passées ; Relever le Connétable Sans-Roi | oui |
| m07 | Ceux qui rentrent | Dame Ysolde | Tenir les abords de Tisseranges ; Demander à Firmin de crier la fin de la garde | oui |
| s15 | Laisser dormir | Sœur Clémence | Remettre 6 fleurs de lune à Sœur Clémence ; Éteindre des veilleuses de l'Abbaye ; Faire taire le Chantre sans sommeil ; Fermer les yeux de l'Abbesse | oui |
| s16 | Refuser une invitation | Eudes | Se présenter à l'heure du dîner (19 h à 23 h) ; Retourner les portraits du Manoir ; Se débarrasser du Majordome ; Décliner l'invitation du Marquis | oui |
| m08 | La colline a bougé | Colin puis Eudes | Prendre les mesures au Gué-Perdu ; Prendre les mesures au Col-Transi ; Porter les mesures à Eudes, à Fontforge |  |
| s17 | Une carte juste | Eudes | Briser les instruments de la Tour ; Vaincre l'Armure scellée ; Arrêter le Cartographe | oui |
| m09 | Ce que chacun a lâché | Mahaut puis Maître Ferréol | Demander à Odile ; Demander à Maître Anselme ; Demander à Margot ; Demander à Thibaud ; Demander à Ulric ; Rejoindre Maître Ferréol à Fontforge |  |
| s18 | Le trône de personne | Maître Ferréol | Entrer dans la Citadelle Creuse ; Lire les plaques de la Citadelle ; Vaincre le Héraut ; Donner congé au Roi Creux | oui |
| m10 | Une fumée parmi d'autres | Mahaut | Passer la nuit au Gué-Perdu (20 h à 6 h) ; Rallumer un feu, chez toi |  |

## Quêtes uniques

| Id | Quête | Donneur | Étapes | Décision |
|---|---|---|---|---|
| s01 | Confiture sans témoin | Barnabé | Apporter 12 poignées de baies ; Apporter 5 champignons |  |
| s02 | Le rôti du Pied-Sec | Odile | Apporter 5 viandes rôties |  |
| s03 | Du cuivre, sans discours | Gontran | Construire un fourneau ; Apporter 4 lingots de cuivre |  |
| s04 | Quarante-deux fils | Maître Anselme | Apporter 6 toiles de lin |  |
| s05 | La main verte | Bertrade | Préparer 2 parcelles ; Cuire 3 pains de campagne |  |
| s06 | Deux doigts de justice | Capitaine Roland | Mettre hors de nuire 8 brigands |  |
| s07 | Les lits pleins | Sœur Clémence | Apporter 10 herbes à plaies ; Apporter 6 fleurs de lune |  |
| s08 | La troisième barque | Vieux Nestor | Apporter 8 poissons ; Tuer 2 dracs des eaux |  |
| s09 | Ce qui tisse mal | Guenièvre la Grise | Tuer 8 araignées ; Apporter 4 glandes à venin |  |
| s10 | La paie du fond | Thibaud | Livrer 15 houilles ; Livrer 12 minerais de fer |  |
| s11 | Encre de regret | Eudes | Apporter 6 essences spectrales ; Rendre 10 morts au repos |  |
| s12 | Personne leur a dit | Ulric | Apaiser 8 loups spectraux ; Tuer 2 ours |  |
| s13 | La couleur entre cerise et paille | Maître Ferréol | Forger une épée d'acier |  |
| s19 | La querelle des chopes | Jacquemin | Faire goûter Odile, au Gué-Perdu ; Faire goûter Margot, à Roselières ; Faire goûter Pernelle, à Fontforge ; Rendre le verdict à Jacquemin | oui |
| s20 | La mule connaît la route | Perrin | Passer à Tisseranges ; Passer à Fontforge ; Passer à Roselières ; Rassurer la mule. Et Perrin |  |
| s21 | Le fantôme du Pilotis | Margot | Veiller à Roselières (0 h à 4 h) ; Parler à l'homme sous le plancher ; Lui porter une soupe chaude |  |
| s22 | Erratum | Firmin | Corriger la nouvelle auprès de Brunehilde ; Auprès de Maître Ferréol ; Auprès de Pernelle |  |
| s23 | Prendre du quarante-quatre | Brunehilde | Forger une cuirasse de cuivre ; Forger un casque de cuivre |  |
| s24 | Le silence en supplément | Pernelle | Faire taire des occupants de la Mine Sourde |  |
| s25 | Des bras, et quelque chose au bout | Hugon | Remettre 2 haches de cuivre à Hugon ; Remettre 2 pioches de cuivre à Hugon |  |
| s26 | Allumer le col | Josse | Apporter 20 bois à Josse ; Apporter 4 torches à Josse ; Entretenir le feu du col (22 h à 5 h) |  |
| s27 | Rien à déclarer | Le Colporteur sans nom | Vaincre la Tire-Laine ; Retrouver le Colporteur sans nom | oui |
| s28 | Confiture, deuxième service | Barnabé | Repousser les rats gourmets du Gué-Perdu |  |
| s29 | Le quarante-troisième fil | Maître Anselme | Apporter 6 soies |  |
| s30 | La meute sans chef | Ulric | Attendre la meute au Col-Transi (21 h à 5 h) ; Tenir devant la meute |  |
| s31 | Le compte des autres | Thibaud | Vaincre le Porion aux mains noires ; Apporter 5 bières à Thibaud |  |
| s32 | L'anneau qui n'attend plus | Vieux Nestor | Remettre 3 fleurs de lune à Nestor ; Remettre un pain à Nestor ; L'accompagner au moulin, la nuit (21 h à 5 h) |  |
| s33 | Le jour venu | Maître Anselme | Remettre le linceul et 4 toiles à Aldegonde ; Passer devant Malebalme, une dernière fois |  |
