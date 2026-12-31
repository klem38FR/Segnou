/** Progression du personnage : arme de prédilection, spécialisations, classe, maîtrise et compétences. */
import type { Result, SkillDef, SpecId, TreeId, WeaponFam } from '../core/types';
import { MASTERY_MAX, RESPEC_PRICE, SKILL_POINTS, SPEC_LEVELS } from '../core/types';
import { ARMES, familyOf, gripOf, isWeaponTree, natureCap, natureId, natureLevel, natureRank, opensAt, resolveSkill } from '../core/skills';
import type { Sim } from './game';
import { offWeapon, recalc, shieldOf } from './stats';
import { give, makeStack, slotOf } from './inventory';
import { toBar } from './bar';

export const heldFam = (g: Sim): WeaponFam | null => { const s = g.state.player.equip.arme; return s && (s.dur === undefined || s.dur > 0) ? familyOf(g.content, s.id) : null; };
/** Une compétence d'arme de prédilection n'agit qu'avec une arme de la famille en main. */
export const armActive = (g: Sim, f: WeaponFam): boolean => handOf(g, f) !== 0;
/** Main qui tient cette famille : 1, 2, ou 0. Un bouclier est toujours en main 2. */
export const handOf = (g: Sim, f: WeaponFam): 0 | 1 | 2 => { if (f === 'bouclier') return shieldOf(g) ? 2 : 0; if (heldFam(g) === f) return 1; const o = offWeapon(g); return o && familyOf(g.content, o.def.id) === f ? 2 : 0; };
export const treeActive = (g: Sim, s: SkillDef) => !isWeaponTree(g.content, s.tree) || armActive(g, s.tree);
export const resolved = (g: Sim, s: SkillDef) => resolveSkill(g.content, g.state.player.skills, s);
export function classOf(g: Sim) { const [a, b] = g.state.player.specs; return b ? g.content.classes.find(k => (k.a === a && k.b === b) || (k.a === b && k.b === a)) ?? null : null; }
export function className(g: Sim): string { const p = g.state.player, k = classOf(g); return k ? k.name : p.specs[0] ? g.content.specs[p.specs[0]].title : 'Sans spécialisation'; }

export function pendingChoice(g: Sim): 'arme' | 'spec' | null {
  const p = g.state.player; if (!p.weapon) return g.state.quests.q02?.status === 'finie' ? 'arme' : null; // Mahaut la donne, à la fin de la deuxième quête
  return p.specs.length < SPEC_LEVELS.length && p.level >= SPEC_LEVELS[p.specs.length] ? 'spec' : null;
}
/** Prévient l'interface une fois par choix devenu possible. */
export function announce(g: Sim) { const k = pendingChoice(g); if (!k) return; const key = `choix:${k === 'arme' ? 0 : g.state.player.specs.length + 1}`; if (g.state.flags[key]) return; g.state.flags[key] = true; g.toast(k === 'arme' ? 'Mahaut te demande quelle arme tu préfères.' : g.state.player.specs.length ? 'Niveau 10 : choisis ta seconde spécialisation. Les deux forment ta classe.' : 'Niveau 3 : choisis ta première spécialisation.', 'quete'); g.emit({ type: 'choice', kind: k }); }

