/** Cœur de la simulation : état, boucle, interactions, changement de carte. Implémente IGame sans DOM. */
import { ALLY_DMG, foeDmg, foeHp, mode } from '../core/balance';
import { openCells } from './dynamite';
import type { SortKey } from '../core/tri';
import type { BannerLook } from '../core/banner';
import type { TreeId, MapState, AttrKey, BiomeId, CaveDef, Content, Derived, EnemyDef, EquipSlot, GameEvent, GameState, IGame, InputState, InteractTarget, ItemStack, NewGameOpts, NodeState, NpcDef, PlayerState, ProfId, QuestDef, RecipeDef, Result, SeasonId, SfxId, SpriteLook, StationId, StructState, Buff } from '../core/types';
import { T } from '../core/types';
import { Rng } from './rng';
import { Flow, MapIndex, type Cr, type Dr, type Npc } from './grid';
import { BIOMES, GEN, generateWorld } from './worldgen';
import { generateCave } from './cavegen';
import { adapt, bossMight, extraFoes, groupLevel, groupMight, instanceGap, instanceRef, tensHp, tensOf, topGap } from '../core/scaling';
import { generateDungeon } from './dungeongen';
import * as St from './stats';
import * as Sc from './score';
import * as Inv from './inventory';
import * as Cf from './craft';
import * as Bd from './build';
import * as Bn from './banner';
import * as Bl from './bells';
import * as Cb from './combat';
import * as Ai from './ai';
import * as Sv from './survival';
import * as Np from './npc';
import * as Rc from './recycle';
import * as Qu from './quests';
import * as Dl from './doleances';
import * as Ou from './ouvrage';
import { poser } from '../core/bonus';
import { eclatDe, rayonner } from './partage';
import { updatePriests } from './priest';
import * as Vi from './villagers';
import * as Gu from './guards';
import * as Po from './posts';
import * as Or from './orders';
import * as Rd from './raid';
import { domainAltar } from './autel';
import * as Pg from './progress';
import * as Gd from './guide';
import * as Gt from './gates';
import * as Br from './bar';
import * as Ar from './arene';
import { BAR, GUARD_SLOTS, ROLL, type FuseKeep, type GuardSlot, type WornSlot, type ToolKind, type BarSlot, type DamageType, type SkillDef, type SpecId, type WeaponFam } from '../core/types';
import { ENTRY, LOGIS_NAME, LOGIS_PLAN, makeLogis, shrinkLogis } from './logis';
import { localize, words } from './words';
import { SAVE_VERSION, newId, type Sejour, applyDeltas, nodeDeltas, packBits, parse, serialize, unpackBits, type NodeDelta } from './save';

interface CaveMemo { day: number; nodes: NodeDelta[]; dead: number[]; drops: Dr[]; explored: string }
export interface Priv { next: number; removed: number[]; mined?: number[] /* cases de montagne ouvertes à la dynamite ; absent : sauvegarde d'avant */; boards: Record<string, { day: number; defs: QuestDef[] }>; caves: Record<string, CaveMemo>; cave: { id: string; floor: number; level?: number /* fixé à l'entrée */ } | null }
export const CAVE_RESET = 3, BOSS_RESET = 6; // jours
const NO_INPUT: InputState = { mx: 0, my: 0, aimX: NaN, aimY: NaN, attack: false, sprint: false, block: false, dodge: false };
const fin = (v: number, d = 0) => (Number.isFinite(v) ? v : d);
type Stroller = Parameters<typeof Vi.stroll>[2];

export class Sim implements IGame {
  state!: GameState; rng: Rng; ix!: MapIndex; wix!: MapIndex; lix!: MapIndex; biomes!: Uint8Array;
  priv: Priv = { next: 1, removed: [], mined: [], boards: {}, caves: {}, cave: null };
  /** Identités : le personnage et le monde se sauvent à part, voir docs.ts. */ ids = { perso: newId(), monde: newId() }; monde = ''; /** Ce que le personnage a laissé dans ses autres mondes. */ sejours: Record<string, Sejour> = {}; /** Où il se tenait en entrant dans son logis. */ out: { x: number; y: number } | null = null; /** Combat en cours dans l'arène, jamais sauvegardé. */ arena: Ar.Arena | null = null;
  aim = { x: 0, y: 0 }; clock = 0; /** Main qui agit en ce moment. */ hand: 1 | 2 = 1; /** Compétences des armes portées au dernier calcul, voir syncGrip. */ grip?: string; dirtyStats = false; flowDirty = true; zones: Cb.Zone[] = []; towerCd = new Map<number, number>(); warned: Partial<Record<string, number>> = {}; hitNodes = new Set<NodeState>();
  private subs = new Set<(e: GameEvent) => void>(); private inside = false; private pending = false; private lastToast = new Map<string, number>(); private rec = new Map<string, RecipeDef>();
  private fPlayer = new Flow(false); private fRaid = new Flow(true); private fBase = new Flow(true); private fLoin = new Flow(true, 64); private slow = 0; private sec = 0; private spawnT = 0; private tileKey = -1; private dodgeA = 99; private real = 0; private caveSpawns = 0;
  constructor(public content: Content, seed: number) { this.rng = new Rng(seed ^ 0x5e9e0); for (const r of content.recipes) this.rec.set(r.id, r); }

  // ---------- Événements ----------
  on(fn: (e: GameEvent) => void) { this.subs.add(fn); return () => { this.subs.delete(fn); }; }
  emit(e: GameEvent) { for (const f of this.subs) f(e); }
  sfx(id: SfxId) { this.emit({ type: 'sfx', id }); }
  toast(msg: string, tone: 'info' | 'bon' | 'mauvais' | 'quete', item?: ItemStack) { const key = msg + (item ? this.upgrade(item)?.step ?? '' : ''), t = this.lastToast.get(key); if (t !== undefined && this.real - t < 2.5) return; if (this.lastToast.size > 60) this.lastToast.clear(); this.lastToast.set(key, this.real); this.emit({ type: 'toast', msg, tone, ...(item ? { item } : {}) }); }
  changed() { if (this.inside) this.pending = true; else this.emit({ type: 'changed' }); }
  invChanged() { const p = this.state.player; if (p.held && !(this.content.items[p.held]?.tool ? Object.values(p.tools) : p.inv).some(s => s?.id === p.held)) p.held = null; this.recalc(); Qu.refreshQuests(this); this.changed(); }
  /** Échec d'une action : le message est renvoyé à l'UI ; pendant la boucle il devient un toast. */
  fail(msg: string): { ok: false; msg: string } { if (this.inside) this.toast(msg, 'mauvais'); return { ok: false, msg }; }
  nextId() { return this.priv.next++; }
  recalc() { this.dirtyStats = false; St.recalc(this); }

  // ---------- Horloge ----------
  hour() { return (this.state.time + Sv.START_HOUR) % 24; }
  dayf() { return (this.state.time + Sv.START_HOUR) / 24 + 1; }
  day() { return Math.floor(this.dayf() + 1e-9); }
  season(): SeasonId { return Sv.seasonOf(this.day()); }
  daylight() { const h = this.hour(); if (h < 5 || h >= 21.5) return 0; if (h < 7.5) return (h - 5) / 2.5; if (h > 18.5) return (21.5 - h) / 3; return 1; }
  biomeAt(x: number, y: number): BiomeId { const m = this.state.map; if (m === this.state.logis || this.arena) return 'plaine'; if (m !== this.state.world) return 'montagne'; const i = Math.floor(fin(y)) * m.w + Math.floor(fin(x)); return BIOMES[this.biomes[i] ?? 0] ?? 'plaine'; }
  isSolid(x: number, y: number) { return this.ix.blocked(Math.floor(x), Math.floor(y)); }
  setPaused(p: boolean) { if (this.state.paused !== p) { this.state.paused = p; this.changed(); } }

  // ---------- Champs de poursuite (calculés à la demande) ----------
  private flow(f: Flow) { const x = Math.floor(this.state.player.x), y = Math.floor(this.state.player.y); if (f.tx !== x || f.ty !== y ? f.age > 0.12 : f.age > 1) f.compute(this.ix, x, y); return f; }
  flowPlayer() { return this.flow(this.fPlayer); }
  flowRaid() { return this.flow(this.fRaid); }
  /** Cases d'un autel de quête, dures le temps qu'il est dressé. */ altarTiles = new Set<number>();
  private fAutel = new Flow(false, 40);
  flowAltar(a: { x: number; y: number }) { const f = this.fAutel; if (f.tx !== a.x || f.ty !== a.y || f.age > 2) f.compute(this.wix, a.x, a.y); return f; }
  altarDown(q: import('../core/types').QuestState) { Qu.altarDown(this, q); }
  shootAt(c: Cr, d: EnemyDef, at: { x: number; y: number }, dmg: number) { Cb.shoot(this, c.x, c.y, Math.atan2(at.y - c.y, at.x - c.x), d.projectileSpeed!, d.range + 2, dmg, d.dmgType ?? 'physique', 'ennemi', { src: c.def }); if (d.dmgType && d.dmgType !== 'physique') this.sfx(Cb.sonDe(d.dmgType)); }
  /** Autels de quête, pour le rendu et l'interface : le premier est celui qu'on assiège, s'il y en a un. */
  questAltars() { return Object.values(this.state.quests).filter(q => q.autel && q.status !== 'finie').map(q => ({ ...q.autel!, quest: q.id, held: !!this.state.flags['assaut:' + q.id] })).sort((a, b) => Number(b.held) - Number(a.held)); }
  flowBase(force = false): Flow | null { return this.toBase(this.fBase, 2, force); }
  /** Même but, trois fois plus loin : pour les assaillants partis d'au-delà des lumières. */
  flowFar(force = false): Flow | null { return this.toBase(this.fLoin, 5, force); }
  private toBase(f: Flow, max: number, force: boolean): Flow | null { if (!force && f.age <= max && f.tx >= 0) return f; const b = Rd.baseCenter(this); if (!b) return null; const q = this.wix.nearestFree(b.x, b.y, 'creature', 8); f.compute(this.wix, Math.floor(q.x), Math.floor(q.y)); return f; }

