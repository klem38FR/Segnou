/** Quêtes faites main et contrats : comptage, remise, rangs. */
import type { Content, EnemyDef, Objective, QuestDef, QuestKind, QuestState, RankDef, Result } from '../core/types';
import type { Sim } from './game';
import { Rng, strSeed } from './rng';
import { countIn, give, makeStack, makeUnique, genGear, takeFrom } from './inventory';
import { LEVEL_MAX, gainXp, recalc } from './stats';
import { boardXp, shareXp } from '../core/xp';
import { groupLevel } from '../core/scaling';
import { prestige } from './build';
import { AUTEL, LOIN, PRES, altarDist, altarHp, altarMid, altarSpot, heldAltar, syncAltars, waveSpots } from './autel';
import { holders } from './multi';
import { boards, topicOf, type Kind, type Topic } from '../data/boards';

/** « de Le Gué-Perdu » se dit « du Gué-Perdu ». */
export const lieu = (n: string, p: 'à' | 'de') => (n.startsWith('Le ') ? (p === 'à' ? 'au ' : 'du ') + n.slice(3) : `${p} ${n}`);
const AUTO = new Set(['q01']); // se conclut sans donneur
export function questDef(g: Sim, id: string): QuestDef { return g.state.quests[id]?.contract ?? g.content.quests[id] ?? g.findContract(id) ?? { id, name: id, kind: 'secondaire', giver: '', intro: '', progress: '', outro: '', objectives: [], rewards: { xp: 0, gold: 0 } }; }
/** Quantité, niveau ou rang à atteindre : la même règle pour valider et pour afficher. */
export const target = (o: Objective) => ('qty' in o ? o.qty : o.type === 'level' ? o.level : o.type === 'rank' ? o.rank : 1);
const isAuto = (g: Sim, d: QuestDef) => AUTO.has(d.id) || (!d.citizen && !g.content.npcs[d.turnIn ?? d.giver]);
/** Où vit un personnage : son village, ou le lieu près duquel il s'est retiré. */
const npcPlace = (g: Pick<Sim, 'content'>, n?: string) => (n ? g.content.npcs[n]?.away?.place ?? g.content.settlements.find(s => Object.values(s.npcs).includes(n))?.id : undefined);
export const questKind = (g: Sim, d: QuestDef): QuestKind => (d.kind === 'principale' ? 'principale' : g.isContract(d.id) ? 'annonce' : 'unique');
/** À qui rendre une quête, et où. null : elle se conclut seule. */
export function questReceiver(g: Sim, d: QuestDef): { name: string; where: string } | null {
  if (d.citizen) return { name: d.citizen.name, where: 'ton domaine' }; if (isAuto(g, d)) return null;
  const id = d.turnIn ?? d.giver, n = g.content.npcs[id], name = (p?: string) => g.content.settlements.find(s => s.id === p)?.name ?? g.content.caves.find(c => c.id === p)?.name ?? '', at = name(npcPlace(g, id));
  return { name: n.name, where: n.away ? `près de ce lieu : ${at}` : at };
}
/** « Eudes, à Fontforge » : qui aller voir, et dans quel lieu. */
export function whoWhere(g: Pick<Sim, 'content'>, id: string): string {
  const n = g.content.npcs[id], p = npcPlace(g, id), s = g.content.settlements.find(s => s.id === p)?.name, k = g.content.caves.find(c => c.id === p)?.name; return (n?.name ?? 'qui de droit') + (s ? `, ${lieu(s, 'à')}` : k ? `, près de ce lieu : ${k}` : '');
}
/** Une étape vient de se faire : ce qu'on y a vu ou trouvé. */
const tell = (g: Sim, o: { note?: string }) => { if (o.note) g.toast(o.note, 'quete'); };
/** L'histoire s'arrête à un palier : un niveau, ou un rang de domaine quand il y en a un. */
const atFloor = (g: Sim, d: QuestDef) => !d.floor || g.state.player.level >= d.floor.level || (d.floor.rank !== undefined && g.state.player.rank >= d.floor.rank);
const follows = (g: Sim, d: QuestDef) => !g.state.quests[d.id] && (d.requires ?? []).every(r => g.state.quests[r]?.status === 'finie') && (!d.when || g.state.quests[d.when.quest]?.choice === d.when.choice);
export function storyPause(g: Sim): { def: QuestDef; need: string } | null {
  const d = Object.values(g.content.quests).find(q => q.floor && !atFloor(g, q) && follows(g, q)); if (!d) return null; const r = d.floor!.rank === undefined ? undefined : g.content.ranks.find(r => r.rank === d.floor!.rank);
  return { def: d, need: `niveau ${d.floor!.level}${r ? `, ou rang de ${r.title}` : ''}` };
}
/** Prévient quand l'histoire marque un palier, puis quand elle reprend. */
export function tickStory(g: Sim) {
  const f = g.state.flags; for (const d of Object.values(g.content.quests)) { if (!d.floor) continue; const k = 'palier:' + d.id; if (f[k] === 2 || (g.state.quests[d.id] && f[k] === undefined) || !follows(g, d)) continue; const N = g.content.npcs[d.giver].name;
    if (!atFloor(g, d)) { if (!f[k]) { f[k] = 1; g.toast(`L'histoire marque un temps. Elle reprendra avec ${N} : ${storyPause(g)?.need ?? ''}.`, 'quete'); } } else { if (f[k] === 1) { g.toast(`L'histoire reprend : ${N} te cherche.`, 'quete'); g.sfx('quest'); } f[k] = 2; } }
}

