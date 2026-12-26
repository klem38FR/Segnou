/**
 * Touches des barres, par position physique : elles tombent au même endroit sur tous les claviers.
 * Les étiquettes sont celles d'un clavier AZERTY, puis celles du vrai clavier dès qu'on le connaît.
 */
export const SKILL_KEYS = ['KeyQ', 'KeyR', 'KeyZ', 'KeyX', 'KeyC', 'Digit1', 'Digit2', 'Digit3', 'Digit4', 'Digit5'];
export const ITEM_KEYS = ['Digit6', 'Digit7', 'Digit8', 'Digit9', 'Digit0', 'Minus', 'Equal'];
const label: Record<string, string> = { KeyQ: 'A', KeyR: 'R', KeyZ: 'W', KeyX: 'X', KeyC: 'C', Digit1: '&', Digit2: 'é', Digit3: '"', Digit4: "'", Digit5: '(', Digit6: '-', Digit7: 'è', Digit8: '_', Digit9: 'ç', Digit0: 'à', Minus: ')', Equal: '=' };
const learn = (code: string, key: string) => { if (code in label && key.length === 1 && key.trim()) label[code] = /[a-z]/i.test(key) && code.startsWith('Key') ? key.toUpperCase() : key; };
export const skillKey = (i: number) => label[SKILL_KEYS[i]] ?? '', itemKey = (i: number) => label[ITEM_KEYS[i]] ?? '';
(navigator as unknown as { keyboard?: { getLayoutMap?(): Promise<Map<string, string>> } }).keyboard?.getLayoutMap?.().then(m => { for (const c in label) { const k = m.get(c); if (k) learn(c, k); } }).catch(() => { /* clavier inconnu : étiquettes AZERTY */ });
addEventListener('keydown', e => { if (!e.shiftKey && !e.ctrlKey && !e.altKey && !e.metaKey && !e.getModifierState('CapsLock')) learn(e.code, e.key); }, true);
