// Le jeu installé, dans un vrai navigateur : `npm run build && npm run test:pwa`. Un petit serveur local le sert depuis un sous-dossier, comme GitHub Pages ; l'éteindre coupe la connexion.
import { createServer } from 'node:http';
import { createHash } from 'node:crypto';
import { createRequire } from 'node:module';
import { existsSync, readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const DIST = new URL('../dist/', import.meta.url), BASE = '/Segnou/dist/', TYPES = { html: 'text/html; charset=utf-8', js: 'text/javascript', json: 'application/json', webmanifest: 'application/manifest+json', png: 'image/png' }, vues = process.argv[2];
let n = 0, neuve = false, lent = 0; const errs = [], ok = (c, m) => { n++; if (!c) throw new Error(m); }, etape = m => console.log('  ok   ', m);
const sert = () => new Promise(r => { const s = createServer(async (q, a) => {
  const p = new URL(q.url, 'http://x').pathname, f = p.slice(BASE.length) || 'index.html'; if (!p.startsWith(BASE) || !existsSync(new URL(f, DIST))) { a.writeHead(404); return a.end(); }
  let c = readFileSync(new URL(f, DIST)); if (neuve && /^(index\.html|version\.json)$/.test(f)) c = Buffer.from(c.toString().replaceAll(version, 'nouvelle0000')); // mise en ligne simulée
  if (f === 'index.html') await new Promise(t => setTimeout(t, lent));
  const etag = `"${createHash('sha1').update(c).digest('hex')}"`; if (q.headers['if-none-match'] === etag) { a.writeHead(304, { etag }); return a.end(); } a.writeHead(200, { etag, 'content-type': TYPES[f.split('.').pop()], 'cache-control': 'max-age=600' }); a.end(c);
}); s.listen(8123, '127.0.0.1', () => r(s)); });
const coupe = s => new Promise(r => { s.close(r); s.closeAllConnections(); });
const version = JSON.parse(readFileSync(new URL('version.json', DIST))).version, exe = process.env.CHROME ?? '/usr/bin/google-chrome';
const b = await chromium.launch({ ...(existsSync(exe) ? { executablePath: exe } : {}), args: ['--no-sandbox'] }); let s = await sert();
try {
  const cx = await b.newContext({ viewport: { width: 1000, height: 640 } }), p = await cx.newPage(), url = 'http://127.0.0.1:8123' + BASE, lue = () => p.$eval('meta[name=segnou-publication]', e => e.content); p.setDefaultTimeout(15000); p.on('pageerror', e => errs.push(e.message));
  await p.goto(url + 'index.html'); await p.waitForSelector('#neuf'); await p.evaluate(() => navigator.serviceWorker.ready); await p.waitForFunction(() => !!navigator.serviceWorker.controller); ok(await lue() === version, 'version de la page');
  const d = await cx.newCDPSession(p), m = await d.send('Page.getAppManifest'); ok(m.data && !m.errors.length, 'manifeste ' + JSON.stringify(m.errors)); const M = JSON.parse(m.data), e = (await d.send('Page.getInstallabilityErrors')).installabilityErrors.filter(x => x.errorId !== 'in-incognito'); ok(!e.length, 'non installable ' + JSON.stringify(e));
  for (const i of M.icons) { const t = await p.evaluate(async u => { const g = await createImageBitmap(await (await fetch(u)).blob()); return `${g.width}x${g.height}`; }, i.src); ok(t === i.sizes, `${i.src} : ${t}`); } etape(`${M.name} est installable`);
  await p.click('#neuf'); await p.fill('#nom', 'Aubin'); await p.click('.creation footer .fort'); await p.click('#passer'); ok(!await p.isVisible('#maj'), 'bandeau sans raison');
  await coupe(s); await p.goto(url); await p.click('#continuer'); await p.waitForFunction(() => SEGNOU.game?.state.player.name === 'Aubin'); if (vues) await p.screenshot({ path: vues + '/hors-connexion.png' }); await p.goto(url + 'index.html'); await p.waitForSelector('#continuer'); etape('sans connexion : le jeu s\'ouvre et la partie reprend');
  s = await sert(); await p.goto(url); await p.click('#continuer'); await p.waitForFunction(() => !!SEGNOU.game); neuve = true; await p.evaluate(() => { const t = performance.now.bind(performance); performance.now = () => t() + 70e3; dispatchEvent(new Event('online')); }); await p.waitForSelector('#maj', { state: 'attached' }); ok(!await p.isVisible('#maj') && await p.evaluate(() => SEGNOU.notes.some(q => /Nouvelle version/.test(q.msg))), 'en jeu : un message, pas de bandeau');
  await p.evaluate(() => { SEGNOU.game.state.player.gold = 777; SEGNOU.open('menu'); }); await p.waitForSelector('#maj', { state: 'visible' }); if (vues) await p.screenshot({ path: vues + '/nouvelle-version.png' });
  await p.click('#maj .fort'); await p.waitForFunction(() => document.querySelector('meta[name=segnou-publication]')?.content === 'nouvelle0000'); await p.click('#continuer'); await p.waitForFunction(() => SEGNOU.game?.state.player.gold === 777); ok(!await p.$('#maj'), 'bandeau après mise à jour'); etape('nouvelle version : annoncée, rechargée, partie gardée');
  await p.waitForFunction(async () => { const c = await caches.open('segnou-1'), r = await c.match('./'); return (await r.text()).includes('nouvelle0000'); }); await coupe(s); await p.goto(url); ok(await lue() === 'nouvelle0000', 'copie gardée à jour'); etape('la copie hors connexion suit');
  s = await sert(); lent = 9000; const t = Date.now(); await p.goto(url, { timeout: 20000 }); ok(Date.now() - t < 8500, 'réseau lent : ' + (Date.now() - t)); etape('réseau très lent : la copie s\'ouvre'); lent = 0;
  const q = await p.evaluate(async () => (await (await caches.open('segnou-1')).keys()).filter(r => r.url.includes('fonts.')).length); if (q) { ok(q >= 6, `polices gardées : ${q}`); etape('polices gardées'); } else console.log('  --    polices non vérifiées : Google injoignable');
  ok(!errs.length, errs.join(' | ')); console.log(`Tout est vert : ${n} vérifications`);
} catch (e) { console.log('ECHEC', e.message, errs.join(' | ')); process.exitCode = 1; } finally { await b.close(); await coupe(s); }
