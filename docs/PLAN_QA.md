# Sègnou - Plan QA

Référence de l'attendu : `src/core/types.ts`, puis `docs/GDD.md`. Si l'attendu n'est écrit nulle part, le cas ouvre une question ; il n'est ni passé ni échoué. Ce plan décrit ce qu'il faut tester : il ne dit pas que ces cas ont été exécutés.

## 1. Stratégie

| Niveau | Objet | Moyen | Quand |
|---|---|---|---|
| Types | Respect du contrat dans `src` | `npm run check` | À chaque modification |
| Données | Références, plans ASCII, prérequis, bornes | `npm test` | À chaque modification de `src/data` |
| Simulation | Règles via `IGame`, sans DOM, graine fixe | `npm test` | À chaque modification de `src/sim` ou `src/data` |
| Construction | Production de `dist/index.html` | `npm run build` | Avant chaque livraison |
| Application | Installation, hors connexion, mise à jour | `npm run test:pwa` | Après un changement de `src/sw.js`, `src/ui/pwa.ts` ou `build.mjs` |
| Bout en bout | Interface, rendu, son, parcours | `npm run test:ui` après le build, puis à la main | Avant chaque jalon |
| Exploration | Bornes, enchaînements imprévus, plaisir de jeu | Sessions avec un objectif noté | Avant chaque jalon |

Principes :
- Tout bug de simulation corrigé reçoit un test qui échouait avant la correction.
- `update` est appelé avec `dt` au plus égal à 0,1 ; une longue durée se simule par appels répétés.
- La graine fixe le monde. Le contrat ne garantit pas que les tirages en cours de partie (dégâts, butin) le soient aussi : tester des bornes, pas une valeur exacte, sauf garantie écrite dans l'architecture.
- `npm run check` ne couvre que `src` : les erreurs de types dans `tests` ne sont pas signalées à ce jour.

Verdict de jalon : favorable si les trois commandes passent, tous les P1 sont exécutés et passés, et aucun bug bloquant ou critique n'est ouvert. Tout cas non exécuté est cité.

## 2. Contrôles de cohérence des données

| Id | Contrôle | Prio |
|---|---|---|
| DAT-01 | Tout identifiant cité par recettes, butins, coûts, boutiques, quêtes, classes, `job`, graines, munitions et objets uniques existe | P1 |
| DAT-02 | Clé d'un dictionnaire = champ `id` ; aucun `id` en double dans les tableaux | P1 |
| DAT-03 | `min` <= `max`, probabilités entre 0 et 1, `stack` >= 1, coûts et temps positifs | P1 |
| DAT-04 | Depuis un inventaire de départ, chaque recette est atteignable : ressource, outil, station, apprentissage, sans cycle | P1 |
| DAT-05 | Chaque nœud a un outil obtenable dont `power` atteint `minPower`, ou `handAllowed` | P1 |
| DAT-06 | Plans de villes : caractères autorisés par LAYOUT, PNJ déclarés et atteignables, une case libre entre le puits et le panneau de quêtes | P1 |
| DAT-07 | Quêtes : donneur et receveur existent, `requires` sans cycle, objectifs réalisables | P1 |
| DAT-08 | Compétences : position unique par arbre, prérequis du même arbre, contenu complet selon le genre, améliorations compatibles avec leur active, 28 paires de classes couvertes | P1 |
| DAT-09 | Chaque boss de grotte existe avec `ai: 'boss'` ; chaque grotte a des ennemis valides | P1 |
| DAT-10 | Rangs continus, exigences et `villagerCap` non décroissants, quêtes requises existantes | P2 |
| DAT-11 | Aucun texte visible ne contient de cadratin, de demi-cadratin ou de texte provisoire | P3 |

## 3. Matrice de cas par système

Mode : A = automatisable par `IGame`, M = navigateur, A+M = les deux. « Voir GDD » : la valeur attendue doit être lue dans le GDD avant exécution.

### Survie
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| SUR-01 | Laisser passer plusieurs heures de jeu | Faim et soif baissent et restent entre 0 et 100 | A | P1 |
| SUR-02 | Consommer nourriture puis eau | Jauges relevées selon `use`, plafonnées à 100, une unité retirée | A | P1 |
| SUR-03 | Maintenir une jauge à 0 | Pénalité voir GDD, jamais de valeur `NaN` ni négative | A | P1 |
| SUR-04 | Neige ou nuit, avec puis sans source de chaleur et équipement chaud | La chaleur évolue dans le sens attendu | A | P1 |
| SUR-05 | `wait` puis `sleepInn` | Temps avancé, besoins cohérents, or débité pour l'auberge | A | P2 |
| SUR-06 | Mourir puis `respawn` | Événement `death`, retour au point `respawn`, `deaths` augmenté d'une unité, jeu contrôlable ; pertes voir GDD | A+M | P1 |
| SUR-07 | Laisser la faim, la soif, puis les deux tomber à 4 % ou moins ; manger, boire ; avec un chef et dans l'arène, sur ordinateur et téléphone | Alerte en très grand en haut, qui part dès que la jauge remonte, sans couvrir jauges, minicarte ni barre du chef, et qui laisse passer les clics | A | P1 |

