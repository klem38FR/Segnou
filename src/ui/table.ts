/** La partie à plusieurs, vue de l'interface : ouvrir la sienne, rejoindre celle d'un autre, survivre à une coupure. */
import type { Content, IGame } from '../core/types';
import type { Sim } from '../sim/game';
import { Hote, type Fiche } from '../net/hote';
import { Hub, type EtatHub } from '../net/hub';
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
  /** Ce que montre le hub, tant que ce joueur n'est pas en jeu. */ vu: EtatHub | null = null; /** L'écran du hub, s'il est affiché. */ montre: (() => void) | null = null;
  private hub: Hub | null = null; private hote: Hote | null = null; private salon: SalonHote | null = null; private si: SalonInvite | null = null; private inv: Invite | null = null; private perso = ''; private dedans = false; private battement: Worker | null = null;
  constructor(private content: Content, private saves: Saves, private store: Store, private cb: TableCb) { document.addEventListener('visibilitychange', () => this.rythme()); addEventListener('pagehide', () => { if (this.mode === 'hote' && !this.hote) this.quitte(); }); }
  get possible() { return servi(); }
  get lien() { return lienInvite(this.code); }
  get plusieurs() { return this.mode === 'invite' || !!this.hote?.invites.length; }

  // ---------- Organisateur ----------
  /** Ouvre un salon avant qu'aucune partie n'existe : on s'y retrouve au hub. Renvoie ce qui n'a pas marché. */
  async cree(): Promise<string> {
    if (this.mode !== 'seul' || this.occupe) return ''; this.occupe = true; const hub = this.neufHub();
    try { const s = await this.ouvreSalon(null, hub); if (this.mode !== 'seul') { s.ferme(); return ''; } this.salon = s; this.hub = hub; this.code = s.k.code; this.mode = 'hote'; this.vu = hub.etat; return ''; }
    catch (e) { return e instanceof Error ? e.message : 'Le salon ne répond pas.'; } finally { this.occupe = false; }
  }
  private neufHub() { const h: Hub = new Hub(VERSION, () => { if (this.hub === h && !this.hote) { this.vu = h.etat; this.montre?.(); } }); return h; }
  private ouvreSalon(k: Cle | null, hub: Hub) { return SalonHote.ouvre(k, l => hub.accueille(l), e => { if (e === 'ferme') this.cb.toast('Le salon ne répond plus. Ceux qui sont là restent ; personne d\'autre ne peut entrer.', 'mauvais'); }); }
  /** La partie lancée depuis le hub commence : tous ceux qui ont choisi leur personnage y entrent. */
  private lance(g: Sim) { const h = (this.hote = new Hote(g, this.content, VERSION, () => this.cb.change())); this.vu = null; this.montre = null; const p = g.state.player; this.hub!.presente({ nom: p.name, niveau: p.level }, g.monde); this.hub!.lance(h); this.garde(g); this.rythme(); }
  /** Ouvre la partie aux autres ; `k` : le salon qu'on avait laissé en partant. */
  async ouvre(g: Sim, k: Cle | null = null): Promise<void> {
    if (this.mode !== 'seul' || this.occupe) return; this.occupe = true; this.cb.change(); const h = new Hote(g, this.content, VERSION, () => this.cb.change()), hub = this.neufHub(), p = g.state.player; hub.hote = h; hub.presente({ nom: p.name, niveau: p.level }, g.monde);
    try { const s = await this.ouvreSalon(k, hub); if (this.mode !== 'seul' || this.vivant !== g) { s.quitte(); return; } this.salon = s; this.hub = hub; this.hote = h; this.code = s.k.code; this.mode = 'hote'; this.garde(g); if (k) this.cb.toast(`Ta partie est de nouveau ouverte, code ${this.code}.`, 'bon'); }
    catch (e) { if (k) this.store.del(CLE); else this.cb.toast(e instanceof Error ? e.message : 'Le salon ne répond pas.', 'mauvais'); } finally { this.occupe = false; this.rythme(); this.cb.change(); }
  }
  /** Partie que l'on joue en ce moment, chez soi. */ vivant: IGame | null = null;
  /** Rouvre le salon laissé il y a moins de cinq minutes dans ce monde : les invités y attendent. */
  reprend(g: IGame) { this.vivant = g; if (this.mode === 'hote' && !this.hote) return this.lance(g as Sim); if (!this.possible) return; let k: Garde | null = null; try { k = JSON.parse(this.store.get(CLE) ?? 'null'); } catch { /* illisible : pas de salon à reprendre */ } if (k && k.monde === g.ids.monde && Date.now() - k.vu < ATTENTE) void this.ouvre(g as Sim, k); }
  private garde(g: IGame) { if (this.salon) this.store.set(CLE, JSON.stringify({ ...this.salon.k, monde: g.ids.monde, vu: Date.now() } satisfies Garde)); }
  /** Ferme la partie aux autres. */
  ferme() { if (this.mode !== 'hote') return; this.hote?.ferme(); this.hub?.ferme(true); this.salon?.ferme(); if (this.hote) this.store.del(CLE); this.libere(); this.cb.change(); }
  joueurs() { return this.hote?.invites.length ?? 0; }

  // ---------- Invité ----------
  /** Entre au hub d'un ami. Le personnage se choisit là. */
  rejoint(code: string) {
    this.quitte(); this.perso = ''; this.code = code; this.mode = 'invite'; this.occupe = true; this.attend('On cherche la partie...');
    this.si = new SalonInvite(code, l => { const i = (this.inv = new Invite(this.content, VERSION, l, null, {
      hub: e => { if (this.inv !== i) return; this.vu = e; this.occupe = false; if (e.partie && this.perso) return this.entre(); this.voile(''); this.montre?.(); },
      entre: g => { this.occupe = this.fige = false; this.dedans = true; this.vu = null; this.montre = null; this.voile(''); this.cb.entre(g); this.rythme(); }, refus: m => this.finit(m), fiche: (d: Fiche, demande) => { const ok = this.saves.range(d); if (demande || !ok) this.cb.toast(ok ? 'Partie sauvegardée.' : "Ce navigateur refuse d'enregistrer ton personnage.", ok ? 'bon' : 'mauvais'); },
      coupe: fin => { if (fin) return this.finit(this.dedans ? "L'organisateur a fermé la partie. Ton personnage est à jour chez toi." : "L'organisateur a fermé le salon."); this.fige = this.dedans; this.attend('Liaison perdue. On la rétablit...'); } })); this.presente(); },
    e => { if (e === 'inconnu') this.finit(this.fige ? 'La partie a fermé. Ton personnage est à jour chez toi.' : "Aucune partie n'est ouverte sous ce code."); else if (e === 'ferme') this.finit(this.dedans ? 'La partie a fermé. Ton personnage est à jour chez toi.' : "L'organisateur a fermé le salon."); else if (e === 'attend') this.attend("L'organisateur est absent. La partie l'attend cinq minutes..."); else this.attend(this.fige ? 'Liaison perdue. On la rétablit...' : 'On frappe à la porte...'); });
  }
  /** Le personnage que l'on joue. L'organisateur attend encore pour lancer ; un invité entre aussitôt si la partie tourne. `monde` : celui que l'organisateur ouvrira. */
  choisit(perso: string, monde?: string) { this.perso = perso; if (this.mode === 'hote') { const q = this.qui(); this.hub?.presente(q ?? { nom: '', niveau: 0 }, monde); } else if (this.vu?.partie) this.entre(); else this.presente(); }
  private qui() { const f = this.perso ? this.saves.fiche(this.perso) : null; return f && { nom: f.player.name, niveau: f.player.level }; }
  private presente() { this.inv?.presente(this.qui()); }
  private entre() { const f = this.saves.fiche(this.perso); if (!f) return this.finit('Personnage introuvable dans ce navigateur.'); this.attend('On entre dans la partie...'); this.inv?.entre(f); }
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
  quitte() { if (this.mode === 'hote' && !this.hote) return this.ferme(); if (this.mode === 'hote') { this.hub?.ferme(false); if (this.vivant) this.garde(this.vivant); this.hote?.suspend(); this.salon?.quitte(); } const i = this.inv, s = this.si; if (i) { i.quitte(); setTimeout(() => i.ferme(), 1500); } s?.ferme(); this.libere(); this.vivant = null; }
  private libere() { this.hub = this.hote = this.salon = this.inv = this.si = this.vu = this.montre = null; this.mode = 'seul'; this.fige = this.occupe = this.dedans = false; this.perso = ''; this.code = ''; this.voile(''); this.rythme(); }
  /** Un onglet caché ne dessine plus ; à plusieurs, un minuteur à part tient la partie en vie. */
  private rythme() {
    const veut = document.hidden && (this.mode === 'hote' || (this.mode === 'invite' && !this.occupe)); if (veut === !!this.battement) return; if (!veut) { this.battement!.terminate(); this.battement = null; return; }
    const u = URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),50)'], { type: 'text/javascript' })); this.battement = new Worker(u); URL.revokeObjectURL(u); let t = performance.now(); this.battement.onmessage = () => { const n = performance.now(), dt = Math.min(0.25, (n - t) / 1000); t = n; this.cb.bat(dt); };
  }
}
