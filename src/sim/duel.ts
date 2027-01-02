/**
 * Duel dans l'arène du domaine : 2 joueurs ou plus, en deux équipes ou chacun pour soi. Vrais niveaux et vrai équipement, le dernier camp debout l'emporte.
 * Rien ne s'y gagne ni ne s'y perd : chacun retrouve à la sortie l'état exact où il était entré. Les soins y sont divisés par deux, les potions interdites.
 */
import type { DuelInfo, EnemyDef, PlayerState, Result } from '../core/types';
import type { Sim } from './game';
import { MapIndex, type Cr } from './grid';
import { PISTE, makeArene } from './arene';

export interface Duel { phase: 'salon' | 'annonce' | 'combat' | 'fin'; mode: 'equipes' | 'ffa'; camps: Map<Sim, number>; t: number; gagnants: string }
export const SOIN_DUEL = 0.5;
/** Part des dégâts qui passe entre joueurs, pour une douzaine de coups ordinaires en moyenne à niveau égal. Mesurée sur trois voies de personnage, équipées simplement puis avec soin à leur niveau (tests/multi.ts). */
const K: [number, number][] = [[1, 0.79], [5, 0.77], [10, 0.74], [20, 0.65], [35, 0.63], [60, 0.43]];
export function duelK(level: number): number { for (let i = 1; i < K.length; i++) if (level <= K[i][0]) { const [a, u] = K[i - 1], [b, v] = K[i]; return u + (v - u) * Math.max(0, level - a) / (b - a); } return K[K.length - 1][1]; }
/** Un joueur, vu comme une cible par les attaques des autres. Hors du bestiaire : aucune liste ne le montre. */
export const JOUEUR = 'joueur_duel';
export const JOUEUR_DEF = { id: JOUEUR, name: 'Joueur', family: 'joueur', level: 1, hp: 1, dmg: [1, 1], armor: 0, speed: 4, range: 1, interval: 1, aggro: 0, xp: 0, gold: [0, 0], loot: [], gearChance: 0, sprite: 'bandit', ai: 'agressif' } as unknown as EnemyDef;

