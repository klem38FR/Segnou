# Sègnou - architecture technique

Règle unique : `src/core/types.ts` est le contrat. La simulation (`src/sim`) ne connaît ni DOM, ni rendu, ni son. Rendu et UI lisent `game.state`, écoutent `game.on(...)` et n'agissent que par les méthodes d'`IGame`.

## Modules de `src/sim`

| Fichier | Rôle |
| --- | --- |
| `index.ts` | exports publics : `newGame`, `loadGame` (et `Sim` pour les tests) |
| `progress.ts` | arme de prédilection, spécialisations, classe, maîtrise, apprentissage, auras |
| `guide.ts` | repères de quête, unité sous la souris |
| `../core/damage.ts` | multiplicateur de résistance et pénétration |
| `../core/grades.ts` | factures d'artisanat |
| `../core/skills.ts` | calcul d'une compétence avec ses améliorations, partagé avec l'interface |
| `game.ts` | classe `Sim` : état, boucle `update`, déplacement, interaction, ramassage, grottes, mort |
| `rng.ts` | hachage 2D et bruit fractal (génération), mulberry32 (partie en cours, état sauvegardé) |
| `grid.ts` | `MapIndex` (collisions et index par tuile), `Flow` (champ de distances partagé), champs internes |
| `worldgen.ts`, `cavegen.ts`, `dungeongen.ts` | monde 288 x 288, étages de grottes, étages de donjons (pièces par divisions successives) |
| `stats.ts` | statistiques dérivées, XP, pratiques, apprentissage |
| `score.ts` | puissance d'une pièce d'équipement (poids par caractéristique), objets qu'elle remplacerait, verdict |
| `recycle.ts` | protection (`ItemStack.lock`), pièces trop faibles, démantèlement, fusion ; `ItemStack.bought` marque les pièces achetées |
| `bar.ts` | barre d'accès rapide : `PlayerState.bar` (18 cases, dont la 14 retirée quand R a changé de rôle, d'objets, de compétences ou de capacités d'objet, la 0 pour le clic droit à deux mains), outil en main `held` (R : `nextHand`), reprise des anciennes barres |
| `inventory.ts`, `craft.ts`, `build.ts` | sac, butin, coffres ; files d'artisanat ; construction, cultures, prestige |
| `combat.ts`, `ai.ts`, `raid.ts` | attaque, récolte, sorts, projectiles ; comportements, apparitions, tours ; raids |
| `survival.ts` | horloge, saisons, météo, besoins, sommeil et attente, événements horaires |
| `npc.ts`, `quests.ts`, `villagers.ts` | commerce et services ; quêtes, contrats, rangs, victoire ; villageois |
| `save.ts` | format de sauvegarde et validation |

## Flux d'une image

`update(dt, input)` : joueur, attaque ou récolte, statuts, zones, créatures, projectiles, tours, PNJ et villageois, objets au sol, artisanat, besoins, recharges, puis horloge. Sans effet en pause. Chaque heure de jeu franchie appelle `onHour` (repousse, cultures, météo, villageois à 6 h, raid à 18 h et 22 h), y compris quand on dort ou qu'on est sous terre. `changed` est regroupé en un seul événement par image.

Hors combat et lancers, les actions de fenêtre (sac, artisanat, commerce) restent possibles en pause ; `castSkill`, `useBar` et `interact` refusent.

Performance : une collision est une lecture de tableau. Seules les créatures à moins de 30 tuiles sont simulées. Tous les poursuivants partagent un champ de distances de 45 x 45 cases, recalculé à la demande. `npm test` échoue au-delà de 2 ms par image en moyenne.

## Génération

Relief, humidité et température donnent tuiles et biomes, puis rivières avec gués, mare de départ, lieux posés selon `ring` et `angle` sur terrain aplani. Un Dijkstra unique depuis le départ relie lieux, PNJ et grottes : tout est atteignable par construction, l'eau devient pont, la montagne est percée. Un nœud a pour identifiant sa case (`nid = y * largeur + x`). Les grottes sont refaites à l'identique depuis `graine + id + étage`.

## Formules

