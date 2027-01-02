/** Rendu Canvas 2D de Sègnou : orchestrateur (caméra, tri, caches, lumière, météo). */
import { CLUE_GLOW, CRYSTAL_GLOW, DECOR_GLOW, GLOW, HOUSE_GLOW, LANTERNE, LAVA_GLOW, ROOM_GLOW, TOMBE_GLOW } from '../core/light';
import { RARITIES } from '../core/rarity';
import { TIER_COLOR, tierLabel } from '../core/scaling';
import { QUEST_COLOR, ROLL, T, type Actor, type CreatureState, type DangerZone, type EnemyDef, type Ghost, type IGame, type IRenderer, type IconSpec, type InteractTarget, type ItemStack, type MapState, type NodeState, type QuestKind, type SpriteLook, type StatusId, type StructState, type VillagerState, type GuardKit, type PlanState, type PlayerState } from '../core/types';
import { drawHuman, viewOf, type HumanOpts, type View } from './characters';
import { BOSS_ART } from './bosses';
import { CREATURE_BOX, FLYERS, drawCreature, isHumanoid } from './creatures';
import { DMG_COL, FONT, Fx } from './fx';
import { drawHeld, drawIcon, HELD } from './icons';
import { npcMark, villagerMark, type QuestMark } from './marks';
import { CLUE_BOX, clueTop, drawClue, drawClueLive, drawClueSpark } from './indices';
import { NODE_BOX, SWAY, TREES, drawBoard, drawDecor, drawFishSpot, drawNode, drawPortal, drawTombe } from './props';
import { FLAT, WALLISH, drawCrop, drawStruct, drawStructAnim, smokeAt, structUp } from './structs';
import { FUMEE, drawCalque, drawFond, drawNature, drawVie, maquette, ressource, type Maquette } from './maquettes';
import { Terrain } from './tiles';
import { GARDEN } from '../sim/logis';
import { PISTE } from '../sim/arene';
import { RING, areneGround, drawBanners, drawFire, drawPiece } from './arene';
import { Ctx, DYE, INK, TAU, box, clamp, ell, hash, lerp, ln, mkCanvas, poly, rgba, setLine } from './util';

export { drawIcon } from './icons';
export { miniature } from './miniatures';
export { drawCharacter } from './characters';
export { drawMap } from './map';
export { drawLogo } from './banner';
export { drawBanner } from './structs';

interface Spr { cv: HTMLCanvasElement; ax: number; ay: number; px: number }
const RAR: Record<string, string> = Object.fromEntries(RARITIES.slice(1).map(r => [r.id, r.color]));
const STAT_ICON: Record<StatusId, IconSpec> = { brulure: { shape: 'fire', color: '#e0602a' }, gel: { shape: 'frost', color: '#9fdcf0' }, poison: { shape: 'poison', color: '#8ab83c' }, saignement: { shape: 'heart', color: '#b8303a' }, etourdi: { shape: 'star', color: '#f0cc4a' } };
type Item = { y: number; k: number; o: any };
const enum K { Node, Struct, Decor, Portal, Drop, Creature, Npc, Villager, Player, Gate, Ring, Devant, Autel }
const LINE = 0.045, TX = Math.floor;

