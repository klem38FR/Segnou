import type { BuildDef, IconShape } from '../core/types';
import { byId, costs } from './util';
type X = Partial<Omit<BuildDef, 'cost' | 'id'>> & { ic?: [IconShape, string] };
const B = (id: string, name: string, cat: BuildDef['cat'], sprite: BuildDef['sprite'], w: number, h: number, cost: string, hp: number, prestige: number, xp: number, desc: string, x: X = {}): BuildDef => {
  const { ic = ['hammer', '#b98a55'], ...rest } = x;
  return { id, name, desc, cat, sprite, icon: { shape: ic[0], color: ic[1] }, w, h, cost: costs(cost), hp, solid: true, prestige, xp, ...rest };
};
/** Métier d'un bâtiment. `alt` : autres productions au choix, « sortie < entrée ». Elles rendent au plus ce que donnerait la recette, avec les mêmes matières. */
const job = (id: string, name: string, prof: NonNullable<BuildDef['job']>['prof'], perDay: string, needs?: string, alt: string[] = []) => {
  const task = (out: string, use?: string) => { const o = costs(out); return { id: o[0].id + (use ? ':' + costs(use)[0].id : ''), perDay: o, ...(use ? { needs: costs(use) } : {}) }; };
  const first = task(perDay, needs); return { job: { id, name, prof, perDay: first.perDay, ...(first.needs ? { needs: first.needs } : {}), ...(alt.length ? { tasks: [first, ...alt.map(a => { const [o, i] = a.split(' < '); return task(o, i); })] } : {}) } };
};
/** Parcelles tenues par un seul cultivateur. */
const PLOTS = 6;
/** Soins du prêtre : portée autour de la chapelle, et part de la vie maximale rendue par seconde. */
const CURE = { range: 10, pct: 1 };
/** Matériaux qu'un maçon porte aux chantiers en une heure de jour, humeur bonne. */
const HAUL = 20;
/** Étal du domaine : l'ordinaire seulement, ni équipement ni potions. Les villes gardent leurs marchands. */
const STALL: BuildDef['stall'] = { buys: ['ressource', 'composant', 'nourriture', 'graine', 'munition', 'outil'], stock: costs('sel:12 corde:8 clous:40 toile:4 charbon:10 torche:8 outre:2 bandage:4 graine_ble:10 graine_orge:10 graine_navet:12 graine_lin:8') };

/** Pièces d'enceinte que le joueur peut tourner. Chacune reçoit une variante nord-sud, `<id>_v`, d'emprise échangée. */
const TURNS = ['palissade', 'portail', 'porte_bois', 'porte_pierre'];
const turnable = (all: Record<string, BuildDef>) => { for (const id of TURNS) { const b = all[id], v = id + '_v'; b.turn = v; all[v] = { ...b, id: v, w: b.h, h: b.w, turn: id, base: id, vert: true }; } return all; };

