/** Villageois : recrutement, affectation, production, nourriture, humeur, flânerie. */
import type { ItemStack, Result, SpriteLook, StructState, VillagerState } from '../core/types';
import type { Sim } from './game';
import type { MapIndex } from './grid';
import { addTo, makeStack, takeFrom } from './inventory';
import { fields, meals, postSid, stock, stores, taskOf, tend } from './posts';

type Vg = VillagerState & { wx?: number; wy?: number; wt?: number };
export const bedCount = (g: Sim) => g.state.world.structs.reduce((n, s) => n + (g.content.builds[s.def]?.beds ?? 0), 0);
export const villagerCap = (g: Sim) => g.content.ranks.find(r => r.rank === g.state.player.rank)?.villagerCap ?? 0;
export const recruitPrice = (g: Sim) => Math.round((40 + 30 * g.state.world.villagers.length) * (1 - Math.min(30, Math.max(0, g.state.player.derived.pricePct)) / 100));
/** Les couchages comptés excluent celui du joueur s'il en possède un. */
export const freeBeds = (g: Sim) => Math.max(0, bedCount(g) - (g.state.world.structs.some(s => ['bed', 'bedroll'].includes(g.content.builds[s.def]?.sprite)) ? 1 : 0) - g.state.world.villagers.length);

