/** La carrière : un front de taille en gradins de gros blocs, une fosse sciée dans la roche, une grue à flèche qui range les blocs sur le tas. */
import { Ctx, DYE, INK, blob, box, clipped, ell, hash, limb, ln, poly, shade, smooth } from './util';

const PIERRE = '#cbbd9d', SOL = '#a99c80', BOIS = '#8a6040', SOMBRE = '#5f3f2a', CORDE = '#d8c79c', NEIGE = '#eaeff0';
/** Repères en tuiles : la fosse, le mât (pied et tête), la portée de la flèche, le haut du tas de blocs. */
const FX = 0.5, FY = 1.42, FW = 0.92, FH = 0.62, MX = 2.02, PIED = 1.82, TETE = -0.72, PORTEE = 1.06, TAS = 2.02;

/** Un bloc équarri vu de trois quarts haut : (x, y) = pied gauche de la face, `p` = profondeur du dessus. */
function bloc(c: Ctx, x: number, y: number, l: number, h: number, p: number, col: string, snow: boolean, seed: number, o = 1) {
  poly(c, [x, y - h, x + 0.05, y - h - p, x + l - 0.05, y - h - p, x + l, y - h], snow ? NEIGE : shade(col, 0.42), o);
  box(c, x, y - h, l, h, shade(col, -0.06), o); c.fillStyle = 'rgba(43,27,46,.16)'; c.fillRect(x + 0.03, y - h * 0.24, l - 0.06, h * 0.22);
  ln(c, [x + 0.05, y - h + 0.045, x + l - 0.05, y - h + 0.045], 0.03, shade(col, 0.55));
  for (let i = 0; i < 3; i++) { const a = x + l * (0.18 + 0.6 * hash(i, seed, 1)), b = y - h * (0.3 + 0.38 * hash(i, seed, 2)); ln(c, [a, b, a + 0.05, b + 0.06], 0.02, shade(col, -0.34)); }
}
/** Un gradin du front : une file de blocs de largeurs inégales. */
function gradin(c: Ctx, x0: number, x1: number, y: number, h: number, p: number, n: number, k: number, snow: boolean, seed: number) {
  const cuts = [x0]; for (let i = 1; i < n; i++) cuts.push(x0 + (x1 - x0) * (i + (hash(i, seed, 9) - 0.5) * 0.4) / n); cuts.push(x1);
  for (let i = 0; i < n; i++) bloc(c, cuts[i], y, cuts[i + 1] - cuts[i], h, p, shade(PIERRE, k + (hash(i, seed, 8) - 0.5) * 0.16), snow, seed + i * 7);
}

export function drawQuarryStruct(c: Ctx, w: number, h: number, snow: boolean, seed: number) {
  c.save(); c.scale(w / 3, h / 3);
  // carreau : roche mise à nu, éclats de taille
  blob(c, [0.02, 1.0, 0.3, 0.8, 1.5, 0.8, 2.7, 0.8, 2.99, 1.05, 2.98, 2.6, 2.6, 2.97, 1.4, 3.0, 0.3, 2.95, 0.02, 2.4], SOL);
  // front de taille, du fond vers l'avant
  gradin(c, 0.22, 1.5, -0.2, 0.5, 0.2, 2, -0.14, snow, seed + 1);
  gradin(c, 0.12, 2.26, 0.46, 0.46, 0.22, 4, -0.07, snow, seed + 2);
  gradin(c, 0.05, 2.95, 1.12, 0.46, 0.22, 5, 0, snow, seed + 3);
  c.fillStyle = 'rgba(43,27,46,.2)'; c.fillRect(0.08, 1.14, 2.84, 0.09);
  for (let i = 0; i < 30; i++) { const x = 0.25 + hash(i, seed, 3) * 2.5, y = 1.32 + hash(i, seed, 4) * 1.5, r = 0.025 + hash(i, seed, 5) * 0.035; poly(c, [x - r, y, x, y - r, x + r * 1.2, y - r * 0.2, x + r * 0.3, y + r * 0.6], shade(PIERRE, i % 3 ? 0.25 : -0.35), 0); }
  // fosse : trois assises sciées, puis l'ombre
  box(c, FX - 0.09, FY - 0.09, FW + 0.18, FH + 0.18, shade(PIERRE, 0.3), 1, 0.02); box(c, FX, FY, FW, FH, '#2b2226');
  clipped(c, () => c.rect(FX, FY, FW, FH), () => { for (let r = 0; r < 3; r++) for (let i = -1; i < 4; i++) { c.fillStyle = shade(PIERRE, -0.34 - r * 0.2); c.fillRect(FX + i * 0.31 + (r % 2) * 0.15 + 0.012, FY + r * 0.14, 0.286, 0.125); } });
  // grue : étais, mât, treuil
  for (const [x, y] of [[1.6, 1.36], [2.52, 1.36]]) limb(c, [x, y, MX, TETE + 0.75], 0.085, shade(BOIS, -0.22));
  box(c, MX - 0.24, PIED - 0.12, 0.48, 0.2, shade(PIERRE, -0.2), 1, 0.03); limb(c, [MX, PIED - 0.06, MX, TETE], 0.14, BOIS); ln(c, [MX - 0.03, PIED - 0.2, MX - 0.03, TETE + 0.1], 0.025, shade(BOIS, 0.3));
  for (const y of [TETE + 0.2, TETE + 0.75, PIED - 0.32]) ln(c, [MX - 0.075, y, MX + 0.075, y], 0.05, DYE.charbon);
  limb(c, [MX + 0.02, 1.38, MX + 0.44, 1.38], 0.17, SOMBRE); for (let i = 0; i < 4; i++) ln(c, [MX + 0.13 + i * 0.065, 1.31, MX + 0.13 + i * 0.065, 1.45], 0.04, CORDE);
  // tas de blocs taillés, prêt à partir
  bloc(c, 1.84, 2.9, 0.54, 0.36, 0.1, PIERRE, snow, seed + 31); bloc(c, 2.38, 2.9, 0.54, 0.36, 0.1, shade(PIERRE, -0.08), snow, seed + 32); bloc(c, 1.92, 2.54, 0.44, 0.34, 0.18, shade(PIERRE, 0.08), snow, seed + 33); bloc(c, 2.36, 2.54, 0.5, 0.34, 0.18, PIERRE, snow, seed + 34);
  // bloc à fendre : ligne de coins de fer, masse posée contre
  bloc(c, 0.24, 2.84, 0.86, 0.36, 0.26, shade(PIERRE, -0.05), snow, seed + 41); for (let i = 0; i < 4; i++) { const x = 0.38 + i * 0.19; ln(c, [x, 2.3, x, 2.4], 0.075, INK); ln(c, [x, 2.3, x, 2.39], 0.042, DYE.fer); }
  ln(c, [0.67, 2.5, 0.63, 2.62, 0.7, 2.8], 0.026, shade(PIERRE, -0.6)); limb(c, [1.34, 2.86, 1.16, 2.42], 0.05, '#b98a55', 0.7); c.save(); c.translate(1.15, 2.4); c.rotate(-0.39); box(c, -0.14, -0.08, 0.28, 0.15, DYE.fer, 0.9, 0.02); c.restore();
  c.restore();
}

