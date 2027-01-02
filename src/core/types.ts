/**
 * SÈGNOU - CONTRAT COMMUN À TOUS LES PÔLES
 * Unités : positions, distances, vitesses en TUILES (1 tuile = 1 m, utile pour Blender/glTF plus tard).
 * Temps : secondes réelles, sauf mention "heures de jeu". Pourcentages : points entiers (10 = 10 %).
 * La simulation (src/sim) ne touche jamais au DOM. Le rendu et l'UI ne modifient jamais l'état directement.
 */
import type { SortKey } from './tri';
import type { BannerLook } from './banner';

// ---------- Icônes et sprites ----------
/** Symboles réservés aux compétences, voir render/glyphs.ts. */
export type GlyphShape = 'salve' | 'impact' | 'thrust' | 'sweep' | 'fan' | 'lightning' | 'blades' | 'axethrow' | 'doublespin' | 'anvil' | 'timber' | 'hourglass' | 'scratch' | 'paw' | 'bomb' | 'page' | 'spiral' | 'cleave' | 'bull' | 'tornado' | 'angry' | 'quake' | 'shieldbash' | 'tower' | 'banner' | 'breath' | 'castle' | 'target' | 'wolf' | 'volley' | 'arrowrain' | 'comet' | 'backstab' | 'footsteps' | 'shuriken' | 'cloud' | 'moon' | 'crossblades' | 'mask' | 'fireball' | 'firering' | 'sparks' | 'imp' | 'meteor' | 'explosion' | 'shard' | 'frostring' | 'icicles' | 'wind' | 'snow' | 'golem' | 'halo' | 'sunring' | 'candle' | 'pillar' | 'temple' | 'hand' | 'thorns' | 'treant' | 'bee' | 'sprout' | 'tree' | 'roots';
/** Objets à silhouette propre (src/render/objets.ts). */
export type ObjetShape = 'lantern' | 'crystal' | 'resin' | 'salt' | 'wisp' | 'scale' | 'core' | 'dust' | 'amber' | 'flint' | 'silk' | 'reed' | 'turnip' | 'cabbage' | 'onion' | 'squash' | 'ointment' | 'feast' | 'pie' | 'flatbread' | 'cup' | 'runestone' | 'crownshard' | 'gland' | 'jerky' | 'tallow' | 'dynamite';
export type IconShape = GlyphShape | ObjetShape
  | 'log' | 'plank' | 'stick' | 'stone' | 'ore' | 'ingot' | 'coal' | 'fiber' | 'cloth' | 'hide' | 'leather' | 'bone' | 'feather'
  | 'clay' | 'brick' | 'rope' | 'nail' | 'gem' | 'coin' | 'herb' | 'flower' | 'mushroom' | 'berry' | 'apple' | 'wheat' | 'seed'
  | 'vegetable' | 'flour' | 'bread' | 'meat' | 'cookedmeat' | 'fish' | 'stew' | 'cheese' | 'egg' | 'waterskin' | 'mug'
  | 'potion' | 'bandage' | 'scroll' | 'book' | 'key' | 'relic' | 'torch' | 'bell'
  | 'axe' | 'pickaxe' | 'sickle' | 'hammer' | 'hoe' | 'fishingrod' | 'knife'
  | 'sword' | 'greatsword' | 'mace' | 'spear' | 'waraxe' | 'bow' | 'crossbow' | 'handbow' | 'staff' | 'arrow'
  | 'warhammer' | 'greataxe' | 'scythe' | 'tome' | 'wand' | 'claws'
  | 'shield' | 'helmet' | 'hood' | 'chest' | 'robe' | 'legs' | 'boots' | 'ring' | 'amulet' | 'backpack'
  // compétences et effets
  | 'slash' | 'whirl' | 'shout' | 'heart' | 'bolt' | 'fire' | 'frost' | 'poison' | 'light' | 'dash' | 'trap' | 'eye' | 'fist' | 'wall' | 'summon' | 'star' | 'gear';
export interface IconSpec { shape: IconShape; color: string; color2?: string; mark?: IconShape /* petit emblème en coin */; ground?: string /* fond du médaillon, compétences */; form?: 0 | 1 | 2 /* silhouette : modèle courant, léger ou ouvragé, lourd ou d'apparat */ }

// ---------- Statistiques ----------
export type AttrKey = 'str' | 'dex' | 'int' | 'vit' | 'spi'; // Force, Dextérité, Intelligence, Vitalité, Esprit
export type DamageType = 'physique' | 'feu' | 'givre' | 'poison' | 'sacre';
export type ModKey =
  | AttrKey
  | 'hpMax' | 'staMax' | 'manaMax' | 'hpRegen' | 'staRegen' | 'manaRegen' // plats
  | 'armor' | 'resFeu' | 'resGivre' | 'resPoison'                          // armure et résistances en points : voir core/damage.ts
  | 'letalite' | 'penPct' | 'penMagPct'                                   // pénétration : armure (plate, %), résistances (%)
  | 'dmgFlat' | 'dmgPct' | 'meleePct' | 'rangedPct' | 'spellPct'
  | 'critPct' | 'critDmgPct' | 'atkSpeedPct' | 'cdrPct' | 'moveSpeedPct' | 'dodgePct' | 'blockPct' | 'lifestealPct'
  | 'harvestPct' | 'craftQualityPct' | 'carry' | 'xpPct' | 'goldPct' | 'pricePct' // pricePct : remise marchande
  | 'feuPct' | 'givrePct' | 'poisonPct' | 'sacrePct'                       // dégâts d'un élément
  | 'epines' | 'invocPct' | 'soinPct'                                      // dégâts renvoyés (plats), force des invocations, soins reçus des compétences
  | 'sac' /* cases d'inventaire en plus */ | 'allegePct' /* part du poids que le sac porté enlève à son contenu */ | 'main2Pct' /* part des dégâts de la main 2, ajoutée à HAND2 */
  | 'warmth' | 'hungerPct' | 'thirstPct';                                 // hungerPct/thirstPct négatif = consomme moins
export type StatMods = Partial<Record<ModKey, number>>;

/** Statistiques finales calculées par la simulation (base + attributs + équipement + passifs + buffs). */
export interface Derived extends Record<ModKey, number> { minDmg: number; maxDmg: number; atkInterval: number; range: number; moveSpeed: number; off?: { minDmg: number; maxDmg: number; atkInterval: number; range: number } /* arme en main 2 */; intact?: Derived /* arme ou bouclier hors d'usage en main : ce que vaudraient les bonus s'ils étaient en état, pour la puissance des compétences */ }

export type StatusId = 'brulure' | 'gel' | 'poison' | 'saignement' | 'etourdi';
export interface StatusApply { id: StatusId; chance: number; duration: number; dps?: number }
export type Statuses = StatusApply | StatusApply[];

// ---------- Pratiques (progression par l'usage, à la Kenshi) ----------
export type ProfId = 'bucheronnage' | 'minage' | 'cueillette' | 'chasse' | 'peche' | 'agriculture' | 'construction'
  | 'forge' | 'menuiserie' | 'couture' | 'cuisine' | 'alchimie' | 'melee' | 'tir' | 'magie' | 'commerce';
export interface ProfDef { id: ProfId; name: string; desc: string; icon: IconSpec; perLevel: StatMods }