### Récolte
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| REC-01 | Récolter avec le bon outil | PV du nœud réduits, butin dans les bornes de `drops`, expérience de pratique gagnée | A | P1 |
| REC-02 | Mauvais outil ou puissance insuffisante | Aucun butin, message explicite, nœud intact | A | P1 |
| REC-03 | Mains nues sur un nœud `handAllowed` ou `tool: null` | Récolte possible | A | P1 |
| REC-04 | Épuiser un nœud, attendre `respawnDays` | Absent puis de retour, pas de réapparition sur une construction | A | P1 |
| REC-05 | User l'outil jusqu'à 0 de durabilité | Comportement voir GDD, sans outil fantôme en barre rapide | A | P2 |
| REC-06 | Pêcher, puiser de l'eau, planter hors saison | Règles de `NodeDef`, d'`interact` et de `CropDef.seasons` respectées | A | P2 |

### Inventaire
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| INV-01 | Ramasser au-delà de `stack` | Nouvelle pile créée, quantité totale exacte | A | P1 |
| INV-02 | Ramasser sac plein | Objet au sol ou refus, jamais perdu | A | P1 |
| INV-03 | Déplacer, diviser, trier | Quantité totale conservée ; affixes, qualité et durabilité intacts | A | P1 |
| INV-04 | Équiper, échanger, retirer, y compris arme à deux mains et bouclier | Emplacements cohérents, `derived` recalculé, aucun doublon | A | P1 |
| INV-05 | Équiper sans le niveau ou l'attribut requis | Refus motivé | A | P1 |
| INV-06 | Transférer vers un coffre plein, puis démolir un coffre rempli | Aucun objet dupliqué ni perdu sans avertissement | A | P1 |
| INV-07 | Dépasser la charge maximale | Effet voir GDD, revient à la normale une fois allégé | A | P2 |
| INV-08 | Indices invalides, emplacement vide, quantité 0 ou négative | Refus, état inchangé | A | P2 |
| INV-09 | Trier et filtrer un coffre, l'inventaire de base, le sac porté | Seul l'espace choisi change, contenu intact ; le filtre estompe sans déplacer | A | P1 |
| INV-10 | « Trier tout » avec un sac porté, plein ou non, puis sans sac | Le sac se remplit d'abord, par les piles les plus lourdes sauf autre ordre choisi, l'inventaire de base prend le reste, contenu intact | A | P1 |

### Artisanat
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| ART-01 | Fabriquer avec matériaux et station | Matériaux retirés une seule fois, objet produit après `time` | A | P1 |
| ART-02 | Matériaux, station, pratique ou recette manquants | `canCraft` donne chaque raison, `craft` refuse, rien n'est retiré | A | P1 |
| ART-03 | Matériaux répartis entre sac et coffre à moins de 10 tuiles de l'atelier, puis au-delà | Pris en compte, puis ignorés | A | P1 |
| ART-04 | Annuler une file, sac plein à la livraison | Restitution voir GDD, aucun gain net de ressources | A | P1 |
| ART-05 | Apprendre une recette par livre, deux fois | Apprise une fois ; second usage traité sans perte inexpliquée | A | P2 |
| ART-06 | Fabriquer un objet de qualité, le réparer | Qualité entre 0,6 et 1,6, durabilité restaurée sans dépasser le maximum | A | P2 |
| ART-07 | Ouvrir l'artisanat, passer de « Par niveau requis » à « Par ordre alphabétique », rouvrir | Par niveau puis nom au départ, dans chaque onglet ; choix gardé | A | P2 |
| ART-08 | Nouvelle partie : ouvrir Construction et Artisanat, cocher « Seulement les plans débloqués », puis passer aux niveaux 2 et 3 | Niveau 1 : feu de camp et paillasse, hache, pioche et viande rôtie. Niveau 2 : établi et coffre, planche. Le reste à partir du niveau 3 ; matériaux manquants sans effet sur la coche | A | P1 |

### Construction
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| CON-01 | Placer sur terrain libre | Structure à l'emplacement montré par l'aperçu, coût retiré une fois | A+M | P1 |
| CON-02 | Eau, mur, hors carte, chevauchement, sur le joueur | `canPlace` refuse avec motif, rien n'est retiré | A | P1 |
| CON-03 | Sol sous une structure, porte ouverte puis fermée | Superposition admise pour `floor`, collision conforme à l'état | A | P1 |
| CON-04 | `reqLevel` ou `reqRank` non atteint | Refus motivé | A | P1 |
| CON-05 | Planter, arroser, attendre, récolter | `growth` entre 0 et 1, récolte conforme à `yields` | A | P1 |
| CON-06 | Endommager, réparer, démolir en boucle | Aucun gain net de matériaux, prestige recalculé | A | P1 |
| CON-08 | Tourner palissade, portail et portes : à la pose, posés, en chantier, cernés | Emprise et collisions suivent le sens, rien n'est payé, refus motivé sans place | A | P1 |
| CON-07 | S'enfermer entre des murs | Le joueur garde un moyen d'en sortir | A+M | P2 |

