/** Villageois : recrutement, solde, affectation, production, nourriture, humeur, flânerie. */
import type { Result, SpriteLook, StructState, VillagerState } from '../core/types';
import type { Sim } from './game';
import { here } from './multi';
import type { MapIndex } from './grid';
import { makeStack, store, takeFrom } from './inventory';
import { domainAltar } from './autel';
import { bellYield, villageBell } from './bells';
import { errand, freeShare } from './orders';
import { haul, siteOf } from './mason';
import { rally, talkOf } from './entraide';
import { enlist, fallen, guardPostOf, placesOf, recover, standDown, updateGuard } from './guards';
import { depots, fields, meals, postSid, stock, stores, taskOf, tend } from './posts';

type Vg = VillagerState & { wx?: number; wy?: number; wt?: number };
export const bedCount = (g: Sim) => g.state.world.structs.reduce((n, s) => n + (g.content.builds[s.def]?.beds ?? 0), 0);
export const villagerCap = (g: Sim) => g.content.ranks.find(r => r.rank === g.state.player.rank)?.villagerCap ?? 0;
/** Prix d'embauche : 200 deniers, puis 150 de plus par villageois déjà là. La remise marchande n'y fait rien. */
export const recruitPrice = (g: Sim) => 200 + 150 * g.state.world.villagers.length;
/** Solde d'un villageois pour un jour. Elle suit le niveau de référence de tous les joueurs de la partie, où qu'ils soient ; seul, c'est ton niveau. */
export const wage = (g: Sim) => 5 * g.payLevel();
/** Les couchages comptés excluent celui du joueur s'il en possède un. */
export const freeBeds = (g: Sim) => Math.max(0, bedCount(g) - (g.state.world.structs.some(s => ['bed', 'bedroll'].includes(g.content.builds[s.def]?.sprite)) ? 1 : 0) - g.state.world.villagers.length);

// ---------- Un lit pour chacun ----------
const NEAR = 40; // au-delà, une maison est trop loin du poste : elle ne sert que faute de mieux
type Home = { s: StructState; room: number /* couchages pour les villageois */; loose: boolean /* lit ou paillasse, hors d'une maison */; n: number };
/** Où les villageois peuvent dormir. Une couche simple reste au joueur : la dernière où il a dormi, sinon la première posée. */
function homes(g: Sim): Home[] {
  const l: Home[] = [], beds = g.peers.flatMap(o => o.state.player.bed ?? []); for (const s of g.state.world.structs) { const d = g.content.builds[s.def]; if (d?.beds) l.push({ s, room: d.beds, loose: !!LOOSE[d.sprite], n: 0 }); }
  const q = l.filter(h => h.loose), mine = q.filter(h => { const d = g.content.builds[h.s.def]; return beds.some(b => h.s.x + d.w / 2 === b.x && h.s.y + d.h / 2 === b.y); }); for (const h of mine.length ? mine : q.slice(0, 1)) h.room--; return l;
}
const LOOSE: Record<string, true> = { bed: true, bedroll: true };
/**
 * Donne un lit (VillagerState.bed) à qui n'en a pas ou l'a perdu : dans la maison la moins remplie, à défaut dans un lit ou une paillasse.
 * Qui dort dans une maison y reste ; qui dort sur une couche simple passe dans une maison proche dès qu'une place s'y libère. Vrai si quelqu'un a changé de lit.
 */
