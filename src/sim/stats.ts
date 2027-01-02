/** Statistiques dérivées, expérience, pratiques, attributs et compétences apprises. */
import { CRIT_MAX, PER_ATTR, softPct } from '../core/balance';
import type { Content, EquipSlot, PowerDef, AttrKey, Derived, ItemDef, ItemStack, ModKey, ProfId, RecipeDef, Result, StatMods } from '../core/types';
import { HAND2, SKILL_POINTS } from '../core/types';
import { activityXp, craftXp, profXpFor, workGrowth, xpFor } from '../core/xp';
import { actifs } from '../core/bonus';
import { baseMult, rank } from '../core/rarity';
import { plus, powerRank, powersOf, typeOf, typeRate } from '../core/skills';
import { syncGrip } from './bar';
import type { Sim } from './game';
import { INV_SIZE, fitInv } from './inventory';
import { announce, classOf, treeActive } from './progress';

export const ATTRS: AttrKey[] = ['str', 'dex', 'int', 'vit', 'spi'];
export const MODS: ModKey[] = ['str', 'dex', 'int', 'vit', 'spi', 'hpMax', 'staMax', 'manaMax', 'hpRegen', 'staRegen', 'manaRegen', 'armor', 'resFeu', 'resGivre', 'resPoison', 'letalite', 'penPct', 'penMagPct', 'dmgFlat', 'dmgPct', 'meleePct', 'rangedPct', 'spellPct', 'critPct', 'critDmgPct', 'atkSpeedPct', 'cdrPct', 'moveSpeedPct', 'dodgePct', 'blockPct', 'lifestealPct', 'harvestPct', 'craftQualityPct', 'carry', 'xpPct', 'goldPct', 'pricePct', 'feuPct', 'givrePct', 'poisonPct', 'sacrePct', 'epines', 'invocPct', 'soinPct', 'sac', 'allegePct', 'main2Pct', 'warmth', 'hungerPct', 'thirstPct'];
export const LEVEL_MAX = 60, PROF_MAX = 30;
export { profXpFor, xpFor } from '../core/xp';
/** Gain d'une activité, à la hauteur du niveau du joueur. */
/** Part de l'expérience d'une action qui va aux alliés proches. */
export const PART = 0.7;
/** Expérience d'un geste : entière à qui le fait, 70 % aux alliés à moins de 100 m. `seul` : le partage est déjà fait. */
export const gainActivity = (g: Sim, base: number, own = 1, seul = false) => { if (base > 0) for (const o of seul ? [g] : g.near()) gainXp(o, activityXp(base, own, o.state.player.level) * (o === g ? 1 : PART)); };

export const num = (v: number | undefined) => (typeof v === 'number' && Number.isFinite(v) ? v : 0);
export function addMods(acc: Record<ModKey, number>, m: StatMods | undefined, k = 1) { if (m) for (const key in m) acc[key as ModKey] += num(m[key as ModKey]) * k; }

/** Mods réels d'un objet : base x qualité x rareté (les malus ne sont pas amplifiés) + bonus. */
export function itemMods(def: ItemDef | undefined, s: ItemStack): StatMods {
  const out: StatMods = {}, q = baseMult(s);
  if (def?.equip) for (const k in def.equip.mods) { if (k === 'sac') { out.sac = num(def.equip.mods.sac) + [0, 1, 2, 4, 5][rank(s.rarity)]; continue; } // les cases suivent la rareté, pas la qualité
    const v = num(def.equip.mods[k as ModKey]); out[k as ModKey] = v > 0 && k !== 'allegePct' ? Math.round(v * q * 10) / 10 : v; }
  if (s.mods) for (const k in s.mods) out[k as ModKey] = Math.round((num(out[k as ModKey]) + num(s.mods[k as ModKey])) * 10) / 10;
  return out;
}
export function weaponDamage(def: ItemDef | undefined, s: ItemStack): [number, number] | null {
  if (!def?.weapon) return null; const q = baseMult(s);
  return [Math.max(1, Math.round(def.weapon.min * q)), Math.max(1, Math.round(def.weapon.max * q))]; // la qualité déplace toute la fourchette
}

