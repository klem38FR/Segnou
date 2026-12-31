/** Gardes du domaine : places aux tours et au poste de garde, équipement confié par le joueur, combat, mise hors de combat jusqu'au matin. */
import { CRIT_MAX, foeHp, guardKeep, mode, softPct } from '../core/balance';
import type { CreatureState, DamageType, GuardInfo, GuardKit, GuardPost, GuardSlot, ItemStack, ModKey, Result, StatusApply, StructState, VillagerState } from '../core/types';
import { GUARD_SLOTS, HAND2 } from '../core/types';
import { ease, multiplier, taken } from '../core/damage';
import { tensHp } from '../core/scaling';
import type { Sim } from './game';
import { hitR, hurtCreature, shoot } from './combat';
import { give, itemName, slotOf } from './inventory';
import { reqLevel } from './itemlevel';
import { ATTRS, FIST, MODS, addMods, body, gearMods, weaponDamage } from './stats';

/** Un garde s'occupe de ce qui rôde à cette distance de son poste ; un assaut le mène plus loin. */
export const WATCH = 11, WATCH_RAID = 16;
/** Distance pour confier ou reprendre une pièce. */
const HAND_OVER = 6, PLAIN_HP = 60, SPEED = 3.4, RADIUS = 0.26;
type Vg = VillagerState;

// ---------- Places ----------
export const placesOf = (g: Sim, st: StructState | undefined) => (st ? g.content.builds[st.def]?.guards ?? 0 : 0);
/** Tour ou poste où ce villageois monte la garde. */
export function guardPostOf(g: Sim, v: Vg): StructState | undefined { const st = v.job === null ? undefined : g.wix.byId.get(v.job); return placesOf(g, st) ? st : undefined; }
/** Le garde en état de se battre : solde versée, et debout. */
export const onDuty = (g: Sim, v: Vg) => !v.unpaid && !v.down && !!guardPostOf(g, v);
const kitOf = (st: StructState, place: number): GuardKit => st.kits?.[place] ?? {};
const holder = (g: Sim, sid: number, place: number) => g.state.world.villagers.find(v => v.job === sid && (v.place ?? 0) === place) ?? null;
/** Quitte sa place. L'équipement reste au poste ; un garde hors de combat le demeure jusqu'au matin. */
export function standDown(v: Vg) { delete v.place; stats.delete(v); fights.delete(v); if (v.hpMax !== PLAIN_HP) { v.hp = Math.max(1, Math.round(v.hp / v.hpMax * PLAIN_HP)); v.hpMax = PLAIN_HP; } }
/** Prend une place, la première libre si aucune n'est demandée. */
export function enlist(g: Sim, v: Vg, st: StructState, place?: number): Result {
  const n = placesOf(g, st), free = place ?? Array.from({ length: n }, (_, i) => i).find(i => { const o = holder(g, st.sid, i); return !o || o === v; });
  if (free === undefined || !(free >= 0 && free < n)) return g.fail(n > 1 ? 'Toutes les places de garde sont prises.' : 'Ce poste est déjà occupé.');
  const o = holder(g, st.sid, free); if (o && o !== v) return g.fail('Cette place est déjà prise.');
  standDown(v); v.job = st.sid; v.place = free; g.changed(); return { ok: true, msg: `${v.name} : garde, ${g.content.builds[st.def].name}.` };
}
export function setGuard(g: Sim, sid: number, place: number, id: number | null): Result {
  const st = g.wix.byId.get(sid); if (!st || !(place >= 0 && place < placesOf(g, st))) return g.fail('Aucune place de garde ici.'); const old = holder(g, sid, place), v = id === null ? null : g.state.world.villagers.find(v => v.id === id); if (v === undefined) return g.fail('Villageois introuvable.');
  if (old && old !== v) { standDown(old); old.job = null; } if (v) return enlist(g, v, st, place); g.changed(); return { ok: true, msg: old ? `${old.name} est au repos.` : undefined };
}

