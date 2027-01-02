/**
 * Ce qu'un invité voit du monde. L'organisateur garde en mémoire ce que chaque invité sait déjà et n'envoie que les écarts, champ par champ.
 * Ce qui bouge ou s'écoule régulièrement (pas, minuteries) est prolongé des deux côtés de la même façon par `coule` : on n'envoie que ce qui s'en écarte.
 */
import type { Sim } from '../sim/game';
import type { MapState } from '../core/types';
import type { Compagnon, ArenaInfo, DuelInfo, WorkInfo } from '../core/types';
import { SEC_PER_HOUR } from '../sim/survival';

type Obj = Record<string, unknown>;
/** Écarts d'une collection : `u` champs changés par numéro, `z` disparus. */
export interface Ecart { u?: [number, Obj][]; z?: number[] }
export interface Image {
  /** Carte où il est ; envoyée quand elle change, tout ce qui la peuple suit en entier. */ carte?: { id: string; cave: Sim['priv']['cave']; nue: boolean };
  /** Objets à clés : joueur, monde, quêtes, repères, boutiques, annonces, divers. */ o?: Record<string, Obj>;
  l?: Record<string, Ecart>; /** Ressources entamées de la carte : numéro, vie, repousse. */ n?: [number, number, number | null][]; /** Ressources retirées pour bâtir. */ r?: number[]; /** Cases de montagne ouvertes à la dynamite. */ m?: number[]; /** Cases découvertes : début, longueur. */ e?: number[];
  /** Position imposée. */ p?: [number, number, number]; /** Sons, messages, effets. */ ev?: unknown[];
}
export interface Divers { autres: Compagnon[]; niveaux: number[]; hote: number; /** Niveau qui règle la solde, et deniers de chacun. */ paie: number; bourses: number[]; arene: ArenaInfo; dansArene: boolean; duel: DuelInfo | null; enDuel: boolean; dort: { dort: boolean; n: number; faut: number } | null; releve: { nom: string; part: number; par: boolean } | null; vise: string | null; tache: WorkInfo | null; dit: Sim['said']; lieux: string[] }

const CREATURE = ['eid', 'def', 'level', 'x', 'y', 'vx', 'vy', 'dir', 'hp', 'hpMax', 'anim', 'animT', 'flash', 'statuses', 'aiState', 'ally', 'boss', 'elite', 'k', 'quest', 'raid', 'telegraph', 'fury', 'leurre', 'traces', 'life', 'own', 'rank', 'shred', 'chef', 'dore'];
const ACTEUR = ['x', 'y', 'vx', 'vy', 'dir', 'anim', 'animT', 'flash'];
/** Ce que l'on montre d'un autre joueur. */
export const CORPS = [...ACTEUR, 'eid', 'name', 'look', 'equip', 'held', 'swing', 'level', 'hp', 'hpMax', 'dodgeT', 'blocking', 'statuses', 'dore'];
/** Champs prolongés d'une image à l'autre, et l'écart toléré avant de les renvoyer. */
const TOLERE: Record<string, number> = { x: 0.05, y: 0.05, animT: 0.12, flash: 0.08, hitT: 0.2, t: 0.6, dodgeT: 0.1, atkCd: 0.08, atkCd2: 0.08, life: 0.2, time: 0.004, stamina: 1.2, mana: 0.6 };
/** Avance un objet connu de `dt` secondes, comme le fera l'écran de l'invité ; `dt` négatif : il recule. */
export function coule(sorte: string, o: Obj, dt: number) {
  const plus = (k: string, v = dt) => { if (typeof o[k] === 'number') o[k] = (o[k] as number) + v; }, moins = (k: string) => { if (o[k] /* ce qui est fini ne repart pas, même quand on recule */ && typeof o[k] === 'number') o[k] = Math.max(0, (o[k] as number) - dt); };
  switch (sorte) {
    case 'structs': plus('hitT'); break; case 'drops': plus('t'); break; case 'monde': plus('time', dt / SEC_PER_HOUR); break; case 'recharges': for (const k in o) moins(k); break; case 'moi': plus('animT'); moins('flash'); moins('atkCd'); moins('atkCd2'); break;
    case 'projectiles': case 'creatures': case 'npcs': case 'villagers': case 'corps': if (typeof o.vx === 'number' && typeof o.vy === 'number') { plus('x', o.vx * dt); plus('y', o.vy * dt); } if (sorte === 'projectiles') { moins('life'); break; } plus('animT'); moins('flash'); if (sorte === 'corps') moins('dodgeT'); break;
  }
}
const arrondi = (v: unknown) => (typeof v === 'number' ? Math.round(v * 1000) / 1000 : v);
const net = (k: string, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) ? Math.round(v * 100) / 100 : v);
/** Un objet tel que l'invité le connaît : nombres tels quels, le reste en JSON. */
interface Connu { n: Obj; j: Record<string, string> }
/** Champs de `v` qui ont changé pour l'invité ; met `c` à jour. */
function differe(c: Connu, v: Obj, cles: readonly string[] | null, tol: number = 0): Obj | null {
  let d: Obj | null = null; for (const k of cles ?? Object.keys(v)) {
    const a = v[k]; if (typeof a === 'number' && Number.isFinite(a)) { const b = c.n[k]; if (typeof b === 'number' && !(k in c.j) && Math.abs(a - b) <= (TOLERE[k] ?? tol)) continue; (d ??= {})[k] = c.n[k] = arrondi(a); delete c.j[k]; continue; }
    const j = a === undefined ? '' : JSON.stringify(a, net); if (c.j[k] === j || (j === '' && !(k in c.j) && !(k in c.n))) continue; c.j[k] = j; delete c.n[k]; (d ??= {})[k] = j === '' ? OTE : JSON.parse(j);
  }
  if (!cles) for (const k of [...Object.keys(c.n), ...Object.keys(c.j)]) if (!(k in v) && c.j[k] !== '') { delete c.n[k]; c.j[k] = ''; (d ??= {})[k] = OTE; }
  return d;
}
/** À la place d'une valeur : le champ n'existe plus. */
export const OTE = '~';
const neuf = (): Connu => ({ n: {}, j: {} });
/** Loin de l'invité, rien ne bouge à son écran : au-delà, une créature n'est pas envoyée. */
const PORTEE = 46;
/** Champs du joueur menés par son propre écran : l'organisateur ne les renvoie pas. */
export const A_MOI = new Set(['x', 'y', 'vx', 'vy', 'dir', 'dodgeT', 'dodgeCd', 'blocking', 'cooldowns', 'played', 'playedFrom']);
const VIFS = ['hp', 'hpMax', 'stamina', 'mana', 'anim', 'animT', 'flash', 'atkCd', 'atkCd2', 'swing', 'held', 'statuses', 'xp', 'level', 'gold'];