/** Capacités de l'équipement porté et en état. Une même capacité ne se cumule pas : le meilleur rang l'emporte. */
export function itemPowers(g: Sim, eq: Partial<Record<EquipSlot, ItemStack>> = g.state.player.equip): { def: PowerDef; rank: number; slot: EquipSlot }[] {
  const out = new Map<string, { def: PowerDef; rank: number; slot: EquipSlot }>(); for (const k in eq) { const s = eq[k as EquipSlot]; if (!s || (s.dur !== undefined && s.dur <= 0)) continue; const r = powerRank(g.content, s); for (const id of powersOf(g.content, s)) { const def = g.content.powers[id], o = out.get(id); if (def && (!o || o.rank < r)) out.set(id, { def, rank: r, slot: k as EquipSlot }); } } return [...out.values()];
}
export const FIST: NonNullable<ItemDef['weapon']> = { style: 'melee', min: 2, max: 4, interval: 0.6, range: 1.3, arc: 90 };
/** Bouclier tenu en main 2 et en état ; une arme en main 2 n'en est pas un. */
export const shieldOf = (g: Sim): ItemStack | null => { const s = g.state.player.equip.bouclier; return s && g.content.items[s.id]?.cat === 'bouclier' && (s.dur === undefined || s.dur > 0) ? s : null; };
/** Arme tenue en main 2, si elle est en état. */
export const offWeapon = (g: Sim): { def: ItemDef; stack: ItemStack; w: NonNullable<ItemDef['weapon']> } | null => { const s = g.state.player.equip.bouclier, d = s && g.content.items[s.id]; return s && d?.weapon && (s.dur === undefined || s.dur > 0) ? { def: d, stack: s, w: d.weapon } : null; };
/** Arme de la main qui agit (g.hand) : la main 1, sauf pendant un coup ou une compétence de la main 2. */
export function activeWeapon(g: Sim, hand: 1 | 2 = g.hand): { def: ItemDef | null; stack: ItemStack | null; w: NonNullable<ItemDef['weapon']> } {
  if (hand === 2) { const o = offWeapon(g); if (o) return o; }
  const s = g.state.player.equip.arme; const d = s ? g.content.items[s.id] : undefined;
  if (s && d?.weapon && (s.dur === undefined || s.dur > 0)) return { def: d, stack: s, w: d.weapon };
  return { def: null, stack: null, w: FIST };
}

/** Calcule comme si ce que tiennent les mains était en état : l'usure n'affaiblit que les coups de l'arme et les compétences qui lui sont rattachées. L'armure garde son état réel. */
export function asIntact<T>(g: Sim, fn: () => T): T {
  const p = g.state.player, eq = p.equip, worn = (['arme', 'bouclier'] as const).filter(k => { const s = eq[k]; return s && s.dur !== undefined && s.dur <= 0; }); if (!worn.length) return fn();
  p.equip = { ...eq }; for (const k of worn) p.equip[k] = { ...eq[k]!, dur: undefined }; try { return fn(); } finally { p.equip = eq; }
}
/** Bonus qui comptent pour la puissance d'une compétence. */
export const skillStats = (g: Sim): Derived => g.state.player.derived.intact ?? g.state.player.derived;

/** Bonus de dégâts de la page Armes pour le type de l'arme tenue, en %. Il ne vaut que pour la main qui la tient. */
export const typePct = (g: Sim, { def, w }: { def: ItemDef | null; w: NonNullable<ItemDef['weapon']> }): number => { const id = `type_${typeOf(w)}`; return def ? typeRate(g.content.skills[id], w.twoHanded) * (g.state.player.skills[id] ?? 0) : 0; };

/** Malus de besoins : 0 (comblé) à 1 (à zéro), progressif sous 25. */
export const lack = (v: number) => Math.max(0, Math.min(1, (25 - v) / 25));
/** Surcharge : 1 jusqu'à 100 % de la charge, puis chute linéaire, quasi immobile à 150 %. */
export const loadFactor = (weight: number, carry: number) => Math.max(0.06, Math.min(1, 1 - (weight / Math.max(1, carry) - 1) * 1.88));

