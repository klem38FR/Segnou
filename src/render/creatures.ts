/** Bestiaire : chaque CreatureSprite, pied en (0,0), regard vers la droite, f = phase 0..1. */
import type { CreatureSprite, SpriteLook } from '../core/types';
import { drawHuman, type HumanOpts, type View } from './characters';
import { Ctx, DYE, INK, TAU, blob, box, clamp, ell, ink, limb, ln, mix, poly, shade, smooth } from './util';

export interface Quad { len: number; h: number /* épaisseur du tronc */; leg: number; lw: number; col: string; belly: string; head: number; snout: number; neck: number /* élévation tête */; ear: 'point' | 'long' | 'rond'; tail: 'touffe' | 'longue' | 'courte' | 'rat'; extra?: (c: Ctx, hx: number, hy: number, back: boolean) => void; paws?: string; eye?: string; mane?: string; hump?: number }
export const quads: Partial<Record<CreatureSprite, Quad>> = {
  rabbit: { len: 0.32, h: 0.24, leg: 0.1, lw: 0.075, col: '#a98a64', belly: '#e0d0ae', head: 0.125, snout: 0.03, neck: 0.12, ear: 'long', tail: 'courte', hump: 0.05 },
  deer: { len: 0.72, h: 0.36, leg: 0.5, lw: 0.075, col: '#a8703f', belly: '#dcbf90', head: 0.15, snout: 0.13, neck: 0.44, ear: 'point', tail: 'courte', paws: '#3d2a22', extra(c, x, y) { for (const [d, col] of [[-0.05, '#8d7550'], [0.03, '#c3a878']] as const) { limb(c, [x - 0.02 + d, y - 0.12, x - 0.18 + d, y - 0.3, x - 0.02 + d, y - 0.52], 0.035, col, 0.7); limb(c, [x - 0.1 + d, y - 0.29, x + 0.06 + d, y - 0.36], 0.03, col, 0.7); limb(c, [x - 0.09 + d, y - 0.4, x - 0.2 + d, y - 0.5], 0.03, col, 0.7); } } },
  boar: { len: 0.72, h: 0.46, leg: 0.2, lw: 0.1, col: '#5d463a', belly: '#7a6152', head: 0.2, snout: 0.17, neck: 0, ear: 'point', tail: 'rat', hump: 0.1, mane: '#33251f', paws: '#2a1c19', extra(c, x, y) { limb(c, [x + 0.17, y + 0.09, x + 0.25, y + 0.08, x + 0.25, y - 0.04], 0.04, '#efe6cc', 0.7); } },
  wolf: { len: 0.74, h: 0.33, leg: 0.32, lw: 0.09, col: '#7b7d82', belly: '#c3beb0', head: 0.17, snout: 0.17, neck: 0.18, ear: 'point', tail: 'touffe', mane: '#54555c', eye: '#e0b040' },
  bear: { len: 0.98, h: 0.62, leg: 0.28, lw: 0.19, col: '#6e4a31', belly: '#8d6543', head: 0.25, snout: 0.13, neck: 0.08, ear: 'rond', tail: 'courte', hump: 0.12, paws: '#4b3022' },
  fox: { len: 0.5, h: 0.23, leg: 0.2, lw: 0.065, col: '#c8692f', belly: '#efe0c2', head: 0.135, snout: 0.12, neck: 0.12, ear: 'point', tail: 'touffe', paws: '#3a2621' },
  rat: { len: 0.4, h: 0.23, leg: 0.07, lw: 0.06, col: '#75655a', belly: '#a08d7c', head: 0.12, snout: 0.1, neck: 0, ear: 'rond', tail: 'rat', eye: '#d8402c', hump: 0.05 },
  lynx: { len: 0.62, h: 0.3, leg: 0.32, lw: 0.1, col: '#b98a54', belly: '#efe2c6', head: 0.17, snout: 0.05, neck: 0.16, ear: 'point', tail: 'courte', eye: '#d8c23a', paws: '#8a6238', extra(c, x, y) {
    for (const d of [-0.07, 0.01]) ln(c, [x + d, y - 0.27, x + d - 0.03, y - 0.38], 0.03, '#2a1c19'); poly(c, [x - 0.1, y + 0.06, x - 0.13, y + 0.25, x + 0.03, y + 0.13], '#efe2c6', 0.7); // pinceaux aux oreilles, favoris
    for (const [dx, dy] of [[-0.62, 0.2], [-0.5, 0.13], [-0.4, 0.23], [-0.28, 0.15], [-0.55, 0.3], [-0.2, 0.26]]) ell(c, x + dx, y + dy, 0.028, 0.022, 'rgba(60,36,24,.75)', 0); } },
  bull: { len: 1.0, h: 0.58, leg: 0.32, lw: 0.14, col: '#7a4a2e', belly: '#94684a', head: 0.22, snout: 0.14, neck: 0.02, ear: 'rond', tail: 'rat', hump: 0.16, paws: '#241a18', extra(c, x, y) {
    for (const [d, col] of [[0.1, '#b8ab8a'], [-0.04, '#efe6cc']] as const) limb(c, [x + d, y - 0.17, x + d + 0.12, y - 0.21, x + d + 0.19, y - 0.28, x + d + 0.2, y - 0.38], 0.055, col, 0.8); c.beginPath(); c.arc(x + 0.31, y + 0.12, 0.05, 0, TAU); c.lineWidth = 0.025; c.strokeStyle = '#d9ad4e'; c.stroke(); } }, // cornes, anneau
  spiritwolf: { len: 0.82, h: 0.36, leg: 0.36, lw: 0.095, col: '#8fd0d6', belly: '#e2fbf4', head: 0.18, snout: 0.18, neck: 0.22, ear: 'point', tail: 'touffe', mane: '#5aa6b8', eye: '#ffffff' },
};
export function quad(c: Ctx, q: Quad, anim: string, f: number, t?: string) {
  const col = t ? mix(q.col, t, 0.55) : q.col, belly = t ? mix(q.belly, t, 0.3) : q.belly, dark = shade(col, -0.2);
  const w = anim === 'walk', ph = f * TAU, lunge = anim === 'attack' ? Math.sin(clamp(f * 1.1, 0, 1) * Math.PI) : 0, br = anim === 'idle' ? Math.sin(ph) * 0.012 : 0;
  const hop = q.ear === 'long' && w ? Math.abs(Math.sin(ph)) * 0.16 : w ? Math.abs(Math.sin(ph)) * 0.03 : 0;
  c.save();
  if (anim === 'dead' && q === quads.deer) { const k = smooth(f * 1.8); c.transform(1, 0, 0.75 * k, 1 - 0.62 * k, 0, 0); } // s'affaisse sur le flanc
  else if (anim === 'dead') { const k = smooth(f * 1.8); c.translate(0, -q.lw * k * 0.5); c.scale(1, 1 - 2 * k * 0.98 > 0 ? 1 - 1.96 * k : 1 - 1.96 * k); c.translate(0, k * (q.leg + q.h) * 0.96 + k * (q.neck * 0.95)); }
  if (anim === 'hurt') c.rotate(-0.09);
  c.translate(lunge * 0.22, -hop - lunge * 0.05);
  const by = -q.leg - q.h / 2 + br, L = q.len / 2, leg = (x: number, p: number, far: boolean) => { const s = w ? Math.sin(ph + p) : lunge * (x > 0 ? 0.9 : -0.6), up = w ? Math.max(0, Math.cos(ph + p)) * q.leg * 0.25 : 0, fx = x + s * q.leg * 0.45; limb(c, [x, by + q.h * 0.15, x + (x > 0 ? 0.01 : -0.03), by + q.h * 0.4, fx, hop - up - q.lw * 0.4], q.lw, far ? dark : col); limb(c, [fx, hop - up - q.lw * 0.45, fx + q.lw * 0.45, hop - up - q.lw * 0.45], q.lw * 0.9, q.paws ?? (far ? dark : col), q.paws ? 0.6 : 0); };
  leg(-L * 0.68, Math.PI, true); leg(L * 0.72, 0, true);
  // queue
  const wag = Math.sin(ph) * (w ? 0.05 : 0.025), tx = -L * 0.98, ty = by - q.h * 0.15;
  if (q.tail === 'touffe') blob(c, [tx + 0.08, ty - 0.05, tx - 0.18, ty - 0.03 + wag, tx - 0.4 * (q.len + 0.25), ty + 0.12 + wag, tx - 0.36 * (q.len + 0.2), ty + 0.24 + wag, tx - 0.12, ty + 0.14, tx + 0.06, ty + 0.1], q.mane ?? col); else if (q.tail === 'courte') ell(c, tx, ty, q.h * 0.2, q.h * 0.17, belly); else limb(c, [tx + 0.03, ty + 0.05, tx - 0.14, ty + 0.12 + wag, tx - (q.lw < 0.08 ? 0.3 : 0.12), ty + 0.02 + wag], 0.035, q.lw < 0.08 ? '#c09a8a' : dark);
  if (q.tail === 'touffe' && !q.mane) ell(c, tx - 0.35 * (q.len + 0.2), ty + 0.18 + wag, 0.06, 0.05, belly, 0);
  // tronc
  const hu = q.hump ?? 0; blob(c, [-L, by - q.h * 0.36, -L * 0.3, by - q.h * 0.56, L * 0.45, by - q.h * 0.58 - hu, L * 1.05, by - q.h * 0.28, L * 1.05, by + q.h * 0.3, L * 0.2, by + q.h * 0.56, -L * 0.6, by + q.h * 0.46, -L * 1.1, by + q.h * 0.22], col);
  blob(c, [-L * 0.7, by + q.h * 0.22, L * 0.2, by + q.h * 0.2, L * 0.9, by + q.h * 0.18, L * 0.5, by + q.h * 0.45, -L * 0.4, by + q.h * 0.42], belly, 0);
  if (q === quads.deer) for (const [x, y] of [[-0.2, -0.1], [-0.08, -0.05], [0.06, -0.1], [-0.27, 0]]) ell(c, x, by + y, 0.022, 0.022, '#ecd9b0', 0);
  if (q === quads.boar || q === quads.bear) for (let i = 0; i < 4; i++) ln(c, [-L * 0.5 + i * 0.16, by - q.h * 0.22 + (i % 2) * 0.09, -L * 0.5 + i * 0.16 - 0.05, by - q.h * 0.12 + (i % 2) * 0.09], 0.025, shade(col, -0.3));
  leg(-L * 0.62, 0, false); leg(L * 0.62, Math.PI, false);
  // tête
  const hx = L * 0.95 + q.head * 0.55 + lunge * 0.06, hy = by - q.h * 0.15 - q.neck + (w ? Math.sin(ph * 2) * 0.015 : br * 1.5), r = q.head;
  if (q.neck > 0.05) { blob(c, [L * 0.4, by - q.h * 0.42, hx - r * 0.7, hy - r * 0.3, hx + r * 0.3, hy + r * 0.6, L * 1.0, by + q.h * 0.18, L * 0.55, by + q.h * 0.2], col); }
  if (q.mane) blob(c, [-L * 0.1, by - q.h * 0.56 - hu * 0.6, L * 0.4, by - q.h * 0.86 - hu, hx - r * 0.2, hy - r * 1.02, hx - r * 0.5, hy + r * 0.3, L * 0.5, by - q.h * 0.3], q.mane, 0.8);
  const ear = (d: number, cc: string) => { if (q.ear === 'long') blob(c, [hx - r * 0.5 + d, hy - r * 0.6, hx - r * 0.9 + d, hy - r * 2, hx - r * 0.5 + d, hy - r * 2.7, hx - r * 0.05 + d, hy - r * 2, hx + r * 0.05 + d, hy - r * 0.6], cc); else if (q.ear === 'rond') ell(c, hx - r * 0.5 + d, hy - r * 0.8, r * 0.36, r * 0.38, cc); else poly(c, [hx - r * 0.75 + d, hy - r * 0.55, hx - r * 0.55 + d, hy - r * 1.6, hx + r * 0.05 + d, hy - r * 0.8], cc); };
  ear(r * 0.35, dark);
  const sn = q.snout, open = lunge * 0.09;
  if (open > 0.02) blob(c, [hx, hy + r * 0.2, hx + r * 0.7 + sn, hy + r * 0.55 + open, hx + r * 0.5, hy + r + open, hx - r * 0.2, hy + r * 0.8], '#8a2f2c');
  blob(c, [hx - r, hy - r * 0.35, hx - r * 0.2, hy - r * 1.05, hx + r * 0.65, hy - r * 0.6, hx + r * 0.8 + sn, hy + r * 0.05, hx + r * 0.7 + sn, hy + r * 0.62, hx + r * 0.1, hy + r * 0.95, hx - r * 0.9, hy + r * 0.6], col);
  blob(c, [hx + r * 0.3, hy + r * 0.3, hx + r * 0.7 + sn, hy + r * 0.25, hx + r * 0.65 + sn, hy + r * 0.56, hx + r * 0.1, hy + r * 0.82, hx - r * 0.3, hy + r * 0.6], belly, 0);
  ell(c, hx + r * 0.72 + sn, hy + r * 0.12, r * 0.2, r * 0.17, q === quads.boar ? '#c08a7a' : '#2a1c19', q === quads.boar ? 0.7 : 0);
  ear(0, col); if (q.ear === 'long') ln(c, [hx - r * 0.45, hy - r, hx - r * 0.45, hy - r * 2], 0.03, '#d9a79a');
  if (anim === 'dead') ln(c, [hx + r * 0.1, hy - r * 0.15, hx + r * 0.45, hy - r * 0.15], 0.03, INK); else { ell(c, hx + r * 0.28, hy - r * 0.18, Math.max(0.026, r * 0.17), Math.max(0.032, r * 0.2), q.eye ?? '#1f1513', q.eye ? 0.6 : 0); if (q.eye !== '#ffffff') ell(c, hx + r * 0.33, hy - r * 0.24, 0.012, 0.012, q.eye ? '#1f1513' : '#fff', 0); }
  q.extra?.(c, hx, hy, false); c.restore();
}