export const builds = turnable(byId<BuildDef>([
  // ----- Survie -----
  B('feu_camp', 'Feu de camp', 'survie', 'campfire', 1, 1, 'branche:4 pierre:5', 60, 1, 8, "Cuit, chauffe, éclaire. Le début de tout.", { solid: false, station: 'feu', stationTier: 1, light: 6, heat: 25, ic: ['fire', '#e8963a'] }),
  B('foyer_pierre', 'Foyer de pierre', 'survie', 'campfire', 1, 1, 'pierre:20 argile:6', 200, 3, 16, "Un feu qui a trouvé une maison.", { station: 'feu', stationTier: 2, light: 7, heat: 32, ic: ['fire', '#c75b2a'] }),
  B('paillasse', 'Paillasse', 'survie', 'bedroll', 1, 2, 'fibre:10 branche:4', 40, 1, 8, "Permet de dormir et fixe le point de retour. Les puces sont comprises.", { solid: false, beds: 1, ic: ['fiber', '#c2a569'] }),
  B('collecteur_pluie', 'Collecteur de pluie', 'survie', 'raincollector', 1, 1, 'planche:6 roseau:6', 90, 2, 12, "Le ciel paie enfin quelque chose. Donne de l'eau à boire.", { water: true, ic: ['waterskin', '#6d9fc4'] }),
  B('puits', 'Puits', 'survie', 'well', 2, 2, 'pierre:40 planche:8 corde:4', 500, 8, 40, "De l'eau claire à domicile, hiver compris.", { water: true, reqLevel: 4, ic: ['waterskin', '#4b7fa8'] }),
  // Construction libre : sols, murs, portes, rangements et lit
  B('sol_bois', 'Plancher', 'survie', 'floor_wood', 1, 1, 'planche:2', 80, 0, 1, "Les pieds au sec.", { floor: true, solid: false, ic: ['plank', '#b98a55'] }),
  B('sol_pierre', 'Dallage', 'survie', 'floor_stone', 1, 1, 'pierre:3', 160, 0, 1, "Froid, net, durable.", { floor: true, solid: false, ic: ['stone', '#8f8d86'] }),
  B('pont', 'Pont', 'survie', 'bridge', 1, 1, 'planche:4 corde:1', 200, 0, 2, "Une travée à la fois. La rivière n'a pas été consultée. Se pose sur l'eau, même profonde, et laisse aussi passer les bêtes.", { floor: true, bridge: true, solid: false, ic: ['plank', '#a27a50'] }),
  B('mur_bois', 'Mur de bois', 'survie', 'wall_wood', 1, 1, 'bois:2', 160, 0, 2, "Arrête le vent et les curieux.", { ic: ['wall', '#8a6238'] }),
  B('mur_pierre', 'Mur de pierre', 'survie', 'wall_stone', 1, 1, 'pierre:5 argile:1', 420, 1, 4, "Arrête à peu près tout le reste.", { reqLevel: 3, ic: ['wall', '#8f8d86'] }),
  B('porte_bois', 'Porte de bois', 'survie', 'door_wood', 1, 1, 'planche:4 corde:1', 130, 0, 3, "À fermer derrière soi, merci.", { door: true, ic: ['plank', '#7d5531'] }),
  B('porte_pierre', 'Porte ferrée', 'survie', 'door_stone', 1, 1, 'planche:6 clous:8 lingot_fer:1', 380, 1, 6, "Les loups frappent. Elle ne répond pas.", { door: true, reqLevel: 5, ic: ['plank', '#5c6b7a'] }),
  B('coffre', 'Coffre', 'survie', 'chest', 1, 1, 'planche:6', 120, 1, 6, "Trente cases pour les choses dont on aura besoin un jour.", { storage: 30, ic: ['plank', '#a57c44'] }),
  B('grand_coffre', 'Grand coffre', 'survie', 'bigchest', 2, 1, 'planche:16 clous:10', 260, 3, 14, "Cent cases. On y a déjà perdu un oncle.", { storage: 100, reqLevel: 4, ic: ['plank', '#7d5531'] }),
  B('lit', 'Lit', 'survie', 'bed', 1, 2, 'planche:8 toile:2 fibre:8', 120, 3, 14, "On s'y lève moins cassé que la veille.", { beds: 1, ic: ['cloth', '#b5564a'] }),
  // ----- Ateliers -----
  B('etabli', 'Établi', 'atelier', 'workbench', 2, 1, 'bois:8 pierre:4', 150, 2, 15, "Une surface plate, donc une civilisation.", { station: 'etabli', stationTier: 1, ic: ['hammer', '#b98a55'], ...job('menuisier', 'Menuisier', 'menuiserie', 'planche:12', 'bois:6', ['fleche:20 < branche:6 silex:2 plume:4', 'fleche:25 < lingot_fer:1 planche:2 plume:4']) }),
  B('fourneau', 'Fourneau', 'atelier', 'furnace', 2, 2, 'pierre:20 argile:10', 300, 4, 25, "Mange du minerai, recrache des lingots et de la suie.", { station: 'fourneau', stationTier: 1, light: 4, heat: 18, ic: ['fire', '#b3563a'], ...job('fondeur', 'Fondeur', 'forge', 'brique:8', 'argile:12', ['lingot_cuivre:3 < minerai_cuivre:9 charbon_bois:3', 'lingot_fer:2 < minerai_fer:6 charbon:2']) }),
  B('forge', 'Forge', 'atelier', 'forge', 2, 2, 'pierre:24 brique:8 lingot_cuivre:4 bois:6', 350, 7, 40, "L'enclume réveille les voisins. C'est voulu.", { station: 'forge', stationTier: 1, light: 4, heat: 18, ic: ['hammer', '#8b9097'], ...job('forgeron', 'Forgeron', 'forge', 'clous:12', 'lingot_fer:1', ['clous:12 < lingot_cuivre:1']) }),
  B('tannerie', 'Tannerie', 'atelier', 'tannery', 2, 2, 'bois:12 pierre:6 corde:2', 200, 4, 25, "À bâtir sous le vent, par respect.", { station: 'tannerie', stationTier: 1, ic: ['leather', '#8b5a33'], ...job('tanneur', 'Tanneur', 'couture', 'cuir:2', 'peau:4') }),
  B('metier', 'Métier à tisser', 'atelier', 'loom', 2, 1, 'planche:12 corde:3', 180, 4, 25, "Clac, clac, clac. On s'y fait.", { station: 'metier', stationTier: 1, ic: ['cloth', '#d8cdb0'], ...job('tisserand', 'Tisserand', 'couture', 'toile:3', 'lin:7', ['corde:6 < lin:7']) }),
  B('cuisine', 'Cuisine', 'atelier', 'kitchen', 2, 1, 'planche:8 pierre:12 brique:4', 220, 5, 25, "Là où le navet devient presque une bonne nouvelle.", { station: 'cuisine', stationTier: 1, heat: 12, light: 3, ic: ['stew', '#b98a3c'], ...job('cuisinier', 'Cuisinier', 'cuisine', 'pain:4', 'farine:6', ['viande_cuite:5 < viande_crue:5', 'poisson_cuit:5 < poisson:5', 'soupe:3 < navet:6 oignon:3 chou:3']) }),
  B('alambic', 'Alambic', 'atelier', 'alembic', 1, 1, 'lingot_cuivre:4 brique:4 planche:4', 160, 6, 30, "Goutte à goutte, la patience devient remède.", { station: 'alambic', stationTier: 1, reqLevel: 3, ic: ['potion', '#7b5bc4'], ...job('apothicaire', 'Apothicaire', 'alchimie', 'potion_soin:2', 'herbe:6 baies:6', ['potion_mana:2 < fleur_lune:6 baies:4', 'antidote:2 < venin:2 herbe:4', 'onguent:2 < suif:2 herbe:4 resine:2']) }),
  B('moulin', 'Moulin', 'atelier', 'mill', 3, 3, 'planche:24 pierre:30 clous:16 corde:4', 600, 14, 60, "Il tourne, et le pays te regarde autrement.", { station: 'moulin', stationTier: 1, reqLevel: 4, ic: ['flour', '#efe6cf'], ...job('meunier', 'Meunier', 'agriculture', 'farine:8', 'ble:8', ['farine:4 < orge:8']) }),
  // ----- Village -----
  B('autel', 'Autel du domaine', 'village', 'altar', 2, 2, 'pierre:20 bois:6', 2000, 2, 15, "Une pierre, une flamme, et la promesse de rester. Il ouvre Village et Production. Les assaillants viendront pour lui : s'il s'éteint, répare-le.", { altar: true, light: 4, ic: ['fire', '#7fc4d8'] }),
  B('chaumiere', 'Chaumière', 'village', 'house', 4, 3, 'bois:24 planche:16 roseau:20 pierre:12', 700, 10, 60, "Deux couchages pour des villageois. Le toit fume, c'est normal.", { beds: 2, reqRank: 1, light: 3, ic: ['wall', '#c2a569'] }),
  B('maison_longue', 'Maison longue', 'village', 'longhouse', 6, 4, 'bois:40 planche:40 pierre:40 clous:30 roseau:30', 1300, 22, 120, "Quatre couchages, une grande table, des disputes de famille.", { beds: 4, reqRank: 2, light: 4, ic: ['wall', '#8a6238'] }),
  B('logis', 'Logis', 'village', 'logis', 6, 4, 'bois:40 planche:40 pierre:40 clous:30 roseau:30', 1000, 12, 80, "Ta porte à toi. Derrière, une grande maison vide et son jardin clos, les mêmes dans tous tes mondes. Un seul par monde. S'il tombe, rien n'est perdu : rebâtis-le.", { home: true, reqLevel: 3, light: 4, ic: ['wall', '#b3563a'] }),
  B('arene', 'Arène', 'village', 'arena', 5, 5, 'pierre:60 brique:24 bois:30 planche:30 clous:30', 1500, 15, 100, "Du sable, des gradins, et des vagues d'adversaires sans fin. On y tombe sans rien perdre, sauf la face.", { arena: true, reqRank: 1, light: 4, ic: ['sword', '#c98f3a'] }),
  B('chapelle', 'Chapelle', 'village', 'chapel', 3, 5, 'pierre:70 bois:16 planche:24 clous:20 toile:3', 1200, 18, 110, "Trois bancs, une cloche, un courant d'air. Un villageois s'y fait prêtre, et l'on guérit plus vite à portée de sa voix. Une meilleure cloche s'y suspend, et tout le village en profite.", { reqRank: 2, light: 3, ic: ['star', '#f0d58a'], job: { id: 'pretre', name: 'Prêtre', prof: 'alchimie', perDay: [], heal: CURE } }),
  B('entrepot', 'Entrepôt', 'village', 'warehouse', 5, 3, 'bois:40 planche:30 pierre:40 corde:4', 900, 10, 60, "Des sacs, des caisses, et quelqu'un pour jurer que tout est compté. Tes villageois y déposent leurs récoltes, au plus proche.", { storage: 200, pile: 250, reqRank: 1, ic: ['plank', '#c08a4a'] }),
  B('arsenal', 'Arsenal', 'village', 'armory', 5, 3, 'pierre:60 bois:30 planche:40 clous:40 lingot_fer:6', 1400, 16, 100, "Mille clous au mur, et une épée pour chacun. Armes, armures, sacs et outils y attendent leur heure. Un villageois s'y fait armurier : de trois pièces, il tente d'en tirer une meilleure.", { storage: 1000, arsenal: true, reqRank: 2, light: 3, ic: ['shield', '#7d8fa3'], job: { id: 'armurier', name: 'Armurier', prof: 'forge', perDay: [], fuses: true } }),
  B('manoir', 'Manoir', 'village', 'manor', 7, 5, 'pierre:160 bois_dur:20 brique:60 clous:60 etoffe:4 lingot_acier:8', 3500, 70, 400, "Des fenêtres. Des vraies. Six couchages et une place pour ton nom.", { beds: 6, reqRank: 4, light: 6, heat: 10, ic: ['wall', '#b3563a'] }),
  // ----- Production -----
  B('champ', 'Parcelle', 'production', 'farmplot', 2, 2, 'branche:4 pierre:2', 60, 1, 6, "Une graine, de l'eau chaque jour, et de la patience. Un villageois peut en tenir six voisines.", { solid: false, farm: true, ic: ['wheat', '#d9b44a'], job: { id: 'cultivateur', name: 'Cultivateur', prof: 'agriculture', perDay: [], plots: PLOTS } }),
  B('cabane_bucheron', 'Cabane de bûcheron', 'production', 'woodcutter', 3, 2, 'bois:20 planche:8', 400, 6, 35, "Un villageois y fournit du bois chaque jour.", { reqRank: 1, ic: ['axe', '#8b9097'], ...job('bucheron', 'Bûcheron', 'bucheronnage', 'bois:12 branche:4') }),
  B('carriere', 'Carrière', 'production', 'quarry', 3, 3, 'bois:16 pierre:16 corde:4', 500, 7, 40, "Un villageois y tire de la pierre, et parfois de l'argile.", { reqRank: 1, ic: ['pickaxe', '#8f8d86'], ...job('carrier', 'Carrier', 'minage', 'pierre:12 argile:4') }),
  B('puits_mine', 'Puits de mine', 'production', 'mineshaft', 3, 3, 'planche:24 pierre:30 clous:20 corde:6', 700, 14, 80, "Descendre pauvre, remonter noir. Rapporte fer et houille.", { reqRank: 3, ic: ['ore', '#7c5a50'], ...job('mineur', 'Mineur', 'minage', 'minerai_fer:5 charbon:4', 'viande_cuite:1') }),
  B('loge_chasse', 'Loge de chasse', 'production', 'hunterlodge', 3, 2, 'bois:18 peau:4 corde:2', 400, 7, 40, "Un villageois en rapporte viande, peaux et histoires exagérées.", { reqRank: 1, ic: ['bow', '#a57c44'], ...job('chasseur', 'Chasseur', 'chasse', 'viande_crue:4 peau:2 plume:3') }),
  B('hutte_pecheur', 'Hutte de pêcheur', 'production', 'fisherhut', 3, 2, 'bois:14 roseau:16 corde:3', 350, 6, 35, "Pas besoin d'être au bord de l'eau, mais ça aide à y croire.", { reqRank: 1, ic: ['fish', '#7fa0b0'], ...job('pecheur', 'Pêcheur', 'peche', 'poisson:5') }),
  B('grange', 'Grange', 'production', 'barn', 4, 3, 'bois:30 planche:20 clous:12', 800, 10, 60, "Un paysan y engrange blé, orge et lin. Trente cases de réserve.", { storage: 30, reqRank: 2, ic: ['wheat', '#bf9d4e'], ...job('paysan', 'Paysan', 'agriculture', 'ble:8 orge:4 lin:4') }),
  B('poulailler', 'Poulailler', 'production', 'henhouse', 2, 2, 'planche:12 fibre:12 plume:4', 200, 4, 25, "Des œufs, des plumes, et un réveil dont personne ne voulait.", { ic: ['egg', '#eee2c9'], ...job('fermier', 'Volailler', 'agriculture', 'oeuf:5 plume:3', 'orge:1') }),
  B('maconnerie', 'Loge du maçon', 'production', 'mason', 3, 2, 'bois:16 planche:8 pierre:20', 450, 7, 40, "Pose tes plans, garnis tes coffres : son maçon porte les matériaux aux chantiers et les achève. Ce qui manque, il le demande aux autres villageois.", { reqRank: 1, ic: ['hammer', '#b7ab94'], job: { id: 'macon', name: 'Maçon', prof: 'construction', perDay: [], haul: HAUL, tasks: [{ id: 'entraide', perDay: [] }, { id: 'coffres', perDay: [] }] } }),
  B('marche', 'Étal de marché', 'production', 'market', 3, 2, 'planche:20 toile:4 clous:12', 350, 12, 60, "Un villageois s'y fait colporteur : il t'achète tes surplus et te vend l'ordinaire, sans quitter ton domaine.", { reqRank: 2, stall: STALL, ic: ['coin', '#f0c544'], ...job('colporteur', 'Colporteur', 'commerce', 'sel:4 corde:3 clous:6', 'planche:4') }),
  B('doleances', 'Maison des doléances', 'production', 'doleances', 3, 2, 'bois:20 planche:24 clous:20 toile:4', 450, 12, 60, "Tes villageois y clouent leurs demandes du jour, trois au plus. Chacune se rend à celui ou celle qui l'a signée.", { board: true, reqRank: 2, light: 3, ic: ['scroll', '#efe0b8'] }),
  // ----- Défense -----
  B('palissade', 'Palissade', 'defense', 'palisade', 1, 1, 'bois:2 branche:1', 260, 0, 2, "Des pieux serrés et une idée claire de chez-soi.", { ic: ['wall', '#6b4a2b'] }),
  B('portail', 'Portail', 'defense', 'gate', 2, 1, 'planche:10 corde:3', 340, 2, 10, "Assez large pour une charrette ou une mauvaise nouvelle.", { door: true, ic: ['wall', '#a57c44'] }),
  B('pieux', 'Pieux affûtés', 'defense', 'spikes', 1, 1, 'branche:6', 80, 0, 3, "Ne pas s'asseoir.", { solid: false, spikes: { dmg: 8 }, ic: ['trap', '#8a6238'] }),
  B('poste_garde', 'Poste de garde', 'defense', 'guardpost', 2, 2, 'bois:10 planche:4', 300, 4, 20, "Un toit, un râtelier, et un villageois qui aurait préféré les navets. Il porte ce que tu lui confies.", { guards: 1, light: 3, ic: ['helmet', '#8b9097'] }),
  B('tour_guet', 'Tour de guet', 'defense', 'tower', 2, 2, 'bois:24 planche:12 corde:4', 600, 9, 50, "Tire sur ce qui approche avec de mauvaises intentions. Deux gardes tiennent le pied, équipés par tes soins.", { guards: 2, tower: { range: 9, dmg: 10, interval: 1.5 }, light: 5, reqLevel: 4, ic: ['eye', '#b98a55'] }),
  B('tour_baliste', 'Tour à baliste', 'defense', 'tower', 2, 2, 'pierre:50 bois_dur:6 lingot_acier:4 corde:6', 1400, 18, 110, "Pour les visiteurs qui n'ont pas compris la palissade. Deux gardes l'expliquent à ceux qui restent.", { guards: 2, tower: { range: 12, dmg: 32, interval: 2 }, light: 5, reqRank: 3, ic: ['crossbow', '#8f8d86'] }),
  // ----- Décor -----
  B('torche_plantee', 'Torche plantée', 'decor', 'torchpost', 1, 1, 'branche:2 fibre:2 resine:1', 40, 1, 2, "La nuit recule de quelques pas.", { light: 6, ic: ['torch', '#e8963a'] }),
  B('brasero', 'Brasero', 'decor', 'brazier', 1, 1, 'lingot_fer:2 charbon:4', 160, 3, 10, "Chaleur et lumière pour la cour et les factionnaires.", { light: 8, heat: 20, ic: ['fire', '#e07a35'] }),
  B('table', 'Table', 'decor', 'table', 2, 1, 'planche:6', 80, 2, 5, "On y mange, on y signe, on y dort parfois.", { ic: ['plank', '#a57c44'] }),
  B('chaise', 'Chaise', 'decor', 'chair', 1, 1, 'planche:3', 40, 1, 3, "Trois pieds sur quatre touchent le sol.", { solid: false, ic: ['plank', '#c2a569'] }),
  B('banniere', 'Bannière', 'decor', 'banner', 1, 1, 'toile:3 branche:2', 60, 6, 15, "Tes couleurs. À toi de leur donner un sens.", { ic: ['cloth', '#b5343a'] }),
]));