// ---------- Objets ----------
export type ItemCat = 'ressource' | 'composant' | 'nourriture' | 'potion' | 'graine' | 'outil' | 'arme' | 'bouclier' | 'armure' | 'bijou' | 'munition' | 'quete' | 'livre';
/** 'arme' : main 1. 'bouclier' : main 2, qui tient un bouclier ou une arme à une main (l'identifiant date des sauvegardes d'avant). */
export type EquipSlot = 'arme' | 'bouclier' | 'tete' | 'torse' | 'jambes' | 'pieds' | 'anneau' | 'amulette' | 'dos' /* sac porté : agrandit l'inventaire */;
/** Un emplacement par sorte d'outil, dans l'ordre où la touche R les prend en main. */
export const TOOL_KINDS = ['hache', 'pioche', 'faucille', 'canne', 'marteau', 'houe', 'couteau'] as const;
export type ToolKind = typeof TOOL_KINDS[number];
export type WornSlot = EquipSlot | ToolKind;
/** Comparaison de puissance avec ce qui est porté. step : -2 à 2 ; ready : le personnage remplit niveau et attributs ; empty : rien à cet emplacement. */
export interface Upgrade { mine: number; worn: number; step: -2 | -1 | 0 | 1 | 2; ready: boolean; empty: boolean; cap: boolean /* de l'armure passe le plafond de réduction : elle n'est pas comptée */; full: number /* `worn`, plafond ignoré */; vs: { mine: number; worn: number[]; armor: number }[] /* face à chaque objet remplacé (aux deux ensemble pour une arme à deux mains) : puissances, et écart d'armure utile */ }
export type Rarity = 'commun' | 'magique' | 'rare' | 'epique' | 'unique'; // règles : core/rarity.ts
export type WeaponStyle = 'melee' | 'tir' | 'magie';
export interface ItemDef {
  id: string; name: string; desc: string; cat: ItemCat; icon: IconSpec;
  stack: number; weight: number; value: number; tier: number; // tier 0..9, voir GEAR_LEVEL
  tool?: { kind: ToolKind; power: number };                   // power 1..10, doit atteindre node.minPower
  weapon?: { style: WeaponStyle; min: number; max: number; interval: number; range: number; arc?: number; twoHanded?: boolean; ammo?: string /* calibre : dit quelles munitions élémentaires elle tire ; ses coups et ses compétences n'en consomment pas */; projectileSpeed?: number; dmgType?: DamageType; status?: StatusApply; hits?: number /* coups par attaque */; aoe?: number /* rayon d'explosion du projectile */; shred?: number /* % d'armure retiré à la cible pendant 6 s */; bash?: { range: number; arc: number; mult: number; knock: number } /* attaque secondaire, au clic droit : un coup physique au corps à corps */ };
  shot?: { ammo: string /* munition simple de même calibre : l'arme doit la tirer (weapon.ammo) */; mult: number; dmgType: DamageType; status?: StatusApply; aoe?: number; pierce?: boolean; soin?: number /* flèche de soin : % de la vie de l'allié touché, aucun dégât */ }; // munition élémentaire : se lance depuis la barre et se consomme
  equip?: { slot: EquipSlot; mods: StatMods; reqLevel?: number; reqAttr?: Partial<Record<AttrKey, number>> };
  req?: { level?: number; attr?: Partial<Record<AttrKey, number>> }; // outils : niveau et attributs exigés
  loot?: boolean;                                             // se trouve, ne se fabrique pas
  durability?: number;                                        // absent = indestructible
  use?: { hunger?: number; thirst?: number; warmth?: number; hp?: number; mana?: number; stamina?: number; cure?: StatusId[]; buff?: { name: string; duration: number; mods: StatMods }; learnRecipe?: string; xp?: number };
  seed?: { crop: string };                                    // id de CropDef
  blast?: true;                                               // ouvre une case de montagne, voir sim/dynamite.ts
  bell?: BellDef;                                             // se suspend dans une chapelle
  light?: number;                                             // rayon lumineux si équipé/en barre rapide (torche)
}
/** Cloche de chapelle. Soins, ajoutés à ceux du prêtre : pct (% de vie par seconde) et range (tuiles). Village : prod (% de récolte et de production sans matières), mood (humeur gagnée chaque matin), prestige. */
export interface BellDef { pct: number; range: number; prod: number; mood: number; prestige: number }
/** Une chapelle vue du joueur. `base` : soins sans cloche ; `eclipsed` : une meilleure cloche sonne déjà ailleurs pour le village. */
export interface ChapelInfo { bell: ItemStack | null; near: boolean; base: HealAura; heal: HealAura; eclipsed: boolean }
/** Niveau du personnage à partir duquel un palier d'équipement se porte et se trouve. */
export const GEAR_LEVEL = [1, 2, 5, 10, 13, 20, 30, 40, 50, 60] as const;
export const TIERS_N = GEAR_LEVEL.length;
export const tierFor = (level: number) => { let t = 0; GEAR_LEVEL.forEach((l, i) => { if (l <= level + 1) t = i; }); return t; };
export interface AffixDef { id: string; name: string; kind: 'prefixe' | 'suffixe'; mod: ModKey; min: number; max: number; tier: number; slots: EquipSlot[] }
export interface UniqueDef { id: string; base: string; name: string; lore: string; mods: StatMods; powers?: string[] }
/** Capacité portée par un objet. Rang = palier de l'objet (1 à 9). */
export interface PowerDef { id: string; name: string; kind: 'passif' | 'declenche' | 'actif'; slots: (EquipSlot | 'outil')[]; icon?: IconSpec /* absent = celle de l'objet */; grip?: WeaponFam /* compétence portée par toutes les armes de cette famille */; was?: string[] /* compétences d'arbre qu'elle remplace */; likes?: ModKey[] /* bonus qui l'attirent sur une arme */; line?: ('str' | 'dex' | 'int')[] /* lignées admises, absent = toutes */; mods?: StatMods; perRank?: StatMods; proc?: { on: 'frappe' | 'blesse'; chance: number }; effect?: ActiveEffect; cooldown?: number; mana?: number; stamina?: number; tool?: { doublePct?: number; doublePerRank?: number; free?: boolean; wearPct?: number } }
/** Instance réelle dans un inventaire. */
export interface ItemStack { id: string; qty: number; dur?: number; rarity?: Rarity; quality?: number /* 0.6..1.6, 1 = normal */; name?: string; mods?: StatMods /* affixes et facture */; powers?: string[] /* capacités : ids de PowerDef */; grade?: number /* facture 0..4, voir core/grades.ts */; lvl?: number /* niveau requis quand ses bonus le relèvent, voir sim/itemlevel.ts */; lock?: true /* protégé par le joueur */; eternel?: true /* ne s'use jamais : arme donnée par Mahaut, et ce qu'on en fond */; bought?: true /* acheté à un marchand : ne se démantèle pas */; got?: number /* rang d'arrivée dans le sac ou le coffre, croissant ; absent : arrivé avant que le jeu le note */ }
/** Pièce du sac moins puissante que celle portée ; `why` : raison de ne pas la proposer d'office. */
export interface WeakItem { i: number; why: string | null }
/** Fonte au fourneau ; `metal` : lingot principal de la pièce, null si elle n'est pas en métal. */
export interface MeltInfo { metal: string | null; rate: number /* part des lingots rendue */; why: string | null /* ce qui empêche de fondre */ }
export interface SalvageInfo { station: StationId; rate: number /* part des matériaux rendue */; prof?: ProfId; why: string | null /* ce qui empêche de démanteler */ }
/** Ce qu'on garde d'une fusion : un bonus ou une capacité. */
export interface FuseKeep { mod?: ModKey; power?: string }
export interface FusePlan { id: string /* objet obtenu */; quality: number; rarities: { rarity: Rarity; chance: number; min: number; max: number /* puissance */ }[]; cost: number; best: number /* puissance de la meilleure pièce donnée */; mods: { mod: ModKey; min: number; max: number }[]; powers: string[]; keep: FuseKeep; eternel: boolean /* la pièce obtenue ne s'usera pas */ }

// ---------- Artisanat ----------
export type StationId = 'main' | 'feu' | 'etabli' | 'fourneau' | 'forge' | 'tannerie' | 'metier' | 'cuisine' | 'alambic' | 'moulin';
export interface Cost { id: string; qty: number }
export interface RecipeDef { id: string; out: Cost; in: Cost[]; station: StationId; time: number; level?: number /* niveau du personnage exigé, voir START dans data/index.ts */; prof?: ProfId; profLevel?: number; xp: number; known: boolean /* false : à apprendre via livre/quête/maître */ }

// ---------- Récolte ----------
export type NodeSprite = 'oak' | 'pine' | 'birch' | 'deadtree' | 'bush' | 'berrybush' | 'rock' | 'ironrock' | 'copperrock' | 'coalrock' | 'silverrock' | 'goldrock' | 'crystal' | 'claypit' | 'reeds' | 'flax' | 'herb' | 'flower' | 'mushroom' | 'fishspot' | 'stump' | 'driftwood' | 'saltrock' | 'bonepile' | 'chestloot' | 'web' | 'indice';
export interface NodeDef {
  id: string; name: string; sprite: NodeSprite; tool: ToolKind | null /* null = à mains nues possible */; minPower: number; hp: number;
  handAllowed?: boolean; drops: { id: string; min: number; max: number; chance: number }[]; prof: ProfId; xp: number;
  respawnDays: number; solid: boolean; tint?: string;
  chest?: { gear: [number, number]; rarity: Rarity; luck: number; sealed?: boolean /* fermé tant que le maître des lieux vit */ };
}

// ---------- Tuiles et biomes ----------
export const T = { VOID: 0, DEEP: 1, WATER: 2, SAND: 3, GRASS: 4, FOREST: 5, MARSH: 6, ROCK: 7, SNOW: 8, PATH: 9, FIELD: 10, COBBLE: 11, WOODFLOOR: 12, HOUSEWALL: 13, CAVEFLOOR: 14, CAVEWALL: 15, MOUNTAIN: 16, BRIDGE: 17, LAVA: 18, CRYPTFLOOR: 19, CRYPTWALL: 20, ROOF: 21 } as const;
export type TileId = (typeof T)[keyof typeof T];
export type BiomeId = 'plaine' | 'foret' | 'marais' | 'montagne' | 'neige' | 'rive';
export interface BiomeDef { id: BiomeId; name: string; danger: number; warmth: number; nodes: { id: string; density: number /* probabilité par tuile */ }[]; spawns: { id: string; weight: number; night?: boolean }[]; ambient: string }

// ---------- Constructions ----------
export type StructSprite = 'campfire' | 'workbench' | 'furnace' | 'forge' | 'tannery' | 'loom' | 'kitchen' | 'alembic' | 'mill' | 'floor_wood' | 'floor_stone' | 'bridge'
  | 'wall_wood' | 'wall_stone' | 'door_wood' | 'door_stone' | 'palisade' | 'gate' | 'chest' | 'bigchest' | 'bed' | 'bedroll' | 'torchpost' | 'brazier' | 'farmplot' | 'well' | 'house' | 'longhouse' | 'manor' | 'logis'
  | 'woodcutter' | 'quarry' | 'hunterlodge' | 'fisherhut' | 'barn' | 'tower' | 'spikes' | 'banner' | 'market' | 'table' | 'chair' | 'henhouse' | 'raincollector' | 'doleances' | 'mason' | 'guardpost' | 'arena' | 'mineshaft' | 'chapel' | 'warehouse' | 'armory' | 'altar';
