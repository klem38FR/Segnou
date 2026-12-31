/**
 * Banc de difficulté : `npm run equilibrage:difficulte [niveaux]`. Un personnage de chaque niveau affronte un adversaire de son niveau, puis trois, puis un maître de son niveau.
 * Deux tenues : « simple » (objets communs du palier) et « soignée » (objets épiques du palier à toutes les places, bijoux compris). Il frappe et lance ses compétences sans esquiver, vie remise à neuf : on mesure des durées et des pertes, pas des victoires.
 */
import { CONTENT as C } from '../src/data/index';
import { newGame, Sim } from '../src/sim/index';
import { natureId, typeOf } from '../src/core/skills';
import { addAffixes, makeStack } from '../src/sim/inventory';
import { Rng } from '../src/sim/rng';
import { T, tierFor, type Difficulty, type EquipSlot, type InputState, type SpecId, type WeaponFam } from '../src/core/types';
declare const process: { argv: string[] };
const DT = 1 / 30, look = { skin: '#e8c4a0', hair: '#333333', cloth: '#555555', cloth2: '#777777' };
type Voie = [SpecId, WeaponFam, 'str' | 'dex' | 'int', string];
export const VOIES: Voie[] = [['guerre', 'espadon', 'str', 'plaque'], ['chasse', 'arc', 'dex', 'cuir'], ['givre', 'baton', 'int', 'tissu']];
export function heros(L: number, [spec, fam, at, kit]: Voie, soigne: boolean, difficulty: Difficulty = 'normal', seed = 3): Sim {
  const g = newGame(C, { name: 'T', seed, look, difficulty }) as Sim, p = g.state.player, m = g.state.map, t = tierFor(L), rng = new Rng(seed); m.creatures = [];
  for (let y = 128; y < 160; y++) for (let x = 128; x < 160; x++) { const i = y * m.w + x; g.ix.removeNode(i); m.tiles[i] = T.GRASS; g.ix.tile[i] = 0; } p.x = p.y = 144.5;
  g.state.quests.q02 = { id: 'q02', status: 'finie', counts: [1, 1] }; g.chooseWeapon(fam); p.level = L; if (L >= 3) g.chooseSpec(spec);
  p.attrs[at] += (L - 1) * 1.8; p.attrs.vit += (L - 1) * 1.2; p.skillPoints = (L - 1) * 3; for (let k = 0; k < Math.min(22, L); k++) g.raiseMastery(spec);
  const w = C.items[C.weapons[fam].start[0].id].weapon!, S = Object.values(C.skills).filter(s => s.tree === spec).sort((a, b) => a.row - b.row); for (let k = 0; k < 30 && p.skillPoints > 0; k++) { for (let n = 0; n < 4; n++) g.learnSkill(natureId(fam)); for (let n = 0; n < 2; n++) g.learnSkill(`type_${typeOf(w)}`); for (const s of S) g.learnSkill(s.id); }
  const put = (slot: EquipSlot, id: string | undefined) => { if (!id) return; const s = makeStack(g, id, 1, soigne ? 1.2 : 1); p.equip[slot] = soigne ? addAffixes(g, s, t >= 2 ? 'epique' : 'rare', rng, 0.5) : s; };
  const L0 = Object.values(C.items), best = (f: (i: typeof L0[number]) => boolean) => L0.filter(i => i.tier <= t && !i.loot && f(i)).sort((a, b) => b.tier - a.tier)[0]?.id;
  put('arme', best(i => !!i.weapon && C.weapons[fam].shapes.includes(i.icon.shape))); for (const s of ['tete', 'torse', 'jambes', 'pieds'] as const) put(s, best(i => i.equip?.slot === s && (!!i.equip.reqAttr?.[at] || (i.tier === 0 && kit !== 'plaque'))));
  if (soigne) for (const s of ['anneau', 'amulette', 'dos'] as const) put(s, best(i => i.equip?.slot === s)); g.recalc(); p.hp = p.hpMax; p.mana = p.derived.manaMax; p.stamina = p.derived.staMax; return g;
}
export interface Mesure { ttk: number; perte: number; coup: number; dps: number }
/** Secondes pour en venir à bout, part de vie perdue par seconde, et pire coup reçu. */
export function duel(g: Sim, v: Voie, foes: [string, number, boolean][], max = 240): Mesure {
  const p = g.state.player, m = g.state.map; g.state.quests = {}; m.creatures = []; p.x = p.y = 144.5; p.cooldowns = {}; const es = foes.map(([id, lv, boss], i) => g.spawn(id, p.x + 1.5 + (i % 2) * 0.6, p.y - 0.8 + i * 0.8, lv, boss, true)!), hp0 = es.reduce((a, e) => a + e.hpMax, 0); let perte = 0, coup = 0, t = 0;
  const off = g.on(q => { if (q.type === 'damage' && q.on === 'joueur') { perte += q.amount; coup = Math.max(coup, q.amount); } }), bar = Object.keys(p.skills).filter(i => C.skills[i].kind === 'actif');
  for (; t < max && es.some(e => e.hp > 0); t += DT) {
    p.hunger = p.thirst = p.warmth = 100; p.hp = p.hpMax; m.creatures = m.creatures.filter(c => es.includes(c as never) || c.ally); for (const q of Object.values(p.equip)) if (q?.dur) q.dur = 400;
    const e = es.filter(e => e.hp > 0).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y))[0], D = Math.hypot(e.x - p.x, e.y - p.y) || 1, go = v[1] === 'espadon' && D > p.derived.range * 0.8; g.aim = { x: e.x, y: e.y }; e.aiState = 'chase';
    if (p.atkCd <= 0.15) { let done = false; for (const id of bar) if (!(p.cooldowns[id] > 0) && g.castSkill(id).ok) { done = true; break; } if (!done) for (const { def: q } of g.itemPowers()) if (q.grip && !(p.cooldowns['objet:' + q.id] > 0) && g.usePower(q.id).ok) break; }
    g.update(DT, { mx: go ? (e.x - p.x) / D : 0, my: go ? (e.y - p.y) / D : 0, aimX: e.x, aimY: e.y, attack: true, sprint: go, block: false, dodge: false } as InputState);
  }
  off?.(); const left = es.reduce((a, e) => a + Math.max(0, e.hp), 0); return { ttk: t, perte: perte / Math.max(1, t) / p.hpMax * 100, coup: coup / p.hpMax * 100, dps: (hp0 - left) / t };
}
/** Adversaire ordinaire et maître les plus proches de chaque niveau. */
const COMMUN: [number, string][] = [[1, 'loup'], [5, 'squelette'], [10, 'goule'], [15, 'garde_creux'], [20, 'garde_noir'], [30, 'garde_noir'], [40, 'valet_creux'], [50, 'armure_vide'], [60, 'champion_creux']], MAITRE: [number, string][] = [[1, 'vieille_griffe'], [5, 'borgne'], [8, 'gaspard'], [12, 'abbe_creux'], [16, 'sire_guigard'], [25, 'connetable'], [35, 'abbesse'], [45, 'marquis'], [55, 'cartographe']], SAUVAGE: [number, string][] = [[1, 'loup'], [10, 'detrousseur'], [20, 'loup'], [30, 'brute'], [40, 'squelette'], [50, 'ours'], [60, 'troll']];
const pick = (l: [number, string][], L: number) => [...l].reverse().find(q => q[0] <= L)![1], f1 = (v: number) => v.toFixed(1).replace('.', ',');
if (process.argv[1]?.includes('progression')) {
  const D = (process.argv[3] ?? 'normal') as Difficulty; console.log(`difficulté : ${D}\nniveau, voie, tenue          | coup de base | dehors   | 1 adversaire de donjon : durée, vie perdue/s | 3 adversaires | maître : durée, vie perdue/s, pire coup`);
  for (const L of (process.argv[2] ?? '1,5,10,20,30,35,40,50,60').split(',').map(Number)) for (const v of VOIES) for (const soin of [false, true]) {
    const h = heros(L, v, soin, D), d = h.state.player.derived, e = pick(COMMUN, L), w = duel(h, v, [[pick(SAUVAGE, L), L, false]], 90), a = duel(h, v, [[e, L, false]], 90), b = duel(h, v, [[e, L, false], [e, L, false], [e, L, false]], 120), c = duel(h, v, [[pick(MAITRE, L), L, true]], 400);
    console.log(`${L} ${v[0]} ${soin ? 'soignée' : 'simple'}`.padEnd(28), '|', `${d.minDmg}-${d.maxDmg}`.padEnd(12), '|', `${f1(w.ttk)} s`.padEnd(8), '|', `${f1(a.ttk)} s, ${f1(a.perte)} %`.padEnd(34), '|', `${f1(b.ttk)} s, ${f1(b.perte)} %`.padEnd(16), '|', `${f1(c.ttk)} s, ${f1(c.perte)} %, ${f1(c.coup)} % (${Math.round(c.dps)}/s)`);
  }
}
