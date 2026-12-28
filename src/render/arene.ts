/** L'arène du domaine : piste de sable, mur, gradins et vélums peints une fois ; colonnes et garde-corps dressés, triés avec les personnages. */
import { ARENE_H, ARENE_W, HERSES, PISTE } from '../sim/arene';
import { Ctx, DYE, INK, TAU, box, clipped, ell, flame, hash, ink, limb, ln, mkCanvas, poly, setLine, shade } from './util';

const { x: CX, y: CY, bord: R } = PISTE, GRES = '#a8604a', PIERRE = '#b59a7c', MUR = 0.95, MARCHE = 0.34, RANGS = [9.35, 10.6, 11.85, 13.1, 14.4];
const at = (a: number, r: number, up = 0): [number, number] => [CX + Math.cos(a) * r, CY + Math.sin(a) * r - up];
const rad = (d: number) => (d * Math.PI) / 180;
/** Écart, en radians, à la porte la plus proche. */
const toGate = (a: number) => { const q = Math.PI / 2, m = ((a % q) + q) % q; return Math.min(m, q - m); };
const VELUMS: [number, number, string][] = [[198, 232, DYE.garance], [238, 262, '#d9a441'], [278, 302, '#d9a441'], [308, 342, DYE.garance]];
const BANNIERES: [number, string][] = [[205, DYE.garance], [225, DYE.guede], [245, '#4f7a46'], [258, DYE.garance], [282, DYE.garance], [295, DYE.guede], [315, '#4f7a46'], [335, DYE.garance]];

