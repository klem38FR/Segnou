/** Outils communs du rendu : couleurs, hasard déterministe, primitives vectorielles cernées. */
export type Ctx = CanvasRenderingContext2D;
export const INK = '#2a1c19'; // contour unique du jeu
export const TAU = Math.PI * 2;

/** Teintures et matières de référence. */
export const DYE = {
  ocre: '#c98f3a', garance: '#a63a2e', guede: '#3f5f82', prairie: '#5c7a3a', molasse: '#b3a184', lin: '#e6d8b8',
  chene: '#7a5232', cheneSombre: '#523522', fer: '#9aa3a8', charbon: '#38332f', laiton: '#d9ad4e', os: '#e4dcc4', tuile: '#a5553a', chaume: '#c2a158', ardoise: '#5d6470',
} as const;

const rgbCache = new Map<string, [number, number, number]>();
let probe: Ctx | null = null;
export function rgb(col: string): [number, number, number] {
  let v = rgbCache.get(col);
  if (v) return v;
  let c = col.trim();
  if (!/^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(c)) {
    probe ??= mkCanvas(1, 1).getContext('2d')!;
    probe.fillStyle = '#888888'; probe.fillStyle = c; c = String(probe.fillStyle);
    const m = /rgba?\((\d+)[, ]+(\d+)[, ]+(\d+)/.exec(c);
    if (m) { v = [+m[1], +m[2], +m[3]]; rgbCache.set(col, v); return v; }
  }
  if (c.length === 4) c = '#' + c[1] + c[1] + c[2] + c[2] + c[3] + c[3];
  const n = parseInt(c.slice(1, 7), 16) || 0;
  v = [n >> 16 & 255, n >> 8 & 255, n & 255];
  if (rgbCache.size > 4000) rgbCache.clear();
  rgbCache.set(col, v);
  return v;
}
const hex2 = (v: number) => (v < 16 ? '0' : '') + v.toString(16);
export const toHex = (r: number, g: number, b: number) => '#' + hex2(clamp(r | 0, 0, 255)) + hex2(clamp(g | 0, 0, 255)) + hex2(clamp(b | 0, 0, 255));
const mixCache = new Map<string, string>();
export function mix(a: string, b: string, t: number): string {
  const k = a + b + t; let r = mixCache.get(k);
  if (!r) {
    const A = rgb(a), B = rgb(b);
    r = toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
    if (mixCache.size > 6000) mixCache.clear();
    mixCache.set(k, r);
  }
  return r;
}
/** Ombre vers un brun-violet, lumière vers un crème : jamais de gris neutre. */
export const shade = (c: string, a: number) => a < 0 ? mix(c, '#2b1b2e', -a) : mix(c, '#fff0c8', a);
export const rgba = (c: string, a: number) => { const v = rgb(c); return `rgba(${v[0]},${v[1]},${v[2]},${a})`; };

export const clamp = (v: number, a: number, b: number) => v < a ? a : v > b ? b : v;
export const lerp = (a: number, b: number, t: number) => a + (b - a) * t;
export const smooth = (t: number) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
export function hash(x: number, y: number, s = 0): number {
  let h = Math.imul(x | 0, 374761393) ^ Math.imul(y | 0, 668265263) ^ Math.imul(s | 0, 1274126177);
  h = Math.imul(h ^ h >>> 13, 1103515245); h ^= h >>> 16; h = Math.imul(h, 2246822519); h ^= h >>> 13;
  return (h >>> 0) / 4294967296;
}
export function rngOf(seed: number): () => number {
  let a = (seed * 2654435761) >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
}
export const strHash = (s: string) => { let h = 7; for (let i = 0; i < s.length; i++) h = Math.imul(h, 31) + s.charCodeAt(i) | 0; return h >>> 0; };

export function mkCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = Math.max(1, Math.ceil(w)); c.height = Math.max(1, Math.ceil(h)); return c;
}

