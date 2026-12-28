/**
 * Un personnage et un monde, deux documents séparés. La simulation ne connaît que la sauvegarde complète (save.ts) :
 * `splitSave` la coupe pour les emplacements, `joinSave` remet un personnage dans un monde, le sien ou un autre.
 *  - Au personnage : identité, niveaux, sac, réputation, rang, quêtes accomplies, logis.
 *  - Au monde : graine, heure, saison, constructions, coffres, villageois, carte, boutiques, assauts.
 *  - Au personnage, mais propre à chaque monde (séjour) : sa position, sa couche, les lieux qu'il y a vus, les portes et les maîtres vaincus, ses annonces.
 */
import type { Content, Difficulty, GameState, SpriteLook } from '../core/types';
import { newGame } from './game';
import { SAVE_VERSION, newId, parse, type SaveData, type Sejour } from './save';
import { WORLD } from './worldgen';

type Flags = GameState['flags'];
type Full = SaveData & { jeu: 'segnou'; ids: { perso: string; monde: string } };
export interface PersoDoc { jeu: 'segnou-perso'; version: number; id: string; monde: string /* celui où il se trouve */; player: SaveData['player']; quests: GameState['quests']; flags: Flags; handCraft: GameState['handCraft']; over: boolean; logis: NonNullable<SaveData['logis']>; sejours: Record<string, Sejour>; lieu?: 'logis'; out?: SaveData['out']; grotte: SaveData['priv']['cave']; cave: SaveData['cave']; next: number }
export interface MondeDoc { jeu: 'segnou-monde'; version: number; id: string; nom: string; hote: string /* dernier personnage à y avoir joué */; state: Omit<SaveData['state'], 'quests' | 'handCraft' | 'over'>; rng: number; priv: Omit<SaveData['priv'], 'cave'>; world: SaveData['world'] }

const DU_MONDE = /^(bossJour:|raidAnnonce$|raidNombre$|raidSiege$|dernierCoup$)/, DU_SEJOUR = /^(visite:|vu:|boss:|porte:)/;
const pick = (f: Flags, keep: (k: string) => boolean): Flags => Object.fromEntries(Object.entries(f).filter(([k]) => keep(k)));
const mine = (k: string) => !DU_MONDE.test(k) && !DU_SEJOUR.test(k);

export function splitSave(json: string): { perso: PersoDoc; monde: MondeDoc } {
  const d = parse(json) as Full; if (d.version !== SAVE_VERSION) throw new Error('Sauvegarde ancienne : à reprendre avant de la séparer.');
  const { quests, handCraft, over, flags, ...reste } = d.state, { cave: grotte, ...priv } = d.priv, p = d.player, inside = d.lieu === 'logis' || !!grotte, at = d.lieu === 'logis' ? d.out ?? p.respawn : inside ? p.respawn : p;
  const ici: Sejour = { x: at.x, y: at.y, respawn: p.respawn, bed: p.bed ?? null, flags: pick(flags, k => DU_SEJOUR.test(k)), quests: Object.fromEntries(Object.entries(quests).filter(([, q]) => q.contract && q.status === 'finie')) };
  return {
    perso: { jeu: 'segnou-perso', version: d.version, id: d.ids.perso, monde: d.ids.monde, player: p, quests: Object.fromEntries(Object.entries(quests).filter(([k]) => !ici.quests[k])), flags: pick(flags, mine), handCraft, over, logis: d.logis!, sejours: { ...d.sejours, [d.ids.monde]: ici }, lieu: d.lieu, out: d.out, grotte, cave: d.cave, next: d.priv.next },
    monde: { jeu: 'segnou-monde', version: d.version, id: d.ids.monde, nom: d.nom ?? '', hote: d.ids.perso, state: { ...reste, flags: pick(flags, k => DU_MONDE.test(k)) }, rng: d.rng, priv, world: d.world },
  };
}

/** Quêtes que ce personnage perdrait en quittant son monde. */
export const enCours = (p: PersoDoc) => Object.values(p.quests).filter(q => q.status !== 'finie');

export function joinSave(perso: PersoDoc, monde: MondeDoc): string {
  const chezLui = perso.monde === monde.id, seul = chezLui && monde.hote === perso.id, sejour = perso.sejours[monde.id], { [monde.id]: _, ...sejours } = perso.sejours, mid = WORLD / 2 + 0.5;
  // les compagnons d'un sort et les assaillants d'une quête partent avec celui qui les a fait venir
  const world = seul ? monde.world : { ...monde.world, creatures: monde.world.creatures.filter(c => !c.ally && !c.quest) };
  const base = { jeu: 'segnou', version: SAVE_VERSION, ids: { perso: perso.id, monde: monde.id }, nom: monde.nom, rng: monde.rng, world, logis: perso.logis, sejours }, next = Math.max(perso.next, monde.priv.next);
  if (chezLui) return JSON.stringify({ ...base, player: perso.player, priv: { ...monde.priv, next, cave: perso.grotte }, cave: perso.cave, lieu: perso.lieu, out: perso.out,
    state: { ...monde.state, quests: { ...perso.quests, ...sejour?.quests }, handCraft: perso.handCraft, over: perso.over, flags: { ...perso.flags, ...sejour?.flags, ...monde.state.flags } } });
  const finies = Object.fromEntries(Object.entries(perso.quests).filter(([, q]) => q.status === 'finie')), p = { ...perso.player, x: sejour?.x ?? mid, y: sejour?.y ?? mid, respawn: sejour?.respawn ?? { x: mid, y: mid }, bed: sejour?.bed ?? null, vx: 0, vy: 0 };
  if (perso.over) { p.hp = Math.round(p.hpMax * 0.6); p.anim = 'idle'; p.animT = 0; for (const k of ['hunger', 'thirst', 'energy', 'warmth'] as const) p[k] = Math.max(p[k], 50); }
  return JSON.stringify({ ...base, player: p, priv: { ...monde.priv, next, cave: null }, cave: null, arrivee: true, perdues: enCours(perso).length,
    state: { ...monde.state, quests: { ...finies, ...sejour?.quests }, handCraft: perso.handCraft, over: false, flags: { ...pick(perso.flags, k => !k.startsWith('assaut:')), 'visite:depart': true, ...sejour?.flags, ...monde.state.flags } } });
}

/** Un monde neuf, sans personne dedans. */
export function newMonde(content: Content, o: { seed: number; difficulty: Difficulty; nom: string }, look: SpriteLook): MondeDoc { const m = splitSave(newGame(content, { name: '', look, seed: o.seed, difficulty: o.difficulty, monde: o.nom }).save()).monde; m.id = newId(); m.hote = ''; return m; }
/** Un personnage neuf, encore nulle part : `joinSave` le dépose dans un monde. */
export function newPerso(content: Content, o: { name: string; look: SpriteLook }): PersoDoc { const p = splitSave(newGame(content, { ...o, seed: 1, difficulty: 'normal' }).save()).perso; p.id = newId(); p.monde = ''; p.sejours = {}; p.quests = {}; return p; }
