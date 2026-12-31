/**
 * Portes gardées des lieux éloignés : on entre à partir d'un niveau ET d'un prestige. Aucune quête n'ouvre une porte, pas même l'histoire :
 * à plusieurs, le niveau est celui du groupe : tous les joueurs connectés, à mi-chemin entre la moyenne et le plus haut. Les seuils (data/settlements.ts) sont un peu au-dessus du niveau d'un joueur qui ne fait qu'elle. Une porte ouverte le reste.
 */
import type { Sim } from './game';
import { prestige } from './build';
import { lieu } from './quests';
import { groupLevel } from '../core/scaling';

const key = (id: string) => 'porte:' + id;
export function gateOpen(g: Sim, place: string): boolean {
  const s = g.content.settlements.find(s => s.id === place); if (!s?.gate || g.state.flags[key(place)]) return true;
  return groupLevel(g.peers.map(o => o.state.player.level)) >= s.gate.level && prestige(g) >= s.gate.prestige;
}
/** Ce que répond un garde : la consigne de la ville, jamais ce que vaut le joueur. */
export function guardLine(g: Sim, def: string): string | null {
  const s = g.content.settlements.find(s => s.gate?.guard === def); if (!s?.gate) return null;
  return gateOpen(g, s.id) ? s.gate.pass : s.gate.halt.replace('{niveau}', String(s.gate.level)).replace('{prestige}', String(s.gate.prestige));
}
/** Ouvre ce qui doit l'être, ferme le reste, et prévient quand on se présente. */
export function updateGates(g: Sim) {
  const s = g.state, p = s.player; for (const d of g.content.settlements) {
    if (!d.gate) continue; const open = gateOpen(g, d.id), tiles = s.world.gates?.filter(q => q.place === d.id).flatMap(q => q.tiles) ?? [];
    for (const t of tiles) g.wix.shut[t.y * s.world.w + t.x] = open ? 0 : 1;
    const near = s.map === s.world && tiles.some(t => Math.hypot(t.x + 0.5 - p.x, t.y + 0.5 - p.y) < 3.2), k = 'gate:' + d.id;
    if (open && !s.flags[key(d.id)]) { s.flags[key(d.id)] = true; if (near) g.toast(`Les gardes ${lieu(d.name, 'de')} s'écartent.`, 'bon'); }
    if (near && !open && g.warned[k] === undefined) { g.warned[k] = 1; g.toast(`Les gardes ${lieu(d.name, 'de')} croisent les piques. On n'entre qu'au niveau ${d.gate.level}, avec un domaine à ${d.gate.prestige} de prestige.`, 'mauvais'); } else if (!near) delete g.warned[k];
  }
}
/** Sauvegardes d'avant les portes : tout lieu déjà visité reste ouvert. */
export function giftGates(g: Sim) { const f = g.state.flags; if (f.portes) return; f.portes = true; for (const d of g.content.settlements) if (d.gate && f['visite:' + d.id]) f[key(d.id)] = true; }
