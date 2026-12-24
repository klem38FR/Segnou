# Sègnou - Document de conception

JRPG médiéval de survie PvE, 2D vue de dessus, solo, temps réel avec pause active. Les tableaux ci-dessous sont tirés de `src/data/` : en cas d'écart, les données font foi. Contrôle : `npx tsx src/data/validate.ts`.

## 1. Vision

On arrive sans terre, on allume un feu, on bâtit un domaine, on devient « Sègnou » (seigneur). Le titre ne se conquiert pas seulement à l'épée : il revient à qui tient la terre, la nourrit et la défend. Chaque système du jeu illustre l'un de ces trois verbes.

### Piliers

1. **La terre se mérite.** Tout objet utile a une origine visible : un arbre, un filon, une bête, un champ.
2. **On devient ce qu'on fait.** Les pratiques montent par l'usage, la classe donne le style, l'équipement donne la marge.
3. **La fumée attire.** Un foyer qui grandit amène des villageois, des marchands et des pillards.
4. **Réfléchir est une action.** La pause active permet de viser, changer d'arme, boire et lancer une compétence sans punir la lenteur.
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
| Campagne | Six rangs, six boss, onze quêtes principales |

### Premier quart d'heure

1. Ramasser à mains nues : buissons (branches, fibres), orties (fibres), cailloux (pierre, silex).
2. Hache et pioche de pierre, sans station.
3. Feu de camp, puis paillasse : la quête `q01` se conclut seule.
4. `q02` s'active et mène au Gué-Perdu, à l'est, où Mahaut donne la suite.

Le validateur vérifie que `q01` est réalisable à mains nues dans la plaine.

## 3. Survie

Faim : 100 points en 1,5 jour environ. Soif et énergie : environ 1 jour. La température additionne le biome, l'équipement, les feux proches, la nuit et la saison.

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

128 recettes sur 10 stations. La pratique associée fixe le niveau requis et la qualité obtenue (0,6 à 1,6).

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
| alambic | Alambic | 10 | Potion de soin, Potion d'esprit, Potion de vigueur, Antidote |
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

