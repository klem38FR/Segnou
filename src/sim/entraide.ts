/** Entraide : quand les coffres n'ont pas ce que ses chantiers attendent, le maçon le demande aux autres villageois. Un artisan le fabrique, un bûcheron ou un carrier va le chercher. */
import { ORDER_RADIUS } from '../core/types';
import type { BuildDef, Cost, RecipeDef, StructState, VillagerState } from '../core/types';
import { knowHow } from './craft';
import type { Sim } from './game';
import { makeStack, store, takeFrom } from './inventory';
import { sites } from './mason';
import { SHIFT, crafters, order, reachable, suitsDef } from './orders';
import { depots, fits, stock, stores, taskOf } from './posts';
import { workRate } from './villagers';

/** Réglage de la loge : il se contente alors des coffres. */
export const ALONE = 'coffres';
const MAX_QTY = 50, HUSH = 3, TALK = 0.4; // pièces par commande ; heures avant de redire une même demande ; heures passées auprès de celui à qui il parle

export interface Gather { st: StructState; v: VillagerState; id: string; qty: number; wait: boolean /* il s'occupe d'abord d'autre chose */ }
export interface Help { mason: VillagerState; crafts: { st: StructState; v: VillagerState; r: RecipeDef; qty: number }[]; gathers: Gather[]; stuck: string[] }

const active = (v: VillagerState) => !v.unpaid && !v.down;
/** Poste qui rapporte de la matière du dehors : ni atelier, ni champ, ni maçon. */
const outdoor = (d: BuildDef | undefined) => !!d?.job && !d.station && !d.job.haul && !d.job.plots;
/** Maçon qui parle pour les chantiers. */
const speaker = (g: Sim) => g.state.world.villagers.find(v => { const st = v.job !== null && active(v) ? g.wix.byId.get(v.job) : undefined; return st && g.content.builds[st.def]?.job?.haul && st.task !== ALONE; });

/** Qui peut fournir ce qui manque, en remontant la chaîne : la planche, puis la bûche. Les chantiers sont servis dans l'ordre du maçon. Ne change rien au monde. */
export function help(g: Sim): Help | null {
  const w = g.state.world, mason = w.plans?.length ? speaker(g) : undefined; if (!mason) return null;
  const chests = stores(g); if (!chests.length) return null; const B = g.content.builds, name = (id: string) => g.content.items[id].name;
  const out: Help = { mason, crafts: [], gathers: [], stuck: [] }, have = new Map<string, number>(), due = new Map<string, number>(), taken = new Set<StructState>(), lack = new Map<string, { n: number; why: string }>();
  const stuck = (id: string, n: number, why: string) => { const q = lack.get(id); if (q) q.n += n; else lack.set(id, { n, why }); };
  const H = (id: string) => { if (!have.has(id)) have.set(id, stock(chests, id)); return have.get(id)!; }, D = (id: string) => due.get(id) ?? 0;
  const posts = w.villagers.flatMap(v => { const st = v.job !== null && active(v) ? g.wix.byId.get(v.job) : undefined; return st ? [{ v, st, d: B[st.def] }] : []; });
  for (const { st } of posts) for (const o of st.orders ?? []) { const r = g.recipe(o.recipe); if (r) due.set(r.out.id, D(r.out.id) + r.out.qty * o.qty); }
  /** Réserve ce qui existe ou arrive déjà ; rend ce qui manque encore. */
  const claim = (id: string, n: number) => { const a = Math.min(H(id), n); have.set(id, H(id) - a); const b = Math.min(D(id), n - a); due.set(id, D(id) - b); return n - a - b; };
  const l = sites(g), direct = new Set(l.flatMap(s => s.left.map(c => c.id)));
  const gatherers = (id: string) => posts.filter(p => outdoor(p.d) && taskOf(g, p.st)!.perDay.some(c => c.id === id) && !taskOf(g, p.st)!.needs?.some(n => direct.has(n.id) /* il mangerait ce que les chantiers attendent */));
  const recipes = (id: string) => g.content.recipes.filter(r => r.out.id === id);
  const makers = (id: string) => recipes(id).filter(r => !knowHow(g, r, 0).length && crafters(g, r).length);
  const viable = (r: RecipeDef, seen: string[]): boolean => r.in.every(c => H(c.id) + D(c.id) > 0 || gatherers(c.id).length > 0 || !seen.includes(c.id) && makers(c.id).some(q => viable(q, [...seen, c.id])));
  const times = (r: RecipeDef, n: (c: Cost) => number) => Math.min(...r.in.map(c => Math.floor(n(c) / c.qty)));
  const solve = (id: string, n: number, seen: string[]) => {
    const l = makers(id).filter(r => !r.in.some(c => seen.includes(c.id) || c.id === id)).sort((a, b) => times(b, c => H(c.id)) - times(a, c => H(c.id))), got = gatherers(id), r = l.find(r => viable(r, [...seen, id])) ?? (got.length ? undefined : l[0]);
    if (r) {
      const all = Math.ceil(n / r.out.qty), now = Math.max(0, Math.min(all, times(r, c => H(c.id)))), near = (st: StructState) => Math.min(now, times(r, c => Math.min(H(c.id), reachable(g, st, c.id))));
      const best = crafters(g, r).map(p => ({ ...p, n: near(p.st) })).sort((a, b) => b.n - a.n)[0];
      if (best.n > 0) { const same = out.crafts.find(q => q.st === best.st && q.r === r); if (same) same.qty += best.n; else out.crafts.push({ st: best.st, v: best.v, r, qty: best.n }); }
      else if (now > 0) stuck(id, now * r.out.qty, `les matériaux sont à plus de ${ORDER_RADIUS} cases de l'atelier de ${best.v.name}.`);
      for (const c of r.in) { const miss = claim(c.id, all * c.qty); if (miss > 0) solve(c.id, miss, [...seen, id]); } return;
    }
    if (got.length) { for (const p of got) { const same = out.gathers.find(q => q.st === p.st && q.id === id); if (same) same.qty += n; else { out.gathers.push({ st: p.st, v: p.v, id, qty: n, wait: taken.has(p.st) }); taken.add(p.st); } } return; }
    stuck(id, n, why(g, id, recipes(id)));
  };
  for (const s of l) for (const c of s.left.map(c => ({ id: c.id, n: claim(c.id, c.qty) })) /* ce qu'il prend tel quel d'abord : un artisan ne l'entame pas */) if (c.n > 0) solve(c.id, c.n, []);
  for (const c of out.crafts) c.qty = Math.min(MAX_QTY, c.qty, times(c.r, o => reachable(g, c.st, o.id))); out.crafts = out.crafts.filter(c => c.qty > 0);
  for (const [id, q] of lack) out.stuck.push(`${name(id)} (${q.n}) : ${q.why}`);
  return out;
}
/** Ce qu'il faudrait pour qu'un villageois fournisse cet objet. */
function why(g: Sim, id: string, rs: RecipeDef[]): string {
  const B = Object.values(g.content.builds), held = rs.find(r => crafters(g, r).length); if (held) return knowHow(g, held, 0).join(' ') || 'il manque de quoi le fabriquer.';
  const l = [...new Set([...rs.filter(r => !knowHow(g, r, 0).length).flatMap(r => B.filter(d => suitsDef(d, r))), ...B.filter(d => outdoor(d) && d.job!.perDay.some(c => c.id === id))].map(d => d.name))].slice(0, 3);
  return l.length ? `personne ne peut s'en charger. Il faudrait un villageois à ce poste : ${l.join(' ou ')}.` : 'aucun villageois ne sait le fournir, à toi de l\'apporter.';
}

