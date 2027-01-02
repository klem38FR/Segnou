# Direction artistique et sonore de Sègnou

## 1. Parti pris
**Vectoriel aplati, cerné d'encre**, entre tapisserie et enluminure. Tout est dessiné par le code, sauf les bâtiments, ateliers et meubles, et quatre ressources (chêne, chêne ancien, rocher, cailloux) : des images rendues sous Blender puis ramenées au même style (section 6), embarquées dans le HTML.
- Un seul cerne brun (`INK #2a1c19`), épaisseur 0,045 tuile.
- Trois valeurs par matière : ombre, ton, lumière. Pas de dégradé dans les sprites, sauf halos et lumière.
- Les ombres tirent vers le brun-violet, les lumières vers le crème. Jamais de gris neutre (`shade()`).
- Lisibilité avant détail : une silhouette doit se reconnaître à 32 px.

## 2. Palette (`DYE`, src/render/util.ts)
| Usage | Teinte |
|---|---|
| Garance (bannières, danger, literie) | `#a63a2e` |
| Guède (vêtements, départ) | `#3f5f82` |
| Ocre et laiton (ornements, quêtes) | `#c98f3a`, `#d9ad4e` |
| Quêtes : histoire, unique, annonce | `#ff6a13`, `#ffd34d`, `#e9d8ae` |
| Prairie (végétation) | `#5c7a3a` |
| Molasse (pierre) | `#b3a184` |
| Chêne, chêne sombre | `#7a5232`, `#523522` |
| Lin, os | `#e6d8b8`, `#e4dcc4` |
| Toits : tuile, chaume, ardoise | `#a5553a`, `#c2a158`, `#5d6470` |

Raretés : magique `#6fa3e8`, rare `#f0cc4a`, unique `#f0823a`. Saisons : l'automne roussit herbe et feuillages, l'hiver enneige sols, toits et arbres (`groundTones`).

## 3. Règles de forme
- Vue de dessus oblique : dessus et face visibles, objets ancrés **au pied**, tri par y.
- Humain : 1,45 tuile de haut, tête forte (environ un tiers), trois vues (face, dos, profil droit, miroir à gauche).
- Animaux et monstres non humanoïdes : profil uniquement à ce stade.
- Bâtiments : façade au sud, toit qui monte vers le nord. Murs hauts de 0,6 tuile.
- Terrain : frontières ondulées calculées au pixel, cuites par morceaux de 8x8 tuiles. Les constructions restent orthogonales.
- Un bâtiment, une silhouette : la carrière est un front de taille en gradins de gros blocs clairs, avec sa fosse sciée, son tas de blocs équarris et une grue à flèche qui pivote pour les ranger ; le puits de mine, un chevalement à molette sur un carreau noirci, wagonnet de minerai et lanterne. Molette et cuffat bougent. La loge de chasse est en rondins, avec un pignon aux grands bois de cerf, une peau tendue et du gibier pendu ; la hutte de pêcheur, en planches bleues sous un toit de roseau, avec barque, filet et poissons qui se balancent au séchoir.
- Un indice de donjon, un objet (`indices.ts`) : registre du guet sur un tonnelet, bobine de fil noir, sac de farine trempé, bannière passée sur sa potence, lampe à huile sur trépied, portrait attablé, instrument de laiton (trois modèles), plaque gravée sur sa stèle. Tous partagent une étoile qui scintille et des poussières dorées, tracées au-dessus de l'ombre. Examiné, l'objet change d'état (refermé, éteint, retourné, brisé) et perd son étoile.
- Là où un joueur est mort, une petite stèle bleu cyan (`drawTombe`) garde ses affaires jusqu'à ce qu'il les reprenne. Elle luit faiblement la nuit et sous terre. Le cyan la distingue des tombes de pierre grise du décor.
- Matières : colombage pour les maisons, pierre crénelée pour les remparts, rondins pour le domaine.

## 4. Animation et effets
| État | Images | Durée |
|---|---|---|
| idle | 16 | 2,6 s |
| walk | 10 | selon la vitesse |
| attack | 9 | 0,2 à 0,5 s : armement bref, frappe franche, retour |
| hurt | 1 | 0,28 s, avec éclat clair |
| dead | 8 | 0,7 s puis fondu |

