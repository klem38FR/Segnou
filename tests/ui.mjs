/**
 * Parcours d'interface en vrai navigateur : `npm run build && npm run test:ui`. Argument facultatif : filtre sur le nom.
 * Souris et clavier réels (Playwright) ; l'état du jeu n'est écrit que pour préparer une situation (objets, position, heure).
 * Navigateur : variable CHROME, sinon /usr/bin/google-chrome, sinon celui de Playwright. Capture d'écran en cas d'échec dans /tmp/segnou-ui.
 */
import { createRequire } from 'node:module';
import { existsSync, mkdirSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
const { chromium } = createRequire(import.meta.url)('playwright');
const page_ = new URL('../dist/index.html', import.meta.url).href, only = process.argv[2], OUT = '/tmp/segnou-ui'; mkdirSync(OUT, { recursive: true });
if (!existsSync(fileURLToPath(page_))) { console.error('dist/index.html absent : lance npm run build'); process.exit(1); }
const exe = process.env.CHROME ?? '/usr/bin/google-chrome', browser = await chromium.launch({ ...(existsSync(exe) ? { executablePath: exe } : {}), args: ['--no-sandbox'] });
let fails = 0, checks = 0, p, cx, errs = [];
const ok = (c, m) => { checks++; if (!c) throw new Error(m); };
const w = ms => p.waitForTimeout(ms), E = (f, a) => p.evaluate(f, a), count = id => E(id => SEGNOU.game.count(id), id), idx = id => E(id => SEGNOU.game.state.player.inv.findIndex(s => s?.id === id), id);
const until = async (f, a, m) => { try { await p.waitForFunction(f, a, { timeout: 5000 }); checks++; } catch { throw new Error(m); } };
async function open(opt = {}) { await cx?.close(); cx = await browser.newContext({ viewport: { width: 1280, height: 720 }, ...opt }); await cx.route(/fonts\./, r => r.abort()); p = await cx.newPage(); p.setDefaultTimeout(5000); errs = []; p.on('pageerror', e => errs.push(e.message)); await p.goto(page_); }
async function neuf(cls = 'guerrier', nom = 'Aubin') {
  await p.click('#neuf'); await p.click(`[data-cls=${cls}]`); await p.fill('#nom', nom); await p.fill('#graine', '42'); await p.click('.creation footer .fort'); await p.click('#passer'); await w(150);
  await E(() => {
    window.give = (id, q) => { const g = SEGNOU.game, d = g.content.items[id], P = g.state.player; while (q > 0) { const i = P.inv.indexOf(null), n = Math.min(q, d.stack); P.inv[i] = { id, qty: n, ...(d.durability ? { dur: d.durability } : {}) }; q -= n; } g.recalc(); };
    // clairière plate de 21 x 17 autour du départ, sans bête
    window.plaine = () => { const g = SEGNOU.game, m = g.state.world; m.creatures = []; for (let y = 136; y < 153; y++) for (let x = 134; x < 155; x++) { const k = y * m.w + x; g.ix.removeNode(k); m.tiles[k] = 4; g.ix.tile[k] = 0; } g.state.player.x = g.state.player.y = 144.5; };
  });
}
const centre = async s => { for (let k = 0; k < 40; k++) { const r = await E(s => { const e = document.querySelector(s); if (!e) return null; e.scrollIntoView({ block: 'nearest' }); const r = e.getBoundingClientRect(); return r.width ? [r.x + r.width / 2, r.y + r.height / 2] : null; }, s); if (r) return r; await w(50); } throw new Error('introuvable : ' + s); };
const glisse = async (a, b) => { const [x, y] = await centre(a), [X, Y] = typeof b === 'string' ? await centre(b) : b; await p.mouse.move(x, y); await p.mouse.down(); await p.mouse.move((x + X) / 2, (y + Y) / 2, { steps: 4 }); await p.mouse.move(X, Y, { steps: 4 }); await p.mouse.up(); await w(60); };
/** Clic humain : appui et relâché séparés, pour attraper les redessins intempestifs. */
const clic = async (s, ms = 60) => { const [x, y] = await centre(s); await p.mouse.move(x, y); await p.mouse.down(); await w(ms); await p.mouse.up(); await w(40); };
const monde = (x, y) => E(([x, y]) => SEGNOU.renderer.worldToScreen(x, y), [x, y]);
const inv = i => `.fenetre [data-slot=inv][data-i="${i}"]`;
const fermer = async () => { for (let k = 0; k < 4 && await p.isVisible('.fenetre'); k++) await p.keyboard.press('Escape'); };
async function poser(id, x, y) { await p.keyboard.press('KeyB'); await p.click(`[data-a=bcat][data-id=${await E(i => SEGNOU.game.content.builds[i].cat, id)}]`); await p.click(`[data-a=plan][data-id=${id}]`); await p.click('[data-a=poser]'); const d = await E(i => { const b = SEGNOU.game.content.builds[i]; return [b.w, b.h]; }, id), s = await monde(x + d[0] / 2, y + d[1] / 2); await p.mouse.move(s.x, s.y); await w(50); await p.mouse.click(s.x, s.y); await w(50); await p.mouse.click(s.x, s.y, { button: 'right' }); }
async function test(nom, f) { if (only && !nom.includes(only)) return; const t = Date.now(); try { await f(); ok(!errs.length, 'erreur dans la page : ' + errs[0]); console.log(`  ok    ${nom} - ${Date.now() - t} ms`); } catch (e) { fails++; await p?.screenshot({ path: `${OUT}/${nom.replace(/\W+/g, '_')}.png` }).catch(() => {}); console.log(`  ECHEC ${nom}\n        ${String(e.message).split('\n')[0]}`); } }

console.log("Sègnou - tests d'interface");
await test('création : couleurs, allure et difficulté changent sans lancer la partie', async () => {
  await open(); await p.click('#neuf'); const vue = () => E(() => document.querySelector('#perso').toDataURL()); await p.fill('#nom', 'Aubin');
  for (const [k, v] of [['skin', 3], ['hair', 3], ['cloth', 1], ['cloth', 4]]) { const a = await vue(); await clic(`.nuance[data-k=${k}][data-v="${v}"]`); ok(await p.isVisible('.creation') && await E(() => !document.body.classList.contains('enjeu')), `${k} lance la partie`); ok(await vue() !== a, `${k} ne change pas l'aperçu`); ok(await p.$eval(`.nuance[data-k=${k}][data-v="${v}"]`, e => e.classList.contains('sel')), `${k} non retenu`); }
  await clic('[data-tog=beard]'); await clic('[data-diff=rude]'); ok(await p.inputValue('#nom') === 'Aubin', 'nom perdu'); await p.click('.creation footer .fort'); await p.click('#passer'); ok(await E(() => { const P = SEGNOU.game.state.player; return P.look.cloth === '#5b4560' && P.look.skin === '#7d5236' && P.look.beard && SEGNOU.game.state.difficulty === 'rude'; }), 'apparence non reprise en jeu');
});
await test('début : récolter, fabriquer, bâtir, conclure q01 à la souris et au clavier', async () => {
  await open(); await neuf(); await E(() => { plaine(); const g = SEGNOU.game, m = g.state.map, k = 144 * m.w + 146; m.nodes.set(k, { nid: k, def: 'buisson', x: 146, y: 144, hp: 10, respawnAt: null, hitT: 9 }); }); await w(700);
  const s = await monde(146.5, 144.5); await p.mouse.move(s.x, s.y); await p.keyboard.down('KeyD'); await w(150); await p.keyboard.up('KeyD'); await p.mouse.down(); await until(() => SEGNOU.game.count('branche') > 0, null, 'le buisson ne donne rien'); await p.mouse.up();
  await E(() => { give('branche', 16); give('fibre', 16); give('pierre', 14); });
  for (const id of ['hache_pierre', 'pioche_pierre']) { await p.keyboard.press('KeyO'); await clic(`[data-a=recette][data-id=${id}]`); await clic('[data-a=fabriquer]'); await p.keyboard.press('KeyO'); await until(i => SEGNOU.game.count(i) === 1, id, id + ' non fabriquée'); }
  await poser('feu_camp', 142, 142); await poser('paillasse', 147, 141); await until(() => SEGNOU.game.state.quests.q01.status === 'finie' && SEGNOU.game.state.quests.q02, null, 'q01 non conclue');
});
await test('sac : glisser, équiper, barre rapide, jeter, arme gardée au premier coup', async () => {
  await open(); await neuf(); await E(() => { plaine(); SEGNOU.game.state.player.level = 5; give('epee_cuivre', 1); give('bois', 30); give('corde', 5); }); await p.keyboard.press('KeyI');
  await glisse(inv(await idx('bois')), inv(30)); ok(await idx('bois') === 30, 'déplacement'); await clic(inv(30)); await w(400); await clic('[data-a=diviser]'); ok(await count('bois') === 30, 'division');
  const [x, y] = await centre(inv(await idx('epee_cuivre'))); await p.mouse.dblclick(x, y); ok(await E(() => SEGNOU.game.state.player.equip.arme.id) === 'epee_cuivre', 'double-clic');
  const n = await count('baies'); await glisse(inv(await idx('baies')), '#barres [data-slot=hot][data-i="5"]'); ok(await count('baies') === n && await E(() => SEGNOU.game.state.player.hotbar[5]) === 'baies', 'glisser vers la barre rapide');
  await glisse(inv(await idx('corde')), [50, 330]); ok(await count('corde') === 0 && await p.isVisible('.fenetre'), 'jeter hors de la fenêtre');
  await fermer(); await p.mouse.move(700, 300); await p.mouse.down(); await w(400); await p.mouse.up(); ok(await E(() => SEGNOU.game.state.player.equip.arme.id) === 'epee_cuivre', "l'ancienne arme est revenue");
});
await test('construction, coffre, artisanat pendant des mises à jour continues', async () => {
  await open(); await neuf(); await E(() => { plaine(); give('bois', 60); give('planche', 50); give('pierre', 40); give('corde', 5); }); await w(700);
  await poser('etabli', 142, 141); await poser('coffre', 145, 142); await poser('sol_bois', 147, 144); await poser('mur_bois', 147, 144); await poser('porte_bois', 140, 144); ok(await E(() => SEGNOU.game.state.map.structs.length) === 5, 'cinq constructions attendues');
  await E(() => { SEGNOU.game.state.player.y = 143.6; SEGNOU.game.state.player.x = 145.5; SEGNOU.game.state.player.dir = -1.57; }); await w(300); await p.keyboard.press('KeyE'); await p.waitForSelector('.p-coffre'); const n = await count('bois'); await clic('[data-a=tout-ranger]'); ok(await count('bois') === 0, 'ranger'); await clic('[data-slot=box][data-i="0"]'); await clic('[data-a=tout-prendre]'); ok(await count('bois') === n, 'tout prendre'); await clic('[data-a=tout-ranger]'); await fermer();
  await p.keyboard.press('KeyB'); await p.click('[data-a=bcat][data-id=atelier]'); await p.click('[data-a=plan][data-id=etabli]'); ok(!await p.$eval('[data-a=poser]', e => e.disabled), 'les matériaux du coffre ne comptent pas'); await fermer();
  await p.keyboard.press('KeyO'); await E(() => { window.maj = setInterval(() => SEGNOU.refresh(), 60); }); await clic('[data-a=recette][data-id=planche]'); for (let k = 0; k < 4; k++) await clic('[data-a=plus]'); ok(await p.textContent('.qte') === '5', 'clics perdus'); await clic('[data-a=fabriquer]'); await until(() => document.querySelectorAll('#file li').length === 1, null, 'file vide'); await clic('[data-a=annuler]'); await until(() => !document.querySelector('#file li'), null, 'annulation');
  await clic('#filtre'); await p.keyboard.type('marteau', { delay: 40 }); ok(await p.inputValue('#filtre') === 'marteau' && await p.isVisible('.p-artisanat'), 'saisie interrompue'); await E(() => clearInterval(maj));
});
await test('pause active : compétence et objet partent une fois à la reprise', async () => {
  await open(); await neuf(); await E(() => { plaine(); SEGNOU.game.state.player.thirst = 40; }); const o = await count('outre'), h = await E(() => SEGNOU.game.state.player.hotbar.indexOf('outre')); await p.keyboard.press('Space'); await p.mouse.click(700, 300, { button: 'right' }); await p.keyboard.press('Digit' + (h + 1)); const t = await E(() => SEGNOU.game.state.time); await w(200);
  ok(await E(() => SEGNOU.game.state.time) === t && await count('outre') === o, 'le temps devait être figé'); await p.keyboard.press('Space'); await w(150); ok(await count('outre') === o - 1 && await E(() => SEGNOU.game.state.player.cooldowns.frappe_lourde) > 0, 'ordres non exécutés');
});
await test('jauges de besoins : lisibles et à leur place quand elles baissent', async () => {
  await open(); await neuf(); const pos = () => E(() => ['hunger', 'thirst', 'energy', 'warmth'].map(k => { const r = document.querySelector('#n-' + k).getBoundingClientRect(); return [r.x, r.y, r.width].map(Math.round).join(); }).join(' ')); await w(200); const a = await pos(); await E(() => Object.assign(SEGNOU.game.state.player, { hunger: 20, thirst: 5, warmth: 25 })); await w(250); ok(await pos() === a, `jauges déplacées : ${a} -> ${await pos()}`);
});
await test('claviers QWERTY et AZERTY : déplacements et panneaux sans conflit', async () => {
  await open(); await neuf(); await E(() => plaine()); const cdp = await cx.newCDPSession(p); const ev = (type, code, key) => cdp.send('Input.dispatchKeyEvent', { type, code, key, text: type === 'keyDown' && key.length === 1 ? key : undefined, windowsVirtualKeyCode: key.toUpperCase().charCodeAt(0) });
  for (const [c, k, x, y] of [['KeyW', 'w', 0, -1], ['KeyA', 'a', -1, 0], ['KeyW', 'z', 0, -1], ['KeyA', 'q', -1, 0], ['KeyS', 's', 0, 1], ['KeyD', 'd', 1, 0], ['KeyQ', 'a', 0, 0], ['KeyZ', 'w', 0, 0]]) { await E(() => plaine()); await ev('keyDown', c, k); await w(300); await ev('keyUp', c, k); const d = await E(() => [SEGNOU.game.state.player.x - 144.5, SEGNOU.game.state.player.y - 144.5]); ok(Math.sign(Math.round(d[0] * 2)) === x && Math.sign(Math.round(d[1] * 2)) === y, `${c}/${k} : ${d}`); }
  for (const [c, k, q] of [['KeyI', 'i', 'inventaire'], ['KeyP', 'p', 'perso'], ['KeyK', 'k', 'competences'], ['KeyB', 'b', 'construction'], ['KeyO', 'o', 'artisanat'], ['KeyJ', 'j', 'quetes'], ['KeyM', 'm', 'carte'], ['Semicolon', 'm', 'carte'], ['KeyL', 'l', 'domaine']]) { await ev('keyDown', c, k); await ev('keyUp', c, k); ok(await p.isVisible('.p-' + q), `${c}/${k} n'ouvre pas ${q}`); await fermer(); }
  const n = await count('baies'); await ev('keyDown', 'Digit2', 'é'); await ev('keyUp', 'Digit2', 'é'); await w(80); ok(await count('baies') === n - 1, 'Digit2 / é');
});
await test('grotte : fondu, étage, barre de boss, caméra centrée, sauvegarde et reprise', async () => {
  await open(); await neuf(); await E(() => { const g = SEGNOU.game, P = g.state.player, q = g.state.map.portals.find(q => q.cave === 'mine_sourde'); g.state.map.creatures = []; P.x = q.x; P.y = q.y + 1; P.dir = -1.57; }); await w(400); await p.keyboard.press('KeyE'); await until(() => SEGNOU.game.state.map.id === 'cave:mine_sourde:1' && document.querySelector('#fondu').hidden, null, 'entrée');
  await E(() => { const g = SEGNOU.game, P = g.state.player, q = g.state.map.portals.find(q => q.kind === 'descente'); g.state.map.creatures = []; const f = g.ix.nearestFree(q.x, q.y + 1); P.x = f.x; P.y = f.y; P.dir = Math.atan2(q.y - P.y, q.x - P.x); }); await w(400); await p.keyboard.press('KeyE'); await until(() => SEGNOU.game.state.map.id.endsWith(':2'), null, 'descente'); await w(400);
  await E(() => { const g = SEGNOU.game, P = g.state.player, c = g.state.map.creatures.find(c => c.boss); g.state.map.creatures = [c]; P.attrs.vit = 500; g.recalc(); P.hp = P.hpMax; const f = g.ix.nearestFree(c.x + 2, c.y); P.x = f.x; P.y = f.y; }); await p.waitForSelector('#boss:not([hidden])'); await w(700); const s = await E(() => SEGNOU.renderer.worldToScreen(SEGNOU.game.state.player.x, SEGNOU.game.state.player.y)); ok(Math.hypot(s.x - 640, s.y - 385) < 60, `héros hors du centre : ${s.x}, ${s.y}`);
  await p.keyboard.press('Escape'); await p.click('[data-a=sauver]'); await p.reload(); await p.click('[data-load="segnou.manuel"]'); await until(() => SEGNOU.game?.state.map.id === 'cave:mine_sourde:2', null, 'reprise en grotte');
});
await test('commerce, entraînement, rang et villageois', async () => {
  await open(); await neuf('clerc'); const voir = async id => { await fermer(); await E(id => { const g = SEGNOU.game, i = g.state.map.npcs.findIndex(n => n.def === id), n = g.state.map.npcs[i], f = g.ix.nearestFree(n.x, n.y + 1); g.state.map.creatures = []; g.state.player.x = f.x; g.state.player.y = f.y; SEGNOU.open('pnj', i); }, id); };
  await E(() => { const g = SEGNOU.game; plaine(); g.state.player.gold = 900; g.state.player.level = 5; g.state.quests.q03 = { id: 'q03', status: 'finie', counts: [1, 1, 3] }; for (const [i, q] of [['bois', 180], ['planche', 120], ['roseau', 40], ['pierre', 60], ['corde', 10], ['fibre', 20], ['branche', 20]]) give(i, q); for (const [d, x, y] of [['etabli', 137, 138], ['coffre', 140, 138], ['tannerie', 142, 138], ['paillasse', 146, 138], ['feu_camp', 148, 139], ['metier', 150, 138]]) g.place(d, x, y); });
  await voir('barnabe'); await p.click('.puce[data-id=boutique]'); await p.click('[data-slot=shop][data-i="0"]'); await p.click('[data-a=acheter][data-q="1"]'); ok(await count('pain') === 1, 'achat'); await p.click('.puce[data-id=cours]'); await p.click('[data-a=former]'); ok(await E(() => SEGNOU.game.state.player.profs.commerce.level) >= 2, 'formation');
  await fermer(); await p.keyboard.press('KeyL'); await p.click('[data-a=rang]'); ok(await E(() => SEGNOU.game.state.player.rank) === 1, 'rang'); await fermer(); ok(await E(() => { plaine(); return SEGNOU.game.place('chaumiere', 138, 146).ok; }), 'chaumière');
  await voir('odile'); await p.click('[data-a=recruter]'); await fermer(); await p.keyboard.press('KeyL'); await p.selectOption('.villageois select', { index: 1 }); ok(await E(() => SEGNOU.game.state.world.villagers[0]?.job) !== null, 'affectation');
});
await test('mort, retour au titre, ancienne partie conservée, import refusé puis accepté', async () => {
  await open(); await neuf(); await E(() => { const P = SEGNOU.game.state.player; P.hunger = P.thirst = 0; P.hp = .3; }); await p.waitForSelector('.mort #suite'); await p.click('#suite'); await w(300); ok(await E(() => !SEGNOU.game.state.over && !SEGNOU.game.state.paused && SEGNOU.game.state.player.deaths === 1), 'réapparition');
  const txt = await E(() => SEGNOU.game.save()); await p.keyboard.press('Escape'); await p.click('[data-a=quitter]'); await neuf('mage', 'Berthe'); await p.keyboard.press('Escape'); await p.click('[data-a=quitter]'); ok((await p.$$eval('.choix button', l => l.map(e => e.textContent))).some(t => /précédente, Aubin/.test(t)), 'partie précédente perdue');
  await p.click('#imp'); await p.fill('#txt-imp', txt.slice(0, 900)); await p.click('#ok-imp'); ok((await p.textContent('#err-imp')).length > 10, 'import tronqué accepté'); await p.fill('#txt-imp', txt); await p.click('#ok-imp'); ok(await E(() => SEGNOU.game.state.player.name) === 'Aubin', 'import');
});
for (const [nom, o] of [['390x844 tactile', { viewport: { width: 390, height: 844 }, hasTouch: true, isMobile: true }], ['720x700', { viewport: { width: 720, height: 700 } }], ['1280x600', { viewport: { width: 1280, height: 600 } }], ['1920x1080', { viewport: { width: 1920, height: 1080 } }]]) await test(`écran ${nom} : fenêtres dans l'écran, boutons atteignables`, async () => {
  await open(o); await neuf(); for (const a of ['', 'inventaire', 'perso', 'competences', 'construction', 'artisanat', 'quetes', 'domaine', 'menu']) {
    if (a) { await p.click(`#nav [data-p=${a}]`); await p.waitForSelector('.p-' + a); }
    const bad = await E(() => { const W = innerWidth, H = innerHeight, out = [], win = document.querySelector('#panneau:not([hidden]) .fenetre'); for (const e of (win ?? document.querySelector('#hud')).querySelectorAll('button')) { const r = e.getBoundingClientRect(); if (!r.width) continue; let def = false; for (let q = e.parentElement; q; q = q.parentElement) if (/auto|scroll/.test(getComputedStyle(q).overflowY)) def = true; if (def) continue; const t = document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2); if (r.left < 0 || r.right > W + 1 || r.top < 0 || r.bottom > H + 1 || !t || !e.contains(t)) out.push(e.textContent || e.ariaLabel); } if (document.documentElement.scrollWidth > W) out.push('défilement horizontal'); return out; }); ok(!bad.length, `${a || 'jeu'} : ${bad}`); if (a) await p.click('.fermer');
  }
});
await browser.close(); console.log(fails ? `\n${fails} test(s) en échec` : `\nTout est vert : ${checks} vérifications`); process.exit(fails ? 1 : 0);
