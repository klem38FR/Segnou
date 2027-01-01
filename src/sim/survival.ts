/** Horloge, saisons, météo, besoins, sommeil, croissance, repousse. */
import { newDay, runOrders } from './orders';
import type { Result, SeasonId } from '../core/types';
import { T } from '../core/types';
import type { Sim } from './game';
import { gainActivity } from './stats';
import { hourlyVillagers, dailyVillagers } from './villagers';
import { fields } from './posts';
import { updateCraft } from './craft';
import { hurtRaw } from './combat';
import { raidClock } from './raid';

export const SEC_PER_HOUR = 35, START_HOUR = 8, DAYS_PER_SEASON = 4; // 1 jour = 14 min réelles
export const SEASONS: SeasonId[] = ['printemps', 'ete', 'automne', 'hiver'];
const SEASON_WARM: Record<SeasonId, number> = { printemps: 0, ete: 8, automne: -5, hiver: -16 };
export const seasonOf = (day: number) => SEASONS[Math.floor((day - 1) / DAYS_PER_SEASON) % 4];
const NEED = { paisible: 0.6, normal: 1, rude: 1.3 };

/** Chaleur d'équilibre (0..100) vers laquelle tend le joueur. */
export function warmthTarget(g: Sim): number {
  const s = g.state, p = s.player; let v = 62 + p.derived.warmth;
  if (s.map.kind !== 'grotte') {
    const night = 1 - g.daylight(); v += (g.content.biomes[g.biomeAt(p.x, p.y)]?.warmth ?? 0) + SEASON_WARM[g.season()] - 12 * night;
    const i = Math.floor(p.y) * s.map.w + Math.floor(p.x), t = s.map.tiles[i], shelter = t === T.WOODFLOOR || g.ix.floor[i] > 0 || s.map.structs.some(x => (g.content.builds[x.def]?.beds ?? 0) > 0 && g.content.builds[x.def].solid && g.distStruct(x) < 2);
    if (shelter) v += 12; else if (s.weather === 'pluie') v -= 7; else if (s.weather === 'neige') v -= 9;
    if (t === T.WATER) v -= 10;
  } else v -= 4;
  let heat = 0;
  for (const h of g.ix.heats) if (Math.hypot(h.x - p.x, h.y - p.y) < h.r + 0.5) { const st = g.ix.structAt(Math.floor(h.x), Math.floor(h.y)); heat = Math.max(heat, (st && g.content.builds[st.def]?.heat) || 20); }
  if (g.torchLit()) heat = Math.max(heat, 5);
  return Math.max(0, Math.min(100, v + heat));
}

export function updateNeeds(g: Sim, dt: number, rate = 1) {
  const s = g.state, p = s.player, d = p.derived, h = (dt / SEC_PER_HOUR) * NEED[s.difficulty] * rate; const moving = Math.hypot(p.vx, p.vy) > d.moveSpeed * 1.15 ? 1.6 : 1;
  const k = (v: number) => Math.max(0.2, 1 + v / 100), c = (v: number) => Math.max(0, Math.min(100, v));
  p.hunger = c(p.hunger - 2.7 * h * k(d.hungerPct) * moving); p.thirst = c(p.thirst - 3.8 * h * k(d.thirstPct) * moving);
  p.warmth = c(p.warmth + (warmthTarget(g) - p.warmth) * (1 - Math.exp(-dt / 45)));
  // à zéro : lente perte de vie, jamais de mort subite
  const n = (p.hunger <= 0 ? 1 : 0) + (p.thirst <= 0 ? 1.4 : 0) + (p.warmth <= 3 ? 1.2 : 0);
  if (n > 0 && !s.over) hurtRaw(g, p.hpMax * 0.0035 * n * dt * (s.difficulty === 'paisible' ? 0.5 : 1), 'privation');
}
/** Jauge de faim ou de soif à partir de laquelle on prévient que le joueur en meurt. */
export const A_BOUT = 4;
const WARN: ['hunger' | 'thirst' | 'warmth', string, string][] = [['hunger', 'Tu as faim : tes forces baissent.', 'Tu meurs de faim !'], ['thirst', 'Tu as soif : tes forces baissent.', 'Tu meurs de soif !'], ['warmth', 'Tu as froid : cherche un feu.', 'Tu gèles sur place !']];
export function warnNeeds(g: Sim) {
  const p = g.state.player; for (const [k, a, b] of WARN) { const l = p[k] <= A_BOUT ? 2 : p[k] < 25 ? 1 : 0, o = g.warned[k] ?? 0; if (l > o) g.toast(l === 2 ? b : a, 'mauvais'); if (l !== o) { g.warned[k] = l; g.dirtyStats = true; } }
}

