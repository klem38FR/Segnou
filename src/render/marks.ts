/** Repères de quête des personnages : rien tant qu'aucune quête n'est à prendre ou à rendre. Une quête en cours n'en montre pas. */
import type { IGame, MapState, QuestDef, QuestKind } from '../core/types';

/** 'R' à rendre, '!' à prendre. */
export interface QuestMark { m: 'R' | '!'; k: QuestKind }
type Q = { offer?: QuestDef[]; ready: QuestDef[] };
/** L'état le plus pressant l'emporte, puis la famille : histoire, quête unique, annonce. */
function pick(g: IGame, q: Q): QuestMark | null {
  const m = q.ready.length ? 'R' : q.offer?.length ? '!' : null; if (!m) return null;
  const K = (m === 'R' ? q.ready : q.offer!).map(d => g.questKind(d)); return { m, k: K.includes('principale') ? 'principale' : K.includes('unique') ? 'unique' : 'annonce' };
}
export function npcMark(g: IGame, i: number): QuestMark | null {
  if (g.state.map.npcs[i]?.def === 'mahaut' && g.pendingChoice() === 'arme') return { m: 'R', k: 'principale' }; // l'arme reste à choisir
  return pick(g, g.questsAt(i));
}
export const villagerMark = (g: IGame, id: number): QuestMark | null => pick(g, g.citizenQuests(id));

const seen = new WeakMap<MapState, { t: number; r: Map<string, QuestMark | null> }>();
/** Pour les cartes, redessinées plusieurs fois par seconde : relevé gardé une demi-seconde. */
export function mapMark(g: IGame, kind: 'npc' | 'villager', id: number): QuestMark | null {
  const m = g.state.map, now = performance.now(); let c = seen.get(m); if (!c || now - c.t > 500) seen.set(m, c = { t: now, r: new Map() });
  const k = kind + id; let v = c.r.get(k); if (v === undefined) c.r.set(k, v = kind === 'npc' ? npcMark(g, id) : villagerMark(g, id)); return v;
}
