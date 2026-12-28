/** Donjons : un bâtiment découpé en pièces par divisions successives, portes de deux tuiles, mobilier selon l'usage de la pièce. */
import type { CaveDef, Content, MapState } from '../core/types';
import { T } from '../core/types';
import { Rng, strSeed } from './rng';
import { caveMapId, cluesOn, type CaveGen } from './cavegen';
import { openBossRoom } from './bossroom';

interface R { x: number; y: number; w: number; h: number; use?: string }
type Decor = MapState['decor'][number]['kind'];
/** Usage des pièces : sol, mobilier contre les murs, mobilier au centre. */
const USES: Record<string, { floor: number; wall: Decor[]; mid: Decor[] }> = {
  dortoir: { floor: T.WOODFLOOR, wall: ['crate', 'bench', 'barrel'], mid: ['carpet'] }, armurerie: { floor: T.COBBLE, wall: ['rack', 'rack', 'crate'], mid: ['table'] }, chapelle: { floor: T.CRYPTFLOOR, wall: ['candles', 'statue', 'bench'], mid: ['carpet', 'pillar'] },
  cloitre: { floor: T.COBBLE, wall: ['statue', 'bench'], mid: ['pillar', 'grave'] }, bibliotheque: { floor: T.WOODFLOOR, wall: ['shelf', 'shelf', 'shelf', 'candles'], mid: ['table'] }, cuisine: { floor: T.COBBLE, wall: ['barrel', 'crate', 'shelf'], mid: ['table'] },
  salon: { floor: T.WOODFLOOR, wall: ['shelf', 'statue', 'candles'], mid: ['carpet', 'table'] }, cachot: { floor: T.CRYPTFLOOR, wall: ['barrel', 'grave'], mid: [] }, salle: { floor: T.CRYPTFLOOR, wall: ['statue', 'rack', 'candles'], mid: ['pillar', 'carpet'] },
};
const PLAN: Partial<Record<CaveDef['theme'], string[]>> = { bastion: ['dortoir', 'armurerie', 'cuisine', 'salle', 'cachot'], abbaye: ['chapelle', 'cloitre', 'bibliotheque', 'dortoir', 'cachot'], manoir: ['salon', 'bibliotheque', 'cuisine', 'dortoir', 'salon'], tour: ['bibliotheque', 'salle', 'bibliotheque', 'salon'], citadelle: ['salle', 'armurerie', 'chapelle', 'dortoir', 'salle'] };
export const SOLID_DECOR = new Set<Decor>(['well', 'cart', 'crate', 'pillar', 'shelf', 'table', 'barrel', 'rack', 'statue', 'bench']);