  // ---------- Aides ----------
  recipe(id: string) { return this.rec.get(id); }
  distStruct(s: StructState) { const d = this.content.builds[s.def], p = this.state.player, w = d?.w ?? 1, h = d?.h ?? 1; return Math.hypot(Math.max(s.x - p.x, 0, p.x - s.x - w), Math.max(s.y - p.y, 0, p.y - s.y - h)); }
  damageStruct(s: StructState, n: number) { Bd.damageStruct(this, s, n); }
  healPlayer(n: number, quiet = false) { const p = this.state.player; if (this.state.over || n <= 0) return; const v = Math.min(n, p.hpMax - p.hp); p.hp += v; if (!quiet && v >= 1) this.emit({ type: 'text', x: p.x, y: p.y - 0.8, msg: `+${Math.round(v)}`, color: '#7fd67f' }); }
  /** Une de ses auras sert à un compagnon, jusqu'à cette heure. */ rayonne = 0;
  addBuff(b: Buff) { const p = this.state.player; p.buffs = poser(p.buffs, b); this.recalc(); this.changed(); }
  addRep(place: string, v: number, quiet = false) { const r = this.state.player.rep; r[place] = Math.max(0, Math.min(100, Math.round(((r[place] ?? 0) + v) * 100) / 100)); if (!quiet) this.toast(`Réputation ${Qu.lieu(this.content.settlements.find(s => s.id === place)?.name ?? place, 'à')} : +${v}.`, 'bon'); }
  learnRecipe(id: string) { const p = this.state.player, r = this.recipe(id); if (!r || p.recipes.includes(id)) return; p.recipes.push(id); this.toast(`Recette apprise : ${this.content.items[r.out.id]?.name ?? id}.`, 'bon'); this.sfx('quest'); this.changed(); }
  torchLit() { const p = this.state.player, h = p.held; return Object.values(p.equip).some(s => s && this.content.items[s.id]?.light) || (!!h && !!this.content.items[h]?.light && p.inv.some(s => s?.id === h)); }
  caveDef(): CaveDef | undefined { return this.priv.cave && this.state.map !== this.state.world ? this.content.caves.find(c => c.id === this.priv.cave!.id) : undefined; }
  npcAt(i: number): { ok: true; def: NpcDef; id: string; settlement: string } | { ok: false; msg: string } { const n = this.state.map.npcs[i], p = this.state.player, d = n && this.content.npcs[n.def]; if (!d) return { ok: false, msg: 'Personne à qui parler.' }; if (Math.hypot(n.x - p.x, n.y - p.y) > 6) return { ok: false, msg: `${d.name} est trop loin.` }; return { ok: true, def: d, id: n.def, settlement: n.settlement }; }
  isContract(id: string) { return id.startsWith('contrat:'); }
  contracts(npc: string, place: string): QuestDef[] { const slot = this.day(), b = this.priv.boards[npc]; if (b && b.day === slot) return b.defs; const defs = Qu.refreshBoard(this, npc, place, slot); this.priv.boards[npc] = { day: slot, defs }; return defs; }
  findContract(id: string) { for (const b of Object.values(this.priv.boards)) { const d = b.defs.find(d => d.id === id); if (d) return d; } return undefined; }
  /** Niveaux des compagnons de jeu. Toujours vide : le jeu est solo, mais l'échelle est prête. */ mates: number[] = [];
  levels() { return [this.state.player.level, ...this.mates]; }
  get party() { return 1 + this.mates.length; }
  /** Niveau de l'instance en cours, fixé quand on y entre ; sinon celui qu'elle prendrait maintenant. */
  instanceLevel(def: CaveDef): number { const c = this.priv.cave; return (c?.id === def.id && c.level) || instanceRef(def.min, this.levels()); }
  /** Niveau de référence du lieu : celui de l'instance en cours, sinon celui du groupe. */
  refLevel(): number { const d = this.caveDef(); return d ? this.instanceLevel(d) : Math.round(groupLevel(this.levels())); }
  spawn(def: string, x: number, y: number, level: number, boss = false, adapted = false): Cr | null {
    const d: EnemyDef | undefined = this.content.enemies[def]; if (!d) return null; const k = adapted ? adapt(d, Math.round(level), this.state.map === this.state.world ? 1 : this.party, groupMight(this.levels())) : null, tens = k ? tensOf(this.refLevel()) : 0, chef = k && boss && d.boss ? bossMight(this.refLevel(), d.boss.grand) : null, lv = k ? Math.max(1, Math.round(level)) : Math.max(d.level, Math.round(level)), hp = Math.round(d.hp * (k ? k.hp * tensHp(tens) * (d.family === 'allie' ? 1 : foeHp(d, lv)) * (chef?.hp ?? 1) : 1 + (lv - d.level) * 0.1) * (d.family === 'allie' ? 1 : mode(this.state.difficulty, lv).hp));
    const c: Cr = { eid: this.nextId(), def, level: lv, x, y, vx: 0, vy: 0, dir: this.rng.next() * 6.28, hp, hpMax: hp, statuses: [], anim: 'idle', animT: 0, flash: 0, home: { x, y }, target: null, aiState: 'idle', aiT: this.rng.next() * 3, atkCd: 0.5 }; if (boss) c.boss = true; if (chef) c.chef = chef.dmg; if (k) c.k = { dmg: k.dmg * (d.family === 'allie' ? ALLY_DMG : d.ai === 'boss' ? 1 : foeDmg(lv)) * (chef?.dmg ?? 1), armor: k.armor, gold: k.gold, hp: k.hp, tens }; this.state.map.creatures.push(c); return c;
  }
  alertPack(c: Cr) { const fam = this.content.enemies[c.def]?.family; for (const o of this.state.map.creatures) { const d = this.content.enemies[o.def]; if (o !== c && !o.ally && o.hp > 0 && o.aiState !== 'chase' && d?.family === fam && d.ai !== 'fuyard' && Math.hypot(o.x - c.x, o.y - c.y) < 5) { o.aiState = 'chase'; o.aiT = 0; } } }
  bossDown(c: Cr, d: EnemyDef) { const cave = this.caveDef(); this.state.flags['boss:' + c.def] = true; if (cave && cave.boss === c.def) this.state.flags['bossJour:' + cave.id] = Math.round(this.dayf() * 100) / 100; Qu.questEvent(this, 'boss', c.def); this.toast(`${d.name} est vaincu !`, 'bon'); this.sfx('quest'); }

