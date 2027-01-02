/**
 * Plusieurs joueurs dans un même monde. Chaque joueur a son `Sim` : `g.state.player`, `g.state.map`, `g.state.quests` et `g.ix` sont toujours les siens.
 * Le monde n'existe qu'une fois, chez l'organisateur (`g.root`) : carte, constructions, heure, météo, coffres, hasard et numéros sont partagés par référence ou par accesseur.
 * Seul (`peers.length === 1`), rien de tout cela n'intervient.
 */
import type { Content, GameState } from '../core/types';
import type { Sim } from './game';
import { loadGame } from './game';
import { joinSave, splitSave, type PersoDoc } from './docs';
import type { Cr } from './grid';
import { syncAltars } from './autel';

/** Distance de partage : quêtes, expérience, niveau du groupe. En mètres, donc en cases. */
export const PARTAGE = 100;
/** Secondes entre deux choix de cible d'une créature. */
export const CIBLE = 3;
/** Relever un allié : distance en cases, et secondes à tenir. */
export const RELEVE = { dist: 1.7, s: 2 };
/** Écart toléré entre l'écran d'un invité et le monde de l'organisateur, en cases. */
export const ECART = 6;
/** Places à table. */
export const MAX_JOUEURS = 6;
/** Faits du monde, communs à tous ; le reste des repères appartient au personnage. `assaut:` ne se partage que le temps de la partie. */
export const DU_MONDE = /^(bossJour:|raidAnnonce$|raidNombre$|raidSiege$|porte:)/;
const COMMUN = (k: string | symbol): k is string => typeof k === 'string' && (DU_MONDE.test(k) || k.startsWith('assaut:'));
type Flags = GameState['flags'];

