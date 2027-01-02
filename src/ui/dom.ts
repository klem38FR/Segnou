import type { SortKey } from '../core/tri';
import { RARITY } from '../core/rarity';
import type { PowerDef } from '../core/types';
import type { BuildDef } from '../core/types';
import { SHOT_CD } from '../core/types';
import type { BellDef, IconSpec, IGame, ItemStack, ModKey, Result, SkillDef, StatMods, ActiveEffect, ItemDef, IRenderer, IAudio, PanelId, StationId, DamageType, StatusId } from '../core/types';
import { drawIcon, miniature } from '../render';
import { gripOf, isWeaponTree, natureLevel, natureRank, NATURE_MAX, opensAt, powerRank, powersOf, resolveSkill, statusList, summonLevel, times, plus, typeOf, typeRate } from '../core/skills';
import { SKILL_K } from '../core/balance';
import { MITIG_MAX } from '../core/damage';
import { keyName, slotKey, type Bind } from './touches';
import type { PadOptions } from './manette';
import type { BarSlot, ToolKind, SkillMod, SpecId, StatusApply, WeaponFam, WeaponType } from '../core/types';

/** Message affiché en bas à gauche, gardé pour la fenêtre Messages avec son heure de jeu. `mark` : pictogramme SVG de confiance. */
export interface Note { msg: string; tone: string; mark: string; n: number; day: number; hour: number }
/** Contexte partagé par tous les écrans. */
export interface App {
  game: IGame; renderer: IRenderer; audio: IAudio;
  open(p: PanelId | null, id?: number, station?: StationId): void;
  toast(msg: string, tone?: 'info' | 'bon' | 'mauvais' | 'quete'): void;
  /** Du plus ancien au plus récent, pour la partie en cours. */ notes: Note[];
  act(r: Result): boolean;
  busy(): boolean /* fenêtre ouverte, pose ou outil en cours */; refresh(): void;
  startPlacing(def: string): void; startTool(t: 'demolir' | 'reparer' | 'tourner'): void;
  save(manual: boolean): boolean; quit(): void; loadText(t: string): boolean;
  options: Options; saveOptions(): void; table: import('./table').Table;
}
export interface Options { musique: number; effets: number; zoom: number; clavierReplie?: boolean /* bouton Raccourcis */; triTout?: SortKey /* ordre de « Trier tout », sinon le poids */; triRecettes?: 'nom' /* ordre des recettes, sinon par niveau */; triPlans?: 'nom' /* idem pour les constructions */; debloques?: boolean /* ne montrer que recettes et plans dont on a le niveau et le rang */; touches?: Record<string, Bind> /* seulement ce que le joueur a changé */; manette?: PadOptions }
/** Réglage de volume, de 0 à 100 %, avec sa valeur affichée. `attr` porte le data-* que l'écran écoute. */
export const volumeHtml = (nom: string, v: number, attr: string) => { const n = Math.round(v * 100); return `<label class="regle">${nom}<span class="volume"><input type="range" min="0" max="100" value="${n}" aria-label="${nom}" ${attr}><output>${n} %</output></span></label>`; };
/** Valeur choisie, de 0 à 1 ; met à jour le pourcentage affiché. */
export const lireVolume = (i: HTMLInputElement) => { const o = i.nextElementSibling; if (o) o.textContent = `${i.value} %`; return +i.value / 100; };

export const $ = <E extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as E;
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const cache = new Map<string, string>(); let easel: HTMLCanvasElement | null = null;
export function iconUrl(ic: IconSpec): string {
  const k = ic.shape + ic.color + (ic.color2 ?? '') + (ic.form ?? 0) + (ic.mark ?? '') + (ic.ground ?? '');
  let u = cache.get(k);
  if (!u) {
    // une seule toile, relue à chaque icône : gardée en mémoire centrale ; fixer sa taille la remet à neuf
    const c = easel ??= document.createElement('canvas'), q = c.getContext('2d', { willReadFrequently: true })!; c.width = c.height = 96;
    drawIcon(q, ic, 96); u = c.toDataURL(); cache.set(k, u);
  }
  return u;
}
export const img = (ic: IconSpec, cls = '') => `<img class="ic ${cls}" alt="" draggable="false" src="${iconUrl(ic)}">`;
const VIDE = 'data:image/gif;base64,R0lGODlhAQABAAAAACH5BAEKAAEALAAAAAABAAEAAAICTAEAOw==';
/** Miniature d'une construction. Si son image se décode encore, la case reste vide, puis se remplit d'elle-même. */
export const buildImg = (d: BuildDef, cls = '') => `<img class="ic ${cls}" alt="" draggable="false" data-mini="${d.id}" src="${miniature(d, u => document.querySelectorAll<HTMLImageElement>(`img[data-mini="${d.id}"]`).forEach(i => { i.src = u; })) ?? VIDE}">`;
const alpha = new Intl.Collator('fr');
/** Ordre alphabétique français : É avec E, sans tenir compte des majuscules. */
export const parNom = (a: { name: string }, b: { name: string }) => alpha.compare(a.name, b.name);
/** Texte d'un fichier choisi par le joueur ; vide s'il est illisible. */
export const readFile = (f: File): Promise<string> => f.text().then(t => t.trim(), () => '');
/** Enregistre un texte dans un fichier. Sur la page Claude, le téléchargement passe par la fenêtre de confirmation de la plateforme ; ailleurs, par le navigateur. */
type Saver = { save(r: { filename: string; data: string }): Promise<unknown> };
let saver: Saver | null = null; const host = (window as unknown as { claude?: { use?(n: string): Promise<Saver | null> } }).claude; host?.use?.('downloads').then(s => { saver = s; }).catch(() => { /* indisponible : repli du navigateur */ });
export async function download(name: string, text: string): Promise<'fait' | 'refus' | 'echec'> {
  if (saver) try { await saver.save({ filename: name, data: text }); return 'fait'; } catch (e) { return (e as { code?: string })?.code === 'declined' ? 'refus' : 'echec'; }
  const u = URL.createObjectURL(new Blob([text], { type: 'application/json' })), a = document.createElement('a'); a.href = u; a.download = name; document.body.append(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(u), 10000); return 'fait';
}
export const n0 = (v: number) => Math.round(v).toLocaleString('fr-FR');
export const n1 = (v: number) => (Math.round(v * 10) / 10).toLocaleString('fr-FR');

