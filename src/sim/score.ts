/**
 * Score de puissance d'une pièce d'équipement : une somme pondérée de ce qu'elle donne.
 * Un point vaut environ 1 % de dégâts, ou 1 % de résistance, pour un personnage de milieu de partie (500 points de vie, 80 dégâts par seconde).
 * Le score ne dépend que de l'objet : il est le même pour tous les personnages, quelle que soit leur arme.
 */
import { HAND2, type EquipSlot, type ItemDef, type ItemStack, type ModKey, type PowerDef, type StatMods, type ToolKind, type Upgrade } from '../core/types';
import { plus, powerRank, statusList } from '../core/skills';
import type { Sim } from './game';
import { itemMods, weaponDamage } from './stats';
import { toolLock } from './combat';
import { reqLevel } from './itemlevel';

const BASE: Omit<Record<ModKey, number>, 'str' | 'dex' | 'int' | 'vit' | 'spi'> = {
  // attaque
  dmgPct: 1, meleePct: 1, rangedPct: 1, spellPct: 1, atkSpeedPct: 1, dmgFlat: 1.5, critPct: 0.6, critDmgPct: 0.15, cdrPct: 0.8, lifestealPct: 2, letalite: 0.4, penPct: 0.4, penMagPct: 0.4,
  feuPct: 0.4, givrePct: 0.4, poisonPct: 0.4, sacrePct: 0.4, epines: 0.5, invocPct: 0.3, main2Pct: 0.5,
  // défense
  hpMax: 0.2, armor: 0.4, resFeu: 0.15, resGivre: 0.15, resPoison: 0.15, dodgePct: 1, blockPct: 0.5, hpRegen: 3, soinPct: 0.4,
  // ressources et déplacement
  staMax: 0.08, manaMax: 0.08, staRegen: 0.5, manaRegen: 3, moveSpeedPct: 0.8, carry: 0.1, sac: 2, allegePct: 0.5,
  // confort
  harvestPct: 0.3, craftQualityPct: 0.3, xpPct: 0.5, goldPct: 0.2, pricePct: 0.3, warmth: 0.1, hungerPct: -0.1, thirstPct: -0.1,
};
/** Les attributs valent ce qu'ils donnent dans computeDerived. */
export const WEIGHT: Record<ModKey, number> = {
  ...BASE, str: 1.3 * BASE.meleePct + 3 * BASE.carry, dex: 1.3 * BASE.rangedPct + 0.2 * BASE.critPct + 0.3 * BASE.atkSpeedPct + 0.1 * BASE.moveSpeedPct, int: 1.5 * BASE.spellPct + 4 * BASE.manaMax,
  vit: 6 * BASE.hpMax + 2 * BASE.staMax, spi: 0.03 * BASE.hpRegen + 0.2 * BASE.staRegen + 0.1 * BASE.manaRegen + 0.6 * (BASE.resFeu + BASE.resGivre + BASE.resPoison),
};
const sum = (m: StatMods) => { let n = 0; for (const k in m) n += (m[k as ModKey] ?? 0) * WEIGHT[k as ModKey]; return n; };
/** Rythme de référence : 1,4 coup porté par seconde, un coup reçu toutes les deux secondes. */
const GIVEN = 1.4, TAKEN = 0.5;
/** Valeur d'une capacité, ramenée à son effet moyen dans la durée d'un combat. */
function powerValue(q: PowerDef, r: number): number {
  if (q.kind === 'passif') return sum(plus(q.mods ?? {}, q.perRank, r - 1)); const e = q.effect; if (!e) return 0;
  const every = q.proc ? (q.cooldown ?? 0) + 1 / ((q.proc.on === 'frappe' ? GIVEN : TAKEN) * q.proc.chance) : (q.cooldown ?? 20) / 0.7; // une active n'est pas lancée dès qu'elle est prête
  if (e.type === 'heal') return (e.pct + e.pctPerRank * (r - 1)) / every * (WEIGHT.hpRegen / WEIGHT.hpMax) / 1.5; if (e.type === 'buff') return sum(plus(e.mods, e.modsPerRank, r - 1)) * Math.min(1, e.duration / every); if (e.type === 'summon') return 40 * e.count * Math.min(1, e.duration / every);
  const hits = (e.mult + e.multPerRank * (r - 1)) * (e.type === 'projectile' ? 1 + (e.count - 1) * 0.4 : e.type === 'aoe' ? e.ticks ?? 1 : 1), dot = statusList(e.status).reduce((n, s) => n + (s.dps ?? 0) * s.duration * s.chance, 0);
  return (100 * hits / GIVEN + dot) / every;
}
/** Score d'un objet en bon état ; 0 pour ce qui ne s'équipe pas. */
export function itemScore(g: Sim, s: ItemStack): number { return Math.round(raw(g, s)); }
function raw(g: Sim, s: ItemStack, part = 1): number {
  const c = g.content, d = c.items[s.id]; if (!d || !d.equip && !d.tool) return 0; const r = powerRank(c, s), m = itemMods(d, s), P /* la compétence de famille n'y est pas : toutes les armes en ont une */ = (s.powers ?? []).map(id => c.powers[id]).filter(q => !!q);
  if (d.tool) return 10 * d.tool.power * (1 + ((m.harvestPct ?? 0) + P.reduce((n, q) => n + (q.tool?.doublePct ? q.tool.doublePct + (q.tool.doublePerRank ?? 0) * (r - 1) : q.tool ? 5 : 0), 0)) / 100);
  const w = weaponDamage(d, s), k = d.weapon; let n = sum(m); for (const q of P) n += powerValue(q, r);
  if (w && k) n += (w[0] + w[1]) / 2 * (k.hits ?? 1) / k.interval * part + (k.shred ?? 0) * 0.4 + statusList(k.status).reduce((v, x) => v + (x.dps ?? 0) * x.chance, 0); // un point par dégât par seconde
  return n;
}