export function homeOf(g: Sim): { x: number; y: number } {
  const h = g.state.world.structs.find(s => { const d = g.content.builds[s.def]; return d?.beds && d.solid; }) ?? g.state.world.structs.find(s => g.content.builds[s.def]?.beds) ?? g.state.world.structs[0];
  if (!h) return g.state.player.respawn; const d = g.content.builds[h.def]; return g.wix.nearestFree(h.x + d.w / 2, h.y + d.h + 0.5, 'villageois');
}
const SKIN = ['#e8c4a0', '#d9a87c', '#c98f63', '#f0d2b4'], HAIR = ['#3b2a1c', '#6b4526', '#a5703a', '#8d8d8d', '#c9a25a'], CLOTH = ['#7a5b3a', '#5d6b45', '#6d4b4b', '#4e5f73', '#8a7a4a'];
export function recruit(g: Sim, npc: number): Result {
  const s = g.state, n = g.npcAt(npc); if (!n.ok) return n; if (!n.def.recruits) return g.fail('Cette personne ne recrute pas.');
  const cap = villagerCap(g); if (s.world.villagers.length >= cap) return g.fail(cap ? `Ton rang ne permet que ${cap} villageois.` : 'Ton rang ne permet pas encore de recruter.');
  if (freeBeds(g) <= 0) return g.fail('Il faut un lit libre dans ton domaine.'); const price = recruitPrice(g); if (s.player.gold < price) return g.fail(`Il te faut ${price} deniers.`);
  s.player.gold -= price; const used = new Set(s.world.villagers.map(v => v.name)), names = g.content.villagerNames.filter(x => !used.has(x)), h = homeOf(g); const woman = g.rng.chance(0.5);
  const look: SpriteLook = { skin: g.rng.pick(SKIN), hair: g.rng.pick(HAIR), cloth: g.rng.pick(CLOTH), cloth2: g.rng.pick(CLOTH), hat: g.rng.chance(0.35) ? 'straw' : 'none', beard: !woman && g.rng.chance(0.5), dress: woman };
  const id = g.nextId(); const v: Vg = { eid: id, id, x: h.x, y: h.y, vx: 0, vy: 0, dir: Math.PI / 2, hp: 60, hpMax: 60, statuses: [], anim: 'idle', animT: 0, flash: 0, name: names.length ? g.rng.pick(names) : `Colon ${id}`, look, job: null, mood: 70 };
  s.world.villagers.push(v); g.sfx('coin'); g.changed(); return { ok: true, msg: `${v.name} rejoint ton domaine. Affecte-lui un travail.` };
}
export function assign(g: Sim, id: number, sid: number | null): Result {
  const v = g.state.world.villagers.find(v => v.id === id); if (!v) return g.fail('Villageois introuvable.'); if (sid === null) { v.job = null; g.changed(); return { ok: true, msg: `${v.name} est au repos.` }; }
  sid = postSid(g, sid); const st = g.wix.byId.get(sid), d = st && g.content.builds[st.def]; if (!d?.job) return g.fail('Aucun travail dans ce bâtiment.'); if (g.state.world.villagers.some(o => o !== v && o.job === sid)) return g.fail('Ce poste est déjà occupé.');
  v.job = sid; g.changed(); return { ok: true, msg: `${v.name} : ${d.job.name}.` };
}
export function dismiss(g: Sim, id: number): Result {
  const w = g.state.world, v = w.villagers.find(v => v.id === id); if (!v) return g.fail('Villageois introuvable.'); w.villagers = w.villagers.filter(o => o !== v); g.changed(); return { ok: true, msg: `${v.name} quitte ton domaine.` };
}
/** Part de la production que rend un villageois, selon son humeur. */
export const workRate = (v: VillagerState) => (v.mood >= 60 ? 1 : v.mood >= 30 ? 0.7 : 0.4);
/** À l'aube : repas, humeur, production déposée dans les coffres. */
export function dailyVillagers(g: Sim) {
  const w = g.state.world; if (!w.villagers.length) return; const chests = stores(g); let hungry = 0, made = 0, lost = 0; const beds = bedCount(g);
  w.villagers.forEach((v, idx) => {
    let need = 30; // points de satiété par jour
    while (need > 0) { const best = meals(g, chests); if (!best) break; takeFrom(best.bag, best.id, 1); need -= best.hunger; }
    const fed = need <= 0; if (!fed) hungry++; v.mood = Math.max(0, Math.min(100, v.mood + (fed ? 7 : need < 30 ? -10 : -24) + (idx < beds ? 0 : -15) + Math.min(4, g.state.player.rank)));
    v.hp = v.hpMax;
    const st = v.job !== null ? g.wix.byId.get(v.job) : undefined, def = st && g.content.builds[st.def]?.job; if (!st || !def) return;
    const near = stores(g, st), rate = workRate(v); if (def.plots) { const r = tend(g, v, st, true); made += r.made; if (r.why) g.toast(`${v.name} (${def.name}) : ${r.why}`, 'mauvais'); if (r.made) worked(v); return; }
    const job = taskOf(g, st)!;
    if (job.needs && !job.needs.every(n => stock(chests, n.id) >= n.qty)) { g.toast(`${v.name} (${def.name}) manque de matériaux.`, 'mauvais'); return; }
    if (!near.length) { g.toast('Tes villageois ont besoin d\'un coffre pour déposer leur production.', 'mauvais'); return; }
    for (const n of job.needs ?? []) { let left = n.qty; for (const c of near) left -= takeFrom(c.items!, n.id, left); }
    worked(v);
    for (const o of job.perDay) { const f = o.qty * rate; let q = Math.floor(f) + (g.rng.chance(f % 1) ? 1 : 0); for (const c of near) { if (q <= 0) break; const l = addTo(g, c.items!, makeStack(g, o.id, q)); made += q - l; q = l; } lost += q; }
  });
  const gone = w.villagers.filter(v => v.mood <= 0); if (gone.length) { w.villagers = w.villagers.filter(v => v.mood > 0); g.toast(`${gone.map(v => v.name).join(', ')} : départ du domaine, faute de vivres.`, 'mauvais'); }
  if (hungry) g.toast(`${hungry} villageois ${hungry > 1 ? 'ont' : 'a'} le ventre creux : garnis tes coffres de nourriture.`, 'mauvais'); if (made) g.toast('Tes villageois ont déposé leur production du jour.', 'bon'); if (lost) g.toast('Tes coffres débordent : une partie de la production est perdue.', 'mauvais');
}
const worked = (v: VillagerState) => { const w = v as { worked?: number }; w.worked = (w.worked ?? 0) + 1; };
/** Chaque heure. Les cultivateurs repassent dans leurs parcelles tant qu'il fait jour : semer, arroser, récolter. */
export function hourlyVillagers(g: Sim, hour: number) {
  const w = g.state.world; for (const v of w.villagers) { v.mood = Math.min(100, v.mood + 0.1); if (hour <= 6 || hour > 18 || v.job === null) continue; const st = g.wix.byId.get(v.job); if (st && g.content.builds[st.def]?.farm && tend(g, v, st, false).made) worked(v); }
}