export const MOD: Record<ModKey, string> = {
  str: 'Force', dex: 'Dextérité', int: 'Intelligence', vit: 'Vitalité', spi: 'Esprit', hpMax: 'Vie', staMax: 'Endurance', manaMax: 'Mana', hpRegen: 'Vie par seconde', staRegen: 'Endurance par seconde', manaRegen: 'Mana par seconde',
  feuPct: 'Dégâts de feu', givrePct: 'Dégâts de givre', poisonPct: 'Dégâts de poison', sacrePct: 'Dégâts sacrés', epines: 'Épines', invocPct: 'Force des invocations', soinPct: 'Soins', sac: 'Cases de sac', allegePct: 'Allègement du contenu', main2Pct: 'Part des dégâts en main 2',
  letalite: 'Létalité', penPct: "Pénétration d'armure", penMagPct: 'Pénétration magique',
  armor: 'Armure', resFeu: 'Résistance au feu', resGivre: 'Résistance au givre', resPoison: 'Résistance au poison', dmgFlat: 'Dégâts', dmgPct: 'Dégâts', meleePct: 'Dégâts de mêlée', rangedPct: 'Dégâts à distance', spellPct: 'Dégâts des sorts',
  critPct: 'Chances de critique', critDmgPct: 'Dégâts critiques', atkSpeedPct: "Vitesse d'attaque", cdrPct: 'Réduction de recharge', moveSpeedPct: 'Vitesse de déplacement', dodgePct: "Chances d'esquive", blockPct: 'Dégâts bloqués', lifestealPct: 'Vol de vie',
  harvestPct: 'Rendement de récolte', craftQualityPct: 'Qualité de fabrication', carry: 'Charge portée', xpPct: 'Expérience gagnée', goldPct: 'Or trouvé', pricePct: 'Remise marchande', warmth: 'Chaleur', hungerPct: 'Faim consommée', thirstPct: 'Soif consommée',
};
export const isPct = (k: ModKey) => k.endsWith('Pct');
export const modText = (k: ModKey, v: number) => `${v > 0 ? '+' : ''}${n1(v)}${isPct(k) ? ' %' : ''} ${MOD[k]}`;
export const modsHtml = (m?: StatMods, cls = 'mods') => m && Object.keys(m).length ? `<ul class="${cls}">${(Object.entries(m) as [ModKey, number][]).filter(e => e[1]).map(([k, v]) => `<li class="${(v < 0) !== (k === 'hungerPct' || k === 'thirstPct') ? 'neg' : ''}">${modText(k, v)}</li>`).join('')}</ul>` : '';
export const STATION: Record<StationId, string> = { main: 'À la main', feu: 'Feu de camp', etabli: 'Établi', fourneau: 'Fourneau', forge: 'Forge', tannerie: 'Tannerie', metier: 'Métier à tisser', cuisine: 'Cuisine', alambic: 'Alambic', moulin: 'Moulin' };
export const CAT: Record<ItemDef['cat'], string> = { ressource: 'Ressource', composant: 'Composant', nourriture: 'Nourriture', potion: 'Remède', graine: 'Graine', outil: 'Outil', arme: 'Arme', bouclier: 'Bouclier', armure: 'Armure', bijou: 'Bijou', munition: 'Munition', quete: 'Objet de quête', livre: 'Livre' };
export const SLOT = { arme: 'Main 1', bouclier: 'Main 2', tete: 'Tête', torse: 'Torse', jambes: 'Jambes', pieds: 'Pieds', anneau: 'Anneau', amulette: 'Amulette', dos: 'Sac' } as const;
export const TOOL_SLOT: Record<ToolKind, string> = { hache: 'Hache', pioche: 'Pioche', faucille: 'Faucille', canne: 'Canne à pêche', marteau: 'Marteau', houe: 'Houe', couteau: 'Couteau' };
export const DMG: Record<DamageType, string> = { physique: 'physiques', feu: 'de feu', givre: 'de givre', poison: 'de poison', sacre: 'sacrés' };
export const STATUS: Record<StatusId, string> = { brulure: 'Brûlure', gel: 'Gel', poison: 'Poison', saignement: 'Saignement', etourdi: 'Étourdissement' };
export const TOOL = { hache: 'Hache', pioche: 'Pioche', faucille: 'Faucille', marteau: 'Marteau', houe: 'Houe', canne: 'Canne à pêche', couteau: 'Couteau' } as const;
export const SEASON = { printemps: 'Printemps', ete: 'Été', automne: 'Automne', hiver: 'Hiver' } as const;
/** Quantité utilisable, telle que la simulation la compte : sac et coffres de l'atelier, ou coffres proches. */
export const avail = (g: IGame, id: string, station?: StationId): number => g.available(id, station);
const dur = (s: number) => s >= 60 ? `${n1(s / 60)} min` : `${n1(s)} s`;

