/** Loge de chasse et hutte de pêcheur, pour une emprise de 3 sur 2. La loge : rondins, pignon aux grands bois de cerf, peau tendue, gibier pendu. La hutte : planches bleues, toit de roseau, barque, filet et poissons qui sèchent. */
import { doorAt, planks, roofRect, windowAt } from './structs';
import { Ctx, DYE, INK, blob, box, clipped, ell, hash, limb, ln, poly, shade } from './util';

const BOIS = '#8a6040', SOMBRE = '#5f3f2a', RONDIN = '#7f5a3c', MOUSSE = '#5f7044', PEAU = '#c08d5a', CORDE = '#d8c79c', NEIGE = '#eaeff0', BLEU = '#6f8b99', ROSEAU = '#a39f78', ECAILLE = '#a9bcc4';
const ombre = (c: Ctx, x: number, y: number, w: number, h: number) => { c.fillStyle = 'rgba(32,20,30,.28)'; c.beginPath(); c.roundRect(x, y, w, h, 0.18); c.fill(); };

// ---- loge de chasse. SOL : pied de la façade ; RIVE et FAITE : bas et haut du toit ; AXE : porte et pignon
const SOL = 1.86, RIVE = 1.02, FAITE = -0.28, AXE = 1.22, POINTE = -0.72;

function rondins(c: Ctx, x: number, y: number, w: number, h: number, seed: number, bouts = true) {
  const n = Math.round(h / 0.17), e = h / n;
  for (let i = 0; i < n; i++) { const a = y + i * e, col = shade(RONDIN, (hash(i, seed) - 0.5) * 0.22); box(c, x, a, w, e, col, 0.5); c.fillStyle = shade(col, 0.25); c.fillRect(x + 0.02, a + 0.03, w - 0.04, 0.03); }
  if (bouts) for (const b of [x + 0.02, x + w - 0.02]) for (let i = 0; i < n; i++) { ell(c, b, y + (i + 0.5) * e, 0.085, e / 2, '#dcb884', 0.7); ell(c, b, y + (i + 0.5) * e, 0.035, 0.032, null, 0.35); }
}
/** Massacre de cerf : crâne et deux perches à trois andouillers. */
function bois(c: Ctx, x: number, y: number, k: number) {
  for (const s of [-1, 1]) {
    const a = (p: number[]) => p.map((v, i) => i % 2 ? y + v * k : x + s * v * k), perche = a([0.06, -0.06, 0.52, -0.12, 0.5, -0.72]), pointes = [[0.3, -0.13, 0.27, -0.45], [0.44, -0.28, 0.72, -0.5], [0.49, -0.46, 0.3, -0.7]].map(a);
    limb(c, perche, 0.075, DYE.os, 0.9); for (const p of pointes) limb(c, p, 0.055, DYE.os, 0.9); ln(c, perche, 0.06, DYE.os); for (const p of pointes) ln(c, p, 0.045, DYE.os);
  }
  blob(c, [x - 0.12, y - 0.1, x + 0.12, y - 0.1, x + 0.11, y + 0.08, x + 0.05, y + 0.27, x - 0.05, y + 0.27, x - 0.11, y + 0.08], DYE.os, 0.9); for (const s of [-1, 1]) ell(c, x + s * 0.05, y + 0.02, 0.026, 0.035, INK, 0);
}