export function generateDungeon(c: Content, seed: number, def: CaveDef, floor: number): CaveGen {
  const rng = new Rng(strSeed(caveMapId(def.id, floor), seed)), S = Math.max(32, Math.min(70, def.size)), W = S, H = S, N = W * H, id = (x: number, y: number) => y * W + x, WL = T.CRYPTWALL;
  const tiles = new Uint8Array(N).fill(WL), rooms: R[] = [], doors = new Set<number>();
  // découpe : chaque coupe laisse un mur d'une tuile et ouvre une porte de deux tuiles, donc tout reste relié
  const cut = (r: R, deep: number): void => {
    const canV = r.w >= 13, canH = r.h >= 13; if ((!canV && !canH) || (deep > 2 && r.w < 17 && r.h < 17 && rng.chance(0.35))) { rooms.push(r); return; }
    const vert = canV && (!canH || r.w > r.h * 1.15 || (r.h <= r.w * 1.15 && rng.chance(0.5)));
    if (vert) { const k = rng.int(6, r.w - 7); wall.push({ v: true, at: r.x + k, a: r.y, b: r.y + r.h - 1 }); cut({ x: r.x, y: r.y, w: k, h: r.h }, deep + 1); cut({ x: r.x + k + 1, y: r.y, w: r.w - k - 1, h: r.h }, deep + 1); }
    else { const k = rng.int(6, r.h - 7); wall.push({ v: false, at: r.y + k, a: r.x, b: r.x + r.w - 1 }); cut({ x: r.x, y: r.y, w: r.w, h: k }, deep + 1); cut({ x: r.x, y: r.y + k + 1, w: r.w, h: r.h - k - 1 }, deep + 1); }
  };
  const wall: { v: boolean; at: number; a: number; b: number }[] = [];
  cut({ x: 2, y: 2, w: W - 4, h: H - 4 }, 0);
  const uses = PLAN[def.theme] ?? ['salle']; for (const r of rooms) { r.use = rng.pick(uses); const f = USES[r.use].floor; for (let y = r.y; y < r.y + r.h; y++) for (let x = r.x; x < r.x + r.w; x++) tiles[id(x, y)] = f; }
  const isFloor = (i: number) => tiles[i] !== WL;
  // portes : une par mur porteur, une seconde sur les longs murs
  for (const m of wall) {
    const opts: number[] = []; for (let k = m.a + 1; k < m.b - 1; k++) { const ok = [k, k + 1].every(q => { const i = m.v ? id(m.at, q) : id(q, m.at), s = m.v ? 1 : W; return isFloor(i - s) && isFloor(i + s); }) && [k - 1, k + 2].every(q => { const i = m.v ? id(m.at, q) : id(q, m.at); return tiles[i] === WL; }); if (ok) opts.push(k); }
    let last = -99; for (let n = m.b - m.a > 20 ? 2 : 1; n > 0 && opts.length; n--) { const l = opts.filter(k => Math.abs(k - last) > 7); if (!l.length) break; const k = rng.pick(l); last = k; for (const q of [k, k + 1]) { const i = m.v ? id(m.at, q) : id(q, m.at); tiles[i] = T.COBBLE; doors.add(i); } }
  }
  const bfs = (s: number) => { const d = new Int32Array(N).fill(-1), q = [s]; d[s] = 0; for (let k = 0; k < q.length; k++) for (const o of [1, -1, W, -W]) { const n = q[k] + o; if (d[n] < 0 && isFloor(n)) { d[n] = d[q[k]] + 1; q.push(n); } } return { d, q }; };
  const mid = (r: R) => id(r.x + (r.w >> 1), r.y + (r.h >> 1)), at = (i: number) => ({ x: (i % W) + 0.5, y: Math.floor(i / W) + 0.5 });
  // sécurité : une pièce qui n'aurait pas reçu de porte est reliée en perçant tout droit
  for (let guard = 0; guard < 20; guard++) { const { d } = bfs(mid(rooms[0])), lost = rooms.find(r => d[mid(r)] < 0); if (!lost) break; const a = mid(lost), b = mid(rooms[0]); let x = a % W, y = (a / W) | 0; const bx = b % W, by = (b / W) | 0; while (x !== bx || y !== by) { if (x !== bx) x += Math.sign(bx - x); else y += Math.sign(by - y); for (const o of [0, 1]) { const i = id(Math.min(W - 3, x + o), y); if (!isFloor(i)) { tiles[i] = T.COBBLE; doors.add(i); } } } }
  // entrée et fin : les deux pièces les plus éloignées ; la plus grande des dernières pour le maître
  const far = (s: number) => { const { d } = bfs(s); return [...rooms].sort((a, b) => d[mid(b)] - d[mid(a)]); };
  const A = far(mid(rooms[0]))[0], order = far(mid(A)), last = floor >= def.floors, B = last ? [...order.slice(0, Math.max(2, Math.ceil(rooms.length / 4)))].filter(r => r !== A).sort((a, b) => b.w * b.h - a.w * a.h)[0] ?? order[0] : order[0];
  const entry = at(mid(A)), end = at(mid(B)), { d, q: cells } = bfs(mid(A));
  const map: MapState = { id: caveMapId(def.id, floor), kind: 'grotte', name: `${def.name} - étage ${floor}`, w: W, h: H, tiles, explored: new Uint8Array(N), dark: true, theme: def.theme, nodes: new Map(), creatures: [], npcs: [], villagers: [], structs: [], drops: [], projectiles: [], portals: [], places: [], decor: [] };
  map.portals.push({ ...entry, kind: 'sortie', cave: def.id, floor: floor - 1, label: floor === 1 ? 'Sortir du bâtiment' : `Redescendre à l'étage ${floor - 1}` });
  if (!last) map.portals.push({ ...end, kind: 'descente', cave: def.id, floor: floor + 1, label: `Monter à l'étage ${floor + 1}` });
  const spawns: CaveGen['spawns'] = [], lvl = def.level + Math.floor((floor - 1) * 0.7), chests: number[] = [], busy = new Set<number>();
  const keep = (i: number, r: number) => { for (let y = -r; y <= r; y++) for (let x = -r; x <= r; x++) busy.add(i + y * W + x); }; keep(mid(A), 2); keep(mid(B), 2); for (const i of doors) keep(i, 1);
  const put = (defId: string, i: number) => { map.nodes.set(i, { nid: i, def: defId, x: i % W, y: (i / W) | 0, hp: c.nodes[defId].hp, respawnAt: null, hitT: 9 }); chests.push(i); keep(i, 1); };
  const edge = (r: R): number[] => { const l: number[] = []; for (let x = r.x + 1; x < r.x + r.w - 1; x++) l.push(id(x, r.y), id(x, r.y + r.h - 1)); for (let y = r.y + 1; y < r.y + r.h - 1; y++) l.push(id(r.x, y), id(r.x + r.w - 1, y)); return l.filter(i => !busy.has(i) && d[i] >= 0); };
  // coffres : aléatoires dans les pièces, trois scellés autour du maître au dernier étage
  const others = rooms.filter(r => r !== A && r !== B), want = Math.max(2, Math.min(5, rng.int(2, 4) + (rooms.length > 9 ? 1 : 0))); if (c.nodes.coffre_ferre) for (let k = 0, n = 0; k < 40 && n < want && others.length; k++) { const e = edge(rng.pick(others)); if (e.length) { put('coffre_ferre', rng.pick(e)); n++; } }
  if (last && c.nodes.coffre_maitre) for (let n = 0; n < 3; n++) { const e = edge(B); if (e.length) put('coffre_maitre', rng.pick(e)); }
  for (const q of cluesOn(def, floor)) for (let k = 0; k < 40; k++) { const e = edge(rng.pick(others.length ? others : rooms)); if (e.length) { const i = rng.pick(e); map.nodes.set(i, { nid: i, def: q, x: i % W, y: (i / W) | 0, hp: c.nodes[q].hp, respawnAt: null, hitT: 9 }); keep(i, 1); break; } }
  // mobilier : contre les murs, et au centre sans jamais fermer un passage
  for (const r of rooms) {
    const u = USES[r.use!]; for (const i of edge(r)) if (!busy.has(i) && rng.chance(0.24)) { map.decor.push({ kind: rng.pick(u.wall), ...at(i) }); busy.add(i); }
    if (u.mid.length && r !== A && r !== B && r.w >= 7 && r.h >= 7) { const k = rng.pick(u.mid), pts = k === 'pillar' || k === 'grave' ? [[2, 2], [r.w - 3, 2], [2, r.h - 3], [r.w - 3, r.h - 3]] : [[r.w >> 1, r.h >> 1]]; for (const [x, y] of pts) { const i = id(r.x + x, r.y + y); if (!busy.has(i)) { map.decor.push({ kind: k, ...at(i) }); if (k !== 'carpet') busy.add(i); } } }
    for (let x = r.x + 2; x < r.x + r.w - 1; x += 5) { const i = id(x, r.y); if (!doors.has(i - W) && tiles[i - W] === WL && !busy.has(i)) { map.decor.push({ kind: 'torch', ...at(i) }); busy.add(i); } }
  }
  // occupants : par groupes dans les pièces, un gardien devant l'escalier, le maître au bout
  const free = (r: R) => { const l: number[] = []; for (let y = r.y + 1; y < r.y + r.h - 1; y++) for (let x = r.x + 1; x < r.x + r.w - 1; x++) { const i = id(x, y); if (!busy.has(i) && d[i] >= 9 && Math.hypot(x + 0.5 - entry.x, y + 0.5 - entry.y) > 8) l.push(i); } return l; };
  for (const r of others) { const n = rng.chance(0.22) ? 0 : Math.min(3, 1 + Math.round(((r.w * r.h) / 90) * rng.next())); for (let k = 0; k < n; k++) { const l = free(r); if (!l.length) break; const i = rng.pick(l), e = rng.weighted(def.enemies.filter(z => c.enemies[z.id])); if (!e) break; busy.add(i); spawns.push({ def: e.id, ...at(i), level: lvl }); } }
  if (last) spawns.push({ def: def.boss, ...end, level: Math.max(c.enemies[def.boss].level, lvl + 1), boss: true }); else spawns.push({ def: def.donjon!.guard, x: end.x, y: end.y + 1.6, level: lvl + 1, elite: true });
  void cells; return last ? openBossRoom(c, { map, entry, spawns, chests }, def, seed) : { map, entry, spawns, chests };
}
