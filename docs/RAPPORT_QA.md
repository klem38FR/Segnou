# Sègnou - Rapport QA

Date : 24 décembre 2026. Version : `package.json` 0.1.0, `dist/index.html` 702 Ko. Référence de l'attendu : `src/core/types.ts`, puis `docs/GDD.md`.

## 1. Verdict

| Commande | Résultat du dernier passage |
|---|---|
| `npm run check` | vert |
| `npm test` | vert, 138 542 vérifications |
| `npm run build` | vert |
| `npm run test:ui` (nouveau) | vert, 13 parcours, 101 vérifications |

Aucun défaut bloquant ou majeur connu ne reste ouvert dans le périmètre testé. Le début de partie est finissable avec les quatre classes. La campagne complète n'a pas été jouée : voir la partie 4.

## 2. Ce qui a été testé, et comment

Navigateur : Google Chrome sans affichage, sous Linux, piloté par Playwright, page ouverte en `file://`. « Entrées réelles » : clavier et souris envoyés au navigateur. « Situation préparée » : objets, position, niveau ou heure écrits dans l'état, puis action faite avec des entrées réelles.

| Domaine | Méthode | Résultat |
|---|---|---|
| Début de partie, 4 classes | Robot, entrées réelles, aucun objet ajouté. Il lit l'état du jeu pour trouver son chemin et ses cibles | Terminé 4 fois sur 4, voir partie 3 |
| Sac | Glisser, fusionner, double-clic, équiper, retirer, diviser, trier, jeter (bouton et glisser), barre rapide, consommer, infobulle, réparer | Passé après corrections |
| Coffre | Clic et glisser dans les deux sens, tout prendre, ranger, matériaux du coffre utilisés en construction | Passé après corrections |
| Artisanat | Quantité, file, annulation, recherche, défilement, avec une mise à jour toutes les 60 ms | Passé après corrections |
| Construction | Pose, murs en glissant, mur sur plancher, porte, moulin 3x3, refus, réparer, démolir | Passé |
| Personnage | Attributs, compétence apprise, placée et lancée, ordres en pause active, réapprentissage | Passé après corrections |
| Compétences | Les 28 actives lancées contre un ours, effet et recharge relevés | Passé |
| PNJ | Dialogue, contrat accepté puis abandonné, achat, vente, formation, auberge, voyage | Passé |
| Domaine | Rang, recrutement de deux villageois, affectation, renvoi | Passé |
| Carte, menu | Glisser, zoom, recentrer, volumes au clavier, copie, sauvegarde | Passé |
| Sauvegarde | Titre, rechargement, import tronqué puis valide, reprise en grotte, stockage refusé | Passé |
| Mort, victoire | Mort dehors et en grotte, sac repris, écran de victoire déclenché par son événement | Passé |
| Claviers | QWERTY et AZERTY simulés (`code` et `key` distincts), perte de focus, navigation avec Tab | Passé après corrections |
| Écrans | 390x844 tactile (manche, boutons, pose au doigt), 720x700, 1280x600, 1920x1080 | Passé après corrections |
| Grottes | Deux et trois étages, remontée, clé requise, télégraphe et barre de boss | Passé après corrections |
| Raid | Annonce à 18 h, attaque à 22 h, 3 loups, deux tours, pieux, récompense | Passé |
| Champs | Semer, arroser, récolter (croissance forcée ; la pousse réelle est vérifiée par `npm test`) | Passé |
| Climat, besoins | Pluie, brume, neige, automne, hiver, nuit, faim et soif basses | Passé après corrections |
| Rendu | Les 16 effets `fx`, 5 types de dégâts, `deviceScaleFactor` 2, `prefers-reduced-motion` | Passé après corrections |
| Textes | Lecture des captures, 0 cadratin dans `src`, `docs` et `tests`, accords de 55 noms d'objets générés | Passé après corrections |