// ---------- Équipement ----------
/** Ce qui empêche de confier cet objet à un garde ; null s'il convient. Seul le niveau du joueur compte, pas ses attributs. */
export function guardRefusal(g: Sim, s: ItemStack): string | null {
  const d = g.content.items[s.id], slot = slotOf(d); if (!d || !slot || !(GUARD_SLOTS as readonly string[]).includes(slot)) return 'un garde porte armes, bouclier, casque, plastron, jambières et bottes.';
  if (s.dur !== undefined && s.dur <= 0) return "hors d'usage, à réparer d'abord."; const lv = reqLevel(g, s); const L = g.root.state.player.level; return lv > L ? `niveau ${lv} requis, et ${g === g.root ? 'tu es' : `${g.root.state.player.name} est`} niveau ${L}.` : null;
}
function reach(g: Sim, sid: number, place: number): StructState | string {
  const st = g.wix.byId.get(sid); if (!st || !(place >= 0 && place < placesOf(g, st))) return 'Aucune place de garde ici.';
  return g.state.map !== g.state.world || g.distStruct(st) > HAND_OVER ? `${g.content.builds[st.def].name} : approche-toi pour toucher à l'équipement.` : st;
}
/** Confie un objet du sac. `slot` ne sert qu'à placer une arme à une main en main 2. L'ancienne pièce revient dans le sac. */
export function equipGuard(g: Sim, sid: number, place: number, i: number, slot?: GuardSlot): Result {
  const st = reach(g, sid, place); if (typeof st === 'string') return g.fail(st); const inv = g.state.player.inv, s = inv[i]; if (!s) return g.fail('Emplacement vide.');
  const why = guardRefusal(g, s); if (why) return g.fail(`${itemName(g, s)} : ${why}`);
  const w = g.content.items[s.id].weapon, two = (o: ItemStack | undefined) => !!o && !!g.content.items[o.id]?.weapon?.twoHanded; let at = slotOf(g.content.items[s.id]) as GuardSlot;
  if (slot === 'bouclier' && at === 'arme') { if (w?.twoHanded) return g.fail(`${itemName(g, s)} se tient à deux mains : elle va en main 1.`); at = 'bouclier'; }
  if (slot && slot !== at) return g.fail(`${itemName(g, s)} ne va pas à cet emplacement.`);
  const kits = (st.kits ??= []); while (kits.length < placesOf(g, st)) kits.push({}); const kit = kits[place];
  if (at === 'bouclier' && two(kit.arme)) return g.fail(`${itemName(g, kit.arme!)} occupe ses deux mains.`);
  const old = kit[at] ?? null, other = at === 'arme' && w?.twoHanded ? kit.bouclier : undefined; if (other && (old || s.qty > 1) && !inv.includes(null)) return g.fail('Ton sac est plein.');
  kit[at] = { ...s, qty: 1 }; if (s.qty > 1) { s.qty--; if (old) give(g, old, true); } else inv[i] = old; if (other) { delete kit.bouclier; give(g, other, true); }
  refresh(g, sid, place); g.sfx('open'); g.invChanged(); return { ok: true };
}
export function unequipGuard(g: Sim, sid: number, place: number, slot: GuardSlot): Result {
  const st = reach(g, sid, place); if (typeof st === 'string') return g.fail(st); const kit = kitOf(st, place), s = kit[slot]; if (!s) return g.fail('Emplacement vide.');
  if (!g.state.player.inv.includes(null)) return g.fail('Ton sac est plein.'); delete kit[slot]; give(g, s, true); refresh(g, sid, place); g.sfx('open'); return { ok: true };
}
/** Tout ce qui est confié à un poste, pour le rendre quand il disparaît. */
export const kitItems = (st: StructState): ItemStack[] => (st.kits ?? []).flatMap(k => Object.values(k ?? {}).filter((s): s is ItemStack => !!s));

