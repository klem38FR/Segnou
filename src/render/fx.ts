/** Particules, tracés d'attaque, nombres flottants. Alimentés par les GameEvent. */
import type { DamageType, GameEvent } from '../core/types';
import { Ctx, DYE, INK, TAU, clamp, mix } from './util';

interface Part { x: number; y: number; z: number; vx: number; vy: number; vz: number; g: number; t: number; life: number; r: number; col: string; k: 0 | 1 | 2 /* éclat, disque, fumée */ }
interface Shape { k: 'arc' | 'ring' | 'burst' | 'glyph'; x: number; y: number; r: number; dir: number; t: number; life: number; col: string }
interface Gain { n: number; label: string; col: string; h: number /* hauteur atteinte, en lignes */ }
interface Float { x: number; y: number; s: string; col: string; size: number; t: number; dx: number }
export const DMG_COL: Record<DamageType, string> = { physique: '#f3e8cc', feu: '#ff9a3d', givre: '#9fdcf0', poison: '#a5d052', sacre: '#ffe38a' };
const MAXP = 420;
/** File des gains : lignes par seconde, hauteur où une ligne disparaît, hauteur d'une ligne en pixels CSS. */
const GAIN_V = 2.4, GAIN_H = 3.6, GAIN_PX = 19;
export class Fx {
  parts: Part[] = []; shapes: Shape[] = []; floats: Float[] = []; gains: Gain[] = []; waiting: Gain[] = []; shake = 0;
  clear() { this.parts.length = this.shapes.length = this.floats.length = this.gains.length = this.waiting.length = 0; this.shake = 0; }
  emit(x: number, y: number, n: number, cols: string[], sp = 2, up = 2.5, r = 0.06, life = 0.6, k: Part['k'] = 0, g = 9, z = 0.4, spread = 0.1) {
    for (let i = 0; i < n && this.parts.length < MAXP; i++) { const a = Math.random() * TAU, v = sp * (0.35 + Math.random() * 0.65); this.parts.push({ x: x + (Math.random() - 0.5) * spread * 2, y: y + (Math.random() - 0.5) * spread, z: z * (0.7 + Math.random() * 0.6), vx: Math.cos(a) * v, vy: Math.sin(a) * v * 0.55, vz: up * (0.4 + Math.random() * 0.8), g, t: 0, life: life * (0.6 + Math.random() * 0.7), r: r * (0.6 + Math.random() * 0.8), col: cols[Math.random() * cols.length | 0], k }); }
  }
  smoke(x: number, y: number, col = '#c9c0b4') { if (this.parts.length < MAXP * 0.7) this.parts.push({ x: x + (Math.random() - 0.5) * 0.1, y, z: 0, vx: 0.12 + Math.random() * 0.12, vy: 0, vz: 0.55, g: 0, t: 0, life: 2.2, r: 0.12, col, k: 2 }); }
  private shape(k: Shape['k'], x: number, y: number, r: number, dir: number, life: number, col: string) { if (this.shapes.length < 60) this.shapes.push({ k, x, y, r, dir, t: 0, life, col }); }
  event(e: GameEvent) {
    if (e.type === 'damage') {
      const hurt = e.on === 'joueur', amt = Math.round(e.amount); if (e.on !== 'node' && amt > 0) this.text(e.x, e.y - 1.5, String(amt) + (e.crit ? ' !' : ''), hurt ? '#ff7a5e' : e.dmgType && e.dmgType !== 'physique' ? DMG_COL[e.dmgType] : e.crit ? '#ffd34d' : '#fff4d8', e.crit ? 1.45 : 1);
      if (hurt) this.shake = Math.max(this.shake, clamp(0.05 + amt * 0.002, 0.05, 0.14)); else if (e.crit) this.shake = Math.max(this.shake, 0.06);
      if (e.on === 'joueur' || e.on === 'ennemi') this.emit(e.x, e.y, e.crit ? 9 : 5, e.dmgType && e.dmgType !== 'physique' ? [DMG_COL[e.dmgType], '#fff4d8'] : ['#a63a2e', '#7d2620', '#d9573f'], 2, 2, 0.05, 0.45, 0, 10, 0.6);
    } else if (e.type === 'text') this.text(e.x, e.y - 1.2, e.msg, e.color, 0.92);
    else if (e.type === 'gain') this.gain(e.n, e.label, e.color);
    else if (e.type === 'fx') {
      const { x, y } = e, r = e.r ?? 1.2, dir = e.dir ?? 0, col = e.dmgType ? DMG_COL[e.dmgType] : '#f6ecd0';
      switch (e.kind) {
        case 'slash': this.shape('arc', x, y - 0.55, r, dir, 0.2, col); break;
        case 'whirl': this.shape('arc', x, y - 0.4, r, 99, 0.38, col); this.emit(x, y, 12, ['#d8c9a4', '#b89d74'], 3.2, 1, 0.07, 0.5, 1, 2, 0.1); break;
        case 'explosion': this.shape('burst', x, y - 0.2, r, 0, 0.42, col); this.emit(x, y, 26, [col, mix(col, '#ffffff', 0.5), mix(col, '#7a2a1c', 0.5)], r * 2.6, 3, 0.1, 0.7, 1, 6, 0.3); this.shake = Math.max(this.shake, 0.12); break;
        case 'heal': this.shape('ring', x, y, 0.9, 0, 0.6, '#a8dc7a'); this.emit(x, y, 14, ['#c8f09a', '#8cc860', '#fffbd8'], 0.8, 2.2, 0.06, 1, 0, -0.5, 0.3, 0.5); break;
        case 'buff': this.shape('ring', x, y, 1, 0, 0.6, '#ffd97a'); this.emit(x, y, 14, ['#ffe39a', '#e2b04a'], 0.7, 2.6, 0.06, 0.9, 0, 0, 0.2, 0.5); break;
        case 'dash': this.emit(x, y, 14, ['#d9cba8', '#b7a27c', '#efe6cc'], 1.6, 1, 0.1, 0.5, 1, 2, 0.15, 0.4); break;
        case 'hit': this.shape('glyph', x, y - 0.55, 0.42, dir, 0.16, col); this.emit(x, y, 6, [col, '#ffffff'], 2.6, 1.8, 0.045, 0.3, 0, 6, 0.6); break;
        case 'chop': this.emit(x, y, 9, ['#dcb884', '#a97a4a', '#7a5232'], 2, 2.6, 0.06, 0.6, 0, 10, 0.5); this.emit(x, y - 0.1, 4, ['#6f8f42', '#94a94e'], 1, 1, 0.06, 1.1, 0, 2.5, 1.5, 0.6); break;
        case 'mine': this.emit(x, y, 9, ['#b8ae9a', '#857c70', '#6a6259'], 2.2, 2.6, 0.06, 0.55, 0, 11, 0.4); this.emit(x, y, 3, ['#ffe9a0'], 3, 2.6, 0.035, 0.25, 0, 4, 0.5); break;
        case 'pick': this.emit(x, y, 8, ['#8fb556', '#64883c', '#d8c06a'], 1.3, 2, 0.055, 0.6, 0, 7, 0.25); break;
        case 'build': this.emit(x, y, 18, ['#d9c9a6', '#b89d74', '#efe6cc'], 2, 1, 0.12, 0.7, 1, 1.5, 0.1, 0.6); this.shake = Math.max(this.shake, 0.04); break;
        case 'levelup': this.shape('ring', x, y, 1.8, 0, 0.9, '#ffd34d'); this.shape('ring', x, y, 1.1, 0, 1.2, '#fff4d8'); this.emit(x, y, 40, ['#ffd34d', '#fff4d8', '#e8963a'], 1.6, 5, 0.075, 1.4, 0, 4, 0.3, 0.5); break;
        case 'summon': this.shape('ring', x, y, 0.9, 0, 0.7, '#a07ad0'); this.emit(x, y, 18, ['#a07ad0', '#5d4a80', '#d9c8f0'], 1, 2.6, 0.08, 0.9, 1, -0.6, 0.1, 0.5); break;
        case 'blink': { const w = e.dmgType && e.dmgType !== 'physique' ? col : '#b9a6c9'; this.shape('ring', x, y - 0.3, 1.1 * r, 0, 0.45, w); this.emit(x, y, 16, [w, mix(w, '#2b1b2e', 0.6), '#fff6dc'], 0.9, 3, 0.09, 0.7, 1, -0.4, 0.5, 0.45); break; }
        case 'splash': this.shape('ring', x, y, 0.7, 0, 0.5, '#dff0ea'); this.emit(x, y, 12, ['#cfe6ea', '#7fb4c4'], 1.4, 3, 0.055, 0.6, 0, 10, 0.1); break;
        case 'death': this.emit(x, y, 16, ['#5a4a50', '#8a7a78', '#2f2530'], 1.4, 1.6, 0.13, 0.9, 1, -0.4, 0.3, 0.4); break;
        case 'shout': { const rond = r > 3 ? 1 : 0, t = rond ? 0.8 : 0.5; /* bonus partagé : l'onde, ronde, montre la vraie portée */ this.shape('ring', x, y - (rond ? 0 : 0.4), r, rond, t, '#ffd97a'); this.shape('ring', x, y - (rond ? 0 : 0.4), r * 0.65, rond, t, '#fff4d8'); break; }
      }
    } else if (e.type === 'raid' && e.on) this.shake = Math.max(this.shake, 0.08);
  }
  text(x: number, y: number, s: string, col: string, size: number) { if (this.floats.length > 40) this.floats.shift(); this.floats.push({ x, y, s, col, size, t: 0, dx: (Math.random() - 0.5) * 0.5 }); }
  /** Met un gain dans la file ; le même, encore en attente, s'additionne au lieu de prendre une ligne de plus. */
  gain(n: number, label: string, col: string) { const g = this.waiting.find(o => o.label === label && o.col === col); if (g) g.n += n; else this.waiting.push({ n, label, col, h: 0 }); }
  /** Toutes les lignes montent à la même vitesse, la suivante n'entre qu'une ligne plus bas : elles ne se touchent jamais. Une longue file va jusqu'à deux fois plus vite. */
  private flow(dt: number) {
    const up = dt * GAIN_V * Math.min(2, 1 + this.waiting.length * 0.1); for (const g of this.gains) g.h += up;
    while (this.gains.length && this.gains[0].h >= GAIN_H) this.gains.shift();
    const last = this.gains[this.gains.length - 1]; if (this.waiting.length && (!last || last.h >= 1)) this.gains.push(this.waiting.shift()!);
  }
  update(dt: number) {
    this.flow(dt);
    this.shake = Math.max(0, this.shake - dt * 0.45);
    let n = 0; for (const p of this.parts) { p.t += dt; if (p.t >= p.life) continue; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.vz -= p.g * dt; if (p.z < 0) { p.z = 0; p.vz = 0; p.vx *= 0.6; p.vy *= 0.6; } this.parts[n++] = p; } this.parts.length = n;
    n = 0; for (const p of this.shapes) { p.t += dt; if (p.t < p.life) this.shapes[n++] = p; } this.shapes.length = n; n = 0; for (const p of this.floats) { p.t += dt; if (p.t < 1.15) this.floats[n++] = p; } this.floats.length = n;
  }
  /** ctx déjà en repère monde (tuiles). */
  draw(c: Ctx) {
    for (const p of this.parts) { const k = 1 - p.t / p.life, x = p.x, y = p.y - p.z; c.globalAlpha = p.k === 2 ? k * 0.4 : Math.min(1, k * 2); c.fillStyle = p.col; if (p.k === 0) c.fillRect(x - p.r / 2, y - p.r / 2, p.r, p.r); else { const r = p.k === 2 ? p.r * (1 + (1 - k) * 2.2) : p.r * (0.4 + k * 0.6); c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } }
    c.lineCap = 'round';
    for (const s of this.shapes) {
      const k = s.t / s.life, a = 1 - k; c.globalAlpha = a;
      if (s.k === 'arc') { const full = s.dir > 50, w = full ? TAU * 0.8 : 2.1, a0 = full ? k * TAU * 1.3 : s.dir - w / 2 + (k - 0.5) * 0.7; c.beginPath(); c.arc(s.x, s.y, s.r, a0, a0 + w); c.arc(s.x + (full ? 0 : Math.cos(s.dir) * s.r * 0.22), s.y + (full ? 0 : Math.sin(s.dir) * s.r * 0.22), s.r * (full ? 0.82 : 0.74), a0 + w - 0.05, a0 + 0.05, true); c.closePath(); c.fillStyle = s.col; c.globalAlpha = a * 0.85; c.fill(); }
      else if (s.k === 'ring') { c.beginPath(); c.ellipse(s.x, s.y, s.r * (0.25 + k * 0.75), s.r * (0.25 + k * 0.75) * (s.dir ? 1 : 0.62), 0, 0, TAU); c.strokeStyle = s.col; c.lineWidth = 0.12 * a + 0.02; c.stroke(); }
      else if (s.k === 'burst') { const r = s.r * (0.35 + 0.65 * Math.sqrt(k)); c.globalAlpha = a * 0.55; c.fillStyle = s.col; c.beginPath(); c.arc(s.x, s.y, r, 0, TAU); c.fill(); c.globalAlpha = a; c.strokeStyle = '#fff6d8'; c.lineWidth = 0.09 * a + 0.02; c.stroke(); }
      else { c.strokeStyle = s.col; c.lineWidth = 0.075 * a + 0.02; for (let i = 0; i < 6; i++) { const q = i * TAU / 6 + s.dir, r0 = s.r * k * 0.8, r1 = s.r * (0.45 + k * 0.6); c.beginPath(); c.moveTo(s.x + Math.cos(q) * r0, s.y + Math.sin(q) * r0); c.lineTo(s.x + Math.cos(q) * r1, s.y + Math.sin(q) * r1); c.stroke(); } }
    }
    c.globalAlpha = 1;
  }
  /** Repère écran : la file des gains, centrée en x, qui monte depuis y. */
  drawGains(c: Ctx, x: number, y: number, u: number) {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; const z = 13.8 * u; c.font = `700 ${z.toFixed(1)}px ${FONT}`; c.strokeStyle = INK; c.lineWidth = z * 0.24;
    for (const g of this.gains) { const s = `+${g.n} ${g.label}`, v = y - g.h * GAIN_PX * u; c.globalAlpha = clamp(Math.min(0.3 + g.h * 3, (GAIN_H - g.h) * 1.4), 0, 1); c.strokeText(s, x, v); c.fillStyle = g.col; c.fillText(s, x, v); }
    c.globalAlpha = 1;
  }
  /** Repère écran : dessine les nombres flottants. */
  drawTexts(c: Ctx, X: (x: number) => number, Y: (y: number) => number, u: number) {
    c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
    for (const f of this.floats) { const k = f.t / 1.15, pop = k < 0.12 ? 0.7 + k / 0.12 * 0.5 : Math.max(1, 1.2 - (k - 0.12) * 2), z = 15 * u * f.size * pop; c.globalAlpha = clamp((1 - k) * 2.4, 0, 1); c.font = `700 ${z.toFixed(1)}px ${FONT}`; const x = X(f.x + f.dx * k), y = Y(f.y - Math.sqrt(k) * 0.85); c.strokeStyle = INK; c.lineWidth = z * 0.24; c.strokeText(f.s, x, y); c.fillStyle = f.col; c.fillText(f.s, x, y); }
    c.globalAlpha = 1;
  }
}
export const FONT = '"Iowan Old Style","Palatino Linotype",Palatino,"Book Antiqua",Georgia,serif';
export const FX_KINDS = ['slash', 'whirl', 'explosion', 'heal', 'buff', 'dash', 'hit', 'chop', 'mine', 'pick', 'build', 'levelup', 'summon', 'splash', 'death', 'shout'] as const;
void DYE;