function ground(c: Ctx) {
  const disc = (r: number, up: number, col: string | CanvasGradient, line = 1) => { c.beginPath(); c.arc(CX, CY - up, r, 0, TAU); c.fillStyle = col; c.fill(); if (line) ink(c, line); };
  c.fillStyle = '#17121a'; c.fillRect(0, 0, ARENE_W, ARENE_H);
  // gradins : chaque rang est plus haut que celui de devant, sa contremarche ne se voit que du côté nord
  for (let i = RANGS.length - 1; i >= 0; i--) {
    const up = MUR + i * MARCHE, r = RANGS[i], in_ = i ? RANGS[i - 1] : R + 0.35; disc(r, up, shade(i % 2 ? '#8d6a4b' : '#9b7757', -0.05 * i)); disc(in_, up, shade('#5d4130', -0.05 * i), 0.7);
    for (let k = 0; k < 72; k++) { const a = (k / 72) * TAU + hash(k, i) * 0.03, [x0, y0] = at(a, in_ + 0.05, up), [x1, y1] = at(a, r - 0.03, up); ln(c, [x0, y0, x1, y1], 0.02, 'rgba(50,30,24,.28)'); }
  }
  // quatre escaliers coupent les rangs
  for (const d of [45, 135, 225, 315]) for (let i = 0; i < 24; i++) { const r = R + 0.7 + i * 0.27, up = MUR + Math.max(0, (r - RANGS[0]) / 1.25) * MARCHE, a = rad(d), w = 0.045 * (9 / r); if (r > 14) break; const p = [...at(a - w * 1.4, r, up), ...at(a + w * 1.4, r, up), ...at(a + w * 1.4, r + 0.25, up), ...at(a - w * 1.4, r + 0.25, up)]; poly(c, p, i % 2 ? '#c0a585' : '#a98d6e', 0.4); }
  crowd(c);
  for (const [a, b, col] of VELUMS) velum(c, rad(a), rad(b), col);
  // mur de la piste : deux assises de pierre, visibles au nord
  disc(R + 0.35, MUR, '#7d5f4a', 0); clipped(c, () => c.arc(CX, CY - MUR, R + 0.35, 0, TAU), () => {
    for (let k = 0; k < 2; k++) for (let i = 0; i < 90; i++) { const a = Math.PI + ((i + k / 2) / 90) * Math.PI, w = Math.PI / 90, u0 = 0.05 + k * 0.45, u1 = u0 + 0.42; poly(c, [...at(a + 0.004, R + 0.02, u0), ...at(a + w - 0.004, R + 0.02, u0), ...at(a + w - 0.004, R + 0.02 + u1 * 0.2, u1), ...at(a + 0.004, R + 0.02 + u1 * 0.2, u1)], shade(PIERRE, (hash(i, k, 4) - 0.6) * 0.34), 0); }
  }); c.beginPath(); c.arc(CX, CY - MUR, R + 0.35, 0, TAU); ink(c, 1.1);
  // sable
  const g = c.createRadialGradient(CX - 1.5, CY - 2, 1, CX, CY, R); g.addColorStop(0, '#e2c08a'); g.addColorStop(0.65, '#d0a86e'); g.addColorStop(1, '#a97f50'); disc(R, 0, g, 1.1);
  clipped(c, () => c.arc(CX, CY, R, 0, TAU), () => {
    c.strokeStyle = 'rgba(70,40,30,.3)'; c.lineWidth = 0.55; c.beginPath(); c.arc(CX, CY - 0.1, R + 0.05, Math.PI, TAU); c.stroke(); // ombre du mur
    for (let i = 0; i < 90; i++) { const a = hash(i, 1) * TAU, r = Math.sqrt(hash(i, 2)) * R, [x, y] = at(a, r), k = hash(i, 3); ell(c, x, y, 0.3 + k * 0.7, 0.16 + k * 0.32, k > 0.5 ? 'rgba(255,232,180,.13)' : 'rgba(110,70,44,.12)', 0, hash(i, 4) - 0.5); }
    for (let k = 0; k < 5; k++) { c.beginPath(); c.arc(CX, CY, 1.3 + k * 1.25, hash(k, 8) * TAU, hash(k, 8) * TAU + 3.6 + hash(k, 9) * 2); c.strokeStyle = 'rgba(120,78,48,.22)'; c.lineWidth = 0.05; c.stroke(); } // passages du râteau
    for (let i = 0; i < 130; i++) { const [x, y] = at(hash(i, 21) * TAU, Math.sqrt(hash(i, 22)) * (R - 0.4)), q = hash(i, 23) * 3; ln(c, [x, y, x + Math.cos(q) * 0.16, y + Math.sin(q) * 0.07], 0.045, 'rgba(104,66,42,.3)'); }
    for (let i = 0; i < 26; i++) { const [x, y] = at(hash(i, 31) * TAU, R - 0.25 - hash(i, 32) * 0.7); ell(c, x, y, 0.06 + hash(i, 33) * 0.05, 0.045, shade(PIERRE, -0.25), 0); }
  });
  // passage du joueur, au sud
  poly(c, [CX - 0.95, CY + R - 0.35, CX + 0.95, CY + R - 0.35, CX + 0.95, CY + R + 3, CX - 0.95, CY + R + 3], '#b98f5c', 0); for (const s of [-1, 1]) limb(c, [CX + s * 1.02, CY + R + 0.15, CX + s * 1.02, CY + R + 3], 0.16, shade(PIERRE, -0.2)); { const v = c.createLinearGradient(0, CY + R + 0.6, 0, CY + R + 3); v.addColorStop(0, 'rgba(23,18,26,0)'); v.addColorStop(1, '#17121a'); c.fillStyle = v; c.fillRect(CX - 1.2, CY + R + 0.6, 2.4, 2.5); }
  for (const h of HERSES) herse(c, h.x < CX - 1 ? -1 : h.x > CX + 1 ? 1 : 0);
  // la lumière tombe sur la piste, les derniers rangs se perdent dans l'ombre
  const v = c.createRadialGradient(CX, CY - 1, 8.5, CX, CY - 1, 15); v.addColorStop(0, 'rgba(23,18,26,0)'); v.addColorStop(0.55, 'rgba(23,18,26,.28)'); v.addColorStop(1, '#17121a'); c.fillStyle = v; c.fillRect(0, 0, ARENE_W, ARENE_H);
}
/** Porte des adversaires : barreaux de fer sur le noir. */
function herse(c: Ctx, side: -1 | 0 | 1) {
  const x = CX + side * (R + 0.12), y = side ? CY + 0.55 : CY - R + 0.12, w = side ? 0.42 : 0.82, h = side ? 1.75 : 1.28, p = () => { c.moveTo(x - w, y); c.lineTo(x - w, y - h * 0.6); c.quadraticCurveTo(x - w, y - h, x, y - h); c.quadraticCurveTo(x + w, y - h, x + w, y - h * 0.6); c.lineTo(x + w, y); c.closePath(); };
  c.save(); c.beginPath(); p(); c.strokeStyle = INK; c.lineWidth = 0.42; c.stroke(); c.strokeStyle = shade(PIERRE, 0.08); c.lineWidth = 0.32; c.stroke(); c.restore();
  clipped(c, p, () => { c.fillStyle = '#120c10'; c.fillRect(x - w, y - h, w * 2, h); for (let i = -4; i <= 4; i++) ln(c, [x + i * 0.2, y - h, x + i * 0.2, y - 0.18], 0.055, '#5d6268'); for (const k of [0.45, 0.85]) ln(c, [x - w, y - h * k, x + w, y - h * k], 0.05, '#4a4f55'); }); c.beginPath(); p(); ink(c, 1);
}
/** Public : des silhouettes assises, serrées par endroits. Personne au pied des escaliers. */
function crowd(c: Ctx) {
  const robes = ['#8a3a30', '#46617f', '#5c7a3a', '#b08a4a', '#6d4b6a', '#7a5a40', '#a8977a'], skins = ['#e8c4a0', '#c99a74', '#9a6b4a', '#f0d2b0'];
  for (let i = RANGS.length - 1; i >= 0; i--) { const r = (i ? RANGS[i - 1] : R + 0.35) + 0.62, up = MUR + i * MARCHE, n = Math.floor(r * 9); for (let k = 0; k < n; k++) {
    const a = (k / n) * TAU; if (Math.sin(a) > 0.55 || Math.abs(toGate(a) - Math.PI / 4) < 0.08 || hash(k, i, 41) > 0.5 + 0.25 * Math.sin(a * 5 + i)) continue;
    const [x, y] = at(a, r + (hash(k, i, 42) - 0.5) * 0.2, up), col = robes[Math.floor(hash(k, i, 43) * robes.length)]; ell(c, x, y - 0.12, 0.17, 0.21, shade(col, -0.12), 0.7); ell(c, x, y - 0.4, 0.105, 0.115, skins[Math.floor(hash(k, i, 44) * skins.length)], 0.6); if (hash(k, i, 45) < 0.5) ell(c, x, y - 0.46, 0.11, 0.07, ['#3a2a22', '#6d4a2e', '#a57c44', '#d8cdb4'][Math.floor(hash(k, i, 46) * 4)], 0);
  } }
}
/** Toile tendue au-dessus des derniers rangs, rayée, sur ses mâts. */
function velum(c: Ctx, a0: number, a1: number, col: string) {
  const up = MUR + 3.2 * MARCHE + 0.9, r0 = 11.6, r1 = 14.7, n = 8, w = (a1 - a0) / n; for (const a of [a0 + 0.02, (a0 + a1) / 2, a1 - 0.02]) limb(c, [...at(a, r0 + 0.05, up), ...at(a, r0 + 0.05, up - 1.15)], 0.09, '#6d4a33');
  for (let i = 0; i < n; i++) { const a = a0 + i * w, m = a + w / 2, tint = i % 2 ? '#e8d7b0' : col, [mx, my] = at(m, r0 - 0.08, up - 0.32); c.beginPath(); c.moveTo(...at(a, r1, up)); c.lineTo(...at(a + w, r1, up)); c.lineTo(...at(a + w, r0, up)); c.quadraticCurveTo(mx, my, ...at(a, r0, up)); c.closePath(); c.fillStyle = tint; c.fill(); ink(c, 0.6); }
}

