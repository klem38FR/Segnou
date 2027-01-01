/** Bâtiments de production, vus du joueur : l'étal où l'on commerce avec son colporteur, et le coup de main donné ailleurs, en deux séances par jour. */
import type { BuildDef, Cost, HandWork, Result, StructState, VillagerState, WorkInfo } from '../core/types';
import type { Sim } from './game';
import { availCount, give, makeStack, takeAvail } from './inventory';
import { carry, sites } from './mason';
import { stock, stores, taskOf } from './posts';
import { gainActivity, gainProf, profLevel } from './stats';
import { SEC_PER_HOUR, skip, threat } from './survival';

/** Une séance dure HOURS. Chaque bâtiment en offre SEANCES par jour, qui se partagent une journée de production ; à la loge du maçon, chacune vaut HOURS de portage. */
const HOURS = 1, SEANCES = 2, REACH = 4;
/** Part d'une séance : l'impair va à la première, les deux ensemble redonnent toujours le compte. */
const moitie = (l: readonly Cost[], part: number): Cost[] => l.map(c => ({ ...c, qty: part ? Math.floor(c.qty / 2) : Math.ceil(c.qty / 2) })).filter(c => c.qty > 0);
/** Séances faites aujourd'hui, un bit chacune. Une sauvegarde d'avant les séances n'a que le jour : tout y était fait d'un coup. */
const faites = (g: Sim, st: StructState) => (st.helped === g.day() ? st.seances ?? 3 : 0);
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
  const t = taskOf(g, st)!, haul = d.job.haul ? d.job.haul * HOURS : 0, fait = faites(g, st), prises = g.peers.reduce((m, o) => (o.tache?.sid === sid ? m | 1 << o.tache.w.part : m), fait), part = prises & 1 ? 1 : 0, reste = SEANCES - (fait & 1) - (fait >> 1), needs = moitie(t.needs ?? [], part).map(n => ({ ...n, have: availCount(g, n.id) })); let todo: HandWork['sites'];
  if (haul) { const l = sites(g), chests = stores(g), all = (c: Cost[]) => c.reduce((n, x) => n + x.qty, 0); todo = l.map(s => { const b = g.content.builds[s.q.def], need = all(b.cost); return { name: b.name, have: need - all(s.left), need }; }); if (!l.length) reasons.push('Aucun chantier en attente : pose d\'abord un plan.'); else if (!l.some(s => !s.left.length || s.left.some(c => stock(chests, c.id) > 0))) reasons.push('Tes coffres n\'ont rien de ce que tes chantiers attendent.'); }
  if (g.distStruct(st) > REACH) reasons.push(`Approche-toi : ${d.name}.`); if (!reste) reasons.push('Les deux séances du jour sont faites. Reviens demain.'); else if (prises === 3) reasons.push('Les séances qui restent sont déjà prises : on y travaille.');
  for (const n of needs) if (n.have < n.qty) reasons.push(`Il manque : ${g.content.items[n.id].name.toLowerCase()} (${n.have}/${n.qty}).`);
  if (p.hunger <= 1 || p.thirst <= 1) reasons.push('Mange et bois d\'abord.'); if (threat(g)) reasons.push('Ce n\'est pas le moment : le danger rôde.');
  return { sid, hours: HOURS, part, reste, prof: d.job.prof, gives: moitie(t.perDay, part), needs, reasons, ...(haul ? { haul, sites: todo } : {}) };
}
/** Le joueur fait lui-même une demi-journée de production, en une heure. Interrompu, il reprend ses matières et peut recommencer. */
export interface Tache { t: number; x: number; y: number; debut: number; sid: number; w: HandWork }
export function work(g: Sim, sid: number): Result {
  const w = handWork(g, sid), st = g.ix.byId.get(sid); if (!w || !st) return g.fail('Aucun ouvrage ici.'); if (w.reasons.length) return g.fail(w.reasons[0]); const p = g.state.player;
  if (g.tache) return g.fail('Tu es déjà à l\'ouvrage.'); for (const n of w.needs) takeAvail(g, n.id, n.qty);
  if (g.peers.length > 1) { const t = HOURS * SEC_PER_HOUR; g.tache = { t, x: p.x, y: p.y, debut: g.clock, sid, w }; g.emit({ type: 'ferme' }); g.invChanged(); return { ok: true, msg: `Te voilà à l'ouvrage pour ${Math.round(t)} secondes. Bouge pour arrêter.` }; } // à plusieurs, l'heure est à tout le monde : le travail prend son temps réel
  const done = skip(g, HOURS, 'attente'); if (g.state.over) return { ok: true };
  if (done < HOURS - 0.05 || g.ix.byId.get(sid) !== st) { rends(g, w); return g.fail('Ouvrage interrompu.'); }
  return acheve(g, st, w);
}
function rends(g: Sim, w: HandWork) { for (const n of w.needs) give(g, makeStack(g, n.id, n.qty), true, true); g.invChanged(); }
/** Compteur du travail en cours : secondes restantes et part faite (0..1). Seul, l'heure passe d'un coup et il n'y a rien à compter. */
export function workInfo(g: Sim): WorkInfo | null { const q = g.tache; if (!q) return null; const reste = Math.ceil(q.t); return { lieu: g.content.builds[g.ix.byId.get(q.sid)?.def ?? '']?.name ?? '', reste, part: 1 - reste / (q.w.hours * SEC_PER_HOUR) }; }
/** À plusieurs : le travail avance avec l'horloge ; un pas ou un coup l'interrompt, matières rendues. */
export function tickWork(g: Sim, dt: number) {
  const q = g.tache, p = g.state.player; if (!q) return; const st = g.ix.byId.get(q.sid); if (!st || g.touche > q.debut || Math.hypot(p.x - q.x, p.y - q.y) > 0.5) { g.tache = null; rends(g, q.w); g.toast('Ouvrage interrompu.', 'mauvais'); return; }
  q.t -= dt; if (q.t > 0) return; g.tache = null; const r = acheve(g, st, q.w); if (r.msg) g.toast(r.msg, 'bon');
}
function acheve(g: Sim, st: StructState, w: HandWork): Result {
  const d = g.content.builds[st.def];
  st.seances = faites(g, st) | 1 << w.part; st.helped = g.day(); let msg: string;
  if (w.haul) { const n = carry(g, w.haul); msg = n ? `Tu as porté ${n} matériau${n > 1 ? 'x' : ''} à tes chantiers.` : 'Il ne restait rien à porter.'; }
  else { const bonus = 1 + 0.02 * (profLevel(g, w.prof) - 1), got = w.gives.map(o => { const f = o.qty * bonus; return { id: o.id, qty: Math.floor(f) + (g.rng.chance(f % 1) ? 1 : 0) }; }); for (const o of got) give(g, makeStack(g, o.id, o.qty)); msg = `${d.name} : ${got.map(o => `${g.content.items[o.id].name.toLowerCase()} x${o.qty}`).join(', ')}.`; }
  gainActivity(g, 4); gainProf(g, w.prof, 5); g.sfx(w.haul ? 'build' : 'pick'); g.emit({ type: 'fx', kind: 'build', x: st.x + d.w / 2, y: st.y + d.h / 2, r: 0.6 }); g.invChanged(); return { ok: true, msg };
}