/** Demandes déjà dites, avec l'heure de la dernière ; et le villageois auprès de qui le maçon se trouve. Hors de la sauvegarde. */
const told = new WeakMap<Sim, Map<string, number>>(), talks = new WeakMap<VillagerState, { sid: number; end: number }>();
export function talkOf(g: Sim, v: VillagerState): StructState | undefined { const t = talks.get(v); if (!t) return undefined; if (g.state.time > t.end) { talks.delete(v); return undefined; } return g.wix.byId.get(t.sid); }
function tell(g: Sim, m: VillagerState, to: VillagerState, st: StructState, id: string, qty: number) {
  const now = g.state.time, l = told.get(g) ?? new Map<string, number>(); told.set(g, l); const k = `${st.sid}:${id}`, last = l.get(k); l.set(k, now); if (last !== undefined && now - last < HUSH) return;
  const what = `${g.content.items[id].name} x${qty}`; g.toast(`${m.name} (Maçon) demande à ${to.name} (${g.content.builds[st.def].job!.name}) : ${what}.`, 'info');
  if ((talks.get(m)?.end ?? 0) < now) { talks.set(m, { sid: st.sid, end: now + TALK }); if (g.state.map === g.state.world) g.emit({ type: 'text', x: m.x, y: m.y - 1.2, msg: what, color: '#efe0b8' }); }
}
/** Chaque heure de jour, avant que les maçons ne portent (sinon le bois du premier chantier partirait au suivant) : il passe ses commandes aux ateliers. Rend le travail du dehors, à faire une fois les maçons passés. */
export function rally(g: Sim): () => void {
  const q = help(g); if (!q) return () => {};
  for (const c of q.crafts) if (order(g, c.r.id, c.qty, 0, q.mason.name).ok) tell(g, q.mason, c.v, c.st, c.r.out.id, c.qty * c.r.out.qty);
  return () => { const left = new Map<string, number>(); for (const c of q.gathers) { if (c.wait) continue; const n = left.get(c.id) ?? c.qty; if (n <= 0) continue; const got = gather(g, c, n); if (got === null) continue; left.set(c.id, n - got); tell(g, q.mason, c.v, c.st, c.id, n); } };
}
/** Une heure pour le maçon : autant d'objets que d'ordinaire, mais tous de la sorte demandée. Cette heure est retirée de sa production de l'aube. null : il n'a pas pu travailler. */
function gather(g: Sim, c: Gather, max: number): number | null {
  const t = taskOf(g, c.st)!, near = stores(g, c.st), some = (f: number) => Math.floor(f) + (g.rng.chance(f % 1) ? 1 : 0), needs = t.needs ?? [];
  if (needs.some(n => stock(near, n.id) < Math.ceil(n.qty / SHIFT))) return null;
  const n = Math.min(max, some(t.perDay.reduce((a, o) => a + o.qty, 0) / SHIFT * workRate(c.v))); if (n > 0 && !fits(g, near, [makeStack(g, c.id, n)])) return null;
  for (const o of needs) { let l = some(o.qty / SHIFT); for (const s of near) if (l > 0) l -= takeFrom(s.items!, o.id, l); }
  let l = n; for (const s of depots(g, c.st)) if (l > 0) l = store(g, s, makeStack(g, c.id, l));
  c.st.busy = (c.st.busy ?? 0) + 1; g.invChanged(); return n;
}
