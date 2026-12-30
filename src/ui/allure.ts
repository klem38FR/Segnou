/** Choix d'apparence, communs à l'écran de création et au barbier. */
import type { SpriteLook } from '../core/types';
import { CLOTH, HAIR, SKIN } from '../core/look';
const puce = (on: boolean, data: string, t: string) => `<button type="button" class="puce ${on ? 'sel' : ''}" aria-pressed="${on}" data-a="allure" ${data}>${t}</button>`;
const rang = (l: string, h: string) => `<div class="ligne" role="group" aria-label="${l}"><span>${l}</span>${h}</div>`;
export function allureHtml(L: SpriteLook): string {
  const tog = (k: 'beard' | 'moustache' | 'dress', t: string) => puce(!!L[k], `data-tog="${k}"`, t), un = (k: 'build' | 'cut', a: [string, string][]) => a.map(([v, t]) => puce((L[k] ?? 'medium') === v, `data-un="${k}" data-v="${v}"`, t)).join('');
  const sw = (l: string, k: 'skin' | 'hair' | 'cloth', a: string[], fin = '') => rang(l, a.map((x, i) => `<button type="button" class="nuance ${L[k] === x ? 'sel' : ''}" style="background:${x}" data-a="allure" data-k="${k}" data-v="${i}" aria-label="${l} ${i + 1}" aria-pressed="${L[k] === x}"></button>`).join('') + fin);
  return rang('Traits', puce(!L.woman, 'data-traits="homme"', 'Homme') + puce(!!L.woman, 'data-traits="femme"', 'Femme')) + rang('Corpulence', un('build', [['thin', 'Maigre'], ['medium', L.woman ? 'Moyenne' : 'Moyen'], ['fat', L.woman ? 'Grosse' : 'Gros']]))
    + sw('Peau', 'skin', SKIN) + sw('Cheveux', 'hair', HAIR) + rang('Coiffure', un('cut', [['short', 'Courts'], ['long', 'Longs'], ['bald', 'Chauve']])) + rang('Visage', tog('moustache', 'Moustache') + tog('beard', 'Barbe')) + sw('Habit', 'cloth', CLOTH, tog('dress', 'Robe longue'));
}
/** Applique le bouton cliqué ; rend l'apparence inchangée si ce n'est pas un choix d'apparence. */
export function allureClic(L: SpriteLook, d: DOMStringMap): SpriteLook {
  if (d.k && d.v) return { ...L, [d.k]: { skin: SKIN, hair: HAIR, cloth: CLOTH }[d.k as 'skin'][+d.v] };
  if (d.tog) return { ...L, [d.tog]: !L[d.tog as 'beard'] }; if (d.traits) return { ...L, woman: d.traits === 'femme' };
  if (d.un) { const n = { ...L, [d.un]: d.v } as SpriteLook; if ((n.build as string) === 'medium') delete n.build; return n; } return L;
}
