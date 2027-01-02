# Sègnou - Document de conception

JRPG médiéval de survie PvE, 2D vue de dessus, seul ou à plusieurs, temps réel sans pause. Les tableaux ci-dessous sont tirés de `src/data/` : en cas d'écart, les données font foi. Contrôle : `npx tsx src/data/validate.ts`.

## 1. Vision

On arrive sans terre, on allume un feu, on bâtit un domaine, on devient « Sègnou » (seigneur). Le titre ne se conquiert pas seulement à l'épée : il revient à qui tient la terre, la nourrit et la défend. Chaque système du jeu illustre l'un de ces trois verbes.

### Piliers

1. **La terre se mérite.** Tout objet utile a une origine visible : un arbre, un filon, une bête, un champ.
2. **On devient ce qu'on fait.** Les pratiques montent par l'usage, les spécialisations donnent le style, l'équipement donne la marge.
3. **La fumée attire.** Un foyer qui grandit amène des villageois, des marchands et des pillards.
4. **Le monde n'attend pas.** Aucune pause, ni fenêtre ni menu : se préparer avant le combat fait partie du combat.
5. **Sec et chaleureux.** Un humour de paysan, jamais de parodie.

### Hors périmètre actuel

Multijoueur, 3D, montures, reproduction animale, navigation. Les distances sont en tuiles de 1 m pour préparer un futur passage par Blender.

## 2. Boucles de jeu

| Durée | Boucle |
|---|---|
| 30 secondes | Repérer, récolter ou combattre, ramasser |
| 5 minutes | Remplir le sac, rentrer, fabriquer, construire une pièce de plus |
| 1 jour (14 min réelles) | Manger, boire, arroser, sortir le jour, se barricader ou dormir la nuit |
| 1 séance | Une quête, une grotte ou un nouveau palier de matériau |
| Campagne | Six rangs, 38 quêtes d'histoire en dix actes, du niveau 1 au niveau 60 |

### Premier quart d'heure

1. Ramasser à mains nues : buissons (branches, fibres), orties (fibres), cailloux (pierre, silex).
2. Hache et pioche de pierre, sans station.
3. Feu de camp, puis paillasse : la quête `q01` se conclut seule.
4. `q02` s'active et mène au Gué-Perdu, à l'est, où Mahaut donne la suite.

Le validateur vérifie que `q01` est réalisable à mains nues dans la plaine.

## 3. Survie

Faim : 100 points en 1,5 jour environ. Soif : environ 1 jour. Il n'y a pas de fatigue. La température additionne le biome, l'équipement, les feux proches, la nuit et la saison.

Malus progressifs, de 0 à 25 % de jauge jusqu'au maximum à 0 (`src/sim/stats.ts`). Ils s'ajoutent :

| Jauge à 0 | Vitesse | Dégâts | Récupération d'endurance | Récupération de vie | Vie perdue par seconde |
|---|---|---|---|---|---|
| Faim | -18 % | -15 % | -35 % | nulle | 0,35 % |
| Soif | -18 % | -10 % | -35 % | nulle | 0,49 % |
| Chaleur | -12 % | -10 % | - | - | 0,42 % |

La vie perdue est divisée par deux en difficulté paisible.

Dormir dans une couche fixe le point de retour, fait passer la nuit (18 h 30 à 6 h) jusqu'à 6 h 30 et rend 12 % de la vie par heure, sauf à faim ou soif nulle. De jour, on n'y dort que sous 90 % de vie, le temps de se soigner : l'heure, elle, n'avance pas. À plusieurs, voir « À plusieurs ».

| Biome | Danger | Chaleur | Ressources marquantes | Menaces de jour |
|---|---|---|---|---|
| Les Froides-Terres | 1 | 2 | Chêne, Bouleau, Buisson à baies, Rocher, Herbe à plaies, Fleurs de lune | Sanglier, Loup, Détrousseur |
| Le Bois-Chenu | 2 | 0 | Chêne, Bouleau, Pin, Chêne ancien, Champignons, Buisson à baies | Sanglier, Loup, Ours, Araignée des balmes, Détrousseur |
| Les Paluds Dormants | 3 | -3 | Roseaux, Argile affleurante, Champignons, Herbe à plaies, Fleurs de lune, Bois flotté | Vipère des paluds, Gros rat, Araignée des balmes, Drac des eaux, Goule |
| Les Aiguilles Rousses | 4 | -8 | Rocher, Pin, Filon de cuivre, Filon de houille, Filon de fer, Filon d'argent | Loup, Ours, Sanglier, Détrousseur, Archer brigand |
| Le Haut-Transi | 5 | -20 | Pin, Rocher, Filon d'argent, Grappe de cristaux, Filon d'or, Filon de fer | Loup, Loup spectral, Ours, Troll des cols, Golem de molasse |
| Les Grèves | 1 | 0 | Roseaux, Argile affleurante, Bois flotté, Remous poissonneux, Herbe à plaies, Banc de sel gemme | Vipère des paluds, Gros rat, Drac des eaux |

Repères : le manteau de fourrure et les bottes fourrées donnent 34 de chaleur, soit assez pour annuler le Haut-Transi (-20) avant la nuit.

### Cultures

Parcelle de 2x2, une graine par semis, arrosage quotidien.

| Culture | Jours | Récolte | Saisons |
|---|---|---|---|
| Blé | 5 | 8 Blé, 2 Semence de blé | printemps, été, automne |
| Orge | 4 | 7 Orge, 2 Semence d'orge | printemps, été, automne |
| Navets | 3 | 5 Navet, 2 Graine de navet | printemps, été, automne |
| Choux | 4 | 4 Chou, 2 Graine de chou | printemps, automne, hiver |
| Oignons | 3 | 5 Oignon, 2 Bulbille d'oignon | printemps, été |
| Courges | 6 | 4 Courge, 2 Graine de courge | été, automne |
| Lin | 4 | 8 Lin, 2 Graine de lin | printemps, été |

## 4. Récolte et paliers

Un coup retire 10 x puissance (main nue : 5). La puissance de l'outil verrouille les minerais.

| Outil | Puissance | Palier | Usure |
|---|---|---|---|
| Hache de pierre | 1 | 0 | 90 |
| Hache de cuivre | 2 | 1 | 160 |
| Hache de fer | 3 | 2 | 260 |
| Hache d'acier | 4 | 3 | 420 |
| Pioche de pierre | 1 | 0 | 90 |
| Pioche de cuivre | 2 | 1 | 160 |
| Pioche de fer | 3 | 2 | 260 |
| Pioche d'acier | 4 | 3 | 420 |
| Faucille de silex | 1 | 0 | 90 |
| Faucille de fer | 3 | 2 | 260 |
| Marteau de pierre | 1 | 0 | 90 |
| Marteau de fer | 3 | 2 | 260 |
| Houe de bois | 1 | 0 | 90 |
| Houe de fer | 3 | 2 | 260 |
| Canne à pêche | 1 | 0 | 90 |
| Couteau de silex | 1 | 0 | 90 |
| Couteau de fer | 3 | 2 | 260 |

| Nœud | Outil | Puissance min. | PV | Repousse (jours) | Butin |
|---|---|---|---|---|---|
| Chêne | hache | 1 | 45 | 5 | Bûche, Branche |
| Pin | hache | 1 | 40 | 5 | Bûche, Résine, Branche |
| Bouleau | hache | 1 | 30 | 4 | Bûche, Branche, Fibres végétales |
| Chêne ancien | hache | 3 | 160 | 9 | Cœur de chêne, Bûche |
| Arbre mort | hache | 1 | 25 | 5 | Bûche, Branche |
| Vieille souche | hache | 1 | 25 | 6 | Bûche, Champignon des bois |
| Pommier sauvage | main | 0 | 10 | 3 | Pomme, Branche |
| Buisson | main | 0 | 10 | 2 | Branche, Fibres végétales |
| Touffe d'orties | main | 0 | 10 | 2 | Fibres végétales |
| Buisson à baies | main | 0 | 10 | 2 | Baies, Graine de navet, Bulbille d'oignon |
| Cailloux | main | 0 | 10 | 2 | Pierre, Silex |
| Bois flotté | main | 0 | 10 | 2 | Branche, Bûche |
| Rocher | pioche | 1 | 40 | 5 | Pierre, Silex |
| Filon de cuivre | pioche | 1 | 50 | 5 | Minerai de cuivre, Pierre |
| Filon de houille | pioche | 1 | 45 | 5 | Houille, Pierre |
| Filon de fer | pioche | 2 | 80 | 6 | Minerai de fer, Pierre |
| Filon d'argent | pioche | 3 | 130 | 8 | Minerai d'argent, Pierre |
| Filon d'or | pioche | 4 | 190 | 10 | Minerai d'or, Pierre |
| Grappe de cristaux | pioche | 3 | 120 | 8 | Cristal de roche |
| Banc de sel gemme | pioche | 1 | 40 | 5 | Sel gemme |
| Argile affleurante | main | 0 | 20 | 3 | Argile |
| Roseaux | main | 0 | 10 | 2 | Roseau |
| Lin sauvage | main | 0 | 10 | 3 | Lin, Graine de lin |
| Épis sauvages | main | 0 | 10 | 3 | Blé, Orge, Semence de blé, Semence d'orge |
| Potager à l'abandon | main | 0 | 10 | 6 | Chou, Oignon, Graine de chou, Graine de courge, Graine de navet, Bulbille d'oignon |
| Herbe à plaies | main | 0 | 10 | 2 | Herbe à plaies |
| Fleurs de lune | main | 0 | 10 | 3 | Fleur de lune |
| Champignons | main | 0 | 10 | 2 | Champignon des bois |
| Remous poissonneux | canne | 1 | 30 | 1 | Poisson |
| Tas d'os | main | 0 | 10 | 4 | Os |
| Toiles d'araignée | main | 0 | 10 | 4 | Soie d'araignée |
| Coffre oublié | main | 0 | 10 | 12 | Potion de soin, Torche, Clous, Corde, Lingot de cuivre, Lingot de fer, Gemme taillée, Anneau de cuivre |

Chaîne de progression : pierre, cuivre (niveau conseillé 2), fer (5), acier (10), argent et or (13).

## 5. Artisanat

Recettes sur 10 stations. La pratique associée fixe le niveau requis et la qualité obtenue (0,6 à 1,6).

La liste est rangée par niveau requis, celui du personnage puis celui du métier, puis par ordre alphabétique. Un menu sous la recherche permet l'ordre alphabétique seul ; ce choix est gardé d'une partie à l'autre. Le niveau requis est écrit sur chaque recette à partir du niveau 2, en rouge s'il n'est pas atteint. Tant que le niveau du personnage manque (voir « Débuts en peu de choix », section 6), c'est lui qui s'affiche. La coche « Seulement les recettes débloquées » masque celles dont on n'a pas le niveau, du personnage ou du métier.

**Rythme des métiers.** Un niveau de métier demande à peu près autant de travail du niveau 10 au niveau 30.

- **Coût.** 20 points au niveau 1, 140 au niveau 5, puis 60 de plus par niveau : 440 au niveau 10, 1 040 au niveau 20, 1 580 au niveau 29. Mêlée, tir et magie gardent leur propre courbe.
- **Gestes** (récolte, pêche, culture, chantier, coup de main). À partir du niveau 10, leur gain suit le coût du niveau : environ 63 chênes, 57 poissons ou 20 filons d'or par niveau.
- **Recettes.** Chacune garde sa valeur pendant 5 niveaux après le sien, le temps d'atteindre le métal suivant. La dernière d'un métier (élixirs, festin) la garde jusqu'au niveau 30. Au-delà du niveau 19, le gain de base baisse de 6 % par niveau de recette : environ 8 armes par niveau, du runique au solaire.
- **Chasse et commerce.** Leur gain suit déjà le niveau du gibier et la valeur échangée ; seul le coût a baissé.

| Station | Bâtiment | Recettes | Exemples |
|---|---|---|---|
| main | aucun | 15 | Hache de pierre, Pioche de pierre, Faucille de silex, Marteau de pierre |
| feu | Feu de camp, Foyer de pierre | 6 | Viande rôtie, Poisson grillé, Tisane des talus, Galette d'orge |
| etabli | Établi | 16 | Planche, Canne à pêche, Arc court, Arc long |
| fourneau | Fourneau | 7 | Brique, Lingot de cuivre, Lingot de fer, Lingot de fer |
| forge | Forge | 41 | Clous, Clous, Hache de cuivre, Pioche de cuivre |
| tannerie | Tannerie | 10 | Cuir, Cuir, Cuir bouilli, Coiffe de cuir |
| metier | Métier à tisser | 10 | Toile de lin, Corde, Capuche de toile, Tunique de toile |
| cuisine | Cuisine | 9 | Pain de campagne, Pain de campagne, Soupe de racines, Ragoût du chasseur |
| alambic | Alambic | 11 | Potion de soin, Potion d'esprit, Potion de vigueur, Antidote |
| moulin | Moulin | 4 | Farine, Farine, Semence de blé, Semence d'orge |

Recettes à apprendre :

| Recette | Source |
|---|---|
| Arc en cœur de chêne | quête « Personne leur a dit » |
| Arbalète | Carnet du tireur assis |
| Lingot d'acier | Traité de l'acier patient, quête « Les comptes de la Mine Sourde » |
| Plastron d'acier | quête « La couleur entre cerise et paille » |
| Masse bénie | L'argent contre les ombres |
| Sceptre d'argent | Petit bréviaire luisant |
| Étoffe fine | Le point et la trame, quête « Quarante-deux fils » |
| Potion de soin forte | quête « Les lits pleins » |
| Élixir du taureau | Des sucs et des sangs |

## 6. Construction et domaine

Un bâtiment peut se poser en plan sans aucun matériau : les ressources sont apportées au fur et à mesure (E, ou bouton « Apporter »), et il s'élève quand tout est là. Un maçon peut s'en charger, voir plus bas. Retirer un plan rend tout. Avec tous les matériaux en main, il se bâtit d'un coup. Les ateliers, hors feux, offrent 12 cases de rangement où l'artisanat vient puiser. Les objets fabriqués, eux, demandent toutes leurs ressources d'emblée.

La palissade, le portail et les deux portes se tournent d'un quart de tour : R (Y à la manette) ou le bouton Pivoter pendant la pose, puis l'outil Pivoter du menu Construction sur une pièce posée ou son chantier. C'est gratuit, sans effet sur les PV. Un portail tourné occupe 1x2 : il pivote autour de la case qui laisse la place à l'autre, et refuse s'il n'y en a pas.

**Débuts en peu de choix.** Niveau du personnage exigé : hache et pioche de pierre, viande rôtie, feu de camp et paillasse au niveau 1 ; établi, coffre et planche au niveau 2 ; tout le reste au niveau 3 au moins, en plus du niveau de métier d'une recette ou du rang d'une construction. Les exigences plus hautes ne changent pas. La planche accompagne l'établi, sans quoi le coffre, qui en demande six, ne pourrait pas se bâtir avant le niveau 3. Réglage : `START`, dans `src/data/index.ts`. L'expérience d'un chantier n'en dépend pas (`xpLevel`).

**Ordre du menu.** Par niveau requis, puis rang, puis nom ; ou par ordre alphabétique, au choix. La coche « Seulement les plans débloqués » ne garde que ce dont on a le niveau et le rang, que les matériaux soient là ou non. Ordre et coche sont gardés d'une partie à l'autre ; la coche vaut aussi pour l'Artisanat.