const LOOK = (skin: string, hair: string, cloth: string, cloth2: string, x: Partial<SpriteLook> = {}): SpriteLook => ({ skin, hair, cloth, cloth2, ...x });
const HUM: Partial<Record<CreatureSprite, { look: SpriteLook; o: HumanOpts }>> = {
  bandit: { look: LOOK('#d2a27a', '#3f2c22', '#6b5138', '#8a3a30', { hat: 'none' }), o: { weapon: { shape: 'waraxe', color: '#8f9498', color2: '#5f4029' }, mask: '#8a3a30' } },
  banditarcher: { look: LOOK('#c9976e', '#5a3a24', '#56613c', '#8a6b3c', { hat: 'hood' }), o: { weapon: { shape: 'bow', color: '#7a5232', color2: '#8a3a30' }, quiver: true } },
  banditchief: { look: LOOK('#c48e66', '#241a18', '#7d2f2a', '#d9ad4e', { beard: true }), o: { weapon: { shape: 'greatsword', color: '#a8b0b4', color2: '#5a3a2a' }, cape: '#3a2f45', bulk: 1.22, helmet: { shape: 'helmet', color: '#6a6f76', color2: '#d9ad4e' } } },
  spearman: { look: LOOK('#cf9d74', '#4a3022', '#7a6a48', '#4a5a3c', { beard: true }), o: { weapon: { shape: 'spear', color: '#a8b0b4', color2: '#6b4a30' }, helmet: { shape: 'helmet', color: '#7d7f80', color2: '#5a4a3a' }, legs: { shape: 'legs', color: '#5a4a3a' } } },
  mercenary: { look: LOOK('#c9976e', '#3a2a20', '#5a5f52', '#b08a3e'), o: { weapon: { shape: 'sword', color: '#c2cace', color2: '#4a3426' }, shield: { shape: 'shield', color: '#7a3a30', color2: '#c9a24a' }, helmet: { shape: 'helmet', color: '#8f979c', color2: '#6a4a30' }, torso: { shape: 'chest', color: '#6f7478', color2: '#7a3a30' }, bulk: 1.08 } },
  skeleton: { look: LOOK(DYE.os, DYE.os, '#5f5a4a', '#7d2f2a'), o: { kind: 'skeleton', weapon: { shape: 'sword', color: '#a39a86', color2: '#6b4a30' }, shield: { shape: 'shield', color: '#6d5a42', color2: '#54452f' }, eyes: '#7fe0e8' } },
  skeletonarcher: { look: LOOK(DYE.os, DYE.os, '#3f4c5a', '#8a6b3c', { hat: 'hood' }), o: { kind: 'skeleton', weapon: { shape: 'bow', color: '#8d8068', color2: '#54452f' }, eyes: '#f0a03a', quiver: true } },
  ghoul: { look: LOOK('#8b9a72', '#39352a', '#5a4a3a', '#3f362c'), o: { kind: 'ghoul', eyes: '#f2d24a' } },
  cultist: { look: LOOK('#3a2b33', '#241a22', '#4e2d4c', '#c0912f', { dress: true, hat: 'hood' }), o: { weapon: { shape: 'staff', color: '#4c3a30', color2: '#b13bd0' }, eyes: '#ff6a4a' } },
  knight: { look: LOOK('#2a1c19', '#2a1c19', '#59616c', '#d9ad4e'), o: { weapon: { shape: 'greatsword', color: '#b9c2c8', color2: '#3a2a35' }, torso: { shape: 'chest', color: '#59616c', color2: '#8a2f2c' }, legs: { shape: 'legs', color: '#474d57' }, boots: { shape: 'boots', color: '#3a3f48' }, cape: '#8a2f2c', greathelm: true, plume: '#a63a2e', eyes: '#ff9a4a', bulk: 1.18 } },
};
/** Sprites qui disposent des trois vues ; les autres sont de profil. */
export const isHumanoid = (s: CreatureSprite) => s in HUM;
/** Lévitation de l'ombre / translucidité. */
export const FLYERS: Partial<Record<CreatureSprite, number>> = { bat: 0.75, ghost: 0.15, wyvern: 0.35 };
export const CREATURE_BOX: Partial<Record<CreatureSprite, [number, number]>> = { deer: [2, 2.2], bear: [2.4, 1.8], bull: [2.6, 2], spearman: [3.2, 2.6], troll: [2.6, 2.6], golem: [2.6, 2.4], drac: [3.4, 2.6], wyvern: [3.8, 3], knight: [3.2, 2.6], banditchief: [3.2, 2.6] };

