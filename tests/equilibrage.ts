/** Banc d'équilibrage : `npx tsx tests/equilibrage.ts`. Un personnage de même niveau par spécialisation, points répartis à tour de rôle, contre des cibles immobiles. Donne un ordre de grandeur, pas une vérité. */
import { CONTENT as C } from '../src/data/index';
import { newGame, Sim } from '../src/sim/index';
import { natureId, typeOf } from '../src/core/skills';
import { makeStack } from '../src/sim/inventory';
import { T, type InputState, type SpecId, type WeaponFam } from '../src/core/types';
const ARME: Record<SpecId, [WeaponFam, string, 'str' | 'dex' | 'int']> = { guerre: ['epee', 'epee_fer', 'str'], rempart: ['masse', 'masse_fer', 'str'], chasse: ['arc', 'arc_composite', 'dex'], ombre: ['dague', 'dague_fer', 'dex'], braise: ['baton', 'baton_resine', 'int'], givre: ['baton', 'baton_givre', 'int'], foi: ['baton', 'baton_resine', 'int'], sylve: ['baton', 'baton_resine', 'int'] };
/** Dépense les points à parts égales : chaque tour, un rang dans chaque compétence de la voie, puis l'arme et son type, six rangs par tour. */
function depense(g: Sim, spec: SpecId, fam: WeaponFam, tours: number) { const w = C.items[C.weapons[fam].start[0].id].weapon!, L = Object.values(C.skills).filter(s => s.tree === spec).sort((a, b) => a.row - b.row); for (let k = 0; k < tours && g.state.player.skillPoints > 0; k++) { for (let n = 0; n < 4; n++) g.learnSkill(natureId(fam)); for (let n = 0; n < 2; n++) g.learnSkill(`type_${typeOf(w)}`); for (const s of L) g.learnSkill(s.id); } }
/** Lance la première compétence prête : apprises, puis portées par les armes. */
function lance(g: Sim, bar: string[]) { const p = g.state.player; if (p.atkCd > 0.15) return; for (const id of bar) if (!(p.cooldowns[id] > 0) && g.castSkill(id).ok) return; for (const { def: q } of g.itemPowers()) if (q.grip && !(p.cooldowns['objet:' + q.id] > 0) && g.usePower(q.id).ok) return; }
const look = { skin: '#e8c4a0', hair: '#333333', cloth: '#555555', cloth2: '#777777' }, DT = 1 / 30;
export function banc(spec: SpecId, lvl: number, foes: number) {
  let tot = 0, taken = 0; const N = 3;
  for (let seed = 1; seed <= N; seed++) {
    const g = newGame(C, { name: 'T', seed, look, difficulty: 'normal' }) as Sim, p = g.state.player, m = g.state.map, [fam, arme, at] = ARME[spec]; m.creatures = [];
    for (let y = 128; y < 160; y++) for (let x = 128; x < 160; x++) { const i = y * m.w + x; g.ix.removeNode(i); m.tiles[i] = T.GRASS; g.ix.tile[i] = 0; } p.x = p.y = 144.5; g.state.quests.q02 = { id: 'q02', status: 'finie', counts: [1, 1] }; g.chooseWeapon(fam); p.level = lvl; g.chooseSpec(spec);
    p.attrs[at] += lvl * 1.5; p.attrs.vit += lvl; p.attrs.spi += lvl * 0.5; p.skillPoints = (lvl - 1) * 3; while (p.skillPoints > (lvl - 1) * 1.8 && g.raiseMastery(spec).ok); p.equip.arme = makeStack(g, arme); if (spec === 'rempart') p.equip.bouclier = makeStack(g, 'rondache');
    depense(g, spec, fam, 40); p.inv[20] = { id: 'fleche', qty: 200 }; g.recalc(); p.hp = p.hpMax; p.mana = p.derived.manaMax; p.stamina = p.derived.staMax;
    const bar = Object.keys(p.skills).filter(i => C.skills[i].kind === 'actif'); const es = Array.from({ length: foes }, (_, i) => { const e = g.spawn('ours', p.x + 1.5 + (i % 2) * 0.5, p.y - 1 + i * 0.8, 6)!; e.hp = e.hpMax = 1e6; return e; }); let hits = 0; g.on(e => { if (e.type === 'damage' && e.on === 'joueur') hits += e.amount; });
    for (let t = 0; t < 30; t += DT) { const e = es[0]; g.state.player.hunger = p.thirst = p.energy = p.warmth = 100; p.hp = p.hpMax; g.aim = { x: e.x, y: e.y }; lance(g, bar); es.forEach(c => { c.x = Math.min(c.x, p.x + 2.2); }); g.update(DT, { mx: 0, my: 0, aimX: e.x, aimY: e.y, attack: true, sprint: false, block: false, dodge: false } as InputState); }
    tot += es.reduce((a, e) => a + 1e6 - e.hp, 0) / 30; taken += hits / 30 / p.hpMax * 100;
  }
  return { dps: Math.round(tot / N), pris: Math.round(taken / N * 10) / 10 };
}
console.log('spécialisation  | niv. 6 : 1 cible, 4 cibles | niv. 12 : 1 cible, 4 cibles, % de vie perdu par s | niv. 18 : 1 cible, 4 cibles');
for (const s of Object.keys(C.specs) as SpecId[]) { const a = banc(s, 6, 1), b = banc(s, 6, 4), c = banc(s, 12, 1), d = banc(s, 12, 4), e = banc(s, 18, 1), f = banc(s, 18, 4); console.log(s.padEnd(15), '|', a.dps, b.dps, '|', c.dps, d.dps, d.pris, '|', e.dps, f.dps); }

