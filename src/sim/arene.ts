/**
 * Arène du domaine : une carte ronde à part, refaite à chaque entrée, où des vagues sans fin se succèdent.
 * Le niveau est relu sur les joueurs présents au début de chaque vague, puis monte d'un cran par vague. Les récompenses tombent à la fin d'une vague réussie, jamais sur les corps.
 * Rien ne s'y perd : ni objet, ni denier, ni récompense déjà gagnée. Une partie sauvegardée dedans reprend devant la porte.
 */
import type { ArenaInfo, ArenaPack, ItemStack, MapState, Result, StructState } from '../core/types';
import { T } from '../core/types';
import { RARES, groupLevel } from '../core/scaling';
import { genGear, give, makeStack } from './inventory';
import { whoOf, type Cr, type Dr } from './grid';
import type { Sim } from './game';

/** Case du centre, rayon de la piste en cases, et rayon du garde-corps. */
export const PISTE = { x: 15.5, y: 14.5, r: 7, bord: 7.75 }, ARENE_W = 31, ARENE_H = 29;
/** Portes des adversaires (ouest, nord, est) et porte du joueur, au sud. */
export const HERSES = [{ x: PISTE.x - 7, y: PISTE.y }, { x: PISTE.x, y: PISTE.y - 7 }, { x: PISTE.x + 7, y: PISTE.y }], PORTE = { x: PISTE.x, y: PISTE.y + 7.4 };
/** Une vague sur cinq est menée par un champion. */
export const CHEF = 5;
const ANNONCE = 3, SORTIE = 0.5 /* secondes entre deux arrivées */, FACE = 9 /* adversaires debout en même temps, au plus */, XP = 0.25, CHOIX = 8 /* troupes en lice */, REPOS = 4 /* vagues avant d'en revoir une */;
const RECORD = 'areneRecord';

interface Reward { gold: number; items: ItemStack[] }
export interface Arena {
  /** Où l'on revient : la carte, et le pas de la porte. */ from: MapState; x: number; y: number;
  wave: number; phase: 'annonce' | 'combat' | 'repit'; t: number; level: number; pack: ArenaPack; seen: ArenaPack[] /* troupes passées, la dernière en fin */; queue: { def: string; chief?: boolean }[]; total: number; reward: Reward | null; told: boolean;
}

export function makeArene(): MapState {
  const W = ARENE_W, H = ARENE_H, tiles = new Uint8Array(W * H).fill(T.VOID);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x + 0.5 - PISTE.x, y + 0.5 - PISTE.y); tiles[y * W + x] = d <= PISTE.r + 0.3 ? T.SAND : d < 13 ? T.HOUSEWALL : T.VOID; }
  return { id: 'arene', kind: 'arene', name: 'Arène', w: W, h: H, tiles, explored: new Uint8Array(W * H).fill(1), dark: false, nodes: new Map(), creatures: [], npcs: [], villagers: [], structs: [], drops: [], projectiles: [], places: [], decor: [], portals: [{ ...PORTE, kind: 'sortie', cave: '', floor: 0, label: "Porte de l'arène" }] };
}

/** Niveau des adversaires d'une vague : un de moins que le groupe à la première, puis un de plus à chaque vague. */
export const waveLevel = (g: Sim, wave: number) => Math.max(1, Math.round(groupLevel(g.levels())) - 2 + wave);
/** Combien ils sont : 3, puis de plus en plus. Sans plafond ; au-delà de neuf debout, les suivants attendent derrière les herses. */
export const waveSize = (g: Sim, wave: number) => Math.max(2, Math.round((3 + (wave - 1) * 0.8) * (g.state.difficulty === 'paisible' ? 0.75 : 1) * (1 + 0.5 * (g.party - 1))));
/** Vigueur d'une troupe : vie et coups, en part de ceux d'un adversaire du même niveau croisé seul. Moitié moins à la première vague, car ils viennent groupés ; à égalité à la dixième, puis au-delà. */
export const waveMight = (wave: number) => 0.45 + 0.055 * wave;
const face = (g: Sim, wave: number) => Math.min(FACE, 3 + Math.floor(wave / 2)) + 2 * (g.party - 1);
export const record = (g: Sim) => Number(g.state.flags[RECORD] ?? 0);

