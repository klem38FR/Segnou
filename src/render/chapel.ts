/** La chapelle : une nef étroite vue par son pignon, toit d'ardoise à deux pans, rosace et clocher-mur. La cloche et les cierges bougent. */
import { masonry } from './structs';
import { Ctx, DYE, INK, TAU, box, clipped, ell, flame, hash, ink, limb, ln, poly, rgba, shade } from './util';

const PIERRE = '#c2b59a', SOMBRE = '#a89d88', NEIGE = '#eaeff0', BOIS = '#7a4a2e';
/** Repères en tuiles, pour une emprise de 3 sur 5. AXE : faîte et porte ; SOL : pied de la façade ; RIVE et FAITE : hauteurs du toit, devant puis au fond. */
const AXE = 1.5, SOL = 4.97, RIVE = 3.75, FAITE = 2.42, RIVE_FOND = -0.15, FAITE_FOND = -1.0, G = 0.12, D = 2.88, BORD = 0.17;
/** Cloche et rosace. */
const CLOCHE: [number, number] = [AXE, 1.62], ROSACE: [number, number] = [AXE, 3.42];

/** Un pan du toit : rangs d'ardoises parallèles au faîte, qui descendent vers la rive. */
function pan(c: Ctx, s: -1 | 1, snow: boolean, seed: number) {
  const x1 = AXE + s * (AXE - G + BORD), L = Math.abs(x1 - AXE), pente = (RIVE - FAITE) / L, col = shade(DYE.ardoise, s < 0 ? 0.1 : -0.16), path = () => { c.moveTo(AXE, FAITE_FOND); c.lineTo(x1, RIVE_FOND); c.lineTo(x1, RIVE + 0.12); c.lineTo(AXE, FAITE + 0.12); c.closePath(); };
  clipped(c, path, () => {
    c.fillStyle = shade(col, -0.35); c.fillRect(Math.min(AXE, x1), FAITE_FOND, L, RIVE - FAITE_FOND + 0.2); const n = 8, l = L / n;
    for (let i = 0; i < n; i++) { const a = AXE + s * i * l, b = AXE + s * (i + 1) * l, ya = i * l * pente, yb = (i + 1) * l * pente; for (let y = FAITE_FOND - (i % 2) * 0.14, k = 0; y < FAITE + 0.2; y += 0.28, k++) { c.fillStyle = shade(col, (hash(i, k, seed + s) - 0.5) * 0.3); c.beginPath(); c.moveTo(a, y + ya + 0.01); c.lineTo(b, y + yb + 0.01); c.lineTo(b, y + yb + 0.265); c.lineTo(a, y + ya + 0.265); c.closePath(); c.fill(); } ln(c, [b, FAITE_FOND + yb, b, FAITE + yb + 0.14], 0.026, shade(col, -0.45)); }
    if (snow) { c.fillStyle = s < 0 ? NEIGE : '#d3dde2'; c.beginPath(); c.moveTo(AXE, FAITE_FOND - 0.1); c.lineTo(AXE, FAITE + 0.2); for (let k = 0; k <= 12; k++) { const u = 0.62 + hash(k, seed, 6) * 0.2, y = FAITE + 0.2 - k * (FAITE + 0.2 - FAITE_FOND) / 12; c.lineTo(AXE + s * L * u, y + L * u * pente); } c.closePath(); c.fill(); }
    c.fillStyle = 'rgba(43,27,46,.2)'; c.fillRect(s < 0 ? x1 : x1 - 0.14, RIVE_FOND - 0.2, 0.14, RIVE - RIVE_FOND + 0.4);
  }); c.beginPath(); path(); ink(c, 1.15);
}
const lancette = (c: Ctx, x: number, y: number, w: number, h: number) => { c.beginPath(); c.moveTo(x - w / 2, y); c.lineTo(x - w / 2, y - h * 0.55); c.quadraticCurveTo(x - w / 2, y - h * 0.85, x, y - h); c.quadraticCurveTo(x + w / 2, y - h * 0.85, x + w / 2, y - h * 0.55); c.lineTo(x + w / 2, y); c.closePath(); };

