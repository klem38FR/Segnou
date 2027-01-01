// Dessine les icônes de l'application (assets/icones) : `node tools/icones.mjs`. À relancer seulement si le dessin change.
import { createRequire } from 'node:module';
const { chromium } = createRequire(import.meta.url)('playwright');
const FOND = { solo: '#26201b', multi: '#28505f' }; // deux fonds, pour distinguer les deux applications
const flamme = (fond, taille, part, rond) => `<svg xmlns="http://www.w3.org/2000/svg" width="${taille}" height="${taille}" viewBox="0 0 32 32"><rect width="32" height="32" rx="${rond}" fill="${fond}"/><g transform="translate(16 16) scale(${part}) translate(-16 -15.5)"><path fill="#dba63f" d="M17 3c1 6 8 9 8 16a9 9 0 0 1-18 0c0-4 2-6 4-8 0 3 1 4 2 5 2-4 1-8 4-13z"/><path fill="#c4432e" d="M16 16c1 3 4 4 4 7a4 4 0 0 1-8 0c0-3 3-4 4-7z"/></g></svg>`;
const b = await chromium.launch(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : {}), p = await b.newPage();
for (const [nom, fond] of Object.entries(FOND)) for (const [suite, taille, part, rond] of [['192', 192, 1, 6], ['512', 512, 1, 6], ['masque', 512, .8, 0] /* Android la découpe à sa forme */, ['apple', 180, .9, 0]]) {
  await p.setViewportSize({ width: taille, height: taille }); await p.setContent(`<style>body{margin:0}svg{display:block}</style>${flamme(fond, taille, part, rond)}`);
  await p.screenshot({ path: `assets/icones/${nom}-${suite}.png`, omitBackground: true });
}
await b.close();