### Villageois
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| VIL-01 | Recruter avec lits, or et place suffisants, puis sans | Accepté puis refusé avec motif ; `villagerCap` respecté | A | P1 |
| VIL-02 | Affecter à un poste, attendre un jour de jeu | Production conforme à `perDay`, besoins `needs` consommés | A | P1 |
| VIL-03 | Coffre plein ou besoins absents | Ni production gratuite, ni plantage | A | P1 |
| VIL-04 | Démolir le poste occupé, renvoyer un villageois | `job` libéré, aucune référence morte | A | P1 |
| VIL-05 | Privations prolongées | Humeur entre 0 et 100, effet voir GDD | A | P2 |
| VIL-06 | Affecter un villageois à une parcelle, passer plusieurs jours | Six parcelles semées, arrosées, récoltées et ressemées ; graines et récolte dans les coffres | A | P1 |
| VIL-07 | Sans graines, sans coffre, coffres pleins, hors saison | Le motif s'affiche sur la fiche du poste, aucune récolte perdue | A | P1 |
| VIL-07b | Culture demandée hors saison ou sans graines, puis de nouveau possible | Une autre culture de saison prend les parcelles libres, la fiche dit pourquoi ; la demande reprend à la récolte suivante | A | P1 |
| VIL-08 | Changer la production d'un atelier, sauvegarder, recharger | Choix gardé, matières prises, sortie conforme | A | P1 |
| VIL-09 | Laisser tourner un domaine 32 jours | Un cultivateur nourrit trois bouches, pas quatre | A | P2 |
| VIL-10 | Reprendre une partie d'avant avec villageois et cultures | Postes, humeurs, cultures et productions identiques | A | P1 |
| VIL-11 | Touche G près d'un poste, puis choisir villageois et production | Fiche ouverte, affectation visible en jeu | A | P1 |
| VIL-12 | Chaumière entourée d'ateliers, postes derrière elle et au champ, deux jours et deux nuits | Bâtiments contournés, portes franchies, jamais 2 s à marcher sur place | A | P1 |
| VIL-13 | Recharger une partie où un villageois est bloqué ou pris dans un mur | Il repart | A | P1 |
| VIL-14 | Passer l'aube avec assez de deniers, trop peu, puis de nouveau assez | Solde prélevée ; impayés à l'arrêt sans départ, signalés au poste ; reprise sans arriérés | A | P1 |
| VIL-15 | Commander une fabrication de loin et depuis un donjon, coffres à 50 puis 51 cases | Faite par le titulaire, matériaux pris jusqu'à 50 cases, objet dans le coffre le plus proche | A | P1 |
| VIL-16 | Commande sans niveau, sans matériaux, coffres pleins, poste vide, solde impayée, atelier démoli, sauvegarde | Motif affiché, rien de perdu ni de gratuit | A | P1 |
| VIL-17 | Poser des plans, garnir les coffres, affecter un maçon ; puis dormir, entrer au Logis, occuper la place | Matériaux portés de jour seulement, rien de perdu ni créé, chantier achevé, blocage annoncé | A | P1 |
| VIL-17b | Plan posé sans planches, avec puis sans bois, menuisier et bûcheron en poste ; puis réglage « Se contenter des coffres », solde impayée, coffre à plus de 50 cases | Quantité juste commandée, bûches coupées si besoin, pas plus que la production habituelle, blocage annoncé | A | P1 |
| VIL-18 | Affecter des gardes au poste, à la tour de guet, à la tour à baliste | Un, deux et deux gardes ; au-delà, refus | A | P1 |
| VIL-19 | Confier un inventaire complet, puis une pièce trop haute, une arme à deux mains, un objet hors d'usage | Six cases ; refus motivés ; la pièce remplacée revient dans le sac | A | P1 |
| VIL-20 | Garde en combat, joueur au loin | Assaillants vaincus, gibier épargné, durabilité intacte | A | P1 |
| VIL-21 | Garde vaincu, sauvegarde, puis 6 h | Hors de combat, équipement au poste, rétabli au matin | A | P1 |
| VIL-22 | Démolir un bâtiment garni | Tout l'équipement rendu, garde au repos | A | P1 |
| VIL-23 | Ouvrir la liste d'un poste ou d'une garnison quand des villageois travaillent ou montent la garde | « quitte : » suivi du métier ou de « garde » ; rien pour ceux qui sont sans tâche | A | P2 |
| VIL-24 | Affecter un prêtre à la chapelle, blesser joueur, garde et créature alliée, dedans puis hors de portée | 1 % de vie par seconde en plus à 10 cases ou moins, rien au-delà ni sans solde | A | P1 |
| VIL-25 | Bâtir deux entrepôts, y verser ressources puis équipement, laisser travailler bûcheron et cultivateur, les remplir | Piles de 250, équipement et outils refusés ; dépôt au plus proche, puis au suivant, puis aux coffres | A | P1 |
| VIL-26 | Chaumière, maison longue et manoir, six villageois ; attendre la nuit, démolir une maison, recharger, reprendre une partie d'avant | Un lit chacun, répartis entre les maisons, jamais plus que de couchages ; relogés après démolition ; lits gardés | A | P1 |
| VIL-27 | Acheter et vendre à l'étal, puis sans colporteur, sans solde, de loin, après démolition | Échange au prix affiché ; sinon refus motivé, rien de perdu | A | P1 |
| VIL-28 | Travailler dans chaque bâtiment de production, deux fois le même jour, sans matières, affamé | Une journée de production dans le sac, une fois par jour ; refus motivés | A | P1 |
| VIL-29 | Suspendre chaque cloche dans la chapelle, la remplacer, la décrocher, démolir la chapelle | Soins 1,5, 2 puis 3 % ; récoltes, humeur et prestige en hausse ; l'ancienne cloche revient au sac, ou tombe au sol à la démolition | A | P1 |
| VIL-30 | Bâtir un arsenal au rang 1 puis 2, y verser équipement puis ressources, 1000 pièces, filtrer, fusionner sans armurier, avec, puis solde impayée | Refusé au rang 1 ; équipement seul accepté ; filtres exacts ; fusion réservée à l'armurier payé, résultat rangé sur place | A | P1 |
| VIL-31 | À l'arsenal : équiper par clic droit, glisser et mode « Équiper », deux mains, outil, sac trop petit, arsenal et sac pleins ; ranger une pièce portée ; de loin | Pièce remplacée rendue à la même place, aucune perte ni copie, refus motivés ; fenêtre lisible sur téléphone | A | P1 |
| VIL-32 | À l'autel, déposer et reprendre des deniers, à un puis deux joueurs ; passer l'aube caisse pleine, entamée, vide ; démolir l'autel | Caisse payée d'abord, puis le plus riche ; même compte sur les deux écrans ; jamais un denier créé ni perdu ; bourses du piédestal à jour | A | P1 |