/** Tout ce que donne un équipement, celui du joueur par défaut : objets en état et capacités passives. */
export function gearMods(g: Sim, eq: Partial<Record<EquipSlot, ItemStack>> = g.state.player.equip): StatMods {
  const a = {} as Record<ModKey, number>; for (const k of MODS) a[k] = 0;
  for (const s of Object.values(eq)) if (s && !(s.dur !== undefined && s.dur <= 0)) addMods(a, itemMods(g.content.items[s.id], s));
  for (const q of itemPowers(g, eq)) if (q.def.kind === 'passif') addMods(a, plus(q.def.mods ?? {}, q.def.perRank, q.rank - 1));
  return a;
}
/** Ce que les attributs et le niveau ajoutent aux autres caractéristiques, pour le joueur comme pour ses gardes. */
export function body(a: Record<ModKey, number>, level: number) {
  const { str, dex, int, vit, spi } = a;
  a.hpMax += 72 + vit * 6 + (level - 1) * 8; a.staMax += 78 + vit * 2; a.manaMax += 20 + int * 4 + (level - 1) * 2;
  a.hpRegen += 0.25 + spi * 0.03; a.staRegen += 13 + spi * 0.2; a.manaRegen += 0.8 + spi * 0.1;
  a.meleePct += str * PER_ATTR.melee; a.rangedPct += dex * PER_ATTR.tir; a.spellPct += int * PER_ATTR.magie;
  a.critPct += 4 + dex * PER_ATTR.crit; a.critDmgPct += 50; a.atkSpeedPct += dex * PER_ATTR.vitesse; a.moveSpeedPct += dex * 0.1; a.carry += 60 + str * 3;
  for (const k of ['resFeu', 'resGivre', 'resPoison'] as const) a[k] += spi * 0.6;
}
export function computeDerived(g: Sim): Derived {
  const p = g.state.player, c = g.content, a = {} as Record<ModKey, number>;
  for (const k of MODS) a[k] = 0;
  for (const k of ATTRS) a[k] = p.attrs[k];
  addMods(a, gearMods(g));
  for (const id in p.skills) { const sk = c.skills[id]; if (sk?.mods && (sk.kind === 'passif' || (sk.kind === 'aura' && p.auras.includes(id))) && treeActive(g, sk)) addMods(a, sk.mods, p.skills[id]); }
  for (const s of p.specs) addMods(a, c.specs[s]?.bar, p.mastery[s] ?? 0); addMods(a, classOf(g)?.mods);
  for (const id in p.profs) addMods(a, c.profs[id as ProfId]?.perLevel, p.profs[id as ProfId].level - 1);
  for (const b of actifs(p.buffs)) addMods(a, b.mods);
  for (const r of c.ranks) if (r.rank === p.rank) addMods(a, r.mods);
  body(a, p.level);
  // besoins : malus progressifs sous 25 %, visibles dans la fiche ; faim et soif s'ajoutent
  const hun = lack(p.hunger), thi = lack(p.thirst), col = lack(p.warmth);
  a.moveSpeedPct -= 18 * hun + 18 * thi + 12 * col; a.dmgPct -= 15 * hun + 10 * thi + 10 * col; a.staRegen *= 1 - 0.35 * hun - 0.35 * thi; a.hpRegen *= 1 - Math.max(hun, thi);
  a.dodgePct = Math.min(45, a.dodgePct); a.cdrPct = Math.min(50, a.cdrPct); a.blockPct = Math.min(70, a.blockPct); a.critPct = Math.min(CRIT_MAX, a.critPct); a.armor = Math.max(0, a.armor);
  a.hpMax = Math.max(1, Math.round(a.hpMax)); a.staMax = Math.max(10, Math.round(a.staMax)); a.manaMax = Math.max(0, Math.round(a.manaMax - p.auras.reduce((n, id) => n + (c.skills[id]?.reserve ?? 0), 0))); a.carry = Math.max(10, Math.round(a.carry));
  const arm = ({ w, stack, def }: ReturnType<typeof activeWeapon>, part = 1) => {
    const base = stack && def ? weaponDamage(def, stack)! : [w.min, w.max], k = (1 + softPct(a.dmgPct + (w.style === 'melee' ? a.meleePct : w.style === 'tir' ? a.rangedPct : a.spellPct) + typePct(g, { def, w })) / 100) * part;
    return { minDmg: Math.max(1, Math.round((base[0] + a.dmgFlat) * k)), maxDmg: Math.max(1, Math.round((base[1] + a.dmgFlat) * k)), atkInterval: Math.max(0.15, w.interval / Math.max(0.3, 1 + a.atkSpeedPct / 100)), range: w.range };
  }, o = offWeapon(g);
  return { ...a, ...arm(activeWeapon(g, 1)), ...(o ? { off: arm(o, Math.min(1, HAND2 + a.main2Pct / 100)) } : {}), moveSpeed: Math.max(1.4, 4.3 * (1 + a.moveSpeedPct / 100)) * loadFactor(p.weight, a.carry) };
}

