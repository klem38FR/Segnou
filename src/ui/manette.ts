/**
 * Manette : réglages, combinaisons d'une à trois touches et leur lecture. Sans accès à la page, pour être testé seul.
 * Une combinaison s'écrit « LT+A » : les premières touches se tiennent, la dernière déclenche. Les noms sont ceux d'une manette Xbox,
 * les étiquettes affichées suivent la manette branchée. Les numéros viennent de la disposition « standard » de l'API Gamepad du W3C.
 */
export const BUTTONS = ['A', 'B', 'X', 'Y', 'LB', 'RB', 'LT', 'RT', 'SELECT', 'START', 'L3', 'R3', 'HAUT', 'BAS', 'GAUCHE', 'DROITE', 'GUIDE'];
export type PadBind = [string | null, string | null];
type Defs = Record<string, PadBind>;
/** En jeu : les identifiants sont ceux des actions de touches.ts. */
const JEU: Defs = {
  haut: [null, null], bas: [null, null], gauche: [null, null], droite: [null, null], courir: ['L3', null], roulade: ['X', null],
  main1: [null, null], main2: ['RB', null], outil: ['Y', null], garde: ['B', null], interagir: ['A', null], gerer: ['LB+B', null], pouvoir: ['R3', null], pause: ['LB+RT', null], attendre: ['LB+RB+B', null],
  case1: ['HAUT', null], case2: ['DROITE', null], case3: ['BAS', null], case4: ['GAUCHE', null], case5: ['LT+A', null], case6: ['LT+B', null], case7: ['LT+X', null], case8: ['LT+Y', null],
  case9: ['LT+HAUT', null], case10: ['LT+DROITE', null], case11: ['LT+BAS', null], case12: ['LT+GAUCHE', null], case13: ['RT', null], case15: ['LT+RT', null], case16: ['LT+RB', null], case17: ['LT+LB', null],
  inventaire: ['SELECT', null], perso: ['LB+Y', null], competences: ['LB+X', null], construction: ['LB+GAUCHE', null], artisanat: ['LB+A', null], quetes: ['LB+DROITE', null], historique: [null, null] /* à la gâchette, entre Quêtes et Domaine */, domaine: ['LB+BAS', null], carte: ['LB+HAUT', null], menu: ['START', null],
  zoomPlus: ['LB+RB+HAUT', null], zoomMoins: ['LB+RB+BAS', null],
};
/** Dans les fenêtres, l'écran de titre et la pose d'une construction. */
export const FENETRE: { id: string; label: string; court: string; def: PadBind }[] = [
  { id: 'f-valider', label: 'Choisir, poser', court: 'Choisir', def: ['A', null] }, { id: 'f-retour', label: 'Retour, annuler', court: 'Retour', def: ['B', null] },
  { id: 'f-second', label: 'Action rapide : équiper, utiliser, fabriquer, acheter ; une unité au coffre', court: 'Action rapide', def: ['X', null] }, { id: 'f-saisir', label: 'Déplacer un objet ; quantité au coffre', court: 'Déplacer', def: ['Y', null] },
  { id: 'f-menuG', label: 'Menu précédent', court: 'Menu précédent', def: ['LT', null] }, { id: 'f-menuD', label: 'Menu suivant', court: 'Menu suivant', def: ['RT', null] },
  { id: 'f-tabG', label: 'Onglet précédent, éloigner la carte', court: 'Onglet précédent', def: ['LB', null] }, { id: 'f-tabD', label: 'Onglet suivant, rapprocher la carte', court: 'Onglet suivant', def: ['RB', null] },
  { id: 'f-haut', label: 'Monter', court: '', def: ['HAUT', null] }, { id: 'f-bas', label: 'Descendre', court: '', def: ['BAS', null] }, { id: 'f-gauche', label: 'Aller à gauche', court: '', def: ['GAUCHE', null] }, { id: 'f-droite', label: 'Aller à droite', court: '', def: ['DROITE', null] },
];
const DEFS = new Map<string, PadBind>([...Object.entries(JEU), ...FENETRE.map((f): [string, PadBind] => [f.id, f.def])]);
/** Actions qui durent tant que la touche est tenue ; les autres partent une fois. */
const LONG = new Set(['haut', 'bas', 'gauche', 'droite', 'courir', 'main1', 'main2', 'garde', 'f-haut', 'f-bas', 'f-gauche', 'f-droite']);
/** Sans elles, on ne peut plus sortir d'une fenêtre ni rouvrir le menu à la manette. */
const VITAL = new Set(['f-valider', 'f-retour', 'menu']);
const win = (id: string) => id.startsWith('f-');
export const split = (c: string) => c.split('+');
const same = (a: string, b: string) => { const x = split(a), y = split(b); return x.length === y.length && x.every(t => y.includes(t)); };