// ---- primitives : remplissage franc + cerne ----
let LW = 0.05;
/** Épaisseur du cerne, dans l'unité courante. */
export function setLine(w: number) { LW = w; }
export const lineW = () => LW;
export function ink(c: Ctx, w = 1, col: string = INK) { c.strokeStyle = col; c.lineWidth = LW * w; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
function paint(c: Ctx, f: string | null, o: number) { if (f) { c.fillStyle = f; c.fill(); } if (o) ink(c, o); }
export function ell(c: Ctx, x: number, y: number, rx: number, ry: number, f: string | null, o = 1, rot = 0) { c.beginPath(); c.ellipse(x, y, Math.max(0.001, rx), Math.max(0.001, ry), rot, 0, TAU); paint(c, f, o); }
export function box(c: Ctx, x: number, y: number, w: number, h: number, f: string | null, o = 1, r = 0) { c.beginPath(); if (r) c.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2)); else c.rect(x, y, w, h); paint(c, f, o); }
export function poly(c: Ctx, p: number[], f: string | null, o = 1, open = false) { c.beginPath(); c.moveTo(p[0], p[1]); for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]); if (!open) c.closePath(); paint(c, f, o); }
/** Contour lissé passant près des points (Bézier quadratiques entre milieux). */
export function blob(c: Ctx, p: number[], f: string | null, o = 1) {
  const n = p.length; c.beginPath(); c.moveTo((p[n - 2] + p[0]) / 2, (p[n - 1] + p[1]) / 2);
  for (let i = 0; i < n; i += 2) { const j = (i + 2) % n; c.quadraticCurveTo(p[i], p[i + 1], (p[i] + p[j]) / 2, (p[i + 1] + p[j + 1]) / 2); }
  c.closePath(); paint(c, f, o);
}
/** Trait épais cerné (membre, manche, corde). */
export function limb(c: Ctx, p: number[], w: number, f: string, o = 1) {
  c.beginPath(); c.moveTo(p[0], p[1]);
  if (p.length === 6) c.quadraticCurveTo(p[2], p[3], p[4], p[5]); else for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.lineJoin = 'round'; c.lineCap = 'round';
  if (o) { c.strokeStyle = INK; c.lineWidth = w + LW * 2 * o * 0.8; c.stroke(); }
  c.strokeStyle = f; c.lineWidth = w; c.stroke();
}
/** Trait simple sans cerne. */
export function ln(c: Ctx, p: number[], w: number, col: string) {
  c.beginPath(); c.moveTo(p[0], p[1]);
  if (p.length === 6) c.quadraticCurveTo(p[2], p[3], p[4], p[5]); else for (let i = 2; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke();
}
/** Peint `fn` découpé dans le chemin courant. */
export function clipped(c: Ctx, path: () => void, fn: () => void) { c.save(); c.beginPath(); path(); c.clip(); fn(); c.restore(); }
/** Flamme animée, base en (x,y), hauteur h. */
export function flame(c: Ctx, x: number, y: number, h: number, t: number, cols: [string, string, string] = ['#d9532b', '#f0a03a', '#ffe9a0']) {
  const w = h * 0.36;
  for (let i = 0; i < 3; i++) {
    const k = 1 - i * 0.3, hh = h * k * (0.9 + 0.12 * Math.sin(t * 11 + i * 2)), s = Math.sin(t * 7 + i * 1.7) * w * 0.35, ww = w * k;
    c.beginPath(); c.moveTo(x - ww, y - hh * 0.22); c.quadraticCurveTo(x - ww * 1.1, y - hh * 0.55, x + s, y - hh);
    c.quadraticCurveTo(x + ww * 0.5, y - hh * 0.62, x + ww, y - hh * 0.28); c.quadraticCurveTo(x + ww * 0.7, y, x, y); c.quadraticCurveTo(x - ww * 0.8, y, x - ww, y - hh * 0.22);
    c.fillStyle = cols[i]; c.fill(); if (i === 0) ink(c, 0.7, '#6e2418');
  }
}
