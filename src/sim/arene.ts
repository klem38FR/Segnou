/**
 * Arène du domaine : une carte ronde à part, refaite à chaque entrée, où des vagues sans fin se succèdent.
 * Le niveau est relu sur les joueurs présents au début de chaque vague, puis monte d'un cran toutes les trois vagues : une série du dehors, de donjon, puis d'un meneur et de sa suite. Les récompenses tombent à la fin d'une vague réussie, jamais sur les corps.
 * Rien ne s'y perd : ni objet, ni denier, ni récompense déjà gagnée. Une partie sauvegardée dedans reprend devant la porte.
 */
import type { WaveKind, ArenaInfo, ArenaPack, ItemStack, MapState, Result, StructState } from '../core/types';
import { T } from '../core/types';
import { RARES, groupLevel } from '../core/scaling';
import { genGear, give, makeStack } from './inventory';
import { whoOf, type Cr, type Dr } from './grid';
import type { Sim } from './game';
import { here } from './multi';

/** Case du centre, rayon de la piste en cases, et rayon du garde-corps. */
export const PISTE = { x: 15.5, y: 14.5, r: 7, bord: 7.75 }, ARENE_W = 31, ARENE_H = 29;
/** Portes des adversaires (ouest, nord, est) et porte du joueur, au sud. */
export const HERSES = [{ x: PISTE.x - 7, y: PISTE.y }, { x: PISTE.x, y: PISTE.y - 7 }, { x: PISTE.x + 7, y: PISTE.y }], PORTE = { x: PISTE.x, y: PISTE.y + 7.4 };
/** Longueur d'une série : la troisième vague amène un meneur. */
export const CHEF = 3;
export const waveKind = (wave: number): WaveKind => (['dehors', 'donjon', 'meneur'] as const)[(wave - 1) % CHEF];
/** Rang de la série, à partir de 0. */
const serie = (wave: number) => Math.floor((wave - 1) / CHEF);
const ANNONCE = 3, SORTIE = 0.5 /* secondes entre deux arrivées */, FACE = 9 /* adversaires debout en même temps, au plus */, CHOIX = 5 /* troupes en lice, par lieu */, REPOS = 4 /* vagues avant d'en revoir une */;
const RECORD = 'areneRecord';

export interface Reward { gold: number; items: ItemStack[] }
export interface Arena {
  wave: number; phase: 'annonce' | 'combat' | 'repit'; t: number; level: number; pack: ArenaPack; seen: ArenaPack[] /* troupes passées, la dernière en fin */; queue: { def: string; chief?: boolean }[]; total: number; told: boolean;
}

export function makeArene(): MapState {
  const W = ARENE_W, H = ARENE_H, tiles = new Uint8Array(W * H).fill(T.VOID);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const d = Math.hypot(x + 0.5 - PISTE.x, y + 0.5 - PISTE.y); tiles[y * W + x] = d <= PISTE.r + 0.3 ? T.SAND : d < 13 ? T.HOUSEWALL : T.VOID; }
  return { id: 'arene', kind: 'arene', name: 'Arène', w: W, h: H, tiles, explored: new Uint8Array(W * H).fill(1), dark: false, nodes: new Map(), creatures: [], npcs: [], villagers: [], structs: [], drops: [], projectiles: [], places: [], decor: [], portals: [{ ...PORTE, kind: 'sortie', cave: '', floor: 0, label: "Porte de l'arène" }] };
}

/** Niveau des adversaires d'une vague : un de moins que le groupe pour la première série, puis un de plus à chaque série. Au niveau 60 : 59, 59, 59, puis 60, 60, 60. */
export const waveLevel = (g: Sim, wave: number) => Math.max(1, Math.round(groupLevel(g.levels())) - 1 + serie(wave));
/** Combien ils sont, selon la sorte de vague et la série : nombreux au-dehors (4, puis +1,5), moins en donjon (3, puis +1), un meneur et sa suite (3 en tout, puis +0,7). Sans plafond ; au-delà de neuf debout, les suivants attendent derrière les herses. */
const FOULE: Record<WaveKind, [number, number]> = { dehors: [4, 1.5], donjon: [3, 1], meneur: [3, 0.7] };
export const waveSize = (g: Sim, wave: number) => Math.max(2, Math.round((FOULE[waveKind(wave)][0] + serie(wave) * FOULE[waveKind(wave)][1]) * (g.state.difficulty === 'paisible' ? 0.75 : 1) * (1 + 0.5 * (g.party - 1))));
/** Vigueur d'une troupe : vie et coups, en part de ceux d'un adversaire du même niveau croisé seul. 40 % à la première série, car ils viennent groupés, puis 15 % composés par série : à égalité vers la septième, plus du double à la treizième. */
export const waveMight = (wave: number) => 0.4 * 1.15 ** serie(wave);
/** Vie du meneur, en plus : il doit durer. */
export const MENEUR_HP = 2;
const face = (g: Sim, wave: number) => Math.min(FACE, 3 + Math.floor(wave / 2)) + 2 * (g.party - 1);
export const record = (g: Sim) => Number(g.state.flags[RECORD] ?? 0);

