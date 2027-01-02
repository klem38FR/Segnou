/** Combat du joueur, récolte par coups, projectiles, compétences, statuts, dégâts et butin. */
import { altarAt, damageAltar } from './autel';
import { absent, dissipe, dissipeTous } from './boss';
import type { Buff, PowerDef, ActiveEffect, Actor, DamageType, EnemyDef, ItemStack, NodeState, Result, SfxId, SkillDef, SkillForce, StatusApply, Statuses, StatusId, ToolKind } from '../core/types';
import type { Sim } from './game';
import type { Cr, Dr, Pr } from './grid';
import { whoOf } from './grid';
import { PART, asIntact, itemPowers, activeWeapon, offWeapon, shieldOf, gainActivity, gainProf, gainWork, gainXp, profLevel, skillStats, typePct, weaponDamage } from './stats';
import { dropAt, genGear, give, makeStack, takeFrom, wear } from './inventory';
import { assaultKill, questEvent, surplus } from './quests';
import { SHOT_CD } from '../core/types';
import { RARES, groupLevel, tensHp, tensTaken, wildGap } from '../core/scaling';
import { DOT_LEVEL, foeHp, mode, passes, resist, SKILL_K, softPct } from '../core/balance';
import { rivalFactor, scaledFoeXp } from '../core/xp';
import { familyOf, isWeaponTree, natureId, statusList, summonLevel } from '../core/skills';
import { ease, effective, multiplier, taken } from '../core/damage';
import { onBar } from './bar';
import { guardsUp, hurtGuard } from './guards';
import { PARTAGE, aimedAlly, here, nearest } from './multi';
import { bonusDe, partager, resisteDe } from './partage';
import { JOUEUR_DEF, corps, duelK } from './duel';
import { armActive, handOf, resolved, toggleAura, treeActive } from './progress';

/** Définition d'une cible, joueur en duel compris. */
export const defOf = (g: Sim, c: { def: string; qui?: number }): EnemyDef => (c.qui !== undefined ? JOUEUR_DEF : g.content.enemies[c.def]);
/** Joueurs qu'on affronte en duel, vus comme des cibles. */
export const rivaux = (g: Sim): Cr[] => (g.avant ? here(g).filter(o => g.hostile(o)).map(corps) : []);
const angDiff = (a: number, b: number) => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b)));
export const crRadius = (d: EnemyDef) => 0.32 * Math.max(0.8, Math.min(1.5, d.scale ?? 1));
/** Rayon touchable, plus généreux que le rayon de collision. */
export const hitR = (d: EnemyDef) => 0.42 * (d.scale ?? 1);

export function applyStatus(g: Sim, a: Actor, sts: Statuses | undefined, boss = false) { for (const s of statusList(sts)) applyOne(g, a, s, boss); }
function applyOne(g: Sim, a: Actor, st: StatusApply, boss: boolean) {
  if ( !g.rng.chance(st.chance)) return; let dur = st.duration; if (boss && (st.id === 'etourdi' || st.id === 'gel')) dur *= 0.3;
  const o = a.statuses.find(s => s.id === st.id); if (o) { o.t = Math.max(o.t, dur); o.dps = Math.max(o.dps, st.dps ?? 0); } else a.statuses.push({ id: st.id, t: dur, dps: st.dps ?? 0 });
}
export const has = (a: Actor, id: StatusId) => a.statuses.some(s => s.id === id);
const DOT: Record<StatusId, DamageType> = { brulure: 'feu', gel: 'givre', poison: 'poison', saignement: 'physique', etourdi: 'physique' };

// ---------- Dégâts reçus ----------
/** Perte de vie directe, sans armure ni esquive (privation, poison). */
export function hurtRaw(g: Sim, n: number, _why: string) { const p = g.state.player; if (g.state.over) return; p.hp -= n; if (p.hp <= 0) g.die(); }
export function hurtPlayer(g: Sim, base: number, type: DamageType, from: { x: number; y: number; def?: string; hp?: number; ally?: boolean }, status?: StatusApply, duel = 0 /* part gardée entre joueurs ; 0 : adversaire ordinaire */): boolean {
  const p = g.state.player, d = p.derived; if (g.state.over || p.dodgeT > 0 || base <= 0) return false;
  if (g.rng.chance(d.dodgePct / 100)) { g.emit({ type: 'text', x: p.x, y: p.y - 0.8, msg: 'Esquive', color: '#bfe3ff' }); return false; }
  let n = duel ? base * duel * taken(type, d) : base * mode(g.state.difficulty, p.level).dmg * taken(type, d) * ease(type, p.level);
  let parry = false;
  if (p.blocking && angDiff(Math.atan2(from.y - p.y, from.x - p.x), p.dir) < 1.25) {
    const cost = 6 + n * 0.35; if (p.stamina >= cost * 0.5) { n *= 1 - Math.min(0.9, 0.45 + d.blockPct / 100); p.stamina = Math.max(0, p.stamina - cost); g.emit({ type: 'text', x: p.x, y: p.y - 0.8, msg: 'Paré', color: '#d8d8d8' }); wear(g, shieldOf(g) ?? p.equip.arme); status = undefined; parry = true; }
  } else if (shieldOf(g) && g.rng.chance(d.blockPct / 250)) n *= 0.5;
  n = Math.max(1, Math.round(n)); p.hp -= n; p.flash = 0.2; g.state.flags.dernierCoup = g.state.time; g.touche = g.clock;
  g.emit({ type: 'damage', x: p.x, y: p.y, amount: n, crit: false, on: 'joueur', dmgType: type }); g.sfx('hurt'); g.emit({ type: 'fx', kind: 'hit', x: p.x, y: p.y, dmgType: type });
  applyStatus(g, p, status); const arm = (['tete', 'torse', 'jambes', 'pieds'] as const).map(k => p.equip[k]).filter((s): s is ItemStack => !!s && (s.dur ?? 0) > 0); if (arm.length) wear(g, g.rng.pick(arm));
  if (p.hp <= 0) { g.die(); return true; }
  const foe = from.def && !from.ally ? (from as Cr) : null; if (foe && !g.avant && d.epines > 0 && foe.hp > 0) hurtCreature(g, foe, { dmg: d.epines * (1 + d.dmgPct / 100), type: 'physique', from: p, player: true });
  if (parry && armActive(g, 'bouclier') && !deep && (p.cooldowns['special:bouclier'] ?? 0) <= 0) { p.cooldowns['special:bouclier'] = 1.6; special(g, 'bouclier', from.x, from.y); }
  procs(g, 'blesse', from.x, from.y); return true;
}