/** Troupe d'une vague : parmi les huit plus rudes à ce niveau, aucune des quatre dernières, et un autre genre que la précédente. Chaque règle s'efface si elle ne laisse rien. */
function troupe(g: Sim, a: Arena, level: number): ArenaPack {
  const ok = g.content.arena.packs.filter(q => q.min <= level).slice(-CHOIX), last = a.seen[a.seen.length - 1], recent = a.seen.slice(-REPOS), other = (l: ArenaPack[]) => l.filter(q => q.kind !== last?.kind), fresh = ok.filter(q => !recent.includes(q));
  return g.rng.pick([other(fresh), other(ok), fresh, ok].find(l => l.length)!);
}
/** Les `n` adversaires d'une troupe : chaque espèce à tour de rôle, en partant au hasard. */
const deal = (g: Sim, pack: ArenaPack, n: number) => { const k = g.rng.int(0, pack.foes.length - 1); return Array.from({ length: n }, (_, i) => ({ def: pack.foes[(k + i) % pack.foes.length] })); };
function announce(g: Sim, a: Arena, wave: number) {
  const L = waveLevel(g, wave), pack = troupe(g, a, L), chief = wave % CHEF === 0, n = waveSize(g, wave) - (chief ? 2 : 0);
  a.wave = wave; a.phase = 'annonce'; a.t = ANNONCE; a.level = L; a.pack = pack; a.seen.push(pack); a.reward = null; a.told = false;
  a.queue = deal(g, pack, Math.max(1, n)); if (chief) a.queue.splice(Math.min(2, a.queue.length), 0, { def: pack.chief, chief: true }); a.total = a.queue.length;
  g.sfx('horn'); g.changed();
}

export function enterArena(g: Sim, sid: number): Result {
  const s = g.state, p = s.player, st: StructState | undefined = g.ix.byId.get(sid); if (!g.atHome || !st || !g.content.builds[st.def]?.arena) return g.fail("Aucune arène ici."); if (g.distStruct(st) > 3) return g.fail("L'arène est trop loin."); if (s.over) return g.fail('Tu es à terre.');
  if (s.raidActive) return g.fail("Pas pendant l'assaut : défends ton domaine !");
  const a: Arena = { from: s.map, x: p.x, y: p.y, wave: 0, phase: 'annonce', t: 0, level: 1, pack: g.content.arena.packs[0], seen: [], queue: [], total: 0, reward: null, told: false };
  g.keepAllies(() => { g.arena = a; g.enterMap(makeArene()); p.x = PISTE.x; p.y = PISTE.y + 5; p.dir = -Math.PI / 2; });
  announce(g, a, 1); g.moved(); return { ok: true };
}
export function nextWave(g: Sim): Result {
  const a = g.arena; if (!a) return g.fail("Tu n'es pas dans l'arène."); if (a.phase !== 'repit') return g.fail('La vague n\'est pas finie.'); announce(g, a, a.wave + 1); return { ok: true };
}
/** Sort devant la porte. Ce qui traînait sur la piste suit : rien ne reste derrière. */
export function leaveArena(g: Sim): Result {
  const a = g.arena, s = g.state, p = s.player; if (!a) return g.fail("Tu n'es pas dans l'arène.");
  const drops = arenaDrops(g); g.keepAllies(() => { g.arena = null; g.enterMap(a.from); const f = g.ix.nearestFree(a.x, a.y); p.x = f.x; p.y = f.y; p.dir = Math.PI / 2; }); a.from.drops.push(...drops);
  g.moved(); return { ok: true, msg: a.phase === 'repit' ? `Tu quittes l'arène après ${a.wave} vague${a.wave > 1 ? 's' : ''}.` : "Tu quittes l'arène." };
}
/** Objets posés sur la piste, remis devant la porte. */
export const arenaDrops = (g: Sim): Dr[] => (g.arena ? (g.state.map.drops as Dr[]).map(q => ({ ...q, x: g.arena!.x, y: g.arena!.y, noAuto: true })) : []);

