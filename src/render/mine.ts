/** Le puits de mine : un chevalement de bois au-dessus d'un trou noir, un wagonnet de minerai, un tas de houille. La molette et le cuffat bougent. */
import { Ctx, DYE, INK, TAU, blob, box, clipped, ell, flame, hash, limb, ln, poly, shade } from './util';

const BOIS = '#8a6040', SOMBRE = '#5f3f2a', TERRE = '#7b6250', HOUILLE = '#3d3840', ROUILLE = '#a85f3c', CORDE = '#d8c79c', NEIGE = '#eaeff0';
/** Repères en tuiles : axe du câble, bords de la gueule du puits, hauteur de la molette. */
const AXE = 1.14, X0 = 0.66, X1 = 1.62, HAUT = 1.5, BAS = 2.12, MOLETTE = -0.52, RAYON = 0.36;
/** Lanterne accrochée au chevalement, en coordonnées locales. */
export const LANTERNE: [number, number] = [2.0, 0.86];

const tas = (c: Ctx, x: number, y: number, l: number, h: number, col: string, n: number, seed: number) => {
  blob(c, [x - l, y, x - l * 0.62, y - h * 0.62, x - l * 0.1, y - h * 1.12, x + l * 0.5, y - h * 0.74, x + l, y, x + l * 0.4, y + 0.1, x - l * 0.5, y + 0.1], shade(col, -0.22));
  for (let i = 0; i < n; i++) { const u = hash(i, seed) * 2 - 1, v = hash(i, seed + 1) * (1 - Math.abs(u)), a = x + u * l * 0.78, b = y - v * h * 0.86, r = 0.07 + hash(i, seed + 2) * 0.05; poly(c, [a - r, b, a - r * 0.4, b - r, a + r * 0.7, b - r * 0.8, a + r, b + r * 0.2, a, b + r * 0.6], shade(col, (hash(i, seed + 3) - 0.3) * 0.4), 0.6); ln(c, [a - r * 0.3, b - r * 0.6, a + r * 0.4, b - r * 0.5], 0.022, shade(col, 0.5)); }
};

export function drawMineStruct(c: Ctx, w: number, h: number, snow: boolean, seed: number) {
  c.save(); c.scale(w / 3, h / 3);
  // carreau de la mine : terre battue noircie
  blob(c, [0.02, 1.0, 0.3, 0.42, 1.5, 0.3, 2.7, 0.42, 2.99, 1.1, 2.98, 2.6, 2.6, 2.97, 1.4, 3.0, 0.3, 2.95, 0.02, 2.4], TERRE);
  for (let i = 0; i < 26; i++) ell(c, 0.3 + hash(i, seed, 3) * 2.4, 0.75 + hash(i, seed, 4) * 2, 0.05 + hash(i, seed, 5) * 0.06, 0.03, shade(i % 3 ? HOUILLE : TERRE, i % 3 ? 0.05 : 0.22), 0);
  tas(c, 2.3, 1.12, 0.58, 0.72, HOUILLE, 22, seed + 20); if (snow) blob(c, [1.98, 0.72, 2.22, 0.36, 2.5, 0.48, 2.68, 0.78, 2.45, 0.68, 2.25, 0.78], NEIGE, 0.7);
  // gueule du puits, cuvelée de madriers
  box(c, X0 - 0.17, HAUT - 0.15, X1 - X0 + 0.34, BAS - HAUT + 0.34, SOMBRE, 1, 0.03);
  for (const y of [HAUT - 0.08, BAS + 0.09]) limb(c, [X0 - 0.16, y, X1 + 0.16, y], 0.13, BOIS, 0.8); for (const x of [X0 - 0.08, X1 + 0.08]) limb(c, [x, HAUT - 0.06, x, BAS + 0.07], 0.12, shade(BOIS, -0.12), 0.8);
  box(c, X0, HAUT, X1 - X0, BAS - HAUT, '#130d12'); planksIn(c);
  for (const x of [X1 - 0.27, X1 - 0.08]) limb(c, [x, HAUT - 0.2, x, BAS - 0.1], 0.035, '#b98a55', 0.6); for (let y = HAUT - 0.08; y < BAS - 0.1; y += 0.14) ln(c, [X1 - 0.27, y, X1 - 0.08, y], 0.035, '#b98a55');
  // voie et wagonnet
  for (let i = 0; i < 6; i++) limb(c, [1.92 + i * 0.19, 2.86, 1.98 + i * 0.19, 2.56], 0.07, SOMBRE, 0.4); for (const y of [2.62, 2.8]) { ln(c, [1.84, y, 2.97, y], 0.06, INK); ln(c, [1.84, y - 0.012, 2.97, y - 0.012], 0.028, DYE.fer); }
  tas(c, 2.4, 2.14, 0.4, 0.3, ROUILLE, 13, seed + 40);
  poly(c, [1.94, 2.12, 2.86, 2.12, 2.76, 2.62, 2.04, 2.62], BOIS); for (const y of [2.29, 2.45]) ln(c, [1.99 + (y - 2.12) * 0.1, y, 2.81 - (y - 2.12) * 0.1, y], 0.024, shade(BOIS, -0.42));
  limb(c, [1.93, 2.13, 2.87, 2.13], 0.06, DYE.fer, 0.7); for (const x of [2.14, 2.66]) { ln(c, [x, 2.16, x, 2.6], 0.05, DYE.charbon); ell(c, x, 2.68, 0.13, 0.13, DYE.charbon); ell(c, x, 2.68, 0.045, 0.045, DYE.fer, 0.5); }
  // chevalement : jambes arrière, moises, jambes avant, plate-forme
  const pied = (x: number, y: number, k: number) => limb(c, [x, y, AXE + k, MOLETTE + 0.3], 0.12, k * k > 0.05 ? BOIS : shade(BOIS, -0.25));
  pied(0.62, 1.3, -0.2); pied(1.66, 1.3, 0.2);
  limb(c, [0.62, 0.78, 1.66, 0.78], 0.07, shade(BOIS, -0.2), 0.7);
  pied(0.24, 2.44, -0.34); pied(2.04, 2.44, 0.34); for (const x of [0.24, 2.04]) box(c, x - 0.13, 2.36, 0.26, 0.16, '#a89d88', 0.9, 0.03);
  limb(c, [0.42, 1.27, 1.86, 1.27], 0.09, BOIS, 0.8); limb(c, [0.56, 0.5, 1.72, 0.5], 0.09, BOIS, 0.8); for (const s of [-1, 1]) limb(c, [AXE + s * 0.68, 1.22, AXE + s * 0.16, 0.54], 0.055, shade(BOIS, 0.12), 0.7);
  box(c, AXE - 0.56, MOLETTE + 0.22, 1.12, 0.16, shade(BOIS, 0.1), 1, 0.03); for (const s of [-1, 1]) limb(c, [AXE + s * 0.46, MOLETTE + 0.24, AXE + s * 0.46, MOLETTE - 0.42], 0.09, BOIS, 0.8);
  // potence de la lanterne
  limb(c, [1.78, 0.62, LANTERNE[0] + 0.03, 0.62], 0.05, SOMBRE, 0.7); ln(c, [LANTERNE[0], 0.62, LANTERNE[0], 0.72], 0.025, INK); box(c, LANTERNE[0] - 0.09, 0.72, 0.18, 0.22, '#ffd98a', 0.8, 0.04); box(c, LANTERNE[0] - 0.11, 0.69, 0.22, 0.06, DYE.charbon, 0.6, 0.02);
  c.restore();
  function planksIn(c: Ctx) { clipped(c, () => c.rect(X0, HAUT, X1 - X0, BAS - HAUT), () => { for (let i = 0; i < 5; i++) { c.fillStyle = shade('#4a3226', -0.12 * i); c.fillRect(X0, HAUT + i * 0.055, X1 - X0, 0.045); } }); }
}

