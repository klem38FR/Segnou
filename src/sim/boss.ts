/** Maîtres de l'histoire : attaques annoncées (cercle, anneau, arc, rectangle), déplacements, reflets, renforts, et seconde phase à la moitié de la vie. Tables : data/bossmoves.ts. */
import type { BossMove, BossZone, DangerZone, EnemyDef } from '../core/types';
import type { Sim } from './game';
import type { Cr } from './grid';
import { whoOf } from './grid';
import { roomSize } from './bossroom';
import { here } from './multi';
import { crRadius, hurtCreature, hurtPlayer } from './combat';
/** Vie et coups des renforts qu'un maître appelle : ils accourent à moitié prêts, sinon on n'atteint plus jamais leur maître. */
const RENFORT = 0.5, RENFORT_COUPS = 0.7;

/** Secondes entre deux attaques annoncées, par phase ; et part du délai d'annonce gardée en seconde phase. */
const PAUSE = [4.2, 3], HASTE = 0.92;
/** Souffle repris après une attaque annoncée : le moment de frapper. */
const RECOVER = 0.7;
/** Un corps touche la zone un peu avant que son centre y soit. */
const EDGE = 0.12;
/** Part des coups d'un reflet. Sol brûlant : part du coup, et secondes entre deux morsures. Vitesse d'une charge, en cases par seconde. */
const REFLET = 0.6, BRULE = 0.14, MORSURE = 0.5, CHARGE = 30;
const RAD = Math.PI / 180;

/** Le point est-il dans la zone ? `pad` élargit la zone. */
export function inZone(z: DangerZone, x: number, y: number, pad = EDGE): boolean {
  const dx = x - z.x, dy = y - z.y, d = Math.hypot(dx, dy);
  if (z.form === 'cercle') return d < z.r + pad;
  if (z.form === 'anneau') return d < z.r + pad && d > z.r0 - pad;
  if (z.form === 'arc') { if (d >= z.r + pad) return false; const a = Math.abs(Math.atan2(Math.sin(Math.atan2(dy, dx) - z.dir), Math.cos(Math.atan2(dy, dx) - z.dir))); return a <= z.half || d * Math.sin(Math.min(Math.PI / 2, a - z.half)) < pad; }
  const u = dx * Math.cos(z.dir) + dy * Math.sin(z.dir), v = -dx * Math.sin(z.dir) + dy * Math.cos(z.dir); return u > -pad && u < z.len + pad && Math.abs(v) < z.w / 2 + pad;
}
/** Distance à laquelle une attaque a une chance de toucher. */
const reachOf = (m: BossMove) => m.tp || m.zones.some(z => z.at) ? 99 : Math.max(...m.zones.map(z => (z.form === 'cercle' ? (z.on === 'cible' ? 9 : z.r) : z.form === 'arc' || z.form === 'anneau' ? z.r : z.len)));
function place(z: BossZone, c: Cr, dir: number, tx: number, ty: number, max: number): DangerZone {
  const o = z.at ? { x: c.home.x + z.at[0], y: c.home.y + z.at[1] } : z.form === 'cercle' && z.on === 'cible' ? { x: tx, y: ty } : { x: c.x, y: c.y }, at = { ...o, t: 0, max, ...(z.reste ? { reste: z.reste } : {}) };
  if (z.form === 'cercle') return { form: 'cercle', r: z.r, ...at }; if (z.form === 'anneau') return { form: 'anneau', r0: z.r0, r: z.r, ...at };
  const d = (z.at ? 0 : z.vise ? Math.atan2(ty - c.y, tx - c.x) : dir) + z.turn * RAD; return z.form === 'arc' ? { form: 'arc', r: z.r, half: (z.deg / 2) * RAD, dir: d, ...at } : { form: 'rect', len: z.len, w: z.w, dir: d, ...at };
}
/** Hors d'atteinte : au plafond ou sous l'eau, jusqu'à ce qu'il retombe. */
export const absent = (c: { telegraph?: Cr['telegraph'] }) => { const q = c.telegraph; return !!q && !!q.move.saut && q.move.saut !== 'bond' && q.t > 0.3 && !!(q.zones.length || q.wait.length); };