/** Une heure de jeu vient de s'écouler (monde extérieur, même si le joueur est sous terre). */
export function onHour(g: Sim) {
  runOrders(g);
  const s = g.state, now = g.dayf(), w = s.world, hour = Math.floor(g.hour() + 1e-6) % 24, sea = g.season();
  for (const [m, ix] of g.state.map === w ? ([[w, g.wix]] as const) : ([[w, g.wix], [s.map, g.ix]] as const)) for (const nid of [...ix.depleted]) {
    const nd = m.nodes.get(nid); if (!nd || nd.respawnAt === null || nd.respawnAt > now) continue;
    if (ix.sid[nid] || ix.floor[nid] || (m === s.map && Math.hypot(nd.x + 0.5 - s.player.x, nd.y + 0.5 - s.player.y) < 1.5)) continue;
    nd.respawnAt = null; nd.hp = g.content.nodes[nd.def].hp; ix.syncNode(nd);
  }
  const kept = new Set(fields(g).filter(f => f.worker && !f.worker.unpaid).flatMap(f => f.plots)); // un villageois s'en charge : inutile de prévenir
  for (const st of [...w.structs, ...s.logis.structs]) if (st.crop) { // le logis pousse au rythme du monde où l'on joue
    const c = g.content.crops[st.crop.id]; if (!c) { st.crop = undefined; continue; }
    if (s.weather === 'pluie') st.crop.watered = true;
    if (st.crop.growth < 1 && c.seasons.includes(sea)) { st.crop.growth = Math.min(1, st.crop.growth + (st.crop.watered ? 1 : 0.4) / (c.days * 24)); if (st.crop.growth >= 1 && !kept.has(st)) g.toast(`${c.name} : prêt à récolter.`, 'bon'); }
    if (hour === 5 && s.weather !== 'pluie') st.crop.watered = false;
  }
  if (hour % 6 === 2) rollWeather(g);
  if (hour === 0) { if ((g.day() - 1) % DAYS_PER_SEASON === 0) g.toast({ printemps: 'Le printemps revient : la terre se réveille.', ete: "L'été s'installe : longues journées, bonnes récoltes.", automne: "L'automne arrive : fais des réserves.", hiver: "L'hiver tombe : fourrures et feu de bois." }[sea], 'info'); }
  if (hour === 6) { dailyVillagers(g); newDay(g); gainActivity(g, 3); if (g.day() > 1 && s.map === w) g.toast(`Jour ${g.day()}.`, 'info'); }
  hourlyVillagers(g, hour); raidClock(g, hour); g.changed();
}
export function rollWeather(g: Sim) {
  const r = g.rng.next(), sea = g.season(); g.state.weather = sea === 'hiver' ? (r < 0.45 ? 'neige' : r < 0.6 ? 'brume' : 'clair') : sea === 'ete' ? (r < 0.16 ? 'pluie' : 'clair') : r < 0.3 ? 'pluie' : r < 0.42 ? 'brume' : 'clair';
}
/** Avance l'horloge, en déclenchant chaque heure franchie. */
export function advance(g: Sim, dt: number) {
  const s = g.state, a = Math.floor(s.time + 1e-9); s.time += dt / SEC_PER_HOUR; runOrders(g); const b = Math.floor(s.time + 1e-9); for (let h = a; h < b; h++) onHour(g);
}

