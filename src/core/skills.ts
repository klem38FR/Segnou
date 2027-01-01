/** Calcul partagé par la simulation et l'interface : une compétence active et ses améliorations apprises. */
import type { ActiveEffect, Content, IconSpec, ModKey, SkillDef, SkillMod, StatMods, Statuses, StatusApply, TreeId, WeaponFam, WeaponType, ItemDef, ItemStack } from './types';
import { rank } from './rarity';

/** Page Armes : ouverte dès la première arme. Une amélioration par type, une par nature d'arme, et la double arme. */
export const ARMES: { id: 'armes'; name: string; color: string; icon: IconSpec; desc: string } = { id: 'armes', name: 'Armes', color: '#8a7a5a', icon: { shape: 'crossblades', color: '#e6d9c2', color2: '#b9964a' }, desc: "Un type renforce toutes ses armes. Une nature renforce une seule arme à chaque rang, puis ouvre ses deux compétences." };
export const typeOf = (w: NonNullable<ItemDef['weapon']>): WeaponType => (w.style === 'tir' ? 'distance' : w.style === 'magie' ? 'magie' : w.twoHanded ? 'cac2' : 'cac1');
/** Dégâts par rang de l'amélioration de type, en % : un type peut mieux servir ses armes à deux mains. */
export const typeRate = (s: SkillDef | undefined, twoHanded?: boolean): number => (twoHanded ? s?.pct2 : undefined) ?? s?.pct ?? 0;
export const natureId = (f: WeaponFam) => `nature_${f}`;
export const NATURE_MAX = 20;
/** Niveau demandé par un rang de nature : le même jusqu'à 10, puis trois niveaux par rang (rang 12 au niveau 16, 16 au niveau 28, 20 au niveau 40). */
export const natureLevel = (r: number) => (r <= 10 ? r : 10 + 3 * (r - 10));
/** Rang de nature le plus haut permis à un niveau. */
export const natureCap = (level: number) => { let r = 0; while (r < NATURE_MAX && natureLevel(r + 1) <= level) r++; return r; };
/** Rangs de nature où monte chaque ligne de l'arbre d'une arme : deux passives tour à tour, pour que chaque rang compte, puis la déclenchée et l'active. */
const STEPS = [[1, 3, 5, 7, 9, 11, 13, 15, 17, 19], [2, 4, 6, 8, 10, 12, 14, 16, 18, 20], [12, 14, 16, 18, 20], [16, 17, 18, 19, 20]];
const steps = (s: SkillDef) => STEPS[s.row];
/** Rang de nature qui ouvre une compétence d'arme : 1, 2, 12 ou 16. */
export const opensAt = (s: SkillDef): number => steps(s)[0];
/** Rang d'une compétence d'arme pour un rang de nature : le maximum au rang 20. */
export const natureRank = (s: SkillDef, r: number): number => steps(s).filter(n => n <= r).length;
export const isWeaponTree = (c: Content, t: TreeId): t is WeaponFam => t in c.weapons;
export const plus = (a: StatMods, b: StatMods | undefined, k: number): StatMods => { const o = { ...a }; if (b) for (const m in b) o[m as ModKey] = Math.round(((o[m as ModKey] ?? 0) + (b[m as ModKey] ?? 0) * k) * 100) / 100; return o; };
export const times = (m: StatMods | undefined, k: number): StatMods => plus({}, m, k);
export const statusList = (s: Statuses | undefined): StatusApply[] => (!s ? [] : Array.isArray(s) ? s : [s]);
const scaled = (s: StatusApply, r: number): StatusApply => ({ ...s, ...(s.dps ? { dps: Math.round(s.dps * r * 10) / 10 } : {}) });
/** Ajoute un statut : même nature = on garde le meilleur, dégâts cumulés. */
function join(l: StatusApply[], s: StatusApply): StatusApply[] { const o = l.find(x => x.id === s.id); if (!o) return [...l, s]; return l.map(x => (x === o ? { id: x.id, chance: Math.max(x.chance, s.chance), duration: Math.max(x.duration, s.duration), ...(x.dps || s.dps ? { dps: (x.dps ?? 0) + (s.dps ?? 0) } : {}) } : x)); }

export function applyMod(e: ActiveEffect, m: SkillMod, r: number): ActiveEffect {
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
/** Niveau d'une créature appelée : celui du joueur, plus un par rang au-delà du premier, jamais moins que le niveau de base de la créature. */
export const summonLevel = (c: Content, enemy: string, level: number, r: number): number => Math.max(c.enemies[enemy]?.level ?? 1, Math.max(level, 1) + Math.max(1, r) - 1);
export interface Resolved { effect: ActiveEffect | undefined; mana: number; stamina: number; cooldown: number; reserve: number }
/** Effet, coûts et recharge une fois les améliorations prises en compte. Aura : la réserve de mana. */
export function resolveSkill(c: Content, ranks: Record<string, number>, s: SkillDef): Resolved {
  let effect = s.effect, cd = 0, cost = 0;
  for (const id in ranks) { const k = c.skills[id]; if (k?.kind !== 'modif' || k.of !== s.id || !k.mod || !(ranks[id] > 0)) continue; if (effect) effect = applyMod(effect, k.mod, ranks[id]); cd += (k.mod.cdPct ?? 0) * ranks[id]; cost += (k.mod.costPct ?? 0) * ranks[id]; }
  const ck = Math.max(0.3, 1 + cost / 100);
  return { effect, mana: Math.round((s.mana ?? 0) * ck), stamina: Math.round((s.stamina ?? 0) * ck), cooldown: Math.round((s.cooldown ?? 0) * Math.max(0.3, 1 - cd / 100) * 10) / 10, reserve: s.reserve ?? 0 };
}
/** Famille de prédilection d'une arme d'après son icône ; null pour les outils et les mains nues. */
export function familyOf(c: Content, itemId: string | undefined): WeaponFam | null { const d = itemId ? c.items[itemId] : undefined; if (!d?.weapon) return null; for (const f of Object.values(c.weapons)) if (f.shapes.includes(d.icon.shape)) return f.id; return null; }
/** Capacité portée par toute arme et tout bouclier d'une famille ; form : modèle courant, léger ou lourd. */
export const gripOf = (f: WeaponFam, form = 0) => `arme_${f}${['', '_leger', '_lourd'][form]}`;
const gripId = (c: Content, d: ItemDef | undefined): string | null => { if (!d || (!d.weapon && d.equip?.slot !== 'bouclier')) return null; const f = Object.values(c.weapons).find(f => f.shapes.includes(d.icon.shape)); return f ? gripOf(f.id, d.icon.form) : null; };
/** Toutes les capacités d'un exemplaire : la compétence de l'arme, puis ce que sa rareté y ajoute. */
export const powersOf = (c: Content, s: ItemStack): string[] => { const own = gripId(c, c.items[s.id]); return own ? [own, ...(s.powers ?? [])] : s.powers ?? []; };
/** Rang des capacités d'un exemplaire : son palier. Une arme rare gagne un rang, une épique ou une unique deux. */
export const powerRank = (c: Content, s: ItemStack): number => { const d = c.items[s.id]; return Math.max(1, d?.tier ?? 1) + (gripId(c, d) ? [0, 0, 1, 2, 2][rank(s.rarity)] : 0); };
