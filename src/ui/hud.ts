import type { NeedKey } from './needs';
import { NEEDS } from './needs';
import { App, $, img, esc, n0, n1, slotLook, SEASON, STATUS } from './dom';
import { actifs } from '../core/bonus';
import type { PowerDef } from '../core/types';
import { TIER_COLOR, tierLabel } from '../core/scaling';
import { resolveSkill } from '../core/skills';
import { drawMap, drawCharacter } from '../render';
import { carried, isOpen, target } from '../sim/quests';
import { A_BOUT } from '../sim/survival';
import { BAR_SLOTS, keyName, keyTag, rev, slotAction, withKeys } from './touches';

/** Fenêtres de la barre du bas, dans leur ordre à l'écran ; sur téléphone, la moitié se range sous « Plus ». */
const NAV = [['inventaire', 'Sac'], ['perso', 'Perso'], ['competences', 'Compétences'], ['construction', 'Construire'], ['artisanat', 'Artisanat'], ['quetes', 'Quêtes'], ['historique', 'Messages'], ['domaine', 'Domaine'], ['menu', 'Menu']] as const;
const nav = (ids: string[]) => ids.map(p => { const i = NAV.findIndex(x => x[0] === p); return `<button data-a="panel" data-p="${p}" style="order:${i}"><span>${NAV[i][1]}</span><kbd></kbd></button>`; }).join('');
/** Affichage permanent en jeu. Construit une fois, puis seules les valeurs changent. */
export class Hud {
  root = $('#hud'); private last = new Map<string, string>(); private mapT = 0; private keyRev = -1; private lookKey = '';
  constructor(private app: App) {
    this.root.innerHTML = `
    <section class="etat">
      <canvas id="portrait" width="120" height="120"></canvas>
      <div class="jauges"><p><b id="h-nom"></b> <span id="h-niv"></span></p>
        <div class="barre vie"><i id="b-vie"></i><span id="t-vie"></span></div><div class="barre sta"><i id="b-sta"></i><span id="t-sta"></span></div><div class="barre mana"><i id="b-mana"></i><span id="t-mana"></span></div></div>
      <div class="besoins">${NEEDS.map(n => `<div id="n-${n.k}" title="${n.label}">${img(n.icon)}<i><i></i></i></div>`).join('')}<div id="n-poids">${img({ shape: 'backpack', color: '#9a6b3c', color2: '#5e3f22' })}<b></b></div></div>
      <div id="effets"></div>
    </section>
    <section class="coin"><canvas id="minicarte" data-a="panel" data-p="carte"></canvas><p id="h-temps"></p><p id="h-palier"></p><p id="h-lieu"></p></section>
    <section id="suivi"></section>
    <section id="boss" hidden><p></p><div class="barre vie"><i></i></div></section>
    <div id="privation" hidden></div><div id="vague" hidden></div><div id="banniere" hidden></div><div id="cap" hidden><i></i><span></span></div>
    <section class="bas">
      <div class="xp"><i id="b-xp"></i></div>
      <button id="choix-b" class="fort" data-a="panel" data-p="choix" hidden></button><button id="poste-b" hidden></button><div id="barres"></div>
      <nav id="nav">${nav(['inventaire', 'construction', 'artisanat', 'quetes'])}<div class="suite-n">${nav(['perso', 'competences', 'historique', 'domaine', 'menu'])}</div><button id="plus" aria-expanded="false"><span>Plus</span></button></nav>
    </section>
    <div id="tactile"><button data-t="chat" class="rond" aria-label="Écrire aux joueurs"><i></i></button><div id="manche"><i></i></div><div class="tb"><button data-t="outil" class="rond">Outil</button><button data-t="block" class="rond"><i id="t-main2"></i>Main 2</button><button data-t="dodge" class="rond">Esquive</button><button data-t="inter" class="rond">Agir</button><button data-t="attack" class="rond gros"><i id="t-main1"></i>Frapper</button></div></div>`;
  }
  private set(id: string, prop: 'w' | 't' | 'h' | 'c' | 'title', v: string) {
    const k = id + prop; if (this.last.get(k) === v) return; this.last.set(k, v);
    const e = $(id, this.root); if (!e) return;
    if (prop === 'w') e.style.width = v; else if (prop === 't') e.textContent = v; else if (prop === 'c') e.className = v; else if (prop === 'title') e.title = v; else e.innerHTML = v;
  }
  /** Touches affichées en dehors de la barre, refaites quand le joueur en change une. */
  private keys() {
    if (this.keyRev === rev()) return; this.keyRev = rev(); this.root.querySelectorAll<HTMLElement>('#nav [data-p]').forEach(b => { const k = keyName(b.dataset.p!); b.lastElementChild!.outerHTML = keyTag(b.dataset.p!); b.title = `${b.firstElementChild!.textContent} (${k})`; });
    $('#minicarte', this.root).title = `Ouvrir la carte (${keyName('carte')})`;
  }
  update(dt: number, mode: string) {
    this.keys();
    const g = this.app.game, s = g.state, p = s.player, d = p.derived, pc = (a: number, b: number) => (100 * Math.max(0, Math.min(1, a / (b || 1)))).toFixed(1) + '%';
    this.set('#h-nom', 't', p.name); this.set('#h-niv', 't', p.specs.length ? `${g.className()} niv. ${p.level}` : `niv. ${p.level}`);
    this.set('#b-vie', 'w', pc(p.hp, p.hpMax)); this.set('#t-vie', 't', `${Math.ceil(p.hp)}/${Math.round(p.hpMax)}`);
    this.set('#b-sta', 'w', pc(p.stamina, d.staMax)); this.set('#t-sta', 't', `${Math.floor(p.stamina)}/${Math.round(d.staMax)}`);
    this.set('#b-mana', 'w', pc(p.mana, d.manaMax)); this.set('#t-mana', 't', `${Math.floor(p.mana)}/${Math.round(d.manaMax)}`);
    this.set('#b-xp', 'w', pc(p.xp, p.xpNext));
    for (const n of NEEDS) { const v = p[n.k as NeedKey]; this.set(`#n-${n.k} i i`, 'w', v.toFixed(0) + '%'); this.set(`#n-${n.k}`, 'c', v < 12 ? 'crit' : v < 30 ? 'faible' : ''); this.set(`#n-${n.k}`, 'title', `${n.label} : ${v.toFixed(0)} %${n.k === 'warmth' ? '' : '. Sous 25 %, tu perds vitesse, dégâts et récupération d\'endurance.'}`); }
    // 100 % est le seuil exact de la surcharge : on n'arrondit jamais par-dessus
    const trop = p.weight > p.derived.carry, part = 100 * p.weight / p.derived.carry, charge = trop ? Math.max(101, Math.ceil(part - 1e-6)) : Math.floor(part); this.set('#n-poids b', 't', charge + ' %'); this.set('#n-poids', 'c', trop ? 'crit' : charge >= 90 ? 'faible' : ''); this.set('#n-poids', 'title', `Poids porté : ${n1(p.weight)} sur ${n0(p.derived.carry)}.${trop ? ' Surchargé : tu ralentis.' : ' Au-delà de 100 %, tu ralentis.'}`);
    this.set('#effets', 'h', p.statuses.map(x => `<span class="mal">${STATUS[x.id]} ${Math.ceil(x.t)}</span>`).join('') + actifs(p.buffs).map(b => `<span>${esc(b.name)} ${b.aura ? '' : b.t > 90 ? Math.ceil(b.t / 60) + ' min' : Math.ceil(b.t)}</span>`).join('') + (p.weight > d.carry ? '<span class="mal">Surchargé</span>' : ''));
    const h = g.hour(), W = { clair: '', pluie: ', pluie', neige: ', neige', brume: ', brume' }[s.weather];
    this.set('#h-temps', 't', `Jour ${g.day()}, ${String(Math.floor(h)).padStart(2, '0')} h ${String(Math.floor(h % 1 * 6) * 10).padStart(2, '0')}`);
    const pl = s.map.places.find(q => q.known && Math.hypot(q.x - p.x, q.y - p.y) < q.r + 2);
    const min = g.content.caves.find(c => c.id === (s.map.kind === 'grotte' ? s.map.portals[0]?.cave : pl?.id))?.min; this.set('#h-palier', 'h', min ? `<b style="color:${TIER_COLOR[min]}">${tierLabel(min)}</b>` : '');
    this.set('#h-lieu', 't', s.map.kind === 'grotte' || s.map.kind === 'arene' ? s.map.name : s.map.kind === 'logis' ? `${s.map.name}, ${SEASON[g.season()].toLowerCase()}${W}` : pl ? pl.name : `${SEASON[g.season()]}${W}, ${g.content.biomes[g.biomeAt(p.x, p.y)].name}`);
    // quêtes suivies, et qui tient la suite de l'histoire quand aucune de ses quêtes n'est en cours
    const next = g.nextStory();
    const qs = Object.values(s.quests).filter(q => q.status !== 'finie').sort((a, b) => (b.status === 'prete' ? 1 : 0) - (a.status === 'prete' ? 1 : 0)).slice(0, 3);
    this.set('#suivi', 'h', qs.map(q => { const D = g.questDef(q.id); return D ? `<article class="${q.status} k-${g.questKind(D)}"><h4>${esc(D.name)}</h4>${q.status === 'prete' ? `<p>Va voir ${esc(D.citizen?.name ?? g.whoWhere(D.turnIn ?? D.giver))}</p>` : D.objectives.map((o, i) => { if (!isOpen(D, q.counts, i)) return ''; const m = target(o), c = Math.min(m, q.counts[i] ?? 0), r = carried(g, D, q.counts, i); return c >= m ? '' : `<p>${esc(withKeys(o.text))}${m > 1 ? ` <b>${r?.have ?? c}/${m}</b>` : ''}</p>${r?.see ? `<p><b>Tu as tout : va voir ${esc(r.see)}.</b></p>` : ''}`; }).join('')}${q.id === 'q01' && q.status === 'active' ? `<p class="sous">${document.body.classList.contains('tactile') ? 'Agir' : `${esc(keyName('main1'))} ou ${esc(keyName('interagir'))}`} devant un buisson (branches, fibres), des orties (fibres) ou des cailloux (pierre).</p>` : ''}</article>` : ''; }).join('') + (next ? `<article class="prete k-principale"><h4>Suite de l'histoire</h4><p>Va voir ${esc(g.whoWhere(next.giver))}</p></article>` : ''));
    // barres
    const pts = p.attrPoints || p.skillPoints;
    const own = (id: string) => [...Object.values(p.equip), ...Object.values(p.tools)].find(e => e?.id === id) ?? p.inv.find(e => e?.id === id), usure = (id: string) => { const m = g.content.items[id]?.durability, q = m ? own(id) : null; if (!m || !q || q.eternel) return ''; const v = Math.max(0, Math.min(100, Math.ceil(100 * (q.dur ?? m) / m))); return `<i class="dur ${v <= 20 ? 'bas-d' : ''}" title="Solidité ${v} %"><i style="width:${v}%"></i></i>`; };
    const act = g.itemPowers().filter(q => q.def.kind === 'actif'), short = (q: PowerDef) => (q.mana ?? 0) > p.mana || (q.stamina ?? 0) > p.stamina;
    const cell = (i: number) => {
      const b = p.bar[i], it = b?.k === 'objet' ? g.content.items[b.id] : null, k = b?.k === 'don' ? g.content.skills[b.id] : null, key = keyTag(slotAction(i), true), at = `data-slot="bar" data-i="${i}"`;
      if (k) { const q = resolveSkill(g.content, p.skills, k), cd = k.kind !== 'aura' ? p.cooldowns[k.id] ?? 0 : 0; return `<button class="slot don ${i ? '' : 'main'} ${q.mana > p.mana || q.stamina > p.stamina ? 'vide' : ''} ${p.auras.includes(k.id) ? 'allumee' : ''}" ${at} title="${esc(k.name)}">${key}${img(k.icon)}${cd > 0 ? `<u>${Math.ceil(cd)}</u>` : ''}</button>`; }
      if (b?.k === 'pouvoir') { const q = act.find(q => q.def.id === b.id), L = slotLook(g, b), cd = p.cooldowns['objet:' + b.id] ?? 0; if (L) return `<button class="slot don objet ${i ? '' : 'main'} ${!q || short(q.def) ? 'vide' : ''}" ${at} aria-label="${esc(L.name)}">${key}${img(L.icon)}${cd > 0 ? `<u>${Math.ceil(cd)}</u>` : ''}</button>`; }
      if (it) { const c = g.count(it.id) + [...Object.values(p.equip), ...Object.values(p.tools)].filter(e => e?.id === it.id).length; const cd = it.shot ? p.cooldowns.munition ?? 0 : 0, sans = !!it.shot && ![p.equip.arme, p.equip.bouclier].some(e => e && (e.dur === undefined || e.dur > 0) && g.content.items[e.id]?.weapon?.ammo === it.shot!.ammo); return `<button class="slot ${it.id === p.held || !p.held && it.id === p.equip.arme?.id ? 'sel' : ''} ${c && !sans ? '' : 'vide'}" ${at} title="${esc(it.name)}">${key}${img(it.icon)}${usure(it.id)}${c > 1 ? `<b>${c}</b>` : ''}${cd > 0 ? `<u>${Math.ceil(cd)}</u>` : ''}</button>`; }
      return `<button class="slot ${i ? 'libre' : 'main'}" ${at} title="${i ? 'Case libre : glisse ici un objet, une compétence ou une capacité' : 'Case de combat : glisse ici une compétence ou une capacité. Vide, elle lève la garde.'}">${key}</button>`;
    };
    // les deux clics montrent les armes équipées ; avec une arme à deux mains, le second est une case de combat
    const hd = p.held ? g.content.items[p.held] : null, tools = Object.values(p.tools).some(Boolean);
    const main = (k: 'arme' | 'bouclier') => { const h = k === 'arme' ? hd : null, s = h ? own(h.id) : p.equip[k]; return `<button class="slot main ${h ? 'outil' : ''}" data-slot="eq" data-i="${h?.tool?.kind ?? k}" title="${k === 'arme' ? 'Main 1' : 'Main 2'}, ${esc(keyName(k === 'arme' ? 'main1' : 'main2').toLowerCase())}">${keyTag(k === 'arme' ? 'main1' : 'main2', true)}${k === 'arme' && tools ? keyTag('outil', true, 'suite') : ''}${s ? img(g.content.items[s.id].icon) + usure(s.id) : ''}</button>`; };
    const arme = p.equip.arme && g.content.items[p.equip.arme.id], coup = arme?.weapon?.bash ? { ...arme.icon, mark: 'impact' as const, ground: '#5a4a3a' } : null, coupHtml = coup && `<button class="slot main" data-slot="eq" data-i="arme" title="Coup de bâton, ${esc(keyName('main2').toLowerCase())}">${keyTag('main2', true)}${img(coup)}</button>`;
    this.set('#barres', 'h', `<div class="hb">${main('arme')}${coupHtml ?? (g.twoHanded() ? cell(0) : main('bouclier'))}${BAR_SLOTS.slice(1).map(cell).join('')}${act.filter(q => !p.bar.some(b => b?.k === 'pouvoir' && b.id === q.def.id)).map((q, i) => { const cd = p.cooldowns['objet:' + q.def.id] ?? 0, it = p.equip[q.slot]; return `<button class="slot don objet ${short(q.def) ? 'vide' : ''}" data-slot="objet" data-i="${q.def.id}" aria-label="${esc(q.def.name)}${i ? ', sans touche : à glisser dans la barre' : ''}">${i ? '' : keyTag('pouvoir', true)}${it ? img(q.def.icon ?? g.content.items[it.id].icon) : ''}${cd > 0 ? `<u>${Math.ceil(cd)}</u>` : ''}</button>`; }).join('')}</div>`);
    if (document.body.classList.contains('tactile')) {
      const pic = (e: { id: string } | null | undefined) => (e ? img(g.content.items[e.id].icon) : ''), garde = g.rightBar() ? p.bar[0] : null, L = garde && slotLook(g, garde), cd = garde?.k === 'don' ? p.cooldowns[garde.id] ?? 0 : garde?.k === 'pouvoir' ? p.cooldowns['objet:' + garde.id] ?? 0 : 0;
      this.set('#t-main1', 'h', pic(hd ?? p.equip.arme)); this.set('#t-main2', 'h', (L ? img(L.icon) : coup ? img(coup) : g.twoHanded() ? '' : pic(p.equip.bouclier)) + (cd > 0 ? `<u>${Math.ceil(cd)}</u>` : '')); $('[data-t=outil]', this.root).hidden = !tools && !hd;
    }
    this.root.classList.toggle('points', !!pts); const ch = g.pendingChoice(), cb = $('#choix-b', this.root); cb.hidden = !ch; if (ch) this.set('#choix-b', 't', ch === 'arme' ? 'Mahaut te demande quelle arme tu préfères' : p.specs.length ? 'Choisir ta seconde spécialisation' : 'Choisir ta spécialisation');
    const at = this.app.busy() ? null : g.postNear(), q = at !== null && s.world.villagers.length ? g.postInfo(at) ?? g.guardPost(at) : null, pb = $<HTMLButtonElement>('#poste-b', this.root); pb.hidden = !q; if (q) { pb.dataset.id = '' + q.sid; this.set('#poste-b', 'h', `${'guards' in q ? `Garnison : ${q.guards.filter(x => x.worker).length}/${q.guards.length}` : q.worker ? `${esc(q.job)} : ${esc(q.worker.name)}` : `Affecter un villageois`} ${keyTag('gerer')}`); }
    // boss
    const b = s.map.creatures.find(c => c.boss && c.hp > 0 && (c.aiState === 'chase' || !!c.telegraph) && Math.hypot(c.x - p.x, c.y - p.y) < 18), be = $('#boss', this.root);
    const al = !b && s.map === s.world && !s.over ? g.questAltars().find(a => a.held) : undefined, dom = !b && !al && s.raidActive && s.map === s.world ? s.world.structs.find(x => g.content.builds[x.def]?.altar && !x.out) : undefined, D0 = dom && g.content.builds[dom.def];
    be.hidden = !b && !al && !dom; be.classList.toggle('autel', !!(al || dom)); if (al || dom) { be.classList.remove('phases', 'furie'); this.set('#boss p', 't', al ? 'Autel à défendre' : 'Autel du domaine'); this.set('#boss .barre i', 'w', al ? pc(al.hp, al.hpMax) : pc(dom!.hp, D0!.hp)); }
    if (b) { this.set('#boss p', 't', g.content.enemies[b.def].name); this.set('#boss .barre i', 'w', pc(b.hp, b.hpMax)); be.classList.toggle('phases', !!g.content.enemies[b.def].boss); be.classList.toggle('furie', !!b.fury); }
    // arène : où en est la vague
    const V = s.map.kind === 'arene' && !s.over ? g.arenaInfo() : null, ve = $('#vague', this.root); ve.hidden = !V; if (V) this.set('#vague', 'h', `<b>Vague ${V.wave}</b>${V.phase === 'annonce' ? `<span>${esc(V.name)}, niveau ${V.level}. Les herses se lèvent dans ${V.count}</span>` : V.phase === 'combat' ? `<span>${esc(V.name)}, niveau ${V.level}. Encore ${V.left} sur ${V.total}</span>` : '<span>remportée</span><button data-a="panel" data-p="arene">Continuer ou sortir</button>'}`);
    // faim et soif à bout : en grand en haut, sous la barre d'un chef ou la vague d'arène, tant que le joueur n'a pas mangé ou bu
    const bout = s.over ? '' : [p.hunger <= A_BOUT && 'de faim', p.thirst <= A_BOUT && 'de soif'].filter(Boolean).join(' et '), pv = $('#privation', this.root); pv.hidden = !bout;
    if (bout) { this.set('#privation', 't', `Tu meurs ${bout} !`); if (!document.body.classList.contains('mobile')) { const bas = Math.max(be.hidden ? 0 : be.getBoundingClientRect().bottom, ve.hidden ? 0 : ve.getBoundingClientRect().bottom); pv.style.top = bas ? bas + 8 + 'px' : ''; } }
    const ban = $('#banniere', this.root); ban.hidden = !mode; if (mode) this.set('#banniere', 'h', mode);
    const lk = JSON.stringify(p.look) ;
    if (lk !== this.lookKey) { this.lookKey = lk; const c = $<HTMLCanvasElement>('#portrait', this.root).getContext('2d')!; c.clearRect(0, 0, 120, 120); c.save(); c.translate(-48, -20); drawCharacter(c, p.look, 216, { dir: Math.PI / 2 }); c.restore(); }
    this.mapT -= dt;
    if (this.mapT <= 0) { this.mapT = .15; const c = $<HTMLCanvasElement>('#minicarte', this.root), w = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1)); if (w) { if (c.width !== w) c.width = c.height = w; drawMap(c, g, { cx: p.x, cy: p.y, tilesAcross: s.map.kind !== 'monde' ? 44 : 64, markers: true }); } }
  }
  /** Téléphone : ce qui s'affiche en haut s'empile sous les jauges sans jamais se recouvrir, et les commandes se calent sur la barre du bas. */
  cale() {
    const seul = document.body.classList.contains('mobile'), etroit = seul && innerWidth <= innerHeight, pile = [...(etroit ? ['#privation', '#suivi'] : ['#suivi', '#privation']), '#vague', '#boss', '#banniere', '#unite', '#messages'].map(s => $(s)), libre = etroit ? pile : pile.filter(e => e.id !== 'banniere'); // couché : le suivi sous les jauges, le reste à leur droite
    document.body.style.setProperty('--bas', Math.ceil($('.bas', this.root).offsetHeight) + 'px'); let y = $('.etat', this.root).getBoundingClientRect().bottom + 6;
    for (const e of pile) { if (!seul || !libre.includes(e)) { if (e.id !== 'unite' && e.id !== 'privation') e.style.top = ''; continue; } e.style.top = y + 'px'; if (e.id === 'unite') e.style.left = etroit ? '10px' : '234px'; if (!etroit && e.id === 'suivi') y = 10; else if (e.offsetHeight) y += e.offsetHeight + 6; }
  }
  reset() { this.last.clear(); this.lookKey = ''; }
}