/** Troupe d'une vague : du lieu voulu (un meneur vient de l'un ou de l'autre), parmi les cinq plus rudes à ce niveau, aucune des quatre dernières, et un autre genre que la précédente. Chaque règle s'efface si elle ne laisse rien. */
function troupe(g: Sim, a: Arena, level: number, kind: WaveKind): ArenaPack {
  const du = (l: ArenaPack['lieu']) => g.content.arena.packs.filter(q => q.lieu === l && q.min <= level).slice(-CHOIX), ok = kind === 'meneur' ? [...du('dehors'), ...du('donjon')] : du(kind), last = a.seen[a.seen.length - 1], recent = a.seen.slice(-REPOS), other = (l: ArenaPack[]) => l.filter(q => q.kind !== last?.kind), fresh = ok.filter(q => !recent.includes(q));
  return g.rng.pick([other(fresh), fresh, other(ok), ok].find(l => l.length)!);
}
/** Les `n` adversaires d'une troupe : chaque espèce à tour de rôle, en partant au hasard. */
const deal = (g: Sim, pack: ArenaPack, n: number) => { const k = g.rng.int(0, pack.foes.length - 1); return Array.from({ length: n }, (_, i) => ({ def: pack.foes[(k + i) % pack.foes.length] })); };
function announce(g: Sim, a: Arena, wave: number) {
  const L = waveLevel(g, wave), kind = waveKind(wave), pack = troupe(g, a, L, kind), chief = kind === 'meneur', n = waveSize(g, wave) - (chief ? 1 : 0);
  a.wave = wave; a.phase = 'annonce'; a.t = ANNONCE; a.level = L; a.pack = pack; a.seen.push(pack); for (const o of dedans(g)) o.gain = null; a.told = false;
  a.queue = deal(g, pack, Math.max(1, n)); if (chief) a.queue.unshift({ def: pack.chief, chief: true }); a.total = a.queue.length;
  for (const o of dedans(g)) o.sfx('horn'); g.changed();
}
/** Tous ceux qui sont sur la piste, debout ou à terre. */
const dedans = (g: Sim) => g.peers.filter(o => o.arena && o.arena === g.arena);

export function enterArena(g: Sim, sid: number): Result {
  const s = g.state, p = s.player, st: StructState | undefined = g.ix.byId.get(sid); if (!g.atHome || !st || !g.content.builds[st.def]?.arena) return g.fail("Aucune arène ici."); if (g.distStruct(st) > 3) return g.fail("L'arène est trop loin."); if (s.over) return g.fail('Tu es à terre.');
  if (s.raidActive) return g.fail("Pas pendant l'assaut : défends ton domaine !");
  if (g.root.duelNow && g.root.duelNow.phase !== 'salon') return g.fail('Un duel occupe la piste.');
  const mate = g.peers.find(o => o.arena); g.retour = { map: s.map, x: p.x, y: p.y }; if (mate) { g.keepAllies(() => { g.arena = mate.arena; s.map = mate.state.map; g.ix = mate.ix; p.x = PISTE.x; p.y = PISTE.y + 5; p.dir = -Math.PI / 2; }); for (const o of dedans(g)) if (o !== g) o.toast(`${p.name} entre en piste avec toi.`, 'bon'); g.moved(); return { ok: true }; } // un allié s'y bat déjà : on le rejoint
  const a: Arena = { wave: 0, phase: 'annonce', t: 0, level: 1, pack: g.content.arena.packs[0], seen: [], queue: [], total: 0, told: false };
  g.keepAllies(() => { g.arena = a; g.enterMap(makeArene()); p.x = PISTE.x; p.y = PISTE.y + 5; p.dir = -Math.PI / 2; });
  announce(g, a, 1); g.moved(); return { ok: true };
}
export function nextWave(g: Sim): Result {
  const a = g.arena; if (!a) return g.fail("Tu n'es pas dans l'arène."); if (a.phase !== 'repit') return g.fail('La vague n\'est pas finie.'); announce(g, a, a.wave + 1); return { ok: true };
}
/** Sort devant la porte. Ce qui traînait sur la piste suit : rien ne reste derrière. */
export function leaveArena(g: Sim): Result {
  const a = g.arena, s = g.state, p = s.player; if (!a) return g.fail("Tu n'es pas dans l'arène.");
  const r = g.retour!, drops = dedans(g).length > 1 ? [] : arenaDrops(g); g.keepAllies(() => { g.arena = null; g.retour = null; g.gain = null; g.enterMap(r.map); const f = g.ix.nearestFree(r.x, r.y); p.x = f.x; p.y = f.y; p.dir = Math.PI / 2; }); r.map.drops.push(...drops);
  g.moved(); return { ok: true, msg: a.phase === 'repit' ? `Tu quittes l'arène après ${a.wave} vague${a.wave > 1 ? 's' : ''}.` : "Tu quittes l'arène." };
}
/** Objets posés sur la piste, remis devant la porte. */
export const arenaDrops = (g: Sim): Dr[] => (g.arena ? (g.state.map.drops as Dr[]).map(q => ({ ...q, x: g.retour!.x, y: g.retour!.y, noAuto: true })) : []);

