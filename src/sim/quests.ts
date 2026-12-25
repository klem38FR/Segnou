/** Quêtes faites main et contrats : comptage, remise, rangs. */
import type { Cost, Objective, QuestDef, QuestState, RankDef, Result } from '../core/types';
import { tierFor } from '../core/types';
import type { Sim } from './game';
import { Rng, strSeed } from './rng';
import { countIn, give, makeStack, makeUnique, genGear, takeFrom } from './inventory';
import { gainXp, recalc } from './stats';
import { prestige } from './build';

/** « de Le Gué-Perdu » se dit « du Gué-Perdu ». */
export const lieu = (n: string, p: 'à' | 'de') => (n.startsWith('Le ') ? (p === 'à' ? 'au ' : 'du ') + n.slice(3) : `${p} ${n}`);
const AUTO = new Set(['q01']); // se conclut sans donneur
export function questDef(g: Sim, id: string): QuestDef { return g.state.quests[id]?.contract ?? g.content.quests[id] ?? g.findContract(id) ?? { id, name: id, kind: 'secondaire', giver: '', intro: '', progress: '', outro: '', objectives: [], rewards: { xp: 0, gold: 0 } }; }
const target = (o: Objective) => ('qty' in o ? o.qty : o.type === 'level' ? o.level : o.type === 'rank' ? o.rank : 1);
const isAuto = (g: Sim, d: QuestDef) => AUTO.has(d.id) || !g.content.npcs[d.turnIn ?? d.giver];