// ---------- Dégâts infligés ----------
export interface Hit { dmg: number; type: DamageType; crit?: boolean; status?: Statuses; knock?: number; from?: { x: number; y: number }; player?: boolean; arme?: boolean /* coup d'arme : il subit l'usure, une compétence non */; domain?: boolean /* tour ou garde : compense le renfort par dizaine */ }
export function hurtCreature(g: Sim, c: Cr, h: Hit): number {
  if (c.qui !== undefined) return hurtRival(g, c, h); const d = g.content.enemies[c.def]; if (!d || c.hp <= 0 || absent(c)) return 0; if (h.player && (!c.ally || g.avant)) (c.by ??= {})[g.slot] = g.clock; if (c.leurre !== undefined) { dissipe(g, c); return 0; } const f = h.from ?? g.state.player;
  // même ordre que League of Legends : dégâts bruts, puis multiplicateur de résistance de la cible
  const phys = h.type === 'physique', q = h.player ? h.arme ? g.state.player.derived : skillStats(g) : null, own = !phys && h.type !== 'sacre' && h.type === d.dmgType ? 65 : 0;
  const arm = d.armor * ((c as Cr).k?.armor ?? 1) + bonusDe(c, 'armor'), R = effective((phys ? arm : arm * 0.4 + own) + resisteDe(c, h.type), phys ? { shred: c.shred && c.shred.t > g.clock ? c.shred.pct : 0, penPct: q?.penPct, pen: q?.letalite } : { penPct: q?.penMagPct });
  let n = h.dmg * multiplier(R) * passes(resist(d, h.type, c.level), phys ? q?.penPct : q?.penMagPct) * (h.domain ? tensHp(c.k?.tens) * (c.k ? foeHp(d, c.level) : 1) : tensTaken(c.k?.tens));
  n = Math.max(1, Math.round(n)); c.hp -= n; c.flash = 0.18; g.emit({ type: 'damage', x: c.x, y: c.y, amount: n, crit: !!h.crit, on: 'ennemi', dmgType: h.type });
  if (h.knock && !c.boss && (d.scale ?? 1) < 1.5) { const a = Math.atan2(c.y - f.y, c.x - f.x); g.ix.move(c, Math.cos(a) * h.knock, Math.sin(a) * h.knock, crRadius(d), whoOf(d)); }
  applyStatus(g, c, h.status, c.boss); if (!c.ally) c.seen = true;
  if (c.hp <= 0) { killCreature(g, c, !!h.player); return n; }
  if (!c.ally && c.aiState !== 'chase' && c.aiState !== 'flee') { c.aiState = d.ai === 'fuyard' ? 'flee' : 'chase'; c.aiT = 0; g.alertPack(c); } else if (d.ai === 'fuyard') { c.aiState = 'flee'; c.aiT = 0; }
  return n;
}
/** Coup porté à un autre joueur, en duel : son armure, ses résistances, sa garde et son esquive jouent comme face à un adversaire, puis la part propre au duel. */
function hurtRival(g: Sim, c: Cr, h: Hit): number {
  const o = g.peers.find(p => p.slot === c.qui); if (!o || o.state.over || !g.hostile(o)) return 0; const p = o.state.player, hp = p.hp, f = h.from ?? g.state.player;
  hurtPlayer(o, h.dmg, h.type, { x: f.x, y: f.y }, undefined, duelK((g.state.player.level + p.level) / 2)); const n = Math.max(0, hp - Math.max(0, p.hp)); if (!n || o.state.over) return n;
  for (const s of statusList(h.status)) applyStatus(o, p, { ...s, dps: s.dps ? s.dps * duelK(p.level) : s.dps }, true); if (h.knock) { const a = Math.atan2(p.y - f.y, p.x - f.x); o.ix.move(p, Math.cos(a) * h.knock, Math.sin(a) * h.knock, 0.3, 'joueur'); o.saut++; } return n;
}
/** Bonus d'un élément : gonfle les dégâts typés du joueur et ses effets sur la durée. */
const elem = (g: Sim, t: DamageType, d = g.state.player.derived) => t === 'feu' ? d.feuPct : t === 'givre' ? d.givrePct : t === 'poison' ? d.poisonPct : t === 'sacre' ? d.sacrePct : 0;
/** Coup d'arme ordinaire porté : dégâts élémentaires ajoutés, puis effets déclenchés. */
function onWeaponHit(g: Sim, c: Cr, dmg: number) {
  const p = g.state.player; for (const id in p.skills) { const s = g.content.skills[id]; if (!s?.hit || !(p.skills[id] > 0) || (s.kind === 'aura' && !p.auras.includes(id)) || !treeActive(g, s) || c.hp <= 0) continue; const h = s.hit; hurtCreature(g, c, { dmg: dmg * (h.pct * p.skills[id] / 100) * (1 + elem(g, h.dmgType) / 100), type: h.dmgType, status: donjonSts(g, h.status && h.status.dps ? { ...h.status, dps: h.status.dps * p.skills[id] } : h.status), player: true, arme: true }); }
  procs(g, 'frappe', c.x, c.y);
}
/** Coup spécial de la famille d'arme : tous les n coups portés, ou après une parade au bouclier. */
export type Combos = Record<1 | 2, { fam: string; n: number }>;
function special(g: Sim, f: keyof Sim['content']['weapons'], x: number, y: number) {
  const p = g.state.player, k = g.content.weapons[f].special; if (deep) return; deep = perce = true; let e = k.effect; const own = activeWeapon(g).w.dmgType; if ('dmgType' in e && e.dmgType !== 'physique' && own) e = { ...e, dmgType: own };
  try { g.emit({ type: 'text', x: p.x, y: p.y - 1, msg: k.name, color: '#ffd27a' }); runEffect(g, null, e, 1, x, y); } finally { deep = perce = false; }
}
function countCombo(g: Sim, x: number, y: number) { const f = familyOf(g.content, activeWeapon(g).def?.id); if (!f || deep) return; const o = g.combos[g.hand]; if (o.fam !== f) { o.fam = f; o.n = 0; } const k = g.content.weapons[f].special, luck = ownBonus(g, 'special'); if (k.every && ++o.n >= k.every) { o.n = 0; special(g, f, x, y); } else if (luck > 0 && g.rng.chance(luck / 100)) special(g, f, x, y); }
/** Bonus propre à l'arme en main, en % : celui de chaque rang de sa nature, fois le rang. */
function ownBonus(g: Sim, k: 'special' | 'donjon' | 'competence', hand: 1 | 2 = g.hand): number { const f = familyOf(g.content, activeWeapon(g, hand).def?.id), n = f && g.content.weapons[f].perRank?.[k]; return f && n ? n * (g.state.player.skills[natureId(f)] ?? 0) : 0; }
/** Attaque de flèches autre que le tir ordinaire (compétence, capacité, flèche élémentaire) : même chance de Flèche perçante, une fois par attaque, même au milieu d'un effet déclenché. */
let perce = false; // la Flèche perçante n'en appelle pas une autre
function luckyArrow(g: Sim, x: number, y: number) {
  const luck = perce ? 0 : ownBonus(g, 'special'), f = familyOf(g.content, activeWeapon(g).def?.id); if (!f || luck <= 0 || !g.rng.chance(luck / 100)) return;
  const d = deep; deep = false; try { special(g, f, x, y); } finally { deep = d; }
}
/** Brûlure, poison ou saignement posés par l'arbalète dans un donjon : même bonus que ses coups. */
const donjonSts = (g: Sim, l: Statuses | undefined): Statuses | undefined => { const k = l && g.caveDef()?.donjon ? 1 + asIntact(g, () => ownBonus(g, 'donjon')) / 100 : 1; return k > 1 ? statusList(l).map(s => (s.dps ? { ...s, dps: s.dps * k } : s)) : l; };
let deep = false; // un effet déclenché n'en déclenche pas d'autre
function procs(g: Sim, on: 'frappe' | 'blesse', x: number, y: number) {
  const p = g.state.player; if (deep || g.state.over) return; deep = true;
  try { for (const id in p.skills) { const s = g.content.skills[id], r = p.skills[id]; if (s?.kind !== 'declenche' || s.proc?.on !== on || !(r > 0) || !s.effect || (p.cooldowns[id] ?? 0) > 0 || !treeActive(g, s) || !g.rng.chance(s.proc.chance + s.proc.chancePerRank * (r - 1))) continue; p.cooldowns[id] = s.cooldown ?? 1; g.emit({ type: 'text', x: p.x, y: p.y - 1, msg: s.name, color: '#ffe0a0' }); runEffect(g, s, s.effect, r, x, y); }
    for (const { def: q, rank: r } of itemPowers(g)) { const k = 'objet:' + q.id; if (q.kind !== 'declenche' || q.proc?.on !== on || !q.effect || (p.cooldowns[k] ?? 0) > 0 || !g.rng.chance(q.proc.chance)) continue; p.cooldowns[k] = q.cooldown ?? 5; g.emit({ type: 'text', x: p.x, y: p.y - 1, msg: q.name, color: '#d9b8ff' }); runEffect(g, null, q.effect, r, x, y); }
  } finally { deep = false; }
}
/** Capacité active d'un objet porté : celle demandée, sinon la première prête, en commençant par celles qui n'ont pas leur case dans la barre. */
export function usePower(g: Sim, id?: string): Result {
  const p = g.state.player; if (g.state.over) return g.fail('Tu es à terre.'); if (has(p, 'etourdi')) return g.fail('Tu es étourdi.');
  const l = itemPowers(g).filter(q => q.def.kind === 'actif' && (!id || q.def.id === id)); if (!l.length) return g.fail(id ? `${g.content.powers[id]?.name ?? 'Capacité'} : porte l'objet qui donne cette capacité.` : "Aucun objet porté n'a de capacité active."); if (!id) l.sort((a, b) => Number(onBar(p, 'pouvoir', a.def.id)) - Number(onBar(p, 'pouvoir', b.def.id))); const cd = (q: { def: PowerDef }) => p.cooldowns['objet:' + q.def.id] ?? 0;
  const { def: q, rank: r, slot } = l.find(q => cd(q) <= 0 && (q.def.mana ?? 0) <= p.mana && (q.def.stamina ?? 0) <= p.stamina) ?? l[0]; if (cd({ def: q }) > 0) return g.fail(`${q.name} : encore ${cd({ def: q }).toFixed(1)} s.`); if ((q.mana ?? 0) > p.mana) return g.fail('Pas assez de mana.'); if ((q.stamina ?? 0) > p.stamina) return g.fail("Pas assez d'endurance.");
  const { w } = activeWeapon(g, slot === 'bouclier' ? 2 : 1); if (q.grip) gainProf(g, q.mana ? 'magie' : w.style === 'tir' ? 'tir' : 'melee', 4 * rival(g, aimedFoe(g)));
  p.mana -= q.mana ?? 0; p.stamina -= q.stamina ?? 0; p.cooldowns['objet:' + q.id] = (q.cooldown ?? 20) * (1 - p.derived.cdrPct / 100); p.dir = Math.atan2(g.aim.y - p.y, g.aim.x - p.x); p.anim = 'attack'; p.animT = 0; p.atkCd = Math.max(p.atkCd, 0.3); g.emit({ type: 'text', x: p.x, y: p.y - 1, msg: q.name, color: '#d9b8ff' });
  deep = true; g.hand = slot === 'bouclier' && offWeapon(g) ? 2 : 1; p.swing = g.hand; try { runEffect(g, null, q.effect!, r, g.aim.x, g.aim.y); } finally { deep = false; g.hand = 1; } g.changed(); return { ok: true };
}
/** Auras à dégâts : une pulsation par seconde. */
export function pulseAuras(g: Sim) {
  const p = g.state.player; for (const id of p.auras) { const s = g.content.skills[id], r = p.skills[id] ?? 0, z = s?.pulse; if (!z || !r) continue; let any = false; for (const c of foes(g)) if (Math.hypot(c.x - p.x, c.y - p.y) < z.radius + hitR(defOf(g, c)) && (c.aiState === 'chase' || !['fuyard', 'neutre'].includes(defOf(g, c).ai))) { any = true; hurtCreature(g, c, { ...rollHit(g, z.mult + z.multPerRank * (r - 1), z.dmgType, true), type: z.dmgType, status: z.status, player: true }); } if (any) g.emit({ type: 'fx', kind: 'whirl', x: p.x, y: p.y, r: z.radius, dmgType: z.dmgType }); }
}
/** Dernier joueur à l'avoir blessée, s'il est encore là. */
const auteur = (g: Sim, c: Cr): Sim => { let b = g, t = -1; if (c.by && g.peers.length > 1) for (const o of here(g)) if ((c.by[o.slot] ?? -1) > t) { t = c.by[o.slot]; b = o; } return b; };
/** Secondes pendant lesquelles un soin compte comme une part du combat. */
const SOUTIEN = 10;
/** Qui touche l'expérience entière : ceux qui l'ont blessée, et ceux qui ont soigné l'un d'eux. Abattue par le domaine ou une invocation : ceux qui étaient tout près. */
function acteurs(g: Sim, c: Cr, byPlayer: boolean): Sim[] {
  const loin = (o: Sim) => Math.hypot(c.x - o.state.player.x, c.y - o.state.player.y); if (g.peers.length === 1) return byPlayer || loin(g) < 26 ? [g] : [];
  const l = g.peers.filter(o => o.state.map === g.state.map && loin(o) <= PARTAGE), hit = l.filter(o => c.by?.[o.slot] !== undefined); if (byPlayer && !hit.includes(g)) hit.push(g);
  if (!hit.length) return l.filter(o => loin(o) < 26); return [...hit, ...l.filter(o => !hit.includes(o) && hit.some(h => g.clock - (o.soins.get(h.slot) ?? -99) < SOUTIEN))];
}
/** Au-delà de sept niveaux d'écart, un adversaire ne rapporte pas davantage : un débutant ne monte pas dans le sillage d'un vétéran. À plusieurs seulement. */
const ECART_XP = 7;
function killCreature(g: Sim, c: Cr, byPlayer: boolean) {
  const d = g.content.enemies[c.def]; c.hp = 0; c.anim = 'dead'; c.animT = 0; c.telegraph = undefined; g.emit({ type: 'fx', kind: 'death', x: c.x, y: c.y, r: d.scale ?? 1 }); if (c.boss) g.sfx('death');
  if (d.boss) dissipeTous(g, c); if (c.ally) return; const l = acteurs(g, c, byPlayer); if (!l.length) return; if (!l.includes(g)) g = l[0]; const s = g.state, p = s.player;
  for (const o of l) o.state.player.kills++; if (g.arena) return; // dans l'arène, la récompense vient à la fin de la vague : ni expérience, ni quête
  const seul = g.peers.length === 1, pres = seul ? l : g.peers.filter(o => o.state.map === s.map && Math.hypot(c.x - o.state.player.x, c.y - o.state.player.y) <= PARTAGE);
  for (const o of pres) gainXp(o, scaledFoeXp(d.xp, d.level, seul ? c.level : Math.min(c.level, o.state.player.level + ECART_XP)) * (l.includes(o) ? 1 : PART));
  const wild = d.family === 'gibier' || d.family === 'sanglier' || d.family === 'loup' || d.family === 'ours'; if (wild) for (const o of l) gainProf(o, 'chasse', 3 + d.level * 2);
  const gold = Math.round(g.rng.range(d.gold[0], d.gold[1]) * (c.k?.gold ?? 1) * (1 + p.derived.goldPct / 100)); if (gold > 0) dropAt(g, c.x, c.y, null, false, gold);
  const luck = 1 + (wild ? 0.02 * (profLevel(g, 'chasse') - 1) : 0);
  for (const q of d.loot) { if (!g.content.items[q.id]) continue; const histoire = !seul && g.content.items[q.id].cat === 'quete', pour = (histoire ? pres : [g]).filter(o => !surplus(o, q.id, 1)); if (!pour.length || !g.rng.chance(q.chance * luck)) continue; for (const o of pour) { dropAt(g, c.x, c.y, makeStack(g, q.id, g.rng.int(q.min, q.max))); if (histoire) (s.map.drops as Dr[]).at(-1)!.own = o.ids.perso; } } // un objet d'histoire tombe pour chacun de ceux à qui il manque
  // matière rare : elle dépend du niveau de l'adversaire, pas de son espèce ; elle reste donc trouvable partout
  const rare = [...RARES].reverse().find(q => c.level >= q.from); if (rare && d.ai !== 'fuyard' && (c.boss || c.elite || g.rng.chance(wild ? 0.07 : 0.14))) dropAt(g, c.x, c.y, makeStack(g, rare.id, c.boss ? g.rng.int(4, 6) : c.elite ? g.rng.int(2, 3) : 1));
  if (d.gearChance > 0) for (let k = 0; k < (c.boss ? 2 : 1); k++) if (g.rng.chance(d.gearChance)) { const it = genGear(g, c.level, g.rng, c.boss ? (k ? 'rare' : c.level >= 20 ? 'epique' : 'rare') : c.elite ? 'rare' : 'commun', c.boss ? 0.05 : c.level >= 20 ? 0.03 : 0); if (it) dropAt(g, c.x, c.y, it); }
  questEvent(g, 'kill', d.family); if (g.priv.cave && s.map !== s.world) questEvent(g, 'purge', g.priv.cave.id); if (c.quest) assaultKill(g, c.quest); if (c.elite) { for (const o of g.near()) { o.state.flags['boss:' + c.def] = true; o.toast(`${d.name} est vaincu.`, 'bon'); } questEvent(g, 'boss', c.def); } if (c.boss) g.bossDown(c, d);
}

