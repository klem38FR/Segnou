import type { Content, CreatureState, DropState, MapState, NodeState, NpcState, ProjectileState, StructState, ItemStack } from '../core/types';
import { T } from '../core/types';
import { SOLID_DECOR } from './dungeongen';

/** Champs internes ajoutés aux états du contrat (sauvegardés, ignorés par l'UI et le rendu). */
export type Cr = CreatureState & { si?: number; wx?: number; wy?: number; stuck?: number; sumT?: number; chef?: number /* maître : multiplicateur de ses coups */; moveT?: number /* avant la prochaine attaque annoncée */; last?: string /* la dernière */; rush?: { dir: number; left: number } /* charge en cours */; burnT?: number /* avant la prochaine morsure du sol brûlant */; shootT?: number; hx?: number; hy?: number; seen?: boolean; rank?: number; boost?: number; shred?: { pct: number; t: number }; own?: number /* invocation : joueur qui l'a appelée */; foc?: number /* joueur dont elle s'occupe */; focT?: number /* jusqu'à quand */; by?: Record<number, number> /* joueurs qui l'ont blessée, et quand */; qui?: number /* corps d'un joueur, en duel */ };
export type Npc = NpcState & { hx: number; hy: number; wt: number; wx: number; wy: number };
export type Dr = DropState & { bag?: ItemStack[]; noAuto?: boolean; own?: string /* personnage à qui il est réservé */ };
export type Pr = ProjectileState & { dmg: number; crit?: boolean; basic?: boolean; type: import('../core/types').DamageType; status?: import('../core/types').Statuses; pierce?: boolean; aoe?: number; hit?: number[]; ally?: boolean; src?: string; use?: import('../core/types').ItemStack /* arme qui a tiré : usée au premier impact */; own?: number /* joueur qui l'a tiré */; soin?: number /* flèche de soin : part de la vie rendue */ };

const SOLID = new Set<number>([T.VOID, T.DEEP, T.HOUSEWALL, T.CAVEWALL, T.MOUNTAIN, T.LAVA, T.CRYPTWALL, T.ROOF]);
export const tileSolid = (t: number) => SOLID.has(t);

/** Qui se déplace : les villageois et PNJ passent les portes fermées ; l'eau, même peu profonde, arrête les créatures terrestres. */
export type Who = 'joueur' | 'creature' | 'terrestre' | 'villageois';
const PASSE_EAU = new Set(['bat', 'ghost', 'wyvern', 'drac']);
/** Seules les créatures volantes, les spectres et les dracs passent au-dessus ou au travers de l'eau. */
export const whoOf = (d: { sprite: string }): Who => (PASSE_EAU.has(d.sprite) ? 'creature' : 'terrestre');

/** Eau sous les ponts bâtis : la case devient T.BRIDGE tant que le pont tient, puis reprend sa tuile. */
const SOUS = new WeakMap<MapState, Map<number, number>>();

