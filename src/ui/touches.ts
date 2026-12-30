/**
 * Commandes du jeu : chaque action a deux touches au plus, que le joueur change dans Menu, Clavier-souris ; la manette a ses réglages dans manette.ts.
 * Une touche s'écrit par sa position physique (`KeyQ`, `Digit1`, `ControlLeft`), qui tombe au même endroit sur tous les claviers,
 * par la lettre tapée (`@m`) pour les panneaux par défaut, ou par la souris (`Mouse0`, `WheelUp`).
 * Les étiquettes sont celles d'un clavier AZERTY, puis celles du vrai clavier dès qu'on le connaît.
 */
import type { PanelId } from '../core/types';
import { BAR, BAR_GONE } from '../core/types';
import { padHtml, padName, padOn, padRev } from './manette';

export type Bind = [string | null, string | null];
export interface ActionDef { id: string; label: string; def: Bind }
const A = (id: string, label: string, a: string | null, b: string | null = null): ActionDef => ({ id, label, def: [a, b] });
/** Cases dans l'ordre de la barre : & é " ' ( - è _ ç à ) = A W X C. Le numéro 14, autrefois sous R, n'existe plus. */
/** Nom d'une case pour le joueur : son rang, sans trou. */
export const slotName = (n: number) => `Case ${n > BAR_GONE ? n - 1 : n}`;
const SLOTS = ['Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal', 'KeyQ', '', 'KeyZ', 'KeyX', 'KeyC'];
export const GROUPS: { name: string; actions: ActionDef[] }[] = [
  { name: 'Se déplacer', actions: [A('haut', 'Vers le haut', 'KeyW', 'ArrowUp'), A('bas', 'Vers le bas', 'KeyS', 'ArrowDown'), A('gauche', 'Vers la gauche', 'KeyA', 'ArrowLeft'), A('droite', 'Vers la droite', 'KeyD', 'ArrowRight'), A('courir', 'Courir', 'ShiftLeft', 'ShiftRight'), A('roulade', "Roulade d'esquive", 'ControlLeft', '@v')] },
  { name: 'Combattre et agir', actions: [A('main1', 'Main 1 : frapper, récolter', 'Mouse0'), A('main2', 'Main 2, ou case de combat', 'Mouse2'), A('outil', "Changer d'équipement en main", 'KeyR'), A('garde', 'Se garder, même sans bouclier', '@f'), A('interagir', 'Interagir, boire, ramasser', '@e'), A('gerer', 'Villageois : poste du bâtiment proche', '@g'), A('pouvoir', "Capacité d'un objet porté", '@y'), A('pause', 'Pause active', 'Space'), A('attendre', 'Attendre une heure', '@t')] },
  { name: "Barre d'accès rapide", actions: SLOTS.flatMap((c, i) => (c ? [A(`case${i + 1}`, slotName(i + 1), c)] : [])) },
  { name: 'Fenêtres et vue', actions: [A('inventaire', 'Sac', '@i', 'Tab'), A('perso', 'Personnage', '@p'), A('competences', 'Compétences', '@k'), A('construction', 'Construction', '@b'), A('artisanat', 'Artisanat', '@o'), A('quetes', 'Quêtes', '@j'), A('historique', 'Messages passés', '@h'), A('domaine', 'Domaine', '@l'), A('carte', 'Carte', '@m'), A('menu', 'Menu', 'Escape'), A('zoomPlus', 'Rapprocher la vue', 'WheelUp'), A('zoomMoins', 'Éloigner la vue', 'WheelDown')] },
];
const DEFS = new Map(GROUPS.flatMap(g => g.actions).map(a => [a.id, a]));
export const PANELS = new Set<string>(['inventaire', 'perso', 'competences', 'construction', 'artisanat', 'quetes', 'historique', 'domaine', 'carte', 'menu'] satisfies PanelId[]);
export const actionLabel = (id: string) => DEFS.get(id)?.label ?? id;
/** Numéro de case d'une action, ou 0. */
export const slotOfAction = (id: string) => (id.startsWith('case') ? +id.slice(4) : 0);

