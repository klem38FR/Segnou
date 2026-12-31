/** Humains (joueur, PNJ, villageois, brigands, squelettes...) en trois vues : face, dos, profil droit (miroir pour la gauche). */
import type { IconSpec, SpriteLook } from '../core/types';
import { drawHeld, drawShieldShape } from './icons';
import { Ctx, DYE, INK, blob, box, clamp, ell, ink, lerp, limb, lineW, ln, mix, poly, setLine, shade, smooth, TAU } from './util';

export type View = 'front' | 'back' | 'side';
export interface HumanOpts {
  view?: View; anim?: string; f?: number /* phase 0..1 de l'anim */; weapon?: IconSpec; shield?: IconSpec; off?: IconSpec /* arme en main 2 */; swing?: 1 | 2; helmet?: IconSpec; torso?: IconSpec; legs?: IconSpec; boots?: IconSpec; pack?: IconSpec /* sac dans le dos */;
  kind?: 'human' | 'skeleton' | 'ghoul'; cape?: string; blocking?: boolean; eyes?: string; mask?: string; bulk?: number; quiver?: boolean; plume?: string; greathelm?: boolean; art?: HumanArt;
}
/** Parure propre à un personnage : dessinée dans le repère du corps, pied en (0,0). */
export interface Pose { side: boolean; back: boolean; anim: string; ph: number /* 0..2 pi */; walk: number; att: number }
export interface HumanArt {
  dos?: (c: Ctx, p: Pose) => void /* derrière le corps, ou par-dessus vu de dos */; corps?: (c: Ctx, p: Pose) => void /* sur le tronc, sous les bras */;
  tete?: (c: Ctx, p: Pose) => void /* remplace la tête ; repère : centre du crâne */; coiffe?: (c: Ctx, p: Pose) => void /* par-dessus la tête ordinaire */;
  arme?: (c: Ctx, p: Pose) => void /* remplace l'arme ; repère : la main, pointe vers le haut */; devant?: (c: Ctx, p: Pose) => void;
}
export function viewOf(dir: number): { view: View; flip: boolean } {
  const cx = Math.cos(dir), cy = Math.sin(dir);
  if (Math.abs(cx) >= Math.abs(cy) * 0.9) return { view: 'side', flip: cx < 0 };
  return { view: cy > 0 ? 'front' : 'back', flip: false };
}
/** Corpulence : largeur du corps, du visage, puis écart des mains. */
const BUILD = { thin: [0.76, 0.93, 0.9], fat: [1.32, 1.08, 1.2] } as const;
const SHOOT = new Set(['bow', 'crossbow', 'handbow']), THRUST = new Set(['spear', 'fishingrod']), CAST = new Set(['staff', 'wand', 'tome']);

