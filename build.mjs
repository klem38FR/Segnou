// Assemble tout le jeu dans un seul fichier dist/index.html, et à côté ce qui le rend installable (manifeste, icônes, sw.js, version.json)
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { copyFileSync, existsSync, readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
// Images des bâtiments et des ressources, rendues sous Blender (tools/blender)
const lire = dir => Object.fromEntries(readdirSync(dir).filter(f => f.endsWith('.webp')).sort().map(f => [f.slice(0, -5), readFileSync(dir + f).toString('base64')]));
const r = await build({ entryPoints: ['src/main.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none', minify: true, define: { __BATIMENTS__: JSON.stringify(lire('assets/batiments/')), __RESSOURCES__: JSON.stringify(lire('assets/ressources/')) } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), version = createHash('sha256').update(js).digest('hex').slice(0, 12);
const multi = existsSync('wrangler.jsonc'), nom = multi ? 'Sègnou Multi' : 'Sègnou'; // deux applications, une par branche
const brut = readFileSync('src/index.html', 'utf8').replace('__NOM__', nom)
  .replace('/*__CSS__*/', () => readFileSync('src/ui/style.css', 'utf8'))
  .replace('/*__JS__*/', () => js.replace('__SEGNOU_VERSION__', version));
// Version publiée : change dès que la page change, style compris. La page la compare à version.json pour proposer de recharger.
const publication = createHash('sha256').update(brut).digest('hex').slice(0, 12), html = brut.replace('__PUBLICATION__', publication);
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
writeFileSync('dist/version.json', JSON.stringify({ version: publication }) + '\n');
writeFileSync('dist/sw.js', readFileSync('src/sw.js', 'utf8').replace('__POLICES__', /href="(https:\/\/fonts\.googleapis[^"]+)"/.exec(html)[1]));
const icone = (f, taille, purpose) => ({ src: f, sizes: `${taille}x${taille}`, type: 'image/png', purpose });
writeFileSync('dist/manifest.webmanifest', JSON.stringify({
  name: nom, short_name: nom, description: `JRPG médiéval de survie, ${multi ? 'seul ou à plusieurs' : 'en solo'}.`, lang: 'fr', categories: ['games'],
  start_url: './', scope: './', display: 'standalone', background_color: '#1a1714', theme_color: '#26201b',
  icons: [icone('icone-192.png', 192, 'any'), icone('icone-512.png', 512, 'any'), icone('icone-masque.png', 512, 'maskable')],
}, null, 2) + '\n');
for (const t of ['192', '512', 'masque', 'apple']) copyFileSync(`assets/icones/${multi ? 'multi' : 'solo'}-${t}.png`, `dist/icone-${t}.png`);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' Ko');
