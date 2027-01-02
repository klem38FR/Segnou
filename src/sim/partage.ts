/**
 * Bonus partagés : cris et auras qui valent aussi pour les alliés proches, joueurs et compagnons invoqués, dans un rayon donné.
 * En duel, seulement pour le camp du lanceur. Un même bonus reçu de plusieurs joueurs ne se cumule pas (core/bonus.ts).
 */
import { actifs, poser } from '../core/bonus';
import { times } from '../core/skills';
import type { Buff, CreatureState, DamageType, ModKey } from '../core/types';
import { allie } from './duel';
import type { Sim } from './game';
import type { Cr } from './grid';
import { here } from './multi';
import { treeActive } from './progress';

/** Une aura se renouvelle deux fois par seconde ; elle quitte donc vite qui s'éloigne. */
const RESTE = 1.2;
const pres = (g: Sim, o: { x: number; y: number }, r: number) => Math.hypot(o.x - g.state.player.x, o.y - g.state.player.y) <= r;
/** Joueurs alliés debout à portée, lanceur exclu. */
const joueurs = (g: Sim, r: number): Sim[] => here(g).filter(o => o !== g && allie(g, o) && pres(g, o.state.player, r));
/** Compagnons invoqués à portée, les siens et ceux de ses alliés. */
const compagnons = (g: Sim, r: number): Cr[] => (g.state.map.creatures as Cr[]).filter(c => { if (!c.ally || c.hp <= 0 || !pres(g, c, r)) return false; const o = g.peers.find(p => p.slot === (c.own ?? 0)); return !o || allie(g, o); });

/** Donne aux alliés proches le bonus que le lanceur vient de prendre. */
export function partager(g: Sim, b: Buff, r: number) {
  const q: Buff = { ...b, de: g.slot }, eclat = (x: number, y: number) => g.emit({ type: 'fx', kind: 'buff', x, y, r: 1.6 });
  for (const o of joueurs(g, r)) { o.addBuff(q); o.sfx('horn'); eclat(o.state.player.x, o.state.player.y); }
  for (const c of compagnons(g, r)) { c.buffs = poser(c.buffs ?? [], q); eclat(c.x, c.y); }
}
/** Deux fois par seconde : les auras allumées gagnent les alliés proches. */
export function rayonner(g: Sim) {
  const p = g.state.player; for (const id of p.auras) {
    const s = g.content.skills[id], r = p.skills[id] ?? 0; if (!s?.allies || !s.mods || r <= 0 || !treeActive(g, s)) continue;
    const don = (rang: number): Buff => ({ name: s.name, t: RESTE, duration: RESTE, mods: times(s.mods, rang), de: g.slot, or: true, aura: true }); let n = 0;
    for (const o of joueurs(g, s.allies)) {
      const q = o.state.player, sien = q.auras.includes(id) && treeActive(o, s) ? q.skills[id] ?? 0 : 0; if (r <= sien) continue; n++; // il porte la même : il n'en reçoit que les rangs qui lui manquent
      const b = don(r - sien), old = q.buffs.find(x => x.name === b.name && x.de === b.de); q.buffs = poser(q.buffs, b); if (!old || JSON.stringify(old.mods) !== JSON.stringify(b.mods)) { o.dirtyStats = true; o.changed(); }
    }
    for (const c of compagnons(g, s.allies)) { c.buffs = poser(c.buffs ?? [], don(r)); n++; } if (n) g.rayonne = g.clock + RESTE;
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