| Construction | Catégorie | Taille | Coût | PV | Prestige | Condition |
|---|---|---|---|---|---|---|
| Feu de camp | survie | 1x1 | 4 Branche, 5 Pierre | 60 | 1 | niveau 1 |
| Foyer de pierre | survie | 1x1 | 20 Pierre, 6 Argile | 200 | 3 | niveau 3 |
| Paillasse | survie | 1x2 | 10 Fibres végétales, 4 Branche | 40 | 1 | niveau 1 |
| Collecteur de pluie | survie | 1x1 | 6 Planche, 6 Roseau | 90 | 2 | niveau 3 |
| Puits | survie | 2x2 | 40 Pierre, 8 Planche, 4 Corde | 500 | 8 | niveau 4 |
| Plancher | survie | 1x1 | 2 Planche | 80 | 0 | niveau 3 |
| Pont | survie | 1x1 | 4 Planche, 1 Corde | 200 | 0 | niveau 3, sur l'eau seulement |
| Dallage | survie | 1x1 | 3 Pierre | 160 | 0 | niveau 3 |
| Mur de bois | survie | 1x1 | 2 Bûche | 160 | 0 | niveau 3 |
| Mur de pierre | survie | 1x1 | 5 Pierre, 1 Argile | 420 | 1 | niveau 3 |
| Porte de bois | survie | 1x1 | 4 Planche, 1 Corde | 130 | 0 | niveau 3 |
| Porte ferrée | survie | 1x1 | 6 Planche, 8 Clous, 1 Lingot de fer | 380 | 1 | niveau 5 |
| Coffre | survie | 1x1 | 6 Planche | 120 | 1 | niveau 2 |
| Grand coffre | survie | 2x1 | 16 Planche, 10 Clous | 260 | 3 | niveau 4 |
| Lit | survie | 1x2 | 8 Planche, 2 Toile de lin, 8 Fibres végétales | 120 | 3 | niveau 3 |
| Établi | atelier | 2x1 | 8 Bûche, 4 Pierre | 150 | 2 | niveau 2 |
| Fourneau | atelier | 2x2 | 20 Pierre, 10 Argile | 300 | 4 | niveau 3 |
| Forge | atelier | 2x2 | 24 Pierre, 8 Brique, 4 Lingot de cuivre, 6 Bûche | 350 | 7 | niveau 3 |
| Tannerie | atelier | 2x2 | 12 Bûche, 6 Pierre, 2 Corde | 200 | 4 | niveau 3 |
| Métier à tisser | atelier | 2x1 | 12 Planche, 3 Corde | 180 | 4 | niveau 3 |
| Cuisine | atelier | 2x1 | 8 Planche, 12 Pierre, 4 Brique | 220 | 5 | niveau 3 |
| Alambic | atelier | 1x1 | 4 Lingot de cuivre, 4 Brique, 4 Planche | 160 | 6 | niveau 3 |
| Moulin | atelier | 3x3 | 24 Planche, 30 Pierre, 16 Clous, 4 Corde | 600 | 14 | niveau 4 |
| Chaumière | village | 4x3 | 24 Bûche, 16 Planche, 20 Roseau, 12 Pierre | 700 | 10 | niveau 3, rang 1 |
| Maison longue | village | 6x4 | 40 Bûche, 40 Planche, 40 Pierre, 30 Clous, 30 Roseau | 1300 | 22 | niveau 3, rang 2 |
| Logis | village | 6x4 | 40 Bûche, 40 Planche, 40 Pierre, 30 Clous, 30 Roseau | 1000 | 12 | niveau 3, un par monde |
| Arène | village | 5x5 | 60 Pierre, 24 Brique, 30 Bûche, 30 Planche, 30 Clous | 1500 | 15 | niveau 3, rang 1 |
| Chapelle | village | 3x5 | 70 Pierre, 16 Bûche, 24 Planche, 20 Clous, 3 Toile de lin | 1200 | 18 | niveau 3, rang 2 |
| Entrepôt | village | 5x3 | 40 Bûche, 30 Planche, 40 Pierre, 4 Corde | 900 | 10 | niveau 3, rang 1 |
| Arsenal | village | 5x3 | 60 Pierre, 30 Bûche, 40 Planche, 40 Clous, 6 Lingot de fer | 1400 | 16 | niveau 3, rang 2 |
| Manoir | village | 7x5 | 160 Pierre, 20 Cœur de chêne, 60 Brique, 60 Clous, 4 Étoffe fine, 8 Lingot d'acier | 3500 | 70 | niveau 3, rang 4 |
| Parcelle | production | 2x2 | 4 Branche, 2 Pierre | 60 | 1 | niveau 3 |
| Cabane de bûcheron | production | 3x2 | 20 Bûche, 8 Planche | 400 | 6 | niveau 3, rang 1 |
| Carrière | production | 3x3 | 16 Bûche, 16 Pierre, 4 Corde | 500 | 7 | niveau 3, rang 1 |
| Puits de mine | production | 3x3 | 24 Planche, 30 Pierre, 20 Clous, 6 Corde | 700 | 14 | niveau 3, rang 3 |
| Loge de chasse | production | 3x2 | 18 Bûche, 4 Peau brute, 2 Corde | 400 | 7 | niveau 3, rang 1 |
| Hutte de pêcheur | production | 3x2 | 14 Bûche, 16 Roseau, 3 Corde | 350 | 6 | niveau 3, rang 1 |
| Grange | production | 4x3 | 30 Bûche, 20 Planche, 12 Clous | 800 | 10 | niveau 3, rang 2 |
| Poulailler | production | 2x2 | 12 Planche, 12 Fibres végétales, 4 Plume | 200 | 4 | niveau 3 |
| Loge du maçon | production | 3x2 | 16 Bûche, 8 Planche, 20 Pierre | 450 | 7 | niveau 3, rang 1 |
| Étal de marché | production | 3x2 | 20 Planche, 4 Toile de lin, 12 Clous | 350 | 12 | niveau 3, rang 2 |
| Palissade | defense | 1x1 | 2 Bûche, 1 Branche | 260 | 0 | niveau 3 |
| Portail | defense | 2x1 | 10 Planche, 3 Corde | 340 | 2 | niveau 3 |
| Pieux affûtés | defense | 1x1 | 6 Branche | 80 | 0 | niveau 3 |
| Poste de garde | defense | 2x2 | 10 Bûche, 4 Planche | 300 | 4 | niveau 3 |
| Tour de guet | defense | 2x2 | 24 Bûche, 12 Planche, 4 Corde | 600 | 9 | niveau 4 |
| Tour à baliste | defense | 2x2 | 50 Pierre, 6 Cœur de chêne, 4 Lingot d'acier, 6 Corde | 1400 | 18 | niveau 3, rang 3 |
| Torche plantée | decor | 1x1 | 2 Branche, 2 Fibres végétales, 1 Résine | 40 | 1 | niveau 3 |
| Brasero | decor | 1x1 | 2 Lingot de fer, 4 Houille | 160 | 3 | niveau 3 |
| Table | decor | 2x1 | 6 Planche | 80 | 2 | niveau 3 |
| Chaise | decor | 1x1 | 3 Planche | 40 | 1 | niveau 3 |
| Bannière | decor | 1x1 | 3 Toile de lin, 2 Branche | 60 | 6 | niveau 3 |

Personnaliser une bannière : interagir avec elle, ou la choisir dans Domaine. 12 couleurs de tissu et 12 logos, gratuits et modifiables à volonté ; le logo prend de lui-même une teinte lisible sur le tissu. Chaque bannière a son aspect, un bouton l'applique à toutes. Le fanion de la carte prend la couleur de la première bannière.

### Métiers de villageois

| Métier | Bâtiment | Produit par jour | Consomme |
|---|---|---|---|
| Cultivateur | Parcelle, par groupe de six au plus | Selon la culture | Une graine par semis |
| Menuisier | Établi | 12 Planche, ou 20 Flèche, ou 25 Flèche | 6 Bûche, ou 6 Branche, 2 Silex et 4 Plume, ou 1 Lingot de fer, 2 Planche et 4 Plume |
| Fondeur | Fourneau | 8 Brique, ou 3 Lingot de cuivre, ou 2 Lingot de fer | 12 Argile, ou 9 Minerai de cuivre et 3 Charbon de bois, ou 6 Minerai de fer et 2 Houille |
| Apothicaire | Alambic | 2 potions : soin, mana, antidote ou onguent | Le double de la recette |
| Forgeron | Forge | 12 Clous | 1 Lingot de fer ou de cuivre |
| Tanneur | Tannerie | 2 Cuir | 4 Peau brute |
| Tisserand | Métier à tisser | 3 Toile de lin, ou 6 Corde | 7 Lin |
| Cuisinier | Cuisine | 4 Pain de campagne, ou 5 Viande rôtie, ou 5 Poisson grillé, ou 3 Soupe de racines | 6 Farine, ou 5 Viande crue, ou 5 Poisson, ou 6 Navet, 3 Oignon et 3 Chou |
| Meunier | Moulin | 8 Farine, ou 4 Farine | 8 Blé, ou 8 Orge |
| Bûcheron | Cabane de bûcheron | 12 Bûche, 4 Branche | - |
| Carrier | Carrière | 12 Pierre, 4 Argile | - |
| Maçon | Loge du maçon | Porte 20 matériaux par heure de jour aux chantiers, demande ce qui manque | Ce que demandent les plans posés |
| Prêtre | Chapelle | Rend 1 % de leur vie par seconde aux alliés à 10 cases ou moins | - |
| Mineur | Puits de mine | 5 Minerai de fer, 4 Houille | 1 Viande rôtie |
| Chasseur | Loge de chasse | 4 Viande crue, 2 Peau brute, 3 Plume | - |
| Pêcheur | Hutte de pêcheur | 5 Poisson | - |
| Paysan | Grange | 8 Blé, 4 Orge, 4 Lin | - |
| Volailler | Poulailler | 5 Œuf, 3 Plume | 1 Orge |
| Colporteur | Étal de marché | 4 Sel gemme, 3 Corde, 6 Clous | 4 Planche |

Quand un poste a plusieurs productions, le joueur choisit ; la première est celle par défaut. Les productions au choix ne rendent jamais plus que la recette du joueur avec les mêmes matières. Celles par défaut des métiers déjà en place n'ont pas changé.

**Sur place, touche E.** Un bâtiment de production sert au joueur, pas seulement à ses villageois. Règles : `src/sim/ouvrage.ts`.

- **Étal de marché.** On y achète et vend avec le villageois qui tient l'étal, par le bâtiment ou en lui parlant. Il vend l'ordinaire (sel, corde, clous, toile, houille, torches, outres, bandages, graines) et achète ressources, composants, nourriture, graines, munitions et outils ; ni équipement ni potions, qui restent aux villes. Prix des autres marchands, sans remise ni gain de réputation. Étalage renouvelé tous les deux jours. Sans colporteur, ou s'il n'a pas reçu sa solde, l'étal est fermé.
- **Coup de main.** Cabane de bûcheron, carrière, puits de mine, loge de chasse, hutte de pêcheur, poulailler : le joueur fait lui-même une journée de production en deux séances, avec ou sans villageois au poste. Une heure de jeu par séance, deux séances par jour et par bâtiment, à la suite ou non ; chacune donne la moitié des objets et de la pratique pour la moitié des matières, l'impair allant à la première. L'heure passe d'un coup quand on joue seul ; à plusieurs, elle dure 35 secondes réelles, avec un compteur à l'écran, et bouger ou prendre un coup l'interrompt. Mêmes matières que le villageois, prises dans le sac et les coffres proches ; +2 % par niveau de la pratique ; tout va dans le sac. Interrompu, il reprend ses matières.
- **Loge du maçon.** Mêmes conditions : il porte jusqu'à 40 matériaux de ses coffres vers ses chantiers.
- La grange ouvre sa réserve, la parcelle se cultive, la Maison des doléances se lit. Le poste du villageois reste à un bouton, ou à la touche G.

**Embauche.** Le premier villageois coûte 200 deniers, chaque suivant 150 de plus que le précédent : 550 pour les deux premiers, 8 750 pour dix, 46 200 pour vingt-quatre. Le but est un gros village actif. La remise marchande ne s'applique pas.

**Solde.** Chaque matin à 6 h, chaque villageois, avec ou sans tâche, coûte 5 deniers par niveau de référence. Seul, c'est le niveau du personnage ; à plusieurs, le milieu entre la moyenne et le plus haut niveau de tous les joueurs présents, où qu'ils soient. Elle sort d'abord de la caisse de l'autel, puis de la bourse du joueur, où qu'il soit ; à plusieurs, du plus riche du moment, villageois par villageois. Un reste de caisse trop petit pour une solde est complété par cette bourse. À la valeur moyenne du butin revendu, un domaine plein coûte environ six à onze adversaires ordinaires par jour jusqu'au niveau 20, trois au niveau 30, deux au niveau 50. Si caisse et bourses ne suffisent pas, ceux qui tiennent un poste sont payés d'abord. Les autres cessent le travail jusqu'au matin suivant : ils restent, mangent, gardent leur poste et leur humeur, et ne réclament pas d'arriérés. La fenêtre de l'autel dit combien de jours couvre la caisse, puis combien de plus les bourses.

**Couchage.** Chaque villageois a son lit, dans une chaumière (2), une maison longue (4) ou un manoir (6), à défaut dans un lit ou une paillasse ; une de ces couches simples reste au joueur. Il reçoit une place dans la maison la moins remplie à moins de 40 cases de son poste, la garde ensuite, et y rentre la nuit : les habitants se placent le long de la façade. Maison démolie : il est relogé aussitôt s'il reste une place, sinon il perd 15 d'humeur chaque matin. Le panneau Domaine dit où dort chacun, et avec qui.

**Affecter.** Depuis le panneau Domaine, ou sur place : près d'un poste, la touche G (ou le bouton au-dessus de la barre) ouvre sa fiche, avec le villageois, la production, les matières et ce qui bloque. Les fenêtres des ateliers et de la grange y mènent aussi.

**Commandes à distance.** Dans la fenêtre Artisanat, de n'importe où (forêt, donjon, Logis), une recette peut être confiée au villageois qui tient l'atelier voulu. Le joueur choisit « Toi » ou le villageois ; loin de l'atelier, c'est le villageois d'office. Règles, dans `src/sim/orders.ts` :

- **Qui.** Le titulaire de l'atelier de la recette. Les recettes faites à la main vont à qui exerce le même métier dans un atelier : menuiserie à l'établi, couture à la tannerie ou au métier à tisser. S'ils sont plusieurs, celui qui a les matériaux, puis le moins chargé.
- **Savoir-faire.** Celui du joueur : recette connue, niveau de pratique et facture. La qualité suit cette pratique et l'atelier, sans les bonus de qualité du joueur. À chaque pièce rangée, le joueur reçoit toute l'expérience et la pratique d'une fabrication faite de ses mains s'il est à dix cases ou moins de l'atelier ou du villageois, la moitié sinon. Les objectifs « Fabriquer » demandent toujours les siennes.
- **Matériaux.** Pris dans tous les coffres à 50 cases au plus de son atelier (bord à bord), le plus proche d'abord, jamais dans le sac du joueur. Ils sont réservés dès la commande, et rendus si elle est annulée.
- **Temps.** Il marche jusqu'au coffre le plus loin dont il a besoin et en revient, puis fabrique à la vitesse du joueur, plus lentement si son humeur est basse. Il travaille de 6 h à 18 h, y compris quand le joueur dort, attend ou explore un donjon.
- **Rangement.** Une matière va d'abord à l'entrepôt ; sinon, dans le coffre le plus proche de son atelier, puis le suivant s'il est plein ; les cases des ateliers en dernier. Tout est plein : la pièce finie attend.
- **Production habituelle.** La commande passe avant. À l'aube, production et matières consommées baissent de la part des douze heures passée sur les commandes.
- **File.** Six commandes par poste. Solde impayée ou poste vide : elles attendent.

**Entrepôt.** 200 piles de 250, quelle que soit la taille de pile ordinaire de l'objet. Il prend ressources, composants, nourriture, graines, potions, livres et munitions ; ni arme, ni armure, ni bijou, ni sac, ni outil, ni objet de quête. Tout ce que les villageois produisent (récoltes, production du jour, demandes du maçon, matières commandées) va à l'entrepôt le plus proche de leur poste, bord à bord, même si un coffre est plus près ; plein, au suivant, puis aux coffres. Une commande garde sa limite de 50 cases, et un équipement commandé va à l'arsenal, ou au coffre s'il n'y en a pas. Aucun entrepôt : rien ne change. Artisanat, chantiers et repas y puisent comme dans un coffre. Règles : `accepts` et `store` dans `src/sim/inventory.ts`, `depots` dans `src/sim/posts.ts`.

**Arsenal.** 1000 pièces d'équipement : armes, boucliers, armures, bijoux, sacs et outils, rien d'autre ; dès le rang de Franc-tenancier. L'entrepôt et l'arsenal se partagent donc tout, sauf les objets de quête. La fenêtre filtre par famille (avec le compte de chaque), puis par type (épée, torse, hache...), trie et cherche. « Déposer les équipements », en haut des deux onglets, y verse tout l'équipement et les outils du sac ; ce qui est porté et les objets de quête restent sur le joueur. L'onglet Rangement montre à gauche ce que le joueur porte, outils compris (en haut sur un téléphone). On s'équipe sans passer par le Sac : clic droit sur une pièce du sac ou de l'arsenal, glisser sur un emplacement, ou choisir « Équiper » ou « Main 2 », qui changent l'effet du clic (utile au doigt ; ce choix revient à « Ranger » à chaque ouverture). La pièce remplacée prend la place de la nouvelle, à l'arsenal ou dans le sac. Un clic sur une pièce portée la range à l'arsenal. Mêmes conditions de niveau, d'attributs et de taille de sac qu'au Sac. Un équipement commandé y va d'abord. Démoli ou détruit, ses pièces tombent sur toute son emprise. Un villageois affecté y est Armurier : il ne produit rien par jour, mais ouvre la fusion (voir Fusionner) tant que sa solde est payée. Règles : `isArsenal` et `accepts` dans `src/sim/inventory.ts`, `armorer` et `bench` dans `src/sim/recycle.ts`.

**Cultivateur.** Un villageois tient jusqu'à six parcelles, à dix tuiles au plus de la première. Tant qu'il fait jour, il récolte ce qui est mûr, sème ce qui est vide et arrose. Les graines viennent des coffres, la récolte et ses graines y retournent. Coffres pleins : la récolte attend sur pied. Le joueur choisit la culture, ou laisse « Légumes de saison » : le légume le plus nourrissant dont il reste des graines et qui mûrira avant la mauvaise saison ; sans graines de légumes, il sème le blé, l'orge ou le lin. La culture choisie est prioritaire. Quand elle est impossible (hors saison, plus de graines), le cultivateur sème en attendant une autre culture de saison dont il reste des graines, à condition qu'elle mûrisse à temps, dans le même ordre que « Légumes de saison ». Chaque parcelle revient à la culture choisie dès qu'elle se libère et que le semis est possible. Une culture en place va toujours à son terme. Le rendement suit l'humeur, sans le bonus de pratique ni l'expérience du joueur. Les parcelles du Logis ne sont pas concernées : les villageois appartiennent au monde.

**Maçon.** De 7 h à 18 h, il prend dans tous les coffres du dehors ce que demandent les plans posés, jusqu'à 20 matériaux par heure (moins si son humeur est basse), et achève ceux qui ont tout reçu, même quand le joueur dort ou explore une grotte. Il sert d'abord les chantiers que les coffres peuvent finir, puis les plus anciens. Si le joueur ou une créature occupe la place, il attend l'heure suivante. L'intérieur du Logis reste au joueur. Règles : `src/sim/mason.ts`.

**Prêtre.** Jour et nuit, même en plein combat, il rend 1 % de leur vie maximale par seconde au joueur, aux villageois (donc aux gardes) et aux créatures alliées à 10 cases ou moins des murs de sa chapelle. Cela s'ajoute à leur guérison naturelle. Humeur basse : 70 % puis 40 % de cet effet ; solde impayée : aucun. Deux chapelles ne s'additionnent pas, la meilleure compte. Il ne relève pas un garde hors de combat avant le matin, et ne soigne pas un joueur à bout de faim ou de soif. Il n'a pas besoin de coffre. Règles : `src/sim/priest.ts`.

**Cloches.** Une chapelle a une case de cloche (touche E devant elle). Trois alliages d'or se fondent à la forge, et chacun donne une cloche. Recettes connues d'office ; la difficulté vient du niveau de forge et des lingots.

| Cloche | Alliage (pièce) | Forge : alliage, cloche | Soins du prêtre | Portée | Récoltes et productions sans matières | Humeur, chaque matin | Prestige |
|---|---|---|---|---|---|---|---|
| Aucune | - | - | 1 % par seconde | 10 | - | - | - |
| Or-argent | 1 or, 2 argent, 2 houille | 13, 14 | 1,5 % | 12 | +5 % | +2 | +10 |
| Or-runique | 1 or, 2 runique, 3 houille | 19, 20 | 2 % | 14 | +10 % | +4 | +20 |
| Or-solaire | 1 or, 1 solaire, 4 houille | 28, 29 | 3 % | 18 | +20 % | +6 | +40 |