export function startQuest(g: Sim, d: QuestDef, quiet = false) {
  // un lieu déjà vu ou un maître déjà vaincu compte pour l'histoire, jamais pour une annonce
  const past = !g.isContract(d.id), counts = d.objectives.map(o => (!past ? 0 : o.type === 'visit' && g.state.flags['visite:' + o.place] ? 1 : o.type === 'boss' && g.state.flags['boss:' + o.id] ? 1 : 0));
  const q: QuestState = { id: d.id, status: 'active', counts }; if (g.isContract(d.id)) q.contract = d; g.state.quests[d.id] = q; const autre = holders(g, d.id).find(o => o !== g)?.state.quests[d.id].autel; if (autre) q.autel = autre;
  // les destinations deviennent visibles sur la carte
  for (const pl of [npcPlace(g, d.turnIn ?? d.giver), ...d.objectives.map(o => (o.type === 'visit' ? o.place : o.type === 'talk' ? npcPlace(g, o.npc) : o.type === 'boss' ? bossPlace(g, o.id) : 'place' in o ? o.place : o.type === 'livrer' ? npcPlace(g, o.npc) : o.type === 'fouille' ? cluePlace(g, o.node) : undefined))]) { const p = g.state.world.places.find(p => p.id === pl); if (p) p.known = true; }
  if (!quiet) { g.toast(`Nouvelle quête : ${d.name}.`, 'quete'); g.sfx('quest'); } refreshQuests(g); g.changed();
}
/** Instance où se trouve un boss ou un sous-boss ; instance où se trouve un indice. */
export const bossPlace = (g: Sim, id: string) => g.content.caves.find(c => c.boss === id || c.guard === id || c.donjon?.guard === id)?.id;
export const cluePlace = (g: Sim, node: string) => g.content.caves.find(c => c.clues?.some(q => q.node === node))?.id;
/** Étapes encore à faire avant celle-ci. Sauf mention contraire (after), les étapes d'une quête se font dans l'ordre qu'on veut. */
export const blockers = (d: QuestDef, counts: number[], i: number) => (d.objectives[i].after ?? []).filter(k => (counts[k] ?? 0) < target(d.objectives[k]));
export const isOpen = (d: QuestDef, counts: number[], i: number) => !blockers(d, counts, i).length;
/** Remise : ce que le sac contient déjà, même si l'étape n'est pas encore ouverte, et à qui le porter quand elle l'est et que le compte y est. null : rien à remettre à cette étape. */
export function carried(g: Pick<Sim, 'count' | 'content'>, d: QuestDef, counts: number[], i: number): { have: number; see: string } | null {
  const o = d.objectives[i]; if (o.type !== 'livrer' || (counts[i] ?? 0) >= o.qty) return null;
  const have = Math.min(o.qty, g.count(o.id)); return { have, see: have >= o.qty && isOpen(d, counts, i) ? whoWhere(g, o.npc) : '' };
}
/** Exemplaires en trop d'un objet d'histoire : tout ce qui dépasse le besoin des quêtes pas encore rendues, `more` compris. Un objet qu'aucune quête ne réclame, comme une clé, n'est jamais en trop. */
export function surplus(g: Sim, id: string, more = 0): number {
  if (g.content.items[id]?.cat !== 'quete') return 0; let need = 0, asked = false;
  for (const d of Object.values(g.content.quests)) for (const o of d.objectives) if (o.type === 'collect' && o.id === id) { asked = true; if (g.state.quests[d.id]?.status !== 'finie') need = Math.max(need, o.qty); }
  return asked ? Math.max(0, countIn(g.state.player.inv, id) + more - need) : 0;
}
/** Retire du sac les objets d'histoire en trop. Renvoie leurs noms. */
export function dropSurplus(g: Sim): string[] {
  const inv = g.state.player.inv; return [...new Set(inv.flatMap(s => (s ? [s.id] : [])))].filter(id => { const n = surplus(g, id); if (n) takeFrom(inv, id, n); return n > 0; }).map(id => g.content.items[id].name);
}
export const questXp = (g: Sim, d: QuestDef) => Math.round(d.rewards.xp + (d.rewards.part ?? 0) * (d.level ? shareXp(g.peers.length > 1 ? Math.min(d.level, g.state.player.level + 7) : d.level) : boardXp(g.state.player.level)));
/** Remise en main propre : l'objet quitte le sac quand on parle à la bonne personne. */
export function deliver(g: Sim, npc: string) {
  for (const q of Object.values(g.state.quests)) if (q.status === 'active') { const d = questDef(g, q.id); d.objectives.forEach((o, i) => { if (o.type !== 'livrer' || o.npc !== npc || (q.counts[i] ?? 0) >= o.qty || !isOpen(d, q.counts, i) || countIn(g.state.player.inv, o.id) < o.qty) return; takeFrom(g.state.player.inv, o.id, o.qty); q.counts[i] = o.qty; if (o.say) g.said = { npc, text: o.say }; g.toast(`${o.text} : remis.`, 'quete'); g.sfx('coin'); g.invChanged(); }); }
  refreshQuests(g);
}
/** Une fois par seconde, dehors : veilles à la bonne heure et assauts à tenir. */
export function tickQuests(g: Sim) {
  const s = g.state, p = s.player, W = s.world; if (s.over) return; let hit = false;
  for (const q of Object.values(s.quests)) { if (q.status !== 'active') continue; const d = questDef(g, q.id); d.objectives.forEach((o, i) => {
    if ((o.type !== 'veille' && o.type !== 'assaut') || (q.counts[i] ?? 0) >= target(o) || !isOpen(d, q.counts, i)) return; const pl = W.places.find(x => x.id === o.place); if (!pl) return; const near = s.map === W ? Math.hypot(p.x - pl.x, p.y - pl.y) : 1e9;
    if (o.type === 'veille') { const h = g.hour(), ok = o.from <= o.to ? h >= o.from && h < o.to : h >= o.from || h < o.to; if (ok && near < pl.r + 4) for (const a of g.near()) { const Q = a.state.quests[q.id]; if (Q?.status !== 'active' || (Q.counts[i] ?? 0) >= 1 || !isOpen(d, Q.counts, i)) continue; Q.counts[i] = 1; a.toast(`${o.text} : fait.`, 'quete'); tell(a, o); if (a === g) hit = true; else refreshQuests(a); } return; }
    if (holders(g, q.id).find(h => !h.state.over) === g) tickAssaut(g, q, d, o, i); // un seul des joueurs qui la tiennent mène l'affaire
  }); }
  syncAltars(g); if (hit) { refreshQuests(g); g.changed(); }
}
/** Assaut : l'autel se dresse dès que l'étape s'ouvre, la vague vient quand le joueur s'en approche. S'il part, tout est à refaire ; si l'autel tombe, voir altarDown. */
function tickAssaut(g: Sim, q: QuestState, d: QuestDef, o: Extract<Objective, { type: 'assaut' }> & { text: string }, i: number) {
  const s = g.state, W = s.world, key = 'assaut:' + q.id, tous = holders(g, q.id), compte = (n: number) => { for (const h of tous) { const Q = h.state.quests[q.id]; if (Q.status === 'active') Q.counts[i] = n; } }, dehors = g.peers.filter(o => o.state.map === W && !o.state.over), foes = W.creatures.filter(c => c.quest === q.id && c.hp > 0);
  if (!q.autel) { const at = altarSpot(g, o.place) ?? (pl => pl && g.wix.nearestFree(pl.x, pl.y + pl.r + 5))(W.places.find(x => x.id === o.place)); if (!at) return; const hp = altarHp(g, foes); q.autel = { x: Math.floor(at.x), y: Math.floor(at.y), hp, hpMax: hp }; for (const h of tous) h.state.quests[q.id].autel = q.autel; syncAltars(g); }
  const a = q.autel, dist = (o: Sim) => altarDist(a, o.state.player.x, o.state.player.y), pres = [...dehors].sort((x, y) => dist(x) - dist(y))[0] as Sim | undefined, near = pres ? dist(pres) : 1e9;
  if (a.bas) { if (near > LOIN) { delete a.bas; a.hp = a.hpMax; } return; }
  if (s.flags[key]) { if (near <= 48 && foes.length) return; W.creatures = W.creatures.filter(c => c.quest !== q.id); delete s.flags[key]; compte(0); a.hp = a.hpMax; if (near > 48) for (const h of tous) h.toast(`${d.name} : tu as quitté les lieux, tout est à refaire.`, 'mauvais'); return; }
  if (near > PRES || s.raidActive || heldAltar(g) || !pres) return; s.flags[key] = true; compte(0); const l = o.foes.flatMap(f => Array.from({ length: f.qty }, () => f.id)), at = waveSpots(g, a, (x, y) => W.places.some(z => (z.kind === 'ville' || z.kind === 'comptoir') && Math.max(Math.abs(z.x - x), Math.abs(z.y - y)) < z.r + 1.5), l.length);
  const vague = l.flatMap((id, k) => { const c = pres.spawn(id, at[k].x, at[k].y, Math.round(groupLevel(pres.levels())), false, true); if (!c) return []; c.quest = q.id; c.aiState = 'chase'; return [c]; });
  a.hp = a.hpMax = altarHp(g, vague); for (const h of new Set([...tous, ...pres.near()])) { h.toast(`${o.text} : ils arrivent ! ${h.near().length > 1 ? 'Défendez' : 'Défends'} l'autel.`, 'mauvais'); h.sfx('horn'); }
}
/** L'autel est tombé : la vague se disperse. Une annonce est perdue, une quête de l'histoire ou d'un habitant se retente. */
export function altarDown(g: Sim, q: QuestState) {
  const s = g.state, d = questDef(g, q.id), a = q.autel!, m = altarMid(a); s.world.creatures = s.world.creatures.filter(c => c.quest !== q.id); delete s.flags['assaut:' + q.id];
  g.sfx('break'); g.emit({ type: 'fx', kind: 'explosion', x: m.x, y: m.y, r: AUTEL / 2 });
  for (const h of holders(g, q.id)) { const Q = h.state.quests[q.id]; // l'autel est le même pour tous ceux qui tiennent la quête
    if (Q.contract) { Q.status = 'finie'; Q.perdue = true; delete Q.autel; h.toast(`${d.name} : l'autel est tombé, l'annonce est perdue.`, 'mauvais'); pruneContracts(h); }
    else { d.objectives.forEach((o, i) => { if (o.type === 'assaut' && (Q.counts[i] ?? 0) < target(o)) Q.counts[i] = 0; }); a.bas = true; h.toast(`${d.name} : l'autel est tombé. Éloigne-toi, le temps qu'on le relève, puis reviens tenter ta chance.`, 'mauvais'); }
  }
  syncAltars(g); g.changed();
}
export function assaultKill(g: Sim, id: string) {
  for (const h of g.near()) {
    const q = h.state.quests[id]; if (!q || q.status !== 'active') continue; const d = questDef(h, id), i = d.objectives.findIndex((o, k) => o.type === 'assaut' && (q.counts[k] ?? 0) < target(o) && isOpen(d, q.counts, k)); if (i < 0) continue;
    q.counts[i] = (q.counts[i] ?? 0) + 1; if (q.counts[i] >= target(d.objectives[i])) { delete g.state.flags['assaut:' + id]; h.toast(`${d.objectives[i].text} : tenu !`, 'quete'); tell(h, d.objectives[i]); } refreshQuests(h);
  } g.changed();
}
/** Une étape vient de se faire : elle compte pour tous les joueurs à moins de 100 m qui ont la quête. */
export function questEvent(g: Sim, type: Objective['type'], id: string, qty = 1) { for (const o of g.near()) count(o, type, id, qty, o === g); }
function count(g: Sim, type: Objective['type'], id: string, qty: number, moi: boolean) {
  let hit = false;
  for (const q of Object.values(g.state.quests)) if (q.status === 'active') { const D = questDef(g, q.id); D.objectives.forEach((o, i) => {
    if (o.type !== type || (type !== 'fouille' && !isOpen(D, q.counts, i))) return; /* un indice trouvé en avance compte : il ne se retrouve pas deux fois de suite */ const key = o.type === 'kill' ? o.family : o.type === 'visit' || o.type === 'purge' ? o.place : o.type === 'fouille' ? o.node : o.type === 'talk' ? o.npc : 'id' in o ? o.id : ''; if (key !== id) return;
    const t = target(o), before = q.counts[i]; q.counts[i] = Math.min(t, before + qty); if (q.counts[i] !== before) { hit = true; if (moi && o.type === 'talk' && o.say) g.said = { npc: o.npc, text: o.say }; if (q.counts[i] >= t || t <= 12 || q.counts[i] % 5 === 0) g.toast(`${o.text} (${q.counts[i]}/${t})`, 'quete'); if (q.counts[i] >= t) tell(g, o); }
  }); }
  if (hit) { refreshQuests(g); g.changed(); }
}
/** Compteurs dynamiques (possession, niveau, rang) et passage à « prête ». */
export function refreshQuests(g: Sim) {
  const s = g.state, p = s.player;
  for (const q of Object.values(s.quests)) {
    if (q.status === 'finie') continue; const d = questDef(g, q.id); let done = d.objectives.length > 0;
    d.objectives.forEach((o, i) => { const t = target(o); if (o.type === 'collect') q.counts[i] = Math.min(t, countIn(p.inv, o.id)); else if (o.type === 'level') q.counts[i] = Math.min(t, p.level); else if (o.type === 'rank') q.counts[i] = Math.min(t, p.rank); else if (!q.contract && (q.counts[i] ?? 0) < t && isOpen(d, q.counts, i) && ((o.type === 'visit' && s.flags['visite:' + o.place]) || (o.type === 'boss' && s.flags['boss:' + o.id]))) q.counts[i] = 1; if ((q.counts[i] ?? 0) < t) done = false; });
    const st = done ? 'prete' : 'active'; if (st === q.status) continue; q.status = st;
    if (st === 'prete') { if (isAuto(g, d)) { finishQuest(g, d, q); continue; } g.toast(`Quête accomplie : ${d.name}. Va voir ${d.citizen?.name ?? whoWhere(g, d.turnIn ?? d.giver)}.`, 'quete'); g.sfx('quest'); }
  }
}
function finishQuest(g: Sim, d: QuestDef, q: QuestState, choice?: NonNullable<QuestDef['choices']>[number]) {
  q.status = 'finie'; delete q.autel; syncAltars(g); dropSurplus(g); if (choice) { q.choice = choice.id; g.state.flags['decision:' + d.id] = 1 + d.choices!.indexOf(choice); if (choice.rep) g.addRep(choice.rep.place, choice.rep.n); }
  const p = g.state.player, xp = questXp(g, d), r = choice ? { ...d.rewards, gold: d.rewards.gold + (choice.gold ?? 0), items: [...(d.rewards.items ?? []), ...(choice.items ?? [])], unique: choice.unique ?? d.rewards.unique } : d.rewards, name = d.name;
  if (r.gold) { p.gold += r.gold; g.sfx('coin'); } for (const c of r.items ?? []) give(g, makeStack(g, c.id, c.qty)); if (r.unique && g.content.uniques[r.unique]) give(g, makeUnique(g, r.unique, p.level)); for (const q of r.gear ?? []) { const it = genGear(g, q.level || p.level, g.rng, q.rarity, 0.04); if (it) give(g, it); } if (r.recipe) g.learnRecipe(r.recipe);
  if (r.rep) { const pl = g.content.settlements.find(s => Object.values(s.npcs).includes(d.giver))?.id; if (pl) g.addRep(pl, r.rep); }
  g.toast(`Quête terminée : ${name}. +${xp} XP${r.gold ? `, +${r.gold} deniers` : ''}.`, 'quete'); g.sfx('quest'); gainXp(g, xp);
  if (d.id === 'q01' && g.content.quests.q02 && !g.state.quests.q02) startQuest(g, g.content.quests.q02);
  if (q.contract) g.state.flags.contrats = Number(g.state.flags.contrats ?? 0) + 1; pruneContracts(g); g.invChanged(); if (d.kind === 'principale') checkVictory(g);
}
/** Fin de l'histoire : chaque bout de chaîne des quêtes principales est remis. Le jeu continue ensuite. */
function checkVictory(g: Sim) {
  if (g.state.flags.victoire) return; const main = Object.values(g.content.quests).filter(q => q.kind === 'principale'), last = main.filter(q => !main.some(o => o.requires?.includes(q.id)));
  if (last.length && last.every(q => g.state.quests[q.id]?.status === 'finie')) { g.state.flags.victoire = true; g.emit({ type: 'victory' }); }
}
const unlocked = (g: Sim, d: QuestDef) => follows(g, d) && atFloor(g, d) && g.state.player.level >= (d.reqLevel ?? 0);
/** Prochaine quête de l'histoire à prendre, s'il y en a une d'ouverte. */
export const nextStory = (g: Sim) => Object.values(g.content.quests).find(q => q.kind === 'principale' && !!q.requires?.length && unlocked(g, q));
export function questsAt(g: Sim, npc: number): { offer: QuestDef[]; active: QuestDef[]; ready: QuestDef[] } {
  const n = g.state.map.npcs[npc], out = { offer: [] as QuestDef[], active: [] as QuestDef[], ready: [] as QuestDef[] }; const def = n && g.content.npcs[n.def]; if (!def) return out;
  for (const id of def.quests ?? []) { const d = g.content.quests[id]; if (d && unlocked(g, d)) out.offer.push(d); }
  if (def.board) out.offer.push(...g.contracts(n.def, n.settlement).filter(d => !g.state.quests[d.id] && !barred(g, d)));
  for (const q of Object.values(g.state.quests)) { const d = questDef(g, q.id); if (q.status === 'prete' && (d.turnIn ?? d.giver) === n.def) out.ready.push(d); else if (q.status === 'active' && ((d.turnIn ?? d.giver) === n.def || d.giver === n.def)) out.active.push(d); }
  return out;
}
const MAX_ANNONCES = 6, annonces = (g: Sim) => Object.values(g.state.quests).filter(q => q.contract && !q.contract.citizen && q.status !== 'finie').length;
export function acceptQuest(g: Sim, npc: number, id: string): Result {
  const a = g.npcAt(npc); if (!a.ok) return a; const d = questsAt(g, npc).offer.find(q => q.id === id); if (!d) return g.fail('Cette quête n\'est pas disponible ici.');
  if (g.isContract(id) && annonces(g) >= MAX_ANNONCES) return g.fail('Tu as déjà six annonces en cours.');
  startQuest(g, d); for (const o of g.near()) if (o !== g && questsAt(o, npc).offer.some(q => q.id === id) && !(g.isContract(id) && annonces(o) >= MAX_ANNONCES)) startQuest(o, d); return { ok: true }; // les alliés proches la prennent aussi, s'ils y ont droit
}
export function turnIn(g: Sim, npc: number, id: string, pick?: string): Result {
  const a = g.npcAt(npc); if (!a.ok) return a; const d = questDef(g, id); if (d.citizen || (d.turnIn ?? d.giver) !== a.id) return g.fail('Ce n\'est pas la bonne personne.'); return handIn(g, id, pick);
}
/** Remise, une fois la bonne personne en face : les objets demandés quittent le sac, la récompense arrive. */
export function handIn(g: Sim, id: string, pick?: string): Result {
  refreshQuests(g); const q = g.state.quests[id]; if (!q || q.status !== 'prete') return g.fail('Les objectifs ne sont pas remplis.'); const d = questDef(g, id);
  const choice = d.choices?.find(c => c.id === pick); if (d.choices && !choice) return g.fail('Il faut trancher.');
  paie(g, d, q, choice);
  // les alliés proches : qui l'a accomplie la rend aussi, avec ses propres objets ; s'il faut trancher, chacun le fait lui-même. Qui n'y a pas encore droit reçoit l'expérience, sans que son histoire avance
  for (const o of g.near()) { if (o === g) continue; refreshQuests(o); const Q = o.state.quests[id]; if (Q?.status === 'prete' && !d.choices) paie(o, d, Q); else if (!Q) { const xp = questXp(o, d); gainXp(o, xp); o.toast(`${g.state.player.name} termine : ${d.name}. +${xp} XP.`, 'quete'); } }
  return { ok: true, msg: choice?.outro ?? d.outro };
}
const paie = (g: Sim, d: QuestDef, q: QuestState, choice?: NonNullable<QuestDef['choices']>[number]) => { for (const o of d.objectives) if (o.type === 'collect') takeFrom(g.state.player.inv, o.id, o.qty); finishQuest(g, d, q, choice); };
/** Arrivée dans un autre monde : les deux premières quêtes n'ont pas de donneur, elles se relancent seules. */
export function resumeStory(g: Sim) { const Q = g.state.quests, d = !Q.q01 ? g.content.quests.q01 : Q.q01.status === 'finie' && !Q.q02 ? g.content.quests.q02 : null; if (d) startQuest(g, d, true); }
export function abandonQuest(g: Sim, id: string) {
  const q = g.state.quests[id]; if (!q || q.status === 'finie') return; const d = questDef(g, id);
  if (d.kind === 'principale') { g.toast('Une quête principale ne s\'abandonne pas.', 'mauvais'); return; } delete g.state.quests[id]; if (!holders(g, id).length) { delete g.state.flags['assaut:' + id]; g.state.world.creatures = g.state.world.creatures.filter(c => c.quest !== id); } syncAltars(g); g.toast(`Quête abandonnée : ${d.name}.`, 'info'); g.changed();
}

