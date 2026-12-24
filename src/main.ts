import type { GameEvent, IGame, InputState, InteractTarget, PanelId, StationId } from './core/types';
import { CONTENT } from './data';
import { newGame, loadGame } from './sim';
import { createRenderer } from './render';
import { createAudio } from './audio';
import { App, Options, $, avail, esc, itemHtml, skillHtml } from './ui/dom';
import { Hud } from './ui/hud';
import { Panels } from './ui/panels';
import { showTitle, hideTitle } from './ui/title';

const store = { get(k: string) { try { return localStorage.getItem(k); } catch { return null; } }, set(k: string, v: string) { try { localStorage.setItem(k, v); return true; } catch { return false; } } };
const PREC = 'segnou.precedente', AUTO = 'segnou.auto', MANUEL = 'segnou.manuel', OPT = 'segnou.options', LIVE: PanelId[] = ['artisanat', 'construction', 'coffre'];
function readOptions(): Partial<Options> { try { const o = JSON.parse(store.get(OPT) ?? '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }
const cv = $<HTMLCanvasElement>('#vue'), renderer = createRenderer(cv), audio = createAudio();
const options: Options = { musique: .5, effets: .7, pauseAuto: true, zoom: 44, ...readOptions() };
audio.setVolume('musique', options.musique); audio.setVolume('effets', options.effets);
const touch = matchMedia('(pointer:coarse)').matches; document.body.classList.toggle('tactile', touch);

let game: IGame | null = null, hud: Hud | null = null, panels: Panels | null = null, off: (() => void) | null = null;
let pause = false, dead = false, story = false, orders: { slot: number; x: number; y: number; hot?: boolean }[] = [], placing: string | null = null, tool: 'demolir' | 'reparer' | null = null, lastPlace = '', autosave = 0, acc = 0, hudT = 0;
const keys = new Set<string>(), mouse = { x: innerWidth / 2, y: innerHeight / 2, down: false }, stick = { x: 0, y: 0 }, tbtn = { attack: false, block: false }; let dodge = false, target: InteractTarget | null = null, targT = 0;

const app: App = {
  get game() { return game!; }, renderer, audio, options,
  open(p: PanelId | null, id?: number, station?: StationId) { if (!game || dead || story) return; if (p) { stopMode(); audio.play('open'); } else if (panels!.cur) audio.play('close'); hideTip(); panels!.open(p, id, station); document.body.classList.toggle('panneau-ouvert', !!p); keys.clear(); mouse.down = false; syncPause(); if (!p) cv.focus(); },
  toast, act(r) { if (r.msg) toast(r.msg, r.ok ? 'bon' : 'mauvais'); if (!r.ok) audio.play('error'); return r.ok; },
  refresh() { panels?.invalidate(); }, startPlacing(d) { app.open(null); placing = d; lastPlace = ''; }, startTool(t) { app.open(null); tool = t; },
  save(manual) { if (!game || dead) return false; let ok = false; try { ok = store.set(manual ? MANUEL : AUTO, game.save()); } catch (e) { console.error(e); } if (manual || !ok) toast(ok ? 'Partie sauvegardée.' : "Ce navigateur refuse d'enregistrer. Copie la sauvegarde depuis le menu.", ok ? 'bon' : 'mauvais'); return ok; },
  quit() { end(); title(); }, loadText(t) { return start(() => loadGame(CONTENT, t)); }, saveOptions() { store.set(OPT, JSON.stringify(options)); },
} as App;
Object.assign(window, { SEGNOU: app }); // accès pour les tests automatisés

function toast(msg: string, tone = 'info') {
  const box = $('#messages'), last = box.lastElementChild as HTMLElement | null;
  if (last && last.dataset.m === msg) { const n = +(last.dataset.n ?? 1) + 1; last.dataset.n = '' + n; last.textContent = `${msg} (x${n})`; return; }
  const d = document.createElement('p'); d.className = tone; d.dataset.m = msg; d.textContent = msg; box.append(d); while (box.children.length > 5) box.firstElementChild!.remove(); setTimeout(() => d.classList.add('part'), tone === 'quete' ? 6500 : 3800); setTimeout(() => d.remove(), tone === 'quete' ? 7000 : 4300);
}
function syncPause() { game?.setPaused(pause || dead || story || (!!panels?.cur && (options.pauseAuto && !LIVE.includes(panels.cur) || panels.cur === 'menu'))); }
function stopMode() { placing = null; tool = null; renderer.setGhost(null); }
function info(s: { key: string; label: string }) { const t = store.get(s.key); if (!t) return null; let n = ''; try { const o = JSON.parse(t); const p = o.player ?? o.state?.player ?? o.p; if (p?.name) n = `, ${p.name} niv. ${p.level}`; } catch { return null; } return { key: s.key, label: s.label + n }; }
function title() {
  document.body.classList.remove('enjeu'); audio.setMood('titre');
  showTitle(CONTENT, [{ key: AUTO, label: 'Continuer' }, { key: MANUEL, label: 'Reprendre ma sauvegarde' }, { key: PREC, label: 'Partie précédente' }].map(info).filter(x => x !== null), { load: k => { if (!start(() => loadGame(CONTENT, store.get(k)!))) toast('Cette sauvegarde est illisible.', 'mauvais'); }, create: o => { const old = store.get(AUTO); if (old) store.set(PREC, old); if (start(() => newGame(CONTENT, o))) intro(); }, importText: t => app.loadText(t) });
}
function end() { off?.(); game = null; panels?.open(null); $('#hud').hidden = true; stopMode(); pause = dead = story = false; }
function start(make: () => IGame): boolean {
  let g: IGame; try { g = make(); } catch (e) { console.error(e); return false; }
  off?.(); game = g; dead = pause = story = false; orders = []; autosave = 0; hideTitle(); document.body.classList.add('enjeu'); $('#hud').hidden = false;
  if (!hud) { hud = new Hud(app); panels = new Panels(app); bindHud(); } hud.reset(); panels!.open(null);
  off = g.on(onEvent); renderer.attach(g); renderer.zoom = options.zoom; audio.attach(g); audio.setMood('auto'); resize(); syncPause(); cv.focus(); return true;
}
function intro() {
  story = true; syncPause(); let i = 0; const r = $('#ecran'), L = CONTENT.intro; r.hidden = false;
  const show = () => { r.innerHTML = `<div class="recit"><p>${esc(L[i])}</p><div class="rang"><button id="passer">Passer</button><button class="fort" id="suite">${i < L.length - 1 ? 'Suite' : 'Se mettre au travail'}</button></div></div>`; $('#suite').focus(); $('#suite').onclick = () => { if (++i < L.length) show(); else fin(); }; $('#passer').onclick = fin; };
  const fin = () => { r.hidden = true; r.innerHTML = ''; story = false; syncPause(); cv.focus(); app.save(false); }; if (L.length) show(); else fin();
}
/** Fondu au noir quand le décor change d'un coup : le noir est peint avant l'image qui redessine tout le terrain (0,25 s environ). */
const still = matchMedia('(prefers-reduced-motion:reduce)'); let black = 0, seenMap = '', seenAt = { x: 0, y: 0 };
function veil() { const s = game!.state, p = s.player, jump = seenMap !== s.map.id || Math.hypot(p.x - seenAt.x, p.y - seenAt.y) > 16; if (!jump) return; const f = $('#fondu'); f.getAnimations().forEach(a => a.cancel()); f.hidden = false; black = 2; }
function unveil() { const f = $('#fondu'); if (still.matches) { f.hidden = true; return; } const a = f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: 'ease-out' }); a.onfinish = () => { f.hidden = true; }; }
function overlay(cls: string, h: string, btn: string, fn: () => void) { const r = $('#ecran'); r.hidden = false; r.innerHTML = `<div class="recit ${cls}">${h}<div class="rang"><button class="fort" id="suite">${btn}</button></div></div>`; $('#suite').focus(); $('#suite').onclick = () => { r.hidden = true; r.innerHTML = ''; fn(); cv.focus(); }; }
function onEvent(e: GameEvent) {
  if (e.type === 'toast') toast(e.msg, e.tone); else if (e.type === 'changed') panels?.invalidate(); else if (e.type === 'open') app.open(e.panel, e.id, e.station);
  else if (e.type === 'map') veil();
  else if (e.type === 'death') { panels?.open(null); stopMode(); dead = true; const g = game!; setTimeout(() => { if (g !== game) return; overlay('mort', '<h2>Tu es tombé</h2><p>Une partie de tes deniers et tes matériaux sont restés sur place. Retourne les chercher.</p>', 'Se relever', () => { dead = false; g.respawn(); syncPause(); }); syncPause(); }, 1200); }
  else if (e.type === 'victory') { story = true; syncPause(); overlay('', '<h2>Sègnou</h2><p>On ne te demande plus ton nom sur la route : on ôte son chapeau. Le domaine est à toi, et ceux qui y vivent aussi comptent sur toi. Rien ne t\'empêche de continuer.</p>', 'Continuer à régner', () => { story = false; syncPause(); }); }
}

// ---------- Entrées ----------
const PK: Record<string, PanelId> = { KeyI: 'inventaire', Tab: 'inventaire', KeyP: 'perso', KeyK: 'competences', KeyB: 'construction', KeyO: 'artisanat', KeyJ: 'quetes', KeyM: 'carte', KeyL: 'domaine' };
/** Lettres lues selon le clavier (AZERTY compris) pour les panneaux, positions physiques pour le déplacement. */
const codeOf = (e: KeyboardEvent) => /^[a-z]$/i.test(e.key) && !/^[wasd]$/i.test(e.key) && !/^Key[WASD]$/.test(e.code) ? 'Key' + e.key.toUpperCase() : e.code;
addEventListener('keydown', e => {
  if (!game || (e.target as HTMLElement).matches?.('input:not([type=range]):not([type=checkbox]),textarea,select') || e.metaKey) { if (e.code === 'Escape' && panels?.cur) app.open(null); return; }
  if (dead || story) return; const c = codeOf(e); if (!(panels!.cur && (e.target as HTMLElement).matches?.('input')) && ['Space', 'Tab', 'AltLeft', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(c) || e.ctrlKey) { if (!(panels!.cur && c === 'Tab') && !(panels!.cur && c === 'Space')) e.preventDefault(); }
  if (e.repeat) return;
  if (c === 'Escape') { if (panels!.cur) app.open(null); else if (placing || tool) stopMode(); else if (pause) togglePause(); else app.open('menu'); return; }
  if (PK[c] && !(c === 'Tab' && panels!.cur)) { app.open(panels!.cur === PK[c] ? null : PK[c]); return; }
  if (panels!.cur) { if (c === 'KeyE') app.open(null); return; }
  keys.add(c); if (c === 'Space') togglePause(); if (c === 'KeyE') interact(); const s = ['KeyR', 'KeyF', 'KeyX'].indexOf(c); if (s >= 0) cast(s + 1); const n = /^(Digit|Numpad)([1-6])$/.exec(e.code); if (n) hot(+n[2] - 1);
  if (c === 'AltLeft' || c === 'KeyV') dodge = true; if (c === 'KeyT') { if (game.state.paused) return; app.act(game.wait(1)); }
});
addEventListener('keyup', e => { keys.delete(codeOf(e)); keys.delete(e.code); }); addEventListener('blur', () => { keys.clear(); mouse.down = false; });
function togglePause() { if (!game) return; pause = !pause; syncPause(); if (!pause && orders.length) { const g = game; for (const o of orders) { g.update(.001, { ...input(), aimX: o.x, aimY: o.y, attack: false }); app.act(o.hot ? g.useHotbar(o.slot) : g.castSkill(o.slot)); } orders = []; } }
function cast(slot: number) { if (!game) return; if (!game.state.player.skillbar[slot]) return toast("Aucune compétence à cet emplacement. Ouvre l'arbre avec K."); if (pause) { const a = aim(); orders = orders.filter(o => o.hot || o.slot !== slot); orders.push({ slot, ...a }); return; } const r = game.castSkill(slot); if (!r.ok) { audio.play('error'); toast(r.msg, 'mauvais'); } }
function hot(i: number) { if (game) { if (pause) { if (game.state.player.hotbar[i]) { const n = orders.length; orders = orders.filter(o => !(o.hot && o.slot === i)); if (orders.length === n) orders.push({ slot: i, ...aim(), hot: true }); } return; } const r = game.useHotbar(i); if (!r.ok && game.state.player.hotbar[i]) app.act(r); } }
function interact() { if (!game || pause) return; const r = game.interact(); if (r.msg) toast(r.msg, r.ok ? 'info' : 'mauvais'); }
function aim() {
  if (touch && game) { const p = game.state.player; let b: { x: number; y: number } | null = null, d = 8; for (const c of game.state.map.creatures) if (!c.ally && c.hp > 0) { const q = Math.hypot(c.x - p.x, c.y - p.y); if (q < d) { d = q; b = c; } } if (b) return { x: b.x, y: b.y }; if (target && target.kind === 'node') return { x: target.x, y: target.y }; const m = Math.hypot(stick.x, stick.y); return m > .1 ? { x: p.x + stick.x / m * 2, y: p.y + stick.y / m * 2 } : { x: p.x + Math.cos(p.dir) * 2, y: p.y + Math.sin(p.dir) * 2 }; }
  return renderer.screenToWorld(mouse.x, mouse.y);
}
function input(): InputState {
  const k = (...a: string[]) => a.some(x => keys.has(x)) ? 1 : 0, a = aim(); let mx = k('KeyD', 'ArrowRight') - k('KeyA', 'ArrowLeft') + stick.x, my = k('KeyS', 'ArrowDown') - k('KeyW', 'ArrowUp') + stick.y; const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
  const busy = !!panels?.cur; return { mx: busy ? 0 : mx, my: busy ? 0 : my, aimX: a.x, aimY: a.y, attack: !busy && !placing && !tool && (mouse.down || tbtn.attack), sprint: !!k('ShiftLeft', 'ShiftRight') || m > .97 && touch, block: !!k('KeyC', 'ControlLeft', 'ControlRight') || tbtn.block, dodge };
}
function ghostTile() { const d = CONTENT.builds[placing!], w = renderer.screenToWorld(mouse.x, mouse.y); return { x: Math.floor(w.x - (d.w - 1) / 2), y: Math.floor(w.y - (d.h - 1) / 2) }; }
function tryPlace(first: boolean) { const t = ghostTile(), k = t.x + ',' + t.y; if (k === lastPlace) return; lastPlace = k; const r = game!.place(placing!, t.x, t.y); if (r.ok) { if (!CONTENT.builds[placing!].cost.every(c => avail(game!, c.id) >= c.qty)) { toast('Plus assez de matériaux.'); stopMode(); } } else if (first) app.act(r); }
function useTool() { const w = renderer.screenToWorld(mouse.x, mouse.y), x = Math.floor(w.x), y = Math.floor(w.y), S = game!.state.map.structs.filter(s => { const d = CONTENT.builds[s.def]; return x >= s.x && y >= s.y && x < s.x + d.w && y < s.y + d.h; }).sort((a, b) => Number(!!CONTENT.builds[a.def].floor) - Number(!!CONTENT.builds[b.def].floor)); if (S[0]) app.act(tool === 'demolir' ? game!.demolish(S[0].sid) : game!.repairStruct(S[0].sid)); else toast('Rien à cet endroit.'); }
cv.addEventListener('pointerdown', e => { audio.unlock(); mouse.x = e.clientX; mouse.y = e.clientY; if (!game || dead || story) return; if (panels!.cur) { app.open(null); return; } cv.focus(); if (e.button === 2) { if (placing || tool) stopMode(); else cast(0); return; } if (e.button) return; if (placing) { lastPlace = ''; mouse.down = true; tryPlace(true); } else if (tool) useTool(); else if (touch) { if (target) interact(); } else mouse.down = true; });
addEventListener('pointermove', e => { if (touch && (e.target as HTMLElement) !== cv) return; mouse.x = e.clientX; mouse.y = e.clientY; if (placing && mouse.down && game) tryPlace(false); }); addEventListener('pointerup', () => { mouse.down = false; }); addEventListener('contextmenu', e => { if (game) e.preventDefault(); });
cv.addEventListener('wheel', e => { e.preventDefault(); renderer.zoom = options.zoom = Math.max(24, Math.min(72, renderer.zoom * (e.deltaY > 0 ? .92 : 1.09))); app.saveOptions(); }, { passive: false }); addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());

// ---------- Cases : glisser, infobulles, HUD ----------
let tipEl: HTMLElement | null = null; const tip = $('#infobulle'); function hideTip() { tip.hidden = true; tipEl = null; }
document.addEventListener('pointerover', e => { if (touch || !game) return; const s = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]'); if (!s) return hideTip(); if (s === tipEl) return; if (s.classList.contains('sel') && s.closest('.fenetre')) return hideTip(); tipEl = s; let h = ''; const k = s.dataset.slot!, i = s.dataset.i!; if (k === 'don') { const id = game.state.player.skillbar[+i]; if (id) h = skillHtml(CONTENT.skills[id], game.state.player.skills[id] ?? 0); } else { const st = panels!.stackAt(k, i); if (st) h = itemHtml(game, st); } if (!h) { tip.hidden = true; return; } tip.innerHTML = h; tip.hidden = false; const r = s.getBoundingClientRect(), w = tip.offsetWidth, hh = tip.offsetHeight; tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.right + 8 + w > innerWidth ? r.left - w - 8 : r.right + 8)) + 'px'; tip.style.top = Math.max(6, Math.min(innerHeight - hh - 6, r.top)) + 'px'; });
let drag: { k: string; i: string; x: number; y: number; el: HTMLElement | null; src: string } | null = null, lastClick = { k: '', t: 0 };
document.addEventListener('pointerdown', e => { const s = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]'); if (s && e.button === 0) drag = { k: s.dataset.slot!, i: s.dataset.i!, x: e.clientX, y: e.clientY, el: null, src: s.querySelector('img')?.src ?? '' }; });
document.addEventListener('pointermove', e => { if (!drag || !drag.src || drag.k === 'shop' || drag.k === 'don') return; if (!drag.el && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) { drag.el = document.createElement('div'); drag.el.className = 'fantome'; drag.el.innerHTML = `<img alt="" src="${drag.src}">`; document.body.append(drag.el); hideTip(); } if (drag.el) { drag.el.style.transform = `translate(${e.clientX - 24}px,${e.clientY - 24}px)`; } });
document.addEventListener('pointerup', e => {
  const d = drag; drag = null; if (!d || !game) return; const g = game;
  if (d.el) { d.el.remove(); const t = document.elementFromPoint(e.clientX, e.clientY)?.closest<HTMLElement>('[data-slot]'), k = t?.dataset.slot, i = t?.dataset.i ?? ''; if (d.k === 'inv') { if (k === 'inv') g.moveItem(+d.i, +i); else if (k === 'hot') g.setHotbar(+i, g.state.player.inv[+d.i]?.id ?? null); else if (k === 'eq') app.act(g.equipItem(+d.i)); else if (k === 'box') app.act(g.transfer(panels!.id, 'versCoffre', +d.i)); else if (!t && !(e.target as HTMLElement).closest('.fenetre') && panels!.cur === 'inventaire') app.act(g.dropItem(+d.i)); } else if (d.k === 'eq' && k === 'inv') app.act(g.unequip(d.i as 'arme')); else if (d.k === 'box' && k === 'inv') app.act(g.transfer(panels!.id, 'versSac', +d.i)); else if (d.k === 'hot') { const a = g.state.player.hotbar[+d.i]; if (k === 'hot') { const b = g.state.player.hotbar[+i]; g.setHotbar(+i, a); g.setHotbar(+d.i, b); } else if (!t) g.setHotbar(+d.i, null); } panels?.invalidate(); return; }
  const key = d.k + d.i, now = performance.now();
  if (d.k === 'hot') { if (!panels!.cur) hot(+d.i); return; } if (d.k === 'don') { if (!panels!.cur) cast(+d.i); return; }
  if ((lastClick.k === key && now - lastClick.t < 350 || e.shiftKey) && panels!.cur === 'inventaire') { lastClick.k = ''; panels!.quick(d.k, d.i); } else { lastClick = { k: key, t: now }; panels!.slotClick(d.k, d.k === 'eq' ? d.i : +d.i); }
});
document.addEventListener('pointercancel', () => { drag?.el?.remove(); drag = null; });
function bindHud() {
  document.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a=panel]'); if (b && game) { const p = b.dataset.p as PanelId; app.open(panels!.cur === p ? null : p); } });
  const m = $('#manche'); let id = -1; const mv = (e: PointerEvent) => { if (e.pointerId !== id) return; const r = m.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; (m.firstElementChild as HTMLElement).style.transform = `translate(${x * 34}px,${y * 34}px)`; };
  m.addEventListener('pointerdown', e => { id = e.pointerId; m.setPointerCapture(id); mv(e); }); m.addEventListener('pointermove', mv); const up = () => { id = -1; stick.x = stick.y = 0; (m.firstElementChild as HTMLElement).style.transform = ''; }; m.addEventListener('pointerup', up); m.addEventListener('pointercancel', up);
  document.querySelectorAll<HTMLElement>('#tactile [data-t]').forEach(b => { const t = b.dataset.t!; b.addEventListener('pointerdown', () => { if (t === 'attack' || t === 'block') tbtn[t] = true; if (t === 'dodge') dodge = true; if (t === 'inter') interact(); if (t === 'pause') togglePause(); }); const u = () => { if (t === 'attack' || t === 'block') tbtn[t] = false; }; b.addEventListener('pointerup', u); b.addEventListener('pointerleave', u); b.addEventListener('pointercancel', u); });
}

// ---------- Boucle ----------
function resize() { renderer.resize(innerWidth, innerHeight, Math.min(1.5, devicePixelRatio || 1)); } addEventListener('resize', resize);
let prev = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame); const dt = Math.min(.1, (now - prev) / 1000); prev = now; audio.update(dt); if (!game) return; if (black === 2) { black = 1; return; }
  const g = game; acc = Math.min(.1, acc + dt); const S = 1 / 60; while (acc >= S) { g.update(S, input()); dodge = false; acc -= S; if (game !== g) return; }
  targT -= dt; if (targT <= 0) { targT = .1; target = panels!.cur || dead ? null : g.interactTarget(); renderer.setHighlight(target); }
  if (placing) { const t = ghostTile(); renderer.setGhost({ def: placing, ...t, ok: g.canPlace(placing, t.x, t.y).ok }); }
  renderer.render(dt); { const p = g.state.player; seenMap = g.state.map.id; seenAt = { x: p.x, y: p.y }; } if (black) { black = 0; unveil(); } hudT -= dt; if (hudT <= 0) { hudT = .1; hud!.update(.1, mode()); } panels!.update(dt);
  if (!g.state.paused) { autosave += dt; if (autosave > 60) { autosave = 0; app.save(false); } }
}
function mode() {
  if (placing) return `<b>${esc(CONTENT.builds[placing].name)}</b> ${touch ? 'Touche la carte pour poser' : 'Clic pour poser, glisser pour répéter, clic droit pour arrêter'} <button data-stop>Terminer</button>`; if (tool) return `<b>${tool === 'demolir' ? 'Démolir' : 'Réparer'}</b> Clique sur une construction <button data-stop>Terminer</button>`;
  if (pause) return `<b>Pause</b> ${orders.length ? 'À la reprise : ' + orders.map(o => esc((o.hot ? CONTENT.items[game!.state.player.hotbar[o.slot]!] : CONTENT.skills[game!.state.player.skillbar[o.slot]!])?.name ?? '')).join(', ') : 'Vise, puis choisis une compétence ou une case de la barre rapide : elle partira à la reprise (Espace)'}`; if (game!.state.raidActive) return '<b>Raid en cours</b> Défends ton domaine'; return '';
}
document.addEventListener('pointerdown', e => { if ((e.target as HTMLElement).closest('[data-stop]')) stopMode(); });
addEventListener('visibilitychange', () => { if (document.hidden && game && !dead && !story) { app.save(false); if (!pause && !game.state.paused) togglePause(); } }); addEventListener('pagehide', () => { if (game) app.save(false); });
// Ctrl sert à se garder : Ctrl+W (avancer, garde levée) fermerait l'onglet sans prévenir
addEventListener('beforeunload', e => { if (game && (keys.has('ControlLeft') || keys.has('ControlRight'))) e.preventDefault(); });
title(); requestAnimationFrame(frame);
type Hot = { snapshot(f: () => unknown): void; ready?(f: (d: { save?: string }) => void): void }; const hotApi = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;
hotApi?.snapshot(() => ({ save: game && !dead ? game.save() : undefined })); hotApi?.ready?.(d => { if (d?.save) app.loadText(d.save); });
