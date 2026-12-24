/** Ressources naturelles, décors, portails. Pied en (0,0), 1 unité = 1 tuile. */
import type { MapState, NodeSprite, SeasonId } from '../core/types';
import { Ctx, DYE, INK, TAU, blob, box, clipped, ell, flame, ink, limb, ln, mix, poly, rngOf, shade } from './util';

/** Emprise (largeur, hauteur au-dessus du pied) pour le cache. */
export const NODE_BOX: Partial<Record<NodeSprite, [number, number]>> = { oak: [2.9, 3], pine: [2.4, 3.5], birch: [2.2, 3.1], deadtree: [2.2, 2.6] };
export const TREES = new Set<NodeSprite>(['oak', 'pine', 'birch', 'deadtree']);
export const SWAY = new Set<NodeSprite>(['oak', 'pine', 'birch', 'deadtree', 'bush', 'berrybush', 'reeds', 'flax', 'herb', 'flower']);

function canopy(c: Ctx, parts: number[][], col: string, r: () => number, snow: boolean) {
  for (const [x, y, k] of parts) bump(c, x, y + 0.05, k, null, 2.2); // cerne global
  for (const [x, y, k] of parts) bump(c, x, y, k, shade(col, -0.26), 0);
  for (const [x, y, k] of parts) bump(c, x - k * 0.08, y - k * 0.14, k * 0.84, col, 0);
  for (const [x, y, k] of parts) bump(c, x - k * 0.2, y - k * 0.32, k * 0.5, snow ? '#e9eef0' : shade(col, 0.17), 0);
  for (const [x, y, k] of parts) for (let i = 0; i < 5; i++) { const a = r() * TAU, d = r() * k * 0.75, px = x + Math.cos(a) * d, py = y + Math.sin(a) * d * 0.8; ln(c, [px - 0.05, py, px, py + 0.045, px + 0.05, py], 0.03, shade(col, i % 2 ? -0.34 : 0.3)); }
}
function bump(c: Ctx, x: number, y: number, r: number, f: string | null, o: number) { const p: number[] = []; for (let i = 0; i < 9; i++) { const a = i / 9 * TAU + 0.2, k = r * (i % 2 ? 1.08 : 0.94); p.push(x + Math.cos(a) * k * 1.06, y + Math.sin(a) * k * 0.9); } blob(c, p, f ?? INK, o); }
const LEAVES: Record<SeasonId, { oak: string; birch: string; bush: string }> = {
  printemps: { oak: '#5f8a3c', birch: '#86a84c', bush: '#5c8a42' }, ete: { oak: '#4a7336', birch: '#6f9440', bush: '#4c7638' }, automne: { oak: '#b5622c', birch: '#d39a35', bush: '#94702f' }, hiver: { oak: '#7b7468', birch: '#8d877a', bush: '#6d6a58' },
};
const MINERAL: Partial<Record<NodeSprite, { stone: string; vein: string | null }>> = {
  rock: { stone: '#a09a8c', vein: null }, ironrock: { stone: '#847a72', vein: '#b9603a' }, copperrock: { stone: '#8c8373', vein: '#4fa28a' }, coalrock: { stone: '#77716b', vein: '#292527' }, silverrock: { stone: '#7d8087', vein: '#e2e8ea' }, goldrock: { stone: '#8b7c66', vein: '#efc04a' }, saltrock: { stone: '#b9a9a0', vein: '#f7ebe6' },
};
export function drawNode(c: Ctx, s: NodeSprite, variant: number, season: SeasonId, spent: boolean, tint?: string) {
  const r = rngOf(variant * 97 + 13), T = (h: string) => tint ? mix(h, tint, 0.45) : h, L = LEAVES[season], win = season === 'hiver';
  const shadow = (rx: number, ry = rx * 0.32, x = 0) => { c.fillStyle = 'rgba(32,20,30,.27)'; c.beginPath(); c.ellipse(x, 0, rx, ry, 0, 0, TAU); c.fill(); };
  const trunk = (w: number, h: number, col: string) => { poly(c, [-w * 1.25, 0.02, -w * 0.6, -0.16, -w * 0.5, -h, w * 0.5, -h, w * 0.6, -0.16, w * 1.3, 0.02, w * 0.4, -0.03, 0, 0.06, -w * 0.5, -0.02], col); poly(c, [w * 0.05, 0, w * 0.1, -h, w * 0.46, -h, w * 0.55, -0.16, w * 1.0, 0], shade(col, -0.25), 0); };
  if (spent) {
    if (TREES.has(s) || s === 'stump') return stump(c, s === 'birch' ? '#d9d2c0' : s === 'pine' ? '#6a4530' : '#7a5538', shadow);
    if (MINERAL[s] || s === 'crystal' || s === 'claypit') { const m = s === 'claypit' ? '#a5714a' : s === 'crystal' ? '#6fb0bd' : MINERAL[s]!.stone; for (const [x, y, k] of [[-0.2, -0.04, 0.1], [0.05, 0.02, 0.12], [0.24, -0.08, 0.07]]) blob(c, [x - k, y, x - k * 0.5, y - k * 1.1, x + k * 0.6, y - k, x + k, y], shade(T(m), -0.12), 0.8); return; }
    if (s === 'chestloot') return lootChest(c, true, shadow);
    if (s === 'bush' || s === 'berrybush') { shadow(0.3); for (let i = 0; i < 6; i++) limb(c, [0, 0, -0.1 + i * 0.04, -0.14, -0.25 + i * 0.1, -0.26 - (i % 3) * 0.05], 0.035, '#6b4c35', 0.7); return; }
    if (s === 'fishspot' || s === 'web' || s === 'bonepile' || s === 'driftwood') return;
    for (let i = 0; i < 4; i++) ln(c, [-0.12 + i * 0.08, 0, -0.13 + i * 0.09, -0.09 - (i % 2) * 0.04], 0.03, mix(L.bush, '#8a6a3c', 0.4)); return;
  }
  const m = MINERAL[s];
  if (m) {
    shadow(0.47); const st = T(m.stone), k = 0.92 + r() * 0.16; c.save(); c.scale(r() < 0.5 ? -k : k, k);
    poly(c, [-0.44, -0.02, -0.46, -0.3, -0.26, -0.55, 0.02, -0.64, 0.16, -0.5, 0.36, -0.42, 0.47, -0.16, 0.42, 0.03, 0.05, 0.08, -0.3, 0.07], st); poly(c, [-0.42, -0.31, -0.25, -0.52, 0.01, -0.61, 0.12, -0.49, -0.1, -0.36], shade(st, 0.3), 0); poly(c, [0.14, -0.47, 0.34, -0.4, 0.44, -0.16, 0.39, 0.01, 0.06, 0.05, 0.12, -0.26], shade(st, -0.24), 0); ln(c, [-0.1, -0.36, -0.14, -0.14, -0.05, 0.02], 0.028, shade(st, -0.42)); ln(c, [0.13, -0.47, 0.12, -0.26], 0.026, shade(st, -0.42));
    if (m.vein) for (const [x, y, q] of [[-0.27, -0.2, 0.09], [-0.05, -0.47, 0.075], [0.22, -0.27, 0.085], [0.02, -0.13, 0.07], [0.3, -0.08, 0.055], [-0.2, -0.42, 0.05]]) { poly(c, [x - q, y, x - q * 0.2, y - q * 0.9, x + q, y - q * 0.4, x + q * 0.6, y + q * 0.8, x - q * 0.5, y + q * 0.7], m.vein, 0.6); ln(c, [x - q * 0.4, y - q * 0.1, x + q * 0.2, y - q * 0.45], 0.03, shade(m.vein, 0.6)); }
    else { blob(c, [-0.4, -0.1, -0.3, -0.2, -0.16, -0.12, -0.22, 0.02, -0.38, 0.02], win ? '#e9eef0' : '#6f8447', 0); }
    if (win) blob(c, [-0.33, -0.42, -0.2, -0.56, 0.02, -0.63, 0.11, -0.52, -0.08, -0.47], '#eef2f2', 0); c.restore(); return;
  }
  switch (s) {
    case 'oak': { shadow(0.75); const g = T(L.oak); trunk(0.15, 1.15, '#6d4a33'); limb(c, [0, -0.85, 0.2, -1.1, 0.42, -1.25], 0.1, '#6d4a33'); limb(c, [0, -0.8, -0.2, -1.05, -0.45, -1.2], 0.1, '#6d4a33');
      if (win) { for (const p of [[0, -1, -0.1, -1.6, -0.3, -2.1], [0, -1, 0.15, -1.6, 0.35, -2.15], [-0.4, -1.15, -0.65, -1.4, -0.8, -1.8], [0.4, -1.2, 0.7, -1.4, 0.85, -1.75], [-0.08, -1.5, -0.4, -1.7, -0.5, -2.05], [0.1, -1.6, 0.4, -1.7, 0.6, -2]]) { limb(c, p, 0.06, '#6d4a33', 0.8); ln(c, [p[2], p[3] - 0.03, p[4], p[5] - 0.02], 0.035, '#eef2f2'); } return; }
      const j = () => (r() - 0.5) * 0.14; canopy(c, [[-0.58 + j(), -1.35, 0.45], [0.58 + j(), -1.38, 0.46], [0, -1.22, 0.45], [-0.33 + j(), -1.85, 0.5], [0.38 + j(), -1.88, 0.47], [0.02, -2.2 + j(), 0.42]], g, r, false); return; }
    case 'birch': { shadow(0.5); poly(c, [-0.1, 0.02, -0.075, -1.6, 0.06, -1.6, 0.1, 0.02], '#e4ddca'); for (let i = 0; i < 7; i++) { const y = -0.15 - i * 0.2; ln(c, [i % 2 ? -0.06 : 0.0, y, i % 2 ? 0 : 0.06, y - 0.01], 0.04, '#40352f'); }
      if (win) { for (const p of [[0, -1.4, -0.2, -1.9, -0.35, -2.3], [0, -1.5, 0.12, -2, 0.1, -2.6], [0, -1.3, 0.3, -1.7, 0.45, -2.1]]) { limb(c, p, 0.045, '#b9b0a0', 0.8); } return; }
      canopy(c, [[-0.3, -1.45, 0.33], [0.32, -1.5, 0.34], [0, -1.8, 0.4], [-0.16, -2.2, 0.33], [0.2, -2.25, 0.3], [0.02, -2.55, 0.22]], T(L.birch), r, false); return; }
    case 'pine': { shadow(0.6); trunk(0.11, 0.6, '#5d3f2d'); const g = T(season === 'hiver' ? '#3f5f4c' : '#3a5f3f'); for (let i = 0; i < 4; i++) { const y = -0.42 - i * 0.62, w = 0.86 - i * 0.18, h = 0.95 - i * 0.05; const p = [-w, y, 0, y - h, w, y]; for (let j = 4; j > -5; j -= 2) p.push(w * (j / 5), y + (j % 4 === 0 ? 0.11 : 0.02)); poly(c, p, shade(g, -0.12 + i * 0.05)); poly(c, [-w * 0.75, y - 0.06, 0, y - h + 0.08, w * 0.1, y - h * 0.5, -w * 0.1, y - 0.02, -w * 0.4, y - 0.1], shade(g, 0.1 + i * 0.04), 0); if (win) poly(c, [-w * 0.55, y - h * 0.4, 0, y - h + 0.03, w * 0.45, y - h * 0.5, w * 0.15, y - h * 0.42, 0, y - h * 0.55, -w * 0.25, y - h * 0.36], '#eef2f2', 0); } return; }
    case 'deadtree': { shadow(0.4); const g = T('#7d6e60'); trunk(0.14, 1.1, g); for (const p of [[0, -0.9, -0.1, -1.4, -0.5, -1.75], [0, -0.95, 0.15, -1.5, 0.1, -2.15], [0.02, -0.8, 0.35, -1.0, 0.62, -1.5], [-0.25, -1.5, -0.3, -1.75, -0.2, -2], [0.4, -1.13, 0.62, -1.1, 0.78, -1.25]]) limb(c, p, 0.075, g); ell(c, -0.01, -0.6, 0.05, 0.08, '#2f2522', 0.6); return; }
    case 'bush': case 'berrybush': { shadow(0.46); const g = T(L.bush); canopy(c, [[-0.24, -0.2, 0.23], [0.25, -0.2, 0.23], [0, -0.38, 0.27]], g, r, win); if (s === 'berrybush') for (const [x, y] of [[-0.3, -0.2], [-0.1, -0.12], [0.12, -0.3], [0.32, -0.18], [-0.14, -0.45], [0.07, -0.52], [0.2, -0.08]]) { ell(c, x, y, 0.055, 0.055, '#b8303a', 0.6); ell(c, x - 0.015, y - 0.02, 0.015, 0.015, '#fff', 0); } return; }
    case 'crystal': { shadow(0.42); const g = T('#7fd0dc'); for (const [x, h, w, a] of [[-0.18, 0.5, 0.1, -0.35], [0.2, 0.55, 0.1, 0.32], [0, 0.85, 0.14, 0], [-0.3, 0.26, 0.07, -0.6], [0.32, 0.28, 0.07, 0.6]]) { c.save(); c.translate(x * 0.6, 0.02); c.rotate(a); poly(c, [-w, 0, -w, -h + w * 1.3, 0, -h, w, -h + w * 1.3, w, 0], g); poly(c, [0, 0, 0, -h + 0.03, w * 0.9, -h + w * 1.35, w * 0.9, 0], shade(g, -0.28), 0); ln(c, [-w * 0.5, -0.06, -w * 0.5, -h + w * 1.6], 0.03, '#f2ffff'); c.restore(); } return; }
    case 'claypit': { blob(c, [-0.46, -0.1, -0.3, -0.32, 0.1, -0.36, 0.42, -0.22, 0.46, 0, 0.15, 0.1, -0.3, 0.08], T('#a8714a')); blob(c, [-0.3, -0.12, -0.1, -0.25, 0.22, -0.2, 0.3, -0.04, 0, 0.02], '#7c4e36', 0.5); for (const [x, y, k] of [[-0.27, -0.22, 0.1], [0.24, -0.02, 0.11], [0.05, -0.29, 0.07]]) { ell(c, x, y, k, k * 0.75, T('#c08a5c'), 0.7); ell(c, x - k * 0.25, y - k * 0.25, k * 0.35, k * 0.2, '#e0b080', 0); } return; }
    case 'reeds': case 'flax': { const fl = s === 'flax'; for (let i = 0; i < 8; i++) { const x = -0.28 + i * 0.08, h = 0.55 + r() * 0.35, b = (r() - 0.5) * 0.24; limb(c, [x, 0.02 + (i % 2) * 0.03, x, -h * 0.6, x + b, -h], 0.032, T(fl ? '#8aa05a' : win ? '#a89566' : '#7f9450'), 0.6); if (fl) { for (let q = 0; q < 4; q++) ell(c, x + b + Math.cos(q * 1.57) * 0.035, -h + Math.sin(q * 1.57) * 0.035, 0.035, 0.035, '#6f8fd0', 0.4); ell(c, x + b, -h, 0.02, 0.02, '#f4e6a0', 0); } else if (i % 2) limb(c, [x + b * 0.8, -h * 0.98, x + b, -h * 0.78], 0.07, '#7a4c2c', 0.6); } return; }
    case 'herb': { for (const [x, a, q] of [[0, -0.9, 0.3], [0, 0.9, 0.3], [0, -0.4, 0.38], [0, 0.45, 0.36], [0, 0, 0.42]]) { c.save(); c.translate(x, 0); c.rotate(a); c.beginPath(); c.moveTo(0, 0); c.quadraticCurveTo(0.12, -q * 0.6, 0, -q); c.quadraticCurveTo(-0.12, -q * 0.6, 0, 0); c.fillStyle = T(Math.abs(a) > 0.8 ? '#4f8a50' : '#6cab5e'); c.fill(); ink(c, 0.75); ln(c, [0, -0.03, 0, -q * 0.7], 0.018, '#d6efb0'); c.restore(); } for (const [x, y] of [[-0.06, -0.42], [0.05, -0.46], [0.02, -0.38]]) ell(c, x, y, 0.035, 0.035, '#f1ead2', 0.5); return; }
    case 'flower': { const cols = ['#d8573f', '#e3b440', '#9a6bb8', '#efe4d0']; for (let i = 0; i < 4; i++) { const x = -0.22 + i * 0.15, h = 0.22 + r() * 0.2, k = T(tint ?? cols[(variant + (i >> 1)) % 4]); ln(c, [x, 0.02, x + 0.02, -h], 0.03, '#5c7a3a'); for (let q = 0; q < 5; q++) ell(c, x + 0.02 + Math.cos(q * 1.256) * 0.055, -h + Math.sin(q * 1.256) * 0.05, 0.042, 0.042, k, 0.5); ell(c, x + 0.02, -h, 0.03, 0.03, '#f4d774', 0); } return; }
    case 'mushroom': { shadow(0.24); for (const [x, y, k] of [[-0.14, -0.02, 0.8], [0.14, 0.02, 1], [0.0, -0.06, 0.6]]) { blob(c, [x - 0.04 * k, y - 0.2 * k, x + 0.04 * k, y - 0.2 * k, x + 0.06 * k, y, x - 0.06 * k, y], '#eadfc4', 0.8); c.beginPath(); c.moveTo(x - 0.16 * k, y - 0.17 * k); c.bezierCurveTo(x - 0.15 * k, y - 0.42 * k, x + 0.15 * k, y - 0.42 * k, x + 0.16 * k, y - 0.17 * k); c.quadraticCurveTo(x, y - 0.12 * k, x - 0.16 * k, y - 0.17 * k); c.fillStyle = T('#b5532f'); c.fill(); ink(c, 0.9); ell(c, x - 0.05 * k, y - 0.28 * k, 0.025, 0.02, '#f6e9cf', 0); ell(c, x + 0.05 * k, y - 0.23 * k, 0.02, 0.017, '#f6e9cf', 0); } return; }
    case 'stump': stump(c, T('#7a5538'), shadow); return;
    case 'driftwood': { shadow(0.45, 0.1); limb(c, [-0.4, -0.06, 0, -0.16, 0.4, -0.05], 0.13, T('#a8987e')); limb(c, [0.05, -0.12, 0.2, -0.25, 0.3, -0.34], 0.07, T('#a8987e')); ln(c, [-0.32, -0.09, 0, -0.16, 0.3, -0.08], 0.022, '#7b6c57'); return; }
    case 'bonepile': { shadow(0.36); for (const p of [[-0.3, -0.04, 0.2, -0.16], [-0.18, -0.2, 0.28, -0.02], [-0.05, 0, 0.1, -0.26]]) { limb(c, p, 0.05, DYE.os, 0.9); for (const i of [0, 2]) ell(c, p[i], p[i + 1], 0.045, 0.04, DYE.os, 0.7); } ell(c, 0.05, -0.2, 0.14, 0.13, DYE.os); box(c, -0.01, -0.12, 0.12, 0.08, DYE.os, 0.7, 0.02); for (const x of [0, 0.1]) ell(c, x, -0.2, 0.033, 0.04, INK, 0); return; }
    case 'chestloot': lootChest(c, false, shadow); return;
    case 'web': { c.save(); c.translate(0, -0.35); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 + 0.2; ln(c, [0, 0, Math.cos(a) * 0.48, Math.sin(a) * 0.42], 0.022, 'rgba(236,236,228,.85)'); } for (const k of [0.15, 0.28, 0.4]) { const p: number[] = []; for (let i = 0; i <= 8; i++) { const a = i * TAU / 8 + 0.2; p.push(Math.cos(a) * k, Math.sin(a) * k * 0.88); } for (let i = 0; i < 8; i++) ln(c, [p[i * 2], p[i * 2 + 1], (p[i * 2] + p[i * 2 + 2]) * 0.42, (p[i * 2 + 1] + p[i * 2 + 3]) * 0.42, p[i * 2 + 2], p[i * 2 + 3]], 0.018, 'rgba(236,236,228,.8)'); } ell(c, 0.1, 0.07, 0.07, 0.1, '#ded9cc', 0.7, 0.5); c.restore(); return; }
    case 'fishspot': return; // animé, voir drawFishSpot
  }
}
function stump(c: Ctx, col: string, shadow: (r: number) => void) { shadow(0.32); poly(c, [-0.3, 0.03, -0.19, -0.08, -0.19, -0.26, 0.19, -0.26, 0.19, -0.08, 0.31, 0.03, 0.08, 0.01, 0, 0.08, -0.1, 0.01], col); ell(c, 0, -0.26, 0.19, 0.085, '#d8b27c'); ell(c, 0.01, -0.26, 0.11, 0.045, null, 0.4); ell(c, 0.02, -0.26, 0.04, 0.018, '#a87c4c', 0); }
function lootChest(c: Ctx, open: boolean, shadow: (r: number) => void) {
  shadow(0.4); const w = '#8a5a34'; if (open) { box(c, -0.32, -0.52, 0.64, 0.2, shade(w, -0.3), 1, 0.05); box(c, -0.32, -0.36, 0.64, 0.12, '#241816'); } box(c, -0.32, -0.3, 0.64, 0.3, w, 1, 0.03); if (!open) { c.beginPath(); c.moveTo(-0.34, -0.28); c.quadraticCurveTo(-0.34, -0.52, -0.2, -0.52); c.lineTo(0.2, -0.52); c.quadraticCurveTo(0.34, -0.52, 0.34, -0.28); c.closePath(); c.fillStyle = shade(w, 0.12); c.fill(); ink(c); }
  for (const x of [-0.25, 0.17]) box(c, x, open ? -0.3 : -0.5, 0.08, open ? 0.29 : 0.49, DYE.laiton, 0.6); box(c, -0.06, -0.33, 0.12, 0.14, DYE.laiton, 0.8, 0.02); ell(c, 0, -0.27, 0.018, 0.025, INK, 0);
}
export function drawFishSpot(c: Ctx, t: number, seed: number) {
  for (let i = 0; i < 2; i++) { const k = (t * 0.45 + i * 0.5 + seed) % 1; c.strokeStyle = `rgba(232,240,232,${0.75 * (1 - k)})`; c.lineWidth = 0.035; c.beginPath(); c.ellipse(0, -0.35, 0.1 + k * 0.36, 0.05 + k * 0.17, 0, 0, TAU); c.stroke(); }
  const a = t * 0.8 + seed * 9; for (let i = 0; i < 2; i++) { const q = a + i * Math.PI; c.save(); c.translate(Math.cos(q) * 0.22, -0.35 + Math.sin(q) * 0.12); c.rotate(q + Math.PI / 2 + 0.2); c.fillStyle = 'rgba(24,40,56,.55)'; c.beginPath(); c.ellipse(0, 0, 0.13, 0.05, 0, 0, TAU); c.moveTo(-0.1, 0); c.lineTo(-0.2, -0.06); c.lineTo(-0.2, 0.06); c.fill(); c.restore(); }
}