/** Maîtres et sous-boss visés par une quête de l'histoire : à elle seule, quel que soit le moment. Aucune annonce ne les propose. */
export const storyFoes = (c: Content): Set<string> => new Set(Object.values(c.quests).flatMap(q => (q.kind === 'principale' ? q.objectives.flatMap(o => (o.type === 'boss' ? [o.id] : [])) : [])));
/** Adversaires ordinaires à la portée du joueur. */
export function fitFoes(g: Sim): EnemyDef[] {
  const c = g.content, lvl = g.state.player.level, wild = new Set(Object.values(c.biomes).flatMap(b => b.spawns.map(s => s.id))), all = Object.values(c.enemies).filter(e => wild.has(e.id) && e.ai !== 'fuyard' && e.family !== 'allie'), fit = all.filter(e => e.level <= lvl + 2 && e.level >= lvl - 7);
  return fit.length ? fit : [...all].sort((x, y) => y.level - x.level).slice(0, 5);
}
/** Ce qu'une annonce demande : deux annonces qui partagent une de ces clés feraient doublon. */
export const asks = (g: Sim, d: QuestDef): string[] => d.objectives.flatMap(o => {
  switch (o.type) {
    case 'kill': return ['proie:' + o.family]; case 'collect': case 'craft': return ['objet:' + o.id]; case 'livrer': return ['objet:' + o.id, 'colis:' + o.npc]; case 'boss': return ['maitre:' + o.id]; case 'purge': return ['lieu:' + o.place];
    case 'veille': return [(o.from === 0 && o.to === 24 ? 'ronde:' : 'nuit:') + o.place]; case 'assaut': return ['assaut:' + o.place, ...o.foes.map(f => 'proie:' + g.content.enemies[f.id].family)]; default: return [];
  }
});
/** Une annonce est encore au mur tant que son jour, ses deux jours ou sa semaine courent. */
const posted = (d: QuestDef, day: number) => d.id.split(':')[2] === { jour: `j${day}`, quinzaine: `d${Math.floor((day - 1) / 2)}`, semaine: `s${Math.floor((day - 1) / 7)}` }[d.period ?? 'jour'];
/** Tout ce qui est déjà demandé ailleurs : annonces acceptées et pas encore rendues, annonces affichées sur les autres panneaux. */
function asked(g: Sim, day: number, npc?: string, but?: string): Set<string> {
  const l = [...Object.values(g.state.quests).flatMap(q => (q.contract && q.status !== 'finie' && q.id !== but ? [q.contract] : [])), ...Object.entries(g.priv.boards).flatMap(([n, b]) => (n === npc ? [] : b.defs.filter(d => d.id !== but && posted(d, day))))]; return new Set(l.flatMap(d => asks(g, d)));
}
/** Une affaire qui revient ne mène jamais dans une ville dont la porte est fermée : ni étape, ni remise. Le lieu du panneau lui-même ne compte pas : qui le lit y est déjà. */
export const barred = (g: Sim, d: QuestDef) => [npcPlace(g, d.turnIn), ...d.objectives.map(o => ('npc' in o ? npcPlace(g, o.npc) : 'place' in o ? o.place : undefined))].some(p => !!p && p !== npcPlace(g, d.giver) && !g.gateOpen(p));
/** Un panneau garde ce qui court encore et ne renouvelle que le reste. */
export const refreshBoard = (g: Sim, npc: string, place: string, day: number): QuestDef[] => makeContracts(g, npc, place, day, asked(g, day, npc), (g.priv.boards[npc]?.defs ?? []).filter(d => posted(d, day) && (!!g.state.quests[d.id] || !barred(g, d))));
/**
 * Annonces : ce qu'un panneau propose un jour donné, et à qui le rendre (data/boards.ts). Chaque panneau a son caractère, et trois rythmes :
 * une corvée du jour, trois contrats renouvelés tous les deux jours, une grosse affaire de la semaine. Tout suit le niveau du joueur.
 * busy : ce qui est déjà demandé ailleurs, à ne pas redemander ; keep : ce que ce panneau affiche déjà et garde.
 */
