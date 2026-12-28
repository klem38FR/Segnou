/** Indices de quête des donjons : un objet par lieu, avant et après examen. Pied en (0,0), 1 unité = 1 tuile. */
import { Ctx, DYE, INK, TAU, blob, box, clipped, ell, flame, hash, ink, limb, ln, poly, rgba, shade } from './util';

const BOIS = DYE.chene, SOMBRE = DYE.cheneSombre, FARINE = '#efe8d6', TOILE = '#cdb98f', FIL = '#2f2a36', PIERRE = '#8f8996';
/** Hauteur de chaque objet, en tuiles : place l'étoile et l'étiquette. */
const HAUT: Record<string, number> = { ordre_garde: 0.86, bobine_noire: 0.86, sac_farine: 0.88, banniere_passee: 1.5, veilleuse: 1.22, portrait: 1.2, instrument: 1.12, plaque_noms: 1.16 };
export const clueTop = (id: string) => HAUT[id] ?? 0.9;
/** Emprise du sprite, commune à tous les indices. */
export const CLUE_BOX: [number, number] = [1.7, 1.7];

const ombre = (c: Ctx, r: number, x = 0) => { c.fillStyle = 'rgba(32,20,30,.27)'; c.beginPath(); c.ellipse(x, 0, r, r * 0.32, 0, 0, TAU); c.fill(); };
type Dessin = (c: Ctx, v: number, spent: boolean) => void;

