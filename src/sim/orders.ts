/** Commandes d'artisanat : passées de n'importe où, faites par le villageois qui tient l'atelier, avec les coffres autour de lui. */
import { ORDER_RADIUS, WORK_RADIUS } from '../core/types';
import type { BuildDef, Content, OrderInfo, OrderRow, OrderState, RecipeDef, Result, StructState, VillagerState } from '../core/types';
import { GRADES } from '../core/grades';
import { STN, forge, gradeCost, knowHow, learn, workTime } from './craft';
import type { Sim } from './game';
import { accepts, countIn, itemName, makeStack, rectGap, store, takeFrom } from './inventory';
import { fits } from './posts';
import { profLevel } from './stats';
import { SEC_PER_HOUR, START_HOUR } from './survival';
import { workRate } from './villagers';

const LEARN = 0.5;                  // part de l'expérience et de la pratique qui revient au joueur absent ; toute, s'il est là
const DAWN = 6, DUSK = 18;          // journée de travail, en heures
export const SHIFT = DUSK - DAWN;
const WALK = 1.7;                   // tuiles par seconde, le pas des villageois
const MAX_ORDERS = 6;

/** Heures de travail comprises entre deux instants : le jour seulement. */
const upTo = (t: number) => { const h = t + START_HOUR; return Math.floor(h / 24) * SHIFT + Math.max(0, Math.min(SHIFT, (h % 24) - DAWN)); };
const workerOf = (g: Sim, st: StructState) => g.state.world.villagers.find(v => v.job === st.sid) ?? null;
/** Une recette d'atelier va à qui tient cet atelier ; une recette faite à la main, à qui exerce le même métier dans un atelier. */
export const suitsDef = (d: BuildDef | undefined, r: RecipeDef) => !!d?.job && !!d.station && (r.station === 'main' ? d.job.prof === r.prof : d.station === r.station || (r.station === 'feu' && d.station === 'cuisine'));
const suits = (g: Sim, st: StructState, r: RecipeDef) => suitsDef(g.content.builds[st.def], r);
const gap = (g: Sim, a: StructState, b: StructState) => { const A = g.content.builds[a.def], B = g.content.builds[b.def]; return rectGap(a.x, a.y, A.w, A.h, b.x, b.y, B.w, B.h); };
/** Rangements du monde à 50 cases au plus de son atelier, le plus proche d'abord. */
const reach = (g: Sim, st: StructState) => g.state.world.structs.filter(s => s.items).map(s => ({ s, d: gap(g, st, s) })).filter(q => q.d <= ORDER_RADIUS).sort((a, b) => a.d - b.d);
/** Où ranger cet objet : l'entrepôt le plus proche s'il le prend, l'arsenal pour un équipement ou un outil, puis les coffres, du plus proche au plus loin ; les cases des ateliers, son établi compris, en dernier recours. */
const depots = (g: Sim, st: StructState, id: string) => { const l = reach(g, st).map(q => q.s).filter(s => accepts(g, s, id)), rang = (s: StructState) => { const d = g.content.builds[s.def]; return d.pile || d.arsenal ? 0 : d.station ? 2 : 1; }; return l.sort((a, b) => rang(a) - rang(b)); };
const have = (l: { s: StructState }[], id: string) => l.reduce((n, q) => n + countIn(q.s.items!, id), 0);
/** Pour le maçon : les artisans en état de prendre cette recette, et ce que leurs coffres ont d'un matériau. */
export const crafters = (g: Sim, r: RecipeDef) => g.state.world.structs.flatMap(st => { const v = suits(g, st, r) ? workerOf(g, st) : null; return v && !v.unpaid && !v.down ? [{ st, v }] : []; });
export const reachable = (g: Sim, st: StructState, id: string) => have(reach(g, st), id);
const hoursLeft = (o: OrderState) => o.trip + o.total * o.qty - o.t;
const backlog = (st: StructState) => (st.orders ?? []).reduce((n, o) => n + hoursLeft(o), 0);