// ---------- Réglages ----------
export type Marque = 'auto' | 'xbox' | 'playstation' | 'nintendo';
export interface PadOptions { touches?: Record<string, PadBind> /* seulement ce que le joueur a changé */; inverse?: boolean /* joysticks échangés */; viseSeule?: boolean /* le joystick de visée n'attaque pas */; morte?: number /* zone morte, 0,05 à 0,4 */; sansAide?: boolean; marque?: Marque }
const binds = new Map<string, PadBind>(); let revision = 0, active = false, auto: Exclude<Marque, 'auto'> = 'xbox';
export const reglages = { inverse: false, viseSeule: false, morte: .18, aide: true, marque: 'auto' as Marque };
export const padRev = () => revision;
export const touchPad = () => { revision++; };
const fresh = () => { for (const [id, d] of DEFS) binds.set(id, [...d]); revision++; }; fresh();
export const padBindOf = (id: string): PadBind => binds.get(id) ?? [null, null];
const okCombo = (v: unknown): v is string | null => v === null || (typeof v === 'string' && /^[A-Z0-9]{1,8}(\+[A-Z0-9]{1,8}){0,2}$/.test(v) && new Set(split(v)).size === split(v).length);
export function loadPad(o: unknown) {
  fresh(); const q = (o && typeof o === 'object' ? o : {}) as PadOptions, T = q.touches && typeof q.touches === 'object' ? q.touches : {}, own: string[] = [];
  for (const [id, v] of Object.entries(T)) if (DEFS.has(id) && Array.isArray(v) && v.length === 2 && v.every(okCombo)) { binds.set(id, [v[0], v[1]]); own.push(id); }
  // une action ajoutée depuis ne prend pas une combinaison déjà donnée par le joueur
  for (const [id, b] of binds) if (!own.includes(id)) for (const j of [0, 1]) if (b[j] && own.some(k => win(k) === win(id) && binds.get(k)!.some(c => c && same(c, b[j]!)))) b[j] = null;
  reglages.inverse = !!q.inverse; reglages.viseSeule = !!q.viseSeule; reglages.aide = !q.sansAide; reglages.morte = typeof q.morte === 'number' && q.morte >= .05 && q.morte <= .4 ? q.morte : .18; reglages.marque = ['xbox', 'playstation', 'nintendo'].includes(q.marque ?? '') ? q.marque! : 'auto';
}
export function savedPad(): PadOptions {
  const touches: Record<string, PadBind> = {}; for (const [id, b] of binds) { const d = DEFS.get(id)!; if (b[0] !== d[0] || b[1] !== d[1]) touches[id] = [b[0], b[1]]; }
  return { touches, inverse: reglages.inverse, viseSeule: reglages.viseSeule, morte: reglages.morte, sansAide: !reglages.aide, marque: reglages.marque };
}
export const resetPad = fresh;
/** Une combinaison ne sert qu'à une action en jeu, et à une dans les fenêtres : celle qui l'avait reçoit l'ancienne en échange. */
export function rebindPad(id: string, i: number, combo: string): string | null {
  const mine = binds.get(id); if (!mine || !okCombo(combo)) return null; const prev = mine[i]; if (prev && same(prev, combo)) { mine[i] = combo; revision++; return null; } let other: string | null = null;
  for (const [o, b] of binds) if (win(o) === win(id)) for (const j of [0, 1]) if (b[j] && same(b[j]!, combo) && !(o === id && j === i)) { b[j] = other === null ? prev : null; other = o; }
  mine[i] = combo; revision++; return other;
}
/** Faux si l'action ne peut pas rester sans touche. */
export function unbindPad(id: string, i: number): boolean { const b = binds.get(id); if (!b || VITAL.has(id) && !b[1 - i]) return false; b[i] = null; revision++; return true; }

