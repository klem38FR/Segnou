/** Progression du personnage : arme de prédilection, spécialisations, classe, maîtrise et compétences. */
import type { PlayerState, Result, SkillDef, SpecId, WeaponFam } from '../core/types';
import { ARM_COST, MASTERY_MAX, SKILLBAR, SKILL_POINTS, SPEC_LEVELS } from '../core/types';
import { familyOf, isWeaponTree, resolveSkill } from '../core/skills';
import type { Sim } from './game';
import { offWeapon, recalc, shieldOf } from './stats';
import { give, makeStack, slotOf } from './inventory';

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

function toBar(p: PlayerState, id: string) { if (!p.skillbar.includes(id)) { const f = p.skillbar.indexOf(null); if (f >= 0) p.skillbar[f] = id; } }
export function chooseWeapon(g: Sim, f: WeaponFam): Result {
  const p = g.state.player, d = g.content.weapons[f]; if (!d) return g.fail('Arme inconnue.'); if (d.secondary) return g.fail('Le bouclier se tient en main 2 : apprends-le ensuite, en plus de ton arme.'); if (pendingChoice(g) !== 'arme') return g.fail(p.weapon ? 'Ton arme de prédilection est déjà choisie.' : 'Va d\'abord voir Mahaut, au Gué-Perdu.');
  p.weapon = f; p.arms = [f]; p.skills[d.starter] = 1; toBar(p, d.starter); let first = true;
  for (const c of d.start) { const it = makeStack(g, c.id, c.qty); if (first) { first = false; const old = p.equip.arme; if (slotOf(g.content.items[c.id]) === 'arme' && (!old || g.content.start.equip.includes(old.id))) { p.equip.arme = it; const h = old ? p.hotbar.indexOf(old.id) : -1; p.hotbar[h >= 0 ? h : 0] = c.id; if (old) give(g, old, true); if (p.equip.bouclier && g.content.items[c.id].weapon?.twoHanded) { give(g, p.equip.bouclier, true); delete p.equip.bouclier; } continue; } } give(g, it, true); }
  recalc(g); g.sfx('quest'); g.emit({ type: 'fx', kind: 'levelup', x: p.x, y: p.y, r: 1.6 }); g.invChanged(); announce(g); return { ok: true, msg: `Mahaut te tend ton arme : ${d.name}. ${g.content.items[d.start[0].id].name} ${p.equip.arme?.id === d.start[0].id ? 'en main' : 'dans ton sac'}.` };
}
/** Apprendre une nouvelle arme : coûte des points, ouvre son arbre et offre sa première compétence. */
export function learnArm(g: Sim, f: WeaponFam): Result {
  const p = g.state.player, d = g.content.weapons[f]; if (!d) return g.fail('Arme inconnue.'); if (!p.weapon) return g.fail("Choisis d'abord ton arme de prédilection."); if (p.arms.includes(f)) return g.fail('Tu sais déjà manier cette arme.'); if (p.skillPoints < ARM_COST) return g.fail(`Il faut ${ARM_COST} points de compétence.`);
  p.skillPoints -= ARM_COST; p.arms.push(f); p.skills[d.starter] = 1; toBar(p, d.starter); recalc(g); g.sfx('levelup'); g.changed(); return { ok: true, msg: `Nouvelle arme apprise : ${d.name}.` };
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
  const p = g.state.player, s: SkillDef | undefined = g.content.skills[id]; if (!s) return { ok: false, msg: 'Compétence inconnue.' }; const w = isWeaponTree(g.content, s.tree) || s.tree === 'mains';
  if (s.tree === 'mains' ? !p.weapon : w ? !p.arms.includes(s.tree as WeaponFam) : !p.specs.includes(s.tree as SpecId)) return { ok: false, msg: 'Cette compétence ne fait pas partie de tes voies.' };
  if ((p.skills[id] ?? 0) >= s.maxRank) return { ok: false, msg: 'Rang maximal atteint.' };
  if (w ? p.level < s.need : (p.mastery[s.tree as SpecId] ?? 0) < s.need) return { ok: false, msg: w ? `Niveau ${s.need} requis.` : `Maîtrise ${s.need} requise en ${g.content.specs[s.tree as SpecId].name}.` };
  const miss = s.requires?.find(r => !p.skills[r]); if (miss) return { ok: false, msg: `Il faut d'abord apprendre « ${g.content.skills[miss]?.name ?? miss} ».` };
  if (p.skillPoints <= 0) return { ok: false, msg: 'Aucun point de compétence disponible.' };
  return { ok: true };
}
export function learnSkill(g: Sim, id: string): Result {
  const r = canLearn(g, id); if (!r.ok) return g.fail(r.msg);
  const p = g.state.player, s = g.content.skills[id]; p.skillPoints--; p.skills[id] = (p.skills[id] ?? 0) + 1;
  if (s.kind === 'actif' || s.kind === 'aura') toBar(p, id);
  recalc(g); g.sfx('levelup'); g.changed(); return { ok: true, msg: `${s.name} : rang ${p.skills[id]}.` };
}
/** Rend tous les points de compétence et d'attribut. L'arme de prédilection et les spécialisations restent. */
export function resetPoints(g: Sim) {
  const p = g.state.player; p.skills = {}; p.mastery = {}; p.auras = []; p.cooldowns = {}; p.skillbar = new Array(SKILLBAR).fill(null); for (const s of p.specs) p.mastery[s] = 1; p.arms = p.weapon ? [p.weapon] : []; if (p.weapon) { const st = g.content.weapons[p.weapon].starter; p.skills[st] = 1; p.skillbar[0] = st; }
  p.skillPoints = (p.level - 1) * SKILL_POINTS; p.attrs = { ...g.content.start.attrs }; p.attrPoints = (p.level - 1) * 3; recalc(g);
}
export function toggleAura(g: Sim, s: SkillDef): Result {
  const p = g.state.player; if (p.auras.includes(s.id)) { p.auras = p.auras.filter(a => a !== s.id); recalc(g); g.sfx('close'); g.changed(); return { ok: true, msg: `${s.name} : éteinte.` }; }
  if (p.derived.manaMax < (s.reserve ?? 0)) return g.fail(`${s.name} réserve ${s.reserve} de mana : il t'en faut davantage au total.`);
  p.auras.push(s.id); recalc(g); g.sfx('holy'); g.emit({ type: 'fx', kind: 'buff', x: p.x, y: p.y, r: 1.6 }); g.changed(); return { ok: true, msg: `${s.name} : allumée.` };
}
