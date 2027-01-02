# Sègnou - architecture technique

Règle unique : `src/core/types.ts` est le contrat. La simulation (`src/sim`) ne connaît ni DOM, ni rendu, ni son. Rendu et UI lisent `game.state`, écoutent `game.on(...)` et n'agissent que par les méthodes d'`IGame`.

## Modules de `src/sim`

| Fichier | Rôle |
| --- | --- |
| `index.ts` | exports publics : `newGame`, `loadGame` (et `Sim` pour les tests) |
| `progress.ts` | arme de prédilection, spécialisations, classe, maîtrise, apprentissage, auras |
| `doleances.ts` | quêtes quotidiennes des villageois |
| `guide.ts` | repères de quête, unité sous la souris |
| `../core/damage.ts` | multiplicateur de résistance et pénétration |
| `../core/balance.ts` | difficulté : rendement des bonus, durcissement des adversaires, modes, résistances par famille |
| `../core/light.ts` | rayons des halos, partagés par le rendu et l'apparition des raids |
| `../core/grades.ts` | factures d'artisanat |
| `../core/tri.ts` | ordres de tri, catégories, matière des ressources et composants (à compléter pour toute nouvelle ressource), filtre |
| `../core/skills.ts` | calcul d'une compétence avec ses améliorations, partagé avec l'interface |
| `game.ts` | classe `Sim` : état, boucle `update`, déplacement, interaction, ramassage, grottes, mort |
| `rng.ts` | hachage 2D et bruit fractal (génération), mulberry32 (partie en cours, état sauvegardé) |
| `grid.ts` | `MapIndex` (collisions et index par tuile), `Flow` (champ de distances partagé), champs internes |
| `worldgen.ts`, `cavegen.ts`, `dungeongen.ts` | monde 288 x 288, étages de grottes, étages de donjons (pièces par divisions successives) |
| `stats.ts` | statistiques dérivées, XP, pratiques, apprentissage |
| `score.ts` | puissance d'une pièce d'équipement (poids par caractéristique), objets qu'elle remplacerait, verdict |
| `recycle.ts` | protection (`ItemStack.lock`), pièces trop faibles, démantèlement, fonte au fourneau, fusion chez un artisan ou à l'arsenal (`npc` négatif : moins le `sid` du bâtiment) ; `ItemStack.bought` marque les pièces achetées |
| `bar.ts` | barre d'accès rapide : `PlayerState.bar` (18 cases, dont la 14 retirée quand R a changé de rôle, d'objets, de compétences ou de capacités d'objet, la 0 pour le clic droit à deux mains), outil en main `held` (R : `nextHand`), reprise des anciennes barres |
| `inventory.ts`, `craft.ts`, `build.ts` | sac, butin, coffres ; files d'artisanat ; construction, cultures, prestige |
| `banner.ts` | aspect des bannières (`StructState.banner`, absent : aspect d'origine) ; teintes et logos dans `../core/banner.ts`, dessin dans `render/banner.ts`. Champ facultatif : la version de sauvegarde ne change pas |
| `boss.ts`, `bossroom.ts` | attaques annoncées, phases, téléportations, reflets (`CreatureState.leurre`, jamais rechargés) et renforts des maîtres, tables dans `data/bossmoves.ts`, dessins dans `render/bosses.ts` ; salle dégagée au dernier étage |
| `combat.ts`, `ai.ts`, `raid.ts` | attaque, récolte, sorts, projectiles ; comportements, apparitions, tours ; raids |
| `trajet.ts` | trajets des créatures hors poursuite directe du joueur (qui suit `Flow`) : détour par les portes, cible inaccessible écartée quelques secondes, trois recherches par image au plus |
| `survival.ts` | horloge, saisons, météo, besoins, sommeil et attente, événements horaires |
| `npc.ts`, `quests.ts`, `villagers.ts` | commerce et services ; quêtes, contrats, rangs, victoire ; villageois |
| `guards.ts` | gardes : places aux tours et au poste de garde, équipement confié (`StructState.kits`, une entrée par place), caractéristiques, combat, mise hors de combat jusqu'à 6 h. `VillagerState.place` et `down` sont facultatifs : la version de sauvegarde ne change pas |
| `posts.ts` | postes de travail : groupes de parcelles (recalculés, jamais sauvés), production choisie (`StructState.task`), travail des champs, ce qui bloque |
| `ouvrage.ts` | bâtiments de production vus du joueur : étal (`BuildDef.stall`, marchand désigné par `-sid` dans `npc.ts`, stock dans `shops['etal:<sid>']`) et coup de main (`StructState.helped`, dernier jour travaillé ; `seances`, séances faites ce jour-là, un bit chacune). Champs facultatifs : la version de sauvegarde ne change pas |
| `orders.ts` | commandes d'artisanat confiées aux villageois (`StructState.orders`) : avancées par `runOrders` à chaque pas d'horloge, d'après les heures de jour écoulées |
| `mason.ts` | maçon : ordre des chantiers du monde, transport depuis les coffres, achèvement (`finish` dans `build.ts`) |
| `priest.ts` | prêtre : soins à chaque image autour des chapelles tenues ; rien de plus dans la sauvegarde |
| `bells.ts` | cloche d'une chapelle (`StructState.bell`, facultatif : la version de sauvegarde ne change pas) : soins renforcés, bonus de village lus par `villagers.ts`, `posts.ts` et `build.ts` |
| `autel.ts` | autels : place et solidité de celui d'une quête, siège, vague ; accès à celui du domaine. L'état d'un autel de quête vit dans `QuestState.autel`, celui du domaine est une construction (`out` : éteint) |
| `entraide.ts` | demandes du maçon : `help` cherche qui peut fournir ce qui manque (lecture seule, sert aussi à la fiche du poste), `rally` passe les commandes et fait travailler les postes du dehors, chaque heure de jour. Rien n'est sauvé, sauf `OrderState.by` et le réglage `StructState.task`, facultatifs |
| `dynamite.ts` | case de montagne ouverte pour de bon : `priv.mined`, facultatif (la version de sauvegarde ne change pas), rejoué après la génération et envoyé aux invités (`Image.m`) |
| `save.ts` | format de sauvegarde et validation |
| `docs.ts` | coupe une sauvegarde en un personnage et un monde, remet un personnage dans un monde |
| `logis.ts` | intérieur du Logis : carte rattachée au personnage, la même dans tous ses mondes |
| `arene.ts` | arène : carte ronde refaite à chaque entrée, vagues, récompenses ; état dans `Sim.arena`, jamais sauvé |
| `words.ts` | directions des textes (`{au:gue}`), traduites selon la place des lieux dans ce monde |

## Flux d'une image

`update(dt, input)` : joueur, attaque ou récolte, statuts, zones, créatures, projectiles, tours, PNJ et villageois, objets au sol, artisanat, besoins, recharges, puis horloge. Le jeu n'a pas de pause : fenêtres et menu laissent tourner le temps. Chaque heure de jeu franchie appelle `onHour` (repousse, cultures, météo, villageois à 6 h, raid à 18 h et 22 h), y compris quand on dort ou qu'on est sous terre. `changed` est regroupé en un seul événement par image.

Performance : une collision est une lecture de tableau. Seules les créatures à moins de 30 tuiles sont simulées. Tous les poursuivants partagent un champ de distances de 45 x 45 cases, recalculé à la demande. `npm test` échoue au-delà de 2 ms par image en moyenne.

Ce qui est gardé en mémoire pour ne pas être refait : les coins de la dernière case de bruit (`fbm`), le coût de chaque case pendant le tracé des chemins (`carvePaths`), la liste des recettes tant que son contenu ne change pas (`Panels`), le dernier texte de chaque élément de l'affichage (`Hud.set`). Aucun de ces raccourcis ne doit changer un résultat : la sauvegarde ne garde que la graine et les écarts, une génération différente casserait les parties existantes. `dist/index.html` est minifié ; pour lire un profil, retirer `minify` dans `build.mjs`.

## Génération

Relief, humidité et température donnent tuiles et biomes, puis rivières avec gués, mare de départ, lieux posés sur terrain aplani. `ring` donne la distance au départ ; la direction vient de la graine : `seek` compare 28 directions tirées au sort et garde celle dont le terrain ressemble le plus au lieu. `GameState.gen` retient la version du placement : 1 pour les mondes d'avant (angle fixe des fiches, disposition inchangée), 2 pour ceux dont la direction suit la graine, 3 pour les nouveaux, où les villages s'écartent du départ. `tests/anciennes/mondes-v1.json` et `mondes-v2.json` figent les placements 1 et 2. Changer ce placement demande une version de plus, jamais une retouche : `tests/anciennes/mondes-v1.json` le vérifie. Un texte ne dit donc jamais « à l'est » en dur, il écrit `{au:gue}` ou `{au:balme_renards:gue}` (depuis un autre lieu). Un Dijkstra unique depuis le départ relie lieux, PNJ et grottes : tout est atteignable par construction, l'eau devient pont, la montagne est percée. Un nœud a pour identifiant sa case (`nid = y * largeur + x`). Les grottes sont refaites à l'identique depuis `graine + id + étage`.

## Formules

- Temps : 1 h de jeu = 35 s, 1 jour = 14 min, saison = 4 jours.
- Niveau suivant : `(120 + 15 n (n - 1)) x (1 + 0,06 (n - 5))`, dans `core/xp.ts` avec tous les gains ; pratique suivante, plafond 30 : `U(1) = 20, U(n+1) = U(n) + 12 n` en mêlée, tir et magie ; pour les métiers, même début puis `+ 60` par niveau à partir du cinquième. Les gains des métiers passent par `gainWork` (gestes) et `gainCraft` (recettes), jamais par `gainProf` seul, sauf chasse et commerce.
- Vie `72 + 6 Vit + 8 (niv - 1)`, endurance `78 + 2 Vit`, mana `20 + 4 Int + 2 (niv - 1)`, charge `60 + 3 For`.
- Bonus de dégâts : mêlée 1,3 % par Force, tir 1,3 % par Dextérité, sorts 1,5 % par Intelligence.
- Force d'une compétence : `(DPS + min(DPS ; attribut)) x SKILL_K x bonus` (`skillForce`, `hitRange`, `sim/combat.ts`), +1 % par rang de Grimoire tenu en main 1. Détail dans `GDD.md`, « Combat ».
- Réduction : armure du joueur et de ses gardes en millièmes, 80 % au plus (`taken`, `src/core/damage.ts`) ; créatures et résistances : `100 / (100 + R)`. Créatures : +10 % vie et +8 % dégâts par niveau au-dessus de leur base.
- Coup de récolte : `10 x puissance` avec outil, 5 à main nue, x bonus de récolte.
- Surcharge : vitesse pleine jusqu'à 100 % de la charge, 6 % à 150 %.
- Prix : achat `valeur x 1,35 x (1 - remise)`, vente `valeur x 0,45 x (1 + remise)`, toujours inférieure à l'achat ; remise max 35 %.
- Qualité d'artisanat : `0,84 + 0,02 par niveau + 0,05 par palier d'atelier + bonus`, bornée à 0,6..1,6.

- Rareté : `core/rarity.ts` (base, nombre et force des bonus, capacités, valeur, lignées). Base réelle = valeur x qualité x rareté, dans `baseMult`.

- Niveau d'une pièce : `sim/itemlevel.ts`, écrit dans `ItemStack.lvl` seulement s'il dépasse celui de la base.
- Mains : l'emplacement `arme` est la main 1, `bouclier` la main 2 (noms gardés pour les anciennes sauvegardes). `Sim.hand` dit quelle main agit pendant un coup ou une compétence ; `Derived.off` donne les chiffres de la main 2.
- Échelle : `core/scaling.ts` (`groupLevel`, `instanceRef` pour le niveau minimum d'un donjon, `groupMight`, `instanceGap`, `wildGap`). `Sim.mates` contient les niveaux des autres joueurs, vide en solo.
- Portes : `sim/gates.ts` écrit `MapIndex.shut`, qui n'arrête que le joueur.
- Son : aucune source en boucle hors musique. Eau, pluie et vent sont des notes isolées et espacées.

## Partie à plusieurs

Une `Sim` par joueur, toutes sur le même monde, chez l'hôte. Tout s'y décide. L'invité tient une copie (`Replique`, `src/net/replique.ts`) : ses lectures sont locales, ses actions partent à l'hôte, seuls ses pas sont prédits.

| Fichier | Rôle |
|---|---|
| `net/lien.ts` | canal de données, découpe des gros messages, nettoyage de ce qui arrive, paire en mémoire pour les tests |
| `net/vue.ts` | ce que l'hôte envoie à un invité : les écarts seulement, 15 fois par seconde pour ce qui bouge, toutes les 0,35 s pour le reste |
| `net/hote.ts`, `net/invite.ts` | les deux bouts de la partie : entrée, ordres, fiches, reprise |
| `net/hub.ts` | chez l'hôte, ceux qui ont passé le salon sans être encore en jeu ; il les confie à `Hote` au lancement |
| `net/salon.ts` | mise en relation WebRTC par le salon |
| `worker/index.ts` | salon Cloudflare, un Durable Object par code ; aucune donnée de jeu n'y passe |
| `ui/table.ts`, `ui/chat.ts` | ouvrir, rejoindre, quitter ; conversation |

- L'invité n'est jamais cru : l'hôte ne connaît que la liste d'actions `ACTIONS`, vérifie leurs arguments et refait chaque calcul. Une fiche apportée de chez soi est en revanche acceptée telle quelle, comme une sauvegarde.
- Le monde reste chez l'hôte. La fiche (personnage et logis) est renvoyée à son joueur toutes les 30 secondes, à chaque jour de jeu, sur demande et au départ.
- L'hôte et ses invités doivent avoir la même version du jeu (`__SEGNOU_VERSION__`, posée par `build.mjs`).
- Une liaison directe laisse chaque joueur connaître l'adresse IP des autres ; l'écran le dit.

## Sauvegarde

Manette : `src/ui/manette.ts` tient les réglages et transforme les boutons tenus en actions, sans toucher à la page ; `navigation.ts` mène le focus dans les fenêtres ; `aide.ts` dessine la liste des combinaisons. `main.ts` lit la manette à chaque image et la branche sur les mêmes actions que le clavier.

Écran au doigt : la page porte la classe `tactile` si le pointeur est un doigt, et `mobile` en plus si le petit côté fait 560 px ou moins (téléphone, debout ou couché). `mobile` allège l'affichage en jeu : suivi replié, cases vides cachées, quatre fenêtres sous « Plus ». `Hud.cale()` empile ce qui s'affiche en haut (suivi, vague, boss, bandeau, fiche, messages) pour que rien ne se recouvre. Une tablette garde l'affichage complet, avec les mêmes boutons ronds.

La simulation connaît une seule sauvegarde, complète : `save()` et `loadGame()`, aussi utilisée pour le fichier à télécharger. `docs.ts` la coupe en deux documents pour les emplacements du navigateur (`src/ui/saves.ts` : trois personnages, cinq mondes).

| Au personnage | Au monde | Au personnage, pour chaque monde (`Sejour`) |
|---|---|---|
| nom, apparence, niveau, sac, équipement, compétences, pratiques, réputation, rang, quêtes, décisions, Logis | graine, heure, saison, météo, constructions, coffres, villageois, carte découverte, boutiques, annonces, raids, difficulté | position, couche, lieux visités, maîtres vaincus, portes ouvertes, annonces remplies |

`joinSave` avec le monde où se trouve déjà le personnage redonne la partie à l'identique. Avec un autre monde, les quêtes en cours tombent, celles accomplies restent, `resumeStory` relance q01 ou q02 qui n'ont pas de donneur. Les compagnons et les assaillants de quête ne restent pas dans un monde quitté. Un monde qui sert à plusieurs personnages garde `hote`, le dernier à y avoir joué. Clés : `segnou.perso.<id>`, `segnou.monde.<id>`, `segnou.point.<id>` (sauvegarde demandée au menu), `segnou.courant`. Les clés d'avant (`segnou.auto`, `segnou.manuel`, `segnou.precedente`) sont converties une fois et laissées en place.

Temps de jeu réel : `played` (secondes) et `playedFrom`, dans `state` pour le monde et dans `player` pour le personnage. `frame` (`main.ts`) les avance, hors de la simulation ; `loadGame` les ajoute aux anciennes parties sans changer la version de sauvegarde.

Le Logis est une troisième carte, `state.logis`, avec son index `lix`. `state.map` vaut `world`, `logis` ou un étage de grotte ; `atHome` dit si l'on peut bâtir. Bâtir, ranger et produire agissent sur la carte où l'on se trouve ; villageois, prestige, raids et tours ne regardent que `world`. L'arène en est une quatrième, éphémère (`kind: 'arene'`) : `enterMap` y mène, `Sim.arena.from` garde la carte de départ, et `serialize` écrit la partie comme si le joueur était à la porte, objets posés sur la piste compris. Les cultures du Logis avancent dans `onHour` par ajout, jamais d'après une date : changer d'horloge ne les fait ni reculer ni bondir.

JSON versionné (`version: 7` ajoute `ids`, `nom`, `gen`, `logis` et `sejours`; `logis.plan: 2` marque l'intérieur réduit, et `shrinkLogis` y replace une fois le contenu du premier, trois fois plus long et plus large ; la version 6 : `adoptArms` passe les points des anciens arbres d'armes dans la nature de l'arme, dans la limite du niveau, et rend le reste ; l'ancienne compétence de départ devient celle que porte l'arme ; la version 4 ajoutait les outils portés `player.tools` ; avant elle, `adoptTools` range le meilleur outil de chaque sorte et déplace le contenu de la case 14 ; la version 2 avait deux barres, `skillbar` et `hotbar`, réunies par `adoptBar` sans changer une touche ; la version 1, d'avant les spécialisations, est reprise : points rendus, choix d'arme et de voies proposés), racine `player` (dont `name`, `level`). Le monde est régénéré par la graine ; seuls sont écrits : nœuds entamés, nœuds supprimés, constructions, villageois, objets au sol, créatures, exploration en bits. En grotte, `priv.caves` garde les écarts de chaque étage et `cave` les créatures présentes. Environ 40 Ko en début de partie. Les champs ajoutés depuis (portes, niveau des pièces) sont complétés au chargement : un village déjà visité reste ouvert, une pièce des anciens garde son niveau 27. Le menu télécharge la partie dans un fichier, que l'écran de titre recharge. Toute modification de la génération ou du format demande d'augmenter `SAVE_VERSION`. `loadGame` lève une `Error` en français si le fichier est corrompu ou inconnu.

Un fichier importé peut venir d'un inconnu : `parse` (`save.ts`), seul passage de toutes les sauvegardes, retire `<`, `>` et `"` de toute valeur et écarte les clés qui en contiennent. Seuls restent tels quels les textes écrits par le joueur (son nom, celui du monde, ceux des coffres), que l'interface doit toujours passer par `esc`. Un nouveau texte libre s'ajoute à `LIBRE`.

Un donjon ajouté par une mise à jour peut occuper un terrain déjà bâti : `freeGround` rend constructions, chantiers et contenu au point de départ. Les objets rares et uniques d'avant les capacités en reçoivent une, toujours la même pour un même objet (`giftOld`). `ItemStack.eternel` marque l'arme de Mahaut, que `wear` n'use pas ; `fuse` transmet la marque. Dans une partie d'avant, `giftMahaut` retrouve l'arme (seule de son genre sans qualité ni bonus) ; le drapeau `armeMahaut`, propre au personnage, dit que c'est fait.

## Images des bâtiments

`build.mjs` embarque `assets/batiments/*.webp` et `assets/ressources/*.webp` en base64 (constantes `__BATIMENTS__` et `__RESSOURCES__`) : le jeu reste un seul fichier, lisible par double-clic. `render/maquettes.ts` décode une image à sa première apparition ; d'ici là, `structs.ts` dessine le repli. Le fond passe par le cache de `sprite()` (saison et usure comprises), les images mobiles sont copiées de la planche à chaque image affichée. Production des images : `docs/DIRECTION_ARTISTIQUE.md`, section 6.

## Vers un rendu 3D

Une tuile vaut 1 m et `dir` est en radians : la simulation ne change pas. Il faut écrire un second `IRenderer` qui associe chaque `sprite` (créature, nœud, construction) à un modèle glTF exporté de Blender, joue l'animation `anim` à l'instant `animT`, et place le tout en `(x, 0, y)`. Le relief visuel se déduit du type de tuile. `screenToWorld` devient un lancer de rayon sur le sol. Les événements `fx` et `sfx` restent les déclencheurs d'effets.

## Sacs et main 2

- `EquipSlot` `dos`, `ModKey` `sac`. `recalc` appelle `fitInv(p.inv, INV_SIZE + sac)` : le tableau grandit avec des cases vides et ne rétrécit qu'en recasant les piles. Une pile sans place garde une case en trop, rien n'est supprimé. `equipItem` et `unequip` refusent avant d'en arriver là.
- `itemMods` traite `sac` à part : base + supplément de rareté, sans multiplicateur de qualité.
- Main 2 : `min(1, HAND2 + main2Pct / 100)`. `ambidextrie` (« Double arme ») vit dans la page `armes` (`ARMES`, `core/skills.ts`), avec les types (`type_*`, lus par `typePct`) et les natures (`nature_*`). Le rang d'une nature fixe celui des quatre compétences de son arme (`natureRank`), recopié dans `player.skills` par `syncArm` : le combat et la barre ne connaissent que ces rangs-là. `natureLevel` donne le niveau demandé.
- Compétence portée par l'arme : une `PowerDef` avec `grip` (`data/armskills.ts`), jamais écrite dans l'exemplaire. `powersOf` la joint à `ItemStack.powers`, `powerRank` donne le rang ; tout code qui lit les capacités d'un objet passe par eux. `syncGrip` (`bar.ts`), appelé par `recalc`, met à jour la case de la barre quand l'arme change.
- Aucune nouvelle version de sauvegarde : une ancienne partie n'a pas de clé `dos` et garde 40 cases.