const combattants = (d: Duel) => [...d.camps.keys()];
const libre = (g: Sim) => !g.state.over && !g.arena && g.atHome;
export function duelInfo(g: Sim): DuelInfo | null {
  const d = g.root.duelNow; return d && { phase: d.phase, mode: d.mode, t: Math.max(0, Math.ceil(d.t)), moi: d.camps.get(g) ?? 0, gagnants: d.gagnants, joueurs: combattants(d).map(o => ({ nom: o.state.player.name, niveau: o.state.player.level, camp: d.camps.get(o)!, debout: !o.state.over })), pret: pret(d) === null, attend: pret(d) ?? '' };
}
/** Ce qui manque pour commencer ; null : rien. */
function pret(d: Duel): string | null { const n = d.camps.size; if (n < 2) return "Il faut au moins deux joueurs."; if (d.mode === 'equipes' && new Set(d.camps.values()).size < 2) return 'Il faut au moins un joueur par équipe.'; return null; }
const porte = (g: Sim) => g.state.map.structs.some(s => g.content.builds[s.def]?.arena && g.distStruct(s) <= 4);
/** Entre dans le salon du duel, ou y change de camp. */
export function duelJoin(g: Sim, camp: number): Result {
  const r = g.root; if (g.peers.length < 2) return g.fail('Il faut être au moins deux dans la partie.'); if (!libre(g) || !porte(g)) return g.fail("Approche-toi de l'arène du domaine."); if (g.state.raidActive) return g.fail("Pas pendant l'assaut : défends ton domaine !");
  r.duelNow ??= { phase: 'salon', mode: 'equipes', camps: new Map(), t: 0, gagnants: '' }; const d = r.duelNow; if (d.phase !== 'salon') return g.fail('Un duel est déjà en cours.');
  const neuf = !d.camps.has(g); d.camps.set(g, camp === 2 ? 2 : 1); if (neuf) for (const o of g.peers) o.toast(`${g.state.player.name} se présente au duel.`, 'info'); r.changed(); return { ok: true };
}
export function duelMode(g: Sim, mode: Duel['mode']): Result { const d = g.root.duelNow; if (!d || d.phase !== 'salon' || !d.camps.has(g)) return g.fail("Entre d'abord dans le duel."); d.mode = mode === 'ffa' ? 'ffa' : 'equipes'; g.root.changed(); return { ok: true }; }
export function duelLeave(g: Sim): Result { const d = g.root.duelNow; if (!d?.camps.has(g)) return g.fail("Tu n'es pas dans le duel."); quit(g); return { ok: true }; }
export function duelStart(g: Sim): Result {
  const r = g.root, d = r.duelNow; if (!d || d.phase !== 'salon' || !d.camps.has(g)) return g.fail("Entre d'abord dans le duel."); const no = pret(d); if (no) return g.fail(no);
  const loin = combattants(d).find(o => !libre(o) || !porte(o)); if (loin) return g.fail(`${loin.state.player.name} n'est pas devant l'arène.`);
  const l = combattants(d), map = makeArene(), par = [1, 2].map(c => l.filter(o => d.camps.get(o) === c)); map.portals = [];
  l.forEach((o, i) => {
    const p = o.state.player, k = d.camps.get(o)!, eq = par[k - 1], a = d.mode === 'ffa' ? (i / l.length) * Math.PI * 2 : (k === 1 ? Math.PI : 0) + (eq.indexOf(o) - (eq.length - 1) / 2) * 0.55;
    const mien = (c: Cr) => !!c.ally && (c.own ?? 0) === o.slot, old = o.state.map, cr = old.creatures as Cr[]; o.avant = { map: old, player: photo(p), allies: cr.filter(mien) }; old.creatures = cr.filter(c => !mien(c)); o.zones = []; o.dort = null; o.state.map = map; o.ix = i ? l[0].ix : new MapIndex(map, o.content);
    p.x = PISTE.x + Math.cos(a) * 5; p.y = PISTE.y + Math.sin(a) * 5; p.dir = a + Math.PI; plein(o); o.moved(); o.emit({ type: 'ferme' });
  });
  d.phase = 'annonce'; d.t = 5; for (const o of l) { o.toast('Le duel commence dans cinq secondes.', 'info'); o.sfx('horn'); } return { ok: true };
}
const GARDE = ['inv', 'equip', 'tools', 'bar', 'held', 'hp', 'mana', 'stamina', 'hunger', 'thirst', 'warmth', 'statuses', 'buffs', 'cooldowns', 'auras', 'gold', 'kills', 'profs', 'x', 'y', 'dir'] as const;
type Photo = Pick<PlayerState, typeof GARDE[number]>;
const photo = (p: PlayerState): Photo => JSON.parse(JSON.stringify(Object.fromEntries(GARDE.map(k => [k, p[k]]))));
export interface Avant { map: Sim['state']['map']; player: Photo; allies: Cr[] }
function plein(g: Sim) { const p = g.state.player; p.statuses = []; p.cooldowns = {}; g.recalc(); p.hp = p.hpMax; p.mana = p.derived.manaMax; p.stamina = p.derived.staMax; }
/** Remet un combattant là où il était, comme il était. */
function rendre(g: Sim) {
  const a = g.avant; if (!a) return; g.avant = null; const p = g.state.player; g.state.over = false; g.zones = []; Object.assign(p, a.player); p.anim = 'idle'; p.animT = 0; p.dodgeT = 0; p.blocking = false; g.enterMap(a.map); g.recalc(); const f = g.ix.nearestFree(p.x, p.y); p.x = f.x; p.y = f.y; for (const c of a.allies) { c.x = p.x; c.y = p.y; a.map.creatures.push(c); } g.moved(); g.emit({ type: 'debout' });
}
/** Quitte le duel, quel qu'en soit le moment. */
export function quit(g: Sim) { const r = g.root, d = r.duelNow; if (!d?.camps.has(g)) return; d.camps.delete(g); rendre(g); if (!d.camps.size) r.duelNow = null; r.changed(); }
const debout = (d: Duel) => combattants(d).filter(o => !o.state.over);
const camp = (d: Duel, g: Sim) => (d.mode === 'ffa' ? 'j' + g.slot : 'c' + d.camps.get(g));
/** Ces deux-là se combattent-ils en ce moment ? */
export function hostile(g: Sim, o: Sim): boolean { const d = g.root.duelNow; return !!d && g !== o && d.phase === 'combat' && d.camps.has(g) && d.camps.has(o) && camp(d, g) !== camp(d, o); }
/** Ces deux-là sont-ils du même bord ? Pendant un duel, de l'annonce à la fin : le même camp. */
export function allie(g: Sim, o: Sim): boolean { const d = g.root.duelNow; return g === o || (!g.avant && !o.avant) || (!!d && d.camps.has(g) && d.camps.has(o) && camp(d, g) === camp(d, o)); }
/** Le corps d'un joueur, tel que les attaques le visent. */
export function corps(o: Sim): Cr { const p = o.state.player, c = o.body ??= { eid: -1 - o.slot, def: JOUEUR, level: 1, home: { x: 0, y: 0 }, target: null, aiState: 'chase', aiT: 0, atkCd: 0 } as unknown as Cr; Object.assign(c, { x: p.x, y: p.y, vx: p.vx, vy: p.vy, dir: p.dir, hp: o.state.over ? 0 : p.hp, hpMax: p.hpMax, level: p.level, statuses: p.statuses, qui: o.slot }); return c; }
export function updateDuel(r: Sim, dt: number) {
  const d = r.duelNow; if (!d || d.phase === 'salon') return; d.t -= dt;
  if (d.phase === 'annonce') { if (d.t <= 0) { d.phase = 'combat'; for (const o of combattants(d)) { o.toast('Combat !', 'bon'); o.sfx('horn'); } r.changed(); } return; }
  if (d.phase === 'combat') { const l = debout(d); if (new Set(l.map(o => camp(d, o))).size > 1) return; d.phase = 'fin'; d.t = 4; d.gagnants = l.map(o => o.state.player.name).join(', '); const msg = !l.length ? 'Personne ne reste debout : égalité.' : d.mode === 'equipes' ? `L'équipe ${d.camps.get(l[0])} l'emporte : ${d.gagnants}.` : `${d.gagnants} l'emporte.`; for (const o of combattants(d)) { o.toast(msg, 'quete'); o.sfx('quest'); } r.changed(); return; }
  if (d.t <= 0) { for (const o of combattants(d)) rendre(o); r.duelNow = null; r.changed(); }
}
