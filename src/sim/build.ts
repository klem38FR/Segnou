/** Construction sur grille, cultures, dégâts aux bâtiments, prestige. */
import type { BuildDef, MapState, PlanState, Result, StructState } from '../core/types';
import { T } from '../core/types';
import { villageBell } from './bells';
import type { Sim } from './game';
import type { MapIndex } from './grid';
import { isNatural } from './worldgen';
import { isDoorstep } from './logis';
import { availCount, give, makeStack, takeAvail } from './inventory';
import { gainWork, gainActivity, profLevel } from './stats';
import { questEvent } from './quests';
import { heir } from './posts';
import { refund } from './orders';
import { altarLost } from './raid';
import { altarLit, domainAltar } from './autel';
import { kitItems, standDown } from './guards';

export const BUILD_RANGE = 12;
/** Largeur de la ceinture qui ferme le monde : ni pont ni dynamite. */
export const LISIERE = 9;
/** Vie pleine d'une construction, la même pour tous les joueurs : celle que lui a donnée qui l'a bâtie ou réparée. */
export const structMax = (d: BuildDef, st: StructState) => st.max ?? Math.max(d.hp, st.hp);
/** Vie que lui donnerait ce joueur : 1,5 % de plus par niveau de Construction. */
export const structHpMax = (g: Sim, d: BuildDef) => Math.round(d.hp * (1 + 0.015 * (profLevel(g, 'construction') - 1)));