export function makeContracts(g: Sim, npc: string, place: string, day: number, busy: Set<string> = new Set(), keep: QuestDef[] = []): QuestDef[] {
  const c = g.content, lvl = g.state.player.level, seed = g.state.seed, pl = c.settlements.find(s => s.id === place)?.name ?? 'le bourg', de = lieu(pl, 'de'), a = lieu(pl, 'à');
  const pris = new Set([...busy, ...keep.flatMap(d => asks(g, d))]), libre = (...k: string[]) => !k.some(x => pris.has(x)), take = (d: QuestDef) => { for (const k of asks(g, d)) pris.add(k); return d; };
  const foes = fitFoes(g), B = boards[place];
  const res = Object.values(c.items).filter(i => (i.cat === 'ressource' || i.cat === 'nourriture' || i.cat === 'composant') && i.value > 0 && i.tier <= Math.min(3, 1 + Math.floor(lvl / 5))), crafts = c.recipes.filter(r => r.known && (r.level ?? 1) <= lvl && (r.profLevel ?? 0) <= 3 + lvl / 2 && c.items[r.out.id] && !c.items[r.out.id].loot && c.items[r.out.id].tier <= Math.min(4, 1 + Math.floor(lvl / 4)));
  const seen = c.caves.filter(k => g.state.flags['visite:' + k.id] && (lvl >= LEVEL_MAX || (k.min ?? 0) <= lvl) /* jamais dans un donjon encore trop rude */), known = c.settlements.filter(s => s.id !== place && (g.state.flags['visite:' + s.id] || s.id === 'gue') && g.gateOpen(s.id)), taste = B?.taste ?? ['prime', 'commande', 'ouvrage'];
  const make = (id: string, kind: Kind, rng: Rng, period: 'jour' | 'quinzaine', k: number): QuestDef => {
    const base = { id, kind: 'secondaire' as const, giver: npc, period }, to = (t: Topic) => ({ turnIn: B?.takers[t] ?? npc }), pay = (p: number, gold: number) => ({ xp: 0, part: p * k, gold: Math.round(gold * k), rep: period === 'jour' ? 2 : 3 }), wage = 14 + lvl * 7;
    if (kind === 'purge' && !seen.length) kind = 'prime'; if ((kind === 'livraison' || kind === 'ronde') && !known.length) kind = 'commande'; if (kind === 'ouvrage' && !crafts.length) kind = 'commande';
    switch (kind) {
      case 'prime': { const e = rng.pick(foes), n = rng.int(3, 6) + (e.level < 4 ? 2 : 0); return { ...base, ...to('armes'), name: `Prime : ${e.name}`, intro: `Les abords ${de} ne sont plus sûrs. Prime offerte pour chaque bête ou gredin en moins.`, progress: 'La prime attend toujours preneur.', outro: 'Beau travail. Voici la prime.', objectives: [{ type: 'kill', family: e.family, qty: n, text: `Éliminer : ${e.name} et semblables` }], rewards: pay(0.16, wage + n * e.level) }; }
      case 'commande': { const dispo = res.filter(i => libre('objet:' + i.id)), it = rng.pick(dispo.length ? dispo : res), n = Math.max(2, Math.min(24, Math.round(rng.range(22, 45) / Math.max(1, it.value)))); return { ...base, ...to(topicOf(it)), name: `Commande : ${it.name}`, intro: `On cherche ${a} de quoi remplir les réserves. Paiement à la livraison.`, progress: "La commande n'est pas complète.", outro: 'Tout y est. Merci bien.', objectives: [{ type: 'collect', id: it.id, qty: n, text: `Livrer : ${it.name}` }], rewards: pay(0.09, it.value * n * 0.9 + 10 + lvl * 2) }; }
      case 'recolte': { const nd = rng.pick(Object.values(c.nodes).filter(q => q.drops[0] && q.minPower <= 1 && q.sprite !== 'indice' && !q.chest && Object.values(c.biomes).some(b => b.nodes.some(o => o.id === q.id)))), it = c.items[nd.drops[0].id], n = Math.min(20, it.stack, 8 + rng.int(0, 6)); return { ...base, ...to(topicOf(it)), name: `Corvée : ${it.name}`, intro: `Rien d'héroïque : il en faut ${n}, et vite. Cherche du côté : ${nd.name.toLowerCase()}.`, progress: 'Il en manque encore.', outro: 'Voilà qui est fait. Merci pour les bras.', objectives: [{ type: 'collect', id: it.id, qty: n, text: `Rapporter : ${it.name}` }], rewards: pay(0.08, it.value * n * 0.8 + 10 + lvl * 2) }; }
      case 'ouvrage': { const r = rng.pick(crafts), it = c.items[r.out.id], n = Math.max(1, Math.min(8, Math.round(24 / Math.max(3, it.value)))) * r.out.qty; return { ...base, ...to(topicOf(it)), name: `Ouvrage : ${it.name}`, intro: `Un atelier ${de} veut savoir ce que valent tes mains. Fabrique, garde la pièce, touche la paie.`, progress: "L'ouvrage n'est pas fini.", outro: 'Du travail honnête. Voilà ton dû.', objectives: [{ type: 'craft', id: it.id, qty: n, text: `Fabriquer : ${it.name}` }], rewards: pay(0.11, it.value * n * 0.4 + 12 + lvl * 2) }; }
      case 'livraison': { const s = rng.pick(known), who = rng.pick(Object.values(s.npcs).filter(n => c.npcs[n].role === 'secondaire')), N = c.npcs[who], it = rng.pick(res.filter(i => i.value >= 2)), n = Math.max(1, Math.min(10, Math.round(26 / it.value))); return { ...base, turnIn: who, name: `Colis pour ${N.name}`, intro: `${N.name}, ${lieu(s.name, 'à')}, attend un colis depuis trois jours. Le dernier est au fond d'un fossé, avec son porteur. Il faut le refaire : réunis le contenu, on te le paiera avec la course.`, progress: `Réunis de quoi refaire le colis, puis porte-le à ${N.name}, ${lieu(s.name, 'à')}.`, outro: 'Livré, compté, payé. On devrait toujours faire comme ça.', objectives: [{ type: 'livrer', npc: who, id: it.id, qty: n, text: `Remettre ${it.name} (${n}) à ${N.name}, ${lieu(s.name, 'à')}` }], rewards: pay(0.14, it.value * n + wage + s.ring * 40) }; }
      case 'ronde': { const l = [...known].sort((x, y) => x.id.localeCompare(y.id)); const s1 = l.splice(rng.int(0, l.length - 1), 1)[0], s2 = l.length ? rng.pick(l) : null; return { ...base, ...to('route'), name: s2 ? `Ronde : ${s1.name} et ${s2.name}` : `Ronde : ${s1.name}`, intro: "On paie quelqu'un pour passer, regarder, et revenir dire que tout va bien. C'est peu. C'est ce qui manque le plus.", progress: 'La ronde n\'est pas bouclée.', outro: 'Tout va bien, donc ? Parfait. Je paie surtout pour cette phrase.', objectives: [s1, s2].filter(q => !!q).map(q => ({ type: 'veille' as const, place: q!.id, from: 0, to: 24, text: `Passer ${lieu(q!.name, 'à')}` })), rewards: pay(s2 ? 0.16 : 0.1, wage * (s2 ? 1.4 : 0.9)) }; }
      case 'purge': { const k0 = rng.pick(seen), n = rng.int(6, 10); return { ...base, ...to('armes'), name: `Nettoyage : ${k0.name}`, intro: `On entend du monde dans ce lieu : ${k0.name}. Trop de monde. Fais de la place.`, progress: 'Il en reste. On les entend.', outro: 'Le silence. Enfin, le bon.', objectives: [{ type: 'purge', place: k0.id, qty: n, text: `Vaincre des occupants : ${k0.name}` }], rewards: pay(0.2, wage * 1.5) }; }
      case 'veillee': { const s = rng.pick([...known, ...c.settlements.filter(q => q.id === place)]); return { ...base, ...to('nuit'), name: `Veillée : ${s.name}`, intro: "Quelqu'un doit rester debout cette nuit, entre dix heures et le chant du coq. Une présence suffit. Une lanterne aide.", progress: `Il faut être ${lieu(s.name, 'à')} la nuit, après vingt-deux heures.`, outro: "Rien ne s'est passé ? C'est exactement ce qu'on achetait.", objectives: [{ type: 'veille', place: s.id, from: 22, to: 5, text: `Veiller ${lieu(s.name, 'à')} (22 h à 5 h)` }], rewards: pay(0.12, wage) }; }
      default: { const s = rng.pick([...known, ...c.settlements.filter(q => q.id === place)]), e = rng.pick(foes.filter(e => !e.projectileSpeed && (e.scale ?? 1) < 1.4).length ? foes.filter(e => !e.projectileSpeed && (e.scale ?? 1) < 1.4) : foes), n = rng.int(4, 6); return { ...base, ...to('armes'), name: `Embuscade : ${s.name}`, intro: `On les attend aux abords ${lieu(s.name, 'de')} : ${e.name} et compagnie. L'idée serait qu'ils te trouvent avant de trouver le bourg.`, progress: `Présente-toi ${lieu(s.name, 'à')} et tiens bon.`, outro: "Ils cherchaient des gens sans défense. Mauvaise adresse.", objectives: [{ type: 'assaut', place: s.id, foes: [{ id: e.id, qty: n }], qty: n, text: `Tenir les abords ${lieu(s.name, 'de')}` }], rewards: pay(0.22, wage * 1.6) }; }
    }
  };
  const two = Math.floor((day - 1) / 2), week = Math.floor((day - 1) / 7), r1 = new Rng(strSeed(`${npc}:jour:${day}`, seed)), r2 = new Rng(strSeed(`${npc}:deux:${two}`, seed)), r3 = new Rng(strSeed(`${npc}:semaine:${week}`, seed));
  const old = (id: string) => keep.find(d => d.id === id), wk = `contrat:${npc}:s${week}`; let big = old(wk);
  if (!big) {
    // grosse affaire de la semaine, jamais un adversaire de l'histoire : un sous-boss libre, un lieu à vider, ou une grande battue
    const open = seen.filter(k => !k.reqItem), vides = open.filter(k => libre('lieu:' + k.id)), proies = foes.filter(e => libre('proie:' + e.family)), libres = open.filter(k => k.floors > 1).flatMap(k => [k.guard ?? k.donjon?.guard, k.boss].filter((t): t is string => !!t && !storyFoes(c).has(t) && libre('maitre:' + t)).map(t => ({ k, e: c.enemies[t] })));
    const week0 = { id: `contrat:${npc}:s${week}`, kind: 'secondaire' as const, giver: npc, turnIn: B?.takers.armes ?? npc, period: 'semaine' as const }, prix = (part: number, gold: number) => ({ xp: 0, part, gold, rep: 6, gear: [{ level: 0, rarity: 'rare' as const }] }), sortes = [...(libres.length ? ['chasse'] : []), ...(vides.length ? ['nettoyage'] : []), ...(proies.length ? ['battue'] : [])], sorte = sortes.length ? r3.pick(sortes) : 'reserve';
    if (sorte === 'chasse') { const { k, e } = r3.pick(libres); big = take({ ...week0, name: `Chasse de la semaine : ${e.name}`, intro: `On le croyait parti pour de bon. On croit beaucoup de choses. ${k.name} : il y est de nouveau, et la prime est sérieuse.`, progress: `Lieu : ${k.name}. S'il a été vaincu récemment, il lui faut quelques jours pour revenir.`, outro: 'Encore toi. Tant mieux. À la semaine prochaine, sans doute.', objectives: [{ type: 'boss', id: e.id, text: `Vaincre ${e.name}` }], rewards: prix(0.45, 60 + lvl * 26) }); }
    else if (sorte === 'nettoyage') { const k = r3.pick(vides); big = take({ ...week0, name: `Grand nettoyage : ${k.name}`, intro: `${k.name} : on y circule comme chez soi, et ce n'est pas chez eux. Il faut du vide, et une semaine n'est pas de trop.`, progress: `Lieu : ${k.name}. S'il est déjà vide, il se repeuple en quelques jours.`, outro: "Du silence, en quantité. C'est exactement ce qu'on avait commandé.", objectives: [{ type: 'purge', place: k.id, qty: 14, text: `Vaincre des occupants : ${k.name}` }], rewards: prix(0.42, 55 + lvl * 23) }); }
    else if (sorte === 'battue') { const e = r3.pick(proies); big = take({ ...week0, name: `Grande battue : ${e.name}`, intro: 'Une semaine, une seule espèce, et personne ne compte les heures.', progress: 'La battue continue.', outro: 'On dormira la fenêtre ouverte. Merci.', objectives: [{ type: 'kill', family: e.family, qty: 14, text: `Battue : ${e.name} et semblables` }], rewards: prix(0.4, 50 + lvl * 20) }); }
    else { const dispo = res.filter(i => libre('objet:' + i.id)), it = r3.pick(dispo.length ? dispo : res), n = Math.max(6, Math.min(40, Math.round(110 / Math.max(1, it.value)))); big = take({ ...week0, turnIn: B?.takers[topicOf(it)] ?? npc, name: `Grande réserve : ${it.name}`, intro: `On voit venir l'hiver ${a}, même en été. Il en faut beaucoup, et la semaine suffira peut-être.`, progress: 'La réserve sonne encore creux.', outro: "Voilà un hiver qui peut venir. Il viendra, d'ailleurs.", objectives: [{ type: 'collect', id: it.id, qty: n, text: `Livrer : ${it.name}` }], rewards: prix(0.4, it.value * n * 0.9 + 20 + lvl * 12) }); }
  }
  // un tirage qui fait doublon est repris ; en dernier recours, une commande, qui choisit parmi les objets que personne ne demande
  const fresh = (id: string, kind: Kind, rng: Rng, period: 'jour' | 'quinzaine', k: number) => { for (let n = 0; n < 12; n++) { const d = make(id, kind, rng, period, k); if (libre(...asks(g, d))) return take(d); } return take(make(id, 'commande', rng, period, k)); };
  const deux = [0, 1, 2].map(k => `contrat:${npc}:d${two}:${k}`), pool = [...taste], trois = deux.map(id => { const kind = pool.splice(r2.int(0, pool.length - 1), 1)[0]; return old(id) ?? fresh(id, kind, r2, 'quinzaine', 1); }), neuf = (d: QuestDef) => !keep.includes(d);
  // un ancien du village attend parfois la nouvelle, loin d'ici : la route se paie
  const x = B && c.npcs[B.exile], last = trois[2]; if (neuf(last) && x?.away && last.turnIn && !last.objectives.some(o => o.type === 'livrer') && r2.chance(0.6)) { last.turnIn = B.exile; last.rewards.gold = Math.round(last.rewards.gold * 1.25); last.intro += ` À rendre à ${x.name}, qui a quitté ${pl} et vit désormais près de ce lieu : ${c.caves.find(k => k.id === x.away!.place)?.name}. On ne lui écrit plus, il faut y aller.`; }
  for (const d of trois) if (neuf(d) && r2.chance(0.3)) d.rewards.gear = [{ level: 0, rarity: 'magique' }];
  const jour = `contrat:${npc}:j${day}`; return [old(jour) ?? fresh(jour, rng1(r1, ['recolte', 'commande', 'veillee', 'livraison']), r1, 'jour', 0.7), ...trois, big!];
}
const onStory = (g: Sim, d: QuestDef) => d.objectives.some(o => o.type === 'boss' && storyFoes(g.content).has(o.id));
/**
 * Reprise d'une partie d'avant ces règles. Une chasse acceptée qui vise un adversaire de l'histoire laisse la place à une autre affaire ; déjà accomplie, elle reste
 * et se fait payer. Au mur, les chasses de ce type et les doublons s'en vont, puis le panneau se complète. Renvoie le nombre d'annonces acceptées échangées.
 */