/** Index spatial d'une carte : tout test de collision est un accès tableau. */
export class MapIndex {
  tile: Uint8Array;   // 1 = tuile infranchissable
  node: Uint8Array;   // 1 = nœud solide présent
  st: Uint8Array;     // 0 libre, 1 solide, 2 porte fermée
  sid: Int32Array;    // construction (hors sol)
  floor: Int32Array;  // sol construit
  shut: Uint8Array;   // 1 = porte de village fermée au joueur
  byId = new Map<number, StructState>();
  depleted = new Set<number>();
  towers: StructState[] = []; lights: { x: number; y: number; r: number }[] = []; heats: { x: number; y: number; r: number }[] = []; spikes = false;
  constructor(public map: MapState, public c: Content) {
    const n = map.w * map.h;
    this.tile = new Uint8Array(n); this.node = new Uint8Array(n); this.st = new Uint8Array(n); this.sid = new Int32Array(n); this.floor = new Int32Array(n); this.shut = new Uint8Array(n);
    for (let i = 0; i < n; i++) if (SOLID.has(map.tiles[i])) this.tile[i] = 1;
    for (const d of map.decor) if (SOLID_DECOR.has(d.kind)) this.tile[Math.floor(d.y) * map.w + Math.floor(d.x)] = 1;
    for (const nd of map.nodes.values()) this.syncNode(nd);
    this.syncStructs();
  }
  syncNode(nd: NodeState) {
    const i = nd.y * this.map.w + nd.x, d = this.c.nodes[nd.def];
    this.node[i] = nd.respawnAt === null && d?.solid ? 1 : 0;
    if (nd.respawnAt === null) this.depleted.delete(nd.nid); else this.depleted.add(nd.nid);
  }
  removeNode(nid: number) { this.node[nid] = 0; this.depleted.delete(nid); this.map.nodes.delete(nid); }
  syncStructs() {
    this.st.fill(0); this.sid.fill(0); this.floor.fill(0); this.byId.clear(); this.towers = []; this.lights = []; this.heats = []; this.spikes = false; const avant = SOUS.get(this.map), eau = new Map<number, number>();
    for (const s of this.map.structs) {
      const d = this.c.builds[s.def]; if (!d) continue;
      this.byId.set(s.sid, s);
      const cx = s.x + d.w / 2, cy = s.y + d.h / 2;
      if (d.tower) this.towers.push(s);
      if (d.spikes) this.spikes = true;
      if (d.light && !s.out) this.lights.push({ x: cx, y: cy, r: d.light });
      if (d.heat) this.heats.push({ x: cx, y: cy, r: 4 });
      for (let y = s.y; y < s.y + d.h; y++) for (let x = s.x; x < s.x + d.w; x++) {
        const i = y * this.map.w + x;
        if (d.bridge) { const t = avant?.get(i) ?? this.map.tiles[i]; if (t === T.WATER || t === T.DEEP) eau.set(i, t); }
        if (d.floor) this.floor[i] = s.sid;
        else { this.sid[i] = s.sid; this.st[i] = d.door ? (s.open ? 0 : 2) : d.solid ? 1 : 0; }
      }
    }
    if (avant) for (const [i, t] of avant) if (!eau.has(i)) { this.map.tiles[i] = t; this.tile[i] = SOLID.has(t) ? 1 : 0; }
    for (const i of eau.keys()) { this.map.tiles[i] = T.BRIDGE; this.tile[i] = 0; } if (avant || eau.size) SOUS.set(this.map, eau);
  }
  inside(x: number, y: number) { return x >= 0 && y >= 0 && x < this.map.w && y < this.map.h; }
  /** Bloc plein (tuile ou construction), hors nœuds. */
  box(x: number, y: number, who: Who): boolean {
    if (!this.inside(x, y)) return true;
    const i = y * this.map.w + x;
    return this.tile[i] === 1 || (who === 'terrestre' && this.map.tiles[i] === T.WATER) || this.st[i] === 1 || (who === 'joueur' && this.shut[i] === 1) || (this.st[i] === 2 && who !== 'villageois');
  }
  blocked(x: number, y: number, who: Who = 'joueur'): boolean { return this.box(x, y, who) || this.node[y * this.map.w + x] === 1; }
  structAt(x: number, y: number): StructState | null {
    if (!this.inside(x, y)) return null;
    const i = y * this.map.w + x; const s = this.sid[i] || this.floor[i];
    return s ? this.byId.get(s) ?? null : null;
  }
  /** Déplacement d'un cercle avec glissement le long des obstacles. Renvoie la distance réellement parcourue. */
  move(a: { x: number; y: number }, dx: number, dy: number, r: number, who: Who): number {
    const L = Math.hypot(dx, dy); if (L < 1e-6 || !Number.isFinite(L)) return 0;
    const n = Math.ceil(L / 0.25), ox = a.x, oy = a.y;
    for (let k = 0; k < n; k++) {
      const px = a.x, py = a.y;
      a.x += dx / n; a.y += dy / n;
      for (let it = 0; it < 3; it++) if (!this.pushOut(a, r, who)) break;
      if (this.box(Math.floor(a.x), Math.floor(a.y), who) || this.overlapBox(a, r - 0.06, who)) { a.x = px; a.y = py; break; }
    }
    return Math.hypot(a.x - ox, a.y - oy);
  }
  private overlapBox(a: { x: number; y: number }, r: number, who: Who): boolean {
    const x0 = Math.floor(a.x - r), x1 = Math.floor(a.x + r), y0 = Math.floor(a.y - r), y1 = Math.floor(a.y + r);
    for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) if (this.box(x, y, who)) {
      const qx = Math.max(x, Math.min(a.x, x + 1)) - a.x, qy = Math.max(y, Math.min(a.y, y + 1)) - a.y;
      if (qx * qx + qy * qy < r * r) return true;
    }
    return false;
  }
  private pushOut(a: { x: number; y: number }, r: number, who: Who): boolean {
    let hit = false; const cx = Math.floor(a.x), cy = Math.floor(a.y);
    for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) {
      if (this.box(x, y, who)) {
        const nx = Math.max(x, Math.min(a.x, x + 1)), ny = Math.max(y, Math.min(a.y, y + 1));
        let ex = a.x - nx, ey = a.y - ny; const d2 = ex * ex + ey * ey;
        if (d2 >= r * r) continue;
        hit = true;
        if (d2 < 1e-9) { // centre dans le bloc : sortie par le bord le plus proche
          const l = a.x - x, ri = x + 1 - a.x, u = a.y - y, dn = y + 1 - a.y, m = Math.min(l, ri, u, dn);
          if (m === l) a.x = x - r; else if (m === ri) a.x = x + 1 + r; else if (m === u) a.y = y - r; else a.y = y + 1 + r;
        } else { const d = Math.sqrt(d2); ex /= d; ey /= d; a.x = nx + ex * r; a.y = ny + ey * r; }
      } else if (this.node[y * this.map.w + x]) {
        const R = r + 0.32; let ex = a.x - (x + 0.5), ey = a.y - (y + 0.5); let d = Math.hypot(ex, ey);
        if (d >= R) continue;
        hit = true; if (d < 1e-6) { ex = 1; ey = 0; d = 1; }
        a.x = x + 0.5 + (ex / d) * R; a.y = y + 0.5 + (ey / d) * R;
      }
    }
    return hit;
  }
  /** Case libre la plus proche (secours anti-blocage, apparitions). */
  nearestFree(x: number, y: number, who: Who = 'joueur', max = 24): { x: number; y: number } {
    const cx = Math.floor(x), cy = Math.floor(y);
    for (let r = 0; r <= max; r++) {
      let best: { x: number; y: number } | null = null, bd = 1e9;
      for (let j = -r; j <= r; j++) for (let i = -r; i <= r; i++) {
        if (Math.max(Math.abs(i), Math.abs(j)) !== r || this.blocked(cx + i, cy + j, who)) continue;
        const d = i * i + j * j; if (d < bd) { bd = d; best = { x: cx + i + 0.5, y: cy + j + 0.5 }; }
      }
      if (best) return best;
    }
    return { x, y };
  }
  /** Ligne libre entre deux points (échantillonnage au quart de tuile). */
  clear(x0: number, y0: number, x1: number, y1: number, nodes: boolean, who: Who = 'creature'): boolean {
    const L = Math.hypot(x1 - x0, y1 - y0), n = Math.ceil(L * 3);
    for (let k = 1; k < n; k++) {
      const x = Math.floor(x0 + ((x1 - x0) * k) / n), y = Math.floor(y0 + ((y1 - y0) * k) / n);
      if (nodes ? this.blocked(x, y, who) : this.box(x, y, who) && this.map.tiles[y * this.map.w + x] !== T.DEEP) return false;
    }
    return true;
  }
  /** Passage libre en ligne droite pour un cercle de rayon r, nœuds compris : ce que `move` parcourt sans rien toucher. */
  wide(x0: number, y0: number, x1: number, y1: number, r: number, who: Who): boolean {
    const n = Math.max(1, Math.ceil(Math.hypot(x1 - x0, y1 - y0) * 5)), a = { x: 0, y: 0 };
    for (let k = 1; k <= n; k++) {
      a.x = x0 + ((x1 - x0) * k) / n; a.y = y0 + ((y1 - y0) * k) / n; if (this.overlapBox(a, r, who)) return false;
      const cx = Math.floor(a.x), cy = Math.floor(a.y); for (let y = cy - 1; y <= cy + 1; y++) for (let x = cx - 1; x <= cx + 1; x++) if (this.inside(x, y) && this.node[y * this.map.w + x] && Math.hypot(a.x - x - 0.5, a.y - y - 0.5) < r + 0.32) return false;
    }
    return true;
  }
  /** Chemin le plus court de case en case (quatre directions), puis coins inutiles retirés. Null si le but est hors d'atteinte dans un rayon de R tuiles. */
  route(x0: number, y0: number, x1: number, y1: number, r: number, who: Who, R = 44): { x: number; y: number }[] | null {
    const N = 2 * R + 1, sx = Math.floor(x0), sy = Math.floor(y0), ox = sx - R, oy = sy - R, gx = Math.floor(x1) - ox, gy = Math.floor(y1) - oy;
    if (gx < 0 || gy < 0 || gx >= N || gy >= N) return null;
    const from = new Int32Array(N * N).fill(-1), start = R * N + R, goal = gy * N + gx, q = [start]; from[start] = start;
    for (let k = 0; k < q.length && from[goal] < 0; k++) {
      const i = q[k], x = i % N, y = (i / N) | 0;
      for (let e = 0; e < 4; e++) {
        const nx = x + (e === 0 ? 1 : e === 1 ? -1 : 0), ny = y + (e === 2 ? 1 : e === 3 ? -1 : 0); if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
        const j = ny * N + nx; if (from[j] >= 0 || this.blocked(nx + ox, ny + oy, who)) continue; from[j] = i; q.push(j);
      }
    }
    if (from[goal] < 0) return null;
    const cells: { x: number; y: number }[] = []; for (let i = goal; i !== start; i = from[i]) cells.unshift({ x: (i % N) + ox + 0.5, y: ((i / N) | 0) + oy + 0.5 });
    const out: { x: number; y: number }[] = []; let a = { x: x0, y: y0 };
    for (let i = 0; i < cells.length;) { let j = i; while (j + 1 < cells.length && this.wide(a.x, a.y, cells[j + 1].x, cells[j + 1].y, r, who)) j++; a = cells[j]; out.push(a); i = j + 1; }
    return out;
  }
}