/** Repères d'un invité : ceux du monde sont lus et écrits chez l'organisateur. */
export function sharedFlags(mine: Flags, root: Flags): Flags {
  for (const k of Object.keys(mine)) if (COMMUN(k)) delete mine[k]; const of = (k: string | symbol) => (COMMUN(k) ? root : mine);
  return new Proxy(mine, {
    get: (_, k) => Reflect.get(of(k), k), set: (_, k, v) => Reflect.set(of(k), k, v), has: (_, k) => Reflect.has(of(k), k), deleteProperty: (_, k) => Reflect.deleteProperty(of(k), k),
    ownKeys: () => [...Object.keys(mine), ...Object.keys(root).filter(COMMUN)],
    getOwnPropertyDescriptor: (_, k) => { const d = Reflect.getOwnPropertyDescriptor(of(k), k); return d && { ...d, configurable: true }; },
    defineProperty: (_, k, d) => Reflect.defineProperty(of(k), k, d),
  });
}
/** Ce qu'un état de partie a de personnel. Tout le reste est celui de l'organisateur. */
const PERSO = new Set(['player', 'map', 'quests', 'flags', 'over', 'handCraft', 'logis']);
export function sharedState(s: GameState, root: GameState): GameState {
  const o = {} as Record<string, unknown>; for (const k of new Set([...Object.keys(s), ...Object.keys(root)])) {
    if (PERSO.has(k)) o[k] = s[k as 'player']; else Object.defineProperty(o, k, { enumerable: true, configurable: true, get: () => root[k as 'time'], set: v => { root[k as 'time'] = v; } });
  }
  return o as unknown as GameState;
}
/** Première venue dans un monde : la case libre la plus proche du point de départ, sans marcher sur les pieds d'un autre joueur. */
function depose(g: Sim) {
  const p = g.state.player, l = g.peers.filter(o => o !== g && o.state.map === g.state.map).map(o => o.state.player), X = Math.floor(p.respawn.x), Y = Math.floor(p.respawn.y), R = 24; let best: { x: number; y: number } | null = null, bd = Infinity;
  for (let j = -R; j <= R; j++) for (let i = -R; i <= R; i++) { const d = i * i + j * j, x = X + i + 0.5, y = Y + j + 0.5; if (d < bd && !g.ix.blocked(X + i, Y + j, 'joueur') && !l.some(q => Math.hypot(q.x - x, q.y - y) < 0.8)) { bd = d; best = { x, y }; } }
  if (best) { Object.assign(p, best); g.arrive(); }
}
/** Un joueur arrive avec sa fiche. Renvoie sa partie, branchée sur le monde de l'organisateur. */
export function join(root: Sim, content: Content, perso: PersoDoc): Sim {
  if (root.peers.length >= MAX_JOUEURS) throw new Error('Le salon est complet.'); if (root.peers.some(p => p.ids.perso === perso.id)) throw new Error('Ce personnage est déjà dans la partie.');
  const { monde } = splitSave(root.save()), porte = perso.grotte && root.state.world.portals.find(q => q.cave === perso.grotte!.id), p = porte ? { ...perso, grotte: null, cave: null, player: { ...perso.player, x: porte.x, y: porte.y + 1.2 } } : perso; // parti d'une grotte : il en revient par l'entrée
  const g = loadGame(content, joinSave(p, { ...monde, hote: root.ids.perso })) as Sim; g.adopt(root); if (!perso.sejours[monde.id] && perso.monde !== monde.id) depose(g);
  for (const q of Object.values(g.state.quests)) if (q.autel) { const o = holders(root, q.id).find(h => h !== g)?.state.quests[q.id].autel; if (o) q.autel = o; }
  syncAltars(root); return g;
}
/** Un joueur s'en va : ses invocations et ses seuls assaillants aussi. */
export function leave(g: Sim) {
  const root = g.root; if (g === root) return; g.quitDuel(); if (g.priv.cave) g.rememberCave();
  for (const id of Object.keys(g.state.quests)) if (g.state.quests[id].status === 'active' && g.state.quests[id].autel && holders(g, id).every(h => h === g)) { delete g.state.flags['assaut:' + id]; g.state.world.creatures = g.state.world.creatures.filter(c => c.quest !== id); }
  for (const m of new Set(g.peers.map(p => p.state.map))) m.creatures = m.creatures.filter(c => !(c.ally && (c as Cr).own === g.slot));
  root.peers.splice(root.peers.indexOf(g), 1); syncAltars(root); root.changed();
}
/** Joueurs qui tiennent encore cette quête. */
export const holders = (g: Sim, id: string): Sim[] => g.peers.filter(p => { const q = p.state.quests[id]; return q && q.status !== 'finie'; });
/** Joueurs debout sur la carte de `g`. */
export const here = (g: Sim): Sim[] => (g.peers.length === 1 ? g.peers : g.peers.filter(p => p.state.map === g.state.map && !p.state.over));
export const nearest = (l: Sim[], x: number, y: number): Sim | null => { let b: Sim | null = null, bd = 1e9; for (const o of l) { const p = o.state.player, d = Math.hypot(p.x - x, p.y - y); if (d < bd) { bd = d; b = o; } } return b; };
/** Le joueur dont une créature s'occupe : le plus proche, choisi de nouveau toutes les trois secondes, jamais au milieu d'un coup ou d'une attaque annoncée. Un compagnon suit celui qui l'a appelé. */
export function focusOf(g: Sim, c: Cr & { wind?: number }, l = here(g)): Sim {
  if (c.ally && g.avant) { const o = g.peers.find(o => o.slot === (c.own ?? 0) && o.state.map === g.state.map); if (o) return o; } /* en duel, il reste du camp de son maître, même à terre */ if (l.length < 2) return l[0] ?? g; if (c.ally) return l.find(o => o.slot === (c.own ?? 0)) ?? l[0];
  const cur = l.find(o => o.slot === c.foc), p = cur?.state.player; if (cur && p && (c.telegraph || c.wind !== undefined || ((c.focT ?? 0) > g.clock && Math.hypot(p.x - c.x, p.y - c.y) < 30))) return cur;
  const b = nearest(l, c.x, c.y)!; c.foc = b.slot; c.focT = g.clock + CIBLE; return b;
}
/** Coéquipier visé, à deux pas du curseur au plus. */
export function aimedAlly(g: Sim, reach = 14): Sim | null {
  const p = g.state.player; let b: Sim | null = null, bd = 1.3; for (const o of here(g)) { if (o === g || g.hostile(o)) continue; const q = o.state.player, d = Math.min(Math.hypot(q.x - g.aim.x, q.y - g.aim.y), Math.hypot(q.x - g.aim.x, q.y - 0.7 - g.aim.y)); if (d < bd && Math.hypot(q.x - p.x, q.y - p.y) <= reach) { bd = d; b = o; } } return b;
}
