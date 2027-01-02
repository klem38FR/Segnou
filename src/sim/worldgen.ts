/** Génération déterministe du monde extérieur : relief, biomes, eau, lieux faits main, chemins, ressources. */
import type { BiomeId, CaveDef, Content, MapState, NodeDef, SettlementDef } from '../core/types';
import { T } from '../core/types';
import { fbm, hash2, strSeed } from './rng';
import { tileSolid, type Npc } from './grid';

export const WORLD = 288;
export const BIOMES: BiomeId[] = ['plaine', 'foret', 'marais', 'montagne', 'neige', 'rive'];
export const GROUND: Record<BiomeId, number> = { plaine: T.GRASS, foret: T.FOREST, marais: T.MARSH, montagne: T.ROCK, neige: T.SNOW, rive: T.SAND };
const NATURAL = new Set<number>([T.SAND, T.GRASS, T.FOREST, T.MARSH, T.ROCK, T.SNOW]);
export const isNatural = (t: number) => NATURAL.has(t);
export interface World { map: MapState; biomes: Uint8Array }

/**
 * Version du placement des lieux. 1 : angles fixes des fiches, d'où la même disposition dans tous les mondes ; gardée pour les mondes déjà commencés.
 * 2 : la distance au départ vient de la fiche, la direction vient de la graine, dans un terrain qui ressemble au lieu.
 * 3 : comme 2, mais les villages s'écartent du départ : le centre reste libre pour le domaine. Grottes et donjons gardent leurs distances.
 */
