/** Postes de travail des villageois : ateliers, bâtiments de production et groupes de parcelles. Choix de la production, travail des champs, et ce qui bloque. */
import type { BuildDef, Cost, CropDef, ItemStack, JobTask, PostInfo, Result, StructState, VillagerState } from '../core/types';
import { WORK_RADIUS } from '../core/types';
import type { Sim } from './game';
import { bellYield, healOf } from './bells';
import { ALONE, help, type Help } from './entraide';
import { sites } from './mason';
import { orders } from './orders';
import { countIn, makeStack, rectGap, store, takeFrom } from './inventory';
import { seasonOf } from './survival';
import { wage, workRate } from './villagers';

/** Rangements du monde où les villageois puisent et déposent, le plus proche d'abord. Un arsenal ne garde rien pour eux. */
export const stores = (g: Sim, near?: { x: number; y: number }) => { const l = g.state.world.structs.filter(s => s.items && !g.content.builds[s.def].arsenal); return near ? l.sort((a, b) => Math.hypot(a.x - near.x, a.y - near.y) - Math.hypot(b.x - near.x, b.y - near.y)) : l; };
/** Où un villageois dépose ce qu'il produit : l'entrepôt le plus proche de son poste, bord à bord, puis les suivants, puis les coffres. */
export const depots = (g: Sim, st: StructState) => { const B = g.content.builds, a = B[st.def], l = stores(g, st), far = (s: StructState) => rectGap(st.x, st.y, a.w, a.h, s.x, s.y, B[s.def].w, B[s.def].h), big = (s: StructState) => !!B[s.def].pile; return [...l.filter(big).sort((x, y) => far(x) - far(y)), ...l.filter(s => !big(s))]; };
export const stock = (chests: StructState[], id: string) => chests.reduce((n, c) => n + countIn(c.items!, id), 0);
const jobOf = (g: Sim, st: StructState | undefined) => (st ? g.content.builds[st.def]?.job : undefined);

/** Prochaine bouchée : le plus simple d'abord. Le grain se garde pour le moulin, sauf s'il ne reste que des plats fins. */
export function meals(g: Sim, chests: StructState[]): { bag: (ItemStack | null)[]; id: string; hunger: number } | null {
  let b: { bag: (ItemStack | null)[]; id: string; hunger: number } | null = null, bw = 1e9;
  for (const c of chests) for (const s of c.items!) { const d = s && g.content.items[s.id], h = d?.cat === 'nourriture' ? d.use?.hunger ?? 0 : 0; if (!s || h <= 0) continue; const w = h < 5 ? 45 + h : h; if (w < bw) { bw = w; b = { bag: c.items!, id: s.id, hunger: h }; } }
  return b;
}

// ---------- Groupes de parcelles ----------
export interface Field { plots: StructState[] /* la première porte le poste et le choix de culture */; worker: VillagerState | null }
/**
 * Toutes les parcelles du monde, réparties en groupes de voisines. Une parcelle déjà tenue ouvre son groupe ; les autres rejoignent
 * le premier groupe à portée qui a de la place, dans l'ordre de construction. Bâtir une parcelle ne déplace donc jamais les anciennes.
 */