const statusText = (l: StatusApply[]) => l.map(x => ` ${STATUS[x.id]} : ${Math.round(x.chance * 100)} % de chances pendant ${n1(x.duration)} s${x.dps ? `, ${n1(x.dps)} dégâts par seconde` : ''}.`).join('');
/** Compétence de tir sans arme de tir en main : l'arme tenue ne dit rien de ses dégâts, on ne les chiffre pas. */
const sansTir = (g: IGame, d: SkillDef) => d.style === 'tir' && !g.canShoot();
export const ATTR = { str: 'Force', dex: 'Dextérité', int: 'Intelligence' } as const;
/** Type des dégâts qu'une compétence inflige d'elle-même, ou null. Un effet ajouté aux coups d'arme (`hit`) n'en est pas un : il suit le coup. */
const degats = (d: SkillDef, e = d.effect): DamageType | null => d.pulse?.dmgType ?? (e && 'dmgType' in e && (e.type !== 'dash' || e.mult) ? e.dmgType : null);
/** Attribut que suivent les dégâts d'une compétence, avec l'arme tenue. Une amélioration prend celui de son active ; null pour ce qui ne blesse pas. */
export function skillAttr(g: IGame, d: SkillDef): keyof typeof ATTR | null {
  const s = d.of ? g.content.skills[d.of] : d, t = degats(s); return !t ? null : sansTir(g, s) ? (t === 'physique' ? 'dex' : 'int') : g.skillForce(t, s).attr;
}
/** D'où vient la force des compétences d'un type de dégâts, avec l'arme tenue : une ligne sous la fiche. */
export function forceText(g: IGame, t: DamageType, d: SkillDef): string {
  const q = g.skillForce(t, d), x = t === 'physique' ? SKILL_K.physique : SKILL_K.magie, plein = q.stat > q.dps;
  if (sansTir(g, d)) return `<p class="sous">100 % = (DPS de l'arme de tir + <b class="at-${t === 'physique' ? 'dex' : 'int'}">${ATTR[t === 'physique' ? 'dex' : 'int']}</b>) x ${String(x).replace('.', ',')} x bonus. Dégâts chiffrés avec cette arme en main.</p>`;
  return `<p class="sous">100 % = (DPS ${n1(q.dps)} + <b class="at-${q.attr}">${ATTR[q.attr]}</b> ${n1(q.add)}) x ${String(x).replace('.', ',')} x bonus.${plein ? ` Plafonné : tu as ${n0(q.stat)}.` : ''}${q.own ? ` Grimoire : +${n1(q.own)} %.` : ''}</p>`;
}
export function effectText(e: ActiveEffect, rank: number, g?: IGame, d?: SkillDef): string {
  if (g && d && sansTir(g, d)) g = undefined;
  const r = Math.max(1, rank) - 1, pc = (m: number, p: number) => { const k = m + p * r; if (!g || !('dmgType' in e)) return Math.round(k * 100) + ' %'; const [a, b] = g.hitRange(k, e.dmgType, d); return `<b>${n0(a)} à ${n0(b)}</b> dégâts (${Math.round(k * 100)} %)`; }, st = 'status' in e ? statusText(statusList(e.status)) : '', base = g ? '' : ' de ta force de compétence';
  switch (e.type) {
    case 'melee': return `${pc(e.mult, e.multPerRank)}${base}, ${DMG[e.dmgType]}, portée ${n1(e.range)} m ${e.arc >= 300 ? 'tout autour de toi' : `sur ${Math.round(e.arc)}°`}.${st}`;
    case 'projectile': return `${e.count > 1 ? e.count + ' projectiles à ' : ''}${pc(e.mult, e.multPerRank)}${base}, ${DMG[e.dmgType]}, portée ${n1(e.range)} m.${e.pierce ? ' Traverse les cibles.' : ''}${e.aoe ? ` Explose sur ${n1(e.aoe)} m.` : ''}${st}`;
    case 'aoe': return `${pc(e.mult, e.multPerRank)}${base}${e.ticks && e.ticks > 1 ? ` par seconde pendant ${e.ticks} s` : ''}, ${DMG[e.dmgType]}, rayon ${n1(e.radius)} m ${e.at === 'self' ? 'autour de toi' : 'autour du point visé'}.${st}`;
    case 'heal': return `Rend ${n1(e.pct + e.pctPerRank * r)} % de la vie maximale.`;
    case 'buff': { const m: StatMods = { ...e.mods }; for (const k in e.modsPerRank) { const q = k as ModKey; m[q] = (m[q] ?? 0) + (e.modsPerRank[q] ?? 0) * r; } return `Pendant ${n1(e.duration)} s${e.allies ? `, pour toi, tes alliés et tes compagnons à moins de ${n1(e.allies)} m` : ''} : ${(Object.entries(m) as [ModKey, number][]).map(([k, v]) => modText(k, v)).join(', ')}.`; }
    case 'dash': return `Bond de ${n1(e.distance)} m${e.mult ? `, ${pc(e.mult, e.multPerRank)}${base} sur le passage` : ''}.${st}`;
    case 'summon': return `Appelle ${e.count} allié${e.count > 1 ? 's' : ''}${g ? ` de <b>niveau ${summonLevel(g.content, e.enemy, g.state.player.level, rank)}</b>` : ''} pendant ${n1(e.duration)} s${e.power ? `, vie et dégâts +${Math.round(e.power)} %` : ''}.`;
  }
}
/** Ce qu'une amélioration ajoute au rang r. Un gain entier (projectile, allié, seconde) n'arrive qu'à certains rangs : on dit le prochain. */
function modifText(m: SkillMod, r: number, max: number, ally: boolean): string {
  const L: string[] = [], f = (v: number | undefined, t: (x: string) => string, k = 1) => { if (v) { const x = v * r * k; L.push(t((x > 0 ? '+' : '') + n1(x))); } }, whole = (v: number | undefined, one: string, many: string) => { if (v) { const x = Math.floor(v * r + 1e-6); const next = Math.ceil((x + 1) / v - 1e-6); L.push(x ? `+${x} ${x > 1 ? many : one}${next <= max ? ` (le prochain gain au rang ${next})` : ''}` : `${one} supplémentaire au rang ${next}`); } };
  f(m.mult, x => `${x} % de ta force de compétence`, 100); if (ally) whole(m.count, 'allié', 'alliés'); else whole(m.count, 'projectile', 'projectiles'); whole(m.ticks, 'seconde de durée', 'secondes de durée'); f(m.radius, x => `rayon ${x} m`); f(m.aoe, x => `explosion ${x} m`); f(m.range, x => `portée ${x} m`); f(m.arc, x => `ouverture ${x}°`); f(m.duration, x => `durée ${x} s`); f(m.pct, x => `soin ${x} % de la vie`); f(m.power, x => `vie et dégâts de l'allié ${x} %`); f(m.cdPct, x => `recharge -${x.slice(1)} %`); f(m.costPct, x => `coût ${x} %`);
  if (m.pierce) L.push('traverse les cibles'); for (const [k, v] of Object.entries(times(m.mods, r)) as [ModKey, number][]) L.push(modText(k, v));
  return L.join(', ') + (L.length ? '.' : '') + (m.status ? statusText([{ ...m.status, dps: m.status.dps ? m.status.dps * r : undefined }]) : '');
}
/** Objet qui donne une capacité : porté d'abord, sinon dans l'inventaire. */
export function powerSource(g: IGame, id: string): { s: ItemStack; worn: boolean } | null { const p = g.state.player, w = g.itemPowers().find(q => q.def.id === id), e = w && p.equip[w.slot]; if (e) return { s: e, worn: true }; const s = p.inv.find(s => !!s && powersOf(g.content, s).includes(id)); return s ? { s, worn: false } : null; }
/** Nom et icône de ce qu'une case contient. Une capacité prend l'icône de son objet. */
export function slotLook(g: IGame, b: BarSlot): { name: string; icon: IconSpec } | null {
  const c = g.content; if (b.k === 'objet') return c.items[b.id] ?? null; if (b.k === 'don') return c.skills[b.id] ?? null;
  const q = c.powers[b.id], o = q && powerSource(g, b.id); return q ? { name: q.name, icon: q.icon ?? (o ? c.items[o.s.id].icon : { shape: 'star', color: '#b98af0' }) } : null;
}
/** Touche d'une capacité active : sa case dans la barre, sinon la touche commune. */
const powerKey = (g: IGame, id: string) => { const i = g.state.player.bar.findIndex(b => b?.k === 'pouvoir' && b.id === id); return i < 0 ? keyName('pouvoir') : slotKey(i); };
export function powerHtml(g: IGame, id: string): string { const q = g.content.powers[id], o = powerSource(g, id); if (!q) return ''; return `<h3>${esc(q.name)}</h3><p class="sous">Capacité active, touche ${esc(powerKey(g, id))}</p><p>${powerText(q, o ? powerRank(g.content, o.s) : 1, g)}</p><p class="${o?.worn ? 'sous' : 'neg'}">${o ? `${esc(g.itemName(o.s))}${o.worn ? '' : ' : à porter pour s\'en servir'}` : 'Tu n\'as plus l\'objet qui la donne.'}</p>`; }
/** Capacité d'objet à un rang donné, en clair. */
export function powerText(q: PowerDef, r: number, g: IGame): string {
  const L: string[] = []; if (q.proc) L.push(`${Math.round(q.proc.chance * 100)} % de chances ${q.proc.on === 'frappe' ? "à chaque coup d'arme porté" : 'à chaque coup reçu'}, au plus toutes les ${n1(q.cooldown ?? 5)} s :`);
  if (q.effect) L.push(effectText(q.effect, r, q.effect.type === 'summon' ? g : undefined)); if (q.mods) L.push((Object.entries(plus(q.mods, q.perRank, r - 1)) as [ModKey, number][]).map(([k, v]) => modText(k, v)).join(', ') + '.');
  if (q.tool) L.push([q.tool.doublePct ? `${q.tool.doublePct + (q.tool.doublePerRank ?? 0) * (r - 1)} % de chances de doubler la récolte` : '', q.tool.free ? "récolter ne coûte plus d'endurance" : '', q.tool.wearPct ? "s'use deux fois moins vite" : ''].filter(Boolean).join(', ') + '.');
  if (q.kind === 'actif') L.push(`<span class="sous">Recharge ${n1(q.cooldown ?? 20)} s${q.mana ? `, ${q.mana} mana` : ''}${q.stamina ? `, ${q.stamina} endurance` : ''}.</span>`); return L.join(' ');
}
const KIND = { actif: 'Active', passif: 'Passive', modif: 'Amélioration', aura: 'Aura', declenche: 'Déclenchée' } as const;
/** Armes d'un type, d'après l'arme de base de chaque nature ; le bouclier n'en a pas. */
export const typeArms = (g: IGame, t: WeaponType) => Object.values(g.content.weapons).filter(f => { const w = g.content.items[f.start[0].id].weapon; return !!w && typeOf(w) === t; });
/** Armes d'un type, réunies par gain de dégâts par rang : l'arc et l'arbalète gagnent plus que le pistolet-arbalète. */
function typeGains(g: IGame, d: SkillDef): [number, string][] { const m = new Map<number, string[]>(); for (const f of typeArms(g, d.type!)) { const k = typeRate(d, g.content.items[f.start[0].id].weapon!.twoHanded); m.set(k, [...(m.get(k) ?? []), f.name.toLowerCase()]); } return [...m].sort((a, b) => b[0] - a[0]).map(([k, l]) => [k, l.join(', ')]); }
/** Fiche d'une nature d'arme : ce qu'elle ajoute à chaque rang, ses deux compétences, puis celles que portent les armes elles-mêmes. */
function natureHtml(g: IGame, d: SkillDef, r: number): string {
  const c = g.content, f = c.weapons[d.nature!], L = Object.values(c.skills).filter(s => s.tree === f.id).sort((a, b) => a.row - b.row), don = L.filter(s => s.kind !== 'passif'), mien = g.itemPowers().filter(q => q.def.grip === f.id);
  const perf = (n: number, from = 0) => { let m: StatMods = {}; for (const s of L) if (s.mods) m = plus(m, s.mods, natureRank(s, n) - natureRank(s, from)); return (Object.entries(m) as [ModKey, number][]).filter(([, v]) => v).map(([k, v]) => modText(k, v)).join(', '); }, next = don.map(s => [s, natureRank(s, r), natureRank(s, r + 1)] as const).filter(([, a, b]) => b > a);
  const b = f.perRank, own: [string, number, string] | null = b?.special ? [`Chances de ${esc(f.special.name)} à chaque attaque de flèches`, b.special, `, en plus de celle garantie tous les ${f.special.every} tirs. Tirs, compétences et flèches élémentaires comptent.`] : b?.donjon ? ['Dégâts en plus contre les ennemis des donjons', b.donjon, '. Tirs, compétences, sorts et carreaux élémentaires comptent.'] : b?.competence ? ['Dégâts de toutes tes compétences, grimoire en main 1', b.competence, '. Rien en main 2. Les coups de base et les munitions élémentaires ne changent pas.'] : null;
  return `<h3>${esc(d.name)}</h3><p class="sous">Amélioration par nature, rang ${r}/${d.maxRank}${r ? (g.armActive(f.id) ? ', en main' : ', dort sans cette arme en main') : ''}</p>
    ${r ? `<p><b>${perf(r)}</b></p>` : `<p><b>${esc(f.traits)}</b></p>`}${r < NATURE_MAX ? `<p>Rang ${r + 1}${natureLevel(r + 1) > g.state.player.level ? `, au niveau ${natureLevel(r + 1)}` : ''} : ${perf(r + 1, r)}${next.map(([s, a, b]) => `${a ? ', ' : ', ouvre '}${esc(s.name)}${a ? ` ${b}/${s.maxRank}` : ''}`).join('')}.</p>` : ''}
    ${own ? `<p>${own[0]} : <b>${own[1] * r} %</b>${r < NATURE_MAX ? `, puis ${own[1] * (r + 1)} % au rang suivant` : ''}${own[2]}</p>` : ''}
    <ul class="liste dons-a">${mien.map(q => `<li><button data-slot="objet" data-i="${q.def.id}">${img(q.def.icon!)}<span>${esc(q.def.name)}<i>Sur l'arme</i></span><small>r. ${q.rank}</small></button></li>`).join('')}${don.map(s => { const n = natureRank(s, r); return `<li><button data-a="don" data-id="${s.id}" class="${n ? '' : 'non'}" ${n && s.kind === 'actif' ? `data-slot="arbre" data-i="${s.id}"` : ''}>${img(s.icon)}<span>${esc(s.name)}<i>${KIND[s.kind]}</i></span><small>${n ? `${n}/${s.maxRank}` : `rang ${opensAt(s)}, niveau ${natureLevel(opensAt(s))}`}</small></button></li>`; }).join('')}</ul>
    <p>Compétence de l'arme elle-même, sans point à placer : ${['modèle courant', 'léger', 'lourd'].map((m, k) => `<b>${esc(c.powers[gripOf(f.id, k)].name)}</b> (${m})`).join(', ')}. Rare ou mieux, elle en a une seconde, selon ses bonus.</p>
    <p class="sous">Coup spécial, ${f.special.every ? `tous les ${f.special.every} coups` : 'après une parade'} : ${esc(f.special.name)}. Il agit même sans rang.</p>`;
}
/** Fiche d'une compétence : effet au rang actuel, améliorations comprises, puis au rang suivant. */
export function skillHtml(g: IGame, d: SkillDef, rank = g.state.player.skills[d.id] ?? 0): string {
  if (d.type) return `<h3>${esc(d.name)}</h3><p class="sous">Amélioration par type, rang ${rank}/${d.maxRank}</p><p class="dit">${esc(d.desc)}</p>${typeGains(g, d).map(([k, l], _, all) => `<p style="break-inside:avoid">${all.length > 1 ? `${l[0].toUpperCase()}${l.slice(1)} : dégâts` : 'Dégâts'} <b>+${k * rank} %</b>${rank < d.maxRank ? `, puis +${k * (rank + 1)} % au rang suivant` : ''}, coups et compétences.</p>${all.length > 1 ? '' : `<p class="sous">Avec : ${l}.</p>`}`).join('')}`;
  if (d.nature) return natureHtml(g, d, rank);
  const c = g.content, q = resolveSkill(c, g.state.player.skills, d), up = rank > 0 && rank < d.maxRank, arme = isWeaponTree(c, d.tree);
  const cost = [q.mana ? `${q.mana} mana` : '', q.stamina ? `${q.stamina} endurance` : '', d.kind === 'actif' ? `recharge ${n1(q.cooldown)} s` : '', q.reserve ? `réserve ${q.reserve} mana` : ''].filter(Boolean).join(', ');
  const say = (r: number) => { const L: string[] = []; if (d.kind === 'modif') L.push(modifText(d.mod!, r, d.maxRank, c.skills[d.of!].effect?.type === 'summon')); if (d.proc) L.push(`${Math.round((d.proc.chance + d.proc.chancePerRank * (r - 1)) * 100)} % de chances ${d.proc.on === 'frappe' ? "à chaque coup d'arme porté" : 'à chaque coup reçu'}, au plus toutes les ${n1(d.cooldown ?? 1)} s :`); if (d.effect) L.push(effectText(q.effect!, r, g, d)); if (d.hit) L.push(`Tes coups d'arme ajoutent ${n1(d.hit.pct * r)} % de dégâts ${DMG[d.hit.dmgType]}.${d.hit.status ? statusText([{ ...d.hit.status, dps: d.hit.status.dps ? d.hit.status.dps * r : undefined }]) : ''}`); if (d.pulse) L.push(`Chaque seconde, ${((k: number) => { const [a, b] = g.hitRange(k, d.pulse.dmgType); return `<b>${n0(a)} à ${n0(b)}</b> dégâts (${Math.round(k * 100)} %)`; })(d.pulse.mult + d.pulse.multPerRank * (r - 1))}, ${DMG[d.pulse.dmgType]}, rayon ${n1(d.pulse.radius)} m.${d.pulse.status ? statusText([d.pulse.status]) : ''}`); return L.map(x => `<p>${x}</p>`).join('') + modsHtml(times(d.mods, r)); };
  let s = `<h3>${esc(d.name)}</h3><p class="sous">${KIND[d.kind]}${d.kind === 'modif' ? ` de « ${esc(c.skills[d.of!].name)} »` : ''}, rang ${rank}/${d.maxRank}${cost ? ', ' + cost : ''}</p><p class="dit">${esc(d.desc)}</p>${say(Math.max(1, rank))}`;
  const el = degats(d, q.effect); if (el) s += forceText(g, el, d);
  if (d.effect?.type === 'summon') { const min = c.enemies[d.effect.enemy].level; s += `<p class="sous">Niveau de l'allié : le tien au rang 1, puis +1 par rang${g.state.player.level < min ? `, et jamais moins de ${min}` : ''}.</p>`; }
  if (d.style === 'tir') s += '<p class="sous">Demande un arc, une arbalète ou un pistolet-arbalète.</p>'; if (d.shield) s += '<p class="sous">Demande un bouclier.</p>'; if (arme) s += `<p class="${g.armActive(d.tree as WeaponFam) ? 'sous' : 'neg'}">N'agit qu'avec cette arme en main : ${c.weapons[d.tree as 'epee'].name.toLowerCase()}.</p>`;
  if (d.allies) s += `<p>Profite aussi à tes alliés et à tes compagnons à moins de ${n1(d.allies)} m.</p>`;
  if (d.kind === 'aura') s += '<p class="sous">S\'allume et s\'éteint depuis la barre. Le mana réservé revient une fois éteinte.</p>';
  if (up) s += `<div class="suivant"><p class="sous">Rang suivant</p>${say(rank + 1)}</div>`;
  return s;
}
export const specColor = (g: IGame, t: string) => (g.content.specs[t as SpecId] ?? g.content.weapons[t as 'epee']).color;
/** Nature d'un objet : catégorie, famille, rareté, qualité. */
function subHtml(g: IGame, s: ItemStack): string { const d = g.content.items[s.id]; return `<p class="sous">${CAT[d.cat]}${d.weapon || d.cat === 'bouclier' ? ', ' + (Object.values(g.content.weapons).find(f => f.shapes.includes(d.icon.shape))?.name.toLowerCase() ?? '') : d.equip ? ', ' + SLOT[d.equip.slot].toLowerCase() : ''}${s.rarity && s.rarity !== 'commun' ? ', ' + RARITY[s.rarity].label.toLowerCase() : ''}${s.quality && Math.abs(s.quality - 1) > .04 ? `, qualité ${Math.round(s.quality * 100)} %` : ''}${s.eternel ? ', <b>indestructible</b>' : ''}</p>`; }
/** Niveau et attributs demandés, en rouge quand le joueur ne les a pas. */
function reqHtml(g: IGame, s: ItemStack): string {
  const d = g.content.items[s.id]; let h = '';
  if (d.req?.level) h += `<p class="${g.state.player.level < d.req.level ? 'neg' : 'sous'}">Niveau ${d.req.level} requis</p>`;
  if (d.req?.attr) h += Object.entries(d.req.attr).map(([k, v]) => `<p class="${g.state.player.derived[k as ModKey] < v! ? 'neg' : 'sous'}">${MOD[k as ModKey]} ${v} ${k === 'spi' ? 'requis' : 'requise'}</p>`).join('');
  const lv = s.lvl ?? d.equip?.reqLevel; if (lv) h += `<p class="${g.state.player.level < lv ? 'neg' : 'sous'}">Niveau ${lv} requis${s.lvl ? ` (${d.equip!.reqLevel} pour la base, +${s.lvl - d.equip!.reqLevel!} pour ses bonus)` : ''}</p>`;
  if (d.equip?.reqAttr) h += Object.entries(d.equip.reqAttr).map(([k, v]) => `<p class="${g.state.player.derived[k as ModKey] < v! ? 'neg' : 'sous'}">${MOD[k as ModKey]} ${v} ${k === 'spi' ? 'requis' : 'requise'}</p>`).join('');
  return h;
}
const powersHtml = (g: IGame, s: ItemStack) => powersOf(g.content, s).map(id => { const q = g.content.powers[id]; return q ? `<p class="capacite"><b>${esc(q.name)}</b> <span class="sous">${{ actif: `active, touche ${esc(powerKey(g, id))}`, passif: 'passive', declenche: 'déclenchée' }[q.kind]}</span><br>${powerText(q, powerRank(g.content, s), g)}</p>` : ''; }).join('');