  // ---------- Boucle ----------
  update(dt: number, input: InputState = NO_INPUT) {
    this.real += Math.max(0, fin(dt)); const s = this.state, p = s.player; if (s.paused || !(dt > 0)) return; dt = Math.min(dt, 0.25); this.inside = true; this.clock += dt;
    try {
      if (s.over) { p.animT += dt; return; }
      this.aim.x = fin(input.aimX, p.x + Math.cos(p.dir)); this.aim.y = fin(input.aimY, p.y + Math.sin(p.dir));
      this.fPlayer.age += dt; this.fRaid.age += dt; this.fBase.age += dt; this.fAutel.age += dt; this.fLoin.age += dt; if (this.flowDirty) { this.flowDirty = false; this.fPlayer.age = this.fRaid.age = this.fBase.age = this.fLoin.age = 99; }
      this.sec += dt; const second = this.sec >= 1; if (second) this.sec -= 1;
      const off = !!St.offWeapon(this), bash = !off && !!St.activeWeapon(this).w.bash; if (input.attack2 && !off && !bash /* une arme à deux mains dont la case 0 est garnie lance sa compétence : l'interface n'envoie alors pas attack2 */) input = { ...input, block: true };
      this.movePlayer(dt, input); if (input.attack2 && bash) Cb.bashAttack(this, this.aim.x, this.aim.y); if (input.attack) Cb.playerAttack(this, this.aim.x, this.aim.y); if (input.attack2 && off) Cb.playerAttack(this, this.aim.x, this.aim.y, 2);
      if (this.note) { this.toast(this.note, 'info'); this.note = ''; }
      Cb.tickStatuses(this, dt, second); if (second && p.auras.length) Cb.pulseAuras(this); if (second) Qu.tickQuests(this); Cb.updateZones(this, dt); Ai.updateCreatures(this, dt); Cb.updateProjectiles(this, dt); Ai.updateTowers(this, dt); if (this.arena && !s.over) Ar.updateArena(this, dt);
      if (s.over) return;
      for (const n of s.map.npcs) { const q = n as Npc; if (Math.abs(q.x - p.x) > 28 || Math.abs(q.y - p.y) > 28) continue; if (Math.hypot(q.x - p.x, q.y - p.y) < 2.2) { q.vx = q.vy = 0; q.anim = 'idle'; q.animT += dt; q.dir = Math.atan2(p.y - q.y, p.x - q.x); } else if (q.wt < 1e6) Vi.stroll(this, this.ix, q as Stroller, { x: q.hx, y: q.hy }, 1.4, dt); }
      if (s.map === s.world) { Vi.updateVillagers(this, dt); updatePriests(this, dt); }
      this.updateDrops(dt); Cf.updateCraft(this, dt); Sv.updateNeeds(this, dt); if (s.over) return;
      for (const nd of this.hitNodes) { nd.hitT += dt; if (nd.hitT > 1) this.hitNodes.delete(nd); } for (const st of s.world.structs) if (st.hitT < 9) st.hitT += dt; if (s.map === s.logis) for (const st of s.map.structs) if (st.hitT < 9) st.hitT += dt;
      let ended = false; for (const b of p.buffs) { b.t -= dt; if (b.t <= 0) ended = true; } if (ended) { p.buffs = p.buffs.filter(b => b.t > 0); this.dirtyStats = true; this.changed(); } p.dore = Math.max(eclatDe(p.buffs), this.rayonne > this.clock ? 1 : 0);
      for (const k in p.cooldowns) if (p.cooldowns[k] > 0) p.cooldowns[k] = Math.max(0, p.cooldowns[k] - dt);
      this.slow += dt; if (this.slow > 0.5) { this.slow = 0; rayonner(this); Sv.warnNeeds(this); Rd.updateRaid(this); Dl.heirs(this); Qu.refreshQuests(this); Qu.tickStory(this); Pg.announce(this); Gt.updateGates(this); if (p.hunger < 26 || p.thirst < 26 || p.warmth < 26) this.dirtyStats = true; }
      if (this.dirtyStats) this.recalc();
      this.spawnT += dt; if (this.spawnT > 1.4) { this.spawnT = 0; Ai.spawnWild(this); }
      Sv.advance(this, dt); this.explore();
    } finally { this.inside = false; if (this.pending) { this.pending = false; this.emit({ type: 'changed' }); } }
  }
  private movePlayer(dt: number, i: InputState) {
    const s = this.state, p = s.player, d = p.derived; p.animT += dt; p.atkCd = Math.max(0, p.atkCd - dt); p.atkCd2 = Math.max(0, (p.atkCd2 ?? 0) - dt); p.dodgeCd = Math.max(0, p.dodgeCd - dt); if (p.flash > 0) p.flash = Math.max(0, p.flash - dt);
    let mx = fin(i.mx), my = fin(i.my); const L = Math.hypot(mx, my); if (L > 1) { mx /= L; my /= L; } const stun = Cb.has(p, 'etourdi'), over = p.weight > d.carry;
    if (this.ix.box(Math.floor(p.x), Math.floor(p.y), 'joueur')) { const f = this.ix.nearestFree(p.x, p.y); p.x = f.x; p.y = f.y; } // secours : jamais coincé
    if (p.dodgeT > 0) { p.dodgeT = Math.max(0, p.dodgeT - dt); if (this.dodgeA < 90) { this.ix.move(p, Math.cos(this.dodgeA) * ROLL.speed * dt, Math.sin(this.dodgeA) * ROLL.speed * dt, 0.3, 'joueur'); if (p.dodgeT <= 0) this.dodgeA = 99; } this.regen(dt, false); return; }
    if (i.dodge && !stun && p.dodgeCd <= 0) {
      if (over) { p.dodgeCd = 0.4; this.emit({ type: 'text', x: p.x, y: p.y - 0.8, msg: 'Trop chargé', color: '#c9b27a' }); }
      else if (p.stamina < ROLL.cost) { p.dodgeCd = 0.4; this.emit({ type: 'text', x: p.x, y: p.y - 0.8, msg: 'Essoufflé', color: '#c9b27a' }); }
      else { p.stamina -= ROLL.cost; p.dodgeT = ROLL.time; p.dodgeCd = ROLL.time + ROLL.rest; p.anim = 'roll'; p.animT = 0; this.dodgeA = L > 0.1 ? Math.atan2(my, mx) : Math.atan2(this.aim.y - p.y, this.aim.x - p.x); p.dir = this.dodgeA; p.blocking = false; this.emit({ type: 'fx', kind: 'dash', x: p.x, y: p.y, r: 1, dir: this.dodgeA }); this.sfx('swing'); return; }
    }
    p.blocking = i.block && !stun && (!!St.shieldOf(this) || St.activeWeapon(this).w.style === 'melee') && p.stamina > 1; const sprint = i.sprint && L > 0.1 && !p.blocking && !over && p.stamina > 1 && !stun;
    const t = s.map.tiles[Math.floor(p.y) * s.map.w + Math.floor(p.x)]; const v = stun ? 0 : d.moveSpeed * (sprint ? 1.5 : 1) * (p.blocking ? 0.5 : 1) * (Cb.has(p, 'gel') ? 0.6 : 1) * (t === T.WATER ? 0.55 : t === T.PATH || t === T.COBBLE || t === T.BRIDGE ? 1.1 : t === T.MARSH ? 0.85 : 1) * (p.anim === 'attack' && p.animT < 0.2 ? 0.6 : 1);
    p.vx = mx * v; p.vy = my * v; const moving = L > 0.05 && v > 0; if (moving) this.ix.move(p, p.vx * dt, p.vy * dt, 0.3, 'joueur');
    if (p.blocking || i.attack || i.attack2) p.dir = Math.atan2(this.aim.y - p.y, this.aim.x - p.x); else if (moving && !(p.anim === 'attack' && p.animT < 0.3)) p.dir = Math.atan2(my, mx);
    if (!(p.anim === 'attack' && p.animT < 0.35)) { const a = moving ? 'walk' : 'idle'; if (p.anim !== a) { p.anim = a; p.animT = 0; } }
    if (sprint) p.stamina = Math.max(0, p.stamina - 8.5 * dt); this.regen(dt, sprint);
  }
  private regen(dt: number, sprint: boolean) {
    const p = this.state.player, d = p.derived; const busy = p.anim === 'attack' && p.animT < 0.7; if (!sprint) p.stamina = Math.min(d.staMax, p.stamina + d.staRegen * dt * (p.blocking ? 0.25 : busy ? 0.35 : 1)); p.mana = Math.min(d.manaMax, p.mana + d.manaRegen * dt);
    const calm = (this.state.time - Number(this.state.flags.dernierCoup ?? -9)) * Sv.SEC_PER_HOUR > 8; if (p.hp < p.hpMax) p.hp = Math.min(p.hpMax, p.hp + d.hpRegen * dt * (calm ? 2 : 1));
  }