export function fields(g: Sim): Field[] {
  const w = g.state.world, out: Field[] = [], held = new Map(w.villagers.filter(v => v.job !== null).map(v => [v.job!, v])), l = w.structs.filter(s => g.content.builds[s.def]?.farm); if (!l.length) return out;
  const max = jobOf(g, l[0])?.plots ?? 1; for (const s of l) if (held.has(s.sid)) out.push({ plots: [s], worker: held.get(s.sid)! });
  for (const s of l) if (!held.has(s.sid)) { const f = out.filter(f => f.plots.length < max && Math.hypot(f.plots[0].x - s.x, f.plots[0].y - s.y) <= WORK_RADIUS).sort((a, b) => l.indexOf(a.plots[0]) - l.indexOf(b.plots[0]))[0]; if (f) f.plots.push(s); else out.push({ plots: [s], worker: null }); }
  return out;
}
export const fieldOf = (g: Sim, st: StructState) => fields(g).find(f => f.plots.includes(st));
/** Une parcelle renvoie à celle qui porte le poste de son groupe ; un bâtiment, à lui-même. */
export function postSid(g: Sim, sid: number): number { const st = g.wix.byId.get(sid); return st && g.content.builds[st.def]?.farm ? fieldOf(g, st)?.plots[0].sid ?? sid : sid; }
/** Parcelle qui reprend le poste quand la première du groupe disparaît, avec son choix de culture. */
export function heir(g: Sim, st: StructState): number | null {
  if (!g.content.builds[st.def]?.farm || !g.state.world.structs.includes(st)) return null; const f = fieldOf(g, st), n = f?.plots[0] === st ? f.plots[1] : undefined; if (!n) return null; if (st.task) n.task = st.task; else delete n.task; return n.sid;
}

// ---------- Choix de la production ----------
export function taskOf(g: Sim, st: StructState): JobTask | null { const j = jobOf(g, st); return j ? j.tasks?.find(t => t.id === st.task) ?? j.tasks?.[0] ?? { id: '', perDay: j.perDay, needs: j.needs } : null; }
/** Cultures que l'on mange telles quelles : le choix « Légumes de saison » les sème d'abord, la plus nourrissante en tête ; zéro pour les autres. */
const main = (c: CropDef) => c.yields[0];
const filling = (g: Sim, c: CropDef) => { const h = g.content.items[main(c).id]?.use?.hunger ?? 0; return h >= 5 ? h * main(c).qty / c.days : 0; };
const seedOf = (g: Sim, crop: string) => Object.values(g.content.items).find(d => d.seed?.crop === crop)?.id ?? '';
/** La récolte viendra-t-elle avant la mauvaise saison ? */
function inTime(g: Sim, c: CropDef) { let n = 0; while (n < 16 && c.seasons.includes(seasonOf(g.day() + n))) n++; return n * 24 - g.hour() >= c.days * 24; }
/** Culture à semer maintenant, ou ce qui empêche tout semis. La culture demandée passe d'abord. À défaut, une autre de saison dont il reste des graines : `instead` dit alors pourquoi. */
function toSow(g: Sim, task: string | undefined, chests: StructState[]): { crop: CropDef; seed: string; instead?: string } | string {
  const c = task ? g.content.crops[task] : undefined, sea = g.season(), all = Object.values(g.content.crops).filter(c => c.seasons.includes(sea)); let instead: string | undefined;
  if (c) { const seed = seedOf(g, c.id); if (c.seasons.includes(sea) && stock(chests, seed)) return { crop: c, seed }; instead = !c.seasons.includes(sea) ? `${c.name} : ce n'est pas la saison.` : `il manque « ${g.content.items[seed].name} » dans tes coffres.`; }
  // Un remplacement doit mûrir à temps : sinon il occuperait la parcelle toute la mauvaise saison, au détriment de la culture demandée.
  const ok = all.map(crop => ({ crop, seed: seedOf(g, crop.id), instead })).filter(q => stock(chests, q.seed) > 0 && (!c || inTime(g, q.crop))).sort((a, b) => Number(inTime(g, b.crop)) - Number(inTime(g, a.crop)) || filling(g, b.crop) - filling(g, a.crop));
  return ok[0] ?? (instead ? `${instead} Aucune autre graine à semer qui mûrirait à temps.` : `aucune graine de saison dans tes coffres (${all.map(c => c.name.toLowerCase()).join(', ')}).`);
}
export function setTask(g: Sim, sid: number, task: string): Result {
  const st = g.wix.byId.get(postSid(g, sid)), d = st && g.content.builds[st.def]; if (!st || !d?.job) return g.fail('Aucun travail dans ce bâtiment.');
  if (task && !(d.farm ? g.content.crops[task] : d.job.tasks?.some(t => t.id === task))) return g.fail('Production inconnue.');
  if (task && task !== d.job.tasks?.[0].id) st.task = task; else delete st.task; g.changed(); return { ok: true };
}

