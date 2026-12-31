/**
 * Que faire des pièces trop faibles : les protéger, les vendre en lot, les démanteler en matériaux,
 * les fondre en lingots au fourneau, ou en fusionner trois en une seule, chez un artisan ou à l'arsenal.
 */
import { GEAR_LEVEL } from '../core/types';
import type { FuseKeep, FusePlan, ItemDef, ItemStack, MeltInfo, ModKey, Rarity, RecipeDef, Result, SalvageInfo, StructState, VillagerState, WeakItem, WornSlot } from '../core/types';
import { RARITIES, RARITY, affinity, lineOf, rank } from '../core/rarity';
import { familyOf } from '../core/skills';
import type { Sim } from './game';
import { STN, gradeCost, nearbyStations } from './craft';
import { addAffixes, affixFor, climb, give, isArsenal, itemName, makeStack, slotOf, stackValue, worn } from './inventory';
import { growth, reqLevel, setItemLevel } from './itemlevel';
import { questDef } from './quests';
import { Rng, strSeed } from './rng';
import { itemScore, upgrade } from './score';
import { gainProf, profLevel } from './stats';

const isGear = (d: ItemDef | undefined): d is ItemDef => !!d && d.cat !== 'quete' && (!!slotOf(d) || !!d.tool);

// ---------- Protection ----------
/** Protège une pièce du sac ou portée, ou lève la protection. Protégée, elle ne se vend, ne se jette, ne se démantèle et ne se fusionne pas. */
export function lockItem(g: Sim, i: number | WornSlot): Result {
  const s = typeof i === 'number' ? g.state.player.inv[i] : worn(g, i); if (!s) return g.fail('Emplacement vide.');
  if (!isGear(g.content.items[s.id])) return g.fail('Seuls les armes, armures, bijoux, sacs et outils se protègent.');
  if (s.lock) delete s.lock; else s.lock = true; g.sfx('open'); g.invChanged(); return { ok: true, msg: `${itemName(g, s)} : ${s.lock ? 'protégé' : 'protection retirée'}.` };
}

// ---------- Pièces trop faibles ----------
/** Pièces du sac moins puissantes que celles portées à leur place, hors objets protégés. `why` : raison de ne pas la proposer d'office. */
export function weakItems(g: Sim): WeakItem[] {
  const p = g.state.player, C = g.content, held = familyOf(C, p.equip.arme?.id), asked = new Set<string>(), out: WeakItem[] = [];
  for (const q of Object.values(g.state.quests)) if (q.status === 'active') for (const o of questDef(g, q.id).objectives) if (o.type === 'collect' || o.type === 'livrer') asked.add(o.id);
  const best = new Map<string, ItemStack>(); // meilleure arme en réserve de chaque autre famille apprise
  for (const s of p.inv) { const f = s && familyOf(C, s.id); if (s && f && f !== held && p.arms.includes(f) && itemScore(g, s) > (best.has(f) ? itemScore(g, best.get(f)!) : -1)) best.set(f, s); }
  p.inv.forEach((s, i) => {
    if (!s || s.lock || !isGear(C.items[s.id])) return; const u = upgrade(g, s); if (!u || u.empty || u.step >= 0) return;
    const why = asked.has(s.id) ? 'demandé par une quête' : s.rarity === 'unique' ? 'objet légendaire' : s.eternel ? 'indestructible' : p.bar.some(b => b?.k === 'objet' ? b.id === s.id : b?.k === 'pouvoir' && s.powers?.includes(b.id)) ? 'dans ta barre' : [...best.values()].includes(s) ? 'ta meilleure arme de ce genre' : null;
    out.push({ i, why });
  });
  return out;
}