Les cinq tests `QA-02`, `QA-03`, `QA-05`, `QA-06` et `QA-07` échouent sur le code d'avant correction. Sur l'ancienne page, 6 des 12 parcours d'interface alors écrits échouaient. `QA-08` et le parcours des jauges, ajoutés ensuite, n'ont pas été rejoués sur l'ancien code.

## 3. Début de partie

Durées du robot, bien plus rapide qu'un humain qui découvre. Difficulté normale.

| Classe (graine) | q01 finie | q03 prise | q03 rendue | Vie la plus basse | Morts | Première nuit |
|---|---|---|---|---|---|---|
| Guerrier (42) | moins de 40 s | 41 s | 119 s | 53 % | 0 | non atteinte |
| Mage (7) | moins de 40 s | 41 s | 201 s | 100 % | 0 | non atteinte |
| Rôdeur (99) | 33 s | 40 s | 358 s | 81 % | 0 | dormie sur la paillasse |
| Clerc (7) | 32 s | 42 s | 494 s | 62 % | 0 | dormie sur la paillasse |

Avant réglage, le guerrier avait rencontré cinq loups ensemble (26 % de vie) puis deux détrousseurs de niveau 4 (2 % de vie) le premier jour, au niveau 2 ou 3.

Réglages :
- Sous le niveau 5 et à moins de 45 m du départ, aucune créature au-dessus du niveau du joueur, et plus d'agressif ajouté dès que deux sont présents.
- La première quête dit dans le suivi quoi ramasser et comment. La quête des loups dit où et quand les chercher.

À savoir :
- Rester dehors la première nuit reste dangereux : avec une version intermédiaire, le guerrier est mort deux fois et le rôdeur deux fois. Dormir suffit à l'éviter.
- Trouver trois loups de jour peut prendre plusieurs minutes (le clerc en a cherché un pendant près de cinq). C'est la contrepartie des meutes réduites, à surveiller avec de vrais joueurs.
- Le corps à corps est nettement plus exposé que le tir et la magie face aux loups.

## 4. Ce qui n'a PAS été testé

- Aucun humain n'a joué : la clarté est jugée sur captures et textes, pas sur une vraie découverte.
- La campagne complète. La chaîne des onze quêtes et la victoire ne sont vérifiées qu'en simulation, objectifs forcés.
- Les combats de boss jusqu'au bout dans le navigateur, et leur difficulté. Seule Vieille-Griffe a été engagée.
- L'équilibrage au-delà du niveau 4, les rangs 2 à 5, les raids tardifs.
- Le son : aucune écoute. Seuls les réglages de volume ont été actionnés.
- Firefox, Safari, Windows, macOS, un vrai téléphone, un clavier AZERTY physique, les dispositions BÉPO et Dvorak.
- Une heure de jeu continue avec un grand domaine (cas UI-08) et un stockage réellement plein.
- L'accessibilité au-delà du clavier et du mouvement réduit (lecteur d'écran, contrastes).

## 5. Défauts

Gravités : voir `docs/PLAN_QA.md`. Tous les défauts « corrigés » ont été rejoués dans le navigateur ou en simulation, sauf mention.