export function startQuest(g: Sim, d: QuestDef, quiet = false) {
  const counts = d.objectives.map(o => (o.type === 'visit' && g.state.flags['visite:' + o.place] ? 1 : o.type === 'boss' && g.state.flags['boss:' + o.id] ? 1 : 0));
  const q: QuestState = { id: d.id, status: 'active', counts }; if (g.isContract(d.id)) q.contract = d; g.state.quests[d.id] = q;
  // les destinations deviennent visibles sur la carte
  const npcPlace = (n?: string) => (n ? g.content.settlements.find(s => Object.values(s.npcs).includes(n))?.id : undefined);
  for (const pl of [npcPlace(d.turnIn ?? d.giver), ...d.objectives.map(o => (o.type === 'visit' ? o.place : o.type === 'talk' ? npcPlace(o.npc) : o.type === 'boss' ? g.content.caves.find(c => c.boss === o.id)?.id : undefined))]) { const p = g.state.world.places.find(p => p.id === pl); if (p) p.known = true; }
  if (!quiet) { g.toast(`Nouvelle quête : ${d.name}.`, 'quete'); g.sfx('quest'); } refreshQuests(g); g.changed();
}
export function questEvent(g: Sim, type: Objective['type'], id: string, qty = 1) {
  let hit = false;
  for (const q of Object.values(g.state.quests)) if (q.status === 'active') questDef(g, q.id).objectives.forEach((o, i) => {
    if (o.type !== type) return; const key = o.type === 'kill' ? o.family : o.type === 'visit' ? o.place : o.type === 'talk' ? o.npc : 'id' in o ? o.id : ''; if (key !== id) return;
    const t = target(o), before = q.counts[i]; q.counts[i] = Math.min(t, before + qty); if (q.counts[i] !== before) { hit = true; if (q.counts[i] >= t || t <= 12 || q.counts[i] % 5 === 0) g.toast(`${o.text} (${q.counts[i]}/${t})`, 'quete'); }
  });
  if (hit) { refreshQuests(g); g.changed(); }
}
/** Compteurs dynamiques (possession, niveau, rang) et passage à « prête ». */
export function refreshQuests(g: Sim) {
  const s = g.state, p = s.player;
  for (const q of Object.values(s.quests)) {
    if (q.status === 'finie') continue; const d = questDef(g, q.id); let done = d.objectives.length > 0;
    d.objectives.forEach((o, i) => { const t = target(o); if (o.type === 'collect') q.counts[i] = Math.min(t, countIn(p.inv, o.id)); else if (o.type === 'level') q.counts[i] = Math.min(t, p.level); else if (o.type === 'rank') q.counts[i] = Math.min(t, p.rank); if ((q.counts[i] ?? 0) < t) done = false; });
    const st = done ? 'prete' : 'active'; if (st === q.status) continue; q.status = st;
    if (st === 'prete') { if (isAuto(g, d)) { finishQuest(g, d, q); continue; } g.toast(`Quête accomplie : ${d.name}. Va voir ${g.content.npcs[d.turnIn ?? d.giver].name}.`, 'quete'); g.sfx('quest'); }
  }
}
function finishQuest(g: Sim, d: QuestDef, q: QuestState) {
  q.status = 'finie'; const p = g.state.player, r = d.rewards, name = d.name;
  if (r.gold) { p.gold += r.gold; g.sfx('coin'); } for (const c of r.items ?? []) give(g, makeStack(g, c.id, c.qty)); if (r.unique && g.content.uniques[r.unique]) give(g, makeUnique(g, r.unique)); for (const q of r.gear ?? []) { const it = genGear(g, tierFor(q.level), g.rng, q.rarity, 0.04); if (it) give(g, it); } if (r.recipe) g.learnRecipe(r.recipe);
  if (r.rep) { const pl = g.content.settlements.find(s => Object.values(s.npcs).includes(d.giver))?.id; if (pl) g.addRep(pl, r.rep); }
  g.toast(`Quête terminée : ${name}. +${r.xp} XP${r.gold ? `, +${r.gold} deniers` : ''}.`, 'quete'); g.sfx('quest'); gainXp(g, r.xp);
  if (d.id === 'q01' && g.content.quests.q02 && !g.state.quests.q02) startQuest(g, g.content.quests.q02);
  if (q.contract) g.state.flags.contrats = Number(g.state.flags.contrats ?? 0) + 1; g.invChanged(); if (d.kind === 'principale') checkVictory(g);
}
/** Fin de l'histoire : chaque bout de chaîne des quêtes principales est remis. Le jeu continue ensuite. */
function checkVictory(g: Sim) {
  if (g.state.flags.victoire) return; const main = Object.values(g.content.quests).filter(q => q.kind === 'principale'), last = main.filter(q => !main.some(o => o.requires?.includes(q.id)));
  if (last.length && last.every(q => g.state.quests[q.id]?.status === 'finie')) { g.state.flags.victoire = true; g.emit({ type: 'victory' }); }
}
const unlocked = (g: Sim, d: QuestDef) => !g.state.quests[d.id] && (d.requires ?? []).every(r => g.state.quests[r]?.status === 'finie') && g.state.player.level >= (d.reqLevel ?? 0);
export function questsAt(g: Sim, npc: number): { offer: QuestDef[]; active: QuestDef[]; ready: QuestDef[] } {
  const n = g.state.map.npcs[npc], out = { offer: [] as QuestDef[], active: [] as QuestDef[], ready: [] as QuestDef[] }; const def = n && g.content.npcs[n.def]; if (!def) return out;
  for (const id of def.quests ?? []) { const d = g.content.quests[id]; if (d && unlocked(g, d)) out.offer.push(d); }
  if (def.board) out.offer.push(...g.contracts(n.def, n.settlement).filter(d => !g.state.quests[d.id]));
  for (const q of Object.values(g.state.quests)) { const d = questDef(g, q.id); if (q.status === 'prete' && (d.turnIn ?? d.giver) === n.def) out.ready.push(d); else if (q.status === 'active' && ((d.turnIn ?? d.giver) === n.def || d.giver === n.def)) out.active.push(d); }
  return out;
}
export function acceptQuest(g: Sim, npc: number, id: string): Result {
  const a = g.npcAt(npc); if (!a.ok) return a; const d = questsAt(g, npc).offer.find(q => q.id === id); if (!d) return g.fail('Cette quête n\'est pas disponible ici.');
  if (g.isContract(id) && Object.values(g.state.quests).filter(q => q.contract && q.status !== 'finie').length >= 5) return g.fail('Tu as déjà cinq contrats en cours.');
  startQuest(g, d); return { ok: true };
}
export function turnIn(g: Sim, npc: number, id: string): Result {
  const a = g.npcAt(npc); if (!a.ok) return a; refreshQuests(g); const q = g.state.quests[id]; if (!q || q.status !== 'prete') return g.fail('Les objectifs ne sont pas remplis.'); const d = questDef(g, id); if ((d.turnIn ?? d.giver) !== a.id) return g.fail('Ce n\'est pas la bonne personne.');
  for (const o of d.objectives) if (o.type === 'collect') takeFrom(g.state.player.inv, o.id, o.qty); finishQuest(g, d, q); return { ok: true, msg: d.outro };
}
export function abandonQuest(g: Sim, id: string) {
  const q = g.state.quests[id]; if (!q || q.status === 'finie') return; const d = questDef(g, id);
  if (d.kind === 'principale') { g.toast('Une quête principale ne s\'abandonne pas.', 'mauvais'); return; } delete g.state.quests[id]; g.toast(`Quête abandonnée : ${d.name}.`, 'info'); g.changed();
}

