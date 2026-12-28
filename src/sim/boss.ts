/** Maîtres de l'histoire : attaques annoncées en cercle, arc ou rectangle, et seconde phase à la moitié de la vie. Tables : data/bossmoves.ts. */
import type { BossMove, BossZone, DangerZone, EnemyDef } from '../core/types';
import type { Sim } from './game';
import type { Cr } from './grid';
import { whoOf } from './grid';
import { crRadius, hurtCreature, hurtPlayer } from './combat';

/** Secondes entre deux attaques annoncées, par phase ; et part du délai d'annonce gardée en seconde phase. */
const PAUSE = [4.2, 3], HASTE = 0.92;
/** Souffle repris après une attaque annoncée : le moment de frapper. */
const RECOVER = 0.7;
/** Un corps touche la zone un peu avant que son centre y soit. */
const EDGE = 0.12;
const RAD = Math.PI / 180;

/** Le point est-il dans la zone ? `pad` élargit la zone. */
export function inZone(z: DangerZone, x: number, y: number, pad = EDGE): boolean {
  const dx = x - z.x, dy = y - z.y, d = Math.hypot(dx, dy);
  if (z.form === 'cercle') return d < z.r + pad;
  if (z.form === 'arc') { if (d >= z.r + pad) return false; const a = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - z.dir), Math.cos(Math.atan2(dy, dx) - z.dir))); return a <= z.half || d * Math.sin(Math.min(Math.PI / 2, a - z.half)) < pad; }
  const u = dx * Math.cos(z.dir) + dy * Math.sin(z.dir), v = -dx * Math.sin(z.dir) + dy * Math.cos(z.dir); return u > -pad && u < z.len + pad && Math.abs(v) < z.w / 2 + pad;
}
/** Distance à laquelle une attaque a une chance de toucher. */
const reachOf = (m: BossMove) => Math.max(...m.zones.map(z => (z.form === 'cercle' ? (z.on === 'cible' ? 9 : z.r) : z.form === 'arc' ? z.r : z.len)));
function place(z: BossZone, c: Cr, dir: number, tx: number, ty: number, max: number): DangerZone {
  if (z.form === 'cercle') return { form: 'cercle', r: z.r, t: 0, max, ...(z.on === 'cible' ? { x: tx, y: ty } : { x: c.x, y: c.y }) };
  const at = { x: c.x, y: c.y, dir: dir + z.turn * RAD, t: 0, max }; return z.form === 'arc' ? { form: 'arc', r: z.r, half: (z.deg / 2) * RAD, ...at } : { form: 'rect', len: z.len, w: z.w, ...at };
}

/** Choisit et annonce une attaque. Faux si aucune n'est prête ou à portée. */
export function bossMove(g: Sim, c: Cr, d: EnemyDef, tx: number, ty: number, dt: number): boolean {
  const b = d.boss!; if (!c.fury && c.hp <= c.hpMax / 2) { c.fury = true; c.moveT = 0.9; c.sumT = Math.min(c.sumT ?? 0, 3); c.atkCd = Math.max(c.atkCd, 0.9); g.toast(`${d.name} se déchaîne !`, 'mauvais'); g.sfx('horn'); g.emit({ type: 'fx', kind: 'shout', x: c.x, y: c.y, r: 3.5 }); }
  else if (c.fury && c.hp >= c.hpMax * 0.95) c.fury = false; // rentré chez lui, il s'est remis
  c.moveT = (c.moveT ?? 2) - dt; if (c.moveT > 0) return false;
  const td = Math.hypot(tx - c.x, ty - c.y), all = c.fury ? b.two : b.one, near = all.filter(m => td < reachOf(m) + 0.3), l = near.length > 1 ? near.filter(m => m.name !== c.last) : near; if (!l.length || !g.ix.clear(c.x, c.y, tx, ty, false)) return false;
  const m = g.rng.pick(l), wind = m.wind * (c.fury ? HASTE : 1), dir = Math.atan2(ty - c.y, tx - c.x); c.last = m.name; c.dir = dir; c.anim = 'attack'; c.animT = 0;
  c.telegraph = { move: m, dir, t: 0, wind, wait: m.zones.filter(z => z.late > 0), zones: m.zones.filter(z => !z.late).map(z => place(z, c, dir, tx, ty, wind)) };
  g.emit({ type: 'text', x: c.x, y: c.y - 1.2 * (d.scale ?? 1), msg: m.name, color: '#ffb27a' }); g.sfx('horn'); return true;
}

/** Remplit les zones et les fait frapper. La cible d'une zone tardive est le joueur, là où il est alors. */
export function updateTelegraph(g: Sim, c: Cr, d: EnemyDef, dt: number) {
  const q = c.telegraph!, p = g.state.player; q.t += dt;
  for (const z of q.wait) if (z.late <= q.t) q.zones.push(place(z, c, q.dir, p.x, p.y, q.wind)); q.wait = q.wait.filter(z => z.late > q.t);
  for (const z of q.zones) { z.t += dt; if (z.t >= z.max) blow(g, c, d, z, q.move); if (!c.telegraph) return; }
  q.zones = q.zones.filter(z => z.t < z.max);
  if (!q.zones.length && !q.wait.length) { c.telegraph = undefined; c.moveT = PAUSE[c.fury ? 1 : 0] * g.rng.range(0.85, 1.15); c.atkCd = Math.max(c.atkCd, RECOVER); }
}
function blow(g: Sim, c: Cr, d: EnemyDef, z: DangerZone, m: BossMove) {
  const type = d.dmgType ?? 'physique', dmg = d.dmg[1] * m.mult * (c.k?.dmg ?? 1), p = g.state.player; c.anim = 'attack'; c.animT = 0; g.sfx('hit');
  if (z.form === 'cercle') g.emit({ type: 'fx', kind: 'explosion', x: z.x, y: z.y, r: z.r, dmgType: type });
  else if (z.form === 'arc') { for (const k of z.half > 1.2 ? [-0.5, 0.5] : [0]) g.emit({ type: 'fx', kind: 'slash', x: z.x, y: z.y, r: z.r, dir: z.dir + k * z.half, dmgType: type }); }
  else for (let u = z.w / 2; u < z.len; u += z.w) g.emit({ type: 'fx', kind: 'explosion', x: z.x + Math.cos(z.dir) * u, y: z.y + Math.sin(z.dir) * u, r: z.w / 2, dmgType: type });
  if (inZone(z, p.x, p.y)) hurtPlayer(g, dmg, type, z);
  for (const a of g.state.map.creatures) if (a.ally && a.hp > 0 && inZone(z, a.x, a.y)) hurtCreature(g, a as Cr, { dmg, type, from: z });
  if (m.dash && z.form === 'rect') g.ix.move(c, Math.cos(z.dir) * (z.len - 0.8), Math.sin(z.dir) * (z.len - 0.8), crRadius(d), whoOf(d));
}