| Id | Gravité | Système | Reproduction | Statut |
|---|---|---|---|---|
| QA-01 | Majeure | Sac | Glisser un objet vers la barre rapide : il était jeté au sol, la fenêtre recouvrait la barre | Corrigé |
| QA-02 | Majeure | Combat | Équiper une meilleure arme depuis le sac, frapper : l'ancienne revenait en main | Corrigé |
| QA-03 | Majeure | Artisanat | Deux ateliers en service, dont un éloigné, annuler : une autre fabrication était annulée | Corrigé |
| QA-04 | Majeure | Construction, artisanat | Matériaux dans un coffre proche : bouton de construction grisé et compteurs faux | Corrigé |
| QA-05 | Majeure | Récolte | Rôdeur ou mage, viser une ressource avec une bête derrière : il tirait au lieu de récolter | Corrigé |
| QA-06 | Majeure | Équilibrage | Guerrier de niveau 2 ou 3, premier jour : cinq loups ou deux détrousseurs | Corrigé |
| QA-07 | Mineure | Textes | « de Le Gué-Perdu », « or », « pièces d'or » et « deniers » mélangés, « 1 h ont passé », « Esprit requise » | Corrigé |
| QA-08 | Mineure | Mort | Mourir près d'un PNJ : E ouvrait le dialogue au lieu de rendre le sac | Corrigé |
| QA-09 | Majeure | Clavier | AZERTY : A faisait aller à gauche, W faisait monter | Corrigé |
| QA-10 | Majeure | Caméra | Grotte, près d'un bord : héros et boss cachés sous la minicarte et le suivi | Corrigé |
| QA-11 | Majeure | Interface | Barre de boss jamais affichée quand le boss visait le joueur | Corrigé |
| QA-12 | Majeure | Interface | Faim, soif, énergie ou chaleur sous 30 : jauges déplacées et coupées à gauche | Corrigé |
| QA-13 | Majeure | Sauvegarde | Nouvelle partie : la sauvegarde automatique de l'ancienne était écrasée sans avertir | Corrigé, « Partie précédente » au titre |
| QA-14 | Majeure | Pause active | Changer d'arme ou boire en pause était refusé, contre le GDD | Corrigé, l'ordre part à la reprise |
| QA-15 | Majeure | Écrans | 390x844 : boutons tactiles sur la barre rapide, consigne de pose illisible, suivi envahissant | Corrigé |
| QA-16 | Majeure | Écrans | 720x700 : colonnes « Pratiques » et « Bon à savoir » hors de la fenêtre | Corrigé |
| QA-17 | Mineure | Artisanat | Une mise à jour pendant la recherche faisait perdre la saisie ; défilement interrompu | Corrigé |
| QA-18 | Mineure | Sac | Jeter un objet hors de la fenêtre la fermait | Corrigé |
| QA-19 | Mineure | Son | Volumes enregistrés non appliqués au démarrage | Corrigé, non écouté |
| QA-20 | Mineure | Clavier | Garde tenue avec Ctrl puis W : l'onglet se fermait | Atténué : le navigateur demande confirmation (vérifié par rechargement, Ctrl tenu). C reste conseillé |
| QA-21 | Mineure | Interface | Curseurs de volume insensibles aux flèches, Tab n'entrait pas dans la fenêtre | Corrigé |
| QA-22 | Mineure | Raid | Deux messages au début, et « repoussé » même quand l'aube dispersait les assaillants | Corrigé |
| QA-23 | Mineure | Interface | Messages empilés sur les boutons d'une fenêtre, infobulle en double de la fiche | Corrigé |
| QA-24 | Mineure | Écrans | Création de personnage à 600 px de haut : « Commencer » hors de vue | Corrigé |
| QA-25 | Mineure | Rendu | Changement de carte : image figée environ 0,25 s | Corrigé, fondu de 0,35 s, sans animation si mouvement réduit |
| QA-26 | Mineure | Rendu | Mouvement réduit : pluie, neige et brume continuaient de défiler | Corrigé |
| QA-27 | Mineure | Rendu | Barre de progression des ateliers affichée à l'envers | Corrigé, non rejoué à l'image |
| QA-28 | Mineure | Options | Options enregistrées illisibles : le jeu ne démarrait pas | Corrigé |
| QA-29 | Mineure | Survie | Mourir en dormant affichait « Repos bien mérité » | Corrigé, non rejoué |
| QA-30 | Cosmétique | Interface | À 1280 de large, un message peut couvrir le bas du portrait d'un PNJ | Ouvert |
| QA-31 | Cosmétique | Rendu | Beaucoup de butin d'un coup : textes flottants superposés | Corrigé : les gains défilent l'un après l'autre |
| QA-32 | Mineure | Clavier | Disposition Dvorak : E est sur une touche de déplacement, donc inutilisable pour interagir | Contournable : la touche se change dans Menu, Touches. Non rejoué en Dvorak |

