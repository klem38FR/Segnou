/** Comportements des créatures, poursuite, boss, apparitions, tours et pièges. */
import type { BiomeDef, EnemyDef, VillagerState } from '../core/types';
import { T } from '../core/types';
import type { Sim } from './game';
import type { Cr } from './grid';
import { whoOf } from './grid';
import { crRadius, defOf, rivaux, has, hitR, hurtCreature, hurtPlayer, shoot } from './combat';
import { bossMove, dissipe, renforts, updateTelegraph, updateTraces } from './boss';
import { damageStruct } from './build';
import { domainAltar, questOf, siege, wantsAltar } from './autel';
import { focusOf, here } from './multi';
import { guardNear, guardsUp, hurtGuard } from './guards';
import { enRoute, etape, FOUILLE, oublie, refuse, renonce } from './trajet';
import { coupDe, tickBonus } from './partage';
import { BOSS_SLOW, BOSS_WIND, groupLevel, wildGap } from '../core/scaling';

export const ACTIVE = 30, DESPAWN = 46;
/** Statut infligé, ses dégâts suivant ceux de la créature. */
const statusOf = (c: Cr, d: EnemyDef) => c.k && d.status?.dps ? { ...d.status, dps: Math.round(d.status.dps * c.k.dmg / (c.chef ?? 1) * 10) / 10 } : d.status; // un saignement ne s'évite plus une fois reçu : celui d'un maître n'est pas triplé
/** Dégâts d'une créature : adaptés au niveau de l'instance, ou légèrement relevés dans le monde. */
const scaleOf = (c: Cr, d: EnemyDef) => c.k ? c.k.dmg * (c.boost ?? 1) : (1 + Math.max(0, c.level - d.level) * 0.08) * (c.boost ?? 1);
/** Plus long détour d'une invocation pour une proie, en tuiles. */
const DETOUR = 45;
type C = Cr & { wind?: number; side?: number; sideT?: number; lost?: number };

