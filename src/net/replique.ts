/**
 * L'écran d'un invité : une copie du monde de l'organisateur, que les images reçues tiennent à jour (vue.ts).
 * Tout ce qui se lit vient de la copie ; tout ce qui agit part chez l'organisateur. Seuls ses propres pas sont joués sans attendre.
 */
import type { Content, GameEvent, IGame, InputState, PlayerState, Result } from '../core/types';
import type { Cr } from '../sim/grid';
import type { Sim } from '../sim/game';
import { loadGame } from '../sim/game';
import { openCells } from '../sim/dynamite';
import { syncAltars } from '../sim/autel';
import { coule, OTE, type Divers, type Ecart, type Image } from './vue';

/** Tout ce qu'un joueur peut demander au monde. L'organisateur ne répond à rien d'autre. */
export const ACTIONS = ['parle', 'wake', 'duelJoin', 'duelMode', 'duelLeave', 'duelStart', 'enterArena', 'nextWave', 'leaveArena', 'interact', 'moveItem', 'splitItem', 'dropItem', 'useItem', 'equipItem', 'swapHands', 'unequip', 'sortInv', 'sortSpace', 'setBar', 'useBar', 'nextHand', 'repairItem', 'transfer', 'transferAll', 'renameChest', 'moveGold', 'hangBell', 'takeBell', 'setBanner', 'copyBanner', 'craft', 'cancelCraft', 'order', 'cancelOrder', 'place', 'contribute', 'removePlan', 'demolish', 'repairStruct', 'turnStruct', 'spendAttr', 'learnSkill', 'castSkill', 'usePower', 'chooseWeapon', 'respecAttrs', 'respecSkills', 'chooseSpec', 'raiseMastery', 'toggleAura', 'buy', 'sell', 'sellMany', 'lockItem', 'salvage', 'melt', 'fuse', 'train', 'sleepInn', 'respec', 'restyle', 'recruit', 'travel', 'acceptDoleance', 'turnInCitizen', 'acceptQuest', 'turnIn', 'abandonQuest', 'setTask', 'work', 'setGuard', 'equipGuard', 'unequipGuard', 'assignVillager', 'dismissVillager', 'rankUp', 'respawn'] as const satisfies (keyof IGame)[];
export type Action = typeof ACTIONS[number];
/** Ordre d'un invité : ses commandes, où il est, et le dernier déplacement imposé qu'il a suivi. */
export interface Ordre { i: InputState; p: [number, number]; s: number }

type Obj = Record<string, unknown>;
type Pos = { x: number; y: number };
export interface Replique extends Sim { recoit(im: Image): void; /** L'organisateur en est à `h` secondes de jeu : l'écran de l'invité s'y remet, avant de lire l'image. */ cale(h: number): void; /** Réponse à une action. */ reponse(n: number, r: Result): void }
const pose = (o: Obj, d: Obj) => { for (const k in d) if (d[k] === OTE) delete o[k]; else if (k !== '__proto__') o[k] = d[k]; };
/** Secondes pendant lesquelles l'écran de l'invité continue sans nouvelles de l'organisateur ; ensuite, le monde l'attend. */
const ATTENTE = 1;
/** Gestes que seul l'organisateur connaît : ceux-là passent devant ceux que l'écran de l'invité joue de lui-même. */
const MARCHE = new Set(['idle', 'walk', 'roll']);