// ---------- Récolte ----------
/** Exigence non remplie d'un outil, en toutes lettres ; null si on peut s'en servir. */
export function toolLock(g: Sim, id: string): string | null { const r = g.content.items[id]?.req, p = g.state.player; if (!r) return null; if (r.level && p.level < r.level) return `niveau ${r.level}`; for (const k in r.attr) if (p.derived[k as 'str'] < r.attr[k as 'str']!) return `${{ str: 'Force', dex: 'Dextérité', int: 'Intelligence', vit: 'Vitalité', spi: 'Esprit' }[k as 'str']} ${r.attr[k as 'str']}`; return null; }
export function bestTool(g: Sim, kind: ToolKind): { s: ItemStack; power: number } | null {
  let b: { s: ItemStack; power: number } | null = null; for (const s of [...Object.values(g.state.player.tools), ...g.state.player.inv]) { const t = s && g.content.items[s.id]?.tool; if (!s || !t || t.kind !== kind || (s.dur !== undefined && s.dur <= 0) || toolLock(g, s.id)) continue; if (!b || t.power > b.power || (t.power === b.power && (s.dur ?? 0) < (b.s.dur ?? 0))) b = { s, power: t.power }; } return b;
}
const TOOL_NAME: Record<ToolKind, string> = { hache: 'une hache', pioche: 'une pioche', faucille: 'une faucille', marteau: 'un marteau', houe: 'une houe', canne: 'une canne à pêche', couteau: 'un couteau' };
/** Un coup sur un nœud : l'outil d'une puissance p retire 10 x p points, la main nue 5. */
export function hitNode(g: Sim, nd: NodeState): Result {
  const p = g.state.player, d = g.content.nodes[nd.def]; if (!d || nd.respawnAt !== null) return { ok: false, msg: 'Plus rien à récolter ici.' };
  if (d.chest?.sealed && g.state.map.creatures.some(c => c.boss && c.hp > 0)) { p.atkCd = 0.5; return g.fail(`${d.name} : scellé tant que le maître des lieux vit.`); }
  const tool = d.tool ? bestTool(g, d.tool) : null; let power = tool?.power ?? 0;
  const locked = d.tool ? [...Object.values(g.state.player.tools), ...g.state.player.inv].find(s => s && g.content.items[s.id]?.tool?.kind === d.tool && (g.content.items[s.id].tool!.power) >= d.minPower && toolLock(g, s.id)) : null; if (locked && power < d.minPower && !(d.handAllowed && !tool)) { p.atkCd = 0.5; return g.fail(`${g.content.items[locked.id].name} : il te faut ${toolLock(g, locked.id)}.`); }
  if (d.tool && !tool && !d.handAllowed) { p.atkCd = 0.5; return g.fail(`${d.name} : il te faut ${TOOL_NAME[d.tool]}.`); }
  if (d.tool && power < d.minPower && !(d.handAllowed && !tool)) { p.atkCd = 0.5; return g.fail(`${d.name} : outil trop faible (efficacité ${d.minPower} requise).`); }
  if (!d.tool) { const f = bestTool(g, d.prof === 'cueillette' ? 'faucille' : 'pioche'); if (f && d.prof === 'cueillette') { power = f.power; wear(g, f.s, 0.5); } else power = 1; }
  p.dir = Math.atan2(nd.y + 0.5 - p.y, nd.x + 0.5 - p.x); p.anim = 'attack'; p.animT = 0; p.atkCd = d.tool === 'canne' ? 0.95 : 0.48; const gifts = (tool?.s.powers ?? []).map(i => g.content.powers[i]?.tool); if (!gifts.some(q => q?.free)) p.stamina = Math.max(0, p.stamina - 2.5);
  if (tool) wear(g, tool.s, gifts.some(q => q?.wearPct) ? 0.5 : 1); const tired = p.stamina <= 1 ? 0.5 : 1, dmg = (power > 0 ? 10 * power : 5) * (1 + (p.derived.harvestPct + (tool?.s.mods?.harvestPct ?? 0)) / 100) * tired;
  nd.hp -= dmg; nd.hitT = 0; g.hitNodes.add(nd); const x = nd.x + 0.5, y = nd.y + 0.5; const kind = d.prof === 'bucheronnage' ? 'chop' : d.prof === 'minage' ? 'mine' : d.prof === 'peche' ? 'splash' : 'pick';
  g.sfx(kind); g.emit({ type: 'fx', kind, x, y }); if (d.hp > 10) g.emit({ type: 'damage', x, y, amount: Math.round(dmg), crit: false, on: 'node' });
  if (nd.hp > 0) return { ok: true };
  nd.hp = 0; nd.respawnAt = g.dayf() + d.respawnDays * (0.85 + g.rng.next() * 0.3); g.ix.syncNode(nd); g.flowDirty = true;
  const lvl = profLevel(g, d.prof), yieldK = 1 + 0.015 * (lvl - 1), trk = Math.max(1, tool ? g.content.items[tool.s.id].tier : 1), double = gifts.reduce((a, q) => a + (q?.doublePct ? q.doublePct + (q.doublePerRank ?? 0) * (trk - 1) : 0), 0);
  for (const o of d.drops) if (g.content.items[o.id] && g.rng.chance(o.chance)) { const f = g.rng.int(o.min, o.max) * yieldK * (g.rng.chance(double / 100) ? 2 : 1); give(g, makeStack(g, o.id, Math.floor(f) + (g.rng.chance(f % 1) ? 1 : 0))); }
  if (d.sprite === 'indice') questEvent(g, 'fouille', d.id);
  if (d.chest) { const cave = g.caveDef(), far = Math.hypot(p.x - 144, p.y - 144) / 130, lv = cave ? g.instanceLevel(cave) + (g.priv.cave?.floor ?? 1) - 1 : Math.max(1, Math.round(groupLevel(g.levels())) + wildGap(far, g.rng.next())); for (let k = g.rng.int(d.chest.gear[0], d.chest.gear[1]); k > 0; k--) { const it = genGear(g, lv, g.rng, d.chest.rarity, d.chest.luck); if (it) give(g, it); } if (d.sprite === 'chestloot') { const gold = Math.round(g.rng.range(4, 9) * (1 + lv * 0.6) * (d.chest.sealed ? 4 : 1)); p.gold += gold; g.emit({ type: 'text', x, y, msg: `+${gold} deniers`, color: '#f0c544' }); g.sfx('coin'); } }
  gainActivity(g, d.xp, Math.max(1, d.minPower)); gainWork(g, d.prof, 3 + d.xp * 0.8); g.changed(); return { ok: true };
}
export function frontNode(g: Sim, aimX: number, aimY: number, reach: number): NodeState | null {
  const p = g.state.player, m = g.state.map, cx = Math.floor(p.x), cy = Math.floor(p.y), aim = Math.atan2(aimY - p.y, aimX - p.x); let b: NodeState | null = null, bs = 1e9;
  for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) { if (x < 0 || y < 0 || x >= m.w || y >= m.h) continue; const nd = m.nodes.get(y * m.w + x); if (!nd || nd.respawnAt !== null) continue; const dx = x + 0.5 - p.x, dy = y + 0.5 - p.y, d = Math.hypot(dx, dy); const fish = g.content.nodes[nd.def]?.sprite === 'fishspot'; if (d > (fish ? reach + 1 : reach)) continue; const a = angDiff(Math.atan2(dy, dx), aim); if (a > 0.95 && d > 0.6) continue; const sc = d * 0.5 + a * 1.2 + Math.min(2, Math.hypot(x + 0.5 - aimX, y + 0.5 - aimY)) * 0.6; if (sc < bs) { bs = sc; b = nd; } } return b;
}