function step(g: Sim, c: C, d: EnemyDef, ang: number, speed: number, dt: number): number {
  const m = g.state.map, t = m.tiles[Math.floor(c.y) * m.w + Math.floor(c.x)]; const v = speed * (has(c, 'gel') ? 0.5 : 1); let who = whoOf(d);
  if (t === T.WATER && who === 'terrestre') { const o = g.ix.nearestFree(c.x, c.y, 'terrestre'); ang = Math.atan2(o.y - c.y, o.x - c.x); c.sideT = 0; who = 'creature'; } // tombée à l'eau : elle regagne la rive
  if (c.sideT && c.sideT > 0) { c.sideT -= dt; ang += c.side ?? 0; }
  const want = v * dt, got = g.ix.move(c, Math.cos(ang) * want, Math.sin(ang) * want, crRadius(d), who); c.vx = Math.cos(ang) * v; c.vy = Math.sin(ang) * v; c.dir = ang;
  if (got < want * 0.35) { c.stuck = (c.stuck ?? 0) + dt; if (c.stuck > 0.25 && !(c.sideT && c.sideT > 0)) { c.side = (g.rng.chance(0.5) ? 1 : -1) * g.rng.range(0.9, 1.7); c.sideT = g.rng.range(0.3, 0.7); } } else c.stuck = Math.max(0, (c.stuck ?? 0) - dt * 2);
  if (c.anim !== 'walk' && !(c.anim === 'attack' && c.animT < 0.45)) { c.anim = 'walk'; c.animT = 0; } return got;
}
function rest(c: C) { c.vx = c.vy = 0; if (c.anim !== 'idle' && !(c.anim === 'attack' && c.animT < 0.45)) { c.anim = 'idle'; c.animT = 0; } }
/** Va vers un point : ligne droite si dégagée, sinon champ de distances partagé (vers le joueur) ou trajet propre, portes comprises. Renvoie faux si le but est inaccessible : la créature s'arrête au lieu de pousser le mur. */
function seek(g: Sim, c: C, d: EnemyDef, tx: number, ty: number, speed: number, dt: number, onPlayer: boolean, max?: number): boolean {
  const who = whoOf(d), to = (x: number, y: number) => { step(g, c, d, Math.atan2(y - c.y, x - c.x), speed, dt); return true; }, cx = Math.floor(c.x), cy = Math.floor(c.y), r = crRadius(d);
  const bute = (c.stuck ?? 0) >= 0.25 || enRoute(c); // accroché à un coin : il garde son trajet jusqu'à voir passer tout son corps
  if (g.ix.clear(c.x, c.y, tx, ty, true, who) && (!bute || Math.hypot(tx - c.x, ty - c.y) < 1 || g.ix.wide(c.x, c.y, tx, ty, r - 0.04, who))) { oublie(c); return to(tx, ty); }
  if (onPlayer && (c.raid || !bute)) {
    const f = c.raid ? g.flowRaid() : g.flowPlayer(), n = f.next(cx, cy); if (n) { oublie(c); return (c.raid && breakAt(g, c, d, n.x, n.y, dt)) || to(n.x + 0.5, n.y + 0.5); }
    if (c.raid || f.at(cx, cy) < 1) return to(tx, ty);
  }
  const q = etape(g, c, tx, ty, r, who, speed * dt, max); if (q === 'attente') return true; if (q) return to(q.x, q.y);
  if (Math.max(Math.abs(tx - c.x), Math.abs(ty - c.y)) > FOUILLE - 1) return to(tx, ty); // trop loin pour chercher : il se rapproche d'abord
  if ((c.stuck ?? 0) < 0.25 && g.ix.clear(c.x, c.y, tx, ty, false)) to(tx, ty); else rest(c); // il voit sa cible, de l'autre côté de l'eau : il vient jusqu'à la rive
  return false;
}
function breakAt(g: Sim, c: C, d: EnemyDef, x: number, y: number, dt: number): boolean {
  if (!g.ix.st[y * g.state.map.w + x]) return false; const s = g.ix.structAt(x, y); if (!s) return false;
  if (Math.hypot(x + 0.5 - c.x, y + 0.5 - c.y) > 1.15 + crRadius(d)) { step(g, c, d, Math.atan2(y + 0.5 - c.y, x + 0.5 - c.x), d.speed, dt); return true; }
  rest(c); c.dir = Math.atan2(y + 0.5 - c.y, x + 0.5 - c.x); if (c.atkCd <= 0) { c.atkCd = d.interval; c.anim = 'attack'; c.animT = 0; damageStruct(g, s, g.rng.range(d.dmg[0], d.dmg[1]) * (c.raid ? 1 : scaleOf(c, d))); g.sfx('hit'); } return true;
}
function strike(g: Sim, c: C, d: EnemyDef, t: C | VillagerState | null) {
  if (c.ally && !t) return; /* sa proie vient de tomber : il ne se retourne pas contre son maître */ const p = g.state.player, a = t ?? p, dmg = g.rng.range(d.dmg[0], d.dmg[1]) * scaleOf(c, d) * coupDe(c, d.dmgType ?? 'physique'), type = d.dmgType ?? 'physique';
  if (d.projectileSpeed) { const lead = Math.hypot(a.x - c.x, a.y - c.y) / d.projectileSpeed * 0.5; const ang = Math.atan2(a.y + a.vy * lead - c.y, a.x + a.vx * lead - c.x) + g.rng.range(-0.06, 0.06); shoot(g, c.x, c.y, ang, d.projectileSpeed, d.range + 2, dmg, type, c.ally ? 'joueur' : 'ennemi', { status: statusOf(c, d), ally: c.ally, src: c.def, own: c.ally ? c.own ?? 0 : undefined }); if (type !== 'physique') g.sfx(type === 'feu' ? 'fire' : 'arrow'); return; }
  if (Math.hypot(a.x - c.x, a.y - c.y) > d.range + 0.55 + (t ? 0.3 : 0)) return;
  g.emit({ type: 'fx', kind: 'slash', x: c.x, y: c.y, r: d.range, dir: c.dir, dmgType: type });
  if (t && 'job' in t) hurtGuard(g, t, dmg, type, c, statusOf(c, d)); else if (t) hurtCreature(g, t, { dmg, type, status: d.status, from: c }); else hurtPlayer(g, dmg, type, c, statusOf(c, d));
}
const safeZone = (g: Sim, x: number, y: number) => g.state.map === g.state.world && g.state.map.places.some(q => (q.kind === 'ville' || q.kind === 'comptoir') && Math.max(Math.abs(q.x - x), Math.abs(q.y - y)) < q.r + 1.5);

