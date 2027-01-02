/** Terrain : cuisson par morceaux de 8x8 tuiles (classification organique au pixel + détails vectoriels), en cache. */
import { T, type MapState, type SeasonId } from '../core/types';
import { masonry, planks } from './structs';
import { Ctx, DYE, INK, TAU, blob, box, clipped, ell, hash, limb, lineW, ln, mix, mkCanvas, poly, rgb, setLine, shade } from './util';

export const CHUNK = 8;
const N = 256, NS = 8; // bruit périodique : 256 échantillons, 8 par tuile (période 32 tuiles)
const NOISE = (() => {
  const mk = (cell: number, s: number) => { const g = N / cell, o = new Float32Array(N * N); for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const gx = x / cell, gy = y / cell, x0 = gx | 0, y0 = gy | 0; let fx = gx - x0, fy = gy - y0; fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); const a = hash(x0 % g, y0 % g, s), b = hash((x0 + 1) % g, y0 % g, s), c = hash(x0 % g, (y0 + 1) % g, s), d = hash((x0 + 1) % g, (y0 + 1) % g, s); o[y * N + x] = (a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy) * 2 - 1; } return o; };
  const a = mk(16, 1), b = mk(8, 2), c = mk(4, 3), out = new Float32Array(N * N), warp = new Float32Array(N * N);
  for (let i = 0; i < N * N; i++) { out[i] = a[i] * 0.65 + b[i] * 0.4 + c[i] * 0.2; warp[i] = b[i] * 0.55 + c[i] * 0.45; } return { patch: out, warp };
})();

type Tones = [string, string, string]; // sombre, base, clair
interface Pal { tone: Uint32Array /* 32 classes x 4 (sombre, base, clair, bord) */; hex: Record<number, Tones> }
const u32 = (c: string) => { const v = rgb(c); return (255 << 24 | v[2] << 16 | v[1] << 8 | v[0]) >>> 0; };
const CLASSES = 32, C_FACE = 24, C_TOP = 25; // faces de falaise
export function groundTones(season: SeasonId, theme?: string): Record<number, Tones> {
  const g: Record<SeasonId, { grass: Tones; forest: Tones; marsh: Tones }> = {
    printemps: { grass: ['#6c9143', '#7a9f4b', '#8bae56'], forest: ['#4d7038', '#59803f', '#668c47'], marsh: ['#55653f', '#647449', '#728254'] },
    ete: { grass: ['#72893e', '#829847', '#94a653'], forest: ['#4b6b36', '#56783d', '#638545'], marsh: ['#56613b', '#656f45', '#737c50'] },
    automne: { grass: ['#8a7d3f', '#9b8c48', '#ab9a53'], forest: ['#7d5a30', '#8d6737', '#9d7540'], marsh: ['#5f5a3a', '#6d6643', '#7a724d'] },
    hiver: { grass: ['#b9bfae', '#dde3e2', '#ebf0ef'], forest: ['#a5ada0', '#cbd3d0', '#dde4e2'], marsh: ['#828c82', '#9ba6a0', '#b9c4c0'] },
  };
  const s = g[season], w = season === 'hiver', cave: Tones = theme === 'mine' ? ['#6a5341', '#78604b', '#857057'] : theme === 'antre' ? ['#4c4a50', '#5a565c', '#686269'] : ['#635a53', '#71675e', '#7f7469'];
  const HALL: Record<string, Tones> = { bastion: ['#6f685e', '#7b7367', '#887f72'], abbaye: ['#8a8068', '#988d73', '#a59a80'], manoir: ['#5a4650', '#66505a', '#725a65'], tour: ['#55657c', '#60718a', '#6c7e98'], citadelle: ['#544a60', '#5f546c', '#6b5f79'] };
  if (theme && HALL[theme]) cave.splice(0, 3, ...HALL[theme]);
  return {
    [T.VOID]: ['#17121a', '#17121a', '#17121a'], [T.DEEP]: ['#2f5a78', '#356484', '#3b6d8d'], [T.WATER]: ['#44809a', '#4b8aa3', '#5596ab'], [T.SAND]: w ? ['#cfc6ac', '#dcd6c4', '#e8e6dc'] : ['#cdb179', '#d9bf88', '#e2cb98'],
    [T.GRASS]: s.grass, [T.FOREST]: s.forest, [T.MARSH]: s.marsh, [T.ROCK]: ['#948b7b', '#a39a88', '#b2a996'], [T.SNOW]: ['#d5dfe4', '#e6edef', '#f3f6f5'], [T.PATH]: w ? ['#a59176', '#b5a288', '#cbbda6'] : ['#a58157', '#b38f63', '#bf9d70'],
    [T.FIELD]: ['#76512f', '#835b37', '#8f6640'], [T.COBBLE]: ['#80776a', '#80776a', '#80776a'], [T.CAVEFLOOR]: cave, [T.CAVEWALL]: [shade(cave[0], -0.62), shade(cave[0], -0.56), shade(cave[0], -0.5)], [T.MOUNTAIN]: w ? ['#b3b3ac', '#dfe4e4', '#f1f4f3'] : ['#857c70', '#958b7d', '#a79c8c'], [T.LAVA]: ['#c9401f', '#e4652a', '#f39a3c'], [T.CRYPTFLOOR]: ['#6a6a72', '#6a6a72', '#6a6a72'],
    [C_FACE]: [shade(cave[0], -0.18), shade(cave[1], -0.04), shade(cave[2], 0.12)], [C_TOP]: ['#5f564f', '#746a60', '#887d70'],
  };
}
const UNDER = new Uint8Array(32); for (let i = 0; i < 32; i++) UNDER[i] = i; UNDER[T.WOODFLOOR] = UNDER[T.HOUSEWALL] = UNDER[T.ROOF] = T.PATH; UNDER[T.BRIDGE] = T.WATER; UNDER[T.CRYPTWALL] = T.CRYPTFLOOR;
const isWater = (c: number) => c === T.WATER || c === T.DEEP;
const isWall = (c: number) => c === T.CAVEWALL || c === T.MOUNTAIN;