export type BuildCat = 'survie' | 'atelier' | 'village' | 'production' | 'defense' | 'decor';
export interface BuildDef {
  id: string; name: string; desc: string; cat: BuildCat; sprite: StructSprite; icon: IconSpec /* repli : les menus montrent l'ouvrage lui-même, voir render/miniatures.ts */; w: number; h: number; cost: Cost[];
  hp: number; solid: boolean; floor?: boolean /* posé sous les autres */; bridge?: boolean /* se pose sur l'eau, et seulement là : sa case se traverse à pied sec */; door?: boolean; station?: StationId; stationTier?: number;
  storage?: number; pile?: number /* entrepôt : taille de toutes ses piles ; ni équipement ni outil, et les villageois y déposent d'abord */; arsenal?: boolean /* ne prend qu'équipement et outils, une pièce par case ; son villageois les fusionne */; light?: number; heat?: number; beds?: number; farm?: boolean; water?: boolean; board?: boolean /* doléances des villageois */; home?: boolean /* ouvre sur l'intérieur personnel, un par monde et par personnage */; arena?: boolean /* ouvre sur la piste, voir sim/arene.ts */; stall?: Shop /* étal : son villageois y commerce avec le joueur */;
  altar?: boolean /* autel du domaine : un seul, ouvre Village et Production, visé par les raids, s'éteint au lieu de disparaître */;
  turn?: string /* la même pièce, tournée d'un quart de tour */; base?: string /* pièce d'origine : cette variante tournée n'est ni au menu ni dans les quêtes */; vert?: boolean /* file du nord au sud */;
  job?: { id: string; name: string; prof: ProfId; perDay: Cost[]; needs?: Cost[]; tasks?: JobTask[] /* productions au choix ; la première est celle de perDay */; plots?: number /* cultivateur : parcelles voisines tenues par un seul villageois */; haul?: number /* maçon : matériaux portés aux chantiers par heure de jour */; heal?: HealAura /* prêtre : soins autour du bâtiment */; fuses?: boolean /* armurier : fusionne à la demande les pièces de l'arsenal */ }; // production d'un villageois affecté
  guards?: number /* villageois qui y montent la garde */; tower?: { range: number; dmg: number; interval: number }; spikes?: { dmg: number }; prestige: number; reqLevel?: number; reqRank?: number; xpLevel?: number /* niveau auquel se compte l'expérience du chantier ; absent : 1 */; xp: number;
}
/** Ce qu'un marchand vend et achète. */
export interface Shop { buys: ItemCat[]; stock: Cost[]; gearTier?: number /* + équipement magique aléatoire */ }
/** Soins d'un prêtre : portée en tuiles depuis les murs, et part de la vie maximale rendue par seconde, humeur bonne. */
export interface HealAura { range: number; pct: number }
/** Une production possible d'un poste, par jour. */
export interface JobTask { id: string; perDay: Cost[]; needs?: Cost[] }
export interface CropDef { id: string; name: string; days: number; yields: Cost[]; seasons: SeasonId[]; color: string }
export type SeasonId = 'printemps' | 'ete' | 'automne' | 'hiver';

// ---------- Armes de prédilection, spécialisations, classes et compétences ----------
/** Arme de prédilection : choisie à la fin de la première quête. Son petit arbre n'agit qu'avec une arme de la famille en main. */
export type WeaponFam = 'dague' | 'epee' | 'hachette' | 'masse' | 'lance' | 'bouclier' | 'espadon' | 'marteau' | 'hache' | 'faux' | 'griffes' | 'arc' | 'arbalete' | 'pistolet' | 'baton' | 'grimoire' | 'baguette';
/** Type d'arme : corps à corps à une ou deux mains, distance, magie. */
export type WeaponType = 'cac1' | 'cac2' | 'distance' | 'magie';
/** Spécialisation : la première au niveau 3, la seconde au niveau 10. Deux spécialisations forment une classe. */
export type SpecId = 'guerre' | 'rempart' | 'chasse' | 'ombre' | 'braise' | 'givre' | 'foi' | 'sylve';
export type TreeId = WeaponFam | SpecId | 'armes' /* page commune : types, natures et double arme, voir ARMES dans core/skills.ts */;
export const SPEC_LEVELS = [3, 10] as const;
export const SKILL_POINTS = 3;        // par niveau
/** Deniers pour reprendre ses points d'attribut, dans Personnage comme chez Sœur Clémence. */
export const RESPEC_PRICE = 120;
export const MASTERY_MAX = 24;        // rang maximal de la barre de maîtrise
export const BAR = 18;                // 0 : clic droit avec une arme à deux mains ; 1 à 12 : & é " ' ( - è _ ç à ) = ; 13 : A ; 15 à 17 : W X C (clavier AZERTY, voir ui/touches.ts)
/** La case 14 était sous R, qui change maintenant l'équipement en main. Son numéro reste vide : les sauvegardes et les touches réglées gardent les leurs. */
export const BAR_GONE = 14;
/** Cases de l'inventaire de base ; celles du sac porté dans le dos viennent après. */
export const INV_SIZE = 40;
/** Case de la barre d'accès rapide : un objet, une compétence ou la capacité active d'un objet porté (id de PowerDef), au choix du joueur. */
export interface BarSlot { k: 'objet' | 'don' | 'pouvoir'; id: string }
export const ROLL = { cost: 16, time: 0.4, speed: 10.5, rest: 0.45 } as const; // roulade : endurance, durée sans dégâts, tuiles par seconde, repos ensuite
export const SHOT_CD = 1;             // secondes entre deux munitions élémentaires, toutes sortes confondues ; rien ne l'abrège
export const HAND2 = 0.5;             // part des dégâts d'un coup de base de la main 2
export const CHEST_NAME = 24;         // longueur du nom donné à un coffre
export const WORK_RADIUS = 10;        // tuiles : coffres rattachés à un atelier, et présence nécessaire du joueur
export const ORDER_RADIUS = 50;       // cases : coffres où un villageois puise pour une commande
export interface SkillForce { dps: number /* dégâts par seconde de l'arme, à sa cadence de base */; attr: 'str' | 'dex' | 'int'; stat: number /* valeur de l'attribut */; add: number /* ce qu'il ajoute, dps au plus */; own: number /* bonus du grimoire en main 1, en % */ }
export interface WeaponFamDef { id: WeaponFam; name: string; desc: string; icon: IconSpec; color: string; shapes: IconShape[] /* armes concernées */; start: Cost[] /* arme de base d'abord */; secondary?: boolean /* main secondaire : pas proposée comme première arme */; stat: AttrKey /* attribut favorisé par la facture */; traits: string /* façon de frapper, en une ligne */;
  perRank?: { special?: number /* % de chances, à chaque coup, de partir en plus du coup garanti */; donjon?: number /* % de dégâts contre les ennemis d'un donjon */; competence?: number /* % de dégâts de toutes les compétences, en main 1 seulement */ } /* par rang de nature, arme en main */;
  special: { every: number /* tous les n coups d'arme ; 0 = après une parade */; name: string; effect: ActiveEffect } }
export interface SpecDef { id: SpecId; name: string; title: string /* titre tant qu'on n'a qu'une spécialisation */; desc: string; style: string /* façon de jouer, en une ligne */; icon: IconSpec; color: string; bar: StatMods /* par rang de maîtrise */ }
export interface ClassDef { a: SpecId; b: SpecId; name: string; desc: string; mods: StatMods }
export interface StartDef { attrs: Record<AttrKey, number>; items: Cost[]; equip: string[] }
export type ActiveEffect =
  | { type: 'melee'; range: number; arc: number; mult: number; multPerRank: number; dmgType: DamageType; knockback?: number; status?: Statuses }
  | { type: 'projectile'; count: number; spread: number; speed: number; range: number; mult: number; multPerRank: number; dmgType: DamageType; pierce?: boolean; aoe?: number; status?: Statuses }
  | { type: 'aoe'; at: 'self' | 'cursor'; radius: number; range: number; mult: number; multPerRank: number; dmgType: DamageType; status?: Statuses; ticks?: number /* répété, 1 s d'écart */ }
  | { type: 'heal'; pct: number; pctPerRank: number }
  | { type: 'buff'; name: string; duration: number; mods: StatMods; modsPerRank: StatMods; allies?: number /* vaut aussi pour les alliés et compagnons dans ce rayon */ }
  | { type: 'dash'; distance: number; mult: number; multPerRank: number; dmgType: DamageType; status?: Statuses }
  | { type: 'summon'; enemy: string; count: number; duration: number; power?: number /* % de vie et de dégâts en plus */ };