### Combat
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| COM-01 | Attaquer dans la portée et l'arc, puis hors portée | Dégâts dans le premier cas seulement, intervalle respecté | A | P1 |
| COM-02 | Tir simple, puis munition élémentaire | Tir simple sans munition ; élémentaire : une par tir, 1 s de recharge, refus sans la bonne arme ; mur non traversé | A | P1 |
| COM-03 | Ouvrir sac, menu et dialogue avec ennemis et projectiles en vol | Le temps ne s'arrête jamais | A+M | P1 |
| COM-04 | À deux : ouvrir, rejoindre par code, se parler (T), relever un allié, quitter et revenir, couper l'hôte | Fiche gardée chez chacun, monde chez l'hôte, reprise sans perte (`npm run test:salon`) | A+M | P1 |
| COM-05 | Esquiver, bloquer, manquer d'endurance | Effet et coût voir GDD, impossible sans ressource | A | P1 |
| COM-06 | Appliquer chacun des 5 états | Durée et dégâts corrects, disparition à la fin, mort créditée | A | P1 |
| COM-07 | Tuer une créature | Expérience, or et butin une seule fois, compteur de quête augmenté | A | P1 |
| COM-20 | Bonus empilés, résistances de chaque famille, trois modes | Rendement décroissant, aucune immunité, une faiblesse à qui résiste beaucoup, vie paisible < normal < rude, fiche de la cible renseignée | A | P1 |
| COM-08 | Même combat à pas de 1/30 s et de 1/120 s | Résultats comparables, pas de dépendance nette à la fréquence d'images | A | P2 |
| COM-09 | Attirer un ennemi loin de son point d'attache | Il abandonne ou revient, sans rester coincé | A+M | P2 |
| COM-10 | Frapper, lancer une compétence de spécialisation (magique, physique, au tir, au bouclier) et une compétence de l'arme, avec une arme en état, hors d'usage, puis réparée | Compétence de spécialisation identique dans les trois cas ; coups réduits aux poings et compétence de l'arme refusée tant qu'elle est hors d'usage | A | P1 |
| COM-11 | Recevoir un coup physique, de feu, de givre et de poison avec 163, 800 puis 1000 d'armure ; viser une pièce plus riche en armure une fois 800 atteints | Physique : -16,3 %, puis -80 % au plus, sur un coup déjà adouci selon le niveau ; éléments : la moitié de cette part (-40 % au plus), multipliée par la résistance ; comparatif : écart d'armure nul et mention du plafond | A+M | P1 |