export function chooseWeapon(g: Sim, f: WeaponFam): Result {
  const p = g.state.player, d = g.content.weapons[f]; if (!d) return g.fail('Arme inconnue.'); if (d.secondary) return g.fail('Le bouclier se tient en main 2 : apprends-le ensuite, en plus de ton arme.'); if (pendingChoice(g) !== 'arme') return g.fail(p.weapon ? 'Ton arme de prédilection est déjà choisie.' : 'Va d\'abord voir Mahaut, au Gué-Perdu.');
  p.weapon = f; p.arms = [f]; p.skills[natureId(f)] = 1; syncArm(g, f); let first = true;
  for (const c of d.start) { const it = makeStack(g, c.id, c.qty); if (first) { first = false; it.eternel = true; g.state.flags.armeMahaut = true; const old = p.equip.arme; if (slotOf(g.content.items[c.id]) === 'arme' && (!old || g.content.start.equip.includes(old.id))) { p.equip.arme = it; p.held = null; if (old) give(g, old, true); if (p.equip.bouclier && g.content.items[c.id].weapon?.twoHanded) { give(g, p.equip.bouclier, true); delete p.equip.bouclier; } continue; } } give(g, it, true); }
  recalc(g); g.sfx('quest'); g.emit({ type: 'fx', kind: 'levelup', x: p.x, y: p.y, r: 1.6 }); g.invChanged(); announce(g); return { ok: true, msg: `Mahaut te tend ton arme : ${d.name}. ${g.content.items[d.start[0].id].name} ${p.equip.arme?.id === d.start[0].id ? 'en main' : 'dans ton sac'}. Elle ne s'usera jamais.` };
}
const armSkills = (g: Sim, f: WeaponFam) => Object.values(g.content.skills).filter(s => s.tree === f);
/** Cale les quatre compétences d'une arme sur le rang de sa nature ; renvoie celles qui viennent de s'ouvrir. */
function syncArm(g: Sim, f: WeaponFam): SkillDef[] {
  const k = g.state.player.skills, r = k[natureId(f)] ?? 0, open: SkillDef[] = []; for (const s of armSkills(g, f)) { const n = natureRank(s, r); if (n && !k[s.id]) open.push(s); if (n) k[s.id] = n; else delete k[s.id]; } return open;
}
/**
 * Avant la version 5, chaque arme avait son arbre, payé compétence par compétence, plus 3 points par arme ajoutée ; en version 5, la nature montait plus vite.
 * Les points restent dans la nature de l'arme jusqu'au rang permis par le niveau ; tout le reste est rendu. La compétence de départ est désormais portée par l'arme.
 */
