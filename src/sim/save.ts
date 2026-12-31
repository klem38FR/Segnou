/** Sauvegarde JSON : le monde est régénéré par la graine, seuls les écarts sont écrits. */
import type { Content, GameState, MapState } from '../core/types';
import type { Sim } from './game';
import type { Cr, MapIndex } from './grid';
import { arenaDrops } from './arene';
import { LOGIS_PLAN, type LogisData } from './logis';

export const SAVE_VERSION = 7;
/** Identité d'un personnage ou d'un monde. Hors du tirage du jeu : deux parties de même graine restent distinctes. */
export const newId = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 8).padEnd(6, '0');
/** Ce qu'un personnage laisse de lui dans un monde qu'il quitte. */
export interface Sejour { x: number; y: number; respawn: { x: number; y: number }; bed: { x: number; y: number } | null; flags: Record<string, boolean | number>; quests: GameState['quests'] }
export function packBits(a: Uint8Array): string { let s = ''; for (let i = 0; i < a.length; i += 8) { let b = 0; for (let k = 0; k < 8; k++) if (a[i + k]) b |= 1 << k; s += String.fromCharCode(b); } return btoa(s); }
export function unpackBits(str: string, out: Uint8Array) { const s = atob(str); for (let i = 0; i < s.length; i++) { const b = s.charCodeAt(i); for (let k = 0; k < 8 && i * 8 + k < out.length; k++) out[i * 8 + k] = (b >> k) & 1; } }
export type NodeDelta = [number, number, number | null];
/** Nœuds entamés ou récoltés (le reste vient de la génération). */
export function nodeDeltas(c: Content, m: MapState): NodeDelta[] { const o: NodeDelta[] = []; for (const n of m.nodes.values()) if (n.respawnAt !== null || n.hp < (c.nodes[n.def]?.hp ?? 0)) o.push([n.nid, Math.round(n.hp * 10) / 10, n.respawnAt === null ? null : Math.round(n.respawnAt * 100) / 100]); return o; }
export function applyDeltas(m: MapState, ix: MapIndex, d: NodeDelta[]) { for (const [nid, hp, r] of d) { const n = m.nodes.get(nid); if (n) { n.hp = hp; n.respawnAt = r; ix.syncNode(n); } } }

const round = (k: string, v: unknown) => (typeof v === 'number' && !Number.isInteger(v) && k !== 'time' ? Math.round(v * 1000) / 1000 : v);
export function serialize(g: Sim): string {
  const s = g.state, w = s.world, a = g.retour ?? (g.avant && { map: g.avant.map, x: g.avant.player.x, y: g.avant.player.y }), m = a?.map ?? s.map; for (const o of new Map(g.peers.map(o => [o.state.map, o])).values()) o.rememberCave(); const { map: _m, world: _w, logis: l, player, ...rest } = s; const { derived: _d, ...pl } = player;
  // l'arène ne se sauve pas : la partie reprend devant sa porte, objets de la piste et compagnons compris
  const left = arenaDrops(g), mine = (c: Cr) => !c.ally || (c.own ?? 0) === g.slot, pals = a ? (s.map.creatures as Cr[]).filter(c => c.ally && mine(c)).map(c => ({ ...c, x: a.x, y: a.y })) : []; if (g.avant) Object.assign(pl, g.avant.player); if (a) { pl.x = a.x; pl.y = a.y; if (rest.over) { rest.over = false; Object.assign(pl, { hp: pl.hpMax, anim: 'idle', animT: 0 }); } }
  return JSON.stringify({ jeu: 'segnou', version: SAVE_VERSION, ids: g.ids, nom: g.monde, player: pl, state: rest, rng: g.rng.s, priv: g.priv,
    world: { explored: packBits(w.explored), nodes: nodeDeltas(g.content, w), structs: w.structs, plans: w.plans ?? [], villagers: w.villagers, drops: m === w ? [...w.drops, ...left] : w.drops, creatures: [...(w.creatures as Cr[]).filter(mine), ...(m === w ? pals : [])].filter(c => c.hp > 0), known: w.places.filter(p => p.known).map(p => p.id) },
    logis: { plan: LOGIS_PLAN, structs: l.structs, plans: l.plans ?? [], drops: m === l ? [...l.drops, ...left] : l.drops }, sejours: g.sejours, ...(m === l ? { lieu: 'logis', out: g.out } : {}),
    cave: g.priv.cave && m !== w && m !== l ? { creatures: (s.map.creatures as Cr[]).filter(c => c.hp > 0 && mine(c)) } : null }, round);
}
/** Sauvegarde complète, telle qu'on l'exporte : un personnage et le monde où il se trouve. docs.ts la coupe en deux pour les emplacements. */
export interface SaveData {
  ids?: { perso: string; monde: string }; nom?: string /* du monde */; logis?: LogisData; sejours?: Record<string, Sejour>; lieu?: 'logis'; out?: { x: number; y: number } | null; arrivee?: boolean /* premier pas dans ce monde, ou retour */; perdues?: number /* quêtes en cours abandonnées en changeant de monde */;
  version: number; player: Omit<GameState['player'], 'derived'>; state: Omit<GameState, 'map' | 'world' | 'player'>; rng: number; priv: Sim['priv']; world: { explored: string; nodes: NodeDelta[]; structs: MapState['structs']; plans?: MapState['plans']; villagers: MapState['villagers']; drops: MapState['drops']; creatures: MapState['creatures']; known: string[] }; cave: { creatures: MapState['creatures'] } | null }