/** Familles d'armes à matériel égal (fer), même niveau, sans spécialisation : coups simples et coup spécial seulement. */
console.log("\narme (fer, niveau 8)     | 1 cible | 4 cibles groupées, dégâts par seconde après armure de l'ours");
for (const f of Object.values(C.weapons)) {
  if (f.secondary) continue; const it = Object.values(C.items).find(d => d.weapon && d.tier === 2 && f.shapes.includes(d.icon.shape))!, r: number[] = [];
  for (const n of [1, 4]) { const g = newGame(C, { name: 'T', seed: 3, look, difficulty: 'normal' }) as Sim, p = g.state.player, m = g.state.map; m.creatures = []; for (let y = 128; y < 160; y++) for (let x = 128; x < 160; x++) { const i = y * m.w + x; g.ix.removeNode(i); m.tiles[i] = T.GRASS; g.ix.tile[i] = 0; } p.x = p.y = 144.5; g.state.quests.q02 = { id: 'q02', status: 'finie', counts: [1, 1] }; g.chooseWeapon(f.id); p.level = 8; p.attrs[f.stat] += 12; p.attrs.vit += 100; p.equip.arme = makeStack(g, it.id); p.inv[20] = { id: 'fleche', qty: 200 }; p.inv[21] = { id: 'carreau', qty: 200 }; g.recalc(); p.hp = p.hpMax; const es = Array.from({ length: n }, (_, i) => { const e = g.spawn('ours', p.x + 1, p.y - 0.9 + i * 0.6, 6)!; e.hp = e.hpMax = 1e6; return e; });
    for (let t = 0; t < 40; t += DT) { p.hp = p.hpMax; p.stamina = p.derived.staMax; p.hunger = p.thirst = p.energy = p.warmth = 100; const e = es[0]; g.update(DT, { mx: 0, my: 0, aimX: e.x, aimY: e.y, attack: true, sprint: false, block: false, dodge: false }); } r.push(Math.round(es.reduce((a, e) => a + 1e6 - e.hp, 0) / 40)); }
  console.log(f.name.padEnd(24), '|', String(r[0]).padStart(3), '|', r[1]);
}

/** Deux armes identiques à une main : seule, puis en main 2 à 50 % et à 100 % (Double arme rang 5). */
console.log('\ndeux armes (fer, niveau 8), 1 cible | seule | main 2 à 50 % | main 2 à 100 %');
for (const id of ['dague_fer', 'epee_fer', 'pistolet_fer', 'baguette_fer']) {
  const fam = Object.values(C.weapons).find(f => f.shapes.includes(C.items[id].icon.shape))!, r = [0, 1, 2].map(k => { const g = newGame(C, { name: 'T', seed: 3, look, difficulty: 'normal' }) as Sim, p = g.state.player, m = g.state.map; m.creatures = []; for (let y = 128; y < 160; y++) for (let x = 128; x < 160; x++) { const i = y * m.w + x; g.ix.removeNode(i); m.tiles[i] = T.GRASS; g.ix.tile[i] = 0; } p.x = p.y = 144.5; g.state.quests.q02 = { id: 'q02', status: 'finie', counts: [1, 1] }; g.chooseWeapon(fam.id); p.level = 8; p.attrs[fam.stat] += 12; p.attrs.vit += 100; p.equip.arme = makeStack(g, id, 1, 1); if (k) p.equip.bouclier = makeStack(g, id, 1, 1); if (k === 2) p.skills.ambidextrie = 5; p.inv[21] = { id: 'carreau', qty: 400 }; g.recalc(); const e = g.spawn('ours', p.x + 1, p.y, 6)!; e.hp = e.hpMax = 1e6;
    for (let t = 0; t < 60; t += DT) { p.hp = p.hpMax; p.stamina = p.derived.staMax; p.mana = p.derived.manaMax; p.hunger = p.thirst = p.energy = p.warmth = 100; g.update(DT, { mx: 0, my: 0, aimX: e.x, aimY: e.y, attack: true, attack2: !!k, sprint: false, block: false, dodge: false }); } return Math.round((1e6 - e.hp) / 60); });
  console.log(fam.name.padEnd(35), '|', r.join(' | '));
}

