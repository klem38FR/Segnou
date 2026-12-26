/**
 * Intérieur du Logis : une carte à part, rattachée au personnage et non au monde. Elle le suit dans chacun de ses mondes.
 * Maison en L (aile de 21 sur 7, aile de 7 de large qui descend) autour d'un jardin clos de 13 sur 7. Vide à la livraison : tout ce qui se bâtit dehors se bâtit ici.
 */
import type { Content, ItemStack, MapState, StructState } from '../core/types';
import { T } from '../core/types';

export const LOGIS_W = 25, LOGIS_H = 19, LOGIS_NAME = 'Logis';
/** Jardin, murs non compris. */
export const GARDEN = { x: 10, y: 10, w: 13, h: 7 };
/** Seuil, au bas de la petite aile : la sortie, et le point où l'on arrive. */
export const EXIT = { x: 5.5, y: 17.1 }, ENTRY = { x: 5.5, y: 16 };
/** Le seuil reste libre : sans lui, on ne pourrait ni entrer ni sortir. */
export const isDoorstep = (x: number, y: number) => x >= 4 && x <= 6 && y >= 15;
const PASSAGES = [[15, 9], [16, 9], [9, 12], [9, 13]];
/** Version du plan : absente dans le premier logis, trois fois plus long et plus large. */
export const LOGIS_PLAN = 2;
export type LogisData = { plan?: number; structs: StructState[]; plans: MapState['plans']; drops: MapState['drops'] };

export function makeLogis(d?: LogisData): MapState {
  const W = LOGIS_W, H = LOGIS_H, G = GARDEN, tiles = new Uint8Array(W * H).fill(T.VOID), fill = (x0: number, y0: number, x1: number, y1: number, t: number) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) tiles[y * W + x] = t; };
  fill(1, 1, 23, 17, T.HOUSEWALL); fill(2, 2, 22, 8, T.WOODFLOOR); fill(2, 9, 8, 16, T.WOODFLOOR); fill(G.x, G.y, G.x + G.w - 1, G.y + G.h - 1, T.GRASS);
  for (const [x, y] of PASSAGES) tiles[y * W + x] = T.WOODFLOOR;
  return { id: 'logis', kind: 'logis', name: LOGIS_NAME, w: W, h: H, tiles, explored: new Uint8Array(W * H).fill(1), dark: false, nodes: new Map(), creatures: [], npcs: [], villagers: [], structs: d?.structs ?? [], plans: d?.plans ?? [], drops: d?.drops ?? [], projectiles: [], places: [], decor: [], portals: [{ ...EXIT, kind: 'sortie', cave: '', floor: 0, label: 'Sortir du logis' }] };
}

type Placed = { def: string; x: number; y: number };
/**
 * Fait tenir le contenu du premier logis (60 sur 40) dans le nouveau. L'aménagement garde sa disposition s'il entre d'un bloc ; sinon chaque meuble va à la place libre la plus proche.
 * Murs, portes et planchers isolés n'auraient plus de sens, et le jardin a moins de parcelles : ce qui ne tient pas est rendu à l'entrée, matériaux et contenu. Renvoie le nombre de constructions rendues.
 */
