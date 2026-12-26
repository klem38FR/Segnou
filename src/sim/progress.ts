/** Progression du personnage : arme de prédilection, spécialisations, classe, maîtrise et compétences. */
import type { Result, SkillDef, SpecId, WeaponFam } from '../core/types';
import { MASTERY_MAX, SKILL_POINTS, SPEC_LEVELS } from '../core/types';
import { familyOf, isWeaponTree, NATURE_MAX, natureId, natureRank, opensAt, resolveSkill } from '../core/skills';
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
  p.weapon = f; p.arms = [f]; p.skills[natureId(f)] = 1; syncArm(g, f).forEach(s => toBar(p, 'don', s.id)); let first = true;
  for (const c of d.start) { const it = makeStack(g, c.id, c.qty); if (first) { first = false; const old = p.equip.arme; if (slotOf(g.content.items[c.id]) === 'arme' && (!old || g.content.start.equip.includes(old.id))) { p.equip.arme = it; p.held = null; if (old) give(g, old, true); if (p.equip.bouclier && g.content.items[c.id].weapon?.twoHanded) { give(g, p.equip.bouclier, true); delete p.equip.bouclier; } continue; } } give(g, it, true); }
  recalc(g); g.sfx('quest'); g.emit({ type: 'fx', kind: 'levelup', x: p.x, y: p.y, r: 1.6 }); g.invChanged(); announce(g); return { ok: true, msg: `Mahaut te tend ton arme : ${d.name}. ${g.content.items[d.start[0].id].name} ${p.equip.arme?.id === d.start[0].id ? 'en main' : 'dans ton sac'}.` };
}
const armSkills = (g: Sim, f: WeaponFam) => Object.values(g.content.skills).filter(s => s.tree === f);
/** Cale les six compétences d'une arme sur le rang de sa nature ; renvoie celles qui viennent de s'ouvrir. */
function syncArm(g: Sim, f: WeaponFam): SkillDef[] {
  const k = g.state.player.skills, r = k[natureId(f)] ?? 0, open: SkillDef[] = []; for (const s of armSkills(g, f)) { const n = natureRank(s, r); if (n && !k[s.id]) open.push(s); if (n) k[s.id] = n; else delete k[s.id]; } return open;
}
/**
 * Avant la version 5 : chaque arme avait son arbre, payé compétence par compétence, plus 3 points par arme ajoutée.
 * Les points d'un arbre passent dans la nature de l'arme, sans dépasser le niveau ; le reste est rendu. Une compétence déjà apprise reste toujours ouverte.
 */
export function adoptArms(g: Sim): { back: number; open: SkillDef[] } {
  const p = g.state.player, o = { back: 0, open: [] as SkillDef[] };
  for (const f of p.arms) {
    const had = armSkills(g, f).filter(s => p.skills[s.id] > 0), spent = Math.max(0, had.reduce((n, s) => n + p.skills[s.id], 0) - 1) + (f === p.weapon ? 0 : 3);
    const r = Math.max(1, ...had.map(opensAt), Math.min(NATURE_MAX, p.level, 1 + spent)); p.skills[natureId(f)] = r; o.back += Math.max(0, spent - (r - 1)); o.open.push(...syncArm(g, f).filter(s => s.kind === 'actif'));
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
  if ((s.nature || s.type) && p.level <= (p.skills[id] ?? 0)) return { ok: false, msg: `Niveau ${(p.skills[id] ?? 0) + 1} requis : un rang d'arme ne dépasse pas ton niveau.` };
  if (!w && (p.mastery[s.tree as SpecId] ?? 0) < s.need) return { ok: false, msg: `Maîtrise ${s.need} requise en ${g.content.specs[s.tree as SpecId].name}.` };
  const miss = s.requires?.find(r => !p.skills[r]); if (miss) return { ok: false, msg: `Il faut d'abord apprendre « ${g.content.skills[miss]?.name ?? miss} ».` };
  if (p.skillPoints <= 0) return { ok: false, msg: 'Aucun point de compétence disponible.' };
  return { ok: true };
}
export function learnSkill(g: Sim, id: string): Result {
  const r = canLearn(g, id); if (!r.ok) return g.fail(r.msg);
  const p = g.state.player, s = g.content.skills[id]; p.skillPoints--; p.skills[id] = (p.skills[id] ?? 0) + 1;
  if (s.kind === 'actif' || s.kind === 'aura') toBar(p, 'don', id); let more = '';
  if (s.nature) { if (!p.arms.includes(s.nature)) p.arms.push(s.nature); const l = syncArm(g, s.nature); for (const k of l) if (k.kind === 'actif') toBar(p, 'don', k.id); if (l.length) more = ` Nouveau : ${l.map(k => k.name).join(', ')}.`; }
  recalc(g); g.sfx('levelup'); g.changed(); return { ok: true, msg: `${s.name} : rang ${p.skills[id]}.${more}` };
}
/** Points de compétence placés : armes, compétences et maîtrises. */
export const placed = (g: Sim) => { const p = g.state.player; return Math.max(0, (p.level - 1) * SKILL_POINTS - p.skillPoints); };
/** Rend tous les points de compétence. L'arme de prédilection garde son premier rang, offert, et chaque spécialisation aussi. La barre ne perd que ce qui n'est plus appris ; les recharges continuent. */
export function resetSkills(g: Sim) {
  const p = g.state.player; p.skills = {}; p.mastery = {}; p.auras = []; for (const s of p.specs) p.mastery[s] = 1; p.arms = p.weapon ? [p.weapon] : [];
  const open = p.weapon ? (p.skills[natureId(p.weapon)] = 1, syncArm(g, p.weapon)) : []; p.bar = p.bar.map(b => (b?.k === 'don' && !p.skills[b.id] ? null : b)); for (const s of open) toBar(p, 'don', s.id);
  p.skillPoints = (p.level - 1) * SKILL_POINTS; recalc(g);
}
/** Bouton « Réinitialiser » des Compétences : gratuit, attributs intacts. */
export function respecSkills(g: Sim): Result {
  const n = placed(g); if (!n) return g.fail('Aucun point à rendre.'); resetSkills(g); g.sfx('holy'); g.changed(); return { ok: true, msg: `${n} point${n > 1 ? 's' : ''} de compétence rendu${n > 1 ? 's' : ''}. Tes spécialisations restent.` };
}
/** Rend aussi les points d'attribut (maître payant, et reprise des sauvegardes d'avant les spécialisations). */
export function resetPoints(g: Sim) {
  const p = g.state.player; resetSkills(g); p.attrs = { ...g.content.start.attrs }; p.attrPoints = (p.level - 1) * 3; recalc(g);
}
export function toggleAura(g: Sim, s: SkillDef): Result {
  const p = g.state.player; if (p.auras.includes(s.id)) { p.auras = p.auras.filter(a => a !== s.id); recalc(g); g.sfx('close'); g.changed(); return { ok: true, msg: `${s.name} : éteinte.` }; }
  if (p.derived.manaMax < (s.reserve ?? 0)) return g.fail(`${s.name} réserve ${s.reserve} de mana : il t'en faut davantage au total.`);
  p.auras.push(s.id); recalc(g); g.sfx('holy'); g.emit({ type: 'fx', kind: 'buff', x: p.x, y: p.y, r: 1.6 }); g.changed(); return { ok: true, msg: `${s.name} : allumée.` };
}