/** Molette, câble et cuffat : il descend vide, remonte plein, avec un arrêt au jour. Puis le toit, qui passe devant la molette. */
export function drawMineAnim(c: Ctx, w: number, h: number, t: number, snow: boolean) {
  c.save(); c.scale(w / 3, h / 3);
  const p = (t / 9) % 1, k = p < 0.4 ? p / 0.4 : p < 0.5 ? 1 : p < 0.9 ? 1 - (p - 0.5) / 0.4 : 0, q = k * k * (3 - 2 * k), y = 1.02 + q * 1.5, plein = p >= 0.5;
  ln(c, [AXE, MOLETTE, AXE, Math.min(y, BAS)], 0.055, INK); ln(c, [AXE, MOLETTE, AXE, Math.min(y, BAS)], 0.028, CORDE);
  clipped(c, () => c.rect(X0, -1, X1 - X0, BAS + 1), () => {
    ln(c, [AXE - 0.15, y + 0.22, AXE, y, AXE + 0.15, y + 0.22], 0.03, DYE.fer);
    if (plein) for (const d of [-0.09, 0.02, 0.11]) ell(c, AXE + d, y + 0.2, 0.075, 0.065, d > 0.1 ? ROUILLE : HOUILLE, 0.6);
    poly(c, [AXE - 0.19, y + 0.22, AXE + 0.19, y + 0.22, AXE + 0.14, y + 0.52, AXE - 0.14, y + 0.52], '#9a6d45'); for (const d of [0.29, 0.44]) ln(c, [AXE - 0.165, y + d, AXE + 0.165, y + d], 0.035, DYE.fer);
  });
  c.save(); c.translate(AXE, MOLETTE); c.rotate(q * 1.5 / RAYON); ell(c, 0, 0, RAYON, RAYON, null, 3.4); c.beginPath(); c.arc(0, 0, RAYON, 0, TAU); c.strokeStyle = DYE.fer; c.lineWidth = 0.075; c.stroke();
  for (let i = 0; i < 3; i++) { c.rotate(Math.PI / 3); limb(c, [-RAYON + 0.04, 0, RAYON - 0.04, 0], 0.045, '#b98a55', 0.6); } ell(c, 0, 0, 0.08, 0.08, DYE.laiton, 0.7); c.restore();
  poly(c, [AXE - 0.5, MOLETTE - 0.78, AXE + 0.5, MOLETTE - 0.78, AXE + 0.72, MOLETTE - 0.36, AXE - 0.72, MOLETTE - 0.36], snow ? NEIGE : '#7a5a3f'); if (!snow) for (let i = 1; i < 6; i++) ln(c, [AXE - 0.5 + i / 6, MOLETTE - 0.75, AXE - 0.72 + i * 0.24, MOLETTE - 0.39], 0.024, '#4a3226');
  flame(c, LANTERNE[0], 0.92, 0.15, t); c.restore();
}
