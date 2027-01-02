/** Sac, équipement, objets, butin aléatoire, conteneurs. */
import type { EquipSlot, ItemDef, ItemStack, ModKey, Rarity, RepairNeeds, Result, StationId, StatMods, StructState } from '../core/types';
import { GEAR_LEVEL, CHEST_NAME, WORK_RADIUS, tierFor } from '../core/types';
import { RARITY, affinity, lineOf, rank } from '../core/rarity';
import type { Sim } from './game';
import { Rng, strSeed } from './rng';
import type { Dr } from './grid';
import { gainXp, itemMods } from './stats';
import { blast } from './dynamite';
import { plantSeed } from './build';
import { hold } from './bar';
import { fireShot, toolLock } from './combat';
import { INV_SIZE, TOOL_KINDS, type ToolKind, type WornSlot } from '../core/types';
import { growth, reqLevel, setItemLevel, span } from './itemlevel';
import { stationsFor } from './craft';
import { itemScore } from './score';
import { CATS, type SortKey } from '../core/tri';

export { INV_SIZE }; export const CRAFT_RADIUS = 12;
type Bag = (ItemStack | null)[];
/** Ajuste le nombre de cases au sac porté. Rien n'est jamais perdu : une pile sans place garde sa case en trop. */
export function fitInv(inv: Bag, n: number) {
  while (inv.length < n) inv.push(null);
  while (inv.length > n) { const s = inv[inv.length - 1]; if (s) { const f = inv.indexOf(null); if (f < 0) return; inv[f] = s; } inv.pop(); }
}
const plain = (s: ItemStack) => s.dur === undefined && !s.rarity && !s.mods && !s.name && !s.lock && (s.quality === undefined || s.quality === 1);
const same = (a: ItemStack, b: ItemStack) => a.id === b.id && plain(a) && plain(b);
export const slotOf = (d: ItemDef | undefined): EquipSlot | null => d?.equip?.slot ?? (d?.weapon ? 'arme' : null);

export function makeStack(g: Sim, id: string, qty = 1, quality?: number): ItemStack {
  const d = g.content.items[id], s: ItemStack = { id, qty }; if (!d) return s;
  if (d.durability) s.dur = d.durability;
  if (quality !== undefined && slotOf(d)) s.quality = Math.round(Math.max(0.6, Math.min(1.6, quality)) * 100) / 100;
  return s;
}
/** Du plus ancien au plus récent, pour déplacer un lot sans mélanger son ordre d'arrivée. */
export const byArrival = (a: ItemStack, b: ItemStack) => (a.got ?? 0) - (b.got ?? 0);
/** Ajoute à un conteneur ; renvoie la quantité qui n'a pas trouvé de place. L'arrivée est datée, la pile complétée aussi ; `keep` : simple rangement ou essai, chaque pile garde sa date. `pile` : taille des piles si le conteneur impose la sienne. Vers un rangement, passer par `store`. */
export function addTo(g: Sim, bag: Bag, s: ItemStack, keep = false, pile = 0): number {
  const max = plain(s) ? Math.max(1, pile || (g.content.items[s.id]?.stack ?? 1)) : 1, got = keep ? s.got : g.nextId(); let left = s.qty;
  if (max > 1) for (const b of bag) if (b && left > 0 && b.qty < max && same(b, s)) { const n = Math.min(left, max - b.qty); b.qty += n; left -= n; if (got) b.got = Math.max(b.got ?? 0, got); }
  for (let i = 0; i < bag.length && left > 0; i++) if (!bag[i]) { const n = Math.min(left, max); bag[i] = { ...s, qty: n, ...(got ? { got } : {}), ...(s.mods ? { mods: { ...s.mods } } : {}), ...(s.powers ? { powers: [...s.powers] } : {}) }; left -= n; }
  return left;
}
const pileOf = (g: Sim, st: StructState) => g.content.builds[st.def]?.pile ?? 0;
export const isArsenal = (g: Sim, st: StructState | undefined) => !!st && !!g.content.builds[st.def]?.arsenal;
/** Un entrepôt ne prend que ressources et consommables ; un arsenal, tout le reste : armes, armures, bijoux, sacs et outils. Un coffre prend tout. */
export const accepts = (g: Sim, st: StructState, id: string) => { const d = g.content.items[id], gear = !!d && d.cat !== 'quete' && (!!slotOf(d) || !!d.tool); return isArsenal(g, st) ? gear : !pileOf(g, st) || !!d && !slotOf(d) && !d.tool; };
/** Comme `addTo`, vers un rangement et selon ses règles. `bag` : une copie de ses cases, pour un essai. */
export const store = (g: Sim, st: StructState, s: ItemStack, keep = false, bag: Bag = st.items!): number => (accepts(g, st, s.id) ? addTo(g, bag, s, keep, pileOf(g, st)) : s.qty);
export function countIn(bag: Bag, id: string): number { let n = 0; for (const s of bag) if (s?.id === id) n += s.qty; return n; }
export function takeFrom(bag: Bag, id: string, qty: number): number {
  let left = qty; for (let i = bag.length - 1; i >= 0 && left > 0; i--) { const s = bag[i]; if (s?.id !== id) continue; const n = Math.min(left, s.qty); s.qty -= n; left -= n; if (s.qty <= 0) bag[i] = null; }
  return qty - left;
}
/** Donne au joueur ; le surplus tombe au sol. `keep` : l'objet était déjà porté, ce n'est pas une nouveauté. */
export function give(g: Sim, s: ItemStack, quiet = false, keep = false): void {
  const p = g.state.player, left = addTo(g, p.inv, s, keep), got = s.qty - left;
  if (got > 0 && !quiet) g.emit({ type: 'gain', n: got, label: itemName(g, s), color: '#f3e2b3' });
  if (left > 0) { dropAt(g, p.x, p.y, { ...s, qty: left }, true); g.toast('Ton sac est plein : le surplus est posé au sol.', 'mauvais'); }
  if (got > 0 && s.rarity && s.rarity !== 'commun' && !quiet) g.toast(`Obtenu : ${itemName(g, s)}.`, 'bon', s);
  g.invChanged();
}
export function dropAt(g: Sim, x: number, y: number, item: ItemStack | null, noAuto = false, gold?: number, bag?: ItemStack[]) {
  const a = g.rng.next() * 6.28, r = bag ? 0 : 0.25 + g.rng.next() * 0.4; let dx = x + Math.cos(a) * r, dy = y + Math.sin(a) * r;
  if (g.ix.blocked(Math.floor(dx), Math.floor(dy))) { dx = x; dy = y; }
  const d: Dr = { did: g.nextId(), x: dx, y: dy, item, t: 0 }; if (gold) d.gold = gold; if (noAuto) d.noAuto = true; if (bag) d.bag = bag;
  g.state.map.drops.push(d);
}