### Compétences et progression
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| CMP-01 | Gagner assez d'expérience pour plusieurs niveaux d'un coup | Tous les niveaux et points accordés, reliquat conservé | A | P1 |
| CMP-20 | Contrôle arithmétique de l'expérience (`npm run equilibrage:xp`) | Histoire suffisante jusqu'au niveau 10, 20 à 40 % de la progression après 20, trois quêtes uniques au moins par dizaine | A | P1 |
| CMP-02 | Apprendre sans points, niveau ou prérequis, ou au-delà de `maxRank` | Refus motivé, points inchangés | A | P1 |
| CMP-03 | Apprendre et utiliser les 262 compétences (`npm test`) | Effet conforme au type, mana ou endurance et recharge appliqués | A | P1 |
| CMP-04 | Relancer pendant la recharge ou sans ressource | Refus motivé, aucun coût | A | P1 |
| CMP-05 | Passif et amélioration temporaire | `derived` modifié une fois, retour à l'état initial à la fin | A | P1 |
| PNJ-BARBIER | Se faire refaire chez le barbier, puis envoyer une apparence inconnue | Apparence changée et sauvegardée, refus hors de portée, chez un autre PNJ ou hors des choix | A | P2 |
| CMP-06 | `respec` | Or débité, points rendus exactement, barre de compétences cohérente | A | P2 |
| CMP-07 | Réinitialiser une seule colonne (Armes, spécialisation 1 ou 2) | Points de cette colonne rendus exactement, les autres colonnes, auras et cases de barre intactes | A | P1 |
| CMP-08 | Réinitialiser les attributs dans Personnage, sans puis avec 120 deniers, blessé | Refus motivé puis tous les points rendus, compétences intactes, aucun soin gagné | A | P1 |

### Grottes
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| GRO-01 | Entrer, descendre à chaque étage, ressortir, pour chaque grotte | Carte valide, sortie accessible, retour près de l'entrée | A | P1 |
| GRO-02 | Générer chaque grotte sur au moins 50 graines | Départ, descente et boss toujours reliés | A | P1 |
| GRO-03 | Entrer sans l'objet `reqItem` | Refus motivé | A | P1 |
| GRO-04 | Boss : télégraphe, invocations, victoire | Dégâts limités à la zone annoncée, récompense et objectif validés une fois | A+M | P1 |
| GRO-04b | Maître : passer la moitié de la vie, sauvegarder en plein combat, reprendre une partie d'avant | Seconde phase annoncée une fois, attaques différentes, vie et phase retrouvées | A+M | P1 |
| GRO-04d | Maître : chaque attaque, en s'écartant puis sans bouger ; reflets, renforts | S'esquive, punit l'immobile ; reflets sans butin, dissipés avec leur maître ; renforts venus des bords, quatre au plus | A+M | P1 |
| GRO-04c | Générer la salle du maître de chaque lieu | Salle dégagée, coffres, indices et occupants atteignables | A | P1 |
| GRO-04d | Approcher puis examiner l'indice de chaque donjon | Objet propre au lieu, étoile et poussières avant l'examen, état changé et plus d'étoile après | A+M | P2 |
| GRO-05 | Avec et sans torche dans une carte `dark` | Visibilité différente, commandes lisibles | M | P2 |
| GRO-06 | Mourir ou recharger dans une grotte | Aucun blocage, monde extérieur conservé | A | P1 |

### Donjons, équipement et rareté