export function cleanBoards(g: Sim): number {
  const Q = g.state.quests, day = g.day(); let n = 0;
  for (const q of Object.values(Q)) {
    if (q.status !== 'active' || !q.contract || !onStory(g, q.contract)) continue; const npc = q.contract.giver, place = g.state.world.npcs.find(x => x.def === npc)?.settlement ?? '', from = Number(/:s(\d+)$/.exec(q.id)?.[1] ?? 0) * 7 + 1; n++;
    const d = makeContracts(g, npc, place, from, asked(g, day, undefined, q.id)).find(o => o.id === q.id); if (d) { q.contract = d; q.counts = d.objectives.map(() => 0); } else delete Q[q.id];
  }
  const pris = new Set(Object.values(Q).flatMap(q => (q.contract && q.status !== 'finie' ? asks(g, q.contract) : [])));
  for (const b of Object.values(g.priv.boards)) { const l = b.defs.flatMap(d => { const own = Q[d.id]?.contract; if (own) return [own]; const k = asks(g, d); if (!posted(d, day) || onStory(g, d) || k.some(x => pris.has(x))) return []; k.forEach(x => pris.add(x)); return [d]; }); if (l.length < b.defs.length) b.day = -1; b.defs = l; }
  return n;
}
const rng1 = <T,>(r: Rng, l: T[]) => r.pick(l);
/** Le registre garde les vingt dernières annonces remplies, pour que la sauvegarde ne grossisse pas sans fin. */
export function pruneContracts(g: Sim) { const s = g.state, live = new Set(Object.values(g.priv.boards).flatMap(b => b.defs.map(d => d.id))), old = Object.values(s.quests).filter(q => q.contract && q.status === 'finie' && !live.has(q.id)); for (const q of old.slice(0, Math.max(0, old.length - 20))) delete s.quests[q.id]; }