/** Champ de distances local autour d'un but, partagé par tous les poursuivants. */
export class Flow {
  size: number; d: Float32Array; ox = 0; oy = 0; age = 99; tx = -1; ty = -1;
  private q: number[][] = [];
  /** R : demi-côté du champ, en tuiles. */
  constructor(public breaking: boolean, public R = 22) { this.size = R * 2 + 1; this.d = new Float32Array(this.size * this.size); }
  compute(ix: MapIndex, gx: number, gy: number) {
    const N = this.size, d = this.d, R = this.R; this.ox = gx - R; this.oy = gy - R; this.tx = gx; this.ty = gy; this.age = 0;
    d.fill(1e9); d[R * N + R] = 0;
    // file à seaux : coûts entiers (1 pas, +10 pour démolir une construction)
    const q = this.q; q.length = 0; q[0] = [R * N + R];
    for (let c = 0; c < q.length; c++) {
      const b = q[c]; if (!b) continue;
      for (let k = 0; k < b.length; k++) {
        const i = b[k]; if (d[i] !== c) continue;
        const x = i % N, y = (i / N) | 0;
        for (let e = 0; e < 4; e++) {
          const nx = x + (e === 0 ? 1 : e === 1 ? -1 : 0), ny = y + (e === 2 ? 1 : e === 3 ? -1 : 0);
          if (nx < 0 || ny < 0 || nx >= N || ny >= N) continue;
          const wx = nx + this.ox, wy = ny + this.oy; if (!ix.inside(wx, wy)) continue;
          const wi = wy * ix.map.w + wx; if (ix.tile[wi] || ix.node[wi] || ix.map.tiles[wi] === T.WATER) continue; // les poursuivants contournent l'eau
          let w = 1; if (ix.st[wi]) { if (!this.breaking) continue; w = 11; }
          const ni = ny * N + nx, nc = c + w;
          if (nc < d[ni]) { d[ni] = nc; (q[nc] ??= []).push(ni); }
        }
      }
    }
  }
  at(x: number, y: number): number { const i = x - this.ox, j = y - this.oy; return i < 0 || j < 0 || i >= this.size || j >= this.size ? 1e9 : this.d[j * this.size + i]; }
  /** Meilleure case voisine vers le but, ou null si inaccessible. */
  next(x: number, y: number): { x: number; y: number } | null {
    const here = this.at(x, y); let best = here, bx = 0, by = 0;
    for (let j = -1; j <= 1; j++) for (let i = -1; i <= 1; i++) {
      if (!i && !j) continue;
      if (i && j && (this.at(x + i, y) >= 1e9 || this.at(x, y + j) >= 1e9)) continue;
      if (i && j && this.breaking) continue;
      const v = this.at(x + i, y + j); if (v < best) { best = v; bx = i; by = j; }
    }
    return best < here ? { x: x + bx, y: y + by } : null;
  }
}