export function createRenderer(canvas: HTMLCanvasElement): IRenderer {
  const ctx = canvas.getContext('2d', { alpha: false })!, terrain = new Terrain(), fx = new Fx();
  let interactKey = 'E', game: IGame | null = null, off: (() => void) | null = null, W = 1280, H = 720, dpr = 1, zoom = 44, px = 44, zoomStill = 0, lastZoom = 44, time = 0, camX = 0, camY = 0, map: MapState | null = null, ghost: Ghost | null = null, hi: InteractTarget | null = null, area: ReturnType<IGame['workArea']> = null, season = '';
  let S = 44, OX = 0, OY = 0, night = 0;
  const calm = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
  // ---- cache de sprites
  const cache = new Map<string, Spr>(); let cachePx = 0;
  const sprite = (key: string, w: number, h: number, ax: number, ay: number, draw: (c: Ctx) => void): Spr => {
    let s = cache.get(key); if (s) { cache.delete(key); cache.set(key, s); return s; }
    const cv = mkCanvas(w * px, h * px), c = cv.getContext('2d')!; c.setTransform(px, 0, 0, px, ax * px, ay * px); setLine(LINE); draw(c); s = { cv, ax, ay, px }; cache.set(key, s);
    if (cache.size > 1100) { let n = 150; for (const k of cache.keys()) { cache.delete(k); if (!--n) break; } } return s;
  };
  const X = (x: number) => OX + x * S, Y = (y: number) => OY + y * S;
  const world = () => ctx.setTransform(S, 0, 0, S, OX, OY), screen = () => ctx.setTransform(1, 0, 0, 1, 0, 0), at = (x: number, y: number, k = 1) => ctx.setTransform(S * k, 0, 0, S * k, X(x), Y(y));
  const blit = (s: Spr, x: number, y: number, flip = false, k = 1) => { const q = S / s.px * k; if (q === 1 && !flip) { ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(s.cv, Math.round(X(x) - s.ax * s.px), Math.round(Y(y) - s.ay * s.px)); } else { ctx.setTransform(flip ? -q : q, 0, 0, q, X(x), Y(y)); ctx.drawImage(s.cv, -s.ax * s.px, -s.ay * s.px); } };
  const white = (key: string, s: Spr): Spr => sprite(key + '|w', s.cv.width / px, s.cv.height / px, s.ax, s.ay, c => { c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(s.cv, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = '#fff2dc'; c.fillRect(0, 0, s.cv.width, s.cv.height); });
  const icons = new Map<string, HTMLCanvasElement>(), icon = (i: IconSpec, size: number) => { size = Math.max(8, Math.round(size)); const k = i.shape + i.color + (i.color2 ?? '') + (i.form ?? 0) + size; let v = icons.get(k); if (!v) { v = mkCanvas(size, size); drawIcon(v.getContext('2d')!, i, size); if (icons.size > 300) icons.clear(); icons.set(k, v); } return v; };
  // ---- suivi (secousses de cibles, marqueurs, orientation, télégraphes)
  let hpSeen = new WeakMap<object, { hp: number; t: number }>(), faceSeen = new WeakMap<object, boolean>(), marks = new Map<number, { t: number; q: QuestMark | null }>();
  const struck = (o: { hp: number }) => { let r = hpSeen.get(o); if (!r) hpSeen.set(o, r = { hp: o.hp, t: -99 }); if (o.hp < r.hp - 0.01) r.t = time; r.hp = o.hp; return time - r.t; };
  // ---- index spatial des ressources
  const CELL = 8; let buckets = new Map<number, NodeState[]>(), bSize = -1, bT = 0;
  const reindex = (m: MapState) => { if (m.nodes.size === bSize && time - bT < 3) return; bSize = m.nodes.size; bT = time; buckets = new Map(); for (const n of m.nodes.values()) { const k = (n.y / CELL | 0) * 1024 + (n.x / CELL | 0); const b = buckets.get(k); if (b) b.push(n); else buckets.set(k, [n]); } };
  let grid = new Map<number, string>(), gN = -1, gT = 0;
  const regrid = (m: MapState) => { if (m.structs.length === gN && time - gT < 0.7) return; gN = m.structs.length; gT = time; grid = new Map(); for (const s of m.structs) { const d = game!.content.builds[s.def]; if (!d) continue; const c = WALLISH.has(d.sprite) ? (d.vert ? 'v' : 'w') : d.floor || d.sprite.startsWith('floor') ? 'f:' + d.sprite : ''; if (c) for (let j = 0; j < d.h; j++) for (let i = 0; i < d.w; i++) grid.set(((s.y + j) * 1024 + s.x + i) * 2 + (c === 'w' || c === 'v' ? 0 : 1), c); } };
  /** Une pièce nord-sud ne fait pas coin avec une file parallèle. */
  const maskOf = (x: number, y: number, w: number, h: number, spr: string, vert = false) => { const wl = WALLISH.has(spr as never), at = (a: number, b: number) => grid.get((b * 1024 + a) * 2 + (wl ? 0 : 1)), g = (a: number, b: number, cote = false) => { const v = at(a, b); return wl ? v === 'w' || v === 'v' && !(vert && cote) : v === 'f:' + spr; }; return (g(x, y - 1) ? 1 : 0) | (g(x + w, y, true) ? 2 : 0) | (g(x, y + h) ? 4 : 0) | (g(x - 1, y, true) ? 8 : 0); };

  // ---- acteurs
  function phase(a: Actor, attack: number): [string, number] {
    let n: string = a.anim, t = a.animT; if (n === 'attack' && t > attack) n = Math.hypot(a.vx, a.vy) > 0.2 ? 'walk' : 'idle'; if (n === 'hurt' && t > 0.28) n = Math.hypot(a.vx, a.vy) > 0.2 ? 'walk' : 'idle';
    if (n === 'walk') return [n, (Math.floor((time * clamp(Math.hypot(a.vx, a.vy) * 0.55, 1.1, 2.8) + a.eid * 0.37) * 10) % 10) / 10]; if (n === 'attack') return [n, Math.floor(clamp(t / attack, 0, 0.999) * 9) / 8]; if (n === 'dead') return [n, Math.floor(clamp(t / 0.7, 0, 1) * 7) / 7]; if (n === 'hurt') return [n, 0]; if (n === 'roll') return [n, calm ? 0.5 : Math.floor(clamp(t / ROLL.time, 0, 0.999) * 12) / 12];
    return ['idle', (Math.floor((time / 2.6 + a.eid * 0.31) * 16) % 16) / 16];
  }
  const shadow = (x: number, y: number, r: number, a = 0.28) => { screen(); ctx.fillStyle = `rgba(32,20,30,${a})`; ctx.beginPath(); ctx.ellipse(X(x), Y(y), r * S, r * 0.34 * S, 0, 0, TAU); ctx.fill(); };
  /** Bonus partagé : des paillettes dorées montent du sol autour de qui en profite, sous ses pieds. */
  function dorure(a: Actor, k = 1) {
    const q = a.dore ?? 0; if (!q || a.hp <= 0 || a.anim === 'dead') return; world(); const n = q > 1 ? 16 : 8, rx = 0.56 * k, ry = 0.27 * k;
    ctx.beginPath(); ctx.ellipse(a.x, a.y, rx, ry, 0, 0, TAU); ctx.fillStyle = q > 1 ? 'rgba(255,205,80,.3)' : 'rgba(255,205,80,.14)'; ctx.fill();
    for (let i = 0; i < n; i++) { const u = calm ? 0.35 : (time * (0.55 + hash(i, a.eid, 2) * 0.35) + hash(i, a.eid, 1)) % 1, w = (i / n) * TAU + (calm ? 0 : time * 0.5), r = 0.85 + hash(i, a.eid, 3) * 0.35, z = 0.06 + hash(i, a.eid, 4) * 0.04; ctx.globalAlpha = Math.sin(u * Math.PI) * (q > 1 ? 1 : 0.75); ctx.fillStyle = i % 3 ? '#ffcf4a' : '#fff0b0'; ctx.fillRect(a.x + Math.cos(w) * rx * r - z / 2, a.y + Math.sin(w) * ry * r - u * 0.3 * k - z / 2, z, z); } ctx.globalAlpha = 1;
  }
  function human(a: Actor, key: string, look: SpriteLook, o: HumanOpts, attack = 0.42, lift = 0, reste = 0.15 /* ce qu'on voit encore d'un mort */) {
    const [anim, f] = phase(a, attack), { view, flip } = anim === 'roll' ? { view: 'side' as View, flip: Math.cos(a.dir) < -0.01 } : viewOf(a.dir), k = `h|${key}|${view}|${anim}|${f}|${o.blocking ? 1 : 0}`, s = sprite(k, 3, 2.9, 1.5, 2.25, c => drawHuman(c, look, { ...o, view, anim, f }));
    shadow(a.x, a.y, 0.33); dorure(a); if (anim === 'dead') ctx.globalAlpha = clamp(2.6 - a.animT, reste, 1); blit(s, a.x, a.y - lift, flip); if (a.flash > 0 && anim !== 'dead') { ctx.globalAlpha = 0.6; blit(white(k, s), a.x, a.y - lift, flip); } ctx.globalAlpha = 1;
  }
  /** Habit du prêtre : il le passe sur sa mise de tous les jours. */
  const ROBE = { cloth: '#ece4d0', cloth2: '#d9ad4e', hat: 'none', dress: true } as const;
  const lookKey = (l: SpriteLook) => `${l.skin}${l.hair}${l.cloth}${l.cloth2}${l.hat ?? ''}${l.beard ? 1 : 0}${l.dress ? 1 : 0}${l.woman ? 1 : 0}${l.moustache ? 1 : 0}${l.cut ?? ''}${l.build ?? ''}`;
  const spec = (s?: ItemStack) => s ? game!.content.items[s.id]?.icon : undefined;
  function player(p: PlayerState) {
    const it = game!.content.items, e = p.equip, hd = p.held ? it[p.held] : undefined; let weapon = spec(e.arme);
    if (hd && (hd.tool || hd.light) && HELD[hd.icon.shape] && (p.anim !== 'attack' || hd.tool)) weapon = hd.icon; // l'outil actif se voit en main
    const two = e.arme && it[e.arme.id]?.weapon?.twoHanded && weapon === spec(e.arme), o: HumanOpts = { weapon, shield: two || (e.bouclier && it[e.bouclier.id]?.weapon) ? undefined : spec(e.bouclier), off: !two && e.bouclier && it[e.bouclier.id]?.weapon ? spec(e.bouclier) : undefined, swing: p.swing, helmet: spec(e.tete), torso: spec(e.torse), legs: spec(e.jambes), boots: spec(e.pieds), pack: spec(e.dos), blocking: p.blocking };
    const key = lookKey(p.look) + [o.weapon, o.shield, o.off, o.helmet, o.torso, o.legs, o.boots, o.pack].map(i => i ? i.shape + i.color + (i.color2 ?? '') + (i.form ?? 0) : '-').join() + (o.off || o.weapon?.shape === 'staff' ? p.swing ?? 1 : ''); human(p, key, p.look, o, clamp((p.derived?.atkInterval ?? 0.7) * 0.7, 0.2, 0.5), p.anim === 'roll' ? Math.sin(clamp(p.animT / ROLL.time, 0, 1) * Math.PI) * 0.16 : p.dodgeT > 0 ? 0.12 : 0, p === game!.state.player ? 0.15 : 0.85 /* un allié à terre se relève : il faut le trouver */);
    if (p.dodgeT > 0 && !calm && Math.random() < 0.5) fx.emit(p.x, p.y, 1, ['#d9cba8'], 0.5, 0.4, 0.09, 0.4, 1, 0, 0.05);
  }
  /** Un garde porte ce qu'on lui a confié. */
  function guard(v: VillagerState, e: GuardKit) {
    const it = game!.content.items, off = !!e.bouclier && !!it[e.bouclier.id]?.weapon, o: HumanOpts = { weapon: spec(e.arme), shield: off ? undefined : spec(e.bouclier), off: off ? spec(e.bouclier) : undefined, swing: v.swing, helmet: spec(e.tete), torso: spec(e.torse), legs: spec(e.jambes), boots: spec(e.pieds) };
    human(v, lookKey(v.look) + [o.weapon, o.shield, o.off, o.helmet, o.torso, o.legs, o.boots].map(i => i ? i.shape + i.color + (i.color2 ?? '') + (i.form ?? 0) : '-').join() + (off ? v.swing ?? 1 : ''), v.look, o);
  }
  /** Maître en l'air, au plafond ou sous l'eau pendant son annonce : où le dessiner, à quelle hauteur, et combien on le voit. */
  function envol(e: CreatureState): { x: number; y: number; h: number; a: number } | null {
    const q = e.telegraph, how = q?.move.saut; if (!q || !how) return null; const z = q.zones.reduce<DangerZone | null>((b, o) => (!b || o.max - o.t < b.max - b.t ? o : b), null), k = z ? clamp(z.t / z.max, 0, 1) : 0;
    if (how === 'bond') { const u = clamp((k - 0.5) / 0.5, 0, 1); return z && u ? { x: lerp(e.x, z.x, u), y: lerp(e.y, z.y, u), h: Math.sin(u * Math.PI) * 1.7, a: 1 } : null; }
    const start = clamp((q.t - 0.3) / 0.3, 0, 1), up = z ? (q.t === e.animT ? (k > 0.9 ? (1 - k) * 10 : start) : k > 0.9 ? (1 - k) * 10 : clamp((e.animT - 0.25) / 0.2, 0, 1)) : clamp((e.animT - 0.25) / 0.2, 0, 1), there = !!z && k > 0.5; // il se hisse, puis retombe sur la zone
    return { x: there ? z!.x : e.x, y: there ? z!.y : e.y, h: up * (how === 'plafond' ? 5 : -0.9), a: 1 - up * (how === 'plafond' ? 0.75 : 1) };
  }
  /** Reflets du maître présents : on ne dit plus lequel est le vrai. */
  const reflets = (m: MapState, e: CreatureState) => m.creatures.some(o => o.leurre === e.eid && o.hp > 0);
  function creature(e: CreatureState) {
    const d = game!.content.enemies[e.def]; if (!d) return; const sc = d.scale ?? 1, art = BOSS_ART[d.id], hum = art ? art.vues : isHumanoid(d.sprite); let { view, flip } = viewOf(e.dir); if (!hum) { const cx = Math.cos(e.dir); flip = Math.abs(cx) > 0.18 ? cx < 0 : faceSeen.get(e) ?? false; faceSeen.set(e, flip); view = 'side'; }
    let [anim, f] = phase(e, 0.5); const q = e.telegraph; if (q && e.hp > 0 && (e.animT > 0.5 || Math.abs(q.t - e.animT) < 0.05)) { anim = 'attack'; f = (art?.leve ? 0.5 : 0.08) + (!calm && Math.floor(time * 9) % 2 ? 0.03 : 0); } // le coup reste armé tant que la zone se remplit
    const bx = art?.box ?? CREATURE_BOX[d.sprite] ?? [2.6, 2.4], k = `c|${art ? d.id : d.sprite}|${art ? '' : d.tint ?? ''}|${view}|${anim}|${f}`, s = sprite(k, bx[0], bx[1] + 0.35, bx[0] / 2, bx[1], c => (art ? art.draw(c, view as View, anim, f) : drawCreature(c, d.sprite, view as View, anim, f, d.tint)));
    const v = envol(e), x = v?.x ?? e.x, y = v?.y ?? e.y, fly = art ? (art.vole ? 0.8 : 1) : FLYERS[d.sprite] ? 0.8 : 1; if (e.leurre === undefined) shadow(x, y, (art?.ombre ?? (d.sprite === 'rabbit' || d.sprite === 'rat' || d.sprite === 'chicken' ? 0.2 : !art && bx[0] > 3 ? 0.62 : !art && bx[0] < 2.6 ? 0.36 : hum ? 0.36 : 0.4)) * sc * fly * (v ? 1 - Math.min(0.5, Math.abs(v.h) * 0.12) : 1)); // un reflet n'a pas d'ombre
    dorure(e, Math.max(0.8, sc)); if (e.ally) { world(); ctx.beginPath(); ctx.ellipse(e.x, e.y, 0.45 * sc, 0.18 * sc, 0, 0, TAU); ctx.strokeStyle = game!.adverse(e) ? 'rgba(226,84,62,.85)' : 'rgba(150,220,110,.75)'; ctx.lineWidth = 0.05; ctx.stroke(); }
    if (v && q?.move.saut === 'plafond' && v.h > 0.2) { world(); ln(ctx, [x, y - v.h - 0.8 * sc, x, y - v.h - 9], 0.05, 'rgba(236,230,244,.75)'); } else if (v && q?.move.saut === 'plongeon' && v.a < 1) { world(); for (const r of [0.6, 1]) { ctx.beginPath(); ctx.ellipse(x, y, r * sc * (0.6 + ((time * 0.8 + r) % 1) * 0.5), r * sc * 0.3, 0, 0, TAU); ctx.strokeStyle = 'rgba(180,232,238,.7)'; ctx.lineWidth = 0.06; ctx.stroke(); } }
    const alpha = (e.leurre !== undefined ? 0.78 : 1) * (v?.a ?? 1), h = v?.h ?? 0; ctx.globalAlpha = anim === 'dead' ? clamp(2.4 - e.animT, 0.1, 1) : e.life !== undefined && e.life < 2 ? 0.5 + 0.4 * Math.sin(time * 12) : alpha; blit(s, x, y - h, flip, sc); if (e.flash > 0 && anim !== 'dead') { ctx.globalAlpha = 0.65 * alpha; blit(white(k, s), x, y - h, flip, sc); } ctx.globalAlpha = 1;
  }
  const topOf = (d: EnemyDef) => (BOSS_ART[d.id]?.top ?? ({ bat: 1.25, spider: 0.75, snake: 0.6, rabbit: 0.6, rat: 0.45, fox: 0.65, chicken: 0.75, wolf: 0.95, lynx: 0.95, bull: 1.25, spiritwolf: 1, boar: 0.9, bear: 1.2, deer: 1.7, troll: 1.8, golem: 1.75, drac: 1.75, wyvern: 2.3, ghost: 1.55, knight: 1.75 } as Record<string, number>)[d.sprite] ?? 1.5) * (d.scale ?? 1);

  // ---- ressources et constructions
  function node(n: NodeState) {
    const d = game!.content.nodes[n.def]; if (!d) return; const fxX = n.x + 0.5, fy = n.y + 0.88, spent = n.respawnAt != null, sp = d.sprite; if (sp === 'fishspot') { if (!spent) { at(fxX, fy); drawFishSpot(ctx, time, hash(n.x, n.y)); } return; }
    const v = (hash(n.x, n.y, 21) * 5) | 0, clue = sp === 'indice', mq = ressource(d.id, v, game!.season(), spent), bx = clue ? CLUE_BOX : spent ? [1.4, 1.2] : NODE_BOX[sp] ?? [1.5, 1.5], s = sprite(`n|${clue || mq ? d.id : sp}|${v}|${season}|${spent}|${mq ? 'b' : d.tint ?? ''}`, bx[0], bx[1] + 0.4, bx[0] / 2, bx[1], c => mq ? drawNature(c, mq, TREES.has(sp) && !spent ? 0.75 : 0) : clue ? drawClue(c, d.id, v, spent) : drawNode(c, sp, v, game!.season(), spent, d.tint)); const hit = struck(n), jit = hit < 0.28 ? Math.sin(hit * 60) * 0.045 * (1 - hit / 0.28) : 0;
    const big = TREES.has(sp) && !spent; if (big) { const p = game!.state.player, dy = fy - p.y, dx = Math.abs(fxX - p.x); if (dy > -0.1 && dy < bx[1]) { const k = clamp((bx[0] * 0.55 - dx) * 2.5, 0, 1) * clamp((bx[1] - 0.2 - dy) * 2, 0, 1); ctx.globalAlpha = 1 - k * 0.6; } }
    if (SWAY.has(sp) && !spent) { const w = calm ? 0 : (big ? 0.016 : 0.045) * (Math.sin(time * 1.3 + n.x * 0.7 + n.y * 0.4) + 0.4 * Math.sin(time * 2.9 + n.x)) * (game!.state.weather === 'pluie' ? 1.9 : 1), q = S / s.px; ctx.setTransform(q, 0, -w - jit * 1.2, q, X(fxX), Y(fy)); ctx.drawImage(s.cv, -s.ax * s.px, -s.ay * s.px); } else blit(s, fxX + jit, fy);
    if (clue && !spent) { at(fxX + jit, fy); setLine(LINE); drawClueLive(ctx, d.id, v, calm ? 0 : time); }
    ctx.globalAlpha = 1;
  }
  /** Usure : voile sombre et fissures, sur ce qui est déjà peint. */
  const usure = (c: Ctx, w: number, h: number, dmg: number, sd: number) => { c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(40,22,20,${dmg * 0.13})`; c.fillRect(-2, -5, w + 4, h + 8); for (let i = 0; i < dmg * 3 * w; i++) { let a = hash(i, sd, 8) * w, b = h - 0.1 - hash(i, sd, 9) * Math.min(1.6, h * 0.8); const p = [a, b]; for (let j = 0; j < 4; j++) { a += (hash(i, j, 3) - 0.5) * 0.36; b += 0.05 + hash(i, j, 4) * 0.13; p.push(a, b); } ln(c, p, 0.05, INK); ln(c, p.map(q => q + 0.03), 0.018, 'rgba(255,236,200,.5)'); } };
  const fondDe = (m: Maquette, w: number, h: number, dmg: number, sd: number, neige = season === 'hiver') => sprite(`m|${m.id}|${neige}|${dmg}|${dmg ? sd : 0}`, m.w, m.h, m.ax, m.ay, c => { drawFond(c, m, neige); if (dmg) usure(c, w, h, dmg, sd); });
  /** Repère de l'emprise, calé au même pixel que le fond posé par `blit`. */
  const surFond = (s: Spr, x: number, y: number) => { const q = S / s.px; ctx.setTransform(S, 0, 0, S, q === 1 ? Math.round(X(x) - s.ax * s.px) + s.ax * s.px : X(x), q === 1 ? Math.round(Y(y) - s.ay * s.px) + s.ay * s.px : Y(y)); };
  const vie = (m: Maquette, s: Spr, x: number, y: number, t: number, cloche?: { color: string; color2?: string }) => { surFond(s, x, y); drawVie(ctx, m, calm ? 0 : t, cloche); };
  function structSprite(def: string, x: number, y: number, st?: StructState, part?: 'fond' | 'devant'): { s: Spr; w: number; h: number; spr: string; m?: Maquette } | null {
    const d = game!.content.builds[def]; if (!d) return null; const up = structUp(d.sprite, d.vert), wl = WALLISH.has(d.sprite), m = wl || d.sprite.startsWith('floor') ? maskOf(x, y, d.w, d.h, d.sprite, d.vert) : 0, sd = (hash(x, y, 5) * 3 | 0) + 1, dmg = st ? (st.hp < d.hp * 0.33 ? 2 : st.hp < d.hp * 0.66 ? 1 : 0) : 0, open = !!st?.open, wet = !!st?.crop?.watered;
    const mq = maquette(def, open); if (mq) return { s: fondDe(mq, d.w, d.h, dmg, sd, season === 'hiver' && !(game!.state.map.kind === 'logis' && !(x >= GARDEN.x && x < GARDEN.x + GARDEN.w && y >= GARDEN.y && y < GARDEN.y + GARDEN.h))), w: d.w, h: d.h, spr: d.sprite, m: mq };
    const s = sprite(`s|${d.sprite}|${d.w}x${d.h}|${m}|${sd}|${season}|${dmg}|${open}|${wet}|${d.vert ? 'v' + (part ?? '') : ''}`, d.w + 1, d.h + up + 0.7, 0.5, up + 0.35, c => { drawStruct(c, d.sprite, d.w, d.h, { mask: m, seed: sd, open, season: game!.season(), watered: wet, vert: d.vert, part }); if (dmg) usure(c, d.w, d.h, dmg, sd); });
    return { s, w: d.w, h: d.h, spr: d.sprite };
  }
  /** Ce que montre le piédestal de l'autel : toujours une bourse, puis davantage selon les deniers de la caisse. */
  const bourses = (or = 0) => (or >= 5000 ? 3 : or >= 1000 ? 2 : or > 0 ? 1 : 0);
  function struct(e: StructState, part?: 'fond' | 'devant') {
    const r = structSprite(e.def, e.x, e.y, e, part); if (!r) return; const d = game!.content.builds[e.def], hit = struck(e), jit = hit < 0.3 ? Math.sin(hit * 55) * 0.05 * (1 - hit / 0.3) : 0; const p = game!.state.player, up = d.vert ? 0 : r.m ? r.m.f.u : structUp(d.sprite); if (up > 1 && !FLAT.has(d.sprite) && p.y < e.y + 0.6 && p.y > e.y - up && p.x > e.x - 0.2 && p.x < e.x + r.w + 0.2) ctx.globalAlpha = 0.55;
    blit(r.s, e.x + jit, e.y); at(e.x + jit, e.y); setLine(LINE); if (d.altar && r.m) surFond(r.s, e.x + jit, e.y), drawCalque(ctx, 'autel_bourses', bourses(e.gold)); const cloche = e.bell && game!.content.items[e.bell.id]?.icon; if (r.m?.vie) { if (!e.out) vie(r.m, r.s, e.x + jit, e.y, (time + (e.sid % 7) * 0.7) * (e.queue?.length ? 1.6 : 1), cloche); } else if (!e.out) drawStructAnim(ctx, d.sprite, r.w, r.h, time + (e.sid % 7), !!e.queue?.length, night, e.banner, game!.season() === 'hiver', cloche); ctx.globalAlpha = 1;
    if (d.farm && e.crop) { const cd = game!.content.crops[e.crop.id], g = Math.floor(clamp(e.crop.growth, 0, 1) * 12) / 12, c = cd?.color ?? '#d9b84a', s = sprite(`k|${c}|${g}|${r.w}x${r.h}`, r.w + 0.6, r.h + 1, 0.3, 0.8, q => drawCrop(q, r.w, r.h, g, c, 0)); blit(s, e.x, e.y); if (g >= 1 && !calm && Math.random() < 0.02) fx.emit(e.x + Math.random() * r.w, e.y + Math.random() * r.h, 1, ['#ffe9a0'], 0.1, 0.6, 0.05, 0.9, 0, 0, 0.4); }
    const sm = !calm && (r.m ? FUMEE[e.def] : smokeAt(d.sprite, r.w, r.h)); if (sm && (d.sprite === 'campfire' || d.sprite === 'house' || d.sprite === 'longhouse' || d.sprite === 'logis' || d.sprite === 'manor' || d.sprite === 'woodcutter' || e.queue?.length) && Math.random() < 0.05) fx.smoke(e.x + sm[0], e.y + sm[1]);
  }
  /** Autel d'une quête : même pierre que celui du domaine, hors de la liste des constructions. */
  type QA = ReturnType<IGame['questAltars']>[number]; let sieged: { id: string; hp: number; t: number } | null = null;
  function altar(a: QA) {
    if (!sieged || sieged.id !== a.quest) { if (a.held || !sieged) sieged = { id: a.quest, hp: a.hp, t: -99 }; } else { if (a.hp < sieged.hp) sieged.t = time; sieged.hp = a.hp; }
    const hit = sieged?.id === a.quest ? time - sieged.t : 9, jit = hit < 0.3 ? Math.sin(hit * 55) * 0.05 * (1 - hit / 0.3) : 0, mq = maquette('autel'), up = mq ? mq.f.u : structUp('altar'), p = game!.state.player, dmg = a.hp < a.hpMax * 0.33 ? 2 : a.hp < a.hpMax * 0.66 ? 1 : 0;
    const s = mq ? fondDe(mq, 2, 2, dmg, 2) : sprite(`autel|${season}|${dmg}`, 3, 2 + up + 0.7, 0.5, up + 0.35, c => { drawStruct(c, 'altar', 2, 2, { seed: 2, season: game!.season() }); if (dmg) { c.globalCompositeOperation = 'source-atop'; c.fillStyle = `rgba(40,22,20,${dmg * 0.13})`; c.fillRect(-1, -4, 5, 8); } });
    if (p.y < a.y + 0.6 && p.y > a.y - up && p.x > a.x - 0.2 && p.x < a.x + 2.2) ctx.globalAlpha = 0.55; blit(s, a.x + jit, a.y); if (!a.bas && mq) vie(mq, s, a.x + jit, a.y, time); else if (!a.bas) { at(a.x + jit, a.y); setLine(LINE); drawStructAnim(ctx, 'altar', 2, 2, calm ? 1 : time, false, night); } ctx.globalAlpha = 1;
  }
  function drop(o: MapState['drops'][number]) {
    if (o.bag) return blit(sprite('tombe', 1, 1, 0.5, 0.75, drawTombe), o.x, o.y);
    const g = !o.item, ic: IconSpec = g ? { shape: 'coin', color: '#e2b83c' } : game!.content.items[o.item!.id]?.icon ?? { shape: 'gear', color: '#a59b88' }, c = o.item?.rarity ? RAR[o.item.rarity] : undefined, b = Math.sin(time * 3 + o.did) * 0.05; shadow(o.x, o.y, 0.2); screen();
    if (c) { const r = 0.62 * S, q = 0.65 + 0.2 * Math.sin(time * 4 + o.did), x = X(o.x), y = Y(o.y - 0.25), gr = ctx.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, rgba(c, 0.75 * q)); gr.addColorStop(1, rgba(c, 0)); ctx.fillStyle = gr; ctx.fillRect(x - r, y - r, r * 2, r * 2); if (o.item!.rarity !== 'magique') { const h = 1.7 * S, l = ctx.createLinearGradient(0, y - h, 0, y); l.addColorStop(0, rgba(c, 0)); l.addColorStop(1, rgba(c, 0.6 * q)); ctx.fillStyle = l; ctx.fillRect(x - S * 0.07, y - h, S * 0.14, h); } }
    const z = 0.56 * S, v = icon(ic, z); ctx.drawImage(v, Math.round(X(o.x) - v.width / 2), Math.round(Y(o.y - 0.28 + b) - v.height / 2));
  }
  function projectile(p: MapState['projectiles'][number]) {
    const a = Math.atan2(p.vy, p.vx), y = p.y - 0.55; shadow(p.x, p.y, 0.14, 0.2); ctx.setTransform(S, 0, 0, S, X(p.x), Y(y)); ctx.rotate(a); setLine(LINE);
    if (p.lance === 'hachette') { // petite hachette qui tournoie, tranchant en avant
      ctx.rotate(time * 20 + p.pid); const arc = (d: number, c: string) => { ctx.beginPath(); ctx.arc(0, 0, 0.34, d - 0.95, d - 0.2); ctx.strokeStyle = c; ctx.lineWidth = 0.05; ctx.stroke(); }; arc(0, 'rgba(235,240,245,.55)'); arc(Math.PI, 'rgba(235,240,245,.25)'); setLine(LINE);
      poly(ctx, [-0.36, -0.035, 0.34, -0.035, 0.34, 0.035, -0.36, 0.035], '#7a5230'); poly(ctx, [0.12, -0.05, 0.3, -0.05, 0.3, 0.05, 0.36, 0.27, 0.21, 0.31, 0.06, 0.27, 0.12, 0.05], '#aab4be'); poly(ctx, [0.07, 0.25, 0.21, 0.24, 0.35, 0.25, 0.21, 0.3], '#f2f6fa', 0); return;
    }
    if (p.lance) { // couteau d'acier ; enduit, il laisse une traînée de poison
      if (p.lance === 'couteau_poison') { const w = Math.sin(time * 30 + p.pid) * 0.03; poly(ctx, [-1.05, w, -0.2, -0.07, -0.2, 0.07], 'rgba(122,170,50,.5)', 0); poly(ctx, [-0.7, w, -0.2, -0.035, -0.2, 0.035], 'rgba(190,228,110,.75)', 0); if (Math.random() < 0.5) fx.emit(p.x, p.y, 1, ['#a5d052', '#54742c'], 0.4, 0.3, 0.06, 0.4, 1, 0, 0.55); }
      poly(ctx, [-0.28, -0.04, -0.06, -0.04, -0.06, 0.04, -0.28, 0.04], '#5a3f2a'); poly(ctx, [-0.07, -0.1, -0.02, -0.1, -0.02, 0.1, -0.07, 0.1], '#8a929b'); poly(ctx, [-0.02, -0.07, 0.24, -0.065, 0.42, 0, 0.24, 0.065, -0.02, 0.07], '#c3ccd5'); poly(ctx, [0, -0.045, 0.23, -0.04, 0.37, 0, 0, 0], '#f2f6fa', 0); return;
    }
    if (p.kind === 'arrow' || p.kind === 'bolt') { ctx.rotate(Math.PI / 2); ctx.scale(0.85, p.kind === 'bolt' ? 0.65 : 0.85); drawHeld(ctx, { shape: 'arrow', color: DYE.fer, color2: '#8a6040' }); return; }
    const c = ({ fire: ['#d9532b', '#f0a03a', '#fff0b0'], frost: ['#4f8fb8', '#9fdcf0', '#f2fdff'], poison: ['#54742c', '#a5d052', '#ecf6b0'], holy: ['#c9973a', '#ffe38a', '#fffdf0'] } as Record<string, string[]>)[p.kind] ?? ['#888', '#bbb', '#fff'], r = Math.max(0.14, p.r * 0.6), w = Math.sin(time * 30) * 0.03;
    if (p.trait) { poly(ctx, [-r * 3.4, w, -r * 0.4, -r * 0.95, -r * 0.4, r * 0.95], rgba(c[0], 0.55), 0); ell(ctx, r * 1.6, 0, r * 1.2, r, rgba(c[1], 0.75), 0); if (Math.random() < 0.4) fx.emit(p.x, p.y, 1, [c[1], c[0]], 0.4, 0.3, 0.06, 0.35, 1, 0, 0.55); ctx.rotate(Math.PI / 2); ctx.scale(0.85, 0.85); drawHeld(ctx, { shape: 'arrow', color: c[1], color2: '#8a6040' }); return; }
    poly(ctx, [-r * 3.4, w, -r * 0.4, -r * 0.95, -r * 0.4, r * 0.95], rgba(c[0], 0.55), 0); if (p.kind === 'frost') poly(ctx, [r * 1.7, 0, 0, -r, -r * 1.4, 0, 0, r], c[1]); else ell(ctx, 0, 0, r * 1.15, r, c[1]); ell(ctx, r * 0.2, 0, r * 0.55, r * 0.5, c[2], 0); if (Math.random() < 0.5) fx.emit(p.x, p.y, 1, [c[1], c[0]], 0.4, 0.3, 0.07, 0.35, 1, 0, 0.55);
  }
  function zone(z: DangerZone, k: number) {
    ctx.beginPath(); if (z.form === 'cercle') ctx.arc(z.x, z.y, z.r * k, 0, TAU); else if (z.form === 'anneau') { ctx.arc(z.x, z.y, lerp(z.r0, z.r, k), 0, TAU); ctx.moveTo(z.x + z.r0, z.y); ctx.arc(z.x, z.y, z.r0, 0, TAU, true); } else if (z.form === 'arc') { ctx.moveTo(z.x, z.y); ctx.arc(z.x, z.y, z.r * k, z.dir - z.half, z.dir + z.half); ctx.closePath(); }
    else { const c = Math.cos(z.dir), s = Math.sin(z.dir), l = z.len * k, w = z.w / 2; ctx.moveTo(z.x - s * w, z.y + c * w); ctx.lineTo(z.x + c * l - s * w, z.y + s * l + c * w); ctx.lineTo(z.x + c * l + s * w, z.y + s * l - c * w); ctx.lineTo(z.x + s * w, z.y - c * w); ctx.closePath(); }
  }
  function telegraph(e: CreatureState) {
    world(); for (const z of e.telegraph!.zones) { const k = clamp(z.t / z.max, 0, 1); zone(z, 1); ctx.fillStyle = 'rgba(190,40,28,.2)'; ctx.fill(); ctx.strokeStyle = 'rgba(255,196,120,.95)'; ctx.lineWidth = 0.07; ctx.setLineDash([0.3, 0.18]); ctx.lineDashOffset = -time; ctx.stroke(); ctx.setLineDash([]); zone(z, k); ctx.fillStyle = `rgba(214,58,34,${0.25 + k * 0.25})`; ctx.fill(); if (z.form === 'anneau') { ctx.beginPath(); ctx.arc(z.x, z.y, z.r0 - 0.1, 0, TAU); ctx.strokeStyle = 'rgba(190,232,170,.9)'; ctx.lineWidth = 0.06; ctx.stroke(); } }
  }
  /** Sol qui brûle encore après l'attaque : une nappe sombre, des flammèches de l'élément du maître. */
  function traces(e: CreatureState, d: EnemyDef) {
    const col = DMG_COL[d.dmgType ?? 'feu'] === DMG_COL.physique ? DMG_COL.feu : DMG_COL[d.dmgType ?? 'feu']; world();
    for (const z of e.traces!) { const a = clamp(z.t * 2, 0, 1); zone(z, 1); ctx.fillStyle = `rgba(36,20,24,${0.42 * a})`; ctx.fill(); ctx.strokeStyle = rgba(col, 0.75 * a); ctx.lineWidth = 0.06; ctx.stroke(); if (z.form !== 'cercle') continue; for (let i = 0; i < 9; i++) { const q = hash(i, z.x * 10 | 0, 7) * TAU, r = Math.sqrt(hash(i, z.y * 10 | 0, 9)) * z.r * 0.85, h = (0.2 + 0.13 * Math.sin((calm ? 0 : time) * 8 + i * 2)) * a, x = z.x + Math.cos(q) * r, y = z.y + Math.sin(q) * r; poly(ctx, [x - 0.09, y, x, y - h * 1.5, x + 0.09, y], rgba(col, 0.85 * a), 0); poly(ctx, [x - 0.045, y, x, y - h * 0.8, x + 0.045, y], `rgba(255,246,214,${0.9 * a})`, 0); } }
  }

  // ---- lumière
  const glows = new Map<string, HTMLCanvasElement>(), glowOf = (col: string) => { let g = glows.get(col); if (!g) { g = mkCanvas(96, 96); const c = g.getContext('2d')!, r = c.createRadialGradient(48, 48, 0, 48, 48, 48); r.addColorStop(0, rgba(col, 1)); r.addColorStop(0.35, rgba(col, 0.72)); r.addColorStop(0.7, rgba(col, 0.24)); r.addColorStop(1, rgba(col, 0)); c.fillStyle = r; c.fillRect(0, 0, 96, 96); glows.set(col, g); } return g; };
  let lightCv: HTMLCanvasElement | null = null, itemLight = 0, itemLightT = -9;
  /** Donjons : on y voit mieux que sous terre, chaque bâtiment a sa teinte. */
  const HALL: Record<string, number[]> = { bastion: [98, 88, 84], abbaye: [104, 98, 86], manoir: [88, 72, 92], tour: [78, 90, 116], citadelle: [84, 66, 92] };
  const WARM = '#ffb468', DIV = 6;
  function lighting(m: MapState, x0: number, y0: number, x1: number, y1: number) {
    const g = game!, st = g.state, dl = m.dark ? 0 : clamp(g.daylight(), 0, 1); let a: number[];
    if (m.dark) a = m.theme === 'antre' ? [66, 50, 58] : m.theme === 'crypte' ? [52, 56, 76] : HALL[m.theme ?? ''] ?? [60, 52, 56]; else { const w = Math.max(0, 1 - Math.abs(dl - 0.45) / 0.45), eve = g.hour() > 12 ? 1 : 0.55; a = [lerp(78, 255, dl), lerp(88, 255, dl), lerp(146, 255, dl)]; a[0] = Math.min(255, a[0] + 26 * w * eve); a[1] -= 14 * w * eve; a[2] -= 46 * w * eve; const wq = st.weather === 'pluie' ? 0.8 : st.weather === 'brume' ? 0.93 : 1; if (wq < 1) { a[0] *= wq * 0.96; a[1] *= wq; a[2] *= wq * 1.04; } }
    night = 1 - dl; if (a[0] > 250 && a[1] > 250 && a[2] > 250) return;
    const w = Math.ceil(canvas.width / DIV), h = Math.ceil(canvas.height / DIV); if (!lightCv || lightCv.width !== w || lightCv.height !== h) lightCv = mkCanvas(w, h); const c = lightCv.getContext('2d')!; c.globalCompositeOperation = 'source-over'; c.globalAlpha = 1; c.fillStyle = `rgb(${a.map(v => clamp(v, 0, 255) | 0).join()})`; c.fillRect(0, 0, w, h); c.globalCompositeOperation = 'screen';
    const L = (x: number, y: number, r: number, col: string, k: number, flick = 0) => { if (x < x0 - r || x > x1 + r || y < y0 - r || y > y1 + r) return; const q = flick ? 1 + 0.045 * Math.sin(time * 9 + flick) + 0.035 * Math.sin(time * 17.3 + flick * 2) : 1, R = r * q * S / DIV; c.globalAlpha = clamp(k, 0, 1); c.drawImage(glowOf(col), X(x) / DIV - R, Y(y) / DIV - R, R * 2, R * 2); };
    const f = m.dark ? 1 : clamp(night * 1.25, 0, 1), p = st.player; if (time - itemLightT > 0.5) { itemLightT = time; itemLight = 0; const it = g.content.items; for (const e of Object.values(p.equip)) if (e) itemLight = Math.max(itemLight, it[e.id]?.light ?? 0); p.bar.forEach(b => { const l = b?.k === 'objet' ? it[b.id]?.light ?? 0 : 0; if (l > itemLight && g.count(b!.id) > 0) itemLight = l; }); }
    L(p.x, p.y - 0.5, m.dark ? 4.2 : 3, '#b9b4b0', (m.dark ? 0.5 : 0.24) * f); if (itemLight) L(p.x, p.y - 0.6, itemLight * GLOW, WARM, 0.95 * f, 3);
    for (const e of m.structs) { const d = g.content.builds[e.def]; if (d?.light && !e.out) L(e.x + d.w / 2, e.y + d.h - 0.6, d.light * GLOW, WARM, 0.95 * f, e.sid + 1); else if (d && (d.sprite === 'house' || d.sprite === 'longhouse' || d.sprite === 'manor')) L(e.x + d.w / 2, e.y + d.h, HOUSE_GLOW, WARM, 0.55 * f); else if (d?.sprite === 'mineshaft') L(e.x + LANTERNE[0], e.y + LANTERNE[1], HOUSE_GLOW, WARM, 0.6 * f, e.sid + 1); } if (m.kind === 'arene') for (const q of RING) if (q.torch) L(q.x, q.y - 2, 6.5, WARM, 0.95 * f, q.x + q.y * 3); for (const d of m.decor) if (d.kind === 'torch' || d.kind === 'candles') L(TX(d.x) + 0.5, TX(d.y) + (d.kind === 'torch' ? 0.1 : 0.7), DECOR_GLOW[d.kind], WARM, 0.92 * f, d.x + d.y * 3);
    if (m === st.world) for (const a of g.questAltars()) if (!a.bas) L(a.x + 1, a.y + 0.8, 4 * GLOW, '#9fd4e8', 0.95 * f, a.x + 1);
    for (const q of m.projectiles) if (q.kind !== 'arrow' && q.kind !== 'bolt') L(q.x, q.y - 0.5, 2.6, q.kind === 'frost' ? '#8fd0f0' : q.kind === 'poison' ? '#a5d052' : q.kind === 'fire' ? '#ff9a4a' : '#ffe9a8', 0.9 * f); for (const q of m.portals) if (q.kind === 'sortie') L(TX(q.x) + 0.5, TX(q.y), 4, '#dfe8c8', 0.85 * f); else if (q.kind === 'cave') L(TX(q.x) + 0.5, TX(q.y) + 0.5, 1.8, '#8a86b8', 0.3 * f);
    for (const e of m.creatures) if (e.hp > 0) { const s = g.content.enemies[e.def]?.sprite, lu = BOSS_ART[e.def]?.lueur; if (lu) L(e.x, e.y - 0.8, e.boss || e.leurre !== undefined ? 3.8 : 2.8, lu, 0.6 * f); else if (s === 'ghost' || s === 'spiritwolf') L(e.x, e.y - 0.6, 2.4, '#8fd6dc', 0.6 * f); else if (e.boss) L(e.x, e.y - 0.6, 3.4, '#e08a6a', 0.45 * f); } for (const s of fx.shapes) if (s.k === 'burst' || s.k === 'ring') L(s.x, s.y, s.r * 2, s.col, (1 - s.t / s.life) * 0.7 * f);
    for (let y = Math.max(0, Math.floor(y0) - 2); y <= Math.min(m.h - 1, y1 + 2); y++) for (let x = Math.max(0, Math.floor(x0) - 2); x <= Math.min(m.w - 1, x1 + 2); x++) if (m.tiles[y * m.w + x] === T.LAVA && (x + y) % 2 === 0) L(x + 0.5, y + 0.5, LAVA_GLOW, '#ff7a3a', 0.5 * f, x);
    if (!m.dark) for (const n of m.npcs) if (m.tiles[(n.y | 0) * m.w + (n.x | 0)] === T.WOODFLOOR) L(n.x, n.y - 0.4, ROOM_GLOW, WARM, 0.75 * f, n.eid + 1); // chandelles des logis
    for (const q of m.drops) if (q.bag) L(q.x, q.y - 0.25, TOMBE_GLOW, '#5fe3f2', 0.75 * f);
    for (const q of glowNodes) L(q.x + 0.5, q.y + 0.4, CRYSTAL_GLOW, '#7fd0dc', 0.65 * f, q.x); for (const q of clueNodes) if (q.def === 'veilleuse') L(q.x + 0.5, q.y + 0.05, CLUE_GLOW, WARM, 0.8 * f, q.x + q.y * 3);
    c.globalAlpha = 1; c.globalCompositeOperation = 'darken'; c.fillStyle = `rgb(255,${lerp(255, 238, f) | 0},${lerp(255, 204, f) | 0})`; c.fillRect(0, 0, w, h); // la nuit reste chaude au coeur des feux
    screen(); ctx.globalCompositeOperation = 'multiply'; ctx.imageSmoothingEnabled = true; ctx.drawImage(lightCv, 0, 0, w * DIV, h * DIV); ctx.globalCompositeOperation = 'source-over';
  }
  let glowNodes: NodeState[] = [], clueNodes: NodeState[] = [];
  // ---- brouillard d'exploration
  let fogCv: HTMLCanvasElement | null = null, fogImg: ImageData | null = null;
  function fog(m: MapState, x0: number, y0: number, x1: number, y1: number) {
    const ax = Math.floor(x0) - 1, ay = Math.floor(y0) - 1, w = Math.ceil(x1) - ax + 2, h = Math.ceil(y1) - ay + 2; if (!fogCv || fogCv.width !== w || fogCv.height !== h) { fogCv = mkCanvas(w, h); fogImg = fogCv.getContext('2d')!.createImageData(w, h); } const d = new Uint32Array(fogImg!.data.buffer), n = 0xff16100f;
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) { const a = ax + x, b = ay + y; d[y * w + x] = a >= 0 && b >= 0 && a < m.w && b < m.h && m.explored[b * m.w + a] ? 0x0016100f : n; } fogCv.getContext('2d')!.putImageData(fogImg!, 0, 0); screen(); ctx.imageSmoothingEnabled = true; ctx.drawImage(fogCv, X(ax), Y(ay), w * S, h * S);
  }
  // ---- eau, lave et ambiance
  function water(m: MapState, x0: number, y0: number, x1: number, y1: number) {
    world(); ctx.lineCap = 'round'; ctx.beginPath(); const lava: number[] = []; const a = Math.max(0, x0 | 0), b = Math.min(m.w - 1, x1 | 0), t = m.tiles, w = m.w;
    for (let y = Math.max(1, y0 | 0); y <= Math.min(m.h - 2, y1 | 0); y++) for (let x = a; x <= b; x++) { const v = t[y * w + x]; if (v === T.LAVA) { if (hash(x, y, 7) < 0.4) lava.push(x, y); continue; } if (v !== T.WATER && v !== T.DEEP) continue; const q = hash(x, y, 7); if (q > 0.42) continue; const u = t[(y - 1) * w + x]; if (u !== v && u !== T.WATER && u !== T.DEEP) continue; const k = (time * 0.22 + q * 9) % 1, L = Math.sin(k * Math.PI) * 0.24; if (L < 0.04) continue; const cx = x + 0.3 + hash(x, y, 8) * 0.4 + k * 0.25, cy = y + 0.3 + hash(x, y, 9) * 0.4; ctx.moveTo(cx - L, cy); ctx.quadraticCurveTo(cx - L / 2, cy - 0.09, cx, cy); ctx.quadraticCurveTo(cx + L / 2, cy + 0.07, cx + L, cy - 0.01); }
    ctx.strokeStyle = 'rgba(214,236,230,.62)'; ctx.lineWidth = 0.045; ctx.stroke(); for (let i = 0; i < lava.length; i += 2) { const k = (time * 0.5 + hash(lava[i], lava[i + 1], 2) * 3) % 1; ell(ctx, lava[i] + 0.5, lava[i + 1] + 0.5, 0.05 + k * 0.14, 0.04 + k * 0.1, rgba('#ffd66a', 1 - k), 0); }
  }
  function weather(dt: number, w: number, h: number) {
    const g = game!, st = g.state, m = st.map; if (m.kind === 'grotte') return; screen(); if (m.kind === 'logis') { ctx.save(); ctx.beginPath(); ctx.rect(X(GARDEN.x), Y(GARDEN.y - 0.4), GARDEN.w * S, (GARDEN.h + 0.4) * S); ctx.clip(); try { sky(w, h); } finally { ctx.restore(); } } else sky(w, h); void dt;
  }
  /** Pluie, neige, brume, feuilles et lucioles. Au logis, seul le jardin est à ciel ouvert. */
  function sky(w: number, h: number) {
    const g = game!, st = g.state, u = dpr, t = calm ? 0 : time, kind = st.weather, cx = camX * S, cy = camY * S; const wrap = (v: number, n: number) => ((v % n) + n) % n;
    if (kind === 'pluie') { ctx.beginPath(); const n = 150; for (let i = 0; i < n; i++) { const L = (13 + hash(i, 4) * 12) * u, x = wrap(hash(i, 1) * w * 1.2 - t * 130 * u - cx, w + 60) - 30, y = wrap(hash(i, 2) * h * 1.2 + t * (780 + hash(i, 3) * 260) * u - cy, h + 60) - 30; ctx.moveTo(x, y); ctx.lineTo(x - L * 0.18, y + L); } ctx.strokeStyle = 'rgba(206,224,232,.5)'; ctx.lineWidth = 1.3 * u; ctx.stroke(); world(); ctx.beginPath(); for (let i = 0; i < 26; i++) { const k = (t * 1.8 + hash(i, 5)) % 1, s = Math.floor(t * 1.8 + hash(i, 5)), x = camX + (hash(i, s, 6) - 0.5) * w / S, y = camY + (hash(i, s, 7) - 0.5) * h / S; ctx.moveTo(x + 0.04 + k * 0.13, y); ctx.ellipse(x, y, 0.04 + k * 0.13, (0.04 + k * 0.13) * 0.45, 0, 0, TAU); } ctx.strokeStyle = 'rgba(214,232,236,.42)'; ctx.lineWidth = 0.03; ctx.stroke(); }
    else if (kind === 'neige') { ctx.fillStyle = 'rgba(250,252,252,.92)'; for (let i = 0; i < 170; i++) { const q = hash(i, 3), r = (1.2 + q * 2.2) * u, x = wrap(hash(i, 1) * w + Math.sin(t * 0.8 + i) * 22 * u - t * 26 * u - cx, w + 20) - 10, y = wrap(hash(i, 2) * h + t * (42 + q * 55) * u - cy, h + 20) - 10; ctx.beginPath(); ctx.arc(x, y, r, 0, TAU); ctx.fill(); } }
    else if (kind === 'brume') { const gl = glowOf('#d5dad4'); ctx.fillStyle = 'rgba(206,212,206,.2)'; ctx.fillRect(0, 0, w, h); ctx.globalAlpha = 0.3; for (let i = 0; i < 9; i++) { const R = (260 + hash(i, 1) * 240) * u, x = wrap(hash(i, 2) * w + t * (9 + i) * u - cx * 0.8, w + R * 2) - R, y = wrap(hash(i, 3) * h - cy * 0.8, h + R) - R / 2; ctx.drawImage(gl, x - R, y - R * 0.45, R * 2, R * 0.9); } ctx.globalAlpha = 1; }
    if (calm) return; const s = g.season(), bio = g.biomeAt(camX | 0, camY | 0); if (kind !== 'pluie' && s === 'automne' && (bio === 'foret' || bio === 'plaine')) for (let i = 0; i < 12; i++) { const x = wrap(hash(i, 11) * w + t * 34 * u + Math.sin(t + i) * 40 * u - cx, w + 40) - 20, y = wrap(hash(i, 12) * h + t * (30 + i * 2) * u - cy, h + 40) - 20; ctx.save(); ctx.translate(x, y); ctx.rotate(t * 1.4 + i); ctx.fillStyle = ['#c8702c', '#b5472a', '#d9a03a'][i % 3]; ctx.beginPath(); ctx.ellipse(0, 0, 4.6 * u, 2.3 * u, 0, 0, TAU); ctx.fill(); ctx.restore(); }
    if (night > 0.6 && s !== 'hiver' && kind === 'clair' && bio !== 'neige') for (let i = 0; i < 14; i++) { const a = Math.max(0, Math.sin(t * 1.3 + i * 2.1)); if (a < 0.05) continue; const x = wrap(hash(i, 13) * w + Math.sin(t * 0.5 + i) * 50 * u - cx, w), y = wrap(hash(i, 14) * h + Math.cos(t * 0.4 + i * 1.3) * 36 * u - cy, h); ctx.fillStyle = `rgba(214,240,120,${a * 0.25})`; ctx.beginPath(); ctx.arc(x, y, 6 * u, 0, TAU); ctx.fill(); ctx.fillStyle = `rgba(240,255,170,${a})`; ctx.beginPath(); ctx.arc(x, y, 1.8 * u, 0, TAU); ctx.fill(); }
  }

  // ---- informations au-dessus du monde
  const label = (t: string, x: number, y: number, z: number, col = '#fff1d0', weight = 600) => { ctx.font = `${weight} ${z * dpr}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round'; ctx.strokeStyle = 'rgba(42,28,25,.9)'; ctx.lineWidth = z * 0.26 * dpr; ctx.strokeText(t, x, y); ctx.fillStyle = col; ctx.fillText(t, x, y); };
  const bar = (x: number, y: number, w: number, h: number, k: number, col: string) => { x = Math.round(x - w / 2); y = Math.round(y); w = Math.round(w); h = Math.round(h); const b = Math.max(1, Math.round(1.4 * dpr)); ctx.fillStyle = INK; ctx.fillRect(x - b, y - b, w + 2 * b, h + 2 * b); ctx.fillStyle = '#5b4238'; ctx.fillRect(x, y, w, h); ctx.fillStyle = col; ctx.fillRect(x, y, Math.round(w * clamp(k, 0, 1)), h); ctx.fillStyle = 'rgba(255,244,214,.3)'; ctx.fillRect(x, y, Math.round(w * clamp(k, 0, 1)), Math.max(1, Math.round(h * 0.35))); };
  const statuses = (a: Actor, y: number) => { if (!a.statuses.length) return; const z = 15 * dpr, n = a.statuses.length; a.statuses.forEach((s, i) => ctx.drawImage(icon(STAT_ICON[s.id], z), X(a.x) + (i - n / 2) * z, y - z)); };
  function marker(i: number) { let r = marks.get(i); if (!r || time - r.t > 1) marks.set(i, r = { t: time + (i % 7) * 0.03, q: npcMark(game!, i) }); return r.q; }
  /** Losange orange vif : histoire. Rond jaune : quête unique. Carré de parchemin : annonce. « ! » : à prendre ; « ? » : à rendre. Quête en cours ou sans quête : aucun repère. */
  function badge(x: number, y: number, kind: QuestKind, sign: '!' | '?') {
    const r = 11 * dpr, col = QUEST_COLOR[kind]; ctx.beginPath(); if (kind === 'principale') { const k = r * 1.25; ctx.moveTo(x, y - k); ctx.lineTo(x + k, y); ctx.lineTo(x, y + k); ctx.lineTo(x - k, y); ctx.closePath(); } else if (kind === 'unique') ctx.arc(x, y, r, 0, TAU); else ctx.rect(x - r * 0.9, y - r * 0.9, r * 1.8, r * 1.8);
    ctx.lineJoin = 'round'; ctx.strokeStyle = INK; ctx.lineWidth = 5 * dpr; ctx.stroke(); ctx.fillStyle = col; ctx.fill();
    ctx.font = `800 ${17 * dpr}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.fillText(sign, x, y + dpr);
  }
  function overlays(m: MapState, x0: number, y0: number, x1: number, y1: number) {
    const g = game!, p = g.state.player, inV = (a: { x: number; y: number }, q = 2) => a.x > x0 - q && a.x < x1 + q && a.y > y0 - q && a.y < y1 + q + 1, lit = (a: { x: number; y: number }) => m.kind === 'monde' || !!m.explored[(a.y | 0) * m.w + (a.x | 0)]; for (const n of clueNodes) if (lit(n)) { at(n.x + 0.5, n.y + 0.88); drawClueSpark(ctx, n.def, calm ? 0 : time, hash(n.x, n.y, 4)); } screen();
    for (const e of m.creatures) { if (e.hp <= 0 || !inV(e) || !lit(e)) continue; const d = g.content.enemies[e.def]; if (!d) continue; const y = Y(e.y - topOf(d)) - 6 * dpr; if (e.leurre !== undefined || (e.boss && (e.telegraph?.move.saut || reflets(m, e)))) continue; if (e.boss || d.ai === 'boss') { bar(X(e.x), y, 92 * dpr, 8 * dpr, e.hp / e.hpMax, '#c23a2c'); label(d.name, X(e.x), y - 12 * dpr, 14, '#ffd9a0', 700); statuses(e, y - 20 * dpr); } else { const h = e.hp < e.hpMax - 0.01; if (h) bar(X(e.x), y, 36 * dpr, 4 * dpr, e.hp / e.hpMax, g.adverse(e) ? '#c23a2c' : '#7fb84a'); statuses(e, y - (h ? 3 : 0) * dpr); } }
    m.npcs.forEach((n, i) => { if (!inV(n)) return; const d = g.content.npcs[n.def]; if (!d) return; const near = Math.hypot(n.x - p.x, n.y - p.y) < 5, mk = marker(i), y = Y(n.y - (d.board ? 1.75 : 1.62)); if (near) { label(d.name, X(n.x), y - 3 * dpr, 13, mk ? QUEST_COLOR[mk.k] : undefined); if (Math.hypot(n.x - p.x, n.y - p.y) < 2.6) label(d.title, X(n.x), y - 17 * dpr, 11, '#dfc793', 500); }
      if (mk) { const by = y - (near ? (Math.hypot(n.x - p.x, n.y - p.y) < 2.6 ? 45 : 27) : 10) * dpr + (calm ? 0 : Math.sin(time * 3.4 + i) * 2.5 * dpr); badge(X(n.x), by - 4 * dpr, mk.k, mk.m === '!' ? '!' : '?'); } });
    for (const v of m.villagers) { if (!inV(v)) continue; if (Math.hypot(v.x - p.x, v.y - p.y) < 3.5) label(v.name, X(v.x), Y(v.y - 1.62), 12, '#cfe4f2'); { const mk = villagerMark(g, v.id); if (mk) badge(X(v.x), Y(v.y - 1.62) - 21 * dpr + (calm ? 0 : Math.sin(time * 3.4 + v.id) * 2.5 * dpr), mk.k, '?'); } if (v.hp < v.hpMax - 0.01 && v.hp > 0) bar(X(v.x), Y(v.y - 1.5), 34 * dpr, 4 * dpr, v.hp / v.hpMax, '#6fa3d8'); if (v.mood < 25 && Math.sin(time * 2 + v.id) > 0) label('...', X(v.x) + 0.35 * S, Y(v.y - 1.5), 16, '#f0a08a', 800); }
    for (const e of m.structs) { if (!inV(e, 5)) continue; const d = g.content.builds[e.def]; if (!d) continue; if ((struck(e) < 4 || d.altar) && e.hp < d.hp) bar(X(e.x + d.w / 2), Y(e.y + d.h) + 3 * dpr, Math.min(70, d.w * 34) * dpr, 4 * dpr, e.hp / d.hp, '#d9a03e'); if (e.queue?.length) { const j = e.queue[0]; bar(X(e.x + d.w / 2), Y(e.y - 0.35), 34 * dpr, 4 * dpr, j.total ? clamp(j.t / j.total, 0, 1) : 0, '#8cb0d0'); } }
    if (m === g.state.world) for (const a of g.questAltars()) if (a.held && inV(a, 4)) bar(X(a.x + 1), Y(a.y - 0.95), 78 * dpr, 7 * dpr, a.hp / a.hpMax, '#7fc4d8');
    for (const q of m.portals) if (inV(q) && lit(q) && Math.hypot(q.x - p.x, q.y - p.y) < 7 && !(hi?.kind === 'portal')) { const x = X(TX(q.x) + 0.5), y = Y(TX(q.y) - (q.kind === 'descente' ? 0.35 : 1.15)); label(q.label, x, y, 13, '#f0dcae'); tier(q, x, y - 17 * dpr); }
    for (const o of g.others()) { const q = o.corps; if (!q || !inV(q)) continue; const y = Y(q.y - (o.over ? 0.7 : 1.62)); label(o.over ? `${o.nom}, à terre` : o.nom, X(q.x), y - 9 * dpr, 13, o.ennemi ? '#ff9c86' : o.over ? '#ffb0a0' : '#bfe6a8', 700); if (!o.over) bar(X(q.x), y, 40 * dpr, 5 * dpr, o.hp / (o.hpMax || 1), o.ennemi ? '#c23a2c' : '#6fae4e'); }
    if (p.hp > 0) statuses(p, Y(p.y - 1.5)); if (hi) highlight(m, hi); fx.drawTexts(ctx, X, Y, dpr); fx.drawGains(ctx, X(p.x), Y(p.y - 1.6), dpr);
  }
  /** Niveau de référence minimum d'une instance, au-dessus de son nom. */
  const tier = (q: MapState['portals'][number] | undefined, x: number, y: number) => { const min = q?.kind === 'cave' && game!.content.caves.find(d => d.id === q.cave)?.min; if (min) label(tierLabel(min), x, y, 15, TIER_COLOR[min], 800); };
  function highlight(m: MapState, t: InteractTarget) {
    const g = game!; let x = t.x, y = t.y, r = 0.45, top = 1.5; if (t.kind === 'node') { const n = m.nodes.get(t.id); if (n) { x = n.x + 0.5; y = n.y + 0.85; const sp = g.content.nodes[n.def]?.sprite; top = TREES.has(sp!) ? 1.7 : sp === 'indice' ? clueTop(n.def) + 0.12 : 0.95; } } else if (t.kind === 'struct') { const s = m.structs.find(q => q.sid === t.id), d = s && g.content.builds[s.def]; if (s && d) { x = s.x + d.w / 2; y = s.y + d.h - 0.2; r = d.w * 0.55; top = d.h * 0.5 + 0.75; } } else if (t.kind === 'npc') { const n = m.npcs[t.id]; if (n) { x = n.x; y = n.y; } top = -0.42; } else if (t.kind === 'villager') { const v = m.villagers.find(q => q.id === t.id); if (v) { x = v.x; y = v.y; } top = -0.42; } else if (t.kind === 'portal') { x = Math.floor(x) + 0.5; y = Math.floor(y) + 0.9; r = 0.6; top = 1.9; } else if (t.kind === 'drop') { r = 0.3; top = 0.75; } else top = 0.7;
    world(); const k = 1 + Math.sin(time * 4) * 0.05; ctx.beginPath(); ctx.ellipse(x, y, r * k, r * 0.42 * k, 0, 0, TAU); ctx.strokeStyle = 'rgba(42,28,25,.7)'; ctx.lineWidth = 0.11; ctx.stroke(); ctx.strokeStyle = '#ffe08a'; ctx.lineWidth = 0.05; ctx.stroke(); screen();
    const z = 14 * dpr; ctx.font = `600 ${z}px ${FONT}`; const tw = ctx.measureText(t.label).width, kw = Math.max(20 * dpr, ctx.measureText(interactKey).width + 9 * dpr), w = tw + kw + 20 * dpr, h = 26 * dpr, cx = clamp(X(x), w / 2 + 4, canvas.width - w / 2 - 4), cy = Math.max(h, Y(y - top) - (top < 0 ? -8 : 8) * dpr), l = cx - w / 2; ctx.beginPath(); ctx.roundRect(l, cy - h / 2, w, h, 5 * dpr); ctx.fillStyle = 'rgba(42,28,25,.9)'; ctx.fill(); ctx.strokeStyle = '#c9a25a'; ctx.lineWidth = 1.2 * dpr; ctx.stroke(); ctx.beginPath(); ctx.roundRect(l + 5 * dpr, cy - 9 * dpr, kw - 1 * dpr, 18 * dpr, 3 * dpr); ctx.fillStyle = '#efe0b8'; ctx.fill(); ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillStyle = INK; ctx.fillText(interactKey, l + 5 * dpr + kw / 2 - 0.5 * dpr, cy + dpr * 0.5); ctx.textAlign = 'left'; ctx.fillStyle = '#fbeecb'; ctx.fillText(t.label, l + kw + 12 * dpr, cy + dpr * 0.5);
    if (t.kind === 'portal') tier(m.portals[t.id], cx, cy - h / 2 - 11 * dpr);
  }
  function drawGhost(q: Ghost) {
    const r = structSprite(q.def, q.x, q.y); if (!r) return; world(); const c = q.ok ? '#8ccc5a' : '#d8472e'; ctx.fillStyle = rgba(c, 0.3); ctx.fillRect(q.x, q.y, r.w, r.h); ctx.globalAlpha = 0.72; blit(r.s, q.x, q.y); at(q.x, q.y); setLine(LINE); if (r.m?.vie) vie(r.m, r.s, q.x, q.y, time); else drawStructAnim(ctx, r.spr as never, r.w, r.h, time, false, 0, undefined, game!.season() === 'hiver'); ctx.globalAlpha = 1; world(); if (!q.ok) { ctx.fillStyle = rgba(c, 0.32); ctx.fillRect(q.x, q.y, r.w, r.h); } ctx.strokeStyle = c; ctx.lineWidth = 0.07; ctx.setLineDash([0.22, 0.14]); ctx.lineDashOffset = -time * 0.5; ctx.strokeRect(q.x, q.y, r.w, r.h); ctx.setLineDash([]);
  }

  /** Chantiers : silhouette du bâtiment à venir, barre d'avancement. */
  function drawPlan(q: PlanState) {
    const r = structSprite(q.def, q.x, q.y), d = game!.content.builds[q.def]; if (!r || !d) return; const n = d.cost.reduce((a, c) => a + c.qty, 0), h = d.cost.reduce((a, c) => a + Math.min(c.qty, q.given[c.id] ?? 0), 0), k = n ? h / n : 0;
    world(); ctx.fillStyle = 'rgba(214,190,140,.28)'; ctx.fillRect(q.x, q.y, r.w, r.h); ctx.globalAlpha = 0.24 + 0.36 * k; blit(r.s, q.x, q.y); ctx.globalAlpha = 1; world(); ctx.strokeStyle = '#f0e2bc'; ctx.lineWidth = 0.06; ctx.setLineDash([0.2, 0.13]); ctx.strokeRect(q.x + 0.04, q.y + 0.04, r.w - 0.08, r.h - 0.08); ctx.setLineDash([]);
    ctx.fillStyle = '#2b211a'; ctx.fillRect(q.x + 0.1, q.y + r.h - 0.17, r.w - 0.2, 0.12); ctx.fillStyle = '#dba63f'; ctx.fillRect(q.x + 0.12, q.y + r.h - 0.15, (r.w - 0.24) * k, 0.08);
  }

  /** Quatre puits en carré forment un seul grand puits de place. */
  const wellAt = (m: MapState, o: { x: number; y: number }, dx: number, dy: number) => m.decor.some(d => d.kind === 'well' && TX(d.x) === TX(o.x) + dx && TX(d.y) === TX(o.y) + dy) ? 1 : 0;
  function decor(m: MapState, o: MapState['decor'][number]) { const big = o.kind === 'well' && !!(wellAt(m, o, 1, 0) & wellAt(m, o, 0, 1)); at(TX(o.x) + 0.5, TX(o.y) + 0.85); setLine(LINE); if (o.kind === 'torch' || o.kind === 'candles') drawDecor(ctx, o.kind, calm ? 1 : time + o.x); else blit(sprite('d|' + o.kind, 2.4, 2, 1.2, 1.7, c => drawDecor(c, o.kind, 0)), TX(o.x) + (big ? 1 : 0.5), TX(o.y) + (big ? 1.8 : 0.85), false, big ? 1.9 : 1); }
  const list: Item[] = [];
  function render(dt: number) {
    if (!game) return; const st = game.state, m = st.map, p = st.player; dt = Math.min(dt, 0.1); time += dt;
    const snap = m !== map; if (snap) { map = m; fx.clear(); marks.clear(); bSize = gN = -1; hpSeen = new WeakMap(); hi = null; }
    // le zoom ne recuit les sprites qu'une fois stabilisé
    if (zoom !== lastZoom) { lastZoom = zoom; zoomStill = 0; } else zoomStill += dt; S = zoom * dpr; const want = clamp(Math.round(S), 24, 96); if ((want !== px && zoomStill > 0.2) || !cachePx) { px = want; } if (cachePx !== px) { cache.clear(); cachePx = px; }
    const sn = game.season(); if (sn !== season) { season = sn; cache.clear(); }
    const vw = canvas.width / S, vh = canvas.height / S, tx = m.kind === 'arene' ? PISTE.x + (p.x - PISTE.x) * 0.55 /* on garde la piste entière sous les yeux */ : p.x, ty = m.kind === 'arene' ? PISTE.y + (p.y - PISTE.y) * 0.55 - 0.6 : p.y - 0.6, far = snap || Math.hypot(tx - camX, ty - camY) > 14, e = far ? 1 : 1 - Math.exp(-dt * 8); camX += (tx - camX) * e; camY += (ty - camY) * e; if (m.kind === 'monde') { camX = m.w <= vw ? m.w / 2 : clamp(camX, vw / 2, m.w - vw / 2); camY = m.h <= vh ? m.h / 2 : clamp(camY, vh / 2, m.h - vh / 2); } // sous terre, le héros reste au centre : au bord de la carte il passait sous l'interface
    fx.update(dt); const sh = calm ? 0 : fx.shake; OX = Math.round(canvas.width / 2 - (camX + Math.sin(time * 71) * sh) * S); OY = Math.round(canvas.height / 2 - (camY + Math.cos(time * 57) * sh) * S);
    const x0 = -OX / S, y0 = -OY / S, x1 = x0 + vw, y1 = y0 + vh; screen(); ctx.globalAlpha = 1; ctx.fillStyle = m.kind === 'logis' || m.kind === 'arene' ? '#17121a' : m.kind === 'grotte' ? '#0f1016' : '#2f5a78'; ctx.fillRect(0, 0, canvas.width, canvas.height); setLine(LINE); ctx.imageSmoothingEnabled = true;
    terrain.setContext(m, sn); terrain.draw(ctx, OX, OY, S, canvas.width, canvas.height, px); water(m, x0, y0, x1, y1); reindex(m); regrid(m);
    if (m.kind === 'arene') { world(); ctx.drawImage(areneGround(px), 0, 0, m.w, m.h); drawBanners(ctx, calm ? 1 : time, LINE); }
    // sol construit
    const vis = m.structs.filter(s => s.x < x1 + 1 && s.x > x0 - 9 && s.y < y1 + 4 && s.y > y0 - 9), B = game.content.builds; for (const s of vis) if (B[s.def] && !B[s.def].bridge /* peint avec le terrain */ && (B[s.def].floor || B[s.def].sprite.startsWith('floor'))) struct(s); for (const q of m.plans ?? []) if (q.x < x1 + 1 && q.x > x0 - 9 && q.y < y1 + 4 && q.y > y0 - 9) drawPlan(q); list.length = 0;
    for (const s of vis) { const d = B[s.def]; if (!d || d.floor || d.sprite.startsWith('floor')) continue; if (FLAT.has(d.sprite)) struct(s); else if (d.vert && s.open) list.push({ y: s.y + 0.18, k: K.Struct, o: s }, { y: s.y + d.h - 0.04, k: K.Devant, o: s }); else list.push({ y: d.door && s.open ? s.y + 0.4 : s.y + d.h - 0.12, k: K.Struct, o: s }); }
    for (const o of m.decor) if (o.kind === 'carpet' && o.x > x0 - 2 && o.x < x1 + 2 && o.y > y0 - 2 && o.y < y1 + 3) decor(m, o); // à plat : toujours sous les pieds, jamais trié avec les objets dressés
    for (const c of m.creatures) if (c.traces && game.content.enemies[c.def]) traces(c, game.content.enemies[c.def]); for (const c of m.creatures) if (c.telegraph) telegraph(c);
    if (ghost && B[ghost.def]) { world(); ctx.beginPath(); const gx = ghost.x + B[ghost.def].w / 2 | 0, gy = ghost.y + B[ghost.def].h / 2 | 0; for (let i = -4; i <= 5; i++) { ctx.moveTo(gx + i, gy - 4); ctx.lineTo(gx + i, gy + 5); ctx.moveTo(gx - 4, gy + i); ctx.lineTo(gx + 5, gy + i); } ctx.strokeStyle = 'rgba(255,244,210,.22)'; ctx.lineWidth = 0.03; ctx.stroke(); }
    // objets dressés, triés par le pied
    glowNodes = []; clueNodes = []; for (let cy = Math.max(0, y0 / CELL | 0) - 0; cy <= (y1 + 4) / CELL; cy++) for (let cx = Math.max(0, (x0 - 2) / CELL | 0); cx <= (x1 + 2) / CELL; cx++) { const b = buckets.get(cy * 1024 + cx); if (b) for (const n of b) if (n.x > x0 - 2 && n.x < x1 + 2 && n.y > y0 - 2 && n.y < y1 + 4) { if (m.nodes.get(n.nid) !== n) { bSize = -1; continue; } list.push({ y: n.y + 0.88, k: K.Node, o: n }); if (n.respawnAt == null && game.content.nodes[n.def]?.sprite === 'crystal') glowNodes.push(n); else if (n.respawnAt == null && game.content.nodes[n.def]?.sprite === 'indice') clueNodes.push(n); } }
    const inV = (a: { x: number; y: number }, q = 2) => a.x > x0 - q && a.x < x1 + q && a.y > y0 - q && a.y < y1 + q + 1;
    if (area) { world(); ctx.fillStyle = 'rgba(127,214,127,.16)'; for (const t of area.tiles) ctx.fillRect(t.x, t.y, 1.01, 1.01); ctx.fillStyle = 'rgba(127,214,127,.38)'; ctx.strokeStyle = 'rgba(190,255,180,.8)'; ctx.lineWidth = 0.05; for (const id of area.chests) { const s = m.structs.find(q => q.sid === id), d = s && B[s.def]; if (s && d) { ctx.fillRect(s.x, s.y, d.w, d.h); ctx.strokeRect(s.x + 0.03, s.y + 0.03, d.w - 0.06, d.h - 0.06); } } }
    for (const o of m.decor) if (o.kind !== 'carpet' && inV(o) && !(o.kind === 'well' && wellAt(m, o, -1, 0) | wellAt(m, o, 0, -1))) list.push({ y: TX(o.y) + 0.85, k: K.Decor, o }); for (const q of m.gates ?? []) { if (!q.tiles.some(t => inV(t))) continue; const open = game!.gateOpen(q.place); q.tiles.forEach((t, i) => { if (inV(t)) list.push({ y: t.y + 0.9, k: K.Gate, o: { ...t, open, dir: q.dir, first: i === 0, last: i === q.tiles.length - 1 } }); }); } if (m.kind === 'arene') for (const o of RING) { if (inV(o)) list.push({ y: o.y, k: K.Ring, o }); } else for (const o of m.portals) if (inV(o)) list.push({ y: o.kind === 'descente' ? TX(o.y) : TX(o.y) + 0.5, k: K.Portal, o }); for (const o of m.drops) if (inV(o)) list.push({ y: o.y, k: K.Drop, o }); for (const o of m.creatures) if (inV(o, 3)) list.push({ y: o.y, k: K.Creature, o }); for (const o of m.npcs) if (inV(o)) list.push({ y: o.y, k: K.Npc, o }); for (const o of m.villagers) if (inV(o)) list.push({ y: o.y, k: K.Villager, o }); list.push({ y: p.y + 0.01, k: K.Player, o: p }); for (const o of game.others()) if (o.corps && inV(o.corps)) list.push({ y: o.corps.y, k: K.Player, o: o.corps });
    if (m === st.world) { const vus = new Set<string>(); for (const a of game.questAltars()) { const k = a.x + ',' + a.y; if (vus.has(k) || !inV(a, 4)) continue; vus.add(k); list.push({ y: a.y + 1.88, k: K.Autel, o: a }); } }
    list.sort((a, b) => a.y - b.y);
    for (const { k, o } of list) switch (k) {
      case K.Node: node(o); break; case K.Struct: struct(o, B[o.def].vert && o.open ? 'fond' : undefined); break; case K.Devant: struct(o, 'devant'); break; case K.Drop: drop(o); break; case K.Creature: creature(o); break; case K.Player: player(o); break;
      case K.Gate: { // vantaux de planches, ou les deux poteaux seuls quand la porte est ouverte
        at(o.x, o.y + 0.95); setLine(LINE); const post = (x: number) => box(ctx, x - 0.09, -1.3, 0.18, 1.3, '#4d3524', 1, 0.05); if (o.dir === 'h' ? o.first : o.first || !o.open) post(o.dir === 'h' ? 0 : 0.5); if (o.dir === 'h' && o.last) post(1);
        if (!o.open) { for (let i = 0; i < 4; i++) box(ctx, 0.02 + i * 0.245, -1.12 - (i % 2) * 0.05, 0.23, 1.1, i % 2 ? '#7a5636' : '#8a6340', 0.8, 0.03); for (const y of [-0.95, -0.35]) box(ctx, 0, y, 1, 0.12, '#59616b', 0.7, 0.02); } break; }
      case K.Decor: decor(m, o); break;
      case K.Autel: altar(o); break;
      case K.Ring: { const i = RING.indexOf(o); blit(sprite(`arene|${i}`, 1.6, 2.6, 0.8, 2.2, c => drawPiece(c, o)), o.x, o.y); if (o.torch) { at(o.x, o.y); setLine(LINE); drawFire(ctx, calm ? 1 : time + i); } break; }
      case K.Portal: at(TX(o.x) + 0.5, TX(o.y) + 0.85); setLine(LINE); drawPortal(ctx, o.kind, time, m.kind === 'logis' ? 'porte' : game.content.caves.find(d => d.id === o.cave)?.donjon ? (o.kind === 'cave' ? 'porche' : 'porte') : undefined); break;
      case K.Npc: { const d = game.content.npcs[o.def]; if (d?.board) { at(o.x, o.y + 0.35); setLine(LINE); drawBoard(ctx); } else if (d) human(o, lookKey(d.look), d.look, {}); break; } case K.Villager: { const kit = o.job != null && !o.unpaid && (!o.down || o.anim === 'dead') ? m.structs.find(s => s.sid === o.job && B[s.def]?.guards)?.kits?.[o.place ?? 0] : undefined; if (kit) { guard(o, kit); break; } const j = o.job != null ? m.structs.find(s => s.sid === o.job) : undefined, jd = j && B[j.def]?.job?.prof, look = j && B[j.def]?.job?.heal ? { ...o.look, ...ROBE } : o.look, tool: IconSpec | undefined = jd === 'bucheronnage' ? { shape: 'axe', color: DYE.fer } : jd === 'minage' ? { shape: 'pickaxe', color: DYE.fer } : jd === 'agriculture' ? { shape: 'hoe', color: DYE.fer } : jd === 'chasse' ? { shape: 'bow', color: '#7a5232' } : jd === 'forge' ? { shape: 'hammer', color: DYE.fer } : jd === 'cueillette' ? { shape: 'sickle', color: DYE.fer } : undefined; human(o, lookKey(look) + (tool?.shape ?? ''), look, { weapon: tool }); break; }
    }
    for (const q of m.projectiles) if (inV(q)) projectile(q); world(); fx.draw(ctx); if (ghost) drawGhost(ghost);
    lighting(m, x0, y0, x1, y1); if (m.kind === 'grotte') fog(m, x0, y0, x1, y1); weather(dt, canvas.width, canvas.height); overlays(m, x0, y0, x1, y1); screen();
    if (p.hp > 0 && p.hp < p.hpMax * 0.25) { const a = 0.3 + 0.12 * Math.sin(time * 5), w = canvas.width, h = canvas.height, gr = ctx.createRadialGradient(w / 2, h / 2, h * 0.42, w / 2, h / 2, w * 0.62); gr.addColorStop(0, 'rgba(150,24,18,0)'); gr.addColorStop(1, `rgba(150,24,18,${a})`); ctx.fillStyle = gr; ctx.fillRect(0, 0, w, h); }
    ctx.globalAlpha = 1;
  }
  return {
    resize(w, h, d) { W = Math.max(1, w); H = Math.max(1, h); dpr = clamp(d || 1, 0.5, 2); canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr); canvas.style.width = W + 'px'; canvas.style.height = H + 'px'; },
    attach(g) { off?.(); game = g; map = null; off = g.on(e => { if (e.type === 'map') { marks.clear(); } else if (e.type === 'changed') marks.forEach(v => { v.t = Math.min(v.t, time - 0.8); }); else fx.event(e); }); },
    render, get interactKey() { return interactKey; }, set interactKey(v: string) { interactKey = v; }, get zoom() { return zoom; }, set zoom(v: number) { zoom = clamp(v, 24, 72); },
    screenToWorld(sx, sy) { return { x: camX + (sx - W / 2) / zoom, y: camY + (sy - H / 2) / zoom }; }, worldToScreen(x, y) { return { x: W / 2 + (x - camX) * zoom, y: H / 2 + (y - camY) * zoom }; },
    setGhost(g) { ghost = g; }, setHighlight(t) { hi = t; }, setArea(sid) { area = sid === null ? null : game?.workArea(sid) ?? null; },
  };
}