export function updateCreatures(g0: Sim, dt: number) {
  const m = g0.state.map, list = m.creatures as C[], town = new Map<Sim, boolean>(); let gone = false, g = g0; const act: C[] = [];
  for (const c of list) {
    c.animT += dt; if (c.flash > 0) c.flash = Math.max(0, c.flash - dt); if (c.hp <= 0) { if (c.animT > 1.2) gone = true; continue; }
    g = focusOf(g0, c, here(g0)); const p = g.state.player; let inTown = town.get(g); if (inTown === undefined) town.set(g, inTown = safeZone(g, p.x, p.y)); // `g` : le joueur dont cette créature s'occupe
    const dp = Math.hypot(c.x - p.x, c.y - p.y); if (dp > ACTIVE && !c.ally && !c.raid && !c.quest && !guardNear(g, c.x, c.y, 12) /* un garde se bat même au loin : sa proie ne reste pas figée */) { c.vx = c.vy = 0; if (m === g.state.world && dp > DESPAWN) { c.hp = -1; c.animT = 9; gone = true; } continue; }
    const d = g.content.enemies[c.def]; if (!d) { gone = true; c.hp = -1; c.animT = 9; continue; } act.push(c); c.atkCd = Math.max(0, c.atkCd - dt); c.aiT += dt;
    tickBonus(c, dt); if (c.life !== undefined) { c.life -= dt; if (c.life <= 0) { c.hp = 0; c.animT = 0.6; c.anim = 'dead'; g.emit({ type: 'fx', kind: 'summon', x: c.x, y: c.y, r: 0.8 }); continue; } }
    if (c.traces) updateTraces(g, c, d, dt); if (c.leurre !== undefined && !c.telegraph) { dissipe(g, c); gone = true; continue; }
    if (c.telegraph) { rest(c); if (d.boss) updateTelegraph(g, c, d, dt); else c.telegraph = undefined; continue; }
    if (has(c, 'etourdi')) { rest(c); c.wind = undefined; continue; }
    if (c.wind !== undefined) { c.wind -= dt; c.vx = c.vy = 0; if (c.wind <= 0) { c.wind = undefined; strike(g, c, d, c.target !== null ? (list.find(o => o.eid === c.target && o.hp > 0) ?? guardsUp(g).find(v => v.eid === c.target) ?? rivaux(g).find(o => o.eid === c.target) ?? null) : null); } continue; }
    if (c.ally) ally(g, c, d, list, dt); else if (c.raid) raider(g, c, d, dp, dt); else if (!assaut(g, c, d, dp, dt)) hostile(g, c, d, dp, list, dt, inTown && !c.quest);
  }
  g = g0; for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) { const a = act[i], b = act[j], dx = b.x - a.x, dy = b.y - a.y; if (Math.abs(dx) > 0.7 || Math.abs(dy) > 0.7) continue; const e = Math.hypot(dx, dy) || 0.01, need = 0.62; if (e < need) { const k = (need - e) * 0.25; g.ix.move(a, (-dx / e) * k, (-dy / e) * k, 0.3, whoOf(g.content.enemies[a.def])); g.ix.move(b, (dx / e) * k, (dy / e) * k, 0.3, whoOf(g.content.enemies[b.def])); } }
  if (g.ix.spikes) for (const c of act) if (!c.ally && c.hp > 0) { const s = g.ix.structAt(Math.floor(c.x), Math.floor(c.y)), z = s && g.content.builds[s.def]?.spikes; if (z && (c.shootT ?? 0) < g.clock) { c.shootT = g.clock + 0.9; hurtCreature(g, c, { dmg: z.dmg, type: 'physique', from: { x: s!.x + 0.5, y: s!.y + 0.5 } }); damageStruct(g, s!, 3); } }
  if (gone) m.creatures = m.creatures.filter(c => c.hp > 0 || c.animT <= 1.2);
}
function begin(c: C, x: number, y: number, target: number | null, d: EnemyDef) { c.dir = Math.atan2(y - c.y, x - c.x); c.wind = d.projectileSpeed ? 0.4 : Math.min(0.45, 0.2 + d.interval * 0.12); c.target = target; c.atkCd = d.interval; if (c.chef) { c.wind = Math.max(c.wind, BOSS_WIND); c.atkCd *= BOSS_SLOW; } c.anim = 'attack'; c.animT = 0; c.vx = c.vy = 0; }
function ally(g: Sim, c: C, d: EnemyDef, list: C[], dt: number) {
  const p = g.state.player, dp = Math.hypot(c.x - p.x, c.y - p.y), voit = (o: { x: number; y: number }) => g.ix.clear(c.x, c.y, o.x, o.y, false); let t: C | null = null, bd = 9, bk = 1e9;
  const rejoint = () => { const f = g.ix.nearestFree(p.x, p.y, whoOf(d)); if (Math.hypot(f.x - p.x, f.y - p.y) < dp - 1.5) { c.x = f.x; c.y = f.y; c.stuck = 0; oublie(c); } };
  if (dp > (enRoute(c) ? 30 : 15)) return rejoint(); // un détour peut l'éloigner un peu plus de son maître
  for (const o of [...list, ...rivaux(g)] as C[]) {
    const ai = defOf(g, o)?.ai; if (!g.adverse(o) || o.hp <= 0 || ai === 'fuyard' || (ai === 'neutre' && o.aiState !== 'chase')) continue;
    const e = Math.hypot(o.x - c.x, o.y - c.y); if (e >= (c.target === o.eid && enRoute(c) ? 30 : 9) /* un détour l'en éloigne d'abord */ || Math.hypot(o.x - p.x, o.y - p.y) >= 13 || refuse(g, c, o.eid)) continue; const k = e + (voit(o) ? 0 : 9) - (c.target === o.eid ? 1.5 : 0); if (k < bk) { bk = k; bd = e; t = o; } // d'abord ce qu'il voit, et sans hésiter entre deux proies
  }
  c.target = t?.eid ?? null;
  if (t) { if (bd < d.range + hitR(defOf(g, t)) && voit(t)) { rest(c); if (c.atkCd <= 0) begin(c, t.x, t.y, t.eid, d); } else if (!seek(g, c, d, t.x, t.y, d.speed, dt, false, DETOUR)) renonce(g, c, t.eid); }
  else if (dp > 2.4) { if (!seek(g, c, d, p.x, p.y, Math.max(d.speed, dp > 5 ? 6 : 0), dt, true)) rejoint(); } else rest(c);
}
function raider(g: Sim, c: C, d: EnemyDef, dp: number, dt: number) {
  // un garde plus proche que le joueur, et à découvert : c'est lui qu'il affronte
  const q = guardNear(g, c.x, c.y, Math.min(9, dp)); if (q && (q.d <= d.range + 0.2 || d.projectileSpeed || g.ix.clear(c.x, c.y, q.v.x, q.v.y, true, whoOf(d)))) { const see = g.ix.clear(c.x, c.y, q.v.x, q.v.y, false); if (see) { if (q.d <= (d.projectileSpeed ? d.range : d.range + 0.2)) { rest(c); if (c.atkCd <= 0) begin(c, q.v.x, q.v.y, q.v.eid, d); } else seek(g, c, d, q.v.x, q.v.y, d.speed, dt, false); return; } }
  const p = g.state.player; if (d.projectileSpeed && dp < d.range && g.ix.clear(c.x, c.y, p.x, p.y, false)) { rest(c); if (c.atkCd <= 0) begin(c, p.x, p.y, null, d); return; }
  if (dp < 9) { if (dp <= d.range + 0.2 && !d.projectileSpeed) { rest(c); if (c.atkCd <= 0) begin(c, p.x, p.y, null, d); return; } seek(g, c, d, p.x, p.y, d.speed, dt, true); return; }
  // l'autel d'abord ; au contact d'une autre construction, il la démolit ; sinon il marche vers le cœur du domaine
  const al = domainAltar(g), D = al && !al.out && g.content.builds[al.def]; if (al && D) { const ex = Math.max(al.x, Math.min(c.x, al.x + D.w)), ey = Math.max(al.y, Math.min(c.y, al.y + D.h)); if (Math.hypot(ex - c.x, ey - c.y) < 0.95 + crRadius(d)) { rest(c); c.dir = Math.atan2(al.y + D.h / 2 - c.y, al.x + D.w / 2 - c.x); if (c.atkCd <= 0) { c.atkCd = d.interval; c.anim = 'attack'; c.animT = 0; damageStruct(g, al, g.rng.range(d.dmg[0], d.dmg[1]) * Number(g.state.flags.raidSiege ?? 1)); g.sfx('hit'); } return; } }
  const cx = Math.floor(c.x), cy = Math.floor(c.y); for (const [i, j] of [[0, -1], [1, 0], [0, 1], [-1, 0], [0, 0]]) { const s = g.ix.structAt(cx + i, cy + j), b = s && g.content.builds[s.def]; if (s && b && !b.floor && !b.spikes) { rest(c); c.dir = Math.atan2(j, i); if (c.atkCd <= 0) { c.atkCd = d.interval; c.anim = 'attack'; c.animT = 0; damageStruct(g, s, g.rng.range(d.dmg[0], d.dmg[1]) * (c.raid ? 1 : scaleOf(c, d))); g.sfx('hit'); } return; } }
  const n = g.flowBase()?.next(cx, cy) ?? g.flowFar()?.next(cx, cy); if (n) { if (!breakAt(g, c, d, n.x, n.y, dt)) step(g, c, d, Math.atan2(n.y + 0.5 - c.y, n.x + 0.5 - c.x), d.speed, dt); }
  else { let b: { x: number; y: number } = p, bd = dp; for (const s of g.state.world.structs) { const e = Math.hypot(s.x - c.x, s.y - c.y); if (e < bd) { bd = e; b = { x: s.x + 0.5, y: s.y + 0.5 }; } } step(g, c, d, Math.atan2(b.y - c.y, b.x - c.x), d.speed, dt); }
}
/** Assaillant d'une quête : rien ne le fait renoncer, pas même le bourg. Vrai s'il s'occupe de l'autel, faux s'il en a après le joueur. */
function assaut(g: Sim, c: C, d: EnemyDef, dp: number, dt: number): boolean {
  const q = c.quest ? questOf(g, c.quest) : undefined; if (!q) return false; c.aiState = 'chase'; if (!q.autel || q.autel.hp <= 0) return false;
  if (!wantsAltar(c, dp, g.state.over) && (c.lost ?? 0) < 4) return false; // joueur hors d'atteinte : l'autel, faute de mieux
  siege(g, c, d, q, ang => step(g, c, d, ang, d.speed, dt), () => rest(c), g.rng.range(d.dmg[0], d.dmg[1]) * scaleOf(c, d)); c.lost = Math.max(0, (c.lost ?? 0) - dt * 0.5); return true;
}
/** Direction de fuite : si un mur la barre, la plus proche qui soit ouverte. */
function fuite(g: Sim, c: C, d: EnemyDef, ang: number): number {
  const s = c.eid % 2 ? 1 : -1; for (const o of [0, 0.6, -0.6, 1.2, -1.2, 1.8, -1.8]) { const a = ang + o * s; if (g.ix.clear(c.x, c.y, c.x + Math.cos(a) * 1.8, c.y + Math.sin(a) * 1.8, true, whoOf(d))) return a; } return ang;
}
function hostile(g: Sim, c: C, d: EnemyDef, dp: number, list: C[], dt: number, inTown: boolean) {
  const p = g.state.player, over = g.state.over;
  if (d.ai === 'fuyard') {
    if (c.aiState === 'flee') { if (dp > 13 && c.aiT > 2) { c.aiState = 'idle'; c.aiT = 0; } else step(g, c, d, fuite(g, c, d, Math.atan2(c.y - p.y, c.x - p.x) + Math.sin(c.aiT * 2 + c.eid) * 0.4), d.speed, dt); return; }
    if (dp < d.aggro * 0.75 && !over) { c.aiState = 'flee'; c.aiT = 0; return; }
  } else if (c.aiState !== 'chase' && c.aiState !== 'return' && d.ai !== 'neutre' && !over && !inTown && dp < d.aggro * (c.boss ? 1 : 0.8 + 0.3 * (1 - g.daylight())) && g.ix.clear(c.x, c.y, p.x, p.y, false)) { c.aiState = 'chase'; c.aiT = 0; c.lost = 0; g.alertPack(c); if (c.boss) { g.toast(`${d.name} t'a repéré !`, 'mauvais'); g.sfx('horn'); } }
  if (c.aiState === 'chase') {
    const homeD = Math.hypot(c.x - c.home.x, c.y - c.home.y);
    const near = guardNear(g, c.x, c.y, 12); if (!c.quest && ((!near && (over || inTown || (!g.arena && dp > d.aggro * 2 + 6))) || homeD > (c.boss ? 20 : 30) || (c.lost ?? 0) > 6 || safeZone(g, c.x, c.y))) { c.aiState = 'return'; c.aiT = 0; c.lost = 0; return; }
    // cible : le joueur, ou une invocation plus proche
    let t: C | VillagerState | null = null, td = over || inTown ? 1e9 : dp; const voit = td < 1e9 && g.ix.clear(c.x, c.y, p.x, p.y, false), bon = (o: C | VillagerState) => !refuse(g, c, o.eid) && (!voit || g.ix.clear(c.x, c.y, o.x, o.y, false)); // il ne quitte pas un joueur en vue pour une proie derrière un mur
    for (const o of list) if (o.ally && o.hp > 0) { const e = Math.hypot(o.x - c.x, o.y - c.y); if (e < td - 0.5 && bon(o)) { td = e; t = o; } } if (near && near.d < td - 0.5 && bon(near.v)) { td = near.d; t = near.v; }
    const tx = t ? t.x : p.x, ty = t ? t.y : p.y, eid = t?.eid ?? null;
    if (c.boss && d.boss) {
      if (bossMove(g, c, d, tx, ty, dt)) return; renforts(g, c, d, dt);
    }
    const perdu = () => { if (t) renonce(g, c, t.eid); else c.lost = (c.lost ?? 0) + dt; };
    const see = g.ix.clear(c.x, c.y, tx, ty, false); const face = Math.atan2(ty - c.y, tx - c.x);
    if (d.projectileSpeed) {
      if (see && td < d.range * 0.45 && !c.boss) { step(g, c, d, face + Math.PI, d.speed * 0.85, dt); c.dir = face; if (c.atkCd <= 0 && ((c.stuck ?? 0) > 0.1 || c.aiT > 1.5)) { c.aiT = 0; begin(c, tx, ty, eid, d); } }
      else if (see && td <= d.range) { rest(c); c.dir = face; if (c.atkCd <= 0) begin(c, tx, ty, eid, d); } else if (!seek(g, c, d, tx, ty, d.speed, dt, !t)) perdu(); return;
    }
    if (td <= d.range + 0.15 && see) { rest(c); c.dir = face; if (c.atkCd <= 0) begin(c, tx, ty, eid, d); }
    else if (!seek(g, c, d, tx, ty, d.speed, dt, !t)) perdu(); else c.lost = Math.max(0, (c.lost ?? 0) - dt); return;
  }
  if (c.aiState === 'return') { const dh = Math.hypot(c.home.x - c.x, c.home.y - c.y); c.hp = Math.min(c.hpMax, c.hp + c.hpMax * 0.12 * dt); if (dh < 1.2 || c.aiT > (enRoute(c) ? 20 : 9) || !seek(g, c, d, c.home.x, c.home.y, d.speed, dt, false)) { c.aiState = 'idle'; c.aiT = 0; oublie(c); if (dh > 12 || (!c.boss && !g.ix.clear(c.x, c.y, c.home.x, c.home.y, false))) c.home = { x: c.x, y: c.y }; /* sans chemin du retour, il s'installe là */ } return; }
  // flânerie
  c.wx ??= c.x; c.wy ??= c.y; if (c.aiT > 3 + (c.eid % 5)) { c.aiT = 0; if (g.rng.chance(0.65)) for (let k = 0; k < 4; k++) { const x = c.home.x + g.rng.range(-4, 4), y = c.home.y + g.rng.range(-4, 4); if (g.ix.clear(c.x, c.y, x, y, true, whoOf(d)) && !g.ix.blocked(Math.floor(x), Math.floor(y), whoOf(d))) { c.wx = x; c.wy = y; break; } } }
  const dw = Math.hypot(c.wx - c.x, c.wy - c.y); if (dw > 0.4 && (c.stuck ?? 0) < 0.6) { step(g, c, d, Math.atan2(c.wy - c.y, c.wx - c.x), d.speed * 0.35, dt); c.aiState = 'wander'; } else { rest(c); c.wx = c.x; c.wy = c.y; c.stuck = 0; c.aiState = 'idle'; }
}

