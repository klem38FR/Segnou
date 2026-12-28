/** Génération des grottes : salles et couloirs (crypte, mine) ou automate cellulaire connexe (grotte, antre). */
import type { CaveDef, Content, MapState } from '../core/types';
import { T } from '../core/types';
import { Rng, strSeed } from './rng';
import type { Cr } from './grid';
import { openBossRoom } from './bossroom';

export const caveMapId = (cave: string, floor: number) => `cave:${cave}:${floor}`;
export interface CaveGen { map: MapState; entry: { x: number; y: number }; spawns: { def: string; x: number; y: number; level: number; boss?: boolean; elite?: boolean }[]; chests: number[] }

export function generateCave(c: Content, seed: number, def: CaveDef, floor: number): CaveGen {
  const rng = new Rng(strSeed(caveMapId(def.id, floor), seed));
  const S = Math.max(36, Math.min(90, Math.round(def.size))), W = S, H = S, N = W * H;
  const crypt = def.theme === 'crypte', FL = crypt ? T.CRYPTFLOOR : T.CAVEFLOOR, WL = crypt ? T.CRYPTWALL : T.CAVEWALL;
  const tiles = new Uint8Array(N).fill(WL), id = (x: number, y: number) => y * W + x;
  const rooms: { x: number; y: number; w: number; h: number }[] = [];
  if (crypt || def.theme === 'mine') {
    for (let k = 0; k < 160 && rooms.length < S / 4.5; k++) {
      const w = rng.int(5, crypt ? 10 : 8), h = rng.int(5, crypt ? 9 : 7), x = rng.int(2, W - w - 3), y = rng.int(2, H - h - 3);
      if (rooms.some(r => x < r.x + r.w + 2 && r.x < x + w + 2 && y < r.y + r.h + 2 && r.y < y + h + 2)) continue;
      rooms.push({ x, y, w, h });
      for (let j = y; j < y + h; j++) for (let i = x; i < x + w; i++) if (crypt || rng.chance(0.96) || (i > x && i < x + w - 1 && j > y && j < y + h - 1)) tiles[id(i, j)] = FL;
    }
    const mid = (r: (typeof rooms)[0]) => ({ x: r.x + (r.w >> 1), y: r.y + (r.h >> 1) });
    const dig = (a: { x: number; y: number }, b: { x: number; y: number }) => {
      let x = a.x, y = a.y; const hor = rng.chance(0.5);
      const step = () => { for (const [i, j] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (x + i < W - 2 && y + j < H - 2) tiles[id(x + i, y + j)] = FL; };
      const go = (h: boolean) => { if (h) while (x !== b.x) { x += Math.sign(b.x - x); step(); } else while (y !== b.y) { y += Math.sign(b.y - y); step(); } };
      step(); go(hor); go(!hor);
    };
    // arbre couvrant au plus proche, puis quelques boucles
    const inn = [rooms[0]], out = rooms.slice(1);
    while (out.length) {
      let bd = 1e9, bi = 0, ba = inn[0];
      for (const a of inn) out.forEach((b, i) => { const p = mid(a), q = mid(b), d = Math.abs(p.x - q.x) + Math.abs(p.y - q.y); if (d < bd) { bd = d; bi = i; ba = a; } });
      dig(mid(ba), mid(out[bi])); inn.push(out.splice(bi, 1)[0]);
    }
    for (let k = 0; k < rooms.length / 4; k++) dig(mid(rng.pick(rooms)), mid(rng.pick(rooms)));
  } else {
    let g = new Uint8Array(N); for (let i = 0; i < N; i++) g[i] = rng.chance(0.56) ? 1 : 0;
    for (let it = 0; it < 5; it++) {
      const h = new Uint8Array(N);
      for (let y = 2; y < H - 2; y++) for (let x = 2; x < W - 2; x++) { let n = 0; for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) n += g[id(x + i, y + j)]; h[id(x, y)] = n >= 5 ? 1 : 0; }
      g = h;
    }
    // relier chaque poche à la plus grande
    const comp = new Int32Array(N), groups: number[][] = [];
    for (let i = 0; i < N; i++) if (g[i] && !comp[i]) { const cur = [i], tag = groups.length + 1; comp[i] = tag; for (let k = 0; k < cur.length; k++) for (const d of [1, -1, W, -W]) { const n = cur[k] + d; if (g[n] && !comp[n]) { comp[n] = tag; cur.push(n); } } groups.push(cur); }
    groups.sort((a, b) => b.length - a.length);
    if (!groups.length || groups[0].length < 60) { const cx = W >> 1; const a: number[] = groups[0] ?? []; for (let y = 4; y < H - 4; y++) for (let x = cx - 3; x < cx + 3; x++) { if (!g[id(x, y)]) { g[id(x, y)] = 1; a.push(id(x, y)); } } groups[0] = a; }
    for (let k = 1; k < groups.length; k++) {
      if (groups[k].length < 12) { for (const i of groups[k]) g[i] = 0; continue; }
      const a = rng.pick(groups[k]), b = rng.pick(groups[0]); let x = a % W, y = (a / W) | 0; const bx = b % W, by = (b / W) | 0;
      while (x !== bx || y !== by) { if (y === by || (x !== bx && rng.chance(0.5))) x += Math.sign(bx - x); else y += Math.sign(by - y); for (const o of [0, 1, W, W + 1]) if ((x < W - 3 || o % W === 0) && (y < H - 3 || o < W)) g[id(x, y) + o] = 1; }
    }
    for (let i = 0; i < N; i++) if (g[i]) tiles[i] = FL;
  }
  // distances depuis l'entrée : la descente ou le boss au plus loin
  const bfs = (s: number) => { const d = new Int32Array(N).fill(-1), q = [s]; d[s] = 0; for (let k = 0; k < q.length; k++) for (const o of [1, -1, W, -W]) { const n = q[k] + o; if (d[n] < 0 && tiles[n] === FL) { d[n] = d[q[k]] + 1; q.push(n); } } return { d, q }; };
  const open = (i: number) => { let n = 0; for (const o of [0, 1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1]) if (tiles[i + o] === FL) n++; return n === 9; };
  let first = -1; for (let i = W * 2; i < N && first < 0; i++) if (tiles[i] === FL && open(i)) first = i;
  if (first < 0) first = tiles.indexOf(FL);
  const far = (s: number) => { const { d, q } = bfs(s); for (let k = q.length - 1; k >= 0; k--) if (open(q[k])) return { i: q[k], d, q }; return { i: q[q.length - 1], d, q }; };
  const a = far(first).i, { i: b, d, q: cells } = far(a);
  // poches isolées éventuelles (coins de salle) : rebouchées
  for (let i = 0; i < N; i++) if (tiles[i] === FL && d[i] < 0) tiles[i] = WL;
  const at = (i: number) => ({ x: (i % W) + 0.5, y: Math.floor(i / W) + 0.5 });
  const entry = at(a), end = at(b), last = floor >= def.floors;
  const map: MapState = { id: caveMapId(def.id, floor), kind: 'grotte', name: def.floors > 1 ? `${def.name} - étage ${floor}` : def.name, w: W, h: H, tiles, explored: new Uint8Array(N), dark: true, theme: def.theme, nodes: new Map(), creatures: [], npcs: [], villagers: [], structs: [], drops: [], projectiles: [], portals: [], places: [], decor: [] };
  map.portals.push({ ...entry, kind: 'sortie', cave: def.id, floor: floor - 1, label: floor === 1 ? 'Sortir au grand jour' : `Remonter à l'étage ${floor - 1}` });
  if (!last) map.portals.push({ ...end, kind: 'descente', cave: def.id, floor: floor + 1, label: `Descendre à l'étage ${floor + 1}` });
  const spawns: CaveGen['spawns'] = [], lvl = def.level + floor - 1, chests: number[] = [], busy = new Set<number>([a, b]);
  // nœuds : jamais sur une case dont l'occupation couperait un passage
  const clearAround = (i: number) => open(i) && Math.min(Math.abs((i % W) + 0.5 - entry.x) + Math.abs(((i / W) | 0) + 0.5 - entry.y), Math.abs((i % W) + 0.5 - end.x) + Math.abs(((i / W) | 0) + 0.5 - end.y)) > 3 && ![1, -1, W, -W, W + 1, W - 1, -W + 1, -W - 1].some(o => map.nodes.has(i + o));
  const put = (defId: string, i: number) => { const x = i % W, y = (i / W) | 0; map.nodes.set(i, { nid: i, def: defId, x, y, hp: c.nodes[defId].hp, respawnAt: null, hitT: 9 }); busy.add(i); };
  const chest = Object.values(c.nodes).find(n => n.sprite === 'chestloot');
  if (chest) { const want = 1 + Math.floor(S / 26) + (last ? 1 : 0); for (let k = 0, n = 0; k < 300 && n < want; k++) { const i = cells[Math.floor(cells.length * (0.4 + 0.6 * rng.next()))]; if (i !== undefined && !busy.has(i) && clearAround(i)) { put(chest.id, i); chests.push(i); n++; } } }
  for (const i of cells) for (const e of def.nodes) if (c.nodes[e.id] && !busy.has(i) && rng.chance(e.density) && clearAround(i)) { put(e.id, i); break; }
  // habitants
  const want = Math.round(Math.max(6, Math.min(26, cells.length / 55)));
  for (let k = 0, n = 0; k < want * 12 && n < want; k++) {
    const i = rng.pick(cells); if (busy.has(i) || d[i] < 11 || (last && Math.hypot(at(i).x - end.x, at(i).y - end.y) < 6)) continue;
    const e = rng.weighted(def.enemies.filter(z => c.enemies[z.id])); if (!e) break;
    busy.add(i); spawns.push({ def: e.id, ...at(i), level: lvl }); n++;
  }
  if (last && c.enemies[def.boss]) spawns.push({ def: def.boss, ...end, level: lvl + 1, boss: true });
  if (!last && def.guard && c.enemies[def.guard]) { const g = cells.filter(i => { const n = Math.hypot(at(i).x - end.x, at(i).y - end.y); return n > 1.5 && n < 4 && !busy.has(i); }); spawns.push({ def: def.guard, ...(g.length ? at(rng.pick(g)) : end), level: lvl + 1, elite: true }); }
  // indices de quête, tirés à part pour ne pas déplacer le reste
  { const r2 = new Rng(strSeed(caveMapId(def.id, floor) + ':indices', seed)); for (const q of cluesOn(def, floor)) for (let k = 0; k < 400; k++) { const i = r2.pick(cells); if (busy.has(i) || d[i] < 8 || !clearAround(i)) continue; put(q, i); break; } }
  // décor le long des murs, lave de l'antre prise sur la roche
  for (const i of cells) {
    if (!busy.has(i) && tiles[i - W] === WL && rng.chance(crypt ? 0.1 : 0.05)) map.decor.push({ kind: crypt && rng.chance(0.5) ? 'candles' : 'torch', ...at(i) });
    else if (crypt && !busy.has(i) && open(i) && rng.chance(0.012)) map.decor.push({ kind: 'grave', ...at(i) });
  }
  if (def.theme === 'antre') for (let k = 0; k < S / 8; k++) { const s = rng.pick(cells); for (const o of [0, 1, -1, 2, -2, W, -W]) if (tiles[s + o * 1] === WL) { const x = (s + o) % W, y = ((s + o) / W) | 0; if (x > 1 && y > 1 && x < W - 2 && y < H - 2) tiles[s + o] = T.LAVA; } }
  return last ? openBossRoom(c, { map, entry, spawns, chests }, def, seed) : { map, entry, spawns, chests };
}
/** Indices d'un étage : répartis du bas vers le haut. */
export const cluesOn = (def: CaveDef, floor: number): string[] => (def.clues ?? []).flatMap(q => Array.from({ length: q.qty }, (_, k) => ((k % def.floors) + 1 === floor ? q.node : '')).filter(Boolean));
export type { Cr };
