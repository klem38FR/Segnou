/**
 * Directions dans les textes. Les lieux changent de place avec la graine : un texte n'écrit donc jamais « à l'est », il écrit {au:gue}.
 * Forme : {mot:lieu} depuis le domaine de départ, {mot:lieu:repère} depuis un autre lieu.
 * Mots : au « au nord, à l'est », vers « vers le nord », plein « plein nord », le « le nord, l'est ». Une majuscule au mot en donne une au texte.
 */
import type { Content, MapState, QuestDef } from '../core/types';

const WINDS = ['est', 'sud-est', 'sud', 'sud-ouest', 'ouest', 'nord-ouest', 'nord', 'nord-est'];
const vowel = (w: string) => w === 'est' || w === 'ouest';
export const wind = (dx: number, dy: number) => WINDS[((Math.round(Math.atan2(dy, dx) / (Math.PI / 4)) % 8) + 8) % 8];
const TOKEN = /\{(au|Au|vers|Vers|plein|Plein|le|Le):([a-z_]+)(?::([a-z_]+))?\}/g;
export function words(map: MapState, text: string): string {
  if (!text.includes('{')) return text; const at = (id: string) => map.places.find(p => p.id === id);
  return text.replace(TOKEN, (all, form: string, to: string, from?: string) => {
    const a = at(from ?? 'depart'), b = at(to); if (!a || !b) return all; const w = wind(b.x - a.x, b.y - a.y), f = form.toLowerCase(), le = vowel(w) ? `l'${w}` : `le ${w}`;
    const s = f === 'plein' ? `plein ${w}` : f === 'le' ? le : f === 'vers' ? `vers ${le}` : vowel(w) ? `à l'${w}` : `au ${w}`; return form === f ? s : s[0].toUpperCase() + s.slice(1);
  });
}
/** Contenu dont les quêtes parlent des directions de ce monde. */
export function localize(c: Content, map: MapState): Content {
  const t = (s: string) => words(map, s), quests: Record<string, QuestDef> = {};
  for (const id in c.quests) { const q = c.quests[id]; quests[id] = /\{[A-Za-z]+:/.test(q.intro + q.progress + q.outro + q.objectives.map(o => o.text + (o.say ?? '') + (o.note ?? '')).join('') + (q.choices ?? []).map(o => o.label + o.outro).join('')) ? { ...q, intro: t(q.intro), progress: t(q.progress), outro: t(q.outro), objectives: q.objectives.map(o => ({ ...o, text: t(o.text), ...(o.say ? { say: t(o.say) } : {}), ...(o.note ? { note: t(o.note) } : {}) })), ...(q.choices ? { choices: q.choices.map(o => ({ ...o, label: t(o.label), outro: t(o.outro) })) } : {}) } : q; }
  return { ...c, quests };
}