// ---------- Réglages ----------
const binds = new Map<string, Bind>(); let revision = 0;
/** Change à chaque modification d'une touche ou d'une étiquette : l'affichage se remet à jour. */
export const rev = () => revision + padRev();
export const bindOf = (id: string): Bind => binds.get(id) ?? [null, null];
const fresh = () => { for (const [id, d] of DEFS) binds.set(id, [...d.def]); revision++; }; fresh();
const okBind = (v: unknown): v is Bind => Array.isArray(v) && v.length === 2 && v.every(k => k === null || (typeof k === 'string' && /^@?[\p{L}\d]{1,24}$/u.test(k)));
/** Reprend les réglages enregistrés ; ce qui est illisible garde la touche d'origine. */
export function loadBinds(o: unknown) { fresh(); if (o && typeof o === 'object') for (const [id, v] of Object.entries(o)) if (DEFS.has(id) && okBind(v)) binds.set(id, [v[0], v[1]]);
  // une action ajoutée depuis ne prend pas une touche que le joueur a déjà donnée
  const own = o && typeof o === 'object' ? Object.keys(o).filter(id => DEFS.has(id)) : [], used = new Set(own.flatMap(id => binds.get(id)!).flatMap(c => (c && c[0] !== '@' ? [c, '@' + codeName(c).toLowerCase()] : [c]))); for (const [id, b] of binds) if (!own.includes(id)) for (const j of [0, 1]) if (b[j] && used.has(b[j])) b[j] = null; }
/** Seules les actions modifiées sont enregistrées. */
export function savedBinds(): Record<string, Bind> { const o: Record<string, Bind> = {}; for (const [id, b] of binds) { const d = DEFS.get(id)!.def; if (b[0] !== d[0] || b[1] !== d[1]) o[id] = [b[0], b[1]]; } return o; }
export const resetBinds = fresh;
/** Une touche ne sert qu'à une action : celle qui l'avait reçoit l'ancienne en échange. Renvoie cette action, s'il y en a une. */
export function rebind(id: string, i: number, tokens: string[]): string | null {
  const mine = binds.get(id); if (!mine || !tokens.length) return null; const prev = mine[i]; if (prev && tokens.includes(prev)) return null; let other: string | null = null;
  for (const [o, b] of binds) for (const j of [0, 1]) if (b[j] && tokens.includes(b[j]!) && !(o === id && j === i)) { b[j] = other === null ? prev : null; other = o; }
  mine[i] = tokens[0]; revision++; return other;
}
export function unbind(id: string, i: number) { const b = binds.get(id); if (b) { b[i] = null; revision++; } }

// ---------- Lecture ----------
/** Les façons d'écrire la touche pressée : position d'abord, lettre ensuite. */
export const tokensOf = (e: KeyboardEvent): string[] => [e.code, /^\p{L}$/u.test(e.key) ? '@' + e.key.toLowerCase() : ''].filter(Boolean);
export function actionOf(tokens: string[]): string | null { for (const t of tokens) for (const [id, b] of binds) if (b[0] === t || b[1] === t) return id; return null; }

