/** Écrans des pièces trop faibles : vente groupée (Commerce), démantèlement et fonte (Artisanat), fusion (artisan, arsenal). Seuls appels au jeu : les méthodes d'IGame. */
import { RARITY } from '../core/rarity';
import { powersOf } from '../core/skills';
import { passes } from '../core/tri';
import type { FuseKeep, ItemStack, ModKey } from '../core/types';
import { App, SLOT, STATION, TOOL_SLOT, esc, img, itemHtml, modText, n0 } from './dom';

const N = 3 /* pièces par fusion */, LINE: Record<string, string> = { str: 'plaque', dex: 'cuir', int: 'tissu' }, PLUR: Record<string, string> = { tete: 'Têtes', torse: 'Torses', jambes: 'Jambes', pieds: 'Pieds', bouclier: 'Boucliers', anneau: 'Anneaux', amulette: 'Amulettes', dos: 'Sacs' };
type Row = { s: ItemStack; i: number; note?: string; off?: string | null /* pourquoi on ne peut pas la choisir */; end?: string };
export class Recycler {
  bulk = false /* vente groupée ouverte */; private pick: Set<ItemStack> | null = null /* null : choix d'office */; private keep: FuseKeep = {}; private made: ItemStack | null = null; private metal = '' /* lingot choisi à la fonte */;
  constructor(private app: App) {}
  reset() { this.bulk = false; this.pick = null; this.keep = {}; this.made = null; this.metal = ''; }
  /** Ouvre le démantèlement sur une seule pièce. */
  only(s: ItemStack) { this.reset(); this.pick = new Set([s]); }
  /** Ouvre la fonte sur un métal. */
  onlyMetal(id: string) { this.reset(); this.metal = id; }
  /** Où sont les pièces : les cases de l'arsenal (`npc` : moins son numéro), sinon le sac. */
  private bag(npc: number) { const g = this.app.game, st = npc < 0 ? g.state.map.structs.find(s => s.sid === -npc) : undefined; return st?.items && g.content.builds[st.def].arsenal ? st.items : g.state.player.inv; }
  /** Indices encore choisis : une pièce partie entre-temps disparaît du lot. */
  private chosen(inv = this.app.game.state.player.inv): number[] { return [...this.pick ?? []].map(s => inv.indexOf(s)).filter(i => i >= 0); }
  private about(s: ItemStack): string {
    const g = this.app.game, u = g.upgrade(s), m = Object.entries(s.mods ?? {}) as [ModKey, number][];
    return [`Puissance ${g.power(s).v}${u && !u.empty ? `, portée ${u.worn}` : ''}`, ...m.map(([k, v]) => modText(k, v)), ...powersOf(g.content, s).map(id => esc(g.content.powers[id]?.name ?? ''))].join(' · ');
  }
  private row(r: Row): string {
    const g = this.app.game, on = !r.off && !!this.pick?.has(r.s);
    return `<li><button role="checkbox" aria-checked="${on}" data-a="lot" data-i="${r.i}" class="${on ? 'sel' : ''} ${r.off ? 'non' : ''}" ${r.off ? 'disabled' : ''}><i class="coche"></i>${img(g.content.items[r.s.id].icon)}<span><b class="r-${r.s.rarity ?? 'commun'}">${esc(g.itemName(r.s))}</b><em>${this.about(r.s)}</em>${r.off || r.note ? `<em class="note">${esc(r.off || r.note!)}</em>` : ''}</span>${r.end ? `<small>${r.end}</small>` : ''}</button></li>`;
  }
  private rows(l: Row[]) { return `<ul class="liste lot">${l.map(r => this.row(r)).join('')}</ul>`; }