export function shrinkLogis(content: Content, m: MapState, nextId: () => number): number {
  const all: Placed[] = [...m.structs, ...m.plans!], build = (q: Placed) => content.builds[q.def], used = [new Set<number>(), new Set<number>()], busy = (q: Placed) => used[build(q).floor ? 1 : 0];
  const cells = (q: Placed, x: number, y: number) => { const b = build(q), l: [number, number][] = []; for (let j = y; j < y + b.h; j++) for (let i = x; i < x + b.w; i++) l.push([i, j]); return l; };
  const fits = (q: Placed, x: number, y: number, tile?: number) => cells(q, x, y).every(([i, j]) => { const t = m.tiles[j * m.w + i]; return i > 0 && j > 0 && i < m.w && j < m.h && (t === T.GRASS || (t === T.WOODFLOOR && !build(q).farm)) && (tile === undefined || t === tile) && !isDoorstep(i, j) && !PASSAGES.some(([a, b]) => a === i && b === j) && !busy(q).has(j * m.w + i); });
  const put = (q: Placed, x: number, y: number) => { q.x = x; q.y = y; for (const [i, j] of cells(q, x, y)) busy(q).add(j * m.w + i); };
  const alone = (q: Placed, x: number, y: number) => { const b = build(q); for (let j = y - 1; j <= y + b.h; j++) for (let i = x - 1; i <= x + b.w; i++) if (used[0].has(j * m.w + i)) return false; return true; };
  const outside = (q: Placed) => q.x >= 23 && q.y >= 23, lost = new Set<Placed>(), rest: Placed[] = [];
  for (const garden of [false, true]) {
    const l = all.filter(q => outside(q) === garden), tile = garden ? T.GRASS : T.WOODFLOOR; if (!l.length) continue;
    const x0 = Math.min(...l.map(q => q.x)), y0 = Math.min(...l.map(q => q.y)); let done = false;
    for (let y = 1; y < m.h && !done; y++) for (let x = 1; x < m.w && !done; x++) if (l.every(q => fits(q, q.x - x0 + x, q.y - y0 + y, tile))) { for (const q of l) put(q, q.x - x0 + x, q.y - y0 + y); done = true; }
    if (!done) rest.push(...l);
  }
  // les plus grands d'abord, et à taille égale ce qui a du contenu
  const weight = (q: Placed) => { const b = build(q), s = q as StructState; return b.w * b.h * 10 + (s.items?.some(Boolean) ? 5 : 0) + (s.crop ? 5 : 0); }, frame = (q: Placed) => { const b = build(q); return b.floor || b.door || /^(mur|pal|por)/.test(b.id); };
  for (const q of rest.sort((a, b) => weight(b) - weight(a))) {
    const tile = outside(q) ? T.GRASS : T.WOODFLOOR, tx = q.x / 3 + 1, ty = q.y / 3 + 1; let best: [number, number] | null = null, bd = Infinity;
    if (!frame(q)) for (let y = 1; y < m.h; y++) for (let x = 1; x < m.w; x++) { if (!fits(q, x, y)) continue; const far = Math.hypot(x - tx, y - ty) + (fits(q, x, y, tile) ? 0 : 200) + (build(q).farm ? ((x - GARDEN.x) % 2 || (y - GARDEN.y) % 2 ? 50 : 0) : alone(q, x, y) ? 0 : 100); if (far < bd) { bd = far; best = [x, y]; } }
    if (best) put(q, ...best); else lost.add(q);
  }
  const back: ItemStack[] = [], cost = (l: { id: string; qty: number }[], n = 1) => { for (const c of l) back.push({ id: c.id, qty: c.qty * n }); };
  for (const q of lost) {
    if ('given' in q) { for (const [id, qty] of Object.entries(q.given as Record<string, number>)) if (qty > 0) back.push({ id, qty }); continue; }
    const s = q as StructState, seed = s.crop && Object.values(content.items).find(i => i.seed?.crop === s.crop!.id); cost(build(q).cost); if (seed) back.push({ id: seed.id, qty: 1 });
    for (const it of s.items ?? []) if (it) back.push(it); for (const j of s.queue ?? []) cost(content.recipes.find(r => r.id === j.recipe)?.in ?? [], j.qty);
  }
  // les matériaux d'une même sorte se regroupent, sans dépasser une pile
  const piles: ItemStack[] = [], near = (i: number) => ({ x: ENTRY.x - 1 + (i % 5) * 0.5, y: ENTRY.y - 0.2 - (Math.floor(i / 5) % 3) * 0.4 }); 
  const plain = (it: ItemStack) => Object.keys(it).length === 2; for (const it of back) { if (!content.items[it.id]) continue; let n = it.qty; const max = content.items[it.id].stack; if (plain(it)) for (const q of piles) if (q.id === it.id && plain(q)) { const k = Math.min(n, max - q.qty); if (k > 0) { q.qty += k; n -= k; } } while (n > 0) { const k = Math.min(n, max); piles.push({ ...it, qty: k }); n -= k; } }
  m.drops.forEach((q, i) => Object.assign(q, near(i))); for (const item of piles) m.drops.push({ did: nextId(), ...near(m.drops.length), item, t: -99999 });
  m.structs = m.structs.filter(s => !lost.has(s)); m.plans = m.plans!.filter(q => !lost.has(q)); return lost.size;
}
