/** Barre d'accès rapide : une seule rangée, où objets, compétences et capacités d'objet se rangent librement. Case 0 : clic droit avec une arme à deux mains. */
import type { BarSlot, Content, PlayerState, Result } from '../core/types';
import { BAR } from '../core/types';
import type { Sim } from './game';
import { bestIndex, equipItem, slotOf, useItem } from './inventory';
import { castSkill, toolLock, usePower } from './combat';

const ROW = Array.from({ length: 12 }, (_, i) => i + 1), LETTERS = [13, 14, 15, 16, 17];
/** Première case libre : les compétences vont d'abord sous les lettres, les objets sous les chiffres. La case du clic droit reste au choix du joueur. */
const free = (p: PlayerState, k: BarSlot['k']) => (k !== 'objet' ? [...LETTERS, ...ROW] : [...ROW, ...LETTERS]).find(i => !p.bar[i]) ?? -1;
export const onBar = (p: PlayerState, k: BarSlot['k'], id: string) => p.bar.some(b => b?.k === k && b.id === id);
/** Range dans une case libre ce qui n'est pas encore dans la barre. Barre pleine : rien ne bouge. */
export function toBar(p: PlayerState, k: BarSlot['k'], id: string) { if (onBar(p, k, id)) return; const i = free(p, k); if (i >= 0) p.bar[i] = { k, id }; }
/** L'arme en main 1 se tient à deux mains : le clic droit devient une case de combat. */
export const twoHanded = (g: Sim) => { const s = g.state.player.equip.arme; return !!s && !!g.content.items[s.id]?.weapon?.twoHanded; };

const known = (c: Content, p: PlayerState, b: BarSlot) => (b.k === 'objet' ? !!c.items[b.id] : b.k === 'pouvoir' ? c.powers[b.id]?.kind === 'actif' : ['actif', 'aura'].includes(c.skills[b.id]?.kind ?? '') && !!p.skills[b.id]);
export function setBar(g: Sim, slot: number, b: BarSlot | null): Result {
  const p = g.state.player; if (!Number.isInteger(slot) || slot < 0 || slot >= BAR) return g.fail('Emplacement invalide.');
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
  const i = p.inv.findIndex(s => s?.id === id); if (i < 0) return g.fail(`Tu n'as plus : ${d.name}.`);
  if (d.tool || (d.light && !d.use)) return hold(g, id);
  return useItem(g, i);
}
/** Prend un outil ou une torche en main ; le même geste le range. */
export function hold(g: Sim, id: string): Result {
  const p = g.state.player, d = g.content.items[id]; if (p.held === id) { p.held = null; g.changed(); return { ok: true }; }
  const lock = d.tool && toolLock(g, id); if (lock) return g.fail(`${d.name} : il te faut ${lock}.`);
  p.held = id; g.changed(); return { ok: true, msg: `${d.name} en main.` };
}

/** Avant la version 3 : dix cases de compétences (A R W X C & é " ' () et sept d'objets (- è _ ç à ) =). Chaque chose garde sa touche. */
export function adoptBar(c: Content, p: PlayerState) {
  const o = p as PlayerState & { skillbar?: (string | null)[]; hotbar?: (string | null)[]; activeHot?: number };
  if (!Array.isArray(o.bar)) {
    o.bar = new Array(BAR).fill(null); (o.skillbar ?? []).slice(0, 10).forEach((id, i) => { if (id) o.bar[i < 5 ? 13 + i : i - 4] = { k: 'don', id }; }); (o.hotbar ?? []).slice(0, 7).forEach((id, i) => { if (id) o.bar[6 + i] = { k: 'objet', id }; });
    const h = o.hotbar?.[o.activeHot ?? -1], d = h ? c.items[h] : undefined; o.held = h && d && (d.tool || (d.light && !d.use && !slotOf(d))) ? h : null;
  }
  delete o.skillbar; delete o.hotbar; delete o.activeHot; o.held ??= null;
  o.bar = Array.from({ length: BAR }, (_, i) => { const b = o.bar[i]; return b && (b.k === 'don' ? c.skills[b.id] : b.k === 'pouvoir' ? c.powers[b.id]?.kind === 'actif' : c.items[b.id]) ? b : null; });
}
