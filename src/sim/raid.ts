/** Raids nocturnes sur le domaine, annoncés au soir, proportionnels au prestige. Les assaillants ne surgissent que dans le noir, hors de tout halo. Reportés si le joueur est sous terre ou au loin. */
import type { Sim } from './game';
import type { Flow } from './grid';
import { prestige } from './build';
import { domainAltar } from './autel';
import { CRYSTAL_GLOW, DECOR_GLOW, FLICKER, GLOW, HOUSE_GLOW, LANTERNE, LAVA_GLOW, ROOM_GLOW } from '../core/light';
import { T } from '../core/types';
import { boardXp } from '../core/xp';
import { groupLevel } from '../core/scaling';
import { genGear, give } from './inventory';
import { gainXp } from './stats';

export function baseCenter(g: Sim): { x: number; y: number } | null {
  const al = domainAltar(g); if (al && !al.out) { const d = g.content.builds[al.def]; return { x: al.x + d.w / 2, y: al.y + d.h / 2 }; } // l'autel est ce qu'ils viennent chercher
  const l = g.state.world.structs; if (!l.length) return null; let x = 0, y = 0, w = 0;
  // cœur : la construction la plus entourée, pour ne pas viser un piquet perdu
  let best = l[0], bn = -1; for (const s of l) { let n = 0; for (const o of l) if (Math.abs(o.x - s.x) < 12 && Math.abs(o.y - s.y) < 12) n++; if (n > bn) { bn = n; best = s; } }
  for (const s of l) if (Math.abs(s.x - best.x) < 12 && Math.abs(s.y - best.y) < 12) { x += s.x + 0.5; y += s.y + 0.5; w++; } return { x: x / w, y: y / w };
}
/** Vrai là où aucun halo fixe n'arrive (constructions, torches des lieux, logis habités, lave, cristaux), autour de (cx, cy) dans un carré de demi-côté R. */
export function darkness(g: Sim, cx: number, cy: number, R: number): (x: number, y: number) => boolean {
  const m = g.state.world, l: { x: number; y: number; r: number }[] = [], add = (x: number, y: number, r: number) => { if (Math.abs(x - cx) < R + r + 1 && Math.abs(y - cy) < R + r + 1) l.push({ x, y, r: r * FLICKER }); };
  for (const s of m.structs) { const d = g.content.builds[s.def]; if (d?.light && !s.out) add(s.x + d.w / 2, s.y + d.h - 0.6, d.light * GLOW); else if (d && ['house', 'longhouse', 'manor'].includes(d.sprite)) add(s.x + d.w / 2, s.y + d.h, HOUSE_GLOW); else if (d?.sprite === 'mineshaft') add(s.x + LANTERNE[0], s.y + LANTERNE[1], HOUSE_GLOW); }
  for (const d of m.decor) if (DECOR_GLOW[d.kind]) add(Math.floor(d.x) + 0.5, Math.floor(d.y) + (d.kind === 'torch' ? 0.1 : 0.7), DECOR_GLOW[d.kind]);
  for (const n of m.npcs) if (m.tiles[(n.y | 0) * m.w + (n.x | 0)] === T.WOODFLOOR) add(n.x, n.y - 0.4, ROOM_GLOW);
  for (let y = Math.max(0, Math.floor(cy - R) - 3); y <= Math.min(m.h - 1, cy + R + 3); y++) for (let x = Math.max(0, Math.floor(cx - R) - 3); x <= Math.min(m.w - 1, cx + R + 3); x++) {
    const i = y * m.w + x, n = m.nodes.get(i); if (m.tiles[i] === T.LAVA) add(x + 0.5, y + 0.5, LAVA_GLOW); if (n && n.respawnAt === null && g.content.nodes[n.def]?.sprite === 'crystal') add(x + 0.5, y + 0.4, CRYSTAL_GLOW);
  }
  return (x, y) => !l.some(q => Math.hypot(q.x - x, q.y - y) < q.r);
}
/** Joueurs présents au domaine : ce sont eux qui le défendent. */
const defenseurs = (g: Sim): Sim[] => { const b = baseCenter(g); return !b ? [] : g.peers.filter(({ state: s }) => s.map === s.world && Math.hypot(b.x - s.player.x, b.y - s.player.y) < 55); };
const eligible = (g: Sim) => prestige(g) >= 8 && defenseurs(g).length > 0;
export function raidClock(g: Sim, hour: number) { g.atous(() => clock(g, hour)); }
function clock(g: Sim, hour: number) {
  const s = g.state; if (s.raidActive) { if (hour === 5) endRaid(g, false); return; } if (g.day() < s.nextRaidDay) return;
  if (hour === 18 && eligible(g)) { g.toast("Des feux approchent à l'horizon : ton domaine sera attaqué cette nuit, vers 22 h. Ils surgiront des zones sombres.", 'mauvais'); g.sfx('horn'); s.flags.raidAnnonce = g.day(); }
  if (hour === 22) { if (eligible(g) && s.flags.raidAnnonce === g.day()) startRaid(defenseurs(g)[0]); else s.nextRaidDay = g.day() + 1; }
}
/** Cases sombres d'où l'on peut rejoindre le domaine, entre deux distances de son coeur ; 12,5 tuiles autour du joueur couvrent aussi sa lanterne. */
function shadows(g: Sim, f: Flow, b: { x: number; y: number }, min: number, max: number) {
  const pl = g.peers.filter(o => o.state.map === g.state.world).map(o => o.state.player), R = f.size / 2, dark = darkness(g, f.ox + R, f.oy + R, R), l: { x: number; y: number; d: number }[] = [];
  for (let y = f.oy; y < f.oy + f.size; y++) for (let x = f.ox; x < f.ox + f.size; x++) { const d = Math.hypot(x - b.x, y - b.y); if (d > min && d < max && f.at(x, y) < 1e9 && pl.every(p => Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y) > 12.5) && !g.wix.blocked(x, y, 'creature') && dark(x + 0.5, y + 0.5)) l.push({ x: x + 0.5, y: y + 0.5, d }); }
  return l;
}
/** Secondes que l'autel du domaine tient au moins, assailli par tout le raid à la fois et sans personne pour le défendre. */
export const TIENT = 75;
/** Part des coups que l'autel encaisse : entière pour un petit raid, réduite pour un grand, afin qu'il reste le temps d'arriver. */
function siegeShare(g: Sim): number {
  const al = domainAltar(g); if (!al) return 1; let n = 0; for (const c of g.state.world.creatures) if (c.raid) { const d = g.content.enemies[c.def]; n += (d.dmg[0] + d.dmg[1]) / 2 / d.interval; } return Math.min(1, g.content.builds[al.def].hp / Math.max(1, n * TIENT));
}
export function startRaid(g: Sim): boolean {
  const s = g.state, day = g.day(), pool = g.content.raids.filter(r => r.minDay <= day), all = pool.length ? pool.slice(-3) : g.content.raids.slice(0, 1), b = baseCenter(g); if (!all.length || !b || s.map !== s.world) { s.nextRaidDay = day + 1; return false; }
  const r = g.rng.pick(all), k = Math.max(0.5, Math.min(2.4, 0.55 + prestige(g) / 130)) * (s.difficulty === 'paisible' ? 0.5 : s.difficulty === 'rude' ? 1.3 : 1);
  // au plus près d'abord (16 à 22 tuiles), sinon dans la première ombre au-delà des lumières, hors des lieux habités
  let spots = shadows(g, g.flowBase(true)!, b, 16, 22); if (!spots.length) { const l = shadows(g, g.flowFar(true)!, b, 22, 1e9).filter(q => !s.world.places.some(o => o.kind !== 'cave' && Math.hypot(o.x - q.x, o.y - q.y) < o.r * 1.45 + 4)), m = l.reduce((a, q) => Math.min(a, q.d), 1e9); spots = l.filter(q => q.d < m + 6); }
  if (!spots.length) { s.nextRaidDay = day + 1; g.toast("Les assaillants n'ont trouvé aucun chemin jusqu'à ton domaine cette nuit.", 'info'); return false; }
  const o = g.rng.pick(spots), side = spots.filter(q => Math.hypot(q.x - o.x, q.y - o.y) < 7); let n = 0; const def = Math.max(1, defenseurs(g).length), renfort = 1 + 0.25 * (def - 1), vie = def / renfort, ref = Math.round(groupLevel(def > 1 ? defenseurs(g).map(o => o.state.player.level) : g.levels())); // à plusieurs : un quart d'assaillants en plus par défenseur, le reste en vie
  for (const e of r.enemies) { const d = g.content.enemies[e.id]; if (!d) continue; const q = d.ai === 'boss' ? 1 : Math.max(1, Math.round(e.qty * k * renfort)); for (let i = 0; i < q && n < 28; i++) { const p = g.rng.pick(side), c = g.spawn(e.id, p.x, p.y, Math.max(1, ref - 3, Math.min(ref + 2, d.level + Math.floor(day / 10))), false, true, vie); if (c) { c.raid = true; c.aiState = 'chase'; n++; } } }
  if (!n) { s.nextRaidDay = day + 1; return false; } s.raidActive = true; s.flags.raidNombre = n; s.flags.raidSiege = siegeShare(g); g.emit({ type: 'raid', name: r.name, on: true }); g.sfx('horn'); g.toast(`${r.name} : défends ${domainAltar(g) && !domainAltar(g)!.out ? 'ton autel' : 'ton domaine'} !`, 'mauvais'); g.changed(); return true;
}
export function endRaid(g: Sim, won: boolean, altar = false) { g.atous(() => fin(g, won, altar)); }
function fin(g: Sim, won: boolean, altar: boolean) {
  const s = g.state, day = g.day(); if (!s.raidActive) return; s.raidActive = false; s.nextRaidDay = day + g.rng.int(4, 6); g.emit({ type: 'raid', name: '', on: false });
  for (const c of s.world.creatures) if (c.raid) { c.raid = false; if (!won) { c.hp = -1; c.animT = 9; } } if (!won) s.world.creatures = s.world.creatures.filter(c => c.hp > 0);
  if (won) { const n = Number(s.flags.raidNombre ?? 1), gold = 15 + day * 3 + n * 5; for (const o of g.peers.length > 1 ? defenseurs(g) : [g]) { const p = o.state.player, f = o.state.flags; p.gold += gold; const it = genGear(o, p.level, g.rng, 'magique', 0.05); if (it) give(o, it); f.raidsRepousses = Number(f.raidsRepousses ?? 0) + 1; gainXp(o, boardXp(p.level) * Math.min(0.4, 0.12 + n * 0.01)); } g.atous(() => { g.toast(`Assaut repoussé ! ${g.peers.length > 1 ? 'Chaque défenseur récupère' : 'Tu récupères'} ${gold} deniers sur les assaillants.`, 'bon'); g.sfx('quest'); }); }
  else if (altar) g.toast("L'autel s'éteint : le raid est perdu, les assaillants repartent. Répare-le pour bâtir de nouveau en Village et Production.", 'mauvais'); else g.toast("L'aube disperse les assaillants.", 'info'); g.changed();
}
/** L'autel est tombé : le raid est perdu, les assaillants s'en vont. */
export function altarLost(g: Sim) { endRaid(g, false, true); }
export function updateRaid(g: Sim) { const s = g.state; if (s.raidActive && !s.world.creatures.some(c => c.raid && c.hp > 0)) endRaid(g, true); }