export function chestsNear(g: Sim, x: number, y: number, r: number): StructState[] {
  return g.state.map.structs.filter(s => s.items && Math.hypot(s.x + 0.5 - x, s.y + 0.5 - y) <= r);
}
/** Écart entre deux emprises, bord à bord, en tuiles. */
export const rectGap = (ax: number, ay: number, aw: number, ah: number, bx: number, by: number, bw: number, bh: number) => Math.hypot(Math.max(bx - ax - aw, 0, ax - bx - bw), Math.max(by - ay - ah, 0, ay - by - bh));
/** Rangements rattachés à un atelier : le sien, et tous ceux à moins de 10 tuiles. */
export function chestsOf(g: Sim, st: StructState): StructState[] {
  const B = g.content.builds, d = B[st.def]; return g.state.map.structs.filter(s => s.items && rectGap(st.x, st.y, d.w, d.h, s.x, s.y, B[s.def].w, B[s.def].h) <= WORK_RADIUS);
}
/** Rangements où puiser : ceux des ateliers à portée pour une recette d'atelier, ceux autour du joueur sinon. */
export function stores(g: Sim, station: StationId = 'main'): StructState[] {
  const p = g.state.player; if (station === 'main' || !g.atHome) return chestsNear(g, p.x, p.y, CRAFT_RADIUS);
  return [...new Set(stationsFor(g, station).flatMap(s => chestsOf(g, s)))];
}
export function availCount(g: Sim, id: string, from = stores(g)): number { let n = countIn(g.state.player.inv, id); for (const s of from) n += countIn(s.items!, id); return n; }
export function takeAvail(g: Sim, id: string, qty: number, from = stores(g)) {
  let left = qty - takeFrom(g.state.player.inv, id, qty); for (const s of from) { if (left <= 0) break; left -= takeFrom(s.items!, id, left); }
}

export function itemName(g: Sim, s: ItemStack): string { return s.name ?? g.content.items[s.id]?.name ?? s.id; }

export function stackValue(g: Sim, s: ItemStack): number {
  const d = g.content.items[s.id]; if (!d) return 0; const wear = d.durability && s.dur !== undefined ? 0.4 + 0.6 * (s.dur / d.durability) : 1;
  return d.value * RARITY[s.rarity ?? 'commun'].value * (s.quality ?? 1) * wear;
}

