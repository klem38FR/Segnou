/** Banc du domaine : `npx tsx tests/domaine.ts`. Des villageois au travail pendant deux années de jeu (32 jours), sans que le joueur touche à rien. */
import { CONTENT as C } from '../src/data/index';
import { newGame, Sim } from '../src/sim/index';
import { onHour } from '../src/sim/survival';
import { updateVillagers } from '../src/sim/villagers';
import type { ItemStack, StructState } from '../src/core/types';

const look = { skin: '#e8c4a0', hair: '#333333', cloth: '#555555', cloth2: '#777777' };
/** Domaine posé d'office : `posts` liste les bâtiments tenus, ou [champ, nombre de parcelles, culture]. */
export function domaine(posts: (string | [number, string?])[], bouches: number, reserve: Record<string, number>, seed = 5) {
  const g = newGame(C, { name: 'T', seed, look, difficulty: 'normal' }) as Sim, w = g.state.world; w.creatures = []; g.state.nextRaidDay = 1e9; g.state.player.gold = 1e6; /* de quoi payer les soldes */ g.state.player.level = 3; /* recettes et constructions courantes */ let y = 100;
  const put = (def: string, x: number, Y: number) => { const s: StructState = { sid: g.nextId(), def, x, y: Y, hp: 100, hitT: 9 }, n = C.builds[def].storage; if (n) s.items = new Array(n).fill(null); w.structs.push(s); return s; };
  put('manoir', 80, 100); put('maison_longue', 80, 110); put('maison_longue', 80, 120); put('maison_longue', 80, 130); const chest = put('grand_coffre', 90, 100); Object.entries(reserve).forEach(([id, qty], i) => { chest.items![i] = { id, qty }; });
  const V = Array.from({ length: Math.max(bouches, posts.length) }, (_, i) => ({ eid: i, id: 1000 + i, x: 100, y: 100, vx: 0, vy: 0, dir: 0, hp: 60, hpMax: 60, statuses: [], anim: 'idle' as const, animT: 0, flash: 0, name: 'V' + i, look, job: null as number | null, mood: 70 })); w.villagers = V;
  const sids = posts.map(p => { y += 14; if (typeof p === 'string') return put(p, 100, y).sid; const l = Array.from({ length: p[0] }, (_, k) => put('champ', 100 + (k % 3) * 2, y + Math.floor(k / 3) * 2)); if (p[1]) l[0].task = p[1]; return l[0].sid; });
  g.wix.syncStructs(); sids.forEach((sid, i) => { const r = g.assignVillager(V[i].id, sid); if (!r.ok) throw new Error(r.msg); }); return { g, chest };
}
export const total = (g: Sim, id: string) => g.state.world.structs.reduce((n, s) => n + (s.items ?? []).reduce((a: number, i: ItemStack | null) => a + (i?.id === id ? i.qty : 0), 0), 0);
export const satiete = (g: Sim) => Math.round(g.state.world.structs.reduce((n, s) => n + (s.items ?? []).reduce((a: number, i) => a + (i && C.items[i.id].cat === 'nourriture' ? (C.items[i.id].use?.hunger ?? 0) * i.qty : 0), 0), 0));
export function passe(g: Sim, days: number, each?: (d: number) => void) { for (let h = 0; h < days * 24; h++) { g.state.time = Math.round(g.state.time) + 1; onHour(g); if (h % 24 === 23) each?.(h / 24 + 1 | 0); } }