| Construction | Catégorie | Taille | Coût | PV | Prestige | Condition |
|---|---|---|---|---|---|---|
| Feu de camp | survie | 1x1 | 4 Branche, 5 Pierre | 60 | 1 | - |
| Foyer de pierre | survie | 1x1 | 20 Pierre, 6 Argile | 200 | 3 | - |
| Paillasse | survie | 1x2 | 10 Fibres végétales, 4 Branche | 40 | 1 | - |
| Collecteur de pluie | survie | 1x1 | 6 Planche, 6 Roseau | 90 | 2 | - |
| Puits | survie | 2x2 | 40 Pierre, 8 Planche, 4 Corde | 500 | 8 | niveau 4 |
| Établi | atelier | 2x1 | 8 Bûche, 4 Pierre | 150 | 2 | - |
| Fourneau | atelier | 2x2 | 20 Pierre, 10 Argile | 300 | 4 | - |
| Forge | atelier | 2x2 | 24 Pierre, 8 Brique, 4 Lingot de cuivre, 6 Bûche | 350 | 7 | - |
| Tannerie | atelier | 2x2 | 12 Bûche, 6 Pierre, 2 Corde | 200 | 4 | - |
| Métier à tisser | atelier | 2x1 | 12 Planche, 3 Corde | 180 | 4 | - |
| Cuisine | atelier | 2x1 | 8 Planche, 12 Pierre, 4 Brique | 220 | 5 | - |
| Alambic | atelier | 1x1 | 4 Lingot de cuivre, 4 Brique, 4 Planche | 160 | 6 | niveau 3 |
| Moulin | atelier | 3x3 | 24 Planche, 30 Pierre, 16 Clous, 4 Corde | 600 | 14 | niveau 4 |
| Plancher | habitat | 1x1 | 2 Planche | 80 | 0 | - |
| Dallage | habitat | 1x1 | 3 Pierre | 160 | 0 | - |
| Mur de bois | habitat | 1x1 | 2 Bûche | 160 | 0 | - |
| Mur de pierre | habitat | 1x1 | 5 Pierre, 1 Argile | 420 | 1 | niveau 3 |
| Porte de bois | habitat | 1x1 | 4 Planche, 1 Corde | 130 | 0 | - |
| Porte ferrée | habitat | 1x1 | 6 Planche, 8 Clous, 1 Lingot de fer | 380 | 1 | niveau 5 |
| Coffre | habitat | 1x1 | 6 Planche | 120 | 1 | - |
| Grand coffre | habitat | 2x1 | 16 Planche, 10 Clous | 260 | 3 | niveau 4 |
| Lit | habitat | 1x2 | 8 Planche, 2 Toile de lin, 8 Fibres végétales | 120 | 3 | - |
| Chaumière | habitat | 4x3 | 24 Bûche, 16 Planche, 20 Roseau, 12 Pierre | 700 | 10 | rang 1 |
| Maison longue | habitat | 6x4 | 40 Bûche, 40 Planche, 40 Pierre, 30 Clous, 30 Roseau | 1300 | 22 | rang 2 |
| Manoir | habitat | 7x5 | 160 Pierre, 20 Cœur de chêne, 60 Brique, 60 Clous, 4 Étoffe fine, 8 Lingot d'acier | 3500 | 70 | rang 4 |
| Parcelle | production | 2x2 | 4 Branche, 2 Pierre | 60 | 1 | - |
| Cabane de bûcheron | production | 3x2 | 20 Bûche, 8 Planche | 400 | 6 | rang 1 |
| Carrière | production | 3x3 | 16 Bûche, 16 Pierre, 4 Corde | 500 | 7 | rang 1 |
| Puits de mine | production | 3x3 | 24 Planche, 30 Pierre, 20 Clous, 6 Corde | 700 | 14 | rang 3 |
| Loge de chasse | production | 3x2 | 18 Bûche, 4 Peau brute, 2 Corde | 400 | 7 | rang 1 |
| Hutte de pêcheur | production | 3x2 | 14 Bûche, 16 Roseau, 3 Corde | 350 | 6 | rang 1 |
| Grange | production | 4x3 | 30 Bûche, 20 Planche, 12 Clous | 800 | 10 | rang 2 |
| Poulailler | production | 2x2 | 12 Planche, 12 Fibres végétales, 4 Plume | 200 | 4 | - |
| Étal de marché | production | 3x2 | 20 Planche, 4 Toile de lin, 12 Clous | 350 | 12 | rang 2 |
| Palissade | defense | 1x1 | 2 Bûche, 1 Branche | 260 | 0 | - |
| Portail | defense | 2x1 | 10 Planche, 3 Corde | 340 | 2 | - |
| Pieux affûtés | defense | 1x1 | 6 Branche | 80 | 0 | - |
| Tour de guet | defense | 2x2 | 24 Bûche, 12 Planche, 4 Corde | 600 | 9 | niveau 4 |
| Tour à baliste | defense | 2x2 | 50 Pierre, 6 Cœur de chêne, 4 Lingot d'acier, 6 Corde | 1400 | 18 | rang 3 |
| Torche plantée | decor | 1x1 | 2 Branche, 2 Fibres végétales, 1 Résine | 40 | 1 | - |
| Brasero | decor | 1x1 | 2 Lingot de fer, 4 Houille | 160 | 3 | - |
| Table | decor | 2x1 | 6 Planche | 80 | 2 | - |
| Chaise | decor | 1x1 | 3 Planche | 40 | 1 | - |
| Bannière | decor | 1x1 | 3 Toile de lin, 2 Branche | 60 | 6 | - |

### Métiers de villageois

| Métier | Bâtiment | Produit par jour | Consomme |
|---|---|---|---|
| Forgeron | Forge | 12 Clous | 1 Lingot de fer |
| Tanneur | Tannerie | 2 Cuir | 4 Peau brute |
| Tisserand | Métier à tisser | 3 Toile de lin | 7 Lin |
| Cuisinier | Cuisine | 4 Pain de campagne | 6 Farine |
| Meunier | Moulin | 8 Farine | 8 Blé |
| Bûcheron | Cabane de bûcheron | 12 Bûche, 4 Branche | - |
| Carrier | Carrière | 12 Pierre, 4 Argile | - |
| Mineur | Puits de mine | 5 Minerai de fer, 4 Houille | 1 Viande rôtie |
| Chasseur | Loge de chasse | 4 Viande crue, 2 Peau brute, 3 Plume | - |
| Pêcheur | Hutte de pêcheur | 5 Poisson | - |
| Paysan | Grange | 8 Blé, 4 Orge, 4 Lin | - |
| Volailler | Poulailler | 5 Œuf, 3 Plume | 1 Orge |
| Colporteur | Étal de marché | 4 Sel gemme, 3 Corde, 6 Clous | 4 Planche |

### Rangs