export function drawHunterLodge(c: Ctx, w: number, h: number, snow: boolean, seed: number) {
  c.save(); c.scale(w / 3, h / 2); ombre(c, 0.05, SOL - 0.2, 3.1, 0.38);
  rondins(c, 0.14, RIVE - 0.06, 2.72, SOL - RIVE + 0.06, seed, false); c.fillStyle = 'rgba(43,27,46,.32)'; c.fillRect(0.14, RIVE, 2.72, 0.14); c.fillStyle = 'rgba(30,18,24,.5)'; c.fillRect(0.14, RIVE, 0.5, SOL - RIVE);
  roofRect(c, -0.12, 3.12, FAITE, RIVE + 0.06, 0.12, MOUSSE, 'planche', snow, seed);
  // pignon d'entrée : planches, rives croisées au faîte
  rondins(c, AXE - 0.6, 0.62, 1.2, SOL - 0.62, seed + 3); const pan = [AXE - 0.72, 0.66, AXE, POINTE + 0.14, AXE + 0.72, 0.66];
  clipped(c, () => { c.moveTo(pan[0], pan[1]); c.lineTo(pan[2], pan[3]); c.lineTo(pan[4], pan[5]); }, () => planks(c, AXE - 0.8, POINTE, 1.6, 1.4, SOMBRE, true, seed + 6, 0.18, 0)); poly(c, pan, null, 0.9);
  for (const s of [-1, 1]) { limb(c, [AXE + s * 0.88, 0.8, AXE - s * 0.12, POINTE - 0.1], 0.15, shade(MOUSSE, 0.12)); if (snow) ln(c, [AXE + s * 0.84, 0.7, AXE + s * 0.02, POINTE - 0.02], 0.1, NEIGE); }
  doorAt(c, AXE, SOL - 0.02, 0.5, 0.82, '#6d4128'); bois(c, AXE, 0.4, 1.12);
  // gibier pendu sous l'avant-toit : un lièvre, un faisan
  limb(c, [0.1, 1.06, 0.56, 1.06], 0.045, SOMBRE, 0.7);
  ln(c, [0.2, 1.06, 0.2, 1.18], 0.025, CORDE); blob(c, [0.17, 1.14, 0.23, 1.14, 0.29, 1.32, 0.27, 1.5, 0.2, 1.56, 0.13, 1.5, 0.11, 1.32], '#a98459', 0.8); ell(c, 0.2, 1.57, 0.07, 0.08, '#b8936a', 0.7); for (const s of [-1, 1]) ln(c, [0.2 + s * 0.035, 1.62, 0.2 + s * 0.06, 1.75], 0.045, '#8a6844');
  ln(c, [0.45, 1.06, 0.45, 1.16], 0.025, CORDE); poly(c, [0.42, 1.3, 0.37, 1.1, 0.45, 1.02, 0.52, 1.12, 0.49, 1.3], '#8a5a30', 0.7); ell(c, 0.45, 1.36, 0.09, 0.15, '#a4532f', 0.8); ell(c, 0.45, 1.53, 0.05, 0.065, '#2f6a55', 0.7); poly(c, [0.43, 1.58, 0.47, 1.58, 0.45, 1.65], DYE.laiton, 0.4);
  // peau tendue sur son cadre
  for (const x of [2.1, 2.84]) limb(c, [x, 1.96, x, 0.94], 0.075, BOIS, 0.9); for (const y of [1.02, 1.86]) limb(c, [2.04, y, 2.9, y], 0.065, BOIS, 0.9);
  const coins = [2.24, 1.13, 2.7, 1.13, 2.72, 1.76, 2.22, 1.76]; for (let i = 0; i < 8; i += 2) ln(c, [coins[i], coins[i + 1], coins[i] < 2.47 ? 2.12 : 2.82, coins[i + 1] < 1.4 ? 1.04 : 1.84], 0.025, CORDE);
  blob(c, [2.47, 1.06, 2.56, 1.18, 2.76, 1.08, 2.64, 1.32, 2.65, 1.54, 2.78, 1.8, 2.56, 1.7, 2.47, 1.84, 2.38, 1.7, 2.16, 1.8, 2.29, 1.54, 2.3, 1.32, 2.18, 1.08, 2.38, 1.18], PEAU, 0.9); blob(c, [2.47, 1.2, 2.56, 1.34, 2.55, 1.56, 2.47, 1.68, 2.39, 1.56, 2.38, 1.34], shade(PEAU, 0.25), 0);
  c.restore();
}

// ---- hutte de pêcheur. PIED : pied de la façade ; EGOUT : bas du toit ; perche du séchoir entre X0 et X1
const PIED = 1.66, EGOUT = 0.84, X0 = 2.02, X1 = 2.92, PERCHE = 0.02;