Une cloche demande quatre alliages, du cœur de chêne et deux cordes. Les ateliers qui transforment des matières ne gagnent rien, pour ne jamais rendre plus que la recette du joueur. Les bonus du village valent sans prêtre ; les soins demandent un prêtre payé. Deux cloches ne s'additionnent pas : la meilleure compte pour le village, et chaque chapelle soigne avec la sienne. Le prestige d'une cloche ouvre rangs et portes, et attire les raids comme celui d'un bâtiment. Chapelle démolie ou détruite : la cloche tombe au sol. Règles : `src/sim/bells.ts`.

**Entraide.** Quand les coffres n'ont pas ce que ses chantiers attendent, le maçon le demande aux autres villageois, chaque heure de jour, en remontant la chaîne : la planche au menuisier, puis la bûche au bûcheron s'il n'y a plus de bois. Règles, dans `src/sim/entraide.ts` :

- **Ateliers.** Il passe une commande ordinaire, aux mêmes conditions que celles du joueur (recette connue, niveau de pratique, coffres à 50 cases, expérience). Il ne demande que ce qui manque, chantier par chantier, dans l'ordre où il les sert ; un artisan n'entame pas ce qu'un chantier attend tel quel.
- **Dehors.** Bûcheron, carrier, mineur, paysan et les autres postes sans atelier travaillent pour lui heure par heure : autant d'objets par jour que d'ordinaire (seize pour un bûcheron, humeur bonne), mais tous de la sorte demandée. Ces heures sont retirées de leur production de l'aube : rien n'est créé en plus.
- **Ce qui bloque.** La fiche du maçon montre ses demandes, à qui, et ce que personne ne peut fournir, avec le poste à pourvoir.
- **Réglage.** « Demander aux villageois » par défaut, ou « Se contenter des coffres » si le joueur veut garder ses réserves.

**Gardes.** Le poste de garde accueille un villageois, la tour de guet et la tour à baliste deux chacune. Chaque place a son inventaire : main 1, main 2, casque, plastron, jambières, bottes. Le joueur y confie des pièces de son sac, à six tuiles au plus du bâtiment ; elles y restent quand le garde change.
- Rien ne s'use. Une pièce au-dessus du niveau du joueur est refusée ; ses attributs ne comptent pas. Si un personnage de plus bas niveau reprend le monde, la pièce reste en place, sans effet.
- Un garde se bat avec les formules du joueur, à son niveau, sans compétence : armes à une ou deux mains, tir, magie, armure, résistances, parade au bouclier, bonus et capacités passives. Les capacités actives ou déclenchées ne servent pas.
- Il veille jour et nuit, attaque ce qui menace à 11 tuiles du bâtiment (16 pour un assaut), épargne le gibier et se soigne au calme. Les deux tours tirent toujours seules, garnies ou non.
- Vaincu, il ne meurt pas : il rentre chez lui et se relève à 6 h, son équipement reste au poste. Sans solde, il ne monte pas la garde. Démolir le bâtiment rend tout.
- Mesure, joueur absent, sans murs, six assauts simulés par cas : avec deux gardes en équipement ordinaire, une tour de guet laisse 30 % des assaillants au niveau 15 et 60 % au niveau 30 (34 % et 65 % sans garde) ; en équipement rare, 0 % et 12 %.

**Équilibre visé.** Un villageois mange 30 points de satiété par jour. Un cultivateur de légumes en nourrit trois, lui compris, mais pas quatre, sur deux années de jeu (`npx tsx tests/domaine.ts`, cinq pains par bouche au départ). Environ un tiers des bras va donc aux champs. L'hiver, seul le chou pousse.

**Repas.** Les villageois mangent le plus simple d'abord. Blé et orge, presque sans valeur crus, passent après le pain et la soupe, pour laisser du grain au moulin ; seuls les plats fins (ragoût, tourte, festin) sont gardés après eux.

### Rangs

| Rang | Titre | Prestige | Niveau | Villageois | Quête | Villageois max. |
|---|---|---|---|---|---|---|
| 0 | Sans-terre | 0 | 1 | 0 | - | 0 |
| 1 | Tenancier | 10 | 5 | 0 | Faire ses preuves | 3 |
| 2 | Franc-tenancier | 45 | 20 | 2 | Une place au marché | 6 |
| 3 | Maître du domaine | 100 | 35 | 4 | Les comptes de la Mine Sourde | 10 |
| 4 | Châtelain | 170 | 35 | 7 | Le serment et la charte | 14 |
| 5 | Sègnou | 280 | 50 | 10 | Donner congé | 24 |

Le niveau ne compte qu'au moment de prendre le rang : un rang déjà obtenu se garde.

### Tenir les abords d'un lieu

Un autel se dresse hors du bourg dès que l'étape s'ouvre. La vague part quand le joueur arrive à 7 cases, et surgit à 10 à 14 cases de l'autel. Règles : `src/sim/autel.ts` et `src/sim/quests.ts`.
- La moitié des assaillants vise l'autel, l'autre le joueur s'il est à moins de 16 cases. Au contact, tous s'en prennent au joueur. La zone protégée des bourgs ne les arrête pas.
- Sa solidité suit la vague : 90 secondes sous les coups de tous, à tout niveau.
- Autel tombé : une annonce est perdue, sans paie. Une quête de l'histoire ou d'un habitant se garde : à plus de 16 cases l'autel est relevé, et la vague se refait.
- S'éloigner à plus de 48 cases remet tout à zéro, sans échec.

### Raids

| Dès le jour | Nom | Assaillants |
|---|---|---|
| 6 | Les loups descendent | 4 Loup |
| 12 | La taxe de Gaspard | 4 Détrousseur, 2 Archer brigand |
| 20 | Ceux qui dorment mal | 5 Mort debout, 2 Archer sans repos, 2 Goule |
| 30 | Le grand pillage | 5 Détrousseur, 4 Archer brigand, 3 Brute à gages |
| 42 | La levée de Malebalme | 4 Garde creux, 4 Spectre, 3 Loup spectral |

**L'autel du domaine** (`autel`, onglet Village, 20 pierres et 6 bûches, solidité 2000, un seul par domaine).
- Il ouvre Village et Production, en plus des rangs et niveaux demandés. Survie, Ateliers, Défense et Décor restent libres. Dans une partie commencée avant lui, rien de bâti ni en chantier n'est touché : il ne manque que pour du neuf, et un message le dit une fois.
- Tant qu'il est allumé, il est le but des raids. Sans lui, ils visent le coeur du domaine, comme avant.
- À zéro, il s'éteint au lieu de disparaître : le raid est perdu, les assaillants repartent sans butin pour le joueur, et rien de neuf ne se bâtit en Village et Production jusqu'à sa réparation. L'existant continue de produire.
- Caisse commune : près de lui, chaque joueur y dépose ou y reprend des deniers, ce qui sert aussi à s'en passer d'un joueur à l'autre. La mort ne lui prend rien, les raids non plus, même quand il s'éteint. Le démolir verse son contenu à qui le démolit. Des bourses sur le piédestal montrent ce qu'elle contient : une seule à vide, puis davantage dès 1, 1 000 et 5 000 deniers.
- Un grand raid le frappe moins fort (`raidSiege`) : assailli par tous et sans défense, il tient environ 80 secondes. Un petit raid lui laisse plus.

**Éclairer pour défendre.** À 22 h, les assaillants ne surgissent que dans le noir, jamais dans un halo : torches plantées, braseros, feux, bâtiments éclairés, lumière du joueur. Le halo dessiné et la règle partagent les mêmes rayons (`src/core/light.ts`), soit 1,35 fois la valeur `light`.
- Ils cherchent d'abord une ombre à 16 à 22 tuiles du coeur du domaine. Si tout y est éclairé, le raid a lieu quand même : ils partent de la première ombre au-delà des lumières, jusqu'à 64 tuiles, hors des lieux habités, et marchent jusqu'au domaine.
- La lumière règle le lieu d'apparition, pas la marche : une fois là, ils traversent les zones éclairées.

## 7. Personnage

Niveau maximum : 60. Coût d'un niveau : `120 + 15 n (n - 1)`, multiplié par `1 + 0,06 (n - 5)` à partir du niveau 6 (x1,3 au niveau 10, x2,5 au niveau 30, x4,24 au niveau 59). Total jusqu'au niveau 60 : 3492840 XP. Par niveau : 3 points d'attribut, 3 points de compétence. Règles : `src/core/xp.ts`.

| Niveau | XP pour le suivant | XP cumulée | Adversaires ordinaires de ton niveau | Chênes abattus |
|---|---|---|---|---|
| 1 | 120 | 0 | 25 | 24 |
| 2 | 150 | 120 | 27 | 30 |
| 5 | 420 | 780 | 36 | 47 |
| 10 | 1911 | 5265 | 58 | 101 |
| 20 | 11058 | 57270 | 107 | 240 |
| 30 | 32925 | 253530 | 168 | 433 |
| 40 | 72912 | 745545 | 241 | 688 |
| 50 | 136419 | 1738815 | 327 | 1003 |
| 59 | 218148 | 3274692 | 415 | 1330 |

Une seule source suffit à chaque ligne : adversaires ou chênes, pas les deux.

- Gains calés sur une courbe de référence R plus basse que le coût : `R(1) = 60`, `R(n+1) = R(n) + 10 n`. Le rythme de la partie se règle par `COST_RAISE` seul (0,06) : aucun gain ne bouge.
- Créatures : un adversaire ordinaire rapporte R divisé par 12 + 0,35 x niveau. Sous-boss et maîtres valent plusieurs adversaires.
- Récolte, fabrication, construction, culture, découverte : le gain vaut R divisé par 12 + 1,6 x (niveau - 1) gestes simples. Une activité plus avancée vaut plusieurs gestes.
- Quêtes de l'histoire et uniques : une part de 40 % du coût d'un niveau (`shareXp`), lue au niveau **de la quête** et non du joueur (`src/data/annexes.ts`). Prendre de l'avance ne gonfle donc plus l'histoire.
- Annonces, doléances et assauts repoussés : une part de la moitié du coût du niveau **du joueur** (`boardXp`), sans changement de poids.
- Contrôle arithmétique : `npm run equilibrage:xp`. Part du coût des niveaux couverte par chaque source. Hypothèses : 60 % des occupants d'un lieu combattus pour atteindre son maître, deux rencontres par déplacement demandé.

| Niveaux | Coût | Histoire | Combats et récoltes qu'elle impose | Quêtes uniques | Combats et récoltes qu'elles imposent | Reste à gagner ailleurs |
|---|---|---|---|---|---|---|
| 1 à 5 | 780 | 42 % (5 quêtes) | 67 % | 33 % (5 quêtes) | 39 % | 0 % |
| 5 à 10 | 4485 | 41 % (6 quêtes) | 49 % | 18 % (4 quêtes) | 10 % | 0 % |
| 10 à 15 | 15330 | 35 % (4 quêtes) | 45 % | 38 % (6 quêtes) | 22 % | 0 % |
| 15 à 20 | 36675 | 23 % (4 quêtes) | 15 % | 51 % (11 quêtes) | 28 % | 0 % |
| 20 à 30 | 196260 | 21 % (4 quêtes) | 6 % | 20 % (5 quêtes) | 8 % | 46 % |
| 30 à 40 | 492015 | 23 % (4 quêtes) | 3 % | 17 % (3 quêtes) | 5 % | 53 % |
| 40 à 50 | 993270 | 23 % (4 quêtes) | 2 % | 18 % (3 quêtes) | 2 % | 55 % |
| 50 à 60 | 1754025 | 24 % (5 quêtes) | 2 % | 19 % (3 quêtes) | 3 % | 51 % |

Règle à tenir : l'histoire et ce qu'elle impose suffisent jusqu'aux niveaux 10 à 15, puis restent sous 40 % de la progression à partir du niveau 20.
- Une partie d'avant cette courbe garde son niveau et sa part du niveau en cours.

### Départ

Aucune classe à la création. Tous les personnages commencent avec 6 dans chaque attribut, une dague simple, des sabots et un baluchon.

**Apparence**, choisie à la création et sans effet sur le jeu : traits (homme, femme), corpulence (maigre, moyen, gros), couleur de peau, de cheveux et d'habit, coiffure (courts, longs, chauve), moustache, barbe, robe longue. Tout se combine librement. On la refait ensuite chez Maître Fulbert, unique barbier du pays, sur la place de Tisseranges : mêmes choix, sans frais, le nom ne change pas. Sans passer par lui, un personnage garde son aspect.

### Étapes