/** La flèche va chercher un bloc au fond de la fosse, pivote, le descend derrière le tas et revient à vide. */
export function drawQuarryAnim(c: Ctx, w: number, h: number, t: number) {
  c.save(); c.scale(w / 3, h / 3);
  // un tour : descente, montée chargée, rotation, dépose, remontée, retour ; `bas` = câble déroulé, `tour` = 0 fosse, 1 tas
  const p = (t / 14) % 1, pas = (a: number, b: number) => smooth((p - a) / (b - a));
  const bas = pas(0, 0.14) - pas(0.18, 0.38) + pas(0.56, 0.68) - pas(0.72, 0.82), tour = pas(0.38, 0.56) - pas(0.82, 1), plein = p >= 0.16 && p < 0.7;
  const a = Math.PI * (1 - tour * 0.63), x = MX + Math.cos(a) * PORTEE, s = Math.sin(a) * PORTEE * 0.5, y = TETE - 0.12 + s, sol = PIED + s + 0.42, crochet = y + 0.55 + (sol - 0.42 - y - 0.55) * bas;
  // manivelle du treuil
  c.save(); c.translate(MX + 0.5, 1.38); c.rotate(bas * 14); limb(c, [0, 0, 0, -0.17], 0.045, DYE.fer, 0.7); ell(c, 0, -0.17, 0.045, 0.045, '#b98a55', 0.7); c.restore();
  const charge = () => {
    ln(c, [x, y, x, crochet], 0.055, INK); ln(c, [x, y, x, crochet], 0.028, CORDE);
    if (plein) bloc(c, x - 0.2, crochet + 0.44, 0.4, 0.3, 0.1, PIERRE, false, 5);
    const e = plein ? 0.21 : 0.12; for (const d of [-1, 1]) { ln(c, [x, crochet, x + d * e, crochet + 0.13, x + d * (e - 0.03), crochet + 0.27], 0.07, INK); ln(c, [x, crochet, x + d * e, crochet + 0.13, x + d * (e - 0.03), crochet + 0.27], 0.036, DYE.fer); }
  };
  // la charge s'enfonce dans la fosse d'un côté, derrière le tas de l'autre
  clipped(c, () => c.rect(-1, -3, 5, 3 + (tour < 0.5 ? FY + FH : TAS)), charge);
  // flèche, contrefiche et tête tournante
  limb(c, [MX, TETE + 0.62, MX + (x - MX) * 0.62, TETE - 0.04 + s * 0.62], 0.07, shade(BOIS, -0.15), 0.8); limb(c, [MX - (x - MX) * 0.2, TETE - s * 0.2, x, y], 0.11, shade(BOIS, 0.08));
  ell(c, MX, TETE - 0.02, 0.11, 0.09, DYE.charbon, 0.8); ell(c, x, y + 0.02, 0.085, 0.085, DYE.fer, 0.8); ell(c, x, y + 0.02, 0.03, 0.03, DYE.charbon, 0);
  c.restore();
}