/** Pierre des murs de chaque donjon. */
const WALLS: Record<string, string> = { bastion: '#8a7f70', abbaye: '#b8aa88', manoir: '#7d5a60', tour: '#6f85a4', citadelle: '#6d5f80' };
interface Chunk { cv: HTMLCanvasElement; sum: number; px: number; used: number }
export class Terrain {
  private chunks = new Map<number, Chunk>(); private free: HTMLCanvasElement[] = []; private pal!: Pal; private key = ''; private map: MapState | null = null; private tick = 0; private season: SeasonId = 'ete';
  /** Temps de cuisson cumulé (diagnostic). */ baked = 0;
  setContext(map: MapState, season: SeasonId) {
    const k = season + (map.theme ?? ''); if (map !== this.map || k !== this.key) { for (const c of this.chunks.values()) this.free.push(c.cv); this.chunks.clear(); this.map = map; }
    if (k !== this.key) { this.key = k; this.season = season; const hex = groundTones(season, map.theme), tone = new Uint32Array(CLASSES * 4); for (const i in hex) { const h = hex[i]; for (let j = 0; j < 3; j++) tone[+i * 4 + j] = u32(h[j]); tone[+i * 4 + 3] = u32(shade(h[0], -0.3)); } this.pal = { tone, hex }; }
  }
  private sumOf(cx: number, cy: number) { const m = this.map!, W = m.w, H = m.h, t = m.tiles; let s = 17; for (let y = cy * CHUNK - 1, y1 = y + CHUNK + 3; y < y1; y++) { if (y < 0 || y >= H) continue; for (let x = Math.max(0, cx * CHUNK - 2), x1 = Math.min(W, cx * CHUNK + CHUNK + 2); x < x1; x++) s = Math.imul(s, 31) + t[y * W + x] | 0; } return s; }
  /** Dessine le terrain visible. ox, oy : position écran (px périphérique) de l'origine du monde ; s : px par tuile ; px : résolution de cuisson. */
  draw(c: Ctx, ox: number, oy: number, s: number, vw: number, vh: number, px: number) {
    const m = this.map!; this.tick++; const cs = CHUNK * s, x0 = Math.max(0, Math.floor(-ox / cs)), y0 = Math.max(0, Math.floor(-oy / cs)), x1 = Math.min(Math.ceil(m.w / CHUNK) - 1, Math.floor((vw - ox) / cs)), y1 = Math.min(Math.ceil(m.h / CHUNK) - 1, Math.floor((vh - oy) / cs));
    let budget = 3; const t0 = performance.now();
    for (let cy = y0; cy <= y1; cy++) for (let cx = x0; cx <= x1; cx++) {
      const k = cy * 4096 + cx; let ch = this.chunks.get(k); const sum = this.sumOf(cx, cy);
      if (!ch || ch.sum !== sum || (ch.px !== px && budget-- > 0)) ch = this.bake(cx, cy, px, k, sum); ch.used = this.tick;
      const a = Math.round(ox + cx * cs), b = Math.round(oy + cy * cs), a2 = Math.round(ox + (cx + 1) * cs), b2 = Math.round(oy + (cy + 1) * cs);
      if (a2 - a === ch.cv.width && b2 - b === ch.cv.height) c.drawImage(ch.cv, a, b); else c.drawImage(ch.cv, a, b, a2 - a, b2 - b);
    }
    // préchauffe la couronne voisine, un morceau par image
    if (performance.now() - t0 < 4) pre: for (let cy = Math.max(0, y0 - 1); cy <= Math.min(Math.ceil(m.h / CHUNK) - 1, y1 + 1); cy++) for (let cx = Math.max(0, x0 - 1); cx <= Math.min(Math.ceil(m.w / CHUNK) - 1, x1 + 1); cx++) { const k = cy * 4096 + cx; if (!this.chunks.has(k)) { this.bake(cx, cy, px, k, this.sumOf(cx, cy)); break pre; } }
    const cap = Math.max(70, (x1 - x0 + 3) * (y1 - y0 + 3) + 12); if (this.chunks.size > cap) for (const [k, ch] of [...this.chunks].sort((a, b) => a[1].used - b[1].used).slice(0, this.chunks.size - cap)) { this.free.push(ch.cv); this.chunks.delete(k); }
    if (this.free.length > 8) this.free.length = 8;
  }
  private bake(cx: number, cy: number, px: number, k: number, sum: number): Chunk {
    const t0 = performance.now(), S = CHUNK * px, old = this.chunks.get(k); let cv = old?.cv ?? this.free.pop() ?? mkCanvas(S, S); if (cv.width !== S || cv.height !== S) { cv.width = S; cv.height = S; }
    const c = cv.getContext('2d')!; c.setTransform(1, 0, 0, 1, 0, 0); this.pixels(c, cx * CHUNK, cy * CHUNK, px, S);
    const lw = lineW(); setLine(0.045); c.setTransform(px, 0, 0, px, -cx * S, -cy * S);
    for (let y = cy * CHUNK - 1; y <= cy * CHUNK + CHUNK; y++) for (let x = cx * CHUNK - 1; x <= cx * CHUNK + CHUNK; x++) this.detail(c, x, y);
    for (let y = cy * CHUNK - 1; y <= cy * CHUNK + CHUNK; y++) for (let x = cx * CHUNK - 1; x <= cx * CHUNK + CHUNK; x++) this.crisp(c, x, y);
    setLine(lw); const ch: Chunk = { cv, sum, px, used: this.tick }; this.chunks.set(k, ch); this.baked += performance.now() - t0; return ch;
  }
  at(x: number, y: number): number { const m = this.map!; if (x < 0 || y < 0 || x >= m.w || y >= m.h) { x = x < 0 ? 0 : x >= m.w ? m.w - 1 : x; y = y < 0 ? 0 : y >= m.h ? m.h - 1 : y; } const t = m.tiles[y * m.w + x]; return t === T.VOID ? (m.kind === 'monde' ? T.DEEP : m.kind === 'logis' || m.kind === 'arene' ? T.VOID : T.CAVEWALL) : t; }
  private pixels(c: Ctx, tx: number, ty: number, px: number, S: number) {
    const A = Math.ceil(px * 0.36), Hf = Math.round(px * 0.72), W = S + 2 * A, H = S + 2 * A + Hf, cls = new Uint8Array(W * H), inv = 1 / px, warp = NOISE.warp, patch = NOISE.patch;
    // 1. classification sur la grille duale (centres de tuiles)
    for (let gy = Math.floor(ty - A * inv - 0.5); gy * px + px / 2 < (ty * px + S + A + Hf); gy++) for (let gx = Math.floor(tx - A * inv - 0.5); gx * px + px / 2 < tx * px + S + A; gx++) {
      const a = UNDER[this.at(gx, gy)], b = UNDER[this.at(gx + 1, gy)], d = UNDER[this.at(gx, gy + 1)], e = UNDER[this.at(gx + 1, gy + 1)];
      const X0 = Math.max(0, Math.round((gx + 0.5 - tx) * px) + A), X1 = Math.min(W, Math.round((gx + 1.5 - tx) * px) + A), Y0 = Math.max(0, Math.round((gy + 0.5 - ty) * px) + A), Y1 = Math.min(H, Math.round((gy + 1.5 - ty) * px) + A);
      if (a === b && a === d && a === e) { for (let y = Y0; y < Y1; y++) cls.fill(a, y * W + X0, y * W + X1); continue; }
      for (let y = Y0; y < Y1; y++) { const wy = ty + (y - A + 0.5) * inv, ny = (wy * NS & 255) * N, ny2 = ((wy * NS + 97) & 255) * N;
        for (let x = X0; x < X1; x++) {
          const wx = tx + (x - A + 0.5) * inv, nx = wx * NS & 255; let fx = wx - gx - 0.5 + warp[ny + nx] * 0.2, fy = wy - gy - 0.5 + warp[ny2 + ((nx + 53) & 255)] * 0.2; fx = fx < 0 ? 0 : fx > 1 ? 1 : fx; fy = fy < 0 ? 0 : fy > 1 ? 1 : fy;
          let wa = (1 - fx) * (1 - fy), wb = fx * (1 - fy), wd = (1 - fx) * fy, we = fx * fy; if (b === a) { wa += wb; wb = 0; } if (d === a) { wa += wd; wd = 0; } else if (d === b) { wb += wd; wd = 0; } if (e === a) { wa += we; we = 0; } else if (e === b) { wb += we; we = 0; } else if (e === d) { wd += we; we = 0; }
          let r = a, w = wa; if (wb > w) { r = b; w = wb; } if (wd > w) { r = d; w = wd; } if (we > w) r = e; cls[y * W + x] = r;
        } }
    }
    // 2. couleur
    const img = c.createImageData(S, S), out = new Uint32Array(img.data.buffer), tone = this.pal.tone, d1 = Math.max(1, Math.round(px * 0.035)), d2 = Math.round(px * 0.13), bank = Math.round(px * 0.17), shw = Math.round(px * 0.2);
    const cInk = u32(INK), cFoam = u32('#b9d8d3'), cBank = u32('#7a5c40'), cBank2 = u32('#5d4431'), mtFace = C_TOP * 4, cvFace = C_FACE * 4;
    const dark = (v: number, q: number) => (0xff000000 | ((v >> 16 & 255) * q & 255) << 16 | ((v >> 8 & 255) * q & 255) << 8 | ((v & 255) * q & 255)) >>> 0;
    for (let y = 0; y < S; y++) {
      const wy = ty + (y + 0.5) * inv, nyf = wy * NS, ny0 = nyf | 0, fy = nyf - ny0, ra = (ny0 & 255) * N, rb = ((ny0 + 1) & 255) * N; let i = (y + A) * W + A, o = y * S;
      for (let x = 0; x < S; x++, i++, o++) {
        const nxf = (tx + (x + 0.5) * inv) * NS, nx0 = nxf | 0, fx = nxf - nx0, ia = nx0 & 255, ib = (nx0 + 1) & 255; const n1 = patch[ra + ia], n2 = patch[ra + ib], n3 = patch[rb + ia], n4 = patch[rb + ib], n = n1 + (n2 - n1) * fx + (n3 - n1 + (n1 - n2 - n3 + n4) * fx) * fy;
        const k = cls[i]; let q = n > 0.3 ? 2 : n < -0.3 ? 0 : 1;
        if (isWall(k)) {
          const below = cls[i + Hf * W], top = below === k, edge = cls[i - d1] !== k || cls[i + d1] !== k || cls[i - d1 * W] !== k || cls[i + d1 * W] !== k;
          if (edge) { out[o] = cInk; continue; }
          if (top) { if (cls[i + (Hf + d1) * W] !== k) out[o] = cInk; else if (cls[i + (Hf + d1 * 3) * W] !== k) out[o] = tone[(k === T.MOUNTAIN ? T.MOUNTAIN : C_FACE) * 4 + 2]; else out[o] = tone[k * 4 + q]; continue; }
          // face : strates et fissures verticales
          const col = patch[(((wy * 2.2) | 0) & 255) * N + ((nxf * 1.7 | 0) & 255)] + n * 0.35; q = col > 0.22 ? 2 : col < -0.24 ? 0 : 1; let v = tone[(k === T.MOUNTAIN ? mtFace : cvFace) + q]; if (cls[i + shw * W] !== k) v = dark(v, 0.78); out[o] = v; continue;
        }
        if (isWater(k)) {
          const u = cls[i - bank * W]; if (cls[i - d1 * W] !== k || cls[i + d1 * W] !== k || cls[i - d1] !== k || cls[i + d1] !== k) { const nb = [cls[i - d1 * W], cls[i + d1 * W], cls[i - d1], cls[i + d1]]; if (nb.some(z => !isWater(z))) { out[o] = !isWater(nb[0]) ? cBank2 : cInk; continue; } }
          if (!isWater(u)) { out[o] = isWall(u) ? dark(tone[k * 4], 0.8) : cls[i - (bank - d1) * W] !== u && isWater(cls[i - (bank - d1) * W]) ? cInk : cBank; continue; }
          if (k === T.WATER && (!isWater(cls[i - (bank + d2) * W]) || !isWater(cls[i + d2 * W]) || !isWater(cls[i - d2]) || !isWater(cls[i + d2])) && n > -0.42) { out[o] = cFoam; continue; }
          out[o] = tone[k * 4 + q]; continue;
        }
        let v = tone[k * 4 + q]; const l = cls[i - d1], r = cls[i + d1], u = cls[i - d1 * W], b = cls[i + d1 * W];
        if (k === T.LAVA) { if (l !== k || r !== k || u !== k || b !== k) v = cInk; else if (cls[i - shw * W] !== k) v = dark(v, 0.5); }
        else if (l !== k || r !== k || u !== k || b !== k) { if ((l < k && !isWater(l) && l !== T.LAVA) || (r < k && !isWater(r) && r !== T.LAVA) || (u < k && !isWater(u) && u !== T.LAVA) || (b < k && !isWater(b) && b !== T.LAVA)) v = tone[k * 4 + 3]; }
        if (isWall(cls[i - shw * W])) v = dark(v, 0.7);
        out[o] = v;
      }
    }
    // 3. lissage des seules frontières (les aplats restent francs)
    const src = out.slice(); for (let y = 0; y < S; y++) for (let x = 0, o = y * S; x < S; x++, o++) {
      const v = src[o], l = x ? src[o - 1] : v, r = x < S - 1 ? src[o + 1] : v, u = y ? src[o - S] : v, b = y < S - 1 ? src[o + S] : v; if (l === v && r === v && u === v && b === v) continue;
      out[o] = (0xff000000 | ((((v & 0xff0000) * 2 + (l & 0xff0000) + (r & 0xff0000) + (u & 0xff0000) + (b & 0xff0000)) / 6) & 0xff0000) | ((((v & 0xff00) * 2 + (l & 0xff00) + (r & 0xff00) + (u & 0xff00) + (b & 0xff00)) / 6) & 0xff00) | ((((v & 255) * 2 + (l & 255) + (r & 255) + (u & 255) + (b & 255)) / 6) & 255)) >>> 0;
    }
    c.putImageData(img, 0, 0);
  }
  private detail(c: Ctx, x: number, y: number) {
    const t = this.at(x, y), h = (s: number) => hash(x, y, s), hx = this.pal.hex, q = h(1), px = x + 0.2 + h(2) * 0.6, py = y + 0.3 + h(3) * 0.6, win = this.season === 'hiver', aut = this.season === 'automne';
    const tuft = (a: number, b: number, col: string, s = 1) => { for (const d of [-1, 0, 1]) ln(c, [a + d * 0.03, b, a + d * 0.06 * s, b - 0.08 * s, a + d * 0.1 * s, b - (d ? 0.12 : 0.17) * s], 0.032, col); };
    const peb = (a: number, b: number, r: number, col: string) => { ell(c, a, b, r, r * 0.75, col, 0.7); ln(c, [a - r * 0.4, b - r * 0.25, a + r * 0.1, b - r * 0.35], 0.02, shade(col, 0.4)); };
    switch (t) {
      case T.GRASS: { const d = hx[t][0]; if (q < 0.42) tuft(px, py, win ? '#8e8a5e' : shade(d, -0.24)); if (q > 0.3 && q < 0.5) tuft(px + 0.25 - h(4) * 0.5, py - 0.2, win ? '#8e8a5e' : shade(hx[t][2], 0.18)); if (!win && q > 0.93) for (let i = 0; i < 3; i++) { const a = px + (h(5 + i) - 0.5) * 0.4, b = py + (h(8 + i) - 0.5) * 0.3; ln(c, [a, b + 0.08, a, b], 0.025, shade(d, -0.3)); ell(c, a, b, 0.04, 0.04, aut ? '#c7502f' : ['#f3ead2', '#e8c14e', '#c86a5a'][x * 7 + y & 1 ? 0 : (x + y) % 3], 0.4); } if (q > 0.88 && q < 0.9) peb(px, py, 0.07, '#a59b88'); break; }
      case T.FOREST: { const d = hx[t][0]; if (q < 0.5) for (let i = 0; i < 3; i++) { const a = x + h(10 + i), b = y + h(14 + i); c.save(); c.translate(a, b); c.rotate(h(18 + i) * 6); c.beginPath(); c.ellipse(0, 0, 0.055, 0.028, 0, 0, TAU); c.fillStyle = win ? '#8c7a5c' : aut ? ['#c8702c', '#b5472a', '#d9a03a'][i] : ['#8a7a40', '#6f8a44', '#7a6238'][i]; c.fill(); c.restore(); } if (q > 0.7 && !win) for (const a of [-0.9, -0.35, 0.35, 0.9]) ln(c, [px, py, px + Math.sin(a) * 0.1, py - 0.12, px + Math.sin(a) * 0.24, py - 0.1 - Math.cos(a) * 0.08], 0.035, shade(d, a < 0 ? 0.22 : -0.22)); break; }
      case T.SAND: if (q < 0.3) { for (const d of [0, 0.09]) ln(c, [px - 0.17, py + d, px, py - 0.05 + d, px + 0.17, py + d], 0.024, shade(hx[t][0], -0.14)); } else if (q > 0.93) peb(px, py, 0.055, '#c9b9a0'); else if (q > 0.9) { ell(c, px, py, 0.05, 0.045, '#f0dcc4', 0.6); ln(c, [px, py + 0.03, px, py - 0.02], 0.016, '#a8785a'); } break;
      case T.MARSH: if (q < 0.34) { blob(c, [px - 0.3, py, px - 0.12, py - 0.13, px + 0.2, py - 0.1, px + 0.3, py + 0.03, px + 0.06, py + 0.13, px - 0.2, py + 0.1], win ? '#a9c0c6' : '#4a6a66', 0.7); ln(c, [px - 0.1, py - 0.03, px + 0.1, py - 0.04], 0.025, '#a8c4b4'); } else if (q < 0.7) tuft(px, py, win ? '#8e8a5e' : '#3f4f2e', 1.35); break;
      case T.ROCK: if (q < 0.35) ln(c, [px - 0.2, py - 0.08, px, py + 0.03, px + 0.2, py - 0.05], 0.028, shade(hx[t][0], -0.28)); else if (q < 0.55) { peb(px, py, 0.08, '#b8ae9a'); peb(px + 0.14, py + 0.05, 0.05, '#978d7c'); } if (win && q > 0.6) blob(c, [px - 0.25, py, px, py - 0.12, px + 0.25, py, px, py + 0.1], '#eaeff0', 0); break;
      case T.SNOW: if (q < 0.35) ln(c, [px - 0.18, py, px, py - 0.07, px + 0.18, py + 0.01], 0.032, '#b9cbd6'); else if (q > 0.9) { for (const a of [0, Math.PI / 2]) ln(c, [px - Math.cos(a) * 0.05, py - Math.sin(a) * 0.05, px + Math.cos(a) * 0.05, py + Math.sin(a) * 0.05], 0.018, '#fff'); } break;
      case T.PATH: if (q < 0.3) peb(px, py, 0.05 + h(4) * 0.03, '#c7ad86'); else if (q < 0.5) ln(c, [px - 0.12, py, px + 0.12, py + 0.02], 0.028, shade(hx[t][0], -0.16)); break;
      case T.FIELD: for (let i = 0; i < 3; i++) { const b = y + 0.2 + i / 3; ln(c, [x, b, x + 1, b], 0.09, hx[t][2]); ln(c, [x, b + 0.08, x + 1, b + 0.08], 0.05, shade(hx[t][0], -0.28)); } if (!win) for (let i = 0; i < 9; i++) { const a = x + 0.17 + (i % 3) * 0.33, b = y + 0.2 + (i / 3 | 0) / 3; ln(c, [a, b, a + (h(20 + i) - 0.5) * 0.05, b - 0.17], 0.045, aut ? '#c9a042' : '#7c9a44'); for (const d of [-1, 1]) ln(c, [a, b - 0.06, a + d * 0.06, b - 0.13], 0.032, aut ? '#dcb95c' : '#94b055'); } break;
      case T.COBBLE: { let i = 0; for (const [a, b, r, s] of [[0.2, 0.18, 0.18, 0.15], [0.6, 0.14, 0.18, 0.13], [0.93, 0.28, 0.13, 0.15], [0.36, 0.5, 0.17, 0.15], [0.7, 0.47, 0.15, 0.16], [0.1, 0.52, 0.11, 0.15], [0.22, 0.83, 0.17, 0.14], [0.58, 0.82, 0.17, 0.15], [0.92, 0.74, 0.14, 0.24]]) { const v = h(30 + i++); blob(c, [x + a - r, y + b - s * 0.6, x + a, y + b - s, x + a + r, y + b - s * 0.7, x + a + r, y + b + s * 0.7, x + a, y + b + s, x + a - r, y + b + s * 0.6], shade(v > 0.8 ? '#b59e82' : v < 0.2 ? '#9c9a94' : '#aba08c', (v - 0.5) * 0.2), 0.42); } if (win && q < 0.4) blob(c, [px - 0.3, py, px, py - 0.15, px + 0.3, py, px, py + 0.13], '#eaeff0', 0); break; }
      case T.CAVEFLOOR: if (q < 0.2) ln(c, [px - 0.2, py, px - 0.03, py + 0.06, px + 0.16, py - 0.05], 0.028, shade(hx[t][0], -0.3)); else if (q < 0.32) { peb(px, py, 0.07, shade(hx[t][2], 0.08)); peb(px + 0.13, py + 0.05, 0.045, hx[t][1]); } else if (q > 0.95) blob(c, [px - 0.2, py, px, py - 0.09, px + 0.2, py, px, py + 0.08], '#3f5a63', 0.6); break;
      case T.CRYPTFLOOR: for (const [a, b] of [[0, 0], [0.5, 0], [0, 0.5], [0.5, 0.5]]) { const v = hash(x * 2 + a * 2, y * 2 + b * 2, 9); box(c, x + a, y + b, 0.5, 0.5, shade(v > 0.88 ? '#87807c' : '#85868c', (v - 0.5) * 0.22), 0); ln(c, [x + a, y + b, x + a + 0.5, y + b], 0.03, '#5a5962'); ln(c, [x + a, y + b, x + a, y + b + 0.5], 0.03, '#5a5962'); if (v < 0.12) ln(c, [x + a + 0.1, y + b + 0.08, x + a + 0.24, y + b + 0.26, x + a + 0.2, y + b + 0.42], 0.022, '#45434a'); if (v > 0.6) ln(c, [x + a + 0.05, y + b + 0.05, x + a + 0.42, y + b + 0.05], 0.02, 'rgba(255,250,230,.25)'); } break;
      case T.LAVA: if (q < 0.5) blob(c, [px - 0.22, py, px - 0.06, py - 0.14, px + 0.18, py - 0.07, px + 0.22, py + 0.08, px - 0.06, py + 0.13], '#4a2320', 0.8); break;
      case T.MOUNTAIN: if (q < 0.72 && this.at(x, y + 1) === t && this.at(x - 1, y) === t && this.at(x + 1, y) === t && this.at(x, y - 1) === t) { const w = 0.5 + h(4) * 0.32, H = 0.6 + h(5) * 0.55, a = x + 0.35 + h(2) * 0.3, b = y + 0.62 + h(8) * 0.5, k = (h(7) - 0.5) * 0.3, hi = win || H > 0.98; poly(c, [a - w, b, a - w * 0.55, b - H * 0.55, a + k * w, b - H, a + w * 0.5, b - H * 0.6, a + w, b], shade('#978c7d', win ? 0.35 : 0.04), 1, true); poly(c, [a + k * w, b - H + 0.03, a + w * 0.48, b - H * 0.6, a + w * 0.95, b, a + w * 0.15, b, a + w * 0.25, b - H * 0.45], shade('#7b7164', win ? 0.12 : -0.08), 0); ln(c, [a - w * 0.5, b - H * 0.3, a - w * 0.3, b - H * 0.45], 0.03, shade('#7b7164', -0.15)); if (hi) poly(c, [a - w * 0.36, b - H * 0.7, a + k * w, b - H + 0.02, a + w * 0.38, b - H * 0.68, a + w * 0.2, b - H * 0.62, a + w * 0.05, b - H * 0.74, a - w * 0.15, b - H * 0.6], '#f3f5f3', 0); } break;
      case T.CAVEWALL: if (q < 0.25 && this.at(x, y + 1) === t) ln(c, [px - 0.2, py, px, py - 0.1, px + 0.2, py - 0.02], 0.035, shade(hx[t][2], 0.07)); break;
    }
  }
  private roofy(x: number, y: number): boolean { const t = this.at(x, y); if (t === T.ROOF) return true; if (t !== T.HOUSEWALL) return false; const s = this.at(x, y + 1); if (s !== T.ROOF && s !== T.HOUSEWALL) return false; for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) if (this.at(x + i, y + j) === T.ROOF) return true; return false; }
  /** Mur d'une maison (contre un plancher ou un toit) ; sinon rempart de pierre. */
  private house(x: number, y: number) { for (let j = -1; j < 2; j++) for (let i = -1; i < 2; i++) { const t = this.at(x + i, y + j); if (t === T.WOODFLOOR || t === T.ROOF) return true; } return false; }
  private rampart(c: Ctx, x: number, y: number) {
    const w = (a: number, b: number) => this.at(x + a, y + b) === T.HOUSEWALL, f = !w(0, 1), st = '#aa9f8a', top = f ? 0.3 : 1;
    box(c, x, y, 1, top, shade(st, 0.12), 0); for (let i = 0; i < (f ? 2 : 4); i++) { c.fillStyle = shade(st, 0.12 + (hash(x * 2 + i, y, 4) - 0.5) * 0.24); c.beginPath(); c.roundRect(x + 0.03 + (i % 2) * 0.48, y + 0.03 + (i >> 1) * 0.48, 0.45, f ? 0.24 : 0.44, 0.05); c.fill(); }
    if (f) { masonry(c, x, y + top, 1, 1 - top, st, x * 3 + y, 0.175, 0); c.fillStyle = 'rgba(43,27,46,.26)'; c.fillRect(x, y + 0.86, 1, 0.14); c.fillRect(x, y + 1, 1, 0.14); for (const a of [0.02, 0.52]) box(c, x + a, y + 0.08, 0.32, 0.26, shade(st, 0.26), 0.85); ln(c, [x, y + 1, x + 1, y + 1], 0.05, INK); }
    else if (!w(-1, 0) || !w(1, 0)) for (const b of [0.06, 0.56]) for (const s of [-1, 1]) if (!w(s, 0)) box(c, x + (s < 0 ? 0 : 0.76), y + b, 0.24, 0.32, shade(st, 0.26), 0.8);
    if (!w(-1, 0)) ln(c, [x, y, x, y + 1], 0.05, INK); if (!w(1, 0)) ln(c, [x + 1, y, x + 1, y + 1], 0.05, INK); if (!w(0, -1)) ln(c, [x, y, x + 1, y], 0.05, INK);
  }
  private crisp(c: Ctx, x: number, y: number) {
    const t = this.at(x, y), snow = this.season === 'hiver';
    if (t === T.WOODFLOOR) { planks(c, x, y, 1, 1, '#a67d53', false, x * 3 + y * 5, 0.25, 0); for (const [a, b, X, Y, X2, Y2] of [[0, -1, 0, 0, 1, 0], [0, 1, 0, 1, 1, 1], [-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 1]]) if (this.at(x + a, y + b) !== t) ln(c, [x + X, y + Y, x + X2, y + Y2], 0.07, '#5d3f2a'); if (this.at(x, y - 1) === T.HOUSEWALL) { c.fillStyle = 'rgba(43,27,46,.28)'; c.fillRect(x, y, 1, 0.2); } return; }
    if (t === T.BRIDGE) { const hor = this.at(x - 1, y) === t || this.at(x + 1, y) === t || (!isWater(this.at(x - 1, y)) && !isWater(this.at(x + 1, y))) || ((!isWater(this.at(x - 1, y)) || !isWater(this.at(x + 1, y))) && isWater(this.at(x, y - 1)) && isWater(this.at(x, y + 1))) /* première travée */, n = (a: number, b: number) => this.at(x + a, y + b) === t; if (hor) { if (!n(0, 1)) { c.fillStyle = 'rgba(24,34,46,.4)'; c.fillRect(x, y + 1, 1, 0.16); } planks(c, x, y, 1, 1, '#a27a50', true, x * 3, 0.25, 0); if (!n(0, -1)) limb(c, [x, y + 0.06, x + 1, y + 0.06], 0.1, '#7a5232', 0.8); if (!n(0, 1)) limb(c, [x, y + 0.94, x + 1, y + 0.94], 0.12, '#7a5232', 0.8); } else { planks(c, x, y, 1, 1, '#a27a50', false, y * 3, 0.25, 0); if (!n(-1, 0)) limb(c, [x + 0.06, y, x + 0.06, y + 1], 0.1, '#7a5232', 0.8); if (!n(1, 0)) limb(c, [x + 0.94, y, x + 0.94, y + 1], 0.1, '#7a5232', 0.8); } return; }
    if (t === T.CRYPTWALL) { const f = this.at(x, y + 1) !== t, hall = WALLS[this.map?.theme ?? ''], wallCol = hall ?? '#7c7a83'; if (f) { masonry(c, x, y + 0.24, 1, 0.76, wallCol, x + y * 7, 0.25, 0); c.fillStyle = 'rgba(30,18,34,.35)'; c.fillRect(x, y + 0.86, 1, 0.14); c.fillRect(x, y + 1, 1, 0.16); if (!hall && hash(x, y, 3) > 0.86) { box(c, x + 0.34, y + 0.4, 0.32, 0.36, '#1d161f', 1, 0.14); ell(c, x + 0.5, y + 0.64, 0.09, 0.09, DYE.os, 0.8); for (const d of [-0.03, 0.03]) ell(c, x + 0.5 + d, y + 0.64, 0.02, 0.025, INK, 0); } } box(c, x, y, 1, f ? 0.26 : 1, hall ? shade(hall, -0.62) : '#3b3843', 0); if (f) { c.fillStyle = hall ? shade(hall, 0.25) : '#9896a0'; c.fillRect(x, y + 0.2, 1, 0.05); ln(c, [x, y + 0.27, x + 1, y + 0.27], 0.04, INK); } for (const [a, b, X, Y, X2, Y2] of [[0, -1, 0, 0, 1, 0], [-1, 0, 0, 0, 0, 1], [1, 0, 1, 0, 1, 1], [0, 1, 0, 1, 1, 1]]) if (this.at(x + a, y + b) !== t) ln(c, [x + X, y + Y, x + X2, y + Y2], 0.05, INK); return; }
    if (t !== T.ROOF && t !== T.HOUSEWALL) return;
    const k = this.map!.portals.find(p => p.kind === 'cave' && Math.abs(x + 0.5 - p.x) < 5 && y + 0.5 - p.y < 1 && y + 0.5 - p.y > -7); if (k) { this.keep(c, x, y, Math.round(x + 0.5 - k.x), Math.round(y + 0.5 - k.y), WALLS[k.cave.split('_')[0]] ?? '#8a7f70', snow); return; }
    if (this.roofy(x, y)) this.roof(c, x, y, snow);
    else if (!this.house(x, y)) this.rampart(c, x, y);
    else { // mur : tête puis façade à colombage
      const s = this.at(x, y + 1), f = s !== T.HOUSEWALL && !this.roofy(x, y + 1), nR = this.roofy(x, y - 1), top = nR ? 0 : f ? 0.24 : 1;
      if (f) { this.facade(c, x, y + top, 1 - top); c.fillStyle = 'rgba(32,20,30,.3)'; c.fillRect(x, y + 1, 1, 0.13); if (nR) { c.fillStyle = 'rgba(43,27,46,.34)'; c.fillRect(x, y, 1, 0.16); } }
      if (top) { box(c, x, y, 1, top, '#8a6040', 0); c.fillStyle = '#a87a52'; if (f) c.fillRect(x, y + 0.05, 1, 0.07); else { c.fillRect(x + 0.16, y, 0.68, 1); for (const a of [0.16, 0.5, 0.84]) ln(c, [x + a, y, x + a, y + 1], 0.025, '#6b4730'); if (hash(x, y, 9) < 0.6) { const b = y + 0.2 + hash(x, y, 10) * 0.6; ln(c, [x + 0.16, b, x + 0.5, b], 0.025, '#6b4730'); } if (snow) box(c, x + 0.1, y, 0.8, 1, '#eaeff0', 0); } if (f) ln(c, [x, y + top, x + 1, y + top], 0.045, INK); }
      const e = (a: number, b: number) => { const k = this.at(x + a, y + b); return k !== T.HOUSEWALL && k !== T.ROOF; }; if (e(-1, 0)) ln(c, [x, y, x, y + 1], 0.05, INK); if (e(1, 0)) ln(c, [x + 1, y, x + 1, y + 1], 0.05, INK); if (e(0, -1)) ln(c, [x, y, x + 1, y], 0.05, INK); if (f) ln(c, [x, y + 1, x + 1, y + 1], 0.05, INK);
    }
  }
  /** Donjon vu du dehors : deux tours carrées crénelées, un corps d'ardoise, une façade de pierre. dx, dy : écart à la porte. */
  private keep(c: Ctx, x: number, y: number, dx: number, dy: number, st: string, snow: boolean) {
    const tower = Math.abs(dx) >= 3, face = dy >= -1;
    if (face) {
      masonry(c, x, y, 1, 1, st, x * 3 + y * 7, 0.25, 0); if (dy === 0) { c.fillStyle = 'rgba(43,27,46,.26)'; c.fillRect(x, y + 0.82, 1, 0.18); c.fillStyle = 'rgba(32,20,30,.3)'; c.fillRect(x, y + 1, 1, 0.15); ln(c, [x, y + 1, x + 1, y + 1], 0.055, INK); }
      if (dy === -1 && !tower) { box(c, x, y - 0.02, 1, 0.14, shade(st, 0.25), 0.7); c.fillStyle = 'rgba(43,27,46,.3)'; c.fillRect(x, y + 0.14, 1, 0.14); }
      if (dy === -1 && Math.abs(dx) !== 3 && dx) { box(c, x + 0.38, y + 0.36, 0.24, 0.6, shade(st, -0.35), 0.8, 0.12); box(c, x + 0.44, y + 0.44, 0.12, 0.46, '#e9b75a', 0, 0.05); }
    } else if (tower) {
      box(c, x, y, 1, 1, shade(st, 0.1), 0); for (let i = 0; i < 4; i++) { c.fillStyle = shade(st, 0.1 + (hash(x * 2 + i, y, 4) - 0.5) * 0.2); c.fillRect(x + 0.03 + (i % 2) * 0.49, y + 0.03 + (i >> 1) * 0.49, 0.45, 0.45); } if (snow) { c.fillStyle = 'rgba(234,239,240,.75)'; c.fillRect(x, y, 1, 1); }
      const out = Math.sign(dx), edge = Math.abs(dx) === 4 ? out : -out; for (const b of [0.06, 0.56]) box(c, x + (edge < 0 ? 0 : 0.74), y + b, 0.26, 0.32, shade(st, 0.3), 0.8);
      if (dy === -6 || dy === -2) for (const a of [0.02, 0.52]) box(c, x + a, y + (dy === -2 ? 0.72 : 0), 0.32, 0.28, shade(st, 0.3), 0.85); if (dy === -2) ln(c, [x, y + 1, x + 1, y + 1], 0.05, INK);
    } else {
      const base = mix(DYE.ardoise, st, 0.18), ridge = dy === -4; for (let q = 0; q < 4; q++) for (let i = -1; i < 5; i++) { const xx = x + i * 0.25 + (q % 2) * 0.125, yy = y + q * 0.25, h = hash(Math.round(xx * 8), Math.round(yy * 4), 5); clipped(c, () => c.rect(x, y, 1, 1), () => { c.fillStyle = snow && dy < -3 ? shade('#e8edee', (h - 0.5) * 0.08) : shade(base, (dy < -4 ? -0.18 : 0.02) + (h - 0.5) * 0.22); c.fillRect(xx, yy, 0.255, 0.255); c.fillStyle = shade(base, -0.4); c.fillRect(xx, yy + 0.23, 0.25, 0.022); }); }
      if (ridge) limb(c, [x, y + 0.5, x + 1, y + 0.5], 0.13, shade(base, 0.25), 0.8); if (dy === -4 && dx === 0) { limb(c, [x + 0.5, y + 0.5, x + 0.5, y - 0.9], 0.06, '#6d4a33'); poly(c, [x + 0.52, y - 0.9, x + 1.15, y - 0.72, x + 0.52, y - 0.5], '#8a2f2c', 0.8); }
    }
    const e = (a: number, b: number) => { const k = this.at(x + a, y + b); return k !== T.HOUSEWALL && k !== T.ROOF && k !== T.COBBLE; }; if (e(-1, 0) || dx === 3) ln(c, [x, y, x, y + 1], 0.055, INK); if (e(1, 0) || dx === -3) ln(c, [x + 1, y, x + 1, y + 1], 0.055, INK); if (dy === -6) ln(c, [x, y, x + 1, y], 0.055, INK);
  }
  private facade(c: Ctx, x: number, y: number, h: number) {
    const v = hash(x, Math.floor(y), 6), OAK = '#6b4730'; box(c, x, y, 1, h, '#e0cda2', 0); c.fillStyle = 'rgba(200,160,100,.25)'; c.fillRect(x, y + h * 0.55, 1, h * 0.45); limb(c, [x, y + 0.05, x + 1, y + 0.05], 0.09, OAK, 0.5);
    if (v < 0.34 && h > 0.7) { box(c, x + 0.3, y + 0.17, 0.4, 0.34, OAK, 0.8); box(c, x + 0.35, y + 0.21, 0.3, 0.26, '#e9b75a', 0); ln(c, [x + 0.5, y + 0.2, x + 0.5, y + 0.48], 0.035, OAK); ln(c, [x + 0.35, y + 0.34, x + 0.65, y + 0.34], 0.03, OAK); } else if (v < 0.7) limb(c, v < 0.52 ? [x + 0.06, y + h - 0.16, x + 0.94, y + 0.08] : [x + 0.94, y + h - 0.16, x + 0.06, y + 0.08], 0.075, OAK, 0.5); else limb(c, [x + 0.5, y + 0.05, x + 0.5, y + h - 0.15], 0.075, OAK, 0.5);
    clipped(c, () => c.rect(x, y, 1, h), () => { for (const a of [0, 1]) limb(c, [x + a, y, x + a, y + h], 0.1, OAK, 0.5); }); masonry(c, x, y + h - 0.17, 1, 0.17, '#a89d88', x, 0.09, 0);
  }
  private roof(c: Ctx, x: number, y: number, snow: boolean) {
    let xl = x, yt = y, yb = y; while (this.roofy(xl - 1, y) && x - xl < 24) xl--; while (this.roofy(x, yt - 1) && y - yt < 24) yt--; while (this.roofy(x, yb + 1) && yb - y < 24) yb++;
    const v = hash(xl, yt, 12), kind = v < 0.42 ? 0 : v < 0.75 ? 1 : 2, base = [DYE.tuile, DYE.chaume, DYE.ardoise][kind], open = this.at(x, y + 1), bare = !this.roofy(x, y + 1) && open !== T.HOUSEWALL, mid = (yt + yb + 1) / 2, H = bare ? 0.42 : 1, st = 0.25;
    if (bare) { this.facade(c, x, y + H, 1 - H); c.fillStyle = 'rgba(32,20,30,.3)'; c.fillRect(x, y + 1, 1, 0.13); c.fillStyle = 'rgba(43,27,46,.35)'; c.fillRect(x, y + H, 1, 0.12); }
    clipped(c, () => c.rect(x - 0.01, y - 0.01, 1.02, H + 0.02), () => {
      for (let r = 0; r < 4; r++) { const yy = y + r * st, up = yy + st / 2 < mid, k = up ? -0.16 : 0.03, sn = snow && (up ? true : yy < mid + (yb + 1 - mid) * 0.45); for (let i = -1; i < 5; i++) { const xx = x + i * 0.25 + (r % 2) * 0.125, q = hash(Math.round(xx * 8), Math.round(yy * 4), 5); const col = sn ? shade('#e8edee', up ? -0.08 : 0) : shade(base, k + (q - 0.5) * 0.24); c.fillStyle = col; if (kind === 0 && !sn) { c.fillRect(xx, yy, 0.25, st * 0.6); c.beginPath(); c.roundRect(xx + 0.006, yy, 0.238, st, 0.08); c.fill(); } else c.fillRect(xx, yy, 0.255, st + 0.005); if (kind === 1 && !sn) for (let g = 0; g < 3; g++) ln(c, [xx + g * 0.085, yy + 0.02, xx + g * 0.085 + (q - 0.5) * 0.05, yy + 0.2], 0.02, shade(base, g % 2 ? -0.28 : 0.25)); else if (kind === 2 && !sn) { c.fillStyle = shade(base, -0.3); c.fillRect(xx, yy, 0.018, st); } } if (!sn) { c.fillStyle = shade(base, k - 0.36); c.fillRect(x, yy + st - 0.022, 1, 0.022); } }
    });
    if (mid >= y && mid < y + 1) limb(c, [x, mid, x + 1, mid], 0.11, shade(snow ? '#eef2f2' : base, 0.14), 0.8); const L = (p: number[]) => ln(c, p, 0.055, INK);
    if (!this.roofy(x, y - 1)) L([x, y, x + 1, y]); if (!this.roofy(x - 1, y)) { L([x, y, x, y + H]); ln(c, [x + 0.05, y, x + 0.05, y + H], 0.05, shade(base, 0.2)); } if (!this.roofy(x + 1, y)) { L([x + 1, y, x + 1, y + H]); ln(c, [x + 0.95, y, x + 0.95, y + H], 0.05, shade(base, -0.3)); } if (!this.roofy(x, y + 1)) L([x, y + H, x + 1, y + H]);
    if (y === yt && x === xl + 1 && yb - yt >= 1) { masonry(c, x + 0.3, y - 0.3, 0.36, 0.62, '#a89d88', 5, 0.16); box(c, x + 0.25, y - 0.36, 0.46, 0.1, '#c0b49c', 0.8); }
  }
}
export { mix };