export function settle(g: Sim): boolean {
  const w = g.state.world, l = homes(g), at = new Map<VillagerState, Home>(); let moved = false;
  for (const v of w.villagers) { const h = v.bed === undefined ? undefined : l.find(h => h.s.sid === v.bed); if (h && h.n < h.room) { h.n++; at.set(v, h); } }
  for (const v of w.villagers) {
    const old = at.get(v); if (old && !old.loose) continue; const base = (v.job !== null && w.structs.find(s => s.sid === v.job)) || v; let best: Home | undefined, bw = old ? 1 : Infinity;
    for (const h of l) { if (h.n >= h.room) continue; const k = (Math.hypot(h.s.x - base.x, h.s.y - base.y) > NEAR ? 2 : 0) + (h.loose ? 1 : 0) + h.n / h.room; if (k < bw) { bw = k; best = h; } }
    if (best) { if (old) old.n--; best.n++; v.bed = best.s.sid; moved = true; } else if (!old && v.bed !== undefined) { delete v.bed; moved = true; }
  }
  return moved;
}
/** Bâtiment où dort un villageois, et ceux qui le partagent. Null : sans lit. */
export function bedOf(g: Sim, id: number): { name: string; mates: string[] } | null {
  settle(g); const l = g.state.world.villagers, v = l.find(v => v.id === id), s = v?.bed === undefined ? undefined : g.state.world.structs.find(s => s.sid === v.bed); return s ? { name: g.content.builds[s.def].name, mates: l.filter(o => o !== v && o.bed === s.sid).map(o => o.name) } : null;
}
/** Devant chez lui, chacun à sa place le long de la façade. Sans lit : devant la première maison. */
export function homeOf(g: Sim, v?: VillagerState): { x: number; y: number } {
  const w = g.state.world, B = g.content.builds, own = v?.bed === undefined ? undefined : w.structs.find(s => s.sid === v.bed);
  const h = own ?? w.structs.find(s => { const d = B[s.def]; return d?.beds && d.solid; }) ?? w.structs.find(s => B[s.def]?.beds) ?? w.structs[0]; if (!h) return g.state.player.respawn;
  const d = B[h.def], k = own ? (w.villagers.filter(o => o.bed === h.sid).indexOf(v!) + 0.5) / d.beds! : 0.5; return g.wix.nearestFree(h.x + d.w * k, h.y + d.h + 0.5, 'villageois');
}
const SKIN = ['#e8c4a0', '#d9a87c', '#c98f63', '#f0d2b4'], HAIR = ['#3b2a1c', '#6b4526', '#a5703a', '#8d8d8d', '#c9a25a'], CLOTH = ['#7a5b3a', '#5d6b45', '#6d4b4b', '#4e5f73', '#8a7a4a'];
export function recruit(g: Sim, npc: number): Result {
  const s = g.state, n = g.npcAt(npc); if (!n.ok) return n; if (!n.def.recruits) return g.fail('Cette personne ne recrute pas.');
  const cap = villagerCap(g); if (s.world.villagers.length >= cap) return g.fail(cap ? `Ton rang ne permet que ${cap} villageois.` : 'Ton rang ne permet pas encore de recruter.');
  if (freeBeds(g) <= 0) return g.fail('Il faut un lit libre dans ton domaine.'); const price = recruitPrice(g); if (s.player.gold < price) return g.fail(`Il te faut ${price} deniers.`);
  s.player.gold -= price; const used = new Set(s.world.villagers.map(v => v.name)), names = g.content.villagerNames.filter(x => !used.has(x)), h = homeOf(g); const woman = g.rng.chance(0.5);
  const look: SpriteLook = { skin: g.rng.pick(SKIN), hair: g.rng.pick(HAIR), cloth: g.rng.pick(CLOTH), cloth2: g.rng.pick(CLOTH), hat: g.rng.chance(0.35) ? 'straw' : 'none', beard: !woman && g.rng.chance(0.5), dress: woman };
  const id = g.nextId(); const v: Vg = { eid: id, id, x: h.x, y: h.y, vx: 0, vy: 0, dir: Math.PI / 2, hp: 60, hpMax: 60, statuses: [], anim: 'idle', animT: 0, flash: 0, name: names.length ? g.rng.pick(names) : `Colon ${id}`, look, job: null, mood: 70 };
  s.world.villagers.push(v); settle(g); Object.assign(v, homeOf(g, v)); g.sfx('coin'); g.changed(); return { ok: true, msg: `${v.name} rejoint ton domaine. Affecte-lui un travail. Sa solde : ${wage(g)} deniers chaque matin.` };
}
export function assign(g: Sim, id: number, sid: number | null): Result {
  const v = g.state.world.villagers.find(v => v.id === id); if (!v) return g.fail('Villageois introuvable.'); if (sid === null) { standDown(v); v.job = null; g.changed(); return { ok: true, msg: `${v.name} est au repos.` }; }
  sid = postSid(g, sid); const st = g.wix.byId.get(sid), d = st && g.content.builds[st.def]; if (st && placesOf(g, st)) return enlist(g, v, st); if (!d?.job) return g.fail('Aucun travail dans ce bâtiment.'); if (g.state.world.villagers.some(o => o !== v && o.job === sid)) return g.fail('Ce poste est déjà occupé.');
  standDown(v); v.job = sid; g.changed(); return { ok: true, msg: `${v.name} : ${d.job.name}.` };
}
export function dismiss(g: Sim, id: number): Result {
  const w = g.state.world, v = w.villagers.find(v => v.id === id); if (!v) return g.fail('Villageois introuvable.'); w.villagers = w.villagers.filter(o => o !== v); g.changed(); return { ok: true, msg: `${v.name} quitte ton domaine.` };
}
/** Part de la production que rend un villageois, selon son humeur. */
export const workRate = (v: VillagerState) => (v.mood >= 60 ? 1 : v.mood >= 30 ? 0.7 : 0.4);
/** Nombre de soldes que la caisse et les bourses peuvent payer ensemble, dans l'ordre de `payday`. */
export function payable(g: Sim): number {
  const due = wage(g), box = g.vault()?.gold ?? 0, l = g.purses().sort((a, b) => b - a), rest = box % due; let n = Math.floor(box / due);
  if (rest && rest + l[0] >= due) { l[0] -= due - rest; n++; } return l.reduce((a, b) => a + Math.floor(b / due), n);
}
/**
 * À l'aube, avant le travail : la solde sort de la caisse de l'autel, puis de la bourse du joueur, où qu'il soit ; à plusieurs, du plus riche du moment, villageois par villageois, ce qui partage la dépense.
 * S'il n'y a pas de quoi payer tout le monde, ceux qui tiennent un poste passent d'abord. Rien n'est dû pour un jour impayé.
 */