/** Les deux façons de se battre au corps à corps, points d'armes au maximum (nature, type, double arme), coups simples et effets déclenchés, une et quatre cibles. */
console.log("\npage Armes au maximum (fer, niveau 20) | points | 1 cible | 4 cibles");
for (const [fam, id, deux] of [['epee', 'epee_fer', 1], ['dague', 'dague_fer', 1], ['epee', 'epee_fer', 0], ['espadon', 'espadon_fer', 0], ['marteau', 'marteau2_fer', 0], ['hache', 'hache2_fer', 0], ['faux', 'faux_fer', 0]] as [WeaponFam, string, number][]) {
  const r = [1, 4].map(n => { const g = newGame(C, { name: 'T', seed: 3, look, difficulty: 'normal' }) as Sim, p = g.state.player, m = g.state.map; m.creatures = []; for (let y = 128; y < 160; y++) for (let x = 128; x < 160; x++) { const i = y * m.w + x; g.ix.removeNode(i); m.tiles[i] = T.GRASS; g.ix.tile[i] = 0; } p.x = p.y = 144.5; g.state.quests.q02 = { id: 'q02', status: 'finie', counts: [1, 1] }; g.chooseWeapon(fam); p.level = 20; p.skillPoints = 57; p.attrs[C.weapons[fam].stat] += 25; p.attrs.vit += 100; p.equip.arme = makeStack(g, id, 1, 1); if (deux) p.equip.bouclier = makeStack(g, id, 1, 1);
    const w = C.items[id].weapon!; for (let k = 0; k < 20; k++) { g.learnSkill(natureId(fam)); g.learnSkill(`type_${typeOf(w)}`); if (deux) g.learnSkill('ambidextrie'); } const pts = 57 - p.skillPoints; g.recalc(); const es = Array.from({ length: n }, (_, i) => { const e = g.spawn('ours', p.x + 1, p.y - (n > 1 ? 0.9 : 0) + i * 0.6, 6)!; e.hp = e.hpMax = 1e6; return e; });
    for (let t = 0; t < 60; t += DT) { p.hp = p.hpMax; p.stamina = p.derived.staMax; p.hunger = p.thirst = p.energy = p.warmth = 100; g.update(DT, { mx: 0, my: 0, aimX: es[0].x, aimY: es[0].y, attack: true, attack2: !!deux, sprint: false, block: false, dodge: false }); } return [pts, Math.round(es.reduce((a, e) => a + 1e6 - e.hp, 0) / 60)]; });
  console.log(`${C.weapons[fam].name}${deux ? ' x2' : ''}`.padEnd(39), '|', r[0][0], '|', r[0][1], '|', r[1][1]);
}

/** Compétence portée par l'arme, seule : chacun des trois modèles, au fer et au palier royal, lancée dès qu'elle est prête, avec les coups simples. */
console.log("\ncompétence d'arme, 1 cible        | fer, niv. 8 : sans, courant, léger, lourd | royal, niv. 60 : sans, courant, léger, lourd");
for (const f of Object.values(C.weapons)) {
  if (f.secondary) continue; const r: number[] = []; for (const [t, L] of [[2, 8], [9, 60]]) for (const [form, on] of [[0, 0], [0, 1], [1, 1], [2, 1]]) {
    const it = Object.values(C.items).find(d => d.weapon && d.tier === t && f.shapes.includes(d.icon.shape) && (d.icon.form ?? 0) === form)!, g = newGame(C, { name: 'T', seed: 3, look, difficulty: 'normal' }) as Sim, p = g.state.player, m = g.state.map; m.creatures = []; for (let y = 134; y < 154; y++) for (let x = 134; x < 158; x++) { const i = y * m.w + x; g.ix.removeNode(i); m.tiles[i] = T.GRASS; g.ix.tile[i] = 0; } p.x = p.y = 144.5; p.level = L; p.attrs[f.stat] += L * 1.5; p.attrs.vit += 100; p.equip.arme = makeStack(g, it.id, 1, 1); p.inv[20] = { id: 'fleche', qty: 400 }; p.inv[21] = { id: 'carreau', qty: 400 }; g.recalc(); const e = g.spawn('ours', p.x + 1, p.y, 6)!; e.hp = e.hpMax = 1e7;
    for (let s = 0; s < 30; s += DT) { p.hp = p.hpMax; p.stamina = p.derived.staMax; p.mana = p.derived.manaMax; p.hunger = p.thirst = p.energy = p.warmth = 100; g.aim = { x: e.x, y: e.y }; if (on) lance(g, []); g.update(DT, { mx: 0, my: 0, aimX: e.x, aimY: e.y, attack: true, sprint: false, block: false, dodge: false }); } r.push(Math.round((1e7 - e.hp) / 30)); }
  console.log(f.name.padEnd(33), '|', r.slice(0, 4).join(' '), '|', r.slice(4).join(' '));
}

