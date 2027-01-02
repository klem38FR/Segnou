/** Bâtiments et ressources rendus sous Blender (tools/blender) : un fond, un voile de neige, une planche d'images pour ce qui bouge. Tant que l'image n'est pas décodée, `structs.ts` dessine l'ancienne version. */
import FICHES from '../../assets/batiments/index.json';
import NATURE from '../../assets/ressources/index.json';
import type { SeasonId } from '../core/types';
import { Ctx, mkCanvas } from './util';

/** Pixels par tuile des images. */
const PX = 80;
/** `x`, `y` : coin nord-ouest de l'emprise dans l'image ; `u` : hauteur au-dessus de l'emprise, en tuiles ; `h` : a un voile de neige ; `m` : x, y, largeur, hauteur, images, colonnes, durée de la boucle. */
interface Fiche { x: number; y: number; u: number; h?: number; m?: number[] }
/** Images en base64, posées par build.mjs ; absentes hors du jeu assemblé. */
declare const __BATIMENTS__: Record<string, string>, __RESSOURCES__: Record<string, string>;
const SRC: Record<string, string> = typeof __BATIMENTS__ === 'undefined' ? {} : { ...__BATIMENTS__, ...__RESSOURCES__ }, fiches = FICHES as Record<string, Fiche>;

type Img = ImageBitmap | HTMLImageElement;
/** Images mobiles, une par une : tirées d'une planche commune, elles baveraient l'une sur l'autre à la réduction. */
const films = new Map<string, Img[]>();
const pretes = new Map<string, Img | null>();
function image(nom: string): Img | null {
  const v = pretes.get(nom); if (v !== undefined) return v; pretes.set(nom, null); if (!SRC[nom]) return null;
  const i = new Image(); i.onload = () => { createImageBitmap(i).then(b => pretes.set(nom, b), () => pretes.set(nom, i)); }; i.src = 'data:image/webp;base64,' + SRC[nom]; return null;
}
function film(nom: string, [, , w, h, n, col]: number[]): Img[] | null {
  const v = films.get(nom); if (v) return v.length === n ? v : null; const p = image(nom); if (!p) return null; films.set(nom, []);
  Promise.all(Array.from({ length: n }, (_, i) => createImageBitmap(p, i % col * w, Math.floor(i / col) * h, w, h))).then(q => { films.set(nom, q); pretes.set(nom, null); if ('close' in p) p.close(); }, () => { /* reste sur le dessin par code */ }); return null;
}
export interface Maquette { id: string; f: Fiche; fond: Img; neige: Img | null; vie: Img[] | null; w: number; h: number; ax: number; ay: number }
const faites = new Map<string, Maquette>();
/** Maquette d'une construction, ou null si elle n'en a pas ou si ses images se décodent encore. */
export function maquette(def: string, ouvert = false): Maquette | null {
  const id = ouvert && fiches[def + '_ouvert'] ? def + '_ouvert' : def, m = faites.get(id); if (m) return m; const f = fiches[id]; if (!f) return null;
  const fond = image(id), neige = f.h ? image(id + '-h') : null, vie = f.m ? film(id + '-m', f.m) : null; if (!fond || f.h && !neige || f.m && !vie) return null;
  const q = { id, f, fond, neige, vie, w: fond.width / PX, h: fond.height / PX, ax: f.x / PX, ay: f.y / PX }; faites.set(id, q); return q;
}
/** Fond fixe, dans le repère de l'emprise. */
export function drawFond(c: Ctx, m: Maquette, hiver: boolean) { c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(m.fond, -m.ax, -m.ay, m.w, m.h); if (hiver && m.neige) c.drawImage(m.neige, -m.ax, -m.ay, m.w, m.h); }
/** Ce qui bouge, à l'instant `t` en secondes, dans le repère de l'emprise. */
export function drawVie(c: Ctx, m: Maquette, t: number, cloche?: { color: string; color2?: string }) {
  if (!m.vie || !m.f.m) return; const [x, y, w, h, n, , d] = m.f.m, i = Math.floor((((t / d) % 1) + 1) % 1 * n) % n;
  c.drawImage(cloche ? teinte(m, i, cloche.color) : m.vie[i], (x - m.f.x) / PX, (y - m.f.y) / PX, w / PX, h / PX);
}
/** Pièces posées par-dessus une maquette, une image par état (bourses de l'autel). Sans image prête, rien. */
export function drawCalque(c: Ctx, id: string, etat: number) { const f = fiches[id], l = f?.m && film(id + '-m', f.m); if (!l) return; const [x, y, w, h, n] = f.m!; c.drawImage(l[Math.min(n - 1, etat)], (x - f.x) / PX, (y - f.y) / PX, w / PX, h / PX); }
/** La cloche prend la couleur de son métal ; sa place dans l'image, en tuiles. */
const CLOCHE = [1.1, 0.98, 0.8, 0.72], teintes = new Map<string, HTMLCanvasElement>();
function teinte(m: Maquette, i: number, couleur: string) {
  const k = couleur + i, v = teintes.get(k); if (v) return v; const [x, y, w, h] = m.f.m!, cv = mkCanvas(w, h), c = cv.getContext('2d')!, r = [CLOCHE[0] * PX + m.f.x - x, CLOCHE[1] * PX + m.f.y - y, CLOCHE[2] * PX, CLOCHE[3] * PX] as const;
  c.drawImage(m.vie![i], 0, 0); c.globalCompositeOperation = 'color'; c.fillStyle = couleur; c.fillRect(...r); c.globalCompositeOperation = 'destination-in'; c.drawImage(m.vie![i], 0, 0); if (teintes.size > 200) teintes.clear(); teintes.set(k, cv); return cv;
}
/** Sommet des cheminées et des feux, en tuiles depuis l'emprise. */
export const FUMEE: Record<string, [number, number]> = { chaumiere: [3, -1.75], maison_longue: [4.5, -1.8], logis: [4.45, -2.1], manoir: [1.2, -2.3], cabane_bucheron: [0.55, -1.4], forge: [0.7, -1.65], fourneau: [1, -0.75], feu_camp: [0.5, -0.1], foyer_pierre: [0.5, -0.2] };

