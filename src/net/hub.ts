/** Le hub, chez l'organisateur : ceux qui ont passé le salon y choisissent leur personnage, et attendent là que la partie commence. */
import { MAX_JOUEURS } from '../sim/multi';
import type { Hote } from './hote';
import type { Lien, Msg } from './lien';

/** Un joueur au hub ; sans nom, il choisit encore son personnage. */
export interface Place { nom: string; niveau: number; hote?: boolean }
export interface EtatHub { joueurs: Place[]; /** Nom du monde choisi, vide tant qu'il ne l'est pas. */ nom: string; /** Le monde tourne : on y entre dès que le personnage est choisi. */ partie: boolean }
interface Gens extends Place { lien: Lien; dedans: boolean }
const place = (o: unknown): Place => { const q = (o ?? {}) as Partial<Place>; return { nom: typeof q.nom === 'string' ? q.nom.slice(0, 18) : '', niveau: typeof q.niveau === 'number' && Number.isFinite(q.niveau) ? Math.max(0, Math.floor(q.niveau)) : 0 }; };
/** Ce qu'un invité a le droit de croire de ce qu'il reçoit. */
export const lireHub = (m: Msg): EtatHub => { const h = (m.hub ?? {}) as Partial<EtatHub>; return { joueurs: (Array.isArray(h.joueurs) ? h.joueurs.slice(0, 12) : []).map(q => ({ ...place(q), hote: !!q?.hote })), nom: typeof h.nom === 'string' ? h.nom.slice(0, 60) : '', partie: !!h.partie }; };

export class Hub {
  private gens: Gens[] = []; private moi: Place = { nom: '', niveau: 0 }; private nom = ''; hote: Hote | null = null;
  constructor(private version: string, private change: () => void = () => {}) {}
  get etat(): EtatHub { return { joueurs: [{ ...this.moi, hote: true }, ...this.gens.map(({ nom, niveau }) => ({ nom, niveau }))], nom: this.nom, partie: !!this.hote }; }
  accueille(lien: Lien) {
    if (!this.hote && this.gens.length >= MAX_JOUEURS - 1) return this.non(lien, 'Le salon est complet.');
    const v: Gens = { nom: '', niveau: 0, lien, dedans: false }; this.gens.push(v); lien.fin(() => { this.gens = this.gens.filter(o => o !== v); this.dit(); }); lien.ecoute(m => this.lit(v, m)); this.dit();
  }
  private non(lien: Lien, msg: string) { lien.envoie({ t: 'non', msg }); setTimeout(() => lien.ferme(), 500); }
  private lit(v: Gens, m: Msg) {
    if (m.t === 'hub') { if (m.v !== this.version) return this.non(v.lien, 'Vos deux versions du jeu diffèrent : rechargez la page tous les deux.'); Object.assign(v, place(m.qui)); this.dit(); }
    else if (m.t === 'entre' && this.hote) v.dedans = this.hote.entre(v.lien, m); // ensuite, c'est la partie qui lit ce fil
  }
  /** Chacun voit qui est là ; ceux qui jouent déjà n'en ont plus besoin. */
  private dit() { const hub = this.etat; for (const v of this.gens) if (!v.dedans) v.lien.envoie({ hub }); this.change(); }
  /** L'organisateur dit qui il est, et quel monde il ouvre. */
  presente(qui: Place, nom = this.nom) { this.moi = place(qui); this.nom = nom; this.dit(); }
  /** Le monde existe : ceux qui ont choisi entrent, les autres dès qu'ils auront choisi. */
  lance(h: Hote) { this.hote = h; this.dit(); }
  /** Ferme les fils de ceux qui attendaient ; `fin` : pour de bon. Ceux qui jouent sont l'affaire de la partie. */
  ferme(fin: boolean) { for (const v of [...this.gens]) if (!v.dedans) { if (fin) v.lien.envoie({ t: 'fin' }); setTimeout(() => v.lien.ferme(), 400); } }
}
