/** Cloches : suspendue dans une chapelle (`StructState.bell`), une cloche renforce les soins de son prêtre et profite à tout le village. */
import type { BellDef, ChapelInfo, HealAura, Result, StructState } from '../core/types';
import type { Sim } from './game';
import { give, itemName } from './inventory';

const REACH = 6; // tuiles, comme un coffre ou une garnison
const isChapel = (g: Sim, st: StructState | undefined): st is StructState => !!st && !!g.content.builds[st.def]?.job?.heal;
const bellOf = (g: Sim, st: StructState): BellDef | undefined => (st.bell ? g.content.items[st.bell.id]?.bell : undefined);
/** Soins rendus autour d'une chapelle, cloche comprise ; rien pour un autre bâtiment. */
export function healOf(g: Sim, st: StructState): HealAura | undefined {
  const h = g.content.builds[st.def]?.job?.heal, b = bellOf(g, st); return h && b ? { range: h.range + b.range, pct: h.pct + b.pct } : h;
}
/** Cloche qui profite au village : la meilleure de toutes les chapelles. Deux cloches ne s'ajoutent pas. Elle n'a pas besoin de prêtre. */
export const villageBell = (g: Sim): BellDef | null => g.state.world.structs.reduce<BellDef | null>((a, s) => { const b = bellOf(g, s); return b && (!a || b.prod > a.prod) ? b : a; }, null);
/** Multiplicateur des récoltes et des productions qui ne consomment rien. */
export const bellYield = (g: Sim) => 1 + (villageBell(g)?.prod ?? 0) / 100;
/** Sert aussi au chargement : ce qui n'est pas une cloche dans une chapelle est retiré. */
export function cleanBell(g: Sim, st: StructState) { if (st.bell && !(isChapel(g, st) && bellOf(g, st))) delete st.bell; }

export function chapelInfo(g: Sim, sid: number): ChapelInfo | null {
  const st = g.wix.byId.get(sid); if (!isChapel(g, st)) return null; const now = bellOf(g, st) ?? null, best = villageBell(g);
  return { bell: st.bell ?? null, near: near(g, st), base: g.content.builds[st.def].job!.heal!, heal: healOf(g, st)!, eclipsed: !!now && !!best && best.prod > now.prod };
}
const near = (g: Sim, st: StructState) => g.state.map === g.state.world && g.distStruct(st) <= REACH;
function reach(g: Sim, sid: number): StructState | string { const st = g.wix.byId.get(sid); return !isChapel(g, st) ? "Ce n'est pas une chapelle." : near(g, st) ? st : 'La chapelle est trop loin.'; }
/** Suspend une cloche du sac ; celle qu'elle remplace prend sa case. */
export function hangBell(g: Sim, sid: number, i: number): Result {
  const st = reach(g, sid), inv = g.state.player.inv, s = inv[i]; if (typeof st === 'string') return g.fail(st); if (!s || !g.content.items[s.id]?.bell) return g.fail("Ce n'est pas une cloche.");
  inv[i] = st.bell ?? null; st.bell = s; g.sfx('holy'); g.invChanged(); return { ok: true, msg: `${itemName(g, s)} : suspendue. Tout le village l'entend.` };
}
export function takeBell(g: Sim, sid: number): Result {
  const st = reach(g, sid); if (typeof st === 'string') return g.fail(st); const s = st.bell; if (!s) return g.fail('Aucune cloche à décrocher.');
  if (!g.state.player.inv.includes(null)) return g.fail('Ton sac est plein.'); delete st.bell; give(g, s, true); g.sfx('open'); g.invChanged(); return { ok: true };
}