// ---------- Attaque du joueur ----------
/** Arme de la main qui agit, comme en état, et sa fourchette, dégâts plats compris. L'usure de l'arme n'y change rien : une compétence rattachée à une arme hors d'usage ne se lance pas, les autres gardent leur puissance. */
function skillArm(g: Sim) { const { w, def, stack } = asIntact(g, () => activeWeapon(g)), flat = skillStats(g).dmgFlat, [a, b] = def && stack ? weaponDamage(def, stack)! : [w.min, w.max]; return { w, def, lo: a + flat, hi: b + flat, rate: (w.hits ?? 1) / w.interval }; }
/** Force d'une compétence : dégâts par seconde de l'arme, plus l'attribut, qui les double au plus. Magie : Intelligence. Physique : Force, ou Dextérité si c'est l'attribut de sa famille d'arme (une arme de magie prend la meilleure des deux). Poison : Dextérité avec une arme de Dextérité, sinon Intelligence. Arme de jet (`jet`) : toujours Dextérité. */
export function skillForce(g: Sim, type: DamageType, jet = false): SkillForce {
  const d = skillStats(g), { w, def, lo, hi, rate } = skillArm(g), f = familyOf(g.content, def?.id), dex = !!f && g.content.weapons[f].stat === 'dex', attr = jet ? 'dex' : type === 'physique' ? (w.style === 'magie' ? (d.dex > d.str ? 'dex' : 'str') : dex ? 'dex' : 'str') : type === 'poison' && dex ? 'dex' : 'int';
  const dps = ((lo + hi) / 2) * rate, stat = Math.max(0, d[attr]); return { dps, attr, stat, add: Math.min(dps, stat), own: asIntact(g, () => ownBonus(g, 'competence', 1)) };
}
/** Fourchette de dégâts d'une compétence avant armure : sa force, étalée comme la fourchette de l'arme, x bonus x multiplicateur. Une munition élémentaire n'est pas une compétence : elle part de la fourchette de l'arme et suit les bonus de tir. */
export function hitRange(g: Sim, mult: number, type: DamageType, withElem = true, trait = false, jet = false): [number, number] {
  const d = skillStats(g), { w, def, lo, hi, rate } = skillArm(g), tir = jet || w.style === 'tir', k = type === 'physique' ? (tir ? d.rangedPct : d.meleePct) : (type === 'poison' || trait) && tir ? d.rangedPct : d.spellPct;
  let f = (1 + softPct(d.dmgPct + k + typePct(g, { def, w })) / 100) * mult * (withElem ? 1 + elem(g, type, d) / 100 : 1);
  if (!trait) { const q = skillForce(g, type, jet); f *= rate * (1 + (q.dps > 0 ? q.add / q.dps : 0)) * (type === 'physique' ? SKILL_K.physique : SKILL_K.magie) * (1 + q.own / 100); }
  return [lo * f, hi * f];
}
export function rollHit(g: Sim, mult = 1, type: DamageType = 'physique', skill = false, trait = false, jet = false): { dmg: number; crit: boolean } {
  const own = g.state.player.derived, d = skill ? skillStats(g) : own, m = (g.hand === 2 && own.off) || own, [lo, hi] = skill ? hitRange(g, 1, type, false, trait, jet) : [m.minDmg, m.maxDmg]; let n = g.rng.range(lo, hi);
  n *= 1 + elem(g, type, d) / 100; if (g.caveDef()?.donjon) n *= 1 + (skill ? asIntact(g, () => ownBonus(g, 'donjon')) : ownBonus(g, 'donjon')) / 100; const crit = g.rng.chance(d.critPct / 100); return { dmg: n * mult * (crit ? 1 + d.critDmgPct / 100 : 1), crit };
}
const steal = (g: Sim, n: number) => { const l = g.state.player.derived.lifestealPct; if (l > 0) g.healPlayer((n * l) / 100, true); };
/** Part de pratique selon l'écart de niveau ; sans adversaire, gain de base. */
const rival = (g: Sim, c: Cr | null | undefined) => (c ? rivalFactor(c.level, g.state.player.level) : 1);
/** Adversaire visé par une compétence : le plus proche du curseur, à 12 m au plus du joueur. */
const aimedFoe = (g: Sim): Cr | null => { let b: Cr | null = null, bd = 1e9; const p = g.state.player; for (const c of foes(g)) { if (Math.hypot(c.x - p.x, c.y - p.y) > 12) continue; const d = Math.hypot(c.x - g.aim.x, c.y - g.aim.y); if (d < bd) { bd = d; b = c; } } return b; };
const foes = (g: Sim): Cr[] => (g.avant ? [...rivaux(g), ...(g.state.map.creatures as Cr[]).filter(c => c.ally && c.hp > 0 && g.adverse(c))] : (g.state.map.creatures as Cr[]).filter(c => !c.ally && c.hp > 0));
/** Coup de base d'une main. La main 2 a sa propre cadence et ne récolte pas. */
export function playerAttack(g: Sim, aimX: number, aimY: number, hand: 1 | 2 = 1) {
  if (hand === 2 && !offWeapon(g)) return; g.hand = hand; try { strike(g, aimX, aimY, hand); } finally { g.hand = 1; }
}
function strike(g: Sim, aimX: number, aimY: number, hand: 1 | 2) {
  const p = g.state.player, rest = (n: number) => { if (hand === 2) p.atkCd2 = n; else p.atkCd = n; }; if ((hand === 2 ? p.atkCd2 ?? 0 : p.atkCd) > 0 || p.blocking || p.dodgeT > 0 || has(p, 'etourdi')) return;
  const hd = p.held ? g.content.items[p.held] : undefined;
  const { w, stack } = activeWeapon(g), aim = Math.atan2(aimY - p.y, aimX - p.x), list = foes(g); p.dir = aim; const front = hand === 2 ? null : frontNode(g, aimX, aimY, 1.75), onNode = front ? Math.hypot(front.x + 0.5 - aimX, front.y + 0.5 - aimY) : 9; // viser une ressource à portée, c'est vouloir la récolter
  const target = list.some(c => { const d = Math.hypot(c.x - p.x, c.y - p.y), e = defOf(g, c); const a = angDiff(Math.atan2(c.y - p.y, c.x - p.x), aim); return w.style === 'melee' ? d < w.range + hitR(e) + 0.5 && a < 1.2 : Math.hypot(c.x - aimX, c.y - aimY) < (c.aiState === 'chase' ? 1.3 : Math.min(1.3, onNode)) || (d < Math.min(9, w.range) && a < 0.45 && (c.aiState === 'chase' || (e.ai !== 'fuyard' && e.ai !== 'neutre'))); });
  const nd = target ? null : front;
  if (nd && (w.style === 'melee' || hd?.tool || Math.hypot(nd.x + 0.5 - aimX, nd.y + 0.5 - aimY) < 1.1)) { hitNode(g, nd); return; }
  const st = w.style === 'tir' ? 5 : w.style === 'magie' ? 4 : 5 + (w.twoHanded ? 3 : 0); const weak = p.stamina < st ? 0.55 : 1;
  if (w.style !== 'melee') {
    const r = rollHit(g, 1, w.dmgType ?? 'physique'), sp = w.projectileSpeed ?? 14; shoot(g, p.x, p.y, aim, sp, w.range, r.dmg * weak, w.dmgType ?? 'physique', 'joueur', { crit: r.crit, status: w.status, basic: true, aoe: w.aoe, use: stack ?? undefined }); countCombo(g, aimX, aimY); if (w.style !== 'tir') /* arcs et arbalètes tirent sans bruit, seul l'impact s'entend */ g.sfx(w.dmgType === 'givre' ? 'frost' : w.dmgType === 'sacre' ? 'holy' : 'fire');
  } else {
    let any = false, first: { c: Cr; dmg: number } | null = null as { c: Cr; dmg: number } | null; const arc = ((w.arc ?? 90) * Math.PI) / 360; g.sfx('swing'); g.emit({ type: 'fx', kind: 'slash', x: p.x, y: p.y, r: w.range, dir: aim });
    for (const c of list) { const e = defOf(g, c), d = Math.hypot(c.x - p.x, c.y - p.y); if (d > w.range + hitR(e) || (d > 0.7 && angDiff(Math.atan2(c.y - p.y, c.x - p.x), aim) > arc + 0.2) || !g.ix.clear(p.x, p.y, c.x, c.y, false)) continue; if (w.shred) c.shred = { pct: Math.max(w.shred, c.shred && c.shred.t > g.clock ? c.shred.pct : 0), t: g.clock + 6 }; for (let k = 1; k < (w.hits ?? 1); k++) { const r2 = rollHit(g, 1, w.dmgType ?? 'physique'); steal(g, hurtCreature(g, c, { dmg: r2.dmg * weak, crit: r2.crit, type: w.dmgType ?? 'physique', player: true, arme: true })); } const r = rollHit(g, 1, w.dmgType ?? 'physique'); steal(g, hurtCreature(g, c, { dmg: r.dmg * weak, crit: r.crit, type: w.dmgType ?? 'physique', status: w.status, knock: 0.18, player: true, arme: true })); if (!any) first = { c, dmg: r.dmg * weak }; any = true; }
    if (any) { g.sfx('hit'); wear(g, stack); gainProf(g, 'melee', 2.5 * rival(g, first?.c)); if (first) { onWeaponHit(g, first.c, first.dmg); countCombo(g, first.c.x, first.c.y); } }
  }
  p.stamina = Math.max(0, p.stamina - st); rest((hand === 2 ? p.derived.off : p.derived)!.atkInterval); if (hand === 1) p.atkCd2 = Math.max(p.atkCd2 ?? 0, 0.16); else p.atkCd = Math.max(p.atkCd, 0.16); p.swing = hand; p.anim = 'attack'; p.animT = 0;
}

