/** Aides au joueur : où mènent les quêtes, et qui se trouve sous la souris. */
import type { Objective, QuestTarget, UnitInfo } from '../core/types';
import type { Sim } from './game';
import { bossPlace, cluePlace, isOpen, nextStory, questDef, questKind } from './quests';
import { availCount } from './inventory';

/** Matériau encore à trouver pour un objectif de fabrication ou de construction. */
function missing(g: Sim, o: Objective): string | null {
  const need = o.type === 'craft' ? g.content.recipes.find(r => r.out.id === o.id)?.in : o.type === 'build' ? g.content.builds[o.id]?.cost : o.type === 'collect' ? [{ id: o.id, qty: o.qty }] : null;
  return need?.find(c => availCount(g, c.id) < c.qty)?.id ?? null;
}
/** Nœud vivant le plus proche qui donne ce matériau et que l'on sait récolter. */
function source(g: Sim, id: string): { x: number; y: number; name: string } | null {
  const p = g.state.player, m = g.state.world, tools = [...p.inv, ...Object.values(p.tools)].map(s => s && g.content.items[s.id]?.tool).filter(t => !!t); let b: { x: number; y: number; name: string } | null = null, bd = 60;
  for (const n of m.nodes.values()) { if (n.respawnAt !== null) continue; const dx = n.x + 0.5 - p.x, dy = n.y + 0.5 - p.y; if (Math.abs(dx) > bd || Math.abs(dy) > bd) continue; const e = Math.hypot(dx, dy); if (e >= bd) continue; const d = g.content.nodes[n.def]; if (!d?.drops.some(o => o.id === id && o.chance >= 0.4) || (d.tool && !d.handAllowed && !tools.some(t => t!.kind === d.tool && t!.power >= d.minPower))) continue; bd = e; b = { x: n.x + 0.5, y: n.y + 0.5, name: d.name }; }
  return b;
}
export function questTargets(g: Sim): QuestTarget[] {
  const out: QuestTarget[] = [], s = g.state, W = s.world, home = W.places.find(q => q.kind === 'depart')!; const npc = (id: string) => W.npcs.find(n => n.def === id), place = (id: string) => W.places.find(q => q.id === id);
  for (const q of Object.values(s.quests)) {
    if (q.status === 'finie') continue; const d = questDef(g, q.id); if (!d) continue; const main = d.kind === 'principale', add = (label: string, at: { x: number; y: number } | undefined | null) => { if (at) out.push({ quest: q.id, name: d.name, label, x: at.x, y: at.y, main, kind: questKind(g, d) }); };
    if (q.status === 'prete' && d.citizen) { add(`Voir ${d.citizen.name}`, W.villagers.find(v => v.id === d.citizen!.id)); continue; }
    if (q.status === 'prete') { const id = d.turnIn ?? d.giver; add(`Voir ${g.content.npcs[id]?.name ?? ''}`, npc(id)); continue; }
    for (let i = 0; i < d.objectives.length; i++) {
      const o = d.objectives[i], need = 'qty' in o ? o.qty : 1; if ((q.counts[i] ?? 0) >= need || !isOpen(d, q.counts, i)) continue; let hit = out.length;
      if (o.type === 'visit') add(o.text, place(o.place)); else if (o.type === 'talk') add(o.text, npc(o.npc)); else if (o.type === 'boss') add(o.text, place(bossPlace(g, o.id) ?? '')); else if (o.type === 'veille' || o.type === 'assaut' || o.type === 'purge') add(o.text, place(o.place)); else if (o.type === 'fouille') add(o.text, place(cluePlace(g, o.node) ?? '')); else if (o.type === 'livrer') { const src = availCount(g, o.id) < o.qty ? source(g, o.id) : null; add(src ? `${g.content.items[o.id].name} : ${src.name.toLowerCase()}` : o.text, src ?? npc(o.npc)); }
      else if (o.type === 'kill') { let b: { x: number; y: number } | null = null, bd = 60; for (const c of W.creatures) if (c.hp > 0 && !c.ally && g.content.enemies[c.def]?.family === o.family) { const e = Math.hypot(c.x - s.player.x, c.y - s.player.y); if (e < bd) { bd = e; b = c; } } const lairs = g.content.caves.filter(k => k.enemies.some(e => g.content.enemies[e.id]?.family === o.family)); add(o.text, b ?? place((lairs.find(k => place(k.id)?.known) ?? (main ? lairs[0] : undefined))?.id ?? '')); }
      else if (o.type === 'craft' || o.type === 'build' || o.type === 'collect') { const id = missing(g, o), src = id ? source(g, id) : null; if (src) add(`${g.content.items[id!].name} : ${src.name.toLowerCase()}`, src); else if (!id && o.type !== 'collect') { const plan = W.plans?.find(k => o.type === 'build' && k.def === o.id); add(plan ? `Finir : ${o.text}` : o.text, plan ?? home); } }
      if (out.length > hit) break; // un seul repère par quête : la prochaine étape
    }
  }
  if (g.pendingChoice() === 'arme') { const m = npc('mahaut'); if (m) out.push({ quest: 'q02', name: "L'arme de Mahaut", label: 'Dire à Mahaut quelle arme tu préfères', x: m.x, y: m.y, main: true, kind: 'principale' }); }
  // entre deux quêtes de l'histoire : celui ou celle qui tient la suivante, si le palier est atteint
  if (!out.some(t => t.main)) { const d = nextStory(g), n = d && npc(d.giver); if (d && n) out.push({ quest: d.id, name: d.name, label: `Voir ${g.content.npcs[d.giver].name}`, x: n.x, y: n.y, main: true, kind: 'principale' }); }
  return out.sort((a, b) => Number(b.main) - Number(a.main));
}
/** Les PNJ n'ont pas de combat, mais un niveau : celui de leur métier et de l'éloignement de leur lieu. */
function npcLevel(g: Sim, def: string, settlement: string): number { const d = g.content.npcs[def], s = g.content.settlements.find(s => s.id === settlement); return Math.max(2, Math.round((s?.ring ?? 0.2) * 14) + 2 + Math.round(Math.max(0, ...(d?.trains ?? []).map(t => t.max)) / 3)); }
export function unitAt(g: Sim, x: number, y: number): UnitInfo | null {
  const m = g.state.map; let b: UnitInfo | null = null, bd = 0.95; const near = (u: { x: number; y: number }, h: number) => Math.hypot(u.x - x, (u.y - h - y) * 0.8);
  for (const c of m.creatures) { if (c.hp <= 0) continue; const d = g.content.enemies[c.def]; if (!d) continue; const k = d.scale ?? 1, e = near(c, 0.45 * k) / Math.max(0.9, k); if (e < bd) { bd = e; b = { key: 'c' + c.eid, name: d.name, sub: c.ally ? 'Allié' : c.boss ? 'Chef' : d.ai === 'fuyard' ? 'Craintif' : d.ai === 'neutre' ? 'Paisible si on le laisse' : 'Hostile', level: c.level, hp: c.hp, hpMax: c.hpMax, tone: c.ally ? 'ami' : d.ai === 'fuyard' || (d.ai === 'neutre' && c.aiState !== 'chase') ? 'neutre' : 'ennemi', x: c.x, y: c.y }; } }
  m.npcs.forEach((n, i) => { const e = near(n, 0.6); if (e < bd && !g.content.npcs[n.def].board) { bd = e; const d = g.content.npcs[n.def]; b = { key: 'n' + i, name: d.name, sub: d.title, level: npcLevel(g, n.def, n.settlement), tone: 'ami', x: n.x, y: n.y }; } });
  if (m === g.state.world) for (const v of m.villagers) { const e = near(v, 0.6); if (e < bd) { bd = e; const st = v.job !== null ? m.structs.find(s => s.sid === v.job) : undefined; b = { key: 'v' + v.id, name: v.name, sub: (st && g.content.builds[st.def]?.job?.name) ?? 'Villageois', level: 1 + Math.floor(Math.sqrt(2 * ((v as { worked?: number }).worked ?? 0))), tone: 'ami', x: v.x, y: v.y }; } }
  return b;
}