export function threat(g: Sim): boolean { const p = g.state.player; return g.state.raidActive || g.state.map.creatures.some(c => c.hp > 0 && !c.ally && (c.aiState === 'chase' || c.boss) && Math.hypot(c.x - p.x, c.y - p.y) < 14); }

/** Part de la vie maximale rendue par heure de sommeil. */
const HEAL = 0.12;
/** Saute des heures (sommeil, attente, voyage) par pas de 6 minutes de jeu. Renvoie les heures réellement passées. */
export function skip(g: Sim, hours: number, mode: 'sommeil' | 'attente' | 'voyage'): number {
  const p = g.state.player; let left = hours, done = 0; const step = 0.1; p.vx = p.vy = 0;
  while (left > 1e-6) {
    const h = Math.min(step, left), dt = h * SEC_PER_HOUR; left -= h; done += h;
    updateNeeds(g, dt, mode === 'sommeil' ? 0.45 : 1); if (mode === 'sommeil' && p.hunger > 0 && p.thirst > 0) p.hp = Math.min(p.hpMax, p.hp + p.hpMax * HEAL * h);
    p.mana = Math.min(p.derived.manaMax, p.mana + p.derived.manaMax * 0.2 * h); p.stamina = p.derived.staMax; for (const b of p.buffs) b.t -= dt; for (const k in p.cooldowns) p.cooldowns[k] = 0;
    updateCraft(g, dt); advance(g, dt);
    if (g.state.over) break; if (g.state.raidActive) { g.toast('Le cor te tire de ta torpeur !', 'mauvais'); break; }
    if (mode === 'attente' && (p.hunger <= 1 || p.thirst <= 1)) { g.toast('Ton corps te rappelle à l\'ordre.', 'mauvais'); break; }
  }
  p.buffs = p.buffs.filter(b => b.t > 0); g.dirtyStats = true; g.changed(); return done;
}
/** Dort en (x, y) dans la couche dont le centre est `bed` : la nuit jusqu'au matin, le jour seulement pour se soigner. Le retour est toujours fixé ; le repère de carte ne bouge que si l'on dort vraiment. */
export function sleep(g: Sim, x: number, y: number, bed: { x: number; y: number }): Result {
  const p = g.state.player; if (threat(g)) return g.fail('Impossible de dormir : le danger rôde.');
  if (g.state.map === g.state.logis) { const d = g.logisDoor(); if (d) { ({ x, y } = d.front); bed = d.center; } else { ({ x, y } = p.respawn); bed = p.bed ?? p.respawn; } } // couche du logis : on revient devant sa porte
  p.respawn = { x, y };
  const h = g.hour(), night = h >= 18.5 || h < 6; if (!night && p.hp >= p.hpMax * 0.9) return { ok: true, msg: 'Point de retour fixé. De jour, on ne dort que pour soigner ses blessures.' };
  p.bed = { ...bed }; g.emit({ type: 'map' });
  const until = night ? (h >= 18.5 ? 30.5 - h : 6.5 - h) : Math.min(8, (1 - p.hp / p.hpMax) / HEAL);
  const n = skip(g, Math.max(1, until), 'sommeil'); if (g.state.over) return { ok: true }; p.statuses = []; g.recalc(); g.toast('Repos bien mérité. Pense à sauvegarder.', 'bon'); return { ok: true, msg: `Tu as dormi ${Math.round(n)} h.` };
}
export function wait(g: Sim, hours: number): Result {
  if (g.state.over) return g.fail('Tu es à terre.'); if (threat(g)) return g.fail('Impossible d\'attendre : le danger rôde.'); const h = Math.max(0.5, Math.min(24, Number(hours) || 1)); const n = skip(g, h, 'attente'); return { ok: true, msg: `${String(Math.round(n * 10) / 10).replace('.', ',')} h ${n >= 1.95 ? 'ont' : 'a'} passé.` };
}