/** Bord de la salle dans une direction : la dernière case libre avant le mur, vue du centre. */
function bord(g: Sim, c: Cr, a: number, max = 9.5): { x: number; y: number } {
  let r = 1; while (r < max && g.ix.clear(c.home.x, c.home.y, c.home.x + Math.cos(a) * (r + 0.9), c.home.y + Math.sin(a) * (r + 0.9), true)) r += 0.3; return { x: c.home.x + Math.cos(a) * r, y: c.home.y + Math.sin(a) * r };
}
function pose(g: Sim, c: Cr, d: EnemyDef, x: number, y: number) { const f = g.ix.nearestFree(x, y, whoOf(d), 5); c.x = f.x; c.y = f.y; c.vx = c.vy = 0; }
function shift(g: Sim, c: Cr, d: EnemyDef, x: number, y: number) { g.emit({ type: 'fx', kind: 'blink', x: c.x, y: c.y, r: d.scale ?? 1, dmgType: d.dmgType }); pose(g, c, d, x, y); g.emit({ type: 'fx', kind: 'blink', x: c.x, y: c.y, r: d.scale ?? 1, dmgType: d.dmgType }); }
/** Téléportation, avant l'annonce : ce qui se dessine ensuite part toujours de l'endroit où il est. */
function blink(g: Sim, c: Cr, d: EnemyDef, how: BossMove['tp'], tx: number, ty: number) {
  if (how === 'centre') return shift(g, c, d, c.home.x, c.home.y);
  if (how === 'dos') { const a = Math.atan2(ty - c.y, tx - c.x); for (const o of [0, 0.7, -0.7, 1.4, -1.4]) { const x = tx + Math.cos(a + o) * 2, y = ty + Math.sin(a + o) * 2; if (g.ix.clear(tx, ty, x, y, true) && !g.ix.blocked(Math.floor(x), Math.floor(y), whoOf(d))) return shift(g, c, d, x, y); } return; }
  const a0 = Math.atan2(c.home.y - ty, c.home.x - tx) + g.rng.range(-0.6, 0.6), p = bord(g, c, a0, 6.5); shift(g, c, d, p.x, p.y);
}
/** Reflets : mêmes gestes, coups plus faibles, sans ombre. Ils se tiennent autour de la salle, à égale distance les uns des autres. */
function dedouble(g: Sim, c: Cr, d: EnemyDef, n: number, m: BossMove, wind: number, tx: number, ty: number) {
  const a0 = Math.atan2(c.y - c.home.y, c.x - c.home.x);
  for (let k = 1; k <= n; k++) {
    const p = bord(g, c, a0 + (k * Math.PI * 2) / (n + 1), 6.5), s = g.spawn(c.def, p.x, p.y, c.level); if (!s) continue; pose(g, s, d, p.x, p.y);
    s.leurre = c.eid; s.hp = c.hp; s.hpMax = c.hpMax; s.home = { ...c.home }; s.aiState = 'chase'; s.fury = c.fury; s.k = c.k && { ...c.k, dmg: c.k.dmg * REFLET }; annonce(g, s, m, wind, tx, ty); g.emit({ type: 'fx', kind: 'blink', x: s.x, y: s.y, r: d.scale ?? 1, dmgType: d.dmgType });
  }
}
/** Un reflet se dissipe : au premier coup reçu, ou son attaque finie. Ni butin, ni expérience, ni quête. */
export function dissipe(g: Sim, c: Cr) { c.hp = 0; c.anim = 'dead'; c.animT = 1.21; c.telegraph = undefined; g.emit({ type: 'fx', kind: 'blink', x: c.x, y: c.y, r: g.content.enemies[c.def]?.scale ?? 1, dmgType: g.content.enemies[c.def]?.dmgType }); }
export const dissipeTous = (g: Sim, c: Cr) => { c.traces = undefined; for (const o of g.state.map.creatures) if (o.leurre === c.eid && o.hp > 0) dissipe(g, o); };
function annonce(g: Sim, c: Cr, m: BossMove, wind: number, tx: number, ty: number) {
  const dir = Math.atan2(ty - c.y, tx - c.x); c.dir = dir; c.anim = 'attack'; c.animT = 0;
  c.telegraph = { move: m, dir, t: 0, wind, wait: m.zones.filter(z => z.late > 0), zones: m.zones.filter(z => !z.late).map(z => place(z, c, dir, ...dedans(g, c, m, tx, ty), wind)) };
}