/** Regarde vivre les villageois, image par image, joueur à côté. Pire tour sur place (secondes à marcher sans avancer d'une demi-tuile), demi-tours par seconde et sauts. */
export function observe(g: Sim, secondes: number, dt = 1 / 30) {
  const V = g.state.world.villagers, out = { bloque: 0, vire: 0, sauts: 0 }, at = V.map(v => ({ x: v.x, y: v.y, t: 0, px: v.x, py: v.y, dir: v.dir, n: 0 }));
  for (let t = 0, k = 0; t < secondes; t += dt, k++) { updateVillagers(g, dt); g.state.time += dt / 35; V.forEach((v, i) => {
    const a = at[i]; if (Math.hypot(v.x - a.px, v.y - a.py) > 0.5) out.sauts++; a.px = v.x; a.py = v.y;
    const turn = Math.abs(Math.atan2(Math.sin(v.dir - a.dir), Math.cos(v.dir - a.dir))); if (turn > 2) a.n++; a.dir = v.dir; if (k % 60 === 59) { out.vire = Math.max(out.vire, a.n / 2); a.n = 0; }
    if (v.anim !== 'walk' || Math.hypot(v.x - a.x, v.y - a.y) > 0.5) { a.x = v.x; a.y = v.y; a.t = 0; } else { a.t += dt; out.bloque = Math.max(out.bloque, a.t); }
  }); } return out;
}

if (process.argv[1]?.endsWith('domaine.ts')) {
  const graines = { graine_navet: 12, graine_chou: 12 };
  const cas: [string, Parameters<typeof domaine>[0], number, Record<string, number>][] = [
    ['1 cultivateur, 6 parcelles, 1 bouche', [[6]], 1, graines], ['1 cultivateur, 2 bouches', [[6]], 2, graines], ['1 cultivateur, 3 bouches', [[6]], 3, graines], ['1 cultivateur, 4 bouches', [[6]], 4, graines],
    ['3 cultivateurs, 10 bouches', [[6], [6], [6]], 10, { graine_navet: 36, graine_chou: 36 }], ['4 cultivateurs, 10 bouches', [[6], [6], [6], [6]], 10, { graine_navet: 48, graine_chou: 48 }],
    ['2 cultivateurs, 6 bouches', [[6], [6]], 6, { graine_navet: 24, graine_chou: 24 }], ['2 cultivateurs, 5 bouches', [[6], [6]], 5, { graine_navet: 24, graine_chou: 24 }], ['1 pêcheur, 3 bouches', ['hutte_pecheur'], 3, {}], ['pêcheur et cuisinier, 4 bouches', ['hutte_pecheur', 'cuisine'], 4, {}],
    ['blé, moulin et cuisine, 3 bouches', [[6, 'ble'], 'moulin', 'cuisine'], 3, { graine_ble: 12, viande_cuite: 20 }],
  ];
  console.log('Au départ, cinq pains par bouche.\n' + 'cas'.padEnd(40), '| satiété en réserve, fin de chaque saison (jours 4, 8, ... 32) | humeur moyenne, villageois restants');
  for (const [nom, p, n, r] of cas) { const { g } = domaine(p, n, { ...r, pain: 5 * n }), l: number[] = []; if (nom.includes('cuisinier')) g.setTask(g.state.world.structs.find(s => s.def === 'cuisine')!.sid, 'poisson_cuit:poisson'); passe(g, 32, d => { if (d % 4 === 0) l.push(satiete(g)); }); const V = g.state.world.villagers; console.log(nom.padEnd(40), '|', l.join(' ').padEnd(45), '|', V.length ? Math.round(V.reduce((a, v) => a + v.mood, 0) / V.length) : 0, V.length); }
  console.log('\nculture, 6 parcelles, personne à nourrir | récolte par an, moyenne sur deux ans');
  for (const c of Object.values(C.crops)) { const { g } = domaine([[6, c.id]], 1, { ['graine_' + c.id]: 20 }), f = g.state.world; const v = f.villagers[0]; let n = 0, prev = 0; for (let h = 0; h < 768; h++) { v.mood = 100; passeHeure(g); const t = total(g, c.yields[0].id); if (t > prev) n += t - prev; prev = t; } console.log(c.name.padEnd(12), Math.round(n / 2), C.items[c.yields[0].id].name.toLowerCase(), '| graines', total(g, 'graine_' + c.id)); }
}
function passeHeure(g: Sim) { passe(g, 1 / 24); }
declare const process: { argv: string[] };
