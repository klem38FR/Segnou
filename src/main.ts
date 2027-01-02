import type { DamageType, UnitInfo, QuestTarget, GameEvent, IGame, InputState, InteractTarget, PanelId, StationId } from './core/types';
import { QUEST_COLOR } from './core/types';
import { CONTENT } from './data';
import { newGame, loadGame } from './sim';
import { createRenderer } from './render';
import { createAudio } from './audio';
import { App, Note, Options, $, esc, itemHtml, powerHtml, skillHtml, verdict } from './ui/dom';
import { Hud } from './ui/hud';
import { Panels } from './ui/panels';
import { showTitle, hideTitle } from './ui/title';
import { Saves } from './ui/saves';
import { Table } from './ui/table';
import { Chat } from './ui/chat';
import { pwa } from './ui/pwa';
import { codeRecu } from './net/salon';
import type { Sim } from './sim/game';
import { newMonde, newPerso } from './sim/docs';
import { Combos, idsFenetre, idsJeu, lire, loadPad, padOn, padRev, reglages, rulesOf, savedPad, setPad, stickName, type Etat } from './ui/manette';
import { Navigation, type Dir } from './ui/navigation';
import { aideFenetre, aideJeu } from './ui/aide';
import { PANELS, actionOf, keyName, loadBinds, savedBinds, slotOfAction, tokensOf, withKeys } from './ui/touches';

const store = { get(k: string) { try { return localStorage.getItem(k); } catch { return null; } }, set(k: string, v: string) { try { localStorage.setItem(k, v); return true; } catch { return false; } }, del(k: string) { try { localStorage.removeItem(k); } catch { /* stockage refusé */ } }, keys() { try { return Object.keys(localStorage); } catch { return []; } } };
const NOTES = 200 /* messages gardés */, OPT = 'segnou.options';
function readOptions(): Partial<Options> { try { const o = JSON.parse(store.get(OPT) ?? '{}'); return o && typeof o === 'object' ? o : {}; } catch { return {}; } }
const cv = $<HTMLCanvasElement>('#vue'), renderer = createRenderer(cv), audio = createAudio();
const options: Options = { musique: .5, effets: .7, zoom: 44, ...readOptions() }; loadBinds(options.touches); loadPad(options.manette);
audio.setVolume('musique', options.musique); audio.setVolume('effets', options.effets);
const touch = matchMedia('(pointer:coarse)').matches; document.body.classList.toggle('tactile', touch);
/** Téléphone, debout ou couché : affichage allégé. Une tablette garde l'affichage complet. */ const petit = () => document.body.classList.toggle('mobile', touch && Math.min(innerWidth, innerHeight) <= 560); petit(); addEventListener('resize', petit);

const saves = new Saves(store, CONTENT);
let game: IGame | null = null, hud: Hud | null = null, panels: Panels | null = null, off: (() => void) | null = null;
let dead = false, story = false, placing: string | null = null, tool: 'demolir' | 'reparer' | 'tourner' | null = null, lastPlace = '', autosave = 0, acc = 0, hudT = 0;
/** Touches tenues, avec l'action qu'elles avaient quand on les a pressées. */ const held = new Map<string, string>(), mouse = { x: innerWidth / 2, y: innerHeight / 2, down: false /* pose d'une construction */ }, stick = { x: 0, y: 0 }, tbtn = { attack: false, block: false, inter: false }; let dodge = false, target: InteractTarget | null = null, targT = 0;

const app: App = {
  get game() { return game!; }, renderer, audio, options,
  open(p: PanelId | null, id?: number, station?: StationId) { if (!game || dead || story) return; if (p === 'choix' && game.pendingChoice() === 'arme' && !nearMahaut()) return toast('Mahaut a ton arme : va la voir au Gué-Perdu.', 'quete'); if (p) { stopMode(); audio.play('open'); } else if (panels!.cur) audio.play('close'); hideTip(); panels!.open(p, id, station); document.body.classList.toggle('panneau-ouvert', !!p); held.clear(); mouse.down = false; if (!p) cv.focus(); },
  toast, notes: [], act(r) { if (r.msg) toast(r.msg, r.ok ? 'bon' : 'mauvais'); if (!r.ok) audio.play('error'); return r.ok; },
  busy: () => !!panels?.cur || !!placing || !!tool, refresh() { panels?.invalidate(); }, startPlacing(d) { app.open(null); placing = d; lastPlace = ''; devant(); }, startTool(t) { app.open(null); tool = t; devant(); },
  save(manual) { if (!game || dead && !table.plusieurs) return false; if (table.mode === 'invite') { if (manual) table.sauve(); return true; } let ok = false; try { ok = saves.write(game.save(), manual); } catch (e) { console.error(e); } if (ok) table.sauvee(manual); if (manual || !ok) toast(ok ? 'Partie sauvegardée.' : "Ce navigateur refuse d'enregistrer. Télécharge la sauvegarde depuis le menu.", ok ? 'bon' : 'mauvais'); return ok; },
  quit() { table.quitte(); end(); title(); }, loadText(t) { return start(() => loadGame(CONTENT, t)); }, saveOptions() { options.touches = savedBinds(); options.manette = savedPad(); store.set(OPT, JSON.stringify(options)); },
} satisfies Omit<App, 'table'> as unknown as App;
const table = app.table = new Table(CONTENT, saves, store, {
  toast: (m, t) => toast(m, t), change: () => panels?.invalidate(), bat: dt => { if (game && !table.fige) avancer(game, dt, true); },
  entre: g => { start(() => g, true); }, sort: m => { if (table.mode === 'seul' && game) end(); title(m); },
}), chat = new Chat(app, () => game && !story ? game : null, () => cv.focus());
Object.assign(window, { SEGNOU: app }); // accès pour les tests automatisés