/** Pied en (0,0), 1 unité = 1 tuile, hauteur ~1,45. */
export function drawHuman(c: Ctx, L: SpriteLook, o: HumanOpts = {}) {
  const view = o.view ?? 'front', anim = o.anim ?? 'idle', f = o.f ?? 0, side = view === 'side', back = view === 'back';
  const bone = o.kind === 'skeleton', ghoul = o.kind === 'ghoul', bulk = o.bulk ?? (L.build ? BUILD[L.build][0] : 1);
  const walk = anim === 'walk' ? Math.sin(f * TAU) : 0, att = anim === 'attack', hurt = anim === 'hurt';
  if (anim === 'roll') o = { ...o, weapon: undefined, shield: undefined, off: undefined }; // l'arme reste contre soi
  const bob = anim === 'walk' ? Math.abs(walk) * 0.045 : anim === 'idle' ? Math.sin(f * TAU) * 0.012 : 0;
  c.save();
  if (anim === 'dead') { const k = smooth(f * 1.6); c.translate(side ? -0.35 * k : 0.35 * k, -0.12 * k); c.rotate((side ? -1 : 1) * k * 1.5); }
  if (anim === 'roll') { const k = 1 - Math.sin(f * Math.PI) * 0.34; c.translate(0, -0.5); c.rotate(f * TAU); c.scale(k * 1.08, k * 0.86); c.translate(0, 0.62); } // corps ramassé, un tour vers l'avant
  if (hurt) { c.translate(side ? -0.05 : 0, 0); c.rotate(side ? -0.12 : 0.08); }
  if (att && side) c.translate(Math.sin(f * Math.PI) * 0.09, 0);
  if (ghoul && side) c.rotate(0.1);
  const robed = !!(L.dress || o.torso?.shape === 'robe');
  const cloth = o.torso ? o.torso.color : L.cloth, trim = o.torso ? (o.torso.color2 ?? L.cloth2) : L.cloth2, metal = o.torso?.shape === 'chest';
  const legCol = o.legs ? o.legs.color : robed ? cloth : bone ? DYE.os : ghoul ? '#4c4438' : L.cloth2, bootCol = o.boots ? o.boots.color : bone ? DYE.os : ghoul ? L.skin : '#5a3d2b';
  const skin = L.skin, sw = 0.5 * bulk, art = o.art, P: Pose = { side, back, anim, ph: f * TAU, walk, att: att ? Math.sin(f * Math.PI) : 0 };

  // cape, carquois et arme de dos passent derrière
  const hand = armPose(view, f, anim, o, walk); if (L.build && !side) { hand.rx *= BUILD[L.build][2]; hand.lx *= BUILD[L.build][2]; }
  const weapon = () => { if (!o.weapon) return; c.save(); c.translate(hand.rx, hand.ry - bob); c.rotate(hand.w); const s = hand.squash; c.scale(s, 1); if (art?.arme) art.arme(c, P); else drawHeld(c, o.weapon, f * 2); c.restore(); };
  const cape = () => { if (!o.cape) return; const s = walk * 0.05; if (side) blob(c, [-0.02, -0.96, -0.2, -0.86, -0.34 - Math.abs(s), -0.2 + s, -0.12, -0.12, 0.04, -0.4], o.cape); else blob(c, [-0.2, -0.95, 0.2, -0.95, 0.33 + s, -0.1, 0, -0.05, -0.33 + s, -0.1], o.cape); };
  if (!back) { cape(); art?.dos?.(c, P); }
  // sac : dans le dos ; de face, seuls ses bords et ses bretelles se voient
  const pack = () => { const s = o.pack; if (!s) return; const k = s.form === 2 ? 1.22 : s.form === 1 ? 0.92 : 1, a = s.color, b = s.color2 ?? DYE.laiton; c.save(); c.translate(side ? -0.24 : 0, -0.7 - bob); c.scale(k, k);
    if (side) { blob(c, [0.08, -0.22, -0.08, -0.24, -0.17, -0.06, -0.15, 0.2, 0.08, 0.22], a); blob(c, [0.08, -0.23, -0.08, -0.25, -0.18, -0.06, -0.06, 0.0, 0.08, -0.02], shade(a, 0.16)); ln(c, [-0.1, -0.03, -0.1, 0.06], 0.035, b); }
    else { blob(c, [-0.24, -0.12, -0.18, -0.24, 0.18, -0.24, 0.24, -0.12, 0.25, 0.2, 0.16, 0.26, -0.16, 0.26, -0.25, 0.2], a); if (back) { blob(c, [-0.24, -0.1, -0.18, -0.25, 0.18, -0.25, 0.24, -0.1, 0.1, 0.02, -0.1, 0.02], shade(a, 0.16)); box(c, -0.13, 0.08, 0.26, 0.13, shade(a, -0.15), 0.8, 0.03); ln(c, [0, -0.04, 0, 0.08], 0.045, b); } }
    if (s.form === 2) limb(c, side ? [-0.02, -0.27, -0.06, -0.27] : [-0.23, -0.27, 0.23, -0.27], side ? 0.15 : 0.12, shade(a, 0.3)); c.restore(); };
  if (!back) pack();
  if (o.quiver && !back) { limb(c, [-0.16, -0.95, -0.02, -0.6], 0.13, '#6d4a30'); for (const d of [0, 0.06]) poly(c, [-0.2 + d, -1.08, -0.14 + d, -1.1, -0.13 + d, -0.97], '#ece2c8', 0.7); }
  const second = () => { if (!o.off) return; c.save(); c.translate(hand.lx, hand.ly - bob); c.rotate(hand.ow); drawHeld(c, o.off, f * 2); c.restore(); };
  if (back) { second(); weapon(); }

  // jambes
  const leg = (x: number, sgn: number) => {
    const s = walk * sgn, w = bone ? 0.07 : 0.17 * bulk;
    if (side) { const fx = x + s * 0.19, fy = -Math.max(0, -s * Math.cos(f * TAU) * 0 + (s > 0 ? 0.04 : 0)); limb(c, [x * 0.4, -0.46, fx, fy - 0.1], w, sgn < 0 ? shade(legCol, -0.18) : legCol); box(c, fx - 0.08, fy - 0.15, bone ? 0.17 : 0.24, 0.15, sgn < 0 ? shade(bootCol, -0.18) : bootCol, 1, 0.05); }
    else { const fy = s > 0 ? -0.09 * s : 0; limb(c, [x, -0.46, x, fy - 0.12], w, legCol); box(c, x - (bone ? 0.07 : 0.1), fy - 0.17, bone ? 0.14 : 0.2, 0.17, bootCol, 1, 0.05); }
  };
  if (side) { leg(-0.03, -1); leg(0.03, 1); } else { leg(-0.125 * bulk, 1); leg(0.125 * bulk, -1); }

  c.translate(0, -bob);
  // bras arrière (profil) ou bras gauche
  const armW = bone ? 0.065 : 0.15 * bulk, sleeve = bone ? DYE.os : ghoul ? skin : metal ? shade(cloth, -0.12) : cloth;
  const arm = (sx: number, sy: number, hx: number, hy: number, dark: boolean) => { limb(c, [sx, sy, (sx + hx) / 2 + (side ? -0.03 : sx * 0.25), (sy + hy) / 2, hx, hy], armW, dark ? shade(sleeve, -0.18) : sleeve); ell(c, hx, hy, 0.075, 0.075, bone ? DYE.os : dark ? shade(skin, -0.12) : skin, 0.9); };
  const shield = () => { if (!o.shield) return; const b = o.blocking, x = side ? (b ? 0.3 : 0.15) : back ? hand.lx - 0.03 : hand.lx - (b ? 0.12 : 0), y = b ? -0.66 : -0.56; c.save(); c.translate(x, y); drawShieldShape(c, o.shield.color, o.shield.color2 ?? DYE.lin, b ? 1.25 : 1.05, side, o.shield.form); c.restore(); };
  if (side) { c.translate(0, bob); second(); c.translate(0, -bob); arm(0.03, -0.84, hand.lx, hand.ly, true); if (!o.blocking) shield(); }
  else if (back) { shield(); arm(-0.24 * bulk, -0.84, hand.lx, hand.ly, false); arm(0.24 * bulk, -0.84, hand.rx, hand.ry, false); }

  // tronc
  if (bone) {
    limb(c, [0, -0.92, 0, -0.42], 0.07, DYE.os); for (let i = 0; i < 3; i++) limb(c, side ? [-0.07, -0.86 + i * 0.12, 0.06, -0.9 + i * 0.12, 0.12, -0.82 + i * 0.12] : [-0.17 + i * 0.02, -0.84 + i * 0.12, 0, -0.78 + i * 0.12, 0.17 - i * 0.02, -0.84 + i * 0.12], 0.055, DYE.os, 0.9);
    poly(c, [-0.17, -0.5, 0.17, -0.5, 0.2, -0.28, 0.08, -0.34, 0, -0.24, -0.1, -0.34, -0.19, -0.27], cloth); limb(c, [-0.16, -0.49, 0.16, -0.49], 0.05, trim, 0.7);
  } else {
    const w = side ? sw * 0.68 : sw, hem = robed ? -0.1 : -0.32, hw = w * (robed ? 1.32 : 1.14), sk = walk * 0.03, wa = w * (L.build === 'fat' ? 0.57 : L.woman ? 0.38 : 0.46), sh = w * (L.woman ? 0.46 : 0.5);
    c.beginPath(); c.moveTo(-sh, -0.88); c.quadraticCurveTo(0, -1, sh, -0.88); c.lineTo(wa, -0.56); c.lineTo(hw / 2 + sk, hem); c.quadraticCurveTo(0, hem + 0.06, -hw / 2 + sk, hem); c.lineTo(-wa, -0.56); c.closePath();
    c.fillStyle = ghoul ? skin : cloth; c.fill(); ink(c);
    c.save(); c.clip(); c.fillStyle = 'rgba(43,27,46,.2)'; c.fillRect(side ? -0.4 : 0.1 * bulk, -1, side ? 0.32 : 0.5, 1); // ombre propre
    if (ghoul) { for (let i = 0; i < 3; i++) ln(c, [-0.12, -0.8 + i * 0.09, 0, -0.76 + i * 0.09, 0.12, -0.8 + i * 0.09], 0.022, shade(skin, -0.4)); c.fillStyle = cloth; c.fillRect(-0.5, -0.5, 1, 0.6); }
    else if (metal) { ln(c, [-0.25, -0.7, 0, -0.62, 0.25, -0.7], 0.025, shade(cloth, -0.45)); if (!back) ln(c, [side ? 0.07 : 0, -0.92, side ? 0.07 : 0, -0.55], 0.025, shade(cloth, -0.4)); ln(c, [-0.17, -0.84, -0.06, -0.88], 0.035, shade(cloth, 0.5)); }
    else if (!back) { if (robed) { c.fillStyle = trim; c.fillRect(side ? 0.08 : -0.055, -0.95, 0.11, 1); } else poly(c, side ? [0.02, -1, 0.2, -1, 0.14, -0.78] : [-0.1, -1, 0.1, -1, 0, -0.76], trim, 0.7); }
    ln(c, [-hw / 2, hem - 0.03, 0, hem + 0.02, hw / 2, hem - 0.03], 0.055, trim); c.restore();
    limb(c, [0.01 - wa, -0.54, 0, -0.51, wa - 0.01, -0.54], 0.065, o.torso ? '#5a3a2a' : shade(trim, -0.35), 0.7); if (!back) box(c, side ? 0.08 : -0.035, -0.565, 0.075, 0.075, DYE.laiton, 0.6);
    if (metal && !side) for (const s of [-1, 1]) ell(c, s * 0.24 * bulk, -0.85, o.torso?.form === 2 ? 0.14 : 0.1, o.torso?.form === 2 ? 0.115 : 0.085, shade(cloth, o.torso?.form ? 0.28 : 0.18)); if (metal && o.torso?.form === 2 && !back) ell(c, side ? 0.09 : 0, -0.74, 0.05, 0.055, trim, 0.7);
  }
  if (o.pack && !back) for (const s of side ? [0] : [-1, 1]) limb(c, side ? [0.0, -0.95, 0.1, -0.8, -0.04, -0.62] : [s * 0.15, -0.95, s * 0.17, -0.62], 0.05, shade(o.pack.color, -0.3), 0.7);
  if (back) { cape(); if (o.pack) { c.translate(0, bob); pack(); c.translate(0, -bob); } else if (o.quiver) { limb(c, [0.13, -0.93, -0.06, -0.55], 0.14, '#6d4a30'); for (const d of [0, 0.07]) poly(c, [0.1 + d, -1.05, 0.17 + d, -1.07, 0.15 + d, -0.95], '#ece2c8', 0.7); } }

  if (!back) art?.corps?.(c, P); else art?.dos?.(c, P);
  if (view === 'front') { weaponBefore(); arm(0.24 * bulk, -0.84, hand.lx, hand.ly, false); }
  if (art?.tete) { c.save(); c.translate(side ? 0.03 : 0, -1.14); art.tete(c, P); c.restore(); } else { head(c, L, o, view, hurt || anim === 'dead', f, anim); if (art?.coiffe) { c.save(); c.translate(side ? 0.03 : 0, -1.14); art.coiffe(c, P); c.restore(); } }
  if (view === 'front') { arm(-0.24 * bulk, -0.84, hand.rx, hand.ry, false); weaponAfter(); c.translate(0, bob); second(); c.translate(0, -bob); if (o.off) ell(c, hand.lx, hand.ly, 0.075, 0.075, bone ? DYE.os : skin, 0.9); shield(); }
  if (side) { if (o.blocking) shield(); c.translate(0, bob); weapon(); c.translate(0, -bob); arm(-0.02, -0.83, hand.rx, hand.ry, false); if (hand.two) ell(c, hand.lx, hand.ly, 0.075, 0.075, bone ? DYE.os : skin, 0.9); }
  art?.devant?.(c, P); c.restore();
  function weaponBefore() { /* l'arme de face est toujours devant */ }
  function weaponAfter() { c.translate(0, bob); weapon(); c.translate(0, -bob); ell(c, hand.rx, hand.ry, 0.075, 0.075, bone ? DYE.os : skin, 0.9); }
}