## 6. Performance

Conditions : version finale, Chrome sans affichage, machine virtuelle à 2 cœurs, 1280x720, zoom 44, 10 s de marche par scène, fenêtres fermées. « Calcul » est le temps JavaScript du rendu et de la simulation : il n'inclut pas le tracé final fait par le navigateur. « Intervalle » est l'écart réel entre deux images, plafonné à 60 par seconde.

| Scène | Calcul médian | Calcul p95 | Calcul max | Intervalle médian | Intervalle p95 |
|---|---|---|---|---|---|
| Campagne, jour | 0,6 ms | 2,5 ms | 9,9 ms | 16,7 ms | 16,8 ms |
| Ville, jour | 0,4 ms | 3,3 ms | 10,4 ms | 16,7 ms | 16,8 ms |
| Ville, nuit, torches | 1,0 ms | 2,7 ms | 8,3 ms | 16,7 ms | 16,8 ms |
| Campagne, nuit, pluie | 0,9 ms | 2,5 ms | 9,2 ms | 16,7 ms | 16,8 ms |
| Raid nocturne, 28 assaillants | 2,2 ms | 4,4 ms | 13,4 ms | 16,7 ms | 16,8 ms |
| Grotte | 0,6 ms | 1,7 ms | 3,1 ms | 16,7 ms | 16,7 ms |

Écran haute densité (`deviceScaleFactor` 2, rendu plafonné à 1,5), même machine, mesuré avant les dernières retouches : 60 images par seconde de jour, environ 30 pendant le raid (intervalle médian 33,3 ms). La limite est le tracé sans carte graphique, à revoir sur une vraie machine.

Mémoire, 5 minutes de marche et d'ouverture de fenêtres, après ramasse-miettes chaque minute : 5,4 - 5,9 - 6,0 - 6,0 - 6,0 - 6,2 Mo. Pas de fuite nette sur cette durée. Cette mesure ne compte pas les images gardées hors du tas JavaScript.

## 7. Rejouer

`npm run check && npm test && npm run build && npm run test:ui`. Le parcours d'interface prend environ une minute ; un filtre sur le nom est possible : `npm run test:ui -- grotte`. En cas d'échec, une capture est écrite dans `/tmp/segnou-ui`.

## Complément : couleurs, eau et refonte des classes (25 décembre 2026)

Les mesures de début de partie ci-dessus datent d'avant cette refonte, avec les anciennes classes. Elles n'ont pas été refaites avec un robot jouant de bout en bout dans le navigateur.

| Défaut ou demande | Gravité | Statut | Contrôle |
|---|---|---|---|
| Choisir une couleur à la création lançait la partie | Majeur | Corrigé | `test:ui` « création » |
| Les bêtes traversaient l'eau peu profonde | Mineur | Corrigé. Volants, spectres et dracs passent toujours | `npm test` « eau » |
| Refonte des classes | Demande | Fait | `npm test` « départ », « spécialisations », « compétences », « ancienne sauvegarde » ; `test:ui` « progression » |
| Armes : 16 familles, coups spéciaux, fourchettes, factures, apprentissage | Demande | Fait | `npm test` « dégâts », « armes », « apprendre », « factures » |
| Chantiers, rangement d'atelier, repères de quête, niveau au survol | Demande | Fait | `npm test` « chantiers », « repères » ; `test:ui` « chantier » |
| Équipement : formes, sept paliers, prérequis, trois lignées d'armure, bijoux, outils | Demande | Fait | `npm test` « équipement », « lignées », « outils » |
| Rareté unifiée, épique, 40 capacités d'objet | Demande | Fait | `npm test` « rareté », « capacités » ; `test:ui` « objet épique » |
| Butin sur bêtes et hostiles, coffres, quêtes, monde | Demande | Fait | `npm test` « butin » |
| Cinq donjons, adaptés depuis au niveau du joueur | Demande | Fait | `npm test` « donjons », « donjon de bout en bout » ; `test:ui` « donjon » |
| Instances au niveau du joueur et du groupe | Demande | Fait. Groupe : formule testée de 1 à 4, le jeu reste solo | `npm test` « instances » |
| Histoire en cinq actes, sous-boss, décisions | Demande | Fait | `npm test` « quêtes », « quêtes principales » ; `test:ui` « histoire » |
| Quêtes uniques et annonces périodiques variées | Demande | Fait | `npm test` « annonces » |
| Une base bâtie là où un donjon apparaît aurait été emmurée | Majeur | Corrigé avant livraison | `npm test` « ancienne partie » |

