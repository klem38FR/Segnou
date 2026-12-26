# Sègnou - Production

Document de pilotage. Le contrat technique est `src/core/types.ts` ; les règles de jeu sont dans `docs/GDD.md`. En cas d'écart, le contrat prime et l'écart se signale.

## 1. Périmètre de la v0.1

But : un prototype jouable de bout en bout, en 2D, solo, dans un navigateur, à partir d'un seul fichier `dist/index.html`.

| Domaine | Dans la v0.1 | Hors v0.1 |
|---|---|---|
| Monde | Carte extérieure générée par graine, 6 biomes, villes et comptoirs faits main, grottes à étages | Monde infini, plusieurs régions chargées à la volée |
| Survie | Faim, soif, énergie, chaleur, saisons, météo, cycle jour et nuit | Maladies longues, blessures par membre |
| Récolte, artisanat | Outils à puissance requise, ateliers, qualité, 16 pratiques progressant par l'usage | Chaînes automatisées complexes |
| Construction, domaine | Placement sur grille, stockage, cultures, villageois affectés à un poste, raids, rangs seigneuriaux | Terrassement, étages, diplomatie |
| Personnage | Arme de prédilection, 8 spécialisations, 28 classes, 5 attributs, arbres de compétences, équipement à affixes et raretés, durabilité | Éditeur de personnage avancé |
| Combat | Temps réel avec pause active, esquive, blocage, états, boss | Groupe de compagnons contrôlables, combat au tour par tour |
| Monde social | Quêtes principales et secondaires, contrats, commerce, entraînement, auberge, réputation | Romances, réactions en chaîne entre factions |
| Technique | Sauvegarde locale, clavier et souris | Multijoueur, mobile, manette, traductions, magasin en ligne |
| Image et son | Dessin et sons simples, lisibles | Modèles Blender, doublage, cinématiques |

« Dans la v0.1 » signifie prévu et permis par le contrat, pas livré. L'état réel s'établit par le plan QA.

Le métier Réseau reste sans activité tant que le jeu est solo.

## 2. Jalons

L'ordre est ferme, les dates ne sont pas fixées (voir section 7). Un jalon n'est franchi que si tous ses critères sont constatés.

### v0.1 - Prototype jouable
- `npm run check`, `npm test` et `npm run build` passent sur une installation propre.
- `dist/index.html` se lance par double-clic dans au moins deux navigateurs de moteurs différents, sans erreur de console.
- Parcours complet réalisé à la main : créer un personnage, récolter, fabriquer un outil, bâtir un atelier, dormir, prendre et rendre une quête, commercer, s'entraîner, vaincre un boss de grotte, repousser un raid, monter d'un rang.
- Sauvegarder, fermer, recharger : l'état est identique.
- Aucun bug bloquant ou critique ouvert ; tous les cas P1 du plan QA sont exécutés.

### v0.2 - Équilibrage et contenu
- La quête principale est terminée avec au moins 4 classes très différentes, au moins une fois en difficulté normale.
- Aucune boucle d'or ou d'expérience sans risque connue ; aucune recette, compétence ou quête inaccessible (contrôle automatisé des données).
- Chaque difficulté a été jouée ; les réglages modifiés sont consignés dans le GDD avec leur motif.
- Des personnes extérieures au projet ont joué sans aide, et leurs blocages sont relevés. Leur nombre est à fixer par l'utilisateur.
- Les règles de compatibilité des sauvegardes sont décidées et testées.

### v0.3 - Préparation Blender
- La voie graphique est choisie sur essai comparatif (section 3), décision validée par l'utilisateur.
- Un échantillon passe toute la chaîne : 1 personnage animé, 1 créature, 1 bâtiment, 1 arbre, de Blender au jeu.
- Conventions écrites : échelle 1 tuile = 1 m, orientation, origine, noms de fichiers identiques aux identifiants du contrat, budget de poids et de performance fondé sur la mesure de l'échantillon.
- Export reproductible par script, rendu actuel conservé en repli.