/** mult = multiplicateur des dégâts moyens de l'arme équipée (1 = une attaque). */
/** Amélioration d'une compétence active. Valeurs par rang ; count et ticks sont arrondis à l'entier inférieur. */
export interface SkillMod { mult?: number; radius?: number; range?: number; arc?: number; count?: number; spread?: number; ticks?: number; aoe?: number; duration?: number; pct?: number; power?: number; cdPct?: number; costPct?: number; pierce?: boolean; status?: StatusApply /* dps par rang */; mods?: StatMods }
export type SkillKind = 'actif' | 'passif' | 'modif' /* améliore une active */ | 'aura' /* s'allume et s'éteint, réserve du mana */ | 'declenche' /* part toute seule */;
export interface SkillDef {
  id: string; tree: TreeId; name: string; desc: string; icon: IconSpec; kind: SkillKind; maxRank: number;
  row: number; col: number; // position : row 0..5 (haut vers bas), col 0..3
  need: number; // spécialisation : rang de maîtrise requis ; arme : niveau du personnage
  requires?: string[]; // ids, rang 1 minimum
  mana?: number; stamina?: number; cooldown?: number; effect?: ActiveEffect; style?: WeaponStyle /* type d'arme exigé */; jet?: true /* arme de jet : Dextérité et bonus à distance, quelle que soit l'arme en main */; lance?: Lance /* arme que l'on voit voler, sinon une flèche */; shield?: boolean /* bouclier exigé */;
  mods?: StatMods /* passif et aura : par rang */; allies?: number /* aura : vaut aussi pour les alliés et compagnons dans ce rayon */;
  of?: string; mod?: SkillMod; // modif
  reserve?: number; pulse?: { radius: number; mult: number; multPerRank: number; dmgType: DamageType; status?: StatusApply }; // aura : mana réservé, dégâts chaque seconde
  type?: WeaponType; pct?: number; // page Armes, par type : % de dégâts par rang avec une arme de ce type
  pct2?: number; // même chose quand l'arme de ce type occupe les deux mains (arc, arbalète)
  nature?: WeaponFam; // page Armes, par nature : son rang fixe celui des compétences de cette arme (natureRank)
  hit?: { dmgType: DamageType; pct: number /* par rang, % du coup d'arme ajouté */; status?: StatusApply }; // passif et aura
  proc?: { on: 'frappe' | 'blesse'; chance: number /* 0..1 */; chancePerRank: number }; // declenche : cooldown = délai minimal entre deux
}

// ---------- Créatures ----------
export type CreatureSprite = 'rabbit' | 'deer' | 'boar' | 'wolf' | 'bear' | 'fox' | 'chicken' | 'rat' | 'bat' | 'spider' | 'snake' | 'bandit' | 'banditarcher' | 'banditchief' | 'skeleton' | 'skeletonarcher' | 'ghost' | 'ghoul' | 'troll' | 'golem' | 'cultist' | 'drac' | 'wyvern' | 'spiritwolf' | 'knight' | 'lynx' | 'bull' | 'spearman' | 'mercenary';
export type AiKind = 'fuyard' | 'neutre' | 'agressif' | 'tireur' | 'boss';
export interface EnemyDef {
  id: string; name: string; sprite: CreatureSprite; ai: AiKind; level: number; hp: number; dmg: [number, number]; armor: number; speed: number;
  range: number; interval: number; aggro: number; xp: number; gold: [number, number]; scale?: number; tint?: string; dmgType?: DamageType; status?: StatusApply; projectileSpeed?: number;
  loot: { id: string; min: number; max: number; chance: number }[]; gearChance: number /* 0..1, équipement aléatoire */; pack?: [number, number]; family: string /* pour les quêtes, ex. 'loup','bandit' */;
  boss?: { summons?: string /* renforts : ils sortent des bords de la salle */; summonEvery?: number; appel?: string /* annonce de leur venue */; tard?: 2 /* seulement en seconde phase */; grand?: number /* maître d'un grand donjon : multiplicateur de vie, voir bossMight */ } & BossPhases;
}
/**
 * Zone d'une attaque annoncée. `turn` : degrés depuis la face du boss ; `late` : secondes avant qu'elle n'apparaisse.
 * `at` : place fixe dans la salle, en cases depuis son centre ; `turn` y est un angle de la salle. `vise` : zone tardive qui vise de nouveau. `reste` : secondes pendant lesquelles le sol brûle encore.
 */
export type BossZone = { late: number; at?: [number, number]; vise?: boolean; reste?: number } & ({ form: 'cercle'; on: 'cible' | 'soi'; r: number } | { form: 'anneau'; r0: number /* dedans, on est à l'abri */; r: number } | { form: 'arc'; r: number; deg: number; turn: number } | { form: 'rect'; len: number; w: number; turn: number });
export interface BossMove {
  name: string; wind: number /* secondes pour s'écarter */; mult: number /* du coup le plus fort */; zones: BossZone[];
  dash?: boolean /* il parcourt ses rectangles */; saut?: 'bond' | 'plafond' | 'plongeon' /* il retombe dans ses cercles ; hors d'atteinte pendant les deux derniers */;
  tp?: 'dos' | 'loin' | 'centre' /* il disparaît et reparaît avant d'annoncer : derrière sa cible, au bord opposé, au milieu */; doubles?: number /* reflets qui font la même attaque ; un coup les dissipe */; sonne?: number /* secondes où il reste sonné ensuite */;
}
/** Attaques de la première phase, puis de la seconde, à la moitié de la vie. */
export interface BossPhases { one: BossMove[]; two: BossMove[] }
/** Zone posée au sol, qui se remplit de t à max. dir et half en radians. */
export type DangerZone = { x: number; y: number; t: number; max: number; reste?: number } & ({ form: 'cercle'; r: number } | { form: 'anneau'; r0: number; r: number } | { form: 'arc'; r: number; dir: number; half: number } | { form: 'rect'; len: number; w: number; dir: number });
export interface Telegraph { move: BossMove; dir: number; t: number; wind: number; wait: BossZone[]; zones: DangerZone[] }

// ---------- Lieux, PNJ, quêtes ----------
export interface SettlementDef {
  id: string; name: string; kind: 'ville' | 'comptoir'; desc: string; biome: BiomeId; ring: number /* 0 = proche du départ, 1 = loin de tout ; distance normalisée souhaitée */;
  angle: number /* degrés, direction depuis le départ, 0 = est, 90 = sud */; layout: string[] /* plan ASCII, voir LAYOUT ci-dessous */; gate?: { level: number; prestige: number; guard: string /* id de NpcDef */; halt: string /* refus du garde ; {niveau} et {prestige} : ce que la ville attend */; pass: string } /* portes gardées : niveau ET prestige */; npcs: Record<string, string> /* chiffre ou lettre minuscule du plan -> id de NpcDef */;
}
/** LAYOUT : '#' mur, 'r' toit plein (non praticable), '_' plancher, '.' pavé, ',' herbe, '=' chemin, '~' eau, 'D' porte (praticable), 'P' palissade (mur), 'F' champ, 'T' torche décor sur pavé, 'W' puits, 'w' puits décalé après coup d'une case vers la gauche (les chemins le croient encore à droite, pour ne pas changer les mondes déjà commencés), '0'-'9' PNJ sur pavé, relié aux chemins, 'a'-'d' panneau ou PNJ ajouté après coup, sans effet sur les chemins des mondes déjà commencés. Autres lettres interdites. */
export type SpriteLook = { skin: string; hair: string; cloth: string; cloth2: string; hat?: 'none' | 'hood' | 'helm' | 'straw' | 'crown' | 'mitre'; beard?: boolean; dress?: boolean; woman?: boolean /* traits du visage et de la silhouette */; moustache?: boolean; cut?: 'short' | 'long' | 'bald' /* absent : long avec une robe, court sinon */; build?: 'thin' | 'fat' /* absent : moyen */ };
export interface NpcDef {
  id: string; name: string; title: string; look: SpriteLook; greeting: string[]; topics?: { label: string; text: string }[];
  shop?: Shop;
  trains?: { prof: ProfId; max: number; pricePerLevel: number }[]; quests?: string[]; board?: boolean /* panneau de quêtes : un objet, pas une personne */; role?: 'principal' | 'secondaire' /* calculé, voir data/index.ts */; away?: { from: string; place: string } /* a quitté son village ; vit devant ce lieu */; inn?: { price: number };
  recruits?: boolean; travel?: boolean; respec?: { price: number }; barber?: boolean /* refait l'apparence du joueur, sans frais */; fuses?: 'forge' | 'couture' /* fond trois pièces en une, voir sim/recycle.ts */;
}
export type Objective =
  | { type: 'collect'; id: string; qty: number } // posséder ; consommé à la remise
  | { type: 'kill'; family: string; qty: number }
  | { type: 'craft'; id: string; qty: number }
  | { type: 'build'; id: string; qty: number }
  | { type: 'visit'; place: string }              // id de SettlementDef ou CaveDef
  | { type: 'talk'; npc: string }
  | { type: 'boss'; id: string }                  // id EnemyDef
  | { type: 'livrer'; npc: string; id: string; qty: number }      // remis en main propre en parlant au PNJ
  | { type: 'fouille'; node: string; qty: number }                 // indice à examiner dans une instance
  | { type: 'purge'; place: string; qty: number }                  // créatures vaincues dans une instance
  | { type: 'veille'; place: string; from: number; to: number }    // être sur place entre deux heures (0 à 24 : passer)
  | { type: 'assaut'; place: string; foes: Cost[]; qty: number }   // tenir un lieu contre une vague, de ton niveau
  | { type: 'level'; level: number }
  | { type: 'rank'; rank: number };
