import type { IconSpec, IGame, ItemStack, ModKey, Result, SkillDef, StatMods, ActiveEffect, ItemDef, IRenderer, IAudio, PanelId, StationId, DamageType, StatusId } from '../core/types';
import { drawIcon } from '../render';

/** Contexte partagé par tous les écrans. */
export interface App {
  game: IGame; renderer: IRenderer; audio: IAudio;
  open(p: PanelId | null, id?: number, station?: StationId): void;
  toast(msg: string, tone?: 'info' | 'bon' | 'mauvais' | 'quete'): void;
  act(r: Result): boolean;
  refresh(): void;
  startPlacing(def: string): void; startTool(t: 'demolir' | 'reparer'): void;
  save(manual: boolean): boolean; quit(): void; loadText(t: string): boolean;
  options: Options; saveOptions(): void;
}
export interface Options { musique: number; effets: number; pauseAuto: boolean; zoom: number }

export const $ = <E extends HTMLElement = HTMLElement>(s: string, r: ParentNode = document) => r.querySelector(s) as E;
export const esc = (s: unknown) => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const cache = new Map<string, string>();
export function iconUrl(ic: IconSpec): string {
  const k = ic.shape + ic.color + (ic.color2 ?? '');
  let u = cache.get(k);
  if (!u) {
    const c = document.createElement('canvas'); c.width = c.height = 96;
    drawIcon(c.getContext('2d')!, ic, 96); u = c.toDataURL(); cache.set(k, u);
  }
  return u;
}
export const img = (ic: IconSpec, cls = '') => `<img class="ic ${cls}" alt="" draggable="false" src="${iconUrl(ic)}">`;
export const n0 = (v: number) => Math.round(v).toLocaleString('fr-FR');
export const n1 = (v: number) => (Math.round(v * 10) / 10).toLocaleString('fr-FR');

export const MOD: Record<ModKey, string> = {
  str: 'Force', dex: 'Dextérité', int: 'Intelligence', vit: 'Vitalité', spi: 'Esprit', hpMax: 'Vie', staMax: 'Endurance', manaMax: 'Mana', hpRegen: 'Vie par seconde', staRegen: 'Endurance par seconde', manaRegen: 'Mana par seconde',
  armor: 'Armure', resFeu: 'Résistance au feu', resGivre: 'Résistance au givre', resPoison: 'Résistance au poison', dmgFlat: 'Dégâts', dmgPct: 'Dégâts', meleePct: 'Dégâts de mêlée', rangedPct: 'Dégâts à distance', spellPct: 'Dégâts des sorts',
  critPct: 'Chances de critique', critDmgPct: 'Dégâts critiques', atkSpeedPct: "Vitesse d'attaque", cdrPct: 'Réduction de recharge', moveSpeedPct: 'Vitesse de déplacement', dodgePct: "Chances d'esquive", blockPct: 'Dégâts bloqués', lifestealPct: 'Vol de vie',
  harvestPct: 'Rendement de récolte', craftQualityPct: 'Qualité de fabrication', carry: 'Charge portée', xpPct: 'Expérience gagnée', goldPct: 'Or trouvé', pricePct: 'Remise marchande', warmth: 'Chaleur', hungerPct: 'Faim consommée', thirstPct: 'Soif consommée',
};
export const isPct = (k: ModKey) => k.endsWith('Pct') || k.startsWith('res');
export const modText = (k: ModKey, v: number) => `${v > 0 ? '+' : ''}${n1(v)}${isPct(k) ? ' %' : ''} ${MOD[k]}`;
export const modsHtml = (m?: StatMods, cls = 'mods') => m && Object.keys(m).length ? `<ul class="${cls}">${(Object.entries(m) as [ModKey, number][]).filter(e => e[1]).map(([k, v]) => `<li class="${(v < 0) !== (k === 'hungerPct' || k === 'thirstPct') ? 'neg' : ''}">${modText(k, v)}</li>`).join('')}</ul>` : '';
export const STATION: Record<StationId, string> = { main: 'À la main', feu: 'Feu de camp', etabli: 'Établi', fourneau: 'Fourneau', forge: 'Forge', tannerie: 'Tannerie', metier: 'Métier à tisser', cuisine: 'Cuisine', alambic: 'Alambic', moulin: 'Moulin' };
export const CAT: Record<ItemDef['cat'], string> = { ressource: 'Ressource', composant: 'Composant', nourriture: 'Nourriture', potion: 'Remède', graine: 'Graine', outil: 'Outil', arme: 'Arme', bouclier: 'Bouclier', armure: 'Armure', bijou: 'Bijou', munition: 'Munition', quete: 'Objet de quête', livre: 'Livre' };
export const SLOT = { arme: 'Arme', bouclier: 'Bouclier', tete: 'Tête', torse: 'Torse', jambes: 'Jambes', pieds: 'Pieds', anneau: 'Anneau', amulette: 'Amulette' } as const;
export const DMG: Record<DamageType, string> = { physique: 'physiques', feu: 'de feu', givre: 'de givre', poison: 'de poison', sacre: 'sacrés' };
export const STATUS: Record<StatusId, string> = { brulure: 'Brûlure', gel: 'Gel', poison: 'Poison', saignement: 'Saignement', etourdi: 'Étourdissement' };
export const TOOL = { hache: 'Hache', pioche: 'Pioche', faucille: 'Faucille', marteau: 'Marteau', houe: 'Houe', canne: 'Canne à pêche', couteau: 'Couteau' } as const;
export const SEASON = { printemps: 'Printemps', ete: 'Été', automne: 'Automne', hiver: 'Hiver' } as const;
/** Quantité utilisable : le sac et les coffres à moins de 12 m, comme la simulation. */
export function avail(g: IGame, id: string): number { let n = g.count(id); const s = g.state, p = s.player; if (s.map === s.world) for (const c of s.world.structs) if (c.items && Math.hypot(c.x + .5 - p.x, c.y + .5 - p.y) <= 12) for (const i of c.items) if (i?.id === id) n += i.qty; return n; }
const dur = (s: number) => s >= 60 ? `${n1(s / 60)} min` : `${n1(s)} s`;