function armPose(view: View, f: number, anim: string, o: HumanOpts, walk: number) {
  const shape = o.weapon?.shape ?? '', hb = shape === 'handbow', coup = shape === 'staff' && o.swing === 2 && !o.off /* coup de bâton : il frappe comme une lame */, left = anim === 'attack' && o.swing === 2 && !!o.off, att = anim === 'attack' && !left, two = shape === 'greatsword' || shape === 'warhammer' || shape === 'greataxe' || shape === 'scythe' || shape === 'bow' || shape === 'crossbow';
  let rx: number, ry: number, lx: number, ly: number, w = 0, squash = 1;
  const k = smooth(clamp(f * 1.35 - 0.12, 0, 1)); // armement bref, frappe franche, retour
  if (view === 'side') {
    let th = 0.5 - walk * 0.4; lx = 0.03 + walk * 0.17 + 0.05; ly = -0.5; w = 1.0 - walk * 0.12;
    if (shape === 'staff' || shape === 'spear') { w = 0.08; th = 1.0 - walk * 0.15; }
    if (SHOOT.has(shape)) { w = 0.45; }
    if (att) {
      if (hb) { th = Math.PI / 2 + Math.sin(f * Math.PI) * 0.22; w = th; } else if (SHOOT.has(shape)) { th = Math.PI / 2; w = shape === 'bow' ? 0 : Math.PI / 2; lx = 0.33 - Math.sin(Math.min(1, f * 1.6) * Math.PI) * 0.26; ly = -0.83; }
      else if (THRUST.has(shape)) { th = 1.35; w = Math.PI / 2 - 0.05; }
      else if (CAST.has(shape) && !coup) { th = 1.2 + Math.sin(f * Math.PI) * 0.9; w = 0.25; }
      else { th = lerp(2.9, 0.75, k); w = Math.PI - th + lerp(-1.1, 0.15, k); }
    } else if (o.blocking) { lx = 0.26; ly = -0.66; }
    const r = 0.37; rx = -0.02 + Math.sin(th) * r + (att && THRUST.has(shape) ? Math.sin(f * Math.PI) * 0.22 - 0.12 : 0); ry = -0.83 + Math.cos(th) * r;
    if (!o.weapon && att) { rx = 0.1 + Math.sin(f * Math.PI) * 0.34; ry = -0.74; }
    if (two && !att) { lx = rx + 0.02; ly = ry + 0.12; }
  } else if (view === 'front') {
    rx = -0.31; ry = -0.48 + walk * 0.05; lx = 0.31; ly = -0.48 - walk * 0.05; w = -0.3;
    if (shape === 'staff' || shape === 'spear') w = -0.06;
    if (att) {
      if (hb) { rx = -0.16; ry = -0.6 - Math.sin(f * Math.PI) * 0.06; w = Math.PI; } else if (SHOOT.has(shape)) { rx = -0.05; ry = -0.6; lx = 0.1; ly = -0.7; w = shape === 'bow' ? Math.PI / 2 : Math.PI; }
      else if (THRUST.has(shape)) { rx = -0.12; ry = -0.62 + Math.sin(f * Math.PI) * 0.22; w = Math.PI; squash = 1; }
      else if (CAST.has(shape) && !coup) { ry = -0.6 - Math.sin(f * Math.PI) * 0.3; w = -0.15; }
      else if (!o.weapon) { rx = -0.12; ry = -0.62 + Math.sin(f * Math.PI) * 0.26; }
      else { rx = lerp(-0.36, 0.08, k); ry = lerp(-0.98, -0.42, k); w = lerp(-0.5, -3.7, k); }
    }
    if (o.blocking) { lx = 0.14; ly = -0.62; }
  } else {
    rx = 0.31; ry = -0.48 - walk * 0.05; lx = -0.31; ly = -0.48 + walk * 0.05; w = 0.3;
    if (shape === 'staff' || shape === 'spear') w = 0.06;
    if (att) {
      if (hb) { rx = 0.2; ry = -0.9 - Math.sin(f * Math.PI) * 0.06; w = 0; } else if (SHOOT.has(shape)) { rx = 0.08; ry = -0.9; w = shape === 'bow' ? -Math.PI / 2 : 0; }
      else if (THRUST.has(shape)) { rx = 0.16; ry = -0.8 - Math.sin(f * Math.PI) * 0.25; w = 0; }
      else if (CAST.has(shape) && !coup) { ry = -0.7 - Math.sin(f * Math.PI) * 0.25; w = 0.1; }
      else { rx = lerp(0.38, -0.05, k); ry = lerp(-0.7, -0.95, k); w = lerp(1.7, -1.2, k); }
    }
  }
  // main 2 : le miroir du coup de la main 1
  const os = o.off?.shape ?? '', stiff = os === 'staff' || os === 'spear' || os === 'tome'; let ow = view === 'side' ? 0.85 : (view === 'front' ? 1 : -1) * (stiff ? 0.06 : 0.3);
  if (left && os === 'handbow') { const u = Math.sin(f * Math.PI); if (view === 'side') { lx = 0.02 + 0.37; ly = -0.83 - u * 0.08; ow = Math.PI / 2 + u * 0.22; } else { lx = view === 'front' ? 0.16 : -0.2; ly = (view === 'front' ? -0.6 : -0.9) - u * 0.06; ow = view === 'front' ? Math.PI : 0; } }
  else if (left) {
    if (view === 'side') { const th = CAST.has(os) ? 1.2 + Math.sin(f * Math.PI) * 0.9 : lerp(2.9, 0.75, k); lx = 0.02 + Math.sin(th) * 0.37; ly = -0.83 + Math.cos(th) * 0.37; ow = CAST.has(os) ? 0.25 : Math.PI - th + lerp(-1.1, 0.15, k); }
    else if (CAST.has(os)) { ly = -0.62 - Math.sin(f * Math.PI) * 0.28; }
    else { const s = view === 'front' ? 1 : -1; lx = s * lerp(0.36, -0.06, k); ly = view === 'front' ? lerp(-0.98, -0.42, k) : lerp(-0.7, -0.95, k); ow = s * (view === 'front' ? lerp(0.5, 3.7, k) : lerp(1.7, -1.2, k)); }
  }
  return { rx, ry, lx, ly, w, ow, squash, two };
}