const foes = (g: Sim) => (g.state.map.creatures as Cr[]).filter(c => !c.ally && c.hp > 0);
function arrive(g: Sim, a: Arena) {
  const q = a.queue.shift()!, l = here(g).map(o => o.state.player), d = g.content.enemies[q.def], far = HERSES.filter(h => l.every(p => Math.hypot(h.x - p.x, h.y - p.y) > 4)), at = g.rng.pick(far.length ? far : HERSES), f = g.ix.nearestFree(at.x + g.rng.range(-0.4, 0.4), at.y + g.rng.range(-0.4, 0.4), whoOf(d));
  const c = g.spawn(q.def, f.x, f.y, a.level, q.chief, true); if (!c) return; c.home = { x: PISTE.x, y: PISTE.y }; c.aiState = 'chase'; const v = waveMight(a.wave); c.hp = c.hpMax = Math.round(c.hpMax * v * (q.chief ? MENEUR_HP : 1)); c.k!.dmg *= v; if (q.chief) for (const o of dedans(g)) { o.toast(`${d.name} entre en piste.`, 'mauvais'); o.sfx('horn'); }
}
export function updateArena(g: Sim, dt: number) {
  const a = g.arena; if (!a) return; a.t -= dt;
  if (a.phase === 'annonce') { if (a.t <= 0) { a.phase = 'combat'; a.t = 0; g.changed(); } return; }
  if (a.phase === 'combat') {
    const l = foes(g); for (const c of l) if (c.aiState !== 'chase') { c.aiState = 'chase'; c.aiT = 0; } // ici, personne ne renonce
    if (a.queue.length) { if (a.t <= 0 && l.length < face(g, a.wave)) { arrive(g, a); a.t = SORTIE; } } else if (!l.length) { a.phase = 'repit'; a.t = 1.2; g.zones = []; g.state.map.projectiles = []; for (const o of dedans(g)) { if (o.state.over) o.debout(1); reward(o, a); } } return;
  }
  if (!a.told && a.t <= 0) { a.told = true; for (const o of dedans(g)) o.emit({ type: 'open', panel: 'arene' }); }
}

/** Fin de vague : deniers, matériaux, et parfois une pièce d'équipement au niveau du joueur. Une vague de meneur en donne toujours une, rare au moins. Vie, mana et souffle reviennent. */
function reward(g: Sim, a: Arena) {
  const s = g.state, p = s.player, w = a.wave, chief = w % CHEF === 0, items: ItemStack[] = [], add = (it: ItemStack) => { const o = items.find(q => q.id === it.id && !q.rarity && g.content.items[q.id].stack > 1); if (o) o.qty += it.qty; else items.push(it); };
  const gold = Math.round(a.total * (1 + 0.22 * a.level) * g.rng.range(0.9, 1.1) * (1 + p.derived.goldPct / 100)), loot = g.content.arena.loot.filter(l => l.from <= p.level);
  for (let k = Math.min(4, 2 + Math.floor(w / 4)); k > 0; k--) { const l = g.rng.pick(loot); add(makeStack(g, l.id, g.rng.int(l.min, l.max))); }
  if (chief || g.rng.chance(0.25)) { const it = genGear(g, p.level, g.rng, chief ? 'rare' : 'commun', chief ? 0.03 : 0); if (it) add(it); }
  const rare = chief && [...RARES].reverse().find(q => p.level >= q.from); if (rare) add(makeStack(g, rare.id, g.rng.int(1, 2)));
  g.gain = { gold, items: items.map(i => ({ ...i })) }; p.gold += gold; for (const it of items) give(g, it, true);
  g.zones = []; p.statuses = []; p.hp = p.hpMax; p.mana = p.derived.manaMax; p.stamina = p.derived.staMax;
  if (w > record(g)) s.flags[RECORD] = w; g.toast(`Vague ${w} remportée !`, 'bon'); g.sfx('quest'); g.changed();
}

export function arenaInfo(g: Sim): ArenaInfo {
  const a = g.arena, wave = a?.wave ?? 0, next = wave + 1, base = { record: record(g), next: { wave: next, level: waveLevel(g, next), count: waveSize(g, next), kind: waveKind(next), chief: next % CHEF === 0 } };
  return a ? { ...base, inside: true, wave, phase: a.phase, name: a.pack.name, level: a.level, left: a.queue.length + foes(g).length, total: a.total, count: Math.max(0, Math.ceil(a.t)), reward: g.gain } : { ...base, inside: false, wave: 0, phase: 'repit', name: '', level: 0, left: 0, total: 0, count: 0, reward: null };
}