/** Colonnes et garde-corps, dans le repère de la carte. `y` sert au tri avec les personnages. */
type Piece = { x: number; y: number; k: 'colonne' | 'grille'; dx: number; dy: number; torch: boolean };
export const RING: Piece[] = (() => {
  const l: Piece[] = [], r = R + 0.1; for (let q = 0; q < 4; q++) for (const d of q % 2 ? [11, 32, 53, 74] : [16, 37, 58, 79]) { const [x, y] = at(rad(q * 90 + d), r); l.push({ x, y, k: 'colonne', dx: 0, dy: 0, torch: d === 11 || d === 79 || d === 16 || d === 74 }); }
  const step = rad(5.92); for (let q = 0; q < 4; q++) for (let i = 0; i < 12; i++) { const a = rad(q * 90 + 9.5) + i * step, [x, y] = at(a, r), [X, Y] = at(a + step, r); l.push({ x: (x + X) / 2, y: Math.max(y, Y), k: 'grille', dx: (X - x) / 2, dy: (Y - y) / 2, torch: false }); } return l;
})();
export function drawPiece(c: Ctx, p: Piece) {
  if (p.k === 'grille') { // pieux de fer reliés par deux lisses
    const n = 3, base = p.y - (p.y - Math.abs(p.dy)), y = (t: number) => t * p.dy - base; for (const h of [0.2, 0.52]) ln(c, [-p.dx, y(-1) - h, p.dx, y(1) - h], 0.085, INK); for (const h of [0.2, 0.52]) ln(c, [-p.dx, y(-1) - h, p.dx, y(1) - h], 0.045, '#767c83');
    for (let i = 0; i < n; i++) { const t = -1 + (2 * i + 1) / n, x = t * p.dx, b = y(t); limb(c, [x, b, x, b - 0.62], 0.045, '#5d6369', 0.7); poly(c, [x - 0.06, b - 0.62, x, b - 0.82, x + 0.06, b - 0.62], '#8b9198', 0.6); } return;
  }
  ell(c, 0.05, 0.03, 0.42, 0.14, 'rgba(32,20,30,.3)', 0); box(c, -0.33, -0.2, 0.66, 0.26, shade(GRES, -0.18), 1, 0.03); box(c, -0.23, -1.72, 0.46, 1.54, GRES, 1, 0.02); c.fillStyle = 'rgba(255,226,180,.22)'; c.fillRect(-0.2, -1.7, 0.1, 1.5); c.fillStyle = 'rgba(43,20,30,.28)'; c.fillRect(0.06, -1.71, 0.15, 1.52);
  for (const y of [-0.56, -0.95, -1.34]) ln(c, [-0.22, y, 0.22, y], 0.025, shade(GRES, -0.4)); box(c, -0.33, -1.94, 0.66, 0.24, shade(GRES, 0.16), 1, 0.03); if (p.torch) poly(c, [-0.17, -2.06, 0.17, -2.06, 0.1, -1.93, -0.1, -1.93], DYE.charbon, 0.8);
}
/** Ce qui bouge : flammes des portes et bannières au vent. */
export const drawFire = (c: Ctx, t: number) => flame(c, 0, -2.03, 0.46, t);
const swords = (c: Ctx, k: number) => { for (const s of [-1, 1]) { limb(c, [s * -0.15 * k, 0.17 * k, s * 0.16 * k, -0.19 * k], 0.05 * k, '#e9e2cf', 0.5); ln(c, [s * -0.17 * k, 0.07 * k, s * -0.05 * k, 0.17 * k], 0.05 * k, DYE.laiton); } };
export function drawBanners(c: Ctx, t: number, line: number) {
  setLine(line); for (const [d, col] of BANNIERES) { const [x, y0] = at(rad(d), R + 0.4, MUR), y = y0 - 1.15, s = (k: number) => Math.sin(t * 1.9 + d - k * 2.2) * 0.05 * k; limb(c, [x, y0 + 0.05, x, y - 0.12], 0.07, '#6d4a33'); limb(c, [x - 0.34, y, x + 0.34, y], 0.055, '#6d4a33');
    c.beginPath(); c.moveTo(x - 0.3, y); c.lineTo(x + 0.3, y); c.quadraticCurveTo(x + 0.3 + s(1), y + 0.5, x + 0.29 + s(2), y + 1.12); c.lineTo(x + s(1.8), y + 0.93); c.lineTo(x - 0.29 + s(2), y + 1.12); c.quadraticCurveTo(x - 0.3 + s(1), y + 0.5, x - 0.3, y); c.closePath(); c.fillStyle = col; c.fill(); ink(c); c.save(); c.translate(x + s(0.8), y + 0.42); swords(c, 1); c.restore(); }
}
let cv: HTMLCanvasElement | null = null, cvPx = 0;
/** Fond peint une seule fois par finesse d'écran, borné pour rester léger. */
export function areneGround(px: number): HTMLCanvasElement { const q = Math.min(72, px); if (!cv || cvPx !== q) { cv = mkCanvas(ARENE_W * q, ARENE_H * q); cvPx = q; const c = cv.getContext('2d')!; c.setTransform(q, 0, 0, q, 0, 0); setLine(0.045); ground(c); } return cv; }

