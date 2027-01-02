/** Aides au joueur : où mènent les quêtes, et qui se trouve sous la souris. */
import type { QuestTarget, UnitInfo } from '../core/types';
import type { Sim } from './game';
import type { Cr } from './grid';
import { resist } from '../core/balance';
import { multiplier } from '../core/damage';
import { altarMid } from './autel';
import { bossPlace, cluePlace, isOpen, nextStory, questDef, questKind } from './quests';

/** Un repère par étape ouverte, un seul par bourg ou par lieu (30 cases) pour que la carte reste lisible. Où aller, jamais quoi ramasser : un personnage, un lieu ou l'antre des bêtes à chasser. Récolte, fabrication et construction n'ont pas de repère, le journal suffit. */
export function questTargets(g: Sim): QuestTarget[] {
  const out: QuestTarget[] = [], s = g.state, W = s.world; const npc = (id: string) => W.npcs.find(n => n.def === id), place = (id: string) => W.places.find(q => q.id === id);
  for (const q of Object.values(s.quests)) {
    if (q.status === 'finie') continue; const d = questDef(g, q.id); if (!d) continue; const main = d.kind === 'principale', from = out.length, add = (label: string, at: { x: number; y: number } | undefined | null) => { if (at && !out.slice(from).some(t => Math.hypot(t.x - at.x, t.y - at.y) < 30)) out.push({ quest: q.id, name: d.name, label, x: at.x, y: at.y, main, kind: questKind(g, d) }); };
    if (q.status === 'prete' && d.citizen) { add(`Voir ${d.citizen.name}`, W.villagers.find(v => v.id === d.citizen!.id)); continue; }
    if (q.status === 'prete') { const id = d.turnIn ?? d.giver; add(`Voir ${g.content.npcs[id]?.name ?? ''}`, npc(id)); continue; }
    for (let i = 0; i < d.objectives.length; i++) {
      const o = d.objectives[i], need = 'qty' in o ? o.qty : 1; if ((q.counts[i] ?? 0) >= need || !isOpen(d, q.counts, i)) continue;
      if (o.type === 'visit') add(o.text, place(o.place)); else if (o.type === 'talk') add(o.text, npc(o.npc)); else if (o.type === 'boss') add(o.text, place(bossPlace(g, o.id) ?? '')); else if (o.type === 'assaut' && q.autel) add(o.text, altarMid(q.autel)); else if (o.type === 'veille' || o.type === 'assaut' || o.type === 'purge') add(o.text, place(o.place)); else if (o.type === 'fouille') add(o.text, place(cluePlace(g, o.node) ?? '')); else if (o.type === 'livrer') add(o.text, npc(o.npc));
      else if (o.type === 'kill') { const lairs = g.content.caves.filter(k => k.enemies.some(e => g.content.enemies[e.id]?.family === o.family)); add(o.text, place((lairs.find(k => place(k.id)?.known) ?? (main ? lairs[0] : undefined))?.id ?? '')); }
    }
    if (q.id === 'q01') add('Mahaut, au Gué-Perdu', npc(d.giver)); // la toute première quête, où tout se fabrique, dit déjà vers qui aller
  }
  if (g.pendingChoice() === 'arme') { const m = npc('mahaut'); if (m) out.push({ quest: 'q02', name: "L'arme de Mahaut", label: 'Dire à Mahaut quelle arme tu préfères', x: m.x, y: m.y, main: true, kind: 'principale' }); }
  // entre deux quêtes de l'histoire : celui ou celle qui tient la suivante, si le palier est atteint
  if (!out.some(t => t.main)) { const d = nextStory(g), n = d && npc(d.giver); if (d && n) out.push({ quest: d.id, name: d.name, label: `Voir ${g.content.npcs[d.giver].name}`, x: n.x, y: n.y, main: true, kind: 'principale' }); }
  return out.sort((a, b) => Number(b.main) - Number(a.main));
}
/** Les PNJ n'ont pas de combat, mais un niveau : celui de leur métier et de l'éloignement de leur lieu. */
function npcLevel(g: Sim, def: string, settlement: string): number { const d = g.content.npcs[def], s = g.content.settlements.find(s => s.id === settlement); return Math.max(2, Math.round((s?.ring ?? 0.2) * 14) + 2 + Math.round(Math.max(0, ...(d?.trains ?? []).map(t => t.max)) / 3)); }
const TYPES = ['physique', 'feu', 'givre', 'poison', 'sacre'] as const;
export function unitAt(g: Sim, x: number, y: number): UnitInfo | null {
  const m = g.state.map; let b: UnitInfo | null = null, bd = 0.95; const near = (u: { x: number; y: number }, h: number) => Math.hypot(u.x - x, (u.y - h - y) * 0.8);
  for (const c of m.creatures) { if (c.hp <= 0) continue; const d = g.content.enemies[c.def], ami = !g.adverse(c); if (!d) continue; const k = d.scale ?? 1, e = near(c, 0.45 * k) / Math.max(0.9, k); if (e < bd) { bd = e; b = { key: 'c' + c.eid, name: d.name, sub: c.ally ? (ami ? 'Allié' : 'Adversaire') : c.boss || c.leurre !== undefined ? 'Chef' : d.ai === 'fuyard' ? 'Craintif' : d.ai === 'neutre' ? 'Paisible si on le laisse' : 'Hostile', level: c.level, hp: c.hp, hpMax: c.hpMax, tone: ami ? 'ami' : c.ally ? 'ennemi' : d.ai === 'fuyard' || (d.ai === 'neutre' && c.aiState !== 'chase') ? 'neutre' : 'ennemi', x: c.x, y: c.y, ...(ami ? {} : { armor: Math.round(100 - 100 * multiplier(d.armor * ((c as Cr).k?.armor ?? 1))), res: Object.fromEntries(TYPES.map(t => [t, resist(d, t, c.level)]).filter(q => q[1])) }) }; } }
  m.npcs.forEach((n, i) => { const e = near(n, 0.6); if (e < bd && !g.content.npcs[n.def].board) { bd = e; const d = g.content.npcs[n.def]; b = { key: 'n' + i, name: d.name, sub: d.title, level: npcLevel(g, n.def, n.settlement), tone: 'ami', x: n.x, y: n.y }; } });
  if (m === g.state.world) for (const v of m.villagers) { const e = near(v, 0.6); if (e < bd) { bd = e; const st = v.job !== null ? m.structs.find(s => s.sid === v.job) : undefined; b = { key: 'v' + v.id, name: v.name, sub: (st && g.content.builds[st.def]?.job?.name) ?? 'Villageois', level: 1 + Math.floor(Math.sqrt(2 * ((v as { worked?: number }).worked ?? 0))), tone: 'ami', x: v.x, y: v.y }; } }
  return b;
}