export function drawCreature(c: Ctx, s: CreatureSprite, view: View, anim: string, f: number, tint?: string) {
  const q = quads[s]; if (q) { if (s === 'spiritwolf') c.globalAlpha = 0.86; quad(c, q, anim, f, tint); c.globalAlpha = 1; return; }
  const h = HUM[s];
  if (h) { let l = h.look; if (tint) l = { ...l, cloth: mix(l.cloth, tint, 0.55), skin: s === 'ghoul' ? mix(l.skin, tint, 0.5) : l.skin }; const o = { ...h.o, view, anim, f }; if (tint && o.torso) o.torso = { ...o.torso, color: mix(o.torso.color, tint, 0.5) }; if (s === 'knight') { l = { ...l, cloth: tint ? mix('#59616c', tint, 0.4) : '#59616c' }; } drawHuman(c, l, o); return; }
  const T = (col: string, k = 0.55) => tint ? mix(col, tint, k) : col, ph = f * TAU, w = anim === 'walk', att = anim === 'attack' ? Math.sin(clamp(f, 0, 1) * Math.PI) : 0, dead = anim === 'dead' ? smooth(f * 1.7) : 0;
  c.save(); if (anim === 'hurt') c.rotate(-0.08);
  if (dead && s !== 'spider' && s !== 'snake' && s !== 'ghost' && s !== 'golem' && s !== 'drac' && s !== 'wyvern') { c.translate(-0.2 * dead, -0.1 * dead); c.rotate(-dead * 1.35); }
  if (dead && (s === 'drac' || s === 'wyvern')) { c.translate(0, s === 'wyvern' ? 0.12 * dead : 0); c.transform(1, 0, -0.35 * dead, 1 - 0.55 * dead, 0, 0); }
  OTHER[s]?.(c, T, { ph, w, att, dead, f, anim }); c.restore();
}
interface P { ph: number; w: boolean; att: number; dead: number; f: number; anim: string }
const OTHER: Partial<Record<CreatureSprite, (c: Ctx, T: (c: string, k?: number) => string, p: P) => void>> = {
  chicken(c, T, { ph, w, att }) {
    const col = T('#ede2c6'), s = w ? Math.sin(ph) : 0; for (const d of [-1, 1]) limb(c, [0.02, -0.18, 0.03 + d * s * 0.07, -0.02, 0.09 + d * s * 0.07, -0.02], 0.028, '#d99a3a', 0.7);
    blob(c, [-0.3, -0.48, -0.16, -0.38, 0.05, -0.38, 0.2, -0.3, 0.13, -0.13, -0.08, -0.11, -0.22, -0.22], col); blob(c, [-0.14, -0.33, 0.06, -0.32, 0.03, -0.19, -0.12, -0.2], shade(col, -0.16), 0.8); poly(c, [-0.26, -0.45, -0.32, -0.36, -0.2, -0.34], T('#8a5a3a'), 0.6);
    const hy = -0.5 + att * 0.14 + (w ? Math.abs(s) * 0.03 : 0), hx = 0.17 + att * 0.1; blob(c, [0.05, -0.36, hx - 0.06, hy - 0.04, hx + 0.05, hy, 0.2, -0.28], col); ell(c, hx, hy, 0.085, 0.085, col); blob(c, [hx - 0.05, hy - 0.06, hx - 0.03, hy - 0.15, hx + 0.04, hy - 0.14, hx + 0.06, hy - 0.06], DYE.garance, 0.7); poly(c, [hx + 0.07, hy - 0.02, hx + 0.16, hy + 0.02, hx + 0.07, hy + 0.05], '#e0a43a', 0.7); ell(c, hx + 0.06, hy + 0.09, 0.025, 0.04, DYE.garance, 0.5); ell(c, hx + 0.025, hy - 0.015, 0.018, 0.02, INK, 0);
  },
  bat(c, T, { ph, att, dead }) {
    const col = T('#54465c'), y = -0.85 + Math.sin(ph) * 0.05 + att * 0.3 + dead * 0.6, a = Math.sin(ph * 2) * 0.22;
    for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * 0.06, y - 0.05); c.quadraticCurveTo(s * 0.25, y - 0.24 - a, s * 0.52, y - 0.1 - a); c.quadraticCurveTo(s * 0.44, y + 0.02 - a * 0.4, s * 0.43, y + 0.13 - a * 0.4); c.quadraticCurveTo(s * 0.33, y + 0.02, s * 0.27, y + 0.14); c.quadraticCurveTo(s * 0.2, y + 0.04, s * 0.07, y + 0.1); c.closePath(); c.fillStyle = shade(col, 0.12); c.fill(); ink(c); ln(c, [s * 0.08, y - 0.04, s * 0.3, y - 0.12 - a, s * 0.42, y + 0.1 - a * 0.4], 0.02, shade(col, -0.35)); }
    ell(c, 0, y + 0.03, 0.115, 0.15, col); for (const s of [-1, 1]) poly(c, [s * 0.02, y - 0.08, s * 0.1, y - 0.24, s * 0.11, y - 0.04], col); for (const s of [-1, 1]) { ell(c, s * 0.045, y - 0.02, 0.025, 0.028, '#f0c040', 0); poly(c, [s * 0.05, y + 0.06, s * 0.02, y + 0.06, s * 0.035, y + 0.12], '#fff6dc', 0); }
  },
  spider(c, T, { ph, w, att, dead }) {
    const col = T('#4a3a3c'), y = -0.26 + dead * 0.1, curl = dead * 0.8; for (const far of [true, false]) for (let i = 0; i < 4; i++) { const x0 = -0.04 + i * 0.08, sp = -0.42 + i * 0.29, s = w ? Math.sin(ph + i * 1.6 + (far ? Math.PI : 0)) * 0.08 : 0, gy = far ? -0.12 : 0.02; limb(c, [x0, y, (x0 + sp) * 0.6, y - 0.3 + (far ? -0.02 : 0.05) + curl * 0.2, sp * (1 - curl * 0.6) + s + att * (i > 2 ? 0.12 : 0), gy - Math.max(0, s) * 0.5 - att * (i > 2 ? 0.25 : 0)], 0.045, far ? shade(col, -0.2) : col, 0.75); }
    ell(c, -0.24, y - 0.09, 0.25, 0.2, col); blob(c, [-0.3, y - 0.26, -0.2, y - 0.2, -0.26, y - 0.1, -0.18, y - 0.02, -0.34, y - 0.02, -0.32, y - 0.12, -0.38, y - 0.2], T('#c0563a', 0.35), 0); ell(c, 0.08, y - 0.02, 0.15, 0.125, shade(col, 0.1)); for (const [ex, ey, r] of [[0.15, -0.06, 0.028], [0.1, -0.09, 0.02], [0.19, -0.02, 0.02], [0.05, -0.07, 0.016]]) ell(c, ex, y + ey, r, r, '#f05a3a', 0); limb(c, [0.19, y + 0.04, 0.22, y + 0.13], 0.035, '#d8c8a0', 0.6);
  },
  snake(c, T, { ph, w, att, dead }) {
    const col = T('#6f8a3c'), p: number[] = [], N = 16; for (let i = 0; i <= N; i++) { const k = i / N; p.push(-0.5 + k * 0.72, -0.07 + Math.sin(k * 9 + (w ? ph : Math.sin(ph) * 0.4)) * 0.07 * (1 - k * 0.3)); }
    const n = p.length, hx = 0.32 + att * 0.3, hy = dead ? -0.06 : -0.36 + att * 0.16 + Math.sin(ph) * 0.02; limb(c, [p[0] - 0.12, p[1], ...p], 0.075, col); limb(c, p.slice(8), 0.12, col); limb(c, [p[n - 2], p[n - 1], p[n - 2] + 0.12, -0.2, hx - 0.05, hy], 0.12, col); ln(c, p.slice(4), 0.035, T('#c9b45a', 0.3)); ln(c, [p[n - 2], p[n - 1], p[n - 2] + 0.12, -0.2, hx - 0.05, hy], 0.035, T('#c9b45a', 0.3));
    ell(c, hx + 0.02, hy, 0.12, 0.08, col); if (!dead) { ln(c, [hx + 0.13, hy + 0.02, hx + 0.23, hy + 0.02], 0.02, DYE.garance); ln(c, [hx + 0.2, hy + 0.02, hx + 0.25, hy - 0.02], 0.016, DYE.garance); } ell(c, hx + 0.05, hy - 0.025, 0.022, 0.026, '#f2d24a', 0.5);
  },
  ghost(c, T, { ph, att, dead }) {
    c.globalAlpha = 0.82 * (1 - dead * 0.8); const col = T('#cfe0dc', 0.4), y = -0.16 + Math.sin(ph) * 0.05 - dead * 0.4, p: number[] = [-0.3, y - 0.6, -0.26, y - 1.0, 0, y - 1.2, 0.26, y - 1.0, 0.3, y - 0.6, 0.34, y - 0.1]; for (let i = 0; i < 5; i++) p.push(0.24 - i * 0.12, y + (i % 2 ? -0.14 : 0.06) + Math.sin(ph + i) * 0.03); p.push(-0.34, y - 0.1); blob(c, p, col); blob(c, [-0.24, y - 0.6, -0.2, y - 0.95, -0.08, y - 1.05, -0.14, y - 0.5, -0.2, y - 0.15], shade(col, 0.6), 0);
    limb(c, [0.18, y - 0.66, 0.34 + att * 0.1, y - 0.62 - att * 0.15, 0.4 + att * 0.15, y - 0.5 - att * 0.3], 0.11, col); limb(c, [-0.05, y - 0.62, 0.12, y - 0.52, 0.22 + att * 0.2, y - 0.5 - att * 0.2], 0.11, col); for (const x of [-0.02, 0.17]) ell(c, x, y - 0.86, 0.055, 0.085, '#24303a', 0); ell(c, 0.08, y - 0.7, 0.045, 0.05 + att * 0.07, '#24303a', 0); for (const x of [-0.02, 0.17]) ell(c, x, y - 0.85, 0.02, 0.025, '#9ff0ff', 0);
  },
  troll(c, T, { ph, w, att, dead }) {
    const col = T('#6f8068'), s = w ? Math.sin(ph) : 0, b = w ? Math.abs(s) * 0.05 : Math.sin(ph) * 0.015, d = shade(col, -0.2); limb(c, [-0.05, -0.55, -0.12 - s * 0.2, -0.12], 0.26, d); box(c, -0.26 - s * 0.2, -0.16, 0.4, 0.16, d, 1, 0.06); limb(c, [0.1, -0.55, 0.12 + s * 0.2, -0.12], 0.27, col); box(c, 0 + s * 0.2, -0.17, 0.42, 0.17, col, 1, 0.06);
    limb(c, [0.2, -1.25 - b, 0.55, -1.0, 0.5 + att * 0.2, -0.6 - att * 0.4], 0.22, d); blob(c, [-0.5, -1.2 - b, -0.2, -1.6 - b, 0.3, -1.5 - b, 0.5, -1.1 - b, 0.44, -0.6, 0.1, -0.36, -0.35, -0.45, -0.52, -0.8], col); blob(c, [0, -1.15, 0.36, -1.1, 0.36, -0.65, 0.1, -0.5, -0.1, -0.7], shade(col, 0.22), 0); blob(c, [-0.4, -0.62, 0.1, -0.52, 0.45, -0.62, 0.35, -0.3, 0.1, -0.22, -0.2, -0.3], '#6b4a33'); for (const [x, y, r] of [[-0.3, -1.3, 0.09], [-0.12, -1.45, 0.07], [-0.38, -1.05, 0.07]]) ell(c, x, y - b, r, r * 0.75, '#4c6238', 0);
    blob(c, [0.18, -1.45 - b, 0.3, -1.66 - b, 0.55, -1.62 - b, 0.66, -1.38 - b, 0.56, -1.16 - b, 0.26, -1.18 - b], col); blob(c, [0.56, -1.44 - b, 0.76, -1.36 - b, 0.72, -1.24 - b, 0.56, -1.3 - b], shade(col, 0.15)); poly(c, [0.24, -1.42 - b, 0.06, -1.55 - b, 0.26, -1.55 - b], d); ell(c, 0.48, -1.45 - b, 0.045, 0.045, '#f2c640', 0.7); ell(c, 0.5, -1.45 - b, 0.018, 0.02, INK, 0); ln(c, [0.4, -1.55 - b, 0.56, -1.5 - b], 0.045, INK); limb(c, [0.58, -1.18 - b, 0.6, -1.3 - b], 0.04, '#efe6cc', 0.6); ln(c, [0.4, -1.2 - b, 0.62, -1.19 - b], 0.03, INK);
    const a = -0.5 + att * 2.0, hx = 0.08 + Math.sin(0.4 + att * 1.3) * 0.62, hy = -1.15 + Math.cos(0.4 + att * 1.3) * 0.62 - b; c.save(); c.translate(hx, hy); c.rotate(a); blob(c, [-0.06, 0.14, 0.06, 0.14, 0.17, -0.7, 0.08, -0.95, -0.12, -0.93, -0.17, -0.65], '#7a5232'); for (const [x, y] of [[-0.14, -0.7], [0.15, -0.75], [0.02, -0.85]]) poly(c, [x - 0.03, y, x + (x < 0 ? -0.1 : 0.1), y - 0.05, x + 0.03, y + 0.05], DYE.fer, 0.7); c.restore(); limb(c, [-0.12, -1.25 - b, (hx - 0.12) / 2 - 0.12, (hy - 1.25) / 2, hx, hy], 0.24, col); ell(c, hx, hy, 0.14, 0.13, col); void dead;
  },
  golem(c, T, { ph, w, att, dead }) {
    const col = T('#8d877a'), s = w ? Math.sin(ph) : 0, b = Math.sin(ph) * 0.02, d = shade(col, -0.22), l = shade(col, 0.22), g = tint2(T); const rk = (x: number, y: number, rx: number, ry: number, f: string) => { poly(c, [x - rx, y - ry * 0.3, x - rx * 0.5, y - ry, x + rx * 0.6, y - ry * 0.9, x + rx, y - ry * 0.1, x + rx * 0.7, y + ry * 0.9, x - rx * 0.6, y + ry], f); poly(c, [x - rx * 0.7, y - ry * 0.35, x - rx * 0.4, y - ry * 0.8, x + rx * 0.4, y - ry * 0.7, x, y - ry * 0.25], shade(f, 0.25), 0); };
    const k = 1 - dead * 0.8; c.scale(1 + dead * 0.2, k); rk(-0.22 - s * 0.12, -0.2 - Math.max(0, -s) * 0.08, 0.2, 0.22, d); rk(0.24 + s * 0.12, -0.2 - Math.max(0, s) * 0.08, 0.22, 0.22, col); rk(0.5 + att * 0.1, -0.95 + b - att * 0.3, 0.17, 0.24, d); rk(0.0, -0.85 + b, 0.5, 0.48, col); for (const p of [[-0.2, -1.05, -0.05, -0.85, -0.14, -0.62], [0.1, -0.95, 0.2, -0.75, 0.05, -0.55]]) ln(c, p.map((v, i) => i % 2 ? v + b : v), 0.05, g); ell(c, 0.04, -0.86 + b, 0.1, 0.1, g, 0.8); ell(c, 0.04, -0.86 + b, 0.05, 0.05, '#fff6d0', 0); rk(0.14, -1.42 + b, 0.2, 0.17, l); for (const x of [0.1, 0.24]) box(c, x, -1.44 + b, 0.07, 0.05, g, 0.5); blob(c, [-0.42, -1.2 + b, -0.2, -1.36 + b, 0, -1.26 + b, -0.15, -1.16 + b], '#5c7a3a', 0.8); const ax = -0.5 + att * 0.95, ay = -0.98 + b - Math.sin(att * Math.PI) * 0.3; rk(-0.46 + att * 0.3, -1.05 + b, 0.19, 0.19, col); rk(ax, ay + 0.42, 0.24, 0.26, l);
  },
  drac(c, T, { ph, w, att }) { // le Drac : dragon des eaux, long corps ondulant
    const col = T('#3f7a72'), be = T('#d9cf9a', 0.25), p: number[] = [], N = 14; for (let i = 0; i <= N; i++) { const k = i / N; p.push(-1.35 + k * 1.75, -0.24 - Math.max(0, Math.sin(k * 8.2 + (w ? ph : Math.sin(ph) * 0.35))) * 0.42 * (0.4 + k * 0.6)); }
    for (let i = 1; i < N; i++) { const x = p[i * 2], y = p[i * 2 + 1], r = 0.1 + i / N * 0.15; poly(c, [x - 0.11, y - r * 0.8, x - 0.03, y - r - 0.2, x + 0.1, y - r * 0.8], T('#c98f3a', 0.3), 0.8); } poly(c, [p[0] + 0.05, p[1], p[0] - 0.22, p[1] - 0.24, p[0] - 0.1, p[1], p[0] - 0.24, p[1] + 0.16], T('#c98f3a', 0.3));
    for (let i = 0; i <= N; i++) { const r = 0.1 + i / N * 0.17; ell(c, p[i * 2], p[i * 2 + 1], r, r, col, 1.2); } for (let i = 0; i <= N; i++) { const r = 0.1 + i / N * 0.17; ell(c, p[i * 2], p[i * 2 + 1], r * 0.97, r * 0.97, col, 0); ell(c, p[i * 2], p[i * 2 + 1] + r * 0.45, r * 0.7, r * 0.4, be, 0); ln(c, [p[i * 2] - r * 0.3, p[i * 2 + 1] - r * 0.5, p[i * 2] + r * 0.4, p[i * 2 + 1] - r * 0.3], 0.03, shade(col, 0.3)); }
    limb(c, [0.2, -0.22, 0.32, -0.12, 0.45, -0.05], 0.13, col); for (const d of [0, 0.07, 0.13]) poly(c, [0.44 + d, -0.09, 0.54 + d, -0.02, 0.42 + d, 0], DYE.os, 0.5); const hx = 0.72 + att * 0.3, hy = -1.12 + Math.sin(ph) * 0.03 + att * 0.42; limb(c, [0.38, -0.42, 0.66, -0.6, hx - 0.12, hy + 0.04], 0.42, col); ln(c, [0.5, -0.32, 0.8, -0.56, hx - 0.02, hy + 0.12], 0.13, be); for (const k of [0.25, 0.55, 0.85]) { const x = 0.36 + (hx - 0.5) * k * 0.7, y = -0.58 + (hy + 0.42) * k * 0.9; poly(c, [x - 0.12, y, x - 0.25, y - 0.18, x - 0.02, y - 0.16], T('#c98f3a', 0.3), 0.8); }
    dracoHead(c, hx, hy, col, be, att, T('#c98f3a', 0.3));
  },
  wyvern(c, T, { ph, att, w }) {
    const col = T('#8a3f36'), be = T('#dcb878', 0.25), fl = Math.sin(ph) * (w ? 0.32 : 0.2), y = -0.75 + Math.sin(ph) * -0.06; const wing = (sx: number, far: boolean) => { const cc = far ? shade(col, -0.28) : shade(col, -0.08), tx = sx - 0.75, ty = y - 0.95 - fl; c.beginPath(); c.moveTo(sx, y - 0.15); c.quadraticCurveTo(sx - 0.1, y - 0.75 - fl * 0.6, tx + 0.35, ty); c.lineTo(tx - 0.35, ty + 0.35); c.quadraticCurveTo(tx + 0.02, ty + 0.42, tx - 0.12, ty + 0.75 + fl * 0.4); c.quadraticCurveTo(tx + 0.22, ty + 0.6, sx - 0.42, y + 0.1); c.quadraticCurveTo(sx - 0.2, y - 0.1, sx, y - 0.02); c.closePath(); c.fillStyle = mix(cc, be, 0.3); c.fill(); ink(c); limb(c, [sx, y - 0.12, sx - 0.1, y - 0.72 - fl * 0.6, tx + 0.35, ty], 0.07, cc); ln(c, [tx + 0.33, ty + 0.03, tx - 0.1, ty + 0.72 + fl * 0.4], 0.035, cc); ln(c, [tx + 0.33, ty + 0.03, sx - 0.42, y + 0.06], 0.035, cc); };
    wing(0.32, true); limb(c, [-0.3, y + 0.1, -0.85, y + 0.28, -1.25, y - 0.05 + fl * 0.2], 0.15, col); poly(c, [-1.2, y - 0.14 + fl * 0.2, -1.52, y - 0.22 + fl * 0.2, -1.28, y + 0.08 + fl * 0.2], DYE.os); for (const x of [-0.1, 0.15]) { limb(c, [x, y + 0.2, x - 0.05, y + 0.45, x + 0.08, y + 0.55], 0.11, x < 0 ? shade(col, -0.2) : col); for (const d of [0, 0.08]) poly(c, [x + 0.05 + d, y + 0.52, x + 0.14 + d, y + 0.64, x + 0.02 + d, y + 0.62], DYE.os, 0.5); }
    blob(c, [-0.5, y + 0.02, -0.2, y - 0.26, 0.3, y - 0.3, 0.55, y - 0.05, 0.4, y + 0.26, 0, y + 0.34, -0.35, y + 0.24], col); blob(c, [-0.2, y + 0.16, 0.25, y + 0.1, 0.46, y, 0.36, y + 0.2, 0, y + 0.29], be, 0); wing(0.14, false); const hx = 0.88 + att * 0.22, hy = y - 0.42 + att * 0.32; limb(c, [0.38, y - 0.08, 0.6, y - 0.06, hx - 0.12, hy + 0.02], 0.24, col); ln(c, [0.45, y + 0.02, 0.68, y, hx - 0.06, hy + 0.09], 0.08, be); dracoHead(c, hx, hy, col, be, att, DYE.os, 0.82);
  },
};
const tint2 = (T: (c: string, k?: number) => string) => T('#e8a23a', 0.35);
export function dracoHead(c: Ctx, x: number, y: number, col: string, be: string, att: number, horn: string, k = 1) {
  c.save(); c.translate(x, y); c.scale(k, k); const o = 0.05 + att * 0.17; for (const d of [0.05, -0.05]) limb(c, [-0.1 + d, -0.14, -0.3 + d, -0.24, -0.38 + d, -0.42], 0.06, horn, 0.8);
  blob(c, [-0.1, 0.1, 0.3, 0.08 + o, 0.42, 0.16 + o, 0.2, 0.24 + o, -0.12, 0.22], shade(col, -0.12)); if (o > 0.1) blob(c, [0, 0.08, 0.36, 0.06, 0.34, 0.12 + o * 0.8, 0.02, 0.17], '#8a2430', 0);
  blob(c, [-0.24, -0.02, -0.1, -0.2, 0.12, -0.17, 0.4, -0.08, 0.5, 0.02, 0.42, 0.12, 0.1, 0.12, -0.18, 0.16], col); for (const q of [0.2, 0.31, 0.41]) poly(c, [q - 0.025, 0.1, q + 0.025, 0.09, q, 0.17], '#fff6dc', 0.4); ell(c, 0.43, -0.015, 0.02, 0.016, INK, 0); ell(c, 0.08, -0.07, 0.05, 0.045, '#f6d04a', 0.7); ln(c, [0.085, -0.1, 0.085, -0.04], 0.022, INK); ln(c, [0, -0.15, 0.16, -0.12], 0.04, shade(col, -0.4)); poly(c, [-0.16, 0.1, -0.34, 0.22, -0.2, 0.0], be, 0.8); c.restore();
}
export const ALL_CREATURES: CreatureSprite[] = ['rabbit', 'deer', 'boar', 'wolf', 'bear', 'fox', 'chicken', 'rat', 'bat', 'spider', 'snake', 'bandit', 'banditarcher', 'banditchief', 'skeleton', 'skeletonarcher', 'ghost', 'ghoul', 'troll', 'golem', 'cultist', 'drac', 'wyvern', 'spiritwolf', 'knight', 'lynx', 'bull', 'spearman', 'mercenary'];