  // ---------- Objets au sol ----------
  private room(it: ItemStack) { const p = this.state.player; return p.inv.includes(null) || Inv.addTo(this, p.inv.map(x => (x ? { ...x } : null)), it, true) < it.qty; }
  private updateDrops(dt: number) {
    const m = this.state.map, p = this.state.player; if (!m.drops.length) return; let rm = false;
    for (const q of [...m.drops] as Dr[]) {
      const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < 40 || q.t < 0) q.t += dt; if (m === this.state.logis) q.t = Math.min(q.t, 899); /* chez soi, rien ne se perd */ if (q.noAuto && d > 2.2) q.noAuto = false; if (q.t > 900 && !q.bag) { rm = true; continue; }
      if (q.bag || q.noAuto || (q.t < 0.35 && q.t > -100)) continue;
      if (d < 1.1) { if (this.pickup(q, true)) { q.t = 1e9; rm = true; } } else if (d < 2) { const v = Math.min(1, dt * 5); q.x += (p.x - q.x) * v; q.y += (p.y - q.y) * v; }
    }
    if (rm) m.drops = (m.drops as Dr[]).filter(q => q.t < 1e8 && (q.t <= 900 || q.bag));
  }
  private pickup(q: Dr, auto: boolean): boolean {
    const p = this.state.player; if (q.bag) { if (auto) return false; const all = q.bag; q.bag = undefined; if (q.gold) p.gold += q.gold; for (const it of all.sort(Inv.byArrival)) Inv.give(this, it, true); this.toast('Tu récupères ton sac.', 'bon'); this.sfx('pickup'); this.invChanged(); return true; }
    if (q.item && Qu.surplus(this, q.item.id, q.item.qty)) return true; // objet d'histoire déjà en poche ou déjà rendu : il disparaît
    if (q.item) { if (!this.room(q.item)) { if (auto) q.t = -0.6; return false; } Inv.give(this, q.item); }
    if (q.gold) { p.gold += q.gold; this.emit({ type: 'text', x: p.x, y: p.y - 0.4, msg: `+${q.gold} denier${q.gold > 1 ? 's' : ''}`, color: '#f0c544' }); this.sfx('coin'); } else this.sfx('pickup'); this.changed(); return true;
  }
  /** Brouillard de carte et découverte des lieux, à chaque changement de tuile. */
  private explore(force = false) {
    const s = this.state, m = s.map, p = s.player, cx = Math.floor(p.x), cy = Math.floor(p.y), key = cy * m.w + cx; if (key === this.tileKey && !force) return; this.tileKey = key; const R = m.dark ? 8 : 13;
    for (let y = -R; y <= R; y++) for (let x = -R; x <= R; x++) { const X = cx + x, Y = cy + y; if (x * x + y * y <= R * R && X >= 0 && Y >= 0 && X < m.w && Y < m.h) m.explored[Y * m.w + X] = 1; }
    if (m === s.world) for (const q of m.places) { const d = Math.max(Math.abs(q.x - p.x), Math.abs(q.y - p.y)); if (q.kind === 'cave') { if (d < 7 && !s.flags['vu:' + q.id]) { s.flags['vu:' + q.id] = true; q.known = true; this.toast(`Entrée découverte : ${q.name}.`, 'info'); St.gainActivity(this, 6); this.emit({ type: 'map' }); } } else if (d < q.r + 1) this.visit(q.id, q.name, q.kind !== 'depart'); }
  }
  private visit(id: string, name: string, tell: boolean) { const s = this.state; if (s.flags['visite:' + id]) return; s.flags['visite:' + id] = true; const q = s.world.places.find(q => q.id === id); if (q) q.known = true; if (tell) { this.toast(`Lieu découvert : ${name}.`, 'bon'); this.sfx('quest'); St.gainActivity(this, 12); this.emit({ type: 'map' }); } Qu.questEvent(this, 'visit', id); }
  /** Message à dire à la première image, une fois l'interface branchée. */ note = '';
  arrive() { this.tileKey = -1; this.zones = []; this.hitNodes.clear(); this.state.map.projectiles = []; this.flowDirty = true; this.fPlayer.tx = this.fRaid.tx = this.fBase.tx = this.fLoin.tx = -1; this.explore(true); Gt.updateGates(this); }

  // ---------- Grottes ----------
  rememberCave() {
    const m = this.state.map; if (!this.priv.cave || m === this.state.world) return; const alive = new Set((m.creatures as Cr[]).filter(q => q.hp > 0 && q.si !== undefined).map(q => q.si!)), dead: number[] = []; for (let i = 0; i < this.caveSpawns; i++) if (!alive.has(i)) dead.push(i);
    const old = this.priv.caves[m.id]; this.priv.caves[m.id] = { day: dead.length && old?.dead.length ? old.day : this.dayf(), nodes: nodeDeltas(this.content, m), dead, drops: m.drops as Dr[], explored: packBits(m.explored) };
  }
  loadCave(def: CaveDef, floor: number, from: 'haut' | 'bas'): void {
    const s = this.state, L = this.instanceLevel(def), g = (def.donjon ? generateDungeon : generateCave)(this.content, s.seed, def, floor), m = g.map, memo = this.priv.caves[m.id]; s.map = m; this.ix = new MapIndex(m, this.content); this.priv.cave = { id: def.id, floor, level: L }; this.caveSpawns = g.spawns.length;
    const fresh = !memo || this.dayf() - memo.day > CAVE_RESET;
    if (memo) { applyDeltas(m, this.ix, memo.nodes); for (const nid of [...this.ix.depleted]) { const n = m.nodes.get(nid)!; if (n.respawnAt! <= this.dayf()) { n.respawnAt = null; n.hp = this.content.nodes[n.def].hp; this.ix.syncNode(n); } } m.drops = memo.drops; for (const o of m.drops) if (this.ix.box(Math.floor(o.x), Math.floor(o.y), 'joueur')) Object.assign(o, this.ix.nearestFree(o.x, o.y)); unpackBits(memo.explored, m.explored); if (fresh) delete this.priv.caves[m.id]; }
    const t = s.flags['bossJour:' + def.id], bossGone = typeof t === 'number' && this.dayf() - t < BOSS_RESET;
    const depth = def.floors > 1 ? (floor - 1) / (def.floors - 1) : 0.5, lvl = (kind: 'commun' | 'gardien' | 'maitre') => Math.max(1, L + instanceGap(kind, L, depth, def.plus, this.rng.next()));
    g.spawns.forEach((q, i) => { if (q.boss ? bossGone : !fresh && memo!.dead.includes(i)) return; const c = this.spawn(q.def, q.x, q.y, lvl(q.boss ? 'maitre' : q.elite ? 'gardien' : 'commun'), q.boss, true); if (c) { c.si = i; if (q.elite) c.elite = true; }
      if (!q.boss && !q.elite && this.party > 1 && this.rng.chance(extraFoes(this.party))) { const f = this.ix.nearestFree(q.x + 0.8, q.y, 'creature'); this.spawn(q.def, f.x, f.y, lvl('commun'), false, true); } });
    const down = m.portals.find(q => q.kind === 'descente'), at = from === 'bas' && down ? down : g.entry, f = this.ix.nearestFree(at.x, at.y + 1); s.player.x = f.x; s.player.y = f.y;
  }
  private usePortal(i: number): Result {
    const s = this.state, q = s.map.portals[i]; if (!q) return this.fail('Aucun passage ici.'); if (this.arena) { this.sfx('open'); this.emit({ type: 'open', panel: 'arene' }); return { ok: true }; } if (s.map === s.logis) return this.leaveLogis(); const def = this.content.caves.find(c => c.id === q.cave); if (!def) return this.fail('Le passage est effondré.');
    if (s.map === s.world) { if (s.raidActive) return this.fail("Pas pendant l'assaut : défends ton domaine !"); if (def.reqItem && !this.count(def.reqItem)) return this.fail(`Il te faut : ${this.content.items[def.reqItem]?.name ?? def.reqItem}.`); this.keepAllies(() => this.loadCave(def, 1, 'haut')); this.visit(def.id, def.name, true); const L = this.instanceLevel(def); const foes = `ennemis de niveau ${Math.max(1, L - 1)} à ${L + Math.min(topGap(L), topGap(L) - 2 + (def.plus ?? 0))}`, low = L > Math.round(groupLevel(this.levels())); this.toast(low ? `${def.name}, niveau ${def.min} au minimum : ${foes}. Tu es niveau ${s.player.level}.` : `${def.name} s'adapte à toi : ${foes}.`, low ? 'mauvais' : 'info'); }
    else if (def.donjon && q.kind === 'descente' && s.map.creatures.some(c => c.elite && c.hp > 0)) return this.fail(`L'escalier est gardé : vaincs d'abord ${this.content.enemies[def.donjon.guard]?.name ?? 'le gardien'}.`);
    else { this.rememberCave(); this.keepAllies(() => (q.kind === 'descente' ? this.loadCave(def, q.floor, 'haut') : q.floor >= 1 ? this.loadCave(def, q.floor, 'bas') : this.exitCave(def.id))); }
    this.arrive(); this.emit({ type: 'map' }); this.sfx('door'); this.changed(); return { ok: true, msg: s.map === s.world ? 'Retour au grand air.' : s.map.name };
  }
  // ---------- Logis ----------
  /** Là où l'on peut bâtir, ranger et produire : dehors, ou chez soi. */
  get atHome() { return this.state.map === this.state.world || this.state.map === this.state.logis; }
  words(t: string) { return words(this.state.world, t); }
  /** Le logis de ce personnage dans ce monde, s'il est debout. */
  myLogis() { return this.state.world.structs.find(s => this.content.builds[s.def]?.home && s.owner?.id === this.ids.perso); }
  logisDoor() { const s = this.myLogis(), d = s && this.content.builds[s.def]; return s && d ? { front: { x: s.x + d.w / 2, y: s.y + d.h + 0.5 }, center: { x: s.x + d.w / 2, y: s.y + d.h / 2 } } : null; }
  private enterLogis(st: StructState): Result {
    const s = this.state, p = s.player; if (s.map !== s.world) return this.fail('Rien à faire ici.'); if (st.owner && st.owner.id !== this.ids.perso) return this.fail(`Ce logis est celui de ${st.owner.name} : la porte ne s'ouvre qu'à sa main.`); if (s.raidActive) return this.fail("Pas pendant l'assaut : défends ton domaine !");
    this.out = { x: p.x, y: p.y }; this.keepAllies(() => { s.map = s.logis; this.ix = this.lix; p.x = ENTRY.x; p.y = ENTRY.y; p.dir = -Math.PI / 2; });
    this.arrive(); this.emit({ type: 'map' }); this.sfx('door'); this.changed(); return { ok: true, msg: `${LOGIS_NAME} de ${p.name}` };
  }
  private leaveLogis(): Result { this.keepAllies(() => this.stepOut()); this.arrive(); this.emit({ type: 'map' }); this.sfx('door'); this.changed(); return { ok: true, msg: 'Retour au grand air.' }; }
  /** Remet le personnage dehors, devant son logis ; à défaut, là d'où il était entré. */
  stepOut() { const s = this.state, p = s.player, at = this.logisDoor()?.front ?? this.out ?? p.respawn; s.map = s.world; this.ix = this.wix; this.out = null; const f = this.wix.nearestFree(at.x, at.y); p.x = f.x; p.y = f.y; p.dir = Math.PI / 2; }
  /** Change de carte ; l'appelant place le joueur puis appelle moved(). */
  enterMap(m: MapState) { const s = this.state; s.map = m; this.ix = m === s.world ? this.wix : m === s.logis ? this.lix : new MapIndex(m, this.content); }
  moved() { this.arrive(); this.emit({ type: 'map' }); this.sfx('door'); this.changed(); }
  keepAllies(go: () => void) { const s = this.state, l = s.map.creatures.filter(c => c.ally && c.hp > 0); s.map.creatures = s.map.creatures.filter(c => !c.ally); go(); for (const c of l) { const f = this.ix.nearestFree(s.player.x, s.player.y, 'creature'); c.x = f.x; c.y = f.y; s.map.creatures.push(c); } }
  private exitCave(id?: string) { const s = this.state; s.map = s.world; this.ix = this.wix; this.priv.cave = null; const q = id && s.world.portals.find(q => q.cave === id); if (q) { const f = this.wix.nearestFree(q.x, q.y + 1.2); s.player.x = f.x; s.player.y = f.y; } }

  // ---------- Mort ----------
  die() {
    const s = this.state, p = s.player; if (s.over) return; s.over = true; p.hp = 0; if (!this.arena) p.deaths++; p.anim = 'dead'; p.animT = 0; p.vx = p.vy = 0; p.statuses = []; p.blocking = false; if (this.arena) { this.sfx('death'); this.emit({ type: 'fx', kind: 'death', x: p.x, y: p.y }); this.emit({ type: 'death' }); this.changed(); return; } /* l'arène ne prend rien */ const bag: ItemStack[] = [];
    p.inv.forEach((it, i) => { if (!it || Br.onBar(p, 'objet', it.id)) return; const c = this.content.items[it.id]?.cat; if (c === 'ressource' || c === 'composant') { bag.push(it); p.inv[i] = null; } });
    const gold = Math.floor(p.gold * 0.2); p.gold -= gold; if (bag.length || gold) Inv.dropAt(this, p.x, p.y, null, true, gold, bag);
    this.recalc(); this.sfx('death'); this.emit({ type: 'fx', kind: 'death', x: p.x, y: p.y }); this.emit({ type: 'death' }); this.changed();
  }
  respawn() {
    const s = this.state, p = s.player; if (!s.over) return; if (this.arena) { s.over = false; s.paused = false; p.anim = 'idle'; p.animT = 0; p.dodgeT = 0; for (const k of ['hunger', 'thirst', 'warmth'] as const) p[k] = Math.max(p[k], 30); this.recalc(); p.hp = p.hpMax; p.stamina = p.derived.staMax; p.mana = p.derived.manaMax; Ar.leaveArena(this); this.toast("On te relève devant l'arène. Tu n'as rien perdu.", 'info'); return; }
    if (s.map !== s.world) { this.rememberCave(); this.exitCave(); this.out = null; } s.over = false; s.paused = false; const f = this.wix.nearestFree(p.respawn.x, p.respawn.y); p.x = f.x; p.y = f.y;
    p.hunger = Math.max(p.hunger, 45); p.thirst = Math.max(p.thirst, 45); p.warmth = Math.max(p.warmth, 55); p.anim = 'idle'; p.animT = 0; p.dodgeT = 0; p.buffs = []; this.recalc(); p.hp = Math.round(p.hpMax * 0.6); p.stamina = p.derived.staMax; p.mana = p.derived.manaMax * 0.5;
    s.world.creatures = s.world.creatures.filter(c => c.raid || c.quest || Math.hypot(c.x - p.x, c.y - p.y) > 12); for (const c of s.world.creatures) if (!c.raid && !c.quest && c.aiState === 'chase') c.aiState = 'return';
    this.arrive(); this.emit({ type: 'map' }); this.toast('Tu reviens à toi. Ton sac est resté là où tu es tombé.', 'info'); this.changed();
  }

  // ---------- Interaction ----------
  interactTarget(): InteractTarget | null {
    const s = this.state, m = s.map, p = s.player; if (s.over) return null; let b: InteractTarget | null = null, bs = 1e9;
    const tryT = (kind: InteractTarget['kind'], id: number, x: number, y: number, reach: number, bias: number, label: () => string, dist?: number) => { const d = dist ?? Math.hypot(x - p.x, y - p.y); if (d > reach) return; const a = Math.atan2(y - p.y, x - p.x) - p.dir; const sc = d + Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) * 0.35 + Math.min(2, Math.hypot(x - this.aim.x, y - this.aim.y)) * 0.25 + bias; if (sc < bs) { bs = sc; b = { kind, id, x, y, label: label() }; } };
    m.npcs.forEach((n, i) => { if (Math.abs(n.x - p.x) < 3 && Math.abs(n.y - p.y) < 3) tryT('npc', i, n.x, n.y, 2.1, -0.7, () => { const d = this.content.npcs[n.def]; return `${d?.board ? 'Lire' : 'Parler'} : ${d?.name ?? ''}`; }); });
    m.portals.forEach((q, i) => tryT('portal', i, q.x, q.y, 1.6, -0.8, () => (q.kind === 'cave' ? `Entrer : ${q.label}` : q.label)));
    for (const q of m.drops as Dr[]) if (Math.abs(q.x - p.x) < 2) tryT('drop', q.did, q.x, q.y, 1.6, q.bag ? -1.5 : -0.3, () => (q.bag ? 'Reprendre ton sac' : q.item ? `Ramasser : ${this.itemName(q.item)}` : "Ramasser les deniers"));
    const cx = Math.floor(p.x), cy = Math.floor(p.y), seen = new Set<number>(); let wx = 0, wy = 0, wd = 9;
    for (let y = cy - 2; y <= cy + 2; y++) for (let x = cx - 2; x <= cx + 2; x++) {
      if (!this.ix.inside(x, y)) continue; const i = y * m.w + x, sid = this.ix.sid[i], d = Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y);
      if (sid && !seen.has(sid)) { seen.add(sid); const st = this.ix.byId.get(sid), l = st && this.structLabel(st); if (st && l) { const D = this.content.builds[st.def]; tryT('struct', sid, st.x + D.w / 2, st.y + D.h / 2, 1.5, 0, () => l, this.distStruct(st)); } }
      const nd = m.nodes.get(i); if (nd && nd.respawnAt === null) tryT('node', nd.nid, x + 0.5, y + 0.5, 1.75, 0.1, () => { const q = this.content.nodes[nd.def]; return `${q?.sprite === 'chestloot' ? 'Ouvrir' : q?.sprite === 'indice' ? 'Examiner' : q?.chest ? 'Fouiller' : 'Récolter'} : ${q?.name ?? ''}`; });
      if ((m.tiles[i] === T.WATER || m.tiles[i] === T.DEEP) && d < wd) { wd = d; wx = x + 0.5; wy = y + 0.5; }
    }
    for (const q of m.decor) if (q.kind === 'well') { const d = Math.max(0, Math.hypot(q.x - p.x, q.y - p.y) - 0.6); if (d < wd) { wd = d; wx = q.x; wy = q.y; } }
    for (const q of m.plans ?? []) { const D = this.content.builds[q.def], d = Math.max(0, Math.hypot(Math.max(q.x - p.x, 0, p.x - q.x - D.w), Math.max(q.y - p.y, 0, p.y - q.y - D.h))); if (d < 1.4) tryT('plan', q.pid, q.x + D.w / 2, q.y + D.h / 2, 1.4, 0.05, () => { const n = D.cost.reduce((a, c) => a + c.qty, 0), h = D.cost.reduce((a, c) => a + Math.min(c.qty, q.given[c.id] ?? 0), 0); return `Chantier : ${D.name} (${h}/${n})`; }, d); }
    if (wd < 1.4) tryT('water', 0, wx, wy, 1.4, 0.8, () => 'Boire', wd);
    if (m === s.world) for (const v of m.villagers) if (Math.abs(v.x - p.x) < 2) tryT('villager', v.id, v.x, v.y, 1.7, -0.2, () => (Ou.stallOf(this, v.id) ? `Commercer : ${v.name}` : `${v.name}, villageois`));
    return b;
  }
  private structLabel(s: StructState): string | null {
    const d = this.content.builds[s.def]; if (!d) return null; if (d.door) return s.open ? 'Fermer la porte' : 'Ouvrir la porte';
    if (d.farm) { const c = s.crop && this.content.crops[s.crop.id], who = this.state.map === this.state.world ? Po.fieldOf(this, s)?.worker : null; if (who && s.crop && c && s.crop.growth < 1) return `${c.name} : ${Math.floor(s.crop.growth * 100)} %, ${who.name} s'en occupe`; return !s.crop || !c ? 'Semer' : s.crop.growth >= 1 ? `Récolter : ${c.name}` : s.crop.watered ? `${c.name} : ${Math.floor(s.crop.growth * 100)} %` : `Arroser : ${c.name}`; }
    if (d.home) return !s.owner || s.owner.id === this.ids.perso ? `Entrer : ${d.name}` : `${d.name} de ${s.owner.name}`;
    if (d.arena) return `Entrer : ${d.name}`; if (d.station) return `Utiliser : ${d.name}`; if (s.items) return `Ouvrir : ${this.structName(s)}`; if (d.beds) return `Dormir : ${d.name}`; if (d.water) return `Boire : ${d.name}`; if (d.board) return `Lire : ${d.name}`; if (d.guards) return `Garnison : ${d.name}`; if (d.sprite === 'banner') return `Personnaliser : ${d.name}`; if (d.stall) return `Commercer : ${d.name}`; if (Ou.workable(d)) return `Travailler : ${d.name}`; if (d.job?.heal) return `Ouvrir : ${d.name}`; if (d.job) return `Domaine : ${d.name}`; return null;
  }
  interact(): Result {
    const s = this.state, p = s.player; if (s.paused) return this.fail('Impossible en pause : reprends la partie.'); const t = this.interactTarget(); if (!t) return this.fail('Rien à faire ici.');
    switch (t.kind) {
      case 'npc': { const def = s.map.npcs[t.id].def, line = Gt.guardLine(this, def); this.said = line ? { npc: def, text: line } : null; } Qu.deliver(this, s.map.npcs[t.id].def); Qu.questEvent(this, 'talk', s.map.npcs[t.id].def); this.sfx('open'); this.emit({ type: 'open', panel: 'pnj', id: t.id }); return { ok: true };
      case 'villager': { const rendre = Dl.citizenQuests(this, t.id).ready.length, etal = rendre ? null : Ou.stallOf(this, t.id); this.emit({ type: 'open', panel: rendre ? 'doleances' : etal ? 'marche' : 'domaine', id: etal?.sid ?? t.id }); return { ok: true }; }
      case 'portal': return this.usePortal(t.id);
      case 'drop': { const q = (s.map.drops as Dr[]).find(q => q.did === t.id); if (!q || !this.pickup(q, false)) return this.fail('Ton sac est plein.'); s.map.drops = s.map.drops.filter(o => o !== q); return { ok: true }; }
      case 'node': { if (p.atkCd > 0) return { ok: true }; const nd = s.map.nodes.get(t.id); return nd ? Cb.hitNode(this, nd) : this.fail('Rien à récolter.'); }
      case 'water': return this.drink();
      case 'plan': return Bd.contribute(this, t.id);
      case 'struct': {
        const st = this.ix.byId.get(t.id); if (!st) return this.fail('Rien à faire ici.'); const d = this.content.builds[st.def]; if (d.home) return this.enterLogis(st); if (d.arena) { this.sfx('open'); this.emit({ type: 'open', panel: 'arene', id: st.sid }); return { ok: true }; }
        if (d.door) { if (st.open && p.x > st.x - 0.3 && p.x < st.x + d.w + 0.3 && p.y > st.y - 0.3 && p.y < st.y + d.h + 0.3) return this.fail("Tu es dans l'embrasure."); st.open = !st.open; this.ix.syncStructs(); this.flowDirty = true; this.sfx('door'); this.changed(); return { ok: true }; }
        if (d.farm) return Bd.interactPlot(this, st); if (st.items && !d.station) { this.sfx('open'); this.emit({ type: 'open', panel: 'coffre', id: st.sid }); return { ok: true }; }
        if (d.station) { this.sfx('open'); this.emit({ type: 'open', panel: 'artisanat', id: st.sid, station: d.station }); return { ok: true }; }
        if (d.beds) return Sv.sleep(this, p.x, p.y, { x: st.x + d.w / 2, y: st.y + d.h / 2 }); if (d.water) return this.drink(); const panel = d.board ? 'doleances' : d.stall ? 'marche' : d.job?.heal ? 'chapelle' : Ou.workable(d) ? 'ouvrage' : 'domaine'; if (panel !== 'domaine') this.sfx('open'); this.emit({ type: 'open', panel, id: st.sid }); return { ok: true };
      }
    }
  }
  private drink(): Result { const p = this.state.player; if (p.thirst >= 99) return { ok: true, msg: "Tu n'as plus soif." }; p.thirst = Math.min(100, p.thirst + 30); this.sfx('drink'); this.emit({ type: 'fx', kind: 'splash', x: p.x, y: p.y }); this.changed(); return { ok: true }; }

  // ---------- API déléguée ----------
  save() { return serialize(this); }
  arenaInfo() { return Ar.arenaInfo(this); }
  enterArena(sid: number) { return Ar.enterArena(this, sid); }
  nextWave() { return Ar.nextWave(this); }
  leaveArena() { return Ar.leaveArena(this); }
  count(id: string) { return Inv.countIn(this.state.player.inv, id); }
  moveItem(a: number, b: number) { Inv.moveItem(this, a, b); }
  splitItem(i: number) { return Inv.splitItem(this, i); }
  dropItem(i: number, q?: number) { return Inv.dropItem(this, i, q); }
  useItem(i: number) { return Inv.useItem(this, i); }
  equipItem(i: number, hand?: 1 | 2, sid?: number) { return Inv.equipItem(this, i, hand, sid); }
  swapHands() { return Inv.swapHands(this); }
  gearMods() { return St.gearMods(this); }
  available(id: string, station?: StationId) { return Inv.availCount(this, id, Inv.stores(this, station)); }
  workArea(sid: number) { return Cf.workArea(this, sid); }
  gateOpen(place: string) { return Gt.gateOpen(this, place); }
  unequip(s: WornSlot, sid?: number) { return Inv.unequip(this, s, sid); }
  sortInv(by?: SortKey) { Inv.sortInv(this, by); }
  sortSpace(space: 'base' | 'sac' | number, by: SortKey) { return Inv.sortSpace(this, space, by); }
  setBar(slot: number, b: BarSlot | null) { return Br.setBar(this, slot, b); }
  useBar(slot: number) { return Br.useBar(this, slot); }
  nextHand() { return Br.nextHand(this); }
  twoHanded() { return Br.twoHanded(this); }
  rightBar() { return Br.rightBar(this); }
  repairItem(i: number | WornSlot) { return Inv.repairItem(this, i); }
  repairNeeds(s: ItemStack) { return Inv.repairNeeds(this, s); }
  itemName(s: ItemStack) { return Inv.itemName(this, s); }
  itemMods(s: ItemStack) { return St.itemMods(this.content.items[s.id], s); }
  itemScore(s: ItemStack) { return Sc.itemScore(this, s); }
  power(s: ItemStack) { return Sc.power(this, s); }
  upgrade(s: ItemStack) { return Sc.upgrade(this, s); }
  rivals(s: ItemStack) { return Sc.rivals(this, s); }
  weaponDamage(s: ItemStack) { return St.weaponDamage(this.content.items[s.id], s); }
  transfer(sid: number, dir: 'versCoffre' | 'versSac', i: number, qty?: number) { return Inv.transfer(this, sid, dir, i, qty); }
  transferAll(sid: number, dir: 'versCoffre' | 'versSac') { return Inv.transferAll(this, sid, dir); }
  canRename(st: StructState) { return Inv.canRename(this, st); }
  structName(st: StructState) { return st.name ?? this.content.builds[st.def]?.name ?? ''; }
  renameChest(sid: number, name: string) { return Inv.renameChest(this, sid, name); }
  chapelInfo(sid: number) { return Bl.chapelInfo(this, sid); }
  hangBell(sid: number, i: number) { return Bl.hangBell(this, sid, i); }
  takeBell(sid: number) { return Bl.takeBell(this, sid); }
  villageBell() { return Bl.villageBell(this); }
  banners() { return Bn.banners(this); }
  setBanner(sid: number, look: Partial<BannerLook>) { return Bn.setBanner(this, sid, look); }
  copyBanner(sid: number) { return Bn.copyBanner(this, sid); }
  nearbyStations(): StationId[] { return Cf.nearbyStations(this); }
  canCraft(id: string, q = 1, g = 0) { return Cf.canCraft(this, id, q, g); }
  craft(id: string, q: number, g = 0) { return Cf.craft(this, id, q, g); }
  cancelCraft(i: number) { Cf.cancelCraft(this, i); }
  orderInfo(id: string, q = 1, g = 0) { return Or.orderInfo(this, id, q, g); }
  orderHint(id: string) { return Or.orderHint(this, id); }
  orderable() { return Or.orderable(this); }
  order(id: string, q: number, g = 0) { return Or.order(this, id, q, g); }
  orders() { return Or.orders(this); }
  cancelOrder(sid: number, i: number) { return Or.cancelOrder(this, sid, i); }
  altarLock(d: import('../core/types').BuildDef) { return Bd.altarLock(this, d); }
  canPlace(d: string, x: number, y: number) { return Bd.canPlace(this, d, x, y); }
  place(d: string, x: number, y: number) { return Bd.place(this, d, x, y); }
  demolish(sid: number) { return Bd.demolish(this, sid); }
  repairStruct(sid: number) { return Bd.repairStruct(this, sid); }
  turnStruct(id: number) { return Bd.turnStruct(this, id); }
  prestige() { return Bd.prestige(this); }
  spendAttr(a: AttrKey) { return St.spendAttr(this, a); }
  learnSkill(id: string) { return Pg.learnSkill(this, id); }
  canLearn(id: string) { return Pg.canLearn(this, id); }
  pendingChoice() { return Pg.pendingChoice(this); }
  chooseWeapon(f: WeaponFam) { return Pg.chooseWeapon(this, f); }
  armActive(f: WeaponFam) { return Pg.armActive(this, f); }
  hitRange(m: number, t: DamageType, s?: SkillDef) { return Cb.withSkill(this, s, () => Cb.hitRange(this, m, t, true, false, s?.jet)); }
  skillForce(t: DamageType, s?: SkillDef) { return Cb.withSkill(this, s, () => Cb.skillForce(this, t, s?.jet)); }
  canShoot() { return Cb.canShoot(this); }
  questTargets() { return Gd.questTargets(this); }
  unitAt(x: number, y: number) { return Gd.unitAt(this, x, y); }
  contribute(pid: number) { return Bd.contribute(this, pid); }
  removePlan(pid: number) { return Bd.removePlan(this, pid); }
  gradePreview(id: string, g: number) { return Cf.gradePreview(this, id, g); }
  gradeLevel(id: string, g: number) { return Cf.gradeLevel(this, id, g); }
  chooseSpec(s: SpecId) { return Pg.chooseSpec(this, s); }
  raiseMastery(s: SpecId) { return Pg.raiseMastery(this, s); }
  toggleAura(id: string): Result { const s = this.content.skills[id]; return s?.kind === 'aura' && this.state.player.skills[id] ? Pg.toggleAura(this, s) : this.fail('Aura inconnue.'); }
  className() { return Pg.className(this); }
  weaponFam() { return Pg.heldFam(this); }
  itemPowers() { return St.itemPowers(this); }
  usePower(id?: string) { return Cb.usePower(this, id); }
  castSkill(id: string) { return Cb.castSkill(this, id); }
  wait(h: number) { return Sv.wait(this, h); }
  shopStock(n: number) { return Np.shopStock(this, n); }
  buyPrice(n: number, s: ItemStack) { return Np.buyPrice(this, n, s); }
  sellPrice(n: number, s: ItemStack) { return Np.sellPrice(this, n, s); }
  buy(n: number, i: number, q: number) { return Np.buy(this, n, i, q); }
  sell(n: number, i: number, q: number) { return Np.sell(this, n, i, q); }
  sellMany(n: number, l: number[]) { return Np.sellMany(this, n, l); }
  lockItem(i: number | WornSlot) { return Rc.lockItem(this, i); }
  weakItems() { return Rc.weakItems(this); }
  salvageInfo(s: ItemStack) { return Rc.salvageInfo(this, s); }
  salvageYield(l: number[]) { return Rc.salvageYield(this, l); }
  salvage(l: number[]) { return Rc.salvage(this, l); }
  meltInfo(s: ItemStack) { return Rc.meltInfo(this, s); }
  meltYield(l: number[]) { return Rc.meltYield(this, l); }
  melt(l: number[]) { return Rc.melt(this, l); }
  armorer(sid: number) { return Rc.armorer(this, this.state.map.structs.find(s => s.sid === sid)); }
  fuseRefusal(n: number, s: ItemStack) { return Rc.fuseRefusal(this, n, s); }
  fuseKind(s: ItemStack) { return Rc.kindOf(this, this.content.items[s.id]); }
  fusePlan(n: number, l: number[], k?: FuseKeep) { return Rc.fusePlan(this, n, l, k); }
  fuse(n: number, l: number[], k?: FuseKeep) { return Rc.fuse(this, n, l, k); }
  train(n: number, p: ProfId) { return Np.train(this, n, p); }
  trainPrice(n: number, p: ProfId) { return Np.trainPrice(this, n, p); }
  sleepInn(n: number) { return Np.sleepInn(this, n); }
  respecAttrs() { return Pg.respecAttrs(this); } attrsPlaced() { return Pg.attrsPlaced(this); }
  respecSkills(t?: TreeId) { return Pg.respecSkills(this, t); } skillsPlaced(t?: TreeId) { return Pg.placed(this, t); }
  respec(n: number) { return Np.respec(this, n); }
  restyle(n: number, l: SpriteLook) { return Np.restyle(this, n, l); }
  recruit(n: number) { return Vi.recruit(this, n); }
  recruitPrice() { return Vi.recruitPrice(this); }
  wage() { return Vi.wage(this); }
  travelOptions(n: number) { return Np.travelOptions(this, n); }
  travel(n: number, p: string) { return Np.travel(this, n, p); }
  questDef(id: string) { return Qu.questDef(this, id); }
  questsAt(n: number) { return Qu.questsAt(this, n); }
  acceptQuest(n: number, id: string) { return Qu.acceptQuest(this, n, id); }
  turnIn(n: number, id: string, choice?: string) { return Qu.turnIn(this, n, id, choice); }
  said: { npc: string; text: string } | null = null;
  npcLine(def: string) { return this.said?.npc === def ? this.said.text : null; }
  questXp(d: QuestDef) { return Qu.questXp(this, d); }
  abandonQuest(id: string) { Qu.abandonQuest(this, id); }
  questKind(d: QuestDef) { return Qu.questKind(this, d); }
  questReceiver(d: QuestDef) { return Qu.questReceiver(this, d); }
  whoWhere(npc: string) { return Qu.whoWhere(this, npc); }
  nextStory() { return Object.values(this.state.quests).some(q => { const d = this.questDef(q.id); return q.status !== 'finie' && d.kind === 'principale' && !d.objectives.some(o => o.type === 'rank'); }) ? null : Qu.nextStory(this) ?? null; }
  storyPause() { return Qu.storyPause(this); }
  doleances() { return Dl.doleances(this); }
  citizenQuests(id: number) { return Dl.citizenQuests(this, id); }
  acceptDoleance(sid: number, id: string) { return Dl.acceptDoleance(this, sid, id); }
  turnInCitizen(villager: number, id: string) { return Dl.turnInCitizen(this, villager, id); }
  posts() { return Po.posts(this); }
  postInfo(sid: number) { return Po.postInfo(this, sid); }
  postNear() { return Po.postNear(this); }
  stallKeeper(sid: number) { return Ou.stallKeeper(this, this.wix.byId.get(sid)); }
  handWork(sid: number) { return Ou.handWork(this, sid); }
  work(sid: number) { return Ou.work(this, sid); }
  setTask(sid: number, task: string) { return Po.setTask(this, sid, task); }
  assignVillager(id: number, sid: number | null) { return Vi.assign(this, id, sid); }
  guardPosts() { return Gu.guardPosts(this); }
  guardPost(sid: number) { return Gu.guardPost(this, sid); }
  setGuard(sid: number, place: number, id: number | null) { return Gu.setGuard(this, sid, place, id); }
  guardRefusal(s: ItemStack) { return Gu.guardRefusal(this, s); }
  equipGuard(sid: number, place: number, i: number, slot?: GuardSlot) { return Gu.equipGuard(this, sid, place, i, slot); }
  unequipGuard(sid: number, place: number, slot: GuardSlot) { return Gu.unequipGuard(this, sid, place, slot); }
  villagerBed(id: number) { return Vi.bedOf(this, id); }
  dismissVillager(id: number) { return Vi.dismiss(this, id); }
  nextRank() { return Qu.nextRank(this); }
  canRankUp() { return Qu.canRankUp(this); }
  rankUp() { return Qu.rankUp(this); }
}