Instances : le banc oppose un personnage équipé en commun à son palier à chaque adversaire, sans esquive ni soin, à plusieurs niveaux. Un même maître demande un temps voisin du niveau 6 au niveau 35 (Connétable : 25 à 72 s ; Roi Creux : 46 à 152 s), plus long au niveau 50, où l'équipement ne progresse plus. Aucune instance ni l'histoire entière n'ont été jouées par une personne.

Équilibrage : `npm run equilibrage` compare les dégâts des 8 spécialisations et des 16 armes principales contre des cibles immobiles. C'est un ordre de grandeur. Les 28 classes n'ont pas été comparées en jeu réel, et la progression au-delà des premiers niveaux n'a pas été jouée par un humain.

## Lot du 26 décembre 2026

Mains libres, touches, échanges, ateliers, échelle extérieure et instances, portes gardées, icônes, ambiance, équipement jusqu'au niveau 60.

| Commande | Résultat |
|---|---|
| `npx tsx src/data/validate.ts` | 0 erreur, 837 objets, 514 recettes |
| `npm test` | vert, plus de 270 000 vérifications |
| `npm run test:ui` | vert, voir le nombre de parcours dans la sortie |

Mesuré par `npm run equilibrage` : les maîtres d'instance demandent environ un quart de temps en plus qu'avant à partir du niveau 14, et le Roi Creux demande autant de temps ou moins aux niveaux 50 et 60 qu'au niveau 35, avec l'équipement du palier.

Non vérifié : partie jouée par un humain, son écouté à l'oreille, Firefox, Safari et téléphone réel, équilibre des combinaisons de deux mains contre plusieurs ennemis, calcul de groupe à plusieurs joueurs réels (le jeu est solo).

### Pistolet-arbalète, Ambidextrie, sacs

`validate.ts` : 0 erreur, 893 objets, 553 recettes, 262 compétences. `npm test` : vert, 279 898 vérifications. `npm run test:ui` : vert, 25 parcours.

Dégâts par seconde sur une cible, fer, niveau 8 (`npm run equilibrage`) :

| Arme | Seule | Main 2 à 50 % | Main 2 à 100 % |
|---|---|---|---|
| Dague | 35 | 54 | 65 |
| Épée courte | 27 | 44 | 55 |
| Pistolet-arbalète | 23 | 38 | 47 |
| Baguette | 30 | 48 | 61 |

À comparer aux armes à deux mains du même banc : 25 à 41 sur une cible, 100 à 111 sur quatre. À surveiller : au rang 5, deux armes à une main dépassent nettement toute arme à deux mains sur une cible seule.

## Barre unique, roulade et touches

Navigateur : Chromium sans affichage, étiquettes AZERTY simulées.

| Commande | Résultat |
|---|---|
| `npm test` | vert, 280 459 vérifications |
| `npm run test:ui` | vert, 27 parcours, lancés par groupes |

Vérifié : ordre des cases, objets et compétences mêlés, clic droit de combat, reprise d'une sauvegarde de version 2, roulade, touches changées puis gardées après rechargement, demande de confirmation quand Ctrl est tenu. Non vérifié : Ctrl+W réel et verrou du clavier en plein écran, clavier AZERTY physique, Firefox et Safari.

## Page Armes, compétences portées et réinitialisation

