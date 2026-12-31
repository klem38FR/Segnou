/** Maison des doléances : trois demandes par jour, signées par des villageois du domaine, à rendre à qui les a signées. */
import type { QuestDef, Result, VillagerState } from '../core/types';
import type { Sim } from './game';
import { Rng, strSeed } from './rng';
import { lessons, wants } from '../data/boards';
import { barred, fitFoes, handIn, lieu, questDef, startQuest } from './quests';

export const DAILY = 3; const KEY = 'domaine';
const KINDS = ['besoin', 'bete', 'geste', 'nouvelles'] as const;
const jobOf = (g: Sim, v: VillagerState) => { const st = g.state.world.structs.find(s => s.sid === v.job); const d = st && g.content.builds[st.def]; return d?.job?.id ?? (d?.guards ? 'garde' : 'repos'); };

function make(g: Sim, v: VillagerState, day: number, slot: number): QuestDef {
  const c = g.content, lvl = g.state.player.level, rng = new Rng(strSeed(`doleance:${day}:${v.id}`, g.state.seed)), kind = KINDS[(day + slot) % KINDS.length];
  const base = { id: `contrat:${KEY}:j${day}:${v.id}`, kind: 'secondaire' as const, giver: '', period: 'jour' as const, citizen: { id: v.id, name: v.name } }, pay = (part: number, gold: number) => ({ xp: 0, part, gold: Math.round(gold + 8 + lvl * 3) });
  if (kind === 'bete') { const e = rng.pick(fitFoes(g)), n = rng.int(3, 5); return { ...base, name: `Doléance : ${e.name}`, intro: "J'ai compté les bêtes et les gredins qui rôdent autour du domaine. J'ai arrêté de compter, ça m'empêchait de dormir. Il en faudrait moins.", progress: 'Ils rôdent encore. Je les entends mâcher.', outro: "Je n'entends plus rien. C'est la première fois que ça me fait plaisir.", objectives: [{ type: 'kill', family: e.family, qty: n, text: `Éloigner : ${e.name} et semblables` }], rewards: pay(0.12, n * e.level * 0.6) }; }
  if (kind === 'geste') { const [id, n] = rng.pick(lessons.filter(([q]) => c.items[q])), it = c.items[id]; return { ...base, name: `Doléance : ${it.name}`, intro: "Montre-moi comment tu fais. Tu garderas l'ouvrage, je garderai le geste. J'ai essayé de mon côté, et le résultat fait peur aux poules.", progress: 'Je regarde. Vas-y quand tu veux.', outro: "Ah, d'accord. C'est dans l'autre sens. Tout s'explique.", objectives: [{ type: 'craft', id, qty: n, text: `Fabriquer : ${it.name}` }], rewards: pay(0.09, 0) }; }
  if (kind === 'nouvelles') {
    const near = c.settlements.filter(s => s.id === 'gue' || (g.state.flags['visite:' + s.id] && g.gateOpen(s.id))), s = rng.pick(near), who = rng.pick(Object.values(s.npcs).filter(n => c.npcs[n].role === 'secondaire')), N = c.npcs[who];
    return { ...base, name: `Doléance : des nouvelles de ${N.name}`, intro: `Avant d'habiter ici, je passais souvent ${lieu(s.name, 'à')}. ${N.name} doit croire que je suis au fond d'un puits. Va lui dire que non, et raconte-moi.`, progress: `${N.name} se trouve ${lieu(s.name, 'à')}.`, outro: "Toujours là, toujours pareil ? C'est tout ce que je voulais savoir. On ne sait jamais, par les temps qui courent.", objectives: [{ type: 'talk', npc: who, text: `Donner des nouvelles à ${N.name}, ${lieu(s.name, 'à')}` }], rewards: pay(0.1, s.ring * 30) };
  }
  const [id, n] = rng.pick((wants[jobOf(g, v)] ?? wants.repos).filter(([q]) => c.items[q])), it = c.items[id];
  return { ...base, name: `Doléance : ${it.name}`, intro: "Je ne demande pas grand-chose. Enfin, si, un peu. Il m'en faut pour travailler, et les coffres ne se remplissent pas en les regardant. J'ai vérifié.", progress: 'Il en manque encore. Je ne dis rien, je constate.', outro: "Le compte y est. Je le dirai aux autres, mais pas trop, sinon ils demanderont aussi.", objectives: [{ type: 'collect', id, qty: n, text: `Apporter : ${it.name}` }], rewards: pay(0.08, it.value * n * 0.6) };
}
/** Celles du jour. Une demande déjà prise compte dans les trois, même si son auteur est parti. */
export function doleances(g: Sim): QuestDef[] {
  if (g.replique) return g.priv.boards[KEY]?.defs ?? []; const day = g.day(), old = g.priv.boards[KEY], w = g.state.world.villagers, live = new Set(w.map(v => v.id));
  const defs = old?.day === day ? old.defs.filter(d => g.state.quests[d.id] || (live.has(d.citizen?.id ?? -1) && !barred(g, d))) : [];
  const has = new Set(defs.map(d => d.id.split(':')[3])), order = w.filter(v => !has.has(String(v.id))).map(v => ({ v, k: strSeed(`doleances:${day}:${v.id}`, g.state.seed) })).sort((a, b) => a.k - b.k || a.v.id - b.v.id);
  for (const { v } of order) { if (defs.length >= DAILY) break; defs.push(make(g, v, day, defs.length)); }
  g.priv.boards[KEY] = { day, defs }; return defs;
}
const mine = (g: Sim) => Object.values(g.state.quests).filter(q => q.contract?.citizen && q.status !== 'finie');
export function citizenQuests(g: Sim, id: number): { active: QuestDef[]; ready: QuestDef[] } {
  const l = mine(g).filter(q => q.contract!.citizen!.id === id); return { active: l.filter(q => q.status === 'active').map(q => q.contract!), ready: l.filter(q => q.status === 'prete').map(q => q.contract!) };
}
export function acceptDoleance(g: Sim, sid: number, id: string): Result {
  const st = g.state.map === g.state.world ? g.wix.byId.get(sid) : undefined; if (!st || !g.content.builds[st.def]?.board || g.distStruct(st) > 4) return g.fail('Approche-toi de la Maison des doléances.');
  const d = doleances(g).find(q => q.id === id); if (!d || g.state.quests[id]) return g.fail("Cette doléance n'est plus au mur.");
  if (mine(g).length >= DAILY) return g.fail(`Tu as déjà ${DAILY} doléances en cours.`); startQuest(g, d); for (const o of g.near()) if (o !== g && !o.state.quests[id] && mine(o).length < DAILY) startQuest(o, d); return { ok: true };
}
export function turnInCitizen(g: Sim, id: number, quest: string): Result {
  const v = g.state.world.villagers.find(v => v.id === id), p = g.state.player; if (!v || g.state.map !== g.state.world) return g.fail('Villageois introuvable.'); if (Math.hypot(v.x - p.x, v.y - p.y) > 6) return g.fail(`${v.name} est trop loin.`);
  if (questDef(g, quest).citizen?.id !== id) return g.fail("Ce n'est pas la bonne personne."); const r = handIn(g, quest); if (r.ok) { v.mood = Math.min(100, v.mood + 10); g.changed(); } return r;
}
/** Un villageois parti laisse sa demande à un autre ; s'il ne reste personne, elle attend le prochain. */
export function heirs(g: Sim) {
  const w = g.state.world.villagers; if (!w.length) return;
  for (const q of mine(g)) { const c = q.contract!.citizen!; if (w.some(v => v.id === c.id)) continue; const n = w.find(v => !mine(g).some(o => o.contract!.citizen!.id === v.id)) ?? w[0]; q.contract = { ...q.contract!, citizen: { id: n.id, name: n.name } }; g.toast(`${c.name} a quitté le domaine. ${n.name} reprend sa doléance.`, 'quete'); }
}