export const GEN = 3;
export function generateWorld(c: Content, seed: number, gen = GEN): World {
  const W = WORLD, H = WORLD, N = W * H, mid = W / 2;
  const tiles = new Uint8Array(N), biomes = new Uint8Array(N);
  const elev = fbm(seed + 11, 46), moist = fbm(seed + 77, 40), temp = fbm(seed + 131, 60, 3), fine = fbm(seed + 200, 9, 2);
  const id = (x: number, y: number) => y * W + x;
  const B = (b: BiomeId) => BIOMES.indexOf(b);
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) {
    const i = id(x, y), dc = Math.hypot(x - mid, y - mid);
    let e = 0.5 + (elev(x, y) - 0.5) * 1.75; const m = 0.5 + (moist(x, y) - 0.5) * 1.7, f = fine(x, y);
    const calm = Math.max(0, Math.min(1, (30 - dc) / 16)); e = e * (1 - calm) + 0.5 * calm;
    const cold = y / H + (temp(x, y) - 0.5) * 0.35;
    let b: BiomeId, t: number;
    if (e < 0.165) { b = 'rive'; t = T.DEEP; }
    else if (e < 0.205) { b = 'rive'; t = T.WATER; }
    else if (e < 0.24 && cold > 0.2) { b = 'rive'; t = T.SAND; }
    else if (e > 0.79 + (f - 0.5) * 0.08) { b = cold < 0.27 ? 'neige' : 'montagne'; t = T.MOUNTAIN; }
    else {
      b = cold < 0.25 ? 'neige' : e > 0.665 ? 'montagne' : m > 0.6 && e < 0.47 ? 'marais' : m + (f - 0.5) * 0.12 > 0.505 ? 'foret' : 'plaine';
      if (dc < 15 + f * 4) b = 'plaine';
      t = GROUND[b];
    }
    // ceinture infranchissable : montagnes, ou eau profonde côté bas
    const edge = Math.min(x, y, W - 1 - x, H - 1 - y);
    if (edge < 4 + f * 5) { t = e < 0.42 ? T.DEEP : T.MOUNTAIN; if (edge < 2 && t !== T.DEEP) t = T.MOUNTAIN; }
    tiles[i] = t; biomes[i] = B(b);
  }
  // rivières sinueuses, avec des gués réguliers (eau peu profonde praticable)
  const wob = fbm(seed + 313, 34, 3); const baseA = hash2(seed, 5, 5) * Math.PI;
  for (let r = 0; r < 3; r++) {
    const a = baseA + (r * Math.PI) / 3 + hash2(seed, r, 9) * 0.5, off = (r === 0 ? 32 : r === 1 ? -58 : 84) + hash2(seed, r, 10) * 12;
    const dx = Math.cos(a), dy = Math.sin(a);
    for (let s = -210; s < 210; s += 0.5) {
      const o = off + (wob(s + 900 * r + 500, r * 50) - 0.5) * 52, px = mid + dx * s - dy * o, py = mid + dy * s + dx * o;
      if (Math.hypot(px - mid, py - mid) < 21) continue;
      const ford = ((s + 210) % 34) < 5;
      for (let j = -3; j <= 3; j++) for (let k = -3; k <= 3; k++) {
        const x = Math.floor(px + k), y = Math.floor(py + j); if (x < 5 || y < 5 || x >= W - 5 || y >= H - 5) continue;
        const d = Math.hypot(k, j), i = id(x, y); if (tiles[i] === T.DEEP && !ford) continue;
        if (d < 1.3) { tiles[i] = ford ? T.WATER : T.DEEP; biomes[i] = B('rive'); }
        else if (d < 2.3) { if (tiles[i] !== T.DEEP) tiles[i] = T.WATER; biomes[i] = B('rive'); }
        else if (d < 3 && tiles[i] !== T.WATER && tiles[i] !== T.DEEP) { tiles[i] = biomes[i] === B('neige') ? T.SNOW : T.SAND; if (tiles[i] === T.SAND) biomes[i] = B('rive'); }
      }
    }
  }
  // mare de départ
  const pa = hash2(seed, 1, 2) * Math.PI * 2, px = mid + Math.cos(pa) * 11, py = mid + Math.sin(pa) * 11;
  for (let y = -6; y <= 6; y++) for (let x = -6; x <= 6; x++) {
    const d = Math.hypot(x, y * 1.2) + (fine(px + x + 40, py + y) - 0.5) * 1.6, i = id(Math.floor(px + x), Math.floor(py + y));
    if (d < 1.8) tiles[i] = T.DEEP; else if (d < 3.6) tiles[i] = T.WATER; else if (d < 4.6) tiles[i] = T.SAND; else continue;
    biomes[i] = B('rive');
  }

  // ---- lieux faits main ----
  const zone = new Uint8Array(N); // 1 : lieu ou abord d'entrée de grotte (sans nœud ni chemin automatique) ; 2 : marge, chemin permis
  const map: MapState = { id: 'monde', kind: 'monde', name: 'Le Dauphiné', w: W, h: H, tiles, explored: new Uint8Array(N), dark: false, nodes: new Map(), creatures: [], npcs: [], villagers: [], structs: [], drops: [], projectiles: [], portals: [], places: [], decor: [] };
  map.places.push({ id: 'depart', name: 'Ton domaine', kind: 'depart', x: mid + 0.5, y: mid + 0.5, r: 6, known: true });
  const taken: { x: number; y: number; r: number }[] = [{ x: mid, y: mid, r: 17 }];
  const spot = (ring: number, angle: number, near: number, far: number, r: number) => {
    const base = Math.max(near, near + Math.max(0, Math.min(1, ring)) * (far - near));
    for (let k = 0; k < 400; k++) {
      const da = (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 3, dist = base + (k % 7) * 1.5 * (k > 40 ? 1 : 0);
      const a = ((angle + da) * Math.PI) / 180;
      const x = Math.round(Math.max(12 + r, Math.min(W - 13 - r, mid + Math.cos(a) * dist))), y = Math.round(Math.max(12 + r, Math.min(H - 13 - r, mid + Math.sin(a) * dist)));
      if (taken.every(t => Math.hypot(t.x - x, t.y - y) > t.r + r + 5)) return { x, y };
    }
    const a = (angle * Math.PI) / 180; return { x: Math.round(mid + Math.cos(a) * base * 0.8), y: Math.round(mid + Math.sin(a) * base * 0.8) };
  };
  /** Placement 2 : parmi 28 directions tirées de la graine, celle dont le terrain convient le mieux ; le tirage départage. */
  const seek = (name: string, ring: number, near: number, far: number, r: number, biome: BiomeId | null) => {
    if (gen < 2) return null; const h = strSeed('lieu:' + name, seed), base = near + Math.max(0, Math.min(1, ring)) * (far - near); let best: { x: number; y: number } | null = null, bs = -1e9;
    for (let k = 0; k < 28; k++) {
      const a = hash2(h, k, 1) * Math.PI * 2, dist = base * (0.96 + 0.08 * hash2(h, k, 2)), x = Math.round(mid + Math.cos(a) * dist), y = Math.round(mid + Math.sin(a) * dist);
      if (x < 12 + r || y < 12 + r || x > W - 13 - r || y > H - 13 - r || !taken.every(t => Math.hypot(t.x - x, t.y - y) > t.r + r + 9)) continue; let fit = 0, wet = 0, n = 0;
      for (let j = -r; j <= r; j += 3) for (let i = -r; i <= r; i += 3) { const q = id(x + i, y + j); n++; if (biome && biomes[q] === B(biome)) fit++; if (tiles[q] === T.DEEP || tiles[q] === T.WATER || tiles[q] === T.MOUNTAIN) wet++; }
      const s = fit / n - 0.6 * (wet / n) + 0.45 * hash2(h, k, 3); if (s > bs) { bs = s; best = { x, y }; }
    }
    return best;
  };
  const flatten = (x0: number, y0: number, r: number, biome: BiomeId | null) => {
    for (let y = -r - 6; y <= r + 6; y++) for (let x = -r - 6; x <= r + 6; x++) {
      const X = x0 + x, Y = y0 + y; if (X < 6 || Y < 6 || X >= W - 6 || Y >= H - 6) continue;
      const d = Math.hypot(x, y) + (fine(X, Y) - 0.5) * 6, i = id(X, Y); if (d > r + 3) continue;
      const bi = biome ? B(biome) : biomes[i]; const wild = tiles[i] === T.MOUNTAIN || tiles[i] === T.DEEP || tiles[i] === T.WATER;
      if (biome) { biomes[i] = bi; tiles[i] = GROUND[biome]; } else if (wild) tiles[i] = GROUND[BIOMES[bi]];
    }
  };
  const targets: number[] = [], guards: Npc[] = [], moved = new Map<number, number>();
  const placeSettlement = (s: SettlementDef) => {
    const lh = s.layout.length, lw = Math.max(...s.layout.map(l => l.length)), r = Math.ceil(Math.hypot(lw, lh) / 2);
    const [near, far] = gen < 3 ? [34 + r * 0.6, 122 - r * 0.5] : [74, 118], p = seek(s.id, s.ring, near, far, r, s.biome) ?? spot(s.ring, s.angle, near, far, r); taken.push({ ...p, r });
    flatten(p.x, p.y, r, s.biome);
    const x0 = p.x - (lw >> 1), y0 = p.y - (lh >> 1);
    let ci = -1, cd = 1e9;
    for (let y = -2; y < lh + 2; y++) for (let x = -2; x < lw + 2; x++) {
      const i = id(x0 + x, y0 + y); zone[i] = x < 0 || y < 0 || x >= lw || y >= lh ? 2 : 1;
      const ch = s.layout[y]?.[x]; if (ch === undefined || ch === ' ') continue;
      let t: number = T.COBBLE;
      switch (ch) {
        case '#': case 'P': t = T.HOUSEWALL; break; case 'r': t = T.ROOF; break; case '_': case 'D': t = T.WOODFLOOR; break;
        case ',': t = GROUND[s.biome] === T.SAND ? T.SAND : T.GRASS; break; case '=': t = T.PATH; break; case '~': t = T.WATER; break; case 'F': t = T.FIELD; break;
        case 'T': map.decor.push({ kind: 'torch', x: x0 + x + 0.5, y: y0 + y + 0.5 }); break;
        case 'W': map.decor.push({ kind: 'well', x: x0 + x + 0.5, y: y0 + y + 0.5 }); break;
        case 'w': map.decor.push({ kind: 'well', x: x0 + x + 0.5, y: y0 + y + 0.5 }); moved.set(id(x0 + x, y0 + y), id(x0 + x + 1, y0 + y)); break; // les chemins contournent toujours son ancienne case
        case '.': break;
        default: {
          const nid = s.npcs[ch];
          if (nid && c.npcs[nid]) {
            // sol : dallage dehors, plancher si un voisin en est
            const near = [s.layout[y]?.[x - 1], s.layout[y]?.[x + 1], s.layout[y - 1]?.[x], s.layout[y + 1]?.[x]];
            if (near.includes('_')) t = T.WOODFLOOR;
            const nx = x0 + x + 0.5, ny = y0 + y + 0.5;
            const n: Npc = { eid: 0, x: nx, y: ny, vx: 0, vy: 0, dir: Math.PI / 2, hp: 100, hpMax: 100, statuses: [], anim: 'idle', animT: 0, flash: 0, def: nid, settlement: s.id, hx: nx, hy: ny, wt: c.npcs[nid].board ? 1e9 : 2 + hash2(seed, x, y) * 6, wx: nx, wy: ny };
            map.npcs.push(n); if (/\d/.test(ch)) targets.push(i); // les lettres, ajoutées plus tard, ne changent pas les chemins des mondes déjà commencés
          }
        }
      }
      tiles[i] = t;
      if ((ch === '.' || ch === '=') && Math.hypot(x - lw / 2, y - lh / 2) < cd) { cd = Math.hypot(x - lw / 2, y - lh / 2); ci = i; }
    }
    if (ci >= 0) targets.push(ci);
    // portes gardées : les trouées de la palissade, et un garde dehors à côté de chacune
    if (s.gate) {
      const at = (x: number, y: number) => s.layout[y]?.[x], open = (l: [number, number][], dir: 'h' | 'v', gx: number, gy: number) => {
        if (!l.length) return; (map.gates ??= []).push({ place: s.id, dir, tiles: l.map(([x, y]) => ({ x: x0 + x, y: y0 + y })) });
        const nx = x0 + gx + 0.5, ny = y0 + gy + 0.5; if (c.npcs[s.gate!.guard]) guards.push({ eid: 0, x: nx, y: ny, vx: 0, vy: 0, dir: Math.PI / 2, hp: 100, hpMax: 100, statuses: [], anim: 'idle', animT: 0, flash: 0, def: s.gate!.guard, settlement: s.id, hx: nx, hy: ny, wt: 1e9, wx: nx, wy: ny });
      }, col = [...Array(lh).keys()], row = [...Array(lw).keys()];
      for (const y of [1, lh - 2]) { const l = row.filter(x => x > 1 && x < lw - 2 && at(x, y) === '=').map(x => [x, y] as [number, number]); open(l, 'h', (l[0]?.[0] ?? 0) - 1, y === 1 ? 0 : lh - 1); }
      for (const x of [1, lw - 2]) { const l = col.filter(y => y > 1 && y < lh - 2 && at(x, y) === '=').map(y => [x, y] as [number, number]); open(l, 'v', x === 1 ? 0 : lw - 1, (l[0]?.[1] ?? 0) - 1); }
    }
    map.places.push({ id: s.id, name: s.name, kind: s.kind, x: (ci >= 0 ? ci % W : p.x) + 0.5, y: (ci >= 0 ? Math.floor(ci / W) : p.y) + 0.5, r: Math.max(lw, lh) / 2, known: false });
  };
  /** Donjon : façade de 9 tuiles, toit derrière, porte au milieu, cour pavée devant. */
  const placeDungeon = (d: CaveDef) => {
    const p = seek(d.id, d.ring, 24, 124, 8, null) ?? spot(d.ring, d.angle, 24, 124, 8); taken.push({ ...p, r: 8 }); flatten(p.x, p.y, 7, null);
    for (let y = -7; y <= 4; y++) for (let x = -6; x <= 6; x++) { const i = id(p.x + x, p.y + y); zone[i] = 1; if (Math.abs(x) <= 4 && y >= -6 && y <= 0) tiles[i] = y < -1 ? T.ROOF : T.HOUSEWALL; else if (Math.abs(x) <= 4 && y > 0 && y <= 3) tiles[i] = T.COBBLE; }
    tiles[id(p.x, p.y)] = T.COBBLE; targets.push(id(p.x, p.y + 3));
    map.portals.push({ x: p.x + 0.5, y: p.y + 0.5, kind: 'cave', cave: d.id, floor: 1, label: d.name });
    map.places.push({ id: d.id, name: d.name, kind: 'cave', x: p.x + 0.5, y: p.y + 0.5, r: 7, known: false });
    for (const x of [-2, 2]) map.decor.push({ kind: 'torch', x: p.x + x + 0.5, y: p.y + 1.5 }); for (const x of [-4, 4]) map.decor.push({ kind: d.theme === 'abbaye' ? 'grave' : 'statue', x: p.x + x + 0.5, y: p.y + 2.5 });
  };
  const placeCave = (d: CaveDef) => {
    const p = seek(d.id, d.ring, 24, 124, 4, d.terrain ?? null) ?? spot(d.ring, d.angle, 24, 124, 4); taken.push({ ...p, r: 4 });
    flatten(p.x, p.y, 3, null);
    for (let y = -3; y <= 2; y++) for (let x = -3; x <= 3; x++) {
      const i = id(p.x + x, p.y + y); zone[i] = 1;
      if (y <= 0 && Math.hypot(x, y * 1.1) < 3.4 && !(x === 0 && y === 0) && !(y === 0 && Math.abs(x) > 2)) tiles[i] = T.MOUNTAIN;
    }
    tiles[id(p.x, p.y)] = T.ROCK; tiles[id(p.x, p.y + 1)] = T.PATH; targets.push(id(p.x, p.y + 1));
    map.portals.push({ x: p.x + 0.5, y: p.y + 0.5, kind: 'cave', cave: d.id, floor: 1, label: d.name });
    map.places.push({ id: d.id, name: d.name, kind: 'cave', x: p.x + 0.5, y: p.y + 0.5, r: 5, known: false });
    if (d.theme === 'crypte') map.decor.push({ kind: 'grave', x: p.x - 1.5, y: p.y + 2.5 }, { kind: 'grave', x: p.x + 2.5, y: p.y + 1.5 });
    if (d.theme === 'mine') map.decor.push({ kind: 'cart', x: p.x + 2.5, y: p.y + 1.5 });
    map.decor.push({ kind: 'torch', x: p.x + 1.5, y: p.y + 1.5 });
  };
  for (const s of c.settlements) placeSettlement(s); map.npcs.push(...guards);
  for (const d of c.caves) if (!d.donjon) placeCave(d);
  for (const d of c.caves) if (d.donjon) placeDungeon(d); // après les grottes : leurs emplacements ne bougent pas
  // ceux qui ont quitté leur village, à côté du lieu où ils se sont retirés
  for (const n of Object.values(c.npcs)) { const q = n.away && map.places.find(q => q.id === n.away!.place); if (!q) continue; const k = c.caves.find(d => d.id === q.id)?.donjon ? 3 : 2, x = q.x + k, y = q.y + k; map.npcs.push({ eid: 0, x, y, vx: 0, vy: 0, dir: Math.PI / 2, hp: 100, hpMax: 100, statuses: [], anim: 'idle', animT: 0, flash: 0, def: n.id, settlement: n.away!.from, hx: x, hy: y, wt: 1e9, wx: x, wy: y } as Npc); }
  carvePaths(tiles, zone, map, targets, id(mid, mid), seed, moved);

  // ---- ressources ----
  const start = (x: number, y: number) => Math.hypot(x - mid, y - mid);
  const add = (def: string, x: number, y: number) => { const n = id(x, y); map.nodes.set(n, { nid: n, def, x, y, hp: c.nodes[def].hp, respawnAt: null, hitT: 9 }); };
  const near = new Uint8Array(N);
  for (let i = 0; i < N; i++) if (tiles[i] === T.PATH || tiles[i] === T.BRIDGE) near[i] = 1;
  for (let y = 5; y < H - 5; y++) for (let x = 5; x < W - 5; x++) {
    const i = id(x, y); if (zone[i] || start(x, y) < 3) continue;
    const t = tiles[i], water = t === T.WATER; if (!water && !NATURAL.has(t)) continue;
    const list = c.biomes[BIOMES[biomes[i]]].nodes; let r = hash2(seed + 4242, x, y);
    // bosquets et clairières : la densité varie doucement
    const k = 0.45 + 1.1 * moist(x * 3 + 700, y * 3);
    for (const e of list) {
      const d = c.nodes[e.id]; if (!d || (d.sprite === 'fishspot') !== water) continue;
      const p = e.density * (water ? 1 : k); if (r < p) { add(e.id, x, y); break; } r -= p;
    }
  }
  // garantie de départ : au moins quelques nœuds de chaque famille à moins de 10 tuiles
  const NEED: { sprites: NodeDef['sprite'][]; n: number }[] = [{ sprites: ['oak', 'birch', 'pine'], n: 9 }, { sprites: ['rock'], n: 6 }, { sprites: ['flax', 'reeds', 'bush'], n: 6 }, { sprites: ['berrybush'], n: 5 }, { sprites: ['herb', 'flower'], n: 3 }];
  let salt = 0;
  for (const q of NEED) {
    const defs = Object.values(c.nodes).filter(d => q.sprites.includes(d.sprite) && (q.sprites[0] !== 'oak' || d.tool === 'hache')).sort((a, b) => a.minPower - b.minPower || q.sprites.indexOf(a.sprite) - q.sprites.indexOf(b.sprite));
    const fib = defs.filter(d => d.drops.some(o => /fibre/.test(o.id))); const def = (q.sprites.includes('flax') && fib[0]) || defs[0]; if (!def) continue;
    let have = 0; for (const nd of map.nodes.values()) if (start(nd.x + 0.5, nd.y + 0.5) < 9.5 && nd.def === def.id) have++;
    for (let k = 0; k < 900 && have < q.n; k++) {
      const a = hash2(seed + 9, salt, k) * Math.PI * 2, r = 4.5 + hash2(seed + 10, salt, k) * 4.7, x = Math.floor(mid + Math.cos(a) * r), y = Math.floor(mid + Math.sin(a) * r), i = id(x, y);
      if (map.nodes.has(i) || !NATURAL.has(tiles[i])) continue; add(def.id, x, y); have++;
    }
    salt++;
  }
  // caches de pillards loin des chemins
  const chest = Object.values(c.nodes).find(d => d.sprite === 'chestloot');
  if (chest) for (let k = 0, n = 0; k < 600 && n < 26; k++) {
    const x = 10 + Math.floor(hash2(seed + 61, k, 1) * (W - 20)), y = 10 + Math.floor(hash2(seed + 61, k, 2) * (H - 20)), i = id(x, y);
    if (start(x, y) < 40 || zone[i] || near[i] || !NATURAL.has(tiles[i])) continue; add(chest.id, x, y); n++;
  }
  // paquetages abandonnés : trouvailles modestes, partout sauf au départ
  if (c.nodes.depouille) for (let k = 0, n = 0; k < 700 && n < 34; k++) {
    const x = 10 + Math.floor(hash2(seed + 67, k, 1) * (W - 20)), y = 10 + Math.floor(hash2(seed + 67, k, 2) * (H - 20)), i = id(x, y);
    if (start(x, y) < 24 || zone[i] || near[i] || map.nodes.has(i) || !NATURAL.has(tiles[i])) continue; add('depouille', x, y); n++;
  }
  return { map, biomes };
}

