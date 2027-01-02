/** L'invité : il montre sa fiche, reçoit le monde, puis joue sur sa copie. Une coupure fige la partie sans la perdre : `rebranche` la reprend. */
import type { Content } from '../core/types';
import type { Sim } from '../sim/game';
import type { Fiche } from './hote';
import type { Lien, Msg } from './lien';
import { replique, type Replique } from './replique';
import type { Image } from './vue';
import { lireHub, type EtatHub, type Place } from './hub';

export interface InviteCb { /** Qui est au hub, et si la partie tourne. */ hub?(e: EtatHub): void; /** Le monde est là. */ entre(g: Sim): void; refus(msg: string): void; /** À ranger tout de suite ; `demande` : le joueur a cliqué sur Sauvegarder. */ fiche(d: Fiche, demande: boolean): void; coupe(fin: boolean /* l'organisateur a fermé la partie */): void }
export class Invite {
  g: Replique | null = null; private fini = false;
  constructor(private content: Content, private version: string, private lien: Lien, fiche: Fiche | null, private cb: InviteCb) { lien.ecoute(m => this.lit(m)); lien.fin(() => { if (!this.fini) cb.coupe(false); }); if (fiche) this.entre(fiche); }
  /** Au hub : annonce sa version, et le personnage choisi s'il l'est. */
  presente(qui: Place | null) { this.lien.envoie({ t: 'hub', v: this.version, qui }); }
  entre(fiche: Fiche) { this.lien.envoie({ t: 'entre', v: this.version, fiche }); }
  private lit(m: Msg) {
    if (typeof m.h === 'number') this.g?.cale(m.h); if (m.im) this.g?.recoit(m.im as Image); else if (m.r) { const [n, r] = m.r as [number, { ok: boolean; msg?: string }]; this.g?.reponse(n, r as never); } else if (m.hub) { if (!this.g) this.cb.hub?.(lireHub(m)); } else if (m.fiche) this.cb.fiche(m.fiche as Fiche, !!m.demande);
    else if (typeof m.init === 'string') { try { this.g = replique(this.content, m.init, (a, l, n) => this.lien.envoie(a === 'parle' ? { parle: l[0] } : { a: [a, l, n] }), o => this.lien.envoie({ o })); } catch (e) { console.error(e); this.fini = true; this.lien.ferme(); return this.cb.refus("Le monde reçu est illisible."); } this.cb.entre(this.g); }
    else if (m.t === 'non') { this.fini = true; this.cb.refus(String(m.msg)); } else if (m.t === 'fin') { this.fini = true; this.cb.coupe(true); }
  }
  sauve() { this.lien.envoie({ t: 'sauve' }); }
  /** Part proprement : l'organisateur renvoie une dernière fiche avant de raccrocher. */
  quitte() { this.fini = true; this.lien.envoie({ t: 'quitte' }); }
  ferme() { this.fini = true; this.lien.ferme(); }
}
