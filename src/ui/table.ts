/** La partie à plusieurs, vue de l'interface : ouvrir la sienne, rejoindre celle d'un autre, survivre à une coupure. */
import type { Content, IGame } from '../core/types';
import type { Sim } from '../sim/game';
import { Hote, type Fiche } from '../net/hote';
import { Invite } from '../net/invite';
import { SalonHote, SalonInvite, lienInvite, servi, type Cle } from '../net/salon';
import { $, esc } from './dom';
import type { Saves, Store } from './saves';

/** Empreinte du jeu assemblé : deux joueurs doivent avoir la même. */
const VERSION = '__SEGNOU_VERSION__', CLE = 'segnou.salon', ATTENTE = 5 * 60e3;
interface Garde extends Cle { monde: string; vu: number }
export interface TableCb { toast(msg: string, tone?: string): void; /** Le monde d'un ami devient la partie en cours. */ entre(g: IGame): void; /** Retour au titre, avec ce qu'il faut en dire. */ sort(msg: string): void; change(): void; /** Le monde avance même si l'onglet dort. */ bat(dt: number): void }
export class Table {
  mode: 'seul' | 'hote' | 'invite' = 'seul'; /** La partie de l'organisateur ne répond plus : tout est figé. */ fige = false; code = ''; occupe = false;
  private hote: Hote | null = null; private salon: SalonHote | null = null; private si: SalonInvite | null = null; private inv: Invite | null = null; private perso = ''; private battement: Worker | null = null;
  constructor(private content: Content, private saves: Saves, private store: Store, private cb: TableCb) { document.addEventListener('visibilitychange', () => this.rythme()); }
  get possible() { return servi(); }
  get lien() { return lienInvite(this.code); }
  get plusieurs() { return this.mode === 'invite' || !!this.hote?.invites.length; }

  // ---------- Organisateur ----------
  /** Ouvre la partie aux autres ; `k` : le salon qu'on avait laissé en partant. */
  async ouvre(g: Sim, k: Cle | null = null): Promise<void> {
    if (this.mode !== 'seul' || this.occupe) return; this.occupe = true; this.cb.change(); const h = new Hote(g, this.content, VERSION, () => this.cb.change());
    try { const s = await SalonHote.ouvre(k, l => h.accueille(l), e => { if (e === 'ferme') { this.cb.toast('Le salon ne répond plus. Ceux qui sont là restent ; personne d\'autre ne peut entrer.', 'mauvais'); } }); if (this.mode !== 'seul' || this.vivant !== g) { s.quitte(); return; } this.salon = s; this.hote = h; this.code = s.k.code; this.mode = 'hote'; this.garde(g); if (k) this.cb.toast(`Ta partie est de nouveau ouverte, code ${this.code}.`, 'bon'); }
    catch (e) { if (k) this.store.del(CLE); else this.cb.toast(e instanceof Error ? e.message : 'Le salon ne répond pas.', 'mauvais'); } finally { this.occupe = false; this.rythme(); this.cb.change(); }
  }
  /** Partie que l'on joue en ce moment, chez soi. */ vivant: IGame | null = null;
  /** Rouvre le salon laissé il y a moins de cinq minutes dans ce monde : les invités y attendent. */
  reprend(g: IGame) { this.vivant = g; if (!this.possible) return; let k: Garde | null = null; try { k = JSON.parse(this.store.get(CLE) ?? 'null'); } catch { /* illisible : pas de salon à reprendre */ } if (k && k.monde === g.ids.monde && Date.now() - k.vu < ATTENTE) void this.ouvre(g as Sim, k); }
  private garde(g: IGame) { if (this.salon) this.store.set(CLE, JSON.stringify({ ...this.salon.k, monde: g.ids.monde, vu: Date.now() } satisfies Garde)); }
  /** Ferme la partie aux autres. */
  ferme() { if (this.mode !== 'hote') return; this.hote?.ferme(); this.salon?.ferme(); this.store.del(CLE); this.libere(); this.cb.change(); }
  joueurs() { return this.hote?.invites.length ?? 0; }