// ---------- Étiquettes ----------
const printed: Record<string, string> = { KeyQ: 'A', KeyW: 'Z', KeyA: 'Q', KeyZ: 'W', KeyM: ',', Semicolon: 'M', Comma: ';', Period: ':', Slash: '!', Quote: 'ù', Backslash: '*', BracketLeft: '^', BracketRight: '$', Backquote: '²', IntlBackslash: '<', Digit1: '&', Digit2: 'é', Digit3: '"', Digit4: "'", Digit5: '(', Digit6: '-', Digit7: 'è', Digit8: '_', Digit9: 'ç', Digit0: 'à', Minus: ')', Equal: '=' };
const NAMED: Record<string, [string, string?]> = {
  Mouse0: ['Clic gauche', 'Clic G'], Mouse2: ['Clic droit', 'Clic D'], Mouse1: ['Clic molette', 'Clic M'], Mouse3: ['Souris 4', 'S4'], Mouse4: ['Souris 5', 'S5'], WheelUp: ['Molette haut', 'Mol +'], WheelDown: ['Molette bas', 'Mol -'],
  Space: ['Espace', 'Esp'], Tab: ['Tab'], Escape: ['Échap'], Enter: ['Entrée', 'Entr'], Backspace: ['Retour arrière', 'Ret'], CapsLock: ['Verr. maj', 'Verr'], ShiftLeft: ['Maj gauche', 'Maj'], ShiftRight: ['Maj droite', 'Maj D'], ControlLeft: ['Ctrl gauche', 'Ctrl'], ControlRight: ['Ctrl droite', 'Ctrl D'], AltLeft: ['Alt'], AltRight: ['Alt Gr'],
  ArrowUp: ['Flèche haut', '↑'], ArrowDown: ['Flèche bas', '↓'], ArrowLeft: ['Flèche gauche', '←'], ArrowRight: ['Flèche droite', '→'], Delete: ['Suppr'], Insert: ['Inser'], Home: ['Début'], End: ['Fin'], PageUp: ['Page haut', 'PgH'], PageDown: ['Page bas', 'PgB'], NumpadAdd: ['Pavé +', 'P+'], NumpadSubtract: ['Pavé -', 'P-'], NumpadMultiply: ['Pavé *', 'P*'], NumpadDivide: ['Pavé /', 'P/'], NumpadDecimal: ['Pavé .', 'P.'], NumpadEnter: ['Pavé Entrée', 'PEnt'],
};
export function codeName(c: string | null, short = false): string {
  if (!c) return ''; if (c[0] === '@') return c.slice(1).toUpperCase(); const n = NAMED[c]; if (n) return (short && n[1]) || n[0]; if (printed[c]) return printed[c];
  if (/^Key[A-Z]$/.test(c)) return c[3]; if (/^Numpad\d$/.test(c)) return (short ? 'P' : 'Pavé ') + c[6]; return c;
}
/** Nom de la première touche d'une action, ou « ? » si elle n'en a plus ; sa combinaison quand la manette est en main. */
export const keyName = (id: string, short = false) => { if (padOn()) return padName(id, short); const b = bindOf(id); return codeName(b[0] ?? b[1], short) || '?'; };
/** Étiquette d'une case de la barre ; la case 0 est celle du clic droit. */
export const slotAction = (i: number) => (i ? `case${i}` : 'main2');
export const slotKey = (i: number) => keyName(slotAction(i), true);
/** Touche dessinée : une étiquette au clavier, les boutons en couleur à la manette. */
export const keyTag = (id: string, short = false, cls = '') => (padOn() ? `<kbd class="pad ${cls}">${padHtml(id)}</kbd>` : `<kbd class="${cls}">${keyName(id, short).replace(/[<&]/g, c => (c === '<' ? '&lt;' : '&amp;'))}</kbd>`);
export const BAR_SLOTS = Array.from({ length: BAR }, (_, i) => i).filter(i => i !== BAR_GONE);
/** Le clavier dessiné dans les fiches : rangées de touches par position, avec leur largeur en quarts de touche. */
const row = (...k: (string | [string, number])[]): [string, number][] => k.map(x => (typeof x === 'string' ? [x, 4] : x));
export const KEYBOARD: [string, number][][] = [
  row('Backquote', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5', 'Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'),
  row(['Tab', 6], 'KeyQ', 'KeyW', 'KeyE', 'KeyR', 'KeyT', 'KeyY', 'KeyU', 'KeyI', 'KeyO', 'KeyP', 'BracketLeft', 'BracketRight'),
  row(['CapsLock', 7], 'KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL', 'Semicolon', 'Quote', 'Backslash'),
  row(['ShiftLeft', 5], 'IntlBackslash', 'KeyZ', 'KeyX', 'KeyC', 'KeyV', 'KeyB', 'KeyN', 'KeyM', 'Comma', 'Period', 'Slash', ['ShiftRight', 6]),
  row(['ControlLeft', 6], ['AltLeft', 6], ['Space', 27], ['AltRight', 6], ['ControlRight', 6]),
];
/** Action d'une touche physique, qu'elle soit réglée par sa position ou par sa lettre. */
export const actionOfCode = (c: string) => actionOf([c, '@' + codeName(c).toLowerCase()]);
/** Textes du jeu qui citent une touche (« touche O ») : la lettre d'origine devient celle du joueur. */
const CITED: Record<string, string> = { R: 'outil', I: 'inventaire', P: 'perso', K: 'competences', B: 'construction', O: 'artisanat', J: 'quetes', H: 'historique', L: 'domaine', M: 'carte', E: 'interagir', Y: 'pouvoir', G: 'gerer' };
/** Au doigt, sans manette : aucune touche à citer, les boutons portent le nom des fenêtres. */
const auDoigt = () => document.body.classList.contains('tactile') && !padOn();
export const withKeys = (s: string) => auDoigt() ? s.replace(/^Espace met/, 'Le bouton Pause met').replace(/,? touche [IPKBOJHLMEYGR](?=\))/gu, '').replace(/ \(touche [IPKBOJHLMEYGR]\)/gu, '').replace('presse la touche G', 'appuie sur son bouton, au-dessus de la barre,') : s.replace(/^Espace met/, () => `${keyName('pause')} met`).replace(/\btouche ([IPKBOJHLMEYGR])(?![\p{L}\d])/gu, (_, l: string) => 'touche ' + keyName(CITED[l]));

const learn = (code: string, key: string) => { if (!/^(Key|Digit|Minus|Equal|Semicolon|Comma|Period|Slash|Quote|Back|Bracket|Intl)/.test(code) || code === 'Backspace' || [...key].length !== 1 || !key.trim()) return; const v = /\p{L}/u.test(key) && !code.startsWith('Digit') && code !== 'Quote' ? key.toUpperCase() : key; if (codeName(code) !== v) { printed[code] = v; revision++; } };
(navigator as unknown as { keyboard?: { getLayoutMap?(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.().then(m => m.forEach((k, c) => learn(c, k))).catch(() => { /* clavier inconnu : étiquettes AZERTY */ });
addEventListener('keydown', e => { if (!e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && !e.getModifierState('CapsLock')) learn(e.code, e.key); }, true);