function payday(g: Sim) {
  const riche = () => g.peers.reduce((a, b) => (b.state.player.gold > a.state.player.gold ? b : a)), l = g.state.world.villagers, due = wage(g), late: string[] = [], box = domainAltar(g); let paid = 0, pris = 0; const par = new Map<Sim, number>();
  for (const v of [...l.filter(v => v.job !== null), ...l.filter(v => v.job === null)]) {
    const c = Math.min(due, box?.gold ?? 0), o = riche(), q = due - c; if (o.state.player.gold < q) { v.unpaid = true; late.push(v.name); continue; }
    if (c) { box!.gold! -= c; pris += c; } if (q) { o.state.player.gold -= q; if (o.avant) o.avant.player.gold -= q; /* le duel lui rendra sa bourse d'avant */ par.set(o, (par.get(o) ?? 0) + q); } paid++; delete v.unpaid;
  }
  if (box && !box.gold) delete box.gold;
  const d = (n: number) => `${n} denier${n > 1 ? 's' : ''}`, qui = [...(pris ? [`la caisse ${d(pris)}`] : []), ...[...par].map(([o, n]) => `${g.peers.length > 1 ? o.state.player.name : 'ta bourse'} ${d(n)}`)];
  if (paid) g.toast(`Solde versée : ${paid * due} deniers pour ${paid} villageois.${pris || g.peers.length > 1 ? ` Ont payé : ${qui.join(', ')}.` : ''}`, 'info');
  if (late.length) g.toast(`Solde impayée : ${late.join(', ')} ${late.length > 1 ? 'cessent' : 'cesse'} le travail jusqu'à demain matin. Il faut ${due} deniers par villageois.`, 'mauvais');
}
/** À l'aube : solde, repas, humeur, production déposée dans les coffres. */
export function dailyVillagers(g: Sim) {
  const w = g.state.world; if (!w.villagers.length) return; payday(g); const chests = stores(g); let hungry = 0, made = 0, lost = 0; settle(g); const joy = villageBell(g)?.mood ?? 0, plus = bellYield(g);
  w.villagers.forEach(v => {
    let need = 30; // points de satiété par jour
    while (need > 0) { const best = meals(g, chests); if (!best) break; takeFrom(best.bag, best.id, 1); need -= best.hunger; }
    const fed = need <= 0; if (!fed) hungry++; v.mood = Math.max(0, Math.min(100, v.mood + (fed ? 7 : need < 30 ? -10 : -24) + (v.bed !== undefined ? 0 : -15) + Math.min(4, g.state.player.rank) + joy));
    recover(v); if (v.unpaid) return;
    const st = v.job !== null ? g.wix.byId.get(v.job) : undefined, def = st && g.content.builds[st.def]?.job; if (!st || !def) return;
    if (def.haul) return; /* il porte à chaque heure du jour */ if (def.heal || def.fuses) { worked(v); return; } /* il soigne, voir priest.ts ; il fusionne, voir recycle.ts */ const near = stores(g, st), rate = workRate(v); if (def.plots) { const r = tend(g, v, st, true); made += r.made; if (r.why) g.toast(`${v.name} (${def.name}) : ${r.why}`, 'mauvais'); if (r.made) worked(v); return; }
    const job = taskOf(g, st)!, share = freeShare(st); if (share <= 0) return; // ses commandes lui ont pris la journée
    const part = (n: number) => { const f = n * share; return share < 1 ? Math.floor(f) + (g.rng.chance(f % 1) ? 1 : 0) : n; };
    if (job.needs && !job.needs.every(n => stock(chests, n.id) >= Math.ceil(n.qty * share))) { g.toast(`${v.name} (${def.name}) manque de matériaux.`, 'mauvais'); return; }
    if (!near.length) { g.toast('Tes villageois ont besoin d\'un coffre ou d\'un entrepôt pour déposer leur production.', 'mauvais'); return; }
    for (const n of job.needs ?? []) { let left = part(n.qty); for (const c of near) left -= takeFrom(c.items!, n.id, left); }
    worked(v); const into = depots(g, st);
    for (const o of job.perDay) { const f = o.qty * rate * share * (job.needs ? 1 : plus); let q = Math.floor(f) + (g.rng.chance(f % 1) ? 1 : 0); for (const c of into) { if (q <= 0) break; const l = store(g, c, makeStack(g, o.id, q)); made += q - l; q = l; } lost += q; }
  });
  const gone = w.villagers.filter(v => v.mood <= 0); if (gone.length) { w.villagers = w.villagers.filter(v => v.mood > 0); g.toast(`${gone.map(v => v.name).join(', ')} : départ du domaine, faute de vivres.`, 'mauvais'); }
  if (hungry) g.toast(`${hungry} villageois ${hungry > 1 ? 'ont' : 'a'} le ventre creux : garnis tes coffres de nourriture.`, 'mauvais'); if (made) g.toast('Tes villageois ont déposé leur production du jour.', 'bon'); if (lost) g.toast('Tes coffres débordent : une partie de la production est perdue.', 'mauvais');
}
const worked = (v: VillagerState) => { const w = v as { worked?: number }; w.worked = (w.worked ?? 0) + 1; };
/** Chaque heure, tant qu'il fait jour. Les cultivateurs repassent dans leurs parcelles : semer, arroser, récolter ; les maçons demandent ce qui manque, puis portent aux chantiers. */
export function hourlyVillagers(g: Sim, hour: number) {
  const dehors = hour > 6 && hour <= 18 ? rally(g) : null, w = g.state.world; for (const v of w.villagers) { v.mood = Math.min(100, v.mood + 0.1); if (hour <= 6 || hour > 18 || v.job === null || v.unpaid || v.down) continue; const st = g.wix.byId.get(v.job), d = st && g.content.builds[st.def]; if (st && (d?.farm ? tend(g, v, st, false).made : d?.job?.haul && haul(g, v, st))) worked(v); }
  dehors?.();
}

