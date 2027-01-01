/** Trajets des créatures : contourner un mur par les portes, renoncer à ce qu'on ne peut pas atteindre. Rien n'est sauvegardé, tout se recalcule. */
import type { Sim } from './game';
import type { Cr, Who } from './grid';

type Pt = { x: number; y: number };
/** `pts` nul : aucun chemin. `at` : pas de nouveau calcul avant. */
interface Trajet { gx: number; gy: number; pts: Pt[] | null; len: number; at: number }
/** Demi-côté de la zone fouillée, en tuiles. */
export const FOUILLE = 44;
/** Recherches permises par image, toutes créatures et toutes cartes comprises : les autres attendent l'image suivante. */
const PAR_IMAGE = 3, SUIVI = 0.5, ECHEC = 3, OUBLI = 4;
const trajets = new WeakMap<Cr, Trajet>(), budgets = new WeakMap<Sim, { t: number; n: number }>(), refus = new WeakMap<Cr, Map<number, number>>();

/** Cette cible vient d'être jugée hors d'atteinte : on s'occupe d'autre chose un moment. */
export const refuse = (g: Sim, c: Cr, eid: number) => (refus.get(c)?.get(eid) ?? 0) > g.clock;
export function renonce(g: Sim, c: Cr, eid: number) { let m = refus.get(c); if (!m) refus.set(c, m = new Map()); for (const [k, t] of m) if (t <= g.clock) m.delete(k); m.set(eid, g.clock + OUBLI); trajets.delete(c); }
/** La créature suit-elle un détour en ce moment ? */
export const enRoute = (c: Cr) => !!trajets.get(c)?.pts?.length;
export const oublie = (c: Cr) => { trajets.delete(c); };

function permis(g: Sim) { const r = g.root; let b = budgets.get(r); if (!b) budgets.set(r, b = { t: -1, n: 0 }); if (b.t !== r.clock) { b.t = r.clock; b.n = 0; } return b.n++ < PAR_IMAGE; }
/** Prochain point où marcher pour gagner (tx, ty). Nul : aucun chemin d'au plus `max` tuiles. « attente » : réponse à l'image suivante. */
export function etape(g: Sim, c: Cr, tx: number, ty: number, r: number, who: Who, pas: number, max = Infinity): Pt | null | 'attente' {
  const ix = g.ix, gx = Math.floor(tx), gy = Math.floor(ty); let t = trajets.get(c);
  if (!t || (g.clock >= t.at && (t.gx !== gx || t.gy !== gy || !t.pts?.length || (c.stuck ?? 0) > 0.25))) {
    if (permis(g)) {
      const f = ix.blocked(gx, gy, who) ? ix.nearestFree(tx, ty, who, 2) : { x: tx, y: ty }, pts = ix.route(c.x, c.y, f.x, f.y, r, who, FOUILLE); let len = 0, a: Pt = c; for (const q of pts ?? []) { len += Math.hypot(q.x - a.x, q.y - a.y); a = q; }
      trajets.set(c, t = { gx, gy, pts, len, at: g.clock + (pts ? SUIVI : ECHEC) });
    } else if (!t) return 'attente';
  }
  const l = t.pts; if (!l || t.len > max) return null;
  while (l.length) { const e = Math.hypot(l[0].x - c.x, l[0].y - c.y); if (e < Math.max(0.2, pas) || (l.length > 1 && e < 1.2 && ix.wide(c.x, c.y, l[1].x, l[1].y, r, who))) l.shift(); else break; }
  return l[0] ?? 'attente';
}
