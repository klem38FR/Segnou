/**
 * Salle du maître : au dernier étage, un grand espace dégagé autour de lui, pour voir venir ses attaques et s'en écarter.
 * Appliquée après la génération, sans toucher à son hasard : le reste de l'étage ne change pas dans les parties commencées.
 */
import type { CaveDef, Content, NodeState } from '../core/types';
import { T } from '../core/types';
import { Rng, strSeed } from './rng';
import type { CaveGen } from './cavegen';
import { SOLID_DECOR } from './dungeongen';

/** Dimensions en cases : 17 x 13, ou 19 x 15 dans les grands lieux. */
export const roomSize = (S: number) => (S >= 44 ? { w: 19, h: 15 } : { w: 17, h: 13 });

export function openBossRoom(c: Content, g: CaveGen, def: CaveDef, seed: number): CaveGen {
  const boss = g.spawns.find(s => s.boss); if (!boss) return g;
  const m = g.map, W = m.w, H = m.h, id = (x: number, y: number) => y * W + x, wall = def.donjon || def.theme === 'crypte' ? T.CRYPTWALL : T.CAVEWALL, solid = (i: number) => m.tiles[i] === wall || m.tiles[i] === T.LAVA, FL = m.tiles[id(Math.floor(boss.x), Math.floor(boss.y))];
  let { w, h } = roomSize(Math.min(W, H)); const bx = Math.floor(boss.x), by = Math.floor(boss.y), e = g.entry, rng = new Rng(strSeed(m.id + ':salle', seed));
  const ringOf = (x0: number, y0: number) => { const l: number[] = []; for (let x = x0 - 1; x <= x0 + w; x++) l.push(id(x, y0 - 1)); for (let y = y0; y < y0 + h; y++) l.push(id(x0 + w, y)); for (let x = x0 + w; x >= x0 - 1; x--) l.push(id(x, y0 + h)); for (let y = y0 + h - 1; y >= y0; y--) l.push(id(x0 - 1, y)); return l; };
  // place : autour du maître, loin de l'entrée. Bâtiment : le moins d'ouvertures possible ; grotte : le moins de roche à creuser
  // de préférence là où il se tenait ; sinon à cheval sur un espace ouvert, donc relié
  let best = { x: -1, y: -1, s: 1e9 };
  for (let k = 0; k < 3 && best.x < 0; k++, best.x < 0 && (w -= 2, h -= 2)) for (let y = 2; y + h <= H - 2; y++) for (let x = 2; x + w <= W - 2; x++) {
    if (e.x > x - 3 && e.x < x + w + 3 && e.y > y - 3 && e.y < y + h + 3) continue; if (Math.hypot(x + w / 2 - e.x, y + h / 2 - e.y) < 10.5) continue;
    let s = 0; if (bx < x + 1 || by < y + 1 || bx > x + w - 2 || by > y + h - 2) { let open = 0; for (let j = y + 2; j < y + h - 2; j++) for (let k = x + 2; k < x + w - 2; k++) if (!solid(id(k, j))) open++; if (open < 12) continue; s = 60; }
    if (def.donjon) for (const i of ringOf(x, y)) s += solid(i) ? 0 : 1; else for (let j = y; j < y + h; j++) for (let k = x; k < x + w; k++) s += solid(id(k, j)) ? 1 : 0;
    s += Math.hypot(x + w / 2 - boss.x, y + h / 2 - boss.y) * 0.2; if (s < best.s) best = { x, y, s };
  }
  if (best.x < 0) return g; const { x: X, y: Y } = best, inside = (i: number, r = 0) => { const x = i % W, y = (i / W) | 0; return x >= X - r && x < X + w + r && y >= Y - r && y < Y + h + r; };
  for (let y = Y; y < Y + h; y++) for (let x = X; x < X + w; x++) { const i = id(x, y), corner = ((x + 0.5 - X - w / 2) / (w / 2)) ** 4 + ((y + 0.5 - Y - h / 2) / (h / 2)) ** 4 > 1.05; if (def.donjon || !corner || (x === bx && y === by) || !solid(i)) m.tiles[i] = FL; }
  const reach = () => { const seen = new Uint8Array(W * H), q = [id(Math.floor(e.x), Math.floor(e.y))]; seen[q[0]] = 1; for (let k = 0; k < q.length; k++) for (const o of [1, -1, W, -W]) { const n = q[k] + o; if (!seen[n] && !solid(n)) { seen[n] = 1; q.push(n); } } return { seen, n: q.length }; };
  // bâtiment : on referme les murs, deux cases de passage par ouverture, sauf si une pièce se retrouvait coupée
  if (def.donjon) {
    const ring = ringOf(X, Y), was = ring.map(i => m.tiles[i]); let run: number[] = []; const shut = (l: number[]) => { const a = Math.max(0, (l.length >> 1) - 1); l.forEach((i, k) => { m.tiles[i] = l.length > 2 && (k < a || k > a + 1) ? wall : T.COBBLE; }); };
    for (const i of ring) { const x = i % W, y = (i / W) | 0, angle = (x === X - 1 || x === X + w) && (y === Y - 1 || y === Y + h), out = y === Y - 1 ? i - W : y === Y + h ? i + W : x === X - 1 ? i - 1 : i + 1; if (angle || solid(i) || solid(out)) { if (run.length) shut(run); run = []; if (!angle && !solid(i)) m.tiles[i] = wall; else if (angle) m.tiles[i] = wall; } else run.push(i); } if (run.length) shut(run);
    const r = reach(); let open = 0; for (let i = 0; i < W * H; i++) if (!solid(i)) open++; if (r.n < open) ring.forEach((i, k) => { m.tiles[i] = was[k]; });
  }
  const { seen } = reach(), busy = new Set<number>(), at = (i: number) => ({ x: (i % W) + 0.5, y: Math.floor(i / W) + 0.5 });
  // le mobilier et la roche s'en vont, les coffres et les indices vont contre les murs, les autres occupants dehors
  m.decor = m.decor.filter(d => !inside(id(Math.floor(d.x), Math.floor(d.y)), SOLID_DECOR.has(d.kind) ? 3 : 1)); // rien de lourd devant les portes
  const side: number[] = []; for (let y = Y; y < Y + h; y++) for (let x = X; x < X + w; x++) { const i = id(x, y), l = [1, -1, W, -W].filter(o => solid(i + o)).length; if (seen[i] && l === 1 && ![2, -2, 2 * W, -2 * W, W + 1, W - 1, 1 - W, -W - 1].some(o => m.tiles[i + o] === T.COBBLE && FL !== T.COBBLE)) side.push(i); }
  const doors = ringOf(X, Y).filter(i => !solid(i)), far = side.filter(i => !doors.some(k => Math.abs((k % W) - (i % W)) + Math.abs(((k / W) | 0) - ((i / W) | 0)) < 3));
  const put = (l: NodeState[]) => { for (const n of l) m.nodes.delete(n.nid); for (const n of l) { const d = c.nodes[n.def], k = g.chests.indexOf(n.nid); if (!d.chest && d.sprite !== 'indice' && d.sprite !== 'chestloot') continue; const free = far.filter(i => !busy.has(i)); if (!free.length) { if (k >= 0) g.chests.splice(k, 1); continue; } const i = rng.pick(free); for (const o of [0, 1, -1, W, -W]) busy.add(i + o); m.nodes.set(i, { ...n, nid: i, x: i % W, y: (i / W) | 0 }); if (k >= 0) g.chests[k] = i; } };
  put([...m.nodes.values()].filter(n => inside(n.nid, 1)));
  /** Cases où l'on marche vraiment, coffres et meubles compris. */
  const walk = () => { const no = new Set([...m.nodes.keys(), ...m.decor.filter(d => SOLID_DECOR.has(d.kind)).map(d => id(Math.floor(d.x), Math.floor(d.y)))]), ok = new Uint8Array(W * H), q = [id(Math.floor(e.x), Math.floor(e.y))]; ok[q[0]] = 1; for (let k = 0; k < q.length; k++) for (const o of [1, -1, W, -W]) { const n = q[k] + o; if (!ok[n] && !solid(n) && !no.has(n)) { ok[n] = 1; q.push(n); } } return ok; };
  { const ok = walk(); put([...m.nodes.values()].filter(n => ![1, -1, W, -W].some(o => ok[n.nid + o]))); } // coffre resté derrière un mur refermé
  for (const i of side) if (solid(i - W) && ((i % W) - X) % 4 === 2 && !busy.has(i)) { m.decor.push({ kind: 'torch', ...at(i) }); busy.add(i); }
  if (def.donjon) for (const i of [id(X, Y), id(X + w - 1, Y), id(X, Y + h - 1), id(X + w - 1, Y + h - 1)]) if (!busy.has(i) && ![1, -1, W, -W].some(o => !solid(i + o) && !inside(i + o))) m.decor.push({ kind: 'candles', ...at(i) });
  const taken = new Set(g.spawns.filter(s => !inside(id(Math.floor(s.x), Math.floor(s.y)), 1)).map(s => id(Math.floor(s.x), Math.floor(s.y)))), ok = walk(), blocked = new Set(m.decor.map(d => id(Math.floor(d.x), Math.floor(d.y))));
  for (const s of g.spawns) { const i = id(Math.floor(s.x), Math.floor(s.y)); if (s.boss) { s.x = X + w / 2; s.y = Y + h / 2; continue; } if (!inside(i, 1) && ok[i]) continue; let b = -1, bd = 1e9; for (let k = 0; k < W * H; k++) { if (!ok[k] || inside(k, 2) || taken.has(k) || blocked.has(k)) continue; const q = at(k), dd = Math.hypot(q.x - s.x, q.y - s.y); if (dd < bd && Math.hypot(q.x - e.x, q.y - e.y) > 8) { bd = dd; b = k; } } if (b >= 0) { taken.add(b); Object.assign(s, at(b)); } }
  return g;
}