/** Donjons : un personnage du niveau conseillé, équipé au palier de son niveau, face à un occupant, au gardien et au maître. Il frappe sans esquiver. */
import { tierFor } from '../src/core/types';
import { instanceGap } from '../src/core/scaling';
console.log('\ninstance, joueur (niveau, palier)          | adversaire : secondes pour le vaincre, % de vie perdu par seconde sans esquive');
const essai: [string, number][] = [['balme_renards', 2], ['tour_guet', 3], ['cellier_metiers', 5], ['mine_sourde', 6], ['moulin_noye', 9], ['malebalme', 14], ['bastion_sans_roi', 6], ['bastion_sans_roi', 14], ['bastion_sans_roi', 20], ['manoir_haute_brume', 26], ['tour_cartographe', 20], ['citadelle_creuse', 20], ['citadelle_creuse', 35], ['citadelle_creuse', 50], ['citadelle_creuse', 60]];
for (const [did, L] of essai) { const d = C.caves.find(c => c.id === did)!; for (const [spec, fam, at, kit] of [['guerre', 'espadon', 'str', 'plaque'], ['chasse', 'arc', 'dex', 'cuir'], ['givre', 'baton', 'int', 'tissu']] as [SpecId, WeaponFam, 'str' | 'dex' | 'int', string][]) {
  const t = tierFor(L - 1), out: string[] = []; for (const foe of [d.enemies[0].id, ...(d.floors > 1 ? [d.guard ?? d.donjon!.guard] : []), d.boss]) {
    const g = newGame(C, { name: 'T', seed: 3, look, difficulty: 'normal' }) as Sim, p = g.state.player, m = g.state.map; m.creatures = []; for (let y = 128; y < 160; y++) for (let x = 128; x < 160; x++) { const i = y * m.w + x; g.ix.removeNode(i); m.tiles[i] = T.GRASS; g.ix.tile[i] = 0; } p.x = p.y = 144.5; g.state.quests.q02 = { id: 'q02', status: 'finie', counts: [1, 1] }; g.chooseWeapon(fam); p.level = L; if (L >= 3) g.chooseSpec(spec);
    p.attrs[at] += (L - 1) * 1.8; p.attrs.vit += (L - 1) * 1.2; p.skillPoints = (L - 1) * 3; for (let k = 0; k < Math.min(22, L); k++) g.raiseMastery(spec); depense(g, spec, fam, 30);
    const arm = Object.values(C.items).find(i => i.weapon && !i.loot && i.tier === t && C.weapons[fam].shapes.includes(i.icon.shape)); if (arm) p.equip.arme = makeStack(g, arm.id); for (const s of ['tete', 'torse', 'jambes', 'pieds'] as const) { const id = Object.values(C.items).find(i => i.equip?.slot === s && i.tier === t && (i.equip.reqAttr?.[at] || (t === 0 && kit !== 'plaque')))?.id; if (id) p.equip[s] = makeStack(g, id); } p.inv[20] = { id: 'fleche', qty: 400 }; g.recalc();
    const boss = foe === d.boss, e = g.spawn(foe, p.x + 1.6, p.y, Math.max(1, L + instanceGap(boss ? 'maitre' : foe === d.enemies[0].id ? 'commun' : 'gardien', L, 0.5, d.plus)), boss, true)!; let hits = 0, s = 0; g.on(q => { if (q.type === 'damage' && q.on === 'joueur') hits += q.amount; }); const bar = Object.keys(p.skills).filter(i => C.skills[i].kind === 'actif');
    for (; s < 240 && e.hp > 0; s += DT) { p.hunger = p.thirst = p.energy = p.warmth = 100; p.hp = p.hpMax; m.creatures = m.creatures.filter(c => c === e || c.ally); g.aim = { x: e.x, y: e.y }; lance(g, bar); const D = Math.hypot(e.x - p.x, e.y - p.y) || 1, go = fam === 'espadon' && D > p.derived.range * 0.8; g.update(DT, { mx: go ? (e.x - p.x) / D : 0, my: go ? (e.y - p.y) / D : 0, aimX: e.x, aimY: e.y, attack: true, sprint: go, block: false, dodge: false }); }
    out.push(`${foe} ${s.toFixed(0)} s, ${(hits / Math.max(1, s) / p.hpMax * 100).toFixed(1)} %`);
  } console.log(`${d.name} (${L}, ${t}) ${spec}`.padEnd(46), '|', out.join(' | '));
} }