/** Les seuls textes que le joueur écrit lui-même : son nom, celui du monde, ceux des coffres. L'interface les échappe toujours. */
const LIBRE = /^(player\.name|nom|(world|logis)\.structs\.\d+\.name)$/;
/** Une sauvegarde peut venir d'un inconnu et ses valeurs finissent dans la page : hors textes libres, aucun signe de balise ni guillemet, clés comprises. Le jeu n'en écrit jamais. */
function assainir(o: unknown, at = ''): unknown {
  if (typeof o === 'string') return LIBRE.test(at) ? o : o.replace(/[<>"]/g, ''); if (!o || typeof o !== 'object') return o;
  const r = o as Record<string, unknown>; for (const k of Object.keys(r)) if (/[<>"]/.test(k)) delete r[k]; else { const v = r[k]; if (typeof v === 'string' || (v && typeof v === 'object')) r[k] = assainir(v, at ? `${at}.${k}` : k); } return o;
}
export function parse(json: string): SaveData {
  let d: SaveData & { jeu?: string }; try { d = JSON.parse(json); } catch { throw new Error('Sauvegarde illisible : le fichier est corrompu.'); }
  if (/[<>]|\\["u]/.test(json)) assainir(d); // rare : une sauvegarde ordinaire ne contient aucun de ces signes
  if (!d || typeof d !== 'object' || d.jeu !== 'segnou') throw new Error("Ce fichier n'est pas une sauvegarde de Sègnou.");
  if (![1, 2, 3, 4, 5, 6, SAVE_VERSION].includes(d.version)) throw new Error(`Version de sauvegarde inconnue (${d.version}) : cette partie ne peut pas être chargée.`);
  const st = d.state, p = d.player, w = d.world; if (!p || !st || !w || !d.priv || typeof d.rng !== 'number' || typeof st.seed !== 'number' || typeof st.time !== 'number' || typeof p.x !== 'number' || typeof p.level !== 'number' || !Array.isArray(p.inv) || !p.attrs || !p.profs || !Array.isArray(w.structs) || !Array.isArray(w.nodes) || !Array.isArray(w.creatures) || !Array.isArray(w.villagers) || !Array.isArray(w.drops) || !st.quests || (d.version >= 7 && (!d.ids?.perso || !d.ids.monde || !Array.isArray(d.logis?.structs) || !Array.isArray(d.logis.drops)))) throw new Error('Sauvegarde incomplète : le fichier est corrompu.');
  return d;
}