### v0.4 - Intégration graphique
- Chaque valeur de `CreatureSprite`, `StructSprite` et `NodeSprite` a sa ressource Blender ou un repli assumé.
- Aucune modification de `src/sim` causée par le changement de rendu.
- Budgets de la v0.3 tenus, mesures à l'appui.

### v0.5 - Finition et candidate à la diffusion
- Parcours d'accueil, options, accessibilité, mixage final.
- Licences de toutes les ressources consignées ; aucun bug bloquant, critique ou majeur ouvert.
- Mode de diffusion choisi par l'utilisateur.

## 3. Passage à Blender : les deux voies

Atout existant : le rendu est isolé derrière `IRenderer`. Une seconde réalisation peut donc remplacer la première sans toucher à la simulation. `drawIcon`, `drawCharacter` et `drawMap` sont à part et devront être traités séparément.

| | Voie A : modèles glTF affichés en 3D | Voie B : sprites pré-rendus |
|---|---|---|
| Principe | Export glTF depuis Blender, chargement par Three.js, caméra vue de dessus | Rendu d'images fixes par direction et par pose, dessinées sur le canvas actuel |
| Code | Nouveau moteur de rendu WebGL et une dépendance | Chargeur d'atlas dans le rendu actuel |
| Animation, orientation | Squelette, rotation continue | Nombre d'images = sprites x animations x directions x poses |
| Équipement, couleurs de `SpriteLook` | Pièces et matériaux échangeables | Calques ou masques de teinte à prévoir |
| Lumière | Dynamique | Figée dans l'image, sauf effet ajouté |
| Risque dominant | Performance et réécriture | Poids des images et combinatoire |

Ordre de grandeur de la voie B : le contrat compte 25 créatures et 5 animations. Avec 8 directions et 6 poses par animation (hypothèses, non décidées), cela fait 25 x 5 x 8 x 6 = 6 000 images, avant personnages, équipements et bâtiments.

Avis de production : commencer l'essai par la voie B, qui préserve le jeu 2D demandé et le rendu existant ; retenir A si l'équipement visible ou la rotation continue deviennent prioritaires. C'est un jugement, pas un résultat mesuré : l'essai de la v0.3 tranche.

### Faits externes vérifiés (consultés le 24/12/2026)
- Le module d'import et d'export glTF 2.0 du Khronos Group est livré avec Blender depuis la version 2.80 : https://github.com/KhronosGroup/glTF-Blender-IO
- Three.js fournit `GLTFLoader`, module additionnel pour glTF 2.0. Il rend notamment la scène et les animations, sait analyser un `ArrayBuffer` (`parse`, `parseAsync`) et exige un décodeur dédié pour les maillages compressés par Draco : https://threejs.org/docs/pages/GLTFLoader.html
- L'option « Transparent » de Blender rend le fond transparent, ce qu'il faut pour des sprites : https://docs.blender.org/manual/en/4.4/render/eevee/render_settings/film.html

### Non vérifié
- Le détail de ce que l'export glTF conserve (matériaux procéduraux, contraintes, clés de forme). La page du manuel existe mais son accès automatisé a été refusé : https://docs.blender.org/manual/en/latest/addons/scene_gltf2.html. À lire avant de modéliser.
- Le rendu par lot en ligne de commande, page repérée mais non lue : https://docs.blender.org/manual/en/4.5/advanced/command_line/arguments.html
- Le chargement de fichiers externes quand le jeu est ouvert par double-clic (`file://`). Les navigateurs peuvent le bloquer. L'incorporation des ressources dans le HTML, puis `GLTFLoader.parse`, est une piste à essayer ; sinon il faudra un serveur local ou un emballage de bureau.

## 4. Backlog priorisé

P1 : nécessaire au jalon. P2 : utile, reportable. P3 : à étudier. L'état n'est pas tenu ici pour la v0.1, dont les travaux sont en cours en parallèle.