  /** Vente groupée : liste cochée d'office, prix de chaque pièce, total, puis confirmation. */
  weakCount(npc: number) { const g = this.app.game; return g.weakItems().filter(w => g.sellPrice(npc, g.state.player.inv[w.i]!) > 0).length; }
  sale(npc: number): string {
    const g = this.app.game, inv = g.state.player.inv, W = g.weakItems(), L = W.filter(w => g.sellPrice(npc, inv[w.i]!) > 0), other = W.length - L.length; this.pick ??= new Set(L.filter(w => !w.why).map(w => inv[w.i]!));
    const l = this.chosen().filter(i => L.some(w => w.i === i)), sum = l.reduce((n, i) => n + g.sellPrice(npc, inv[i]!) * inv[i]!.qty, 0);
    return `<div class="col def"><h3>Pièces plus faibles que ton équipement</h3>${L.length ? this.rows(L.map(w => ({ s: inv[w.i]!, i: w.i, note: w.why ? `Non cochée : ${w.why}` : '', end: `${n0(g.sellPrice(npc, inv[w.i]!))} d.` }))) : '<p class="sous">Rien de plus faible à vendre ici.</p>'}</div>
    <aside class="col def detail"><h3>${l.length} pièce${l.length > 1 ? 's' : ''} à vendre</h3><p>Total : <b>${n0(sum)} deniers</b></p><div class="rang agir"><button class="fort" data-a="lot-vendre" ${l.length ? '' : 'disabled'}>Vendre pour ${n0(sum)} deniers</button><button data-a="lot-fermer">Retour</button></div>${other ? `<p class="sous">${other} autre${other > 1 ? 's' : ''} pièce${other > 1 ? 's' : ''} faible${other > 1 ? 's' : ''} : ce marchand n'en veut pas.</p>` : ''}<p class="sous">La puissance est comparée à la pièce portée à la même place. Un objet protégé dans le Sac n'apparaît jamais ici.</p></aside>`;
  }

  /** Démantèlement : pièces faibles d'abord, cochées si l'atelier est là. */
  salvage(): string {
    const g = this.app.game, inv = g.state.player.inv, W = new Map(g.weakItems().map(w => [w.i, w.why])), L = inv.flatMap((s, i) => { if (!s || s.lock) return []; const d = g.content.items[s.id]; return (d.equip || d.tool) && d.cat !== 'quete' ? [{ s, i, f: g.salvageInfo(s) }] : []; });
    this.pick ??= new Set(L.filter(x => W.get(x.i) === null && !x.f.why).map(x => x.s));
    const ok = (x: typeof L[number]) => Number(!x.f.why) * 2 + Number(W.has(x.i)); L.sort((a, b) => ok(b) - ok(a) || g.itemScore(a.s) - g.itemScore(b.s)); const l = this.chosen().filter(i => L.some(x => x.i === i && !x.f.why)), y = g.salvageYield(l);
    return `<div class="col def"><h3>Pièces de ton sac</h3>${L.length ? this.rows(L.map(x => ({ s: x.s, i: x.i, off: x.f.why, note: W.get(x.i) ? `Non cochée : ${W.get(x.i)}` : W.has(x.i) ? '' : 'Pas plus faible que ce que tu portes', end: `${STATION[x.f.station]}${x.f.why ? '' : `<br>${Math.round(x.f.rate * 100)} %`}` }))) : '<p class="sous">Aucune pièce à démanteler dans ton sac.</p>'}</div>
    <aside class="col def detail"><h3>${l.length} pièce${l.length > 1 ? 's' : ''} à démanteler</h3>${y.length ? `<ul class="cout">${y.map(c => `<li>${img(g.content.items[c.id].icon)}${esc(g.content.items[c.id].name)}<b>${c.min === c.max ? c.min : `${c.min} à ${c.max}`}</b></li>`).join('')}</ul>` : '<p class="sous">Coche les pièces à démonter pour voir ce que tu récupères.</p>'}<div class="rang agir"><button class="fort" data-a="lot-demanteler" ${l.length ? '' : 'disabled'}>Démanteler</button><button data-a="lot-vider" ${l.length ? '' : 'disabled'}>Tout décocher</button></div><p class="sous">Les pièces sont détruites. Tu récupères de 20 à 50 % de leurs matériaux, selon ta pratique du métier et leur rareté, et toujours au moins un. Chaque pièce se démonte à l'atelier où elle se fabrique.</p></aside>`;
  }

