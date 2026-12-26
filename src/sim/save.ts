/** Sauvegarde JSON : le monde est régénéré par la graine, seuls les écarts sont écrits. */
import type { Content, GameState, MapState } from '../core/types';
import type { Sim } from './game';
import type { MapIndex } from './grid';

export const SAVE_VERSION = 6;
export function packBits(a: Uint8Array): string { let s = ''; for (let i = 0; i < a.length; i += 8) { let b = 0; for (let k = 0; k < 8; k++) if (a[i + k]) b |= 1 << k; s += String.fromCharCode(b); } return btoa(s); }
export function unpackBits(str: string, out: Uint8Array) { const s = atob(str); for (let i = 0; i < s.length; i++) { const b = s.charCodeAt(i); for (let k = 0; k < 8 && i * 8 + k < out.length; k++) out[i * 8 + k] = (b >> k) & 1; } }
export type NodeDelta = [number, number, number | null];
/** Nœuds entamés ou récoltés (le reste vient de la génération). */
export function nodeDeltas(c: Content, m: MapState): NodeDelta[] { const o: NodeDelta[] = []; for (const n of m.nodes.values()) if (n.respawnAt !== null || n.hp < (c.nodes[n.def]?.hp ?? 0)) o.push([n.nid, Math.round(n.hp * 10) / 10, n.respawnAt === null ? null : Math.round(n.respawnAt * 100) / 100]); return o; }
export function applyDeltas(m: MapState, ix: MapIndex, d: NodeDelta[]) { for (const [nid, hp, r] of d) { const n = m.nodes.get(nid); if (n) { n.hp = hp; n.respawnAt = r; ix.syncNode(n); } } }

const round = (k: string, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) && k !== 'time' ? Math.round(v * 1000) / 1000 : v);
export function serialize(g: Sim): string {
  const s = g.state, w = s.world; if (s.map !== w) g.rememberCave(); const { map: _m, world: _w, player, ...rest } = s; const { derived: _d, ...pl } = player;
  return JSON.stringify({ jeu: 'segnou', version: SAVE_VERSION, player: pl, state: { ...rest, paused: false }, rng: g.rng.s, priv: g.priv,
    world: { explored: packBits(w.explored), nodes: nodeDeltas(g.content, w), structs: w.structs, plans: w.plans ?? [], villagers: w.villagers, drops: w.drops, creatures: w.creatures.filter(c => c.hp > 0), known: w.places.filter(p => p.known).map(p => p.id) },
    cave: s.map !== w ? { creatures: s.map.creatures.filter(c => c.hp > 0) } : null }, round);
}
export interface SaveData { version: number; player: Omit<GameState['player'], 'derived'>; state: Omit<GameState, 'map' | 'world' | 'player'>; rng: number; priv: Sim['priv']; world: { explored: string; nodes: NodeDelta[]; structs: MapState['structs']; plans?: MapState['plans']; villagers: MapState['villagers']; drops: MapState['drops']; creatures: MapState['creatures']; known: string[] }; cave: { creatures: MapState['creatures'] } | null }
export function parse(json: string): SaveData {
  let d: SaveData & { jeu?: string }; try { d = JSON.parse(json); } catch { throw new Error('Sauvegarde illisible : le fichier est corrompu.'); }
  if (!d || typeof d !== 'object' || d.jeu !== 'segnou') throw new Error("Ce fichier n'est pas une sauvegarde de Sègnou.");
  if (![1, 2, 3, 4, 5, SAVE_VERSION].includes(d.version)) throw new Error(`Version de sauvegarde inconnue (${d.version}) : cette partie ne peut pas être chargée.`);
  const st = d.state, p = d.player, w = d.world; if (!p || !st || !w || !d.priv || typeof d.rng !== 'number' || typeof st.seed !== 'number' || typeof st.time !== 'number' || typeof p.x !== 'number' || typeof p.level !== 'number' || !Array.isArray(p.inv) || !p.attrs || !p.profs || !Array.isArray(w.structs) || !Array.isArray(w.nodes) || !Array.isArray(w.creatures) || !Array.isArray(w.villagers) || !Array.isArray(w.drops) || !st.quests) throw new Error('Sauvegarde incomplète : le fichier est corrompu.');
  return d;
}