export function drawFisherHut(c: Ctx, w: number, h: number, snow: boolean, seed: number) {
  c.save(); c.scale(w / 3, h / 2); ombre(c, 0.05, PIED - 0.12, 1.95, 0.4); ombre(c, 1.36, 1.7, 1.68, 0.3);
  // ponton de planches et façade délavée
  planks(c, 0.02, PIED - 0.03, 1.8, 0.24, '#a08a6a', true, seed + 2, 0.2); for (const x of [0.12, 0.92, 1.72]) limb(c, [x, PIED + 0.16, x, PIED + 0.27], 0.09, SOMBRE, 0.7);
  planks(c, 0.14, EGOUT - 0.06, 1.62, PIED - EGOUT + 0.06, BLEU, false, seed, 0.15); for (const x of [0.17, 1.73]) limb(c, [x, EGOUT, x, PIED - 0.02], 0.09, '#d9d2bd', 0.7);
  doorAt(c, 0.6, PIED - 0.01, 0.44, 0.7, '#8a5a3a'); windowAt(c, 1.28, 1.22, 0.27); c.fillStyle = 'rgba(43,27,46,.3)'; c.fillRect(0.14, EGOUT, 1.62, 0.13);
  // toit de roseau à croupes, bottes débordantes, faîtage lié
  for (let i = 0; i < 17; i++) { const x = -0.08 + i * 0.128; ln(c, [x, EGOUT, x + (hash(i, seed, 2) - 0.5) * 0.06, EGOUT + 0.13 + hash(i, seed) * 0.08], 0.075, INK); ln(c, [x, EGOUT - 0.02, x + (hash(i, seed, 2) - 0.5) * 0.06, EGOUT + 0.12 + hash(i, seed) * 0.08], 0.045, shade(ROSEAU, -0.2)); }
  roofRect(c, -0.12, 2.02, -0.42, EGOUT + 0.05, 0.56, ROSEAU, 'chaume', snow, seed); for (let x = 0.52; x < 1.45; x += 0.2) ln(c, [x, -0.48, x + 0.1, -0.36], 0.035, SOMBRE);
  // enseigne : un poisson de bois
  poisson(c, 0.95, 0.42, 0.24, '#d9b36a', Math.PI);
  // séchoir : deux poteaux, une perche, un filet à flotteurs
  for (const x of [X0 + 0.04, X1 - 0.04]) limb(c, [x, 1.72, x, PERCHE - 0.14], 0.085, BOIS); limb(c, [X0 - 0.08, PERCHE, X1 + 0.06, PERCHE], 0.06, BOIS, 0.9); limb(c, [X0, 0.76, X1, 0.76], 0.05, SOMBRE, 0.8);
  const filet = () => { c.moveTo(X0 + 0.04, 0.76); c.lineTo(X1 - 0.04, 0.76); c.lineTo(X1 - 0.06, 1.42); c.quadraticCurveTo(2.72, 1.62, 2.48, 1.46); c.quadraticCurveTo(2.24, 1.62, X0 + 0.06, 1.4); c.closePath(); };
  clipped(c, filet, () => { c.fillStyle = 'rgba(70,62,52,.34)'; c.fillRect(X0, 0.7, 1, 1); for (let i = -8; i < 12; i++) { ln(c, [X0 + i * 0.115, 0.72, X0 + i * 0.115 + 0.9, 1.62], 0.02, CORDE); ln(c, [X0 + i * 0.115, 1.62, X0 + i * 0.115 + 0.9, 0.72], 0.02, CORDE); } });
  for (let i = 0; i < 5; i++) ell(c, X0 + 0.12 + i * 0.165, 0.79, 0.05, 0.045, i % 2 ? DYE.lin : DYE.garance, 0.7);
  // barque échouée devant, rame posée en travers
  const coque = [1.36, 1.46, 1.62, 1.6, 2.2, 1.65, 2.76, 1.6, 3.02, 1.4, 2.92, 1.74, 2.72, 1.95, 1.72, 1.95, 1.5, 1.76];
  blob(c, [1.4, 1.5, 1.8, 1.45, 2.3, 1.44, 2.76, 1.45, 2.98, 1.46, 2.7, 1.68, 2.2, 1.72, 1.7, 1.68], '#4a3226', 0.8); for (const x of [1.86, 2.44]) limb(c, [x, 1.5, x + 0.03, 1.68], 0.09, '#b98a55', 0.6);
  poly(c, coque, '#a4623c'); clipped(c, () => { c.moveTo(coque[0], coque[1]); for (let i = 2; i < coque.length; i += 2) c.lineTo(coque[i], coque[i + 1]); }, () => { c.fillStyle = shade('#a4623c', -0.28); c.fillRect(1.3, 1.83, 1.8, 0.2); });
  ln(c, [1.42, 1.51, 1.64, 1.63, 2.2, 1.68, 2.74, 1.63, 2.97, 1.46], 0.055, DYE.lin); ln(c, [1.56, 1.8, 2.86, 1.8], 0.024, shade('#a4623c', -0.45));
  limb(c, [1.6, 1.36, 2.62, 1.6], 0.05, '#d0aa70', 0.8); poly(c, [1.66, 1.32, 1.6, 1.42, 1.3, 1.36, 1.32, 1.25], '#d0aa70', 0.8); if (snow) ln(c, [1.9, 1.63, 2.6, 1.62], 0.07, NEIGE);
  c.restore();
}
/** Poisson, tête vers la droite avant rotation. */
function poisson(c: Ctx, x: number, y: number, l: number, col: string, rot: number) {
  c.save(); c.translate(x, y); c.rotate(rot); poly(c, [-l * 0.7, 0, -l * 1.15, -l * 0.42, -l * 1.02, 0, -l * 1.15, l * 0.42], shade(col, -0.18), 0.7); blob(c, [-l * 0.95, 0, -l * 0.2, -l * 0.52, l * 0.7, -l * 0.34, l * 1.1, 0, l * 0.7, l * 0.34, -l * 0.2, l * 0.52], col, 0.8); ln(c, [-l * 0.45, -l * 0.08, l * 0.35, -l * 0.1], 0.025, shade(col, 0.5)); ell(c, l * 0.62, -l * 0.06, 0.02, 0.02, INK, 0); c.restore();
}
/** Les poissons du séchoir se balancent au vent. */
export function drawFisherAnim(c: Ctx, w: number, h: number, t: number) {
  c.save(); c.scale(w / 3, h / 2);
  for (let i = 0; i < 4; i++) { c.save(); c.translate(X0 + 0.17 + i * 0.187, PERCHE + 0.02); c.rotate(Math.sin(t * 1.5 + i * 0.9) * 0.09); ln(c, [0, 0, 0, 0.13], 0.025, CORDE); poisson(c, 0, 0.33 + (i % 2) * 0.03, 0.17, i % 2 ? '#c98f6a' : ECAILLE, Math.PI / 2); c.restore(); }
  c.restore();
}
