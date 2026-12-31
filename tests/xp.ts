/**
 * Contrôle arithmétique de l'expérience : `npm run equilibrage:xp`. Trois sources, tranche de niveaux par tranche : quêtes principales, quêtes uniques (au niveau où elles s'ouvrent), farm que ces quêtes imposent.
 * Puis un calendrier : à quel niveau un joueur aborde chaque quête de l'histoire, selon ce qu'il fait à côté. Le farm libre est calé sur un relevé réel : avec les règles d'avant, histoire et domaine essentiel menaient au niveau 35 devant le Bastion Sans-Roi.
 * Les récompenses, les coûts et les occupants des lieux sont ceux du jeu. Hypothèses : 60 % des occupants d'un lieu combattus pour atteindre son maître, deux rencontres par déplacement demandé.
 */
import { CONTENT as C } from '../src/data/index';
import { newGame, Sim } from '../src/sim/index';
import { activityXp, boardXp, foeXp, scaledFoeXp, shareXp, xpFor } from '../src/core/xp';
import { GEAR_LEVEL, type QuestDef } from '../src/core/types';
declare const process: { argv: string[] };
const PART = 0.6, VOYAGE = 2, look = { skin: '#e8c4a0', hair: '#333333', cloth: '#555555', cloth2: '#777777' }, L0 = Object.values(C.quests);
/** Histoire dans l'ordre où elle se joue. « Sègnou » attend le rang du niveau 50 : il se rend après l'acte IX. */
export const HISTOIRE: QuestDef[] = (() => { const M = L0.filter(q => q.kind === 'principale'), out: QuestDef[] = []; while (out.length < M.length) out.push(M.find(q => !out.includes(q) && (q.requires ?? []).every(r => out.some(o => o.id === r)) && (q.id !== 'q11' || out.some(o => o.id === 'm22')))!); return out; })();
const UNIQUES = L0.filter(q => q.kind === 'secondaire');
const lieux = new Map<string, { foes: string[]; boss: string }>();
/** Occupants réels d'un lieu, tous étages compris. */
function occupants(id: string) { let r = lieux.get(id); if (r) return r; const d = C.caves.find(c => c.id === id)!, g = newGame(C, { name: 'T', seed: 7, look, difficulty: 'normal' }) as Sim, foes: string[] = []; for (let f = 1; f <= d.floors; f++) { g.loadCave(d, f, 'haut'); foes.push(...g.state.map.creatures.filter(c => !c.boss && !c.ally).map(c => c.def)); } lieux.set(id, r = { foes, boss: d.boss }); return r; }
const mort = (id: string, L: number) => { const e = C.enemies[id]; return scaledFoeXp(e.xp, e.level, L); };
/** XP des gestes qu'il faut pour obtenir un objet : récolte, fabrication et ingrédients. */
function objet(id: string, qty: number, L: number, prof = 0): number {
  if (prof > 5) return 0; const nd = Object.values(C.nodes).flatMap(n => n.drops.filter(d => d.id === id).map(d => ({ n, y: (d.min + d.max) / 2 * d.chance }))).sort((a, b) => a.n.minPower - b.n.minPower || b.y - a.y)[0]; if (nd) return qty / nd.y * activityXp(nd.n.xp, Math.max(1, nd.n.minPower), L);
  const r = C.recipes.find(r => r.out.id === id); if (r) { const k = qty / r.out.qty; return k * activityXp(r.xp, GEAR_LEVEL[C.items[id].tier], L) + r.in.reduce((a, c) => a + objet(c.id, c.qty * k, L, prof + 1), 0); }
  const e = Object.values(C.enemies).filter(e => e.ai !== 'boss').flatMap(e => e.loot.filter(l => l.id === id).map(l => ({ e, y: (l.min + l.max) / 2 * l.chance }))).sort((a, b) => b.y - a.y)[0]; return e ? qty / e.y * foeXp(L) : 0;
}
/** XP de combat et de récolte qu'imposent les étapes d'une quête. */
export function impose(q: QuestDef, L: number): number {
  let xp = 0; const vu = new Set<string>(), lieu = (id: string) => { if (vu.has(id)) return; vu.add(id); xp += occupants(id).foes.reduce((a, f) => a + mort(f, L), 0) * PART; };
  for (const o of q.objectives) switch (o.type) {
    case 'kill': xp += o.qty * foeXp(L); break; case 'purge': xp += o.qty * foeXp(L); break; case 'assaut': xp += o.foes.reduce((a, f) => a + f.qty * mort(f.id, L), 0); break;
    case 'boss': { const c = C.caves.find(c => c.boss === o.id || c.guard === o.id || c.donjon?.guard === o.id); if (c) lieu(c.id); xp += mort(o.id, L); break; }
    case 'craft': case 'collect': case 'livrer': if (C.items[o.id].cat !== 'quete') xp += objet(o.id, o.qty, L); break;
    case 'build': { const b = C.builds[o.id]; xp += o.qty * (activityXp(b.xp, b.reqLevel ?? 1, L) + b.cost.reduce((a, c) => a + objet(c.id, c.qty, L), 0)); break; }
    case 'visit': case 'veille': case 'talk': xp += VOYAGE * foeXp(L);
  } return xp;
}
/** Règles d'avant, pour caler le farm libre sur le relevé. */
const AVANT = { cout: (n: number) => 120 + 15 * n * (n - 1), quete: (q: QuestDef, L: number) => q.rewards.xp + (q.rewards.part ?? 0) * (60 + 7.5 * L * (L - 1)) }, MAINTENANT = { cout: xpFor, quete: (q: QuestDef, L: number) => q.rewards.xp + (q.rewards.part ?? 0) * shareXp(q.level ?? L) };
type Regles = typeof AVANT;
interface Etat { L: number; xp: number }
const gagne = (e: Etat, n: number, R: Regles) => { e.xp += n; while (e.L < 60 && e.xp >= R.cout(e.L)) { e.xp -= R.cout(e.L); e.L++; } };
/** Niveau exigé par les portes gardées qu'une quête fait passer. */
export const porte = (q: QuestDef) => { const o = q.objectives as { npc?: string; place?: string }[], n = [q.giver, q.turnIn ?? q.giver, ...o.map(x => x.npc)]; return Math.max(0, ...C.settlements.filter(s => s.gate && (Object.values(s.npcs).some(x => n.includes(x)) || o.some(x => x.place === s.id))).map(s => s.gate!.level)); };
/** Joue l'histoire. `gestes` : gestes simples de farm libre par quête, jusqu'au Bastion. Aux paliers, `attente` dit d'où vient l'XP qui manque. */
function joue(R: Regles, gestes: number, uniques: boolean, stop = ''): { id: string; L: number; manque: number }[] {
  const e: Etat = { L: 1, xp: 0 }, out: { id: string; L: number; manque: number }[] = [], reste = [...UNIQUES];
  for (const q of HISTOIRE) {
    if (uniques) for (let hit = true; hit;) { hit = false; const i = reste.findIndex(u => (u.reqLevel ?? 1) <= e.L && (u.requires ?? []).every(r => out.some(o => o.id === r) || !reste.some(o => o.id === r) && UNIQUES.some(o => o.id === r))); if (i >= 0) { const u = reste.splice(i, 1)[0]; gagne(e, R.quete(u, e.L) + impose(u, e.L), R); hit = true; } }
    let manque = 0; const need = Math.max(R === AVANT ? 0 : porte(q), q.floor?.level ?? 0, ...q.objectives.map(o => (o.type === 'rank' ? C.ranks[o.rank].needs.level : 0))); if (e.L < need) { for (let l = e.L; l < need; l++) manque += R.cout(l); manque -= e.xp; e.L = need; e.xp = 0; }
    out.push({ id: q.id, L: Math.round((e.L + e.xp / R.cout(e.L)) * 10) / 10, manque }); if (q.id === stop) break;
    gagne(e, impose(q, e.L), R); if (gestes && q.id !== 'q01' && q.id !== 'q02') for (let k = 0; k < gestes; k++) gagne(e, activityXp(5, 1, e.L), R); gagne(e, R.quete(q, e.L), R);
  } return out;
}
const n0 = (v: number) => Math.round(v).toLocaleString('fr-FR').replace(/\s/g, ' '), pc = (v: number) => `${Math.round(v * 100)} %`, BANDES: [number, number][] = [[1, 5], [5, 10], [10, 15], [15, 20], [20, 30], [30, 40], [40, 50], [50, 60]];
/** Part de chaque source dans une tranche. Une quête compte dans la tranche de son niveau. */
export function tranches() {
  return BANDES.map(([a, b]) => { let cout = 0; for (let n = a; n < b; n++) cout += xpFor(n); const dans = (q: QuestDef) => (q.level ?? 1) >= a && (q.level ?? 1) < b, P = HISTOIRE.filter(dans), U = UNIQUES.filter(dans), s = (l: QuestDef[], f: (q: QuestDef) => number) => l.reduce((x, q) => x + f(q), 0), v = (q: QuestDef) => MAINTENANT.quete(q, q.level ?? a), im = (q: QuestDef) => impose(q, q.level ?? a);
    return { a, b, cout, nP: P.length, nU: U.length, principales: s(P, v), farmP: s(P, im), uniques: s(U, v), farmU: s(U, im) }; });
}
if (process.argv[1]?.endsWith('xp.ts')) {
  console.log('niveaux  | coût total | principales : nombre, XP, part | farm imposé, part | uniques : nombre, XP, part | farm imposé, part | reste : annonces, doléances, farm libre');
  for (const t of tranches()) { const r = t.cout - t.principales - t.farmP - t.uniques - t.farmU, un = (t.cout / (t.b - t.a)); console.log(`${t.a} à ${t.b}`.padEnd(8), '|', n0(t.cout).padStart(10), '|', `${t.nP}, ${n0(t.principales)}, ${pc(t.principales / t.cout)}`.padEnd(30), '|', `${n0(t.farmP)}, ${pc(t.farmP / t.cout)}`.padEnd(17), '|', `${t.nU}, ${n0(t.uniques)}, ${pc(t.uniques / t.cout)}`.padEnd(26), '|', `${n0(t.farmU)}, ${pc(t.farmU / t.cout)}`.padEnd(17), '|', `${pc(r / t.cout)}, soit ${r > 0 ? `${(r / un).toFixed(1)} niveau(x) : ${n0(r / foeXp((t.a + t.b) / 2))} adversaires ordinaires, ou ${n0(r / (0.2 * boardXp((t.a + t.b) / 2)))} annonces du jour bien payées, ou ${n0(r / (0.42 * boardXp((t.a + t.b) / 2)))} affaires de la semaine` : 'rien : la tranche est déjà couverte'}`); }
  let F = 0; while (F < 2000 && joue(AVANT, F, false, 's14').pop()!.L < 35) F += 5; console.log(`\nFarm libre calé sur le relevé : ${F} gestes simples par quête de l'histoire, règles d'avant -> niveau ${joue(AVANT, F, false, 's14').pop()!.L} devant le Bastion.`);
  const A = joue(AVANT, F, false), S = joue(MAINTENANT, 0, false), M = joue(MAINTENANT, F, false), T = joue(MAINTENANT, F, true); console.log("\nquête : niveau en l'abordant | avant, avec farm | histoire seule | histoire et farm | histoire, uniques et farm      (+n : XP à trouver ailleurs pour atteindre le palier ou ouvrir la porte d'une ville)");
  const c = (o: { L: number; manque: number }) => `${o.L}${o.manque > 0 ? ` (+${n0(o.manque)})` : ''}`; HISTOIRE.forEach((q, i) => console.log(`${q.id} ${q.name}`.padEnd(36), '|', c(A[i]).padEnd(16), '|', c(S[i]).padEnd(16), '|', c(M[i]).padEnd(16), '|', c(T[i])));
}
