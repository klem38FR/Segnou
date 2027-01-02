/** Commerce, entraînement, auberge, voyage, réputation. */
import { GEAR_LEVEL } from '../core/types';
import { gateOpen } from './gates';
import { fullLook, lookOk } from '../core/look';
import type { ItemStack, ProfId, Result, Shop, SpriteLook } from '../core/types';
import type { Sim } from './game';
import { resetPoints } from './progress';
import { addTo, genGear, itemName, makeStack, slotOf, stackValue } from './inventory';
import { stallAt } from './ouvrage';
import { gainProf, profXpFor, recalc } from './stats';
import { couche, skip, threat } from './survival';

const RESTOCK = 2; // jours
type Vendor = { key: string /* son stock dans GameState.shops */; shop: Shop; place: string /* où sa réputation joue ; vide : nulle part */ };
/** Un marchand par son rang parmi les PNJ, ou un étal du domaine par -sid. */
function vendor(g: Sim, npc: number): Vendor | null {
  if (npc < 0) { const st = g.wix.byId.get(-npc), shop = st && g.content.builds[st.def]?.stall; return shop ? { key: `etal:${-npc}`, shop, place: '' } : null; }
  const n = g.state.map.npcs[npc], shop = n && g.content.npcs[n.def]?.shop; return shop ? { key: n.def, shop, place: n.settlement } : null;
}
/** Le marchand est-il là, à portée de voix ? */
const vendorAt = (g: Sim, npc: number): { ok: true; settlement: string } | { ok: false; msg: string } => { if (npc >= 0) return g.npcAt(npc); const r = stallAt(g, -npc); return r.ok ? { ok: true, settlement: '' } : r; };
export function shopStock(g: Sim, npc: number): ItemStack[] {
  const n = vendor(g, npc), shop = n?.shop; if (!shop) return [];
  const cur = g.state.shops[n.key]; if (cur && g.day() - cur.day < RESTOCK) return cur.stock; if (g.replique) return [];
  const stock = shop.stock.filter(s => g.content.items[s.id]).map(s => makeStack(g, s.id, s.qty));
  if (shop.gearTier !== undefined) for (let k = 0; k < 4; k++) { const s = genGear(g, shop.gearTier < 3 ? GEAR_LEVEL[shop.gearTier] : Math.max(GEAR_LEVEL[shop.gearTier], g.state.player.level - 2) /* les bons marchands suivent leurs clients */, g.rng, k === 0 ? 'magique' : 'commun', 0.12); if (s && s.rarity !== 'unique' && s.rarity !== 'epique') stock.push(s); }
  g.state.shops[n.key] = { stock, day: g.day() }; return stock;
}
const discount = (g: Sim, npc: number) => { const p = g.state.player; return Math.min(35, p.derived.pricePct + Math.min(12, (p.rep[g.state.map.npcs[npc]?.settlement ?? ''] ?? 0) * 0.12)) / 100; };
export function buyPrice(g: Sim, npc: number, s: ItemStack): number { return Math.max(1, Math.ceil(stackValue(g, s) * 1.35 * (1 - discount(g, npc)))); }
/** Prix unitaire offert, 0 si le marchand n'achète pas ce genre d'objet. Toujours inférieur au prix d'achat. */
export function sellPrice(g: Sim, npc: number, s: ItemStack): number {
  const shop = vendor(g, npc)?.shop, d = g.content.items[s.id]; if (!shop || !d || d.cat === 'quete' || !shop.buys.includes(d.cat) || d.value <= 0) return 0;
  return Math.max(0, Math.min(buyPrice(g, npc, s) - 1, Math.max(1, Math.floor(stackValue(g, s) * 0.45 * (1 + discount(g, npc))))));
}
export function buy(g: Sim, npc: number, i: number, qty: number): Result {
  const a = vendorAt(g, npc); if (!a.ok) return a; const st = shopStock(g, npc), s = st[i], p = g.state.player; if (!s) return g.fail('Article épuisé.'); const d = g.content.items[s.id], n = Math.max(1, Math.min(s.qty, Math.floor(qty) || 1)), price = buyPrice(g, npc, s) * n;
  if (p.gold < price) return g.fail('Tu n\'as pas assez de deniers.'); const copy = p.inv.map(x => (x ? { ...x } : null)), left = addTo(g, copy, { ...s, qty: n, ...(slotOf(d) || d.tool ? { bought: true as const } : {}) }); if (left > 0) return g.fail('Ton sac est plein.');
  p.inv = copy; p.gold -= price; s.qty -= n; if (s.qty <= 0) st.splice(i, 1); trade(g, a.settlement, price); return { ok: true, msg: `Acheté : ${itemName(g, s)}${n > 1 ? ` x${n}` : ''}.` };
}
export function sell(g: Sim, npc: number, inv: number, qty: number): Result {
  const a = vendorAt(g, npc); if (!a.ok) return a; const p = g.state.player, s = p.inv[inv]; if (!s) return g.fail('Emplacement vide.'); if (s.lock) return g.fail(LOCKED(g, s)); const u = sellPrice(g, npc, s); if (u <= 0) return g.fail('Ce marchand n\'en veut pas.');
  const n = Math.max(1, Math.min(s.qty, Math.floor(qty) || 1)), name = itemName(g, s); handOver(g, npc, inv, n, u); trade(g, a.settlement, u * n); return { ok: true, msg: `Vendu : ${name}${n > 1 ? ` x${n}` : ''} pour ${u * n} deniers.` };
}
const LOCKED = (g: Sim, s: ItemStack) => `${itemName(g, s)} : objet protégé. Retire d'abord la protection.`;
/** Passe `n` unités du sac à l'étal, au prix unitaire `u`. */
function handOver(g: Sim, npc: number, inv: number, n: number, u: number) {
  const p = g.state.player, s = p.inv[inv]!, st = shopStock(g, npc), same = st.find(x => x.id === s.id && x.dur === undefined && !x.mods && s.dur === undefined); if (same) same.qty += n; else if (st.length < 40) st.push({ ...s, qty: n });
  s.qty -= n; if (s.qty <= 0) p.inv[inv] = null; p.gold += u * n;
}
/** Vend plusieurs piles d'un coup, au prix affiché avant la vente. Tout passe ou rien ne passe. */
export function sellMany(g: Sim, npc: number, list: number[]): Result {
  const a = vendorAt(g, npc); if (!a.ok) return a; const inv = g.state.player.inv; if (!list.length) return g.fail('Choisis au moins un objet.'); if (new Set(list).size !== list.length || list.some(i => !inv[i])) return g.fail('Emplacement vide.');
  const L = list.map(i => ({ i, s: inv[i]!, u: sellPrice(g, npc, inv[i]!) })); for (const x of L) { if (x.s.lock) return g.fail(LOCKED(g, x.s)); if (x.u <= 0) return g.fail(`${itemName(g, x.s)} : ce marchand n'en veut pas.`); }
  let sum = 0, n = 0; for (const x of L) { const v = x.u * x.s.qty; n += x.s.qty; sum += v; handOver(g, npc, x.i, x.s.qty, x.u); gainProf(g, 'commerce', 1 + v * 0.12); if (a.settlement) g.addRep(a.settlement, v / 250, true); }
  g.sfx('coin'); g.invChanged(); return { ok: true, msg: `Vendu : ${n} objet${n > 1 ? 's' : ''} pour ${sum} deniers.` };
}
function trade(g: Sim, place: string, v: number) { gainProf(g, 'commerce', 1 + v * 0.12); if (place) g.addRep(place, v / 250, true); g.sfx('coin'); g.invChanged(); }
export function trainPrice(g: Sim, npc: number, prof: ProfId): number | null {
  const n = g.state.map.npcs[npc], t = n && g.content.npcs[n.def]?.trains?.find(t => t.prof === prof), s = g.state.player.profs[prof]; if (!t || !s || s.level >= t.max) return null; return Math.max(1, Math.round(t.pricePerLevel * s.level * (1 - discount(g, npc))));
}
export function train(g: Sim, npc: number, prof: ProfId): Result {
  const a = g.npcAt(npc); if (!a.ok) return a; const pr = trainPrice(g, npc, prof), p = g.state.player; if (pr === null) return g.fail('Ce maître n\'a plus rien à t\'apprendre.'); if (p.gold < pr) return g.fail(`Il te faut ${pr} deniers.`); if (threat(g)) return g.fail('Ce n\'est pas le moment.');
  p.gold -= pr; const s = p.profs[prof]; s.level++; s.next = profXpFor(s.level, prof); s.xp = Math.min(s.xp, s.next - 1); if (g.peers.length < 2) skip(g, 1, 'attente'); recalc(g); g.sfx('levelup'); g.invChanged(); return { ok: true, msg: `${g.content.profs[prof].name} : niveau ${s.level}.` };
}
export function sleepInn(g: Sim, npc: number): Result {
  const a = g.npcAt(npc); if (!a.ok) return a; const p = g.state.player, inn = a.def.inn; if (!inn) return g.fail('Pas de chambre ici.'); if (p.gold < inn.price) return g.fail(`La chambre coûte ${inn.price} deniers.`); if (threat(g)) return g.fail('Impossible de dormir : le danger rôde.');
  p.gold -= inn.price; g.sfx('coin'); const h = g.hour(), reveil = () => { p.hunger = Math.max(p.hunger, 80); p.thirst = Math.max(p.thirst, 80); p.warmth = Math.max(p.warmth, 80); p.statuses = []; recalc(g); p.hp = p.hpMax; g.invChanged(); }, bien = 'Un vrai lit, un vrai repas. Te voilà d\'aplomb.';
  if (h < 18.5 && h >= 6) { reveil(); return { ok: true, msg: bien }; } /* de jour, l'heure n'avance pas */ const r = couche(g, reveil); return g.dort ? r : { ok: true, msg: bien };
}
export function respec(g: Sim, npc: number): Result {
  const a = g.npcAt(npc); if (!a.ok) return a; const p = g.state.player, r = a.def.respec; if (!r) return g.fail('Personne ici ne peut te défaire de tes habitudes.'); if (p.gold < r.price) return g.fail(`Il te faut ${r.price} deniers.`);
  p.gold -= r.price; resetPoints(g); g.sfx('holy'); g.invChanged(); return { ok: true, msg: 'Tes points d\'attribut et de compétence sont rendus. Tes spécialisations restent.' };
}
export function restyle(g: Sim, npc: number, look: SpriteLook): Result {
  const a = g.npcAt(npc); if (!a.ok) return a; const p = g.state.player; if (!a.def.barber) return g.fail('Personne ici ne manie les ciseaux.'); if (!lookOk(look, p.look)) return g.fail("Cette allure n'existe pas.");
  p.look = fullLook(look); g.sfx('craft'); g.changed(); return { ok: true, msg: 'Te voilà refait à neuf.' };
}
export function travelOptions(g: Sim, npc: number): { id: string; name: string; price: number; closed?: string }[] {
  const n = g.state.map.npcs[npc]; if (!n || !g.content.npcs[n.def]?.travel) return []; const p = g.state.player;
  return g.state.world.places.filter(q => q.id !== n.settlement && (q.kind === 'depart' || (q.kind !== 'cave' && g.state.flags['visite:' + q.id]))).map(q => ({ id: q.id, name: q.name, price: Math.max(3, Math.round((4 + Math.hypot(q.x - p.x, q.y - p.y) * 0.18) * (1 - discount(g, npc)))), ...(gateOpen(g, q.id) ? {} : { closed: `${q.name} : les gardes ne te laisseraient pas entrer.` }) }));
}
export function travel(g: Sim, npc: number, place: string): Result {
  const a = g.npcAt(npc); if (!a.ok) return a; const o = travelOptions(g, npc).find(o => o.id === place), p = g.state.player; if (!o) return g.fail('Destination inconnue.'); if (o.closed) return g.fail(o.closed); if (p.gold < o.price) return g.fail(`Le voyage coûte ${o.price} deniers.`); if (threat(g)) return g.fail('Impossible de partir : le danger rôde.');
  const q = g.state.world.places.find(q => q.id === place)!; p.gold -= o.price;
  g.keepAllies(() => { const f = g.wix.nearestFree(q.x, q.y); p.x = f.x; p.y = f.y; }); g.arrive(); g.emit({ type: 'map' }); g.sfx('door'); return { ok: true, msg: `Arrivée : ${q.name}.` };
}
