/** Bâtiments de production, vus du joueur : l'étal où l'on commerce avec son colporteur, et le coup de main donné ailleurs, une fois par jour. */
import type { BuildDef, Cost, HandWork, Result, StructState, VillagerState } from '../core/types';
import type { Sim } from './game';
import { availCount, give, makeStack, takeAvail } from './inventory';
import { carry, sites } from './mason';
import { stock, stores, taskOf } from './posts';
import { gainActivity, gainProf, profLevel } from './stats';
import { skip, threat } from './survival';

const HOURS = 2, EFFORT = 10 /* énergie */, REACH = 4;
/** On y met la main soi-même. Ailleurs, le bâtiment a déjà son usage : étal, grange, parcelle, doléances. */
export const workable = (d: BuildDef | undefined) => d?.cat === 'production' && !!d.job && !d.farm && !d.storage && !d.stall;

// ---------- Étal ----------
/** Le colporteur qui tient cet étal. Sans solde, il ne vend rien. */
export const stallKeeper = (g: Sim, st: StructState | undefined): VillagerState | null => (st && g.content.builds[st.def]?.stall ? g.state.world.villagers.find(v => v.job === st.sid && !v.unpaid) ?? null : null);
/** Étal que ce villageois tient, si le joueur est devant. */
export function stallOf(g: Sim, id: number): StructState | null { const v = g.state.world.villagers.find(v => v.id === id), st = v && v.job !== null ? g.wix.byId.get(v.job) : undefined; return st && stallKeeper(g, st) === v && g.distStruct(st) <= REACH ? st : null; }
export function stallAt(g: Sim, sid: number): Result {
  const st = g.state.map === g.state.world ? g.wix.byId.get(sid) : undefined; if (!st || !g.content.builds[st.def]?.stall || g.distStruct(st) > REACH) return { ok: false, msg: 'Approche-toi de l\'étal.' };
  return stallKeeper(g, st) ? { ok: true } : { ok: false, msg: 'Personne ne tient cet étal.' };
}

// ---------- Coup de main ----------
export function handWork(g: Sim, sid: number): HandWork | null {
  const st = g.ix.byId.get(sid), d = st && g.content.builds[st.def]; if (!st || !d?.job || !workable(d)) return null; const p = g.state.player, reasons: string[] = [];
  const t = taskOf(g, st)!, haul = d.job.haul ? d.job.haul * HOURS : 0, needs = (t.needs ?? []).map(n => ({ ...n, have: availCount(g, n.id) })); let todo: HandWork['sites'];
  if (haul) { const l = sites(g), chests = stores(g), all = (c: Cost[]) => c.reduce((n, x) => n + x.qty, 0); todo = l.map(s => { const b = g.content.builds[s.q.def], need = all(b.cost); return { name: b.name, have: need - all(s.left), need }; }); if (!l.length) reasons.push('Aucun chantier en attente : pose d\'abord un plan.'); else if (!l.some(s => !s.left.length || s.left.some(c => stock(chests, c.id) > 0))) reasons.push('Tes coffres n\'ont rien de ce que tes chantiers attendent.'); }
  if (g.distStruct(st) > REACH) reasons.push(`Approche-toi : ${d.name}.`); if (st.helped === g.day()) reasons.push('Tu y as déjà travaillé aujourd\'hui. Reviens demain.');
  for (const n of needs) if (n.have < n.qty) reasons.push(`Il manque : ${g.content.items[n.id].name.toLowerCase()} (${n.have}/${n.qty}).`);
  if (p.energy < EFFORT) reasons.push('Tu es trop fatigué pour travailler.'); if (p.hunger <= 1 || p.thirst <= 1) reasons.push('Mange et bois d\'abord.'); if (threat(g)) reasons.push('Ce n\'est pas le moment : le danger rôde.');
  return { sid, hours: HOURS, energy: EFFORT, prof: d.job.prof, gives: t.perDay, needs, reasons, ...(haul ? { haul, sites: todo } : {}) };
}
/** Le joueur fait lui-même une journée de production, en deux heures. Interrompu, il reprend ses matières et peut recommencer. */
export function work(g: Sim, sid: number): Result {
  const w = handWork(g, sid), st = g.ix.byId.get(sid); if (!w || !st) return g.fail('Aucun ouvrage ici.'); if (w.reasons.length) return g.fail(w.reasons[0]); const p = g.state.player, d = g.content.builds[st.def];
  for (const n of w.needs) takeAvail(g, n.id, n.qty); const done = skip(g, HOURS, 'attente'); if (g.state.over) return { ok: true };
  if (done < HOURS - 0.05 || g.ix.byId.get(sid) !== st) { for (const n of w.needs) give(g, makeStack(g, n.id, n.qty), true, true); g.invChanged(); return g.fail('Ouvrage interrompu.'); }
  p.energy = Math.max(0, p.energy - EFFORT); st.helped = g.day(); let msg: string;
  if (w.haul) { const n = carry(g, w.haul); msg = n ? `Tu as porté ${n} matériau${n > 1 ? 'x' : ''} à tes chantiers.` : 'Il ne restait rien à porter.'; }
  else { const bonus = 1 + 0.02 * (profLevel(g, w.prof) - 1), got = w.gives.map(o => { const f = o.qty * bonus; return { id: o.id, qty: Math.floor(f) + (g.rng.chance(f % 1) ? 1 : 0) }; }); for (const o of got) give(g, makeStack(g, o.id, o.qty)); msg = `${d.name} : ${got.map(o => `${g.content.items[o.id].name.toLowerCase()} x${o.qty}`).join(', ')}.`; }
  gainActivity(g, 8); gainProf(g, w.prof, 10); g.sfx(w.haul ? 'build' : 'pick'); g.emit({ type: 'fx', kind: 'build', x: st.x + d.w / 2, y: st.y + d.h / 2, r: 0.6 }); g.invChanged(); return { ok: true, msg };
}