/** Attaque secondaire d'une arme de magie à deux mains : un coup physique, avec les bonus de l'arme. Même cadence que le trait, et pas de récolte. */
export function bashAttack(g: Sim, aimX: number, aimY: number) {
  const p = g.state.player, { w, stack } = activeWeapon(g, 1), b = w.bash; if (!b || p.atkCd > 0 || p.blocking || p.dodgeT > 0 || has(p, 'etourdi')) return;
  const aim = Math.atan2(aimY - p.y, aimX - p.x), weak = p.stamina < 8 ? 0.55 : 1; let first: { c: Cr; dmg: number } | null = null as { c: Cr; dmg: number } | null; p.dir = aim; g.sfx('swing'); g.emit({ type: 'fx', kind: 'slash', x: p.x, y: p.y, r: b.range, dir: aim });
  for (const c of foes(g)) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d > b.range + hitR(defOf(g, c)) || (d > 0.7 && angDiff(Math.atan2(c.y - p.y, c.x - p.x), aim) > (b.arc * Math.PI) / 360 + 0.2) || !g.ix.clear(p.x, p.y, c.x, c.y, false)) continue; const r = rollHit(g, b.mult * weak); steal(g, hurtCreature(g, c, { ...r, type: 'physique', knock: b.knock, player: true, arme: true })); first ??= { c, dmg: r.dmg }; }
  if (first) { g.sfx('hit'); wear(g, stack); gainProf(g, 'melee', 2.5 * rival(g, first.c)); onWeaponHit(g, first.c, first.dmg); countCombo(g, first.c.x, first.c.y); }
  p.stamina = Math.max(0, p.stamina - 8); p.atkCd = p.derived.atkInterval; p.swing = 2; p.anim = 'attack'; p.animT = 0;
}