// ---------- Comparatif : l'objet ciblé à gauche, ce qu'il remplacerait à droite ----------
interface Rival { s: ItemStack; slot: string }
/** Une ligne chiffrée. `sens` : 1 si plus vaut mieux, -1 si moins vaut mieux. */
interface Ligne { v: number; txt: string; nom: string; sens: 1 | -1; pct?: boolean }
const rivals = (g: IGame, s: ItemStack): Rival[] => g.rivals(s).map(v => ({ s: v.s, slot: v.slot === 'arme' || v.slot === 'bouclier' && g.content.items[s.id].weapon ? SLOT[v.slot] : '' }));
/** Verdict de puissance : un ou deux chevrons verts ou rouges, ou un égal jaune ; estompé si le personnage ne peut pas encore porter l'objet. */
export function verdict(g: IGame, s: ItemStack): string {
  const u = g.upgrade(s); if (!u) return ''; const n = Math.abs(u.step), up = u.step > 0, t = `Puissance ${u.mine}, ${u.empty ? 'emplacement vide' : `porté ${u.worn}`} : ${n ? `${n > 1 ? 'bien ' : ''}${up ? 'plus fort' : 'plus faible'}` : 'équivalent'}${u.ready ? '' : ' ; pas encore utilisable'}`;
  const lines = !n ? ['M2 4H10', 'M2 8H10'] : (n > 1 ? [2.5, 7] : [4.5]).map(y => up ? `M2 ${y + 3}L6 ${y - 1}L10 ${y + 3}` : `M2 ${y - 1}L6 ${y + 3}L10 ${y - 1}`), d = lines.join('');
  return `<svg class="verdict ${n ? (up ? 'v-haut' : 'v-bas') : 'v-egal'} ${u.ready ? '' : 'pas-encore'}" data-pas="${u.step}" viewBox="0 0 12 12" role="img" aria-label="${t}"><path class="bord" d="${d}"/><path d="${d}"/></svg>`;
}
/** Dit pourquoi l'armure d'une pièce compte moins que ce qu'elle affiche. */
const PLAFOND = `Armure au maximum (-${MITIG_MAX} %)`;
/** Totaux d'un objet : base, bonus et capacités passives. Une passive déjà donnée par un autre objet porté ne compte que pour ce qu'elle ajoute. */
function totals(g: IGame, s: ItemStack, others: ItemStack[]): StatMods {
  let m = g.itemMods(s); const rang = (o: ItemStack) => powerRank(g.content, o);
  for (const id of s.powers ?? []) { const q = g.content.powers[id]; if (q?.kind !== 'passif' || !q.mods) continue; const r = rang(s), o = Math.max(0, ...others.filter(x => x.powers?.includes(id)).map(rang)); if (o >= r) continue; m = plus(m, plus(q.mods, q.perRank, r - 1), 1); if (o) m = plus(m, plus(q.mods, q.perRank, o - 1), -1); }
  return m;
}
const SANS_FIN = 1e9; // solidité d'un objet indestructible, pour la comparer
function lines(g: IGame, s: ItemStack, others: ItemStack[]): Map<string, Ligne> {
  const L = new Map<string, Ligne>(), d = g.content.items[s.id], w = g.weaponDamage(s), k = d.weapon, put = (id: string, v: number, txt: string, nom: string, sens: 1 | -1 = 1, pct = false) => { if (v) L.set(id, { v, txt, nom, sens, pct }); };
  if (w && k) { const n = k.hits ?? 1, moy = (w[0] + w[1]) / 2 * n; put('degats', moy, `<b class="degats">${n0(w[0])} à ${n0(w[1])}</b> dégâts ${DMG[k.dmgType ?? 'physique']}${n > 1 ? `, ${n} coups` : ''}`, 'dégâts'); put('dps', moy / k.interval, `${n1(moy / k.interval)} dégâts par seconde`, 'dégâts par seconde'); put('vitesse', 1 / k.interval, `${n1(1 / k.interval)} attaque${1 / k.interval >= 2 ? 's' : ''} par seconde`, 'attaque par seconde'); put('portee', k.range, `Portée ${n1(k.range)} m`, 'portée'); put('arc', k.arc ?? 0, `Ouverture ${k.arc}°`, 'ouverture'); put('aoe', k.aoe ?? 0, `Explose sur ${n1(k.aoe ?? 0)} m`, 'explosion'); put('shred', k.shred ?? 0, `Entame l'armure : -${k.shred} %`, 'armure entamée', 1, true); }
  const pts = g.power(s).v; if (pts) L.set('puissance', { v: pts, txt: `<b class="puissance">Puissance ${pts}</b>`, nom: 'puissance', sens: 1 });
  if (d.tool) put('outil', d.tool.power, `Efficacité ${d.tool.power}`, 'efficacité');
  const m = totals(g, s, others); for (const q of Object.keys(m) as ModKey[]) put(q, m[q]!, modText(q, m[q]!), MOD[q], q === 'hungerPct' || q === 'thirstPct' ? -1 : 1, isPct(q));
  put('solidite', s.eternel ? SANS_FIN : d.durability ?? 0, s.eternel ? 'Indestructible' : `Solidité ${d.durability}${s.dur !== undefined && s.dur < d.durability! ? ` (reste ${n0(s.dur)})` : ''}`, 'solidité'); put('poids', d.weight, `Poids ${n1(d.weight)}`, 'poids', -1); return L;
}
/** Écart du ciblé, signe compris ; vert s'il gagne au change, rouge s'il y perd. */
const gap = (v: number, sens: number, pct?: boolean) => { const e = Math.round(v * 10) / 10; if (Math.abs(e) > SANS_FIN / 2) return `<b class="${e > 0 ? 'mieux' : 'pire'}">${e > 0 ? '+' : '-'}∞</b>`; return e ? `<b class="${e * sens > 0 ? 'mieux' : 'pire'}">${e > 0 ? '+' : ''}${n1(e)}${pct ? ' %' : ''}</b>` : '<b class="pareil">=</b>'; };
const power = (L: Map<string, Ligne>, v: number) => { if (L.has('puissance')) L.set('puissance', { v, txt: `<b class="puissance">Puissance ${v}</b>`, nom: 'puissance', sens: 1 }); };
function duelHtml(g: IGame, s: ItemStack, d: ItemDef, vs: Rival[]): string {
  const two = !!d.weapon?.twoHanded && vs.length > 1, worn = Object.values(g.state.player.equip), hors = (l: ItemStack[]) => d.tool ? [] : worn.filter(x => !l.includes(x));
  // à deux mains, les deux objets partent ensemble : un seul écart, contre leur somme (l'attaque se compare à la main 1)
  const groups = two ? [vs] : vs.map(v => [v]), mine = groups.map(q => lines(g, s, hors(q.map(v => v.s)))), his = vs.map((v, i) => lines(g, v.s, hors(two ? vs.map(x => x.s) : [vs[i].s])));
  const keys = [...new Set([...mine.flatMap(m => [...m.keys()]), ...his.flatMap(m => [...m.keys()])])], tail = ['solidite', 'poids'], order = ['puissance', ...keys.filter(k => k !== 'puissance' && !tail.includes(k)), ...tail.filter(k => keys.includes(k))], fight = ['degats', 'dps', 'vitesse', 'portee', 'arc', 'aoe', 'shred', 'solidite'];
  const u = g.upgrade(s); if (u) { groups.forEach((_, i) => power(mine[i], u.vs[i].mine)); his.forEach((h, i) => power(h, two ? u.vs[0].worn[i] : u.vs[i].worn[0])); }
  const row = (k: string) => {
    const a = mine[0].get(k), any = a ?? his.map(h => h.get(k)).find(x => x)!;
    const e = groups.map((_, i) => { const old = two ? k === 'puissance' ? u?.worn ?? 0 : (fight.includes(k) ? his[0].get(k)?.v ?? 0 : his.reduce((n, h) => n + (h.get(k)?.v ?? 0), 0)) : his[i].get(k)?.v ?? 0; return gap(k === 'armor' && u ? u.vs[i].armor : (mine[i].get(k)?.v ?? 0) - old, any.sens, any.pct); }).join('');
    return `<li><span class="${a ? '' : 'sans'}">${a ? a.txt : any.nom.charAt(0).toUpperCase() + any.nom.slice(1)}</span><span class="ecarts">${e}</span>${his.map(h => `<span class="${h.get(k) ? '' : 'sans'}">${h.get(k)?.txt ?? '-'}</span>`).join('')}</li>`;
  };
  const cell = (x: ItemStack, tag: string) => `<div><p class="etiq">${tag}</p><h3 class="r-${x.rarity ?? 'commun'}">${esc(g.itemName(x))}</h3>${subHtml(g, x)}${x.dur !== undefined && x.dur <= 0 ? '<p class="neg">Hors d\'usage</p>' : ''}<div class="dem">${reqHtml(g, x)}</div></div>`;
  const pow = [s, ...vs.map(v => v.s)].map(x => powersHtml(g, x)), fam = (x: ItemStack) => { const t = g.content.items[x.id], f = t.weapon && Object.values(g.content.weapons).find(f => f.shapes.includes(t.icon.shape)); return f ? `<p class="special">Coup spécial : <b>${esc(f.special.name)}</b></p>${t.weapon!.twoHanded ? '<p class="sous">À deux mains</p>' : ''}${t.weapon!.status ? `<p>${statusText([t.weapon!.status]).trim()}</p>` : ''}` : ''; }, ex = [s, ...vs.map(v => v.s)].map((x, i) => fam(x) + pow[i]);
  return `<div class="duel" style="--n:${vs.length};--e:${groups.length}"><div class="tetes">${cell(s, `Ciblé ${verdict(g, s)}`)}<span></span>${vs.map(v => cell(v.s, `Équipé${v.slot ? `, ${v.slot.toLowerCase()}` : ''}`)).join('')}</div>${groups.length > 1 ? `<div class="contre"><span></span><span class="ecarts">${vs.map(v => `<b>${v.slot}</b>`).join('')}</span></div>` : ''}<ul>${order.map(row).join('')}</ul>${ex.some(Boolean) ? `<div class="tetes textes"><div>${ex[0]}</div>${ex.slice(1).map(x => `<div>${x}</div>`).join('')}</div>` : ''}${u?.cap ? `<p class="sous">${PLAFOND}.</p>` : ''}<p class="sous">${two ? 'À deux mains : les deux objets portés sont retirés. ' : ''}${esc(d.desc)} Valeur ${n0(d.value * RARITY[s.rarity ?? 'commun'].value * (s.quality ?? 1))}.</p></div>`;
}
/** Ce que donne une cloche de chapelle : soins du prêtre, puis village. */
export const bellFacts = (b: BellDef) => [`Soins du prêtre : +${n1(b.pct)} % de vie par seconde, +${b.range} cases de portée`, `Village : +${b.prod} % de récolte et de production sans matières`, `Humeur : +${b.mood} de plus chaque matin`, `Prestige : +${b.prestige}`];
export function itemHtml(g: IGame, s: ItemStack, extra = '', compare = true): string {
  const d = g.content.items[s.id]; if (!d) return `<h3>${esc(s.id)}</h3>`;
  const vs = compare ? rivals(g, s) : []; if (vs.length) return duelHtml(g, s, d, vs) + extra;
  const w = g.weaponDamage(s), L: string[] = [];
  let h = `<h3 class="r-${s.rarity ?? 'commun'}">${esc(g.itemName(s))}</h3>${subHtml(g, s)}`;
  const fam = Object.values(g.content.weapons).find(f => f.shapes.includes(d.icon.shape) && (d.weapon || d.equip?.slot === 'bouclier'));
  if (w && d.weapon) {
    const k = d.weapon; L.push(`<b class="degats">${n0(w[0])} à ${n0(w[1])}</b> dégâts ${DMG[k.dmgType ?? 'physique']}${k.hits ? `, ${k.hits} coups par attaque` : ''}`, `${n1(1 / k.interval)} attaque${1 / k.interval >= 2 ? 's' : ''} par seconde, environ ${n1((w[0] + w[1]) / 2 * (k.hits ?? 1) / k.interval)} dégâts par seconde`, `Portée ${n1(k.range)} m${k.arc ? `, ouverture ${k.arc}°` : ''}${k.aoe ? `, explose sur ${n1(k.aoe)} m` : ''}`);
    L.push(k.twoHanded ? 'À deux mains' : 'À une main : main 1 ou main 2'); if (k.shred) L.push(`Entame l'armure : -${k.shred} % pendant 6 s`); if (k.ammo) L.push(`Tire sans munitions. Accepte aussi les ${k.ammo === 'fleche' ? 'flèches' : 'carreaux'} élémentaires, depuis la barre rapide`); if (k.bash) L.push(`Clic droit, coup de bâton : ${n0(w[0] * k.bash.mult)} à ${n0(w[1] * k.bash.mult)} dégâts physiques, portée ${n1(k.bash.range)} m, repousse`); if (k.status) L.push(statusText([k.status]).trim());
  }
  if (fam) { L.push(`<span class="special">Coup spécial, ${fam.special.every ? `tous les ${fam.special.every} coups` : 'après une parade'} : <b>${esc(fam.special.name)}</b>. ${effectText('dmgType' in fam.special.effect && fam.special.effect.dmgType !== 'physique' && d.weapon?.dmgType ? { ...fam.special.effect, dmgType: d.weapon.dmgType } : fam.special.effect, 1)}</span>`); }
  if (d.tool) L.push(`${TOOL[d.tool.kind]}, efficacité ${d.tool.power}`); if (d.tool || d.equip) L.unshift(`<b class="puissance">Puissance ${g.power(s).v}</b> ${verdict(g, s)}`, ...(g.power(s).cap ? [PLAFOND] : []));
  if (d.use) {
    const u = d.use, f = (v: number | undefined, t: string) => v && L.push(`${v > 0 ? '+' : ''}${n0(v)} ${t}`);
    f(u.hunger, 'faim'); f(u.thirst, 'soif'); f(u.warmth, 'chaleur'); f(u.hp, 'vie'); f(u.mana, 'mana'); f(u.stamina, 'endurance'); f(u.xp, 'expérience');
    if (u.cure) L.push('Soigne : ' + u.cure.map(c => STATUS[c].toLowerCase()).join(', '));
    if (u.buff) L.push(`${esc(u.buff.name)} (${dur(u.buff.duration)}) : ${(Object.entries(u.buff.mods) as [ModKey, number][]).map(([k, v]) => modText(k, v)).join(', ')}`);
    if (u.learnRecipe) { const r = g.content.recipes.find(r => r.id === u.learnRecipe); if (r) L.push('Enseigne : ' + esc(g.content.items[r.out.id]?.name ?? '')); }
  }
  if (d.shot) { const q = d.shot; L.push(q.soin ? `Rend ${q.soin} % de sa vie à l'allié touché. Traverse les adversaires sans les blesser.` : `${Math.round(q.mult * 100)} % des dégâts d'arme, ${DMG[q.dmgType]}.${q.pierce ? ' Traverse les cibles.' : ''}${q.aoe ? ` Explose sur ${n1(q.aoe)} m.` : ''}${statusText(statusList(q.status))}`, `Se tire depuis la barre rapide, avec ${q.ammo === 'fleche' ? 'un arc' : 'une arbalète ou un pistolet-arbalète'} en main : une de moins à chaque tir`, `Recharge ${n1(SHOT_CD)} s, commune aux munitions élémentaires`); }
  else if (d.cat === 'munition') L.push('Sert à fabriquer des munitions élémentaires, à l\'établi');
  if (d.blast) L.push("Ouvre pour de bon une case de montagne", "Vise une paroi toute proche. Ne blesse personne");
  if (d.bell) L.push('Se suspend dans une chapelle', ...bellFacts(d.bell));
  if (d.seed) { const c = g.content.crops[d.seed.crop]; if (c) L.push(`Pousse en ${n1(c.days)} jours : ${c.seasons.map(x => SEASON[x].toLowerCase()).join(', ')}`); }
  if (L.length) h += `<ul class="faits">${L.map(x => `<li>${x}</li>`).join('')}</ul>`;
  h += reqHtml(g, s);
  if (d.loot) h += '<p class="sous">Se trouve en butin, ne se fabrique pas</p>';
  // base (palier, qualité, rareté), puis bonus de rareté et de facture, puis capacités
  const bonus = s.mods && Object.keys(s.mods).length ? s.mods : null, base = g.itemMods(bonus ? { ...s, mods: undefined } : s);
  if (Object.keys(base).length) h += (bonus ? '<p class="sous tete">Base</p>' : '') + modsHtml(base, 'mods base'); if (bonus) h += `<p class="sous tete">Bonus${s.rarity && s.rarity !== 'commun' ? ` : ${RARITY[s.rarity].label.toLowerCase()}` : ''}</p>` + modsHtml(bonus);
  h += powersHtml(g, s);
  h += `<p>${esc(d.desc)}</p><p class="sous">Poids ${n1(d.weight * s.qty)}, valeur ${n0(d.value * RARITY[s.rarity ?? 'commun'].value * (s.quality ?? 1))}${d.durability && !s.eternel ? `, solidité ${n0(s.dur ?? d.durability)}/${d.durability}` : ''}</p>` + extra;
  return h;
}
export function slotHtml(g: IGame, s: ItemStack | null | undefined, kind: string, i: number | string, o: { sel?: boolean; ghost?: string; ghostIcon?: IconSpec /* silhouette de l'emplacement vide */; on?: boolean /* en main */; price?: string } = {}): string {
  const d = s && g.content.items[s.id];
  return `<button class="slot ${s?.rarity ? 'r-' + s.rarity : ''} ${o.sel ? 'sel' : ''} ${o.on ? 'en-main' : ''}" ${o.ghostIcon && !d ? `title="${o.ghost} : emplacement vide"` : ''} data-slot="${kind}" data-i="${i}" ${d ? `aria-label="${esc(g.itemName(s!))}, ${s!.qty}"` : `aria-label="${o.ghost ?? 'Case vide'}"`}>${d ? img(d.icon) + (kind === 'eq' || kind === 'garde' ? '' : verdict(g, s!)) + (s!.lock ? '<svg class="garde" viewBox="0 0 12 12" role="img" aria-label="Protégé"><path d="M3.5 5.5V4a2.5 2.5 0 0 1 5 0v1.5"/><rect x="2" y="5.5" width="8" height="5.5" rx="1"/></svg>' : '') + (s!.qty > 1 ? `<b>${s!.qty}</b>` : '') + (d.durability && !s!.eternel ? `<i class="dur"><i style="width:${Math.max(0, 100 * (s!.dur ?? d.durability) / d.durability)}%"></i></i>` : '') : o.ghostIcon ? img(o.ghostIcon, 'ombre') : o.ghost ? `<span>${o.ghost}</span>` : ''}${o.price ? `<em>${o.price}</em>` : ''}</button>`;
}
export const bar = (v: number, max: number, cls: string, label = '') => `<div class="barre ${cls}"><i style="width:${Math.max(0, Math.min(100, 100 * v / (max || 1)))}%"></i>${label ? `<span>${label}</span>` : ''}</div>`;
