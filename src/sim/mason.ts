/** Maçon : il porte les matériaux des coffres aux chantiers du monde, puis achève ce qui a tout reçu. */
import type { Cost, PlanState, StructState, VillagerState } from '../core/types';
import type { Sim } from './game';
import { finish, missingFor } from './build';
import { takeFrom } from './inventory';
import { stock, stores } from './posts';
import { workRate } from './villagers';

/** Chantiers du dehors, ceux que les coffres peuvent achever d'abord, puis du plus ancien au plus récent. L'intérieur du Logis reste au joueur. */
export function sites(g: Sim): { q: PlanState; left: Cost[] }[] {
  const chests = stores(g), mine = g.myLogis() /* un seul par personnage : un autre a pu poser ce plan */, l = (g.state.world.plans ?? []).filter(q => !g.content.builds[q.def].home || !mine).map(q => { const left = missingFor(g.content.builds[q.def], q.given); return { q, left, ready: left.every(c => stock(chests, c.id) >= c.qty) }; });
  return l.sort((a, b) => Number(b.ready) - Number(a.ready));
}
/** Chantier où chaque maçon se tient. Hors de la sauvegarde : il se choisit à nouveau à l'heure suivante. */
const at = new WeakMap<VillagerState, number>();
export const siteOf = (g: Sim, v: VillagerState): PlanState | undefined => { const pid = at.get(v); return pid === undefined ? undefined : g.state.world.plans?.find(q => q.pid === pid); };
/** Porte jusqu'à `max` matériaux des coffres aux chantiers et achève ceux qui ont tout reçu. `who` : le maçon ; absent, c'est le joueur. Rend le nombre porté. */
export function carry(g: Sim, max: number, who?: string): number {
  const seen = g.state.map === g.state.world; let hands = max;
  for (const { q, left } of sites(g)) {
    const d = g.content.builds[q.def], chests = stores(g, { x: q.x, y: q.y }), before = hands;
    for (const c of left) for (const s of chests) { const n = takeFrom(s.items!, c.id, Math.min(c.qty, hands)); if (n) { q.given[c.id] = (q.given[c.id] ?? 0) + n; c.qty -= n; hands -= n; } }
    if (left.every(c => c.qty <= 0)) { const r = finish(g, q, g.state.world, g.wix); g.toast(r.ok ? who ? `${who} (Maçon) a achevé : ${d.name}.` : `Chantier achevé : ${d.name}.` : `${d.name} : tout est là, mais la place est occupée.${who ? ` ${who} attend.` : ''}`, r.ok ? 'bon' : 'mauvais'); }
    else if (hands < before && seen) g.emit({ type: 'fx', kind: 'build', x: q.x + d.w / 2, y: q.y + d.h / 2, r: 0.6 });
    if (hands <= 0) break;
  }
  if (hands < max) g.invChanged(); return max - hands;
}
/** Une heure de travail. Rend le nombre de matériaux portés. */
export function haul(g: Sim, v: VillagerState, st: StructState): number {
  const n = carry(g, Math.round((g.content.builds[st.def]?.job?.haul ?? 0) * workRate(v)), v.name);
  const chests = stores(g), next = sites(g).find(s => s.left.some(c => stock(chests, c.id) > 0)); if (next) at.set(v, next.q.pid); else at.delete(v); return n;
}
