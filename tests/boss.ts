/**
 * Banc des maîtres : `npm run equilibrage:boss`. Combat complet dans la vraie salle, au niveau conseillé, avec cinq potions de soin. Argument facultatif : filtre sur l'identifiant du lieu.
 * Trois personnages, chacun en équipement commun du palier puis en tenue soignée (épiques à toutes les places ; `soin` ou `commun` en second argument : une seule des deux), et le Boutefeu de niveau 60 relevé en jeu avant la baisse des dégâts. Chacun joue de deux façons :
 * « lit » s'écarte des zones annoncées après 0,3 s de réaction et, à l'épée à deux mains, lève la garde quand le coup part ; « ignore » frappe sans bouger. Donne un ordre de grandeur, pas une vérité.
 */
import { CONTENT as C } from '../src/data/index';
import { newGame, Sim } from '../src/sim/index';
import { inZone } from '../src/sim/boss';
import { roomSize } from '../src/sim/bossroom';
import { natureId, typeOf } from '../src/core/skills';
import { addAffixes, makeStack } from '../src/sim/inventory';
import { Rng } from '../src/sim/rng';
import { tierFor, type InputState, type SpecId, type WeaponFam } from '../src/core/types';
declare const process: { argv: string[] };
const DT = 1 / 30, N = 4, MAX = 300, look = { skin: '#e8c4a0', hair: '#333333', cloth: '#555555', cloth2: '#777777' }, only = process.argv[2] ?? '', SOIN = process.argv[3] === 'soin', COMMUN = process.argv[3] === 'commun' /* une seule des deux tenues */;
type Kit = { spec: SpecId; fam: WeaponFam; at: 'str' | 'dex' | 'int'; plaque?: boolean; klem?: boolean; soin?: boolean };
const KITS: Record<string, Kit> = { guerre: { spec: 'guerre', fam: 'espadon', at: 'str', plaque: true }, chasse: { spec: 'chasse', fam: 'arc', at: 'dex' }, givre: { spec: 'givre', fam: 'baton', at: 'int' } }, KLEM: Kit = { spec: 'guerre', fam: 'epee', at: 'str', klem: true };