// ---------- Caractéristiques ----------
export interface GuardStats { hpMax: number; m: Record<ModKey, number>; w: typeof FIST; min: number; max: number; interval: number; off?: { w: typeof FIST; min: number; max: number }; shield: boolean }
/** Une pièce au-dessus du niveau du joueur ne sert pas : le cas se présente quand un autre personnage, plus jeune, reprend le monde. */
const usable = (g: Sim, kit: GuardKit): GuardKit => Object.fromEntries(Object.entries(kit).filter(([, s]) => s && reqLevel(g, s) <= g.root.state.player.level));
/** Mêmes formules que le joueur, au même niveau : trois points par niveau répartis partout, sans compétence ni pratique. */
export function guardStats(g: Sim, kit0: GuardKit): GuardStats {
  const kit = usable(g, kit0), L = g.root.state.player.level, m = {} as Record<ModKey, number>; for (const k of MODS) m[k] = 0; for (const k of ATTRS) m[k] = 4 + 0.6 * L; addMods(m, gearMods(g, kit)); body(m, L);
  const arm = (s: ItemStack | undefined, part = 1) => { const d = s && g.content.items[s.id], w = d?.weapon ?? FIST, [a, b] = s && d?.weapon ? weaponDamage(d, s)! : [w.min, w.max], k = (1 + softPct(m.dmgPct + (w.style === 'melee' ? m.meleePct : w.style === 'tir' ? m.rangedPct : m.spellPct) + (w.dmgType === 'feu' ? m.feuPct : w.dmgType === 'givre' ? m.givrePct : w.dmgType === 'poison' ? m.poisonPct : w.dmgType === 'sacre' ? m.sacrePct : 0)) / 100) * part; return { w, min: Math.max(1, Math.round((a + m.dmgFlat) * k)), max: Math.max(1, Math.round((b + m.dmgFlat) * k)) }; };
  const a = arm(kit.arme), o = kit.bouclier && g.content.items[kit.bouclier.id]?.weapon ? arm(kit.bouclier, Math.min(1, HAND2 + m.main2Pct / 100)) : undefined;
  return { hpMax: Math.max(1, Math.round(m.hpMax)), m, ...a, interval: Math.max(0.15, a.w.interval / Math.max(0.3, 1 + m.atkSpeedPct / 100)), ...(o ? { off: o } : {}), shield: !!kit.bouclier && !o };
}
/** Calculées deux fois par seconde au plus ; hors de la sauvegarde. */
const stats = new WeakMap<Vg, { t: number; s: GuardStats }>();
function statsOf(g: Sim, v: Vg, st: StructState): GuardStats {
  const c = stats.get(v); if (c && g.clock - c.t < 0.5) return c.s; const s = guardStats(g, kitOf(st, v.place ?? 0)); stats.set(v, { t: g.clock, s });
  if (v.hpMax !== s.hpMax) { v.hp = v.hp / v.hpMax * s.hpMax; v.hpMax = s.hpMax; } return s;
}
function refresh(g: Sim, sid: number, place: number) { const v = holder(g, sid, place), st = g.wix.byId.get(sid); if (v && st) { stats.delete(v); statsOf(g, v, st); } }