export function replique(content: Content, json: string, demande: (a: Action, args: unknown[], n: number) => void, ordre: (o: Ordre) => void): Replique {
  const g = loadGame(content, json) as Replique, s = g.state, p = s.player, w = s.world; g.replique = true; g.priv.next = 1e9; // rien de ce qui naîtrait ici ne prend le numéro d'un vrai
  const subs = new Set<(e: GameEvent) => void>(), dit = (e: GameEvent) => { for (const f of [...subs]) f(e); }; g.on = f => { subs.add(f); return () => { subs.delete(f); }; }; g.emit = () => { /* les effets viennent de l'organisateur */ }; g.toast = () => {};
  let x: Divers = { autres: [], niveaux: [p.level], hote: p.level, paie: p.level, bourses: [p.gold], arene: g.arenaInfo(), dansArene: false, duel: null, enDuel: false, dort: null, releve: null, vise: null, tache: null, dit: null, lieux: [] }, saut = -1, T = 0, seq = 0, dodge = false, sale = false; const attente = new Map<number, (r: Result) => void>();
  /** Là où chaque chose est chez l'organisateur, prolongé d'image en image ; ce que l'on voit y glisse. */ const vrai = new Map<string, Map<number, Pos & Obj>>(), index = new Map<string, Map<number, Obj>>(), corps = new Map<number, Obj>();
  for (const a of ACTIONS) (g as unknown as Record<string, (...l: unknown[]) => Result | void>)[a] = (...l) => { const n = ++seq; if (a !== 'moveItem' && a !== 'sortInv' && a !== 'parle') attente.set(n, r => { if (r.msg || !r.ok) dit({ type: 'toast', msg: r.msg ?? 'Impossible.', tone: r.ok ? 'bon' : 'mauvais' }); if (!r.ok) dit({ type: 'sfx', id: 'error' }); }); demande(a, l, n); return { ok: true }; };
  g.reponse = (n, r) => { const f = attente.get(n); attente.delete(n); f?.(r); };
  Object.defineProperty(g, 'party', { get: () => x.niveaux.length }); g.levels = () => x.niveaux; g.payLevel = () => x.paie; g.purses = () => [...x.bourses]; g.others = () => x.autres.map(o => ({ ...o, corps: (corps.get(o.slot) as unknown as PlayerState) ?? null })); g.hostile = () => false; g.adverse = c => !c.ally || x.autres.some(o => o.ennemi && o.slot === ((c as Cr).own ?? 0)); g.sleepers = () => x.dort; g.revive = () => x.releve; g.aimedAlly = () => x.vise; g.workInfo = () => x.tache; g.duelInfo = () => x.duel; g.arenaInfo = () => x.arene;
  g.gateOpen = place => !content.settlements.find(q => q.id === place)?.gate || !!s.flags['porte:' + place]; g.root = Object.create(g, { state: { value: { ...s, player: Object.create(p, { level: { get: () => x.hote } }) } } }) as Sim;
  const portes = () => { for (const q of w.gates ?? []) for (const t of q.tiles) g.wix.shut[t.y * w.w + t.x] = g.gateOpen(q.place) ? 0 : 1; };
  const lieu = (nom: string): Obj[] => { const [m, k] = nom.split('.'), map = (m === 'w' ? w : m === 'l' ? s.logis : s.map) as unknown as Obj; return (map[k] ??= []) as Obj[]; };
  const cle: Record<string, string> = { creatures: 'eid', projectiles: 'pid', drops: 'did', villagers: 'id', structs: 'sid', plans: 'pid', npcs: '' };
  function liste(nom: string, e: Ecart) {
    const sorte = nom.slice(2); let ix = index.get(nom), v = vrai.get(nom); if (!v) vrai.set(nom, (v = new Map())); const bouge = sorte !== 'structs' && sorte !== 'plans' && sorte !== 'drops';
    if (nom === 'x.corps') { for (const n of e.z ?? []) { corps.delete(n); v.delete(n); } for (const [n, d] of e.u ?? []) { let o = corps.get(n), t = v.get(n); if (!o) corps.set(n, (o = { vx: 0, vy: 0, dir: 0 })), v.set(n, (t = { x: d.x as number, y: d.y as number })); const { x: X, y: Y, ...r } = d; if (X !== undefined) t!.x = X as number; if (Y !== undefined) t!.y = Y as number; pose(o, r); if (o.x === undefined) { o.x = X; o.y = Y; } } return; }
    const k = cle[sorte]; if (!ix) { index.set(nom, (ix = new Map())); if (k) lieu(nom).length = 0; else lieu(nom).forEach((o, i) => ix!.set(i, o)); } // la première image fait foi
    if (e.z) { for (const n of e.z) { ix.delete(n); v.delete(n); } const morts = new Set(e.z), l = lieu(nom); for (let i = l.length - 1; i >= 0; i--) if (morts.has(l[i][k] as number)) l.splice(i, 1); }
    for (const [n, d] of e.u ?? []) {
      let o = ix.get(n); const neuf = !o; if (!o) { ix.set(n, (o = {})); lieu(nom).push(o); } if (!bouge) { pose(o, d); continue; }
      let t = v.get(n); if (!t) v.set(n, (t = { x: (d.x ?? o.x) as number, y: (d.y ?? o.y) as number })); const { x: X, y: Y, ...r } = d; if (X !== undefined) t.x = X as number; if (Y !== undefined) t.y = Y as number; pose(o, r); if (neuf || o.x === undefined || Math.hypot((o.x as number) - t.x, (o.y as number) - t.y) > 3) { o.x = t.x; o.y = t.y; }
    }
    if (sorte === 'structs') sale = true;
  }
  g.recoit = im => {
    if (im.carte) { for (const k of [...index.keys()]) if (k[0] === 'm') { index.delete(k); vrai.delete(k); } corps.clear(); vrai.delete('x.corps'); g.avant = im.carte.nue ? ({} as Sim['avant']) : null; g.suit(im.carte.id, im.carte.cave, im.carte.nue); if (im.carte.id === 'logis' || im.carte.id === 'monde') g.priv.cave = null; }
    const o = im.o ?? {}; if (o.p) { const { anim, animT, ...r } = o.p; pose(p as unknown as Obj, r); if (anim !== undefined && !(MARCHE.has(anim as string) && MARCHE.has(p.anim))) p.anim = anim as PlayerState['anim']; if (typeof animT === 'number' && !MARCHE.has(p.anim)) p.animT = animT; }
    if (o.c) pose(p.cooldowns, o.c); if (o.s) { const { map: _m, world: _w, player: _p, logis: _l, ...r } = o.s; pose(s as unknown as Obj, r); } if (o.q) pose(s.quests as unknown as Obj, o.q); if (o.f) { pose(s.flags as unknown as Obj, o.f); portes(); } if (o.h) pose(s.shops as unknown as Obj, o.h); if (o.b) pose(g.priv.boards as unknown as Obj, o.b);
    if (o.x) { pose(x as unknown as Obj, o.x); g.said = x.dit; g.arena = x.dansArene ? ((g.arena ?? {}) as Sim['arena']) : null; g.dort = x.dort?.dort ? ({} as Sim['dort']) : null; if (o.x.lieux) { const l = new Set(x.lieux); for (const q of w.places) if (l.has(q.id)) q.known = true; } }
    if (im.r) for (const n of im.r) { g.wix.removeNode(n); g.priv.removed.push(n); }
    if (im.m) { openCells(w, g.biomes, im.m); for (const n of im.m) { g.wix.tile[n] = 0; g.priv.mined!.push(n); } }
    for (const nom in im.l) liste(nom, im.l[nom]); if (sale) { sale = false; g.wix.syncStructs(); g.lix.syncStructs(); if (g.ix !== g.wix && g.ix !== g.lix) g.ix.syncStructs(); }
    if (o.q) syncAltars(g);
    if (im.n) for (const [nid, hp, r] of im.n) { const n = s.map.nodes.get(nid); if (!n) continue; if (hp < n.hp && r === null) n.hitT = 0; n.hp = hp; n.respawnAt = r; g.ix.syncNode(n); g.hitNodes.add(n); }
    if (im.e) for (let i = 0; i < im.e.length; i += 2) s.map.explored.fill(1, im.e[i], im.e[i] + im.e[i + 1]);
    if (im.p) { [p.x, p.y, saut] = im.p; }
    for (const e of (im.ev ?? []) as GameEvent[]) dit(e);
  };
  /** Secondes écoulées chez l'organisateur à son dernier message, et ici. Sans ce compte, chaque ralentissement de son écran laissait l'horloge de l'invité en avance, pour de bon. */ let hote = 0, ici = 0;
  /** Prolonge de `dt` secondes ce que l'on sait du monde. `glisse` : ce que l'on voit rejoint sa vraie place. */
  const avance = (dt: number, glisse: boolean) => {
    ici += dt; coule('monde', s as unknown as Obj, dt); coule('recharges', p.cooldowns, dt);
    for (const [nom, v] of vrai) { const sorte = nom === 'x.corps' ? 'corps' : nom.slice(2), ix = nom === 'x.corps' ? corps : index.get(nom); for (const [n, t] of v) { const q = ix?.get(n) as (Obj & Pos & { vx: number; vy: number }) | undefined; if (!q) continue; const { x, y } = q; coule(sorte, q, dt); if (sorte === 'corps') g.ix.move(t, (q.vx || 0) * dt, (q.vy || 0) * dt, 0.3, 'joueur'); /* sans nouvelles de lui, un joueur ne traverse pas les murs */ else { t.x += (q.vx || 0) * dt; t.y += (q.vy || 0) * dt; } if (!glisse) { q.x = x; q.y = y; continue; } const k = 1 - Math.exp(-dt * 12); q.x += (t.x - q.x) * k; q.y += (t.y - q.y) * k; } }
  };
  g.cale = h => { hote = h; if (Math.abs(h - ici) > 1e-4) avance(h - ici, false); };
  g.update = (dt, input = { mx: 0, my: 0, aimX: NaN, aimY: NaN, attack: false, sprint: false, block: false, dodge: false }) => {
    dt = Math.min(dt, 0.25); if (!(dt > 0)) return; T += dt; g.clock += dt; g.predit(dt, input); if (s.over) p.animT += dt; if (input.dodge) dodge = true;
    const libre = Math.min(dt, hote + ATTENTE - ici); if (libre > 0) avance(libre, true); for (const b of p.buffs) b.t -= dt; for (const n of g.hitNodes) { n.hitT += dt; if (n.hitT > 1) g.hitNodes.delete(n); }
    for (const m of [w, s.logis]) for (const q of m.structs) if (q.hitT < 9) q.hitT += dt; for (const q of s.map.drops) q.t += dt;
    if (T >= 1 / 30) { T = 0; const f = (n: number) => Math.round(n * 1000) / 1000, a = g.aim; ordre({ i: { ...input, mx: f(input.mx), my: f(input.my), aimX: f(a.x), aimY: f(a.y), dodge }, p: [f(p.x), f(p.y)], s: saut }); dodge = false; }
  };
  g.save = () => { throw new Error('La partie est chez son organisateur.'); }; portes(); return g;
}