function head(c: Ctx, L: SpriteLook, o: HumanOpts, view: View, shut: boolean, f: number, anim: string) {
  const y = -1.14, r = 0.265, side = view === 'side', back = view === 'back', bone = o.kind === 'skeleton', ghoul = o.kind === 'ghoul';
  const x = side ? 0.03 : 0, skin = bone ? DYE.os : L.skin;
  let hat = L.hat ?? 'none', hatCol = L.cloth, hatTrim = L.cloth2;
  if (o.helmet) { hat = o.helmet.shape === 'hood' ? 'hood' : 'helm'; hatCol = o.helmet.color; hatTrim = o.helmet.color2 ?? DYE.laiton; } else if (hat === 'helm') { hatCol = DYE.fer; hatTrim = DYE.laiton; } else if (hat === 'straw') hatCol = '#d8b65e';
  c.save(); c.translate(x, y); if (L.build) c.scale(BUILD[L.build][1], 1);
  if (o.greathelm || (o.helmet?.shape === 'helmet' && o.helmet.form === 2)) {
    const m = hatCol; box(c, -0.25, -0.27, 0.5, 0.53, m, 1, 0.12); c.fillStyle = 'rgba(43,27,46,.22)'; c.beginPath(); c.roundRect(side ? -0.23 : 0.06, -0.25, 0.17, 0.49, 0.08); c.fill();
    if (!back) { limb(c, side ? [0.02, -0.02, 0.24, -0.02] : [-0.18, -0.02, 0.18, -0.02], 0.055, '#1c1413', 0); if (o.eyes) for (const ex of side ? [0.14] : [-0.09, 0.09]) ell(c, ex, -0.02, 0.03, 0.022, o.eyes, 0); ln(c, side ? [0.14, 0.05, 0.14, 0.24] : [0, -0.24, 0, 0.24], 0.035, hatTrim); for (let i = 0; i < 3; i++) ell(c, (side ? 0.05 : 0.08) + (i % 2) * 0.05, 0.1 + i * 0.045, 0.012, 0.012, '#1c1413', 0); }
    if (o.plume || o.helmet?.form === 2) blob(c, [0.02, -0.26, -0.04, -0.44, -0.2, -0.46, -0.36, -0.32, -0.32, -0.14, -0.2, -0.28], o.plume ?? DYE.garance);
    c.restore(); return;
  }
  // chevelure longue derrière
  if (L.cut === 'long' && hat !== 'hood') { // tombe sur les épaules et dans le dos
    blob(c, back ? [-0.28, -0.1, 0.28, -0.1, 0.29, 0.3, 0.19, 0.5, 0, 0.54, -0.19, 0.5, -0.29, 0.3] : side ? [-0.22, -0.18, 0.06, -0.16, 0.02, 0.2, -0.1, 0.46, -0.27, 0.48, -0.33, 0.2] : [-0.28, -0.1, 0.28, -0.1, 0.31, 0.2, 0.27, 0.44, 0.16, 0.4, 0.15, 0.17, -0.15, 0.17, -0.16, 0.4, -0.27, 0.44, -0.31, 0.2], L.hair);
  } else if (!bone && !ghoul && !L.cut && L.dress && hat !== 'hood') blob(c, back ? [-0.27, -0.12, 0.27, -0.12, 0.27, 0.26, 0, 0.34, -0.27, 0.26] : side ? [-0.24, -0.18, 0.05, -0.2, 0, 0.18, -0.16, 0.3, -0.31, 0.2] : [-0.28, -0.12, 0.28, -0.12, 0.3, 0.24, 0, 0.18, -0.3, 0.24], L.hair);
  ell(c, 0, 0, r, r * 0.98, skin);
  if (side && !bone) ell(c, r * 0.98, 0.05, 0.035, 0.035, skin, 0.7);
  if (!back) {
    const eye = o.eyes ?? '#2a1c19', ex = side ? [0.13] : [-0.1, 0.1];
    if (bone) {
      box(c, side ? 0.03 : -0.12, 0.13, side ? 0.19 : 0.24, 0.13, DYE.os, 0.8, 0.04); for (const q of side ? [0.09, 0.15] : [-0.06, 0, 0.06]) ln(c, [q, 0.16, q, 0.23], 0.018, INK);
      for (const e of ex) { ell(c, e, 0.02, 0.07, 0.08, '#241816', 0); if (o.eyes) ell(c, e, 0.02, 0.026, 0.03, o.eyes, 0); } if (!side) poly(c, [0, 0.08, 0.025, 0.13, -0.025, 0.13], '#241816', 0);
    } else {
      if (!side && !ghoul) for (const s of [-1, 1]) ell(c, s * 0.16, 0.1, 0.045, 0.03, 'rgba(190,80,60,.28)', 0);
      for (const e of ex) { if (shut || (anim === 'idle' && f > 0.93)) ln(c, [e - 0.04, 0.03, e + 0.04, 0.03], 0.028, INK); else { ell(c, e, 0.02, o.eyes ? 0.04 : 0.033, 0.055, eye, 0); if (!o.eyes) ell(c, e + 0.012, 0, 0.012, 0.014, '#fff', 0); } if (L.woman) { const d = side || e > 0 ? 1 : -1; ln(c, [e - 0.036 * d, -0.02, e, -0.044, e + 0.04 * d, -0.022], 0.022, INK); ln(c, [e + 0.03 * d, -0.026, e + 0.066 * d, -0.03], 0.018, INK); } if (!ghoul) ln(c, L.woman ? [e - 0.04, -0.095, e, -0.108, e + 0.04, -0.095] : [e - 0.045, -0.075, e + 0.045, -0.08], L.woman ? 0.018 : 0.026, shade(L.hair, -0.3)); }
      if (ghoul) { ln(c, side ? [0.06, 0.16, 0.2, 0.14] : [-0.11, 0.14, 0, 0.17, 0.11, 0.14], 0.04, '#2b1216'); for (const q of side ? [0.12] : [-0.05, 0.05]) poly(c, [q - 0.02, 0.14, q + 0.02, 0.14, q, 0.2], '#efe6c8', 0); }
      if (L.beard) blob(c, side ? [0, 0.08, 0.16, 0.12, 0.27, 0.12, 0.24, 0.34, 0.08, 0.36, -0.05, 0.2] : [-0.22, 0.05, -0.1, 0.12, 0.1, 0.12, 0.22, 0.05, 0.19, 0.28, 0, 0.4, -0.19, 0.28], L.hair, 0.9);
      if (L.moustache) blob(c, side ? [0.09, 0.13, 0.2, 0.085, 0.27, 0.11, 0.24, 0.165, 0.14, 0.175] : [0, 0.09, 0.09, 0.095, 0.17, 0.17, 0.08, 0.175, 0, 0.145, -0.08, 0.175, -0.17, 0.17, -0.09, 0.095], shade(L.hair, L.beard ? 0.14 : 0), 0.8);
      if (o.mask) { c.beginPath(); c.rect(side ? 0 : -0.24, 0.08, side ? 0.27 : 0.48, 0.17); c.save(); c.beginPath(); c.arc(0, 0, r * 0.97, 0, TAU); c.clip(); c.fillStyle = o.mask; c.fillRect(-0.3, 0.09, 0.6, 0.3); c.restore(); ln(c, side ? [-0.2, 0.09, 0.25, 0.09] : [-0.24, 0.09, 0.24, 0.09], 0.03, INK); }
      else if (L.woman && !L.beard && !L.moustache) ln(c, side ? [0.17, 0.145, 0.22, 0.14] : [-0.034, 0.145, 0, 0.155, 0.034, 0.145], 0.034, mix(skin, '#a03a34', 0.6)); else if (!L.beard && !L.moustache && !ghoul && !side) ln(c, [-0.03, 0.15, 0.03, 0.15], 0.022, shade(skin, -0.45));
    }
  }
  // cheveux et coiffes
  const cap = (h: number) => { c.beginPath(); if (side) { c.moveTo(0.2, -0.17); c.quadraticCurveTo(0.08, -0.1, 0.04, -0.12); c.quadraticCurveTo(0.0, 0.05, -0.1, 0.16 + h); c.quadraticCurveTo(-0.3, 0.1, -0.28, -0.05); c.bezierCurveTo(-0.27, -0.36, 0.17, -0.36, 0.22, -0.15); } else if (back) { c.moveTo(-0.27, 0.02); c.bezierCurveTo(-0.32, -0.38, 0.32, -0.38, 0.27, 0.02); c.quadraticCurveTo(0.2, 0.26 + h, 0, 0.24 + h); c.quadraticCurveTo(-0.2, 0.26 + h, -0.27, 0.02); } else { c.moveTo(-0.27, 0.06); c.bezierCurveTo(-0.33, -0.38, 0.33, -0.38, 0.27, 0.06); c.quadraticCurveTo(0.24, -0.06, 0.17, -0.13); c.quadraticCurveTo(0, -0.05, -0.12, -0.15); c.quadraticCurveTo(-0.24, -0.06, -0.27, 0.06); } c.closePath(); };
  if (L.cut === 'bald' && (hat === 'none' || hat === 'crown')) ln(c, side ? [-0.1, -0.19, 0.02, -0.215] : [-0.13, -0.17, -0.03, -0.21], 0.04, shade(skin, 0.4));
  if (!bone && !ghoul && hat !== 'hood' && L.cut !== 'bald') { cap(0); c.fillStyle = L.hair; c.fill(); ink(c); ln(c, side ? [-0.12, -0.2, 0.02, -0.24] : [-0.13, -0.19, -0.02, -0.235], 0.035, shade(L.hair, 0.25)); if (L.cut === 'long' && back) for (const q of [-0.12, 0, 0.12]) ln(c, [q * 0.8, 0.1, q, 0.42], 0.022, shade(L.hair, -0.3)); }
  if (ghoul) for (const s of [-1, 0, 1]) ln(c, [s * 0.08, -0.25, s * 0.13 + 0.03, -0.35], 0.03, shade(L.hair, -0.2));
  if (hat === 'hood') {
    c.beginPath();
    if (side) { c.moveTo(0.17, -0.2); c.quadraticCurveTo(0.05, -0.02, 0.12, 0.22); c.quadraticCurveTo(-0.12, 0.34, -0.3, 0.24); c.bezierCurveTo(-0.34, -0.1, -0.3, -0.36, -0.04, -0.34); c.quadraticCurveTo(0.14, -0.33, 0.17, -0.2); }
    else if (back) { c.moveTo(-0.3, 0.26); c.bezierCurveTo(-0.36, -0.42, 0.36, -0.42, 0.3, 0.26); c.quadraticCurveTo(0, 0.38, -0.3, 0.26); }
    else { c.moveTo(-0.3, 0.26); c.bezierCurveTo(-0.37, -0.42, 0.37, -0.42, 0.3, 0.26); c.quadraticCurveTo(0.2, 0.3, 0.13, 0.26); c.quadraticCurveTo(0.27, -0.05, 0, -0.18); c.quadraticCurveTo(-0.27, -0.05, -0.13, 0.26); c.quadraticCurveTo(-0.2, 0.3, -0.3, 0.26); }
    c.closePath(); c.fillStyle = hatCol; c.fill(); ink(c); if (!back) ln(c, side ? [0.16, -0.19, 0.06, -0.02, 0.11, 0.2] : [-0.12, 0.24, -0.24, -0.05, 0, -0.17], 0.03 + (o.helmet?.form ?? 0) * 0.014, hatTrim); if (!back && !side) ln(c, [0.12, 0.24, 0.24, -0.05, 0, -0.17], 0.03 + (o.helmet?.form ?? 0) * 0.014, hatTrim); if (!back && o.helmet?.form === 2) ell(c, side ? 0.13 : 0, -0.22, 0.045, 0.05, hatTrim, 0.6);
  } else if (hat === 'helm') {
    c.beginPath(); c.moveTo(-0.285, -0.02); c.bezierCurveTo(-0.32, -0.4, 0.32, -0.4, 0.285, -0.02); if (back) c.lineTo(0.24, 0.16), c.lineTo(-0.24, 0.16); else if (side) c.lineTo(-0.02, -0.03), c.lineTo(-0.06, 0.18), c.lineTo(-0.27, 0.16); c.closePath(); c.fillStyle = hatCol; c.fill(); ink(c);
    ln(c, [-0.15, -0.2, -0.05, -0.27], 0.045, shade(hatCol, 0.55)); if (!back) { limb(c, side ? [-0.02, -0.04, 0.28, -0.04] : [-0.27, -0.04, 0.27, -0.04], 0.05, hatTrim, 0.7); limb(c, side ? [0.22, -0.04, 0.22, 0.09] : [0, -0.04, 0, 0.09], 0.05, hatTrim, 0.7); }
  } else if (hat === 'straw') { ell(c, 0, -0.13, 0.42, 0.12, hatCol); c.beginPath(); c.moveTo(-0.22, -0.15); c.bezierCurveTo(-0.2, -0.42, 0.2, -0.42, 0.22, -0.15); c.quadraticCurveTo(0, -0.08, -0.22, -0.15); c.fillStyle = shade(hatCol, 0.12); c.fill(); ink(c); ln(c, [-0.2, -0.18, 0, -0.12, 0.2, -0.18], 0.05, L.cloth2); }
  else if (hat === 'crown') { poly(c, [-0.23, -0.14, -0.26, -0.37, -0.12, -0.26, 0, -0.42, 0.12, -0.26, 0.26, -0.37, 0.23, -0.14, 0, -0.09], DYE.laiton); for (const e of [-0.13, 0, 0.13]) ell(c, e, -0.18, 0.03, 0.03, e ? DYE.guede : DYE.garance, 0.5); }
  else if (hat === 'mitre') { poly(c, [-0.23, -0.12, -0.25, -0.3, 0, -0.58, 0.25, -0.3, 0.23, -0.12, 0, -0.07], '#efe6d2'); if (!back) { ln(c, [0, -0.5, 0, -0.12], 0.05, DYE.laiton); ln(c, [-0.2, -0.16, 0, -0.12, 0.2, -0.16], 0.05, DYE.laiton); } }
  c.restore();
}

/** API publique : portrait/plein pied dans un carré size x size. */
export function drawCharacter(ctx: Ctx, look: SpriteLook, size: number, opts: { weapon?: IconSpec; shield?: IconSpec; off?: IconSpec; pack?: IconSpec; anim?: string; t?: number; dir?: number } = {}): void {
  const p = lineW(), k = size / 1.78; ctx.save(); ctx.translate(size / 2, size * 0.93); ctx.scale(k, k); setLine(0.042);
  ctx.fillStyle = 'rgba(30,18,22,.28)'; ctx.beginPath(); ctx.ellipse(0, 0, 0.34, 0.1, 0, 0, TAU); ctx.fill();
  const a = opts.anim ?? 'idle', t = opts.t ?? 0, { view, flip } = viewOf(opts.dir ?? Math.PI / 2);
  if (flip) ctx.scale(-1, 1);
  const f = a === 'walk' ? (t * 1.7) % 1 : a === 'attack' ? (t / 0.45) % 1 : a === 'dead' ? Math.min(1, t) : (t / 3) % 1;
  drawHuman(ctx, look, { view, anim: a, f, weapon: opts.weapon, shield: opts.shield, off: opts.off, pack: opts.pack }); setLine(p); ctx.restore();
}