/** Pièce d'équipement aléatoire pour un niveau donné. Entre deux paliers, la même base sort meilleure : qualité et bonus suivent le niveau. */
export function genGear(g: Sim, level: number, rng: Rng, minRarity: Rarity = 'commun', luck = 0): ItemStack | null {
  const c = g.content, t = tierFor(level), low = t > 5 ? t - 1 : t - 2;
  const bases = Object.values(c.items).filter(d => (slotOf(d) || d.tool) && d.cat !== 'quete' && d.tier <= t && d.tier >= low); if (!bases.length) return null;
  const kind = (d: ItemDef) => (d.tool ? 'outil' : slotOf(d)!), W: Record<string, number> = { arme: 34, bouclier: 9, tete: 11, torse: 12, jambes: 11, pieds: 11, anneau: 5, amulette: 4, dos: 7, outil: 8 }, kinds = [...new Set(bases.map(kind))], k0 = rng.weighted(kinds.map(k => ({ k, weight: W[k] ?? 1 })))!.k, pool0 = bases.filter(d => kind(d) === k0);
  // l'arme penche une fois sur trois vers une famille apprise par le joueur
  const mine = k0 === 'arme' && rng.next() < 0.34 ? pool0.filter(d => g.state.player.arms.some(a => c.weapons[a].shapes.includes(d.icon.shape))) : [], base = rng.weighted((mine.length ? mine : pool0).map(d => ({ d, weight: d.tier === t ? 4 : d.tier === t - 1 ? 2 : 1 })))!.d;
  const roll = rng.next() - luck; let rarity: Rarity = roll < 0.02 ? 'unique' : roll < 0.05 && t >= 2 ? 'epique' : roll < 0.15 ? 'rare' : roll < 0.45 ? 'magique' : 'commun'; if (rank(rarity) < rank(minRarity)) rarity = minRarity;
  if (rarity === 'unique') { const u = Object.values(c.uniques).filter(u => c.items[u.base] && c.items[u.base].tier <= t && c.items[u.base].tier >= Math.min(5, t - 2)); if (u.length && !base.tool) return makeUnique(g, rng.pick(u).id, level); rarity = 'rare'; }
  const up = climb(base.tier, level); return setItemLevel(g, addAffixes(g, makeStack(g, base.id, 1, rng.range(0.85, 1.25) + 0.12 * up), rarity, rng, up), level);
}
/** Position d'un niveau entre un palier et le suivant, de 0 à 1. */
export const climb = (tier: number, level: number) => { const n = span(tier); return n > 0 ? Math.max(0, Math.min(1, (level - GEAR_LEVEL[tier]) / n)) : 0; };
/** Bonus possibles sur une base : chacun existe en plusieurs forces, seule la meilleure permise par le palier reste en lice. */
const affixesOf = (g: Sim, d: ItemDef) => { const slot = slotOf(d), all = g.content.affixes.filter(a => a.slots.includes(slot!) && a.tier <= d.tier); return all.filter(a => !all.some(b => b.mod === a.mod && b.tier > a.tier)); };
export const affixFor = (g: Sim, d: ItemDef, mod: ModKey) => affixesOf(g, d).find(a => a.mod === mod);
/** Donne à un objet sa rareté : bonus dans sa lignée, à l'échelle de son palier, puis capacités. `keep` : bonus ou capacité imposé par une fusion. Règles : core/rarity.ts. */
export function addAffixes(g: Sim, s: ItemStack, rarity: Rarity, rng: Rng, up = 0, keep: { mod?: { mod: ModKey; f: number /* force, de 0 à 1 */ }; power?: string } = {}): ItemStack {
  const d = g.content.items[s.id], R = RARITY[rarity], t = d.tier; if (rarity === 'commun' || rarity === 'unique') return s;
  if (d.tool) { s.rarity = rarity; s.mods = { harvestPct: Math.round((rng.int(6, 10) + t * 3) * (1 + rank(rarity) * 0.25) * R.power) }; s.powers = rollPowers(g, d, R.powers, rng); s.name = `${d.name} ${rarity === 'epique' ? 'du Maître-Récolteur' : 'du Moissonneur'}`; return s; }
  const pool = affixesOf(g, d).map(a => ({ a, weight: affinity(d, a.mod) })).filter(q => q.weight > 0);
  const n = rng.int(R.affixes[0], R.affixes[1]), mods: StatMods = {}, used = new Set<ModKey>(), cap = rarity === 'epique' ? 3 : rarity === 'rare' ? 2 : 1; let pre = '', suf = '', np = 0, ns = 0;
  const first = keep.mod && pool.find(q => q.a.mod === keep.mod!.mod);
  for (let k = 0; k < 80 && np + ns < n && pool.length; k++) {
    const fixed = k === 0 && first, { a } = fixed || rng.weighted(pool)!; if (used.has(a.mod) || (a.kind === 'prefixe' ? np : ns) >= cap) continue;
    if (a.kind === 'prefixe') { np++; pre ||= a.name; } else { ns++; suf ||= a.name; }
    const v = (fixed ? Math.max(a.min, a.max * Math.min(1, keep.mod!.f)) : rng.range(a.min, a.max)) * R.power * growth(a.mod, a.tier, t) * (1 + 0.3 * up); used.add(a.mod); mods[a.mod] = Number.isInteger(a.min) && Number.isInteger(a.max) ? Math.max(1, Math.round(v)) : Math.round(v * 10) / 10;
  }
  if (!used.size) return s;
  if (pre && /^\S+s\b/.test(d.name) && !/[sx]$/.test(pre)) pre += 's'; // bottes solides, braies souples
  s.rarity = rarity; s.mods = mods; const w = rollPowers(g, d, R.powers, rng, mods, keep.power); if (w.length) s.powers = w; s.name = [d.name, pre, suf].filter(Boolean).join(' '); return s;
}
/** Capacités tirées au sort selon l'emplacement et la lignée ; à partir de deux, la première est active si l'emplacement le permet. Une arme ou un bouclier porte déjà la compétence de sa famille : une seule de plus, attirée par ses bonus. */
export function rollPowers(g: Sim, d: ItemDef, n: number, rng: Rng, mods: StatMods = {}, keep?: string): string[] {
  const arm = !!d.weapon || slotOf(d) === 'bouclier'; if (arm) n = Math.min(1, n);
  const slot = d.tool ? 'outil' : slotOf(d)!, line = lineOf(d), pool = Object.values(g.content.powers).filter(q => q.slots.includes(slot) && (!q.line || !line || q.line.includes(line))), out: string[] = keep && n > 0 ? [keep] : [], actif = () => out.some(id => g.content.powers[id].kind === 'actif');
  while (out.length < n) { const l = pool.filter(q => !out.includes(q.id) && (n < 2 || q.kind === 'actif' === !actif())), m = l.length ? l : pool.filter(q => !out.includes(q.id) && (n < 2 || q.kind !== 'actif')); if (!m.length) break; out.push(arm ? rng.weighted(m.map(q => ({ q, weight: 1 + 5 * (q.likes ?? []).filter(k => (mods[k] ?? 0) > 0).length })))!.q.id : rng.pick(m).id); } return out;
}
/** Objet unique. Trouvé plus haut que son palier d'origine, il est refondu sur la base du niveau et ses bonus grandissent : il ne se démode pas. */
export function makeUnique(g: Sim, uid: string, level = 0): ItemStack {
  const u = g.content.uniques[uid], d0 = g.content.items[u.base], t = Math.max(d0.tier, tierFor(level)); let d = d0;
  if (t > d0.tier) d = Object.values(g.content.items).filter(o => o.tier === t && !o.tool && slotOf(o) === slotOf(d0) && o.icon.shape === d0.icon.shape && lineOf(o) === lineOf(d0)).sort((a, b) => Number(!!a.loot) - Number(!!b.loot) || Number(a.icon.form !== d0.icon.form) - Number(b.icon.form !== d0.icon.form))[0] ?? d0;
  const s = makeStack(g, d.id, 1, 1.15); s.rarity = 'unique'; s.name = u.name; s.mods = {}; for (const k in u.mods) { const v = u.mods[k as ModKey]!; s.mods[k as ModKey] = v > 0 ? Math.round(v * growth(k, d0.tier, d.tier) * 10) / 10 : v; } if (u.powers) s.powers = [...u.powers]; return setItemLevel(g, s, Math.max(level, g.state.player.level));
}
/** Objets rares et uniques d'avant les capacités : chacun reçoit la sienne, toujours la même pour un même objet. */
export function giftOld(g: Sim, s: ItemStack | null | undefined) {
  if (s && !g.state.flags.niveaux60 && !s.lvl && g.content.items[s.id]?.tier === 6 && g.content.items[s.id].equip) s.lvl = 27; // le palier des anciens est passé de 27 à 30
  if (!s || s.powers || rank(s.rarity) < 2) return; const d = g.content.items[s.id]; if (!d) return; const u = Object.values(g.content.uniques).find(u => u.name === s.name); if (u && s.rarity === 'unique') { if (u.powers) s.powers = [...u.powers]; return; }
  s.powers = rollPowers(g, d, 1, new Rng(strSeed(s.id + JSON.stringify(s.mods ?? {}), 7)), s.mods);
}
/**
 * Parties d'avant l'arme indestructible : retrouve celle que Mahaut a donnée, où qu'elle soit rangée, et la remet à neuf.
 * Elle n'a ni qualité ni bonus, ce qui la distingue des pièces fabriquées, achetées ou trouvées. Vendue ou déjà fondue, rien ne la signale plus.
 */