/** Le poste qui prendrait la commande : celui qui peut la faire, puis le moins chargé. null : aucun villageois ne tient l'atelier voulu. */
function pick(g: Sim, r: RecipeDef, qty: number, grade: number, ready = false /* seulement qui peut s'y mettre */) {
  const know = knowHow(g, r, grade), cost = gradeCost(r, grade), I = g.content.items;
  const l = g.state.world.structs.flatMap(st => {
    const v = suits(g, st, r) ? workerOf(g, st) : null; if (!v || ready && (v.unpaid || v.down)) return []; const near = reach(g, st), needs = cost.map(c => ({ ...c, have: have(near, c.id) })), reasons = [...know];
    for (const c of needs) if (c.have < c.qty * qty) reasons.push(`Coffres de ${v.name}, ${I[c.id]?.name ?? c.id} : ${c.have}/${c.qty * qty}`);
    if ((st.orders?.length ?? 0) >= MAX_ORDERS) reasons.push(`${v.name} a déjà ${MAX_ORDERS} commandes en attente.`); return [{ st, v, near, needs, reasons }];
  });
  return l.sort((a, b) => Number(!!a.reasons.length) - Number(!!b.reasons.length) || backlog(a.st) - backlog(b.st))[0] ?? null;
}
const unitHours = (g: Sim, st: StructState, r: RecipeDef, grade: number) => workTime(g, r, st, grade) / SEC_PER_HOUR;
export function orderInfo(g: Sim, id: string, qty = 1, grade = 0): OrderInfo | null {
  const r = g.recipe(id), q = r && GRADES[grade] && pick(g, r, qty, grade); if (!r || !q) return null; const d = g.content.builds[q.st.def];
  return { sid: q.st.sid, worker: q.v.name, job: d.job!.name, ok: !q.reasons.length, reasons: q.reasons, needs: q.needs, hours: unitHours(g, q.st, r, grade) / workRate(q.v), chest: g.structName(depots(g, q.st, r.out.id)[0] ?? q.st) };
}
/** Pourquoi personne ne peut prendre cette recette. */
export function orderHint(g: Sim, id: string): string {
  const r = g.recipe(id); if (!r) return ''; const st = g.state.world.structs.find(s => suits(g, s, r));
  return st ? `Pour la commander à distance, affecte un villageois : ${g.content.builds[st.def].name}.` : r.station === 'main' ? '' : `Pour la commander à distance, il faut un villageois dans ton domaine à l'atelier : ${STN[r.station]}.`;
}
/** Recettes qu'un villageois peut faire tout de suite, avec son nom. En un passage : les coffres ne sont comptés qu'une fois par poste. */
export function orderable(g: Sim): Record<string, string> {
  const out: Record<string, string> = {}, W = g.state.world;
  for (const st of W.structs) {
    const v = g.content.builds[st.def]?.station && (st.orders?.length ?? 0) < MAX_ORDERS ? workerOf(g, st) : null; if (!v) continue;
    const n = new Map<string, number>(); for (const q of reach(g, st)) for (const s of q.s.items!) if (s) n.set(s.id, (n.get(s.id) ?? 0) + s.qty);
    for (const r of g.content.recipes) if (!out[r.id] && suits(g, st, r) && r.in.every(c => (n.get(c.id) ?? 0) >= c.qty) && !knowHow(g, r, 0).length) out[r.id] = v.name;
  }
  return out;
}
/** Passe commande. Les matériaux quittent les coffres tout de suite : personne d'autre ne les prendra. `by` : le maçon qui la demande, sinon c'est le joueur. */
export function order(g: Sim, id: string, qty: number, grade = 0, by?: string): Result {
  const r = g.recipe(id); if (!r) return g.fail('Recette inconnue.'); if (!GRADES[grade]) return g.fail('Pas de facture pour cet objet.'); qty = Math.max(1, Math.min(50, Math.floor(qty) || 1)); const q = pick(g, r, qty, grade, !!by);
  if (!q) return g.fail(orderHint(g, id) || 'Aucun villageois ne tient cet atelier.'); if (q.reasons.length) return g.fail(q.reasons.join(' '));
  runOrders(g); let far = 0, from = -1;
  for (const c of gradeCost(r, grade)) { let left = c.qty * qty; for (const { s, d } of q.near) { if (left <= 0) break; const n = takeFrom(s.items!, c.id, left); left -= n; if (n && d >= far) { far = d; from = s.sid; } } }
  const trip = 2 * far / WALK / SEC_PER_HOUR; if (!q.st.orders?.length) q.st.ordersAt = g.state.time;
  (q.st.orders ??= []).push({ recipe: id, qty, ...(grade ? { grade } : {}), t: 0, total: unitHours(g, q.st, r, grade), trip, trip0: trip, from, level: profLevel(g, r.prof), ...(by ? { by } : {}) });
  if (!by) g.sfx('craft'); g.invChanged(); return { ok: true, msg: `${q.v.name} s'en charge : ${g.content.items[r.out.id].name}${qty * r.out.qty > 1 ? ` x${qty * r.out.qty}` : ''}.` };
}
/** Annule : tout ce qui n'a pas servi retourne dans les coffres, le reste au pied de l'atelier s'ils sont pleins. */
export function cancelOrder(g: Sim, sid: number, i: number): Result {
  const st = g.wix.byId.get(sid), o = st?.orders?.[i]; if (!st || !o) return g.fail('Commande introuvable.'); st.orders!.splice(i, 1); if (!st.orders!.length) delete st.orders;
  const d = g.content.builds[st.def]; let spilt = false;
  for (const c of refund(g, o)) { let left = c.qty; for (const s of depots(g, st, c.id)) if (left > 0) left = store(g, s, makeStack(g, c.id, left)); if (left > 0) { spilt = true; g.state.world.drops.push({ did: g.nextId(), x: st.x + d.w / 2, y: st.y + d.h + 0.5, item: makeStack(g, c.id, left), t: -99999 }); } }
  g.invChanged(); return { ok: true, msg: spilt ? "Commande annulée. Les coffres sont pleins : une partie des matériaux t'attend devant l'atelier." : 'Commande annulée, les matériaux retournent dans tes coffres.' };
}
export function refund(g: Sim, o: OrderState) { const r = g.recipe(o.recipe); return r ? gradeCost(r, o.grade ?? 0).map(c => ({ id: c.id, qty: c.qty * o.qty })) : []; }