// ---------- Création et chargement ----------
export function newGame(content: Content, o: NewGameOpts): IGame {
  const seed = Math.floor(fin(o.seed)) >>> 0, g = new Sim(content, seed), { map, biomes } = generateWorld(content, seed), st0 = content.start, logis = makeLogis(); g.biomes = biomes; g.monde = (o.monde ?? '').trim().slice(0, 24) || `Monde ${seed}`; g.content = localize(content, map); g.lix = new MapIndex(logis, content); const c = map.w / 2 + 0.5;
  const profs = {} as PlayerState['profs']; for (const id in content.profs) profs[id as ProfId] = { level: 1, xp: 0, next: St.profXpFor(1, id) };
  const p: PlayerState = { eid: 0, x: c, y: c, vx: 0, vy: 0, dir: Math.PI / 2, hp: 1, hpMax: 0, statuses: [], anim: 'idle', animT: 0, flash: 0, name: o.name || 'Sans-Nom', look: o.look, weapon: null, arms: [], specs: [], mastery: {}, auras: [], level: 1, xp: 0, xpNext: St.xpFor(1), attrPoints: 0, skillPoints: 0, attrs: { ...st0.attrs }, stamina: 1, mana: 1, hunger: 85, thirst: 80, warmth: 75, gold: 10, inv: new Array(Inv.INV_SIZE).fill(null), equip: {}, tools: {}, bar: new Array(BAR).fill(null), held: null, skills: {}, cooldowns: {}, buffs: [], profs, recipes: [], rank: 0, rep: {}, derived: {} as Derived, weight: 0, atkCd: 0, dodgeT: 0, dodgeCd: 0, blocking: false, respawn: { x: c, y: c }, bed: null, kills: 0, deaths: 0, played: 0 };
  g.state = { version: SAVE_VERSION, seed, gen: GEN, time: 0, paused: false, player: p, map, world: map, logis, quests: {}, flags: { 'visite:depart': true, portes: true, niveaux60: true, autelDit: true }, nextRaidDay: Math.max(2, Math.min(...content.raids.map(r => r.minDay), 99)), raidActive: false, weather: 'clair', over: false, shops: {}, handCraft: [], difficulty: o.difficulty, played: 0 };
  map.npcs.forEach(n => (n.eid = g.nextId())); g.ix = g.wix = new MapIndex(map, content);
  for (const id of st0.equip) { const s = Inv.makeStack(g, id), sl = Inv.slotOf(content.items[id]); if (sl && !p.equip[sl]) p.equip[sl] = s; else Inv.addTo(g, p.inv, s); } for (const q of st0.items) if (content.items[q.id]) Inv.addTo(g, p.inv, Inv.makeStack(g, q.id, q.qty));
  for (const q of st0.items) { const d = content.items[q.id]; if (d && (d.use || d.light)) Br.toBar(p, 'objet', q.id); }
  g.grip = ''; g.recalc(); p.hp = p.hpMax; p.stamina = p.derived.staMax; p.mana = p.derived.manaMax; for (let k = 0; k < 8; k++) Ai.spawnWild(g, 12, 26, true);
  if (g.content.quests.q01) Qu.startQuest(g, g.content.quests.q01, true); g.arrive(); return g;
}
/** Un lieu ajouté par une mise à jour peut occuper un terrain bâti : constructions, chantiers et contenu sont rendus au sol, au point de départ. */
function freeGround(content: Content, map: MapState, w: { structs: MapState['structs']; plans?: MapState['plans']; drops: MapState['drops'] }): number {
  const wall = (id: string, X: number, Y: number) => { const b = content.builds[id]; if (!b) return false; for (let y = Y; y < Y + b.h; y++) for (let x = X; x < X + b.w; x++) { const t = map.tiles[y * map.w + x]; if (t === T.HOUSEWALL || t === T.ROOF || t === T.MOUNTAIN) return true; } return false; };
  const structs = map.structs.filter(s => wall(s.def, s.x, s.y)), plans = (w.plans ?? []).filter(q => wall(q.def, q.x, q.y)); if (!structs.length && !plans.length) return 0;
  const back: ItemStack[] = []; for (const s of structs) back.push(...(s.items ?? []).filter((i): i is ItemStack => !!i), ...Gu.kitItems(s), ...(s.bell ? [s.bell] : []), ...content.builds[s.def].cost.map(c => ({ ...c }))); for (const q of plans) for (const id in q.given) back.push({ id, qty: q.given[id] });
  let did = 1 + Math.max(0, ...w.drops.map(q => q.did)); did += 1e7; back.forEach((item, i) => w.drops.push({ did: did++, x: map.w / 2 + 1.5 + (i % 5) * 0.4, y: map.h / 2 + 1.5 + Math.floor(i / 5) * 0.4, item, t: -99999 }));
  map.structs = map.structs.filter(s => !structs.includes(s)); if (w.plans) w.plans = w.plans.filter(q => !plans.includes(q)); return structs.length + plans.length;
}
/** Sauvegarde d'avant le repère de couche : on part du point de retour, recentré sur la couche la plus proche. Jamais fixé : aucun repère. */
function oldBed(content: Content, map: MapState, r: { x: number; y: number }): { x: number; y: number } | null {
  if (Math.hypot(r.x - map.w / 2 - 0.5, r.y - map.h / 2 - 0.5) < 0.01) return null; let b = { ...r }, bd = 2;
  for (const s of map.structs) { const d = content.builds[s.def]; if (!d.beds) continue; const e = Math.hypot(Math.max(s.x - r.x, 0, r.x - s.x - d.w), Math.max(s.y - r.y, 0, r.y - s.y - d.h)); if (e < bd) { bd = e; b = { x: s.x + d.w / 2, y: s.y + d.h / 2 }; } }
  return b;
}
export function loadGame(content: Content, json: string): IGame {
  const d = parse(json);
  try {
    const g = new Sim(content, d.state.seed), gen = d.state.gen ?? 1 /* les mondes d'avant gardent leurs villages en place */, { map, biomes } = generateWorld(content, d.state.seed, gen); g.content = localize(content, map); if (d.ids) g.ids = { ...d.ids }; g.monde = d.nom || `Monde ${d.state.seed}`; g.sejours = d.sejours ?? {}; g.biomes = biomes; g.rng.s = d.rng; g.priv = d.priv; const okItem = (s: ItemStack | null) => (s && content.items[s.id] ? s : null);
    openCells(map, biomes, g.priv.mined ??= []); for (const nid of d.priv.removed) map.nodes.delete(nid); unpackBits(d.world.explored, map.explored); for (const q of map.places) if (d.world.known.includes(q.id)) q.known = true; map.npcs.forEach((n, i) => (n.eid = i + 1));
    map.structs = d.world.structs.filter(s => content.builds[s.def]);
    const logis = makeLogis(d.logis && { structs: d.logis.structs.filter(s => content.builds[s.def]), plans: (d.logis.plans ?? []).filter(q => content.builds[q.def]), drops: d.logis.drops.filter(q => !q.item || content.items[q.item.id]) });
    const serre = !!d.logis && d.logis.plan !== LOGIS_PLAN, repris = serre ? shrinkLogis(content, logis, () => g.nextId()) : 0; g.lix = new MapIndex(logis, content); // premier logis, trois fois plus grand
    const rendu = freeGround(content, map, d.world);
    for (const s of [...map.structs, ...logis.structs]) { Or.cleanOrders(content, s); if (s.name !== undefined) Inv.setChestName(g, s, s.name); if (s.banner !== undefined) Bn.applyBanner(g, s, s.banner); Bl.cleanBell(g, s); const n = content.builds[s.def].storage; if (n && !s.items) s.items = new Array(n).fill(null); if (s.items) { s.items = s.items.map(okItem); if (n) Inv.fitInv(s.items, n); /* capacité changée depuis la sauvegarde */ } if (s.kits) s.kits = Array.from({ length: content.builds[s.def].guards ?? 0 }, (_, i) => { const k = s.kits![i] ?? {}; return Object.fromEntries(GUARD_SLOTS.flatMap(q => (okItem(k[q] ?? null) ? [[q, k[q]]] : []))); }); } map.plans = (d.world.plans ?? []).filter(q => content.builds[q.def]); map.villagers = d.world.villagers; map.drops = d.world.drops.filter(q => !q.item || content.items[q.item.id]); map.creatures = d.world.creatures.filter(c => content.enemies[c.def]);
    const p = { ...d.player, derived: {} as Derived } as PlayerState; delete (p as { energy?: unknown }).energy; /* jauge de fatigue, retirée du jeu */ p.inv = p.inv.map(okItem); for (const k in p.equip) if (!okItem(p.equip[k as EquipSlot] ?? null)) delete p.equip[k as EquipSlot]; p.tools ??= {}; if (p.bed === undefined) p.bed = oldBed(content, map, p.respawn); for (const k in p.tools) if (!okItem(p.tools[k as ToolKind] ?? null)) delete p.tools[k as ToolKind]; for (const id in content.profs) p.profs[id as ProfId] ??= { level: 1, xp: 0, next: St.profXpFor(1, id) };
    g.state = { ...d.state, gen, player: p, map, world: map, logis } as GameState; g.ix = g.wix = new MapIndex(map, content); applyDeltas(map, g.wix, d.world.nodes); if (rendu) g.note = `Un donjon s'élève là où tu avais bâti : ${rendu} construction${rendu > 1 ? 's' : ''}, matériaux et contenu t'attendent au point de départ.`;
    if (d.lieu === 'logis') { g.out = d.out ?? null; if (g.myLogis()) { g.state.map = logis; g.ix = g.lix; const at = serre ? ENTRY : p, f = g.lix.nearestFree(at.x, at.y); p.x = f.x; p.y = f.y; } else g.stepOut(); }
    if (serre && (logis.structs.length || logis.plans!.length || repris)) g.note = [g.note, `L'intérieur du Logis est plus petit : ce que tu y avais posé a été resserré${repris ? `, et ce qui ne tenait plus t'attend à l'entrée, matériaux et contenu compris` : ''}.`].filter(Boolean).join(' ');
    const at = d.priv.cave, def = at && content.caves.find(c => c.id === at.id); if (d.cave && at && def) { at.level ??= Math.max(1, p.level); const x = p.x, y = p.y; g.loadCave(def, at.floor, 'haut'); const neuf = (g.state.map.creatures as Cr[]).find(c => c.boss); g.state.map.creatures = d.cave.creatures.filter(c => content.enemies[c.def] && c.leurre === undefined); p.x = x; p.y = y;
      // salle du maître agrandie depuis : personne ne reste dans un mur. Un maître d'avant reprend avec sa vigueur d'aujourd'hui
      for (const c of g.state.map.creatures) { delete c.telegraph; delete c.traces; delete (c as Cr).rush; if (g.ix.box(Math.floor(c.x), Math.floor(c.y), 'creature')) Object.assign(c, g.ix.nearestFree(c.x, c.y, 'creature')); if (neuf && c.boss && c.def === neuf.def && !(c as Cr).chef) { c.hp = Math.round((c.hp / c.hpMax) * neuf.hpMax); c.hpMax = neuf.hpMax; c.k = neuf.k; (c as Cr).chef = neuf.chef; } }
      if (g.ix.box(Math.floor(p.x), Math.floor(p.y), 'joueur')) Object.assign(p, g.ix.nearestFree(p.x, p.y)); } else { if (at) { p.x = p.respawn.x; p.y = p.respawn.y; } g.priv.cave = null; if (g.ix.box(Math.floor(p.x), Math.floor(p.y), 'joueur')) { const f = g.ix.nearestFree(p.x, p.y); p.x = f.x; p.y = f.y; } }
    if (d.version === 1) { const up = (s: ItemStack | null | undefined) => { if (s?.mods?.armor) s.mods.armor *= 4; }; p.inv.forEach(up); Object.values(p.equip).forEach(up); for (const s of map.structs) s.items?.forEach(up); for (const q of map.drops) up(q.item); } // l'armure a changé d'échelle
    p.inv.forEach(s => Inv.giftOld(g, s)); Object.values(p.equip).forEach(s => Inv.giftOld(g, s)); for (const q of map.structs) [...(q.items ?? []), ...Gu.kitItems(q)].forEach(s => Inv.giftOld(g, s)); for (const q of map.drops) Inv.giftOld(g, q.item); // avant les capacités d'objet
    { const l = Qu.dropSurplus(g); if (l.length) g.note = [g.note, `Objets de quête en trop, retirés de ton sac : ${l.join(', ')}.`].filter(Boolean).join(' '); } // un maître vaincu plusieurs fois laissait chaque fois le sien
    Br.adoptBar(content, p); const old = !Array.isArray((p as Partial<PlayerState>).specs); if (old) { delete (p as { cls?: unknown }).cls; p.weapon = null; p.arms = []; p.specs = []; p.mastery = {}; p.auras = []; } // avant la v0.2 : les classes de départ n'existent plus
    for (const [id, q] of Object.entries(p.profs)) { const n = St.profXpFor(q.level, id); if (q.next !== n) { q.xp = Math.floor((q.xp / Math.max(1, q.next)) * n); q.next = n; } }
    if (p.xpNext !== St.xpFor(p.level)) { p.xp = Math.floor((p.xp / Math.max(1, p.xpNext)) * St.xpFor(p.level)); p.xpNext = St.xpFor(p.level); } // la courbe a changé : même niveau, même part du niveau en cours
    const { hp, stamina, mana } = p; const arms = !old && d.version < 6 && p.weapon ? Pg.adoptArms(g, d.version) : null; if (d.version < 6) g.grip = ''; if (old) Pg.resetPoints(g); g.recalc(); p.hp = Math.min(hp, p.hpMax); p.stamina = Math.min(stamina, p.derived.staMax); p.mana = Math.min(mana, p.derived.manaMax); Inv.freeHands(g); // arcs, arbalètes, puis bâtons : ils prennent désormais les deux mains
    if (d.version < 4) { const r = Br.adoptTools(g), c = r && (r.k === 'objet' ? content.items : r.k === 'don' ? content.skills : content.powers)[r.id]; if (c) g.note = [g.note, `La touche R change maintenant l'équipement en main, et ta barre est pleine : ${c.name} n'a plus de case. À replacer depuis le Sac ou les Compétences.`].filter(Boolean).join(' '); g.recalc(); }
    if (arms) { arms.open.forEach(s => Br.toBar(p, 'don', s.id)); p.bar = p.bar.map(b => (b?.k === 'don' && !p.skills[b.id] ? null : b)); g.note = [g.note, `Chaque arme porte maintenant sa propre compétence, et la page « Armes » renforce celles que tu manies. Tes points y sont repris${arms.back ? `, et ${arms.back} te ${arms.back > 1 ? 'sont rendus' : 'est rendu'}` : ''}.`].filter(Boolean).join(' '); }
    Gt.giftGates(g); g.state.flags.niveaux60 = true; g.arrive(); delete g.state.flags.logisOffert; // ancien droit à un logis gratuit : retiré, le logis se paie toujours
    { const n = Qu.cleanBoards(g); if (n) g.note = [g.note, `Les panneaux ne proposent plus les adversaires de l'histoire : ${n > 1 ? `${n} chasses en cours ont été remplacées` : 'ta chasse en cours a été remplacée'}, à voir au journal.`].filter(Boolean).join(' '); }
    if (!g.state.flags.autelDit) { g.state.flags.autelDit = true; if (!domainAltar(g) && map.structs.some(s => ['village', 'production'].includes(content.builds[s.def].cat))) g.note = [g.note, `Ton domaine peut dresser un autel (Construire, onglet Village). Il le faut pour bâtir du neuf en Village et Production ; ce qui est debout le reste.`].filter(Boolean).join(' '); }
    { const it = Inv.giftMahaut(g); if (it) { g.recalc(); g.note = [g.note, `L'arme de Mahaut ne s'use plus : ${Inv.itemName(g, it)} est remise à neuf, pour toujours.`].filter(Boolean).join(' '); } }
    if (d.arrivee) Qu.resumeStory(g); if (d.perdues) g.note = [g.note, `Te voici dans « ${g.monde} ». Les quêtes en cours sont à reprendre auprès de qui les donne.`].filter(Boolean).join(' ');
    if (typeof g.state.played !== 'number') { g.state.played = 0; g.state.playedFrom = g.day(); } if (typeof p.played !== 'number') { p.played = 0; p.playedFrom = p.level; } // rien n'était compté avant : on dit d'où part le compte, sans rien inventer
    g.state.version = SAVE_VERSION; for (const k of Object.keys(g.state.flags)) if (k.startsWith('choix:')) delete g.state.flags[k]; return g;
  } catch (e) { throw new Error('Sauvegarde illisible : ' + (e instanceof Error ? e.message : String(e))); }
}