const nearMahaut = () => { const s = game!.state; return s.map.npcs.some(n => n.def === 'mahaut' && Math.hypot(n.x - s.player.x, n.y - s.player.y) < 6); };
/** `mark` : pictogramme ajouté au bout du message (SVG de confiance, jamais du texte du jeu). */
function toast(msg: string, tone = 'info', mark = '') {
  if (tone !== 'chat') msg = withKeys(msg); const key = msg + mark, put = (e: HTMLElement, t: string) => { e.textContent = t; if (mark) e.insertAdjacentHTML('beforeend', ' ' + mark); };
  if (game) note(msg, tone, mark);
  const box = $('#messages'), last = box.lastElementChild as HTMLElement | null;
  if (last && last.dataset.m === key) { const n = +(last.dataset.n ?? 1) + 1; last.dataset.n = '' + n; put(last, `${msg} (x${n})`); return; }
  const d = document.createElement('p'); d.className = tone; d.dataset.m = key; put(d, msg); box.append(d); while (box.children.length > 5) box.firstElementChild!.remove(); setTimeout(() => d.classList.add('part'), tone === 'quete' ? 6500 : 3800); setTimeout(() => d.remove(), tone === 'quete' ? 7000 : 4300);
}
/** Garde le message pour la fenêtre Messages ; le même à la suite ne prend qu'une ligne, à l'heure du dernier. */
function note(msg: string, tone: string, mark: string) {
  const L = app.notes, at = { day: game!.day(), hour: game!.hour() }, z: Note | undefined = L[L.length - 1];
  if (z && z.msg === msg && z.mark === mark) Object.assign(z, at, { n: z.n + 1 }); else { L.push({ msg, tone, mark, n: 1, ...at }); if (L.length > NOTES) L.shift(); }
  if (panels?.cur === 'historique') panels.invalidate(); chat.suit();
}
function stopMode() { placing = null; tool = null; renderer.setGhost(null); }
/** Une partie qui vient de commencer est rangée aussitôt : le personnage n'est plus dans le monde qu'il quitte. */
const range = (ok: boolean) => { if (ok) app.save(false); return ok; };
function title(mot = '') {
  document.body.classList.remove('enjeu'); audio.setMood('titre');
  showTitle(CONTENT, saves, anciens, {
    code: table.possible ? codeRecu() : null, mot, table, rejoint: code => { if (location.hash) history.replaceState(null, '', location.pathname + location.search); table.rejoint(code); }, addPerso: o => { const d = newPerso(CONTENT, o); return saves.range(d) ? d.id : null; },
    play: (p, m) => range(start(() => loadGame(CONTENT, saves.load(p, m)))), options,
    point: p => { const t = saves.point(p); try { if (!t || saves.room(t).plein) return false; } catch { return false; } return range(start(() => loadGame(CONTENT, t))); },
    create: (o, m) => { if (start(() => m ? loadGame(CONTENT, saves.drop(newPerso(CONTENT, o), m)) : newGame(CONTENT, o))) intro(); },
    addMonde: (o, look) => { const m = newMonde(CONTENT, o, look); return saves.addMonde(m) ? m.id : null; },
    importText: (t, sure) => { // une sauvegarde d'avant la séparation n'a pas d'identité : elle prend deux emplacements neufs
      let json: string; try { json = loadGame(CONTENT, t).save(); } catch { return { err: "Ce fichier n'est pas une sauvegarde lisible de Sègnou." }; }
      const r = saves.room(json); if (r.plein) return { err: r.plein }; if (r.remplace.length && !sure) return { ask: r.remplace.join(' et ') }; if (!start(() => loadGame(CONTENT, json))) return { err: 'Cette sauvegarde est illisible.' }; app.save(false); return {};
    },
    volume: (k, v) => { options[k] = v; audio.unlock(); audio.setVolume(k, v); app.saveOptions(); if (k === 'effets') audio.play('click'); },
  });
}
function end() { off?.(); game = null; panels?.open(null); $('#hud').hidden = true; stopMode(); dead = story = false; chat.ferme(); $('#ecran').innerHTML = ''; }
function start(make: () => IGame, chezAmi = false): boolean {
  let g: IGame; try { g = make(); } catch (e) { console.error(e); return false; }
  off?.(); game = g; app.notes.length = 0; dead = story = false; autosave = 0; hideTitle(); document.body.classList.add('enjeu'); $('#hud').hidden = false;
  if (!hud) { hud = new Hud(app); panels = new Panels(app); bindHud(); } hud.reset(); panels!.open(null);
  off = g.on(onEvent); renderer.attach(g); renderer.zoom = options.zoom; audio.attach(g); audio.setMood('auto'); resize(); cv.focus(); if (!chezAmi) table.reprend(g); return true;
}
function intro() {
  story = true; let i = 0; const r = $('#ecran'), L = CONTENT.intro; r.hidden = false;
  const show = () => { r.innerHTML = `<div class="recit"><p>${esc(game!.words(L[i]))}</p><div class="rang"><button id="passer">Passer</button><button class="fort" id="suite">${i < L.length - 1 ? 'Suite' : 'Se mettre au travail'}</button></div></div>`; $('#suite').focus(); $('#suite').onclick = () => { if (++i < L.length) show(); else fin(); }; $('#passer').onclick = fin; };
  const fin = () => { r.hidden = true; r.innerHTML = ''; story = false; cv.focus(); app.save(false); }; if (L.length) show(); else fin();
}
/** Fondu au noir quand le décor change d'un coup : le noir est peint avant l'image qui redessine tout le terrain (0,25 s environ). */
const still = matchMedia('(prefers-reduced-motion:reduce)'); let black = 0, seenMap = '', seenAt = { x: 0, y: 0 };
function veil() { const s = game!.state, p = s.player, jump = seenMap !== s.map.id || Math.hypot(p.x - seenAt.x, p.y - seenAt.y) > 16; if (!jump) return; const f = $('#fondu'); f.getAnimations().forEach(a => a.cancel()); f.hidden = false; black = 2; }
function unveil() { const f = $('#fondu'); if (still.matches) { f.hidden = true; return; } const a = f.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 350, easing: 'ease-out' }); a.onfinish = () => { f.hidden = true; }; }
function overlay(cls: string, h: string, btn: string, fn: () => void) { const r = $('#ecran'); r.hidden = false; r.innerHTML = `<div class="recit ${cls}">${h}<div class="rang"><button class="fort" id="suite">${btn}</button></div></div>`; $('#suite').focus(); $('#suite').onclick = () => { r.hidden = true; r.innerHTML = ''; fn(); cv.focus(); }; }
function onEvent(e: GameEvent) {
  if (e.type === 'toast') toast(e.msg, e.tone, e.item && game ? verdict(game, e.item) : ''); else if (e.type === 'changed') panels?.invalidate(); else if (e.type === 'open') app.open(e.panel, e.id, e.station);
  else if (e.type === 'choice' && e.kind === 'arme') { /* Mahaut le propose elle-même, à la remise de sa quête */ }
  else if (e.type === 'choice') { const g = game!; setTimeout(() => { if (g === game && g.pendingChoice() && !panels?.cur && !g.state.map.creatures.some(c => !c.ally && c.hp > 0 && c.aiState === 'chase')) app.open('choix'); }, 900); }
  else if (e.type === 'map') veil();
  else if (e.type === 'chat') { toast(`${e.who} : ${e.msg}`, 'chat'); }
  else if (e.type === 'ferme') app.open(null); else if (e.type === 'debout') { dead = false; const r = $('#ecran'); if (r.querySelector('.mort')) { r.hidden = true; r.innerHTML = ''; } }
  else if (e.type === 'death') { panels?.open(null); stopMode(); dead = true; held.clear(); const g = game!, d = g.duelInfo(); if (d && d.moi && d.phase !== 'salon') return; /* duel perdu : il regarde la fin, puis tout lui est rendu */ setTimeout(() => { if (g !== game || !dead) return; const a = g.arenaInfo(), n = g.others().length; overlay('mort', `<h2>Tu es tombé</h2><p>${a.inside ? `${n ? '' : `La vague ${a.wave} a eu raison de toi. `}Ici, tu ne perds rien : tes affaires, tes deniers et ce que les vagues remportées ont donné restent à toi.${n ? ' Si un allié remporte la vague, tu reviens à la suivante.' : ''}` : `${n ? 'Un allié peut te relever sur place : deux secondes à côté de toi, sans prendre de coup. ' : ''}Si tu repars de ta couche, une partie de tes deniers et tes matériaux resteront ici, à reprendre.`}</p>`, a.inside ? "Sortir de l'arène" : 'Repartir de ta couche', () => { dead = false; g.respawn(); }); }, 1200); }
  else if (e.type === 'victory') { story = true; overlay('', '<h2>Sègnou</h2><p>On ne te demande plus ton nom sur la route : on ôte son chapeau. Le domaine est à toi, et ceux qui y vivent aussi comptent sur toi. Rien ne t\'empêche de continuer.</p>', 'Continuer à régner', () => { story = false; }); }
}