- Les poses sont calculées, puis gardées en cache.
- Maîtres et sous-boss : un dessin chacun (`src/render/bosses.ts`), reconnaissable à sa silhouette, sa coiffe et son arme ; aucun n'emprunte l'image d'une créature ordinaire. Un reflet a la même image, sans ombre.
- Télégraphe de boss : cercle, anneau, arc ou rectangle garance qui se remplit depuis son origine, bord pointillé clair. Le centre d'un anneau, où l'on est à l'abri, est cerclé de vert. Le sol qui brûle encore garde un bord orange et des flammes. Seconde phase : barre de vie cerclée d'orange.
- `prefers-reduced-motion` coupe la secousse, le balancement des arbres, la fumée et les feuilles volantes.
- Lumière : calque multiplicatif réduit six fois. Nuit bleue, feux chauds, grottes sombres avec halo autour du joueur.

## 5. Son (src/audio)
Synthèse Web Audio, sans aucun fichier son. `index.ts` : bruitages, ambiances, musique du titre, choix du morceau. `partitions.ts` : les compositions, originales, écrites note à note. `musique.ts` : l'orchestre et les enchaînements.

| Morceau | Quand | Ton | Meneurs | Tempo |
|---|---|---|---|---|
| Titre | écran d'accueil | ré dorien, motifs tirés au hasard | flûte, vielle | 76, ternaire |
| Jour | campagne calme | sol mixolydien | flûte, vielle, hautbois, luth | 96, ternaire |
| Nuit | campagne calme | la éolien | flûte, hautbois, harpe | 60 |
| Ville | villes et comptoirs | fa majeur | hautbois, vielle, flûte, luth, tambourin | 104 |
| Ville, nuit | même air au ralenti, sans percussion | fa majeur | flûte, luth, vielle | 66 |
| Grotte | grottes, mines, cryptes | mi phrygien | notes de pierre en écho, flûte | 54 |
| Donjon | bâtiments à étages | ré mineur harmonique | orgue, choeur, vielle | 66 |
| Combat | campagne, ville, raid | ré dorien, reprend l'appel de l'air de jour | cor, vielle, tambours | 144 |
| Combat sombre | grottes et donjons | ré mineur harmonique, appui 3 + 3 + 2 | cor, choeur, orgue | 132 |
| Arène | de l'annonce d'une vague au dernier adversaire ; le calme revient au répit | ré mineur harmonique, galop de cordes graves | cuivres, vielle, tambours de guerre, caisse claire | 168 |

**Enchaînements.** Le combat entre sur le prochain temps du morceau calme, percussions et cordes graves d'abord, thème deux mesures plus tard. À la fin, la mesure se termine, un accord conclut et le calme revient. Un morceau quitté depuis moins de deux minutes reprend sa phrase au lieu de recommencer. Des passages sans mélodie laissent respirer entre les couplets. À l'arène, un roulement de deux mesures couvre l'annonce et se rejoue à chaque vague : le thème tombe avec les premiers adversaires.

Nappes : vent, eau, pluie, feu, oiseaux, grillons, chouette, gouttes. Le volume « effets » règle aussi les ambiances ; la réverbération de la musique suit le volume « musique ».

## 6. Blender
**Bâtiments : en place.** Les modèles sont écrits en Python dans `tools/blender/` ; rien ne se retouche à la main dans l'image.
- Matériel : `pip install bpy pillow numpy scipy OpenEXR` (Blender en module Python, Cycles sur processeur). `cd tools/blender && PY=python ./tout.sh "forge moulin"` rend ces bâtiments, une liste vide rend tout. `--vite --apercu /tmp/vue` donne un brouillon dans `/tmp`, sans toucher aux images du jeu.
- `kit.py` : matières et pièces communes (pierres, planches, toits, portes, étoffes, flammes). `batiments.py` : un modèle par construction, `@bat(id, largeur, profondeur, hauteur, images, durée...)`. `trace.py` : passe du rendu 3D au style du jeu, trois valeurs par matière et cerne d'encre tiré du relief. `rendre.py` : cadre, rend et écrit.
- Caméra orthographique à 45°, pixels étirés pour qu'un mètre au sol et un mètre de haut fassent chacun une tuile à l'écran : écran = (x, y - z), comme le reste du jeu. Soleil en haut à gauche, 80 px par tuile, origine au coin nord-ouest de l'emprise.
- Sorties, dans `assets/batiments/` : `<id>.webp` le bâtiment immobile, `<id>-h.webp` la neige posée par-dessus en hiver, `<id>-m.webp` la planche des images de ce qui bouge, avec ses ombres et ses lueurs, `index.json` les ancrages et la durée des boucles. `<id>` est l'identifiant de `src/data`, `<id>_ouvert` l'état ouvert d'un coffre.
- Branchement : `src/render/maquettes.ts`. Le dessin par code de `structs.ts` reste le repli, le temps que l'image se décode et pour toute construction sans modèle : murs, sols, portes, palissades, parcelles, paillasse, pieux. Le tissu des bannières reste dessiné par le code (teintes et logos au choix).
- Calque : `@bat(..., calque='autel')` ne garde que la planche, une image par état, à poser sur un autre bâtiment (`drawCalque`). Les bourses de l'autel en sont un.
- Changer la hauteur d'une cheminée demande de reporter son sommet dans `FUMEE` (`maquettes.ts`).