export function effectText(e: ActiveEffect, rank: number): string {
  const r = Math.max(1, rank) - 1, pc = (m: number, p: number) => Math.round((m + p * r) * 100) + ' %';
  const st = 'status' in e && e.status ? ` ${STATUS[e.status.id]} : ${Math.round(e.status.chance <= 1 ? e.status.chance * 100 : e.status.chance)} % de chances pendant ${n1(e.status.duration)} s.` : '';
  switch (e.type) {
    case 'melee': return `${pc(e.mult, e.multPerRank)} des dégâts d'arme, dégâts ${DMG[e.dmgType]}, portée ${n1(e.range)} m sur ${e.arc}°.${st}`;
    case 'projectile': return `${e.count > 1 ? e.count + ' projectiles à ' : ''}${pc(e.mult, e.multPerRank)} des dégâts d'arme, dégâts ${DMG[e.dmgType]}, portée ${n1(e.range)} m.${e.pierce ? ' Traverse les cibles.' : ''}${e.aoe ? ` Explose sur ${n1(e.aoe)} m.` : ''}${st}`;
    case 'aoe': return `${pc(e.mult, e.multPerRank)} des dégâts d'arme${e.ticks && e.ticks > 1 ? ` par seconde pendant ${e.ticks} s` : ''}, dégâts ${DMG[e.dmgType]}, rayon ${n1(e.radius)} m ${e.at === 'self' ? 'autour de toi' : 'autour du point visé'}.${st}`;
    case 'heal': return `Rend ${n1(e.pct + e.pctPerRank * r)} % de la vie maximale.`;
    case 'buff': { const m: StatMods = { ...e.mods }; for (const k in e.modsPerRank) { const q = k as ModKey; m[q] = (m[q] ?? 0) + (e.modsPerRank[q] ?? 0) * r; } return `Pendant ${n1(e.duration)} s : ${(Object.entries(m) as [ModKey, number][]).map(([k, v]) => modText(k, v)).join(', ')}.`; }
    case 'dash': return `Bond de ${n1(e.distance)} m${e.mult ? `, ${pc(e.mult, e.multPerRank)} des dégâts d'arme sur le passage` : ''}.`;
    case 'summon': return `Appelle ${e.count} allié${e.count > 1 ? 's' : ''} pendant ${n1(e.duration)} s.`;
  }
}
export function skillHtml(d: SkillDef, rank: number): string {
  const mul = (m: StatMods, r: number) => Object.fromEntries(Object.entries(m).map(([k, v]) => [k, v! * r])) as StatMods;
  const cost = [d.mana ? `${d.mana} mana` : '', d.stamina ? `${d.stamina} endurance` : '', d.cooldown ? `recharge ${n1(d.cooldown)} s` : ''].filter(Boolean).join(', ');
  let s = `<h3>${esc(d.name)}</h3><p class="sous">${d.kind === 'actif' ? 'Active' : 'Passive'}, rang ${rank}/${d.maxRank}${cost ? ', ' + cost : ''}</p><p>${esc(d.desc)}</p>`;
  if (d.effect) { s += `<p>${effectText(d.effect, rank)}</p>`; if (rank > 0 && rank < d.maxRank) s += `<p class="sous">Rang suivant : ${effectText(d.effect, rank + 1)}</p>`; }
  if (d.mods) { s += modsHtml(mul(d.mods, Math.max(1, rank))); if (rank > 0 && rank < d.maxRank) s += `<p class="sous">Rang suivant :</p>` + modsHtml(mul(d.mods, rank + 1), 'mods suiv'); }
  return s;
}
export function itemHtml(g: IGame, s: ItemStack, extra = '', compare = true): string {
  const d = g.content.items[s.id]; if (!d) return `<h3>${esc(s.id)}</h3>`;
  const w = g.weaponDamage(s), L: string[] = [];
  let h = `<h3 class="r-${s.rarity ?? 'commun'}">${esc(g.itemName(s))}</h3><p class="sous">${CAT[d.cat]}${d.equip ? ', ' + SLOT[d.equip.slot].toLowerCase() : ''}${s.rarity && s.rarity !== 'commun' ? ', ' + s.rarity : ''}${s.quality && Math.abs(s.quality - 1) > .04 ? `, qualité ${Math.round(s.quality * 100)} %` : ''}</p>`;
  if (w && d.weapon) { L.push(`<b>${n0(w[0])} à ${n0(w[1])}</b> dégâts ${DMG[d.weapon.dmgType ?? 'physique']}`, `Une attaque toutes les ${n1(d.weapon.interval)} s, portée ${n1(d.weapon.range)} m`); if (d.weapon.twoHanded) L.push('À deux mains'); if (d.weapon.ammo) L.push(`Munition : ${esc(g.content.items[d.weapon.ammo]?.name ?? '')}`); if (d.weapon.status) L.push(`${STATUS[d.weapon.status.id]} possible`); }
  if (d.tool) L.push(`${TOOL[d.tool.kind]}, puissance ${d.tool.power}`);
  if (d.use) {
    const u = d.use, f = (v: number | undefined, t: string) => v && L.push(`${v > 0 ? '+' : ''}${n0(v)} ${t}`);
    f(u.hunger, 'faim'); f(u.thirst, 'soif'); f(u.energy, 'énergie'); f(u.warmth, 'chaleur'); f(u.hp, 'vie'); f(u.mana, 'mana'); f(u.stamina, 'endurance'); f(u.xp, 'expérience');
    if (u.cure) L.push('Soigne : ' + u.cure.map(c => STATUS[c].toLowerCase()).join(', '));
    if (u.buff) L.push(`${esc(u.buff.name)} (${dur(u.buff.duration)}) : ${(Object.entries(u.buff.mods) as [ModKey, number][]).map(([k, v]) => modText(k, v)).join(', ')}`);
    if (u.learnRecipe) { const r = g.content.recipes.find(r => r.id === u.learnRecipe); if (r) L.push('Enseigne : ' + esc(g.content.items[r.out.id]?.name ?? '')); }
  }
  if (d.seed) { const c = g.content.crops[d.seed.crop]; if (c) L.push(`Pousse en ${n1(c.days)} jours : ${c.seasons.map(x => SEASON[x].toLowerCase()).join(', ')}`); }
  if (L.length) h += `<ul class="faits">${L.map(x => `<li>${x}</li>`).join('')}</ul>`;
  h += modsHtml(g.itemMods(s));
  if (d.equip?.reqLevel) h += `<p class="${g.state.player.level < d.equip.reqLevel ? 'neg' : 'sous'}">Niveau ${d.equip.reqLevel} requis</p>`;
  if (d.equip?.reqAttr) h += Object.entries(d.equip.reqAttr).map(([k, v]) => `<p class="${g.state.player.derived[k as ModKey] < v! ? 'neg' : 'sous'}">${MOD[k as ModKey]} ${v} ${k === 'spi' ? 'requis' : 'requise'}</p>`).join('');
  h += `<p>${esc(d.desc)}</p><p class="sous">Poids ${n1(d.weight * s.qty)}, valeur ${n0(d.value)}${d.durability ? `, solidité ${n0(s.dur ?? d.durability)}/${d.durability}` : ''}</p>` + extra;
  if (compare && d.equip) { const e = g.state.player.equip[d.equip.slot]; if (e && e !== s) h += `<div class="compare"><p class="sous">Porté actuellement</p>${itemHtml(g, e, '', false)}</div>`; }
  return h;
}
export function slotHtml(g: IGame, s: ItemStack | null | undefined, kind: string, i: number | string, o: { sel?: boolean; ghost?: string; price?: string } = {}): string {
  const d = s && g.content.items[s.id];
  return `<button class="slot ${s?.rarity ? 'r-' + s.rarity : ''} ${o.sel ? 'sel' : ''}" data-slot="${kind}" data-i="${i}" ${d ? `aria-label="${esc(g.itemName(s!))}, ${s!.qty}"` : `aria-label="${o.ghost ?? 'Case vide'}"`}>${d ? img(d.icon) + (s!.qty > 1 ? `<b>${s!.qty}</b>` : '') + (d.durability ? `<i class="dur"><i style="width:${Math.max(0, 100 * (s!.dur ?? d.durability) / d.durability)}%"></i></i>` : '') : o.ghost ? `<span>${o.ghost}</span>` : ''}${o.price ? `<em>${o.price}</em>` : ''}</button>`;
}
export const bar = (v: number, max: number, cls: string, label = '') => `<div class="barre ${cls}"><i style="width:${Math.max(0, Math.min(100, 100 * v / (max || 1)))}%"></i>${label ? `<span>${label}</span>` : ''}</div>`;