/** Apparitions hors de vue, selon biome, heure et distance au départ. */
export function spawnWild(g: Sim, near = 23, far = 30, calm = false) {
  const s = g.state, m = s.world, p = s.player; if (s.map !== m || s.raidActive) return; const night = g.daylight() < 0.35, biome: BiomeDef | undefined = g.content.biomes[g.biomeAt(p.x, p.y)]; const cap = (night ? 11 : 8) + Math.min(4, biome?.danger ?? 1);
  const seul = g.peers.length < 2, autour = m.creatures.filter(c => c.hp > 0 && !c.ally && (seul || Math.hypot(c.x - p.x, c.y - p.y) < DESPAWN)); if (autour.length >= cap) return; // à plusieurs, chacun a la faune de ses alentours
  const ref = Math.round(groupLevel(g.levels()));
  // débutant près du départ : rien au-dessus de son niveau, trois menaces à la fois
  const crowd = autour.filter(c => ['agressif', 'tireur'].includes(g.content.enemies[c.def]?.ai ?? '')).length >= 2;
  for (let k = 0; k < 6; k++) {
    const a = g.rng.next() * Math.PI * 2, r = g.rng.range(near, far), x = Math.floor(p.x + Math.cos(a) * r), y = Math.floor(p.y + Math.sin(a) * r); if (x < 6 || y < 6 || x > m.w - 7 || y > m.h - 7 || g.wix.blocked(x, y, 'creature') || (!seul && g.peers.some(o => o !== g && o.state.map === m && Math.hypot(o.state.player.x - x, o.state.player.y - y) < near - 1))) continue;
    const t = m.tiles[y * m.w + x]; if (t === T.BRIDGE || t === T.COBBLE || t === T.WATER) continue; if (m.places.some(q => q.kind !== 'cave' && Math.hypot(q.x - x, q.y - y) < q.r * (q.kind === 'depart' ? 1 : 1.45) + 4)) continue;
    if (g.wix.lights.some(l => Math.hypot(l.x - x, l.y - y) < l.r + 8) || m.structs.some(st => Math.abs(st.x - x) < 11 && Math.abs(st.y - y) < 11)) continue;
    const far0 = Math.hypot(x - m.w / 2, y - m.h / 2), debut = far0 < (s.gen < 3 ? 45 : 65) /* jusqu'aux abords du premier village */ && p.level < 5, maxL = Math.min(2 + far0 * 0.115, ref + (debut ? 0 : 6)); const b = g.content.biomes[g.biomeAt(x, y)]; if (!b) continue;
    const e = g.rng.weighted(b.spawns.filter(q => { const d = g.content.enemies[q.id]; return d && d.family !== 'allie' && (!q.night || night) && d.level <= maxL && (!calm || d.ai === 'fuyard') && !(debut && crowd && (d.ai === 'agressif' || d.ai === 'tireur')) && !(far0 < 30 && d.ai === 'agressif' && !night && g.day() < 2); })); if (!e) continue;
    const d = g.content.enemies[e.id], n = d.pack ? Math.min(g.rng.int(d.pack[0], d.pack[1]), s.difficulty === 'paisible' ? 2 : 9, far0 < 45 || debut ? 2 : 9) : 1; const lv = Math.max(1, ref + wildGap(far0 / 130, g.rng.next())); // l'espèce dépend du lieu, le niveau du joueur
    for (let i = 0; i < n; i++) { const f = g.wix.nearestFree(x + g.rng.range(-1.5, 1.5), y + g.rng.range(-1.5, 1.5), whoOf(d), 4); g.spawn(e.id, f.x, f.y, lv, false, true); } return;
  }
}
/** Tours : tirent sur l'ennemi le plus proche. */
export function updateTowers(g: Sim, dt: number) {
  if (g.state.map !== g.state.world) return;
  for (const s of g.wix.towers) {
    const d = g.content.builds[s.def], t = d.tower!, cd = (g.towerCd.get(s.sid) ?? 0) - dt; if (cd > 0) { g.towerCd.set(s.sid, cd); continue; }
    const cx = s.x + d.w / 2, cy = s.y + d.h / 2; let b: Cr | null = null, bd = t.range;
    for (const c of g.state.world.creatures) if (!c.ally && c.hp > 0 && (c.raid || c.aiState === 'chase' || g.content.enemies[c.def]?.ai === 'agressif')) { const e = Math.hypot(c.x - cx, c.y - cy); if (e < bd) { bd = e; b = c; } }
    if (!b) { g.towerCd.set(s.sid, 0.3); continue; }
    g.towerCd.set(s.sid, t.interval); hurtCreature(g, b, { dmg: t.dmg * (b.k?.hp ?? 1), /* le domaine tient, quel que soit le niveau du joueur */ type: 'physique', from: { x: cx, y: cy }, domain: true }); g.emit({ type: 'fx', kind: 'hit', x: b.x, y: b.y });
  }
}