// ---------- Rangs ----------
/** Le rang est celui du domaine : le même pour tous ceux qui y jouent. */
export function shareRank(g: Sim) { g.state.player.rank = g.root.state.rang ?? 0; recalc(g); }
export const nextRank = (g: Sim): RankDef | null => [...g.content.ranks].sort((a, b) => a.rank - b.rank).find(r => r.rank > g.state.player.rank) ?? null;
export function canRankUp(g: Sim): Result {
  const r = nextRank(g), s = g.state; if (!r) return { ok: false, msg: 'Tu as atteint le plus haut rang.' }; const miss: string[] = [], n = r.needs;
  if (prestige(g) < n.prestige) miss.push(`prestige ${prestige(g)}/${n.prestige}`); if (s.player.level < n.level) miss.push(`niveau ${s.player.level}/${n.level}`); if (s.world.villagers.length < n.villagers) miss.push(`villageois ${s.world.villagers.length}/${n.villagers}`); if (n.quest && s.quests[n.quest]?.status !== 'finie') miss.push(`quête « ${questDef(g, n.quest).name} »`);
  return miss.length ? { ok: false, msg: 'Il manque : ' + miss.join(', ') + '.' } : { ok: true };
}
export function rankUp(g: Sim): Result {
  const r = canRankUp(g); if (!r.ok) return g.fail(r.msg); const n = nextRank(g)!; g.root.state.rang = n.rank; g.emit({ type: 'fx', kind: 'levelup', x: g.state.player.x, y: g.state.player.y, r: 3 });
  for (const o of g.peers) { shareRank(o); o.emit({ type: 'rank', rank: n.rank }); o.sfx('horn'); o.toast(`Te voici ${n.title} !`, 'bon'); refreshQuests(o); checkVictory(o); } g.changed(); return { ok: true, msg: n.desc };
}