Reprises vérifiées par `npm test` : une partie de version 4 ou 5 ne perd aucun point (nature de l'arme jusqu'au rang permis par le niveau, le reste rendu), la compétence de départ garde sa case, et la reprise n'a lieu qu'une fois. Une compétence de rang 12 ou 16 apprise trop tôt pour les nouveaux niveaux se referme, ses points restent. La réinitialisation rend tous les points sans toucher aux spécialisations, aux attributs ni aux recharges en cours.

Page Armes au plus haut permis au niveau 20 (nature 13, type 10), fer, coups simples et effets déclenchés (`npm run equilibrage`), dégâts par seconde :

| Arme | Points | 1 cible | 4 cibles |
|---|---|---|---|
| Épée courte x2 | 27 | 88 | 221 |
| Dague x2 | 27 | 96 | 195 |
| Épée courte | 22 | 45 | 113 |
| Épée à deux mains | 22 | 64 | 205 |
| Marteau à deux mains | 22 | 63 | 200 |
| Hache à deux mains | 22 | 84 | 220 |
| Faux | 22 | 50 | 200 |

Compétence portée, 1 cible, sans page Armes : coups simples seuls, puis avec la compétence du modèle courant, léger, lourd.

| Arme | Fer, niveau 8 | Royal, niveau 60 |
|---|---|---|
| Dague | 34 / 46 / 48 / 51 | 412 / 507 / 527 / 653 |
| Épée courte | 27 / 39 / 41 / 41 | 518 / 730 / 806 / 941 |
| Hachette de combat | 34 / 45 / 45 / 50 | 463 / 721 / 770 / 893 |
| Masse | 24 / 29 / 21 / 35 | 419 / 456 / 465 / 884 |
| Lance | 23 / 36 / 35 / 37 | 284 / 394 / 436 / 513 |
| Épée à deux mains | 32 / 42 / 45 / 48 | 557 / 839 / 945 / 1124 |
| Marteau à deux mains | 31 / 47 / 45 / 52 | 558 / 927 / 893 / 1178 |
| Hache à deux mains | 41 / 60 / 61 / 61 | 657 / 1070 / 1001 / 1252 |
| Faux | 27 / 37 / 40 / 44 | 463 / 601 / 681 / 874 |
| Griffes doubles | 30 / 39 / 38 / 40 | 388 / 477 / 463 / 593 |
| Arc | 29 / 40 / 40 / 48 | 683 / 954 / 991 / 1318 |
| Arbalète | 27 / 42 / 41 / 48 | 741 / 1074 / 1085 / 1247 |
| Pistolet-arbalète | 22 / 31 / 31 / 35 | 558 / 751 / 759 / 933 |
| Bâton de sorcier | 31 / 40 / 45 / 49 | 619 / 982 / 1095 / 1118 |
| Grimoire | 27 / 34 / 38 / 39 | 504 / 739 / 744 / 825 |
| Baguette | 30 / 37 / 38 / 43 | 552 / 802 / 839 / 955 |

Par rapport à la version précédente de la page, les spécialisations gagnent de 1 à 7 dégâts par seconde au niveau 6 et bougent de 6 au plus aux niveaux 12 et 18, sur une cible. Joué par le banc, pas par une personne ; Firefox, Safari et téléphone réel non testés.

## Arène

Banc `npm run equilibrage:arene` : un personnage équipé en qualité ordinaire au palier de son niveau avance et frappe, ou recule et tire, sans potion, garde ni esquive. Trois parties par ligne, arrêtées à la première chute. Ordre de grandeur.

| Niveau du joueur | Vagues remportées | Part du niveau gagnée par partie | Deniers par partie |
|---|---|---|---|
| 3 | 5 à 9 | 55 à 113 % | 56 à 104 |
| 8 | 6 à 8 | 40 à 61 % | 113 à 162 |
| 14 | 7 à 9 | 31 à 41 % | 192 à 253 |
| 22 | 4 à 8 | 12 à 16 % | 157 à 204 |
| 35 | 3 à 7 | 4 à 7 % | 134 à 239 |
| 50 | 2 à 6 | 3 à 6 % | 167 à 302 |
| 60 | 2 à 9 | - | 193 à 552 |

