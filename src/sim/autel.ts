/** Autels à défendre. Celui d'une quête « tenir les abords » se dresse hors du bourg, le temps de la quête ; celui du domaine est une construction, que visent les raids. */
import type { AutelState, EnemyDef, QuestState, Result, StructState } from '../core/types';
import { T } from '../core/types';
import type { Sim } from './game';
import type { Cr } from './grid';
import { Flow } from './grid';

/** Côté de l'autel, en tuiles. */
export const AUTEL = 2;
/** La vague part quand le joueur est à cette distance ; au-delà de LOIN, un autel tombé est relevé. */
export const PRES = 7, LOIN = 16;
/** Secondes que l'autel tient si toute la vague s'acharne sur lui sans que personne ne la gêne. */
const TIENT = 90;
const V = (g: Sim) => g.state.world;

// ---------- Autel du domaine ----------
export const domainAltar = (g: Sim): StructState | null => V(g).structs.find(s => g.content.builds[s.def]?.altar) ?? null;
export const altarLit = (g: Sim) => { const s = domainAltar(g); return !!s && !s.out; };
/** La caisse s'ouvre à la même distance qu'un coffre. */
export const vaultNear = (g: Sim, s: StructState) => g.state.map === V(g) && g.distStruct(s) <= 6;
/** Caisse commune : chacun y dépose et y reprend, ce qui sert aussi à se passer des deniers. Allumé ou éteint, l'autel la garde. */
export function moveGold(g: Sim, n: number): Result {
  const s = domainAltar(g), p = g.state.player; if (!s) return g.fail("Dresse d'abord l'autel du domaine."); if (!vaultNear(g, s)) return g.fail("L'autel est trop loin."); n = Math.trunc(n); if (!n) return g.fail('Aucun denier à déplacer.');
  const pose = n > 0, q = Math.min(Math.abs(n), Math.floor(pose ? p.gold : s.gold ?? 0)); if (q <= 0) return g.fail(pose ? 'Ta bourse est vide.' : 'La caisse est vide.');
  p.gold -= pose ? q : -q; s.gold = (s.gold ?? 0) + (pose ? q : -q); if (!s.gold) delete s.gold; g.sfx('coin'); g.changed(); const d = `${q} denier${q > 1 ? 's' : ''}`;
  for (const o of g.peers) if (o !== g) o.toast(pose ? `${p.name} dépose ${d} dans la caisse.` : `${p.name} prend ${d} dans la caisse.`, 'info'); return { ok: true, msg: pose ? `${d} dans la caisse.` : `${d} dans ta bourse.` };
}

// ---------- Autel d'une quête ----------
const near = (a: { x: number; y: number }, x: number, y: number) => Math.hypot(Math.max(a.x - x, 0, x - a.x - AUTEL), Math.max(a.y - y, 0, y - a.y - AUTEL));
export const altarDist = near;
export const altarMid = (a: { x: number; y: number }) => ({ x: a.x + AUTEL / 2, y: a.y + AUTEL / 2 });
/** Quêtes dont l'autel est dressé ; `held` : la vague est là. */
export const altars = (g: Sim): { q: QuestState; a: AutelState; held: boolean }[] => { const vus = new Set<string>(); return g.peers.flatMap(p => Object.values(p.state.quests)).flatMap(q => (q.autel && q.status !== 'finie' && !vus.has(q.id) && vus.add(q.id) ? [{ q, a: q.autel, held: !!g.state.flags['assaut:' + q.id] }] : [])); };
/** Une quête en cours, chez l'un ou l'autre des joueurs. */
export const questOf = (g: Sim, id: string): QuestState | undefined => { for (const p of g.peers) { const q = p.state.quests[id]; if (q && q.status !== 'finie') return q; } return undefined; };
export const heldAltar = (g: Sim) => altars(g).find(o => o.held) ?? null;