/** Zone neutre : lieu habité ou abord d'une entrée de grotte. */
export function neutralZone(g: Sim, x: number, y: number, pad = 3): boolean {
  return g.state.world.places.some(p => p.kind !== 'depart' && Math.max(Math.abs(p.x - x), Math.abs(p.y - y)) < (p.kind === 'cave' ? 4 : p.r + pad));
}
/** Village et Production ne s'ouvrent qu'autour d'un autel allumé. Ce qui est déjà bâti, ou en chantier, n'est pas touché. null : rien ne s'y oppose. */
export function altarLock(g: Sim, d: BuildDef): string | null {
  if (d.altar || (d.cat !== 'village' && d.cat !== 'production') || altarLit(g)) return null; return domainAltar(g) ? "L'autel du domaine est éteint : répare-le d'abord." : "Dresse d'abord l'autel du domaine (onglet Village).";
}
/** `self` : construction ou chantier que l'on tourne, qui ne se gêne pas lui-même. */
export function canPlace(g: Sim, id: string, x: number, y: number, self = 0): Result {
  const d = g.content.builds[id], s = g.state, p = s.player; const no = (msg: string): Result => ({ ok: false, msg });
  if (!d) return no('Construction inconnue.'); x = Math.floor(x); y = Math.floor(y);
  if (!g.atHome) return no('On ne bâtit pas sous terre.'); if (s.over) return no('Tu es à terre.');
  if (d.home) { if (s.map !== s.world) return no(`${d.name} : à bâtir dehors, dans le monde.`); if (g.myLogis() || s.world.plans?.some(q => q.def === id)) return no(`${d.name} : un seul par monde.`); }
  if (d.altar) { if (s.map !== s.world) return no(`${d.name} : à bâtir dehors, dans le monde.`); if (domainAltar(g) || s.world.plans?.some(q => q.def === id)) return no(`${d.name} : un seul par domaine.`); }
  { const l = altarLock(g, d); if (l) return no(l); }
  if (d.reqLevel && p.level < d.reqLevel) return no(`Niveau ${d.reqLevel} requis.`);
  if (d.reqRank && p.rank < d.reqRank) return no(`Rang requis : ${g.content.ranks.find(r => r.rank === d.reqRank)?.title ?? d.reqRank}.`);
  if (Math.hypot(x + d.w / 2 - p.x, y + d.h / 2 - p.y) > BUILD_RANGE) return no('Trop loin.');
  if (s.map === s.world && neutralZone(g, x + d.w / 2, y + d.h / 2)) return no('Construction interdite près des lieux neutres.');
  const m = s.map, ix = g.ix, solid = d.solid || !!d.door;
  for (let j = y; j < y + d.h; j++) for (let i = x; i < x + d.w; i++) {
    if (!ix.inside(i, j)) return no('Hors de la carte.'); const k = j * m.w + i, t = m.tiles[k];
    if (d.bridge) { if (t !== T.WATER && t !== T.DEEP) return no(t === T.BRIDGE ? 'Il y a déjà un pont ici.' : "Un pont se pose sur l'eau."); if (Math.min(i, j, m.w - 1 - i, m.h - 1 - j) < LISIERE) return no('Trop près du bord du monde.'); }
    else if (!isNatural(t) && t !== T.PATH && t !== T.FIELD && !(m === s.logis && t === T.WOODFLOOR && !isDoorstep(i, j))) return no(t === T.WATER || t === T.DEEP ? "Impossible de bâtir sur l'eau : pose d'abord un pont pour la traverser." : m === s.logis && isDoorstep(i, j) ? 'Laisse le seuil dégagé.' : 'Terrain impraticable.');
    if (d.farm && t !== T.GRASS && t !== T.FOREST && t !== T.MARSH && t !== T.FIELD) return no('La terre est trop pauvre pour une culture.');
    if (g.altarTiles.has(k) && m === s.world) return no('Un autel occupe la place.');
    const on = d.floor ? ix.floor[k] : ix.sid[k]; if (on && on !== self) return no('Emplacement déjà occupé.');
    const nd = m.nodes.get(k); if (nd && nd.respawnAt === null) return no(`Dégage d'abord : ${g.content.nodes[nd.def]?.name ?? 'obstacle'}.`);
  }
  if (solid) {
    const over = (a: { x: number; y: number }) => a.x > x - 0.28 && a.x < x + d.w + 0.28 && a.y > y - 0.28 && a.y < y + d.h + 0.28;
    if (over(p)) return no('Tu es sur le chantier : recule.');
    if (m.creatures.some(c => c.hp > 0 && over(c)) || m.villagers.some(over)) return no("Quelqu'un gêne le chantier.");
  }
  const box = (q: PlanState) => { const e = g.content.builds[q.def]; return q.pid !== self && e && !!e.floor === !!d.floor && x < q.x + e.w && q.x < x + d.w && y < q.y + e.h && q.y < y + d.h; }; if (m.plans?.some(box)) return no('Un chantier occupe déjà la place.');
  return { ok: true };
}
export const plansOf = (g: Sim): PlanState[] => (g.state.map.plans ??= []);
export const missingFor = (d: BuildDef, given: Record<string, number> = {}) => d.cost.map(c => ({ id: c.id, qty: c.qty - (given[c.id] ?? 0) })).filter(c => c.qty > 0);
/** Bâtit d'un coup si tous les matériaux sont là ; sinon pose un plan à compléter. */
export function place(g: Sim, id: string, x: number, y: number): Result {
  const r = canPlace(g, id, x, y); if (!r.ok) return g.fail(r.msg); const d = g.content.builds[id]; x = Math.floor(x); y = Math.floor(y);
  if (d.cost.every(c => availCount(g, c.id) >= c.qty)) { for (const c of d.cost) takeAvail(g, c.id, c.qty); return raise(g, id, x, y); }
  plansOf(g).push({ pid: g.nextId(), def: id, x, y, given: {} }); g.sfx('click'); g.emit({ type: 'fx', kind: 'build', x: x + d.w / 2, y: y + d.h / 2, r: Math.max(d.w, d.h) / 2 }); g.changed(); return { ok: true, msg: `Plan posé : ${d.name}. ${g.state.map === g.state.world && g.state.world.villagers.some(v => v.job !== null && g.content.builds[g.wix.byId.get(v.job)?.def ?? '']?.job?.haul) ? 'Ton maçon y portera les matériaux de tes coffres.' : 'Apporte les matériaux avec la touche E.'}` };
}
/** Verse au chantier ce que le joueur a sur lui et dans les rangements proches ; achève la construction si tout y est. */
export function contribute(g: Sim, pid: number): Result {
  const l = plansOf(g), q = l.find(q => q.pid === pid), d = q && g.content.builds[q.def]; if (!q || !d) return g.fail('Chantier introuvable.'); if (Math.hypot(q.x + d.w / 2 - g.state.player.x, q.y + d.h / 2 - g.state.player.y) > BUILD_RANGE) return g.fail('Trop loin.');
  const miss = missingFor(d, q.given), give: string[] = []; for (const c of miss) { const n = Math.min(c.qty, availCount(g, c.id)); if (n > 0) { takeAvail(g, c.id, n); q.given[c.id] = (q.given[c.id] ?? 0) + n; give.push(`${n} ${g.content.items[c.id].name.toLowerCase()}`); } }
  const left = missingFor(d, q.given), todo = left.map(c => `${g.content.items[c.id].name.toLowerCase()} ${q.given[c.id] ?? 0}/${d.cost.find(k => k.id === c.id)!.qty}`).join(', ');
  if (left.length) { if (!give.length) return g.fail(`${d.name}, il manque : ${todo}.`); g.sfx('build'); g.emit({ type: 'fx', kind: 'build', x: q.x + d.w / 2, y: q.y + d.h / 2, r: 0.6 }); gainWork(g, 'construction', 1 + give.length); g.invChanged(); return { ok: true, msg: `Apporté : ${give.join(', ')}. Reste : ${todo}.` }; }
  const r = finish(g, q, g.state.map, g.ix); if (r.ok) return r; g.invChanged(); return g.fail(r.msg);
}
/** Change en bâtiment un chantier qui a tout reçu, sauf si le joueur ou une créature l'occupe. Un villageois s'écarte de lui-même, voir walkTo. */
export function finish(g: Sim, q: PlanState, m: MapState, ix: MapIndex): Result {
  const d = g.content.builds[q.def], over = (a: { x: number; y: number }) => a.x > q.x - 0.28 && a.x < q.x + d.w + 0.28 && a.y > q.y - 0.28 && a.y < q.y + d.h + 0.28;
  if ((d.solid || d.door) && (g.peers.some(o => m === o.state.map && over(o.state.player)) || m.creatures.some(c => c.hp > 0 && over(c)))) return { ok: false, msg: 'Tout est là, mais quelqu\'un est sur le chantier : recule et recommence.' };
  m.plans = m.plans!.filter(o => o !== q); return raise(g, q.def, q.x, q.y, m, ix);
}
export function removePlan(g: Sim, pid: number): Result {
  const l = plansOf(g), q = l.find(q => q.pid === pid); if (!q) return g.fail('Chantier introuvable.'); g.state.map.plans = l.filter(o => o !== q); for (const id in q.given) give(g, makeStack(g, id, q.given[id]), true); g.sfx('break'); g.invChanged(); return { ok: true, msg: 'Plan retiré, tous les matériaux sont rendus.' };
}
function clearNodes(g: Sim, d: BuildDef, x: number, y: number, w: MapState, ix: MapIndex) {
  for (let j = y; j < y + d.h; j++) for (let i = x; i < x + d.w; i++) { const k = j * w.w + i; if (w.nodes.has(k)) { ix.removeNode(k); g.priv.removed.push(k); } }
}
function raise(g: Sim, id: string, x: number, y: number, w = g.state.map, ix = g.ix): Result {
  const d = g.content.builds[id];
  const st: StructState = { sid: g.nextId(), def: id, x, y, hp: structHpMax(g, d), hitT: 9 };
  if (d.door) st.open = false; if (d.storage) st.items = new Array(d.storage).fill(null); if (d.station) st.queue = []; if (d.home) st.owner = { id: g.ids.perso, name: g.state.player.name };
  clearNodes(g, d, x, y, w, ix);
  w.structs.push(st); ix.syncStructs(); g.flowDirty = true;
  gainActivity(g, d.xp, d.reqLevel ?? 1); gainWork(g, 'construction', 2 + d.xp * 0.5);
  if (w === g.state.map) { g.emit({ type: 'fx', kind: 'build', x: x + d.w / 2, y: y + d.h / 2, r: Math.max(d.w, d.h) / 2 }); g.sfx('build'); }
  questEvent(g, 'build', d.base ?? id, 1); g.invChanged(); return { ok: true, msg: `${d.name} : construit.` };
}
function removeStruct(g: Sim, st: StructState) {
  const next = heir(g, st); // un champ perd une parcelle : son cultivateur garde les autres
  const w = g.state.map; w.structs = w.structs.filter(s => s !== st); delete g.state.shops[`etal:${st.sid}`]; g.ix.syncStructs(); g.flowDirty = true;
  if (g.content.builds[st.def]?.bridge) for (const o of w.drops) if (Math.floor(o.x) === st.x && Math.floor(o.y) === st.y && g.ix.box(st.x, st.y, 'joueur')) Object.assign(o, g.ix.nearestFree(o.x, o.y)); // rien ne reste au fond
  for (const v of w.villagers) if (v.job === st.sid) { standDown(v); v.job = next; }
  const cx = st.x + 0.5, cy = st.y + 0.5, d = g.content.builds[st.def], large = !!d?.arsenal; // jusqu'à mille pièces : elles couvrent toute l'emprise
  for (const it of [...(st.items ?? []), ...kitItems(st), st.bell]) if (it) w.drops.push({ did: g.nextId(), x: large ? st.x + g.rng.range(0, d.w) : cx + g.rng.range(-0.6, 0.6), y: large ? st.y + g.rng.range(0, d.h) : cy + g.rng.range(-0.6, 0.6), item: it, t: -99999 });
  for (const j of st.queue ?? []) for (const c of g.recipe(j.recipe)?.in ?? []) w.drops.push({ did: g.nextId(), x: cx, y: cy, item: makeStack(g, c.id, c.qty * j.qty), t: -99999 });
  for (const o of st.orders ?? []) for (const c of refund(g, o)) w.drops.push({ did: g.nextId(), x: cx, y: cy, item: makeStack(g, c.id, c.qty), t: -99999 });
  const crop = st.crop && g.content.crops[st.crop.id]; if (crop) { const seed = Object.values(g.content.items).find(i => i.seed?.crop === crop.id); if (seed) w.drops.push({ did: g.nextId(), x: cx, y: cy, item: makeStack(g, seed.id), t: 0 }); }
}
export function demolish(g: Sim, sid: number): Result {
  const st = g.ix.byId.get(sid); if (!st) return g.fail('Construction introuvable.'); if (g.distStruct(st) > BUILD_RANGE) return g.fail('Trop loin.');
  const d = g.content.builds[st.def]; if (d.altar && g.state.raidActive) return g.fail("Pas pendant l'assaut : défends ton autel !");
  if (d.bridge) { const m = g.state.map, over = (a: { x: number; y: number }) => a.x > st.x - 0.28 && a.x < st.x + d.w + 0.28 && a.y > st.y - 0.28 && a.y < st.y + d.h + 0.28; if (g.peers.some(o => m === o.state.map && over(o.state.player)) || m.villagers.some(over) || m.creatures.some(c => c.hp > 0 && over(c))) return g.fail("Quelqu'un est sur le pont."); }
  removeStruct(g, st); const caisse = st.gold ?? 0; g.state.player.gold += caisse;
  for (const c of d.cost) { const n = Math.floor(c.qty * 0.5); if (n > 0) give(g, makeStack(g, c.id, n), true); }
  g.sfx('break'); g.emit({ type: 'fx', kind: 'build', x: st.x + d.w / 2, y: st.y + d.h / 2 }); g.invChanged(); return { ok: true, msg: `${d.name} : démoli, la moitié des matériaux est récupérée.${caisse ? ` Les ${caisse} deniers de la caisse vont dans ta bourse.` : ''}${d.home && st.owner?.id === g.ids.perso ? " L'intérieur et son contenu t'attendent : rebâtis-le pour y revenir." : ''}` };
}
/** Tourne d'un quart de tour, sans frais, une pièce posée ou son chantier. Un portail pivote autour de la case qui laisse la place à l'autre. */
export function turnStruct(g: Sim, id: number): Result {
  const st = g.ix.byId.get(id), q = st ?? plansOf(g).find(q => q.pid === id), d = q && g.content.builds[q.def]; if (!q || !d) return g.fail('Construction introuvable.');
  if (Math.hypot(q.x + d.w / 2 - g.state.player.x, q.y + d.h / 2 - g.state.player.y) > BUILD_RANGE) return g.fail('Trop loin.');
  const e = d.turn && g.content.builds[d.turn]; if (!e) return g.fail(`${d.name} : ne se tourne pas.`);
  let x = q.x, y = q.y;
  if (e.w !== d.w) { // l'emprise change : on essaie chaque case de la pièce comme pivot
    let no: { msg?: string } | null = null, ok = false;
    for (let j = 0; j < Math.max(d.h, e.h) && !ok; j++) for (let i = 0; i < Math.max(d.w, e.w) && !ok; i++) { const a = q.x + (d.w > 1 ? i : -i), b = q.y + (d.h > 1 ? j : -j), r = canPlace(g, e.id, a, b, id); if (r.ok) { ok = true; x = a; y = b; } else no ??= r; }
    if (!ok) return g.fail(no?.msg ?? 'Pas la place de tourner.');
  }
  q.def = e.id; q.x = x; q.y = y; if (st) { clearNodes(g, e, x, y, g.state.map, g.ix); g.ix.syncStructs(); g.flowDirty = true; }
  g.sfx(st ? 'build' : 'click'); g.emit({ type: 'fx', kind: 'build', x: x + e.w / 2, y: y + e.h / 2, r: Math.max(e.w, e.h) / 2 }); g.changed(); return { ok: true };
}
export function repairStruct(g: Sim, sid: number): Result {
  const st = g.ix.byId.get(sid); if (!st) return g.fail('Construction introuvable.'); if (g.distStruct(st) > BUILD_RANGE) return g.fail('Trop loin.');
  const d = g.content.builds[st.def], max = Math.max(structMax(d, st), structHpMax(g, d)) /* un bâtisseur moins habile n'en retire pas */; if (st.hp >= max) return g.fail('Aucune réparation nécessaire.');
  const cost = d.cost.slice(0, 2).map(c => ({ id: c.id, qty: Math.max(1, Math.floor(c.qty * 0.4 * (1 - st.hp / max))) }));
  for (const c of cost) if (availCount(g, c.id) < c.qty) return g.fail(`Il manque : ${g.content.items[c.id]?.name ?? c.id} (${availCount(g, c.id)}/${c.qty}).`);
  for (const c of cost) takeAvail(g, c.id, c.qty); st.hp = max; delete st.max; const relit = !!st.out; if (relit) { delete st.out; g.ix.syncStructs(); } gainWork(g, 'construction', 2); g.sfx('build'); g.emit({ type: 'fx', kind: 'build', x: st.x + d.w / 2, y: st.y + d.h / 2 }); g.invChanged(); return { ok: true, msg: relit ? `${d.name} : rallumé. Village et Production sont de nouveau ouverts.` : `${d.name} : réparé.` };
}
export function damageStruct(g: Sim, st: StructState, dmg: number) {
  const d = g.content.builds[st.def]; if (!d || st.hp <= 0) return; const n = Math.max(1, Math.round(dmg)); st.max = structMax(d, st); st.hp -= n; st.hitT = 0; g.emit({ type: 'damage', x: st.x + d.w / 2, y: st.y + d.h / 2, amount: n, crit: false, on: 'struct' });
  if (st.hp <= 0 && d.altar) { st.hp = 0; st.out = true; g.ix.syncStructs(); g.sfx('break'); g.emit({ type: 'fx', kind: 'explosion', x: st.x + d.w / 2, y: st.y + d.h / 2, r: Math.max(d.w, d.h) / 2 }); if (g.state.raidActive) altarLost(g); else g.toast(`${d.name} : éteint ! Répare-le pour bâtir de nouveau en Village et Production.`, 'mauvais'); g.changed(); return; }
  if (st.hp <= 0) { removeStruct(g, st); g.sfx('break'); g.emit({ type: 'fx', kind: 'explosion', x: st.x + d.w / 2, y: st.y + d.h / 2, r: Math.max(d.w, d.h) / 2 }); g.toast(`${d.name} : détruit !${d.home ? " L'intérieur est intact, rebâtis-le pour y revenir." : ''}`, 'mauvais'); g.changed(); }
}
export const prestige = (g: Sim) => { let n = 0; for (const s of g.state.world.structs) n += g.content.builds[s.def]?.prestige ?? 0; return n + (villageBell(g)?.prestige ?? 0); };