Relevé avec 24 troupes au lieu de 11. Corrigé au passage : une créature à courte vue (vipère) restait à sa herse tant que le joueur était à plus de 12 cases, et la vague ne finissait pas.

Non vérifié : partie jouée par un humain, calcul à plusieurs joueurs réels (le jeu est solo ; seul le niveau de groupe est testé).

## Maîtres de l'histoire

Chaque attaque des 14 maîtres (72 au total) est jouée par `npm test` depuis six places de la salle, avec 0,3 s de réaction environ : qui s'écarte et roule reçoit un coup au plus sur six, qui ne bouge pas est touché. Les dessins ont été relus en planches et en jeu, un maître à la fois, par captures. Aucun de ces combats n'a été joué par une personne : la lisibilité dans le feu de l'action et le plaisir restent à juger.

Banc `npm run equilibrage:boss` : combat complet dans la vraie salle, cinq potions, quatre parties par ligne. « Lit » s'écarte des zones après 0,3 s ; « ignore » n'en tient pas compte. Équipement commun du palier, sauf « Boutefeu relevé » : fiche de niveau 60 relevée en jeu, coups simples seuls, sans ses compétences. Victoires, durée moyenne, vie moyenne restant au maître. Ordre de grandeur, joué par un programme.

| Lieu | Niveau | Personnage | Lit | Ignore |
|---|---|---|---|---|
| balme_renards | 3 | guerre | 4/4, 21 s, 0 % | 4/4, 18 s, 0 % |
| balme_renards | 3 | chasse | 4/4, 20 s, 0 % | 4/4, 20 s, 0 % |
| balme_renards | 3 | givre | 4/4, 19 s, 0 % | 4/4, 18 s, 0 % |
| tour_guet | 4 | guerre | 4/4, 40 s, 0 % | 4/4, 29 s, 0 % |
| tour_guet | 4 | chasse | 4/4, 36 s, 0 % | 0/4, 27 s, 22 % |
| tour_guet | 4 | givre | 4/4, 31 s, 0 % | 0/4, 21 s, 30 % |
| cellier_metiers | 6 | guerre | 4/4, 43 s, 0 % | 0/4, 22 s, 36 % |
| cellier_metiers | 6 | chasse | 4/4, 46 s, 0 % | 0/4, 19 s, 43 % |
| cellier_metiers | 6 | givre | 4/4, 35 s, 0 % | 0/4, 15 s, 47 % |
| mine_sourde | 7 | guerre | 4/4, 48 s, 0 % | 0/4, 24 s, 21 % |
| mine_sourde | 7 | chasse | 4/4, 46 s, 0 % | 0/4, 22 s, 42 % |
| mine_sourde | 7 | givre | 4/4, 32 s, 0 % | 0/4, 18 s, 38 % |
| balme_coupejarrets | 9 | guerre | 2/4, 56 s, 17 % | 0/4, 22 s, 57 % |
| balme_coupejarrets | 9 | chasse | 3/4, 63 s, 10 % | 0/4, 14 s, 67 % |
| balme_coupejarrets | 9 | givre | 4/4, 53 s, 0 % | 0/4, 13 s, 68 % |
| moulin_noye | 11 | guerre | 2/4, 62 s, 2 % | 0/4, 18 s, 48 % |
| moulin_noye | 11 | chasse | 4/4, 46 s, 0 % | 0/4, 12 s, 61 % |
| moulin_noye | 11 | givre | 3/4, 44 s, 1 % | 0/4, 15 s, 63 % |
| prieure_muet | 13 | guerre | 4/4, 73 s, 0 % | 1/4, 31 s, 19 % |
| prieure_muet | 13 | chasse | 4/4, 51 s, 0 % | 0/4, 20 s, 50 % |
| prieure_muet | 13 | givre | 4/4, 34 s, 0 % | 0/4, 12 s, 61 % |
| gouffre_drac | 16 | guerre | 1/4, 76 s, 9 % | 0/4, 26 s, 55 % |
| gouffre_drac | 16 | chasse | 3/4, 115 s, 2 % | 0/4, 15 s, 78 % |
| gouffre_drac | 16 | givre | 4/4, 75 s, 0 % | 0/4, 9 s, 85 % |
| malebalme | 20 | guerre | 2/4, 121 s, 3 % | 0/4, 45 s, 49 % |
| malebalme | 20 | chasse | 4/4, 135 s, 0 % | 0/4, 36 s, 61 % |
| malebalme | 20 | givre | 4/4, 46 s, 0 % | 0/4, 26 s, 42 % |
| malebalme | 60 | guerre | 0/4, 129 s, 59 % | 0/4, 38 s, 80 % |
| malebalme | 60 | chasse | 0/4, 269 s, 44 % | 0/4, 18 s, 90 % |
| malebalme | 60 | givre | 4/4, 81 s, 0 % | 0/4, 11 s, 85 % |
| malebalme | 60 | Boutefeu relevé | 4/4, 75 s, 0 % | 4/4, 71 s, 0 % |
| bastion_sans_roi | 30 | guerre | 0/4, 66 s, 65 % | 0/4, 31 s, 80 % |
| bastion_sans_roi | 30 | chasse | 0/4, 53 s, 81 % | 0/4, 28 s, 85 % |
| bastion_sans_roi | 30 | givre | 4/4, 85 s, 0 % | 0/4, 22 s, 69 % |
| bastion_sans_roi | 60 | Boutefeu relevé | 4/4, 81 s, 0 % | 4/4, 73 s, 0 % |
| abbaye_veilleurs | 40 | guerre | 0/4, 55 s, 77 % | 0/4, 15 s, 83 % |
| abbaye_veilleurs | 40 | chasse | 0/4, 87 s, 56 % | 0/4, 15 s, 84 % |
| abbaye_veilleurs | 40 | givre | 0/4, 23 s, 66 % | 0/4, 10 s, 81 % |
| manoir_haute_brume | 50 | guerre | 0/4, 53 s, 72 % | 0/4, 29 s, 83 % |
| manoir_haute_brume | 50 | chasse | 0/4, 60 s, 80 % | 0/4, 22 s, 87 % |
| manoir_haute_brume | 50 | givre | 3/4, 76 s, 8 % | 0/4, 19 s, 75 % |
| manoir_haute_brume | 60 | Boutefeu relevé | 4/4, 64 s, 0 % | 4/4, 60 s, 0 % |
| tour_cartographe | 60 | guerre | 0/4, 68 s, 68 % | 0/4, 45 s, 73 % |
| tour_cartographe | 60 | chasse | 0/4, 175 s, 35 % | 0/4, 56 s, 73 % |
| tour_cartographe | 60 | givre | 0/4, 34 s, 64 % | 0/4, 13 s, 86 % |
| tour_cartographe | 60 | Boutefeu relevé | 4/4, 56 s, 0 % | 4/4, 45 s, 0 % |
| citadelle_creuse | 60 | guerre | 0/4, 44 s, 91 % | 0/4, 29 s, 92 % |
| citadelle_creuse | 60 | chasse | 0/4, 69 s, 92 % | 0/4, 27 s, 94 % |
| citadelle_creuse | 60 | givre | 0/4, 67 s, 55 % | 0/4, 16 s, 85 % |
| citadelle_creuse | 60 | Boutefeu relevé | 4/4, 269 s, 0 % | 1/4, 180 s, 19 % |

Les personnages en équipement commun perdent dans la plupart des grands donjons ; une mesure plus rapide, sans potion et sans le renfort de vie et de coups, donnait déjà le même résultat au Bastion, au Manoir et à la Citadelle (une victoire sur 36).
