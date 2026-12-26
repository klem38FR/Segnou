import type { NeedKey } from './needs';
import { NEEDS } from './needs';
import { App, $, img, esc, n0, SEASON, STATUS } from './dom';
import { resolveSkill } from '../core/skills';
import { drawMap, drawCharacter } from '../render';
import { itemKey, skillKey } from './touches';

/** Affichage permanent en jeu. Construit une fois, puis seules les valeurs changent. */
export class Hud {
  root = $('#hud'); private last = new Map<string, string>(); private mapT = 0; private lookKey = '';
  constructor(private app: App) {
    this.root.innerHTML = `
    <section class="etat">
      <canvas id="portrait" width="120" height="120"></canvas>
      <div class="jauges"><p><b id="h-nom"></b> <span id="h-niv"></span></p>
        <div class="barre vie"><i id="b-vie"></i><span id="t-vie"></span></div><div class="barre sta"><i id="b-sta"></i><span id="t-sta"></span></div><div class="barre mana"><i id="b-mana"></i><span id="t-mana"></span></div></div>
      <div class="besoins">${NEEDS.map(n => `<div id="n-${n.k}" title="${n.label}">${img(n.icon)}<i><i></i></i></div>`).join('')}</div>
      <div id="effets"></div>
    </section>
    <section class="coin"><canvas id="minicarte" data-a="panel" data-p="carte" title="Ouvrir la carte (M)"></canvas><p id="h-temps"></p><p id="h-lieu"></p></section>
    <section id="suivi"></section>
    <section id="boss" hidden><p></p><div class="barre vie"><i></i></div></section>
    <div id="banniere" hidden></div><div id="cap" hidden><i></i><span></span></div>
    <section class="bas">
      <div class="xp"><i id="b-xp"></i></div>
      <button id="choix-b" class="fort" data-a="panel" data-p="choix" hidden></button><div id="barres"></div>
      <nav id="nav">${([['inventaire', 'Sac', 'I'], ['perso', 'Perso', 'P'], ['competences', 'Compétences', 'K'], ['construction', 'Construire', 'B'], ['artisanat', 'Artisanat', 'O'], ['quetes', 'Quêtes', 'J'], ['domaine', 'Domaine', 'L'], ['menu', 'Menu', 'Échap']] as const).map(([p, l, k]) => `<button data-a="panel" data-p="${p}" title="${l} (${k})"><span>${l}</span><kbd>${k}</kbd></button>`).join('')}</nav>
    </section>
    <div id="tactile"><div id="manche"><i></i></div><div class="tb"><button data-t="dodge">Esquive</button><button data-t="block">Main 2</button><button data-t="inter">Agir</button><button data-t="pause">Pause</button><button data-t="attack" class="gros">Frapper</button></div></div>`;
  }
  private set(id: string, prop: 'w' | 't' | 'h' | 'c', v: string) {
    const k = id + prop; if (this.last.get(k) === v) return; this.last.set(k, v);
    const e = $(id, this.root); if (!e) return;
    if (prop === 'w') e.style.width = v; else if (prop === 't') e.textContent = v; else if (prop === 'c') e.className = v; else e.innerHTML = v;
  }
  update(dt: number, mode: string) {
    const g = this.app.game, s = g.state, p = s.player, d = p.derived, pc = (a: number, b: number) => (100 * Math.max(0, Math.min(1, a / (b || 1)))).toFixed(1) + '%';
    this.set('#h-nom', 't', p.name); this.set('#h-niv', 't', p.specs.length ? `${g.className()} niv. ${p.level}` : `niv. ${p.level}`);
    this.set('#b-vie', 'w', pc(p.hp, p.hpMax)); this.set('#t-vie', 't', `${Math.ceil(p.hp)}/${Math.round(p.hpMax)}`);
    this.set('#b-sta', 'w', pc(p.stamina, d.staMax)); this.set('#t-sta', 't', `${Math.floor(p.stamina)}/${Math.round(d.staMax)}`);
    this.set('#b-mana', 'w', pc(p.mana, d.manaMax)); this.set('#t-mana', 't', `${Math.floor(p.mana)}/${Math.round(d.manaMax)}`);
    this.set('#b-xp', 'w', pc(p.xp, p.xpNext));
    for (const n of NEEDS) { const v = p[n.k as NeedKey]; this.set(`#n-${n.k} i i`, 'w', v.toFixed(0) + '%'); this.set(`#n-${n.k}`, 'c', v < 12 ? 'crit' : v < 30 ? 'faible' : ''); }
    this.set('#effets', 'h', p.statuses.map(x => `<span class="mal">${STATUS[x.id]} ${Math.ceil(x.t)}</span>`).join('') + p.buffs.map(b => `<span>${esc(b.name)} ${b.t > 90 ? Math.ceil(b.t / 60) + ' min' : Math.ceil(b.t)}</span>`).join('') + (p.weight > d.carry ? '<span class="mal">Surchargé</span>' : ''));
    const h = g.hour(), W = { clair: '', pluie: ', pluie', neige: ', neige', brume: ', brume' }[s.weather];
    this.set('#h-temps', 't', `Jour ${g.day()}, ${String(Math.floor(h)).padStart(2, '0')} h ${String(Math.floor(h % 1 * 6) * 10).padStart(2, '0')}`);
    const pl = s.map.places.find(q => q.known && Math.hypot(q.x - p.x, q.y - p.y) < q.r + 2);
    this.set('#h-lieu', 't', s.map.kind === 'grotte' ? s.map.name : pl ? pl.name : `${SEASON[g.season()]}${W}, ${g.content.biomes[g.biomeAt(p.x, p.y)].name}`);
    // quêtes suivies
    const qs = Object.values(s.quests).filter(q => q.status !== 'finie').sort((a, b) => (b.status === 'prete' ? 1 : 0) - (a.status === 'prete' ? 1 : 0)).slice(0, 3);
    this.set('#suivi', 'h', qs.map(q => { const D = g.questDef(q.id); return D ? `<article class="${q.status}"><h4>${esc(D.name)}</h4>${q.status === 'prete' ? `<p>Va voir ${esc(g.content.npcs[D.turnIn ?? D.giver]?.name ?? 'le commanditaire')}</p>` : D.objectives.map((o, i) => { if (D.ordered && D.objectives.slice(0, i).some((x, k) => (q.counts[k] ?? 0) < ('qty' in x ? x.qty : 'rank' in x ? x.rank : 1))) return ''; const m = 'qty' in o ? o.qty : 1, c = Math.min(m, q.counts[i] ?? 0); return c >= m ? '' : `<p>${esc(o.text)}${m > 1 ? ` <b>${c}/${m}</b>` : ''}</p>`; }).join('')}${q.id === 'q01' && q.status === 'active' ? `<p class="sous">${document.body.classList.contains('tactile') ? 'Agir' : 'Clic gauche ou E'} devant un buisson (branches, fibres), des orties (fibres) ou des cailloux (pierre).</p>` : ''}</article>` : ''; }).join(''));
    // barres
    const pts = p.attrPoints || p.skillPoints;
    const own = (id: string) => Object.values(p.equip).find(e => e?.id === id) ?? p.inv.find(e => e?.id === id), usure = (id: string) => { const m = g.content.items[id]?.durability, q = m ? own(id) : null; if (!m || !q) return ''; const v = Math.max(0, Math.min(100, Math.ceil(100 * (q.dur ?? m) / m))); return `<i class="dur ${v <= 20 ? 'bas-d' : ''}" title="Solidité ${v} %"><i style="width:${v}%"></i></i>`; };
    const main = (k: 'arme' | 'bouclier') => { const s = p.equip[k], two = k === 'bouclier' && !s && p.equip.arme && g.content.items[p.equip.arme.id]?.weapon?.twoHanded ? p.equip.arme : null, q = s ?? two; return `<button class="slot main ${two ? 'prise' : ''}" data-slot="eq" data-i="${two ? 'arme' : k}" title="${k === 'arme' ? 'Main 1, clic gauche' : two ? 'Main 2 prise par ton arme à deux mains' : 'Main 2, clic droit'}"><kbd>${k === 'arme' ? 'Clic G' : 'Clic D'}</kbd>${q ? img(g.content.items[q.id].icon) + (two ? '' : usure(q.id)) : ''}</button>`; };
    this.set('#barres', 'h', `<div class="hb">${main('arme')}${main('bouclier')}</div><div class="hb">${p.hotbar.map((id, i) => { const it = id ? g.content.items[id] : null, c = it ? g.count(it.id) + Object.values(p.equip).filter(e => e?.id === it.id).length : 0; return `<button class="slot ${i === p.activeHot ? 'sel' : ''} ${it && !c ? 'vide' : ''}" data-slot="hot" data-i="${i}" title="${it ? esc(it.name) : 'Case vide'}"><kbd>${esc(itemKey(i))}</kbd>${it ? img(it.icon) + usure(it.id) : ''}${it && c > 1 ? `<b>${c}</b>` : ''}</button>`; }).join('')}</div><div class="sb">${p.skillbar.map((id, i) => { const k = id ? g.content.skills[id] : null, q = k ? resolveSkill(g.content, p.skills, k) : null, cd = id && k?.kind !== 'aura' ? p.cooldowns[id] ?? 0 : 0; return `<button class="slot don ${q && (q.mana > p.mana || q.stamina > p.stamina) ? 'vide' : ''} ${id && p.auras.includes(id) ? 'allumee' : ''}" data-slot="don" data-i="${i}" title="${k ? esc(k.name) : 'Aucune compétence placée (K)'}"><kbd>${esc(skillKey(i))}</kbd>${k ? img(k.icon) : ''}${cd > 0 ? `<u>${cd < 10 ? Math.ceil(cd) : Math.ceil(cd)}</u>` : ''}</button>`; }).join('')}${g.itemPowers().filter(q => q.def.kind === 'actif').map((q, i) => { const cd = p.cooldowns['objet:' + q.def.id] ?? 0, it = p.equip[q.slot]; return `<button class="slot don objet ${(q.def.mana ?? 0) > p.mana || (q.def.stamina ?? 0) > p.stamina ? 'vide' : ''}" data-slot="objet" data-i="${q.def.id}" title="${esc(q.def.name)}"><kbd>${i ? 'clic' : 'Y'}</kbd>${it ? img(g.content.items[it.id].icon) : ''}${cd > 0 ? `<u>${Math.ceil(cd)}</u>` : ''}</button>`; }).join('')}</div>`);
    this.root.classList.toggle('points', !!pts); const ch = g.pendingChoice(), cb = $('#choix-b', this.root); cb.hidden = !ch; if (ch) this.set('#choix-b', 't', ch === 'arme' ? 'Mahaut te demande quelle arme tu préfères' : p.specs.length ? 'Choisir ta seconde spécialisation' : 'Choisir ta spécialisation');
    // boss
    const b = s.map.creatures.find(c => c.boss && c.hp > 0 && (c.aiState === 'chase' || !!c.telegraph) && Math.hypot(c.x - p.x, c.y - p.y) < 18), be = $('#boss', this.root);
    be.hidden = !b; if (b) { this.set('#boss p', 't', g.content.enemies[b.def].name); this.set('#boss .barre i', 'w', pc(b.hp, b.hpMax)); }
    const ban = $('#banniere', this.root); ban.hidden = !mode; if (mode) this.set('#banniere', 'h', mode);
    const lk = JSON.stringify(p.look) ;
    if (lk !== this.lookKey) { this.lookKey = lk; const c = $<HTMLCanvasElement>('#portrait', this.root).getContext('2d')!; c.clearRect(0, 0, 120, 120); c.save(); c.translate(-48, -20); drawCharacter(c, p.look, 216, { dir: Math.PI / 2 }); c.restore(); }
    this.mapT -= dt;
    if (this.mapT <= 0) { this.mapT = .15; const c = $<HTMLCanvasElement>('#minicarte', this.root), w = Math.round(c.clientWidth * Math.min(2, devicePixelRatio || 1)); if (w) { if (c.width !== w) c.width = c.height = w; drawMap(c, g, { cx: p.x, cy: p.y, tilesAcross: s.map.kind === 'grotte' ? 44 : 64, markers: true }); } }
  }
  reset() { this.last.clear(); this.lookKey = ''; }
}