  /** Pièces du sac en métal, sans les protégées. */
  private metalGear() { const g = this.app.game; return g.state.player.inv.flatMap((s, i) => { const f = s && !s.lock ? g.meltInfo(s) : null; return s && f?.metal ? [{ s, i, f }] : []; }); }
  metalCount(id: string) { return this.metalGear().filter(x => x.f.metal === id).length; }
  /** Fonte : un métal à la fois, pièces faibles cochées si le fourneau est là. */
  melting(): string {
    const g = this.app.game, C = g.content.items, all = this.metalGear(), W = new Map(g.weakItems().map(w => [w.i, w.why])), metals = [...new Set(all.map(x => x.f.metal!))].sort((a, b) => C[a].tier - C[b].tier || C[a].value - C[b].value);
    if (!metals.includes(this.metal)) this.metal = metals[0] ?? ''; const L = all.filter(x => x.f.metal === this.metal);
    this.pick ??= new Set(L.filter(x => W.get(x.i) === null && !x.f.why).map(x => x.s));
    const ok = (x: typeof L[number]) => Number(!x.f.why) * 2 + Number(W.has(x.i)); L.sort((a, b) => ok(b) - ok(a) || g.itemScore(a.s) - g.itemScore(b.s)); const l = this.chosen().filter(i => L.some(x => x.i === i && !x.f.why)), y = g.meltYield(l);
    return `<div class="col def">${metals.length ? `<div class="rang" role="group" aria-label="Métal à fondre">${metals.map(m => `<button class="puce ${m === this.metal ? 'sel' : ''}" data-a="metal" data-id="${m}" aria-pressed="${m === this.metal}">${esc(C[m].name)} (${all.filter(x => x.f.metal === m).length})</button>`).join('')}</div>${this.rows(L.map(x => ({ s: x.s, i: x.i, off: x.f.why, note: W.get(x.i) ? `Non cochée : ${W.get(x.i)}` : W.has(x.i) ? '' : 'Pas plus faible que ce que tu portes', end: x.f.why ? '' : `${Math.round(x.f.rate * 100)} %` })))}` : '<p class="sous">Aucune pièce en métal à fondre dans ton sac.</p>'}</div>
    <aside class="col def detail"><h3>${l.length} pièce${l.length > 1 ? 's' : ''} à fondre</h3>${y.length ? `<ul class="cout">${y.map(c => `<li>${img(C[c.id].icon)}${esc(C[c.id].name)}<b>${c.min === c.max ? c.min : `${c.min} à ${c.max}`}</b></li>`).join('')}</ul>` : '<p class="sous">Coche les pièces à fondre pour voir les lingots que tu récupères.</p>'}<div class="rang agir"><button class="fort" data-a="lot-fondre" ${l.length ? '' : 'disabled'}>Fondre</button><button data-a="lot-vider" ${l.length ? '' : 'disabled'}>Tout décocher</button></div><p class="sous">Les pièces sont détruites. Tu récupères de 40 à 70 % de leurs lingots, selon ta pratique de la forge et leur rareté. Bois, cuir et gemmes brûlent : pour en garder une part, démantèle.</p></aside>`;
  }