export class Vue {
  private o = new Map<string, Connu>(); private l = new Map<string, Map<number, Connu>>(); private carte = ''; private map: MapState | null = null; private n = new Map<number, string>(); private r = 0; private mines = 0; private vu: Uint8Array | null = null; private pas = -1; private saut = -1;
  private ev: unknown[] = []; private lent = 0; private noeuds = 0; private off: () => void; private presse = true;
  constructor(private g: Sim) { this.r = g.priv.removed.length; this.mines = g.priv.mined!.length; this.off = g.on(e => { this.ev.push(e); if (e.type === 'changed' || e.type === 'open' || e.type === 'map' || e.type === 'choice') this.presse = true; if (e.type === 'open') this.prepare(e.panel, e.id); }); }
  ferme() { this.off(); }
  /** Tirages que seul l'organisateur fait : annonces, étals et doléances de ce que l'invité regarde. */
  private prepare(panel: string, id?: number) { const g = this.g; if (panel === 'pnj' && id !== undefined) { g.questsAt(id); g.shopStock(id); } else if (panel === 'marche' && id !== undefined) g.shopStock(-id); else if (panel === 'doleances') g.doleances(); }
  private objet(im: Image, nom: string, sorte: string, v: Obj, cles: readonly string[] | null = null) {
    let c = this.o.get(nom); if (!c) this.o.set(nom, (c = neuf())); const d = differe(c, v, cles); if (d) (im.o ??= {})[nom] = { ...im.o?.[nom], ...d };
  }
  private liste(im: Image, nom: string, items: readonly object[], id: string, cles: readonly string[] | null) {
    let m = this.l.get(nom); if (!m) this.l.set(nom, (m = new Map())); const vus = new Set<number>(), u: [number, Obj][] = [], z: number[] = [];
    items.forEach((q, i) => { const o = q as Obj, n = id ? (o[id] as number) : i; vus.add(n); let c = m.get(n); if (!c) m.set(n, (c = neuf())); const d = differe(c, o, cles); if (d) u.push([n, d]); });
    for (const n of m.keys()) if (!vus.has(n)) { m.delete(n); z.push(n); } if (u.length || z.length) (im.l ??= {})[nom] = { ...(u.length ? { u } : {}), ...(z.length ? { z } : {}) };
  }
  /** Laisse couler le temps sur ce que l'invité sait déjà : à appeler à chaque image, envoyée ou non. */
  avance(dt: number) {
    for (const [k, s] of [['p', 'moi'], ['s', 'monde'], ['c', 'recharges']] as const) { const c = this.o.get(k); if (c) coule(s, c.n, dt); }
    for (const [nom, m] of this.l) { const s = nom.slice(2); for (const c of m.values()) coule(s, c.n, dt); }
  }
  /** Tout ce qui a changé depuis le dernier envoi ; null : rien. */
  image(dt: number): Image | null {
    const g = this.g, s = g.state, p = s.player, im: Image = {}, m = s.map; this.lent -= dt; this.noeuds -= dt; const cle = m.id + '|' + (g.avant ? 1 : 0);
    if (cle !== this.carte || m !== this.map) { this.carte = cle; this.map = m; im.carte = { id: m.id, cave: g.priv.cave, nue: !!g.avant }; for (const k of [...this.l.keys()]) if (k[0] === 'm' || k === 'x.corps') this.l.delete(k); this.n.clear(); this.vu = null; this.pas = -1; this.presse = true; this.noeuds = 0; }
    const tout = this.presse || this.lent <= 0; if (tout) { this.presse = false; this.lent = 0.35; }
    if (this.saut !== g.saut) { this.saut = g.saut; im.p = [arrondi(p.x) as number, arrondi(p.y) as number, g.saut]; }
    // --- à chaque image : le joueur et ce qui bouge autour de lui
    this.objet(im, 'p', 'moi', p as unknown as Obj, VIFS); this.objet(im, 'c', 'recharges', p.cooldowns); this.objet(im, 's', 'monde', { time: s.time, over: s.over, raidActive: s.raidActive }, ['time', 'over', 'raidActive']); /* clés nommées : sans elles, le reste du monde (temps qu'il fait, rang...) serait tenu pour disparu jusqu'à l'envoi suivant */
    const pres = (a: { x: number; y: number }) => Math.abs(a.x - p.x) < PORTEE && Math.abs(a.y - p.y) < PORTEE;
    this.liste(im, 'm.creatures', m.creatures.filter(c => pres(c) || c.boss || !!c.quest), 'eid', CREATURE); this.liste(im, 'm.projectiles', m.projectiles.filter(pres), 'pid', ['pid', 'x', 'y', 'vx', 'vy', 'life', 'from', 'kind', 'r', 'trait', 'lance', 'soin']); this.liste(im, 'm.drops', m.drops, 'did', ['did', 'x', 'y', 'item', 'gold', 't', 'own', 'bag']);
    const loin = tout ? () => true : pres; if (m === s.world) this.liste2(im, 'w.villagers', s.world.villagers, 'id', loin); this.liste2(im, 'm.npcs', m.npcs.map((q, i) => ({ i, x: q.x, y: q.y, vx: q.vx, vy: q.vy, dir: q.dir, anim: q.anim, animT: q.animT })), 'i', loin);
    const autres = g.others(); this.liste(im, 'x.corps', autres.filter(o => o.corps).map(o => ({ slot: o.slot, ...pick(o.corps as unknown as Obj, CORPS) })), 'slot', null);
    // --- deux ou trois fois par seconde, ou dès qu'une action a changé quelque chose
    if (tout) {
      const q: Obj = {}; for (const k of Object.keys(p)) if (!A_MOI.has(k) && !VIFS.includes(k)) q[k] = k === 'buffs' ? p.buffs.map(b => ({ ...b, t: Math.ceil(b.t) })) : (p as unknown as Obj)[k]; for (const k of ['hunger', 'thirst', 'warmth', 'weight'] as const) q[k] = Math.round(p[k] * 10) / 10; this.objet(im, 'p', 'moi', q, Object.keys(q));
      this.objet(im, 's', 'monde', { weather: s.weather, nextRaidDay: s.nextRaidDay, rang: s.rang, handCraft: s.handCraft, difficulty: s.difficulty, seed: s.seed }, ['weather', 'nextRaidDay', 'rang', 'handCraft', 'difficulty']);
      for (let i = 0; i < m.npcs.length; i++) if (Math.hypot(m.npcs[i].x - p.x, m.npcs[i].y - p.y) < 14) g.questsAt(i); if (m === s.world && m.structs.some(t => g.content.builds[t.def]?.board)) g.doleances();
      this.objet(im, 'q', '', s.quests as unknown as Obj); this.objet(im, 'f', '', { ...s.flags }); this.objet(im, 'h', '', s.shops); this.objet(im, 'b', '', g.priv.boards);
      const w = s.world; this.liste(im, 'w.structs', w.structs, 'sid', null); this.liste(im, 'w.plans', w.plans ?? [], 'pid', null); this.liste(im, 'w.villagers', w.villagers, 'id', null); this.liste(im, 'l.structs', s.logis.structs, 'sid', null); this.liste(im, 'l.plans', s.logis.plans ?? [], 'pid', null);
      const R = g.priv.removed; if (R.length > this.r) { im.r = R.slice(this.r); this.r = R.length; } const M = g.priv.mined!; if (M.length > this.mines) { im.m = M.slice(this.mines); this.mines = M.length; }
    }
    const d: Divers = { autres: autres.map(o => ({ ...o, hp: Math.ceil(o.hp), corps: null })), niveaux: g.levels(), hote: g.root.state.player.level, paie: g.payLevel(), bourses: g.purses(), arene: g.arenaInfo(), dansArene: !!g.arena, duel: g.duelInfo(), enDuel: !!g.avant, dort: g.sleepers(), releve: g.revive(), vise: g.aimedAlly(), tache: g.workInfo(), dit: g.said, lieux: tout ? s.world.places.filter(q => q.known).map(q => q.id) : (this.lieux ?? []) }; this.lieux = d.lieux; this.objet(im, 'x', '', d as unknown as Obj, Object.keys(d));
    this.ressources(im, m, p); this.brouillard(im, m, p);
    if (this.ev.length) { im.ev = this.ev; this.ev = []; } return Object.keys(im).length ? im : null;
  }
  private lieux: string[] | null = null;
  /** Comme `liste`, sans oublier ceux que `garde` laisse de côté cette fois. */
  private liste2(im: Image, nom: string, items: readonly object[], id: string, garde: (o: { x: number; y: number }) => boolean) {
    let m = this.l.get(nom); if (!m) this.l.set(nom, (m = new Map())); const u: [number, Obj][] = []; for (const q of items as Obj[]) { if (!garde(q as { x: number; y: number })) continue; const n = q[id] as number; let c = m.get(n); if (!c) { if (nom[0] === 'w') continue; m.set(n, (c = neuf())); } const d = differe(c, q, nom[0] === 'w' ? ACTEUR : null); if (d) u.push([n, d]); } if (u.length) (im.l ??= {})[nom] = { u };
  }
  /** Ressources entamées : celles à portée de main tout de suite, les autres chaque seconde. */
  private ressources(im: Image, m: MapState, p: { x: number; y: number }) {
    const c = this.g.content.nodes, voit = (nid: number) => { const q = m.nodes.get(nid); if (!q) return; const plein = c[q.def]?.hp ?? 0, j = q.respawnAt === null && q.hp >= plein ? '' : Math.round(q.hp * 10) + '|' + q.respawnAt; if ((this.n.get(nid) ?? '') === j) return; if (j) this.n.set(nid, j); else this.n.delete(nid); (im.n ??= []).push([nid, Math.round(q.hp * 10) / 10, q.respawnAt]); };
    if (this.noeuds <= 0) { this.noeuds = 1; for (const nid of m.nodes.keys()) voit(nid); return; } const X = Math.floor(p.x), Y = Math.floor(p.y); for (let y = Y - 4; y <= Y + 4; y++) for (let x = X - 4; x <= X + 4; x++) if (x >= 0 && y >= 0 && x < m.w && y < m.h) voit(y * m.w + x);
  }
  private brouillard(im: Image, m: MapState, p: { x: number; y: number }) {
    const k = Math.floor(p.y) * m.w + Math.floor(p.x); if (this.vu && k === this.pas && this.noeuds < 1) return; this.pas = k; const e = m.explored, v = (this.vu ??= new Uint8Array(e.length)), l: number[] = []; let d = -1;
    for (let i = 0; i <= e.length; i++) { const on = i < e.length && !!e[i] && !v[i]; if (on) { v[i] = 1; if (d < 0) d = i; } else if (d >= 0) { l.push(d, i - d); d = -1; } } if (l.length) im.e = l;
  }
}
const pick = (o: Obj, l: readonly string[]): Obj => { const r: Obj = {}; for (const k of l) if (o[k] !== undefined) r[k] = o[k]; return r; };