| Id | Action | Attendu | Mode | Priorité |
|---|---|---|---|---|
| DON-01 | Générer chaque étage sur 10 graines | Tout relié, un gardien ou un maître, deux coffres au moins, entrée sans créature | A | P1 |
| DON-02 | Monter sans vaincre le gardien ; ouvrir un coffre scellé | Refus avec message | A | P1 |
| DON-03 | Finir un donjon au niveau conseillé, sans tricher | Faisable, ni mur ni promenade | M | P1 |
| DON-04 | Entrer dans chaque instance aux niveaux 1, 7, 20 et 45 | Occupants au niveau du joueur, ou au minimum du donjon s'il est plus haut ; 7 de plus au maximum | A | P1 |
| DON-05 | Approcher et ouvrir la carte devant chaque grand donjon, puis entrer sous et au-dessus de son minimum | « Niveau 30+ » à « Niveau 70+ » en gras au-dessus du nom, vert, jaune, orange, rouge, violet ; avertissement en dessous, indexation au-dessus | A | P1 |
| HIS-00 | Regarder un personnage avant, pendant et après sa quête | Repère, nom coloré et point de carte seulement si une quête est disponible, en cours ou à rendre | A | P1 |
| HIS-00b | Lire les annonces de tous les panneaux, à tous les niveaux ; reprendre une partie avec une chasse à l'Abbé sans visage affichée, acceptée, puis accomplie | Aucun adversaire de l'histoire proposé ; chasse remplacée si elle n'est pas faite, payée si elle l'est | A | P1 |
| HIS-00c | Relever les cinq panneaux le même jour, avec des annonces déjà acceptées | Aucune cible, aucun objet demandé deux fois | A | P1 |
| HIS-01 | Dérouler toute l'histoire, chaque décision | Aucun blocage, victoire à la dernière quête | A | P1 |
| HIS-02b | Laisser tomber l'autel d'une annonce, puis celui d'une quête de l'histoire | Annonce échouée sans paie ; la quête de l'histoire se retente après s'être éloigné | A | P1 |
| HIS-02 | Vaincre un maître avant l'heure, fuir un assaut, sauvegarder au milieu | L'étape compte dans n'importe quel ordre, ou dès qu'elle s'ouvre si le récit en impose une autre avant ; la vague repart de zéro ou se retrouve | A | P1 |
| HIS-03 | Arriver à chaque palier sous le niveau, puis au niveau | Pause annoncée une fois, reprise signalée, donneur indiqué | A | P1 |
| ANN-02 | Rendre une annonce au panneau, puis au destinataire affiché | Refus, puis paiement ; jamais un personnage de l'histoire | A | P1 |
| ANN-04 | Lire les panneaux et les doléances sur 24 jours, villes gardées fermées puis ouvertes | Aucune affaire vers une ville fermée ; elles reviennent une fois la porte ouverte | A | P1 |
| POR-01 | Se présenter devant chaque ville gardée : niveau seul, prestige seul, les deux ; avec chaque quête en cours | Seuls les deux ouvrent, la porte reste ouverte ensuite ; le garde dit la consigne, pas les chiffres du joueur | A | P1 |
| ANN-03 | Doléances sur 24 jours, renvoi du signataire, sauvegarde | Trois par jour, rendues au bon villageois, reprises par un autre | A | P1 |
| ANN-01 | Lire toutes les annonces de 30 jours à 5 niveaux | Faisables, françaises, payées sans excès | A | P2 |
| EQU-01 | Porter une pièce sans le niveau ou l'attribut | Refus avec message | A | P1 |
| EQU-02 | Tirer chaque objet à chaque rareté | Nombre de bonus et de capacités conforme, bonus dans la lignée | A | P1 |
| EQU-03 | Lancer ou déclencher chaque capacité | Effet visible, recharge respectée, pas de cumul | A | P1 |

### Monde et exploration
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| MON-01 | Créer deux mondes de même graine, puis de graines différentes | Tuiles identiques, puis différentes | A | P1 |
| MON-02 | Sur au moins 50 graines, chercher un chemin du départ vers chaque lieu | Tous accessibles, départ praticable et ressources de base proches | A | P1 |
| MON-05 | Régénérer un monde d'avant la version 2 du placement | Terrain et lieux identiques | A | P1 |
| MON-06 | Comparer les villages sur 14 graines, lire les directions des quêtes | Direction variable, ordre des distances gardé, textes justes | A | P1 |
| MON-03 | Explorer et ouvrir la carte | Zones et lieux découverts, conservés après rechargement | A+M | P2 |
| MON-04 | Voyager par un PNJ `travel` | Destination correcte, or débité, refus sans fonds | A | P2 |

### Quêtes
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| QUE-01 | Accepter, réaliser, rendre, pour chaque type d'objectif | `active`, `prete`, `finie` ; récompense unique | A | P1 |
| QUE-10 | Relire au journal une quête prise il y a longtemps | Récit du donneur, consigne, étapes faites avec ce qu'elles ont appris ; `validate.ts` refuse un lieu, une personne ou un objet non nommé | A+M | P1 |
| QUE-02 | Quête de collecte : perdre les objets avant la remise | N'est plus `prete` ou remise refusée ; objets consommés à la remise | A | P1 |
| QUE-03 | Prérequis ou niveau manquant | Quête non proposée ou refusée | A | P1 |
| QUE-04 | Objectif déjà rempli avant acceptation (niveau, rang, visite, objet) | Aucun blocage, règle voir GDD | A | P1 |
| QUE-05 | Abandonner puis reprendre | Pas de récompense ni d'objet dupliqué | A | P2 |
| QUE-06 | Contrats générés sur plusieurs jours | Réalisables, récompenses bornées, texte complet | A+M | P2 |
| QUE-07 | Quête principale entière | Terminable, événement `victory` voir GDD | A+M | P1 |

### Commerce
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| CMR-01 | Acheter puis vendre | Or et objets exacts, stock mis à jour | A | P1 |
| CMR-02 | Fonds insuffisants, sac plein, catégorie non achetée, quantité excessive | Refus motivé, état inchangé | A | P1 |
| CMR-03 | Acheter et revendre avec `pricePct`, Commerce et réputation au maximum | Jamais de profit immédiat, prix jamais nul ou négatif | A | P1 |
| CMR-04 | Vendre un objet de quête ou équipé | Règle voir GDD, pas de blocage de quête | A | P2 |
| CMR-05 | Changer de jour, recharger la partie | Renouvellement conforme, pas de renouvellement gratuit par rechargement | A | P2 |
| CMR-06 | Vente groupée : pièces plus faibles, protégées, uniques, de quête | Liste, total et or exacts, refus en bloc sans rien perdre | A | P1 |
| CMR-07 | Démanteler à l'atelier, loin de l'atelier, une pièce achetée | Moitié des matériaux au plus, refus motivés | A | P1 |
| CMR-08 | Fusionner trois pièces, revendre le résultat | Puissance dans la fourchette, jamais mieux que le meilleur butin, aucun gain d'or | A | P1 |