export function drawDecor(c: Ctx, k: MapState['decor'][number]['kind'], t: number) {
  const sh = (r: number) => { c.fillStyle = 'rgba(32,20,30,.27)'; c.beginPath(); c.ellipse(0, 0, r, r * 0.32, 0, 0, TAU); c.fill(); };
  switch (k) {
    case 'torch': sh(0.18); limb(c, [0, 0, 0, -0.85], 0.075, '#6d4a33'); poly(c, [-0.12, -0.98, 0.12, -0.98, 0.07, -0.8, -0.07, -0.8], DYE.charbon); flame(c, 0, -0.93, 0.42, t); break;
    case 'well': wellSprite(c); break;
    case 'crate': sh(0.42); box(c, -0.36, -0.5, 0.6, 0.5, '#94693f'); poly(c, [-0.36, -0.5, -0.24, -0.62, 0.36, -0.62, 0.24, -0.5], '#b58653'); poly(c, [0.24, -0.5, 0.36, -0.62, 0.36, -0.12, 0.24, 0], '#6d4a2e'); for (const y of [-0.45, -0.07]) ln(c, [-0.32, y, 0.2, y], 0.05, '#7a5232'); ln(c, [-0.3, -0.08, 0.18, -0.43], 0.055, '#7a5232'); break;
    case 'cart': sh(0.62); limb(c, [0.35, -0.36, 0.86, -0.12], 0.06, '#7a5232'); poly(c, [-0.6, -0.62, 0.45, -0.62, 0.38, -0.3, -0.52, -0.3], '#8d633c'); ln(c, [-0.55, -0.47, 0.4, -0.47], 0.03, '#5d3f2a'); blob(c, [-0.55, -0.62, -0.4, -0.86, -0.1, -0.95, 0.2, -0.88, 0.4, -0.62], '#d3b05a'); for (const x of [-0.3, -0.05, 0.18]) ln(c, [x, -0.68, x + 0.08, -0.8], 0.03, '#a8843a'); c.beginPath(); c.arc(-0.12, -0.2, 0.22, 0, TAU); c.strokeStyle = INK; c.lineWidth = 0.13; c.stroke(); c.strokeStyle = '#6d4a33'; c.lineWidth = 0.06; c.stroke(); for (let i = 0; i < 3; i++) { const a = i * Math.PI / 3; ln(c, [-0.12 + Math.cos(a) * 0.2, -0.2 + Math.sin(a) * 0.2, -0.12 - Math.cos(a) * 0.2, -0.2 - Math.sin(a) * 0.2], 0.035, '#6d4a33'); } break;
    case 'sign': sh(0.2); limb(c, [0, 0, 0, -0.75], 0.08, '#6d4a33'); poly(c, [-0.32, -0.76, 0.24, -0.76, 0.4, -0.6, 0.24, -0.44, -0.32, -0.44], '#b08250'); for (const y of [-0.66, -0.55]) ln(c, [-0.22, y, 0.18, y], 0.035, '#5d3f2a'); break;
    case 'grave': sh(0.34); c.beginPath(); c.moveTo(-0.22, 0); c.lineTo(-0.22, -0.4); c.quadraticCurveTo(-0.2, -0.62, 0, -0.62); c.quadraticCurveTo(0.2, -0.62, 0.22, -0.4); c.lineTo(0.22, 0); c.closePath(); c.fillStyle = '#9b9486'; c.fill(); ink(c); ln(c, [0, -0.5, 0, -0.18], 0.05, '#645e55'); ln(c, [-0.1, -0.38, 0.1, -0.38], 0.05, '#645e55'); blob(c, [-0.26, 0.02, -0.2, -0.1, -0.06, -0.03, 0.02, 0.03], '#6b8044', 0.6); break;
    case 'candles': for (const [x, y, h] of [[-0.15, 0, 0.2], [0.03, 0.05, 0.3], [0.18, -0.03, 0.15]]) { box(c, x - 0.045, y - h, 0.09, h, '#e9dcb8', 0.7, 0.02); flame(c, x, y - h, 0.15, t + x * 9); } break;
  }
}
export function wellSprite(c: Ctx) {
  c.fillStyle = 'rgba(32,20,30,.27)'; c.beginPath(); c.ellipse(0, -0.12, 0.52, 0.22, 0, 0, TAU); c.fill(); c.beginPath(); c.moveTo(-0.42, -0.42); c.lineTo(-0.42, -0.14); c.quadraticCurveTo(0, 0.14, 0.42, -0.14); c.lineTo(0.42, -0.42); c.closePath(); c.fillStyle = '#a89c86'; c.fill(); ink(c); for (const [x, y] of [[-0.25, -0.2], [0, -0.1], [0.25, -0.2], [-0.12, -0.02], [0.13, -0.02]]) ln(c, [x, y - 0.04, x, y + 0.04], 0.025, '#6d6456'); ln(c, [-0.4, -0.23, 0, -0.03, 0.4, -0.23], 0.022, '#6d6456');
  ell(c, 0, -0.42, 0.42, 0.17, '#c0b49c'); ell(c, 0, -0.41, 0.3, 0.11, '#24384a', 0.8); ln(c, [-0.15, -0.4, 0.05, -0.38], 0.025, '#7fa0b4'); for (const x of [-0.36, 0.36]) limb(c, [x, -0.42, x, -1.05], 0.075, '#7a5232'); limb(c, [-0.36, -0.93, 0.36, -0.93], 0.05, '#7a5232'); ln(c, [0.02, -0.93, 0.02, -0.6], 0.025, '#d8c79c'); box(c, -0.06, -0.63, 0.16, 0.15, '#8d633c', 0.8, 0.02);
  poly(c, [-0.52, -1.02, -0.4, -1.32, 0.4, -1.32, 0.52, -1.02], DYE.tuile); for (let i = 0; i < 5; i++) ln(c, [-0.3 + i * 0.15, -1.3, -0.38 + i * 0.19, -1.04], 0.025, shade(DYE.tuile, -0.35));
}
export function drawPortal(c: Ctx, kind: 'cave' | 'sortie' | 'descente', t: number) {
  if (kind === 'descente') { poly(c, [-0.46, -0.72, 0.46, -0.72, 0.46, 0.02, -0.46, 0.02], '#1c1418', 1.4); for (let i = 0; i < 4; i++) box(c, -0.4 + i * 0.05, -0.02 - i * 0.17, 0.8 - i * 0.1, 0.13, shade('#a59a86', -i * 0.2), 0.7); for (const x of [-0.5, 0.38]) box(c, x, -0.78, 0.12, 0.84, '#8d8474'); return; }
  c.fillStyle = 'rgba(32,20,30,.3)'; c.beginPath(); c.ellipse(0, 0.02, 0.95, 0.2, 0, 0, TAU); c.fill();
  blob(c, [-1, 0.06, -1, -0.6, -0.7, -1.25, -0.1, -1.6, 0.55, -1.42, 0.98, -0.75, 1, 0.06], '#8c8474'); blob(c, [-0.85, -0.6, -0.6, -1.15, -0.1, -1.48, 0.2, -1.4, -0.3, -1.0, -0.6, -0.5], '#ada38c', 0); blob(c, [-0.78, -1.12, -0.5, -1.4, 0, -1.56, 0.42, -1.45, 0.3, -1.3, 0.05, -1.38, -0.15, -1.24, -0.35, -1.3, -0.6, -1.08], '#64803f', 0);
  const p = () => { c.moveTo(-0.46, 0.05); c.lineTo(-0.46, -0.55); c.quadraticCurveTo(-0.42, -1.05, 0, -1.08); c.quadraticCurveTo(0.42, -1.05, 0.46, -0.55); c.lineTo(0.46, 0.05); c.closePath(); };
  if (kind === 'sortie') clipped(c, p, () => { const g = c.createLinearGradient(0, -1.05, 0, 0.05); g.addColorStop(0, '#fff6d4'); g.addColorStop(1, '#a8c88a'); c.fillStyle = g; c.fillRect(-0.5, -1.1, 1, 1.2); c.fillStyle = `rgba(255,255,240,${0.25 + 0.12 * Math.sin(t * 2)})`; c.fillRect(-0.5, -1.1, 1, 1.2); });
  else clipped(c, p, () => { c.fillStyle = '#1b1318'; c.fillRect(-0.5, -1.1, 1, 1.2); c.fillStyle = '#33262a'; c.fillRect(-0.5, -0.1, 1, 0.2); });
  c.beginPath(); p(); ink(c, 1.2); limb(c, [-0.5, 0.05, -0.5, -0.95], 0.11, '#6d4a33'); limb(c, [0.5, 0.05, 0.5, -0.95], 0.11, '#6d4a33'); limb(c, [-0.62, -1, 0.62, -1], 0.13, '#7a5438');
}
export const ALL_NODES: NodeSprite[] = ['oak', 'pine', 'birch', 'deadtree', 'bush', 'berrybush', 'rock', 'ironrock', 'copperrock', 'coalrock', 'silverrock', 'goldrock', 'crystal', 'claypit', 'reeds', 'flax', 'herb', 'flower', 'mushroom', 'fishspot', 'stump', 'driftwood', 'saltrock', 'bonepile', 'chestloot', 'web'];
