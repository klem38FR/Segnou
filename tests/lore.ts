/** Réécrit les tableaux de quêtes de docs/LORE.md depuis les données : `npx tsx tests/lore.ts`. Signale aussi les suites de quêtes trop semblables. */
import { readFileSync, writeFileSync } from 'node:fs';
import { CONTENT as C } from '../src/data/index';
import { ACTS } from '../src/data/story';
const F = 'docs/LORE.md', name = (id: string) => C.npcs[id]?.name ?? id, s = readFileSync(F, 'utf8'), head = s.slice(0, s.indexOf('<!-- TABLEAUX -->'));
const Q = Object.values(C.quests), main: typeof Q = [], rest = Q.filter(q => q.kind === 'principale'); while (rest.length) { const i = rest.findIndex(q => (q.requires ?? []).every(r => main.some(m => m.id === r))); if (i < 0) throw new Error('chaîne rompue'); main.push(...rest.splice(i, 1)); } main.sort((a, b) => a.act! - b.act!);
const row = (q: (typeof Q)[number]) => `| ${q.id} | ${q.name}${q.floor ? ` (palier : niveau ${q.floor.level}${q.floor.rank === undefined ? '' : ` ou rang de ${C.ranks[q.floor.rank].title}`})` : ''} | ${name(q.giver)}${q.turnIn ? ` puis ${name(q.turnIn)}` : ''} | ${q.objectives.map(o => o.text.replace(/,? \{[^}]+\}/g, '')).join(' ; ')} | ${q.choices ? 'oui' : ''} |`, H = '| Id | Quête | Donneur | Étapes | Décision |\n|---|---|---|---|---|\n';
let out = '<!-- TABLEAUX -->\n## Quêtes de l\'histoire\n\nTableaux écrits par `npx tsx tests/lore.ts`.\n'; for (let a = 1; a < ACTS.length; a++) out += `\n### ${ACTS[a]}\n\n${H}${main.filter(q => q.act === a).map(row).join('\n')}\n`;
out += `\n## Quêtes uniques\n\n${H}${Q.filter(q => q.kind !== 'principale').map(row).join('\n')}\n`; writeFileSync(F, head + out);
const sig = (q: (typeof Q)[number]) => q.objectives.map(o => o.type).join(' '); let twins = 0; main.forEach((q, i) => { if (i && sig(q) === sig(main[i - 1])) { twins++; console.log(`même structure à la suite : ${main[i - 1].name} / ${q.name} (${sig(q)})`); } });
for (let a = 1; a < ACTS.length; a++) console.log(ACTS[a], '-', [...new Set(main.filter(q => q.act === a).flatMap(q => q.objectives.map(o => o.type)))].join(', ')); console.log(`${main.length} quêtes d'histoire, ${Q.length - main.length} uniques, ${twins} doublon(s) de structure`);