export interface QuestDef {
  id: string; name: string; kind: 'principale' | 'secondaire'; giver: string; turnIn?: string /* défaut giver */; intro: string; progress: string; outro: string;
  objectives: (Objective & { text: string; say?: string /* réplique du PNJ quand l'étape se fait */; note?: string /* ce que l'étape montre ou apprend, sans interlocuteur : dit sur le moment, gardé au journal */; after?: number[] /* étapes à faire avant celle-ci, par leur rang dans la liste ; sans elles, l'étape est ouverte d'emblée */ })[]; requires?: string[]; reqLevel?: number;
  act?: number /* histoire : acte */; level?: number /* niveau auquel se lit sa récompense d'expérience ; absent pour une annonce, qui suit le joueur */; period?: 'jour' | 'quinzaine' | 'semaine' /* annonces */; floor?: { level: number; rank?: number } /* palier de reprise : ce niveau, ou ce rang de domaine */; citizen?: { id: number; name: string } /* doléance : à rendre à ce villageois du domaine */;
  choices?: { id: string; label: string; outro: string; unique?: string; items?: Cost[]; gold?: number; rep?: { place: string; n: number } }[] /* décision à la remise */; when?: { quest: string; choice: string } /* suite d'une décision */;
  rewards: { xp: number; part?: number /* + part de shareXp, au niveau de la quête */; gold: number; items?: Cost[]; unique?: string; recipe?: string; rep?: number; gear?: { level: number /* 0 : ton niveau */; rarity: Rarity }[] /* équipement tiré au sort */ };
}
/** Niveaux de référence possibles d'une instance exigeante. */
export type RefTier = 30 | 40 | 50 | 60 | 70;
export interface CaveDef { id: string; name: string; theme: 'grotte' | 'crypte' | 'mine' | 'antre' | 'bastion' | 'abbaye' | 'manoir' | 'tour' | 'citadelle'; donjon?: { guard: string /* gardien d'étage : sa mort ouvre l'escalier */ }; level: number /* niveau d'origine des occupants ; en jeu, celui du joueur */; plus?: number /* écart voulu avec le joueur */; min?: RefTier /* niveau de référence minimum : en dessous, l'instance ne descend pas */; guard?: string /* sous-boss des étages intermédiaires */; clues?: { node: string; qty: number }[] /* indices de quête, répartis sur les étages */; ring: number; angle: number; floors: number; size: number; enemies: { id: string; weight: number }[]; nodes: { id: string; density: number }[]; boss: string; desc: string; reqItem?: string; terrain?: BiomeId /* sol recherché par la génération, là où un texte le nomme */ }
export interface RankDef { rank: number; title: string; desc: string; needs: { prestige: number; level: number; villagers: number; quest?: string }; mods: StatMods; villagerCap: number }

// ---------- Contenu complet, exporté par src/data/index.ts sous le nom CONTENT ----------
export interface Content {
  items: Record<string, ItemDef>; recipes: RecipeDef[]; nodes: Record<string, NodeDef>; biomes: Record<BiomeId, BiomeDef>; builds: Record<string, BuildDef>; crops: Record<string, CropDef>;
  start: StartDef; weapons: Record<WeaponFam, WeaponFamDef>; specs: Record<SpecId, SpecDef>; classes: ClassDef[]; skills: Record<string, SkillDef>; profs: Record<ProfId, ProfDef>; enemies: Record<string, EnemyDef>; affixes: AffixDef[]; powers: Record<string, PowerDef>; uniques: Record<string, UniqueDef>;
  settlements: SettlementDef[]; npcs: Record<string, NpcDef>; quests: Record<string, QuestDef>; caves: CaveDef[]; ranks: RankDef[];
  raids: { minDay: number; enemies: { id: string; qty: number }[]; name: string }[]; villagerNames: string[]; tips: string[]; intro: string[];
  arena: { packs: ArenaPack[]; loot: { id: string; min: number; max: number; from: number /* niveau du joueur */ }[] };
}
/** Troupe de l'arène, à partir d'un niveau d'adversaire. `kind` : deux vagues de suite n'ont pas le même genre. */
/** Les trois sortes de vague, dans l'ordre où elles reviennent. */
export type WaveKind = 'dehors' | 'donjon' | 'meneur';
export interface ArenaPack { min: number; lieu: 'dehors' | 'donjon'; kind: 'betes' | 'hommes' | 'morts'; name: string; foes: string[]; chief: string }

