/** Dynamite : ouvre pour de bon une case de montagne, qui devient du sol ordinaire. Les cases ouvertes sont gardées dans `priv.mined`, comme les ressources retirées. */
import type { MapState, Result } from '../core/types';
import { T } from '../core/types';
import { LISIERE, neutralZone } from './build';
import type { Sim } from './game';
import { itemName } from './inventory';
import { BIOMES, GROUND } from './worldgen';

/** Distance du joueur au bord de la case visée, en tuiles. */
export const DYNAMITE_REACH = 1.6;
/** Ouvre ces cases sur une carte tout juste générée, ou reçue de l'organisateur. */
export function openCells(map: MapState, biomes: Uint8Array, cells: number[]) { for (const i of cells) if (map.tiles[i] === T.MOUNTAIN) map.tiles[i] = GROUND[BIOMES[biomes[i]]] ?? T.ROCK; }
/** Case de montagne à faire sauter : celle que l'on vise si elle est à portée, sinon la plus proche dans cette direction. Toujours par un côté dégagé. */
function target(g: Sim): number {
  const p = g.state.player, m = g.state.map, ix = g.ix, L = Math.hypot(g.aim.x - p.x, g.aim.y - p.y) || 1, k = Math.min(1, 1.1 / L), ax = p.x + (g.aim.x - p.x) * k, ay = p.y + (g.aim.y - p.y) * k, R = Math.ceil(DYNAMITE_REACH); let best = -1, bd = 1e9;
  for (let y = Math.floor(p.y) - R; y <= Math.floor(p.y) + R; y++) for (let x = Math.floor(p.x) - R; x <= Math.floor(p.x) + R; x++) {
    const i = y * m.w + x; if (!ix.inside(x, y) || m.tiles[i] !== T.MOUNTAIN) continue;
    if (Math.hypot(Math.max(x - p.x, 0, p.x - x - 1), Math.max(y - p.y, 0, p.y - y - 1)) > DYNAMITE_REACH) continue;
    if (![[1, 0], [-1, 0], [0, 1], [0, -1]].some(([a, b]) => ix.inside(x + a, y + b) && !ix.tile[i + b * m.w + a])) continue;
    const d = x === Math.floor(g.aim.x) && y === Math.floor(g.aim.y) ? -1 : Math.hypot(x + 0.5 - ax, y + 0.5 - ay); if (d < bd) { bd = d; best = i; }
  }
  return best;
}
export function blast(g: Sim, slot: number): Result {
  const s = g.state, p = s.player, it = p.inv[slot]!, m = s.map; if (g.avant || g.arena) return g.fail('Pas de dynamite ici.');
  if (m !== s.world) return g.fail('La dynamite ne sert que dehors, contre la montagne.');
  const i = target(g); if (i < 0) return g.fail("Approche-toi d'une paroi de montagne et vise-la."); const x = i % m.w, y = Math.floor(i / m.w);
  if (Math.min(x, y, m.w - 1 - x, m.h - 1 - y) < LISIERE) return g.fail('Ces montagnes ferment le monde : la dynamite n\'y fait rien.');
  if (neutralZone(g, x + 0.5, y + 0.5)) return g.fail('Pas de dynamite près des lieux habités ni des entrées de grotte.');
  const nom = itemName(g, it); if (--it.qty <= 0) p.inv[slot] = null;
  openCells(m, g.biomes, [i]); g.wix.tile[i] = 0; g.priv.mined!.push(i); g.flowDirty = true;
  p.dir = Math.atan2(y + 0.5 - p.y, x + 0.5 - p.x); g.sfx('break'); g.sfx('fire'); g.emit({ type: 'fx', kind: 'explosion', x: x + 0.5, y: y + 0.5, r: 1.1 }); g.emit({ type: 'fx', kind: 'mine', x: x + 0.5, y: y + 0.5 });
  g.invChanged(); return { ok: true, msg: `${nom} : le passage est ouvert.` };
}
