/** Artisanat : portée des ateliers, files d'attente, qualité selon la pratique. */
import { GEAR_LEVEL, WORK_RADIUS } from '../core/types';
import type { CraftJob, RecipeDef, Result, StationId, StructState } from '../core/types';
import type { Sim } from './game';
import { here } from './multi';
import { addAffixes, availCount, chestsOf, give, makeStack, rectGap, slotOf, stores, takeAvail } from './inventory';
import { setItemLevel } from './itemlevel';
import { gainActivity, gainCraft, profLevel } from './stats';
import { questEvent } from './quests';
import { healOf } from './bells';
import { depots, fieldOf } from './posts';
import { GRADES, gradeMods } from '../core/grades';
import { familyOf, plus } from '../core/skills';
import type { ItemStack } from '../core/types';

export const stationRange = (tier = 1) => Math.min(WORK_RADIUS, 4 + 2 * tier); // un meilleur atelier rayonne plus loin
const serves = (g: Sim, s: StructState, st: StationId) => { const d = g.content.builds[s.def]; return d?.station === st || (st === 'feu' && d?.station === 'cuisine'); };
function stationsOf(g: Sim): StructState[] {
  return g.state.map.structs.filter(s => { const d = g.content.builds[s.def]; return d?.station && g.distStruct(s) <= stationRange(d.stationTier); });
}
/** Ateliers à portée qui servent ce type de recette. */
export const stationsFor = (g: Sim, st: StationId) => stationsOf(g).filter(s => serves(g, s, st));
export function nearbyStations(g: Sim): StationId[] {
  const out = new Set<StationId>(['main']); for (const s of stationsOf(g)) { out.add(g.content.builds[s.def].station!); if (serves(g, s, 'feu')) out.add('feu'); } return [...out];
}
function bestStation(g: Sim, st: StationId): StructState | null {
  let b: StructState | null = null, bv = -1e9; for (const s of stationsOf(g)) if (serves(g, s, st)) { const v = (g.content.builds[s.def].stationTier ?? 1) * 10 - (s.queue?.length ?? 0) * 3 - g.distStruct(s) * 0.1; if (v > bv) { bv = v; b = s; } } return b;
}
export const STN: Record<StationId, string> = { main: 'À la main', feu: 'Feu', etabli: 'Établi', fourneau: 'Fourneau', forge: 'Forge', tannerie: 'Tannerie', metier: 'Métier à tisser', cuisine: 'Cuisine', alambic: 'Alambic', moulin: 'Moulin' };
const PROF_CAP = 30;
/** Pratique requise pour une facture donnée ; null si l'objet ne s'équipe pas ou sort en série. */
export function gradeLevel(g: Sim, id: string, grade: number): number | null { const r = g.recipe(id), d = r && g.content.items[r.out.id]; if (!r || !d || !slotOf(d) || r.out.qty !== 1 || !r.prof) return null; return Math.min(PROF_CAP, (r.profLevel ?? 0) + GRADES[grade].offset); }
export const gradeCost = (r: RecipeDef, grade: number) => r.in.map(c => ({ id: c.id, qty: Math.ceil(c.qty * GRADES[grade].mat) }));
function applyGrade(g: Sim, s: ItemStack, grade: number) { if (!grade) return; const d = g.content.items[s.id], f = familyOf(g.content, s.id); s.grade = grade; s.quality = Math.round((s.quality ?? 1) * (1 + GRADES[grade].power / 100) * 100) / 100; s.mods = plus(s.mods ?? {}, gradeMods(d, grade, f ? g.content.weapons[f].stat : 'vit'), 1); s.name = `${s.name ?? d.name} ${GRADES[grade].name}`; }
export function gradePreview(g: Sim, id: string, grade: number): ItemStack { const r = g.recipe(id)!, s = makeStack(g, r.out.id, r.out.qty); if (gradeLevel(g, id, grade) !== null) { applyGrade(g, s, grade); setItemLevel(g, s); } return s; }
/** Ce que le joueur ne sait pas encore pour cette recette et cette facture. */
export function knowHow(g: Sim, r: RecipeDef, grade: number): string[] {
  const out: string[] = []; if (!r.known && !g.state.player.recipes.includes(r.id)) out.push('Recette à découvrir.');
  if (r.level && g.state.player.level < r.level) out.push(`Niveau ${r.level} requis.`);
  if (r.prof && r.profLevel && profLevel(g, r.prof) < r.profLevel) out.push(`${g.content.profs[r.prof]?.name ?? r.prof} niveau ${r.profLevel} requis.`);
  if (grade) { const lv = GRADES[grade] ? gradeLevel(g, r.id, grade) : null; if (lv === null) out.push('Pas de facture pour cet objet.'); else if (profLevel(g, r.prof) < lv) out.push(`${GRADES[grade].label} : ${g.content.profs[r.prof!].name} niveau ${lv} requis.`); }
  return out;
}
/** Durée d'une fabrication, en secondes : meilleur atelier et pratique l'abrègent, une belle facture la rallonge. */
export const workTime = (g: Sim, r: RecipeDef, st: StructState | null, grade: number) => Math.max(0.3, r.time * (1 + grade * 0.35) / (1 + 0.2 * ((st ? g.content.builds[st.def].stationTier ?? 1 : 1) - 1) + 0.015 * (profLevel(g, r.prof) - 1)));
export function canCraft(g: Sim, id: string, qty = 1, grade = 0): { ok: boolean; reasons: string[] } {
  const r = g.recipe(id), reasons: string[] = []; if (!r) return { ok: false, reasons: ['Recette inconnue.'] };
  if (grade && (!GRADES[grade] || gradeLevel(g, id, grade) === null)) return { ok: false, reasons: ['Pas de facture pour cet objet.'] };
  if (r.station !== 'main' && !nearbyStations(g).includes(r.station)) reasons.push(`Atelier requis : ${STN[r.station]}.`);
  reasons.push(...knowHow(g, r, grade));
  const from = stores(g, r.station); for (const c of gradeCost(r, grade)) { const n = availCount(g, c.id, from); if (n < c.qty * qty) reasons.push(`${g.content.items[c.id]?.name ?? c.id} : ${n}/${c.qty * qty}`); }
  return { ok: !reasons.length, reasons };
}
export function craft(g: Sim, id: string, qty: number, grade = 0): Result {
  const r = g.recipe(id); if (!r) return g.fail('Recette inconnue.'); qty = Math.max(1, Math.min(50, Math.floor(qty) || 1));
  const k = canCraft(g, id, qty, grade); if (!k.ok) return g.fail(k.reasons.join(' '));
  const st = r.station === 'main' ? null : bestStation(g, r.station); const q = st ? (st.queue ??= []) : g.state.handCraft;
  if (q.length >= 6) return g.fail("La file d'attente est pleine.");
  const from = stores(g, r.station); for (const c of gradeCost(r, grade)) takeAvail(g, c.id, c.qty * qty, from);
  q.push({ recipe: id, qty, t: 0, ...(grade ? { grade } : {}), ...(st && g.peers.length > 1 ? { own: g.ids.perso } : {}), total: workTime(g, r, st, grade) });
  g.sfx('craft'); g.invChanged(); return { ok: true, msg: `Fabrication lancée : ${g.content.items[r.out.id]?.name ?? id}.` };
}
/** Index : d'abord la file à la main, puis toutes les files de la carte, dans l'ordre de state.map.structs (celui de l'UI). Rend 100 % des matériaux restants. */
export function cancelCraft(g: Sim, index: number) {
  const s = g.state, qs: CraftJob[][] = [s.handCraft, ...s.map.structs.filter(x => x.queue).map(x => x.queue!)]; let i = index;
  for (const q of qs) { if (i >= 0 && i < q.length) { const [j] = q.splice(i, 1), r = g.recipe(j.recipe); if (r) for (const c of gradeCost(r, j.grade ?? 0)) give(g, makeStack(g, c.id, c.qty * j.qty), true); g.invChanged(); return; } i -= q.length; }
}
/** L'objet sorti de l'atelier : qualité selon la pratique et l'atelier, bonus au hasard, facture. */
export function forge(g: Sim, r: RecipeDef, grade: number, level: number, tier: number, bonus = 0): ItemStack {
  const d = g.content.items[r.out.id], s = makeStack(g, r.out.id, r.out.qty);
  if (slotOf(d) && r.out.qty === 1) {
    const q = 0.84 + 0.02 * (level - 1) + 0.05 * (tier - 1) + bonus / 100 + g.rng.range(-0.08, 0.12);
    s.quality = Math.round(Math.max(0.6, Math.min(1.6, q)) * 100) / 100;
    if (s.quality >= 1.2 && g.rng.chance((s.quality - 1.1) * 0.8)) addAffixes(g, s, grade >= 4 && g.rng.chance(0.15) ? 'epique' : (s.quality >= 1.45 || grade >= 3) && g.rng.chance(0.3) ? 'rare' : 'magique', g.rng);
    applyGrade(g, s, grade); setItemLevel(g, s);
  }
  return s;
}
/** Expérience et pratique d'une fabrication ; `part` : ce qui en revient au joueur. */
export function learn(g: Sim, r: RecipeDef, grade: number, part = 1) { gainActivity(g, r.xp * part, GEAR_LEVEL[g.content.items[r.out.id].tier]); gainCraft(g, r, (1 + grade * 0.3) * part); }
function finish(g: Sim, r: RecipeDef, st: StructState | null, grade = 0) {
  const d = g.content.items[r.out.id]; if (!d) return; const s = forge(g, r, grade, profLevel(g, r.prof), st ? g.content.builds[st.def]?.stationTier ?? 1 : 1, g.state.player.derived.craftQualityPct);
  learn(g, r, grade);
  give(g, s);
  questEvent(g, 'craft', r.out.id, r.out.qty); g.sfx('craft');
}
function tickQueue(g: Sim, q: CraftJob[], dt: number, st: StructState | null) {
  while (q.length && dt > 0) {
    const j = q[0], r = g.recipe(j.recipe); if (!r) { q.shift(); continue; }
    const need = j.total - j.t; if (dt < need) { j.t += dt; return; }
    dt -= need; j.t = 0; j.qty--; if (j.qty <= 0) q.shift(); finish(g.peers.find(o => o.ids.perso === j.own) ?? g, r, st, j.grade);
  }
}
/** Atelier de la carte où l'on se trouve. Il ne travaille que si le joueur est à 10 tuiles ou moins ; sinon sa file attend, telle quelle. */
export const stationActive = (g: Sim, s: StructState) => g.distStruct(s) <= WORK_RADIUS;
export const updateHand = (g: Sim, dt: number) => tickQueue(g, g.state.handCraft, dt, null);
/** Ateliers d'une carte, une fois pour tous ses joueurs : l'un d'eux doit être à portée. Chaque ouvrage revient à qui l'a lancé, où qu'il soit. */
export function updateStations(g: Sim, dt: number) { const l = here(g); for (const s of g.state.map.structs) if (s.queue?.length) { const o = l.find(o => stationActive(o, s)); if (o) tickQueue(o, s.queue, dt, s); } }
/** Zone d'un atelier : les tuiles à portée et les rangements qui comptent comme le sac. Pour une chapelle, les tuiles où son prêtre soigne. Pour une parcelle, celles qu'un même villageois tient, et l'entrepôt ou le coffre où il dépose. */
export function workArea(g: Sim, sid: number): { tiles: { x: number; y: number }[]; chests: number[] } | null {
  const s = g.state.map.structs.find(s => s.sid === sid), d = s && g.content.builds[s.def]; if (s && d?.farm && g.state.map === g.state.world) { const f = fieldOf(g, s)!; return { tiles: f.plots.flatMap(q => [0, 1, 2, 3].map(k => ({ x: q.x + k % 2, y: q.y + (k >> 1) }))), chests: depots(g, s).slice(0, 1).map(c => c.sid) }; }
  const heal = s && g.state.map === g.state.world ? healOf(g, s) : undefined; if (!s || !d || !d.station && !heal) return null; const R = heal?.range ?? WORK_RADIUS, tiles: { x: number; y: number }[] = [];
  for (let y = s.y - R - 1; y <= s.y + d.h + R; y++) for (let x = s.x - R - 1; x <= s.x + d.w + R; x++) if (rectGap(s.x, s.y, d.w, d.h, x, y, 1, 1) <= R) tiles.push({ x, y });
  return { tiles, chests: heal ? [] : chestsOf(g, s).map(c => c.sid) };
}