// ==================== ÉTAT DE JEU ====================
export interface Actor { eid: number; x: number; y: number; vx: number; vy: number; dir: number /* radians */; hp: number; hpMax: number; statuses: { id: StatusId; t: number; dps: number }[]; anim: 'idle' | 'walk' | 'attack' | 'hurt' | 'dead' | 'roll'; animT: number /* secondes depuis le début de l'anim */; flash: number; dore?: number /* particules dorées d'un bonus partagé : 2 cri, 1 aura */ }
export interface Buff { name: string; t: number; duration: number; mods: StatMods; de?: number /* reçu d'un allié : sa place à table */; or?: true /* bonus partagé : particules dorées au sol */; aura?: true /* tant que l'on reste près de qui la porte */ }
/** Temps de jeu réel, en secondes, fenêtres comprises, pauses et menu exclus. Facultatif : la version de sauvegarde ne change pas. */
export interface PlayTime { played?: number; playedFrom?: number /* partie commencée avant ce compteur : jour (monde) ou niveau (personnage) d'où il part */ }
export interface PlayerState extends Actor, PlayTime {
  name: string; look: SpriteLook; weapon: WeaponFam | null /* arme de prédilection */; arms: WeaponFam[] /* toutes les armes apprises, prédilection comprise */; specs: SpecId[] /* 0 à 2 */; mastery: Partial<Record<SpecId, number>>; auras: string[]; level: number; xp: number; xpNext: number; attrPoints: number; skillPoints: number; attrs: Record<AttrKey, number>;
  stamina: number; mana: number; hunger: number; thirst: number; warmth: number; // besoins : 0..100, 100 = comblé
  gold: number; inv: (ItemStack | null)[]; equip: Partial<Record<EquipSlot, ItemStack>>; tools: Partial<Record<ToolKind, ItemStack>> /* outils portés, hors du sac */; bar: (BarSlot | null)[] /* BAR cases */; held: string | null /* outil porté ou torche du sac en main ; null : l'arme */;
  skills: Record<string, number>; cooldowns: Record<string, number>; buffs: Buff[];
  profs: Record<ProfId, { level: number; xp: number; next: number }>; recipes: string[]; rank: number; rep: Record<string, number> /* par settlement */; derived: Derived; weight: number; atkCd: number; atkCd2?: number /* main 2 */; swing?: 1 | 2 /* main du dernier coup */; dodgeT: number; dodgeCd: number; blocking: boolean;
  respawn: { x: number; y: number }; bed: { x: number; y: number } | null /* dernière couche où l'on a dormi : repère « Ton domaine » des cartes */; kills: number; deaths: number;
}
export interface CreatureState extends Actor { def: string; level: number; home: { x: number; y: number }; target: number | null; aiState: string; aiT: number; atkCd: number; ally?: boolean; life?: number; buffs?: Buff[] /* compagnon : bonus reçus */; boss?: boolean; elite?: boolean /* sous-boss : gardien d'étage */; k?: { dmg: number; armor: number; gold: number; hp?: number /* sans le renfort par dizaine */; tens?: number /* dizaines du niveau de référence : vie et résistance */ } /* adapté au niveau, voir core/scaling.ts */; quest?: string /* venue d'un assaut de quête */; raid?: boolean; telegraph?: Telegraph; fury?: boolean /* boss en seconde phase */; leurre?: number /* reflet d'un maître : son eid */; traces?: DangerZone[] /* sol qui brûle encore : t descend de max à 0 */ }
export interface NpcState extends Actor { def: string; settlement: string }
export interface VillagerState extends Actor { id: number; name: string; look: SpriteLook; job: number | null /* sid de la construction */; bed?: number /* sid du bâtiment où il dort ; absent : sans lit */; mood: number /* 0..100 */; place?: number /* garde : sa place dans la tour ou le poste */; down?: boolean /* garde hors de combat jusqu'au matin */; swing?: 1 | 2 /* main du dernier coup */; unpaid?: boolean /* solde impayée à la dernière aube : il ne travaille pas */ }
export interface NodeState { nid: number; def: string; x: number; y: number /* tuile entière */; hp: number; respawnAt: number | null /* jour décimal ; non null = récolté */; hitT: number }
export interface StructState { sid: number; def: string; owner?: { id: string; name: string } /* logis : personnage à qui il appartient */; name?: string /* coffre renommé par le joueur */; banner?: BannerLook /* bannière personnalisée ; absent : aspect d'origine */; x: number; y: number /* coin haut-gauche */; hp: number; max?: number /* vie pleine, notée quand il est abîmé ; absent : intact */; out?: boolean /* autel éteint, à réparer */; gold?: number /* caisse commune, à l'autel du domaine */; open?: boolean; items?: (ItemStack | null)[]; kits?: GuardKit[] /* équipement confié aux gardes, un par place */; bell?: ItemStack /* cloche suspendue dans la chapelle */; crop?: { id: string; plantedDay: number; watered: boolean; growth: number /* 0..1 */ }; queue?: CraftJob[]; orders?: OrderState[] /* commandes confiées au villageois du poste */; ordersAt?: number /* heure de jeu jusqu'où elles ont avancé */; busy?: number /* heures qu'elles lui ont prises depuis l'aube */; task?: string /* production choisie : id de JobTask, ou de CropDef pour une parcelle ; absent = la première, ou selon la saison */; seances?: number /* séances faites ce jour-là, un bit chacune ; absent : toutes */; helped?: number /* dernier jour où le joueur y a mis la main */; hitT: number }
/** Ce qu'un garde peut porter. Rien ne s'y use. */
export const GUARD_SLOTS = ['arme', 'bouclier', 'tete', 'torse', 'jambes', 'pieds'] as const;
export type GuardSlot = typeof GUARD_SLOTS[number];
export type GuardKit = Partial<Record<GuardSlot, ItemStack>>;
/** Une place de garde, telle que l'interface la montre. */
export interface GuardInfo { worker: VillagerState | null; kit: GuardKit; hpMax: number; armor: number; min: number; max: number; interval: number; blocks: string[] }
export interface GuardPost { sid: number; place: string; near: boolean /* le joueur peut toucher à l'équipement */; guards: GuardInfo[] }
export interface CraftJob { recipe: string; qty: number; t: number; total: number; grade?: number; own?: string /* personnage qui l'a lancée : l'ouvrage lui revient */ }
/** Commande passée à un villageois. Durées en heures de travail, matériaux déjà sortis des coffres. */
export interface OrderState { recipe: string; qty: number; grade?: number; t: number /* sur la pièce en cours */; total: number /* par pièce */; trip: number /* trajet restant vers les coffres */; trip0: number; from: number /* sid du coffre le plus loin */; level: number /* pratique du joueur à la commande */; full?: boolean /* finie, mais coffres pleins */; by?: string /* maçon qui la demande ; absent : le joueur */ }
/** Ce que donnerait une commande, et ce qui l'empêche. */
export interface OrderInfo { sid: number; worker: string; job: string; ok: boolean; reasons: string[]; needs: (Cost & { have: number })[] /* par fabrication, dans les coffres à sa portée */; hours: number /* de travail par fabrication, humeur comprise, hors trajet */; chest: string /* où ce sera rangé */ }
export interface OrderRow { sid: number; i: number; recipe: string; qty: number; grade: number; by?: string /* maçon qui la demande */; worker: string /* vide : personne */; job: string; t: number; total: number; hours: number /* de travail restantes */; wait: string /* ce qui l'arrête */; doing: string }
/** Chantier : plan posé, matériaux apportés peu à peu. Sans collision ni effet tant qu'il n'est pas fini. */
export interface PlanState { pid: number; def: string; x: number; y: number; given: Record<string, number> }
export interface DropState { did: number; x: number; y: number; item: ItemStack | null; gold?: number; t: number; bag?: ItemStack[] /* ce que laisse un joueur mort : une tombe le marque */ }
/** Arme que l'on voit voler. */
export type Lance = 'couteau' | 'couteau_poison' | 'hachette';
export interface ProjectileState { pid: number; x: number; y: number; vx: number; vy: number; life: number; from: 'joueur' | 'ennemi'; kind: 'arrow' | 'fire' | 'frost' | 'poison' | 'holy' | 'bolt'; r: number; trait?: true /* flèche ou carreau élémentaire */; lance?: Lance /* arme lancée : elle vole à la place d'une flèche */ }
export interface MapState {
  id: string /* 'monde', 'logis', 'arene' ou 'cave:<caveId>:<étage>' */; kind: 'monde' | 'grotte' | 'logis' | 'arene'; name: string; w: number; h: number; tiles: Uint8Array; explored: Uint8Array; dark: boolean; theme?: CaveDef['theme'];
  nodes: Map<number, NodeState>; creatures: CreatureState[]; npcs: NpcState[]; villagers: VillagerState[]; structs: StructState[]; plans?: PlanState[]; drops: DropState[]; projectiles: ProjectileState[];
  gates?: { place: string; tiles: { x: number; y: number }[]; dir: 'h' | 'v' }[];
  portals: { x: number; y: number; kind: 'cave' | 'sortie' | 'descente'; cave: string; floor: number; label: string }[]; places: { id: string; name: string; kind: 'ville' | 'comptoir' | 'cave' | 'depart'; x: number; y: number; r: number; known: boolean }[]; decor: { kind: 'torch' | 'well' | 'crate' | 'cart' | 'sign' | 'grave' | 'candles' | 'pillar' | 'shelf' | 'table' | 'barrel' | 'rack' | 'statue' | 'carpet' | 'bench'; x: number; y: number }[];
}
/** Autel dressé pour une quête « tenir les abords » : coin haut-gauche, deux tuiles de côté. `bas` : tombé, relevé quand le joueur s'éloigne. */
export interface AutelState { x: number; y: number; hp: number; hpMax: number; bas?: boolean }
export interface QuestState { id: string; status: 'active' | 'prete' | 'finie'; counts: number[]; contract?: QuestDef /* contrats générés */; choice?: string /* décision prise */; autel?: AutelState; perdue?: boolean /* annonce échouée : close sans paie */ }
export interface GameState extends PlayTime /* du monde, tous personnages confondus */ {
  version: number; seed: number; gen: number /* version du placement des lieux, voir sim/worldgen.ts */; time: number /* heures de jeu écoulées depuis le début, départ 8h jour 1 */; rang?: number /* rang du domaine, commun à ses joueurs */; player: PlayerState; map: MapState; world: MapState /* carte extérieure toujours conservée ; === map quand dehors */; logis: MapState /* intérieur du personnage, le même dans tous ses mondes */;
  quests: Record<string, QuestState>; flags: Record<string, boolean | number>; nextRaidDay: number; raidActive: boolean; weather: 'clair' | 'pluie' | 'neige' | 'brume'; over: boolean /* mort en cours */; shops: Record<string, { stock: ItemStack[]; day: number }>; handCraft: CraftJob[]; difficulty: Difficulty;
}
export type Difficulty = 'paisible' | 'normal' | 'rude';
/** Poste de travail d'un villageois : un bâtiment, ou un groupe de parcelles voisines. */
export interface PostInfo {
  sid: number /* bâtiment, ou première parcelle du groupe */; job: string; place: string /* bâtiment, ou nombre de parcelles */; worker: VillagerState | null; rate: number /* rendement selon l'humeur, 0..1 */;
  task: string; tasks: { id: string; name: string }[] /* vide : une seule production */; perDay: Cost[] /* moyenne, humeur bonne */; needs: (Cost & { have: number })[]; plots?: number[]; crops: { name: string; n: number; ripe: number /* 0..1, la plus avancée */ }[]; haul?: number /* maçon : matériaux portés par heure */; sites?: { name: string; have: number; need: number }[] /* maçon : chantiers du dehors ; needs est alors ce qui leur manque */; asks?: { item: string; qty: number; who: string; job: string; state: string }[] /* maçon : ce qu'il demande aux autres */; asked?: { item: string; qty: number; by: string } /* ce que le maçon lui demande */; heal?: HealAura /* prêtre */; fuses?: boolean /* armurier */; blocks: string[] /* ce qui l'arrête ou le ralentit */;
}

// ==================== API DE LA SIMULATION (src/sim/index.ts) ====================
export interface InputState { mx: number; my: number /* -1..1 */; aimX: number; aimY: number /* tuiles */; attack: boolean /* main 1 */; attack2?: boolean /* main 2 : coup, ou garde avec un bouclier ou une main libre */; sprint: boolean; block: boolean; dodge: boolean /* impulsion */; interact?: boolean /* touche d'action maintenue : relever un allié */ }
export type Result = { ok: true; msg?: string } | { ok: false; msg: string };
export type PanelId = 'inventaire' | 'perso' | 'competences' | 'artisanat' | 'construction' | 'quetes' | 'historique' | 'carte' | 'coffre' | 'pnj' | 'domaine' | 'doleances' | 'marche' | 'ouvrage' | 'menu' | 'choix' | 'arene' | 'chapelle' | 'autel';
export type InteractTarget = { kind: 'npc' | 'struct' | 'plan' | 'node' | 'portal' | 'drop' | 'water' | 'villager' | 'allie'; id: number; x: number; y: number; label: string };
export type GameEvent =
  | { type: 'toast'; msg: string; tone: 'info' | 'bon' | 'mauvais' | 'quete'; item?: ItemStack /* pièce reçue : l'interface y joint son verdict de puissance */ }
  | { type: 'damage'; x: number; y: number; amount: number; crit: boolean; on: 'joueur' | 'ennemi' | 'struct' | 'node'; dmgType?: DamageType }
  | { type: 'text'; x: number; y: number; msg: string; color: string }
  | { type: 'gain'; n: number; label: string; color: string } // objet ou expérience reçus : défilent l'un après l'autre au-dessus du héros
  | { type: 'fx'; kind: 'slash' | 'whirl' | 'explosion' | 'heal' | 'buff' | 'dash' | 'hit' | 'chop' | 'mine' | 'pick' | 'build' | 'levelup' | 'summon' | 'splash' | 'death' | 'shout' | 'blink'; x: number; y: number; r?: number; dir?: number; dmgType?: DamageType }
  | { type: 'sfx'; id: SfxId }
  | { type: 'open'; panel: PanelId; id?: number /* npc: index dans map.npcs ; struct: sid */; station?: StationId }
  | { type: 'map' } | { type: 'death' } | { type: 'debout' /* relevé, ou sorti d'un duel */ } | { type: 'ferme' /* fermer les fenêtres */ } | { type: 'chat'; who: string; msg: string } | { type: 'levelup'; level: number } | { type: 'raid'; name: string; on: boolean } | { type: 'rank'; rank: number } | { type: 'changed' /* inventaire/quêtes/etc. : rafraîchir l'UI */ } | { type: 'victory' } | { type: 'choice'; kind: 'arme' | 'spec' } /* un choix de progression attend */;
