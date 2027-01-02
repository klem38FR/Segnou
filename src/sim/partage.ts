/** Bonus partagés : cris et auras qui valent aussi pour les compagnons invoqués, dans un rayon donné. */
import { actifs, poser } from '../core/bonus';
import { times } from '../core/skills';
import type { Buff, CreatureState, DamageType, ModKey } from '../core/types';
import type { Sim } from './game';
import type { Cr } from './grid';
import { treeActive } from './progress';

/** Une aura se renouvelle deux fois par seconde ; elle quitte donc vite qui s'éloigne. */
const RESTE = 1.2;
const pres = (g: Sim, o: { x: number; y: number }, r: number) => Math.hypot(o.x - g.state.player.x, o.y - g.state.player.y) <= r;
/** Compagnons invoqués à portée. */
const compagnons = (g: Sim, r: number): Cr[] => (g.state.map.creatures as Cr[]).filter(c => c.ally && c.hp > 0 && pres(g, c, r));

/** Donne aux compagnons proches le bonus que le lanceur vient de prendre. */
export function partager(g: Sim, b: Buff, r: number) {
  for (const c of compagnons(g, r)) { c.buffs = poser(c.buffs ?? [], b); g.emit({ type: 'fx', kind: 'buff', x: c.x, y: c.y, r: 1.6 }); }
}
/** Deux fois par seconde : les auras allumées gagnent les compagnons proches. */
export function rayonner(g: Sim) {
  const p = g.state.player; for (const id of p.auras) {
    const s = g.content.skills[id], r = p.skills[id] ?? 0; if (!s?.allies || !s.mods || r <= 0 || !treeActive(g, s)) continue; const l = compagnons(g, s.allies);
    for (const c of l) c.buffs = poser(c.buffs ?? [], { name: s.name, t: RESTE, duration: RESTE, mods: times(s.mods, r), or: true, aura: true }); if (l.length) g.rayonne = g.clock + RESTE;
  }
}
/** Force des particules dorées au sol : 2 pour un cri, 1 pour une aura, 0 sans bonus partagé. */
export const eclatDe = (l: readonly Buff[]): number => (l.some(b => b.or && !b.aura) ? 2 : l.some(b => b.or) ? 1 : 0);
/** Ce qu'un bonus reçu ajoute à un compagnon. */
export const bonusDe = (c: CreatureState, k: ModKey): number => (c.buffs?.length ? actifs(c.buffs).reduce((n, b) => n + (b.mods[k] ?? 0), 0) : 0);
const ELEM: Partial<Record<DamageType, [ModKey, ModKey?]>> = { feu: ['feuPct', 'resFeu'], givre: ['givrePct', 'resGivre'], poison: ['poisonPct', 'resPoison'], sacre: ['sacrePct'] };
/** Dégâts d'un compagnon, bonus reçus compris. */
export const coupDe = (c: CreatureState, t: DamageType): number => (c.buffs?.length ? 1 + (bonusDe(c, 'dmgPct') + (ELEM[t] ? bonusDe(c, ELEM[t][0]) : 0)) / 100 : 1);
/** Résistance à un élément reçue par un compagnon. */
export const resisteDe = (c: CreatureState, t: DamageType): number => { const k = ELEM[t]?.[1]; return k ? bonusDe(c, k) : 0; };
/** Le temps passe sur les bonus d'un compagnon. */
export function tickBonus(c: CreatureState, dt: number) {
  if (!c.buffs?.length) return; c.hp = Math.min(c.hpMax, c.hp + bonusDe(c, 'hpRegen') * dt); for (const b of c.buffs) b.t -= dt; c.buffs = c.buffs.filter(b => b.t > 0); c.dore = eclatDe(c.buffs);
}
