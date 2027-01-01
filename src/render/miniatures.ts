/** Miniature d'une construction pour les menus : l'ouvrage tel qu'on le voit posé en jeu, recadré sur son dessin. */
import type { BuildDef } from '../core/types';
import { portrait } from './maquettes';
import { FLAT, WALLISH, drawCrop, drawStruct, drawStructAnim, structUp } from './structs';
import { Ctx, lineW, mkCanvas, setLine } from './util';

/** Pixels par tuile du dessin de travail, marge en tuiles autour de l'emprise, et côté de la miniature. */
const PX = 80, BORD = 1, COTE = 112;
/** Au-dessous de cette opacité, c'est une ombre portée : elle ne compte pas dans le cadrage. */
const OMBRE = 150;
const faites = new Map<string, string>(), encours = new Set<string>();

function parCode(c: Ctx, d: BuildDef) {
  const w = WALLISH.has(d.sprite) && !d.door ? d.w + 1 : d.w; // un pan de mur se lit mieux que son bout
  drawStruct(c, d.sprite, w, d.h, { seed: 2 }); if (d.farm) drawCrop(c, d.w, d.h, 1, '#d9b44a', 0); if (!FLAT.has(d.sprite)) drawStructAnim(c, d.sprite, d.w, d.h, 0, false, 0);
}
function cadrer(d: BuildDef, peindre: (c: Ctx) => void): string {
  const up = structUp(d.sprite) + BORD, W = Math.ceil((d.w + BORD * 2) * PX), H = Math.ceil((d.h + up + BORD) * PX), cv = mkCanvas(W, H), c = cv.getContext('2d', { willReadFrequently: true })!, trait = lineW();
  c.setTransform(PX, 0, 0, PX, BORD * PX, up * PX); setLine(0.045 * Math.max(1, d.w * 0.7)); peindre(c); setLine(trait);
  const q = c.getImageData(0, 0, W, H).data; let x0 = W, y0 = H, x1 = -1, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) if (q[(y * W + x) * 4 + 3] > OMBRE) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  const out = mkCanvas(COTE, COTE), o = out.getContext('2d')!, w = x1 - x0 + 1, h = y1 - y0 + 1, k = COTE * 0.96 / Math.max(w, h);
  o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high'; if (x1 >= 0) o.drawImage(cv, x0, y0, w, h, (COTE - w * k) / 2, (COTE - h * k) / 2, w * k, h * k);
  return out.toDataURL();
}
/** Adresse de la miniature, ou null si son image Blender se décode encore : `pret` la recevra alors, une seule fois. */
export function miniature(d: BuildDef, pret: (url: string) => void): string | null {
  const u = faites.get(d.id); if (u) return u; if (encours.has(d.id)) return null;
  const fini = (f: (c: Ctx) => void) => { const v = cadrer(d, f); faites.set(d.id, v); return v; }, p = portrait(d.id); if (!p) return fini(c => parCode(c, d));
  encours.add(d.id);
  p.then(f => c => { if (!f(c)) drawStructAnim(c, d.sprite, d.w, d.h, 0, false, 0); }, () => (c: Ctx) => parCode(c, d)).then(f => { encours.delete(d.id); pret(fini(f)); });
  return null;
}