export type SfxId = 'swing' | 'hit' | 'hurt' | 'chop' | 'mine' | 'pick' | 'pickup' | 'eat' | 'drink' | 'craft' | 'build' | 'break' | 'coin' | 'quest' | 'levelup' | 'open' | 'close' | 'fire' | 'frost' | 'holy' | 'death' | 'horn' | 'splash' | 'error' | 'door' | 'click';
export interface NewGameOpts { name: string; seed: number; look: SpriteLook; difficulty: Difficulty; monde?: string /* nom du monde */ }

export interface QuestTarget { quest: string; name: string; label: string; x: number; y: number; main: boolean; kind: QuestKind }
/** Trois familles de quêtes, trois couleurs : histoire (orange vif), quête unique (jaune), annonce ou doléance (parchemin). */
export type QuestKind = 'principale' | 'unique' | 'annonce';
export const QUEST_COLOR: Record<QuestKind, string> = { principale: '#ff6a13', unique: '#ffd34d', annonce: '#e9d8ae' };
export interface UnitInfo { key: string; name: string; sub: string; level: number; hp?: number; hpMax?: number; tone: 'ennemi' | 'neutre' | 'ami'; x: number; y: number; armor?: number /* part des coups physiques que son armure retire, en % */; res?: Partial<Record<DamageType, number>> /* résistances, en % ; négatif : faiblesse */ }