/** Le bâtiment, 3 sur 3 : une enceinte ronde dont on devine le sable et les gradins. */
export function drawArenaStruct(c: Ctx, w: number, h: number, snow: boolean) {
  const x = w / 2, { rx, ry, H, top } = coque(w, h), neige = '#e2e8ea'; c.fillStyle = 'rgba(32,20,30,.28)'; c.beginPath(); c.ellipse(x + 0.12, top + H + 0.06, rx + 0.1, ry + 0.03, 0, 0, TAU); c.fill();
  const wall = () => { c.moveTo(x - rx, top); c.lineTo(x - rx, top + H); c.ellipse(x, top + H, rx, ry, 0, Math.PI, 0, true); c.lineTo(x + rx, top); c.ellipse(x, top, rx, ry, 0, 0, Math.PI); c.closePath(); }, P = (d: number, k = 1): [number, number] => [x + Math.cos(rad(d)) * rx * k, top + Math.sin(rad(d)) * ry * k];
  clipped(c, wall, () => { c.fillStyle = shade(PIERRE, -0.35); c.fillRect(0, top - 1, w, H + ry + 1); for (let r = 0; r < 9; r++) for (let i = -1; i < 40; i++) { const a = Math.PI - ((i + (r % 2) / 2) / 39) * Math.PI, b = a - Math.PI / 39, u = r * 0.2, X = (q: number) => x + Math.cos(q) * rx, Y = (q: number) => top + Math.sin(q) * ry + u; poly(c, [X(a) + 0.01, Y(a) + 0.01, X(b) - 0.01, Y(b) + 0.01, X(b) - 0.01, Y(b) + 0.185, X(a) + 0.01, Y(a) + 0.185], shade(PIERRE, (hash(i, r, 5) - 0.55) * 0.34), 0); } c.fillStyle = 'rgba(43,27,46,.2)'; c.fillRect(x + rx * 0.5, top - 1, rx, H + ry + 1); });
  c.beginPath(); wall(); ink(c, 1.3);
  // arcades aveugles : deux rangées de baies sombres dans le mur
  for (const d of [24, 40, 140, 156]) { const [ax, ay] = P(d), n = Math.sin(rad(d)) * 0.17 + 0.1, y = ay + 1.42, baie = () => { c.moveTo(ax - n, y); c.lineTo(ax - n, y - 0.5); c.quadraticCurveTo(ax - n, y - 0.86, ax, y - 0.86); c.quadraticCurveTo(ax + n, y - 0.86, ax + n, y - 0.5); c.lineTo(ax + n, y); c.closePath(); }; c.beginPath(); baie(); c.fillStyle = '#2f2430'; c.fill(); ink(c, 0.9); ln(c, [ax, y - 0.82, ax, y], 0.03, '#5d6369'); ln(c, [ax - n, y - 0.36, ax + n, y - 0.36], 0.03, '#5d6369'); }
  // gradins en cercles, public, piste
  ell(c, x, top, rx, ry, snow ? neige : '#8d6a4b', 1.2); const rang = ['#a37c58', '#8d6a4b', '#a37c58', '#7a573f']; rang.forEach((q, i) => ell(c, x, top + 0.04 + i * 0.045, rx * (0.91 - i * 0.075), ry * (0.89 - i * 0.085), q, 0.6)); ell(c, x, top + 0.24, rx * 0.6, ry * 0.53, '#6b4a36', 0.7); ell(c, x, top + 0.31, rx * 0.56, ry * 0.48, '#d8b27a', 0.8); ell(c, x - 0.2, top + 0.24, rx * 0.32, ry * 0.23, 'rgba(255,236,190,.35)', 0);
  for (let r = 0; r < 3; r++) for (let i = 0; i < 26; i++) { if (hash(i, r, 9) < 0.35) continue; const [ax, ay] = P(186 + i * 6.7 + hash(i, r, 3) * 3, 0.87 - r * 0.085), y = ay + 0.05 + r * 0.04; ell(c, ax, y, 0.055, 0.07, [DYE.garance, DYE.guede, '#5d7a45', '#c98f3a', '#8a6b8f'][Math.floor(hash(i, r, 7) * 5)], 0.35); ell(c, ax, y - 0.09, 0.042, 0.042, '#e0b48c', 0.3); }
  const post = (d: number, k = 1) => { const [px, py] = P(d, 0.97); box(c, px - 0.13 * k, py - 0.72 * k, 0.26 * k, 0.8 * k, GRES, 1, 0.02); box(c, px - 0.18 * k, py - 0.86 * k, 0.36 * k, 0.17 * k, snow ? neige : shade(GRES, 0.18), 0.9, 0.02); };
  for (const d of [192, 214, 326, 348]) post(d);
  // trois auvents rayés au-dessus des gradins du fond
  for (const [d0, n, col] of [[222, 4, DYE.guede], [250, 5, DYE.garance], [290, 4, DYE.guede]] as const) { for (const d of [d0 + 1, d0 + n * 8 - 1]) { const [px, py] = P(d, 0.74); limb(c, [px, py + 0.06, px, py - 0.42], 0.055, '#6d4a33', 0.6); } for (let i = 0; i < n; i++) { const [a, b, e, f] = [P(d0 + i * 8), P(d0 + i * 8 + 8), P(d0 + i * 8 + 8, 0.7), P(d0 + i * 8, 0.7)]; poly(c, [a[0], a[1] - 0.66, b[0], b[1] - 0.66, e[0], e[1] - 0.4, f[0], f[1] - 0.4], snow ? (i % 2 ? '#f1f4f5' : neige) : i % 2 ? '#e8d7b0' : col, 0.7); } }
  for (const d of [218, 247, 293, 322]) post(d, 0.9);
  // grilles à pointes sur le rebord, puis les colonnes de façade
  for (let i = 0; i <= 30; i++) { const d = 6 + i * 5.6; if (Math.abs(d - 90) < 23) continue; const [px, py] = P(d, 0.97); limb(c, [px, py, px, py - 0.3], 0.04, '#5d6369', 0.6); } for (const [a, b] of [[6, 66], [114, 174]]) { const l: number[] = []; for (let d = a; d <= b; d += 6) { const [px, py] = P(d, 0.97); l.push(px, py - 0.16); } ln(c, l, 0.04, '#5d6369'); }
  for (const d of [4, 32, 148, 176]) post(d); for (const d of [57, 123]) { const [px, py] = P(d, 0.98); box(c, px - 0.17, py - 0.5, 0.34, H + 0.5, GRES, 1, 0.02); box(c, px - 0.23, py - 0.66, 0.46, 0.2, snow ? neige : shade(GRES, 0.18), 0.9, 0.02); box(c, px - 0.23, py + H - 0.16, 0.46, 0.18, shade(GRES, -0.12), 0.9, 0.02); }
  // porche : deux piliers, un fronton, des vantaux ferrés
  const y = h - 0.03; for (const s of [-1, 1]) { box(c, x + s * 0.8 - 0.2, y - 2.05, 0.4, 2.05, GRES, 1.1, 0.02); box(c, x + s * 0.8 - 0.27, y - 2.26, 0.54, 0.25, snow ? neige : shade(GRES, 0.18), 1, 0.02); box(c, x + s * 0.8 - 0.26, y - 0.2, 0.52, 0.2, shade(GRES, -0.12), 0.9, 0.02); } box(c, x - 0.86, y - 2.12, 1.72, 0.46, shade(PIERRE, 0.1), 1.1, 0.02); poly(c, [x - 0.98, y - 2.12, x, y - 2.72, x + 0.98, y - 2.12], snow ? neige : shade(PIERRE, 0.18), 1.1); c.save(); c.translate(x, y - 2.02); swords(c, 1.5); c.restore();
  const p = () => { c.moveTo(x - 0.59, y); c.lineTo(x - 0.59, y - 1); c.quadraticCurveTo(x - 0.59, y - 1.62, x, y - 1.62); c.quadraticCurveTo(x + 0.59, y - 1.62, x + 0.59, y - 1); c.lineTo(x + 0.59, y); c.closePath(); }; clipped(c, p, () => { c.fillStyle = '#6d4530'; c.fillRect(x - 0.6, y - 1.62, 1.2, 1.62); for (let i = -3; i <= 3; i++) ln(c, [x + i * 0.17, y - 1.62, x + i * 0.17, y], 0.025, '#3f281c'); ln(c, [x, y - 1.62, x, y], 0.055, INK); for (const q of [0.3, 0.75, 1.2]) ln(c, [x - 0.6, y - q, x + 0.6, y - q], 0.07, DYE.charbon); for (const s of [-1, 1]) ell(c, x + s * 0.13, y - 0.62, 0.05, 0.06, DYE.laiton, 0.5); }); c.beginPath(); p(); ink(c, 1.2);
}
/** Mesures du mur : demi-axes de l'anneau, hauteur, centre du rebord. */
const coque = (w: number, h: number) => { const rx = w * 0.485, ry = 1.62, H = 1.62; return { rx, ry, H, top: h - 0.05 - H - ry }; };
/** Deux bannières de part et d'autre du porche. */
export function drawArenaAnim(c: Ctx, w: number, h: number, t: number) {
  const { rx, ry, top } = coque(w, h); for (const [d, col] of [[48, DYE.guede], [132, DYE.garance]] as const) { const x = w / 2 + Math.cos(rad(d)) * rx, y = top + Math.sin(rad(d)) * ry + 0.2, q = Math.sin(t * 2 + d) * 0.04; limb(c, [x - 0.24, y, x + 0.24, y], 0.05, '#6d4a33', 0.8); poly(c, [x - 0.2, y, x + 0.2, y, x + 0.2 + q, y + 1.05, x + q, y + 0.88, x - 0.2 + q, y + 1.05], col, 0.9); c.save(); c.translate(x + q * 0.4, y + 0.42); swords(c, 0.6); c.restore(); }
}
