/** L'entrepôt : une longue halle au toit de tuiles, un quai, une lucarne de levage et sa poulie, des caisses, des sacs et des tonneaux devant. */
import { masonry, planks, roofRect } from './structs';
import { Ctx, DYE, INK, blob, box, clipped, ell, ink, limb, ln, poly, shade } from './util';

const BOIS = '#8a6040', SOMBRE = '#5f3f2a', PIERRE = '#a89d88', PLANCHE = '#b08a58', CORDE = '#d8c79c', TOILE = '#d3bd8e', NEIGE = '#eaeff0';
/** Repères en tuiles, pour une emprise de 5 sur 3. SOL : pied de la façade ; RIVE et FAITE : bas et haut du toit ; AXE : porte et lucarne. */
const SOL = 2.62, RIVE = 1.5, FAITE = -0.35, AXE = 2.5;

const caisse = (c: Ctx, x: number, y: number, l: number, h: number, col = '#c29a62') => {
  planks(c, x, y - h, l, h, col, false, x * 7 | 0, h / 3, 1); box(c, x, y - h - 0.09, l, 0.1, shade(col, 0.28), 0.8);
  for (const a of [x + 0.035, x + l - 0.035]) ln(c, [a, y - h, a, y], 0.055, shade(col, -0.3)); ln(c, [x + 0.06, y - 0.04, x + l - 0.06, y - h + 0.04], 0.05, shade(col, -0.22));
};
const sac = (c: Ctx, x: number, y: number, r: number, col = TOILE) => {
  blob(c, [x - r, y, x - r * 0.95, y - r * 0.9, x - r * 0.3, y - r * 1.5, x + r * 0.3, y - r * 1.5, x + r * 0.95, y - r * 0.9, x + r, y, x, y + r * 0.12], col);
  poly(c, [x - r * 0.3, y - r * 1.42, x - r * 0.42, y - r * 1.95, x + r * 0.42, y - r * 1.95, x + r * 0.3, y - r * 1.42], shade(col, 0.15), 0.8); ln(c, [x - r * 0.33, y - r * 1.45, x + r * 0.33, y - r * 1.45], 0.045, '#9a5b34'); ln(c, [x - r * 0.45, y - r * 0.3, x - r * 0.3, y - r * 0.95], 0.03, shade(col, -0.2));
};
const tonneau = (c: Ctx, x: number, y: number, r: number, h: number) => {
  const p = () => { c.moveTo(x - r * 0.82, y); c.quadraticCurveTo(x - r * 1.15, y - h / 2, x - r * 0.82, y - h); c.lineTo(x + r * 0.82, y - h); c.quadraticCurveTo(x + r * 1.15, y - h / 2, x + r * 0.82, y); c.closePath(); };
  clipped(c, p, () => { planks(c, x - r * 1.2, y - h, r * 2.4, h, '#96653f', true, 9, 0.1, 0); for (const k of [0.2, 0.8]) ln(c, [x - r * 1.2, y - h * k, x + r * 1.2, y - h * k], 0.055, DYE.charbon); }); c.beginPath(); p(); ink(c, 1); ell(c, x, y - h, r * 0.82, r * 0.28, '#c29a62', 0.9);
};

export function drawWarehouseStruct(c: Ctx, w: number, h: number, snow: boolean, seed: number) {
  c.save(); c.scale(w / 5, h / 3);
  c.fillStyle = 'rgba(32,20,30,.28)'; c.beginPath(); c.roundRect(0.05, SOL - 0.2, 5.1, 0.52, 0.18); c.fill();
  // quai de pierre et façade : soubassement, planches, poteaux
  masonry(c, 0.04, SOL - 0.02, 4.92, 0.2, shade(PIERRE, -0.08), seed + 2, 0.12);
  planks(c, 0.14, RIVE - 0.05, 4.72, SOL - RIVE + 0.05, PLANCHE, true, seed, 0.2); masonry(c, 0.14, SOL - 0.34, 4.72, 0.34, PIERRE, seed + 5, 0.17);
  for (const x of [0.2, 1.42, 3.58, 4.8]) limb(c, [x, RIVE, x, SOL - 0.02], 0.12, SOMBRE, 0.8);
  // soupiraux grillagés, puis le portail grand ouvert sur les piles
  for (const x of [0.8, 4.2]) { box(c, x - 0.27, 1.74, 0.54, 0.26, '#2c2226', 0.9); for (let i = -1; i < 2; i++) ln(c, [x + i * 0.14, 1.75, x + i * 0.14, 1.99], 0.035, DYE.fer); }
  box(c, AXE - 0.72, 1.62, 1.44, SOL - 1.62, '#2a1c1e'); clipped(c, () => c.rect(AXE - 0.7, 1.64, 1.4, SOL - 1.64), () => { caisse(c, AXE - 0.46, SOL - 0.06, 0.44, 0.36, '#7d6242'); caisse(c, AXE - 0.36, SOL - 0.5, 0.36, 0.28, '#6d553a'); sac(c, AXE + 0.26, SOL - 0.06, 0.23, '#8d7c5e'); });
  for (const s of [-1, 1]) { const x = s < 0 ? AXE - 1.04 : AXE + 0.64; planks(c, x, 1.64, 0.4, SOL - 1.62, '#7a4a2e', true, 3, 0.13); for (const y of [1.84, 2.36]) ln(c, [x + 0.04, y, x + 0.36, y], 0.055, DYE.charbon); }
  c.fillStyle = 'rgba(43,27,46,.3)'; c.fillRect(0.14, RIVE, 4.72, 0.13);
  roofRect(c, -0.12, 5.12, FAITE, RIVE + 0.06, 0.12, DYE.tuile, 'tuile', snow, seed);
  // lucarne de levage : volet, potence, poulie et ballot suspendu
  planks(c, AXE - 0.5, 0.18, 1, 1.02, PLANCHE, true, seed + 8, 0.17); box(c, AXE - 0.27, 0.42, 0.54, 0.74, '#2a1c1e', 0.9); for (const x of [AXE - 0.46, AXE + 0.46]) limb(c, [x, 0.2, x, 1.2], 0.09, SOMBRE, 0.7);
  poly(c, [AXE - 0.72, 0.3, AXE, -0.52, AXE + 0.72, 0.3, AXE + 0.56, 0.36, AXE, -0.24, AXE - 0.56, 0.36], snow ? NEIGE : shade(DYE.tuile, 0.1)); poly(c, [AXE - 0.52, 0.32, AXE, -0.22, AXE + 0.52, 0.32], shade(PLANCHE, -0.12), 0.8);
  limb(c, [AXE, 0.12, AXE, 0.36], 0.12, BOIS, 0.9); ell(c, AXE, 0.4, 0.1, 0.1, DYE.fer, 0.9); ell(c, AXE, 0.4, 0.03, 0.03, INK, 0); ln(c, [AXE + 0.02, 0.48, AXE + 0.02, 0.74], 0.035, CORDE); sac(c, AXE + 0.02, 1.08, 0.18);
  // devant : ce qui vient d'arriver
  caisse(c, 0.22, 2.94, 0.5, 0.4); caisse(c, 0.76, 2.96, 0.4, 0.32, '#b0834f'); caisse(c, 0.36, 2.44, 0.4, 0.3, '#d0aa70');
  tonneau(c, 3.86, 2.92, 0.2, 0.46); sac(c, 4.62, 2.88, 0.22, '#c7ae7c'); sac(c, 4.3, 2.94, 0.23);
  c.restore();
}