/** Fait avancer les commandes jusqu'à l'instant présent, où que soit le joueur, sommeil et attente compris. */
export function runOrders(g: Sim) {
  const now = g.state.time;
  for (const st of g.state.world.structs) {
    if (!st.orders?.length) continue; const h = Math.max(0, upTo(now) - upTo(st.ordersAt ?? now)); st.ordersAt = now; const v = workerOf(g, st); if (!v || v.unpaid || v.down || h <= 0) continue;
    const rate = workRate(v); let left = h * rate; const all = left;
    while (left > 0 && st.orders.length) {
      const o = st.orders[0]; if (o.trip > 0) { const n = Math.min(left, o.trip); o.trip -= n; left -= n; if (o.trip > 1e-9) break; o.trip = 0; }
      const n = Math.min(left, o.total - o.t); o.t += n; left -= n; if (o.total - o.t > 1e-9) break; if (!deliver(g, st, v, o)) break; // coffres pleins : la pièce attend, sans lui prendre de temps
    }
    st.busy = (st.busy ?? 0) + (all - left) / rate; if (!st.orders.length) delete st.orders;
  }
}
/** Le joueur est-il à dix cases ou moins de l'atelier ou du villageois ? Il apprend alors comme s'il fabriquait lui-même. */
const watching = (g: Sim, st: StructState, v: VillagerState) => { const p = g.state.player; return g.state.map === g.state.world && (g.distStruct(st) <= WORK_RADIUS || Math.hypot(v.x - p.x, v.y - p.y) <= WORK_RADIUS); };
function deliver(g: Sim, st: StructState, v: VillagerState, o: OrderState): boolean {
  const r = g.recipe(o.recipe); if (!r) { st.orders!.shift(); return true; } const chests = depots(g, st, r.out.id);
  if (!fits(g, chests, [makeStack(g, r.out.id, r.out.qty)])) { if (!o.full) { o.full = true; g.toast(`${v.name} a fini un ouvrage, mais tes coffres sont pleins : ${g.content.items[r.out.id].name}.`, 'mauvais'); g.changed(); } return false; }
  const s = forge(g, r, o.grade ?? 0, o.level, g.content.builds[st.def].stationTier ?? 1); let left = s.qty, at: StructState | null = null; for (const c of chests) if (left > 0) { const n = store(g, c, { ...s, qty: left }); if (n < left) at ??= c; left = n; }
  learn(g, r, o.grade ?? 0, watching(g, st, v) ? 1 : LEARN); delete o.full; o.t = 0; o.qty--; if (o.qty <= 0) { st.orders!.shift(); if (!o.by) /* le maçon passe prendre le reste */ g.toast(`${v.name} a terminé ta commande : ${itemName(g, s)}. À prendre dans : ${g.structName(at!)}.`, 'bon'); } g.invChanged(); return true;
}
/** Part de la journée restée libre pour la production habituelle, de 0 à 1. */
export const freeShare = (st: StructState) => Math.max(0, 1 - (st.busy ?? 0) / SHIFT);
/** Après l'aube : une nouvelle journée commence. */
export function newDay(g: Sim) { for (const s of g.state.world.structs) delete s.busy; }
/** Coffre où il va chercher ses matériaux en ce moment. */
export function errand(g: Sim, st: StructState): StructState | undefined { const o = st.orders?.[0]; return o && o.trip > o.trip0 / 2 ? g.wix.byId.get(o.from) : undefined; }

