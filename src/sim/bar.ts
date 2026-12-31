/** Barre d'accès rapide : une seule rangée, où objets, compétences et capacités d'objet se rangent librement. Case 0 : clic droit avec une arme à deux mains. */
import type { BarSlot, Content, PlayerState, Result } from '../core/types';
import { BAR, BAR_GONE, TOOL_KINDS } from '../core/types';
import type { Sim } from './game';
import { bestIndex, equipItem, slotOf, useItem } from './inventory';
import { itemPowers } from './stats';
import { castSkill, toolLock, usePower } from './combat';

const ROW = Array.from({ length: 12 }, (_, i) => i + 1), LETTERS = [13, 15, 16, 17];
/** Première case libre : les compétences vont d'abord sous les lettres, les objets sous les chiffres. La case du clic droit reste au choix du joueur. */
const free = (p: PlayerState, k: BarSlot['k']) => (k !== 'objet' ? [...LETTERS, ...ROW] : [...ROW, ...LETTERS]).find(i => !p.bar[i]) ?? -1;
export const onBar = (p: PlayerState, k: BarSlot['k'], id: string) => p.bar.some(b => b?.k === k && b.id === id);
/** Range dans une case libre ce qui n'est pas encore dans la barre. Barre pleine : rien ne bouge. */
export function toBar(p: PlayerState, k: BarSlot['k'], id: string) { if (onBar(p, k, id)) return; const i = free(p, k); if (i >= 0) p.bar[i] = { k, id }; }
/** Quand une arme change de main, sa compétence prend dans la barre la case de celle qu'on vient de ranger, sinon une case libre. Au chargement, rien ne bouge. */
export function syncGrip(g: Sim) {
  const p = g.state.player, worn = itemPowers(g).filter(q => q.def.grip).map(q => q.def.id), key = worn.join(), old = g.grip; if (key === old) return; g.grip = key; if (old === undefined) return;
  for (const id of worn) { if (onBar(p, 'pouvoir', id)) continue; const gone = p.bar.find(b => b?.k === 'pouvoir' && !!g.content.powers[b.id]?.grip && !worn.includes(b.id))?.id; if (gone) p.bar = p.bar.map(b => (b?.k === 'pouvoir' && b.id === gone ? { k: 'pouvoir', id } : b)); else toBar(p, 'pouvoir', id); }
}
/** L'arme en main 1 se tient à deux mains : le clic droit devient une case de combat. */
export const twoHanded = (g: Sim) => { const s = g.state.player.equip.arme; return !!s && !!g.content.items[s.id]?.weapon?.twoHanded; };

/** Le clic droit lance la case 0, sauf si l'arme a sa propre attaque secondaire (bâton). */
export const rightBar = (g: Sim) => twoHanded(g) && !g.content.items[g.state.player.equip.arme!.id].weapon!.bash;

const known = (c: Content, p: PlayerState, b: BarSlot) => (b.k === 'objet' ? !!c.items[b.id] : b.k === 'pouvoir' ? c.powers[b.id]?.kind === 'actif' : ['actif', 'aura'].includes(c.skills[b.id]?.kind ?? '') && !!p.skills[b.id]);
export function setBar(g: Sim, slot: number, b: BarSlot | null): Result {
  const p = g.state.player; if (!Number.isInteger(slot) || slot < 0 || slot >= BAR || slot === BAR_GONE) return g.fail('Emplacement invalide.');
  if (b && !known(g.content, p, b)) return g.fail(b.k === 'don' ? "Apprends d'abord cette compétence : seules les actives et les auras vont dans la barre." : b.k === 'pouvoir' ? 'Seules les capacités actives vont dans la barre.' : 'Objet inconnu.');
  if (b?.k === 'objet' && slot === 0) return g.fail("Avec une arme à deux mains, le clic droit sert au combat : glisse-y une compétence.");
  // la case du clic droit peut doubler une autre case : elle disparaît quand on change d'arme
  if (b && slot > 0) for (let i = 1; i < BAR; i++) if (p.bar[i]?.k === b.k && p.bar[i]!.id === b.id) p.bar[i] = null;
  p.bar[slot] = b && { k: b.k, id: b.id }; g.changed(); return { ok: true };
}
export function useBar(g: Sim, slot: number): Result {
  if (g.state.paused) return g.fail('Impossible en pause : reprends la partie.'); if (g.state.over) return g.fail('Tu es à terre.');
  const p = g.state.player, b = p.bar[slot]; if (!b) return g.fail('Case vide : glisse ici un objet du sac ou une compétence.'); if (b.k === 'don') return castSkill(g, b.id); if (b.k === 'pouvoir') return usePower(g, b.id);
  const id = b.id, d = g.content.items[id]; if (!d) { p.bar[slot] = null; return g.fail('Objet inconnu.'); }
  const eq = slotOf(d);
  if (eq && !d.tool) { if (Object.values(p.equip).some(s => s?.id === id)) { p.held = null; g.changed(); return { ok: true }; } const i = bestIndex(g, id); return i < 0 ? g.fail(`Tu n'as plus : ${d.name}.`) : equipItem(g, i); }
  if (d.tool) return hold(g, id);
  const i = p.inv.findIndex(s => s?.id === id); if (i < 0) return g.fail(`Tu n'as plus : ${d.name}.`);
  if (d.light && !d.use) return hold(g, id);
  return useItem(g, i);
}
/** Prend un outil ou une torche en main ; le même geste le range. Un outil encore dans le sac rejoint d'abord son emplacement. */
export function hold(g: Sim, id: string): Result {
  const p = g.state.player, d = g.content.items[id]; if (p.held === id) { p.held = null; g.changed(); return { ok: true }; }
  if (d.tool) { const lock = toolLock(g, id); if (lock) return g.fail(`${d.name} : il te faut ${lock}.`); if (p.tools[d.tool.kind]?.id !== id) { const i = bestIndex(g, id); if (i < 0) return g.fail(`Tu n'as plus : ${d.name}.`); const r = equipItem(g, i); if (!r.ok) return r; } }
  p.held = id; g.changed(); return { ok: true, msg: `${d.name} en main.` };
}

