/**
 * Banc de l'arène : `npm run equilibrage:arene [niveaux]`. Un personnage de chaque niveau, équipé au palier de son niveau en qualité ordinaire, enchaîne les vagues jusqu'à tomber.
 * Il avance et frappe (ou recule et tire), lance ses compétences dès qu'elles sont prêtes, sans potion, sans garde ni esquive : un joueur attentif va plus loin. Trois parties par ligne, un ordre de grandeur et non une vérité.
 */
import { CONTENT as C } from '../src/data/index';
import { newGame, Sim } from '../src/sim/index';
import { natureId, typeOf } from '../src/core/skills';
import { makeStack } from '../src/sim/inventory';
import { tierFor, type InputState, type SpecId, type WeaponFam } from '../src/core/types';
import { xpFor } from '../src/core/xp';
import { PISTE } from '../src/sim/arene';
declare const process: { argv: string[] };
const look = { skin: '#e8c4a0', hair: '#333333', cloth: '#555555', cloth2: '#777777' }, DT = 1 / 30, N = 3, MAX = 40;
const NIVEAUX = (process.argv[2] ?? '3,8,14,22,35,50,60').split(',').map(Number), VOIES: [SpecId, WeaponFam, 'str' | 'dex' | 'int'][] = [['guerre', 'espadon', 'str'], ['chasse', 'arc', 'dex'], ['givre', 'baton', 'int']];
function heros(L: number, [spec, fam, at]: typeof VOIES[number], seed: number): Sim {
  const g = newGame(C, { name: 'T', seed, look, difficulty: 'normal' }) as Sim, p = g.state.player, t = tierFor(L); g.state.map.creatures = []; g.state.quests.q02 = { id: 'q02', status: 'finie', counts: [1, 1] }; g.chooseWeapon(fam); p.level = L; p.xp = 0; p.xpNext = xpFor(L); if (L >= 3) g.chooseSpec(spec);
  p.attrs[at] += (L - 1) * 1.8; p.attrs.vit += (L - 1) * 1.2; p.skillPoints = (L - 1) * 3; for (let k = 0; k < Math.min(22, L); k++) g.raiseMastery(spec);
  const w = C.items[C.weapons[fam].start[0].id].weapon!, S = Object.values(C.skills).filter(s => s.tree === spec).sort((a, b) => a.row - b.row); for (let k = 0; k < 30 && p.skillPoints > 0; k++) { for (let n = 0; n < 4; n++) g.learnSkill(natureId(fam)); for (let n = 0; n < 2; n++) g.learnSkill(`type_${typeOf(w)}`); for (const s of S) g.learnSkill(s.id); }
  const arm = Object.values(C.items).find(i => i.weapon && !i.loot && i.tier === t && C.weapons[fam].shapes.includes(i.icon.shape)); if (arm) p.equip.arme = makeStack(g, arm.id); for (const s of ['tete', 'torse', 'jambes', 'pieds'] as const) { const id = Object.values(C.items).find(i => i.equip?.slot === s && i.tier === t && (i.equip.reqAttr?.[at] || (t === 0 && at !== 'str')))?.id; if (id) p.equip[s] = makeStack(g, id); }
  for (let i = 0; i < 6; i++) p.inv[i] = { id: 'fleche', qty: 99 }; g.recalc(); p.hp = p.hpMax; const st = { sid: g.nextId(), def: 'arene', x: 146, y: 140, hp: 1500, hitT: 9 }; g.state.map.structs.push(st); g.wix.syncStructs(); p.x = 147.5; p.y = 143.4; const r = g.enterArena(st.sid); if (!r.ok) throw new Error(r.msg); return g;
}
const f1 = (v: number) => (Math.round(v * 10) / 10).toString().replace('.', ',');
console.log('joueur           | vagues remportées | secondes de combat par vague | en tout : part du niveau gagnée, deniers, équipement | par minute : part du niveau, deniers');
for (const L of NIVEAUX) for (const v of VOIES) {
  const won: number[] = []; let T = 0, xp = 0, gold = 0, gear = 0;
  for (let seed = 1; seed <= N; seed++) {
    const g = heros(L, v, seed), p = g.state.player, bar = Object.keys(p.skills).filter(i => C.skills[i].kind === 'actif'), g0 = p.gold, tir = v[1] !== 'espadon'; let last = 0;
    while (!g.state.over && last < MAX) {
      const a = g.arena!; if (a.phase === 'repit' && a.wave > last) { last = a.wave; gear += a.reward!.items.filter(i => C.items[i.id].equip || C.items[i.id].weapon || C.items[i.id].tool).length; for (let i = 6; i < p.inv.length; i++) p.inv[i] = null; for (const e of Object.values(p.equip)) if (e?.dur !== undefined) e.dur = C.items[e.id].durability; for (; p.level > L; p.level--) xp += xpFor(p.level - 1); g.nextWave(); }
      p.inv[0] = { id: 'fleche', qty: 99 }; p.hunger = p.thirst = p.energy = p.warmth = 100; const l = g.state.map.creatures.filter(c => !c.ally && c.hp > 0).sort((a, b) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(b.x - p.x, b.y - p.y)), e = l[0], D = e ? Math.hypot(e.x - p.x, e.y - p.y) || 1 : 1; let mx = 0, my = 0;
      if (e) { g.aim = { x: e.x, y: e.y }; if (p.atkCd <= 0.15 && (tir || D < p.derived.range + 0.6)) { let done = false; for (const id of bar) if (!(p.cooldowns[id] > 0) && g.castSkill(id).ok) { done = true; break; } if (!done) for (const { def: q } of g.itemPowers()) if (q.grip && !(p.cooldowns['objet:' + q.id] > 0) && g.usePower(q.id).ok) break; }
        if (!tir && D > p.derived.range * 0.8) { mx = (e.x - p.x) / D; my = (e.y - p.y) / D; } else if (tir && D < 3.5) { const out = Math.hypot(p.x - PISTE.x, p.y - PISTE.y) > 5; mx = out ? -(p.y - PISTE.y) / 6 : (p.x - e.x) / D; my = out ? (p.x - PISTE.x) / 6 : (p.y - e.y) / D; } }
      if (a.phase === 'combat') T += DT; g.update(DT, { mx, my, aimX: e?.x ?? p.x, aimY: e?.y ?? p.y - 1, attack: !!e, sprint: false, block: false, dodge: false } as InputState);
    }
    won.push(last); gold += p.gold - g0; for (; p.level > L; p.level--) xp += xpFor(p.level - 1); xp += p.xp;
  }
  const part = xp / xpFor(L) * 100, mn = T / 60; console.log(`${v[0]} niv. ${L}`.padEnd(16), '|', won.join(', ').padEnd(17), '|', f1(T / Math.max(1, won.reduce((a, b) => a + b, 0) + N)).padEnd(28), '|', `${f1(part / N)} %, ${Math.round(gold / N)}, ${f1(gear / N)}`.padEnd(52), '|', `${f1(part / mn)} %, ${Math.round(gold / mn)}`);
}