### Entraînement
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| ENT-01 | S'entraîner avec assez d'or | Niveau de pratique augmenté, prix affiché débité | A | P1 |
| ENT-02 | Atteindre `max`, manquer d'or, pratique non enseignée | Refus, or inchangé ; `trainPrice` nul si indisponible | A | P1 |
| ENT-03 | Progresser par l'usage | Gain cohérent, bonus `perLevel` reflété dans `derived` | A | P2 |

### Domaine et raids
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| RAI-01 | Atteindre `nextRaidDay` | Raid annoncé, ennemis hors des murs, `raidActive` vrai | A+M | P1 |
| RAI-02 | Vaincre tous les assaillants | Fin annoncée une fois, prochain raid planifié | A | P1 |
| RAI-03 | Base close, base vide, joueur en grotte ou endormi | Le raid se résout, pas de raid éternel | A | P1 |
| RAI-04 | Tours, pointes, murs et portes attaqués | Dégâts conformes à `tower` et `spikes`, structures destructibles | A | P1 |
| RAI-08 | Laisser l'autel du domaine s'éteindre, puis le réparer | Raid perdu, Village et Production fermés au neuf, rouverts après réparation, bâtiments gardés | A | P1 |
| RAI-05 | Mourir ou sauvegarder pendant un raid | État cohérent après retour ou rechargement | A | P1 |
| RAI-07 | Éclairer un côté du domaine, l'anneau proche, puis tout le tour | Apparition dans le noir seulement ; plus loin si l'anneau ou tout le domaine est éclairé ; les assaillants rejoignent quand même le domaine | A | P1 |
| RAI-06 | Monter de rang sans puis avec les conditions | Refus motivé puis titre, bonus et plafond de villageois mis à jour | A | P1 |
| RAI-07 | Prendre chaque rang un niveau trop tôt (5, 20, 35, 35, 50), puis au niveau dit ; reprendre une partie au rang acquis plus bas | Refus motivé puis titre ; rang acquis gardé | A | P1 |

### Sauvegarde
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| SAV-01 | `save`, `loadGame`, `save` sans avancer le temps | États équivalents, `Map` et `Uint8Array` restaurés dans leur type | A | P1 |
| SAV-02 | Sauvegarder dehors puis dans une grotte | Dehors `world === map` ; en grotte, les deux cartes sont conservées | A | P1 |
| SAV-03 | Sauvegarder en plein combat, file d'artisanat, quête, amélioration et culture en cours | Reprise sans perte ni doublon ; nouveaux identifiants sans collision | A | P1 |
| SAV-04 | JSON vide, tronqué ou de version inconnue | Erreur maîtrisée, sauvegarde existante non écrasée | A+M | P1 |
| SAV-05 | Fermer et rouvrir le navigateur, depuis `file://`, dans deux navigateurs | Partie retrouvée, ou échec clairement annoncé | M | P1 |
| SAV-07 | Reprendre une partie de la version 6, dehors puis sous terre | Rien de perdu, aucun Logis offert, anciennes clés intactes | A | P1 |
| SAV-08 | Emmener un personnage dans un autre monde, puis revenir | Sac et niveaux suivent, chaque monde retrouve son état, histoire jamais bloquée | A | P1 |
| SAV-09 | Deux personnages dans un même monde | Quêtes, position et Logis séparés, constructions communes | A | P1 |
| LOG-01 | Bâtir, ranger, cultiver, dormir dans le Logis, puis changer de monde | Même contenu partout, cultures sans recul ni bond | A | P1 |
| LOG-03 | Reprendre un Logis aménagé dans le premier intérieur, plus grand | Meubles, contenu et cultures replacés, le reste rendu à l'entrée, personnage à l'entrée | A | P1 |
| LOG-02 | Perdre le Logis, le rebâtir | Contenu gardé, inaccessible entre-temps | A | P1 |
| ARE-01 | Bâtir l'arène, enchaîner douze vagues, changer de niveau entre deux | 5x5, dès Tenancier ; nombre et niveau montent, niveau relu à chaque vague, séries dehors, donjon, meneur, +1 niveau par série (59, 59, 59, 60 au niveau 60) | A | P1 |
| ARE-04 | Dix vagues aux niveaux 2, 10, 25, 45 et 60, trois tirages | Troupes renouvelées, toutes les espèces d'une troupe présentes, loups, ours et hommes en lice à haut niveau | A | P1 |
| ARE-05 | Frapper, tirer, parer, encaisser et lancer une compétence dans l'arène, puis dehors | Aucune solidité perdue sur la piste, dehors : usure si le coup, le tir ou la parade porte, aucune pour la compétence ; endurance du personnage dépensée dans les deux cas | A | P1 |
| ARE-02 | Tomber, puis sortir en plein combat avec un objet posé sur la piste | Rien de perdu, retour devant la porte, objet retrouvé dehors | A | P1 |
| ARE-03 | Sauvegarder sur la piste, debout puis à terre, depuis le domaine et le Logis | Reprise devant la porte, sans perte ni doublon | A | P1 |
| ARE-06 | Remporter une vague, puis lire un livre qui donne de l'expérience sur la piste | Aucune expérience ; livre refusé et gardé | A | P1 |
| SAV-06 | Partie longue, stockage plein ou interdit | Message, la partie continue | M | P2 |

