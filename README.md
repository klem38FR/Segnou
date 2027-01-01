# Sègnou

**Jouer en ligne :** https://klem38fr.github.io/Segnou/

**Jouer à plusieurs (branche `multi`) :** https://segnou.klem38.workers.dev

JRPG médiéval de survie PvE, en 2D vue de dessus, seul ou entre amis, jouable dans un navigateur. Récolter, fabriquer, bâtir son domaine, explorer grottes et comptoirs, et s'élever jusqu'au rang de seigneur.

- Combat en temps réel, sans pause, au clavier et à la souris ou à la manette, toutes commandes modifiables.
- À plusieurs (branche `multi`, deux joueurs aujourd'hui, six à terme) : un joueur ouvre son monde, les autres le rejoignent par un code. Les échanges passent en direct de navigateur à navigateur ; un salon Cloudflare ne sert qu'à se trouver.
- Monde hybride : nature et grottes générées, villes et quêtes faites main.
- Une histoire en dix actes (38 quêtes), du niveau 1 au niveau 60, 28 quêtes uniques, des décisions, des panneaux d'annonces dans chaque village, et les doléances de tes propres villageois.
- Un monde qui suit le niveau du joueur (de -3 à +2), et 14 instances plus rudes (de -1 à +7, avec un niveau minimum de 30 à 70 pour les cinq grands donjons) : sous-boss, maître, coffres scellés.
- Des villages lointains gardés : il faut un niveau et un prestige pour en passer les portes, et l'histoire n'en dispense pas.
- 893 objets sur dix paliers, du niveau 1 au niveau 60, trois lignées d'armure, cinq raretés, bonus et capacités actives ou passives. Les bonus d'une pièce relèvent son niveau requis entre deux paliers. Un sac porté dans le dos agrandit l'inventaire de 4 à 30 cases.
- Deux mains libres : épée et bouclier, deux épées, épée et grimoire, ou une arme à deux mains.
- Départ avec un simple couteau, arme de prédilection offerte par Mahaut, au premier village, parmi 16 (17 familles en tout), puis deux spécialisations parmi 8 (niveaux 3 et 10) qui forment l'une des 28 classes. Pratiques qui progressent par l'usage.
- Domaine à développer : ateliers, cultures, villageois, défenses et raids.

Version : 0.1.0, prototype en développement. Cette liste décrit le périmètre visé ; `docs/PRODUCTION.md` fixe les critères de validation.

**Le nom.** D'après l'auteur du projet, « Sègnou » signifie « seigneur » en francoprovençal du Dauphiné nord-isérois. Cette étymologie n'est pas confirmée par une source écrite à ce stade.

## Lancer le jeu

Il faut [Node.js](https://nodejs.org) avec npm. L'environnement de développement utilise Node 22 ; la version minimale n'a pas été établie.

```bash
npm install
npm run build
```

Ouvrir ensuite `dist/index.html` dans un navigateur récent. Le jeu tient dans ce seul fichier.

| Commande | Rôle |
|---|---|
| `npm run check` | Vérifie les types de `src` |
| `npm test` | Lance les tests (`tests/run.ts`) ; `PART=1/4 npm test` n'en lance qu'un quart |
| `npm run test:multi` | Règles à plusieurs, dans la simulation |
| `npm run test:reseau` | Hôte et invités reliés en mémoire : copie du monde, reprises, débit |
| `npm run test:salon` | Deux vrais navigateurs, par le salon local (`wrangler dev`) |
| `npm run test:ui` | Interface dans un navigateur |
| `npm run build` | Assemble `dist/index.html` |

## Mettre le salon en ligne

`wrangler.jsonc` décrit le Worker `segnou` : il sert `dist/` et le salon (`/api/`). Construction : `npm run build`, déploiement : `npx wrangler deploy`. « Jouer à plusieurs » n'apparaît qu'à l'adresse du Worker, pas sur GitHub Pages. Les sauvegardes d'un navigateur sont propres à chaque adresse : pour passer de l'une à l'autre, exporter puis importer.

Quand deux réseaux refusent la liaison directe, il faut un relais TURN : poser les secrets `TURN_KEY_ID` et `TURN_KEY_API_TOKEN` dans le Worker, jamais dans le dépôt.

## Arborescence

```
src/core/types.ts    contrat commun à tous les pôles
src/data/            contenu : objets, recettes, quêtes, lieux, créatures
src/sim/             simulation, sans accès au DOM
src/render/          rendu 2D
src/audio/           musique (partitions, orchestre) et bruitages
src/ui/              interface
src/net/             partie à plusieurs : liaison, hôte, invité, salon
worker/              salon Cloudflare (mise en relation seulement)
src/main.ts          point d'entrée
src/index.html       page modèle
tests/               tests automatisés
docs/                documentation
.claude/agents/      fiches des six agents
assets/batiments/    images des bâtiments, rendues par tools/blender
assets/ressources/   images du chêne, du chêne ancien, du rocher et des cailloux, rendues de même
tools/blender/       modèles et rendu des bâtiments et ressources (Python, Blender)
build.mjs            assemblage en un seul fichier
```

| Document | Contenu |
|---|---|
| `docs/PRODUCTION.md` | Périmètre, jalons, backlog, risques, préparation Blender |
| `docs/PLAN_QA.md` | Stratégie de test, cas, modèle de rapport de bug |
| `docs/GDD.md` | Règles et systèmes de jeu |
| `docs/NARRATION.md` | Univers, personnages, quêtes |
| `docs/DIRECTION_ARTISTIQUE.md` | Direction visuelle et sonore |
| `docs/ARCHITECTURE.md` | Architecture technique |

## L'équipe d'agents

Six agents pour Claude Code, un par pôle, le lore et la QA :

| Agent | Métiers | Dossiers |
|---|---|---|
| `production` | Production Director, Producer | `docs/PRODUCTION.md`, `README.md`, `.claude/agents/` |
| `design` | Creative/Game Director, Game Designer, Level Designer, UX/UI Designer | `src/data/`, GDD |
| `lore` | Lore Master, Quest Designer, Dialogue Writer | `docs/LORE.md`, narration, `story.ts`, `quests.ts` |
| `image-son` | Art Director, artistes 2D et 3D, animation et effets, Technical Artist, audio | `src/render/`, `src/audio/`, direction artistique |
| `technologie` | Technical Director, programmeurs gameplay, moteur, IA, outils et interface (réseau hors périmètre) | `src/core/`, `src/sim/`, `src/ui/`, `src/main.ts`, build, architecture |
| `qa` | Lead QA, QA Tester | `tests/`, `docs/PLAN_QA.md` |

Ouvrir Claude Code à la racine du projet, puis demander en langage courant, ou citer un agent :

```
Utilise l'agent design pour ajouter une quête secondaire au premier comptoir.
@agent-technologie corrige BUG-012 et explique la cause.
@agent-qa vérifie la sauvegarde selon docs/PLAN_QA.md.
```

Pour toute une session : `claude --agent production`. Fonctionnement des agents : [documentation de Claude Code](https://code.claude.com/docs/en/sub-agents).

Enchaînement conseillé : `production` cadre, `design`, `technologie` et `image-son` réalisent chacun dans leurs dossiers, `qa` vérifie. Tout changement de `src/core/types.ts` suit la procédure de `docs/PRODUCTION.md`.