// ---------- Étiquettes ----------
const XBOX: Record<string, string> = { SELECT: 'Select', START: 'Start', GUIDE: 'Guide', HAUT: '↑', BAS: '↓', GAUCHE: '←', DROITE: '→' };
const NOMS: Record<Exclude<Marque, 'auto'>, Record<string, string>> = {
  xbox: XBOX, playstation: { ...XBOX, A: '✕', B: '○', X: '□', Y: '△', LB: 'L1', RB: 'R1', LT: 'L2', RT: 'R2', SELECT: 'Create', START: 'Options', GUIDE: 'PS' },
  nintendo: { ...XBOX, A: 'B', B: 'A', X: 'Y', Y: 'X', LB: 'L', RB: 'R', LT: 'ZL', RT: 'ZR', SELECT: '-', START: '+', GUIDE: 'Home' },
};
export const marque = () => (reglages.marque === 'auto' ? auto : reglages.marque);
export const btnName = (t: string) => NOMS[marque()][t] ?? (/^N\d+$/.test(t) ? 'Bouton ' + t.slice(1) : t);
export const comboName = (c: string | null, sep = ' + ') => (c ? split(c).map(btnName).join(sep) : '');
/** Boutons dessinés : chaque touche dans sa pastille, à la couleur des quatre boutons principaux. */
export const comboHtml = (c: string) => split(c).map(t => `<i class="bt b-${t}">${btnName(t).replace(/[<&]/g, '')}</i>`).join('');
export const stickName = (r: 'marche' | 'visee') => `Joystick ${(r === 'marche') !== reglages.inverse ? 'gauche' : 'droit'}`;
/** Première combinaison d'une action ; les joysticks portent la marche et l'attaque. */
export const padKey = (id: string) => padBindOf(id)[0] ?? padBindOf(id)[1];
export const padName = (id: string, short = false) => comboName(padKey(id), short ? '+' : ' + ') || (id === 'main1' && !reglages.viseSeule ? stickName('visee') : ['haut', 'bas', 'gauche', 'droite'].includes(id) ? stickName('marche') : '?');
export const padHtml = (id: string) => { const k = padKey(id); return k ? comboHtml(k) : id === 'main1' && !reglages.viseSeule ? `<i class="bt b-J">J${reglages.inverse ? 'G' : 'D'}</i>` : ''; };

// ---------- Appareil en main ----------
/** Vrai dès que la manette sert, faux dès que le clavier ou la souris reprend la main. */
export const padOn = () => active;
export function setPad(on: boolean, id = ''): boolean {
  const m = /054c|dualsense|dualshock|playstation|wireless controller/i.test(id) ? 'playstation' : /057e|nintendo|joy-con|pro controller/i.test(id) ? 'nintendo' : 'xbox';
  if (on === active && (!on || m === auto)) return false; if (on) auto = m; active = on; revision++; return true;
}

// ---------- Lecture des combinaisons ----------
export interface PadEvent { id: string; on: boolean /* pressée ou relâchée */ }
interface Rule { id: string; keys: string[]; long: boolean }
export const rulesOf = (ids: Iterable<string>): Rule[] => [...ids].flatMap(id => padBindOf(id).flatMap(c => (c ? [{ id, keys: split(c), long: LONG.has(id) }] : [])));
export const idsJeu = Object.keys(JEU), idsFenetre = FENETRE.map(f => f.id);
const inside = (a: string[], b: string[]) => a.every(k => b.includes(k));
/**
 * Transforme les boutons tenus en actions. La plus longue combinaison l'emporte. Une touche qui sert aussi à en tenir d'autres
 * (LB seule, quand LB + A existe) n'agit qu'au relâchement, si aucune combinaison n'est partie entre-temps.
 */