| Moment | Choix | Effet |
|---|---|---|
| Rencontre avec Mahaut (« L'autre fumée ») : elle demande quelle arme on préfère, et la donne | Arme de prédilection, parmi 15 | Arme de base, indestructible, qui porte sa propre compétence, et premier rang de sa nature. Toutes les armes restent utilisables ; ce qu'une nature apporte n'agit qu'avec cette arme en main |
| Niveau 3 | Première spécialisation, parmi 8 | Barre de maîtrise et arbre complet |
| Niveau 10 | Seconde spécialisation, parmi les 7 autres | Second arbre, et la paire donne la classe avec son bonus |

Les trois choix sont définitifs. Le bouton « Réinitialiser », dans l'en-tête des Compétences, rend gratuitement les points d'une colonne au choix (Armes, première ou seconde spécialisation) ou de toutes à la fois, points de maîtrise compris ; les autres colonnes, les spécialisations et attributs ne bougent pas. Dans Personnage, le bouton « Réinitialiser » des attributs rend tous leurs points contre 120 deniers, sans toucher aux compétences. Sœur Clémence rend attributs et compétences ensemble, au même prix.

### Fonctionnement des arbres

- 3 points par niveau, à répartir entre la page Armes, la maîtrise et les compétences. Une page par spécialisation, une seule pour les armes.
- **Maîtrise** (24 rangs) : chaque rang renforce les attributs ; les rangs 1, 4, 8, 12, 17 et 22 ouvrent les paliers.
- **Active** : se place dans n'importe quelle case de la barre, au milieu des objets.
- **Amélioration** : reliée à une active, elle en change la puissance, la portée, le nombre, la durée ou les effets.
- **Passive** : toujours en action.
- **Aura** : s'allume et s'éteint, réserve une part du mana.
- **Déclenchée** : part seule, à un coup porté ou reçu, avec un délai minimal.

**Bonus partagés.** Certains bonus valent aussi pour les joueurs alliés et les compagnons invoqués à moins de 8 cases du lanceur (`allies` dans les données) :

- Cris et capacités : Cri de guerre, Cri de ralliement, Tenez !, Couronnement.
- Auras : Sous la bannière, Aura de grâce, Bosquet. Elles suivent leur porteur et quittent en une seconde environ qui s'éloigne.
- Tous les autres restent personnels. Bénédiction garde sa règle : l'allié visé, sinon soi.

Un même bonus reçu de plusieurs joueurs ne se cumule pas : le plus fort compte. En duel, seul le camp du lanceur en profite. Un compagnon en tire les dégâts, l'armure, les résistances et la régénération. Des particules dorées au sol entourent chaque bénéficiaire tant que le bonus dure, plus discrètes pour une aura. Les gardes du domaine n'en profitent pas.

Le principe (barre de maîtrise, améliorations rattachées, deux voies qui donnent une classe) s'inspire de Titan Quest. Noms, textes, valeurs et compétences sont propres à Sègnou.

### Armes

17 familles, dix paliers chacune (rudimentaire, cuivre, fer, acier, argent, runique, des anciens, lunaire, solaire, des rois), en trois modèles : courant (fabriqué), léger et lourd (butin seulement). La première est donnée par Mahaut à la fin de la deuxième quête ; les autres se montent ensuite dans la page Armes, un point par rang. Une arme sans rang reste utilisable, avec son coup spécial et la compétence qu'elle porte.

**Page Armes**, ouverte dès la première arme :

| Amélioration | Rangs | Effet par rang |
|---|---|---|
| Corps à corps à une main | 10 | +2 % de dégâts avec ces armes, dans la main qui les tient |
| Corps à corps à deux mains | 10 | +4 % |
| Armes à distance (arc, arbalète, pistolet-arbalète) | 10 | +4 % pour l'arc et l'arbalète, à deux mains ; +2 % pour le pistolet-arbalète |
| Armes de magie (bâton, grimoire, baguette) | 10 | +2 % |
| Nature d'arme, une pour chacune des 17 familles | 20 | Un gain de performance propre à l'arme (dégâts, vitesse, critique, blocage...), puis ses deux compétences |
| Double arme | 5 | +10 points de dégâts pour la main 2, de 50 à 100 % |

Chaque rang de nature améliore d'abord l'usage de l'arme : deux passives montent tour à tour, dix rangs chacune. Les compétences viennent ensuite : une déclenchée au rang 12, une active au rang 16, toutes deux au maximum au rang 20. Un rang de nature demande un niveau égal jusqu'à 10, puis trois niveaux par rang : rang 12 au niveau 16, 16 au niveau 28, 20 au niveau 40. Un rang de type ne dépasse pas le niveau. Les deux mains gagnent plus par rang, car elles se privent d'une seconde arme ou d'un bouclier.

Trois natures ajoutent un bonus propre à chaque rang, arme en main (`PER_RANK`, `src/data/weapons.ts`) :

- **Arc** : +3 % de chances, à chaque tir, de lancer la Flèche perçante (60 % au rang 20), en plus de celle garantie tous les 5 tirs. Jamais deux sur le même tir. La chance vaut aussi, une fois par attaque, pour toute autre attaque de flèches : compétences de l'arc et de la voie de la chasse (Pluie de flèches comprise), Flèche sœur, capacité de l'arme ou d'un objet, flèches élémentaires. Pas pour la flèche de soin, les pièges, ni les sorts de magie lancés arc en main.
- **Arbalète** : +3 % de dégâts contre les ennemis des donjons (60 % au rang 20) : tirs, compétences, sorts, carreaux élémentaires, et les brûlures, poisons et saignements qu'ils laissent. Pas pour les invocations ni les épines. Les huit donjons comptent, pas les grottes, l'arène ni l'extérieur.
- **Grimoire** : +1 % de dégâts de toutes les compétences (20 % au rang 20), grimoire en main 1 seulement. Il multiplie le total, après les autres bonus. Il vaut aussi pour les compétences que sert l'arme de la main 2. Pas pour les coups de base ni les munitions élémentaires.

**Compétences portées par les armes** (`src/data/armskills.ts`), sans point à placer, pour qui tient l'arme :

- Toute arme et tout bouclier porte la compétence de sa famille. Le modèle la change : léger, un coup de 72 % de la force, avec 60 % de la recharge et 65 % du coût ; lourd, 150 % de la force, 160 % de la recharge, 140 % du coût, et une chance d'étourdir.
- Rare, épique ou légendaire, elle en porte une seconde. Elle est tirée au sort dans la lignée de l'arme, attirée par les bonus de l'objet (poids 1, plus 5 par bonus qui lui correspond) : feu et Braise vive, vol de vie et Soif de sang, critique et Pas de l'ombre. Celle d'un objet légendaire est fixe.
- Leur rang suit la puissance : palier de l'arme, +1 si elle est rare, +2 si elle est épique ou légendaire.
- Changer d'arme remplace sa compétence dans la même case de la barre. Deux armes en main apportent chacune la leur.
- Une arme épique trouvée avant cette règle garde ses deux capacités, en plus de la compétence de famille.

Dégâts par palier, en part du palier 2 des anciennes tables : 0,42 (rudimentaire), 0,66 (cuivre), 0,94 (fer), 1,35 (acier), 1,8 (argent), 2,6 (runique), 3,5 (anciens), 4,9 (lunaire), 6,6 (solaire), 8,6 (des rois). Les fourchettes « Fer » du tableau sont la base avant ce facteur ; le fer en garde 94 %.

| Arme | Façon de frapper | Fer : fourchette | Attaques/s | Portée | Mains | Coup spécial |
|---|---|---|---|---|---|---|
| Dague | Très rapide, courte portée, critiques fréquents. | 9 à 14 | 2 | 1,35 m | 1 | Double piqûre, tous les 4 coups |
| Épée courte | Rapide et régulière, à une main. | 11 à 17 | 1,43 | 1,6 m | 1 | Taille ample, tous les 3 coups |
| Hachette de combat | Dégâts très variables, saignement, à une main. | 8 à 22 | 1,25 | 1,5 m | 1 | Morsure profonde, tous les 4 coups |
| Masse | Lente, étourdit et entame l'armure, à une main. | 17 à 24 | 1,09 | 1,5 m | 1 | Coup sourd, tous les 4 coups |
| Lance | Longue portée, frappe étroite, à une main. | 10 à 16 | 1,39 | 2,3 m | 1 | Percée, tous les 3 coups |
| Bouclier | En main 2 : bloque, et riposte après une parade. | - | - | - | secondaire | Contre du bouclier, après une parade |
| Épée à deux mains | Lente, large balayage, gros dégâts. | 20 à 31 | 0,91 | 2 m | 2 | Grand cercle, tous les 3 coups |
| Marteau à deux mains | Très lent, brise l'armure, étourdit. | 26 à 36 | 0,74 | 1,9 m | 2 | Onde du marteau, tous les 3 coups |
| Hache à deux mains | Lente, fourchette énorme : un coup sur deux est terrible. | 12 à 42 | 0,83 | 1,9 m | 2 | Coup de bûcheron, tous les 4 coups |
| Faux | Touche tout devant elle à chaque coup, vole de la vie. | 14 à 25 | 0,95 | 2,3 m | 2 | Moisson, tous les 4 coups |
| Griffes doubles | Deux coups par attaque, très rapide, portée minuscule. | 5 à 8 x2 | 2 | 1,25 m | 2 | Frénésie, tous les 5 coups |
| Arc | À distance, cadence régulière, sans munitions. Tire aussi des flèches élémentaires. | 13 à 20 | 1,25 | 10 m | 2 | Flèche perçante, tous les 5 coups |
| Arbalète | Lente à charger, perce l'armure, sans munitions. Tire aussi des carreaux élémentaires. | 20 à 29 | 0,71 | 11 m | 2 | Carreau brisant, tous les 3 coups |
| Pistolet-arbalète | À une main, rapide, portée moyenne, sans munitions. Tire aussi des carreaux élémentaires. | 8 à 12 | 1,67 | 8 m | 1 | Rafale de carreaux, tous les 6 coups |
| Bâton de sorcier | Trait magique à distance (clic gauche), coup au corps à corps (clic droit), gros sorts. | 12 à 19 | 1,28 | 8 m | 2 | Décharge, tous les 4 coups |
| Grimoire | Lent, chaque trait explose sur une petite zone. | 11 à 17 | 1,05 | 6,5 m | 1 | Chapitre final, tous les 4 coups |
| Baguette | Très rapide, traits légers, à une main. | 6 à 11 | 2,08 | 7,5 m | 1 | Rafale, tous les 5 coups |

| Arme | Reçue en premier choix | Compétence portée : courant, léger, lourd | Gains à chaque rang | Rang 12 | Rang 16 |
|---|---|---|---|---|---|
| Dague | Dague rouillée | Entaille, Piqûre, Éventration | Doigts agiles, Pas feutré | Revers | Jet de lames |
| Épée courte | Épée courte ébréchée | Taille, Botte secrète, Coup de glaive | Poignet souple, Garde haute | Contretemps | Moulinet |
| Hachette de combat | Hachette de silex | Fente, Coup sec, Équarrissage | Main calleuse, Mauvaise foi | Coup en travers | Lancer de hachette |
| Masse | Gourdin | Assommoir, Revers de plomb, Chute de l'étoile | Bras lourd, Fend-l'armure | Onde de choc | Fracas |
| Lance | Épieu | Estoc, Pique vive, Embrochement | Allonge, Œil du piquier | Seconde pointe | Grand balayage |
| Bouclier | non proposée en premier | Heurt, Coup de rondelle, Coup de pavois | Garde sûre, Dos au mur | Rebond | Mur mobile |
| Épée à deux mains | Grande épée émoussée | Grand fendant, Demi-volte, Fendant de flamberge | Poigne double, Pas de côté | Retour de lame | Tour de force |
| Marteau à deux mains | Maillet de carrier | Écrasement, Coup de bec, Coup de siège | Dos de carrier, Brise-plaque | Secousse | Enclume du ciel |
| Hache à deux mains | Cognée | Fendoir, Taillade, Coup de doloire | Sang de bûcheron, Rancune | Ébranchage | Abattage |
| Faux | Faux de paysan | Fauchaison, Coup de regain, Coupe rase | Dos de faucheur, Grand andain | Glanage | Heure des moissons |
| Griffes doubles | Griffes d'os | Lacérer, Coup de serres, Coup de crocs | Instinct, Peau de bête | Double griffure | Bond du lynx |
| Arc | Arc court, Flèche x40 | Tir franc, Tir à la volée, Tir de guerre | Corde tendue, Pas de tireur | Flèche sœur | Éventail de flèches |
| Arbalète | Arbalète de chasse, Carreau d'arbalète x30 | Carreau lourd, Carreau vif, Carreau de siège | Manivelle graissée, Point faible | Second cran | Carreau de poix |
| Pistolet-arbalète | Pistolet-arbalète bricolé, Carreau d'arbalète x60 | Double détente, Détente rapide, Grosse détente | Ressort huilé, Pas chassé | Carreau perdu | Salve tournante |
| Bâton de sorcier | Bâton noueux, Potion d'esprit | Trait de lueur, Lueur vive, Grande lueur | Bois savant, Souffle long | Reflux | Coup de tonnerre |
| Grimoire | Carnet taché, Potion d'esprit | Page arrachée, Page volante, Page ferrée | Lecture du soir, Notes de bas de page | Relecture | Chapitre interdit |
| Baguette | Baguette de noisetier, Potion d'esprit | Étincelle, Pichenette, Grande étincelle | Poignet vif, Économie de gestes | Écho | Arabesque |

### Facture

À la fabrication d'un équipement, la pratique débloque cinq factures. Niveau requis : celui de la recette, plus l'écart.

| Facture | Écart de pratique | Dégâts et armure | Matériaux | Statistiques |
|---|---|---|---|---|
| Ordinaire | 0 | - | x1 | - |
| Bonne | +3 | +8 % | x1,5 | attribut de l'arme |
| Belle | +6 | +17 % | x2 | attribut de l'arme |
| Grande | +10 | +28 % | x2,5 | attribut et Vitalité |
| De maître | +15 | +42 % | x3 | attribut, Vitalité et critique |

### Spécialisations

**Guerre** (Homme d'armes) : Mêlée offensive : balayages, saignement, coups redoublés.

| Maîtrise | Compétences |
|---|---|
| 1 | Frappe lourde (active), Poigne de laboureur (passive), Cri de guerre (active) |
| 4 | Lame dentelée (amélioration de Frappe lourde), Jambes de route (passive), Cri qui porte (amélioration de Cri de guerre), Charge (active) |
| 8 | Large entaille (amélioration de Frappe lourde), Tourbillon (active), Charge brutale (amélioration de Charge) |
| 12 | Coup double (déclenchée), Œil du cyclone (amélioration de Tourbillon), Soif de sang (passive), Geste du bourreau (passive) |
| 17 | Rage (active), Moisson rouge (amélioration de Tourbillon), Fureur froide (aura) |
| 22 | Rage sans fin (amélioration de Rage), Séisme (active), Répliques (amélioration de Séisme) |

**Rempart** (Défenseur) : Tenir et rendre : bouclier, étourdissement, épines.

| Maîtrise | Compétences |
|---|---|
| 1 | Coup de bouclier (active), Peau dure (passive), Bras ferme (passive) |
| 4 | Choc sourd (amélioration de Coup de bouclier), Tenir (active), Sang-froid (passive), Ruée (active) |
| 8 | Bord de fer (amélioration de Coup de bouclier), Muraille (amélioration de Tenir), Représailles (passive) |
| 12 | Riposte (déclenchée), Corps de ferme (passive), Coup de talon (active), Bélier (amélioration de Ruée) |
| 17 | Sous la bannière (aura), Sol fendu (amélioration de Coup de talon), Second souffle (active) |
| 22 | Forteresse (active), Meurtrières (amélioration de Forteresse), Jamais couché (amélioration de Second souffle) |

**Chasse** (Chasseur) : À distance : volées, pièges et loup compagnon.

| Maîtrise | Compétences |
|---|---|
| 1 | Tir ajusté (active), Œil vif (passive), Appel du loup (active) |
| 4 | Pointe barbelée (amélioration de Tir ajusté), Pas léger (passive), Crocs (amélioration de Appel du loup), Piège à mâchoires (active) |
| 8 | Tir perçant (amélioration de Tir ajusté), Volée (active), Meute (amélioration de Appel du loup), Pièges enfouis (amélioration de Piège à mâchoires) |
| 12 | Volée dense (amélioration de Volée), Chasseur patient (passive), Curée (déclenchée) |
| 17 | Marque du gibier (aura), Pluie de flèches (active), Camouflage (passive) |
| 22 | Pluie noire (amélioration de Pluie de flèches), Flèche du destin (active), Chef de meute (amélioration de Appel du loup) |

**Ombre** (Rôdeur) : Vite et mal : poison, critiques, esquive.

| Maîtrise | Compétences |
|---|---|
| 1 | Coup bas (active), Lame enduite (passive), Pas de l'ombre (active) |
| 4 | Plaie ouverte (amélioration de Coup bas), Venin tenace (passive), Pas double (amélioration de Pas de l'ombre), Souplesse (passive) |
| 8 | Point vital (amélioration de Coup bas), Lancer de lames (active), Opportuniste (passive) |
| 12 | Éventail mortel (amélioration de Lancer de lames), Nuage âcre (active), Dérobade (déclenchée) |
| 17 | Brume épaisse (amélioration de Nuage âcre), Voile de nuit (aura), Sangsue (passive) |
| 22 | Danse des lames (active), Double obscur (active), Ombre portée (amélioration de Double obscur) |

**Braise** (Porte-feu) : Dégâts de feu : explosions, brûlure, zones qui durent.

| Maîtrise | Compétences |
|---|---|
| 1 | Trait de feu (active), Sang chaud (passive), Cercle de braises (active) |
| 4 | Trait ardent (amélioration de Trait de feu), Tison (passive), Cercle large (amélioration de Cercle de braises), Cœur de fourneau (passive) |
| 8 | Trait explosif (amélioration de Trait de feu), Gerbe d'étincelles (active), Braises tenaces (amélioration de Cercle de braises) |
| 12 | Flammèche (active), Grande gerbe (amélioration de Gerbe d'étincelles), Retour de flamme (déclenchée), Manteau de flammes (aura) |
| 17 | Souffleur (passive), Pluie de braises (active), Flammes sœurs (amélioration de Flammèche) |
| 22 | Brasier (amélioration de Pluie de braises), Embrasement (active), Cendres fertiles (amélioration de Embrasement) |

**Givre** (Porte-givre) : Contrôle : ralentir, geler, frapper quand rien ne bouge.

| Maîtrise | Compétences |
|---|---|
| 1 | Éclat de givre (active), Calme d'hiver (passive), Anneau de givre (active) |
| 4 | Éclats multiples (amélioration de Éclat de givre), Armure de glace (active), Anneau large (amélioration de Anneau de givre), Source vive (passive) |
| 8 | Morsure (amélioration de Éclat de givre), Peau de verglas (amélioration de Armure de glace), Lame froide (passive) |
| 12 | Pic de glace (active), Souffle blanc (déclenchée), Vieux glacier (passive), Bise (aura) |
| 17 | Pic fendu (amélioration de Pic de glace), Blizzard (active), Patience (passive) |
| 22 | Nuit blanche (amélioration de Blizzard), Tombeau (amélioration de Anneau de givre), Gardien de glace (active) |

**Foi** (Frère lai) : Soins, bénédictions et lumière qui brûle les morts.

| Maîtrise | Compétences |
|---|---|
| 1 | Éclat sacré (active), Ferveur (passive), Imposition des mains (active) |
| 4 | Éclat large (amélioration de Éclat sacré), Vigile (passive), Mains sûres (amélioration de Imposition des mains), Bénédiction (active) |
| 8 | Marteau de lumière (active), Arme bénie (passive), Bénédiction ample (amélioration de Bénédiction) |
| 12 | Marteau éclatant (amélioration de Marteau de lumière), Sol consacré (active), Jugement (déclenchée), Abnégation (passive) |
| 17 | Sol profond (amélioration de Sol consacré), Aura de grâce (aura), Psalmodie (passive) |
| 22 | Colonne de lumière (active), Éblouissement (amélioration de Colonne de lumière), Asile (active) |

**Sylve** (Homme des bois) : Invocations, ronces et poison des bois.

| Maîtrise | Compétences |
|---|---|
| 1 | Ronces (active), Sève (passive), Gardien moussu (active) |
| 4 | Ronces profondes (amélioration de Ronces), Écorce (active), Pierres vives (amélioration de Gardien moussu), Connaissance des simples (passive) |
| 8 | Essaim (active), Écorce épineuse (amélioration de Écorce), Lien vivant (passive) |
| 12 | Nid furieux (amélioration de Essaim), Renouveau (active), Second gardien (amélioration de Gardien moussu), Spores (déclenchée) |
| 17 | Bosquet (aura), Printemps (amélioration de Renouveau), Sang vert (passive) |
| 22 | Colère de la forêt (active), Racines mortes (amélioration de Colère de la forêt), Vieux moussu (amélioration de Gardien moussu) |

### Classes

| | Guerre | Rempart | Chasse | Ombre | Braise | Givre | Foi | Sylve |
|---|---|---|---|---|---|---|---|---|
| **Guerre** | - | Chevalier | Veneur | Spadassin | Boutefeu | Brise-glace | Templier | Berserker |
| **Rempart** | Chevalier | - | Garde-chasse | Sentinelle | Forgefer | Gardien des cols | Paladin | Gardien du chêne |
| **Chasse** | Veneur | Garde-chasse | - | Braconnier | Archer ardent | Trappeur des neiges | Justicier | Coureur des bois |
| **Ombre** | Spadassin | Sentinelle | Braconnier | - | Incendiaire | Lame pâle | Inquisiteur | Empoisonneur |
| **Braise** | Boutefeu | Forgefer | Archer ardent | Incendiaire | - | Élémentaliste | Thaumaturge | Sorcier |
| **Givre** | Brise-glace | Gardien des cols | Trappeur des neiges | Lame pâle | Élémentaliste | - | Ermite | Chaman |
| **Foi** | Templier | Paladin | Justicier | Inquisiteur | Thaumaturge | Ermite | - | Druide |
| **Sylve** | Berserker | Gardien du chêne | Coureur des bois | Empoisonneur | Sorcier | Chaman | Druide | - |

### Pratiques

Coût d'un niveau : `U(1) = 20`, puis `U(n+1) = U(n) + 12 n`, plafond 30. Mêlée, tir et magie : gain de base x `1,05 ^ (niveau de l'adversaire - niveau du joueur)`, en plus comme en moins ; une compétence prend l'adversaire le plus proche du curseur, ou le gain de base s'il n'y en a pas.

| Pratique | Effet par niveau |
|---|---|
| Bûcheronnage | harvestPct +1, staMax +0.5 |
| Minage | harvestPct +1, carry +0.5 |
| Cueillette | harvestPct +1, hungerPct -0.3 |
| Chasse | dodgePct +0.15, rangedPct +0.3 |
| Pêche | thirstPct -0.4, staRegen +0.05 |
| Agriculture | hungerPct -0.4, hpMax +0.5 |
| Construction | carry +1 |
| Forge | craftQualityPct +0.6, resFeu +0.3 |
| Menuiserie | craftQualityPct +0.6 |
| Couture | craftQualityPct +0.6, warmth +0.1 |
| Cuisine | hungerPct -0.5 |
| Alchimie | resPoison +0.5, manaMax +0.5 |
| Mêlée | meleePct +0.8 |
| Tir | rangedPct +0.8 |
| Magie | spellPct +0.8 |
| Commerce | pricePct +0.5, goldPct +0.5 |

## 8. Combat

Le calcul suit la logique de League of Legends.

1. Tirage dans la fourchette de l'arme (minimum à maximum), déplacée par la qualité et la facture. Une compétence part de sa force, voir « Force de compétence ».
2. Bonus en pourcentage, à rendement décroissant (`softPct`, `src/core/balance.ts`) : pleins jusqu'à +40 %, puis +100 % en donne 87, +200 % en donne 133, +400 % en donne 177. Puis multiplicateur de la compétence, critique et bonus d'élément.
3. Résistance de la cible, dans cet ordre : armure entamée (%), pénétration (%), létalité (plate). La pénétration ne descend pas sous 0.
4. Multiplicateur final : 100 / (100 + R) si R est positif ou nul, 2 - 100 / (100 - R) si R est négatif. Cette formule vaut pour les créatures et pour les résistances ; l'armure du joueur et de ses gardes suit la règle ci-dessous.
5. Résistance de famille, en % (voir « Résistances des adversaires »). La pénétration l'entame, jamais une faiblesse.
6. Renfort par dizaine du niveau de référence (voir « Mise à l'échelle des instances ») : 5 % de dégâts en moins par dizaine, de tous types, brûlure et poison compris. Ni la pénétration ni l'armure entamée ne le réduisent.

**Usure des armes** (`wear`, `src/sim/inventory.ts` ; `src/sim/combat.ts`). Une arme ne s'use que si elle touche :

| Action | Usure |
|---|---|
| Coup de mêlée ou coup de bâton qui touche | 1 par coup, quel que soit le nombre de cibles |
| Tir de base ou munition élémentaire qui touche | 0,5 par tir, à l'impact, sur l'arme qui a tiré |
| Parade d'un coup reçu | 1 au bouclier, à l'arme sans bouclier |
| Coup dans le vide, tir perdu, garde levée sans coup reçu | 0 |
| Compétence, capacité d'objet, coup spécial, effet déclenché | 0 |

**Force de compétence** (`skillForce` et `hitRange`, `src/sim/combat.ts` ; `SKILL_K`, `src/core/balance.ts`). Une compétence, magique ou physique, ne part pas des dégâts d'un coup d'arme mais de sa cadence et d'un attribut :

`(DPS + min(DPS ; attribut)) x 0,7 (physique) ou 0,4 (autres types) x bonus en % x multiplicateur de la compétence`

- **DPS** : dégâts moyens d'un coup, dégâts plats compris, x coups par attaque / intervalle de base de l'arme. Les bonus de vitesse d'attaque n'y comptent pas. La fourchette affichée garde l'étalement de celle de l'arme.
- **Attribut** : il double la force au plus. Intelligence pour la magie ; Force pour le physique, ou Dextérité pour les armes de Dextérité (dague, lance, griffes, arc, arbalète, pistolet-arbalète) ; la meilleure des deux avec une arme de magie ; Dextérité pour le poison avec une arme de Dextérité, sinon Intelligence. Lancer de lames est une arme de jet (`jet`, `src/data/skills.ts`) : dégâts physiques, Dextérité et bonus à distance, quelle que soit l'arme en main ; son poison reste un effet à part.
- **Fiche** : elle compte avec la main qui servira la compétence. Une compétence de tir, sans arme de tir en main, montre son pourcentage et sa formule, sans chiffrer les dégâts.
- **Bonus en %** : dégâts de mêlée ou à distance pour le physique, des sorts pour la magie. Les bonus de mêlée ne servent plus aux sorts (ils comptaient pour 60 %). Le poison garde les bonus à distance avec une arme de tir.
- Même règle pour les auras, les pièges, les capacités d'objets et les coups spéciaux. Coups de base, coup de bâton et munitions élémentaires gardent la fourchette de l'arme.
- Avec 0,67 et 0,38, un guerrier au marteau et un mage au bâton gardaient leurs dégâts d'avant au niveau 60. Arrondis à 0,7 et 0,4, ils gagnent environ 5 %.

Réglage de la magie (`MAGIC_POWER`, `src/data/skills.ts`) : les sorts de dégâts de Braise, Givre, Foi et Sylve ont un multiplicateur réduit de 20 %, améliorations et auras comprises. Trait de feu au maximum passe de 295 % à 236 % de la force de compétence. Brûlures, soins, invocations et coups de bâton ne changent pas.

Quand une arme est hors d'usage, seuls perdent en puissance les coups de cette arme, qui retombent sur les poings, et les compétences qui lui sont rattachées : celles de sa famille (page Armes), son coup spécial et sa capacité, indisponibles jusqu'à la réparation. Toutes les autres compétences, magiques ou physiques, gardent la fourchette et les bonus qu'aurait l'arme en état, dans l'une ou l'autre main : dégâts, critique, pénétration, soins, invocations, effets sur la durée. Celles qui demandent un arc ou un bouclier se lancent encore avec un arc ou un bouclier usé en main. Les autres bonus de l'arme (mana, vie, recharge) reviennent avec la réparation.

Un point d'attribut donne 0,8 % de dégâts de mêlée (Force) ou à distance (Dextérité), 0,9 % de sorts (Intelligence) ; la Dextérité donne aussi 0,1 % de critique et 0,12 % de vitesse d'attaque. Critique : 60 % au plus. Les gardes suivent les mêmes formules, avec jusqu'à +60 % de dégâts pour que le domaine tienne comme avant (`guardKeep`).

**Résistances des adversaires** (`RES` et `BOSS_RES`, `src/core/balance.ts`). En % des dégâts retirés, après l'armure. Négatif : faiblesse. Les résistances valent la moitié au niveau 1 et leur plein au niveau 20 ; les faiblesses comptent toujours. Elles s'affichent, avec l'armure, sur la fiche de l'adversaire survolé à la souris ou visé à la manette.

| Famille | Physique | Feu | Givre | Poison | Sacré |
|---|---|---|---|---|---|
| Loups | - | -20 % | 20 % | - | - |
| Ours | - | -10 % | 25 % | - | - |
| Sangliers | 10 % | - | - | - | - |
| Taureaux | 15 % | -15 % | - | - | - |
| Lynx | - | -20 % | 20 % | - | - |
| Vermine | - | -20 % | - | 40 % | - |
| Araignées | - | -25 % | - | 60 % | - |
| Brigands | 5 % | - | - | -10 % | - |
| Déserteurs | - | 15 % | - | -10 % | - |
| Routiers | 15 % | - | - | -15 % | - |
| Tueurs à gages | - | - | -15 % | 40 % | - |
| Belluaires | - | - | -10 % | 25 % | - |
| Pénitents | - | -15 % | - | 20 % | 30 % |
| Morts | - | -15 % | 25 % | 60 % | -35 % |
| Loups spectraux | 25 % | -20 % | 50 % | 60 % | -35 % |
| Dracs | - | 35 % | 10 % | -15 % | - |
| Golems | 15 % | 30 % | -20 % | 80 % | - |
| Trolls | - | -30 % | 30 % | 20 % | - |
| Wyvernes | 10 % | 40 % | -25 % | - | - |
| Garnison du Bastion | - | - | 30 % | 60 % | -25 % |
| Limiers | 15 % | - | - | 60 % | -25 % |
| Occupants de l'Abbaye | - | -20 % | - | 40 % | 40 % |
| Gargouilles | 20 % | 30 % | -15 % | 80 % | - |
| Domestiques du Manoir | - | -20 % | 30 % | 60 % | - |
| Armures vides | 15 % | -15 % | 20 % | 80 % | - |
| Arpenteurs | - | 15 % | 25 % | -20 % | - |
| Garde de la Citadelle | - | 20 % | 25 % | 60 % | -25 % |
| Vieille-Griffe | - | -10 % | 25 % | - | - |
| Le Contremaître | - | 20 % | - | 60 % | -20 % |
| Gaspard Main-Courte | 10 % | - | - | -10 % | - |
| L'Abbé sans visage | - | - | 25 % | 60 % | -20 % |
| Le Grand Drac | - | 40 % | 15 % | -15 % | - |
| Sire Guigard le Creux | - | -15 % | 40 % | 60 % | - |
| Le Borgne | 10 % | -10 % | - | - | - |
| La Fileuse | - | -20 % | 20 % | 60 % | - |
| La Meunière | - | -10 % | 30 % | 60 % | - |
| Le Connétable Sans-Roi | 15 % | - | 30 % | 60 % | -20 % |
| L'Abbesse aux yeux ouverts | - | -15 % | 20 % | 60 % | 40 % |
| Le Marquis de Haute-Brume | - | -15 % | 30 % | 60 % | - |
| Le Cartographe | - | 25 % | 25 % | -15 % | - |
| Le Roi Creux | 15 % | 20 % | 30 % | 60 % | -20 % |

**Modes de jeu et durcissement** (`mode`, `foeHp`, `foeDmg`). Au-delà du niveau 10, chaque niveau ajoute 0,8 % de vie et 0,6 % de coups composés aux adversaires, en plus de leur courbe. Les espèces du grand air gagnent jusqu'à 60 % de vie entre les niveaux 4 et 12.

| Mode | Vie des adversaires | Coups reçus |
|---|---|---|
| Paisible | x0,7 | x0,6 |
| Normal | x1 | x1 |
| Rude | x1,2 au niveau 1, x1,5 au niveau 60 | x1,25 au niveau 1, x1,5 au niveau 60 |

Contrôle : `npm run equilibrage:difficulte [niveaux] [paisible, normal ou rude]`.

**Armure du joueur et de ses gardes** (`ARMOR_SCALE`, `MITIG_MAX`, `src/core/damage.ts`). Chaque point d'armure retire un millième des dégâts physiques : 163 d'armure donnent -16,3 %. Le plafond est de 80 %, atteint à 800 : au-delà, un point de plus n'apporte rien. Pour compenser, les coups directs des ennemis contre le joueur et ses gardes sont adoucis selon le niveau du joueur (`EASE`) : part gardée de 85 % au niveau 1, 65 % au niveau 10, 55 % au niveau 20, 50 % au niveau 40, 80 % au niveau 60 et au-delà ; moitié moins d'adoucissement pour les éléments et le sacré. Chaque résistance garde sa formule, 100 / (100 + R), avec le même plafond de 80 %. Contre les coups directs de feu, de givre, de poison et sacrés, l'armure retire la moitié de ce qu'elle retire au physique, donc 40 % au plus (`ELEM_SHARE`) ; la résistance correspondante s'y multiplie. Exemple : -40 % par l'armure et -45 % de résistance au feu laissent 0,6 x 0,55 = 33 % du coup, soit -67 %. Le sacré n'a pas de résistance. Parade, blocage et esquive viennent en plus. La fiche Personnage affiche la protection totale. Brûlure et poison qui durent ne comptent que la résistance ; saignement et privation ignorent tout. Les créatures n'ont pas de plafond, et leur armure compte toujours pour 40 % contre les éléments.

Le feu, le givre et le poison utilisent la résistance correspondante. Sources de la formule et de l'ordre : https://wiki.leagueoflegends.com/en-us/Armor et https://wiki.leagueoflegends.com/en-us/Armor_penetration. Différences voulues : pas de réduction plate, létalité comptée telle quelle, et une résistance en % propre à chaque famille.

 Coups annoncés au sol pour les boss (voir « Maîtres de l'histoire »). Blocage et esquive sont accessibles à toutes les classes.

| Armure complète | Armure | Dégâts reçus |
|---|---|---|
| Toile | 12 | 98,8 % |
| Cuir | 48 | 95,2 % |
| Mailles | 108 | 89,2 % |
| Acier | 168 | 83,2 % |

| Arme | Style | Palier | Dégâts | Intervalle | DPS moyen | Portée |
|---|---|---|---|---|---|---|
| Épée ébréchée | melee | 0 | 4-7 | 0.7 s | 7.9 | 1.5 |
| Gourdin | melee | 0 | 5-8 | 0.85 s | 7.6 | 1.4 |
| Épieu | melee | 0 | 4-7 | 0.75 s | 7.3 | 2.1 |
| Épée de cuivre | melee | 1 | 7-11 | 0.7 s | 12.9 | 1.5 |
| Masse de cuivre | melee | 1 | 9-14 | 0.9 s | 12.8 | 1.5 |
| Épée de fer | melee | 2 | 11-17 | 0.7 s | 20.0 | 1.6 |
| Hache de guerre | melee | 2 | 13-22 | 0.85 s | 20.6 | 1.6 |
| Lance de fer | melee | 2 | 10-16 | 0.72 s | 18.1 | 2.3 |
| Masse d'armes | melee | 2 | 14-20 | 0.92 s | 18.5 | 1.5 |
| Espadon de fer | melee | 2 | 20-31 | 1.1 s | 23.2 | 2 |
| Épée d'acier | melee | 3 | 18-27 | 0.68 s | 33.1 | 1.6 |
| Lance d'acier | melee | 3 | 17-25 | 0.7 s | 30.0 | 2.4 |
| Espadon d'acier | melee | 3 | 32-48 | 1.08 s | 37.0 | 2.1 |
| Masse bénie | melee | 4 | 26-38 | 0.88 s | 36.4 | 1.6 |
| Arc court | tir | 0 | 4-7 | 0.8 s | 6.9 | 8 |
| Arc long | tir | 1 | 8-13 | 0.85 s | 12.4 | 10 |
| Arc composite | tir | 2 | 13-20 | 0.8 s | 20.6 | 10 |
| Arbalète | tir | 3 | 32-46 | 1.4 s | 27.9 | 11 |
| Arc en cœur de chêne | tir | 4 | 24-36 | 0.8 s | 37.5 | 11 |
| Bâton noueux | magie | 0 | 4-7 | 0.75 s | 7.3 | 7 |
| Bâton de résine | magie | 1 | 8-12 | 0.75 s | 13.3 | 7.5 |
| Bâton de givre | magie | 2 | 12-19 | 0.78 s | 19.9 | 8 |
| Bâton de cristal | magie | 3 | 19-28 | 0.72 s | 32.6 | 8.5 |
| Sceptre d'argent | magie | 4 | 24-36 | 0.75 s | 40.0 | 8.5 |

### Munitions élémentaires

Arcs, arbalètes et pistolets-arbalètes ne consomment rien, ni pour leurs coups ni pour leurs compétences. Flèches et carreaux simples sont une matière : à l'établi, on en fait dix munitions élémentaires à la fois.

| Munition | Matières (avec 10 flèches ou 10 carreaux) | Menuiserie | Dégâts d'arme, flèche | Carreau | Effet |
|---|---|---|---|---|---|
| Enflammée | 1 Torche, 1 Résine | 0 | 110 % feu | 77 % | Explose sur 1,2 m, brûlure 4 s |
| Empoisonnée | 1 Glande à venin | 2 | 90 % poison | 63 % | Poison 6 s |
| Bénie | 1 Potion de soin | 4 | 125 % sacré | 88 % | Traverse les cibles |
| Givrée | 1 Potion d'esprit, 1 Cristal de roche | 6 | 100 % givre | 70 % | Gel 2,5 s, 80 % de chances |

La **flèche de soin** (10 flèches et 2 potions de soin, menuiserie 4) ne blesse personne : elle rend 8 % de sa vie à l'allié touché.

Elles se placent dans la barre rapide et se tirent comme un sort, vers le point visé : une flèche avec un arc, un carreau avec une arbalète ou un pistolet-arbalète, en état, dans l'une ou l'autre main. Un tir en consomme une ; un refus, aucune. Recharge d'une seconde, commune à toutes, que la réduction de recharge n'abrège pas (`SHOT_CD`, `src/core/types.ts`). Portée de l'arme. Les dégâts suivent les bonus de tir, puis ceux de l'élément.

### Créatures

| Créature | Niveau | PV | Dégâts | Armure | XP | Famille |
|---|---|---|---|---|---|---|
| Lapin | 1 | 6 | 0-0 | 0 | 5 | gibier |
| Poule égarée | 1 | 5 | 0-0 | 0 | 3 | gibier |
| Renard | 1 | 14 | 2-3 | 0 | 8 | gibier |
| Cerf | 2 | 30 | 3-5 | 0 | 6 | gibier |
| Sanglier | 2 | 42 | 5-8 | 2 | 8 | sanglier |
| Loup | 2 | 35 | 5-8 | 1 | 9 | loup |
| Ours | 6 | 150 | 14-21 | 5 | 19 | ours |
| Gros rat | 1 | 13 | 2-4 | 0 | 8 | vermine |
| Chauve-souris | 2 | 16 | 3-5 | 0 | 4 | vermine |
| Vipère des paluds | 4 | 30 | 6-9 | 0 | 6 | vermine |
| Araignée des balmes | 3 | 44 | 7-10 | 1 | 9 | araignee |
| Détrousseur | 4 | 66 | 8-12 | 3 | 10 | bandit |
| Archer brigand | 4 | 48 | 8-12 | 1 | 11 | bandit |
| Brute à gages | 7 | 170 | 16-24 | 6 | 24 | bandit |
| Pénitent creux | 9 | 125 | 17-25 | 2 | 26 | culte |
| Mort debout | 5 | 78 | 10-15 | 4 | 12 | mort |
| Archer sans repos | 6 | 64 | 11-16 | 2 | 14 | mort |
| Goule | 7 | 110 | 14-20 | 2 | 18 | mort |
| Spectre | 8 | 95 | 16-22 | 0 | 21 | mort |
| Loup spectral | 10 | 145 | 19-27 | 3 | 28 | loup_spectral |
| Drac des eaux | 9 | 175 | 18-26 | 6 | 29 | drac |
| Golem de molasse | 11 | 330 | 26-36 | 16 | 47 | golem |
| Troll des cols | 12 | 390 | 28-40 | 8 | 55 | troll |
| Wyverne | 15 | 640 | 36-50 | 12 | 135 | wyverne |
| Garde creux | 14 | 330 | 28-38 | 18 | 61 | mort |
| Vieille-Griffe | 3 | 210 | 9-14 | 3 | 54 | boss |
| Le Contremaître | 6 | 520 | 16-23 | 8 | 130 | boss |
| Gaspard Main-Courte | 8 | 780 | 21-30 | 9 | 214 | boss |
| L'Abbé sans visage | 11 | 1250 | 28-38 | 6 | 437 | boss |
| Le Grand Drac | 14 | 2100 | 36-50 | 14 | 736 | boss |
| Sire Guigard le Creux | 17 | 3100 | 44-60 | 22 | 1306 | boss |

### Maîtres de l'histoire

Les 14 maîtres de grotte et de donjon. Attaques : `src/data/bossmoves.ts` ; règles : `src/sim/boss.ts` ; vigueur : `bossMight` dans `src/core/scaling.ts`.

- **Deux phases.** La seconde commence à la moitié de la vie, marquée d'un trait sur la barre : autres attaques, plus rapprochées, annoncées un peu plus vite. Un maître rentré chez lui et guéri reprend la première.
- **2 ou 3 attaques annoncées par phase**, propres à chaque maître, jamais deux fois la même de suite. Quatre formes, qui se remplissent avant de frapper : cercle, anneau (à l'abri au centre), arc, rectangle. Certaines s'enchaînent, visent de nouveau ou laissent le sol brûler. S'écarter, rouler ou bloquer ; un court répit suit, pour frapper. Après certaines charges, le maître reste sonné.
- **Magiciens** (l'Abbé, l'Abbesse, le Cartographe) : ils se téléportent, jamais pendant une annonce, et se dédoublent en seconde phase. Un reflet n'a pas d'ombre, frappe à 60 %, se dissipe au premier coup reçu ou son attaque finie, sans butin ni expérience. Ils n'appellent pas de renforts.
- **Renforts** : moitié de la vie et 70 % des coups d'un adversaire de leur niveau. Deux par deux, des bords opposés de la salle, quatre au plus. Contremaître, Gaspard, Fileuse, Connétable, Marquis, Roi Creux ; Guigard en seconde phase seulement.
- Un maître qui bondit, tombe du plafond ou plonge ne sort pas de sa salle ; au plafond ou sous l'eau, il est hors d'atteinte.

| Maître | Sa marque | Première phase | Seconde phase |
|---|---|---|---|
| Vieille-Griffe | bonds ; sa charge aveugle la sonne | Coup de griffes, Bond | Griffes croisées, Bonds en série, Charge aveugle |
| Le Contremaître | charges de mine en deux temps | Coup de pioche, Éboulement | Charges de mine, Pioche en croix, Plafond qui lâche |
| Gaspard Main-Courte | disparaît dans la fumée et frappe dans le dos ; trois ruées | Estoc, Lames en éventail | Écran de fumée, Trois ruées, Fioles de poudre |
| L'Abbé sans visage | téléportation, procession de trois abbés | Trait de cire, Cierges renversés | Procession, Vœu de silence, Croix de cire |
| Le Grand Drac | plonge et ressort sous les pieds | Mâchoire puis queue, Jet du gouffre | Plongeon, Trois torrents, Tourbillon |
| Sire Guigard le Creux | grande épée, croix qui ferme la salle | Taille, Fente, Jugement | Tour de lame, Croix du Creux, Charge du suzerain |
| Le Connétable Sans-Roi | tirs par rangs dans toute la salle | Coup de hampe, Balayage | Tirez par rangs, Charge de relève, Aller et retour |
| L'Abbesse aux yeux ouverts | téléportation, quatre abbesses ; la paupière se ferme du centre au bord | Regard, Veilleuses brisées | Les yeux ouverts, La paupière, Regard qui tourne |
| Le Marquis de Haute-Brume | change de cavalier ; les lustres tombent en mesure | Botte secrète, Révérence | Changement de cavalier, Les lustres, Valse |
| Le Cartographe | quadrille la salle, projections de lui-même | Méridiens, Point sur la carte | Quadrillage, Projections, Rose des vents |
| Le Roi Creux | la couronne frappe dedans, dehors, puis dedans | Fauchage royal, Coup de sceptre, Poids de la couronne | La couronne, Les quatre marches, Congé |
| Le Borgne | la poix brûle au sol ; le feu de guet épargne qui se colle à lui | Grand revers, Tonneau de poix | Aller et retour, Tonneaux de poix, Feu de guet |
| La Fileuse | tombe du plafond, tend ses fils | Jet de soie, Chute du plafond | Trois fils, Toile rayonnante, Chutes en série |
| La Meunière | les ailes du moulin tournent | Les ailes tournent, Sacs qui tombent | Les grandes ailes, Remous, Farine et pierre |

- **Vie et coups, en plus de l'adaptation au niveau.** Vie : x2 jusqu'au niveau 10, x3 au niveau 30, x4 au niveau 60. Coups : x3, x4,5 au niveau 60. Les cinq grands donjons partaient de plus haut : vie x1,5 (Roi Creux x0,8, il est déjà au bout de l'échelle), coups x2,25. Le durcissement composé des autres adversaires ne s'y ajoute pas. Les saignements et autres effets ne sont pas relevés.
- **Coups ordinaires** plus forts mais 4,5 fois moins fréquents, préparés 0,6 s : le danger vient surtout des zones.
- **Salle** de 17 x 13 cases, 19 x 15 dans les grands lieux (15 x 11 au pire), sans obstacle au milieu.
- Les sous-boss ont leur propre dessin, mais se battent comme avant.

### Équipement

Dix paliers, portés à partir des niveaux 1, 2, 5, 10, 13, 20, 30, 40, 50 et 60 : au-delà du début de partie, une pièce de base tous les dix niveaux. Toute pièce de palier 2 et plus demande aussi un attribut (sauf bijoux et vêtements fourrés, ouverts à tous). Tables : `src/data/gear.ts`, `src/data/weapons.ts`.

| Lignée | Demande | Statistiques de base | Armure, tenue complète, niveau 30 |
|---|---|---|---|
| Étoffe : capuches, robes, braies, chaussons | Intelligence | Intelligence, sorts, mana, régénération de mana | 106 |
| Cuir : coiffes, vestes, jambières, bottes | Dextérité | Dextérité, esquive, endurance, critique, vitesse | 203 |
| Plaque : casques, cuirasses, chausses, bottes ferrées | Force | armure, Vitalité, vie, résistance au feu | 319 |

- Boucliers : rondelle (légère, Dextérité, esquive), écu (équilibré), pavois (lourd, Force, blocage et épines, ralentit).
- Bijoux : cinq pierres, une par attribut (rubis Force, émeraude Dextérité, saphir Intelligence, grenat Vitalité, opale Esprit), à partir du fer.
- Outils : puissance 1 à 10. À partir du fer, niveau et attribut exigés. Un outil trop exigeant est ignoré au profit d'un autre du sac ; sinon un message dit ce qui manque.

### Niveau requis d'une pièce spéciale

Une pièce ordinaire demande le niveau de son palier. Ce qu'elle a de spécial (rareté, bonus, capacités, qualité, facture) forme un score de 0 à 1, qui la place entre son palier et le suivant : une épée des anciens commune se porte au niveau 30, une épique bien lotie au niveau 37, par exemple. Règles : `src/sim/itemlevel.ts`.

- Le butin suit le niveau de sa source, niveau par niveau : à palier égal, une pièce trouvée au niveau 39 a de meilleurs bonus qu'au niveau 30. Son niveau requis ne dépasse jamais celui de la source, ou celui du palier s'il est plus haut.
- La fiche dit le détail : « Niveau 37 requis (30 pour la base, +7 pour ses bonus) ».
- Un légendaire trouvé au-dessus de son palier d'origine est refondu sur la base du niveau, avec des bonus agrandis : il garde son nom et sa capacité, et ne se démode pas.
- Matières rares, selon le niveau de l'adversaire et non son espèce : éclat de rune (18), souffle ancien (27), poussière de lune (36), ambre solaire (46), fragment de couronne (55). Un boss en laisse 4 à 6, un sous-boss 2 à 3, les autres 7 à 14 % du temps.

### Deux mains

- Main 1 : clic gauche. Main 2 : clic droit. Un bouclier se tient en main 2, et le clic droit lève la garde.
- Avec une arme à deux mains, le clic droit devient une case de combat : il lance la compétence qu'on y a glissée. Vide, il lève la garde. Cette case est gardée quand on change d'arme, et sa compétence peut aussi occuper une autre case.
- Une arme à une main va dans l'une ou l'autre : double épée, épée et grimoire, dague et baguette. La main 2 frappe à sa propre cadence, à 50 % des dégâts (jusqu'à 100 % avec Double arme), sans récolter. Les compétences d'une arme agissent quelle que soit la main qui la tient.
- Une arme à deux mains (épée, marteau, hache à deux mains, faux, griffes, arc, arbalète, bâton) occupe les deux : la main 2 n'est plus disponible.

- Pistolet-arbalète : tir rapide à une main (0,6 s, 8 cases), moins de dégâts qu'un arc ou qu'une arbalète. Il se porte seul, avec un bouclier, un grimoire, une lame, ou par paire. Grimoire et baguette sont aussi à une main.
- **Bâton** : à deux mains. Clic gauche, trait magique à distance ; clic droit, coup de bâton : 120 % des dégâts d'arme, physiques, avec les bonus de sorts, portée 1,9 m, ouverture 110°, et la cible recule. Les deux partagent la même cadence. Le clic droit ne lance donc pas la case de combat avec un bâton ; on se garde avec la touche dédiée. Dans une partie commencée avant, ce que tenait la main 2 (joueur ou garde) revient au sac au chargement (`freeHands`, `src/sim/inventory.ts`).
- **Double arme**, dans la page Armes des compétences (l'ancienne Ambidextrie) : passive ouverte à tous dès la première arme, un point par rang. La main 2 passe de 50 % à 60, 70, 80, 90 puis 100 % au rang 5. Elle vaut pour les coups et les compétences lancées de la main 2.

### Sacs

Sous l'armure, un emplacement par sorte d'outil : hache, pioche, faucille, canne à pêche, marteau, houe, couteau. Un outil porté quitte le sac, pèse moitié moins et garde son niveau et ses attributs requis. R passe de l'arme à chaque outil porté, en sautant les emplacements vides et les outils hors d'usage. Un outil resté dans le sac sert encore à la récolte.

Emplacement « Sac », dans le dos. L'inventaire compte 40 cases, le sac en ajoute. Le coffre en a 30, le grand coffre 100, l'entrepôt 200, l'arsenal 1000. Toutes ces grilles, étals compris, ont 10 cases par ligne (5 pour l'étal sur un téléphone, où le prix cacherait l'objet). Les deux espaces ont chacun leur cadre et leur compte de cases, dans le Sac, les coffres et les boutiques.

| Modèle | Exige | Cases, du palier 1 au palier 10 | Allègement du contenu | Bonus |
|---|---|---|---|---|
| Besace | Dextérité | 4 (peau, sans attribut), 5, 6, 8, 10, 12, 14, 16, 18, 20 | 4 % à 22 %, 2 points par palier | Dextérité, endurance, vitesse, un peu de charge |
| Sacoche | Intelligence | 5 à 20 | 5 % à 17 % | Intelligence, mana, un peu de charge |
| Grand sac | Force, 2 points de plus | 8, 9, 12, 15, 18, 21, 24, 27, 30 | 3 % à 11 %, 1 point par palier | Vitalité, beaucoup de charge, -2 % de vitesse |

- Allègement : le contenu des cases du sac porté pèse d'autant moins dans le poids du joueur. À 2 %, il compte pour 98 %. L'inventaire de base n'est pas allégé. Ni la rareté ni la qualité ne changent ce chiffre.
- Rareté : +1 case en magique, +2 en rare, +4 en épique, +5 en légendaire, plus les bonus « vaste » et « immense ». La qualité ne change pas le nombre de cases.
- La besace de peau se coud à la main au niveau 1 (5 peaux, 8 fibres) ; les autres à la tannerie. Tous se trouvent en butin, en récompense et chez les marchands.
- Un sac ne se retire ni ne s'échange si son contenu ne tient plus : le jeu dit combien de cases libérer. Aucun objet n'est détruit. Un sac ne s'use pas.

### Comparatif

Survoler ou choisir un objet d'équipement le met à côté de celui qu'il remplacerait, une ligne par caractéristique. Les totaux réunissent base, bonus et capacités passives. L'écart est vert si le ciblé y gagne, rouge s'il y perd ; un poids plus faible est un gain. Une arme à une main se compare à chaque arme tenue, une arme à deux mains à la somme des deux mains.

### Score de puissance

Chaque pièce d'équipement a un score (`src/sim/score.ts`) : somme pondérée de sa base, de ses bonus et de ses capacités. Un point vaut environ 1 % de dégâts ou de résistance pour un personnage de milieu de partie. Il ne dépend que de l'objet.

Les comparaisons (chevrons, puissance et écarts du comparatif, pièces trop faibles) tiennent compte du plafond d'armure : seule compte la part d'armure qui, ajoutée aux autres pièces portées, reste sous 800. L'écart d'armure affiche cette part utile, et une ligne dit que le plafond est atteint. Les effets passagers n'y entrent pas. Les tris et la fonte gardent le score de l'objet seul.

| Caractéristique | Points |
|---|---|
| Dégâts par seconde de l'arme | 1 |
| Dégâts, mêlée, tir, sorts, vitesse d'attaque, esquive (1 %) | 1 |
| Vol de vie (1 %) | 2 |
| Force, Dextérité, Intelligence, Vitalité, Esprit | 1,6 ; 1,8 ; 1,8 ; 1,4 ; 0,8, d'après ce qu'ils donnent |
| Vie, armure | 0,2 ; 0,15 |
| Case de sac, charge portée, allègement (1 %) | 2 ; 0,1 ; 0,5 |

Une capacité passive compte par ses bonus ; une active ou déclenchée par son effet moyen dans la durée. Un outil vaut 10 points par niveau d'efficacité, plus son rendement.

Dans l'angle d'une case du Sac, d'un coffre ou d'un étal, le score est comparé à celui de l'objet porté : égal jaune à moins de 5 % d'écart, un chevron vert ou rouge au-delà, deux quand l'un vaut une fois et demie l'autre. Emplacement vide : deux chevrons verts. Deux armes en main : la plus faible sert de repère. Arme à deux mains : la somme des deux mains, une arme en main 2 ne comptant qu'à sa part de dégâts. L'icône est estompée tant que le personnage n'a pas le niveau ou les attributs. Le message « Obtenu », en bas à gauche, porte le même signe après le nom de la pièce ramassée ou reçue.

### Rareté

Une seule table pour armes, boucliers, armures, bijoux et outils : `src/core/rarity.ts`.

| Rareté | Statistiques de base | Bonus | Force des bonus | Capacités | Valeur |
|---|---|---|---|---|---|
| Commun | x1 | 0 | - | 0 | x1 |
| Magique | x1,05 | 1 à 2 | x1 | 0 | x2,2 |
| Rare | x1,10 | 3 à 4 | x1,1 | 1 | x4,5 |
| Épique | x1,16 | 4 à 5 | x1,25 | 2, dont une active sur torse ou amulette ; 1 sur arme et bouclier | x7,5 |
| Légendaire | x1,20 | fixes, écrits à la main | - | 1, la sienne | x10 |

- Un bonus est tiré dans la lignée de l'objet : pas de Force sur un bâton, pas de sorts sur une cuirasse. Sa force suit le palier.
- Certaines pièces n'ont pas assez de bonus possibles à bas palier pour atteindre le maximum.
- Outils : le bonus est la récolte ; les capacités sont Abondance, Inlassable et Trempe parfaite.
- Armes et boucliers portent en plus, à toute rareté, la compétence de leur famille (voir Armes).
- Capacités (`src/data/powers.ts`, 40) : passive, déclenchée (coup porté ou reçu) ou active (à placer dans n'importe quelle case de la barre, clic droit à deux mains compris ; celles qui n'ont pas de case restent à droite de la barre, et la touche Y lance la première prête). Rang = palier de l'objet (plus sur une arme rare ou mieux). La même capacité sur deux pièces ne se cumule pas, le meilleur rang compte.
- Artisanat : une bonne qualité peut donner magique ou rare ; la main de maître peut donner épique.

### Pièces trop faibles

Règles dans `src/sim/recycle.ts`, écrans dans `src/ui/recycler.ts`.

- **Protéger** : dans le Sac, une pièce protégée ne se vend, ne se jette, ne se démantèle et ne se fusionne pas.
- **Vendre en lot** : au Commerce, « Vendre les objets plus faibles » liste les pièces du sac moins puissantes que celles portées à la même place. Ne sont pas cochées d'office : légendaires, arme indestructible, pièces demandées par une quête, objets de la barre, meilleure arme de chaque autre famille apprise. Mêmes prix qu'à l'unité.
- **Démanteler** : onglet de l'Artisanat, à l'atelier où la pièce se fabrique. Rend 20 % des matériaux, plus 20 points au niveau 30 du métier, plus 3 à 10 points selon la rareté ; plafond 50 %, un matériau au moins. Une pièce achetée à un marchand ne se démantèle pas, pour fermer la boucle achat, matière, revente.
- **Fondre** : onglet de l'Artisanat, près d'un fourneau, un métal à la fois ; aussi depuis la recette du lingot. Armes, boucliers, plaques, bijoux et outils dont la recette contient un lingot ; ni tissu, ni cuir, ni sac. Rend 40 % des lingots, plus 20 points au niveau 30 de la forge, plus 3 à 10 points selon la rareté ; plafond 70 %. Bois, cuir et gemmes sont perdus. Aucun lingot n'est garanti, et une pièce achetée ne se fond pas : fabriquer ou acheter pour fondre fait perdre du métal en moyenne.
- **Fusionner** : Maître Anselme (Tisseranges : tissu, cuir, sacs) et Maître Ferréol (Fontforge : armes, boucliers, bijoux, plaque) fondent trois pièces du même genre en une. Ni légendaire, ni outil, ni pièce au-dessus du niveau du joueur. À l'arsenal, l'armurier fait de même avec les pièces rangées, tous genres confondus et outils compris (trois outils du même genre), aux mêmes règles et au même prix ; la pièce obtenue reste à l'arsenal.

| Pièce obtenue | Règle |
|---|---|
| Palier | un au-dessus de la moyenne des trois, sans dépasser le niveau du joueur |
| Indestructible | si l'une des trois l'est (l'arme de Mahaut), la pièce obtenue l'est aussi, et ainsi de suite |
| Rareté | un cran au-dessus de la plus faible, rare au plus ; avec trois rares, 1 chance sur 3 d'épique, puis 5 sur 9, 7 sur 9 et 9 sur 9 selon le nombre d'épiques données ; jamais légendaire |
| Qualité | moyenne des trois + 0,05, au plus celle du meilleur butin |
| Compétence d'arme | celle du modèle obtenu (courant, léger ou lourd) : la première pièce choisie donne la forme |
| Bonus | un bonus ou une capacité au choix, à la même force relative ; le reste est tiré trois fois, le meilleur tirage est gardé |
| Prix | 10 % de la valeur obtenue, plus 65 % de la valeur gagnée : revendre ne rapporte rien |

L'aperçu donne la puissance pour chaque rareté possible ; la pièce obtenue tombe toujours dans la fourchette annoncée.

### Butin

60 affixes et 24 légendaires (`unique` dans le code et les sauvegardes ; plusieurs exemplaires du même peuvent se trouver). Un nom se compose ainsi : objet, préfixe, suffixe (« Épée de fer rude de l'Ours »). Le palier tiré suit le niveau de la source.

| Source | Équipement |
|---|---|
| Bêtes craintives (lapin, cerf...) | 1,2 % |
| Autres bêtes | 4 % au moins |
| Humanoïdes et morts hostiles | 4 à 30 % |
| Gardien d'étage | une pièce rare au moins |
| Boss | deux pièces rares au moins, dont une épique à partir du niveau 20 |
| Coffre ancien (monde, grottes) | 1 pièce |
| Paquetage abandonné (monde) | 0 ou 1 pièce |
| Coffre ferré (bâtiments, 2 à 5 par étage) | 1 à 2 pièces magiques au moins |
| Coffre du maître (scellé tant qu'il vit) | 2 à 3 pièces rares au moins |
| Quêtes, annonces, assauts repoussés | une pièce magique ou rare selon le cas |

## 9. Monde hybride

Le relief, les biomes et les ressources sont générés à partir d'une graine. Les lieux, personnages et quêtes sont écrits à la main, puis posés à une distance fixe du départ (0 à 1), qui suit la progression. La direction change avec la graine, dans un terrain qui ressemble au lieu ; les textes de quête s'y accordent. Les mondes commencés avant cette règle gardent la disposition du tableau (angle, 0 : est, 90 : sud).

Le centre appartient au joueur : dans un monde neuf, aucun village ne commence à moins de 58 tuiles du départ. Le Gué-Perdu est à 80 tuiles environ, Tisseranges à 90, Roselières et Fontforge à 100, le Col-Transi à 113. Grottes et donjons gardent leurs distances. Pour que le premier trajet reste à la portée d'un débutant, la zone clémente (niveau inférieur à 5) va jusqu'à 65 tuiles au lieu de 45. Un monde déjà commencé ne bouge pas.

### Personnage et mondes
Le personnage et le monde se sauvegardent à part. Trois personnages et cinq mondes au plus, choisis à l'écran de titre ; un même monde peut servir à plusieurs personnages.

- Suivent le personnage : niveaux, sac, équipement, compétences, réputation, rang, quêtes accomplies, Logis.
- Restent dans le monde : constructions et leurs coffres, villageois, heure, saison, carte découverte. Le prestige se recompte donc dans chaque monde.
- Chaque carte affiche le temps de jeu réel, compté à part pour le personnage et pour le monde. Fenêtres, dialogues et menu comptent. Une partie commencée avant ce compteur part de zéro et dit depuis quel jour ou quel niveau. Revenir à une sauvegarde n'efface pas le temps joué.
- Changer de monde perd les quêtes en cours. Elles se reprennent auprès de qui les donne ; les deux premières se relancent seules.
- Un monde neuf redonne coffres, maîtres et ressources, jamais une récompense de quête.

### Logis
Bâtiment de 6x4, sans couchage de villageois, dont la porte ouvre sur l'intérieur personnel du personnage : une maison en L (une aile de 21 cases sur 7, puis une aile de 7 de large qui descend jusqu'à la porte) autour d'un jardin clos de 13 sur 7 pour les cultures, murs non compris. L'intérieur est vide et tout s'y bâtit, sauf un autre Logis. Il est le même dans tous les mondes du personnage : c'est là que l'on range ce que l'on veut emporter.

- Un par monde et par personnage. Il se paie dans chaque monde, au prix de la maison longue ; il n'est jamais offert.
- Détruit ou démoli, il ne perd rien : l'intérieur reste fermé jusqu'à sa reconstruction.
- Le temps, la saison et la pluie y sont ceux du monde d'où l'on entre. Aucun ennemi, et pas d'entrée pendant un assaut.
- Les ateliers de l'intérieur puisent dans les coffres de l'intérieur, jamais dans ceux du dehors. Rien de ce qu'il contient ne compte pour le prestige.

| Lieu | Type | Distance | Angle | Biome |
|---|---|---|---|---|
| Le Gué-Perdu | comptoir | 0.16 | 20 | Les Froides-Terres |
| Tisseranges | ville | 0.35 | 190 | Les Froides-Terres |
| Roselières | comptoir | 0.58 | 95 | Les Paluds Dormants |
| Fontforge | ville | 0.62 | 285 | Les Aiguilles Rousses |
| Le Col-Transi | comptoir | 0.88 | 325 | Le Haut-Transi |

| Grotte | Niveau | Étages | Distance | Angle | Boss |
|---|---|---|---|---|---|
| La Balme aux Renards | 2 | 1 | 0.24 | 80 | Vieille-Griffe |
| La Mine Sourde | 5 | 2 | 0.42 | 255 | Le Contremaître |
| La Balme aux Coupe-Jarrets | 7 | 2 | 0.5 | 150 | Gaspard Main-Courte |
| La Crypte du Prieuré Muet | 10 | 2 | 0.68 | 40 | L'Abbé sans visage |
| Le Gouffre du Drac | 13 | 3 | 0.74 | 110 | Le Grand Drac |
| Malebalme (Clé de Malebalme requise) | 16 | 3 | 0.94 | 345 | Sire Guigard le Creux |

### Arène
Bâtiment de 5x5 (rang Tenancier) dont la porte ouvre sur une piste ronde de 7 cases de rayon, sous des gradins. Règles : `src/sim/arene.ts`, troupes et matériaux : `src/data/arena.ts`.

- **Deux modes à la porte.** Contre les vagues : ouvert. Contre d'autres joueurs : voir « À plusieurs ».
- **Vagues sans fin.** Trois secondes d'annonce, puis les adversaires entrent par les trois herses. Elles viennent par séries de trois : une troupe **du dehors** (bêtes, brigands, squelettes : 4 adversaires, puis 1,5 de plus par série), une troupe **de donjon**, plus résistante (3, puis 1 de plus), puis un **meneur** et sa suite (3 en tout, puis 0,7 de plus). Sans plafond ; neuf au plus sont debout à la fois, les autres attendent derrière les herses. Paisible : un quart de moins.
- **Niveau.** Relu au début de chaque vague sur les joueurs présents (niveau de référence d'un groupe), moins un pour la première série, puis un de plus toutes les trois vagues. Au niveau 60 : 59, 59, 59, puis 60, 60, 60, puis 61. Venant groupés, ils ont 40 % de la vie et des coups d'un adversaire de ce niveau à la première série ; cette part monte de 15 % composés par série, atteint l'égalité vers la septième et continue.
- **Troupes.** Chaque vague tire l'une des cinq troupes les plus rudes de son lieu que son niveau permet, sans revoir les quatre dernières tant que le choix existe, et en changeant de genre si possible. Un meneur vient du dehors ou d'un donjon. Toutes les espèces d'une troupe se présentent, à tour de rôle.
- **Adversaires propres à l'arène**, introuvables ailleurs : même table que les autres créatures (`src/data/enemies.ts`), même vigueur que les troupes de leur tranche.

| Troupe | Lieu | Niveau des adversaires | Genre | Adversaires | Meneur |
|---|---|---|---|---|---|
| La ménagerie | Dehors | 1 et plus | Bêtes | Gros rat, Loup, Chauve-souris | Ours |
| La meute | Dehors | 1 et plus | Bêtes | Loup, Loup affamé | Chef de meute |
| Les rôdeurs | Dehors | 1 et plus | Hommes | Détrousseur, Coupe-jarret | Brute à gages |
| Les rampants | Donjon | 1 et plus | Bêtes | Araignée des balmes, Vipère des paluds | Troll des cols |
| Les mineurs impayés | Donjon | 1 et plus | Morts et choses | Mort debout, Goule | Golem de molasse |
| La battue | Dehors | 3 et plus | Bêtes | Sanglier, Lynx | Taureau de combat |
| Les coupe-bourses | Dehors | 4 et plus | Hommes | Détrousseur, Archer brigand, Coupe-jarret | Brute à gages |
| Les ours de foire | Dehors | 5 et plus | Bêtes | Ours dressé, Loup affamé | Ours des cavernes |
| Les mal enterrés | Dehors | 6 et plus | Morts et choses | Mort debout, Archer sans repos, Goule | Garde creux |
| Les pénitents | Donjon | 6 et plus | Morts et choses | Pénitent creux, Spectre, Mort debout | Golem de molasse |
| Les déserteurs | Dehors | 8 et plus | Hommes | Piquier déserteur, Incendiaire, Détrousseur | Capitaine de bande |
| Les noyés du gouffre | Donjon | 9 et plus | Bêtes | Drac des eaux, Goule | Troll des cols |
| Le belluaire et ses fauves | Dehors | 10 et plus | Bêtes | Loup affamé, Ours dressé, Lynx, Taureau de combat | Belluaire |
| La meute pâle | Dehors | 11 et plus | Morts et choses | Loup spectral, Spectre | Troll des cols |
| La maison de Guigard | Donjon | 12 et plus | Morts et choses | Garde creux, Spectre | Golem de molasse |
| Les bêtes des cols | Dehors | 14 et plus | Bêtes | Drac des eaux, Araignée des balmes | Wyverne |
| Les Sans-Roi | Donjon | 18 et plus | Hommes | Garde Sans-Roi, Arbalétrier Sans-Roi, Limier de garnison | Sergent du Bastion |
| La meute de guerre | Dehors | 20 et plus | Bêtes | Loup de guerre, Ours de guerre | Ours blanc des cimes |
| Les routiers | Dehors | 22 et plus | Hommes | Routier, Arbalétrier routier, Piquier routier | Capitaine des routiers |
| Les veilleurs | Donjon | 22 et plus | Morts et choses | Moine veilleur, Ombre du cloître, Gargouille | Chantre sans sommeil |
| Les morts en marche | Dehors | 25 et plus | Morts et choses | Mort debout, Archer sans repos, Goule, Garde creux | Garde creux |
| La grande battue | Dehors | 27 et plus | Bêtes | Taureau noir, Lynx des neiges, Loup de guerre | Aurochs |
| Le nid des balmes | Donjon | 28 et plus | Bêtes | Araignée géante, Vipère noire | Mère des balmes |
| La maisonnée | Donjon | 30 et plus | Morts et choses | Valet creux, Armure vide | Majordome |
| Les tueurs à gages | Dehors | 33 et plus | Hommes | Tueur à gages, Arbalétrier routier | Maître d'armes |
| Les arpenteurs | Donjon | 36 et plus | Morts et choses | Apprenti arpenteur, Armure vide | Armure scellée |
| Le grand belluaire | Dehors | 38 et plus | Bêtes | Ours de guerre, Lynx des neiges, Loup de guerre, Taureau noir | Grand belluaire |
| La garde de la Citadelle | Donjon | 42 et plus | Morts et choses | Champion creux, Arbalétrier creux | Héraut de la Citadelle |

- **Meneur** toutes les trois vagues, au niveau de la vague, deux fois plus de vie qu'un adversaire de sa trempe. Aucun maître de donjon ni personnage de l'histoire.
- **Fin de vague.** Vie, mana et endurance reviennent, puis le joueur relance ou sort. Il peut fermer la fenêtre pour s'équiper : la porte au sud la rouvre. Sortir en plein combat n'abandonne que la vague en cours.
- **Récompenses** au sac à chaque vague remportée, rien sur les corps : deniers, deux à quatre lots de matériaux, une chance sur quatre d'une pièce d'équipement au niveau du joueur. Un meneur en laisse toujours une, rare au moins, et une matière rare dès le niveau 18.
- **Expérience** : aucune, d'où qu'elle vienne ; un livre qui en donne ne s'y lit pas. Les pratiques progressent à l'usage, comme ailleurs. Ces combats ne comptent pour aucune quête.
- **Tomber ne coûte rien** : ni matériaux, ni deniers, ni récompense déjà gagnée ; on se relève devant la porte, en pleine forme. Les munitions élémentaires tirées sont dépensées comme dans tout combat.
- **Aucune usure** sur la piste : armes, bouclier et armure gardent leur solidité, qu'on frappe, tire, pare ou encaisse. Une pièce déjà hors d'usage le reste. L'endurance du personnage se dépense comme ailleurs.
- Pas d'entrée pendant un raid. Une partie sauvegardée sur la piste reprend devant la porte.

### Mise à l'échelle des instances

Grottes, tours et donjons prennent le niveau du joueur à l'entrée ; il reste fixe pendant la visite. L'entrée n'est jamais bloquée. Règles : `src/core/scaling.ts`.

- Niveau de référence minimum (`min`, 30, 40, 50, 60 ou 70) : réservé aux donjons avancés. L'instance prend le plus haut de ce minimum et du niveau de référence du ou des joueurs ; dès que les joueurs le dépassent, l'indexation habituelle prend la suite. Les autres instances n'en ont pas.
- Affichage : « Niveau 30+ » au-dessus du nom, en gras, à l'entrée, sur la grande carte et sous la minicarte. 30 vert, 40 jaune, 50 orange, 60 rouge, 70 violet. Entrer sous le niveau minimum déclenche un avertissement.
- Le niveau maximum du joueur restant 60, un donjon de niveau 70 est toujours au-dessus de lui.
- Les panneaux ne proposent chasse et nettoyage que dans les donjons dont le joueur a atteint le minimum ; au niveau 60, dans tous.

- Occupants : de -1 à +7 par rapport au niveau de l'instance. Le commun monte avec les étages, le gardien le dépasse, le maître tient le haut. L'écart le plus fort grandit avec le joueur : +3 au niveau 3, +5 au niveau 9, +7 à partir du niveau 15. Vie, dégâts, armure, expérience et or suivent des courbes de référence. Certains donjons ajoutent 1 ou 2 niveaux, sans dépasser +7.
- Butin et coffres : palier du niveau de l'instance.
- Groupe de n joueurs : vie x(1 + 0,7 (n - 1)), dégâts x(1 + 0,1 (n - 1)), un quart d'occupants en plus par joueur. Les joueurs présents à l'entrée comptent ; un allié qui entre plus tard fait venir des renforts.
- Au grand air, les créatures vont de -3 (près du départ) à +2 (aux confins) autour du joueur. L'espèce dépend toujours du lieu. La vie du gibier craintif monte moins vite. Les assaillants d'un raid restent dans cette fourchette ; tours et constructions tiennent à tout niveau.
- Renfort par dizaine : chaque dizaine atteinte par le niveau de référence (celui du groupe dehors, celui de l'instance dedans) ajoute 10 % de vie et 5 % de résistance à tous les adversaires, communs, gardiens, maîtres et assaillants. Les dizaines s'additionnent. Niveau 30 : +30 % et 15 % ; niveau 60 : +60 % et 30 % ; instance 70 : +70 % et 35 %. Les alliés invoqués n'en profitent pas. Les tours et les gardes du domaine compensent : ils retirent la même part de vie qu'un adversaire sans renfort. Les pieux, non.
- Niveau de référence d'un groupe : moyenne entre le niveau moyen et le niveau le plus haut. Vie et résistances x1,1 par joueur au-dessus de la moyenne, en plus de la règle de taille. Exemple pour 5, 8 et 30 : moyenne 14,33, référence 22,17, renfort x1,1. Seul, rien ne change.

### Portes gardées

Le Gué-Perdu et Tisseranges sont ouverts. Les autres ont une porte et un garde à chaque entrée. Il faut le niveau **et** le prestige :

| Lieu, dans l'ordre de l'histoire | Niveau | et prestige | Arrivée d'un joueur qui ne fait que l'histoire |
|---|---|---|---|
| Le Col-Transi (La main courte) | 10 | 40 | niveau 8,4 |
| Roselières (Le moulin noyé) | 12 | 60 | niveau 10,3 |
| Fontforge (Le dernier repas) | 15 | 90 | niveau 14,3 |

Aucune quête n'ouvre une porte, pas même l'histoire : qui ne fait qu'elle s'arrête devant chaque ville et doit progresser autrement (quêtes uniques, panneaux du Gué-Perdu et de Tisseranges, chasse, domaine). Les niveaux d'arrivée sont calculés, pas joués, sur la courbe d'expérience du rééquilibrage : à recaler si elle change. Le prestige demandé se bâtit au rang de Tenancier.

Une porte ouverte le reste. Tant qu'elle est fermée, les rouliers n'y emmènent pas, et ni les panneaux ni les doléances ne proposent d'affaire qui y mène. Une annonce déjà acceptée reste au journal. Les gardes rappellent la consigne de leur ville, jamais ce que vaut le joueur. Règles : `src/sim/gates.ts`, seuils et répliques : `src/data/settlements.ts`.

### Donjons

Instances en bâtiment : pièces, portes, mobilier. Le gardien d'étage tient l'escalier : il faut le vaincre pour monter. Le maître revient après 6 jours. Chaque lieu a sa place dans l'histoire (voir `LORE.md`).

| Lieu | Niveau minimum | Étages | Sous-boss | Maître | Quête |
|---|---|---|---|---|---|
| La Tour du Guet-Dormant | - | 2 | Le Guetteur | Le Borgne | Le guet qui dort |
| Le Cellier aux Métiers | - | 1 | - | La Fileuse | Le fil noir |
| Le Moulin Noyé | - | 1 | - | La Meunière | Le moulin noyé |
| Le Bastion Sans-Roi | 30 | 3 | Sergent du Bastion | Le Connétable Sans-Roi | La relève |
| L'Abbaye des Veilleurs | 40 | 3 | Chantre sans sommeil | L'Abbesse aux yeux ouverts | Laisser dormir |
| Le Manoir de Haute-Brume | 50 | 3 | Majordome | Le Marquis de Haute-Brume | Refuser une invitation |
| La Tour du Cartographe | 60 | 5 | Armure scellée | Le Cartographe | Une carte juste |
| La Citadelle Creuse | 70 | 4 | Héraut de la Citadelle | Le Roi Creux | Le trône de personne |

Les grottes à étages ont aussi un sous-boss, sans escalier fermé : le Porion (Mine Sourde), la Tire-Laine (Coupe-Jarrets), le Sacristain (Prieuré), le Drac borgne (Gouffre), le Sénéchal (Malebalme).

Éclats de rune et souffles anciens viennent des cinq grands donjons : ils donnent les lingots runiques et des anciens. Toute créature de niveau suffisant en laisse aussi parfois, avec les matières des trois derniers paliers.

### Quêtes

Trois familles, trois couleurs, partout les mêmes (tête des personnages, nom, carte, suivi, journal) :

| Famille | Couleur et forme | Qui la donne |
|---|---|---|
| Histoire | orange vif, losange | neuf personnages qui ne servent qu'à elle |
| Quête unique | jaune, rond | les autres habitants |
| Annonce ou doléance | jaune pâle, carré | un panneau de village, ou la Maison des doléances |

Ces repères n'apparaissent que si le personnage a une quête à prendre (« ! ») ou à rendre (« ? »). Une quête acceptée et pas encore terminée n'en montre aucun. Sinon, rien ne le distingue : nom en teinte neutre, aucun point sur les cartes, aucune mention dans le dialogue.

Un personnage de l'histoire garde ses services (commerce, entraînement, soins), jamais de quête unique ni d'annonce. `validate.ts` le vérifie.

- **Histoire** : 38 quêtes en dix actes, jusqu'au niveau 60. Récompense fixée par le niveau de chaque quête (`STORY_LEVEL`, `src/data/annexes.ts`). Elle marque un temps aux paliers ci-dessous ; entre deux paliers, ses récompenses et les combats qu'elle impose couvrent environ un quart du chemin à partir du niveau 20 (table au chapitre 7), le reste vient des quêtes uniques, des panneaux, du domaine et du combat.

| Reprise | Condition |
|---|---|
| Acte III, l'assaut de Malebalme (`q08`) | niveau 10, ou rang de Franc-tenancier |
| Acte V, Veiller | niveau 15, ou rang de Châtelain |
| Acte VI, Relever : le Bastion | niveau 20 |
| Acte VII, Endormir : l'Abbaye | niveau 30 |
| Acte VIII, Décliner : le Manoir | niveau 40 |
| Acte IX, Lâcher : la Tour du Cartographe | niveau 50 |
| Acte X, Rentrer : la Citadelle | niveau 60 |

Chaque donjon s'ouvre dans l'histoire dix niveaux sous son niveau minimum (30, 40, 50, 60, 70). L'écart est voulu : tenter tout de suite, ou mettre l'histoire de côté et monter en niveaux.

- **Uniques** : 40 quêtes, dont deux qui dépendent d'une décision. Chacune s'ouvre à un niveau (`SIDE_LEVEL`) : 28 du niveau 1 au 22, puis trois par dizaine jusqu'au 60. Celles qui se passent derrière une porte gardée ne s'ouvrent pas avant le niveau de cette porte.
- **Annonces** : cinq panneaux, un par village, à une case au moins du puits, chacun avec ses préférences. Le destinataire est écrit sur l'annonce avant de l'accepter : un habitant du village dont c'est l'affaire, le destinataire d'un colis, ou, pour une annonce sur dix environ, quelqu'un qui a quitté le village et vit près d'une grotte (paie augmentée d'un quart). Table : `src/data/boards.ts`. Une corvée du jour, trois contrats renouvelés tous les deux jours, une grosse affaire de la semaine : chasse à un sous-boss, grand nettoyage d'un lieu déjà visité, ou grande battue. Un maître ou un sous-boss visé par une quête de l'histoire n'est jamais proposé, que l'étape soit passée, en cours ou à venir (`storyFoes`) : restent le Porion, la Tire-Laine et le Sacristain. Six annonces en cours au plus. Deux annonces affichées ou acceptées au même moment ne demandent jamais la même chose (même proie, même objet, même lieu à vider, même destinataire de colis, même village à surveiller), d'un panneau à l'autre compris : un panneau garde ce qui court encore, ne renouvelle que le reste, et évite tout ce qui est déjà demandé (`asks`, `refreshBoard`).
- **Doléances** : la Maison des doléances se bâtit à partir du rang de Franc-tenancier. Trois demandes par jour au plus, une par villageois recruté, selon son métier. Chacune se rend au villageois qui l'a signée ; il y gagne 10 d'humeur. S'il quitte le domaine, un autre la reprend. Elles ne comptent pas dans les six annonces. Règles : `src/sim/doleances.ts`.

| Objectif | Ce qu'on fait |
|---|---|
| Rapporter, fabriquer, bâtir | possession à la remise, ouvrage, construction |
| Vaincre, purger | une famille dans le monde, ou les occupants d'une instance |
| Maître ou sous-boss | un combat nommé |
| Parler, livrer | un personnage répond ; l'objet quitte le sac en main propre |
| Veiller, passer | être sur place à certaines heures, ou simplement passer |
| Assaut | tenir un lieu contre une vague de son niveau ; fuir remet la vague à zéro |
| Indice | examiner un objet dans une instance |
| Rang, niveau | progression du domaine |

### À plusieurs

Deux joueurs aujourd'hui, six à terme. Le monde vit chez l'hôte, chacun garde sa fiche (personnage et logis). **Le hub** : « Jouer à plusieurs », à l'accueil, ouvre un salon ou en rejoint un par son code. C'est là que chacun crée ou choisit son personnage. Tant que l'organisateur n'a pas lancé la partie, on attend au hub ; si le monde tourne déjà, un personnage créé y entre aussitôt. À sa première venue, il arrive sur la case libre la plus proche du point de départ ; ensuite, là où il était. Une partie déjà commencée s'ouvre aussi depuis le menu. Si l'hôte est coupé, la partie se fige cinq minutes chez les invités, puis se ferme.

| Sujet | Règle |
|---|---|
| Adversaires | vie totale à peu près multipliée par le nombre de joueurs ; ils se tournent vers le plus proche toutes les 3 s, un maître finit d'abord son attaque |
| Niveau du groupe | joueurs à moins de 100 m ; tous les connectés pour les portes de ville, avec le prestige du domaine commun |
| Expérience | entière à qui a blessé l'adversaire ou soigné un combattant, 70 % aux autres à moins de 100 m ; plafonnée comme pour une proie de 7 niveaux de plus ; entière pour tous à la remise d'une quête |
| Butin | commun, au premier qui ramasse ; une récolte va à qui récolte |
| Quêtes | prises, avancées et rendues ensemble à moins de 100 m. Sans les prérequis, on aide et on gagne l'expérience, sans avancer sa propre histoire. Chacun apporte ses objets et prend ses décisions |
| Domaine | commun, chacun le pilote ; coffres communs, deniers personnels ; le rang appartient au monde |
| Logis | chaque joueur bâtit sa porte, lui seul y entre |
| Dormir la nuit | il faut tous les joueurs sauf un (deux joueurs : un seul) ; impossible pendant un combat ou un raid |
| Raids | dès qu'un joueur est au domaine ; leur taille suit les défenseurs |
| Alliés | aucun dégât entre eux hors de l'arène ; un soin va à l'allié sous le curseur, sinon à soi ; la flèche de soin rend 8 % de la vie |
| Tomber | tant que le joueur n'a pas choisi de se relever ailleurs, un allié le relève en tenant la touche d'action 2 s sans subir de dégât |
| Arène entre joueurs | deux équipes ou chacun pour soi, niveaux et équipement réels, une douzaine de coups pour abattre un adversaire en moyenne ; soins de moitié, potions interdites ; dernier debout ; rien à gagner ni à perdre |

## 10. Interface et commandes

Repère « Ton domaine » : sur la carte et la minicarte, il marque la dernière couche (paillasse, lit, maison) où le joueur a dormi. Absent tant qu'il n'a dormi dans aucune ; une chambre d'auberge ne le déplace pas, et il reste en place si la couche est détruite. Quand il sort du champ de la minicarte, il passe sur son bord, avec une pointe qui donne la direction ; si une flèche de quête occupe la même place, il recule un peu vers le centre, sur le même axe.

Repères de quête : étoile sur la carte et la minicarte, flèche avec distance à l'écran, vers le personnage à voir ou le lieu à rejoindre (balme, donjon, comptoir). Une chasse montre un antre de ces bêtes, pas la bête la plus proche ; hors histoire, seulement s'il est déjà découvert. Récolte, fabrication et construction n'ont aucun repère : le journal dit quoi faire. Seule exception, la toute première quête montre Mahaut, jamais les matériaux. Une remise montre toujours son destinataire, même si le sac est vide. Survol d'une créature, d'un PNJ ou d'un villageois : nom, niveau, attitude, vie. La fiche s'affiche en haut à gauche, à droite des PV du joueur, pour laisser le centre libre ; si la barre d'un chef ou un écran étroit n'y laissent pas la place, elle passe juste sous l'état du joueur.

Barre d'accès rapide : une seule rangée, clic gauche, clic droit, puis seize cases. Les deux clics montrent les armes équipées ; l'outil pris en main remplace l'arme dans la première. Objets (outils, soins, nourriture, armes de rechange) et compétences se mélangent librement : glisser depuis le sac ou l'arbre, échanger deux cases, tirer hors de la barre pour vider. Une compétence apprise se range d'abord sous les lettres, un outil pris en main sous les chiffres. Rappuyer sur l'outil en main le range. Le panneau latéral du Sac et celui des Compétences montrent toujours ces cases sur un clavier dessiné, même sans rien de choisi : cliquer une case occupée saisit son contenu, cliquer une autre case l'y pose, deux cases occupées échangent leur contenu, et on peut glisser un objet sur une touche. Le clavier suit les réglages de Menu, Clavier-souris : chaque case occupée porte l'icône de son contenu, les touches des autres commandes sont grisées, celles qui ne servent à rien sont en pointillé.

Roulade : 0,4 s, environ 4 m, 16 d'endurance, aucun dégât reçu pendant la roulade, 0,45 s de repos ensuite. Elle suit le déplacement, ou le curseur à l'arrêt.

Dans Compétences et dans le Sac, le bouton « Raccourcis » ouvre et replie le clavier dessiné ; ce choix est retenu. Le titre et les actions de la fiche restent en tête, son texte se met en deux colonnes quand la place le permet.

Messages (touche H, « Plus » au téléphone) : les 200 derniers messages affichés en bas à gauche, le plus récent en tête, rangés par jour avec leur heure de jeu. Un message répété à la suite ne prend qu'une ligne. La liste ne fait pas partie de la sauvegarde : elle repart vide à chaque chargement.

Personnage a deux onglets, chacun sur une page sans défiler sur un écran d'ordinateur. Statistiques : attributs à gauche, puis les caractéristiques par thème (Corps, Défense, Armes, Charge, Magie et éléments, Vie courante). Pratiques : Récolte, Artisanat, Combat et négoce, avec le gain par niveau. Le nom, le niveau et l'expérience restent visibles dans les deux.

Quand la faim ou la soif tombe à 4 % ou moins, « Tu meurs de faim ! », « Tu meurs de soif ! » ou « Tu meurs de faim et de soif ! » s'affiche en très grand en haut au centre, et y reste tant que le joueur n'a pas mangé ou bu. Chacun ne voit que sa propre alerte.

En haut à gauche : faim, soif, chaleur, et le poids en pourcentage. 100 % est le seuil exact de la surcharge, au-delà duquel le pas ralentit.

Toutes les commandes se changent dans Menu, Clavier-souris (deux touches par action, clavier, souris ou molette). Une touche déjà prise est échangée. Les réglages restent dans le navigateur, communs à toutes les parties. Par défaut, la barre et le déplacement suivent la position physique des touches (`e.code`), les panneaux la lettre tapée. Les étiquettes sont celles du clavier du joueur quand le navigateur les donne, AZERTY sinon.

Ctrl et W ensemble ferment l'onglet, et une page ne peut pas l'empêcher dans une fenêtre : le navigateur demande confirmation tant que Ctrl est tenu. Le plein écran du menu Paramètres laisse ces touches au jeu, dans les navigateurs qui ont l'API Keyboard Lock.

| Action | Commande (AZERTY) |
|---|---|
| Se déplacer | ZQSD ou flèches |
| Main 1 : frapper, récolter | Clic gauche |
| Main 2 : frapper, garde au bouclier, ou case de combat avec une arme à deux mains | Clic droit |
| Barre, objets et compétences mêlés | & é " ' ( - è _ ç à ) = A W X C |
| Changer d'équipement en main : l'arme, puis chaque outil porté | R |
| Capacité d'un objet porté | Y |
| Interagir | E |
| Courir | Maj |
| Se garder, même sans bouclier | F |
| Roulade d'esquive | Ctrl gauche ou V |
| Pause active | Espace |
| Écrire aux joueurs | T |
| Panneaux | I inventaire, P personnage, K compétences, B construction, O artisanat, J quêtes, H messages passés, L domaine, M carte |

### Manette

Le jeu se joue en entier à la manette, écran de titre compris ; seul un texte (nom, recherche) demande un clavier. La disposition est celle dite « standard » de l'[API Gamepad du W3C](https://www.w3.org/TR/2023/WD-gamepad-20231005/). Le navigateur ne montre une manette qu'après un premier appui.

| Action | Manette Xbox |
|---|---|
| Se déplacer, plus ou moins vite | Joystick gauche |
| Viser et attaquer dans cette direction | Joystick droit |
| Interagir | A |
| Roulade | X |
| Se garder | B |
| Changer d'équipement en main | Y |
| Main 2, ou case de combat avec une arme à deux mains | RB |
| Courir : appui bref jusqu'à l'arrêt, ou tenu | L3 |
| Capacité d'un objet porté | R3 |
| Menu, Sac | Start, Select |
| Barre, cases 1 à 4 | Croix : haut, droite, bas, gauche |
| Barre, cases 5 à 8 | LT + A, B, X, Y |
| Barre, cases 9 à 12 | LT + croix |
| Barre, cases 13 à 16 (compétences) | RT, LT + RT, LT + RB, LT + LB |
| Personnage, Compétences, Artisanat | LB + Y, X, A |
| Carte, Quêtes, Domaine, Construction | LB + haut, droite, bas, gauche |
| Poste du bâtiment proche | LB + B |
| Pause active | LB + RT |
| Rapprocher, éloigner la vue | LB + RB + haut, bas |

Dans les fenêtres : croix ou joystick gauche pour aller d'un bouton à l'autre, A choisit, B ferme ou annule, X agit tout de suite (équiper, utiliser, fabriquer, apprendre, acheter, une unité au coffre), Y prend un objet pour le déposer ailleurs ou demande la quantité au coffre, LB et RB changent d'onglet (ou zooment la carte), LT et RT passent d'un menu à l'autre (Messages entre Quêtes et Domaine), joystick droit pour défiler. X ne valide jamais seul un choix définitif ni une fusion. Pour poser une construction : joystick droit ou croix, A pose, B arrête.

Règles des combinaisons : une à trois touches, la dernière pressée déclenche, les autres se tiennent. La plus longue l'emporte. Une touche qui sert aussi à en tenir d'autres n'agit qu'au relâchement, si rien d'autre n'est parti. Joystick de visée au repos, compétences et coups visent l'ennemi le plus proche à moins de 8 m.

Menu, Manette : deux combinaisons par action, en jeu et dans les fenêtres, joysticks à échanger, zone morte, nom des boutons (Xbox, PlayStation, Nintendo, détecté d'office). Une combinaison déjà prise est échangée. Dès que la manette sert, ses boutons remplacent les touches partout, et la liste des combinaisons s'affiche à gauche ; tenir LT ou LB n'affiche que les siennes. Le clavier ou la souris rétablit les touches. Une manette débranchée met le jeu en pause.

Échanges avec un coffre : clic pour la pile, clic droit pour une unité (à l'arsenal : équiper), Maj et glisser pour choisir la quantité, boutons pour tout prendre ou tout déposer. Une recherche, sans accents ni majuscules, porte sur le nom et la catégorie des objets du coffre et du sac : les autres s'estompent sans changer de place, et les boutons gardent leur effet sur tout le contenu. Le coffre, l'inventaire de base et le sac porté ont chacun, partout où ils s'affichent, un tri et un filtre à eux. Le tri range les cases pour de bon et regroupe les piles : derniers récupérés en tête (pour un coffre, derniers déposés ; une pile complétée compte comme récente, un équipement qu'on retire garde sa date, les objets d'avant ce tri restent derrière), nom de A à Z ou de Z à A, puissance dans les deux sens (ce qui n'en a pas reste derrière), type, rareté, quantité, poids (celui de toute la pile, la plus lourde en tête). Le filtre estompe le reste comme la recherche, avec laquelle il se cumule : par type d'objet, ou par matière pour les ressources et composants (bois, minerais, métaux...). Il ne propose que ce qui est présent et s'efface à la fermeture. Dans le Sac, « Trier tout » range les deux espaces ensemble : il remplit d'abord le sac porté, puis l'inventaire de base avec ce qui reste. Par défaut, les piles les plus lourdes passent en tête, donc dans le sac, qui les allège. Une liste à côté du bouton permet un autre ordre, appliqué aussitôt et retenu pour la suite. Sans sac, il range l'inventaire de base. Double clic sur le nom d'un coffre ou d'un grand coffre pour le renommer (24 caractères au plus) : le nom paraît dans sa fenêtre et sur la ligne « Ouvrir : ». Entrée ou un clic ailleurs valide, Échap annule, un nom vide rend celui d'origine.

Ateliers : un atelier travaille tant que le joueur est à 10 tuiles ou moins, sinon sa file se met en pause. Il puise dans le sac et dans tous les rangements à 10 tuiles ou moins de lui. Souris posée deux secondes dessus : la zone et ces rangements passent en vert.

Icônes de compétences : dans la barre, un symbole n'appartient qu'à une compétence. Une passive porte l'emblème de son arbre en coin, une amélioration celui de l'active qu'elle change. Règle vérifiée par `src/data/validate.ts`.

Principes : toute action refusée dit pourquoi ; une recette infaisable montre ce qui manque ; les coffres proches comptent dans l'artisanat ; aucune information ne passe par la couleur seule ; aucune fenêtre n'arrête le temps.

## 11. Points à régler en jeu

- Durée réelle entre les rangs 3 et 5 : la cible est 25 à 35 heures de jeu pour la campagne.
- Rentabilité des champs face à la chasse au premier automne.
- Difficulté de Gaspard pour le mage, seul boss précoce très mobile.
- Fréquence des morts la nuit en plaine pour un joueur de niveau 1 ou 2.