// ---------- Entrées ----------
/** Touches qui servent à parcourir une fenêtre ouverte : on les laisse au navigateur. */
const NAV = ['Tab', 'Space', 'Enter'];
let ctrl = false; // Ctrl tenu : voir beforeunload
addEventListener('keydown', e => {
  ctrl = e.ctrlKey; if (!game || (e.target as HTMLElement).matches?.('input:not([type=range]):not([type=checkbox]),textarea,select') || e.metaKey) { if (e.code === 'Escape' && panels?.cur) app.open(null); return; }
  if (!story && !e.repeat && !panels!.cur && actionOf(tokensOf(e)) === 'chat') { e.preventDefault(); chat.ouvre(); return; }
  if (dead || story) return; const cur = panels!.cur, a = actionOf(tokensOf(e)), field = !!cur && !!(e.target as HTMLElement).matches?.('input'); if ((a && !field || e.ctrlKey) && !(cur && NAV.includes(e.code))) e.preventDefault();
  if (e.repeat) return;
  if (e.code === 'Escape' && (cur || placing || tool)) { if (cur) app.open(null); else stopMode(); return; }
  if (!a) return; if (a === 'outil' && !cur && (placing || tool)) { pivote(); return; } if (cur) { if (NAV.includes(e.code)) return; if (PANELS.has(a)) run(a); else if (a === 'interagir' || a === 'gerer') app.open(null); return; }
  held.set(e.code, a); run(a);
});
addEventListener('keyup', e => { ctrl = e.ctrlKey; held.delete(e.code); }); addEventListener('blur', () => { ctrl = false; held.clear(); mouse.down = false; });
/** Ctrl sert à rouler, et Ctrl+W ferme l'onglet sans qu'une page puisse l'empêcher : le navigateur demande alors confirmation. */
addEventListener('beforeunload', e => { if (ctrl && game) e.preventDefault(); });
/** L'équipement pris en main se voit dans la case du clic gauche : seul un refus mérite un message. */
function nextHand() { const r = game?.nextHand(); if (r && !r.ok) app.act(r); }
/** Effet immédiat d'une action. Celles qui durent (marcher, frapper, se garder) sont lues dans `held` à chaque image. */
function run(a: string) {
  const g = game; if (!g) return; const n = slotOfAction(a);
  if (PANELS.has(a)) app.open(panels!.cur === a ? null : a as PanelId); else if (n) slot(n); else if (a === 'main2') { if (combo()) slot(0); } else if (a === 'roulade') dodge = true; else if (a === 'chat') chat.ouvre(); else if (a === 'interagir') interact(); else if (a === 'outil') nextHand(); else if (a === 'gerer') gerer(); else if (a === 'pouvoir') app.act(g.usePower());
  else if (a === 'zoomPlus') zoomBy(1.09); else if (a === 'zoomMoins') zoomBy(.92);
}
/** Arme à deux mains et compétence placée sur le clic droit : il la lance au lieu de lever la garde. */
const combo = () => !!game && game.rightBar() && !!game.state.player.bar[0];
/** Case de la barre : objet ou compétence. */
function slot(i: number) { if (!game) return; if (!game.state.player.bar[i]) return toast('Case vide : glisse ici un objet, une compétence ou une capacité.'); app.act(game.useBar(i)); }
/** Poste de travail à portée de main : ouvre le Domaine sur sa fiche. */
function gerer() { const sid = game?.postNear() ?? null; if (sid === null) toast('Approche-toi d\'un atelier, d\'un bâtiment de production, d\'une parcelle ou d\'un poste de garde.'); else app.open('domaine', sid); }
function interact() { if (!game) return; const r = game.interact(); if (r.msg) toast(r.msg, r.ok ? 'info' : 'mauvais'); }
/** Ce que visent le tactile et la manette : les créatures, et en duel les adversaires avec leurs familiers. */
const cibles = (g: IGame): { x: number; y: number }[] => [...g.state.map.creatures.filter(c => c.hp > 0 && g.adverse(c)), ...g.others().flatMap(o => (o.ennemi && !o.over && o.corps ? [o.corps] : []))];
function aim() {
  if (padOn() && game) return viser();
  if (touch && game) { const p = game.state.player; let b: { x: number; y: number } | null = null, d = 8; for (const c of cibles(game)) { const q = Math.hypot(c.x - p.x, c.y - p.y); if (q < d) { d = q; b = c; } } if (b) return { x: b.x, y: b.y }; if (target && target.kind === 'node') return { x: target.x, y: target.y }; const m = Math.hypot(stick.x, stick.y); return m > .1 ? { x: p.x + stick.x / m * 2, y: p.y + stick.y / m * 2 } : { x: p.x + Math.cos(p.dir) * 2, y: p.y + Math.sin(p.dir) * 2 }; }
  return renderer.screenToWorld(mouse.x, mouse.y);
}
function input(): InputState {
  const on = [...held.values()], k = (a: string) => on.includes(a) ? 1 : 0, a = aim(); let mx = k('droite') - k('gauche') + stick.x + etat.marche.x, my = k('bas') - k('haut') + stick.y + etat.marche.y; const m = Math.hypot(mx, my); if (m > 1) { mx /= m; my /= m; }
  const busy = !!panels?.cur, free = !busy && !placing && !tool; return { mx: busy ? 0 : mx, my: busy ? 0 : my, aimX: a.x, aimY: a.y, attack: free && (!!k('main1') || tbtn.attack || etat.visee.m > .45 && !reglages.viseSeule), attack2: free && !combo() && (!!k('main2') || tbtn.block), sprint: !!k('courir') || course || m > .97 && touch, block: !!k('garde'), dodge, interact: !busy && (!!k('interagir') || tbtn.inter) };
}
function ghostTile() { const d = CONTENT.builds[placing!], w = renderer.screenToWorld(mouse.x, mouse.y); return { x: Math.floor(w.x - (d.w - 1) / 2), y: Math.floor(w.y - (d.h - 1) / 2) }; }
/** Tourne d'un quart de tour la pièce à poser ; faux si elle n'a qu'un sens. */
function pivote() { const t = placing && CONTENT.builds[placing].turn; if (!t) return false; placing = t; lastPlace = ''; audio.play('click'); return true; }
function tryPlace(first: boolean) { const t = ghostTile(), k = t.x + ',' + t.y; if (k === lastPlace) return; lastPlace = k; const def = placing!, r = game!.place(def, t.x, t.y); if (r.ok) { if (r.msg && /^Plan/.test(r.msg)) toast(r.msg, 'info'); } else if (first) app.act(r); }
function useTool() { const w = renderer.screenToWorld(mouse.x, mouse.y), x = Math.floor(w.x), y = Math.floor(w.y), S = game!.state.map.structs.filter(s => { const d = CONTENT.builds[s.def]; return x >= s.x && y >= s.y && x < s.x + d.w && y < s.y + d.h; }).sort((a, b) => Number(!!CONTENT.builds[a.def].floor) - Number(!!CONTENT.builds[b.def].floor)); const P = game!.state.map.plans?.find(q => { const d = CONTENT.builds[q.def]; return x >= q.x && y >= q.y && x < q.x + d.w && y < q.y + d.h; }); const V = tool === 'tourner' ? S.find(s => CONTENT.builds[s.def].turn)?.sid ?? P?.pid ?? S[0]?.sid : undefined; if (V !== undefined) app.act(game!.turnStruct(V)); else if (P && !S.length) app.act(tool === 'demolir' ? game!.removePlan(P.pid) : game!.contribute(P.pid)); else if (S[0]) app.act(tool === 'demolir' ? game!.demolish(S[0].sid) : game!.repairStruct(S[0].sid)); else toast('Rien à cet endroit.'); }
// le premier bouton sert aux fenêtres, à la pose et au tactile ; `swallow` empêche alors le mousedown qui suit de déclencher une action
let swallow = false;
cv.addEventListener('pointerdown', e => {
  audio.unlock(); mouse.x = e.clientX; mouse.y = e.clientY; if (!game || dead || story) return; swallow = false; if (panels!.cur) { swallow = true; app.open(null); return; } cv.focus();
  if (placing || tool) { swallow = true; if (e.button === 2) stopMode(); else if (!e.button) { if (placing) { lastPlace = ''; mouse.down = true; tryPlace(true); } else useTool(); } } else if (touch) { swallow = true; if (target) interact(); }
});
// un second bouton pressé pendant que le premier est tenu ne produit pas de pointerdown
cv.addEventListener('mousedown', e => { if (e.button) e.preventDefault(); if (swallow) { swallow = false; return; } if (touch || !game || dead || story || panels!.cur || placing || tool) return; const c = 'Mouse' + e.button, a = actionOf([c]); if (a) { held.set(c, a); run(a); } });
addEventListener('mouseup', e => { if (game && e.button > 2) e.preventDefault(); held.delete('Mouse' + e.button); if (!e.button) mouse.down = false; });
addEventListener('pointermove', e => { if (touch && (e.target as HTMLElement) !== cv) return; mouse.x = e.clientX; mouse.y = e.clientY; if (placing && mouse.down && game) tryPlace(false); }); addEventListener('pointerup', () => { mouse.down = false; for (const c of [...held.keys()]) if (c.startsWith('Mouse')) held.delete(c); }); addEventListener('contextmenu', e => { if (!game) return; e.preventDefault(); const s = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]'); if (s && panels!.cur === 'coffre') panels!.one(s.dataset.slot!, +s.dataset.i!); });
function zoomBy(f: number) { renderer.zoom = options.zoom = Math.max(24, Math.min(72, renderer.zoom * f)); app.saveOptions(); }
// ---------- Manette ----------
const VIDE: Etat = { down: [], marche: { x: 0, y: 0, m: 0 }, visee: { x: 0, y: 0, m: 0 } };
let etat = VIDE, padIndex = -1, connue = '', course = false, courseT = 0, vise = { x: 1, y: 0, t: -1e9 }, pas: { d: Dir | null; t: number } = { d: null, t: 0 }, pose = false, aideT = 0;
const combos = new Combos(), nav = new Navigation(app, () => panels, (d, t) => lacher(d, t, false, false)), croix = new Set<Dir>();
/** Le curseur de pose part juste devant le personnage. */
function devant() { if (!padOn() || !game) return; const p = game.state.player, s = renderer.worldToScreen(p.x + Math.cos(p.dir) * 2, p.y + Math.sin(p.dir) * 2); mouse.x = s.x; mouse.y = s.y; }
/** Visée à la manette : le joystick, à la distance de l'ennemi qui s'y trouve ; au repos, l'ennemi ou la ressource proche, sinon droit devant. */
function viser() {
  const p = game!.state.player, now = performance.now(), v = etat.visee, on = v.m > .1, a = on || now - vise.t < 600 ? Math.atan2(vise.y, vise.x) : null; let b: { x: number; y: number } | null = null, d = a === null ? 8 : 11, far = 0;
  for (const c of cibles(game!)) { const q = Math.hypot(c.x - p.x, c.y - p.y), w = a === null ? 0 : Math.atan2(c.y - p.y, c.x - p.x) - a; if (q < d && Math.abs(Math.atan2(Math.sin(w), Math.cos(w))) < .4) { d = q; b = c; far = q; } }
  if (a !== null) { const r = far || 2 + 3 * v.m; return { x: p.x + Math.cos(a) * r, y: p.y + Math.sin(a) * r }; }
  if (b) return { x: b.x, y: b.y }; if (target?.kind === 'node') return { x: target.x, y: target.y }; const m = etat.marche; return m.m ? { x: p.x + m.x / m.m * 2, y: p.y + m.y / m.m * 2 } : { x: p.x + Math.cos(p.dir) * 2, y: p.y + Math.sin(p.dir) * 2 };
}
/** L'affichage suit l'appareil en main : boutons de la manette, ou touches du clavier. */
function appareil() {
  const on = padOn(); document.body.classList.toggle('manette', on); hideTip(); panels?.invalidate();
  if (!on) { etat = VIDE; course = pose = false; croix.clear(); combos.drop(); for (const c of [...held.keys()]) if (c.startsWith('P:')) held.delete(c); nav.quitte(); }
}
const reprend = (e: Event) => { if (e.isTrusted && padOn() && setPad(false)) appareil(); };
addEventListener('keydown', reprend, true); addEventListener('pointerdown', reprend, true); addEventListener('wheel', reprend, { capture: true, passive: true }); addEventListener('pointermove', e => { if (Math.abs(e.movementX) + Math.abs(e.movementY) > 4) reprend(e); }, true);
addEventListener('gamepadconnected', () => panels?.invalidate());
addEventListener('gamepaddisconnected', e => { panels?.invalidate(); if (e.gamepad.index !== padIndex || !padOn()) return; setPad(false); appareil(); toast('Manette débranchée.', 'mauvais'); });
const contexte = () => (!$('#ecran').hidden || $('.quantite') ? 'ecran' : panels?.cur ? 'fenetre' : !game ? 'ecran' : placing || tool ? 'pose' : 'jeu');
let regles = { k: '', l: rulesOf([]) };
function lesRegles(ctx: string) { const k = ctx + padRev(); if (regles.k !== k) regles = { k, l: rulesOf(ctx === 'jeu' ? idsJeu : [...idsFenetre, ...(ctx === 'ecran' ? [] : ctx === 'pose' ? ['menu'] : ['menu', 'inventaire'])]) }; return regles.l; }
function manette(now: number, dt: number) {
  const L = [...(navigator.getGamepads?.() ?? [])].flatMap(g => (g?.connected ? [{ g, e: lire(g) }] : [])), u = L.find(q => q.e.down.length || q.e.marche.m > .3 || q.e.visee.m > .3);
  if (u) { padIndex = u.g.index; if (setPad(true, u.g.id)) { appareil(); audio.unlock(); if (connue !== u.g.id) { connue = u.g.id; toast('Manette détectée.', 'bon'); } } }
  const e = padOn() ? L.find(q => q.g.index === padIndex)?.e ?? VIDE : VIDE, ctx = contexte();
  if (panels?.saisie) { panels.lireManette(e.down, now); combos.held = [...e.down]; etat = VIDE; return; }
  if (!padOn()) return; if (combos.held.length < e.down.length) audio.unlock();
  etat = ctx === 'jeu' || ctx === 'pose' ? { ...e, visee: ctx === 'jeu' ? e.visee : VIDE.visee } : { ...VIDE, down: e.down }; if (etat.visee.m > .1) vise = { x: e.visee.x, y: e.visee.y, t: now }; if (!e.marche.m) course = false;
  for (const v of combos.update(e.down, lesRegles(ctx), ctx)) if (ctx === 'jeu' && !v.id.startsWith('f-')) enJeu(v.id, v.on, now); else if (v.id.startsWith('f-')) enFenetre(v.id, v.on, ctx); else if (!v.on) held.delete('P:' + v.id); else if (ctx === 'pose') stopMode(); else if (v.id === 'menu') app.open(null); else { nav.pose(); run(v.id); }
  if (ctx === 'jeu') { croix.clear(); return; }
  // direction tenue : un pas, une attente, puis des pas rapprochés
  const s = e.marche, d: Dir | null = [...croix].pop() ?? (ctx !== 'pose' && s.m > .5 ? (Math.abs(s.x) > Math.abs(s.y) ? (s.x > 0 ? 'droite' : 'gauche') : s.y > 0 ? 'bas' : 'haut') : null);
  if (d !== pas.d) { pas = { d, t: .36 }; if (d) avance(d, ctx); } else if (d && (pas.t -= dt) <= 0) { pas.t = .085; avance(d, ctx); }
  if (ctx === 'pose') { mouse.x = Math.max(0, Math.min(innerWidth, mouse.x + e.visee.x * dt * 620)); mouse.y = Math.max(0, Math.min(innerHeight, mouse.y + e.visee.y * dt * 620)); if (pose && placing) tryPlace(false); } else { nav.suit(); nav.defile(e.visee.x, e.visee.y, dt); }
}
function avance(d: Dir, ctx: string) { if (ctx !== 'pose') return nav.va(d); const z = renderer.zoom; if (d === 'gauche' || d === 'droite') mouse.x += d === 'droite' ? z : -z; else mouse.y += d === 'bas' ? z : -z; }
function enJeu(id: string, on: boolean, now: number) {
  if (!on) { held.delete('P:' + id); if (id === 'courir' && now - courseT > 350) course = false; return; } if (dead || story) return;
  // un appui bref fait courir jusqu'à l'arrêt, un appui tenu seulement tant qu'il dure
  if (id === 'courir') { course = !course; courseT = now; return; } held.set('P:' + id, id); run(id);
}
function enFenetre(id: string, on: boolean, ctx: string) {
  if (/^f-(haut|bas|gauche|droite)$/.test(id)) { const d = id.slice(2) as Dir; croix.delete(d); if (on) croix.add(d); return; }
  if (id === 'f-valider' && !on) pose = false; if (!on) return;
  if (ctx === 'pose') { if (id === 'f-retour') stopMode(); else if (id === 'f-saisir') pivote(); else if (id === 'f-valider') { if (placing) { lastPlace = ''; pose = true; tryPlace(true); } else useTool(); } return; }
  if (id === 'f-valider') nav.valide(); else if (id === 'f-retour') { if (!nav.retour()) app.open(null); } else if (id === 'f-second') nav.second(); else if (id === 'f-saisir') nav.saisit(); else if (id === 'f-tabG') nav.onglet(-1); else if (id === 'f-tabD') nav.onglet(1); else nav.menu(id === 'f-menuD' ? 1 : -1);
}
/** Liste des combinaisons, à gauche en jeu et sous les fenêtres. */
function aide(dt: number) {
  const v = $('#viseur'), c = contexte(); v.hidden = !padOn() || c !== 'pose'; if (!v.hidden) v.style.transform = `translate(${mouse.x}px,${mouse.y}px)`; if ((aideT -= dt) > 0) return; aideT = .08;
  const a = $('#aide'), on = padOn() && c !== 'pose' && !dead && (c !== 'jeu' || reglages.aide); a.hidden = !on; if (!on) return; a.className = c === 'jeu' ? 'a-jeu' + (combos.held.length ? ' tenu' : '') : 'a-fenetre';
  const h = c === 'jeu' ? aideJeu(game!, combos.held) : aideFenetre(c === 'fenetre' ? panels!.enArsenal() ? 'arsenal' : panels!.cur : null, nav.pris, document.querySelectorAll('#panneau .onglets .puce:not(:disabled)').length > 1); if (a.dataset.h !== h) { a.dataset.h = h; a.innerHTML = h; }
}

cv.addEventListener('wheel', e => { e.preventDefault(); if (!game || dead || story || !e.deltaY) return; const a = actionOf([e.deltaY > 0 ? 'WheelDown' : 'WheelUp']); if (a && (!panels!.cur || PANELS.has(a))) run(a); }, { passive: false }); addEventListener('pointerdown', () => audio.unlock()); addEventListener('keydown', () => audio.unlock());

// ---------- Cases : glisser, infobulles, HUD ----------
let tipEl: HTMLElement | null = null; const tip = $('#infobulle'); function hideTip() { tip.hidden = true; tipEl = null; }
document.addEventListener('pointerover', e => { if (touch || !game) return; const s = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]'); if (!s) return hideTip(); if (s === tipEl) return; if (s.classList.contains('sel') && s.closest('.fenetre')) return hideTip(); tipEl = s; let h = ''; const k = s.dataset.slot!, i = s.dataset.i!; const b = k === 'bar' ? game.state.player.bar[+i] : null; if (b?.k === 'don') h = skillHtml(game, CONTENT.skills[b.id]); else if (b?.k === 'pouvoir') h = powerHtml(game, b.id); else if (k === 'objet') h = powerHtml(game, i); else { const st = panels!.stackAt(k, i); if (st) h = itemHtml(game, st); } if (!h) { tip.hidden = true; return; } tip.innerHTML = h; tip.hidden = false; tip.classList.remove('large'); const duel = tip.querySelector<HTMLElement>('.duel'); tip.style.width = duel ? Math.min(innerWidth - 12, duel.style.getPropertyValue('--n') === '2' ? 780 : 580) + 'px' : ''; if (duel && tip.offsetHeight > innerHeight - 12) duel.classList.add('serre'); /* l'essentiel seulement : la fiche du Sac garde le détail */ if (!duel && tip.offsetHeight > innerHeight - 12 && innerWidth > 640) tip.classList.add('large'); const r = s.getBoundingClientRect(), w = tip.offsetWidth, hh = tip.offsetHeight; tip.style.left = Math.max(6, Math.min(innerWidth - w - 6, r.right + 8 + w > innerWidth ? r.left - w - 8 : r.right + 8)) + 'px'; tip.style.top = Math.max(6, Math.min(innerHeight - hh - 6, r.top)) + 'px'; });
let drag: { k: string; i: string; x: number; y: number; el: HTMLElement | null; src: string; win: boolean /* pris dans une fenêtre */ } | null = null, lastClick = { k: '', t: 0 };
document.addEventListener('pointerdown', e => { const s = (e.target as HTMLElement).closest<HTMLElement>('[data-slot]'); if (s && e.button === 0 && s.dataset.slot !== 'prise') drag = { k: s.dataset.slot!, i: s.dataset.i!, x: e.clientX, y: e.clientY, el: null, src: s.querySelector('img')?.src ?? '', win: !!s.closest('.fenetre') }; });
document.addEventListener('pointermove', e => { if (!drag || !drag.src || drag.k === 'shop') return; if (!drag.el && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) > 7) { drag.el = document.createElement('div'); drag.el.className = 'fantome'; drag.el.innerHTML = `<img alt="" src="${drag.src}">`; document.body.append(drag.el); hideTip(); } if (drag.el) { drag.el.style.transform = `translate(${e.clientX - 24}px,${e.clientY - 24}px)`; } });
/** Dépose ce qui a été pris sur une case `t`, ou en dehors de toute case. Avec Maj, la quantité est demandée. */
function lacher(d: { k: string; i: string; win: boolean }, t: HTMLElement | null, shift: boolean, dehors: boolean) {
  const g = game!, k = t?.dataset.slot, i = t?.dataset.i ?? '';
  if (d.k === 'inv') { if (k === 'inv') g.moveItem(+d.i, +i); else if (k === 'bar') { const s = g.state.player.inv[+d.i]; if (s) app.act(g.setBar(+i, { k: 'objet', id: s.id })); } else if (k === 'eq') app.act(g.equipItem(+d.i, i === 'bouclier' ? 2 : 1)); else if (k === 'box') { if (shift) panels!.askQty('inv', +d.i, n => app.act(g.transfer(panels!.id, 'versCoffre', +d.i, n))); else app.act(g.transfer(panels!.id, 'versCoffre', +d.i)); } else if (!t && dehors && panels!.cur === 'inventaire') { if (shift) panels!.askQty('inv', +d.i, n => app.act(g.dropItem(+d.i, n))); else app.act(g.dropItem(+d.i)); } } else if (d.k === 'eq' && k === 'inv') app.act(g.unequip(d.i as 'arme')); else if (d.k === 'eq' && k === 'eq' && d.i !== i && ['arme', 'bouclier'].includes(d.i) && ['arme', 'bouclier'].includes(i)) app.act(g.swapHands()); else if (d.k === 'eq' && k === 'box') { if (panels!.enArsenal()) app.act(g.unequip(d.i as 'arme', panels!.id)); } else if (d.k === 'box' && k === 'eq') panels!.revet('box', +d.i, i === 'bouclier' ? 2 : 1); else if (d.k === 'box' && k === 'inv') { if (shift) panels!.askQty('box', +d.i, n => app.act(g.transfer(panels!.id, 'versSac', +d.i, n))); else app.act(g.transfer(panels!.id, 'versSac', +d.i)); } else if (d.k === 'arbre' && k === 'bar') app.act(g.setBar(+i, { k: 'don', id: d.i })); else if (d.k === 'objet' && k === 'bar') app.act(g.setBar(+i, { k: 'pouvoir', id: d.i })); else if (d.k === 'bar') { const B = g.state.player.bar, a = B[+d.i]; if (k === 'bar' && i !== d.i) { const b = B[+i]; if (app.act(g.setBar(+i, a)) && !(b?.k === 'objet' && d.i === '0')) g.setBar(+d.i, b); } else if (!t && !(d.win && !dehors)) g.setBar(+d.i, null); }
  panels?.invalidate();
}
document.addEventListener('pointerup', e => {
  const d = drag; drag = null; if (!d || !game) return; const g = game;
  if (d.el) { d.el.remove(); const at = document.elementFromPoint(e.clientX, e.clientY); lacher(d, at?.closest<HTMLElement>('[data-slot]') ?? null, e.shiftKey, !(d.k === 'inv' ? e.target as HTMLElement /* au doigt, reste la case de départ */ : at)?.closest('.fenetre')); return; }
  const key = d.k + d.i, now = performance.now();
  if (d.k === 'arbre') return; if (d.k === 'bar') { if (!panels!.cur) slot(+d.i); else if (!d.win) panels!.grab(g.state.player.bar[+d.i]); return; } if (d.k === 'objet') { if (!panels!.cur) app.act(g.usePower(d.i)); else panels!.grab({ k: 'pouvoir', id: d.i }); return; }
  if (d.k === 'eq' && !d.win && panels!.cur === 'coffre') return; // la barre du bas ne range pas l'arme tenue
  if (d.k === 'eq' && !panels!.cur) { if (d.i !== 'bouclier') nextHand(); return; }
  if ((lastClick.k === key && now - lastClick.t < 350 || e.shiftKey) && panels!.cur === 'inventaire') { lastClick.k = ''; panels!.quick(d.k, d.i); } else { lastClick = { k: key, t: now }; panels!.slotClick(d.k, d.k === 'eq' || d.k === 'garde' ? d.i : +d.i); }
});
document.addEventListener('pointercancel', () => { drag?.el?.remove(); drag = null; });
function bindHud() {
  $('#poste-b').addEventListener('click', gerer);
  const plus = $('#plus'), ouvre = (v: boolean) => { $('#nav').classList.toggle('ouvert', v); plus.setAttribute('aria-expanded', '' + v); }; plus.addEventListener('click', () => ouvre(plus.getAttribute('aria-expanded') !== 'true')); $('.suite-n').addEventListener('click', () => ouvre(false));
  addEventListener('pointerdown', e => { const t = e.target as HTMLElement; if (!t.closest('#nav')) ouvre(false); if (!t.closest('#suivi')) $('#suivi').classList.remove('ouvert'); }); /* toucher ailleurs replie */
  $('#hud').addEventListener('click', e => { if ((e.target as HTMLElement).closest('#suivi') && document.body.classList.contains('mobile')) $('#suivi').classList.toggle('ouvert'); });
  document.addEventListener('click', e => { const b = (e.target as HTMLElement).closest<HTMLElement>('[data-a=panel]'); if (b && game) { const p = b.dataset.p as PanelId; app.open(panels!.cur === p ? null : p); } });
  const m = $('#manche'); let id = -1; const mv = (e: PointerEvent) => { if (e.pointerId !== id) return; const r = m.getBoundingClientRect(); let x = (e.clientX - r.left - r.width / 2) / (r.width / 2), y = (e.clientY - r.top - r.height / 2) / (r.height / 2); const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; (m.firstElementChild as HTMLElement).style.transform = `translate(${x * 34}px,${y * 34}px)`; };
  m.addEventListener('pointerdown', e => { id = e.pointerId; m.setPointerCapture(id); mv(e); }); m.addEventListener('pointermove', mv); const up = () => { id = -1; stick.x = stick.y = 0; (m.firstElementChild as HTMLElement).style.transform = ''; }; m.addEventListener('pointerup', up); m.addEventListener('pointercancel', up);
  document.querySelectorAll<HTMLElement>('#tactile [data-t]').forEach(b => { const t = b.dataset.t!; if (t === 'chat') { b.onclick = () => chat.ouvre(); return; } /* au relâché : l'appui reprendrait le curseur à la ligne de saisie */ b.addEventListener('pointerdown', () => { if (t === 'block' && combo()) slot(0); else if (t === 'attack' || t === 'block') tbtn[t] = true; if (t === 'dodge') dodge = true; if (t === 'inter') { tbtn.inter = true; interact(); } if (t === 'outil') nextHand(); }); const u = () => { if (t === 'attack' || t === 'block' || t === 'inter') tbtn[t] = false; }; b.addEventListener('pointerup', u); b.addEventListener('pointerleave', u); b.addEventListener('pointercancel', u); });
}