/** Coup de main du joueur dans un bâtiment de production : une journée de production en `hours` heures, une fois par jour. */
/** Travail en cours, à plusieurs. */
export interface WorkInfo { lieu: string; reste: number /* secondes, arrondies au-dessus */; part: number /* 0..1 */ }
export interface HandWork { sid: number; hours: number; part: number /* séance du jour : 0 ou 1 */; reste: number /* séances encore à faire aujourd'hui */; prof: ProfId; gives: Cost[]; needs: (Cost & { have: number })[] /* sac et coffres proches */; haul?: number /* loge du maçon : matériaux portés */; sites?: { name: string; have: number; need: number }[]; reasons: string[] /* ce qui l'empêche */ }
/** Duel entre joueurs dans l'arène : le salon où l'on choisit son camp, puis le combat. `moi` : camp du joueur, 0 s'il n'y est pas. */
export interface DuelInfo { phase: 'salon' | 'annonce' | 'combat' | 'fin'; mode: 'equipes' | 'ffa'; t: number; moi: number; joueurs: { nom: string; niveau: number; camp: number; debout: boolean }[]; gagnants: string; pret: boolean; attend: string /* ce qui manque pour commencer */ }
/** Un autre joueur de la partie. `corps` n'est donné que s'il est sur la même carte. */
export interface Compagnon { slot: number; nom: string; niveau: number; hp: number; hpMax: number; over: boolean; lieu: string; ennemi: boolean; corps: PlayerState | null }
/** L'arène vue du joueur, dehors comme dedans. Pendant le répit, `reward` est ce que la vague vient de rapporter, déjà au sac. */
export interface ArenaInfo {
  inside: boolean; record: number /* plus haute vague remportée */; next: { wave: number; level: number; count: number; kind: WaveKind; chief: boolean /* menée par un champion */ };
  wave: number; phase: 'annonce' | 'combat' | 'repit'; name: string /* troupe */; level: number; left: number; total: number; count: number /* secondes avant l'arrivée */; reward: { gold: number; items: ItemStack[] } | null;
}
/** Réparation d'un objet : ce qu'elle coûte, ce que le joueur a sous la main, et s'il est près d'un établi ou d'une forge. */
export interface RepairNeeds { near: boolean; cost: { id: string; qty: number; have: number }[] }
export interface IGame {
  readonly content: Content; state: GameState;
  on(fn: (e: GameEvent) => void): () => void;
  update(dt: number, input: InputState): void; // dt plafonné à 0.1 par l'appelant
  // à plusieurs
  others(): Compagnon[] /* les autres joueurs de la partie */; adverse(c: CreatureState): boolean /* à combattre : toute créature, sauf les invocations de son camp */; revive(): { nom: string; part: number /* 0..1 */; par: boolean /* c'est lui qui me relève */ } | null; parle(msg: string): void /* message à tous les joueurs */; sleepers(): { dort: boolean; n: number; faut: number } | null /* qui dort, quand il faut être plusieurs */; wake(): void; aimedAlly(): string | null /* allié que visent les soins */;
  duelInfo(): DuelInfo | null; duelJoin(camp: number): Result; duelMode(mode: 'equipes' | 'ffa'): Result; duelLeave(): Result; duelStart(): Result;
  arenaInfo(): ArenaInfo; enterArena(sid: number): Result; nextWave(): Result; leaveArena(): Result /* à tout moment, sans rien perdre */;
  save(): string; // JSON, personnage et monde ensemble ; load via loadGame() ; séparés par sim/docs.ts
  readonly ids: { perso: string; monde: string }; readonly monde: string /* nom du monde */; words(t: string): string /* remplace les directions, voir sim/words.ts */;
  // horloge
  hour(): number; day(): number /* 1.. */; season(): SeasonId; daylight(): number /* 0 nuit..1 plein jour */; biomeAt(x: number, y: number): BiomeId; isSolid(x: number, y: number): boolean;
  // interaction contextuelle (touche E)
  interactTarget(): InteractTarget | null; interact(): Result;
  // inventaire
  count(id: string): number; moveItem(from: number, to: number): void; splitItem(i: number): Result; dropItem(i: number, qty?: number): Result; useItem(i: number): Result; equipItem(i: number, hand?: 1 | 2, sid?: number /* case de cet arsenal, au lieu du sac */): Result; swapHands(): Result; gearMods(): StatMods /* tout ce que donne l'équipement porté */; unequip(slot: WornSlot, sid?: number /* vers cet arsenal */): Result; sortInv(by?: SortKey /* poids */): void /* tout, le sac rempli d'abord */; sortSpace(space: 'base' | 'sac' | number /* rangement */, by: SortKey): Result;
  setBar(slot: number, b: BarSlot | null): Result; useBar(slot: number): Result; nextHand(): Result /* passe de l'arme à chaque outil porté, puis à l'arme */; twoHanded(): boolean /* arme à deux mains */; rightBar(): boolean /* le clic droit lance la case 0 : arme à deux mains sans attaque secondaire */; repairItem(i: number | WornSlot): Result /* établi/forge à proximité, coûte des matériaux */; repairNeeds(s: ItemStack): RepairNeeds | null /* null : rien à réparer */;
  itemName(s: ItemStack): string; itemMods(s: ItemStack): StatMods /* base × qualité + affixes */; weaponDamage(s: ItemStack): [number, number] | null;
  itemScore(s: ItemStack): number /* puissance, voir sim/score.ts */; upgrade(s: ItemStack): Upgrade | null; power(s: ItemStack): { v: number; cap: boolean } /* puissance pour ce personnage : sans l'armure qui passe le plafond */; rivals(s: ItemStack): { s: ItemStack; slot: WornSlot }[] /* objets portés qu'il remplacerait */;
  // conteneurs
  transfer(sid: number, dir: 'versCoffre' | 'versSac', index: number, qty?: number): Result; transferAll(sid: number, dir: 'versCoffre' | 'versSac'): Result; canRename(st: StructState): boolean /* coffre ou grand coffre */; structName(st: StructState): string; renameChest(sid: number, name: string): Result /* vide : nom d'origine */;
  // chapelle
  chapelInfo(sid: number): ChapelInfo | null; hangBell(sid: number, invIndex: number): Result; takeBell(sid: number): Result; villageBell(): BellDef | null /* celle qui profite au village */;
  // bannières
  banners(): StructState[] /* du dehors, puis du Logis */; setBanner(sid: number, look: Partial<BannerLook>): Result; copyBanner(sid: number): Result /* même aspect pour toutes */;
  // artisanat (matériaux pris dans le sac et les coffres à moins de 10 tuiles de l'atelier ; à la main ou au chantier, à moins de 12 du joueur)
  available(id: string, station?: StationId): number; workArea(sid: number): { tiles: { x: number; y: number }[]; chests: number[] } | null /* surbrillance d'un atelier, d'un champ ou d'une chapelle */;
  nearbyStations(): StationId[]; canCraft(recipeId: string, qty?: number, grade?: number): { ok: boolean; reasons: string[] }; craft(recipeId: string, qty: number, grade?: number): Result; gradePreview(recipeId: string, grade: number): ItemStack; gradeLevel(recipeId: string, grade: number): number | null /* pratique requise ; null = sans objet */; cancelCraft(index: number): void;
  // commandes aux villageois : de n'importe où, coffres à 50 cases au plus de leur atelier
  orderInfo(recipeId: string, qty?: number, grade?: number): OrderInfo | null /* aucun villageois à cet atelier */; orderHint(recipeId: string): string; orderable(): Record<string, string> /* recettes faisables tout de suite, et par qui */; order(recipeId: string, qty: number, grade?: number): Result; orders(): OrderRow[]; cancelOrder(sid: number, i: number): Result;
  // construction
  questAltars(): (AutelState & { quest: string; held: boolean /* la vague est là */ })[]; altarLock(d: BuildDef): string | null /* pourquoi Village et Production sont fermés */;
  canPlace(defId: string, x: number, y: number): Result; place(defId: string, x: number, y: number): Result /* bâtit si tout est là, sinon pose un plan */; contribute(pid: number): Result; removePlan(pid: number): Result; demolish(sid: number): Result; repairStruct(sid: number): Result; turnStruct(id: number): Result /* construction ou chantier, tourné sur place */; prestige(): number;
  // personnage
  spendAttr(a: AttrKey): Result; learnSkill(id: string): Result; canLearn(id: string): Result; castSkill(id: string): Result; itemPowers(): { def: PowerDef; rank: number; slot: EquipSlot }[] /* capacités de l'équipement porté */; usePower(id?: string): Result /* sans id : la première prête, d'abord parmi celles qui ne sont pas dans la barre */; wait(hours: number): Result;
  pendingChoice(): 'arme' | 'spec' | null; chooseWeapon(f: WeaponFam): Result; respecAttrs(): Result /* rend les points d'attribut, contre RESPEC_PRICE deniers */; attrsPlaced(): number; respecSkills(tree?: TreeId): Result /* rend les points de compétence : tous, ou ceux de la page Armes ou d'une spécialisation */; skillsPlaced(tree?: TreeId): number; armActive(f: WeaponFam): boolean /* arme (ou bouclier) de cette famille en main */; hitRange(mult: number, type: DamageType, skill?: SkillDef): [number, number] /* fourchette avant armure, avec la main et l'attribut de la compétence si elle est donnée */; skillForce(type: DamageType, skill?: SkillDef): SkillForce /* ce qui fait la force d'une compétence de ce type */; canShoot(): boolean /* arme de tir dans une des deux mains */;
  questTargets(): QuestTarget[]; unitAt(x: number, y: number): UnitInfo | null; chooseSpec(s: SpecId): Result; raiseMastery(s: SpecId): Result; toggleAura(id: string): Result; className(): string; weaponFam(): WeaponFam | null /* famille de l'arme en main */;
  // PNJ (npc = index dans state.map.npcs ; pour acheter et vendre, un étal du domaine se désigne par -sid)
  shopStock(npc: number): ItemStack[]; buyPrice(npc: number, s: ItemStack): number; sellPrice(npc: number, s: ItemStack): number; buy(npc: number, i: number, qty: number): Result; sell(npc: number, invIndex: number, qty: number): Result; sellMany(npc: number, list: number[]): Result /* piles entières */;
  lockItem(i: number | WornSlot): Result; weakItems(): WeakItem[]; salvageInfo(s: ItemStack): SalvageInfo; salvageYield(list: number[]): { id: string; min: number; max: number }[]; salvage(list: number[]): Result;
  meltInfo(s: ItemStack): MeltInfo; meltYield(list: number[]): { id: string; min: number; max: number }[]; melt(list: number[]): Result;
  /** Fusion. `npc` : l'artisan, et les pièces sont celles du sac ; ou moins le numéro d'un arsenal, et ce sont celles de ses cases. */
  armorer(sid: number): VillagerState | null /* qui fusionne à cet arsenal ; null sans villageois, ou solde impayée */;
  fuseRefusal(npc: number, s: ItemStack): string | null; fuseKind(s: ItemStack): string; fusePlan(npc: number, list: number[], keep?: FuseKeep): FusePlan | null; fuse(npc: number, list: number[], keep?: FuseKeep): Result & { item?: ItemStack };
  train(npc: number, prof: ProfId): Result; trainPrice(npc: number, prof: ProfId): number | null; sleepInn(npc: number): Result; respec(npc: number): Result; restyle(npc: number, look: SpriteLook): Result /* chez le barbier */; recruit(npc: number): Result; recruitPrice(): number; /** Caisse de l'autel du domaine ; null : pas d'autel. */ vault(): { sid: number; gold: number; near: boolean } | null; /** Dépose des deniers dans la caisse, ou en reprend si `n` est négatif ; au plus ce qu'il y a. */ moveGold(n: number): Result; payLevel(): number /* niveau sur lequel se règle la solde */; purses(): number[] /* deniers de chaque joueur de la partie */; payable(): number /* soldes que caisse et bourses peuvent payer */; wage(): number /* solde d'un villageois, par jour */; travelOptions(npc: number): { id: string; name: string; price: number; closed?: string /* pourquoi la porte est fermée */ }[]; gateOpen(place: string): boolean; travel(npc: number, place: string): Result;
  // quêtes
  /** Doléances du jour, et celles à rendre à un villageois. */
  doleances(): QuestDef[]; citizenQuests(id: number): { active: QuestDef[]; ready: QuestDef[] }; acceptDoleance(sid: number, id: string): Result; turnInCitizen(villager: number, id: string): Result;
  questKind(d: QuestDef): QuestKind; questReceiver(d: QuestDef): { name: string; where: string } | null /* à qui la rendre */; whoWhere(npc: string): string /* « Eudes, à Fontforge » */; nextStory(): QuestDef | null /* prochaine quête de l'histoire à prendre, si aucune autre n'est en cours, sauf une quête de rang, qui prend son temps */; storyPause(): { def: QuestDef; need: string } | null /* l'histoire attend un palier */;
  questDef(id: string): QuestDef; questsAt(npc: number): { offer: QuestDef[]; active: QuestDef[]; ready: QuestDef[] }; acceptQuest(npc: number, id: string): Result; turnIn(npc: number, id: string, choice?: string): Result; questXp(d: QuestDef): number; npcLine(def: string): string | null /* réplique de quête du dernier échange */; abandonQuest(id: string): void;
  // domaine
  posts(): PostInfo[]; postInfo(sid: number): PostInfo | null /* poste d'un bâtiment ou d'une parcelle */; postNear(): number | null /* poste à portée de main */; setTask(sid: number, task: string): Result /* '' : la production par défaut */; stallKeeper(sid: number): VillagerState | null /* colporteur d'un étal ouvert */; handWork(sid: number): HandWork | null; work(sid: number): Result; workInfo(): WorkInfo | null /* compteur du travail en cours */;
  guardPosts(): GuardPost[]; guardPost(sid: number): GuardPost | null; setGuard(sid: number, place: number, villager: number | null): Result; guardRefusal(s: ItemStack): string | null /* pourquoi un garde ne peut pas porter cet objet */; equipGuard(sid: number, place: number, invIndex: number, slot?: GuardSlot): Result; unequipGuard(sid: number, place: number, slot: GuardSlot): Result;
  assignVillager(id: number, sid: number | null): Result; villagerBed(id: number): { name: string; mates: string[] } | null /* où il dort, et avec qui ; null : sans lit */; dismissVillager(id: number): Result; nextRank(): RankDef | null; canRankUp(): Result; rankUp(): Result; respawn(): void;
}
/** src/sim/index.ts exporte : newGame(content: Content, opts: NewGameOpts): IGame ; loadGame(content: Content, json: string): IGame */

// ==================== API RENDU (src/render/index.ts) ET AUDIO (src/audio/index.ts) ====================
export interface Ghost { def: string; x: number; y: number; ok: boolean }
export interface IRenderer {
  resize(w: number, h: number, dpr: number): void; attach(game: IGame): void; render(dt: number): void;
  zoom: number /* pixels CSS par tuile, défaut 44, bornes 24..72 */; screenToWorld(sx: number, sy: number): { x: number; y: number }; worldToScreen(x: number, y: number): { x: number; y: number };
  setGhost(g: Ghost | null): void; setHighlight(t: InteractTarget | null): void; setArea(sid: number | null): void /* zone de travail d'un atelier */; interactKey: string /* étiquette de la touche d'interaction */;
}
/** src/render/index.ts exporte : createRenderer(canvas: HTMLCanvasElement): IRenderer ; drawIcon(ctx, icon: IconSpec, size: number): void (dans le carré 0..size) ;
 *  drawCharacter(ctx, look: SpriteLook, size: number, opts?: {weapon?: IconSpec; anim?: string; t?: number; dir?: number}): void ; drawMap(canvas: HTMLCanvasElement, game: IGame, opts: { cx: number; cy: number; tilesAcross: number; markers: boolean }): void */
export interface IAudio { unlock(): void /* premier geste utilisateur */; attach(game: IGame): void; update(dt: number): void; play(id: SfxId): void; setVolume(kind: 'musique' | 'effets', v: number): void; setMood(m: 'titre' | 'auto'): void }
/** src/audio/index.ts exporte : createAudio(): IAudio */