export function adoptArms(g: Sim, version: number): { back: number; open: SkillDef[] } {
  const p = g.state.player, k = p.skills, o = { back: 0, open: [] as SkillDef[] };
  for (const f of p.arms) {
    const own = [...armSkills(g, f).map(s => s.id), ...(g.content.powers[gripOf(f)]?.was ?? [])], sum = own.reduce((n, id) => n + (k[id] ?? 0), 0), spent = version < 5 ? Math.max(0, sum - 1) + (f === p.weapon ? 0 : 3) : (k[natureId(f)] ?? 1) - (f === p.weapon ? 1 : 0);
    for (const id of own) delete k[id]; const free = f === p.weapon ? 1 : 0, r = Math.max(1, Math.min(natureCap(p.level), free + spent)); k[natureId(f)] = r; o.back += Math.max(0, spent - (r - free)); o.open.push(...syncArm(g, f).filter(s => s.kind === 'actif'));
  }
  p.skillPoints += o.back; return o;
}
export function chooseSpec(g: Sim, s: SpecId): Result {
  const p = g.state.player, d = g.content.specs[s]; if (!d) return g.fail('Spécialisation inconnue.'); if (p.specs.includes(s)) return g.fail('Tu as déjà cette spécialisation.'); if (pendingChoice(g) !== 'spec') return g.fail(p.weapon ? `Prochaine spécialisation au niveau ${SPEC_LEVELS[p.specs.length] ?? '-'}.` : "Choisis d'abord ton arme de prédilection.");
  p.specs.push(s); p.mastery[s] = 1; recalc(g); g.sfx('quest'); g.emit({ type: 'fx', kind: 'levelup', x: p.x, y: p.y, r: 2 }); g.changed(); const k = classOf(g); announce(g); return { ok: true, msg: k ? `Te voilà ${k.name}.` : `Spécialisation : ${d.name}.` };
}
export function raiseMastery(g: Sim, s: SpecId): Result {
  const p = g.state.player; if (!p.specs.includes(s)) return g.fail('Tu n\'as pas cette spécialisation.'); if ((p.mastery[s] ?? 0) >= MASTERY_MAX) return g.fail('Maîtrise au maximum.'); if (p.skillPoints <= 0) return g.fail('Aucun point de compétence disponible.');
  p.skillPoints--; p.mastery[s] = (p.mastery[s] ?? 0) + 1; recalc(g); g.changed(); return { ok: true };
}
export function canLearn(g: Sim, id: string): Result {
  const p = g.state.player, s: SkillDef | undefined = g.content.skills[id]; if (!s) return { ok: false, msg: 'Compétence inconnue.' }; const w = s.tree === 'armes';
  if (isWeaponTree(g.content, s.tree)) return { ok: false, msg: `Elle suit le rang de « ${g.content.weapons[s.tree].name} » : rang ${opensAt(s)} pour l'ouvrir.` };
  if (w && !p.weapon) return { ok: false, msg: "Choisis d'abord ton arme de prédilection." };
  if (!w && !p.specs.includes(s.tree as SpecId)) return { ok: false, msg: 'Cette compétence ne fait pas partie de tes voies.' };
  if ((p.skills[id] ?? 0) >= s.maxRank) return { ok: false, msg: 'Rang maximal atteint.' };
  const next = (p.skills[id] ?? 0) + 1, lvl = s.nature ? natureLevel(next) : s.type ? next : 1; if (p.level < lvl) return { ok: false, msg: `Niveau ${lvl} requis pour le rang ${next}.` };
  if (!w && (p.mastery[s.tree as SpecId] ?? 0) < s.need) return { ok: false, msg: `Maîtrise ${s.need} requise en ${g.content.specs[s.tree as SpecId].name}.` };
  const miss = s.requires?.find(r => !p.skills[r]); if (miss) return { ok: false, msg: `Il faut d'abord apprendre « ${g.content.skills[miss]?.name ?? miss} ».` };
  if (p.skillPoints <= 0) return { ok: false, msg: 'Aucun point de compétence disponible.' };
  return { ok: true };
}
export function learnSkill(g: Sim, id: string): Result {
  const r = canLearn(g, id); if (!r.ok) return g.fail(r.msg);
  const p = g.state.player, s = g.content.skills[id]; p.skillPoints--; p.skills[id] = (p.skills[id] ?? 0) + 1;
  if (s.kind === 'actif' || s.kind === 'aura') toBar(p, 'don', id); let more = '';
  if (s.nature) { if (!p.arms.includes(s.nature)) p.arms.push(s.nature); const l = syncArm(g, s.nature).filter(k => k.kind !== 'passif'); for (const k of l) if (k.kind === 'actif') toBar(p, 'don', k.id); if (l.length) more = ` Nouveau : ${l.map(k => k.name).join(', ')}.`; }
  recalc(g); g.sfx('levelup'); g.changed(); return { ok: true, msg: `${s.name} : rang ${p.skills[id]}.${more}` };
}
/** Colonne des Compétences où se dépense une compétence : la page Armes, ou une spécialisation. */
const columnOf = (g: Sim, id: string): TreeId | undefined => { const t = g.content.skills[id]?.tree; return t && isWeaponTree(g.content, t) ? 'armes' : t; };
/** Points de compétence placés, en tout ou dans une colonne. Ne comptent pas les rangs offerts ni les compétences d'arme, qui suivent leur nature. */
export function placed(g: Sim, tree?: TreeId): number {
  const p = g.state.player; if (!tree) return Math.max(0, (p.level - 1) * SKILL_POINTS - p.skillPoints); if (tree !== 'armes' && !p.specs.includes(tree as SpecId)) return 0;
  const free = tree === 'armes' ? (p.weapon ? 1 : 0) : 1, own = Object.keys(p.skills).reduce((n, id) => n + (g.content.skills[id]?.tree === tree ? p.skills[id] : 0), 0);
  return Math.max(0, own + (p.mastery[tree as SpecId] ?? 0) - free);
}
/** Rend les points de compétence, tous ou ceux d'une colonne. L'arme de prédilection garde son premier rang, offert, et chaque spécialisation aussi. La barre ne perd que ce qui n'est plus appris ; les recharges continuent. */
export function resetSkills(g: Sim, tree?: TreeId) {
  const p = g.state.player, total = (p.level - 1) * SKILL_POINTS, points = tree ? Math.min(total, p.skillPoints + placed(g, tree)) : total;
  if (!tree) p.mastery = {}; p.skills = tree ? Object.fromEntries(Object.entries(p.skills).filter(([id]) => columnOf(g, id) !== tree)) : {};
  for (const s of p.specs) if (!tree || tree === s) p.mastery[s] = 1;
  if (!tree || tree === 'armes') { p.arms = p.weapon ? [p.weapon] : []; if (p.weapon) { p.skills[natureId(p.weapon)] = 1; syncArm(g, p.weapon); } }
  p.auras = p.auras.filter(id => p.skills[id]); p.bar = p.bar.map(b => (b?.k === 'don' && !p.skills[b.id] ? null : b)); p.skillPoints = points; recalc(g);
}
/** Bouton « Réinitialiser » des Compétences, pour tout ou pour une colonne : gratuit, attributs intacts. */
export function respecSkills(g: Sim, tree?: TreeId): Result {
  const n = placed(g, tree); if (!n) return g.fail('Aucun point à rendre.'); resetSkills(g, tree); g.sfx('holy'); g.changed();
  const s = n > 1 ? 's' : '', ou = !tree ? '' : ` (${tree === 'armes' ? ARMES.name : g.content.specs[tree as SpecId].name})`; return { ok: true, msg: `${n} point${s} de compétence rendu${s}${ou}.${tree ? '' : ' Tes spécialisations restent.'}` };
}
/** Rend aussi les points d'attribut (maître payant, et reprise des sauvegardes d'avant les spécialisations). */
export function resetPoints(g: Sim) {
  resetSkills(g); resetAttrs(g);
}
/** Points d'attribut placés depuis le niveau 1. */
export const attrsPlaced = (g: Sim) => Math.max(0, (g.state.player.level - 1) * 3 - g.state.player.attrPoints);
/** La part de vie reste la même : sinon, reprendre puis replacer sa Vitalité soignerait. */
function resetAttrs(g: Sim) {
  const p = g.state.player, part = p.hpMax > 0 ? Math.min(1, p.hp / p.hpMax) : 1; p.attrs = { ...g.content.start.attrs }; p.attrPoints = (p.level - 1) * 3; recalc(g); p.hp = p.hpMax * part;
}
/** Bouton « Réinitialiser » de Personnage : au prix de Sœur Clémence, compétences intactes. */
export function respecAttrs(g: Sim): Result {
  const p = g.state.player, n = attrsPlaced(g); if (!n) return g.fail('Aucun point à rendre.'); if (p.gold < RESPEC_PRICE) return g.fail(`Il te faut ${RESPEC_PRICE} deniers.`);
  p.gold -= RESPEC_PRICE; resetAttrs(g); g.sfx('holy'); g.changed(); return { ok: true, msg: `${n} points d'attribut rendus. Tes compétences restent.` };
}
export function toggleAura(g: Sim, s: SkillDef): Result {
  const p = g.state.player; if (p.auras.includes(s.id)) { p.auras = p.auras.filter(a => a !== s.id); recalc(g); g.sfx('close'); g.changed(); return { ok: true, msg: `${s.name} : éteinte.` }; }
  if (p.derived.manaMax < (s.reserve ?? 0)) return g.fail(`${s.name} réserve ${s.reserve} de mana : il t'en faut davantage au total.`);
  p.auras.push(s.id); recalc(g); g.sfx('holy'); g.emit({ type: 'fx', kind: 'buff', x: p.x, y: p.y, r: 1.6 }); g.changed(); return { ok: true, msg: `${s.name} : allumée.` };
}