/** Objets portés que celui-ci remplacerait. Une arme à une main peut prendre la place de chacune des deux ; une arme à deux mains retire les deux. */
export function rivals(g: Sim, s: ItemStack): { s: ItemStack; slot: EquipSlot | ToolKind }[] {
  const p = g.state.player, E = p.equip, d = g.content.items[s.id]; if (!d || Object.values(E).includes(s) || Object.values(p.tools).includes(s)) return [];
  if (d.tool) { const e = p.tools[d.tool.kind]; return e ? [{ s: e, slot: d.tool.kind }] : []; } if (!d.equip) return [];
  const l: { s: ItemStack; slot: EquipSlot }[] = [], add = (k: EquipSlot) => { const e = E[k]; if (e) l.push({ s: e, slot: k }); };
  if (!d.weapon) add(d.equip.slot); else { add('arme'); if (E.bouclier && (d.weapon.twoHanded || g.content.items[E.bouclier.id]?.weapon)) add('bouclier'); } return l;
}
/** Écart à partir duquel deux scores diffèrent (5 %), puis diffèrent beaucoup (une fois et demie). */
export const NEAR = 1.05, FAR = 1.5;
/** L'objet ferait-il mieux que ce qui est porté à sa place ? null s'il ne s'équipe pas, s'il est déjà porté ou si la main 2 est prise. */
export function upgrade(g: Sim, s: ItemStack): Upgrade | null {
  const p = g.state.player, c = g.content, d: ItemDef | undefined = c.items[s.id]; if (!d || !d.equip && !d.tool || Object.values(p.equip).includes(s) || Object.values(p.tools).includes(s)) return null;
  if (d.equip?.slot === 'bouclier' && p.equip.arme && c.items[p.equip.arme.id]?.weapon?.twoHanded) return null;
  const vs = rivals(g, s), mine = raw(g, s), off = HAND2 + p.derived.main2Pct / 100, val = (v: typeof vs[number]) => raw(g, v.s, v.slot === 'bouclier' && !(d.weapon && !d.weapon.twoHanded) ? Math.min(1, off) : 1); // en main 2, une arme ne frappe qu'en partie
  const worn = !vs.length ? 0 : d.weapon?.twoHanded ? vs.reduce((n, v) => n + val(v), 0) : Math.min(...vs.map(val)), k = Math.max(1, mine) / Math.max(1, worn); // deux armes en main : c'est la plus faible qu'on remplacerait
  const ready = d.tool ? !toolLock(g, s.id) : p.level >= reqLevel(g, s) && Object.entries(d.equip!.reqAttr ?? {}).every(([a, n]) => p.derived[a as 'str'] >= n!);
  return { mine: Math.round(mine), worn: Math.round(worn), step: k >= FAR ? 2 : k > NEAR ? 1 : k >= 1 / NEAR ? 0 : k > 1 / FAR ? -1 : -2, ready, empty: !vs.length };
}
