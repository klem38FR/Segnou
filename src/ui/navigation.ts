/** Parcours des fenêtres à la manette : un curseur va de bouton en bouton, dans la direction demandée. Il se sert du focus du navigateur. */
import type { PanelId } from '../core/types';
import { $, App, esc } from './dom';
import type { Panels } from './panels';

/** Fenêtres que les gâchettes font défiler, dans l'ordre du bas de l'écran. */
export const TOUR: PanelId[] = ['inventaire', 'perso', 'competences', 'construction', 'artisanat', 'quetes', 'historique', 'domaine', 'carte', 'menu'];
export type Dir = 'haut' | 'bas' | 'gauche' | 'droite';
export interface Pris { k: string; i: string; win: boolean }
const CIBLES = 'button,input,select,textarea', CADRES = '.def,.lat,.corps,.creation,.liste-manette', RAPIDE = ['fabriquer', 'commander', 'apprendre', 'poser', 'acheter', 'vendre'];
const libre = (e: HTMLElement) => !(e as HTMLButtonElement).disabled && (e as HTMLInputElement).type !== 'file' && !e.classList.contains('fermer') && e.getClientRects().length > 0;
const cle = (e: HTMLElement) => e.tagName + e.id + JSON.stringify(e.dataset), milieu = (r: DOMRect) => ({ x: r.x + r.width / 2, y: r.y + r.height / 2 });
const coulisse = (e: HTMLElement) => e.scrollHeight > e.clientHeight + 2;