// ---------- Projectiles ----------
const KIND: Record<DamageType, Pr['kind']> = { physique: 'arrow', feu: 'fire', givre: 'frost', poison: 'poison', sacre: 'holy' };
export function shoot(g: Sim, x: number, y: number, a: number, speed: number, range: number, dmg: number, type: DamageType, from: 'joueur' | 'ennemi', o: { crit?: boolean; status?: Statuses; pierce?: boolean; aoe?: number; ally?: boolean; src?: string; use?: ItemStack; basic?: boolean; trait?: true; lance?: Pr['lance']; own?: number; soin?: number } = {}) {
  const pr: Pr = { pid: g.nextId(), x: x + Math.cos(a) * 0.45, y: y + Math.sin(a) * 0.45, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, life: (range + 1) / speed, from, kind: KIND[type], r: o.aoe ? 0.28 : 0.16, dmg, type, ...(from === 'joueur' ? { own: g.slot } : {}), ...o }; g.state.map.projectiles.push(pr);
}
export function updateProjectiles(g0: Sim, dt: number) {
  const m = g0.state.map; if (!m.projectiles.length) return; let g = g0, list = foes(g0); const cibles = new Map<Sim, Cr[]>(), allies = m.creatures.filter(c => c.ally && c.hp > 0) as Cr[], guards = guardsUp(g0);
  const use = (q: Pr) => { if (!q.use) return; if (g.slot === (q.own ?? 0)) wear(g, q.use, 0.5); q.use = undefined; }; // un tir n'use l'arme qui l'a lancé que s'il touche, et une seule fois
  const boom = (q: Pr) => { if (!q.aoe) return; g.emit({ type: 'fx', kind: 'explosion', x: q.x, y: q.y, r: q.aoe, dmgType: q.type }); g.sfx(q.type === 'givre' ? 'frost' : q.type === 'sacre' ? 'holy' : 'fire'); for (const c of list) if (c.hp > 0 && Math.hypot(c.x - q.x, c.y - q.y) < q.aoe + 0.3) { use(q); hurtCreature(g, c, { dmg: q.dmg, crit: q.crit, type: q.type, status: q.status, from: q, player: !q.ally, arme: q.basic, domain: q.ally }); } };
  for (const q of m.projectiles as Pr[]) {
    g = (q.from === 'joueur' && g0.peers.find(o => o.slot === q.own && o.state.map === m)) || g0; if (q.from === 'joueur') { list = cibles.get(g) ?? foes(g); cibles.set(g, list); } // un trait appartient à qui l'a tiré
    const n = Math.max(1, Math.ceil((Math.hypot(q.vx, q.vy) * dt) / 0.3));
    for (let k = 0; k < n && q.life > 0; k++) {
      q.x += (q.vx * dt) / n; q.y += (q.vy * dt) / n; q.life -= dt / n; const tx = Math.floor(q.x), ty = Math.floor(q.y);
      if (!g.ix.inside(tx, ty) || (g.ix.box(tx, ty, 'creature') && m.tiles[ty * m.w + tx] !== 1 && m.tiles[ty * m.w + tx] !== 18)) { boom(q); q.life = 0; const s = g.ix.inside(tx, ty) && q.from === 'ennemi' ? g.ix.structAt(tx, ty) : null; if (s) g.damageStruct(s, q.dmg * 0.4); else if (q.from === 'ennemi') { const a = altarAt(g, tx, ty); if (a) damageAltar(g, a, q.dmg); } break; }
      if (q.soin) { const o = here(g0).find(o => o !== g && !g.hostile(o) && Math.hypot(o.state.player.x - q.x, o.state.player.y - q.y) < 0.45 + q.r); if (o) { use(q); q.life = 0; soigne(g, o, o.state.player.hpMax * q.soin); } continue; } // flèche de soin : elle traverse les adversaires
      if (q.from === 'joueur') { for (const c of list) { if (c.hp <= 0 || q.hit?.includes(c.eid)) continue; const e = defOf(g, c); if (q.ally && e.ai === 'fuyard') continue; /* la flèche d'un garde passe à côté du gibier */ if (Math.hypot(c.x - q.x, c.y - q.y) > hitR(e) + q.r + 0.08) continue; use(q); if (q.aoe) { boom(q); if (q.basic && !q.ally) onWeaponHit(g, c, q.dmg); } else { const v = hurtCreature(g, c, { dmg: q.dmg, crit: q.crit, type: q.type, status: q.status, knock: 0.1, from: q, player: !q.ally, arme: q.basic, domain: q.ally }); if (!q.ally) { steal(g, v); if (q.basic) onWeaponHit(g, c, q.dmg); } g.sfx('hit'); } if (!q.ally) gainProf(g, q.type === 'physique' || q.kind === 'arrow' || q.trait ? 'tir' : 'magie', 3 * rival(g, c)); if (q.pierce) (q.hit ??= []).push(c.eid); else { q.life = 0; break; } } }
      else { const o = nearest(here(g0), q.x, q.y), p = o?.state.player; if (o && p && Math.hypot(p.x - q.x, p.y - q.y) < 0.36 + q.r) { if (p.dodgeT <= 0) { hurtPlayer(o, q.dmg, q.type, { x: q.x - q.vx * 0.1, y: q.y - q.vy * 0.1 }, statusList(q.status)[0]); q.life = 0; } } else { for (const c of allies) if (Math.hypot(c.x - q.x, c.y - q.y) < 0.6) { hurtCreature(g, c, { dmg: q.dmg, type: q.type, from: q }); q.life = 0; break; } if (q.life > 0) for (const v of guards) if (Math.hypot(v.x - q.x, v.y - q.y) < 0.36 + q.r) { hurtGuard(g, v, q.dmg, q.type, null, statusList(q.status)[0]); q.life = 0; break; } } }
    }
    if (q.life <= 0 && q.life > -1 && q.aoe && q.from === 'joueur' && !q.hit) q.hit = [];
  }
  m.projectiles = m.projectiles.filter(q => q.life > 0);
}