export function orders(g: Sim): OrderRow[] {
  const dark = g.hour() < DAWN || g.hour() >= DUSK;
  return g.state.world.structs.flatMap(st => (st.orders ?? []).map((o, i) => {
    const v = workerOf(g, st), rate = v ? workRate(v) : 1, wait = !v ? "attend qu'un villageois tienne l'atelier" : v.unpaid ? 'arrêté, solde impayée' : v.down ? 'hors de combat jusqu\'au matin' : o.full ? 'coffres pleins, la pièce attend' : i ? 'ensuite' : dark ? 'reprend au matin' : '';
    return { sid: st.sid, i, recipe: o.recipe, qty: o.qty, grade: o.grade ?? 0, ...(o.by ? { by: o.by } : {}), worker: v?.name ?? '', job: g.content.builds[st.def].job!.name, t: o.t, total: o.total, hours: hoursLeft(o) / rate, wait, doing: wait ? '' : o.trip > 0 ? 'va chercher les matériaux' : 'au travail' };
  }));
}
/** Commandes relues d'une sauvegarde : recette connue et nombres sains, sinon rien. */
export function cleanOrders(c: Content, st: StructState) {
  const num = (v: unknown) => typeof v === 'number' && Number.isFinite(v) && v >= 0;
  if (st.orders) st.orders = Array.isArray(st.orders) && c.builds[st.def]?.job ? st.orders.filter(o => o && c.recipes.some(r => r.id === o.recipe) && [o.qty, o.t, o.total, o.trip, o.trip0, o.level, o.grade ?? 0].every(num) && Number.isInteger(o.qty) && o.qty > 0 && o.qty <= 50 && o.total > 0 && [0, 1, 2, 3, 4].includes(o.grade ?? 0)) : [];
  for (const o of st.orders ?? []) if (typeof o.by !== 'string') delete o.by;
  if (!st.orders?.length) delete st.orders; if (!num(st.busy)) delete st.busy; if (!num(st.ordersAt)) delete st.ordersAt;
}
