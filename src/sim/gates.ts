/**
 * Portes gardées des lieux éloignés : on entre à partir d'un niveau OU d'un prestige.
 * L'histoire passe toujours : si une quête principale mène dans un lieu, ses gardes laissent entrer. Une porte ouverte le reste.
 */
import type { QuestDef, SettlementDef } from '../core/types';
import type { Sim } from './game';
import { prestige } from './build';
import { lieu, questDef } from './quests';

const key = (id: string) => 'porte:' + id;
/** Cette quête a-t-elle affaire dans ce lieu ? */
function leads(q: QuestDef, s: SettlementDef): boolean {
  const here = (n?: string) => !!n && Object.values(s.npcs).includes(n);
  return here(q.turnIn ?? q.giver) || q.objectives.some(o => ('npc' in o && here(o.npc)) || ('place' in o && o.place === s.id));
}
/** On a affaire ici : quête en cours, ou prochaine quête principale donnée par quelqu'un du lieu. */
function called(g: Sim, s: SettlementDef): boolean {
  const Q = g.state.quests; for (const q of Object.values(Q)) if (q.status !== 'finie' && leads(questDef(g, q.id), s)) return true;
  return Object.values(g.content.quests).some(q => q.kind === 'principale' && !Q[q.id] && !!q.requires?.length && q.requires.every(r => Q[r]?.status === 'finie') && Object.values(s.npcs).includes(q.giver));
}
export function gateOpen(g: Sim, place: string): boolean {
  const s = g.content.settlements.find(s => s.id === place); if (!s?.gate || g.state.flags[key(place)]) return true;
  return g.state.player.level >= s.gate.level || prestige(g) >= s.gate.prestige || called(g, s);
}
/** Ce que répond un garde. */
export function guardLine(g: Sim, def: string): string | null {
  const s = g.content.settlements.find(s => s.gate?.guard === def); if (!s?.gate) return null;
  if (gateOpen(g, s.id)) return called(g, s) ? "On m'a parlé de toi. Passe, et referme ta bouche sur ce que tu verras." : "Toi, tu peux passer. Essuie tes pieds, on vient de balayer la boue.";
  return `Halte. On n'entre pas ici sans savoir se tenir. Reviens au niveau ${s.gate.level}, ou quand ton domaine vaudra ${s.gate.prestige} de prestige. Aujourd'hui, je lis niveau ${g.state.player.level} et prestige ${prestige(g)}.`;
}
/** Ouvre ce qui doit l'être, ferme le reste, et prévient quand on se présente. */
export function updateGates(g: Sim) {
  const s = g.state, p = s.player; for (const d of g.content.settlements) {
    if (!d.gate) continue; const open = gateOpen(g, d.id), tiles = s.world.gates?.filter(q => q.place === d.id).flatMap(q => q.tiles) ?? [];
    for (const t of tiles) g.wix.shut[t.y * s.world.w + t.x] = open ? 0 : 1;
    const near = s.map === s.world && tiles.some(t => Math.hypot(t.x + 0.5 - p.x, t.y + 0.5 - p.y) < 3.2), k = 'gate:' + d.id;
    if (open && !s.flags[key(d.id)]) { s.flags[key(d.id)] = true; if (near) g.toast(`Les gardes ${lieu(d.name, 'de')} s'écartent.`, 'bon'); }
    if (near && !open && g.warned[k] === undefined) { g.warned[k] = 1; g.toast(`${d.name} : porte fermée. Il faut le niveau ${d.gate.level}, ou ${d.gate.prestige} de prestige.`, 'mauvais'); } else if (!near) delete g.warned[k];
  }
}
/** Sauvegardes d'avant les portes : tout lieu déjà visité reste ouvert. */
export function giftGates(g: Sim) { const f = g.state.flags; if (f.portes) return; f.portes = true; for (const d of g.content.settlements) if (d.gate && f['visite:' + d.id]) f[key(d.id)] = true; }