### Interface, rendu et son
| Id | Préparation et action | Attendu | Mode | Prio |
|---|---|---|---|---|
| UI-01 | Nouvelle partie, nom vide, très long ou contenant `<b>` | Validation claire, texte affiché tel quel, jamais interprété | M | P1 |
| UI-02 | Ouvrir et fermer chaque `PanelId` au clavier et à la souris | Aucun panneau bloqué, aucune attaque déclenchée par un clic d'interface | M | P1 |
| UI-03 | Interaction (E), barre mêlée (16 cases), R et outils portés, clic droit de combat, roulade, touches changées, deux mains à la souris | Chaque commande agit une fois, y compris sur clavier AZERTY | M | P1 |
| UI-10 | Jouer à la manette, du titre à un combat ; tous les menus, coffre, pose, combinaisons réassignées ; passer au clavier et revenir ; débrancher | Aucun bouton hors d'atteinte, étiquettes à jour, une combinaison ne déclenche pas ses touches seules, clavier rétabli au débranchement | A et M (manette réelle) | P1 |
| UI-04 | Perdre le focus touche enfoncée, puis revenir | Le personnage ne marche pas seul, pas de saut de temps | M | P1 |
| UI-05 | Redimensionner, zoom 24, 44 et 72, écran haute densité | Visée exacte, texte lisible, rien hors écran | M | P2 |
| UI-06 | Observer jour, nuit, grotte, boss et raid | Joueur, ennemis et zones de danger distinguables sans se fier à la seule couleur | M | P2 |
| UI-07 | Premier geste, volumes à 0 puis à 100 %, à la souris, au clavier et à la manette | Son activé après le geste, musique et effets réglables séparément, bouton au bout de la jauge à 0 et à 100 %, silence complet à 0 % | M | P2 |
| UI-07b | Marcher en campagne, entrer en ville, dans une grotte, dans un donjon ; déclencher puis finir un combat | Un morceau par lieu ; le combat entre sans trou ni coupure, le calme revient après un accord de fin | M | P2 |
| UI-08 | Une heure de jeu avec grande base et raid, console ouverte | Aucune erreur, fluidité et mémoire relevées sur une machine décrite | M | P2 |
| UI-09 | Lire tous les panneaux en français | Pas d'identifiant technique, de coupure ni de faute visible | M | P3 |
| UI-11 | Se tenir sur un tapis, en haut, au milieu et en bas | Le tapis reste à plat sous le héros, jamais devant lui | A | P2 |

## 4. Gravité et priorité

| Gravité | Définition | Exemples |
|---|---|---|
| Bloquante | Le jeu ne démarre pas ou ne peut pas continuer | Écran vide, sauvegarde illisible |
| Critique | Perte de données, plantage, progression principale impossible, duplication illimitée | Coffre vidé, quête principale non rendable |
| Majeure | Un système ne remplit pas son rôle, contournement pénible | Compétence sans effet |
| Mineure | Gêne limitée, contournement simple | Message imprécis |
| Cosmétique | Défaut visuel ou textuel sans effet sur le jeu | Icône décalée |

La gravité décrit l'effet et revient à la QA. La priorité décrit l'ordre de correction et revient à la Production.

## 5. Modèle de rapport de bug

```markdown
### BUG-000 - [Système] Résumé : ce qui se passe, où, quand

- Gravité : bloquante | critique | majeure | mineure | cosmétique
- Fréquence : x fois sur y essais
- Cas lié : COM-03 (ou exploration)
- Version ou commit :
- Environnement : navigateur et version, système, taille de fenêtre, file:// ou serveur
- Partie : graine, classe, niveau, difficulté, jour et heure, carte

Préconditions :
- 

Étapes de reproduction :
1. 
2. 
3. 

Résultat observé :

Résultat attendu (et sa source : types.ts, GDD, architecture) :

Preuves : capture, message de console, sauvegarde jointe, test qui échoue

Contournement connu :

Hypothèse de cause (facultatif, à distinguer des faits) :
```

États : ouvert, reproduit, en correction, à vérifier, clos, refusé (avec motif), non reproductible (avec nombre d'essais). Seule la QA clôt, après avoir rejoué les étapes.

## 6. Compte rendu d'exécution

```markdown
Version : ... | Date : ... | Périmètre : ...
npm run check : ... | npm test : ... | npm run build : ...
| Cas | Résultat (passé, échoué, non exécuté, question ouverte) | Preuve ou bug |
Non couvert :
Verdict et motif :
```