| Id | Prio | Jalon | Tâche | Pôle | Critère d'acceptation |
|---|---|---|---|---|---|
| B01 | P1 | v0.1 | Contenu conforme au type `Content` | Design | `npm run check` passe, aucune référence orpheline |
| B02 | P1 | v0.1 | Simulation conforme à `IGame` | Technologie | Tests P1 du plan QA verts sans DOM |
| B03 | P1 | v0.1 | Rendu et audio conformes à `IRenderer` et `IAudio` | Image et son | Tous les sprites, `fx` et `SfxId` couverts |
| B04 | P1 | v0.1 | Interface et boucle principale | Intégrateur | Parcours complet jouable au clavier et à la souris |
| B05 | P1 | v0.1 | Sauvegarde et rechargement fidèles | Technologie | Cas SAV-01 à SAV-05 passés |
| B06 | P1 | v0.1 | Contrôle automatisé des données | QA | Identifiants, plans ASCII et prérequis validés par `npm test` |
| B07 | P1 | v0.1 | Trancher les questions ouvertes du contrat (section 5) | Technologie, Design | Réponse écrite dans le GDD ou l'architecture |
| B08 | P1 | v0.1 | Figer les versions des dépendances | Technologie | `package-lock.json` conservé, plus de version `*` |
| B09 | P1 | v0.2 | Passe d'équilibrage par classe et difficulté | Design, QA | Critères v0.2 |
| B10 | P1 | v0.2 | Stratégie de compatibilité des sauvegardes | Technologie | Une sauvegarde v0.1 est migrée ou refusée proprement |
| B11 | P2 | v0.2 | Vérification de types des tests | Technologie | `tests` couvert par `npm run check` (aujourd'hui seul `src` l'est) |
| B12 | P2 | v0.2 | Simulation automatique de parties pour l'économie | Technologie, Design | Rapport d'or, d'expérience et de ressources par jour de jeu |
| B13 | P2 | v0.2 | Touches configurables et options d'accessibilité | Technologie, Design | Réglages conservés après rechargement (touches : fait, accessibilité : à faire) |
| B14 | P2 | v0.2 | Vérification du vocabulaire francoprovençal | Design | Chaque terme sourcé ou marqué non confirmé |
| B15 | P1 | v0.3 | Essai comparatif des voies A et B | Image et son, Technologie | Même échantillon, mesures et décision écrites |
| B16 | P1 | v0.3 | Script d'export Blender et conventions | Image et son | Export rejoué à l'identique depuis les fichiers sources |
| B17 | P1 | v0.4 | Production des ressources Blender | Image et son | Critères v0.4 |
| B18 | P3 | après v0.5 | Manette, traductions, compagnons | À attribuer | Décision de l'utilisateur requise |

## 5. Questions ouvertes du contrat

`types.ts` ne précise pas ces points. À trancher dans le GDD ou `docs/ARCHITECTURE.md` si ce n'est pas déjà fait :

1. `castSkill` et `useItem` pendant la pause : effet immédiat, mis en file, ou refusé ? C'est le cœur de la pause active.
2. Que perd le joueur à la mort, et selon la difficulté ?
3. `cancelCraft` et `demolish` rendent-ils les matériaux, et combien ?
4. Quel est l'effet d'une surcharge (`weight` supérieur à `carry`) ?
5. Que devient une sauvegarde dont `version` est ancienne, ou un `json` corrompu ?
6. Le temps extérieur (cultures, raids, faim) avance-t-il quand le joueur est en grotte ?

## 6. Dépendances entre pôles

```
types.ts (Technologie)
  |-> Design        : src/data        -> CONTENT ----|
  |-> Technologie   : src/sim         -> IGame ------|-> Intégrateur : src/ui, src/main.ts -> dist -> QA
  |-> Image et son  : src/render, src/audio ---------|
Production : périmètre, priorités, arbitrages sur l'ensemble
```

- Design, simulation et rendu avancent en parallèle tant que le contrat ne bouge pas.
- L'interface dépend des trois ; la QA de bout en bout dépend de l'interface. Les tests de simulation peuvent commencer dès que `src/data` et `src/sim` compilent.
- Après la v0.1, `src/ui` et `src/main.ts` passent au pôle Technologie (UI Programmer), sur spécifications UX du pôle Design.