type Walker = { x: number; y: number; vx: number; vy: number; dir: number; anim: string; animT: number; wx?: number; wy?: number; wt?: number };
const RAYON = 0.26, PAS = 1.7, LOIN = 6, LOIN_NUIT = 4; // plus que la plus longue flânerie (4 tuiles en x et en y, soit 5,7 ; la nuit 2,5, soit 3,6) : sinon les deux marches se contredisent
/** Flânerie commune aux PNJ et villageois : petites marches entre des pauses. */
export function stroll(g: Sim, ix: MapIndex, a: Walker, home: { x: number; y: number }, radius: number, dt: number) {
  a.wt = (a.wt ?? 0) - dt; a.animT += dt;
  if (a.wt <= 0) {
    a.wt = g.rng.range(3, 9); a.wx = a.x; a.wy = a.y;
    if (g.rng.chance(0.6)) for (let k = 0; k < 4; k++) { const x = home.x + g.rng.range(-radius, radius), y = home.y + g.rng.range(-radius, radius); if (!ix.blocked(Math.floor(x), Math.floor(y), 'villageois') && ix.clear(a.x, a.y, x, y, true, 'villageois')) { a.wx = x; a.wy = y; break; } }
  }
  const dx = (a.wx ?? a.x) - a.x, dy = (a.wy ?? a.y) - a.y, d = Math.hypot(dx, dy); let moved = 0;
  if (d > 0.12) { const v = Math.min(1.1 * dt, d); moved = ix.move(a, (dx / d) * v, (dy / d) * v, RAYON, 'villageois'); a.dir = Math.atan2(dy, dx); if (d - Math.hypot(a.wx! - a.x, a.wy! - a.y) < v * 0.3) { a.wx = a.x; a.wy = a.y; } /* il glisse sans approcher : il renonce */ }
  const st = moved > 1e-4 ? 'walk' : 'idle'; a.vx = st === 'walk' ? (dx / d) * 1.1 : 0; a.vy = st === 'walk' ? (dy / d) * 1.1 : 0; if (a.anim !== st) { a.anim = st; a.animT = 0; }
}
/** Trajet en cours vers un poste ou vers la maison. Hors de la sauvegarde : il se recalcule. */
type Route = { gx: number; gy: number; pts: { x: number; y: number }[]; slow: number; tries: number };
const routes = new WeakMap<Vg, Route>();
/** Il contourne ce qui le gêne jusqu'à être en vue du but. Sans chemin, ou après deux trajets sans avancer, il y est replacé. */
function walkTo(g: Sim, v: Vg, c: { x: number; y: number }, dt: number) {
  const ix = g.wix, gx = Math.floor(c.x), gy = Math.floor(c.y), near = 1.5 + (v.id % 3) * 0.7; let r = routes.get(v);
  const stop = () => { routes.delete(v); v.wx = v.x; v.wy = v.y; v.wt = 0; }, jump = () => { const f = ix.nearestFree(c.x, c.y, 'villageois'); v.x = f.x; v.y = f.y; stop(); };
  if (!r || r.gx !== gx || r.gy !== gy || r.slow > 1) {
    const tries = r && r.slow > 1 ? r.tries + 1 : 0; if (tries > 1) return jump();
    if (ix.blocked(Math.floor(v.x), Math.floor(v.y), 'villageois')) { const f = ix.nearestFree(v.x, v.y, 'villageois'); v.x = f.x; v.y = f.y; } // on a bâti sur lui
    const f = ix.nearestFree(c.x, c.y, 'villageois'), pts = ix.route(v.x, v.y, f.x, f.y, RAYON, 'villageois'); if (!pts) return jump();
    routes.set(v, r = { gx, gy, pts, slow: 0, tries });
  }
  while (r.pts.length && Math.hypot(r.pts[0].x - v.x, r.pts[0].y - v.y) < 0.1) r.pts.shift();
  const far = Math.hypot(c.x - v.x, c.y - v.y), q = r.pts[0]; if (!q || (far < near && ix.wide(v.x, v.y, c.x, c.y, RAYON, 'villageois'))) return stop();
  const dx = q.x - v.x, dy = q.y - v.y, d = Math.hypot(dx, dy), s = Math.min(PAS * dt, d); ix.move(v, (dx / d) * s, (dy / d) * s, RAYON, 'villageois');
  r.slow = d - Math.hypot(q.x - v.x, q.y - v.y) < s * 0.3 ? r.slow + dt : 0;
  v.dir = Math.atan2(dy, dx); v.vx = (dx / d) * PAS; v.vy = (dy / d) * PAS; v.animT += dt; if (v.anim !== 'walk') { v.anim = 'walk'; v.animT = 0; }
}
export function updateVillagers(g: Sim, dt: number) {
  const w = g.state.world, pl = here(g).map(o => o.state.player); if (!w.villagers.length) return; const night = g.daylight() < 0.3; let land: ReturnType<typeof fields> | null = null;
  if (settle(g)) g.changed();
  for (const v of w.villagers as Vg[]) {
    const post = guardPostOf(g, v); if (v.down) { if (fallen(v, dt, () => homeOf(g, v))) continue; } else if (post && !v.unpaid && updateGuard(g, v, post, dt)) { routes.delete(v); continue; } // un garde veille aussi de nuit, où que soit le joueur
    if (pl.every(p => Math.hypot(v.x - p.x, v.y - p.y) > 45)) continue; const st = (!night || post || g.content.builds[g.wix.byId.get(v.job ?? -1)?.def ?? '']?.job?.heal /* le prêtre veille aussi */) && v.job !== null && !v.unpaid && !v.down ? g.wix.byId.get(v.job) : undefined; let c: { x: number; y: number };
    if (st) { const d = g.content.builds[st.def]; c = { x: st.x + d.w / 2 + (d.guards ? ((v.place ?? 0) - (d.guards - 1) / 2) * 1.8 : 0), y: st.y + d.h + 0.8 }; if (d.farm) { const l = (land ??= fields(g)).find(f => f.worker === v)?.plots; if (l) { const q = l[(Math.floor(g.state.time * 2) + v.id) % l.length]; c = { x: q.x + d.w / 2, y: q.y + d.h / 2 }; } } /* il passe d'une parcelle à l'autre */ const q = d.job?.haul ? siteOf(g, v) : undefined; if (q) { const e = g.content.builds[q.def]; c = { x: q.x + e.w / 2, y: q.y + e.h + 0.8 }; } const t = d.job?.haul ? talkOf(g, v) : undefined; if (t) { const e = g.content.builds[t.def]; c = { x: t.x + e.w / 2, y: t.y + e.h + 0.8 }; } /* il va parler à celui dont il a besoin */ } else c = homeOf(g, v);
    const at = st && errand(g, st), q = at && g.content.builds[at.def]; if (at && q) c = { x: at.x + q.w / 2, y: at.y + q.h + 0.5 }; // il va chercher les matériaux d'une commande
    if (Math.hypot(v.x - c.x, v.y - c.y) > (at ? 3 : night && !st ? LOIN_NUIT : LOIN) || routes.has(v) || g.wix.blocked(Math.floor(v.x), Math.floor(v.y), 'villageois')) { walkTo(g, v, c, dt); continue; }
    stroll(g, g.wix, v, c, at ? 1.2 : st ? g.content.builds[st.def].farm ? 1.2 : 2.2 : night ? 2.5 : 4 /* la nuit, chacun reste devant chez lui */, dt);
  }
}