// ---------- Démantèlement ----------
/** Genre d'une pièce : ce qui peut se fondre ensemble. Une armure garde sa matière, une arme sa forme, un outil son usage. */
export function kindOf(g: Sim, d: ItemDef): string {
  if (d.tool) return 'outil:' + d.tool.kind; const slot = slotOf(d); if (!slot) return ''; if (d.weapon) return 'arme:' + d.icon.shape; if (!['tete', 'torse', 'jambes', 'pieds'].includes(slot)) return slot;
  return `${slot}:${lineOf(d) ?? (g.content.recipes.find(r => r.out.id === d.id)?.station === 'metier' ? 'int' : 'dex')}`; // les premières pièces n'ont pas de lignée : la toile suit le tissu, le reste le cuir
}
/** Recette d'un objet, ou à défaut celle d'un objet du même genre et du même palier. */
function recipeOf(g: Sim, d: ItemDef): RecipeDef | null {
  const R = g.content.recipes, own = R.find(r => r.out.id === d.id); if (own) return own; const kind = kindOf(g, d); let b: RecipeDef | null = null, bv = 0;
  for (const r of R) { const o = g.content.items[r.out.id]; if (!o || r.out.qty !== 1 || o.tier > d.tier || (d.tool ? o.tool?.kind !== d.tool.kind : slotOf(o) !== slotOf(d) || !!o.tool)) continue; const v = 100 - (d.tier - o.tier) * 10 + (kindOf(g, o) === kind ? 5 : 0); if (v > bv) { bv = v; b = r; } }
  return b;
}
const RARE_RATE = [0, 0.03, 0.06, 0.1, 0.1];
/** Part des matériaux rendue : un cinquième au départ, jamais plus de la moitié. */
const rate = (g: Sim, s: ItemStack, r: RecipeDef) => Math.min(0.5, 0.2 + 0.2 * (profLevel(g, r.prof) - 1) / 29 + RARE_RATE[rank(s.rarity)]);
/** Où et comment se démantèle une pièce ; `why` : ce qui l'empêche. */
export function salvageInfo(g: Sim, s: ItemStack): SalvageInfo {
  const d = g.content.items[s.id], no = (why: string, station: SalvageInfo['station'] = 'main'): SalvageInfo => ({ station, rate: 0, why }); if (!isGear(d)) return no('Seuls les armes, armures, bijoux, sacs et outils se démantèlent.');
  const r = recipeOf(g, d); if (!r) return no('Personne ne sait comment cet objet est fait.');
  if (s.lock) return no('Objet protégé.', r.station); if (s.bought) return no('Acheté à un marchand : il se revend, mais ne se démantèle pas.', r.station);
  return { station: r.station, rate: rate(g, s, r), prof: r.prof, why: nearbyStations(g).includes(r.station) ? null : `Atelier requis : ${STN[r.station]}.` };
}
/** Quantités moyennes rendues par un lot, cumulées avant tout arrondi. `melting` : à la fonte, seuls les lingots reviennent. */
function yields(g: Sim, l: ItemStack[], melting = false): Map<string, number> {
  const m = new Map<string, number>(); for (const s of l) { const r = recipeOf(g, g.content.items[s.id]); if (r) for (const c of gradeCost(r, s.grade ?? 0)) if (!melting || isIngot(g, c.id)) m.set(c.id, (m.get(c.id) ?? 0) + c.qty * s.qty * (melting ? meltRate(g, s) : rate(g, s, r))); } return m;
}
const isIngot = (g: Sim, id: string) => g.content.items[id]?.icon.shape === 'ingot';
const EPS = 1e-9;
export function salvageYield(g: Sim, list: number[], melting = false): { id: string; min: number; max: number }[] {
  const l = list.map(i => g.state.player.inv[i]).filter((s): s is ItemStack => !!s && isGear(g.content.items[s.id])); return [...yields(g, l, melting)].map(([id, n]) => ({ id, min: Math.floor(n + EPS), max: Math.ceil(n - EPS) }));
}
/** Lot d'indices du sac ou d'un autre rangement, sans doublon ; null si l'un d'eux est vide. */
function pick(g: Sim, list: number[], bag: (ItemStack | null)[] = g.state.player.inv): ItemStack[] | null { const l = list.map(i => bag[i]); return new Set(list).size === list.length && l.every(s => !!s) ? l as ItemStack[] : null; }
export function salvage(g: Sim, list: number[]): Result {
  const p = g.state.player, l = pick(g, list); if (!list.length) return g.fail('Choisis au moins un objet.'); if (!l) return g.fail('Emplacement vide.');
  for (const s of l) { const w = salvageInfo(g, s).why; if (w) return g.fail(`${itemName(g, s)} : ${w}`); }
  const m = yields(g, l); for (const i of list) p.inv[i] = null;
  for (const s of l) { const r = recipeOf(g, g.content.items[s.id])!; if (r.prof) gainProf(g, r.prof, (3 + r.xp * 0.6 + (r.profLevel ?? 0)) * 0.2); }
  const got = recover(g, m);
  if (!got.length) { const id = [...m.keys()].sort((a, b) => g.content.items[a].value - g.content.items[b].value)[0]; give(g, makeStack(g, id, 1), true); got.push(`1 ${g.content.items[id].name.toLowerCase()}`); } // jamais rien : au moins le matériau le plus modeste
  g.sfx('break'); g.invChanged(); return { ok: true, msg: `Récupéré : ${got.join(', ')}.` };
}
/** Met au sac les quantités moyennes, la part entière à coup sûr et le reste au hasard ; dit ce qui est venu. */
function recover(g: Sim, m: Map<string, number>): string[] {
  const got: string[] = [];
  for (const [id, n] of m) { const q = Math.floor(n + EPS) + (n % 1 > EPS && n % 1 < 1 - EPS && g.rng.next() < n % 1 ? 1 : 0); if (!q) continue; give(g, makeStack(g, id, q), true); got.push(`${q} ${g.content.items[id].name.toLowerCase()}`); }
  return got;
}

