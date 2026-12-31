import { tierFor } from '../core/types';
import { RARES } from '../core/scaling';
const LEVEL_MAX = 60;
import type { Content, Cost, WeaponFam } from '../core/types';
import { gripOf } from '../core/skills';
import { CONTENT } from './index';
import { boards, lessons, wants } from './boards';

const LAYOUT_OK = /^[#r_.,=~DPFTWw0-9a-d]+$/;
const WALK = /[_.,=DF0-9a-d]/;

/** Vérifie la cohérence du contenu. Retourne la liste des erreurs, vide si tout va bien. */
export function validate(c: Content): string[] {
  const err: string[] = []; const E = (m: string) => { err.push(m); };
  const item = (id: string, w: string) => { if (!c.items[id]) E(`${w} : objet inconnu « ${id} »`); };
  const cost = (l: Cost[], w: string) => { if (!l.length) E(`${w} : liste vide`); const seen = new Set<string>(); for (const x of l) { item(x.id, w); if (!(x.qty > 0) || !Number.isInteger(x.qty)) E(`${w} : quantité invalide pour ${x.id}`); if (seen.has(x.id)) E(`${w} : ${x.id} en double`); seen.add(x.id); } };
  const keyed = (r: Record<string, { id: string }>, w: string) => { for (const k in r) { if (r[k].id !== k) E(`${w} : clé ${k} différente de l'id ${r[k].id}`); if (!/^[a-z0-9_]+$/.test(k)) E(`${w} : id non ascii ${k}`); } };
  const drop = (l: { id: string; min: number; max: number; chance: number }[], w: string) => { for (const d of l) { item(d.id, w); if (!(d.min >= 1) || d.max < d.min || !(d.chance > 0 && d.chance <= 1)) E(`${w} : butin invalide ${d.id}`); } };
  const uniq = (ids: string[], w: string) => { const s = new Set<string>(); for (const i of ids) { if (s.has(i)) E(`${w} : id en double ${i}`); s.add(i); } };
  keyed(c.items, 'items'); keyed(c.nodes, 'nodes'); keyed(c.biomes, 'biomes'); keyed(c.builds, 'builds'); keyed(c.crops, 'crops'); keyed(c.weapons, 'armes'); keyed(c.specs, 'spécialisations'); keyed(c.skills, 'skills'); keyed(c.profs, 'profs'); keyed(c.enemies, 'enemies'); keyed(c.uniques, 'uniques'); keyed(c.npcs, 'npcs'); keyed(c.quests, 'quests');
  uniq(c.recipes.map(r => r.id), 'recettes'); uniq(c.affixes.map(a => a.id), 'affixes'); uniq(c.settlements.map(s => s.id), 'lieux'); uniq(c.caves.map(s => s.id), 'grottes');
  // Typographie : pas de cadratin dans les textes
  const walk = (v: unknown, path: string) => { if (typeof v === 'string') { if (/[\u2013\u2014]/.test(v)) E(`${path} : tiret cadratin`); } else if (v && typeof v === 'object') for (const [k, x] of Object.entries(v)) walk(x, `${path}.${k}`); }; walk(c, 'contenu');

  // ----- Objets -----
  const recipeIds = new Set(c.recipes.map(r => r.id));
  for (const i of Object.values(c.items)) {
    if (i.stack < 1 || i.weight < 0 || i.tier < 0 || i.tier > 9) E(`objet ${i.id} : bornes`);
    if (i.weapon) { if (i.weapon.min > i.weapon.max) E(`arme ${i.id} : min > max`); if (i.equip?.slot !== 'arme') E(`arme ${i.id} : emplacement`); if (i.weapon.ammo && c.items[i.weapon.ammo]?.cat !== 'munition') E(`arme ${i.id} : munition ${i.weapon.ammo}`); }
    if (i.shot && (i.cat !== 'munition' || !c.items[i.shot.ammo] || !Object.values(c.items).some(w => w.weapon?.ammo === i.shot!.ammo) || !(i.shot.mult > 0) || !c.recipes.some(r => r.out.id === i.id))) E(`munition ${i.id} : incomplète`);
    if (i.equip && i.stack !== 1) E(`équipement ${i.id} empilable`);
    if (i.seed && !c.crops[i.seed.crop]) E(`graine ${i.id} : culture inconnue`);
    if (i.use?.learnRecipe && !recipeIds.has(i.use.learnRecipe)) E(`livre ${i.id} : recette inconnue ${i.use.learnRecipe}`);
  }
  // ----- Recettes -----
  const stations = new Set<string>(['main']); for (const b of Object.values(c.builds)) if (b.station) stations.add(b.station);
  for (const r of c.recipes) { cost([r.out], `recette ${r.id}`); cost(r.in, `recette ${r.id}`); if (!stations.has(r.station)) E(`recette ${r.id} : station ${r.station} sans bâtiment`); if (r.prof && !c.profs[r.prof]) E(`recette ${r.id} : pratique`); if (r.in.some(x => x.id === r.out.id)) E(`recette ${r.id} : boucle sur elle-même`); }
  for (const s of ['main', 'feu', 'etabli', 'fourneau', 'forge', 'tannerie', 'metier', 'cuisine', 'alambic', 'moulin']) if (!c.recipes.some(r => r.station === s)) E(`station ${s} sans recette`);
  // ----- Nœuds, biomes, cultures, constructions -----
  for (const n of Object.values(c.nodes)) { drop(n.drops, `nœud ${n.id}`); if (!n.drops.length) E(`nœud ${n.id} sans butin`); if (!c.profs[n.prof]) E(`nœud ${n.id} : pratique`); if (n.hp <= 0) E(`nœud ${n.id} : hp`); }
  for (const b of Object.values(c.biomes)) { let sum = 0; for (const n of b.nodes) { if (!c.nodes[n.id]) E(`biome ${b.id} : nœud ${n.id}`); sum += n.density; } if (sum > 0.25) E(`biome ${b.id} : densité totale ${sum}`); for (const s of b.spawns) if (!c.enemies[s.id]) E(`biome ${b.id} : créature ${s.id}`); if (!b.spawns.some(s => !s.night)) E(`biome ${b.id} : rien de jour`); }
  for (const k of Object.values(c.crops)) { cost(k.yields, `culture ${k.id}`); if (!k.seasons.length || k.days <= 0) E(`culture ${k.id} : saisons`); if (!Object.values(c.items).some(i => i.seed?.crop === k.id)) E(`culture ${k.id} : sans graine`); }
  for (const b of Object.values(c.builds)) { cost(b.cost, `construction ${b.id}`); if (b.job) { const rend = !b.job.plots && !b.job.haul && !b.job.heal && !b.job.fuses; /* les autres métiers ne déposent rien */ if (rend) cost(b.job.perDay, `métier ${b.id}`); if (b.job.needs) cost(b.job.needs, `métier ${b.id}`); for (const t of b.job.tasks ?? []) { if (rend) cost(t.perDay, `métier ${b.id}, ${t.id}`); if (t.needs) cost(t.needs, `métier ${b.id}, ${t.id}`); } if (new Set((b.job.tasks ?? []).map(t => t.id)).size !== (b.job.tasks ?? []).length) E(`métier ${b.id} : productions en double`); if (!c.profs[b.job.prof]) E(`métier ${b.id} : pratique`); } if (b.arsenal && (!b.storage || b.pile || !b.job?.fuses)) E(`construction ${b.id} : arsenal incomplet`); if (b.guards && (b.job || b.storage || b.guards !== Math.floor(b.guards) || b.guards < 1)) E(`construction ${b.id} : places de garde`); if (b.w < 1 || b.h < 1) E(`construction ${b.id} : taille`); if (b.reqRank && !c.ranks[b.reqRank]) E(`construction ${b.id} : rang`); }
  // ----- Classes et compétences -----
  cost(c.start.items, 'départ'); const depart = c.start.attrs;
  const portable = (e: string, w: string) => { item(e, w); const q = c.items[e]?.equip; if (!q) { E(`${w} : ${e} non équipable`); return; } if ((q.reqLevel ?? 1) > 1) E(`${w} : ${e} niveau`); for (const [a, v] of Object.entries(q.reqAttr ?? {})) if (depart[a as 'str'] < (v ?? 0)) E(`${w} : ${e} attribut`); };
  for (const e of c.start.equip) portable(e, 'départ');
  const dons = Object.values(c.skills), arbre = (id: string) => dons.filter(s => s.tree === id), shapes = new Set<string>();
  for (const f of Object.values(c.weapons)) {
    cost(f.start, `arme ${f.id}`); portable(f.start[0].id, `arme ${f.id}`); if (!f.shapes.includes(c.items[f.start[0].id]?.icon.shape)) E(`arme ${f.id} : arme de base d'une autre famille`);
    for (const x of f.shapes) { if (shapes.has(x)) E(`arme ${f.id} : forme ${x} en double`); shapes.add(x); }
    const L = arbre(f.id).sort((a, b) => a.row - b.row); if (L.map(s => s.kind).join() !== 'passif,passif,declenche,actif') E(`arme ${f.id} : arbre ${L.map(s => s.kind).join()}`);
    for (const form of [0, 1, 2]) { const q = c.powers[gripOf(f.id, form)]; if (q?.kind !== 'actif' || q.grip !== f.id || !q.icon || (!q.mana && !q.stamina)) E(`arme ${f.id} : compétence portée, modèle ${form}`); } if (Object.values(c.powers).some(q => q.grip === f.id && q.was?.some(id => c.skills[id]))) E(`arme ${f.id} : compétence à la fois portée et apprise`);
  }
  for (const i of Object.values(c.items)) if (i.weapon && !shapes.has(i.icon.shape)) E(`arme ${i.id} : aucune famille de prédilection`);
  for (const s of Object.values(c.specs)) { const l = arbre(s.id); if (l.length < 18) E(`spécialisation ${s.id} : ${l.length} compétences`); for (const k of ['actif', 'passif', 'modif', 'aura', 'declenche']) if (!l.some(x => x.kind === k)) E(`spécialisation ${s.id} : aucune compétence ${k}`); }
  for (const t of [...Object.keys(c.weapons), ...Object.keys(c.specs)]) uniq(arbre(t).map(s => `${s.row}/${s.col}`), `arbre ${t}`);
  { const ids = Object.keys(c.specs), key = (a: string, b: string) => [a, b].sort().join('+'), want = new Set(ids.flatMap((a, i) => ids.slice(i + 1).map(b => key(a, b)))); for (const k of c.classes) { if (!want.delete(key(k.a, k.b))) E(`classe ${k.name} : paire inconnue ou en double`); } for (const w of want) E(`classe absente : ${w}`); uniq(c.classes.map(k => k.name), 'classes'); }
  { const A = arbre('armes'); for (const f of Object.keys(c.weapons)) if (A.filter(s => s.nature === f).length !== 1) E(`page Armes : nature ${f}`); for (const t of ['cac1', 'cac2', 'distance', 'magie']) if (A.filter(s => s.type === t).length !== 1) E(`page Armes : type ${t}`); }
  const port = Object.values(c.powers).filter(q => q.grip); uniq([...dons, ...port].map(s => s.name), 'noms de compétences');
  // icônes : reconnaissables sans lire le nom
  uniq([...dons.filter(s => s.kind === 'actif' || s.kind === 'aura').map(s => s.icon.shape), ...Object.keys(c.weapons).map(f => c.powers[gripOf(f as WeaponFam)]?.icon?.shape ?? f)], 'symboles de la barre'); uniq(dons.map(s => `${s.icon.shape}+${s.icon.mark ?? ''}`), 'icônes de compétences');
  for (const t of [...Object.keys(c.weapons), ...Object.keys(c.specs)]) uniq(arbre(t).map(s => s.icon.shape), `symboles de l'arbre ${t}`);
  for (const s of dons) {
    const w = `compétence ${s.id}`, arme = s.tree in c.weapons || s.tree === 'armes'; if (!arme && !(s.tree in c.specs)) E(`${w} : arbre ${s.tree}`); if (s.row < 0 || s.row > (arme ? 3 : 5) || s.col < 0 || s.col > (arme ? 1 : 3)) E(`${w} : hors arbre`); if (s.maxRank < 1 || s.need < 1) E(`${w} : rangs`);
    if (s.kind === 'actif' && (!s.effect || !s.cooldown || (!s.mana && !s.stamina))) E(`${w} : active incomplète`); if (s.kind === 'passif' && !s.mods && !s.nature && !(s.type && s.pct)) E(`${w} : passive sans effet`); if (s.kind === 'aura' && (!s.mods || !s.reserve)) E(`${w} : aura incomplète`);
    if (s.kind === 'declenche' && (!s.effect || !s.proc || !s.cooldown || s.proc.chance > 1)) E(`${w} : déclenchement incomplet`); if (s.kind === 'modif') { const o = c.skills[s.of ?? '']; if (!s.mod || !o || o.kind !== 'actif' || o.tree !== s.tree || !s.requires?.includes(o.id) || o.row > s.row) E(`${w} : amélioration mal rattachée`); else { const t = o.effect!.type, m = s.mod, okK: Record<string, string[]> = { melee: ['mult', 'arc', 'range', 'status'], projectile: ['mult', 'count', 'spread', 'range', 'aoe', 'pierce', 'status'], aoe: ['mult', 'radius', 'ticks', 'status'], heal: ['pct'], buff: ['duration', 'mods'], dash: ['mult', 'range', 'status'], summon: ['count', 'duration', 'power'] }; for (const k in m) if (!['cdPct', 'costPct', ...okK[t]].includes(k)) E(`${w} : ${k} sans effet sur ${t}`); } }
    if (s.effect?.type === 'summon' && !c.enemies[s.effect.enemy]) E(`${w} : invocation`);
    for (const q of s.requires ?? []) { const p = c.skills[q]; if (!p) E(`${w} : prérequis ${q}`); else if (p.tree !== s.tree || p.row > s.row || p.need > s.need) E(`${w} : prérequis incohérent ${q}`); }
  }
  const cycle = (ids: string[], next: (id: string) => string[], w: string) => { const st: Record<string, number> = {}; const go = (id: string) => { if (st[id] === 2) return; if (st[id] === 1) { E(`${w} : cycle par ${id}`); return; } st[id] = 1; next(id).forEach(go); st[id] = 2; }; ids.forEach(go); };
  cycle(Object.keys(c.skills), id => c.skills[id]?.requires ?? [], 'compétences'); cycle(Object.keys(c.quests), id => c.quests[id]?.requires ?? [], 'quêtes');
  // ----- Créatures, uniques, affixes -----
  for (const e of Object.values(c.enemies)) { drop(e.loot, `créature ${e.id}`); if (e.dmg[0] > e.dmg[1] || e.gold[0] > e.gold[1] || e.hp <= 0) E(`créature ${e.id} : bornes`); if (e.ai === 'boss' && !e.boss) E(`créature ${e.id} : bloc boss absent`); if (e.boss?.summons && !c.enemies[e.boss.summons]) E(`créature ${e.id} : invocation`); if (e.ai === 'tireur' && !e.projectileSpeed) E(`créature ${e.id} : vitesse de projectile`); }
  for (const u of Object.values(c.uniques)) if (!c.items[u.base]?.equip) E(`unique ${u.id} : base ${u.base}`);
  for (const u of Object.values(c.uniques)) if (!u.powers?.length || u.powers.some(p => !c.powers[p])) E(`unique ${u.id} : capacité`);
  for (const q of Object.values(c.powers)) { if (q.kind !== 'passif' && (!q.effect || !q.cooldown)) E(`capacité ${q.id} : effet`); if (q.kind === 'declenche' && !q.proc) E(`capacité ${q.id} : déclencheur`); if (!q.slots.length && !q.grip && !Object.values(c.uniques).some(u => u.powers?.includes(q.id))) E(`capacité ${q.id} : jamais portée`); if (q.effect?.type === 'summon' && !c.enemies[q.effect.enemy]) E(`capacité ${q.id} : invocation`); for (const m of q.likes ?? []) if (!c.affixes.some(a => a.mod === m && a.slots.some(x => q.slots.includes(x)))) E(`capacité ${q.id} : aucun bonus ${m}`); }
  for (const s of ['arme', 'bouclier', 'tete', 'torse', 'jambes', 'pieds', 'anneau', 'amulette', 'dos'] as const) for (const l of ['str', 'dex', 'int'] as const) if (Object.values(c.powers).filter(q => q.slots.includes(s) && (!q.line || q.line.includes(l))).length < 2) E(`capacités : moins de deux pour ${s} ${l}`);
  for (const a of c.affixes) if (a.min > a.max || !a.slots.length) E(`affixe ${a.id} : bornes`);
  // ----- PNJ et lieux -----
  const placed = new Map<string, string>(); const givers = new Map<string, string>();
  for (const s of c.settlements) {
    const L = s.layout, h = L.length, w = L[0].length;
    if (!c.biomes[s.biome]) E(`lieu ${s.id} : biome`); if (w < 26 || w > 44 || h < 20 || h > 32) E(`lieu ${s.id} : ${w}x${h} hors limites`);
    L.forEach((r, y) => { if (r.length !== w) E(`lieu ${s.id} : ligne ${y} de ${r.length} au lieu de ${w}`); if (!LAYOUT_OK.test(r)) E(`lieu ${s.id} : caractère interdit ligne ${y}`); });
    if (L.some(r => r.length !== w)) continue;
    const seen = L.map(r => Array.from(r, () => false)); const q: [number, number][] = [];
    const push = (x: number, y: number) => { if (x >= 0 && y >= 0 && x < w && y < h && !seen[y][x] && WALK.test(L[y][x])) { seen[y][x] = true; q.push([x, y]); } };
    for (let x = 0; x < w; x++) { push(x, 0); push(x, h - 1); } for (let y = 0; y < h; y++) { push(0, y); push(w - 1, y); }
    while (q.length) { const [x, y] = q.pop()!; push(x + 1, y); push(x - 1, y); push(x, y + 1); push(x, y - 1); }
    const found = new Set<string>();
    for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
      const ch = L[y][x];
      if (/[0-9a-d]/.test(ch)) { if (found.has(ch)) E(`lieu ${s.id} : repère ${ch} en double`); found.add(ch); if (!s.npcs[ch]) E(`lieu ${s.id} : repère ${ch} sans PNJ`); if (!seen[y][x]) E(`lieu ${s.id} : PNJ ${s.npcs[ch]} inatteignable`); }
      if (ch === 'D' && !seen[y][x]) E(`lieu ${s.id} : porte murée en ${x},${y}`);
      if (ch === '_') for (const [dx, dy] of [[1, 0], [-1, 0], [0, 1], [0, -1]]) { const o = L[y + dy]?.[x + dx]; if (!o || !/[#_D0-9a-d]/.test(o)) E(`lieu ${s.id} : bâtiment ouvert en ${x},${y}`); }
    }
    const col = (x: number) => L.map(r => r[x]).join(''); // palissade à une case du bord
    for (const [side, line] of [['nord', L[1]], ['sud', L[h - 2]], ['ouest', col(1)], ['est', col(w - 2)]] as const) { const in_ = line.slice(2, -2); if (!in_.includes('P')) E(`lieu ${s.id} : palissade ${side} absente`); if (!WALK.test(in_)) E(`lieu ${s.id} : pas d'ouverture ${side}`); }
    for (const [k, id] of Object.entries(s.npcs)) { if (!found.has(k)) E(`lieu ${s.id} : PNJ ${id} absent du plan`); if (!c.npcs[id]) E(`lieu ${s.id} : PNJ inconnu ${id}`); if (placed.has(id)) E(`PNJ ${id} placé deux fois`); placed.set(id, s.id); }
  }
  for (const s of c.settlements) if (s.gate && (!c.npcs[s.gate.guard] || s.gate.level < 2 || s.gate.prestige < 1 || !/\{niveau\}.*\{prestige\}/.test(s.gate.halt) || !s.gate.pass)) E(`porte de ${s.id}`);
  for (const n of Object.values(c.npcs)) {
    if (n.away) { if (placed.has(n.id) || !c.caves.some(k => k.id === n.away!.place) || !c.settlements.some(s => s.id === n.away!.from)) E(`PNJ ${n.id} : exil`); } else if (!placed.has(n.id) && !c.settlements.some(s => s.gate?.guard === n.id)) E(`PNJ ${n.id} sans lieu`); if (!n.greeting.length) E(`PNJ ${n.id} muet`);
    for (const x of n.shop?.stock ?? []) { item(x.id, `boutique ${n.id}`); if (c.items[x.id]?.cat === 'quete') E(`boutique ${n.id} : objet de quête`); }
    for (const x of n.trains ?? []) if (!c.profs[x.prof]) E(`PNJ ${n.id} : pratique ${x.prof}`);
    for (const x of n.quests ?? []) { if (!c.quests[x]) E(`PNJ ${n.id} : quête ${x}`); else if (c.quests[x].giver !== n.id) E(`PNJ ${n.id} : quête ${x} donnée par ${c.quests[x].giver}`); givers.set(x, n.id); }
  }
  // ----- Quêtes -----
  const places = new Set([...c.settlements.map(s => s.id), ...c.caves.map(s => s.id)]), caveBoss = new Set(c.caves.flatMap(k => [k.boss, k.guard, k.donjon?.guard]));
  const wild = new Set<string>(); for (const b of Object.values(c.biomes)) b.spawns.forEach(s => wild.add(s.id)); for (const k of c.caves) { k.enemies.forEach(e => wild.add(e.id)); wild.add(k.boss); if (k.donjon) wild.add(k.donjon.guard); if (k.guard) wild.add(k.guard); } for (const r of c.raids) r.enemies.forEach(e => wild.add(e.id));
  const families = new Set([...wild].map(i => c.enemies[i]?.family));
  for (const q of Object.values(c.quests)) {
    const w = `quête ${q.id}`; for (const m of [q.intro, q.progress, q.outro, ...q.objectives.map(o => o.text + (o.say ?? '') + (o.note ?? ''))].join(' ').matchAll(/\{([^}]*)\}/g)) { const [f, ...l] = m[1].split(':'); if (!/^(au|vers|plein|le)$/i.test(f) || !l.length || l.some(x => !places.has(x))) E(`${w} : direction ${m[0]}`); }
    // le journal doit suffire à repartir : qui voir, où, quoi remettre et combien
    { const guide = [q.progress, ...q.objectives.map(o => o.text + ' ' + (o.note ?? ''))].join(' ').replace(/\{[^}]*\}/g, '').toLowerCase(), says = (s?: string) => !s || guide.includes(s.replace(/^(La Crypte du |Le |La |L')/, '').toLowerCase()), at = (id: string) => c.settlements.find(s => s.id === id)?.name ?? c.caves.find(k => k.id === id)?.name, home = (n: string) => c.settlements.find(s => Object.values(s.npcs).includes(n))?.name;
      if (/\bd'ici\b/.test(q.progress)) E(`${w} : « d'ici » au journal, qui se lit de partout`);
      for (const o of q.objectives) {
        if ('npc' in o) { const n = c.npcs[o.npc]?.name.replace(/^(Dame|Sœur|Maître|Capitaine|Vieux|Le) | la Grise$/g, ''); if (!says(n)) E(`${w} : ${n} n'est pas nommé`); if (!says(home(o.npc))) E(`${w} : ${home(o.npc)}, où vit ${n}, n'est pas nommé`); }
        if ('place' in o && !says(at(o.place))) E(`${w} : ${at(o.place)} n'est pas nommé`);
        if (o.type === 'boss' || o.type === 'fouille') { const k = c.caves.find(k => (o.type === 'boss' ? k.boss === o.id || k.guard === o.id || k.donjon?.guard === o.id : k.clues?.some(x => x.node === o.node))); if (!says(k?.name)) E(`${w} : ${k?.name} n'est pas nommé`); }
        if (o.type === 'livrer' || o.type === 'collect' || o.type === 'craft') { const t = o.text.toLowerCase(), l = c.items[o.id].name.toLowerCase().split(' ').filter(x => x.length > 3); if ((o.qty > 1 && !t.includes(`${o.qty} `)) || !l.slice(0, 1).every(x => t.includes(x)) || (o.id === 'toile' && !t.includes('lin'))) E(`${w} : « ${o.text} » ne dit pas quel objet, ou combien`); }
        if (o.type === 'purge' && !/^Vaincre /.test(o.text)) E(`${w} : « ${o.text} » ne dit pas qu'il faut vaincre`);
      } }
    if (!c.npcs[q.giver]) E(`${w} : donneur`); if (q.turnIn && !c.npcs[q.turnIn]) E(`${w} : remise`); if (!givers.has(q.id) && q.id !== 'q01' && q.id !== 'q02') E(`${w} : proposée par personne`);
    for (const r of q.requires ?? []) if (!c.quests[r]) E(`${w} : prérequis ${r}`); if (!q.objectives.length) E(`${w} : sans objectif`);
    q.objectives.forEach((o, i) => { if (o.after?.some(k => !Number.isInteger(k) || k < 0 || k >= i)) E(`${w} : l'étape ${i + 1} en attend une qui ne la précède pas`); });
    for (const o of q.objectives) switch (o.type) {
      case 'collect': item(o.id, w); break;
      case 'craft': item(o.id, w); if (!c.recipes.some(r => r.out.id === o.id)) E(`${w} : ${o.id} non fabricable`); break;
      case 'build': if (!c.builds[o.id]) E(`${w} : construction ${o.id}`); break;
      case 'kill': if (!families.has(o.family)) E(`${w} : famille ${o.family}`); break;
      case 'visit': if (!places.has(o.place)) E(`${w} : lieu ${o.place}`); break;
      case 'talk': if (!c.npcs[o.npc]) E(`${w} : PNJ ${o.npc}`); if (o.after && !o.say) E(`${w} : ${o.npc} ne répond rien`); break;
      case 'boss': if (!caveBoss.has(o.id)) E(`${w} : boss ${o.id}`); break;
      case 'livrer': item(o.id, w); if (!c.npcs[o.npc]) E(`${w} : PNJ ${o.npc}`); break;
      case 'fouille': { const n = c.caves.flatMap(k => k.clues ?? []).filter(k => k.node === o.node).reduce((a, k) => a + k.qty, 0); if (n < o.qty) E(`${w} : ${n} indice(s) ${o.node} pour ${o.qty}`); break; }
      case 'purge': case 'veille': if (!places.has(o.place)) E(`${w} : lieu ${o.place}`); break;
      case 'assaut': if (!places.has(o.place)) E(`${w} : lieu ${o.place}`); if (o.foes.reduce((a, f) => a + f.qty, 0) !== o.qty || o.foes.some(f => !c.enemies[f.id])) E(`${w} : vague`); break;
      case 'rank': if (!c.ranks[o.rank]) E(`${w} : rang ${o.rank}`); break;
    }
    for (const x of q.choices ?? []) { if (x.items) cost(x.items, w); if (x.unique && !c.uniques[x.unique]) E(`${w} : unique ${x.unique}`); if (x.rep && !c.settlements.some(p => p.id === x.rep!.place)) E(`${w} : lieu ${x.rep.place}`); }
    if (q.when && !c.quests[q.when.quest]?.choices?.some(x => x.id === q.when!.choice)) E(`${w} : décision ${q.when.quest}`); 
    if (q.rewards.items) cost(q.rewards.items, w); if (q.rewards.unique && !c.uniques[q.rewards.unique]) E(`${w} : unique ${q.rewards.unique}`); if (q.rewards.recipe && !recipeIds.has(q.rewards.recipe)) E(`${w} : recette ${q.rewards.recipe}`);
  }
  // ----- Trois familles : l'histoire (orange), les quêtes uniques (jaune), les annonces (panneaux) -----
  for (const q of Object.values(c.quests)) for (const id of [q.giver, q.turnIn ?? q.giver]) { const n = c.npcs[id]; if (n && n.role !== (q.kind === 'principale' ? 'principal' : 'secondaire')) E(`quête ${q.id} : ${id} sert à deux familles de quêtes`); if (n?.board) E(`quête ${q.id} : confiée à un panneau`); }
  for (const s of c.settlements) {
    const P = Object.values(s.npcs).filter(n => c.npcs[n]?.board), B = boards[s.id]; if (P.length !== 1 || !B) { E(`lieu ${s.id} : ${P.length} panneau(x)`); continue; }
    for (const id of Object.values(B.takers)) if (!Object.values(s.npcs).includes(id) || c.npcs[id]?.role !== 'secondaire') E(`panneau de ${s.id} : ${id} ne peut rien recevoir`);
    if (c.npcs[B.exile]?.away?.from !== s.id) E(`panneau de ${s.id} : exilé ${B.exile}`); if (!Object.values(s.npcs).some(n => c.npcs[n]?.role === 'secondaire')) E(`lieu ${s.id} : personne à qui livrer`);
  }
  for (const b of Object.values(c.builds)) if (b.stall) { if (!b.job) E(`étal ${b.id} : sans métier`); cost(b.stall.stock, `étal ${b.id}`); }
  for (const [j, l] of Object.entries(wants)) { if (j !== 'repos' && !Object.values(c.builds).some(b => b.job?.id === j || (j === 'garde' && b.guards))) E(`doléances : métier ${j}`); for (const [id] of l) item(id, `doléances ${j}`); }
  for (const b of Object.values(c.builds)) if (b.job && !wants[b.job.id]) E(`doléances : rien pour ${b.job.id}`); for (const [id] of lessons) if (!c.recipes.some(r => r.out.id === id && r.known)) E(`doléances : ${id} non fabricable`);
  { const need = (id: string): number => { const q = c.quests[id]; return Math.max(q.floor?.level ?? 0, ...(q.requires ?? []).map(need)); }; let top = 0; for (const q of Object.values(c.quests)) if (q.floor) { if (q.kind !== 'principale') E(`quête ${q.id} : palier hors de l'histoire`); if (q.floor.rank !== undefined && !c.ranks[q.floor.rank]) E(`quête ${q.id} : rang du palier`); if (need(q.id) !== q.floor.level) E(`quête ${q.id} : palier ${q.floor.level} sous un palier déjà franchi`); top = Math.max(top, q.floor.level); } if (top !== LEVEL_MAX) E(`histoire : dernier palier ${top} au lieu de ${LEVEL_MAX}`); }
  // ----- Rangs et quêtes : pas de blocage mutuel -----
  { const done = new Set<string>(); let rank = 0, moved = true;
    while (moved) { moved = false;
      for (const q of Object.values(c.quests)) if (!done.has(q.id) && (q.requires ?? []).every(r => done.has(r)) && q.objectives.every(o => (o.type !== 'rank' || o.rank <= rank) && (o.type !== 'build' || (c.builds[o.id]?.reqRank ?? 0) <= rank))) { done.add(q.id); moved = true; }
      const n = c.ranks[rank + 1]; if (n && n.needs.villagers <= c.ranks[rank].villagerCap && (!n.needs.quest || done.has(n.needs.quest))) { rank++; moved = true; } }
    if (rank !== c.ranks.length - 1) E(`rang ${rank + 1} inatteignable`); for (const q in c.quests) if (!done.has(q)) E(`quête ${q} inachevable (progression)`); }
  c.ranks.forEach((r, i) => { if (r.rank !== i) E(`rang ${i} mal ordonné`); if (r.needs.quest && !c.quests[r.needs.quest]) E(`rang ${i} : quête`); });
  // ----- Grottes et raids -----
  for (const k of c.caves) if (k.donjon) { if (!c.enemies[k.donjon.guard]) E(`donjon ${k.id} : gardien`); for (const q of k.clues ?? []) if (c.nodes[q.node]?.sprite !== 'indice') E(`donjon ${k.id} : indice ${q.node}`); }
  for (const k of c.caves) { for (const e of k.enemies) if (!c.enemies[e.id]) E(`grotte ${k.id} : ${e.id}`); for (const n of k.nodes) if (!c.nodes[n.id]) E(`grotte ${k.id} : nœud ${n.id}`); if (!c.enemies[k.boss]?.boss) E(`grotte ${k.id} : boss`); if (k.reqItem) item(k.reqItem, `grotte ${k.id}`); }
  for (const r of c.raids) for (const e of r.enemies) if (!c.enemies[e.id]) E(`raid ${r.name} : ${e.id}`);
  if (c.arena.packs[0]?.min !== 1) E('arène : aucune troupe au niveau 1'); for (const q of c.arena.packs) for (const id of [...q.foes, q.chief]) { const d = c.enemies[id]; if (!d || d.boss || d.ai === 'fuyard' || d.family === 'allie') E(`arène ${q.name} : ${id}`); } for (const l of c.arena.loot) { item(l.id, 'arène'); if (l.min < 1 || l.max < l.min) E(`arène : ${l.id}`); }
  if (err.length) return err; // les points fixes supposent des références saines

  // ----- Obtention : point fixe sur les sources de base (récolte, butin, cultures), sans boutique ni récompense -----
  const solve = (withTrade: boolean) => {
    const have = new Set<string>(), built = new Set<string>(), learn = new Set(c.recipes.filter(r => r.known).map(r => r.id));
    const nodes = new Set<string>(); for (const b of Object.values(c.biomes)) b.nodes.forEach(n => nodes.add(n.id)); for (const k of c.caves) { k.nodes.forEach(n => nodes.add(n.id)); k.clues?.forEach(n => nodes.add(n.node)); }
    for (const id of wild) c.enemies[id].loot.forEach(l => have.add(l.id));
    // les variantes se tirent au sort sur les créatures et dans les coffres de leur palier
    for (const q of RARES) have.add(q.id); const top = tierFor(LEVEL_MAX); // les créatures suivent le joueur : tout palier se rencontre
    if (withTrade) for (const i of Object.values(c.items)) if (i.loot && i.tier <= top) have.add(i.id);
    // Les recettes secrètes s'apprennent par livre (boutique, butin) ou quête, quelles que soient les sources de matériaux.
    const sold = new Set(Object.values(c.npcs).flatMap(n => n.shop?.stock.map(s => s.id) ?? []));
    for (const q of Object.values(c.quests)) { if (q.rewards.recipe) learn.add(q.rewards.recipe); q.rewards.items?.forEach(i => sold.add(i.id)); }
    if (withTrade) sold.forEach(i => have.add(i));
    for (const i of Object.values(c.items)) if (i.use?.learnRecipe && (sold.has(i.id) || have.has(i.id))) learn.add(i.use.learnRecipe);
    let size = -1;
    while (size !== have.size + built.size) {
      size = have.size + built.size;
      for (const id of nodes) { const n = c.nodes[id]; if (n.tool === null || n.handAllowed || [...have].some(i => { const t = c.items[i].tool; return t?.kind === n.tool && t.power >= n.minPower; })) n.drops.forEach(d => have.add(d.id)); }
      for (const i of [...have]) { const s = c.items[i].seed; if (s && built.has('champ')) c.crops[s.crop].yields.forEach(y => have.add(y.id)); }
      for (const b of Object.values(c.builds)) if (b.cost.every(x => have.has(x.id))) built.add(b.id);
      const st = new Set<string>(['main']); built.forEach(b => { const s = c.builds[b].station; if (s) st.add(s); });
      for (const r of c.recipes) if (st.has(r.station) && learn.has(r.id) && r.in.every(x => have.has(x.id))) have.add(r.out.id);
    }
    return { have, built, learn };
  };
  const base = solve(false), all = solve(true);
  for (const r of c.recipes) { if (!base.learn.has(r.id)) E(`recette ${r.id} : impossible à apprendre`); for (const x of r.in) if (!base.have.has(x.id)) E(`recette ${r.id} : ${x.id} sans source de base`); }
  for (const b of Object.values(c.builds)) if (!base.built.has(b.id)) E(`construction ${b.id} infaisable`);
  for (const i of Object.values(c.items)) if (!all.have.has(i.id)) E(`objet ${i.id} impossible à obtenir`);
  // Démarrage : q01 doit être faisable à mains nues en plaine, de jour
  { const h = new Set<string>(); for (const n of c.biomes.plaine.nodes) if (c.nodes[n.id].tool === null) c.nodes[n.id].drops.forEach(d => h.add(d.id));
    for (const o of c.quests.q01.objectives) { const need = o.type === 'craft' ? c.recipes.find(r => r.out.id === o.id && r.station === 'main')?.in : o.type === 'build' ? c.builds[o.id].cost : undefined; if (!need) E(`q01 : objectif ${o.type} non direct`); else for (const x of need) if (!h.has(x.id)) E(`q01 : ${x.id} introuvable à mains nues`); } }
  return err;
}

// Exécution directe : npx tsx src/data/validate.ts
const argv = (globalThis as { process?: { argv?: string[] } }).process?.argv;
if (argv?.[1]?.replace(/\\/g, '/').endsWith('data/validate.ts')) {
  const e = validate(CONTENT); e.forEach(x => console.log('ERREUR', x));
  const n = (o: object) => Object.keys(o).length, C = CONTENT;
  console.log(`${e.length} erreur(s) | objets ${n(C.items)}, recettes ${C.recipes.length}, nœuds ${n(C.nodes)}, biomes ${n(C.biomes)}, constructions ${n(C.builds)}, cultures ${n(C.crops)}, compétences ${n(C.skills)}, pratiques ${n(C.profs)}, créatures ${n(C.enemies)}, affixes ${C.affixes.length}, uniques ${n(C.uniques)}, lieux ${C.settlements.length}, PNJ ${n(C.npcs)}, quêtes ${n(C.quests)}, grottes ${C.caves.length}, raids ${C.raids.length}, noms ${C.villagerNames.length}, astuces ${C.tips.length}`);
}