export function giftMahaut(g: Sim): ItemStack | null {
  const s = g.state, p = s.player, id = p.weapon && g.content.weapons[p.weapon]?.start[0]?.id; if (!id || s.flags.armeMahaut) return null;
  const maps = [s.world, s.logis], all = [p.equip.arme, p.equip.bouclier, ...p.inv, ...maps.flatMap(m => m.structs.flatMap(q => [...(q.items ?? []), ...(q.kits ?? []).flatMap(k => Object.values(k ?? {}))])), ...maps.flatMap(m => m.drops.map(q => q.item))];
  const it = all.find(q => q?.id === id && q.quality === undefined && !q.rarity && !q.mods && !q.grade && !q.bought); if (!it) return null;
  it.eternel = true; it.dur = g.content.items[id].durability; s.flags.armeMahaut = true; return it;
}

// ---------- API ----------
export function moveItem(g: Sim, from: number, to: number) {
  const inv = g.state.player.inv; if (from === to || from < 0 || to < 0 || from >= inv.length || to >= inv.length) return; const a = inv[from], b = inv[to]; if (!a) return;
  const max = g.content.items[a.id]?.stack ?? 1;
  if (b && same(a, b) && b.qty < max) { const n = Math.min(a.qty, max - b.qty); b.qty += n; a.qty -= n; if (a.got) b.got = Math.max(b.got ?? 0, a.got); if (!a.qty) inv[from] = null; } else { inv[to] = a; inv[from] = b; }
  g.invChanged();
}
export function splitItem(g: Sim, i: number): Result {
  const inv = g.state.player.inv, s = inv[i]; if (!s || s.qty < 2) return g.fail('Rien à séparer.'); const f = inv.indexOf(null); if (f < 0) return g.fail('Ton sac est plein.');
  const n = Math.floor(s.qty / 2); s.qty -= n; inv[f] = { ...s, qty: n }; g.invChanged(); return { ok: true };
}
export function dropItem(g: Sim, i: number, qty?: number): Result {
  const p = g.state.player, s = p.inv[i]; if (!s) return g.fail('Emplacement vide.'); if (g.content.items[s.id]?.cat === 'quete') return g.fail('Cet objet est trop précieux pour être abandonné.'); if (s.lock) return g.fail(`${itemName(g, s)} : objet protégé. Retire d'abord la protection.`);
  const n = Math.max(1, Math.min(s.qty, Math.floor(qty ?? s.qty))); dropAt(g, p.x, p.y, { ...s, qty: n }, true); s.qty -= n; if (s.qty <= 0) p.inv[i] = null; g.invChanged(); return { ok: true };
}
type Order = (a: ItemStack, b: ItemStack) => number;
function orderBy(g: Sim, by: SortKey): Order {
  const I = g.content.items, C: string[] = CATS, nom: Order = (a, b) => itemName(g, a).localeCompare(itemName(g, b), 'fr') || b.qty - a.qty, score = new Map<ItemStack, number>(), pts = (s: ItemStack) => { let n = score.get(s); if (n === undefined) score.set(s, n = itemScore(g, s)); return n; };
  if (by === 'recent') return (a, b) => byArrival(b, a); // sans date : derrière, dans l'ordre où ils sont
  if (by === 'nom') return nom; if (by === 'nomInverse') return (a, b) => itemName(g, b).localeCompare(itemName(g, a), 'fr') || b.qty - a.qty;
  // ce qui n'a pas de puissance reste derrière, dans les deux sens
  if (by === 'puissance') return (a, b) => pts(b) - pts(a) || nom(a, b); if (by === 'puissanceInverse') return (a, b) => Number(!pts(a)) - Number(!pts(b)) || pts(a) - pts(b) || nom(a, b);
  if (by === 'rarete') return (a, b) => rank(b.rarity) - rank(a.rarity) || pts(b) - pts(a) || nom(a, b); if (by === 'quantite') return (a, b) => b.qty - a.qty || nom(a, b);
  if (by === 'poids') { const kg = (s: ItemStack) => (I[s.id]?.weight ?? 0) * s.qty; return (a, b) => kg(b) - kg(a) || nom(a, b); } // toute la pile
  return (a, b) => { const x = I[a.id], y = I[b.id]; return C.indexOf(x?.cat ?? '') - C.indexOf(y?.cat ?? '') || (y?.tier ?? 0) - (x?.tier ?? 0) || a.id.localeCompare(b.id) || b.qty - a.qty; };
}
/** Range des cases : piles regroupées, puis triées, cases vides à la fin. Rien n'est jamais perdu : si le regroupement déborde, les piles restent telles quelles. */
function sorted(g: Sim, bag: Bag, by: SortKey, pile = 0): Bag {
  const all = bag.filter((s): s is ItemStack => !!s), out: Bag = new Array(bag.length).fill(null); let left = 0;
  for (const s of all) left += addTo(g, out, s, true, pile);
  const l = (left ? all : out.filter((s): s is ItemStack => !!s)).sort(orderBy(g, by)); return bag.map((_, i) => l[i] ?? null);
}
/** Trie tout ce que porte le joueur : les cases du sac d'abord, car leur contenu pèse moins, puis l'inventaire de base. Sans autre choix, les piles les plus lourdes en tête : le sac les allège. Sans sac, l'inventaire de base seul. */
export function sortInv(g: Sim, by: SortKey = 'poids') {
  const p = g.state.player, l = sorted(g, p.inv, by), n = Math.max(0, Math.min(Math.floor(p.derived.sac), l.length - INV_SIZE));
  p.inv = [...l.slice(n, n + INV_SIZE), ...l.slice(0, n), ...l.slice(n + INV_SIZE)]; g.invChanged(); // les cases en trop (voir fitInv) restent au bout
}
/** Trie un seul espace, sans toucher aux autres : l'inventaire de base, le sac porté ou un rangement (son numéro). */
export function sortSpace(g: Sim, space: 'base' | 'sac' | number, by: SortKey): Result {
  const p = g.state.player;
  if (typeof space === 'number') { const st = g.state.map.structs.find(s => s.sid === space); if (!st?.items) return g.fail("Ce n'est pas un coffre."); if (g.distStruct(st) > 6) return g.fail(`${boxName(g, st)} est trop loin.`); st.items = sorted(g, st.items, by, pileOf(g, st)); }
  else { const a = p.inv.slice(0, INV_SIZE), b = p.inv.slice(INV_SIZE); p.inv = space === 'base' ? [...sorted(g, a, by), ...b] : [...a, ...sorted(g, b, by)]; }
  g.invChanged(); return { ok: true };
}
const ATTR_NAME: Record<string, string> = { str: 'de Force', dex: 'de Dextérité', int: "d'Intelligence", vit: 'de Vitalité', spi: "d'Esprit" };
/** L'arsenal `sid`, s'il est à portée ; sinon, la raison. */
function arsenalNear(g: Sim, sid: number): StructState | string { const st = g.state.map.structs.find(s => s.sid === sid); return !st?.items || !isArsenal(g, st) ? "Ce n'est pas un arsenal." : g.distStruct(st) > 6 ? "L'arsenal est trop loin." : st; }
/** Équipe un objet du sac, ou de l'arsenal `sid` : ce qu'il remplace retourne d'où il vient. Une arme à une main va en main 1, ou en main 2 si on le demande ; un bouclier, toujours en main 2. */
export function equipItem(g: Sim, i: number, hand: 1 | 2 = 1, sid?: number): Result {
  const at = sid === undefined ? null : arsenalNear(g, sid); if (typeof at === 'string') return g.fail(at);
  const p = g.state.player, src = at ? at.items! : p.inv, s = src[i], back = (o: ItemStack) => { if (at && !store(g, at, o)) return; give(g, o, true, true); }; if (!s) return g.fail('Emplacement vide.'); const d = g.content.items[s.id]; let slot = slotOf(d);
  if (d?.tool) { const k = d.tool.kind, lock = toolLock(g, s.id), old = p.tools[k] ?? null; if (lock) return g.fail(`${d.name} : il te faut ${lock}.`); p.tools[k] = s; src[i] = old; if (at && old) old.got = g.nextId(); if (old && p.held === old.id) p.held = s.id; g.sfx('open'); g.invChanged(); return { ok: true }; }
  if (!d || !slot) return g.fail("Cet objet ne s'équipe pas.");
  if (d.equip && p.level < reqLevel(g, s)) return g.fail(`Niveau ${reqLevel(g, s)} requis.`);
  for (const k in d.equip?.reqAttr) { const need = d.equip!.reqAttr![k as 'str']!; if (p.derived[k as 'str'] < need) return g.fail(`Il faut ${need} points ${ATTR_NAME[k]}.`); }
  if (slot === 'arme' && hand === 2) { if (d.weapon?.twoHanded) return g.fail(`${d.name} se tient à deux mains : elle va en main 1 et occupe aussi la main 2.`); slot = 'bouclier'; }
  const w = p.equip.arme; if (slot === 'bouclier' && w && g.content.items[w.id]?.weapon?.twoHanded) return g.fail(`${itemName(g, w)} occupe tes deux mains : la main 2 n'est pas disponible.`);
  const other: EquipSlot | null = slot === 'arme' && d.weapon?.twoHanded && p.equip.bouclier ? 'bouclier' : null;
  if (other && p.equip[slot] && !src.includes(null)) return g.fail(at ? "L'arsenal est plein." : 'Ton sac est plein.');
  if (slot === 'dos') { const n = INV_SIZE + Math.floor((itemMods(d, s).sac ?? 0) + bagBonus(g)) - p.inv.filter(Boolean).length + (at || p.equip.dos ? 0 : 1); if (n < 0) return g.fail(`${itemName(g, s)} : trop petit pour tout reprendre. Libère d'abord ${-n} case${n < -1 ? 's' : ''}.`); }
  const old = p.equip[slot] ?? null; p.equip[slot] = s.qty > 1 ? { ...s, qty: 1 } : s;
  if (s.qty > 1) { s.qty--; if (old) back(old); } else { src[i] = old; if (at && old) old.got = g.nextId(); }
  if (other) { const o = p.equip[other]!; delete p.equip[other]; back(o); }
  if (slotOf(d) === 'arme' || slot === 'bouclier') p.held = null; // l'arme choisie se voit en main à la place de l'outil
  g.sfx('open'); g.invChanged(); return { ok: true };
}
/** Au chargement : une arme devenue à deux mains rend ce que tenait la main 2, au joueur comme à ses gardes. Sac plein : la pièce garde une case en trop (voir fitInv), rien n'est perdu. */
export function freeHands(g: Sim) {
  const p = g.state.player, two = (s: ItemStack | undefined) => !!s && !!g.content.items[s.id]?.weapon?.twoHanded, back: string[] = [];
  const free = (e: { arme?: ItemStack; bouclier?: ItemStack }) => { const s = e.bouclier; if (!s || !two(e.arme)) return; delete e.bouclier; const i = p.inv.indexOf(null); if (i < 0) p.inv.push(s); else p.inv[i] = s; s.got = g.nextId(); back.push(itemName(g, s)); };
  free(p.equip); for (const st of g.state.world.structs) for (const k of st.kits ?? []) free(k);
  if (back.length) { g.recalc(); g.note = [g.note, `Le bâton se tient maintenant à deux mains, comme les arcs. Rendu à ton sac : ${back.join(', ')}.`].filter(Boolean).join(' '); }
}
/** Échange les deux mains, quand les deux objets s'y prêtent. */
export function swapHands(g: Sim): Result {
  const p = g.state.player, a = p.equip.arme, b = p.equip.bouclier, one = (s: ItemStack | undefined) => !s || (!!g.content.items[s.id]?.weapon && !g.content.items[s.id].weapon!.twoHanded); if (!a && !b) return g.fail('Tes mains sont vides.');
  if (!one(a) || !one(b)) return g.fail('Seules deux armes à une main peuvent changer de main.'); delete p.equip.arme; delete p.equip.bouclier; if (b) p.equip.arme = b; if (a) p.equip.bouclier = a; g.sfx('open'); g.invChanged(); return { ok: true };
}
/** Cases qui ne viennent pas du sac porté lui-même. */
const bagBonus = (g: Sim) => { const p = g.state.player, s = p.equip.dos; return Math.floor(p.derived.sac - (s ? itemMods(g.content.items[s.id], s).sac ?? 0 : 0)); };
const isTool = (k: WornSlot): k is ToolKind => (TOOL_KINDS as readonly string[]).includes(k);
export const worn = (g: Sim, k: WornSlot) => { const p = g.state.player; return isTool(k) ? p.tools[k] : p.equip[k]; };
/** Retire une pièce portée : vers le sac, ou droit dans l'arsenal `sid`. */
export function unequip(g: Sim, slot: WornSlot, sid?: number): Result {
  const at = sid === undefined ? null : arsenalNear(g, sid); if (typeof at === 'string') return g.fail(at);
  const p = g.state.player, s = worn(g, slot); if (!s) return g.fail('Rien à retirer.'); if (slot === 'dos') { const n = p.inv.filter(Boolean).length + (at ? 0 : 1) - INV_SIZE - bagBonus(g); if (n > 0) return g.fail(`Sans ce sac, tout ne tient pas : libère d'abord ${n} case${n > 1 ? 's' : ''}.`); } if (at) { if (store(g, at, s)) return g.fail("L'arsenal est plein."); } else { const f = p.inv.indexOf(null); if (f < 0) return g.fail('Ton sac est plein.'); p.inv[f] = s; }
  if (isTool(slot)) delete p.tools[slot]; else delete p.equip[slot]; g.invChanged(); return { ok: true };
}
export function useItem(g: Sim, i: number): Result {
  const p = g.state.player, s = p.inv[i]; if (!s) return g.fail('Emplacement vide.'); const d = g.content.items[s.id]; if (!d) return g.fail('Objet inconnu.');
  if (g.state.over) return g.fail('Tu es à terre.');
  if (slotOf(d) && !d.use && !d.tool) return equipItem(g, i);
  if (d.tool) return hold(g, s.id);
  if (d.seed) return plantSeed(g, d.id);
  if (d.shot) return fireShot(g, d.id);
  if (d.blast) return blast(g, i);
  const u = d.use; if (!u) return g.fail("Cet objet ne s'utilise pas directement."); if (g.avant) return g.fail('Ni potion ni vivres pendant un duel.');
  const rien = !u.xp && !u.learnRecipe && !u.buff && !(['hunger', 'thirst', 'warmth'] as const).some(k => (u[k] ?? 0) > 0 && p[k] < 99.5) && !((u.hp ?? 0) > 0 && p.hp < p.hpMax - 0.5) && !((u.mana ?? 0) > 0 && p.mana < p.derived.manaMax - 0.5) && !((u.stamina ?? 0) > 0 && p.stamina < p.derived.staMax - 0.5) && !u.cure?.some(c => p.statuses.some(t => t.id === c));
  if (rien) return g.fail(u.hp && !u.hunger ? `Tu es en pleine vie : garde ${d.name.toLowerCase()} pour plus tard.` : `${d.name} : tu n'en as pas besoin pour l'instant.`);
  if (u.xp && g.arena) return g.fail(`L'arène ne donne aucune expérience : garde « ${d.name} » pour la sortie.`);
  if (u.learnRecipe) {
    if (p.recipes.includes(u.learnRecipe)) return g.fail('Tu connais déjà cette recette.');
    g.learnRecipe(u.learnRecipe);
  }
  const up = (k: 'hunger' | 'thirst' | 'warmth', v?: number) => { if (v) p[k] = Math.max(0, Math.min(100, p[k] + v)); };
  up('hunger', u.hunger); up('thirst', u.thirst); up('warmth', u.warmth);
  if (u.hp) g.healPlayer(u.hp); if (u.mana) p.mana = Math.max(0, Math.min(p.derived.manaMax, p.mana + u.mana)); if (u.stamina) p.stamina = Math.max(0, Math.min(p.derived.staMax, p.stamina + u.stamina));
  if (u.cure) p.statuses = p.statuses.filter(t => !u.cure!.includes(t.id));
  if (u.buff) g.addBuff({ name: u.buff.name, t: u.buff.duration, duration: u.buff.duration, mods: u.buff.mods });
  s.qty--; if (s.qty <= 0) p.inv[i] = null; if (u.xp) gainXp(g, u.xp);
  g.sfx((u.thirst ?? 0) > (u.hunger ?? 0) || d.cat === 'potion' ? 'drink' : d.cat === 'livre' ? 'open' : 'eat'); g.invChanged(); return { ok: true };
}
export function bestIndex(g: Sim, id: string): number { let b = -1, v = -1; g.state.player.inv.forEach((s, i) => { if (s?.id === id) { const x = stackValue(g, s); if (x > v) { v = x; b = i; } } }); return b; }