// ---------- Fonte ----------
/** Part des lingots rendue : 20 points de plus qu'au démantèlement à même pratique, soit 70 % au plus. Le reste de la pièce brûle. */
const meltRate = (g: Sim, s: ItemStack) => Math.min(0.7, 0.4 + 0.2 * (profLevel(g, 'forge') - 1) / 29 + RARE_RATE[rank(s.rarity)]);
/** Ce que vaut une pièce au fourneau. Tissu et cuir, même cousus de métal, se démantèlent mais ne se fondent pas. */
export function meltInfo(g: Sim, s: ItemStack): MeltInfo {
  const d = g.content.items[s.id], r = isGear(d) ? recipeOf(g, d) : null, bars = r && r.prof !== 'couture' ? r.in.filter(c => isIngot(g, c.id)) : [];
  if (!bars.length) return { metal: null, rate: 0, why: "Cette pièce n'est pas en métal." };
  const metal = bars.reduce((a, b) => (b.qty > a.qty ? b : a)).id, why = s.lock ? 'Objet protégé.' : s.bought ? 'Acheté à un marchand : il se revend, mais ne se fond pas.' : nearbyStations(g).includes('fourneau') ? null : `Atelier requis : ${STN.fourneau}.`;
  return { metal, rate: meltRate(g, s), why };
}
export const meltYield = (g: Sim, list: number[]) => salvageYield(g, list, true);
/** Fond un lot de pièces en métal. Rien n'est garanti : une bague d'un seul lingot peut ne rien rendre, sinon fabriquer et fondre en boucle serait gratuit. */
export function melt(g: Sim, list: number[]): Result {
  const p = g.state.player, l = pick(g, list); if (!list.length) return g.fail('Choisis au moins un objet.'); if (!l) return g.fail('Emplacement vide.');
  for (const s of l) { const w = meltInfo(g, s).why; if (w) return g.fail(`${itemName(g, s)} : ${w}`); }
  const m = yields(g, l, true); for (const i of list) p.inv[i] = null;
  for (const s of l) { const r = recipeOf(g, g.content.items[s.id])!; gainProf(g, 'forge', (3 + r.xp * 0.6 + (r.profLevel ?? 0)) * 0.2); }
  const got = recover(g, m); g.sfx('craft'); g.invChanged(); return { ok: true, msg: got.length ? `Fondu : ${got.join(', ')}.` : 'Trop peu de métal : il est resté au fond du creuset.' };
}