- Temps : 1 h de jeu = 35 s, 1 jour = 14 min, saison = 4 jours.
- Niveau suivant : `U(1) = 60, U(n+1) = U(n) + 15 n`, dans `core/xp.ts` avec tous les gains ; pratique suivante : `U(1) = 20, U(n+1) = U(n) + 12 n`, plafond 30.
- Vie `72 + 6 Vit + 8 (niv - 1)`, endurance `78 + 2 Vit`, mana `20 + 4 Int + 2 (niv - 1)`, charge `60 + 3 For`.
- Bonus de dégâts : mêlée 1,3 % par Force, tir 1,3 % par Dextérité, sorts 1,5 % par Intelligence.
- Réduction : `100 / (100 + 4 x armure)`, puis résistance (max 75 %). Créatures : +10 % vie et +8 % dégâts par niveau au-dessus de leur base.
- Coup de récolte : `10 x puissance` avec outil, 5 à main nue, x bonus de récolte.
- Surcharge : vitesse pleine jusqu'à 100 % de la charge, 6 % à 150 %.
- Prix : achat `valeur x 1,35 x (1 - remise)`, vente `valeur x 0,45 x (1 + remise)`, toujours inférieure à l'achat ; remise max 35 %.
- Qualité d'artisanat : `0,84 + 0,02 par niveau + 0,05 par palier d'atelier + bonus`, bornée à 0,6..1,6.

- Rareté : `core/rarity.ts` (base, nombre et force des bonus, capacités, valeur, lignées). Base réelle = valeur x qualité x rareté, dans `baseMult`.

- Niveau d'une pièce : `sim/itemlevel.ts`, écrit dans `ItemStack.lvl` seulement s'il dépasse celui de la base.
- Mains : l'emplacement `arme` est la main 1, `bouclier` la main 2 (noms gardés pour les anciennes sauvegardes). `Sim.hand` dit quelle main agit pendant un coup ou une compétence ; `Derived.off` donne les chiffres de la main 2.
- Échelle : `core/scaling.ts` (`groupLevel`, `groupMight`, `instanceGap`, `wildGap`). `Sim.mates` contient les niveaux des autres joueurs, vide en solo.
- Portes : `sim/gates.ts` écrit `MapIndex.shut`, qui n'arrête que le joueur.
- Son : aucune source en boucle hors musique. Eau, pluie et vent sont des notes isolées et espacées.

## Sauvegarde

JSON versionné (`version: 6` : `adoptArms` passe les points des anciens arbres d'armes dans la nature de l'arme, dans la limite du niveau, et rend le reste ; l'ancienne compétence de départ devient celle que porte l'arme ; la version 4 ajoutait les outils portés `player.tools` ; avant elle, `adoptTools` range le meilleur outil de chaque sorte et déplace le contenu de la case 14 ; la version 2 avait deux barres, `skillbar` et `hotbar`, réunies par `adoptBar` sans changer une touche ; la version 1, d'avant les spécialisations, est reprise : points rendus, choix d'arme et de voies proposés), racine `player` (dont `name`, `level`). Le monde est régénéré par la graine ; seuls sont écrits : nœuds entamés, nœuds supprimés, constructions, villageois, objets au sol, créatures, exploration en bits. En grotte, `priv.caves` garde les écarts de chaque étage et `cave` les créatures présentes. Environ 40 Ko en début de partie. Les champs ajoutés depuis (portes, niveau des pièces) sont complétés au chargement : un village déjà visité reste ouvert, une pièce des anciens garde son niveau 27. Le menu télécharge la partie dans un fichier, que l'écran de titre recharge. Toute modification de la génération ou du format demande d'augmenter `SAVE_VERSION`. `loadGame` lève une `Error` en français si le fichier est corrompu ou inconnu.

Un donjon ajouté par une mise à jour peut occuper un terrain déjà bâti : `freeGround` rend constructions, chantiers et contenu au point de départ. Les objets rares et uniques d'avant les capacités en reçoivent une, toujours la même pour un même objet (`giftOld`).

## Vers un rendu 3D

Une tuile vaut 1 m et `dir` est en radians : la simulation ne change pas. Il faut écrire un second `IRenderer` qui associe chaque `sprite` (créature, nœud, construction) à un modèle glTF exporté de Blender, joue l'animation `anim` à l'instant `animT`, et place le tout en `(x, 0, y)`. Le relief visuel se déduit du type de tuile. `screenToWorld` devient un lancer de rayon sur le sol. Les événements `fx` et `sfx` restent les déclencheurs d'effets.

## Sacs et main 2

- `EquipSlot` `dos`, `ModKey` `sac`. `recalc` appelle `fitInv(p.inv, INV_SIZE + sac)` : le tableau grandit avec des cases vides et ne rétrécit qu'en recasant les piles. Une pile sans place garde une case en trop, rien n'est supprimé. `equipItem` et `unequip` refusent avant d'en arriver là.
- `itemMods` traite `sac` à part : base + supplément de rareté, sans multiplicateur de qualité.
- Main 2 : `min(1, HAND2 + main2Pct / 100)`. `ambidextrie` (« Double arme ») vit dans la page `armes` (`ARMES`, `core/skills.ts`), avec les types (`type_*`, lus par `typePct`) et les natures (`nature_*`). Le rang d'une nature fixe celui des quatre compétences de son arme (`natureRank`), recopié dans `player.skills` par `syncArm` : le combat et la barre ne connaissent que ces rangs-là. `natureLevel` donne le niveau demandé.
- Compétence portée par l'arme : une `PowerDef` avec `grip` (`data/armskills.ts`), jamais écrite dans l'exemplaire. `powersOf` la joint à `ItemStack.powers`, `powerRank` donne le rang ; tout code qui lit les capacités d'un objet passe par eux. `syncGrip` (`bar.ts`), appelé par `recalc`, met à jour la case de la barre quand l'arme change.
- Aucune nouvelle version de sauvegarde : une ancienne partie n'a pas de clé `dos` et garde 40 cases.