function perso(g: Sim, k: Kit, L: number) {
  const p = g.state.player; g.state.quests.q02 = { id: 'q02', status: 'finie', counts: [1, 1] }; g.chooseWeapon(k.fam); p.level = L; if (L >= 3) g.chooseSpec(k.spec); p.attrs[k.at] += (L - 1) * 1.8; p.attrs.vit += (L - 1) * 1.2; p.skillPoints = (L - 1) * 3; for (let n = 0; n < Math.min(22, L); n++) g.raiseMastery(k.spec);
  const t = tierFor(L - 1), w = C.items[C.weapons[k.fam].start[0].id].weapon!, S = Object.values(C.skills).filter(s => s.tree === k.spec).sort((a, b) => a.row - b.row); for (let r = 0; r < 30 && p.skillPoints > 0; r++) { for (let n = 0; n < 4; n++) g.learnSkill(natureId(k.fam)); for (let n = 0; n < 2; n++) g.learnSkill(`type_${typeOf(w)}`); for (const s of S) g.learnSkill(s.id); }
  const arm = Object.values(C.items).find(i => i.weapon && !i.loot && i.tier === t && C.weapons[k.fam].shapes.includes(i.icon.shape)); if (arm) p.equip.arme = makeStack(g, arm.id); for (const s of ['tete', 'torse', 'jambes', 'pieds'] as const) { const id = Object.values(C.items).find(i => i.equip?.slot === s && i.tier === t && (i.equip.reqAttr?.[k.at] || (t === 0 && !k.plaque)))?.id; if (id) p.equip[s] = makeStack(g, id); }
  // tenue soignée : épiques du palier à toutes les places, bijoux compris
  if (k.soin) { const rng = new Rng(3), t2 = tierFor(L); for (const slot of ['anneau', 'amulette', 'dos'] as const) { const id = Object.values(C.items).filter(i => i.equip?.slot === slot && !i.loot && i.tier <= t2).sort((a, b) => b.tier - a.tier)[0]?.id; if (id) p.equip[slot] = makeStack(g, id); } for (const slot of ['arme', 'tete', 'torse', 'jambes', 'pieds', 'anneau', 'amulette', 'dos'] as const) { const q = p.equip[slot]; if (q) p.equip[slot] = addAffixes(g, makeStack(g, q.id, 1, 1.2), t >= 2 ? 'epique' : 'rare', rng, 0.5); } }
  // relevé de la fiche de personnage : les valeurs finales remplacent celles du calcul
  if (k.klem) { p.equip.bouclier = makeStack(g, Object.values(C.items).find(i => i.weapon && i.tier === t && i.icon.shape === 'mace')!.id); const calc = g.recalc.bind(g), fiche = { armor: 764.7, resFeu: 73, resGivre: 17.2, resPoison: 18.2, dodgePct: 9, epines: 39, lifestealPct: 4.2, critPct: 44.4, critDmgPct: 212, letalite: 30, penPct: 33, moveSpeed: 5.2, hpRegen: 4.1, staRegen: 21.8, manaRegen: 6.3, staMax: 442, manaMax: 408, minDmg: 1439, maxDmg: 1844, atkInterval: 1 / 1.9 }; g.recalc = () => { calc(); Object.assign(p.derived, fiche); if (p.derived.off) Object.assign(p.derived.off, { minDmg: 1151, maxDmg: 1427, atkInterval: 1 / 1.9 }); p.hpMax = 2018; p.hp = Math.min(p.hp, 2018); }; }
  p.inv[20] = { id: 'fleche', qty: 900 }; p.inv[21] = { id: L < 13 ? 'potion_soin' : 'potion_soin_forte', qty: 5 }; g.recalc(); p.hp = p.hpMax; p.mana = p.derived.manaMax; p.stamina = p.derived.staMax;
}
interface Bilan { win: boolean; t: number; left: number; low: number; perte: number; coup: number; zones: number; touche: number }
export function duel(cave: string, L: number, k: Kit, lit: boolean, seed: number): Bilan {
  const g = newGame(C, { name: 'T', seed, look, difficulty: 'normal' }) as Sim, s = g.state, p = s.player, d = C.caves.find(c => c.id === cave)!; perso(g, k, L); g.loadCave(d, d.floors, 'haut'); g.arrive(); const b = s.map.creatures.find(c => c.boss)! as ReturnType<Sim['spawn']> & { wind?: number }; s.map.creatures = [b];
  const f = g.ix.nearestFree(b.x - 5, b.y); p.x = f.x; p.y = f.y; const bar = Object.keys(p.skills).filter(i => C.skills[i].kind === 'actif'); let t = 0, perte = 0, coup = 0, low = 1, zones = 0, touche = 0; const seen = new WeakSet<object>(); g.on(e => { if (e.type === 'damage' && e.on === 'joueur') { perte += e.amount; coup = Math.max(coup, e.amount); } });
  const salle = roomSize(s.map.w), walk = (x: number, y: number) => Math.abs(x - b.home.x) < salle.w / 2 && Math.abs(y - b.home.y) < salle.h / 2 && !g.ix.blocked(Math.floor(x), Math.floor(y)); // il se bat dans la salle, sans prendre la porte
  for (; t < MAX && b.hp > 0 && !s.over; t += DT) {
    p.hunger = p.thirst = p.warmth = 100; for (const q of Object.values(p.equip)) if (q?.dur) q.dur = 400; const Z = s.map.creatures.flatMap(c => [...(c.telegraph?.zones ?? []), ...(c.traces ?? []).map(z => ({ ...z, t: 0.5, max: 1 }))]) /* reflets et sol brûlant compris */, e = s.map.creatures.filter(c => !c.ally && c !== b && c.hp > 0 && Math.hypot(c.x - p.x, c.y - p.y) < 5).sort((a, c) => Math.hypot(a.x - p.x, a.y - p.y) - Math.hypot(c.x - p.x, c.y - p.y))[0] ?? b /* les renforts d'abord */, D = Math.hypot(e.x - p.x, e.y - p.y) || 1, rg = p.derived.range, range = k.fam === 'espadon' || k.klem ? rg * 0.8 : 6; let mx = 0, my = 0, dodge = false, flee = false;
    for (const z of Z) { if (!seen.has(z)) { seen.add(z); zones++; } if (z.max - z.t <= DT && inZone(z, p.x, p.y) && p.dodgeT <= 0) touche++; }
    if (lit && Z.some(z => z.t > 0.3 && inZone(z, p.x, p.y, 0.35))) { let best = 1e9; for (let a = 0; a < 24; a++) for (const r of [0.5, 1, 1.5, 2, 2.5, 3, 4, 5]) { const x = p.x + Math.cos(a * Math.PI / 12) * r, y = p.y + Math.sin(a * Math.PI / 12) * r; if (r >= best || !walk(x, y) || !g.ix.clear(p.x, p.y, x, y, true, 'joueur') || Z.some(z => inZone(z, x, y, 0.35))) continue; best = r; mx = Math.cos(a * Math.PI / 12); my = Math.sin(a * Math.PI / 12); } flee = best < 1e9; const left = Math.min(...Z.filter(z => inZone(z, p.x, p.y, 0.35)).map(z => z.max - z.t)); dodge = (best / p.derived.moveSpeed > left - 0.05 || !flee) && left < 0.35; }
    if (!flee) { const x = e.x, y = e.y; if (D > range) { const n = Z.length && lit && Z.some(z => inZone(z, p.x + (x - p.x) / D * 0.6, p.y + (y - p.y) / D * 0.6, 0.35)) ? 0 : 1; mx = (x - p.x) / D * n; my = (y - p.y) / D * n; } else if (lit && range > 3 && D < 4 && !Z.length) { const a0 = Math.atan2(p.y - y, p.x - x), a = [0.6, -0.6, 1.2, -1.2, 1.8, -1.8].map(o => a0 + o).find(a => walk(p.x + Math.cos(a) * 1.2, p.y + Math.sin(a) * 1.2)); if (a !== undefined) { mx = Math.cos(a); my = Math.sin(a); } } }
    if (p.hp < p.hpMax * 0.4 && p.inv[21]) g.useItem(21); g.aim = { x: e.x, y: e.y }; if (!flee && !k.klem && p.atkCd <= 0.15 && D < 9) { let done = false; for (const id of bar) if (!(p.cooldowns[id] > 0) && C.skills[id].effect?.type !== 'dash' && g.castSkill(id).ok) { done = true; break; } if (!done) for (const { def: q } of g.itemPowers()) if (q.grip && !(p.cooldowns['objet:' + q.id] > 0) && g.usePower(q.id).ok) break; }
    const i = { mx, my, aimX: e.x, aimY: e.y, attack: true, attack2: !!k.klem, sprint: flee || D > range + 1, block: lit && b.wind !== undefined && k.fam === 'espadon' && !dodge && D < 3.5, dodge } as InputState; g.update(DT, i); low = Math.min(low, p.hp / p.hpMax);
  }
  return { win: b.hp <= 0, t, left: Math.max(0, b.hp / b.hpMax), low: Math.max(0, low), perte: perte / t / p.hpMax, coup: coup / p.hpMax, zones, touche };
}
const ESSAI: [string, number][] = [['balme_renards', 3], ['tour_guet', 4], ['cellier_metiers', 6], ['mine_sourde', 7], ['balme_coupejarrets', 9], ['moulin_noye', 11], ['prieure_muet', 13], ['gouffre_drac', 16], ['malebalme', 20], ['malebalme', 60], ['bastion_sans_roi', 30], ['abbaye_veilleurs', 40], ['manoir_haute_brume', 50], ['tour_cartographe', 60], ['citadelle_creuse', 60]];
const pc = (v: number) => `${Math.round(v * 100)} %`, moy = (l: number[]) => l.reduce((a, v) => a + v, 0) / l.length;
function ligne(cave: string, L: number, nom: string, k: Kit) {
  const out = [true, false].map(lit => { const r = Array.from({ length: N }, (_, i) => duel(cave, L, k, lit, i + 1)), w = r.filter(q => q.win).length; return `${w}/${N} en ${Math.round(moy(r.map(q => q.t)))} s, boss à ${pc(moy(r.map(q => q.left)))}, perte ${(moy(r.map(q => q.perte)) * 100).toFixed(1)} %/s, pire coup ${pc(Math.max(...r.map(q => q.coup)))}, zones prises ${r.reduce((a, q) => a + q.touche, 0)}/${r.reduce((a, q) => a + q.zones, 0)}`; });
  console.log(`${cave} niv. ${L} ${nom}`.padEnd(34), '| lit :', out[0].padEnd(88), '| ignore :', out[1]);
}
for (const [cave, L] of ESSAI) { if (!cave.includes(only)) continue; for (const nom in KITS) { if (!SOIN) ligne(cave, L, nom, KITS[nom]); if (!COMMUN) ligne(cave, L, `${nom} soignée`, { ...KITS[nom], soin: true }); } }
for (const cave of ['malebalme', 'bastion_sans_roi', 'manoir_haute_brume', 'tour_cartographe', 'citadelle_creuse']) if (!SOIN && !COMMUN && cave.includes(only)) ligne(cave, 60, 'Boutefeu relevé', KLEM);
