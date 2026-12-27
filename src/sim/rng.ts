/** Aléatoire déterministe : hachage 2D (génération) et mulberry32 (partie en cours, état sauvegardé). */
export function hash2(seed: number, x: number, y: number): number {
  let h = (seed ^ Math.imul(x | 0, 0x27d4eb2d) ^ Math.imul(y | 0, 0x165667b1)) | 0;
  h = Math.imul(h ^ (h >>> 15), 0x85ebca6b); h = Math.imul(h ^ (h >>> 13), 0xc2b2ae35);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
export function strSeed(s: string, seed = 0): number {
  let h = (2166136261 ^ seed) | 0;
  for (let i = 0; i < s.length; i++) h = Math.imul(h ^ s.charCodeAt(i), 16777619);
  return h >>> 0;
}
export class Rng {
  s: number;
  constructor(seed: number) { this.s = seed >>> 0; }
  next(): number {
    this.s = (this.s + 0x6d2b79f5) >>> 0;
    let t = this.s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  }
  range(a: number, b: number): number { return a + (b - a) * this.next(); }
  int(a: number, b: number): number { return a + Math.floor(this.next() * (b - a + 1)); }
  chance(p: number): boolean { return this.next() < p; }
  pick<V>(a: readonly V[]): V { return a[Math.floor(this.next() * a.length)]; }
  weighted<V extends { weight: number }>(a: readonly V[]): V | null {
    let tot = 0; for (const v of a) tot += v.weight;
    if (tot <= 0) return null;
    let r = this.next() * tot;
    for (const v of a) { r -= v.weight; if (r < 0) return v; }
    return a[a.length - 1];
  }
}
export type Noise = (x: number, y: number) => number;
/** Bruit de valeur fractal, normalisé 0..1. */
export function fbm(seed: number, scale: number, octaves = 4): Noise {
  // par octave, les quatre coins de la dernière case lue : un balayage reste dans la même case plusieurs points de suite
  const cells = Array.from({ length: octaves }, () => ({ x: NaN, y: NaN, a: 0, b: 0, c: 0, d: 0 }));
  const one = (o: number, x: number, y: number) => {
    const xi = Math.floor(x), yi = Math.floor(y), k = cells[o]; let fx = x - xi, fy = y - yi;
    fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy);
    if (k.x !== xi || k.y !== yi) { const sd = seed + o * 1013; k.x = xi; k.y = yi; k.a = hash2(sd, xi, yi); k.b = hash2(sd, xi + 1, yi); k.c = hash2(sd, xi, yi + 1); k.d = hash2(sd, xi + 1, yi + 1); }
    const { a, b, c, d } = k;
    return a + (b - a) * fx + (c - a) * fy + (a - b - c + d) * fx * fy;
  };
  return (x, y) => {
    let v = 0, amp = 1, tot = 0, f = 1 / scale;
    for (let o = 0; o < octaves; o++) { v += amp * one(o, x * f, y * f); tot += amp; amp *= 0.5; f *= 2; }
    return v / tot;
  };
}