export function repairItem(g: Sim, i: number | WornSlot): Result {
  const s = typeof i === 'number' ? g.state.player.inv[i] : worn(g, i), d = s && g.content.items[s.id]; if (!s || !d) return g.fail('Emplacement vide.');
  if (!d.durability || s.dur === undefined || s.eternel) return g.fail("Cet objet ne s'use pas."); if (s.dur >= d.durability) return g.fail('Cet objet est en parfait état.');
  const r = repairNeeds(g, s)!; if (!r.near) return g.fail('Il faut un établi ou une forge à proximité.');
  for (const c of r.cost) if (c.have < c.qty) return g.fail(`Il manque : ${g.content.items[c.id]?.name ?? c.id} (${c.have}/${c.qty}).`);
  for (const c of r.cost) takeAvail(g, c.id, c.qty, repairStores(g)); s.dur = d.durability; g.sfx('craft'); g.invChanged(); return { ok: true, msg: `${itemName(g, s)} : réparé.` };
}
const repairStores = (g: Sim) => [...new Set([...stores(g, 'etabli'), ...stores(g, 'forge')])];
/** Ce que demande la réparation d'un objet abîmé : matériaux, quantité à disposition, atelier à portée ou non. Rien à réparer : null. */
export function repairNeeds(g: Sim, s: ItemStack): RepairNeeds | null {
  const d = g.content.items[s.id]; if (!d?.durability || s.dur === undefined || s.eternel || s.dur >= d.durability) return null;
  const from = repairStores(g); return { near: g.nearbyStations().some(t => t === 'etabli' || t === 'forge'), cost: repairCost(g, s).map(c => ({ ...c, have: availCount(g, c.id, from) })) };
}
export function repairCost(g: Sim, s: ItemStack): { id: string; qty: number }[] {
  const d = g.content.items[s.id], r = g.content.recipes.find(r => r.out.id === s.id); const miss = 1 - (s.dur ?? 0) / (d.durability ?? 1);
  if (r) return r.in.slice(0, 2).map(c => ({ id: c.id, qty: Math.max(1, Math.floor(c.qty * 0.5 * miss)) }));
  // objet sans recette : on emprunte la matière d'une recette du même emplacement et du même palier
  const alt = g.content.recipes.find(r => { const o = g.content.items[r.out.id]; return o && slotOf(o) === slotOf(d) && o.tier === d.tier; }) ?? g.content.recipes.find(r => !!slotOf(g.content.items[r.out.id]));
  return alt ? [{ id: alt.in[0].id, qty: Math.max(1, Math.floor(alt.in[0].qty * 0.5 * miss)) }] : [];
}
/** Toute usure passe ici ; prévient quand l'objet casse. Dans l'arène, rien ne s'use ; un objet `eternel`, jamais. */
export function wear(g: Sim, s: ItemStack | null | undefined, n = 1) {
  if (g.arena || !s || s.eternel || s.dur === undefined || s.dur <= 0) return; s.dur = Math.max(0, s.dur - n);
  if (s.dur <= 0) { g.toast(`${itemName(g, s)} : hors d'usage. Répare à l'établi ou à la forge.`, 'mauvais'); g.sfx('break'); g.dirtyStats = true; g.changed(); }
}
/** Seuls le coffre et le grand coffre se renomment, pas les ateliers ni les autres rangements. */
export const canRename = (g: Sim, st: StructState) => ['chest', 'bigchest'].includes(g.content.builds[st.def]?.sprite);
/** Nom choisi par le joueur : une seule ligne, longueur bornée. Vide ou identique au nom d'origine : rien à retenir. */
export function setChestName(g: Sim, st: StructState, name: unknown) {
  const n = typeof name === 'string' && canRename(g, st) ? [...name.replace(/[\s\p{C}]+/gu, ' ').trim()].slice(0, CHEST_NAME).join('').trim() : '';
  if (n && n !== g.content.builds[st.def].name) st.name = n; else delete st.name;
}
export function renameChest(g: Sim, sid: number, name: string): Result {
  const st = g.state.map.structs.find(s => s.sid === sid); if (!st || !canRename(g, st)) return g.fail("Ce n'est pas un coffre."); setChestName(g, st, name); g.changed(); return { ok: true };
}
const boxName = (g: Sim, st: StructState) => (isArsenal(g, st) ? "L'arsenal" : pileOf(g, st) ? "L'entrepôt" : 'Le coffre');
/** Échange avec un rangement : la pile entière, ou `qty` unités. */
export function transfer(g: Sim, sid: number, dir: 'versCoffre' | 'versSac', index: number, qty?: number): Result {
  const st = g.state.map.structs.find(s => s.sid === sid), p = g.state.player; if (!st?.items) return g.fail("Ce n'est pas un coffre."); if (g.distStruct(st) > 6) return g.fail(`${boxName(g, st)} est trop loin.`);
  const src = dir === 'versCoffre' ? p.inv : st.items, s = src[index]; if (!s) return g.fail('Emplacement vide.');
  if (dir === 'versCoffre' && g.content.items[s.id]?.cat === 'quete') return g.fail('Garde cet objet sur toi.'); if (dir === 'versCoffre' && !accepts(g, st, s.id)) return g.fail(isArsenal(g, st) ? "L'arsenal ne prend que des armes, des armures, des bijoux, des sacs et des outils." : "L'entrepôt ne prend ni équipement ni outil : range-les dans un coffre ou un arsenal.");
  const n = Math.max(1, Math.min(s.qty, Math.floor(qty ?? s.qty) || 1)), part = n === s.qty ? s : { ...s, qty: n }, left = dir === 'versCoffre' ? store(g, st, part) : addTo(g, p.inv, part); if (left === n) return g.fail(dir === 'versCoffre' ? `${boxName(g, st)} est plein.` : 'Ton sac est plein.');
  s.qty -= n - left; if (s.qty <= 0) src[index] = null; g.invChanged(); return { ok: true };
}
/** Tout d'un coup. Vers le coffre, les objets de quête restent sur soi ; vers l'entrepôt, l'équipement et les outils aussi ; vers l'arsenal, il n'y a qu'eux qui partent. */
export function transferAll(g: Sim, sid: number, dir: 'versCoffre' | 'versSac'): Result {
  const st = g.state.map.structs.find(s => s.sid === sid), p = g.state.player; if (!st?.items) return g.fail("Ce n'est pas un coffre."); if (g.distStruct(st) > 6) return g.fail(`${boxName(g, st)} est trop loin.`);
  const into = dir === 'versCoffre', src = into ? p.inv : st.items; let moved = 0, stuck = 0;
  for (const s of src.filter((s): s is ItemStack => !!s).sort(byArrival)) { if (into && (g.content.items[s.id]?.cat === 'quete' || !accepts(g, st, s.id))) continue; const left = into ? store(g, st, s) : addTo(g, p.inv, s); moved += s.qty - left; if (left > 0) { stuck++; s.qty = left; } else src[src.indexOf(s)] = null; }
  g.invChanged(); return stuck ? g.fail(into ? `${boxName(g, st)} est plein : une partie reste dans ton sac.` : `Ton sac est plein : une partie reste dans ${boxName(g, st).toLowerCase()}.`) : moved ? { ok: true } : g.fail(into ? 'Rien à déposer.' : `${boxName(g, st)} est vide.`);
}