// ---- ressources : une image complète par état (saison, récoltée) et par forme, ancrée au pied
export interface Nature { img: Img; w: number; h: number; ax: number; ay: number }
const nature = NATURE as unknown as Record<string, Record<string, number[]> & { n: number }>, vues = new Map<string, Nature>(), SAISON: Record<SeasonId, string> = { printemps: 'p', ete: 'e', automne: 'a', hiver: 'h' };
/** Image d'une ressource, ou null si elle n'en a pas ou si elle se décode encore : `drawNode` prend alors le relais. */
export function ressource(def: string, variante: number, saison: SeasonId, recoltee: boolean): Nature | null {
  const f = nature[def]; if (!f) return null; const q = recoltee ? (saison === 'hiver' ? 't0' : 's0') : SAISON[saison] + variante % f.n, e = f[q] ? q : 'e' + variante % f.n, k = `${def}-${e}`, v = vues.get(k); if (v) return v;
  for (const o in f) if (o !== 'n') image(`${def}-${o}`); // tous les états d'un coup : ni la récolte ni la saison ne font réapparaître l'ancien dessin
  const img = image(k); if (!img) return null; const r = { img, w: img.width / PX, h: img.height / PX, ax: f[e][0] / PX, ay: f[e][1] / PX }; vues.set(k, r); return r;
}
/** Pied en (0,0). Sous un arbre, l'ombre ronde du jeu : une ombre portée noircirait les voisins. */
export function drawNature(c: Ctx, m: Nature, ombre: number) {
  if (ombre) { c.fillStyle = 'rgba(32,20,30,.27)'; c.beginPath(); c.ellipse(0, 0, ombre, ombre * 0.32, 0, 0, Math.PI * 2); c.fill(); }
  c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high'; c.drawImage(m.img, -m.ax, -m.ay, m.w, m.h);
}

/** Image fixe d'une construction pour les menus, sans rien garder en mémoire ; null si elle n'a pas d'image Blender. Le dessin rendu répond faux si rien n'y bouge. */
export function portrait(def: string): Promise<(c: Ctx) => boolean> | null {
  const f = fiches[def], dessus = fiches[def + '_bourses']; if (!f || !SRC[def]) return null; const lire = async (nom: string) => { const i = new Image(); i.src = 'data:image/webp;base64,' + SRC[nom]; await i.decode(); return i; };
  return Promise.all([lire(def), f.m ? lire(def + '-m') : null, dessus ? lire(def + '_bourses-m') : null]).then(([fond, vie, or]) => c => {
    c.drawImage(fond, -f.x / PX, -f.y / PX, fond.width / PX, fond.height / PX); if (or) { const [x, y, w, h] = dessus.m!; c.drawImage(or, 0, 0, w, h, (x - f.x) / PX, (y - f.y) / PX, w / PX, h / PX); } if (!vie || !f.m) return false;
    const [x, y, w, h] = f.m; c.drawImage(vie, 0, 0, w, h, (x - f.x) / PX, (y - f.y) / PX, w / PX, h / PX); return true;
  });
}