/** Équipement en main suivant : l'arme, puis chaque outil porté encore utilisable. */
export function nextHand(g: Sim): Result {
  if (g.state.paused) return g.fail('Impossible en pause : reprends la partie.'); if (g.state.over) return g.fail('Tu es à terre.');
  const p = g.state.player, l = TOOL_KINDS.map(k => p.tools[k]).filter(s => !!s && (s.dur === undefined || s.dur > 0) && !toolLock(g, s.id)).map(s => s!); if (!l.length && !p.held) return g.fail("Aucun outil porté : équipe-les dans le Sac, sous l'armure.");
  const n = l[l.findIndex(s => s.id === p.held) + 1], light = p.held && !g.content.items[p.held]?.tool, s = light ? undefined : n; p.held = s ? s.id : null;
  g.sfx('open'); g.changed(); const w = s ?? p.equip.arme; return { ok: true, msg: w ? `${g.itemName(w)} en main.` : 'Mains nues.' };
}

/** Avant la version 4 : les outils étaient dans le sac et la barre avait une case sous R. Le meilleur outil de chaque sorte passe à son emplacement, le contenu de la case R va dans une case libre. Renvoie ce qui n'a pas trouvé de case. */
export function adoptTools(g: Sim): BarSlot | null {
  const p = g.state.player; for (const k of TOOL_KINDS) { let b = -1, v = -1; p.inv.forEach((s, i) => { const t = s && g.content.items[s.id]?.tool; if (!s || t?.kind !== k || toolLock(g, s.id)) return; const x = t.power * 1000 + ((s.dur ?? 1) > 0 ? 500 : 0) + (s.mods?.harvestPct ?? 0); if (x > v) { v = x; b = i; } }); if (b >= 0 && !p.tools[k]) { p.tools[k] = p.inv[b]!; p.inv[b] = null; } }
  const t = p.held && g.content.items[p.held]?.tool; if (t && p.tools[t.kind]?.id !== p.held) p.held = p.tools[t.kind]?.id ?? null;
  const r = p.bar[BAR_GONE]; p.bar[BAR_GONE] = null; if (!r) return null; toBar(p, r.k, r.id); return onBar(p, r.k, r.id) ? null : r;
}

/** Avant la version 3 : dix cases de compétences (A R W X C & é " ' () et sept d'objets (- è _ ç à ) =). Chaque chose garde sa touche. */
export function adoptBar(c: Content, p: PlayerState) {
  const o = p as PlayerState & { skillbar?: (string | null)[]; hotbar?: (string | null)[]; activeHot?: number };
  if (!Array.isArray(o.bar)) {
    o.bar = new Array(BAR).fill(null); (o.skillbar ?? []).slice(0, 10).forEach((id, i) => { if (id) o.bar[i < 5 ? 13 + i : i - 4] = { k: 'don', id }; }); (o.hotbar ?? []).slice(0, 7).forEach((id, i) => { if (id) o.bar[6 + i] = { k: 'objet', id }; });
    const h = o.hotbar?.[o.activeHot ?? -1], d = h ? c.items[h] : undefined; o.held = h && d && (d.tool || (d.light && !d.use && !slotOf(d))) ? h : null;
  }
  for (const b of o.bar) if (b?.k === 'don' && !c.skills[b.id]) { const q = Object.values(c.powers).find(q => q.was?.[0] === b.id); if (q) { b.k = 'pouvoir'; b.id = q.id; } } // la compétence de départ est passée sur l'arme
  delete o.skillbar; delete o.hotbar; delete o.activeHot; o.held ??= null;
  o.bar = Array.from({ length: BAR }, (_, i) => { const b = o.bar[i]; return b && (b.k === 'don' ? c.skills[b.id] : b.k === 'pouvoir' ? c.powers[b.id]?.kind === 'actif' : c.items[b.id]) ? b : null; });
}