export function drawChapelStruct(c: Ctx, w: number, h: number, snow: boolean, seed: number) {
  c.save(); c.scale(w / 3, h / 5);
  c.fillStyle = 'rgba(32,20,30,.28)'; c.beginPath(); c.roundRect(0.05, 4.65, 3.12, 0.42, 0.18); c.fill();
  pan(c, 1, snow, seed); pan(c, -1, snow, seed); limb(c, [AXE, FAITE_FOND, AXE, FAITE], 0.1, snow ? NEIGE : shade(DYE.ardoise, 0.22), 0.9);
  // façade : pignon de pierre claire, rampants, contreforts
  const pignon = () => { c.moveTo(G, SOL); c.lineTo(G, RIVE); c.lineTo(AXE, FAITE); c.lineTo(D, RIVE); c.lineTo(D, SOL); c.closePath(); };
  clipped(c, pignon, () => { masonry(c, G, FAITE, D - G, SOL - FAITE, PIERRE, seed, 0.21, 0); c.fillStyle = 'rgba(43,27,46,.13)'; c.fillRect(2.35, FAITE, 1, 3); }); c.beginPath(); pignon(); ink(c, 1.2);
  for (const s of [-1, 1]) { limb(c, [AXE + s * (AXE - G + BORD), RIVE + 0.13, AXE, FAITE], 0.13, snow ? NEIGE : shade(SOMBRE, 0.16), 0.9); const x = s < 0 ? G - 0.04 : D - 0.24; masonry(c, x, 4.08, 0.28, SOL - 4.08, shade(SOMBRE, -0.05), seed + 3, 0.18); poly(c, [x - 0.03, 4.1, x + 0.14, 3.92, x + 0.31, 4.1], snow ? NEIGE : shade(SOMBRE, 0.12), 0.9); }
  // clocher-mur, percé d'une baie
  masonry(c, AXE - 0.42, 1.12, 0.84, 1.46, shade(PIERRE, 0.06), seed + 7, 0.2); box(c, AXE - 0.5, 2.18, 1, 0.12, shade(SOMBRE, 0.14), 0.9); lancette(c, AXE, 2.12, 0.5, 0.86); c.fillStyle = '#2b2230'; c.fill(); ink(c, 1);
  poly(c, [AXE - 0.58, 1.16, AXE, 0.52, AXE + 0.58, 1.16], snow ? NEIGE : DYE.ardoise); if (!snow) for (const k of [0.33, 0.66]) ln(c, [AXE - 0.58 * k, 0.52 + 0.64 * k, AXE + 0.58 * k, 0.52 + 0.64 * k], 0.026, shade(DYE.ardoise, -0.4));
  limb(c, [AXE, 0.55, AXE, 0.02], 0.055, DYE.laiton, 0.8); limb(c, [AXE - 0.15, 0.19, AXE + 0.15, 0.19], 0.055, DYE.laiton, 0.8);
  // rosace, lancettes
  const [rx, ry] = ROSACE; ell(c, rx, ry, 0.36, 0.36, shade(SOMBRE, 0.18)); ell(c, rx, ry, 0.28, 0.28, '#31485c', 0.8); const V = ['#c8553d', '#e2b04a', '#4f86a0', '#7a9a4a']; for (let i = 0; i < 8; i++) { const a = (i + 0.5) / 8 * TAU; ell(c, rx + Math.cos(a) * 0.18, ry + Math.sin(a) * 0.18, 0.062, 0.062, V[i % 4], 0.35); } ell(c, rx, ry, 0.085, 0.085, '#f2d58a', 0.5);
  for (const x of [0.72, 2.28]) { lancette(c, x, 4.62, 0.27, 0.62); c.fillStyle = '#e0b256'; c.fill(); ink(c, 0.9); ln(c, [x, 4.06, x, 4.6], 0.03, INK); ln(c, [x - 0.12, 4.36, x + 0.12, 4.36], 0.03, INK); }
  // porche : deux marches, vantaux ferrés
  box(c, AXE - 0.52, 4.87, 1.04, 0.12, shade(SOMBRE, 0.1), 0.9, 0.02); lancette(c, AXE, 4.9, 0.82, 1.03); c.fillStyle = shade(SOMBRE, 0.16); c.fill(); ink(c, 1);
  const vantail = () => lancette(c, AXE, 4.9, 0.6, 0.86); clipped(c, vantail, () => { for (let i = 0; i < 5; i++) { c.fillStyle = shade(BOIS, (hash(i, 4) - 0.5) * 0.26); c.fillRect(AXE - 0.3 + i * 0.12, 4, 0.12, 0.95); } }); vantail(); ink(c, 1.1); ln(c, [AXE, 4.06, AXE, 4.89], 0.035, INK);
  for (const s of [-1, 1]) { for (const y of [4.42, 4.72]) ln(c, [AXE + s * 0.28, y, AXE + s * 0.09, y], 0.045, DYE.charbon); ell(c, AXE + s * 0.07, 4.57, 0.03, 0.03, DYE.laiton, 0.5); }
  c.restore();
}

/** Teintes d'une cloche suspendue : le métal et son liseré ; celle d'origine est en laiton. */
export interface BellLook { color: string; color2?: string }
/** La cloche oscille par volées, la rosace respire à la lueur des cierges, deux flammes veillent au seuil. */
export function drawChapelAnim(c: Ctx, w: number, h: number, t: number, bell?: BellLook) {
  c.save(); c.scale(w / 3, h / 5); const p = t % 14, a = p < 5 ? Math.sin(p * 4.2) * 0.42 * (1 - p / 5) : 0, [x, y] = CLOCHE, metal = bell?.color ?? DYE.laiton;
  ln(c, [x - 0.22, y - 0.12, x + 0.22, y - 0.12], 0.05, BOIS); c.save(); c.translate(x, y - 0.12); c.rotate(a); ell(c, -a * 0.12, 0.38, 0.045, 0.045, DYE.charbon, 0.5); poly(c, [-0.06, 0.02, 0.06, 0.02, 0.11, 0.2, 0.18, 0.34, -0.18, 0.34, -0.11, 0.2], metal, 0.8); ln(c, [-0.05, 0.1, -0.1, 0.28], 0.03, shade(metal, 0.5)); if (bell) ln(c, [-0.14, 0.28, 0.14, 0.28], 0.045, bell.color2 ?? shade(metal, 0.3)); c.restore();
  if (bell) { c.fillStyle = rgba(bell.color2 ?? metal, 0.12 + 0.07 * Math.sin(t * 1.7)); c.beginPath(); c.arc(x, y + 0.08, 0.44, 0, TAU); c.fill(); }
  c.fillStyle = rgba('#ffdf94', 0.13 + 0.06 * Math.sin(t * 2.1)); c.beginPath(); c.arc(ROSACE[0], ROSACE[1], 0.27, 0, TAU); c.fill();
  for (const s of [-1, 1]) { const q = AXE + s * 0.6; box(c, q - 0.045, 4.72, 0.09, 0.2, '#f1e6c8', 0.6, 0.02); flame(c, q, 4.74, 0.17, t + s); } c.restore();
}