// ---------- Combat ----------
interface Fight { cd: number; cd2: number; calm: number; pts: { x: number; y: number }[]; at: number /* prochain calcul de trajet */; no: Map<number, number> /* hors d'atteinte jusqu'à */; fell: number }
const fights = new WeakMap<Vg, Fight>();
const fightOf = (v: Vg) => { let f = fights.get(v); if (!f) fights.set(v, f = { cd: 0, cd2: 0, calm: 9, pts: [], at: 0, no: new Map(), fell: 0 }); return f; };
/** Garde debout le plus proche d'un point, à portée `r`. */
export function guardNear(g: Sim, x: number, y: number, r: number): { v: Vg; d: number } | null {
  if (g.state.map !== g.state.world) return null; let b: Vg | null = null, bd = r; for (const v of g.state.world.villagers) { if (v.job === null) continue; const d = Math.hypot(v.x - x, v.y - y); if (d < bd && onDuty(g, v)) { bd = d; b = v; } } return b && { v: b, d: bd };
}
export const guardsUp = (g: Sim): Vg[] => (g.state.map === g.state.world ? g.state.world.villagers.filter(v => v.job !== null && onDuty(g, v)) : []);
export function hurtGuard(g: Sim, v: Vg, base: number, type: DamageType, from?: CreatureState | null, status?: StatusApply) {
  const st = guardPostOf(g, v); if (!st || !onDuty(g, v) || base <= 0) return; const { m, shield } = statsOf(g, v, st); fightOf(v).calm = 0;
  if (g.rng.chance(Math.min(45, m.dodgePct) / 100)) { g.emit({ type: 'text', x: v.x, y: v.y - 0.8, msg: 'Esquive', color: '#bfe3ff' }); return; }
  let n = base * mode(g.state.difficulty, g.root.state.player.level).dmg * taken(type, m) * ease(type, g.root.state.player.level);
  if (shield && g.rng.chance(Math.min(70, m.blockPct) / 100)) { n *= 0.5; g.emit({ type: 'text', x: v.x, y: v.y - 0.8, msg: 'Paré', color: '#d8d8d8' }); }
  lose(g, v, Math.max(1, Math.round(n)), type);
  if (status && !v.down && g.rng.chance(status.chance)) { const o = v.statuses.find(s => s.id === status.id); if (o) { o.t = Math.max(o.t, status.duration); o.dps = Math.max(o.dps, status.dps ?? 0); } else v.statuses.push({ id: status.id, t: status.duration, dps: status.dps ?? 0 }); }
  if (from && from.hp > 0 && m.epines > 0) hurtCreature(g, from, { dmg: m.epines * (1 + m.dmgPct / 100), type: 'physique', from: v, domain: true });
}
function lose(g: Sim, v: Vg, n: number, type: DamageType, show = true) {
  v.hp -= n; if (show) { v.flash = 0.18; g.emit({ type: 'damage', x: v.x, y: v.y, amount: n, crit: false, on: 'ennemi', dmgType: type }); }
  if (v.hp > 0) return; v.hp = 1; v.down = true; v.statuses = []; v.vx = v.vy = 0; v.anim = 'dead'; v.animT = 0; fightOf(v).fell = 1.6;
  g.sfx('hurt'); g.toast(`${v.name} est hors de combat jusqu'au matin. Son équipement reste au poste.`, 'mauvais'); g.changed();
}
/** À l'aube, chacun se relève. */
export const recover = (v: Vg) => { delete v.down; v.hp = v.hpMax; v.statuses = []; };
/** Ce qu'un garde combat : les assaillants, ce qui poursuit quelqu'un, et ce qui attaque à vue. Le gibier et les bêtes paisibles ne risquent rien. */
function preyOf(g: Sim, v: Vg, c: { x: number; y: number }, no: Map<number, number>): CreatureState | null {
  let b: CreatureState | null = null, bd = 1e9; for (const e of g.state.world.creatures) {
    if (e.ally || e.hp <= 0 || (no.get(e.eid) ?? 0) > g.clock) continue; const ai = g.content.enemies[e.def]?.ai; if (!ai || ai === 'fuyard' || !(e.raid || e.aiState === 'chase' || ai === 'agressif' || ai === 'tireur' || ai === 'boss')) continue;
    if (Math.hypot(e.x - c.x, e.y - c.y) > (e.raid ? WATCH_RAID : WATCH)) continue; const d = Math.hypot(e.x - v.x, e.y - v.y); if (d < bd) { bd = d; b = e; } } return b;
}
function blow(g: Sim, v: Vg, e: CreatureState, a: { w: typeof FIST; min: number; max: number }, s: GuardStats) {
  const { w } = a, m = s.m, ang = Math.atan2(e.y - v.y, e.x - v.x), type = w.dmgType ?? 'physique', roll = () => { const crit = g.rng.chance(Math.min(CRIT_MAX, m.critPct) / 100); return { crit, dmg: g.rng.range(a.min, a.max) * guardKeep(g.state.player.level) * (crit ? 1 + m.critDmgPct / 100 : 1) }; }; v.dir = ang; v.anim = 'attack'; v.animT = 0;
  if (w.style !== 'melee') { const sp = w.projectileSpeed ?? 14, lead = Math.hypot(e.x - v.x, e.y - v.y) / sp, r = roll(); shoot(g, v.x, v.y, Math.atan2(e.y + e.vy * lead - v.y, e.x + e.vx * lead - v.x), sp, w.range, r.dmg, type, 'joueur', { crit: r.crit, status: w.status, aoe: w.aoe, ally: true }); g.sfx(w.style === 'tir' ? 'arrow' : type === 'givre' ? 'frost' : type === 'sacre' ? 'holy' : 'fire'); return; }
  g.sfx('swing'); g.emit({ type: 'fx', kind: 'slash', x: v.x, y: v.y, r: w.range, dir: ang }); const arc = (w.arc ?? 90) * Math.PI / 360 + 0.2;
  for (const c of g.state.world.creatures) {
    if (c.ally || c.hp <= 0) continue; const d = Math.hypot(c.x - v.x, c.y - v.y), q = Math.atan2(c.y - v.y, c.x - v.x) - ang; if (c !== e && (g.content.enemies[c.def]?.ai === 'fuyard' || g.content.enemies[c.def]?.ai === 'neutre' && c.aiState !== 'chase')) continue;
    if (d > w.range + hitR(g.content.enemies[c.def]) || (c !== e && Math.abs(Math.atan2(Math.sin(q), Math.cos(q))) > arc) || !g.wix.clear(v.x, v.y, c.x, c.y, false)) continue;
    if (w.shred) { const o = (c as { shred?: { pct: number; t: number } }); o.shred = { pct: Math.max(w.shred, o.shred && o.shred.t > g.clock ? o.shred.pct : 0), t: g.clock + 6 }; }
    for (let k = w.hits ?? 1; k > 0 && c.hp > 0; k--) { const r = roll(), n = hurtCreature(g, c, { ...r, type, status: k === 1 ? w.status : undefined, knock: k === 1 ? 0.18 : 0, from: v, domain: true }); if (m.lifestealPct > 0) v.hp = Math.min(v.hpMax, v.hp + n / tensHp(c.k?.tens) / guardKeep(g.state.player.level) / (c.k ? foeHp(g.content.enemies[c.def], c.level) : 1) * m.lifestealPct / 100); }
  }
}
function step(g: Sim, v: Vg, x: number, y: number, sp: number, dt: number): number {
  const d = Math.hypot(x - v.x, y - v.y) || 1, k = Math.min(sp * dt, d), got = g.wix.move(v, (x - v.x) / d * k, (y - v.y) / d * k, RADIUS, 'villageois'); v.dir = Math.atan2(y - v.y, x - v.x); v.vx = Math.cos(v.dir) * sp; v.vy = Math.sin(v.dir) * sp; if (v.anim !== 'walk' && !(v.anim === 'attack' && v.animT < 0.35)) { v.anim = 'walk'; v.animT = 0; } return got;
}
/** Une image de garde. Vrai s'il est occupé : le villageois ne flâne pas pendant ce temps. */
export function updateGuard(g: Sim, v: Vg, st: StructState, dt: number): boolean {
  const s = statsOf(g, v, st), f = fightOf(v), d = g.content.builds[st.def], c = { x: st.x + d.w / 2, y: st.y + d.h / 2 }; f.cd = Math.max(0, f.cd - dt); f.cd2 = Math.max(0, f.cd2 - dt); f.calm += dt; if (v.flash > 0) v.flash = Math.max(0, v.flash - dt);
  for (const q of v.statuses) { q.t -= dt; if (q.dps > 0 && !v.down) lose(g, v, q.dps * multiplier(q.id === 'brulure' ? s.m.resFeu : q.id === 'poison' ? s.m.resPoison : 0) * dt, 'physique', false); } v.statuses = v.statuses.filter(q => q.t > 0); if (v.down) return true;
  if (f.calm > 6 && v.hp < v.hpMax) v.hp = Math.min(v.hpMax, v.hp + (v.hpMax * 0.02 + s.m.hpRegen) * dt);
  const e = preyOf(g, v, c, f.no); if (!e) { f.pts = []; f.no.clear(); if (v.anim === 'attack' && v.animT < 0.35) { v.animT += dt; return true; } return false; }
  v.animT += dt; if (v.statuses.some(q => q.id === 'etourdi')) { v.vx = v.vy = 0; if (v.anim !== 'idle') { v.anim = 'idle'; v.animT = 0; } return true; }
  const far = Math.hypot(e.x - v.x, e.y - v.y), r = hitR(g.content.enemies[e.def]), melee = s.w.style === 'melee', see = far < 1 || g.wix.clear(v.x, v.y, e.x, e.y, false), hits = (w: typeof FIST) => see && far <= (w.style === 'melee' ? w.range + r - 0.1 : w.range * 0.95);
  if (hits(s.w)) {
    f.calm = 0; f.pts = []; v.vx = v.vy = 0; v.dir = Math.atan2(e.y - v.y, e.x - v.x); if (v.anim === 'walk') { v.anim = 'idle'; v.animT = 0; }
    if (f.cd <= 0) { f.cd = s.interval; f.cd2 = Math.max(f.cd2, 0.16); v.swing = 1; blow(g, v, e, s, s); } else if (s.off && f.cd2 <= 0 && hits(s.off.w)) { f.cd2 = s.off.w.interval / Math.max(0.3, 1 + s.m.atkSpeedPct / 100); f.cd = Math.max(f.cd, 0.16); v.swing = 2; blow(g, v, e, s.off, s); } return true;
  }
  const sp = SPEED * (1 + s.m.moveSpeedPct / 100) * (v.statuses.some(q => q.id === 'gel') ? 0.6 : 1); if (melee ? g.wix.wide(v.x, v.y, e.x, e.y, RADIUS, 'villageois') : see) { f.pts = []; step(g, v, e.x, e.y, sp, dt); return true; }
  if (g.clock >= f.at) { f.at = g.clock + 0.6; const t = g.wix.nearestFree(e.x, e.y, 'villageois', 3), pts = g.wix.route(v.x, v.y, t.x, t.y, RADIUS, 'villageois', 24); if (!pts) { f.no.set(e.eid, g.clock + 4); f.at = 0; return true; } f.pts = pts; }
  while (f.pts.length && Math.hypot(f.pts[0].x - v.x, f.pts[0].y - v.y) < 0.12) f.pts.shift(); if (f.pts.length) step(g, v, f.pts[0].x, f.pts[0].y, sp, dt); else { v.vx = v.vy = 0; if (v.anim === 'walk') { v.anim = 'idle'; v.animT = 0; } } return true;
}
/** Un garde tombé reste au sol un instant, puis on le porte chez lui. Vrai tant qu'il est à terre. */
export function fallen(v: Vg, dt: number, home: () => { x: number; y: number }): boolean {
  const f = fightOf(v); if (v.flash > 0) v.flash = Math.max(0, v.flash - dt); if (f.fell <= 0) { if (v.anim !== 'dead') return false; } else { f.fell -= dt; v.animT += dt; if (f.fell > 0) return true; } const h = home(); v.x = h.x; v.y = h.y; v.anim = 'idle'; v.animT = 0; return false;
}