/** Recalcule poids, statistiques et bornes. */
export function recalc(g: Sim) {
  const p = g.state.player; let w = 0;
  const part = 1 - Math.max(0, Math.min(80, gearMods(g).allegePct ?? 0)) / 100; // les cases du sac porté viennent après l'inventaire de base
  p.inv.forEach((s, i) => { if (s) w += (g.content.items[s.id]?.weight ?? 0) * s.qty * (i < INV_SIZE ? 1 : part); });
  for (const s of [...Object.values(p.equip), ...Object.values(p.tools)]) if (s) w += (g.content.items[s.id]?.weight ?? 0) * 0.5;
  p.weight = Math.round(w * 10) / 10;
  p.derived = computeDerived(g); const whole = asIntact(g, () => p.equip), d = p.derived; if (whole !== p.equip) d.intact = asIntact(g, () => computeDerived(g)); const old = p.hpMax; fitInv(p.inv, INV_SIZE + Math.floor(d.sac));
  p.hpMax = d.hpMax; if (old > 0 && d.hpMax > old && p.hp > 0) p.hp *= d.hpMax / old;
  if (p.auras.length && d.manaMax <= 0) { p.auras.pop(); recalc(g); return; } // plus assez de mana pour porter toutes les auras
  p.hp = Math.min(p.hp, p.hpMax); p.stamina = Math.min(p.stamina, d.staMax); p.mana = Math.min(p.mana, d.manaMax); syncGrip(g);
}

export function gainXp(g: Sim, n: number) {
  const p = g.state.player; if (n <= 0 || p.level >= LEVEL_MAX || g.arena || g.avant /* aucune expérience sur la piste, d'où qu'elle vienne */) return;
  const v = Math.max(1, Math.round(n * (1 + p.derived.xpPct / 100))); p.xp += v;
  if (v >= 4) g.emit({ type: 'gain', n: v, label: 'XP', color: '#c9a3ff' });
  while (p.xp >= p.xpNext && p.level < LEVEL_MAX) {
    p.xp -= p.xpNext; p.level++; p.xpNext = xpFor(p.level); p.attrPoints += 3; p.skillPoints += SKILL_POINTS;
    recalc(g); if (!g.state.over) { p.hp = p.hpMax; p.mana = p.derived.manaMax; p.stamina = p.derived.staMax; }
    g.emit({ type: 'levelup', level: p.level }); g.emit({ type: 'fx', kind: 'levelup', x: p.x, y: p.y, r: 2 }); g.sfx('levelup');
    g.toast(`Niveau ${p.level} atteint : 3 points d'attribut et ${SKILL_POINTS} points de compétence.`, 'bon'); announce(g);
  }
  if (p.level >= LEVEL_MAX) p.xp = 0;
  g.changed();
}
export function gainProf(g: Sim, id: ProfId, n: number) {
  const s = g.state.player.profs[id]; if (!s || n <= 0 || s.level >= PROF_MAX) return; s.xp += n;
  while (s.xp >= s.next && s.level < PROF_MAX) { s.xp -= s.next; s.level++; s.next = profXpFor(s.level, id); g.dirtyStats = true; g.toast(`${g.content.profs[id]?.name ?? id} : niveau ${s.level}.`, 'bon'); g.changed(); }
}
/** Geste de métier : récolte, pêche, culture, chantier, coup de main. */
export const gainWork = (g: Sim, id: ProfId, n: number) => gainProf(g, id, n * workGrowth(profLevel(g, id)));
const tops = new WeakMap<Content, Record<string, number>>();
/** Niveau de la dernière recette d'un métier. */
function topRecipe(c: Content, id: ProfId): number { let t = tops.get(c); if (!t) { t = {}; for (const r of c.recipes) if (r.prof) t[r.prof] = Math.max(t[r.prof] ?? 0, r.profLevel ?? 0); tops.set(c, t); } return t[id] ?? 0; }
/** Pratique d'une recette : entière à la fabrication, `part` au démantèlement, à la fonte ou à la commande lointaine. */
export function gainCraft(g: Sim, r: RecipeDef, part: number, id = r.prof) { if (!r.prof || !id) return; const own = r.profLevel ?? 0; gainProf(g, id, craftXp(r.xp, own, profLevel(g, id), own === topRecipe(g.content, r.prof)) * part); }
export const profLevel = (g: Sim, id: ProfId | undefined) => (id ? g.state.player.profs[id]?.level ?? 1 : 1);

export function spendAttr(g: Sim, a: AttrKey): Result {
  const p = g.state.player; if (p.attrPoints <= 0) return g.fail("Aucun point d'attribut disponible.");
  p.attrPoints--; p.attrs[a]++; recalc(g); g.changed(); return { ok: true };
}