/** Registre du guet ouvert sur un tonnelet, plume et cachet. Lu : refermé. */
const registre: Dessin = (c, _v, spent) => {
  ombre(c, 0.36); c.beginPath(); c.moveTo(-0.25, -0.46); c.quadraticCurveTo(-0.36, -0.22, -0.25, 0); c.quadraticCurveTo(0, 0.09, 0.25, 0); c.quadraticCurveTo(0.36, -0.22, 0.25, -0.46); c.closePath(); c.fillStyle = '#94693f'; c.fill(); ink(c);
  for (const x of [-0.12, 0.02, 0.15]) ln(c, [x, -0.4, x, 0], 0.02, SOMBRE); for (const y of [-0.34, -0.08]) ln(c, [-0.29, y, 0, y + 0.07, 0.29, y], 0.05, '#5a5f66'); ell(c, 0, -0.47, 0.27, 0.1, '#b58653');
  if (spent) { poly(c, [-0.24, -0.5, 0.16, -0.46, 0.26, -0.62, -0.13, -0.67], FARINE, 0.8); poly(c, [-0.24, -0.57, 0.16, -0.53, 0.26, -0.69, -0.13, -0.74], '#6e3a2c', 0.9); ell(c, 0.02, -0.635, 0.05, 0.03, DYE.laiton, 0.6); return; }
  poly(c, [-0.43, -0.53, 0, -0.45, 0.43, -0.53, 0.35, -0.79, 0, -0.71, -0.35, -0.79], '#6e3a2c');
  for (const s of [-1, 1]) { blob(c, [0, -0.48, s * 0.2, -0.54, s * 0.39, -0.55, s * 0.32, -0.8, s * 0.15, -0.8, 0, -0.73], s < 0 ? '#f4e9cc' : '#e6d5a8', 0.7); for (let i = 0; i < 4; i++) ln(c, [s * 0.06, -0.55 - i * 0.045, s * (i === 3 ? 0.2 : 0.28), -0.59 - i * 0.045], 0.018, '#5d463a'); }
  ell(c, 0.27, -0.58, 0.05, 0.04, DYE.garance, 0.6); limb(c, [0.24, -0.66, 0.36, -0.78, 0.4, -0.93], 0.045, '#e9ecec', 0.7);
};
/** Grosse bobine de fil noir et sa petite soeur, un brin déroulé au sol. Prise : l'âme de bois nue. */
const bobine: Dessin = (c, v, spent) => {
  ombre(c, 0.38); c.save(); if (v % 2) c.scale(-1, 1);
  if (!spent) ln(c, [0.1, -0.06, 0.55, 0.12, 0.36, -0.03], 0.03, FIL);
  ell(c, -0.06, -0.06, 0.3, 0.12, SOMBRE); ell(c, -0.06, -0.1, 0.3, 0.12, '#a87a4a');
  if (spent) { box(c, -0.13, -0.62, 0.14, 0.52, '#c69a62', 0.9); ln(c, [-0.11, -0.3, 0.0, -0.27], 0.025, FIL); ln(c, [-0.11, -0.36, 0.0, -0.33], 0.025, FIL); }
  else {
    const corps = () => { c.moveTo(-0.28, -0.15); c.quadraticCurveTo(-0.33, -0.38, -0.26, -0.62); c.lineTo(0.14, -0.62); c.quadraticCurveTo(0.21, -0.38, 0.16, -0.15); c.quadraticCurveTo(-0.06, -0.04, -0.28, -0.15); c.closePath(); };
    clipped(c, corps, () => { c.fillStyle = FIL; c.fillRect(-0.4, -0.7, 0.7, 0.7); for (let i = 0; i < 9; i++) ln(c, [-0.32, -0.62 + i * 0.065, -0.06, -0.55 + i * 0.065, 0.2, -0.62 + i * 0.065], 0.018, i % 2 ? '#574d63' : '#16121b'); ln(c, [-0.2, -0.56, -0.24, -0.38, -0.2, -0.17], 0.045, '#756a86'); }); c.beginPath(); corps(); ink(c);
  }
  ell(c, -0.06, -0.64, 0.27, 0.105, SOMBRE); ell(c, -0.06, -0.69, 0.27, 0.105, '#c69a62'); ell(c, -0.06, -0.69, 0.06, 0.028, INK, 0);
  if (!spent) { c.save(); c.translate(0.3, -0.12); c.rotate(-0.25); box(c, -0.11, -0.085, 0.22, 0.17, FIL, 0.8); for (const x of [-0.04, 0.03]) ln(c, [x, -0.07, x, 0.07], 0.018, '#6a5f7a'); for (const x of [-0.13, 0.13]) ell(c, x, 0, 0.035, 0.12, '#a87a4a', 0.8); c.restore(); }
  c.restore();
};
/** Sac de farine ventru, trempé par le bas, au col noué. Examiné : ouvert, vidé à moitié. */
const sac: Dessin = (c, v, spent) => {
  ombre(c, 0.42); blob(c, [-0.44, 0.02, -0.2, -0.07, 0.24, -0.06, 0.5, 0.03, 0.2, 0.12, -0.24, 0.11], FARINE, 0.5);
  if (spent) {
    blob(c, [-0.36, -0.02, -0.4, -0.24, -0.26, -0.44, 0.22, -0.46, 0.38, -0.24, 0.34, 0, 0, 0.07], TOILE); ell(c, -0.02, -0.42, 0.24, 0.1, shade(TOILE, -0.35)); ell(c, -0.02, -0.4, 0.18, 0.06, FARINE, 0);
    blob(c, [0.12, -0.42, 0.28, -0.4, 0.36, -0.14, 0.5, 0.04, 0.24, 0.07, 0.2, -0.16], FARINE, 0.6); return;
  }
  const corps = () => { c.moveTo(-0.09, -0.66); c.bezierCurveTo(-0.34, -0.6, -0.46, -0.24, -0.36, -0.01); c.quadraticCurveTo(0, 0.1, 0.36, -0.01); c.bezierCurveTo(0.46, -0.24, 0.34, -0.6, 0.09, -0.66); c.closePath(); };
  clipped(c, corps, () => { c.fillStyle = TOILE; c.fillRect(-0.5, -0.8, 1, 1); blob(c, [-0.5, 0.1, -0.5, -0.15, -0.25, -0.1, 0, -0.18, 0.24, -0.1, 0.5, -0.17, 0.5, 0.1], '#7f8c84', 0); blob(c, [0.16, -0.62, 0.5, -0.4, 0.45, 0.05, 0.2, 0.02, 0.27, -0.3], 'rgba(43,27,46,.22)', 0); ln(c, [-0.17, -0.55, -0.3, -0.38, -0.31, -0.2], 0.04, shade(TOILE, 0.5)); });
  c.beginPath(); corps(); ink(c); for (const x of [-0.05, 0.05]) ln(c, [x, -0.62, x * 2.4, -0.48], 0.022, shade(TOILE, -0.45));
  blob(c, [-0.07, -0.66, -0.17, -0.84, -0.05, -0.8, 0.02, -0.88, 0.08, -0.8, 0.18, -0.82, 0.07, -0.66], shade(TOILE, 0.15), 0.9); limb(c, [-0.1, -0.67, 0.1, -0.67], 0.05, '#8a5a34', 0.7);
  // marque du moulin : une roue
  c.strokeStyle = '#6d4a33'; c.lineWidth = 0.03; c.beginPath(); c.arc(0, -0.31, 0.11, 0, TAU); c.stroke(); for (let i = 0; i < 4; i++) { const a = i * Math.PI / 4 + v * 0.2; ln(c, [Math.cos(a) * 0.15, -0.31 + Math.sin(a) * 0.15, -Math.cos(a) * 0.15, -0.31 - Math.sin(a) * 0.15], 0.024, '#6d4a33'); }
};
/** Potence de la bannière ; l'étoffe est animée, voir drawClueLive. Décrochée : la potence seule et un lambeau. */
const banniere: Dessin = (c, _v, spent) => {
  ombre(c, 0.32); for (const s of [-1, 1]) limb(c, [0, -0.14, s * 0.24, 0.01], 0.07, SOMBRE); limb(c, [0, 0, 0, -1.42], 0.07, BOIS); limb(c, [-0.38, -1.3, 0.38, -1.3], 0.055, BOIS); for (const x of [-0.4, 0.4]) ell(c, x, -1.3, 0.045, 0.045, DYE.laiton, 0.7); poly(c, [0, -1.6, 0.07, -1.45, 0, -1.38, -0.07, -1.45], DYE.fer, 0.8);
  if (spent) poly(c, [0.16, -1.28, 0.33, -1.28, 0.31, -1.1, 0.25, -1.17, 0.2, -1.04], '#96605a', 0.7);
};
function etoffe(c: Ctx, v: number, t: number) {
  const o = (y: number, k = 0) => Math.sin(t * 1.5 + v + y * 3 + k) * 0.035 * y, L = -0.33, R = 0.33, y0 = -1.28, pts: number[] = [L, y0, R, y0];
  for (let i = 1; i <= 4; i++) pts.push(R + o(i / 4), y0 + i * 0.2); pts.push(0.2 + o(1), y0 + 0.94, 0.1 + o(1), y0 + 0.78, -0.02 + o(1), y0 + 1.0, -0.13 + o(1), y0 + 0.8, -0.24 + o(1), y0 + 0.9); for (let i = 4; i >= 1; i--) pts.push(L + o(i / 4), y0 + i * 0.2);
  poly(c, pts, '#9a5a54'); poly(c, [L + 0.02, y0 + 0.02, L + 0.1, y0 + 0.02, L + 0.1 + o(1), y0 + 0.76, L + 0.03 + o(1), y0 + 0.78], '#b87f74', 0); for (const k of [0.12, 0.7]) ln(c, [L + 0.03 + o(k), y0 + k, o(k), y0 + k + 0.02, R - 0.03 + o(k), y0 + k], 0.03, '#c9a873');
  const m = o(0.5); poly(c, [m - 0.15, y0 + 0.52, m - 0.17, y0 + 0.28, m - 0.07, y0 + 0.39, m, y0 + 0.24, m + 0.07, y0 + 0.39, m + 0.17, y0 + 0.28, m + 0.15, y0 + 0.52], '#cfae7a', 0.6); // couronne passée
  ell(c, 0.2 + o(0.75), y0 + 0.62, 0.035, 0.05, '#4a2a2c', 0); for (const x of [-0.25, 0, 0.25]) limb(c, [x, -1.33, x, -1.26], 0.04, '#c9a873', 0.6);
}
/** Lampe à huile de verre ambré sur un trépied de fer. Éteinte : verre gris, plus de flamme. */
const VERRE = -0.83;
const lampe: Dessin = (c, _v, spent) => {
  ombre(c, 0.3); const fer = '#4a4d54'; for (const s of [-1, 1]) limb(c, [0, -0.5, s * 0.06, -0.2, s * 0.25, 0], 0.05, fer); limb(c, [0, -0.5, 0, 0.05], 0.05, fer); ell(c, 0, -0.24, 0.1, 0.035, null, 0.8); limb(c, [0, -0.38, 0, -0.62], 0.07, fer); ell(c, 0, -0.62, 0.2, 0.07, DYE.laiton);
  blob(c, [-0.13, -0.63, -0.24, -0.82, -0.15, -1.02, 0.15, -1.02, 0.24, -0.82, 0.13, -0.63], spent ? '#77777c' : '#d99a3c'); if (!spent) blob(c, [-0.1, -0.68, -0.16, -0.82, -0.09, -0.96, 0.09, -0.96, 0.16, -0.82, 0.1, -0.68], '#f6d27a', 0);
  ln(c, [-0.15, -0.75, -0.17, -0.86, -0.12, -0.96], 0.025, spent ? '#b8b8ba' : '#fff3c4'); if (spent) ln(c, [0, -0.7, 0.02, -0.79], 0.03, INK);
  poly(c, [-0.17, -1.0, -0.08, -1.12, 0.08, -1.12, 0.17, -1.0], DYE.laiton, 0.9); c.beginPath(); c.arc(0, -1.16, 0.06, 0, TAU); ink(c, 0.9, fer);
};
/** Portrait attablé : un cadre doré assis sur une chaise, couvert mis. Retourné : le dos de la toile. Cinq convives. */
const portrait: Dessin = (c, v, spent) => {
  ombre(c, 0.38); for (const x of [-0.3, 0.3]) limb(c, [x, 0, x, -1.0], 0.07, SOMBRE); limb(c, [-0.3, -0.95, 0.3, -0.95], 0.06, SOMBRE);
  poly(c, [-0.36, -0.22, -0.28, -0.38, 0.28, -0.38, 0.36, -0.22], '#7a2f3c'); box(c, -0.36, -0.23, 0.72, 0.08, BOIS, 0.8); for (const x of [-0.33, 0.27]) box(c, x, -0.16, 0.07, 0.2, BOIS, 0.8);
  c.save(); c.translate(0, -0.3); c.rotate(((v % 3) - 1) * 0.045);
  if (spent) { box(c, -0.27, -0.84, 0.54, 0.84, '#8a6a48', 1, 0.02); box(c, -0.2, -0.77, 0.4, 0.7, '#cbbb98', 0.7); ln(c, [-0.19, -0.42, 0.19, -0.42], 0.05, '#8a6a48'); ln(c, [-0.2, -0.62, 0, -0.55, 0.2, -0.62], 0.018, INK); c.restore(); return; }
  box(c, -0.29, -0.86, 0.58, 0.86, '#c99a45', 1, 0.03); box(c, -0.21, -0.78, 0.42, 0.7, '#4a3040', 0.7);
  const [habit, poil, coiffe] = [['#5a2f4a', '#d8d2c4', 0], ['#2f4a5a', '#3a2a24', 1], ['#6a5a2f', '#8a4a2a', 2], ['#3a4a34', '#b8b0a4', 1], ['#6a2a2c', '#2a2024', 2]][v % 5] as [string, string, number];
  clipped(c, () => c.rect(-0.2, -0.77, 0.4, 0.68), () => {
    if (coiffe === 2) ell(c, 0, -0.5, 0.15, 0.2, poil, 0.7); blob(c, [-0.24, 0, -0.2, -0.24, -0.06, -0.33, 0.06, -0.33, 0.2, -0.24, 0.24, 0], habit, 0.7); poly(c, [-0.07, -0.32, 0, -0.22, 0.07, -0.32], '#e6d8b8', 0.5);
    ell(c, 0, -0.47, 0.095, 0.125, '#dcb795', 0.7); if (coiffe === 1) { box(c, -0.09, -0.75, 0.18, 0.16, poil, 0.7); box(c, -0.15, -0.61, 0.3, 0.045, poil, 0.6); } else blob(c, [-0.12, -0.47, -0.11, -0.63, 0, -0.67, 0.11, -0.63, 0.12, -0.47, 0.04, -0.56, -0.04, -0.56], poil, 0.6);
    for (const x of [-0.035, 0.035]) ell(c, x, -0.48, 0.013, 0.02, INK, 0); ln(c, [-0.03, -0.41, 0.03, -0.41], 0.014, '#7a3a34');
  });
  for (const [x, y] of [[-0.25, -0.82], [0.25, -0.82], [-0.25, -0.04], [0.25, -0.04]]) ell(c, x, y, 0.045, 0.045, '#efc766', 0.6); ln(c, [-0.25, -0.73, -0.25, -0.13], 0.02, '#efc766'); c.restore();
  ell(c, -0.02, -0.17, 0.17, 0.055, '#e9e2d0', 0.7); ell(c, -0.02, -0.175, 0.1, 0.028, '#cfc6b2', 0); limb(c, [0.22, -0.13, 0.22, -0.24], 0.025, DYE.laiton, 0.6); ell(c, 0.22, -0.27, 0.045, 0.05, DYE.laiton, 0.6);
};
/** Instruments du Cartographe : sphère armillaire, lunette ou astrolabe. Brisé : pieds tordus et éclats de laiton. */
const instrument: Dessin = (c, v, spent) => {
  const L = DYE.laiton, cercle = (x: number, y: number, rx: number, ry: number, rot = 0, w = 0.045) => { c.beginPath(); c.ellipse(x, y, rx, ry, rot, 0, TAU); c.strokeStyle = INK; c.lineWidth = w + 0.06; c.stroke(); c.strokeStyle = L; c.lineWidth = w; c.stroke(); };
  ombre(c, 0.36); if (spent) {
    limb(c, [-0.28, 0.02, -0.1, -0.2], 0.06, BOIS); limb(c, [0.26, 0.03, 0.02, -0.12], 0.06, BOIS); c.beginPath(); c.arc(0.08, -0.15, 0.2, Math.PI * 0.9, Math.PI * 1.75); c.strokeStyle = INK; c.lineWidth = 0.11; c.stroke(); c.strokeStyle = L; c.lineWidth = 0.05; c.stroke();
    for (const [x, y, a] of [[-0.36, -0.08, 0.5], [0.34, -0.12, 2], [-0.05, 0.05, 1.2], [0.18, 0.06, 3]]) poly(c, [x - 0.05, y, x + 0.05 * Math.cos(a), y - 0.07, x + 0.05, y + 0.02], a > 1.5 ? '#bcd8e0' : L, 0.6); return;
  }
  const k = v % 3;
  if (k === 1) { // lunette sur trépied
    for (const x of [-0.27, 0.05, 0.27]) limb(c, [0, -0.56, x, x === 0.05 ? 0.06 : 0], 0.055, BOIS); ell(c, 0, -0.58, 0.08, 0.06, L); c.save(); c.translate(0, -0.7); c.rotate(-0.42); box(c, -0.42, -0.07, 0.34, 0.14, '#3f5f82', 0.9); box(c, -0.12, -0.085, 0.34, 0.17, '#3f5f82', 0.9); box(c, 0.2, -0.11, 0.2, 0.22, L, 0.9); ell(c, 0.41, 0, 0.045, 0.11, '#bfe2ea', 0.8); for (const x of [-0.44, -0.13]) box(c, x, -0.095, 0.05, 0.19, L, 0.7); ln(c, [-0.36, -0.03, 0.14, -0.045], 0.025, '#8fb0cc'); c.restore(); return;
  }
  blob(c, [-0.24, 0.04, -0.2, -0.08, -0.05, -0.14, 0.05, -0.14, 0.2, -0.08, 0.24, 0.04], SOMBRE); limb(c, [0, -0.12, 0, -0.38], 0.08, L);
  if (k === 0) { cercle(0, -0.72, 0.33, 0.33); cercle(0, -0.72, 0.33, 0.11, -0.4); cercle(0, -0.72, 0.12, 0.33, 0.25, 0.035); ell(c, 0, -0.72, 0.1, 0.1, '#5a8ac0', 0.8); ell(c, -0.03, -0.75, 0.03, 0.03, '#cfe4f2', 0); limb(c, [-0.18, -1.04, 0.18, -0.4], 0.02, '#8a6a34', 0.5); }
  else { ell(c, 0, -0.7, 0.34, 0.34, L); ell(c, 0, -0.7, 0.25, 0.25, '#f0dca0', 0.7); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; ln(c, [Math.cos(a) * 0.27, -0.7 + Math.sin(a) * 0.27, Math.cos(a) * 0.32, -0.7 + Math.sin(a) * 0.32], 0.02, '#6d4a1e'); } ell(c, 0.05, -0.65, 0.14, 0.14, null, 0.5); limb(c, [-0.18, -0.86, 0.18, -0.54], 0.045, '#5a8ac0', 0.7); ell(c, 0, -0.7, 0.045, 0.045, L, 0.7); c.beginPath(); c.arc(0, -1.08, 0.05, 0, TAU); ink(c, 0.9, '#8a6a34'); }
};
/** Stèle portant une plaque d'airain gravée de noms, un cierge au pied. Lue : le cierge est éteint, la plaque ternie. */
const plaque: Dessin = (c, v, spent) => {
  ombre(c, 0.42); box(c, -0.4, -0.14, 0.8, 0.18, shade(PIERRE, -0.18), 1, 0.03); poly(c, [-0.32, -0.12, -0.32, -0.92, -0.2, -1.1, 0.2, -1.1, 0.32, -0.92, 0.32, -0.12], PIERRE); poly(c, [0.32, -0.12, 0.32, -0.92, 0.2, -1.1, 0.22, -0.9, 0.24, -0.12], shade(PIERRE, -0.28), 0); ln(c, [-0.28, -0.88, -0.18, -1.05, 0.1, -1.06], 0.03, shade(PIERRE, 0.4));
  const m = spent ? '#7d7358' : '#c39a4c'; box(c, -0.24, -0.88, 0.46, 0.68, m, 0.8, 0.02); for (const [x, y] of [[-0.2, -0.84], [0.18, -0.84], [-0.2, -0.24], [0.18, -0.24]]) ell(c, x, y, 0.02, 0.02, shade(m, 0.5), 0.3);
  for (let i = 0; i < 6; i++) { const y = -0.77 + i * 0.09, a = 0.1 + hash(v, i, 3) * 0.05; ln(c, [-0.16, y, -0.16 + a, y], 0.026, shade(m, -0.62)); ln(c, [-0.12 + a, y, 0.05 + hash(v, i, 4) * 0.1, y], 0.026, shade(m, -0.62)); }
  if (!spent) ln(c, [-0.21, -0.6, -0.21, -0.32], 0.02, '#f3d892'); box(c, 0.29, -0.2, 0.1, 0.18, '#e9dcb8', 0.7, 0.02); if (spent) ln(c, [0.34, -0.2, 0.35, -0.25], 0.02, INK);
};
const DESSINS: Record<string, Dessin> = { ordre_garde: registre, bobine_noire: bobine, sac_farine: sac, banniere_passee: banniere, veilleuse: lampe, portrait, instrument, plaque_noms: plaque };
export const CLUE_IDS = Object.keys(DESSINS);