export class Combos {
  held: string[] = [] /* dans l'ordre d'appui */; private live: Rule[] = []; private wait: Rule[] = []; private ctx = '';
  /** Relâche tout ce qui dure : la fenêtre a changé, ou la manette est partie. */
  drop(): PadEvent[] { const l = this.live.map(r => ({ id: r.id, on: false })); this.live = []; this.wait = []; return l; }
  update(down: string[], rules: Rule[], ctx: string): PadEvent[] {
    const out: PadEvent[] = ctx === this.ctx ? [] : this.drop(); this.ctx = ctx;
    for (const k of this.held.filter(k => !down.includes(k))) {
      this.held = this.held.filter(x => x !== k);
      for (const r of this.live.filter(r => r.keys.includes(k))) out.push({ id: r.id, on: false }); this.live = this.live.filter(r => !r.keys.includes(k));
      for (const r of this.wait.filter(r => r.keys.includes(k))) out.push({ id: r.id, on: true }, { id: r.id, on: false }); this.wait = this.wait.filter(r => !r.keys.includes(k));
    }
    const isMod = (k: string) => rules.some(r => r.keys.slice(0, -1).includes(k)), fresh = down.filter(k => !this.held.includes(k)).sort((a, b) => Number(isMod(b)) - Number(isMod(a)));
    for (const k of fresh) {
      this.held.push(k); const H = this.held, long = H.length > 1 && rules.some(r => r.keys.length > H.length && inside(H, r.keys.slice(0, -1)));
      const best = rules.filter(r => r.keys[r.keys.length - 1] === k && inside(r.keys, H) && (!long || r.keys.length === H.length)).sort((a, b) => b.keys.length - a.keys.length || Math.max(...b.keys.slice(0, -1).map(x => H.indexOf(x))) - Math.max(...a.keys.slice(0, -1).map(x => H.indexOf(x))))[0];
      if (!best) continue; const part = (r: Rule) => r.keys.length < best.keys.length && inside(r.keys, best.keys);
      this.wait = this.wait.filter(r => !part(r)); for (const r of this.live.filter(part)) out.push({ id: r.id, on: false }); this.live = this.live.filter(r => !part(r));
      if (!best.long && rules.some(r => r !== best && r.keys.length > best.keys.length && inside(best.keys, r.keys.slice(0, -1)))) { this.wait.push(best); continue; }
      this.live.push(best); out.push({ id: best.id, on: true });
    }
    return out;
  }
}
/** Saisie d'une nouvelle combinaison : on tient une à trois touches, la première relâchée valide. */
export class Saisie {
  keys: string[] = []; private armed = false; private t: number;
  constructor(readonly id: string, readonly i: number, now: number) { this.t = now; }
  /** Combinaison terminée, « annule » après cinq secondes sans appui, ou null tant qu'on attend. */
  update(down: string[], now: number): string | 'annule' | null {
    if (!this.armed) { if (!down.length) { this.armed = true; this.t = now; } return null; } // le bouton qui a ouvert la saisie doit d'abord être relâché
    if (this.keys.some(k => !down.includes(k))) return this.keys.join('+');
    for (const k of down) if (!this.keys.includes(k) && this.keys.length < 3) this.keys.push(k);
    return !this.keys.length && now - this.t > 5000 ? 'annule' : null;
  }
}
/** Zone morte ronde, puis course remise de 0 à 1 : une faible inclinaison fait marcher lentement. */
export function stickOf(x: number, y: number, morte = reglages.morte) { const m = Math.hypot(x, y); if (!(m > morte)) return { x: 0, y: 0, m: 0 }; const k = Math.min(1, (m - morte) / (.95 - morte)); return { x: x / m * k, y: y / m * k, m: k }; }
/** État lu dans une manette. Une gâchette compte à partir de la moitié de sa course. */
export interface Etat { down: string[]; marche: ReturnType<typeof stickOf>; visee: ReturnType<typeof stickOf> }
export function lire(g: Pick<Gamepad, 'buttons' | 'axes'>): Etat {
  const down = g.buttons.flatMap((b, i) => (b.pressed && (i !== 6 && i !== 7 || b.value > .3 || !b.value) || b.value > .5 ? [BUTTONS[i] ?? 'N' + i] : [])), L = stickOf(g.axes[0] ?? 0, g.axes[1] ?? 0), R = stickOf(g.axes[2] ?? 0, g.axes[3] ?? 0);
  return { down, marche: reglages.inverse ? R : L, visee: reglages.inverse ? L : R };
}