// ---------- Travail des champs ----------
/** Tout tiendrait-il dans ces rangements ? */
export function fits(g: Sim, chests: StructState[], l: ItemStack[]) { const bags = chests.map(c => c.items!.map(i => (i ? { ...i } : null))); return l.every(q => chests.reduce((left, c, i) => (left > 0 ? store(g, c, { ...q, qty: left }, true, bags[i]) : 0), q.qty) <= 0); }
/** Un passage : récolter ce qui est mûr, semer ce qui est vide, arroser ce qui est sec. Le grain vient des coffres et y retourne. */
export function tend(g: Sim, v: VillagerState, st: StructState, dawn: boolean): { made: number; why: string } {
  const f = fieldOf(g, st); let made = 0, why = ''; if (!f || f.worker !== v) return { made, why }; const near = stores(g, st); if (!near.length) return { made, why: 'il lui faut un coffre ou un entrepôt pour les graines et la récolte.' }; const into = depots(g, st);
  const seen = g.state.map === g.state.world, rate = workRate(v) * bellYield(g);
  for (const s of f.plots) { // toute la récolte d'abord : les graines qu'elle rend servent la culture demandée
    const c = s.crop && g.content.crops[s.crop.id];
    if (s.crop && c && s.crop.growth >= 1) {
      const got = c.yields.map(y => { const k = y.qty * (g.content.items[y.id]?.seed ? 1 : rate); return makeStack(g, y.id, Math.floor(k) + (g.rng.chance(k % 1) ? 1 : 0)); }).filter(q => q.qty > 0);
      if (!fits(g, into, got)) { // la récolte attend sur pied plutôt que de se perdre
        why = 'tes coffres sont pleins, la récolte attend.'; continue; }
      for (const q of got) { let left = q.qty; for (const c of into) if (left > 0) left = store(g, c, { ...q, qty: left }); made += q.qty; } s.crop = undefined; if (seen) g.emit({ type: 'fx', kind: 'pick', x: s.x + 1, y: s.y + 1 });
    }
  }
  for (const s of f.plots) {
    if (!s.crop) { const q = toSow(g, f.plots[0].task, near); if (typeof q === 'string') { why ||= q; continue; } for (const c of near) if (takeFrom(c.items!, q.seed, 1)) break; s.crop = { id: q.crop.id, plantedDay: g.dayf(), watered: true, growth: 0 }; }
    else if (!s.crop.watered && s.crop.growth < 1) { s.crop.watered = true; if (seen && !dawn) g.emit({ type: 'fx', kind: 'splash', x: s.x + 1, y: s.y + 1 }); }
  }
  return { made, why };
}