/** Contrats du panneau : 3 offres renouvelées tous les deux jours, adaptées au niveau et à la région. */
export function makeContracts(g: Sim, npc: string, place: string, day: number): QuestDef[] {
  const c = g.content, lvl = g.state.player.level, rng = new Rng(strSeed(`${npc}:${day}`, g.state.seed)), out: QuestDef[] = []; const pl = c.settlements.find(s => s.id === place)?.name ?? 'le bourg', de = lieu(pl, 'de'), a = lieu(pl, 'à');
  const wild = new Set(Object.values(c.biomes).flatMap(b => b.spawns.map(s => s.id))); const foes = Object.values(c.enemies).filter(e => wild.has(e.id) && e.ai !== 'fuyard' && e.level <= lvl + 2 && e.level >= lvl - 7);
  const res = Object.values(c.items).filter(i => (i.cat === 'ressource' || i.cat === 'nourriture' || i.cat === 'composant') && i.value > 0 && i.tier <= Math.min(3, 1 + Math.floor(lvl / 5)));
  const crafts = c.recipes.filter(r => r.known && (r.profLevel ?? 0) <= 3 + lvl / 2 && c.items[r.out.id] && c.items[r.out.id].tier <= Math.min(4, 1 + Math.floor(lvl / 4)));
  for (let k = 0; k < 3; k++) {
    const id = `contrat:${npc}:${day}:${k}`, kind = k === 0 && foes.length ? 'kill' : k === 1 || !crafts.length ? 'collect' : 'craft'; const items: Cost[] = [];
    if (kind === 'kill') { const e = rng.pick(foes), n = rng.int(3, 6) + (e.level < 4 ? 2 : 0); out.push({ id, name: `Contrat : ${e.name}`, kind: 'secondaire', giver: npc, intro: `Les abords ${de} ne sont plus sûrs. Prime offerte pour chaque bête ou gredin en moins.`, progress: 'La prime attend toujours preneur.', outro: 'Beau travail. Voici la prime.', objectives: [{ type: 'kill', family: e.family, qty: n, text: `Éliminer : ${e.name} et semblables` }], rewards: { xp: Math.round(e.xp * n * 0.6 + 10 * lvl), gold: Math.round(8 + n * (2 + e.level * 1.6)), rep: 3 } }); }
    else if (kind === 'collect') { const it = rng.pick(res), n = Math.max(2, Math.min(24, Math.round(rng.range(22, 45) / Math.max(1, it.value)))); out.push({ id, name: `Commande : ${it.name}`, kind: 'secondaire', giver: npc, intro: `On cherche ${a} de quoi remplir les réserves. Paiement à la livraison.`, progress: 'La commande n\'est pas complète.', outro: 'Tout y est. Merci bien.', objectives: [{ type: 'collect', id: it.id, qty: n, text: `Livrer : ${it.name}` }], rewards: { xp: 20 + 9 * lvl, gold: Math.round(it.value * n * 0.9 + 12), rep: 3 } }); }
    else { const r = rng.pick(crafts), it = c.items[r.out.id], n = Math.max(1, Math.min(8, Math.round(24 / Math.max(3, it.value)))) * r.out.qty; out.push({ id, name: `Ouvrage : ${it.name}`, kind: 'secondaire', giver: npc, intro: `Un atelier ${de} veut savoir ce que valent tes mains. Fabrique, garde la pièce, touche la paie.`, progress: 'L\'ouvrage n\'est pas fini.', outro: 'Du travail honnête. Voilà ton dû.', objectives: [{ type: 'craft', id: it.id, qty: n, text: `Fabriquer : ${it.name}` }], rewards: { xp: 25 + 9 * lvl, gold: Math.round(it.value * n * 0.5 + 14), rep: 3, items } }); }
  }
  for (const d of out) if (rng.chance(0.35)) d.rewards.gear = [{ level: lvl, rarity: lvl >= 8 && rng.chance(0.3) ? 'rare' : 'magique' }];
  return out;
}

// ---------- Rangs ----------
export const nextRank = (g: Sim): RankDef | null => [...g.content.ranks].sort((a, b) => a.rank - b.rank).find(r => r.rank > g.state.player.rank) ?? null;
export function canRankUp(g: Sim): Result {
  const r = nextRank(g), s = g.state; if (!r) return { ok: false, msg: 'Tu as atteint le plus haut rang.' }; const miss: string[] = [], n = r.needs;
  if (prestige(g) < n.prestige) miss.push(`prestige ${prestige(g)}/${n.prestige}`); if (s.player.level < n.level) miss.push(`niveau ${s.player.level}/${n.level}`); if (s.world.villagers.length < n.villagers) miss.push(`villageois ${s.world.villagers.length}/${n.villagers}`); if (n.quest && s.quests[n.quest]?.status !== 'finie') miss.push(`quête « ${questDef(g, n.quest).name} »`);
  return miss.length ? { ok: false, msg: 'Il manque : ' + miss.join(', ') + '.' } : { ok: true };
}
export function rankUp(g: Sim): Result {
  const r = canRankUp(g); if (!r.ok) return g.fail(r.msg); const n = nextRank(g)!; g.state.player.rank = n.rank; recalc(g); g.emit({ type: 'rank', rank: n.rank }); g.emit({ type: 'fx', kind: 'levelup', x: g.state.player.x, y: g.state.player.y, r: 3 }); g.sfx('horn'); g.toast(`Te voici ${n.title} !`, 'bon');
  refreshQuests(g); g.changed(); checkVictory(g); return { ok: true, msg: n.desc };
}
