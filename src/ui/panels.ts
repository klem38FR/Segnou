import type { AttrKey, BuildCat, BuildDef, EquipSlot, ItemStack, ModKey, PanelId, ProfId, QuestDef, StationId } from '../core/types';
import { App, $, avail, esc, img, itemHtml, slotHtml, skillHtml, modsHtml, modText, bar, n0, n1, STATION, MOD, isPct, SLOT, CAT } from './dom';
import { drawMap, drawCharacter } from '../render';

const TITRE: Record<PanelId, string> = { inventaire: 'Sac', perso: 'Personnage', competences: 'Compétences', artisanat: 'Artisanat', construction: 'Construction', quetes: 'Quêtes', carte: 'Carte', coffre: 'Coffre', pnj: '', domaine: 'Domaine', menu: 'Menu' };
const BCAT: Record<BuildCat, string> = { survie: 'Survie', atelier: 'Ateliers', habitat: 'Habitat', production: 'Production', defense: 'Défense', decor: 'Décor' };
const SKIP: ModKey[] = ['dmgFlat', 'str', 'dex', 'int', 'vit', 'spi'];

/** Toutes les fenêtres. render() reconstruit le HTML du panneau ouvert ; les actions passent par data-a. */
export class Panels {
  root = $('#panneau'); cur: PanelId | null = null; id = -1; private dirty = false; private hold = 0 /* défilement en cours : on ne reconstruit pas */; private pressed = false; private tick = 0;
  private sel: { k: string; i: number | string } | null = null; private bcat: BuildCat = 'survie'; private bsel = ''; private station: StationId | 'tout' = 'tout'; private rsel = ''; private rq = ''; private qty = 1;
  private skill = ''; private tab = 'parler'; private topic = -1; private line = 0; private qsel = ''; private map = { x: 0, y: 0, z: 120 };
  constructor(private app: App) {
    const r = this.root;
    for (const t of ['wheel', 'touchmove']) r.addEventListener(t, () => { this.hold = performance.now() + 300; }, { passive: true });
    let from: EventTarget | null = null; r.addEventListener('pointerdown', e => { this.pressed = true; from = e.target; }); addEventListener('pointerup', () => setTimeout(() => { this.pressed = false; if (this.dirty) this.render(); }, 0)); addEventListener('pointercancel', () => { this.pressed = false; });
    r.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a]'); if (b && !(b as HTMLButtonElement).disabled && b.dataset.a !== 'panel') { this.action(b.dataset.a!, b.dataset); } else if (e.target === r && from === r) app.open(null); });
    r.addEventListener('change', e => { const t = e.target as HTMLInputElement | HTMLSelectElement; if (t.dataset.c) this.change(t.dataset.c, t); });
    r.addEventListener('input', e => { const t = e.target as HTMLInputElement; if (t.id === 'filtre') { this.rq = t.value; this.render(); } if (t.dataset.c === 'vol-musique' || t.dataset.c === 'vol-effets') this.change(t.dataset.c, t); });
    let drag: { x: number; y: number } | null = null;
    r.addEventListener('pointerdown', e => { if ((e.target as HTMLElement).id === 'grandecarte') drag = { x: e.clientX, y: e.clientY }; });
    addEventListener('pointermove', e => { if (!drag) return; const c = $('#grandecarte'); if (!c) return; const k = this.map.z / c.clientWidth; this.map.x -= (e.clientX - drag.x) * k; this.map.y -= (e.clientY - drag.y) * k; drag = { x: e.clientX, y: e.clientY }; this.drawBig(); });
    addEventListener('pointerup', () => { drag = null; });
    r.addEventListener('wheel', e => { if ((e.target as HTMLElement).id === 'grandecarte') { e.preventDefault(); this.zoomMap(e.deltaY > 0 ? 1.15 : 1 / 1.15); } }, { passive: false });
  }
  open(p: PanelId | null, id = -1, station?: StationId) {
    this.cur = p; this.id = id; this.sel = null; this.topic = -1; this.tab = 'parler'; this.qty = 1; this.root.hidden = !p;
    if (p === 'artisanat') { this.station = station ?? 'tout'; this.rsel = ''; }
    if (p === 'carte') { const q = this.app.game.state.player; this.map = { x: q.x, y: q.y, z: this.app.game.state.map.kind === 'grotte' ? 70 : 130 }; }
    if (p === 'pnj') this.line++;
    if (p) { this.render(true); $('.fenetre', this.root).focus({ preventScroll: true }); }
  }
  invalidate() { this.dirty = true; }
  update(dt: number) {
    if (!this.cur) return; this.tick += dt;
    if (this.cur === 'artisanat' && this.tick > .25) { this.tick = 0; const q = $('#file', this.root); if (q && !this.pressed) { const h = this.queue(); if (q.innerHTML !== h) q.innerHTML = h; } }
    if (this.cur === 'carte' && this.tick > .2) { this.tick = 0; this.drawBig(); }
    if (this.dirty && !this.pressed && performance.now() > this.hold && document.activeElement?.tagName !== 'SELECT') this.render();
  }
  select(k: string, i: number | string) { this.sel = { k, i }; this.qty = 1; this.render(); }

  render(fresh = false) {
    this.dirty = false; if (!this.cur) return;
    const sc = fresh ? [] : [...this.root.querySelectorAll<HTMLElement>('.def')].map(e => e.scrollTop), foc = (document.activeElement as HTMLElement | null)?.dataset?.a ? document.activeElement as HTMLElement : null, onWin = !!(document.activeElement as HTMLElement | null)?.classList.contains('fenetre'), typed = (document.activeElement as HTMLInputElement | null)?.id === 'filtre' ? (document.activeElement as HTMLInputElement).selectionStart ?? 0 : -1, fk = foc && this.root.contains(foc) ? JSON.stringify(foc.dataset) : '';
    const g = this.app.game, npc = this.cur === 'pnj' ? g.state.map.npcs[this.id] : null, body = this[this.cur]();
    const title = npc ? esc(g.content.npcs[npc.def].name) : this.cur === 'coffre' ? esc(g.content.builds[g.state.map.structs.find(s => s.sid === this.id)?.def ?? '']?.name ?? 'Coffre') : TITRE[this.cur];
    this.root.innerHTML = `<div class="fenetre p-${this.cur}" role="dialog" tabindex="-1" aria-label="${title}"><header><h2>${title}</h2>${npc ? `<p>${esc(g.content.npcs[npc.def].title)}</p>` : ''}<span class="or">${n0(g.state.player.gold)} deniers</span><button class="fermer" data-a="fermer" aria-label="Fermer">Fermer</button></header><div class="corps">${body}</div></div>`;
    this.root.querySelectorAll<HTMLElement>('.def').forEach((e, i) => { e.scrollTop = sc[i] ?? 0; });
    if (fk) for (const b of this.root.querySelectorAll<HTMLElement>('[data-a]')) if (JSON.stringify(b.dataset) === fk) { b.focus({ preventScroll: true }); break; }
    if (onWin) $('.fenetre', this.root).focus({ preventScroll: true });
    if (typed >= 0) { const f = $<HTMLInputElement>('#filtre', this.root); f?.focus({ preventScroll: true }); f?.setSelectionRange(typed, typed); }
    if (this.cur === 'carte') this.drawBig();
    if (this.cur === 'inventaire') this.doll('#poupee', 240);
    if (npc) { const c = $<HTMLCanvasElement>('#pnj-img', this.root); if (c) drawCharacter(c.getContext('2d')!, g.content.npcs[npc.def].look, 240, { dir: Math.PI / 2 }); }
  }
  private doll(s: string, z: number) { const g = this.app.game, p = g.state.player, c = $<HTMLCanvasElement>(s, this.root); if (c) drawCharacter(c.getContext('2d')!, p.look, z, { dir: Math.PI / 2, weapon: p.equip.arme ? g.content.items[p.equip.arme.id].icon : undefined }); }
  private grid(items: (ItemStack | null)[], kind: string) { return `<div class="grille">${items.map((s, i) => slotHtml(this.app.game, s, kind, i, { sel: this.sel?.k === kind && this.sel.i === i })).join('')}</div>`; }
  private cost(c: { id: string; qty: number }[], mul = 1) { const g = this.app.game; return `<ul class="cout">${c.map(x => { const h = avail(g, x.id); return `<li class="${h < x.qty * mul ? 'neg' : ''}">${img(g.content.items[x.id].icon)}<span>${esc(g.content.items[x.id].name)}</span><b>${n0(h)}/${x.qty * mul}</b></li>`; }).join('')}</ul>`; }
  stackAt(k: string, i: number | string): ItemStack | null {
    const g = this.app.game, p = g.state.player;
    if (k === 'inv') return p.inv[+i] ?? null; if (k === 'eq') return p.equip[i as EquipSlot] ?? null; if (k === 'shop') return g.shopStock(this.id)[+i] ?? null;
    if (k === 'box') return g.state.map.structs.find(s => s.sid === this.id)?.items?.[+i] ?? null; if (k === 'hot') { const id = p.hotbar[+i]; return id ? p.inv.find(s => s?.id === id) ?? { id, qty: 0 } : null; } return null;
  }
  private gauge() { const p = this.app.game.state.player; return bar(p.weight, p.derived.carry, p.weight > p.derived.carry ? 'charge trop' : 'charge', `Charge ${n1(p.weight)} / ${n0(p.derived.carry)}`); }

  private inventaire(): string {
    const g = this.app.game, p = g.state.player, s = this.sel ? this.stackAt(this.sel.k, this.sel.i) : null, d = s && g.content.items[s.id];
    let a = '';
    if (s && d && this.sel!.k === 'inv') a = [d.equip && b('equiper', 'Équiper', 'fort'), (d.use || d.seed) && !d.equip && b('utiliser', d.cat === 'nourriture' ? 'Consommer' : 'Utiliser', 'fort'), d.durability && (s.dur ?? d.durability) < d.durability && b('reparer', 'Réparer'), s.qty > 1 && b('diviser', 'Diviser'), b('jeter', 'Jeter')].filter(Boolean).join('');
    else if (s && this.sel!.k === 'eq') a = b('desequiper', 'Retirer', 'fort');
    const hot = d && this.sel!.k === 'inv' && (d.tool || d.weapon || d.use || d.seed || d.light) ? `<p class="sous">Barre rapide</p><div class="rang">${p.hotbar.map((h, i) => `<button class="puce ${h === s!.id ? 'sel' : ''}" data-a="hot" data-i="${i}">${i + 1}</button>`).join('')}</div>` : '';
    return `<div class="col equipement"><canvas id="poupee" width="240" height="240"></canvas><div class="grille eq">${(Object.keys(SLOT) as EquipSlot[]).map(k => slotHtml(g, p.equip[k], 'eq', k, { ghost: SLOT[k], sel: this.sel?.k === 'eq' && this.sel.i === k })).join('')}</div></div>
    <div class="col def">${this.gauge()}${this.grid(p.inv, 'inv')}<div class="rang"><button data-a="trier">Trier</button></div><p class="sous">Glisse un objet pour le déplacer, ou vers la barre rapide. Double-clic pour l'équiper ou l'utiliser.</p></div>
    <aside class="col def detail">${s ? itemHtml(g, s, '', true) + `<div class="rang">${a}</div>${hot}` : '<p class="sous">Choisis un objet pour voir ses propriétés.</p>'}</aside>`;
  }
  private coffre(): string {
    const g = this.app.game, st = g.state.map.structs.find(s => s.sid === this.id); if (!st?.items) return '<p>Ce coffre a disparu.</p>';
    return `<div class="col def"><h3>Dedans</h3>${this.grid(st.items, 'box')}<div class="rang"><button data-a="tout-prendre">Tout prendre</button></div></div><div class="col def"><h3>Ton sac</h3>${this.gauge()}${this.grid(g.state.player.inv, 'inv')}<div class="rang"><button data-a="tout-ranger">Ranger les ressources</button></div><p class="sous">Clique un objet pour le transférer.</p></div>`;
  }
  private perso(): string {
    const g = this.app.game, p = g.state.player, d = p.derived, c = g.content.classes[p.cls], A: [AttrKey, string][] = [['str', 'Mêlée et charge portée'], ['dex', 'Tir, critique et vitesse'], ['int', 'Sorts et mana'], ['vit', 'Vie et endurance'], ['spi', 'Régénération et résistances']];
    const keys = (Object.keys(MOD) as ModKey[]).filter(k => !SKIP.includes(k) && d[k]);
    return `<div class="col def"><h3>${esc(p.name)}</h3><p>${esc(c.name)} de niveau ${p.level}, ${esc(g.content.ranks[p.rank]?.title ?? '')}</p>${bar(p.xp, p.xpNext, 'xpb', `${n0(p.xp)} / ${n0(p.xpNext)} expérience`)}
      <h3>Attributs ${p.attrPoints ? `<em class="pts">${p.attrPoints} à répartir</em>` : ''}</h3><ul class="attributs">${A.map(([k, t]) => `<li><div><b>${MOD[k]}</b><span>${t}</span></div><strong>${n0(d[k])}</strong><button data-a="attr" data-k="${k}" ${p.attrPoints ? '' : 'disabled'} aria-label="Augmenter ${MOD[k]}">+</button></li>`).join('')}</ul></div>
    <div class="col def"><h3>Combat et corps</h3><dl><dt>Dégâts par coup</dt><dd>${n0(d.minDmg)} à ${n0(d.maxDmg)}</dd><dt>Attaques par seconde</dt><dd>${n1(1 / d.atkInterval)}</dd><dt>Vitesse</dt><dd>${n1(d.moveSpeed)} m/s</dd>${keys.map(k => `<dt>${MOD[k]}</dt><dd>${n1(d[k])}${isPct(k) ? ' %' : ''}</dd>`).join('')}</dl><p class="sous">${n0(p.kills)} ennemi${p.kills > 1 ? 's' : ''} vaincu${p.kills > 1 ? 's' : ''}, ${p.deaths} mort${p.deaths > 1 ? 's' : ''}</p></div>
    <div class="col def"><h3>Pratiques</h3><p class="sous">Elles montent à l'usage, ou contre paiement chez un maître.</p><ul class="pratiques">${Object.values(g.content.profs).map(f => { const v = p.profs[f.id]; return `<li title="${esc(f.desc)} Par niveau : ${(Object.entries(f.perLevel) as [ModKey, number][]).map(([k, x]) => modText(k, x)).join(', ')}">${img(f.icon)}<span>${esc(f.name)}</span><b>${v.level}</b>${bar(v.xp, v.next, 'fine')}</li>`; }).join('')}</ul></div>`;
  }
  private competences(): string {
    const g = this.app.game, p = g.state.player, L = Object.values(g.content.skills).filter(s => s.cls === p.cls), s = g.content.skills[this.skill], rk = s ? p.skills[s.id] ?? 0 : 0, X = (c: number) => 16.66 + c * 33.33, Y = (r: number) => 10 + r * 20, can = s ? g.canLearn(s.id) : null;
    return `<div class="col def arbre-c"><p>${p.skillPoints ? `<em class="pts">${p.skillPoints} point${p.skillPoints > 1 ? 's' : ''} de compétence</em>` : 'Un point de compétence à chaque niveau.'}</p><div class="arbre"><svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true">${L.flatMap(k => (k.requires ?? []).map(r => { const q = g.content.skills[r]; return `<line x1="${X(q.col)}" y1="${Y(q.row)}" x2="${X(k.col)}" y2="${Y(k.row)}" class="${p.skills[r] ? 'on' : ''}"/>`; })).join('')}</svg>${L.map(k => { const r = p.skills[k.id] ?? 0; return `<button class="noeud ${k.kind} ${r ? 'on' : ''} ${g.canLearn(k.id).ok ? 'dispo' : ''} ${this.skill === k.id ? 'sel' : ''}" style="left:${X(k.col)}%;top:${Y(k.row)}%" data-a="don" data-id="${k.id}" aria-label="${esc(k.name)}, rang ${r} sur ${k.maxRank}">${img(k.icon)}<b>${r}/${k.maxRank}</b></button>`; }).join('')}</div></div>
    <aside class="col def detail">${s ? skillHtml(s, rk) + (p.level < s.reqLevel ? `<p class="neg">Niveau ${s.reqLevel} requis</p>` : '') + `<div class="rang"><button class="fort" data-a="apprendre" ${can!.ok ? '' : 'disabled'}>${rk ? 'Améliorer' : 'Apprendre'}</button></div>${!can!.ok && rk < s.maxRank ? `<p class="sous">${esc(can!.msg ?? '')}</p>` : ''}` + (s.kind === 'actif' && rk ? `<p class="sous">Placer dans la barre</p><div class="rang">${['Clic droit', 'R', 'F', 'X'].map((l, i) => `<button class="puce ${p.skillbar[i] === s.id ? 'sel' : ''}" data-a="placer" data-i="${i}">${l}</button>`).join('')}</div>` : '') : '<p class="sous">Choisis une compétence dans l\'arbre. Les ronds sont actifs, les carrés passifs.</p>'}</aside>`;
  }
  private queue(): string {
    const g = this.app.game, near = g.state.map.structs.filter(s => s.queue?.length), row = (j: { recipe: string; qty: number; t: number; total: number }, i: number) => { const r = g.content.recipes.find(r => r.id === j.recipe); if (!r) return ''; const it = g.content.items[r.out.id]; return `<li>${img(it.icon)}<span>${esc(it.name)} x${j.qty}</span>${bar(j.t, j.total, 'fine')}<button data-a="annuler" data-i="${i}">Annuler</button></li>`; };
    const h = [...g.state.handCraft, ...near.flatMap(s => s.queue!)].map(row).join('');
    return h ? `<h3>En cours</h3><ul class="file">${h}</ul>` : '';
  }
  private artisanat(): string {
    const g = this.app.game, p = g.state.player, near = g.nearbyStations(), known = g.content.recipes.filter(r => r.known || p.recipes.includes(r.id)), q = this.rq.trim().toLowerCase();
    const L = known.filter(r => (this.station === 'tout' ? true : r.station === this.station) && (!q || g.content.items[r.out.id].name.toLowerCase().includes(q))).map(r => ({ r, ok: g.canCraft(r.id).ok, near: near.includes(r.station) })).sort((a, b) => Number(b.ok) - Number(a.ok) || Number(b.near) - Number(a.near) || g.content.items[a.r.out.id].tier - g.content.items[b.r.out.id].tier);
    const cur = L.find(x => x.r.id === this.rsel) ?? L[0], tabs: (StationId | 'tout')[] = ['tout', ...(Object.keys(STATION) as StationId[])];
    let det = '<p class="sous">Aucune recette ici.</p>';
    if (cur) { const r = cur.r, it = g.content.items[r.out.id], c = g.canCraft(r.id), max = Math.max(1, Math.min(...r.in.map(x => Math.floor(avail(g, x.id) / x.qty)), 20)); this.qty = Math.min(this.qty, max);
      det = itemHtml(g, { id: it.id, qty: r.out.qty }) + `<p class="${cur.near ? 'sous' : 'neg'}">${STATION[r.station]}, ${n1(r.time)} s${r.out.qty > 1 ? `, produit ${r.out.qty}` : ''}</p>${r.prof && r.profLevel ? `<p class="${p.profs[r.prof].level < r.profLevel ? 'neg' : 'sous'}">${g.content.profs[r.prof].name} niveau ${r.profLevel}</p>` : ''}${this.cost(r.in, this.qty)}<div class="rang"><button data-a="moins" aria-label="Moins">-</button><b class="qte">${this.qty}</b><button data-a="plus" data-max="${max}" aria-label="Plus">+</button><button data-a="qmax" data-max="${max}">Max</button><button class="fort" data-a="fabriquer" data-id="${r.id}" ${c.ok ? '' : 'disabled'}>Fabriquer</button></div>${c.ok ? '' : c.reasons.map(x => `<p class="neg">${esc(x)}</p>`).join('')}`; }
    return `<div class="onglets">${tabs.map(t => `<button class="puce ${this.station === t ? 'sel' : ''} ${t !== 'tout' && !near.includes(t) ? 'loin' : ''}" data-a="station" data-id="${t}">${t === 'tout' ? 'Tout' : STATION[t]}</button>`).join('')}</div>
    <div class="col def"><input id="filtre" type="search" placeholder="Chercher un objet" aria-label="Chercher un objet" value="${esc(this.rq)}"><ul class="liste">${L.map(x => { const it = g.content.items[x.r.out.id]; return `<li><button data-a="recette" data-id="${x.r.id}" class="${x.r === cur?.r ? 'sel' : ''} ${x.ok ? '' : 'non'}">${img(it.icon)}<span>${esc(it.name)}</span><small>${x.near ? '' : STATION[x.r.station]}</small></button></li>`; }).join('')}</ul></div>
    <aside class="col def detail">${det}<div id="file">${this.queue()}</div></aside>`;
  }
  private construction(): string {
    const g = this.app.game, p = g.state.player, L = Object.values(g.content.builds).filter(x => x.cat === this.bcat), d = L.find(x => x.id === this.bsel) ?? L[0], lock = (x: BuildDef) => (x.reqLevel ?? 0) > p.level || (x.reqRank ?? 0) > p.rank, aff = (x: BuildDef) => x.cost.every(c => avail(g, c.id) >= c.qty);
    const F = d ? [`${d.w} x ${d.h} m`, `Solidité ${d.hp}`, d.storage && `${d.storage} cases de stockage`, d.beds && `${d.beds} lit${d.beds > 1 ? 's' : ''}`, d.heat && 'Réchauffe les environs', d.light && 'Éclaire la nuit', d.water && "Donne de l'eau", d.station && `Atelier : ${STATION[d.station]}`, d.tower && `Tire à ${d.tower.range} m`, d.spikes && `Blesse les assaillants (${d.spikes.dmg})`, d.job && `Métier : ${d.job.name}, chaque jour ${d.job.perDay.map(c => c.qty + ' ' + g.content.items[c.id].name.toLowerCase()).join(', ')}${d.job.needs?.length ? ` contre ${d.job.needs.map(c => c.qty + ' ' + g.content.items[c.id].name.toLowerCase()).join(', ')}` : ''}`, d.prestige && `+${d.prestige} prestige`].filter(Boolean) : [];
    return `<div class="onglets">${(Object.keys(BCAT) as BuildCat[]).map(c => `<button class="puce ${c === this.bcat ? 'sel' : ''}" data-a="bcat" data-id="${c}">${BCAT[c]}</button>`).join('')}<button data-a="outil" data-id="reparer">Réparer</button><button data-a="outil" data-id="demolir">Démolir</button></div>
    <div class="col def"><ul class="liste">${L.map(x => `<li><button data-a="plan" data-id="${x.id}" class="${x === d ? 'sel' : ''} ${lock(x) || !aff(x) ? 'non' : ''}">${img(x.icon)}<span>${esc(x.name)}</span><small>${(x.reqRank ?? 0) > p.rank ? esc(g.content.ranks[x.reqRank!]?.title ?? '') : (x.reqLevel ?? 0) > p.level ? 'Niveau ' + x.reqLevel : ''}</small></button></li>`).join('')}</ul></div>
    <aside class="col def detail">${d ? `<h3>${esc(d.name)}</h3><p>${esc(d.desc)}</p><ul class="faits">${F.map(x => `<li>${x}</li>`).join('')}</ul>${this.cost(d.cost)}${lock(d) ? `<p class="neg">${(d.reqRank ?? 0) > p.rank ? 'Rang requis : ' + esc(g.content.ranks[d.reqRank!]?.title ?? '') : 'Niveau ' + d.reqLevel + ' requis'}</p>` : ''}<div class="rang"><button class="fort" data-a="poser" data-id="${d.id}" ${lock(d) || !aff(d) ? 'disabled' : ''}>Choisir l'emplacement</button></div>` : ''}</aside>`;
  }
  private rewards(D: QuestDef) { const g = this.app.game, r = D.rewards; return `<ul class="faits recomp"><li>${n0(r.xp)} expérience</li>${r.gold ? `<li>${n0(r.gold)} deniers</li>` : ''}${(r.items ?? []).map(i => `<li>${img(g.content.items[i.id].icon)} ${esc(g.content.items[i.id].name)}${i.qty > 1 ? ' x' + i.qty : ''}</li>`).join('')}${r.unique ? `<li class="r-unique">${esc(g.content.uniques[r.unique].name)}</li>` : ''}${r.recipe ? `<li>Recette : ${esc(g.content.items[g.content.recipes.find(x => x.id === r.recipe)?.out.id ?? '']?.name ?? '')}</li>` : ''}</ul>`; }
  private objs(D: QuestDef, counts?: number[]) { return `<ul class="objectifs">${D.objectives.map((o, i) => { const m = 'qty' in o ? o.qty : 1, c = Math.min(m, counts?.[i] ?? 0); return `<li class="${c >= m ? 'fait' : ''}">${esc(o.text)}${m > 1 ? ` <b>${c}/${m}</b>` : ''}</li>`; }).join('')}</ul>`; }
  private quetes(): string {
    const g = this.app.game, Q = Object.values(g.state.quests), act = Q.filter(q => q.status !== 'finie'), fin = Q.filter(q => q.status === 'finie'), cur = Q.find(q => q.id === this.qsel) ?? act[0] ?? fin[0], D = cur && g.questDef(cur.id);
    const li = (q: typeof Q[number]) => { const d = g.questDef(q.id); return d ? `<li><button data-a="quete" data-id="${esc(q.id)}" class="${q === cur ? 'sel' : ''}"><span>${esc(d.name)}</span><small>${q.status === 'prete' ? 'À rendre' : d.kind === 'principale' ? 'Principale' : ''}</small></button></li>` : ''; };
    return `<div class="col def"><h3>En cours</h3><ul class="liste">${act.map(li).join('') || '<li class="sous">Aucune quête. Les comptoirs et les villes en proposent.</li>'}</ul>${fin.length ? `<h3>Accomplies</h3><ul class="liste">${fin.map(li).join('')}</ul>` : ''}</div>
    <aside class="col def detail">${D ? `<h3>${esc(D.name)}</h3><p>${esc(cur!.status === 'finie' ? D.outro : D.progress || D.intro)}</p>${this.objs(D, cur!.status === 'finie' ? D.objectives.map(() => 1e9) : cur!.counts)}<h3>Récompense</h3>${this.rewards(D)}${cur!.status === 'prete' ? `<p><b>Va voir ${esc(g.content.npcs[D.turnIn ?? D.giver]?.name ?? 'le commanditaire')}.</b></p>` : ''}${cur!.status !== 'finie' && D.kind !== 'principale' ? '<div class="rang"><button data-a="abandon" data-id="' + esc(cur!.id) + '">Abandonner</button></div>' : ''}` : ''}</aside>`;
  }
  private carte(): string { return `<div class="col carte-c"><canvas id="grandecarte"></canvas><div class="rang"><button data-a="zoom" data-id="-">Rapprocher</button><button data-a="zoom" data-id="+">Éloigner</button><button data-a="recentrer">Me retrouver</button></div></div>`; }
  private zoomMap(f: number) { this.map.z = Math.max(30, Math.min(300, this.map.z * f)); this.drawBig(); }
  private drawBig() { const c = $<HTMLCanvasElement>('#grandecarte', this.root); if (!c?.clientWidth) return; const q = Math.min(2, devicePixelRatio || 1), w = Math.round(c.clientWidth * q), h = Math.round(c.clientHeight * q); if (c.width !== w || c.height !== h) { c.width = w; c.height = h; } drawMap(c, this.app.game, { cx: this.map.x, cy: this.map.y, tilesAcross: this.map.z, markers: true }); }

  private pnj(): string {
    const g = this.app.game, N = g.state.map.npcs[this.id]; if (!N) return ''; const d = g.content.npcs[N.def], Q = g.questsAt(this.id), p = g.state.player, tr = d.travel ? g.travelOptions(this.id) : [];
    const T: [string, string][] = [['parler', 'Parler']]; const nq = Q.ready.length + Q.offer.length; if (nq + Q.active.length || d.board) T.push(['quetes', d.board ? 'Annonces' : 'Quêtes']); if (d.shop) T.push(['boutique', 'Commerce']); if (d.trains?.length) T.push(['cours', 'Entraînement']); if (d.travel) T.push(['route', 'Voyager']);
    const rep = p.rep[N.settlement] ?? 0; let c = '';
    if (this.tab === 'parler') {
      const txt = this.topic >= 0 ? d.topics![this.topic].text : d.greeting[this.line % d.greeting.length];
      c = `<blockquote>${esc(txt)}</blockquote><div class="repliques">${nq ? `<button class="fort" data-a="onglet" data-id="quetes">${Q.ready.length ? "C'est fait, voilà ce que tu m'avais demandé." : 'Tu as du travail pour moi ?'}</button>` : ''}${d.shop ? '<button data-a="onglet" data-id="boutique">Montre-moi ta marchandise.</button>' : ''}${d.trains?.length ? '<button data-a="onglet" data-id="cours">Apprends-moi ton métier.</button>' : ''}${d.travel ? '<button data-a="onglet" data-id="route">Où mènent tes routes ?</button>' : ''}${d.inn ? `<button data-a="auberge">Une paillasse pour la nuit (${d.inn.price} deniers)</button>` : ''}${d.recruits ? `<button data-a="recruter">J'ai besoin de bras sur mon domaine (${n0(g.recruitPrice())} deniers)</button>` : ''}${d.respec ? `<button data-a="oublier">Aide-moi à tout réapprendre (${n0(d.respec.price)} deniers)</button>` : ''}${(d.topics ?? []).map((t, i) => `<button data-a="sujet" data-i="${i}" class="${this.topic === i ? 'sel' : ''}">${esc(t.label)}</button>`).join('')}<button data-a="fermer">Au revoir.</button></div>`;
    } else if (this.tab === 'quetes') {
      const card = (D: QuestDef, m: 'offer' | 'active' | 'ready') => `<article class="contrat ${m}"><h3>${esc(D.name)}</h3><p>${esc(m === 'offer' ? D.intro : m === 'ready' ? D.outro : D.progress)}</p>${this.objs(D, m === 'offer' ? undefined : m === 'ready' ? D.objectives.map(() => 1e9) : g.state.quests[D.id]?.counts)}${this.rewards(D)}${m === 'active' ? '<p class="sous">En cours</p>' : `<button class="fort" data-a="${m === 'offer' ? 'accepter' : 'rendre'}" data-id="${esc(D.id)}">${m === 'offer' ? 'Accepter' : 'Terminer la quête'}</button>`}</article>`;
      c = [...Q.ready.map(q => card(q, 'ready')), ...Q.offer.map(q => card(q, 'offer')), ...Q.active.map(q => card(q, 'active'))].join('') || '<p class="sous">Rien pour l\'instant. Repasse plus tard.</p>';
    } else if (this.tab === 'boutique') {
      const S = g.shopStock(this.id), k = this.sel?.k, s = k ? this.stackAt(k, this.sel!.i) : null, buy = k === 'shop', pr = s ? buy ? g.buyPrice(this.id, s) : g.sellPrice(this.id, s) : 0, can = s && (buy || d.shop!.buys.includes(g.content.items[s.id].cat)), q = [1, 5, s?.qty ?? 0].filter((v, i, a) => v > 0 && v <= (s?.qty ?? 0) && a.indexOf(v) === i);
      return `<div class="onglets">${T.map(([t, l]) => `<button class="puce ${this.tab === t ? 'sel' : ''}" data-a="onglet" data-id="${t}">${l}</button>`).join('')}</div><div class="col def"><h3>À vendre</h3><div class="grille">${S.map((s, i) => slotHtml(g, s, 'shop', i, { sel: buy && this.sel!.i === i, price: n0(g.buyPrice(this.id, s)) })).join('')}</div><h3>Ton sac</h3><p class="sous">Achète : ${d.shop!.buys.map(x => CAT[x].toLowerCase()).join(', ')}.</p>${this.grid(p.inv, 'inv')}</div>
      <aside class="col def detail">${s ? itemHtml(g, s) + (can ? `<p><b>${n0(pr)} deniers</b> l'unité</p><div class="rang">${q.map(v => `<button class="${v === 1 ? 'fort' : ''}" data-a="${buy ? 'acheter' : 'vendre'}" data-q="${v}" ${buy && pr * v > p.gold ? 'disabled' : ''}>${buy ? 'Acheter' : 'Vendre'} ${v}</button>`).join('')}</div>` : '<p class="neg">Ce marchand n\'en veut pas.</p>') : '<p class="sous">Choisis un objet à acheter ou à vendre.</p>'}</aside>`;
    } else if (this.tab === 'cours') c = `<p>Un maître enseigne jusqu'à une limite. Au-delà, seule la pratique fait progresser.</p><ul class="cours">${d.trains!.map(t => { const f = g.content.profs[t.prof], pr = g.trainPrice(this.id, t.prof); return `<li>${img(f.icon)}<div><b>${esc(f.name)}</b><span>niveau ${p.profs[t.prof].level}, enseigné jusqu'à ${t.max}</span></div>${pr === null ? '<span class="sous">Rien de plus à apprendre</span>' : `<button class="fort" data-a="former" data-id="${t.prof}" ${pr > p.gold ? 'disabled' : ''}>${n0(pr)} deniers</button>`}</li>`; }).join('')}</ul>`;
    else if (this.tab === 'route') c = tr.length ? `<ul class="cours">${tr.map(o => `<li><div><b>${esc(o.name)}</b></div><button class="fort" data-a="partir" data-id="${esc(o.id)}" ${o.price > p.gold ? 'disabled' : ''}>${n0(o.price)} deniers</button></li>`).join('')}</ul>` : '<p class="sous">Le roulier ne va que là où tu es déjà allé à pied.</p>';
    return `<div class="onglets">${T.map(([t, l]) => `<button class="puce ${this.tab === t ? 'sel' : ''}" data-a="onglet" data-id="${t}">${l}</button>`).join('')}</div><div class="col portrait"><canvas id="pnj-img" width="240" height="240"></canvas><p class="sous">Réputation ici : ${n0(rep)}</p></div><div class="col def large">${c}</div>`;
  }
  private domaine(): string {
    const g = this.app.game, p = g.state.player, W = g.state.world, r = g.content.ranks[p.rank], nx = g.nextRank(), beds = W.structs.reduce((a, s) => a + (g.content.builds[s.def]?.beds ?? 0), 0), jobs = W.structs.filter(s => g.content.builds[s.def]?.job), need = (l: string, a: number, b: number) => b ? `<li class="${a >= b ? 'fait' : ''}">${l} <b>${n0(a)}/${n0(b)}</b></li>` : '';
    const can = g.canRankUp();
    return `<div class="col def"><p class="rang-t">${esc(r?.title ?? '')}</p><p>${esc(r?.desc ?? '')}</p>${modsHtml(r?.mods)}<p>Prestige ${n0(g.prestige())}, ${W.villagers.length} villageois sur ${r?.villagerCap ?? 0} possible${(r?.villagerCap ?? 0) > 1 ? 's' : ''}, ${beds} lit${beds > 1 ? 's' : ''}.</p>
    ${nx ? `<h3>Devenir ${esc(nx.title)}</h3><ul class="objectifs">${need('Prestige', g.prestige(), nx.needs.prestige)}${need('Niveau', p.level, nx.needs.level)}${need('Villageois', W.villagers.length, nx.needs.villagers)}${nx.needs.quest ? `<li class="${g.state.quests[nx.needs.quest]?.status === 'finie' ? 'fait' : ''}">Quête : ${esc(g.content.quests[nx.needs.quest]?.name ?? '')}</li>` : ''}</ul><div class="rang"><button class="fort" data-a="rang" ${can.ok ? '' : 'disabled'}>Prendre ce rang</button></div>` : '<p><b>Tu as atteint le plus haut rang.</b></p>'}<p class="sous">Le prestige vient de tes constructions. Il attire aussi les raids.</p></div>
    <div class="col def large"><h3>Villageois</h3>${W.villagers.length ? `<ul class="villageois">${W.villagers.map(v => `<li><div><b>${esc(v.name)}</b><span>humeur ${n0(v.mood)} %</span>${bar(v.mood, 100, v.mood < 30 ? 'fine trop' : 'fine')}</div><select data-c="metier" data-id="${v.id}" aria-label="Métier de ${esc(v.name)}"><option value="">Sans tâche</option>${jobs.map(s => { const o = W.villagers.find(q => q.job === s.sid && q !== v); return `<option value="${s.sid}" ${v.job === s.sid ? 'selected' : ''} ${o ? 'disabled' : ''}>${esc(g.content.builds[s.def].job!.name)} (${esc(g.content.builds[s.def].name)})${o ? ', occupé' : ''}</option>`; }).join('')}</select><button data-a="renvoyer" data-id="${v.id}">Renvoyer</button></li>`).join('')}</ul><p class="sous">Garde de la nourriture dans tes coffres : ils s'y servent chaque jour, et y déposent leur production.</p>` : '<p>Personne ne vit encore ici. Construis un lit libre, puis cherche un recruteur dans une ville ou un comptoir.</p>'}
    ${jobs.length ? '' : '<p class="sous">Les bâtiments de production donnent un métier à tes villageois.</p>'}</div>`;
  }
  private menu(): string {
    const o = this.app.options, K = [['ZQSD, WASD ou flèches', 'Se déplacer'], ['Souris, clic gauche', 'Viser, frapper, récolter'], ['Clic droit, R, F, X', 'Compétences'], ['E', 'Interagir, boire, ramasser'], ['1 à 6', 'Barre rapide'], ['Maj', 'Courir'], ['C ou Ctrl', 'Se garder'], ['V ou Alt', 'Esquiver'], ['Espace', 'Pause active : prépare une compétence ou un objet, il part à la reprise'], ['Molette', 'Zoom'], ['T', 'Attendre une heure']];
    return `<div class="col def"><div class="empile"><button class="fort" data-a="fermer">Reprendre</button><button data-a="sauver">Sauvegarder</button><button data-a="exporter">Copier la sauvegarde</button><button data-a="quitter">Revenir au titre</button></div><textarea id="exp" hidden readonly aria-label="Texte de sauvegarde"></textarea><p class="sous">La partie se sauvegarde seule chaque minute dans ce navigateur. Copie le texte pour la garder ailleurs.</p>
    <h3>Réglages</h3><label class="regle">Musique<input type="range" min="0" max="100" value="${o.musique * 100}" data-c="vol-musique"></label><label class="regle">Effets<input type="range" min="0" max="100" value="${o.effets * 100}" data-c="vol-effets"></label><label class="regle">Mettre en pause dans les fenêtres<input type="checkbox" data-c="pause" ${o.pauseAuto ? 'checked' : ''}></label></div>
    <div class="col def"><h3>Commandes</h3><dl class="touches">${K.map(([a, b]) => `<dt>${a}</dt><dd>${b}</dd>`).join('')}</dl></div><div class="col def"><h3>Bon à savoir</h3><ul class="astuces">${this.app.game.content.tips.map(t => `<li>${esc(t)}</li>`).join('')}</ul></div>`;
  }

  private change(c: string, t: HTMLInputElement | HTMLSelectElement) {
    const a = this.app, o = a.options;
    if (c === 'metier') { a.act(a.game.assignVillager(+t.dataset.id!, t.value ? +t.value : null)); t.blur(); this.render(); }
    if (c === 'vol-musique') { o.musique = +t.value / 100; a.audio.setVolume('musique', o.musique); a.saveOptions(); } if (c === 'vol-effets') { o.effets = +t.value / 100; a.audio.setVolume('effets', o.effets); a.saveOptions(); }
    if (c === 'pause') { o.pauseAuto = (t as HTMLInputElement).checked; a.saveOptions(); }
  }
  /** Double-clic ou clic avec Maj sur une case. */
  quick(k: string, i: number | string) {
    const a = this.app, g = a.game, s = this.stackAt(k, i); if (!s) return; const d = g.content.items[s.id];
    if (this.cur === 'pnj') return; if (k === 'eq') a.act(g.unequip(i as EquipSlot)); else if (k === 'inv') a.act(d.equip ? g.equipItem(+i) : g.useItem(+i)); this.sel = null; this.render();
  }
  slotClick(k: string, i: number | string) {
    const a = this.app, g = a.game;
    if (this.cur === 'coffre') { if (k === 'inv') a.act(g.transfer(this.id, 'versCoffre', +i)); else if (k === 'box') a.act(g.transfer(this.id, 'versSac', +i)); this.render(); return; }
    this.select(k, i);
  }
  private action(a: string, d: DOMStringMap) {
    const A = this.app, g = A.game, i = this.sel ? +this.sel.i : -1, id = d.id ?? ''; A.audio.play('click');
    switch (a) {
      case 'fermer': A.open(null); return;
      case 'equiper': if (A.act(g.equipItem(i))) this.sel = null; break; case 'utiliser': A.act(g.useItem(i)); if (!g.state.player.inv[i]) this.sel = null; break; case 'reparer': A.act(g.repairItem(i)); break; case 'diviser': A.act(g.splitItem(i)); break; case 'jeter': A.act(g.dropItem(i)); this.sel = null; break;
      case 'desequiper': if (A.act(g.unequip(this.sel!.i as EquipSlot))) this.sel = null; break; case 'trier': g.sortInv(); this.sel = null; break;
      case 'hot': { const s = g.state.player.inv[i]; if (s) g.setHotbar(+d.i!, g.state.player.hotbar[+d.i!] === s.id ? null : s.id); break; }
      case 'tout-prendre': { const n = g.state.map.structs.find(s => s.sid === this.id)?.items?.length ?? 0; for (let k = n - 1; k >= 0; k--) if (this.stackAt('box', k) && !g.transfer(this.id, 'versSac', k).ok) { A.toast('Ton sac est plein.', 'mauvais'); break; } break; }
      case 'tout-ranger': g.state.player.inv.forEach((s, k) => { if (s && ['ressource', 'composant'].includes(g.content.items[s.id].cat)) g.transfer(this.id, 'versCoffre', k); }); break;
      case 'attr': A.act(g.spendAttr(d.k as AttrKey)); break; case 'don': this.skill = id; break; case 'apprendre': A.act(g.learnSkill(this.skill)); break; case 'placer': g.setSkillbar(+d.i!, g.state.player.skillbar[+d.i!] === this.skill ? null : this.skill); break;
      case 'station': this.station = id as StationId; this.rsel = ''; break; case 'recette': this.rsel = id; this.qty = 1; break; case 'moins': this.qty = Math.max(1, this.qty - 1); break; case 'plus': this.qty = Math.min(+d.max!, this.qty + 1); break; case 'qmax': this.qty = +d.max!; break;
      case 'fabriquer': A.act(g.craft(id, this.qty)); break; case 'annuler': g.cancelCraft(+d.i!); break;
      case 'bcat': this.bcat = id as BuildCat; this.bsel = ''; break; case 'plan': this.bsel = id; break; case 'poser': A.startPlacing(id); return; case 'outil': A.startTool(id as 'demolir'); return;
      case 'quete': this.qsel = id; break; case 'abandon': g.abandonQuest(id); this.qsel = ''; break;
      case 'zoom': this.zoomMap(id === '+' ? 1.3 : 1 / 1.3); return; case 'recentrer': this.map.x = g.state.player.x; this.map.y = g.state.player.y; this.drawBig(); return;
      case 'onglet': this.tab = id; this.sel = null; break; case 'sujet': this.topic = +d.i!; break;
      case 'auberge': if (A.act(g.sleepInn(this.id))) { A.save(false); A.open(null); return; } break; case 'recruter': A.act(g.recruit(this.id)); break; case 'oublier': A.act(g.respec(this.id)); break;
      case 'accepter': A.act(g.acceptQuest(this.id, id)); break; case 'rendre': A.act(g.turnIn(this.id, id)); break; case 'former': A.act(g.train(this.id, id as ProfId)); break; case 'partir': if (A.act(g.travel(this.id, id))) { A.open(null); return; } break;
      case 'acheter': A.act(g.buy(this.id, i, +d.q!)); if (!this.stackAt('shop', i)) this.sel = null; break; case 'vendre': A.act(g.sell(this.id, i, +d.q!)); if (!this.stackAt('inv', i)) this.sel = null; break;
      case 'rang': A.act(g.rankUp()); break; case 'renvoyer': A.act(g.dismissVillager(+id)); break;
      case 'sauver': A.save(true); break; case 'quitter': A.save(false); A.quit(); return;
      case 'exporter': { const t = $<HTMLTextAreaElement>('#exp', this.root), s = g.save(); navigator.clipboard?.writeText(s).then(() => A.toast('Sauvegarde copiée dans le presse-papiers.', 'bon'), () => { t.hidden = false; t.value = s; t.select(); A.toast('Copie ce texte à la main.', 'info'); }) ?? (t.hidden = false, t.value = s, t.select()); return; }
    }
    this.render();
  }
}
const b = (a: string, l: string, c = '') => `<button class="${c}" data-a="${a}">${l}</button>`;