const foes = (g: Sim) => (g.state.map.creatures as Cr[]).filter(c => !c.ally && c.hp > 0);
function arrive(g: Sim, a: Arena) {
  const q = a.queue.shift()!, p = g.state.player, d = g.content.enemies[q.def], far = HERSES.filter(h => Math.hypot(h.x - p.x, h.y - p.y) > 4), at = g.rng.pick(far.length ? far : HERSES), f = g.ix.nearestFree(at.x + g.rng.range(-0.4, 0.4), at.y + g.rng.range(-0.4, 0.4), whoOf(d));
  const c = g.spawn(q.def, f.x, f.y, a.level + (q.chief ? 1 : 0), q.chief, true); if (!c) return; c.home = { x: PISTE.x, y: PISTE.y }; c.aiState = 'chase'; const v = waveMight(a.wave); c.hp = c.hpMax = Math.round(c.hpMax * v * (q.chief ? 1.3 : 1)); c.k!.dmg *= v; if (q.chief) { g.toast(`${d.name} entre en piste.`, 'mauvais'); g.sfx('horn'); }
}
export function updateArena(g: Sim, dt: number) {
  const a = g.arena; if (!a) return; a.t -= dt;
  if (a.phase === 'annonce') { if (a.t <= 0) { a.phase = 'combat'; a.t = 0; g.changed(); } return; }
  if (a.phase === 'combat') {
    const l = foes(g); for (const c of l) if (c.aiState !== 'chase') { c.aiState = 'chase'; c.aiT = 0; } // ici, personne ne renonce
    if (a.queue.length) { if (a.t <= 0 && l.length < face(g, a.wave)) { arrive(g, a); a.t = SORTIE; } } else if (!l.length) { a.phase = 'repit'; a.t = 1.2; reward(g, a); } return;
  }
  if (!a.told && a.t <= 0) { a.told = true; g.emit({ type: 'open', panel: 'arene' }); }
}

/** Fin de vague : deniers, matériaux, et parfois une pièce d'équipement au niveau du joueur. Une vague de champion en donne toujours une, rare au moins. Vie, mana et souffle reviennent. */
function reward(g: Sim, a: Arena) {
  const s = g.state, p = s.player, w = a.wave, chief = w % CHEF === 0, items: ItemStack[] = [], add = (it: ItemStack) => { const o = items.find(q => q.id === it.id && !q.rarity && g.content.items[q.id].stack > 1); if (o) o.qty += it.qty; else items.push(it); };
  const gold = Math.round(a.total * (1 + 0.22 * a.level) * g.rng.range(0.9, 1.1) * (1 + p.derived.goldPct / 100)), loot = g.content.arena.loot.filter(l => l.from <= p.level);
  for (let k = Math.min(4, 2 + Math.floor(w / 4)); k > 0; k--) { const l = g.rng.pick(loot); add(makeStack(g, l.id, g.rng.int(l.min, l.max))); }
  if (chief || g.rng.chance(0.25)) { const it = genGear(g, p.level, g.rng, chief ? 'rare' : 'commun', chief ? 0.03 : 0); if (it) add(it); }
  const rare = chief && [...RARES].reverse().find(q => p.level >= q.from); if (rare) add(makeStack(g, rare.id, g.rng.int(1, 2)));
  a.reward = { gold, items: items.map(i => ({ ...i })) }; p.gold += gold; for (const it of items) give(g, it, true);
  g.zones = []; s.map.projectiles = []; p.statuses = []; p.hp = p.hpMax; p.mana = p.derived.manaMax; p.stamina = p.derived.staMax;
  if (w > record(g)) s.flags[RECORD] = w; g.toast(`Vague ${w} remportée !`, 'bon'); g.sfx('quest'); g.changed();
}
/** Part de l'expérience ordinaire : ici, l'adversaire est moins vigoureux et vient à toi, par groupes et sans trajet. */
export const arenaXp = (n: number) => Math.max(1, Math.round(n * XP));

export function arenaInfo(g: Sim): ArenaInfo {
  const a = g.arena, wave = a?.wave ?? 0, next = wave + 1, base = { record: record(g), next: { wave: next, level: waveLevel(g, next), count: waveSize(g, next) - (next % CHEF === 0 ? 1 : 0), chief: next % CHEF === 0 } };
  return a ? { ...base, inside: true, wave, phase: a.phase, name: a.pack.name, level: a.level, left: a.queue.length + foes(g).length, total: a.total, count: Math.max(0, Math.ceil(a.t)), reward: a.reward } : { ...base, inside: false, wave: 0, phase: 'repit', name: '', level: 0, left: 0, total: 0, count: 0, reward: null };
}
