/** Prêtre : autour de sa chapelle, le joueur, les villageois et les créatures alliées reprennent des forces plus vite, même au combat. */
import type { Actor, HealAura, StructState } from '../core/types';
import type { Sim } from './game';
import { rectGap } from './inventory';
import { healOf } from './bells';
import { workRate } from './villagers';

/** Secondes entre deux lueurs au-dessus d'un blessé. */
const GLOW = 3;
interface Cure { st: StructState; w: number; h: number; heal: HealAura; rate: number }
/** Chapelles dont le prêtre officie : solde versée. Son humeur règle la force de ses soins. */
function cures(g: Sim): Cure[] {
  const out: Cure[] = []; for (const v of g.state.world.villagers) { if (v.job === null || v.unpaid || v.down) continue; const st = g.wix.byId.get(v.job), d = st && g.content.builds[st.def], heal = st && healOf(g, st); if (st && d && heal) out.push({ st, w: d.w, h: d.h, heal, rate: workRate(v) }); } return out;
}
/** Vie rendue par seconde en ce point, en % de la vie maximale. Deux chapelles ne s'ajoutent pas : la meilleure compte. */
const cureAt = (l: Cure[], x: number, y: number) => l.reduce((n, c) => (rectGap(c.st.x, c.st.y, c.w, c.h, x, y, 0, 0) <= c.heal.range ? Math.max(n, c.heal.pct * c.rate) : n), 0);
/** Une image, de jour comme de nuit. Un garde hors de combat attend toujours le matin ; ni la faim ni la soif du joueur ne se soignent. */
export function updatePriests(g: Sim, dt: number) {
  const l = cures(g); if (!l.length) return; const w = g.state.world, glow = Math.floor(g.clock / GLOW) !== Math.floor((g.clock - dt) / GLOW);
  const mend = (a: Actor) => { if (a.hp <= 0 || a.hp >= a.hpMax) return; const pct = cureAt(l, a.x, a.y); if (!pct) return; a.hp = Math.min(a.hpMax, a.hp + a.hpMax * pct / 100 * dt); if (glow) g.emit({ type: 'fx', kind: 'heal', x: a.x, y: a.y }); };
  for (const o of g.peers) { const p = o.state.player; if (o.state.map === w && !o.state.over && p.hunger > 0 && p.thirst > 0) mend(p); } for (const v of w.villagers) if (!v.down) mend(v); for (const c of w.creatures) if (c.ally) mend(c);
}