/** Partie fixe, gardée en cache. */
export function drawClue(c: Ctx, id: string, v: number, spent: boolean) { (DESSINS[id] ?? registre)(c, v, spent); }
/** Partie animée : flammes et étoffe, tant que l'indice n'a pas été examiné. */
export function drawClueLive(c: Ctx, id: string, v: number, t: number) {
  if (id === 'banniere_passee') etoffe(c, v, t); else if (id === 'veilleuse') flame(c, 0, VERRE + 0.12, 0.24, t + v); else if (id === 'plaque_noms') flame(c, 0.34, -0.2, 0.15, t + v);
}
/** Ce qui désigne un indice : une étoile qui scintille et quelques poussières dorées qui montent. Sans mouvement si `t` est nul. */
export function drawClueSpark(c: Ctx, id: string, t: number, seed: number) {
  const h = clueTop(id);
  for (let i = 0; i < 5; i++) { const k = (t * 0.32 + i * 0.2 + seed) % 1, a = Math.sin(k * Math.PI), x = (hash(i, seed * 99, 5) - 0.5) * 0.8 + Math.sin(t * 1.4 + i * 2) * 0.05, y = -0.1 - k * h; c.fillStyle = rgba('#ffe7a0', a * 0.85); c.beginPath(); c.arc(x, y, 0.016 + 0.014 * a, 0, TAU); c.fill(); }
  const p = t ? 0.5 + 0.5 * Math.sin(t * 2.6 + seed * 6) : 0.8, r = 0.08 + 0.09 * p, x = 0.27, y = -h + 0.02, q = r * 0.2;
  c.fillStyle = rgba('#ffd76a', 0.16 + 0.16 * p); c.beginPath(); c.arc(x, y, r * 1.25, 0, TAU); c.fill();
  c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * TAU / 8 - Math.PI / 2, d = i % 2 ? q : r; c.lineTo(x + Math.cos(a) * d, y + Math.sin(a) * d); } c.closePath(); c.fillStyle = rgba('#fff6d8', 0.55 + 0.45 * p); c.fill();
}