/** Dijkstra unique depuis le départ : chaque cible est reliée par l'arbre des chemins, donc toujours atteignable. */
function carvePaths(tiles: Uint8Array, zone: Uint8Array, map: MapState, targets: number[], start: number, seed: number, moved: Map<number, number>) {
  const W = map.w, N = tiles.length, dist = new Float64Array(N).fill(Infinity), prev = new Int32Array(N).fill(-1), decor = new Set(map.decor.filter(d => d.kind !== 'torch').map(d => { const i = Math.floor(d.y) * W + Math.floor(d.x); return moved.get(i) ?? i; }));
  const costOf = (i: number) => {
    const x = i % W, y = (i / W) | 0; if (x < 5 || y < 5 || x >= W - 5 || y >= W - 5) return 1e6;
    const t = tiles[i]; if (decor.has(i)) return 4000;
    if (t === T.HOUSEWALL || t === T.ROOF) return 4000;
    if (zone[i]) return t === T.MOUNTAIN ? 3000 : 1;
    const j = hash2(seed + 3, x >> 1, y >> 1) * 1.5;
    return t === T.MOUNTAIN ? 9 + j : t === T.DEEP ? 7 : t === T.WATER ? 4 : t === T.MARSH ? 2.2 + j : 1 + j;
  };
  // une case est évaluée depuis chacune de ses voisines : son coût, qui ne change pas pendant la recherche, est calculé une fois
  const costs = new Float64Array(N), cost = (i: number) => costs[i] || (costs[i] = costOf(i));
  // tas binaire minimal
  const hk: number[] = [], hv: number[] = [];
  const push = (k: number, v: number) => { let i = hk.length; hk.push(k); hv.push(v); while (i) { const p = (i - 1) >> 1; if (hk[p] <= k) break; hk[i] = hk[p]; hv[i] = hv[p]; i = p; } hk[i] = k; hv[i] = v; };
  const pop = () => { const v = hv[0], k = hk.pop()!, w = hv.pop()!; const n = hk.length; if (n) { let i = 0; for (;;) { let c = 2 * i + 1; if (c >= n) break; if (c + 1 < n && hk[c + 1] < hk[c]) c++; if (hk[c] >= k) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = w; } return v; };
  dist[start] = 0; push(0, start); const done = new Uint8Array(N);
  while (hk.length) {
    const i = pop(); if (done[i]) continue; done[i] = 1; const x = i % W;
    for (const n of [x ? i - 1 : -1, x < W - 1 ? i + 1 : -1, i - W, i + W]) {
      if (n < 0 || n >= N || done[n]) continue; const d = dist[i] + cost(n); if (d < dist[n]) { dist[n] = d; prev[n] = i; push(d, n); }
    }
  }
  const pave = (i: number, main: boolean) => {
    const t = tiles[i];
    if (zone[i]) { if (main && (tileSolid(t) || zone[i] === 2)) tiles[i] = T.PATH; return; }
    if (t === T.WATER || t === T.DEEP) tiles[i] = T.BRIDGE; else if (main ? t !== T.BRIDGE : t === T.MOUNTAIN || (NATURAL.has(t) && hash2(seed + 8, i, 0) < 0.7)) tiles[i] = T.PATH;
  };
  const seen = new Uint8Array(N);
  for (const t of targets) for (let i = t; i >= 0 && !seen[i]; i = prev[i]) { seen[i] = 1; pave(i, true); if (i % W < W - 6) pave(i + 1, false); if (decor.has(i)) map.decor = map.decor.filter(d => Math.floor(d.y) * W + Math.floor(d.x) !== i); }
}
