/** Autel : deux marches, une table de pierre, une stèle gravée. La flamme bleue dit qu'il tient encore. */
import { masonry } from './structs';
import { Ctx, DYE, box, ell, flame, ln, poly, shade } from './util';

const PIERRE = '#a89d88';
export function drawAltarStruct(c: Ctx, w: number, h: number, snow: boolean, sd: number) {
  const x = w / 2, haut = shade(PIERRE, 0.2), neige = '#eaeff0'; c.fillStyle = 'rgba(32,20,30,.28)'; c.beginPath(); c.roundRect(0.02, h - 0.4, w + 0.12, 0.44, 0.18); c.fill();
  masonry(c, 0.04, h - 0.26, w - 0.08, 0.24, PIERRE, sd, 0.24); box(c, 0.04, h - 0.86, w - 0.08, 0.62, snow ? neige : haut, 1, 0.03);
  masonry(c, 0.24, h - 0.62, w - 0.48, 0.2, shade(PIERRE, 0.05), sd + 1, 0.2); box(c, 0.24, h - 1.02, w - 0.48, 0.42, snow ? neige : shade(haut, 0.06), 1, 0.03);
  // stèle, derrière la table
  poly(c, [x - 0.4, h - 0.98, x - 0.36, h - 2.3, x - 0.2, h - 2.56, x + 0.2, h - 2.56, x + 0.36, h - 2.3, x + 0.4, h - 0.98], shade(PIERRE, -0.05), 1.1); poly(c, [x + 0.2, h - 1, x + 0.22, h - 2.5, x + 0.36, h - 2.28, x + 0.39, h - 1], 'rgba(43,27,46,.2)', 0); if (snow) poly(c, [x - 0.36, h - 2.28, x - 0.2, h - 2.58, x + 0.2, h - 2.58, x + 0.36, h - 2.28, x + 0.14, h - 2.4, x - 0.1, h - 2.36], neige, 0.6);
  ell(c, x, h - 2.08, 0.17, 0.17, DYE.guede, 0.9); ell(c, x, h - 2.08, 0.08, 0.08, DYE.laiton, 0.6); for (const k of [-0.12, 0, 0.12]) ln(c, [x + k, h - 1.84, x + k, h - 1.66], 0.035, shade(PIERRE, -0.45));
  masonry(c, x - 0.52, h - 1.2, 1.04, 0.42, shade(PIERRE, 0.08), sd + 2, 0.21); box(c, x - 0.6, h - 1.34, 1.2, 0.2, haut, 1, 0.03); poly(c, [x - 0.14, h - 1.14, x + 0.14, h - 1.14, x + 0.14, h - 0.86, x, h - 0.76, x - 0.14, h - 0.86], DYE.garance, 0.9);
  ell(c, x, h - 1.36, 0.3, 0.1, '#4a4748'); ell(c, x, h - 1.38, 0.23, 0.065, '#241c1c', 0.5);
}
export function drawAltarAnim(c: Ctx, w: number, h: number, t: number) { const x = w / 2, C: [string, string, string] = ['#2f6f9a', '#7fc4d8', '#f0fbff']; flame(c, x, h - 1.36, 0.62, t, C); flame(c, x - 0.12, h - 1.36, 0.36, t + 1.3, C); flame(c, x + 0.13, h - 1.36, 0.32, t + 2.1, C); }