/** Un terrain dégagé hors de la zone protégée, au plus court depuis la place du bourg, de préférence près d'un chemin. */
export function altarSpot(g: Sim, place: string): { x: number; y: number } | null {
  const w = V(g), ix = g.wix, pl = w.places.find(p => p.id === place); if (!pl) return null; const R = Math.ceil(pl.r) + 9, f = new Flow(false, R + 10), o = ix.nearestFree(pl.x, pl.y, 'terrestre'); f.compute(ix, Math.floor(o.x), Math.floor(o.y));
  const road = (x: number, y: number) => { const t = w.tiles[y * w.w + x]; return t === T.PATH || t === T.COBBLE; }; let b: { x: number; y: number } | null = null, bd = 1e9;
  for (let y = Math.floor(pl.y) - R; y <= pl.y + R; y++) for (let x = Math.floor(pl.x) - R; x <= pl.x + R; x++) {
    const d = Math.max(Math.abs(x + 1 - pl.x), Math.abs(y + 1 - pl.y)); if (d < pl.r + 4 || d > pl.r + 9 || w.places.some(p => p !== pl && Math.hypot(p.x - x - 1, p.y - y - 1) < p.r + 5)) continue;
    let ok = true, way = 0; for (let j = -2; j < AUTEL + 2 && ok; j++) for (let i = -2; i < AUTEL + 2 && ok; i++) { const u = x + i, v = y + j, inn = i >= 0 && j >= 0 && i < AUTEL && j < AUTEL; if (!ix.inside(u, v)) { ok = false; break; } if (road(u, v)) { if (inn) ok = false; else way = 5; } if (inn && (ix.structAt(u, v) || w.nodes.has(v * w.w + u) || w.npcs.some(n => Math.hypot(n.x - u, n.y - v) < 3))) ok = false; if (i > -2 && j > -2 && i <= AUTEL && j <= AUTEL && (ix.blocked(u, v, 'terrestre') || f.at(u, v) >= 1e9)) ok = false; }
    if (!ok) continue; const s = f.at(x, y) - way; if (s < bd) { bd = s; b = { x, y }; }
  }
  return b;
}
/** L'autel arrête les pas comme un mur. Rejoué chaque seconde : l'index des collisions n'est pas sauvegardé. */
export function syncAltars(g: Sim) {
  const w = V(g), want = new Set<number>(); for (const { a } of altars(g)) for (let j = 0; j < AUTEL; j++) for (let i = 0; i < AUTEL; i++) want.add((a.y + j) * w.w + a.x + i);
  for (const i of g.altarTiles) if (!want.has(i)) { g.wix.tile[i] = 0; g.altarTiles.delete(i); g.flowDirty = true; } for (const i of want) if (!g.altarTiles.has(i)) { g.wix.tile[i] = 1; g.altarTiles.add(i); g.flowDirty = true; }
}
/** Solidité d'après la vague réelle : même durée de siège quels que soient l'espèce et le niveau. */
export function altarHp(g: Sim, foes: Cr[]): number { return Math.max(50, Math.round(foes.reduce((n, c) => { const d = g.content.enemies[c.def]; return n + (d.dmg[0] + d.dmg[1]) / 2 * (c.k?.dmg ?? 1) / d.interval; }, 0) * TIENT / 10) * 10); }
/** Cases où la vague surgit : à 10 ou 14 pas de l'autel, hors du bourg, loin du joueur, avec un chemin jusqu'à lui. */
export function waveSpots(g: Sim, a: AutelState, safe: (x: number, y: number) => boolean, n: number): { x: number; y: number }[] {
  const f = g.flowAltar(a), m = altarMid(a), pl = g.peers.filter(o => o.state.map === g.state.world).map(o => o.state.player), l: { x: number; y: number; a: number }[] = [];
  for (let y = a.y - 15; y < a.y + 17; y++) for (let x = a.x - 15; x < a.x + 17; x++) { const u = x + 0.5, v = y + 0.5, d = Math.hypot(u - m.x, v - m.y); if (d >= 10 && d <= 14 && f.at(x, y) < 40 && !g.wix.blocked(x, y, 'terrestre') && !safe(u, v) && pl.every(p => Math.hypot(u - p.x, v - p.y) > 7)) l.push({ x: u, y: v, a: Math.atan2(v - m.y, u - m.x) }); }
  if (!l.length) { const q = g.wix.nearestFree(m.x, m.y + 9, 'terrestre', 14); return Array.from({ length: n }, () => q); }
  const a0 = g.rng.next() * 6.28, out: typeof l = []; for (let i = 0; i < n; i++) { const t = a0 + (i * 6.28) / n, off = (q: { a: number }) => Math.abs(Math.atan2(Math.sin(q.a - t), Math.cos(q.a - t))), libre = l.filter(q => !out.some(o => Math.hypot(o.x - q.x, o.y - q.y) < 1)); out.push((libre.length ? libre : l).reduce((b, q) => (off(q) < off(b) ? q : b))); } return out;
}
export function damageAltar(g: Sim, q: QuestState, dmg: number) {
  const a = q.autel; if (!a || a.hp <= 0) return; const n = Math.max(1, Math.round(dmg)), half = a.hp > a.hpMax / 2, m = altarMid(a); a.hp = Math.max(0, a.hp - n); g.emit({ type: 'damage', x: m.x, y: m.y, amount: n, crit: false, on: 'struct' });
  if (half && a.hp <= a.hpMax / 2 && a.hp > 0) for (const o of g.near()) { o.toast("L'autel vacille : il ne lui reste que la moitié de ses forces.", 'mauvais'); o.sfx('horn'); }
  if (a.hp <= 0) g.altarDown(q);
}
/** Le joueur l'occupe : la moitié de la vague s'en prend à lui, l'autre à l'autel, sauf s'il vient à son contact. */
export const wantsAltar = (c: Cr, dp: number, over: boolean) => over || dp > (c.eid % 2 ? 16 : 3.5);
/** Marche sur l'autel et le frappe. Renvoie faux s'il n'y a pas de chemin. */
export function siege(g: Sim, c: Cr, d: EnemyDef, q: QuestState, step: (ang: number) => void, rest: () => void, dmg: number): boolean {
  const a = q.autel!, e = near(a, c.x, c.y), ex = Math.max(a.x - 0.1, Math.min(c.x, a.x + AUTEL + 0.1)), ey = Math.max(a.y - 0.1, Math.min(c.y, a.y + AUTEL + 0.1)), m = altarMid(a);
  if (e <= (d.projectileSpeed ? d.range * 0.8 : Math.max(0.9, d.range)) && g.wix.clear(c.x, c.y, ex, ey, false)) {
    rest(); c.dir = Math.atan2(m.y - c.y, m.x - c.x); if (c.atkCd > 0) return true; c.atkCd = d.interval; c.anim = 'attack'; c.animT = 0;
    if (d.projectileSpeed) g.shootAt(c, d, m, dmg); else { g.emit({ type: 'fx', kind: 'slash', x: c.x, y: c.y, r: d.range, dir: c.dir, dmgType: d.dmgType ?? 'physique' }); g.sfx('hit'); damageAltar(g, q, dmg); } return true;
  }
  const n = g.flowAltar(a).next(Math.floor(c.x), Math.floor(c.y)); step(n ? Math.atan2(n.y + 0.5 - c.y, n.x + 0.5 - c.x) : Math.atan2(m.y - c.y, m.x - c.x)); return !!n;
}
/** Autel de quête touché par un projectile ennemi arrivé sur cette case. */
export const altarAt = (g: Sim, x: number, y: number): QuestState | null => { const o = g.state.map === g.state.world ? heldAltar(g) : null; return o && x >= o.a.x && y >= o.a.y && x < o.a.x + AUTEL && y < o.a.y + AUTEL ? o.q : null; };