  // ---------- Invité ----------
  /** Frappe à la porte d'un ami avec un personnage de ce navigateur. */
  rejoint(code: string, perso: string) {
    this.quitte(); this.perso = perso; this.code = code; this.mode = 'invite'; this.occupe = true; this.attend('On cherche la partie...');
    this.si = new SalonInvite(code, l => { const f = this.saves.fiche(this.perso); if (!f) return this.finit('Personnage introuvable dans ce navigateur.'); this.inv = new Invite(this.content, VERSION, l, f, {
      entre: g => { this.occupe = this.fige = false; this.voile(''); this.cb.entre(g); this.rythme(); }, refus: m => this.finit(m), fiche: (d: Fiche, demande) => { const ok = this.saves.range(d); if (demande || !ok) this.cb.toast(ok ? 'Partie sauvegardée.' : "Ce navigateur refuse d'enregistrer ton personnage.", ok ? 'bon' : 'mauvais'); },
      coupe: fin => { if (fin) return this.finit("L'organisateur a fermé la partie. Ton personnage est à jour chez toi."); this.fige = true; this.attend('Liaison perdue. On la rétablit...'); } }); },
    e => { if (e === 'inconnu') this.finit(this.fige ? 'La partie a fermé. Ton personnage est à jour chez toi.' : "Aucune partie n'est ouverte sous ce code."); else if (e === 'ferme') this.finit('La partie a fermé. Ton personnage est à jour chez toi.'); else if (e === 'attend') this.attend("L'organisateur est absent. La partie l'attend cinq minutes..."); else this.attend(this.fige ? 'Liaison perdue. On la rétablit...' : 'On frappe à la porte...'); });
  }
  sauve() { this.inv?.sauve(); }
  private finit(msg: string) { this.quitte(); this.cb.sort(msg); }
  private attend(msg: string) { this.voile(`<div class="recit"><h2>${esc(msg)}</h2><p>Code ${esc(this.code)}</p><div class="rang"><button id="table-non">${this.fige ? 'Quitter la partie' : 'Annuler'}</button></div></div>`); const b = $('#table-non'); if (b) b.onclick = () => this.finit(''); }
  private voile(h: string) { const e = $('#attente'); e.hidden = !h; if (e.innerHTML !== h) e.innerHTML = h; }

  // ---------- Commun ----------
  /** À appeler après chaque pas de la partie en cours. */
  tick(dt: number) { this.hote?.tick(dt); }
  /** Une sauvegarde vient d'être écrite. */
  sauvee(manuel: boolean) { if (this.vivant) this.garde(this.vivant); if (manuel) this.hote?.sauveTous(); }
  /** Quitte la partie en cours. L'organisateur garde son salon cinq minutes : il peut revenir. */
  quitte() { if (this.mode === 'hote') { if (this.vivant) this.garde(this.vivant); this.hote?.suspend(); this.salon?.quitte(); } const i = this.inv, s = this.si; if (i) { i.quitte(); setTimeout(() => i.ferme(), 1500); } s?.ferme(); this.libere(); this.vivant = null; }
  private libere() { this.hote = this.salon = this.inv = this.si = null; this.mode = 'seul'; this.fige = this.occupe = false; this.code = ''; this.voile(''); this.rythme(); }
  /** Un onglet caché ne dessine plus ; à plusieurs, un minuteur à part tient la partie en vie. */
  private rythme() {
    const veut = document.hidden && (this.mode === 'hote' || (this.mode === 'invite' && !this.occupe)); if (veut === !!this.battement) return; if (!veut) { this.battement!.terminate(); this.battement = null; return; }
    const u = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' })); this.battement = new Worker(u); URL.revokeObjectURL(u); let t = performance.now(); this.battement.onmessage = () => { const n = performance.now(), dt = Math.min(0.25, (n - t) / 1000); t = n; this.cb.bat(dt); };
  }
}