// ---------- Cultures ----------
function plotNear(g: Sim): StructState | null {
  let b: StructState | null = null, bd = 2.2;
  for (const s of g.state.map.structs) if (g.content.builds[s.def]?.farm && !s.crop) { const d = g.distStruct(s); if (d < bd) { bd = d; b = s; } } return b;
}
export function plantSeed(g: Sim, seedId: string, plot = plotNear(g)): Result {
  const d = g.content.items[seedId], crop = d?.seed && g.content.crops[d.seed.crop]; if (!crop) return g.fail('Ce n\'est pas une graine.');
  if (!plot) return g.fail('Approche-toi d\'une parcelle vide.');
  if (!crop.seasons.includes(g.season())) return g.fail(`${crop.name} : ce n'est pas la saison.`);
  const inv = g.state.player.inv, i = inv.findIndex(s => s?.id === seedId); if (i < 0) return g.fail('Tu n\'as pas cette graine.');
  inv[i]!.qty--; if (inv[i]!.qty <= 0) inv[i] = null; plot.crop = { id: crop.id, plantedDay: g.dayf(), watered: g.state.weather === 'pluie', growth: 0 };
  gainWork(g, 'agriculture', 4); g.sfx('pick'); g.invChanged(); return { ok: true, msg: `${crop.name} : semé. Pense à arroser.` };
}
export function interactPlot(g: Sim, st: StructState): Result {
  const p = g.state.player, c = st.crop && g.content.crops[st.crop.id];
  if (!st.crop || !c) {
    st.crop = undefined; const seeds = p.inv.filter(s => s && g.content.items[s.id]?.seed); if (!seeds.length) return g.fail('Il te faut des graines.');
    const inSeason = (id: string) => g.content.crops[g.content.items[id].seed!.crop]?.seasons.includes(g.season());
    const s = seeds.find(s => inSeason(s!.id)) ?? seeds[0]; return plantSeed(g, s!.id, st);
  }
  if (st.crop.growth >= 1) {
    const bonus = 1 + 0.02 * (profLevel(g, 'agriculture') - 1); st.crop = undefined;
    for (const y of c.yields) { const f = y.qty * (g.content.items[y.id]?.seed ? 1 : bonus); give(g, makeStack(g, y.id, Math.floor(f) + (g.rng.chance(f % 1) ? 1 : 0))); }
    gainActivity(g, 4 + c.days * 2); gainWork(g, 'agriculture', 8 + c.days * 2); g.sfx('pick'); g.emit({ type: 'fx', kind: 'pick', x: st.x + 1, y: st.y + 1 }); return { ok: true, msg: `${c.name} : récolté.` };
  }
  if (st.crop.watered) return { ok: true, msg: `${c.name} : ${Math.floor(st.crop.growth * 100)} % de croissance, déjà arrosé.` };
  st.crop.watered = true; gainWork(g, 'agriculture', 2); g.sfx('splash'); g.emit({ type: 'fx', kind: 'splash', x: st.x + 1, y: st.y + 1 }); g.changed(); return { ok: true, msg: `${c.name} : arrosé.` };
}