// ---------- Lecture par l'interface ----------
const label = (g: Sim, t: JobTask) => `${t.perDay.map(c => g.content.items[c.id].name).join(' et ')}${t.needs ? ` (${t.needs.map(c => g.content.items[c.id].name.toLowerCase()).join(', ')})` : ''}`;
function info(g: Sim, st: StructState, d: BuildDef, f: Field | null, h: Help | null): PostInfo {
  const w = g.state.world, j = d.job!, chests = stores(g, st), worker = f ? f.worker : w.villagers.find(v => v.job === st.sid) ?? null, t = taskOf(g, st)!, blocks: string[] = [], plus = t.needs ? 1 : bellYield(g); let perDay: Cost[] = t.perDay.map(o => ({ id: o.id, qty: Math.round(o.qty * plus * 10) / 10 })); const crops: PostInfo['crops'] = [];
  if (worker?.unpaid) blocks.push(`Solde impayée : ${worker.name} ne travaille pas. Il faut ${wage(g)} deniers demain matin, dans la caisse de l'autel ou dans une bourse.`);
  if (j.heal) { // rien à ranger : ni coffre ni production
    const rate = worker ? workRate(worker) : 1; if (worker && !meals(g, chests)) blocks.push('Aucune nourriture dans tes coffres : son humeur va baisser.'); if (rate < 1) blocks.push(`Humeur basse : ses soins ne valent que ${Math.round(rate * 100)} % de leur force.`);
    return { sid: st.sid, job: j.name, place: d.name, worker, rate, task: '', tasks: [], perDay: [], needs: [], crops: [], blocks, heal: healOf(g, st) };
  }
  if (j.fuses) { // il ne travaille qu'à la demande du joueur, avec les pièces de l'arsenal
    if (worker && !meals(g, chests)) blocks.push('Aucune nourriture dans tes coffres : son humeur va baisser.');
    return { sid: st.sid, job: j.name, place: d.name, worker, rate: 1, task: '', tasks: [], perDay: [], needs: [], crops: [], blocks, fuses: true };
  }
  if (!chests.length) blocks.push(j.haul ? 'Il faut un coffre où prendre les matériaux.' : 'Il faut un coffre ou un entrepôt pour déposer la production.');
  if (j.haul) return hauler(g, st, d, worker, chests, blocks, h);
  if (f) {
    const q = toSow(g, st.task, chests), asked = st.task ? g.content.crops[st.task] : undefined, other = !!asked && f.plots.some(p => p.crop && p.crop.id !== asked.id), idle = f.plots.some(p => !p.crop);
    const c = typeof q === 'string' ? asked : q.instead && f.plots.some(p => p.crop?.id === asked?.id) ? asked : q.crop;
    perDay = c ? c.yields.filter(y => !g.content.items[y.id]?.seed).map(y => ({ id: y.id, qty: Math.round(y.qty * plus * f.plots.length / c.days * 10) / 10 })) : [];
    const why = typeof q === 'string' ? q : q.instead && `${q.instead} En attendant, il sème ce qu'il peut : ${q.crop.name.toLowerCase()}.`; if (why && chests.length && (idle || other || !worker)) blocks.push(why[0].toUpperCase() + why.slice(1));
    for (const p of f.plots) if (p.crop) { const n = g.content.crops[p.crop.id]?.name; if (!n) continue; const o = crops.find(x => x.name === n); if (o) { o.n++; o.ripe = Math.max(o.ripe, p.crop.growth); } else crops.push({ name: n, n: 1, ripe: p.crop.growth }); }
    const off = f.plots.filter(p => p.crop && p.crop.growth < 1 && !g.content.crops[p.crop.id]?.seasons.includes(g.season())).length; if (off) blocks.push(`${off} parcelle${off > 1 ? 's attendent' : ' attend'} la bonne saison pour pousser.`);
  }
  const needs = (t.needs ?? []).map(n => ({ ...n, have: stock(chests, n.id) })); if (needs.some(n => n.have < n.qty)) blocks.push(`Il manque dans tes coffres : ${needs.filter(n => n.have < n.qty).map(n => `${g.content.items[n.id].name.toLowerCase()} (${n.have}/${n.qty})`).join(', ')}.`);
  const ripe = f?.plots.find(p => p.crop && p.crop.growth >= 1), out = ripe ? g.content.crops[ripe.crop!.id]?.yields ?? [] : perDay;
  if (chests.length && !fits(g, chests, out.map(o => makeStack(g, o.id, Math.ceil(o.qty))))) blocks.push('Tes coffres sont pleins.');
  const ask = h?.gathers.find(q => q.st === st && !q.wait), rate = worker ? workRate(worker) : 1; if (worker && !meals(g, chests)) blocks.push('Aucune nourriture dans tes coffres : son humeur va baisser.'); if (rate < 1) blocks.push(`Humeur basse : ${Math.round(rate * 100)} % de la production seulement.`);
  return { sid: st.sid, job: j.name, place: f ? `${f.plots.length} parcelle${f.plots.length > 1 ? 's' : ''}` : d.name, worker, rate, task: st.task ?? (f ? '' : t.id), tasks: f ? [{ id: '', name: 'Légumes de saison' }, ...Object.values(g.content.crops).map(c => ({ id: c.id, name: c.name }))] : (j.tasks ?? []).map(t => ({ id: t.id, name: label(g, t) })), perDay, needs, crops, blocks, ...(f ? { plots: f.plots.map(p => p.sid) } : {}), ...(ask ? { asked: { item: ask.id, qty: ask.qty, by: h!.mason.name } } : {}) };
}
/** Fiche du maçon : ses chantiers, ce qui leur manque encore et ce que les coffres en ont. */
function hauler(g: Sim, st: StructState, d: BuildDef, worker: VillagerState | null, chests: StructState[], blocks: string[], h: Help | null): PostInfo {
  const j = d.job!, l = sites(g), sum = new Map<string, number>(), all = (c: Cost[]) => c.reduce((n, x) => n + x.qty, 0), rate = worker ? workRate(worker) : 1; for (const s of l) for (const c of s.left) sum.set(c.id, (sum.get(c.id) ?? 0) + c.qty);
  const needs = [...sum].map(([id, qty]) => ({ id, qty, have: stock(chests, id) })); const what = (v: VillagerState, q: StructState) => ({ who: v.name, job: g.content.builds[q.def].job!.name }), asks: PostInfo['asks'] = [
    ...orders(g).filter(o => o.by).map(o => { const r = g.recipe(o.recipe)!; return { item: r.out.id, qty: o.qty * r.out.qty, who: o.worker || 'Personne', job: o.job, state: o.wait || o.doing }; }),
    ...(h?.crafts ?? []).map(q => ({ item: q.r.out.id, qty: q.qty * q.r.out.qty, ...what(q.v, q.st), state: 'demande à venir' })),
    ...(h?.gathers ?? []).map(q => ({ item: q.id, qty: q.qty, ...what(q.v, q.st), state: q.wait ? 'ensuite' : g.hour() < 6 || g.hour() >= 18 ? 'reprend au matin' : 'au travail' }))];
  if (chests.length && needs.length && !asks.length && needs.every(n => !n.have)) blocks.push('Tes coffres n\'ont rien de ce que tes chantiers attendent.'); if (h) blocks.push(...h.stuck);
  if (worker && !meals(g, chests)) blocks.push('Aucune nourriture dans tes coffres : son humeur va baisser.'); if (rate < 1) blocks.push(`Humeur basse : il porte ${Math.round(rate * 100)} % de sa charge seulement.`);
  return { sid: st.sid, job: j.name, place: d.name, worker, rate, task: taskOf(g, st)!.id, tasks: [{ id: 'entraide', name: 'Demander aux villageois' }, { id: ALONE, name: 'Se contenter des coffres' }], perDay: [], needs, crops: [], blocks, haul: j.haul, asks, sites: l.map(s => { const need = all(g.content.builds[s.q.def].cost); return { name: g.content.builds[s.q.def].name, have: need - all(s.left), need }; }) };
}
export function postInfo(g: Sim, sid: number): PostInfo | null { const st = g.wix.byId.get(postSid(g, sid)), d = st && g.content.builds[st.def]; return st && d?.job ? info(g, st, d, d.farm ? fieldOf(g, st)! : null, help(g)) : null; }
export function posts(g: Sim): PostInfo[] { const F = fields(g), B = g.content.builds, h = help(g); return g.state.world.structs.flatMap(s => { const d = B[s.def], f = d?.farm ? F.find(f => f.plots[0] === s) : null; return !d?.job || d.farm && !f ? [] : [info(g, s, d, f ?? null, h)]; }); }
/** Poste le plus proche du joueur, à portée de main. */
export function postNear(g: Sim): number | null { if (g.state.map !== g.state.world) return null; let b: number | null = null, bd = 1.8; for (const s of g.state.world.structs) if (jobOf(g, s) || g.content.builds[s.def]?.guards) { const d = g.distStruct(s); if (d < bd) { bd = d; b = s.sid; } } return b; }