| Rang | Titre | Prestige | Niveau | Villageois | Quête | Villageois max. |
|---|---|---|---|---|---|---|
| 0 | Sans-terre | 0 | 1 | 0 | - | 0 |
| 1 | Tenancier | 10 | 2 | 0 | Faire ses preuves | 3 |
| 2 | Franc-tenancier | 45 | 5 | 2 | Une place au marché | 6 |
| 3 | Maître du domaine | 100 | 8 | 4 | Les comptes de la Mine Sourde | 10 |
| 4 | Châtelain | 170 | 11 | 7 | Le serment et la charte | 14 |
| 5 | Sègnou | 280 | 15 | 10 | Donner congé | 24 |

### Raids

| Dès le jour | Nom | Assaillants |
|---|---|---|
| 6 | Les loups descendent | 4 Loup |
| 12 | La taxe de Gaspard | 4 Détrousseur, 2 Archer brigand |
| 20 | Ceux qui dorment mal | 5 Mort debout, 2 Archer sans repos, 2 Goule |
| 30 | Le grand pillage | 5 Détrousseur, 4 Archer brigand, 3 Brute à gages |
| 42 | La levée de Malebalme | 4 Garde creux, 4 Spectre, 3 Loup spectral |

## 7. Personnage

XP vers le niveau suivant : 60 x n^1,55. Par niveau : 3 points d'attribut, 1 point de compétence.

| Niveau | XP pour le suivant | XP cumulée |
|---|---|---|
| 1 | 60 | 0 |
| 2 | 176 | 60 |
| 3 | 329 | 236 |
| 5 | 727 | 1079 |
| 8 | 1506 | 3995 |
| 10 | 2129 | 7309 |
| 12 | 2824 | 11906 |
| 15 | 3991 | 21513 |

Quêtes principales : 16800 XP. Secondaires : 7290 XP. Le reste vient des créatures, de la récolte et de l'artisanat.

| Classe | For | Dex | Int | Vit | Esp | Équipement de départ |
|---|---|---|---|---|---|---|
| Guerrier | 9 | 6 | 3 | 8 | 4 | Épée ébréchée, Rondache de bois, Sabots |
| Rôdeur | 5 | 10 | 4 | 6 | 5 | Arc court, Capuche de toile, Sabots |
| Mage | 3 | 5 | 10 | 5 | 7 | Bâton noueux, Capuche de toile, Sabots |
| Clerc | 6 | 4 | 5 | 7 | 8 | Gourdin, Tunique de toile, Sabots |

Chaque classe a 12 compétences (7 actives, 5 passives) sur un arbre de 5 lignes et 3 colonnes. Lignes ouvertes aux niveaux 1, 3, 6, 10 et 14, rang maximum 5.

**Guerrier** : Peau dure (passif), Frappe lourde, Poigne de laboureur (passif), Coup d'épaule, Fauchage, Cri de guerre, Rempart, Charge, Large entaille (passif), Constitution de bœuf (passif), Fureur sourde (passif), Séisme.

**Rôdeur** : Pied léger (passif), Tir ajusté, Œil vif (passif), Bond du chevreuil, Volée, Trait venimeux, Collet, Main sûre (passif), Point faible (passif), Appel du loup, Chasseur patient (passif), Pluie de flèches.

**Mage** : Bonne mémoire (passif), Trait de feu, Concentration (passif), Éclats de givre, Boule de feu, Écorce de pierre, Anneau de givre, Source vive (passif), Pas de brume, Morsure des éléments (passif), Verbe bref (passif), Pluie de braises.

**Clerc** : Foi tenace (passif), Éclat sacré, Bras séculier (passif), Imposition des mains, Châtiment, Bénédiction, Sang pur (passif), Cercle sacré, Robuste comme un chêne (passif), Gardien des seuils, Ferveur (passif), Jugement.

### Pratiques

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

Dégâts reçus x 100 / (100 + 4 x armure). Coups annoncés au sol pour les boss. Blocage, esquive et pause active sont accessibles à toutes les classes.

| Armure complète | Armure | Dégâts reçus |
|---|---|---|
| Toile | 3 | 89 % |
| Cuir | 12 | 68 % |
| Mailles | 27 | 48 % |
| Acier | 42 | 37 % |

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

### Créatures