  private kind(k: string): string { const [a, b] = k.split(':'); if (a === 'outil') return `Outils, ${TOOL_SLOT[b as 'hache'].toLowerCase()}`; const f = a === 'arme' ? Object.values(this.app.game.content.weapons).find(f => f.shapes.includes(b as never)) : null; return f ? f.name : (PLUR[a] ?? SLOT[a as 'tete']) + (b ? `, ${LINE[b]}` : ''); }
  /** Fusion : trois pièces du même genre, aperçu chiffré, bonus à garder. À l'arsenal, `only` : filtre par type, et `tete` : ses boutons. */
  fusion(npc: number, only = '', tete = ''): string {
    const g = this.app.game, inv = this.bag(npc), mine = npc < 0; if (this.made && !inv.includes(this.made)) this.made = null; this.pick ??= new Set();
    const by = new Map<string, Row[]>(); let hidden = 0; inv.forEach((s, i) => { if (!s) return; const d = g.content.items[s.id]; if (!d.equip && !(mine && d.tool) || !mine && d.tool || d.cat === 'quete' || !passes(d, only)) return; const off = g.fuseRefusal(npc, s); if (off && !/Niveau|légendaire|protégé/.test(off)) { hidden++; return; } const k = g.fuseKind(s); by.set(k, [...(by.get(k) ?? []), { s, i, off }]); });
    const l = this.chosen(inv), cur = l.length ? g.fuseKind(inv[l[0]]!) : '', free = (r: Row[]) => r.filter(x => !x.off).length, G = [...by].sort((a, b) => Number(free(b[1]) >= N) - Number(free(a[1]) >= N) || a[0].localeCompare(b[0]));
    const list = G.map(([k, r]) => { const n = free(r); return `<h3>${esc(this.kind(k))} <span class="sous">${n >= N ? '' : `encore ${N - n} à trouver`}</span></h3>${this.rows(r.sort((a, b) => g.itemScore(a.s) - g.itemScore(b.s)).map(x => ({ ...x, off: x.off ?? (n < N ? `Il en faut ${N}` : cur && cur !== k ? 'Un autre genre est choisi' : l.length >= N && !this.pick!.has(x.s) ? 'Trois pièces sont déjà choisies' : null) })))}`; }).join('');
    return `<div class="col def">${tete}${list || `<p class="sous">${mine ? only ? 'Aucune pièce de ce genre dans l\'arsenal.' : 'L\'arsenal est vide : déposes-y des pièces, onglet Rangement.' : 'Aucune pièce de son métier dans ton sac.'}</p>`}${hidden ? `<p class="sous">${hidden} autre${hidden > 1 ? 's' : ''} pièce${hidden > 1 ? 's' : ''} : un artisan d'un autre métier peut s'en charger.</p>` : ''}</div><aside class="col def detail">${this.preview(npc, l)}</aside>`;
  }
  private preview(npc: number, l: number[]): string {
    const g = this.app.game, p = g.state.player, fuses = npc < 0 ? 'arsenal' : g.content.npcs[g.state.map.npcs[npc].def].fuses; if (this.made && !l.length) return `<p class="sous">Obtenu</p>${itemHtml(g, this.made)}<div class="rang agir"><button data-a="fondre-autre">Fondre d'autres pièces</button></div>`;
    const f = l.length === N ? g.fusePlan(npc, l, this.keep) : null; if (!f) return `<h3>${l.length} pièce${l.length > 1 ? 's' : ''} sur ${N}</h3><p>Choisis trois pièces du même genre : elles sont fondues en une seule, adaptée à ton niveau. La première choisie donne la forme, et avec elle la compétence de l'arme.</p><p class="sous">${fuses === 'arsenal' ? 'Il travaille tout ce que l\'arsenal garde, outils compris. La pièce obtenue reste dans l\'arsenal.' : fuses === 'forge' ? 'Il travaille les armes, boucliers, bijoux et armures de plaque.' : 'Il travaille le tissu, le cuir et les sacs.'}</p>`;
    const it = g.content.items[f.id], u = g.upgrade({ id: f.id, qty: 1, quality: f.quality }), low = f.rarities[0].min, rq = Object.entries(it.equip?.reqAttr ?? it.req?.attr ?? {}) as [ModKey, number][], miss = rq.filter(([k, n]) => p.derived[k as 'str'] < n);
    const own = powersOf(g.content, { id: f.id, qty: 1 }).map(id => esc(g.content.powers[id]?.name ?? '')), pct = f.rarities.map(r => Math.round(r.chance * 100)), chip = (label: string, k: FuseKeep) => `<button class="puce ${f.keep.mod === k.mod && f.keep.power === k.power ? 'sel' : ''}" data-a="garder" ${k.mod ? `data-k="${k.mod}"` : ''} ${k.power ? `data-id="${k.power}"` : ''}>${label}</button>`;
    return `<div class="rang">${img(it.icon)}<div><h3>${esc(it.name)}</h3><p class="sous">${it.tool ? 'Solidité neuve' : `Qualité ${Math.round(f.quality * 100)} %, ${f.eternel ? 'indestructible' : 'solidité neuve'}`}${own.length ? `. Compétence : ${own.join(', ')}` : ''}</p></div></div>
    <ul class="faits issues">${f.rarities.map((r, i) => `<li><b class="r-${r.rarity}">${RARITY[r.rarity].label}</b>${f.rarities.length > 1 ? ` <span class="sous">${pct[i]} % de chances</span>` : ''}<b class="puissance">Puissance ${r.min === r.max ? r.min : `${r.min} à ${r.max}`}</b></li>`).join('')}</ul>
    <p class="sous">Ta meilleure pièce donnée : ${f.best}.${u && !u.empty ? ` Portée à cette place : ${u.full}.${u.cap ? ' Ces puissances comptent toute l\'armure, plafond ignoré.' : ''}` : ''}</p>${low < f.best ? '<p class="neg">Le résultat peut être plus faible que ta meilleure pièce donnée.</p>' : ''}${miss.length ? `<p class="neg">Pour la porter : ${miss.map(([k, n]) => `${n} ${modText(k, 1).replace(/^\+1 /, '')}`).join(', ')}.</p>` : ''}
    ${f.mods.length || f.powers.length ? `<h3>Garder un bonus</h3><div class="rang">${chip('Au hasard', {})}${f.mods.map(m => chip(modText(m.mod, m.min) + (m.max !== m.min ? ` (${modText(m.mod, m.max).split(' ')[0]} en épique)` : ''), { mod: m.mod })).join('')}${f.powers.map(id => chip(esc(g.content.powers[id].name), { power: id })).join('')}</div>` : '<p class="sous">Ces pièces n\'ont pas de bonus à garder.</p>'}
    <div class="rang agir"><button class="fort" data-a="fondre" ${p.gold < f.cost ? 'disabled' : ''}>Fondre pour ${n0(f.cost)} deniers</button></div>${p.gold < f.cost ? `<p class="neg">Il te manque ${n0(f.cost - p.gold)} deniers.</p>` : ''}<p class="sous">Les trois pièces sont détruites. Les autres bonus sont tirés au sort.</p>`;
  }

