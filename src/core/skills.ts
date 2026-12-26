/** Calcul partagé par la simulation et l'interface : une compétence active et ses améliorations apprises. */
import type { ActiveEffect, Content, IconSpec, ModKey, SkillDef, SkillMod, StatMods, Statuses, StatusApply, TreeId, WeaponFam } from './types';

/** Arbre commun : ouvert dès la première arme, il agit avec n'importe quelle arme. */
export const COMMON: { id: 'mains'; name: string; color: string; icon: IconSpec; desc: string } = { id: 'mains', name: 'Deux mains', color: '#8a7a5a', icon: { shape: 'crossblades', color: '#e6d9c2', color2: '#b9964a' }, desc: "Ce que tout le monde peut apprendre, quelle que soit son arme." };
export const isWeaponTree = (c: Content, t: TreeId): t is WeaponFam => t in c.weapons;
export const plus = (a: StatMods, b: StatMods | undefined, k: number): StatMods => { const o = { ...a }; if (b) for (const m in b) o[m as ModKey] = Math.round(((o[m as ModKey] ?? 0) + (b[m as ModKey] ?? 0) * k) * 100) / 100; return o; };
export const times = (m: StatMods | undefined, k: number): StatMods => plus({}, m, k);
export const statusList = (s: Statuses | undefined): StatusApply[] => (!s ? [] : Array.isArray(s) ? s : [s]);
const scaled = (s: StatusApply, r: number): StatusApply => ({ ...s, ...(s.dps ? { dps: Math.round(s.dps * r * 10) / 10 } : {}) });
/** Ajoute un statut : même nature = on garde le meilleur, dégâts cumulés. */
function join(l: StatusApply[], s: StatusApply): StatusApply[] { const o = l.find(x => x.id === s.id); if (!o) return [...l, s]; return l.map(x => (x === o ? { id: x.id, chance: Math.max(x.chance, s.chance), duration: Math.max(x.duration, s.duration), ...(x.dps || s.dps ? { dps: (x.dps ?? 0) + (s.dps ?? 0) } : {}) } : x)); }

function apply(e: ActiveEffect, m: SkillMod, r: number): ActiveEffect {
  const o = { ...e } as ActiveEffect & Record<string, unknown>;
  if ('mult' in o && m.mult) (o as { mult: number }).mult += m.mult * r;
  if (m.status && 'dmgType' in o) o.status = join(statusList(o.status as Statuses | undefined), scaled(m.status, r));
  switch (o.type) {
    case 'melee': if (m.arc) o.arc = Math.min(360, o.arc + m.arc * r); if (m.range) o.range += m.range * r; break;
    case 'projectile': if (m.count) o.count += Math.floor(m.count * r + 1e-6); if (m.spread) o.spread += m.spread * r; if (m.range) o.range += m.range * r; if (m.aoe) o.aoe = (o.aoe ?? 0.9) + m.aoe * r; if (m.pierce) o.pierce = true; break;
    case 'aoe': if (m.radius) o.radius += m.radius * r; if (m.ticks) o.ticks = (o.ticks ?? 1) + Math.floor(m.ticks * r + 1e-6); break;
    case 'heal': if (m.pct) o.pct += m.pct * r; break;
    case 'buff': if (m.duration) o.duration += m.duration * r; o.mods = plus(o.mods, m.mods, r); break;
    case 'dash': if (m.range) o.distance += m.range * r; break;
    case 'summon': if (m.count) o.count += Math.floor(m.count * r + 1e-6); if (m.duration) o.duration += m.duration * r; if (m.power) o.power = (o.power ?? 0) + m.power * r; break;
  }
  return o;
}
export interface Resolved { effect: ActiveEffect | undefined; mana: number; stamina: number; cooldown: number; reserve: number }
/** Effet, coûts et recharge une fois les améliorations prises en compte. Aura : la réserve de mana. */
export function resolveSkill(c: Content, ranks: Record<string, number>, s: SkillDef): Resolved {
  let effect = s.effect, cd = 0, cost = 0;
  for (const id in ranks) { const k = c.skills[id]; if (k?.kind !== 'modif' || k.of !== s.id || !k.mod || !(ranks[id] > 0)) continue; if (effect) effect = apply(effect, k.mod, ranks[id]); cd += (k.mod.cdPct ?? 0) * ranks[id]; cost += (k.mod.costPct ?? 0) * ranks[id]; }
  const ck = Math.max(0.3, 1 + cost / 100);
  return { effect, mana: Math.round((s.mana ?? 0) * ck), stamina: Math.round((s.stamina ?? 0) * ck), cooldown: Math.round((s.cooldown ?? 0) * Math.max(0.3, 1 - cd / 100) * 10) / 10, reserve: s.reserve ?? 0 };
}
/** Famille de prédilection d'une arme d'après son icône ; null pour les outils et les mains nues. */
export function familyOf(c: Content, itemId: string | undefined): WeaponFam | null { const d = itemId ? c.items[itemId] : undefined; if (!d?.weapon) return null; for (const f of Object.values(c.weapons)) if (f.shapes.includes(d.icon.shape)) return f.id; return null; }