export class Navigation {
  /** Objet, compétence ou case en cours de déplacement. */ pris: Pris | null = null;
  private lieu = ''; private last: { k: string; r: DOMRect } | null = null; private img: HTMLElement | null = null; private bulle: HTMLElement | null = null;
  constructor(private app: App, private panels: () => Panels | null, private lacher: (d: Pris, t: HTMLElement) => void) {}
  /** Ce qui est au-dessus du reste : une liste, une quantité, l'écran de titre ou de récit, sinon la fenêtre ouverte. */
  couche(): HTMLElement | null { return $('.liste-manette') ?? $('.quantite') ?? $('#ecran:not([hidden])') ?? $('#panneau:not([hidden])'); }
  private cibles(c: HTMLElement): HTMLElement[] { const l = [...c.querySelectorAll<HTMLElement>(CIBLES)]; if (this.pris) l.push(...document.querySelectorAll<HTMLElement>('#barres [data-slot=bar]')); return l.filter(libre); }
  private ici(c: HTMLElement): HTMLElement | null { const a = document.activeElement as HTMLElement | null; return a && a.matches(CIBLES) && (c.contains(a) || !!this.pris && a.matches('#barres [data-slot=bar]')) && libre(a) ? a : null; }
  private vise(e: HTMLElement) {
    e.focus({ preventScroll: true }); e.scrollIntoView({ block: 'nearest', inline: 'nearest' }); this.last = { k: cle(e), r: e.getBoundingClientRect() }; this.bulle = e;
    e.dispatchEvent(new PointerEvent('pointerover', { bubbles: true })); // l'infobulle suit le curseur
    if (this.img) { const r = this.last.r; this.img.style.transform = `translate(${r.right - 20}px,${r.top - 22}px)`; }
  }
  /** Une fenêtre redessinée perd son focus : on le rend au même bouton, sinon au plus proche. À appeler à chaque image. */
  suit() {
    const c = this.couche(); if (!c) { this.lieu = ''; this.last = null; if (this.pris) this.pose(); return; }
    const lieu = c.id + c.className + (c.id === 'panneau' ? this.panels()?.cur : $('h2', c)?.textContent ?? ''), a = this.ici(c); if (lieu === this.lieu && a) { if (a !== this.bulle) { this.last = { k: cle(a), r: a.getBoundingClientRect() }; this.bulle = a; } return; }
    const l = this.cibles(c), neuf = lieu !== this.lieu; this.lieu = lieu; if (!l.length) return;
    if (neuf || !this.last) { this.last = null; this.vise(this.depart(c, l)); return; }
    const k = this.last.k, m = milieu(this.last.r), d = (e: HTMLElement) => { const q = milieu(e.getBoundingClientRect()); return Math.hypot(q.x - m.x, q.y - m.y); };
    this.vise(l.find(e => cle(e) === k) ?? l.map(e => ({ e, d: d(e) })).sort((a, b) => a.d - b.d)[0].e);
  }
  private depart(c: HTMLElement, l: HTMLElement[]): HTMLElement {
    const f = (s: string) => l.find(e => e.matches(s)); if (c.id !== 'panneau') return f('.fort') ?? f('.sel') ?? l[0];
    return f('.col :is(.liste,.grille,.amelios,.arbre) .sel') ?? f('.col .slot[data-slot=inv],.col .slot[data-slot=box]') ?? f('.col :is(.liste button,.fort)') ?? f('.touche') ?? f('.col button') ?? f('.puce.sel') ?? l[0];
  }
  private cadre(e: HTMLElement): HTMLElement | null { let p = e.closest<HTMLElement>(CADRES); while (p && !coulisse(p)) p = p.parentElement?.closest<HTMLElement>(CADRES) ?? null; return p; }
  /** Va au bouton le plus proche dans une direction. Sur un curseur de réglage, gauche et droite changent la valeur. */
  va(d: Dir) {
    const c = this.couche(); if (!c) return; const a = this.ici(c); if (!a) { this.suit(); return; }
    const h = d === 'gauche' || d === 'droite', s = d === 'droite' || d === 'bas' ? 1 : -1;
    if (h && a instanceof HTMLInputElement && (a.type === 'range' || a.type === 'number')) { const min = +a.min, max = +a.max, w = max - min; a.value = String(Math.max(min, Math.min(max, +a.value + s * (+a.step || (w > 20 ? Math.round(w / 20) : 1))))); for (const t of ['input', 'change']) a.dispatchEvent(new Event(t, { bubbles: true })); return; }
    const r = a.getBoundingClientRect(), mine = this.cadre(a); let best: HTMLElement | null = null, bs = 1e9;
    for (const e of this.cibles(c)) {
      if (e === a || e.contains(a)) continue; const q = e.getBoundingClientRect(), m = milieu(r), n = milieu(q), av = h ? (n.x - m.x) * s : (n.y - m.y) * s; if (av < 3) continue;
      const box = this.cadre(e); if (box !== mine && box) { const b = box.getBoundingClientRect(); if (q.bottom < b.top + 4 || q.top > b.bottom - 4) continue; } // hors de vue dans un autre cadre
      // écart entre les bords plutôt qu'entre les centres : une rangée large reste voisine d'un petit bouton
      const face = Math.max(0, h ? (s > 0 ? q.left - r.right : r.left - q.right) : (s > 0 ? q.top - r.bottom : r.top - q.bottom)), cote = Math.max(0, h ? Math.max(q.top - r.bottom, r.top - q.bottom) : Math.max(q.left - r.right, r.left - q.right)), ecart = Math.abs(h ? n.y - m.y : n.x - m.x);
      const score = face + cote * 4 + ecart * .25 + (cote > 0 ? 30 : 0) + (box !== mine ? 25 : 0); if (score < bs) { bs = score; best = e; }
    }
    if (best) this.vise(best);
  }
  /** Le même parcours qu'un clic : appui, relâché, clic. */
  private presse(e: HTMLElement) { const r = milieu(e.getBoundingClientRect()), o = { bubbles: true, cancelable: true, clientX: r.x, clientY: r.y, button: 0, pointerType: 'mouse' }; e.dispatchEvent(new PointerEvent('pointerdown', o)); e.dispatchEvent(new PointerEvent('pointerup', o)); e.click(); }
  valide() {
    const c = this.couche(), a = c && this.ici(c); if (!a) return; if (this.pris) { const d = this.pris; if (!a.dataset.slot) return; this.pose(); this.lacher(d, a); return; }
    if (a instanceof HTMLSelectElement) return this.liste(a); if (a instanceof HTMLInputElement && (a.type === 'range' || a.type === 'number')) { a.closest<HTMLFormElement>('.quantite form')?.requestSubmit(); return; }
    if (a instanceof HTMLInputElement && a.type !== 'checkbox' || a instanceof HTMLTextAreaElement) return; // un texte se tape au clavier, celui de l'appareil s'il en propose un
    this.presse(a);
  }
  /** Rend vrai si le retour a servi ici ; sinon la fenêtre se ferme. */
  retour(): boolean {
    if (this.pris) { this.pose(); return true; } const l = $('.liste-manette'); if (l) { l.remove(); return true; }
    const c = this.couche(); if (!c || c.id === 'panneau') return false; const b = $('[data-non],#imp-non,#retour', c); if (b) this.presse(b); return true;
  }
  /** Action rapide sur l'élément visé. */
  second() {
    const c = this.couche(), a = c && this.ici(c), P = this.panels(); if (!a || !P || c!.id !== 'panneau' || this.pris) return; const { slot: k = '', i = '' } = a.dataset;
    if (a.dataset.a === 'lier-m') return P.effaceManette(a.dataset.id!, +i);
    if (P.cur === 'inventaire' && (k === 'inv' || k === 'eq')) return P.quick(k, i); if (P.cur === 'coffre') return P.one(k, +i);
    if (!RAPIDE.includes(a.dataset.a ?? '') && !a.classList.contains('sel') && (k === 'shop' || k === 'inv' || ['recette', 'don', 'plan'].includes(a.dataset.a ?? ''))) this.presse(a);
    const b = RAPIDE.map(x => $(`[data-a=${x}]:not(:disabled)`, c!)).find(Boolean); if (b) this.presse(b);
  }
  /** Prend ce que contient la case visée, à déposer sur une autre. Au coffre, demande la quantité. */
  saisit() {
    if (this.pris) return this.valide(); const c = this.couche(), a = c && this.ici(c), P = this.panels(), g = this.app.game; if (!a || !P || c!.id !== 'panneau') return; const { slot: k = '', i = '' } = a.dataset;
    if (P.cur === 'coffre') { if (k === 'inv' || k === 'box') P.askQty(k, +i, n => this.app.act(g.transfer(P.id, k === 'inv' ? 'versCoffre' : 'versSac', +i, n))); return; }
    if (!['inv', 'eq', 'bar', 'arbre', 'objet'].includes(k) || !['inventaire', 'competences'].includes(P.cur ?? '') || !$('img:not(.ombre)', a)) return;
    this.pris = { k, i, win: true }; this.img = document.createElement('div'); this.img.className = 'fantome'; this.img.innerHTML = `<img alt="" src="${$<HTMLImageElement>('img', a).src}">`; document.body.append(this.img); this.vise(a);
  }
  /** Abandonne le déplacement en cours. */
  pose() { this.pris = null; this.img?.remove(); this.img = null; }
  /** Onglet voisin ; sur la carte, le zoom. */
  onglet(s: 1 | -1) {
    const c = this.couche(); if (c?.id !== 'panneau') return; const z = $(`[data-a=zoom][data-id="${s > 0 ? '+' : '-'}"]`, c); if (z) return this.presse(z);
    const l = [...c.querySelectorAll<HTMLElement>('.onglets .puce:not(:disabled)')], i = l.findIndex(e => e.classList.contains('sel')); if (l.length < 2) return; this.presse(l[(i + s + l.length) % l.length]); this.lieu = ''; // le curseur descend dans la page ouverte
  }
  menu(s: 1 | -1) { const P = this.panels(), i = P?.cur ? TOUR.indexOf(P.cur) : -1; if (i < 0 || this.couche()?.id !== 'panneau') return; this.pose(); this.app.open(TOUR[(i + s + TOUR.length) % TOUR.length]); }
  /** Joystick de visée : défile le texte ou la liste, ou glisse la carte. */
  defile(x: number, y: number, dt: number) {
    const c = this.couche(); if (!c || !x && !y) return; if (c.id === 'panneau' && this.panels()?.cur === 'carte') return this.panels()!.glisse(x * dt, y * dt);
    const a = this.ici(c), e = [a && this.cadre(a), ...c.querySelectorAll<HTMLElement>('.lire,.detail,.def,.corps,.creation'), c].find(e => !!e && coulisse(e)); if (e) e.scrollTop += y * dt * 900;
  }
  /** Une liste déroulante ne s'ouvre pas sans souris ni clavier : la même, en boutons. */
  private liste(s: HTMLSelectElement) {
    const k = cle(s), d = document.createElement('div'), r = s.getBoundingClientRect(); d.className = 'liste-manette'; d.setAttribute('role', 'listbox'); d.setAttribute('aria-label', s.getAttribute('aria-label') ?? '');
    d.innerHTML = [...s.options].map((o, i) => `<button role="option" data-n="${i}" class="${o.selected ? 'sel' : ''}" ${o.disabled ? 'disabled' : ''}>${esc(o.textContent)}</button>`).join('');
    d.addEventListener('click', e => { const n = (e.target as HTMLElement).closest<HTMLElement>('[data-n]')?.dataset.n; if (n === undefined) return; d.remove(); const t = s.isConnected ? s : [...document.querySelectorAll('select')].find(x => cle(x) === k); if (t) { t.selectedIndex = +n; t.dispatchEvent(new Event('change', { bubbles: true })); } });
    document.body.append(d); d.style.minWidth = r.width + 'px'; d.style.left = Math.max(6, Math.min(innerWidth - d.offsetWidth - 6, r.left)) + 'px'; d.style.top = Math.max(6, Math.min(innerHeight - d.offsetHeight - 6, r.bottom)) + 'px';
  }
  /** La souris ou le clavier reprend la main. */
  quitte() { this.pose(); $('.liste-manette')?.remove(); this.lieu = ''; this.last = null; }
}