type Walker = { x: number; y: number; vx: number; vy: number; dir: number; anim: string; animT: number; wx?: number; wy?: number; wt?: number };
/** Flânerie commune aux PNJ et villageois : petites marches entre des pauses. */
export function stroll(g: Sim, ix: MapIndex, a: Walker, home: { x: number; y: number }, radius: number, dt: number) {
  a.wt = (a.wt ?? 0) - dt; a.animT += dt;
  if (a.wt <= 0) {
    a.wt = g.rng.range(3, 9); a.wx = a.x; a.wy = a.y;
    if (g.rng.chance(0.6)) for (let k = 0; k < 4; k++) { const x = home.x + g.rng.range(-radius, radius), y = home.y + g.rng.range(-radius, radius); if (!ix.blocked(Math.floor(x), Math.floor(y), 'villageois') && ix.clear(a.x, a.y, x, y, true, 'villageois')) { a.wx = x; a.wy = y; break; } }
  }
  const dx = (a.wx ?? a.x) - a.x, dy = (a.wy ?? a.y) - a.y, d = Math.hypot(dx, dy); let moved = 0;
  if (d > 0.12) { const v = Math.min(1.1 * dt, d); moved = ix.move(a, (dx / d) * v, (dy / d) * v, 0.26, 'villageois'); a.dir = Math.atan2(dy, dx); if (moved < v * 0.3) { a.wx = a.x; a.wy = a.y; } }
  const st = moved > 1e-4 ? 'walk' : 'idle'; a.vx = st === 'walk' ? (dx / d) * 1.1 : 0; a.vy = st === 'walk' ? (dy / d) * 1.1 : 0; if (a.anim !== st) { a.anim = st; a.animT = 0; }
}
export function updateVillagers(g: Sim, dt: number) {
  const w = g.state.world, p = g.state.player; if (!w.villagers.length) return; const night = g.daylight() < 0.3; let home: { x: number; y: number } | null = null, land: ReturnType<typeof fields> | null = null;
  for (const v of w.villagers as Vg[]) {
    if (Math.hypot(v.x - p.x, v.y - p.y) > 45) continue; const st = !night && v.job !== null ? g.wix.byId.get(v.job) : undefined; let c: { x: number; y: number };
    if (st) { const d = g.content.builds[st.def]; c = { x: st.x + d.w / 2, y: st.y + d.h + 0.8 }; if (d.farm) { const l = (land ??= fields(g)).find(f => f.worker === v)?.plots; if (l) { const q = l[(Math.floor(g.state.time * 2) + v.id) % l.length]; c = { x: q.x + d.w / 2, y: q.y + d.h / 2 }; } } /* il passe d'une parcelle à l'autre */ } else c = home ??= homeOf(g);
    // trop loin de son poste : il y retourne sans traverser les murs
    const far = Math.hypot(v.x - c.x, v.y - c.y);
    if (far > 5 && far < 40) { const m = g.wix.move(v, ((c.x - v.x) / far) * 1.7 * dt, ((c.y - v.y) / far) * 1.7 * dt, 0.26, 'villageois'); v.dir = Math.atan2(c.y - v.y, c.x - v.x); v.animT += dt; if (v.anim !== 'walk') { v.anim = 'walk'; v.animT = 0; } v.wt = m < dt * 0.6 ? (v.wt ?? 0) - dt : 6; if (v.wt > -4) continue; }
    if (far > 5) { const f = g.wix.nearestFree(c.x, c.y, 'villageois'); v.x = f.x; v.y = f.y; v.wt = 0; }
    stroll(g, g.wix, v, c, st ? g.content.builds[st.def].farm ? 1.2 : 2.2 : 4, dt);
  }
}
