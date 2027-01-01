// Assemble tout le jeu dans un seul fichier dist/index.html
import { build } from 'esbuild';
import { createHash } from 'node:crypto';
import { readFileSync, readdirSync, writeFileSync, mkdirSync } from 'node:fs';
// Images des bâtiments et des ressources, rendues sous Blender (tools/blender)
const lire = dir => Object.fromEntries(readdirSync(dir).filter(f => f.endsWith('.webp')).sort().map(f => [f.slice(0, -5), readFileSync(dir + f).toString('base64')]));
const r = await build({ entryPoints: ['src/main.ts'], bundle: true, write: false, format: 'iife', target: 'es2022', charset: 'utf8', legalComments: 'none', minify: true, define: { __BATIMENTS__: JSON.stringify(lire('assets/batiments/')), __RESSOURCES__: JSON.stringify(lire('assets/ressources/')) } });
const js = r.outputFiles[0].text.replace(/<\/script/gi, '<\\/script'), version = createHash('sha256').update(js).digest('hex').slice(0, 12);
const html = readFileSync('src/index.html', 'utf8')
  .replace('/*__CSS__*/', () => readFileSync('src/ui/style.css', 'utf8'))
  .replace('/*__JS__*/', () => js.replace('__SEGNOU_VERSION__', version));
mkdirSync('dist', { recursive: true });
writeFileSync('dist/index.html', html);
console.log('dist/index.html', (html.length / 1024).toFixed(0) + ' Ko');