| Créature | Niveau | PV | Dégâts | Armure | XP | Famille |
|---|---|---|---|---|---|---|
| Lapin | 1 | 6 | 0-0 | 0 | 3 | gibier |
| Poule égarée | 1 | 5 | 0-0 | 0 | 2 | gibier |
| Renard | 1 | 14 | 2-3 | 0 | 5 | gibier |
| Cerf | 2 | 30 | 3-5 | 0 | 9 | gibier |
| Sanglier | 2 | 42 | 5-8 | 2 | 13 | sanglier |
| Loup | 2 | 35 | 5-8 | 1 | 15 | loup |
| Ours | 6 | 150 | 14-21 | 5 | 60 | ours |
| Gros rat | 1 | 13 | 2-4 | 0 | 5 | vermine |
| Chauve-souris | 2 | 16 | 3-5 | 0 | 7 | vermine |
| Vipère des paluds | 4 | 30 | 6-9 | 0 | 18 | vermine |
| Araignée des balmes | 3 | 44 | 7-10 | 1 | 21 | araignee |
| Détrousseur | 4 | 66 | 8-12 | 3 | 30 | bandit |
| Archer brigand | 4 | 48 | 8-12 | 1 | 31 | bandit |
| Brute à gages | 7 | 170 | 16-24 | 6 | 80 | bandit |
| Pénitent creux | 9 | 125 | 17-25 | 2 | 84 | culte |
| Mort debout | 5 | 78 | 10-15 | 4 | 38 | mort |
| Archer sans repos | 6 | 64 | 11-16 | 2 | 44 | mort |
| Goule | 7 | 110 | 14-20 | 2 | 58 | mort |
| Spectre | 8 | 95 | 16-22 | 0 | 68 | mort |
| Loup spectral | 10 | 145 | 19-27 | 3 | 92 | loup_spectral |
| Drac des eaux | 9 | 175 | 18-26 | 6 | 95 | drac |
| Golem de molasse | 11 | 330 | 26-36 | 16 | 150 | golem |
| Troll des cols | 12 | 390 | 28-40 | 8 | 175 | troll |
| Wyverne | 15 | 640 | 36-50 | 12 | 420 | wyverne |
| Garde creux | 14 | 330 | 28-38 | 18 | 190 | mort |
| Vieille-Griffe | 3 | 210 | 9-14 | 3 | 130 | boss |
| Le Contremaître | 6 | 520 | 16-23 | 8 | 420 | boss |
| Gaspard Main-Courte | 8 | 780 | 21-30 | 9 | 700 | boss |
| L'Abbé sans visage | 11 | 1250 | 28-38 | 6 | 1400 | boss |
| Le Grand Drac | 14 | 2100 | 36-50 | 14 | 2300 | boss |
| Sire Guigard le Creux | 17 | 3100 | 44-60 | 22 | 4000 | boss |

### Butin

Raretés : commun, magique (1 à 2 affixes), rare (3 à 4), unique. 35 affixes et 12 uniques. Un nom se compose ainsi : objet, préfixe, suffixe (« Épée de fer rude de l'Ours »).

## 9. Monde hybride

Le relief, les biomes et les ressources sont générés à partir d'une graine. Les lieux, personnages et quêtes sont écrits à la main, puis posés selon une distance (0 à 1) et un angle (0 : est, 90 : sud).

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

## 10. Interface et commandes

Les touches physiques (`e.code`) évitent tout problème entre AZERTY et QWERTY.

| Action | Commande |
|---|---|
| Se déplacer | `KeyW` `KeyA` `KeyS` `KeyD` (ZQSD en AZERTY) ou flèches |
| Viser, attaquer, récolter | Souris, clic gauche |
| Interagir | E |
| Courir | Maj |
| Bloquer | Ctrl ou C |
| Esquiver | Alt ou V |
| Pause active | Espace |
| Barre rapide | 1 à 6 |
| Compétences | Clic droit, R, F, X |
| Panneaux | I inventaire, P personnage, K compétences, B construction, O artisanat, J quêtes, L domaine, M carte |

Principes : toute action refusée dit pourquoi ; une recette infaisable montre ce qui manque ; les coffres proches comptent dans l'artisanat ; aucune information ne passe par la couleur seule ; en pause active, on vise et on prépare compétences et cases de la barre rapide, qui partent à la reprise.

## 11. Points à régler en jeu

- Durée réelle entre les rangs 3 et 5 : la cible est 25 à 35 heures de jeu pour la campagne.
- Rentabilité des champs face à la chasse au premier automne.
- Difficulté de Gaspard pour le mage, seul boss précoce très mobile.
- Fréquence des morts la nuit en plaine pour un joueur de niveau 1 ou 2.