// ---------- Munitions élémentaires ----------
/** Main qui peut tirer cette munition, 0 si aucune : il faut une arme en état du même calibre. */
export const shotHand = (g: Sim, id: string): 0 | 1 | 2 => { const a = g.content.items[id]?.shot?.ammo; return !a ? 0 : activeWeapon(g, 1).w.ammo === a ? 1 : offWeapon(g)?.w.ammo === a ? 2 : 0; };
/** Tire une flèche ou un carreau élémentaire vers le point visé, comme un sort. Seul un tir réussi consomme la munition. */
export function fireShot(g: Sim, id: string): Result {
  const p = g.state.player, d = g.content.items[id], s = d?.shot; if (!s) return g.fail('Munition inconnue.'); if (g.state.over) return g.fail('Tu es à terre.'); if (has(p, 'etourdi')) return g.fail('Tu es étourdi.');
  const hand = shotHand(g, id); if (!hand) return g.fail(`${d.name} : il te faut ${s.ammo === 'fleche' ? 'un arc' : 'une arbalète ou un pistolet-arbalète'} en main, en état.`); const cd = p.cooldowns.munition ?? 0; if (cd > 0) return g.fail(`${d.name} : encore ${cd.toFixed(1)} s.`); if (!takeFrom(p.inv, id, 1)) return g.fail(`Tu n'as plus : ${d.name}.`);
  g.hand = hand; try {
    const { w, stack } = activeWeapon(g), a = Math.atan2(g.aim.y - p.y, g.aim.x - p.x), r = rollHit(g, s.mult, s.dmgType, true, true);
    shoot(g, p.x, p.y, a, w.projectileSpeed ?? 16, w.range, s.soin ? 0 : r.dmg, s.dmgType, 'joueur', { crit: r.crit, status: donjonSts(g, s.status), aoe: s.aoe, pierce: s.pierce, trait: true, use: stack ?? undefined, ...(s.soin ? { soin: s.soin / 100 } : {}) }); if (!s.soin) luckyArrow(g, g.aim.x, g.aim.y); gainProf(g, 'tir', 4 * rival(g, aimedFoe(g)));
    p.cooldowns.munition = SHOT_CD; p.dir = a; p.anim = 'attack'; p.animT = 0; p.swing = hand; p.atkCd = Math.max(p.atkCd, 0.3); p.atkCd2 = Math.max(p.atkCd2 ?? 0, 0.3);
  } finally { g.hand = 1; } g.invChanged(); return { ok: true };
}