Changement de contrat :
1. Le demandeur décrit le besoin, le type proposé et les pôles touchés.
2. Technologie accepte ou propose une solution dans le contrat existant ; Production arbitre en cas de désaccord.
3. Technologie modifie `types.ts` ; chaque propriétaire adapte son dossier.
4. Les trois commandes repassent, l'effet sur les sauvegardes est noté.

## 7. Coût et durée

Aucun budget ni délai n'est chiffré : il n'existe ni historique de vitesse du projet, ni disponibilité connue de l'utilisateur, ni cahier des charges artistique. Un chiffre serait inventé. Pour en établir un, il faudra :
- l'effort réel consommé par la v0.1 et la v0.2 ;
- le temps mesuré pour produire l'échantillon Blender de la v0.3, multiplié par le nombre de ressources ;
- les choix de l'utilisateur sur la musique, les ressources tierces, les tests extérieurs et la diffusion.

## 8. Registre des risques

Probabilité et impact sont des appréciations qualitatives (F faible, M moyen, E élevé).

| Id | Risque | P | I | Prévention et réponse | Pôle |
|---|---|---|---|---|---|
| R1 | Périmètre trop large pour tout finir au même niveau | E | E | Une boucle complète d'abord, puis la profondeur ; toute extension passe par le backlog | Production |
| R2 | Écarts entre pôles travaillant en parallèle | E | E | Contrat unique, `npm run check`, intégration fréquente | Technologie |
| R3 | Sauvegarde infidèle : `Map` et `Uint8Array` ne survivent pas tels quels au JSON, et `world` et `map` doivent redevenir le même objet dehors | M | E | Conversion explicite, tests SAV | Technologie |
| R4 | Sauvegarde locale perdue, refusée ou trop volumineuse, en particulier en `file://` | M | E | Essai par navigateur, message d'échec, export et import en fichier | Technologie |
| R5 | Économie ou progression déséquilibrée | E | M | Contrôles de données, simulation automatique, essais par classe | Design |
| R6 | Joueur bloqué (outil perdu, affamé, enfermé, quête impossible) | M | E | Départ à mains nues possible, contrôle des prérequis, cas dédiés | Design, QA |
| R7 | Lenteur avec une grande carte, de nombreuses créatures ou constructions | M | M | Dessin du visible seul, mesures avant optimisation | Technologie, Image et son |
| R8 | Explosion du nombre ou du poids des images Blender | E si voie B | E | Échantillon et budget avant production en série | Image et son |
| R9 | Dépendances en version `*` : construction non reproductible | M | M | B08 | Technologie |
| R10 | Tests verts, mais jeu peu lisible ou peu plaisant | M | E | Essais manuels et joueurs extérieurs ; dire ce qui n'a pas été vu ni écouté | QA |
| R11 | Copie trop proche des jeux cités en référence | F | E | S'inspirer des mécaniques, créer noms, textes, images et sons propres | Design |
| R12 | Vocabulaire régional inexact | M | M | Sources, ou mention « non confirmé » | Design |

## 9. Décisions réservées à l'utilisateur

- Voie graphique A ou B à la fin de la v0.3.
- Toute sortie du cadre solo et 2D, dont le multijoueur.
- Tout achat ou usage de ressources tierces, le nombre de testeurs extérieurs et le mode de diffusion.
- Graphie et sens des termes francoprovençaux en l'absence de source écrite.

## 10. Conduite d'une itération

1. Production choisit les tâches du jalon et vérifie qu'aucun fichier n'a deux propriétaires.
2. Les pôles travaillent en parallèle dans leurs dossiers et lancent les trois commandes.
3. L'intégrateur assemble, la QA déroule les cas touchés et rend un verdict.
4. Production met à jour backlog et risques, puis présente à l'utilisateur ce qui est fait, non fait et incertain.
