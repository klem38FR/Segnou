/** Bannière du joueur : tissu au vent et logos. Un logo tient dans un carré de 0,48 centré sur l'origine. */
import { bannerColor, bannerLook, type BannerLook } from '../core/banner';
import { Ctx, TAU, ell, ink, limb, ln, poly, shade } from './util';

const O = 0.7;
/** Tracé fermé : [x, y] pour une droite, [cx, cy, x, y] pour une courbe. */
function shape(c: Ctx, p: number[][], f: string, o = O) { c.beginPath(); p.forEach((q, i) => { if (!i) c.moveTo(q[0], q[1]); else if (q.length === 2) c.lineTo(q[0], q[1]); else c.quadraticCurveTo(q[0], q[1], q[2], q[3]); }); c.closePath(); c.fillStyle = f; c.fill(); if (o) ink(c, o); }
const LOGOS: Record<string, (c: Ctx, f: string, cloth: string) => void> = {
  etoile(c, f) { poly(c, [0, -0.24, 0.06, -0.06, 0.22, 0, 0.06, 0.06, 0, 0.24, -0.06, 0.06, -0.22, 0, -0.06, -0.06], f, O); },
  soleil(c, f) { for (let i = 0; i < 8; i++) { const a = i * TAU / 8, x = Math.cos(a), y = Math.sin(a); poly(c, [x * 0.13 - y * 0.05, y * 0.13 + x * 0.05, x * 0.24, y * 0.24, x * 0.13 + y * 0.05, y * 0.13 - x * 0.05], f, O); } ell(c, 0, 0, 0.115, 0.115, f, O); },
  lune(c, f) { c.beginPath(); c.arc(-0.02, 0, 0.21, -1.05, 1.05, true); c.arc(0.075, 0, 0.183, 1.5, -1.5, false); c.closePath(); c.fillStyle = f; c.fill(); ink(c, O); },
  couronne(c, f) { poly(c, [-0.21, 0.16, -0.23, -0.1, -0.11, 0.02, 0, -0.18, 0.11, 0.02, 0.23, -0.1, 0.21, 0.16], f, O); for (const [x, y] of [[-0.23, -0.12], [0, -0.2], [0.23, -0.12]]) ell(c, x, y, 0.035, 0.035, f, 0.5); },
  epees(c, f) { for (const d of [-1, 1]) { c.save(); c.scale(d, 1); c.rotate(0.72); poly(c, [-0.032, 0.1, -0.032, -0.2, 0, -0.27, 0.032, -0.2, 0.032, 0.1], f, O); limb(c, [-0.085, 0.11, 0.085, 0.11], 0.035, f, O); limb(c, [0, 0.14, 0, 0.22], 0.035, f, O); c.restore(); } },
  tour(c, f, cloth) { poly(c, [-0.17, 0.22, -0.13, -0.05, -0.18, -0.05, -0.18, -0.22, -0.09, -0.22, -0.09, -0.15, -0.045, -0.15, -0.045, -0.22, 0.045, -0.22, 0.045, -0.15, 0.09, -0.15, 0.09, -0.22, 0.18, -0.22, 0.18, -0.05, 0.13, -0.05, 0.17, 0.22], f, O); shape(c, [[-0.05, 0.22], [-0.05, 0.1], [0, 0.02, 0.05, 0.1], [0.05, 0.22]], shade(cloth, -0.35), 0); },
  marteau(c, f) { c.save(); c.rotate(0.5); limb(c, [0, -0.08, 0, 0.23], 0.055, f, O); poly(c, [-0.17, -0.2, 0.11, -0.2, 0.19, -0.13, 0.11, -0.05, -0.17, -0.05], f, O); c.restore(); },
  arbre(c, f) { poly(c, [-0.035, 0.05, -0.04, 0.17, -0.1, 0.23, 0.1, 0.23, 0.04, 0.17, 0.035, 0.05], f, O); const L: [number, number, number][] = [[-0.12, -0.02, 0.095], [0.12, -0.02, 0.095], [0, -0.12, 0.12]]; for (const [x, y, r] of L) ell(c, x, y, r, r, f, O); for (const [x, y, r] of L) ell(c, x, y, r - 0.015, r - 0.015, f, 0); ell(c, 0, -0.01, 0.07, 0.05, f, 0); },
  ble(c, f) { limb(c, [0, 0.24, 0, -0.12], 0.025, f, O); for (let i = 0; i < 4; i++) for (const d of [-1, 1]) ell(c, d * 0.062, 0.08 - i * 0.085, 0.034, 0.062, f, O, d * 0.6); ell(c, 0, -0.2, 0.034, 0.062, f, O); },
  lys(c, f) { for (const d of [-1, 1]) shape(c, [[d * 0.03, 0.08], [d * 0.05, -0.12, d * 0.15, -0.12], [d * 0.25, -0.1, d * 0.21, 0.04], [d * 0.16, -0.03, d * 0.12, 0.08]], f); shape(c, [[0, -0.25], [0.13, -0.09, 0.04, 0.08], [0.04, 0.15], [0.1, 0.23], [0, 0.2], [-0.1, 0.23], [-0.04, 0.15], [-0.04, 0.08], [-0.13, -0.09, 0, -0.25]], f); limb(c, [-0.12, 0.09, 0.12, 0.09], 0.04, f, O); },
  loup(c, f, cloth) { poly(c, [-0.2, -0.24, -0.08, -0.12, 0.08, -0.12, 0.2, -0.24, 0.21, 0, 0.13, 0.08, 0.06, 0.21, 0, 0.24, -0.06, 0.21, -0.13, 0.08, -0.21, 0], f, O); const s = shade(cloth, -0.35); for (const d of [-1, 1]) poly(c, [d * 0.05, 0.03, d * 0.13, -0.045, d * 0.12, 0.025], s, 0); poly(c, [-0.035, 0.155, 0.035, 0.155, 0, 0.2], s, 0); },
  flamme(c, f, cloth) { shape(c, [[0.02, -0.25], [0.04, -0.12, 0.13, -0.04], [0.23, 0.08, 0.13, 0.19], [0, 0.28, -0.13, 0.19], [-0.23, 0.08, -0.12, -0.05], [-0.1, 0.02, -0.05, 0.02], [-0.07, -0.13, 0.02, -0.25]], f); shape(c, [[0.01, 0.02], [0.1, 0.12, 0.05, 0.19], [0, 0.22, -0.05, 0.19], [-0.08, 0.12, 0.01, 0.02]], cloth, 0); },
};
export function drawLogo(c: Ctx, look: BannerLook) { const { logo } = bannerLook(look), q = bannerColor(look.color); LOGOS[logo](c, q.ink, q.cloth); }
/** Tissu, galon et logo ; `x`, `y` : milieu du haut du tissu. */
export function drawBannerCloth(c: Ctx, x: number, y: number, t: number, b?: BannerLook) {
  const look = bannerLook(b), q = bannerColor(look.color), p = (k: number) => Math.sin(t * 2.2 - k * 2.5) * 0.05 * k;
  c.beginPath(); c.moveTo(x - 0.32, y); c.lineTo(x + 0.32, y); c.quadraticCurveTo(x + 0.32 + p(1), y + 0.5, x + 0.3 + p(2), y + 1.02); c.lineTo(x + p(1.8), y + 0.82); c.lineTo(x - 0.3 + p(2), y + 1.02); c.quadraticCurveTo(x - 0.32 + p(1), y + 0.5, x - 0.32, y); c.closePath(); c.fillStyle = q.cloth; c.fill(); ink(c);
  c.save(); c.translate(x + p(1), y + 0.4); drawLogo(c, look); c.restore(); ln(c, [x - 0.29, y + 0.08, x + 0.29, y + 0.08], 0.04, q.ink);
}