// ---------- Boucle ----------
function resize() { renderer.resize(innerWidth, innerHeight, Math.min(1.5, devicePixelRatio || 1)); } addEventListener('resize', resize);
let prev = performance.now();
function frame(now: number) {
  requestAnimationFrame(frame); const vrai = Math.min(1, (now - prev) / 1000) /* au-delà, l'onglet dormait */, dt = Math.min(.1, vrai); prev = now; audio.update(dt); manette(now, dt); aide(dt); if (!game) return; if (table.mode !== 'invite') { const s = game.state; s.played = (s.played ?? 0) + vrai; s.player.played = (s.player.played ?? 0) + vrai; } if (black === 2) { black = 1; return; }
  const g = game; if (!table.fige) avancer(g, dt); if (game !== g) return;
  targT -= dt; if (targT <= 0) { targT = .1; target = panels!.cur || dead ? null : g.interactTarget(); renderer.setHighlight(target); }
  if (placing) { const t = ghostTile(); renderer.setGhost({ def: placing, ...t, ok: g.canPlace(placing, t.x, t.y).ok }); }
  station(dt); renderer.render(dt); guide(dt); { const p = g.state.player; seenMap = g.state.map.id; seenAt = { x: p.x, y: p.y }; } if (black) { black = 0; unveil(); } hudT -= dt; if (hudT <= 0) { hudT = .1; hud!.update(.1, mode()); renderer.interactKey = touch && !padOn() ? 'Agir' : keyName('interagir', true); if (touch) { $('[data-t=inter]').classList.toggle('pret', !!target); hud!.cale(); } } panels!.update(dt);
  autosave += dt; if (autosave > 60) { autosave = 0; app.save(false); }
}
/** Fait avancer la partie de `dt` secondes, par pas réguliers. `absent` : onglet caché, le joueur ne touche à rien. Seule l'introduction d'une partie neuve la retient. */
const RIEN: InputState = { mx: 0, my: 0, aimX: NaN, aimY: NaN, attack: false, sprint: false, block: false, dodge: false };
function avancer(g: IGame, dt: number, absent = false) { const S = 1 / 60; acc = Math.min(absent ? .3 : .1, acc + dt); while (acc >= S) { acc -= S; if (!story) { const i = absent ? RIEN : input(); dodge = false; /* avant le pas : une erreur ne répète pas la roulade */ g.update(S, i); } table.tick(S); if (game !== g) return; } }
/** Souris posée deux secondes sur un atelier : sa zone de travail apparaît en vert ; sur une parcelle, celles qu'un même villageois tient. */
let areaOf = -1, areaT = 0;
function station(dt: number) {
  const g = game!, pad = padOn(), w = pad ? target?.kind === 'struct' ? target : { x: -9, y: -9 } : renderer.screenToWorld(mouse.x, mouse.y), free = !touch && !panels!.cur && !dead && !placing && !tool && g.state.map.kind !== 'grotte';
  const s = free ? g.state.map.structs.find(s => { const d = CONTENT.builds[s.def]; return (d.station || d.farm && g.state.map === g.state.world) && w.x >= s.x && w.y >= s.y - 0.4 && w.x < s.x + d.w && w.y < s.y + d.h; }) : undefined; const id = s && (pad || document.elementFromPoint(mouse.x, mouse.y) === cv) ? s.sid : -1; // lire ce qui est sous la souris coûte une mise en page : seulement au-dessus d'un poste
  if (id !== areaOf) { areaOf = id; areaT = 0; renderer.setArea(null); } else if (id >= 0 && areaT < 2) { areaT += dt; if (areaT >= 2) renderer.setArea(id); }
}
/** Flèche vers la prochaine étape de quête, et fiche de l'unité survolée, près de l'état du joueur pour laisser le centre libre. */
/** Ce qu'une cible encaisse bien ou mal : de quoi choisir son arme avant de frapper. */
const ELEM: Record<DamageType, string> = { physique: 'physique', feu: 'feu', givre: 'givre', poison: 'poison', sacre: 'sacré' };
function defenses(u: UnitInfo): string {
  const l = Object.entries(u.res ?? {}) as [DamageType, number][], dit = (k: 1 | -1) => l.filter(q => q[1] * k > 0).sort((a, b) => (b[1] - a[1]) * k).map(([t, v]) => `${ELEM[t]} ${Math.abs(v)} %`).join(', '), fort = dit(1), faible = dit(-1);
  return `${u.armor ? `<small>Armure : -${u.armor} % physique</small>` : ''}${fort ? `<small>Résiste : ${fort}</small>` : ''}${faible ? `<small class="craint">Craint : ${faible}</small>` : ''}`;
}
let goalT = 0, goal: QuestTarget | null = null, unitT = 0; const uEl = $('#unite');
function guide(dt: number) {
  const g = game!, p = g.state.player, cap = $('#cap'), out = g.state.map === g.state.world; goalT -= dt; if (goalT <= 0) { goalT = .4; const l = out ? g.questTargets() : [], far = (t: QuestTarget) => Math.hypot(t.x - p.x, t.y - p.y); goal = l.filter(t => t.quest === l[0].quest).sort((a, b) => far(a) - far(b))[0] ?? null; /* plusieurs étapes ouvertes : la plus proche */ }
  const s = goal && renderer.worldToScreen(goal.x, goal.y), mx = 70, top = 96, bot = 150, vis = s && s.x > mx && s.x < innerWidth - mx && s.y > top && s.y < innerHeight - bot, d = goal ? Math.hypot(goal.x - p.x, goal.y - p.y) : 0; cap.hidden = !goal || !out || !!panels?.cur || dead || d < 2.5;
  if (!cap.hidden && s) { const cx = innerWidth / 2, cy = (top + innerHeight - bot) / 2, tel = document.body.classList.contains('mobile'), a = tel ? Math.atan2(s.y - innerHeight / 2, s.x - innerWidth / 2) : Math.atan2(s.y - cy, s.x - cx); let x = s.x, y = s.y - 58; if (!vis && tel) { /* autour du personnage, dans l'espace que les commandes laissent libre */ x = innerWidth / 2 + Math.cos(a) * 80; y = innerHeight / 2 + Math.sin(a) * Math.min(80, innerHeight * .13); } else if (!vis) { const f = Math.min((innerWidth / 2 - mx) / Math.abs(Math.cos(a) || 1e-6), ((innerHeight - bot - top) / 2) / Math.abs(Math.sin(a) || 1e-6)); x = cx + Math.cos(a) * f; y = cy + Math.sin(a) * f; } cap.style.transform = `translate(${x}px,${y}px)`; (cap.firstElementChild as HTMLElement).style.background = QUEST_COLOR[goal!.kind]; (cap.firstElementChild as HTMLElement).style.transform = `rotate(${vis ? Math.PI / 2 : a}rad)`; cap.lastElementChild!.textContent = `${Math.round(d)} m`; }
  unitT -= dt; if (unitT > 0) return; unitT = .08; const pad = padOn(), w = pad ? aim() : renderer.screenToWorld(mouse.x, mouse.y), u = touch && !pad ? (target?.kind === 'npc' || target?.kind === 'villager' ? g.unitAt(target.x, target.y - .5) : null) : !panels?.cur && !dead && !placing && (pad || document.elementFromPoint(mouse.x, mouse.y) === cv) ? g.unitAt(w.x, w.y) ?? (pad && (target?.kind === 'npc' || target?.kind === 'villager') ? g.unitAt(target.x, target.y - .5) : null) : null; uEl.hidden = !u; if (!u) return;
  const gap = u.level - p.level, ton = u.tone !== 'ennemi' ? u.tone : gap >= 4 ? 'mortel' : gap >= 2 ? 'dur' : 'ennemi', h = `<p><b class="${ton}">${esc(u.name)}</b> <span>Niveau ${u.level}</span></p><small>${esc(u.sub)}${ton === 'mortel' ? ', bien trop fort pour toi' : ton === 'dur' ? ', dangereux' : ''}</small>${u.hpMax ? `<div class="barre vie"><i style="width:${Math.max(0, 100 * u.hp! / u.hpMax)}%"></i><span>${Math.ceil(u.hp!)}/${u.hpMax}</span></div>` : ''}${defenses(u)}`; if (uEl.dataset.h !== h) { uEl.dataset.h = h; uEl.innerHTML = h; }
  // à droite des jauges du joueur ; si la barre d'un chef, l'alerte de faim ou de soif, la minicarte ou un écran étroit n'y laissent pas la place, juste sous son état
  const e = $('.etat').getBoundingClientRect(), x = Math.max($('.jauges').getBoundingClientRect().right, $('.besoins').getBoundingClientRect().right) /* la fiche descend jusqu'à leur ligne */ + 12, lim = Math.min($('.coin').getBoundingClientRect().left, ...[$('#boss'), $('#privation')].filter(b => !b.hidden).map(b => b.getBoundingClientRect().left)) - 12, side = lim - x >= 260;
  if (document.body.classList.contains('mobile')) return hud!.cale(); uEl.style.left = (side ? x : e.left) + 'px'; uEl.style.top = (side ? e.top : e.bottom + 6) + 'px';
}
function mode() {
  if (placing) return `<b>${esc(CONTENT.builds[placing].name)}</b> ${padOn() ? `${esc(keyName('f-valider'))} pose, tenu il répète. ${stickName('visee')} ou flèches : déplacer. ${esc(keyName('f-retour'))} arrête.` : touch ? 'Touche la carte pour poser' : 'Clic pour poser, glisser pour répéter, clic droit pour arrêter'} ${CONTENT.builds[placing].turn ? `<button data-pivot>Pivoter${touch ? '' : ` (${esc(keyName(padOn() ? 'f-saisir' : 'outil'))})`}</button> ` : ''}<button data-stop>Terminer</button>`; if (tool) return `<b>${tool === 'demolir' ? 'Démolir' : tool === 'tourner' ? 'Pivoter' : 'Réparer'}</b> ${padOn() ? `Vise au ${stickName('visee').toLowerCase()}, puis ${esc(keyName('f-valider'))}. ${esc(keyName('f-retour'))} arrête.` : tool === 'tourner' ? 'Clique sur une palissade, un portail ou une porte' : 'Clique sur une construction'} <button data-stop>Terminer</button>`;
  const g = game!, r = g.revive(), d = g.duelInfo(), n = g.sleepers(); if (r) return `<b>${r.par ? `${esc(r.nom)} te relève` : `Tu relèves ${esc(r.nom)}`}</b><span class="barre vie releve"><i style="width:${Math.round(r.part * 100)}%"></i></span>`;
  if (d && d.moi && d.phase !== 'salon') return d.phase === 'annonce' ? `<b>Duel</b> Le combat commence dans ${d.t}` : d.phase === 'fin' ? `<b>Duel terminé</b> ${d.gagnants ? `${esc(d.gagnants)} l'emporte` : 'Égalité'}` : `<b>Duel</b> Encore debout : ${d.joueurs.filter(j => j.debout).map(j => esc(j.nom)).join(', ')}`;
  const q = g.workInfo(); if (q) return `<b>${esc(q.lieu)}</b> Encore <b class="reste">${q.reste} s</b>de travail. Bouge pour arrêter.<span class="barre vie releve"><i style="width:${Math.round(q.part * 100)}%"></i></span>`;
  if (n) return `<b>${n.dort ? 'Tu dors' : 'Des compagnons dorment'}</b> ${n.n} sur ${n.faut} pour passer la nuit ${n.dort ? '<button data-reveil>Se lever</button>' : ''}`;
  if (game!.state.raidActive) return '<b>Raid en cours</b> Défends ton domaine'; return '';
}
document.addEventListener('pointerdown', e => { if ((e.target as HTMLElement).closest('[data-stop]')) stopMode(); else if ((e.target as HTMLElement).closest('[data-pivot]')) pivote(); else if ((e.target as HTMLElement).closest('[data-reveil]')) game?.wake(); });
addEventListener('visibilitychange', () => { if (document.hidden && game && !story) app.save(false); }); addEventListener('pagehide', () => { if (game) app.save(false); });
addEventListener('hashchange', () => { if (!game && table.mode === 'seul' && codeRecu()) title(); });
const anciens = saves.migrate(); title(); pwa({ avant: () => !game || dead || app.save(false), plusieurs: () => table.plusieurs, toast }); requestAnimationFrame(frame);
type Hot = { snapshot(f: () => unknown): void; ready?(f: (d: { save?: string }) => void): void }; const hotApi = (window as unknown as { claude?: { hot?: Hot } }).claude?.hot;
hotApi?.snapshot(() => ({ save: game && !dead && table.mode !== 'invite' ? game.save() : undefined })); hotApi?.ready?.(d => { if (d?.save) app.loadText(d.save); });