/** Il ne saute pas hors de sa salle : la cible est ramenée au bord. */
function dedans(g: Sim, c: Cr, m: BossMove, x: number, y: number): [number, number] {
  if (!m.saut) return [x, y]; const r = roomSize(g.state.map.w), w = r.w / 2 - 1, h = r.h / 2 - 1; return [Math.max(c.home.x - w, Math.min(c.home.x + w, x)), Math.max(c.home.y - h, Math.min(c.home.y + h, y))];
}
/** Choisit et annonce une attaque. Faux si aucune n'est prête ou à portée. */
export function bossMove(g: Sim, c: Cr, d: EnemyDef, tx: number, ty: number, dt: number): boolean {
  const b = d.boss!; if (!c.fury && c.hp <= c.hpMax / 2) { c.fury = true; c.moveT = 0.9; c.sumT = Math.min(c.sumT ?? 0, 3); c.atkCd = Math.max(c.atkCd, 0.9); for (const o of here(g)) { o.toast(`${d.name} se déchaîne !`, 'mauvais'); o.sfx('horn'); } g.emit({ type: 'fx', kind: 'shout', x: c.x, y: c.y, r: 3.5 }); }
  else if (c.fury && c.hp >= c.hpMax * 0.95) c.fury = false; // rentré chez lui, il s'est remis
  c.moveT = (c.moveT ?? 2) - dt; if (c.moveT > 0) return false;
  const td = Math.hypot(tx - c.x, ty - c.y), all = c.fury ? b.two : b.one, near = all.filter(m => td < reachOf(m) + 0.3), l = near.length > 1 ? near.filter(m => m.name !== c.last) : near; if (!l.length || !g.ix.clear(c.x, c.y, tx, ty, false)) return false;
  const m = g.rng.pick(l), wind = m.wind * (c.fury ? HASTE : 1); c.last = m.name; if (m.tp) blink(g, c, d, m.tp, tx, ty); annonce(g, c, m, wind, tx, ty); if (m.doubles) dedouble(g, c, d, m.doubles, m, wind, tx, ty);
  const o = m.doubles ? { x: tx, y: ty - 1.6 } : { x: c.x, y: c.y - 1.8 * (d.scale ?? 1) } /* le nom ne désigne pas le vrai parmi ses reflets */; g.emit({ type: 'text', ...o, msg: m.name, color: '#ffb27a' }); g.sfx('horn'); return true;
}