// ---------- Compétences actives ----------
export const castSkill = (g: Sim, id: string): Result => withSkill(g, g.content.skills[id], () => cast(g, id));
/** Calcule avec la main qui sert cette compétence : la fiche montre ce que le lancer fera. */
export function withSkill<T>(g: Sim, s: SkillDef | undefined, fn: () => T): T { g.hand = s ? handFor(g, s) : 1; try { return fn(); } finally { g.hand = 1; } }
/** Une arme de tir dans l'une ou l'autre main, même usée. */
export const canShoot = (g: Sim): boolean => asIntact(g, () => activeWeapon(g, 1).w.style === 'tir' || offWeapon(g)?.w.style === 'tir');
/** Main qui sert une compétence : celle qui tient l'arme de l'arbre, ou le tireur si elle demande un tir. */
const handFor = (g: Sim, s: SkillDef): 1 | 2 => (isWeaponTree(g.content, s.tree) && s.tree !== 'bouclier' ? handOf(g, s.tree) === 2 : s.style && asIntact(g, () => activeWeapon(g, 1).w.style !== s.style && offWeapon(g)?.w.style === s.style)) ? 2 : 1;
function cast(g: Sim, id: string): Result {
  const p = g.state.player, s: SkillDef | undefined = g.content.skills[id], r = p.skills[id] ?? 0; if (!s || (!s.effect && s.kind !== 'aura')) return g.fail('Compétence inconnue.'); if (r <= 0) return g.fail('Compétence non apprise.');
  if (!treeActive(g, s)) return g.fail(`${s.name} demande cette arme en main : ${g.content.weapons[s.tree as 'epee'].name.toLowerCase()}.`); const { w } = asIntact(g, () => activeWeapon(g)); if (s.style && w.style !== s.style) return g.fail(`${s.name} demande un arc, une arbalète ou un pistolet-arbalète.`); if (s.shield && !asIntact(g, () => shieldOf(g))) return g.fail(`${s.name} demande un bouclier.`);
  if (g.state.over) return g.fail('Tu es à terre.'); if (has(p, 'etourdi')) return g.fail('Tu es étourdi.'); const cd = p.cooldowns[s.id] ?? 0; if (cd > 0) return g.fail(`${s.name} : encore ${cd.toFixed(1)} s.`); const need = resolved(g, s); if (need.mana > p.mana) return g.fail('Pas assez de mana.'); if (need.stamina > p.stamina) return g.fail('Pas assez d\'endurance.');
  if (s.kind === 'aura') { p.cooldowns[s.id] = 0.5; return toggleAura(g, s); }
  const q = resolved(g, s), e = q.effect!, a = Math.atan2(g.aim.y - p.y, g.aim.x - p.x);
  p.mana -= q.mana; p.stamina -= q.stamina; p.cooldowns[s.id] = q.cooldown * (1 - p.derived.cdrPct / 100); p.dir = a; p.anim = 'attack'; p.animT = 0; p.swing = g.hand; p.atkCd = Math.max(p.atkCd, 0.3); p.atkCd2 = Math.max(p.atkCd2 ?? 0, 0.3); gainProf(g, q.mana ? 'magie' : w.style === 'tir' ? 'tir' : 'melee', 4 * rival(g, aimedFoe(g)));
  runEffect(g, s, e, r, g.aim.x, g.aim.y); g.changed(); return { ok: true };
}
/** Bienfaits que l'on peut poser sur un allié visé ; les autres ne valent que pour soi. */
const ALLIE = new Set(['benediction']);
/** Rend de la vie à un joueur. Soigner qui se bat, c'est se battre : l'expérience en tient compte. */
function soigne(g: Sim, o: Sim, n: number) { o.healPlayer(n); if (o === g) return; g.soins.set(o.slot, g.clock); const p = o.state.player; g.emit({ type: 'fx', kind: 'heal', x: p.x, y: p.y, r: 1.2 }); o.sfx('holy'); }
/** Bruit d'un coup ou d'un sort selon ses dégâts. */
export const sonDe = (t: DamageType): SfxId => (t === 'feu' ? 'fire' : t === 'givre' ? 'frost' : t === 'sacre' ? 'holy' : 'swing');
/** Exécute l'effet d'une compétence, lancée ou déclenchée, vers le point visé. Elle n'use jamais l'arme. */
function runEffect(g: Sim, s: SkillDef | null, e: ActiveEffect, r: number, ax: number, ay: number) {
  const p = g.state.player, a = Math.atan2(ay - p.y, ax - p.x), k = 'mult' in e ? e.mult + e.multPerRank * (r - 1) : 1, { w } = activeWeapon(g), muet = s?.style === 'tir' || (e.type === 'projectile' && (w.style === 'tir' || e.dmgType === 'physique')) /* tirs, lames et hachettes lancées : seul l'impact s'entend */;
  if ('status' in e && e.status) e = { ...e, status: donjonSts(g, e.status) }; if (s?.style === 'tir' || (e.type === 'projectile' && e.dmgType === 'physique' && !s?.jet)) luckyArrow(g, ax, ay); // des flèches, pas une boule de feu ni un couteau lancés arc en main
  const snd = (t: DamageType) => muet || g.sfx(sonDe(t));
  switch (e.type) {
    case 'melee': { const full = e.arc >= 300, rng = e.range; snd(e.dmgType); g.emit({ type: 'fx', kind: full ? 'whirl' : 'slash', x: p.x, y: p.y, r: rng, dir: a, dmgType: e.dmgType }); for (const c of foes(g)) { const d = Math.hypot(c.x - p.x, c.y - p.y); if (d > rng + hitR(defOf(g, c)) || (!full && d > 0.7 && angDiff(Math.atan2(c.y - p.y, c.x - p.x), a) > (e.arc * Math.PI) / 360 + 0.2) || !g.ix.clear(p.x, p.y, c.x, c.y, false)) continue; const h = rollHit(g, k, e.dmgType, true); steal(g, hurtCreature(g, c, { ...h, type: e.dmgType, status: e.status, knock: e.knockback ?? 0.2, player: true })); } break; }
    case 'projectile': { snd(e.dmgType); const n = e.count, sp = (e.spread * Math.PI) / 180; for (let i = 0; i < n; i++) { const h = rollHit(g, k, e.dmgType, true, false, s?.jet); shoot(g, p.x, p.y, a + (n > 1 ? (i / (n - 1) - 0.5) * sp : 0), e.speed, e.range, h.dmg, e.dmgType, 'joueur', { crit: h.crit, status: e.status, pierce: e.pierce, aoe: e.aoe, ...(s?.lance ? { lance: s.lance } : {}) }); } break; }
    case 'aoe': { let x = p.x, y = p.y; if (e.at === 'cursor') { const d = Math.min(e.range, Math.hypot(ax - p.x, ay - p.y)); x += Math.cos(a) * d; y += Math.sin(a) * d; } snd(e.dmgType); const z = { x, y, r: e.radius, k, type: e.dmgType, status: e.status, left: Math.max(1, e.ticks ?? 1), t: 0, self: e.at === 'self', hand: g.hand }; g.zones.push(z); break; }
    case 'heal': { const o = aimedAlly(g) ?? g, q = o.state.player; soigne(g, o, ((q.hpMax * (e.pct + e.pctPerRank * (r - 1))) / 100) * (1 + skillStats(g).soinPct / 100)); g.sfx('holy'); g.emit({ type: 'fx', kind: 'heal', x: q.x, y: q.y, r: 1.2 }); break; }
    case 'buff': { const mods = { ...e.mods }; for (const m in e.modsPerRank) mods[m as 'str'] = (mods[m as 'str'] ?? 0) + (e.modsPerRank[m as 'str'] ?? 0) * (r - 1); const o = (s && ALLIE.has(s.id) && aimedAlly(g)) || g; const b: Buff = { name: e.name, t: e.duration, duration: e.duration, mods, ...(e.allies ? { or: true } : {}) }; o.addBuff(b); if (e.allies) partager(g, b, e.allies); g.sfx(s?.mana ? 'holy' : !s || s.kind === 'declenche' ? 'swing' : 'horn'); g.emit({ type: 'fx', kind: e.allies || s?.icon.shape === 'shout' ? 'shout' : 'buff', x: o.state.player.x, y: o.state.player.y, r: e.allies ?? 1.6 }); break; }
    case 'dash': { const x0 = p.x, y0 = p.y; p.dodgeT = Math.max(p.dodgeT, 0.25); g.ix.move(p, Math.cos(a) * e.distance, Math.sin(a) * e.distance, 0.3, 'joueur'); g.emit({ type: 'fx', kind: 'dash', x: x0, y: y0, r: e.distance, dir: a, dmgType: e.dmgType }); snd(e.dmgType); const dx = p.x - x0, dy = p.y - y0, L2 = dx * dx + dy * dy || 1; for (const c of foes(g)) { const t = Math.max(0, Math.min(1, ((c.x - x0) * dx + (c.y - y0) * dy) / L2)); if (Math.hypot(c.x - x0 - dx * t, c.y - y0 - dy * t) < 0.9 + hitR(defOf(g, c))) hurtCreature(g, c, { ...rollHit(g, k, e.dmgType, true), type: e.dmgType, status: e.status, knock: 0.4, player: true }); } break; }
    case 'summon': { const m = g.state.map; m.creatures = (m.creatures as Cr[]).filter(c => !(c.ally && c.def === e.enemy && (c.own ?? 0) === g.slot)); for (let i = 0; i < e.count; i++) { const f = g.ix.nearestFree(p.x + Math.cos(a + i) * 1.3, p.y + Math.sin(a + i) * 1.3, 'creature', 4); const c = g.spawn(e.enemy, f.x, f.y, summonLevel(g.content, e.enemy, p.level, r)); if (c) { const f = 1 + ((e.power ?? 0) + skillStats(g).invocPct) / 100; c.ally = true; c.own = g.slot; c.life = e.duration; c.aiState = 'follow'; c.boost = f; c.hp = c.hpMax = Math.round(c.hpMax * f); } } g.sfx('holy'); g.emit({ type: 'fx', kind: 'summon', x: p.x, y: p.y, r: 1.5 }); break; }
  }
}
export interface Zone { x: number; y: number; r: number; k: number; type: DamageType; status?: Statuses; left: number; t: number; self: boolean; hand: 1 | 2 }
export function updateZones(g: Sim, dt: number) {
  for (const z of g.zones) { z.t -= dt; if (z.t > 0) continue; z.t = 1; z.left--; g.hand = z.hand; if (z.self) { z.x = g.state.player.x; z.y = g.state.player.y; } g.emit({ type: 'fx', kind: 'explosion', x: z.x, y: z.y, r: z.r, dmgType: z.type }); for (const c of foes(g)) if (Math.hypot(c.x - z.x, c.y - z.y) < z.r + hitR(defOf(g, c)) * 0.7) steal(g, hurtCreature(g, c, { ...rollHit(g, z.k, z.type, true), type: z.type, status: z.status, player: true })); g.hand = 1; }
  g.zones = g.zones.filter(z => z.left > 0);
}

/** Dégâts sur la durée. Affichés une fois par seconde environ. */
export function tickStatuses(g: Sim, dt: number, second: boolean) {
  const p = g.state.player, d = p.derived;
  for (const s of p.statuses) { s.t -= dt; if (s.dps > 0 && !g.state.over) { g.touche = g.clock; const res = s.id === 'brulure' ? d.resFeu : s.id === 'poison' ? d.resPoison : 0, n = s.dps * multiplier(res); hurtRaw(g, n * dt, s.id); if (second && !g.state.over) g.emit({ type: 'damage', x: p.x, y: p.y, amount: Math.max(1, Math.round(n)), crit: false, on: 'joueur', dmgType: DOT[s.id] }); } }
  if (p.statuses.some(s => s.t <= 0)) p.statuses = p.statuses.filter(s => s.t > 0);
}
/** Les mêmes, sur les créatures d'une carte : au compte du dernier joueur qui les a blessées. */
export function tickFoes(g0: Sim, dt: number, second: boolean) {
  for (const c of g0.state.map.creatures as Cr[]) { if (!c.statuses.length || c.hp <= 0) continue; const g = auteur(g0, c), sp = skillStats(g); for (const s of c.statuses) { s.t -= dt; if (s.dps > 0 && c.hp > 0) { const n = s.dps * (1 + (g.state.player.level - 1) * DOT_LEVEL) * (1 + (s.id === 'brulure' ? sp.feuPct : s.id === 'poison' ? sp.poisonPct : s.id === 'saignement' ? (sp.meleePct + sp.rangedPct) * 0.3 : 0) / 100) * passes(resist(g.content.enemies[c.def], DOT[s.id], c.level), sp.penMagPct) * tensTaken(c.k?.tens); c.hp -= n * dt; if (second) g.emit({ type: 'damage', x: c.x, y: c.y, amount: Math.max(1, Math.round(n)), crit: false, on: 'ennemi', dmgType: DOT[s.id] }); if (c.hp <= 0) killCreature(g, c, true); } } c.statuses = c.statuses.filter(s => s.t > 0); }
}