**Ressources : chêne, chêne ancien, rocher, cailloux.** Modèles et rendu dans `tools/blender/ressources.py`, avec le même style, la même caméra et la même échelle.
- `python tools/blender/ressources.py chene rocher` rend ces ressources, sans nom il rend les quatre ; `--vite /tmp/vue` écrit un brouillon ailleurs.
- Sorties, dans `assets/ressources/` : une image complète par état et par forme, `<id>-<état><forme>.webp`. États : `p`, `e`, `a`, `h` pour les saisons, `s` une fois récoltée, `t` récoltée sous la neige. `index.json` donne le nombre de formes et le pied de chaque image, en pixels.
- L'ombre ronde des arbres reste posée par le jeu : une ombre portée noircirait les arbres voisins. Celle des pierres et des souches vient du rendu.
- Branchement : `ressource()` dans `src/render/maquettes.ts`. Les autres ressources, et celles-ci le temps que l'image se décode, gardent le dessin par code de `props.ts`.

La suite de cette section prépare les autres familles.

**Conventions**
- 1 tuile = 1 m = 1 unité Blender. Humain : 1,45 m (proportions stylisées).
- Origine au sol, au centre des pieds. Pour un bâtiment : coin nord-ouest de l'emprise.
- Modèle tourné vers -Y dans Blender (vers la caméra). Z vers le haut ; l'export glTF convertit en Y vers le haut.
- Matériaux aplatis à trois valeurs, contour par coque inversée ou Freestyle.
- Nommage : `<famille>_<id>`, actions `idle`, `walk`, `attack`, `hurt`, `dead`.

**Voie A : feuilles de sprites (conseillée en premier)**
- Caméra orthographique inclinée, à calibrer sur les proportions actuelles. Soleil en haut à gauche, fond transparent.
- 96 px par mètre, 4 directions pour les humains, 2 pour les animaux, images du tableau ci-dessus.
- Sortie PNG et JSON (`id, anim, dir, image, ancreX, ancreY`). Branchement : fonction `sprite()` de `src/render/index.ts`, qui garde tri, lumière et effets.

**Voie B : glTF en temps réel**
- Un `.glb` par id, squelette humain commun, attaches `main_d`, `main_g`, `tete`, `dos`.
- Demande un nouveau moteur de rendu (Three.js par exemple) respectant `IRenderer`. La simulation ne change pas.

**Assets par id de sprite**
- `node_` : oak, pine, birch, deadtree, bush, berrybush, rock, ironrock, copperrock, coalrock, silverrock, goldrock, saltrock, crystal, claypit, reeds, flax, herb, flower, mushroom, fishspot, stump, driftwood, bonepile, chestloot, web. Prévoir l'état récolté.
- `struct_` : campfire, workbench, furnace, forge, tannery, loom, kitchen, alembic, mill, floor_wood, floor_stone, wall_wood, wall_stone, door_wood, door_stone, palisade, gate, chest, bigchest, bed, bedroll, torchpost, brazier, farmplot, well, house, longhouse, manor, woodcutter, quarry, hunterlodge, fisherhut, barn, tower, spikes, banner, market, table, chair, henhouse, raincollector, mineshaft, warehouse, armory. Murs : variantes de raccord N, E, S, O. Portes et coffres : ouvert et fermé.
- `creature_` : rabbit, deer, boar, wolf, bear, fox, chicken, rat, bat, spider, snake, bandit, banditarcher, banditchief, skeleton, skeletonarcher, ghost, ghoul, troll, golem, cultist, drac, wyvern, spiritwolf, knight, lynx, bull, spearman, mercenary.
- `human_` : corps de base en trois corpulences, traits d'homme ou de femme, cheveux courts, longs ou crâne chauve, moustache, barbe, robe, coiffes (hood, helm, straw, crown, mitre).
- `item_` : armes et outils tenus (axe, pickaxe, sickle, hammer, hoe, fishingrod, knife, sword, greatsword, mace, spear, waraxe, bow, crossbow, staff, torch), shield.
- `decor_` : torch, well, crate, cart, sign, grave, candles. `portal_` : cave, sortie, descente.

Ordre conseillé : humain et armes, arbres et rochers, murs et ateliers, loup et brigand, puis le reste.