  /** Renvoie faux si l'action n'est pas d'ici. */
  action(a: string, d: DOMStringMap, npc: number): boolean {
    const A = this.app, g = A.game;
    switch (a) {
      case 'lot-ouvrir': this.reset(); this.bulk = true; break; case 'lot-fermer': this.reset(); break; case 'lot-vider': this.pick = new Set(); break;
      case 'lot': { const s = this.bag(npc)[+d.i!]; if (!s) break; const P = this.pick ??= new Set(); if (!P.delete(s)) P.add(s); this.keep = {}; this.made = null; break; }
      case 'lot-vendre': { const ok = g.weakItems().map(w => w.i); if (A.act(g.sellMany(npc, this.chosen().filter(i => ok.includes(i) && g.sellPrice(npc, g.state.player.inv[i]!) > 0)))) this.reset(); break; }
      case 'lot-demanteler': if (A.act(g.salvage(this.chosen().filter(i => !g.salvageInfo(g.state.player.inv[i]!).why)))) this.pick = new Set(); break;
      case 'metal': this.onlyMetal(d.id!); break;
      case 'lot-fondre': { const ok = this.metalGear().filter(x => x.f.metal === this.metal && !x.f.why).map(x => x.i); if (A.act(g.melt(this.chosen().filter(i => ok.includes(i))))) this.pick = new Set(); break; }
      case 'garder': this.keep = d.k ? { mod: d.k as ModKey } : d.id ? { power: d.id } : {}; break;
      case 'fondre': { const r = g.fuse(npc, this.chosen(this.bag(npc)), this.keep); if (A.act(r)) { this.reset(); this.made = (r as { item?: ItemStack }).item ?? null; } break; }
      case 'fondre-autre': this.reset(); break; default: return false;
    }
    return true;
  }
}