/** Remplit les zones et les fait frapper. La cible d'une zone tardive est le joueur, là où il est alors. */
export function updateTelegraph(g: Sim, c: Cr, d: EnemyDef, dt: number) {
  const q = c.telegraph!, p = g.state.player; q.t += dt; rush(g, c, d, dt);
  for (const z of q.wait) if (z.late <= q.t) { const n = place(z, c, q.dir, ...dedans(g, c, q.move, p.x, p.y), q.wind); q.zones.push(n); if (z.form === 'rect' && z.vise) { c.dir = n.form === 'rect' ? n.dir : c.dir; c.anim = 'attack'; c.animT = 0; } } q.wait = q.wait.filter(z => z.late > q.t);
  for (const z of q.zones) { z.t += dt; if (z.t >= z.max) blow(g, c, d, z, q.move); if (!c.telegraph) return; }
  q.zones = q.zones.filter(z => z.t < z.max);
  if (!q.zones.length && !q.wait.length && !c.rush) { c.telegraph = undefined; if (c.leurre !== undefined) return dissipe(g, c); c.moveT = PAUSE[c.fury ? 1 : 0] * g.rng.range(0.85, 1.15); c.atkCd = Math.max(c.atkCd, RECOVER); const s = q.move.sonne; if (s) { c.atkCd = Math.max(c.atkCd, s); c.moveT += s; c.statuses = c.statuses.filter(o => o.id !== 'etourdi'); c.statuses.push({ id: 'etourdi', t: s, dps: 0 }); } }
}
function rush(g: Sim, c: Cr, d: EnemyDef, dt: number) { const r = c.rush; if (!r) return; const v = Math.min(r.left, CHARGE * dt), got = g.ix.move(c, Math.cos(r.dir) * v, Math.sin(r.dir) * v, crRadius(d), whoOf(d)); r.left -= v; if (r.left < 0.01 || got < v * 0.3) c.rush = undefined; }
/** Sol qui brûle encore : une morsure de temps en temps à qui y reste. */
export function updateTraces(g: Sim, c: Cr, d: EnemyDef, dt: number) {
  const l = c.traces!; c.burnT = Math.max(0, (c.burnT ?? 0) - dt); for (const z of l) z.t -= dt; c.traces = l.filter(z => z.t > 0); if (!c.traces.length) { c.traces = undefined; return; }
  if (c.burnT <= 0) for (const o of here(g)) { const p = o.state.player; if (c.traces.some(z => inZone(z, p.x, p.y, 0)) && hurtPlayer(o, d.dmg[1] * BRULE * (c.k?.dmg ?? 1), d.dmgType ?? 'feu', { x: p.x, y: p.y })) c.burnT = MORSURE; }
}
/** Renforts : deux par deux, des bords opposés de la salle, jamais à côté du joueur. */
export function renforts(g: Sim, c: Cr, d: EnemyDef, dt: number) {
  const b = d.boss!, p = g.state.player; if (!b.summons || !b.summonEvery || (b.tard && !c.fury)) return; c.sumT = (c.sumT ?? b.summonEvery * 0.5) - dt; if (c.sumT > 0) return; c.sumT = b.summonEvery;
  if (g.state.map.creatures.filter(o => o.def === b.summons && o.hp > 0 && !o.ally).length >= 4) return; const a0 = Math.atan2(p.y - c.home.y, p.x - c.home.x) + Math.PI / 2;
  for (let k = 0; k < 2; k++) { const q = bord(g, c, a0 + k * Math.PI + g.rng.range(-0.5, 0.5)), f = g.ix.nearestFree(q.x, q.y, whoOf(g.content.enemies[b.summons]), 6), s = g.spawn(b.summons, f.x, f.y, Math.max(1, c.level - 2), false, !!c.k); if (s) { s.hp = s.hpMax = Math.round(s.hpMax * RENFORT); if (s.k) s.k.dmg *= RENFORT_COUPS; s.aiState = 'chase'; s.home = { ...c.home }; s.atkCd = 1.2; s.dir = Math.atan2(p.y - s.y, p.x - s.x); g.emit({ type: 'fx', kind: 'summon', x: s.x, y: s.y, r: 1.4 }); } }
  for (const o of here(g)) { o.toast(b.appel ?? `${d.name} appelle des renforts !`, 'mauvais'); o.sfx('horn'); }
}
function blow(g: Sim, c: Cr, d: EnemyDef, z: DangerZone, m: BossMove) {
  const type = d.dmgType ?? 'physique', dmg = d.dmg[1] * m.mult * (c.k?.dmg ?? 1); c.anim = 'attack'; c.animT = 0; g.sfx('hit');
  if (m.saut && z.form === 'cercle') pose(g, c, d, z.x, z.y);
  if (z.form === 'cercle') g.emit({ type: 'fx', kind: 'explosion', x: z.x, y: z.y, r: z.r, dmgType: type });
  else if (z.form === 'anneau') { const u = (z.r - z.r0) / 2, R = z.r0 + u, n = Math.round((Math.PI * R) / u); for (let k = 0; k < n; k++) g.emit({ type: 'fx', kind: 'explosion', x: z.x + Math.cos((k * 2 * Math.PI) / n) * R, y: z.y + Math.sin((k * 2 * Math.PI) / n) * R, r: u, dmgType: type }); }
  else if (z.form === 'arc') { for (const k of z.half > 1.2 ? [-0.5, 0.5] : [0]) g.emit({ type: 'fx', kind: 'slash', x: z.x, y: z.y, r: z.r, dir: z.dir + k * z.half, dmgType: type }); }
  else for (let u = z.w / 2; u < z.len; u += z.w * (z.len > 9 ? 2 : 1)) g.emit({ type: 'fx', kind: 'explosion', x: z.x + Math.cos(z.dir) * u, y: z.y + Math.sin(z.dir) * u, r: z.w / 2, dmgType: type });
  for (const o of here(g)) if (inZone(z, o.state.player.x, o.state.player.y)) hurtPlayer(o, dmg, type, z);
  for (const a of g.state.map.creatures) if (a.ally && a.hp > 0 && inZone(z, a.x, a.y)) hurtCreature(g, a as Cr, { dmg, type, from: z });
  if (z.reste) (c.traces ??= []).push({ ...z, t: z.reste, max: z.reste });
  if (m.dash && z.form === 'rect') { c.dir = z.dir; c.rush = { dir: z.dir, left: z.len - 0.8 }; }
}