// ---------- Lecture par l'interface ----------
export function guardPost(g: Sim, sid: number): GuardPost | null {
  const st = g.wix.byId.get(sid), n = placesOf(g, st); if (!st || !n) return null; const L = g.root.state.player.level;
  const guards = Array.from({ length: n }, (_, i): GuardInfo => {
    const kit = kitOf(st, i), worker = holder(g, sid, i), s = guardStats(g, kit), blocks: string[] = [];
    if (worker?.unpaid) blocks.push(`Solde impayée : ${worker.name} ne monte pas la garde aujourd'hui.`); if (worker?.down) blocks.push(`${worker.name} est hors de combat jusqu'au matin.`);
    for (const q of Object.values(kit)) if (q && reqLevel(g, q) > L) blocks.push(`${itemName(g, q)} : niveau ${reqLevel(g, q)}, sans effet tant que tu es niveau ${L}.`); if (worker && !kit.arme) blocks.push('Sans arme : ce garde se bat à mains nues.');
    return { worker, kit, hpMax: s.hpMax, armor: Math.round(s.m.armor), min: s.min, max: s.max, interval: s.interval, blocks };
  });
  return { sid, place: g.content.builds[st.def].name, near: typeof reach(g, sid, 0) !== 'string', guards };
}
export const guardPosts = (g: Sim): GuardPost[] => g.state.world.structs.flatMap(s => { const q = guardPost(g, s.sid); return q ? [q] : []; });