// ---------- Fusion ----------
export const FUSE_N = 3;
/** Chance d'épique avec trois pièces rares, selon le nombre d'épiques parmi elles. */
const EPIC = [1 / 3, 5 / 9, 7 / 9, 1];
/** Artisan qui travaille ce genre de pièce. */
const fuseProf = (kind: string) => (kind === 'dos' || /^(tete|torse|jambes|pieds):(dex|int)$/.test(kind) ? 'couture' : 'forge');
// Partout ci-dessous, `npc` désigne l'artisan, qui prend dans le sac du joueur ; négatif, c'est moins le numéro d'un arsenal, dont l'armurier prend dans ses cases.
/** L'armurier de cet arsenal. Sans solde, il ne fusionne rien. */
export const armorer = (g: Sim, st: StructState | undefined): VillagerState | null => (st && isArsenal(g, st) ? g.state.world.villagers.find(v => v.job === st.sid && !v.unpaid) ?? null : null);
const arsenalAt = (g: Sim, npc: number): StructState | undefined => { const st = npc < 0 ? g.state.map.structs.find(s => s.sid === -npc) : undefined; return isArsenal(g, st) ? st : undefined; };
const NOBODY = "Personne ne tient l'arsenal : affectes-y un villageois.";
/** Cases où l'artisan prend les pièces, et où il pose la nouvelle. */
const bench = (g: Sim, npc: number): (ItemStack | null)[] => (npc < 0 ? arsenalAt(g, npc)?.items ?? [] : g.state.player.inv);
/** Pourquoi cet artisan refuse la pièce ; null s'il la prend. Un armurier travaille tous les genres, outils compris. */
export function fuseRefusal(g: Sim, npc: number, s: ItemStack): string | null {
  const n = g.state.map.npcs[npc], mine = npc < 0, prof = n && g.content.npcs[n.def]?.fuses, d = g.content.items[s.id]; if (mine ? !armorer(g, arsenalAt(g, npc)) : !prof) return mine ? NOBODY : "Cette personne n'est pas artisane.";
  if (!isGear(d) || !mine && !slotOf(d)) return "Cet objet ne se fusionne pas."; if (!mine && fuseProf(kindOf(g, d)) !== prof) return 'Ce n\'est pas son métier.';
  if (s.lock) return 'Objet protégé.'; if (s.rarity === 'unique') return 'Un objet légendaire ne se fusionne pas.'; const need = d.req?.level ?? reqLevel(g, s); if (need > g.state.player.level) return `Niveau ${need} requis.`; return null;
}
const root = (id: string) => id.replace(/_\d+$/, '');
/** Base de la pièce obtenue : au plus un palier au-dessus de la moyenne, jamais au-delà du niveau du joueur. La première pièce donne la forme. */
function fuseBase(g: Sim, l: ItemStack[]): ItemDef {
  const D = l.map(s => g.content.items[s.id]), kind = kindOf(g, D[0]), all = Object.values(g.content.items).filter(d => isGear(d) && kindOf(g, d) === kind); let t = 0; while (t + 1 < GEAR_LEVEL.length && (D[0].tool /* son propre niveau requis suffit, plus bas */ || GEAR_LEVEL[t + 1] <= g.state.player.level)) t++;
  t = Math.min(t, Math.floor(D.reduce((n, d) => n + d.tier, 0) / D.length) + 1);
  const fit = (d: ItemDef) => (root(d.id) === root(D[0].id) ? 0 : 4) + (d.loot ? 2 : 0) + (d.icon.form === D[0].icon.form ? 0 : 1);
  for (; t >= 0; t--) { const c = all.filter(d => d.tier === t && (d.equip?.reqLevel ?? d.req?.level ?? 1) <= g.state.player.level).sort((a, b) => fit(a) - fit(b) || (a.id < b.id ? -1 : 1)); if (c.length) return c[0]; }
  return D[0];
}
/** Un cran au-dessus de la plus faible des trois, rare au plus ; à partir de trois rares, une chance d'épique. */
function fuseRarities(l: ItemStack[], tier: number): { rarity: Rarity; chance: number }[] {
  const R = l.map(s => rank(s.rarity)), low = Math.min(...R); if (low < 2) return [{ rarity: RARITIES[low + 1].id, chance: 1 }];
  const e = tier < 2 ? 0 : EPIC[R.filter(r => r === 3).length]; return ([{ rarity: 'rare', chance: 1 - e }, { rarity: 'epique', chance: e }] as { rarity: Rarity; chance: number }[]).filter(x => x.chance > EPS);
}
/** Force d'un bonus sur sa pièce d'origine, de 0 à 1 (le meilleur tirage possible à sa rareté). */
function strength(g: Sim, s: ItemStack, mod: ModKey): number {
  const d = g.content.items[s.id], a = affixFor(g, d, mod), v = s.mods?.[mod] ?? 0; return a && v > 0 ? Math.min(1, v / (a.max * RARITY[s.rarity ?? 'commun'].power * growth(mod, a.tier, d.tier))) : 0;
}
let memo: { k: string; v: FusePlan } | null = null;
/** Ce que donnerait la fusion : base, raretés possibles, fourchette de puissance, prix, bonus à garder. Rien n'est modifié. */
export function fusePlan(g: Sim, npc: number, list: number[], keep: FuseKeep = {}): FusePlan | null {
  const l = pick(g, list, bench(g, npc)); if (!l || l.length !== FUSE_N || l.some(s => fuseRefusal(g, npc, s)) || new Set(l.map(s => kindOf(g, g.content.items[s.id]))).size > 1) return null; const p = g.state.player;
  const base = fuseBase(g, l), rar = fuseRarities(l, base.tier), up = climb(base.tier, p.level), quality = Math.round(Math.max(0.85, Math.min(1.25 + 0.12 * up, l.reduce((n, s) => n + (s.quality ?? 1), 0) / l.length + 0.05)) * 100) / 100;
  const mods = [...new Set(l.flatMap(s => Object.keys(s.mods ?? {}) as ModKey[]))].filter(m => !!affixFor(g, base, m) && affinity(base, m) > 0).map(mod => ({ mod, f: Math.max(...l.map(s => strength(g, s, mod))) })).filter(o => o.f > 0);
  const powers = rar.every(r => RARITY[r.rarity].powers > 0) ? [...new Set(l.flatMap(s => s.powers ?? []))].filter(id => !!g.content.powers[id]?.slots.includes(slotOf(base)!)) : [];
  const m = mods.find(o => o.mod === keep.mod), kept: Kept = m ? { mod: m } : keep.power && powers.includes(keep.power) ? { power: keep.power } : {};
  const k = JSON.stringify([base.id, rar, quality, p.level, kept, l]); let v = memo?.k === k ? memo.v : null;
  if (!v) {
    const rng = new Rng(strSeed(k)), rarities = rar.map(r => { const sc = Array.from({ length: 60 }, () => itemScore(g, forge(g, base, quality, r.rarity, kept, rng))).sort((a, b) => a - b); return { ...r, min: sc[3], max: sc[56] }; });
    const worth = rar.reduce((n, r) => n + r.chance * stackValue(g, forge(g, base, quality, r.rarity, kept, rng)), 0), sum = l.reduce((n, s) => n + stackValue(g, s), 0);
    v = { id: base.id, quality, rarities, cost: Math.max(1, Math.ceil(worth * 0.1 + 0.65 * Math.max(0, worth - sum))), best: Math.max(...l.map(s => itemScore(g, s))), mods: mods.map(o => ({ mod: o.mod, ...span(g, base, o, rar) })), powers, keep: kept.mod ? { mod: kept.mod.mod } : kept.power ? { power: kept.power } : {}, eternel: l.some(s => s.eternel) };
    memo = { k, v };
  }
  return v;
}
type Kept = { mod?: { mod: ModKey; f: number }; power?: string };
/** Valeur d'un bonus gardé, selon la rareté obtenue. */
const span = (g: Sim, d: ItemDef, o: { mod: ModKey; f: number }, rar: { rarity: Rarity }[]) => { const v = rar.map(r => addAffixes(g, makeStack(g, d.id), r.rarity, new Rng(1), climb(d.tier, g.state.player.level), { mod: o }).mods?.[o.mod] ?? 0); return { min: Math.min(...v), max: Math.max(...v) }; };
/** Un tirage de la pièce : le meilleur de trois, un par pièce donnée. Chacun respecte les plafonds du butin, la pièce ne peut donc pas les dépasser. */
function forge(g: Sim, d: ItemDef, quality: number, rarity: Rarity, kept: Kept, rng: Rng): ItemStack {
  const lv = g.state.player.level; let best: ItemStack | null = null, bv = -1;
  for (let k = 0; k < FUSE_N; k++) { const s = addAffixes(g, makeStack(g, d.id, 1, quality), rarity, rng, climb(d.tier, lv), kept), v = itemScore(g, s); if (v > bv) { bv = v; best = s; } }
  return setItemLevel(g, best!, lv);
}
/** Fond trois pièces du même genre en une, à la puissance annoncée par `fusePlan`. */
export function fuse(g: Sim, npc: number, list: number[], keep: FuseKeep = {}): Result & { item?: ItemStack } {
  const st = arsenalAt(g, npc), a = npc < 0 ? null : g.npcAt(npc), p = g.state.player, bag = bench(g, npc);
  if (a) { if (!a.ok) return a; if (!a.def.fuses) return g.fail("Cette personne n'est pas artisane."); } else if (!st || g.distStruct(st) > 6) return g.fail("L'arsenal est trop loin."); else if (!armorer(g, st)) return g.fail(NOBODY);
  const l = pick(g, list, bag); if (list.length !== FUSE_N) return g.fail(`Il faut ${FUSE_N} pièces.`); if (!l) return g.fail('Emplacement vide.');
  for (const s of l) { const w = fuseRefusal(g, npc, s); if (w) return g.fail(`${itemName(g, s)} : ${w}`); }
  const plan = fusePlan(g, npc, list, keep); if (!plan) return g.fail('Il faut trois pièces du même genre.'); if (p.gold < plan.cost) return g.fail(`Il te faut ${plan.cost} deniers.`);
  if (keep.mod !== plan.keep.mod || keep.power !== plan.keep.power) return g.fail('Ce bonus ne peut pas être gardé.');
  const d = g.content.items[plan.id], m = plan.keep.mod, kept: Kept = m ? { mod: { mod: m, f: Math.max(...l.map(s => strength(g, s, m))) } } : { power: plan.keep.power }; let roll = g.rng.next(), r = plan.rarities[plan.rarities.length - 1]; for (const x of plan.rarities) { if (roll < x.chance) { r = x; break; } roll -= x.chance; }
  let item = forge(g, d, plan.quality, r.rarity, kept, g.rng); for (let k = 0; k < 200; k++) { const n = itemScore(g, item); if (n >= r.min && n <= r.max) break; item = forge(g, d, plan.quality, r.rarity, kept, g.rng); } // la fourchette annoncée est tenue
  if (l.some(s => s.bought)) item.bought = true; if (plan.eternel) item.eternel = true;
  p.gold -= plan.cost; for (const i of list) bag[i] = null; item.got = g.nextId(); bag[Math.min(...list)] = item; if (a?.ok) g.addRep(a.settlement, plan.cost / 250, true); g.sfx('craft'); g.invChanged(); return { ok: true, msg: `Obtenu : ${itemName(g, item)}, puissance ${itemScore(g, item)}.`, item };
}
