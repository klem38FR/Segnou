/** L'arsenal : un bâtiment de pierre au toit d'ardoise, une porte ferrée entre deux râteliers, un écu aux épées croisées au fronton. Repli du modèle Blender. */
import { masonry, planks, roofRect } from './structs';
import { Ctx, DYE, box, ell, limb, ln, poly, shade } from './util';

const PIERRE = '#a39d93', SOMBRE = '#5f3f2a', ARDOISE = '#5d6b7a', ACIER = '#cfd6da', NEIGE = '#eaeff0';
/** Repères en tuiles, pour une emprise de 5 sur 3. SOL : pied de la façade ; RIVE et FAITE : bas et haut du toit ; AXE : la porte. */
const SOL = 2.62, RIVE = 1.45, FAITE = -0.3, AXE = 2.5;

const epee = (c: Ctx, x: number, y: number, l: number) => { ln(c, [x, y, x, y - l], 0.06, ACIER); ln(c, [x - 0.1, y - l * 0.24, x + 0.1, y - l * 0.24], 0.05, DYE.laiton); };
export function drawArmoryStruct(c: Ctx, w: number, h: number, snow: boolean, seed: number) {
  c.save(); c.scale(w / 5, h / 3);
  c.fillStyle = 'rgba(32,20,30,.28)'; c.beginPath(); c.roundRect(0.05, SOL - 0.2, 5.1, 0.5, 0.18); c.fill();
  masonry(c, 0.14, RIVE - 0.05, 4.72, SOL - RIVE + 0.05, PIERRE, seed, 0.2); masonry(c, 0.06, SOL - 0.16, 4.88, 0.24, shade(PIERRE, -0.14), seed + 3, 0.12);
  for (const x of [0.08, 1.5, 3.2, 4.62]) masonry(c, x, RIVE, 0.3, SOL - RIVE + 0.06, shade(PIERRE, 0.1), seed + 7, 0.2);
  // porte ferrée
  box(c, AXE - 0.5, 1.62, 1, SOL - 1.62, '#2a1c1e'); planks(c, AXE - 0.43, 1.69, 0.86, SOL - 1.69, '#7a4a2e', true, seed + 2, 0.17); ln(c, [AXE, 1.69, AXE, SOL], 0.04, '#2a1c1e'); for (const y of [1.88, 2.38]) ln(c, [AXE - 0.4, y, AXE + 0.4, y], 0.06, DYE.charbon);
  // râteliers : épées à gauche, lances et bouclier à droite
  for (const x of [0.46, 3.58]) { limb(c, [x, 1.84, x + 0.96, 1.84], 0.07, SOMBRE, 0.7); limb(c, [x, 2.4, x + 0.96, 2.4], 0.07, SOMBRE, 0.7); }
  for (let i = 0; i < 4; i++) epee(c, 0.6 + i * 0.23, 2.5, 0.78);
  for (const x of [3.7, 3.9]) { ln(c, [x, 2.54, x, 1.7], 0.045, '#b98a55'); poly(c, [x - 0.07, 1.74, x + 0.07, 1.74, x, 1.52], ACIER, 0.6); } ell(c, 4.28, 2.12, 0.24, 0.26, DYE.garance, 0.9); ell(c, 4.28, 2.12, 0.08, 0.08, DYE.laiton, 0.7);
  c.fillStyle = 'rgba(43,27,46,.3)'; c.fillRect(0.14, RIVE, 4.72, 0.12);
  roofRect(c, -0.12, 5.12, FAITE, RIVE + 0.05, 0.12, ARDOISE, 'tuile', snow, seed);
  // fronton et son écu
  poly(c, [AXE - 0.86, 1.5, AXE, 0.2, AXE + 0.86, 1.5], snow ? NEIGE : shade(ARDOISE, 0.14)); poly(c, [AXE - 0.64, 1.5, AXE, 0.52, AXE + 0.64, 1.5], PIERRE, 0.8);
  poly(c, [AXE - 0.21, 0.92, AXE + 0.21, 0.92, AXE + 0.21, 1.2, AXE, 1.46, AXE - 0.21, 1.2], DYE.garance, 0.9); for (const d of [-1, 1]) ln(c, [AXE - d * 0.17, 1.3, AXE + d * 0.17, 0.95], 0.05, ACIER);
  c.restore();
}
