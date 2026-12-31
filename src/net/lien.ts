/** Un fil entre deux joueurs : des objets JSON, dans l'ordre, sans perte. Le vrai passe par WebRTC (salon.ts), celui des essais reste en mémoire. */
export interface Lien {
  envoie(o: unknown): void;
  /** Un seul lecteur à la fois ; ce qui arrive avant lui l'attend. */ ecoute(f: (o: Msg) => void): void;
  /** Appelé une fois, quel que soit le côté qui raccroche. */ fin(f: () => void): void;
  ferme(): void; readonly ouvert: boolean; /** Octets pas encore partis : au-delà d'un seuil, l'organisateur saute des images. */ readonly retard: number;
}
export type Msg = Record<string, unknown>;
/** Taille d'un morceau : tous les navigateurs acceptent 16 Ko par message. */
const BOUT = 15000;
/** Découpe un message ; « + » : la suite arrive, « . » : c'est fini. */
export function coupe(t: string): string[] { const l: string[] = []; for (let i = 0; i < t.length || !i; i += BOUT) l.push((i + BOUT < t.length ? '+' : '.') + t.slice(i, i + BOUT)); return l; }
export class Recolle { private b: string[] = []; private n = 0; constructor(private max = 40e6) {} /** Le message entier, ou null s'il manque des morceaux. */ prend(m: string): string | null { this.b.push(m.slice(1)); this.n += m.length; if (this.n > this.max) throw new Error('Message trop long.'); if (m[0] === '+') return null; const t = this.b.join(''); this.b = []; this.n = 0; return t; } }
/** Ce qui vient d'un autre joueur finit dans la page : aucun signe de balise, comme pour une sauvegarde importée. Les noms et la conversation sont échappés à l'affichage. */
export function lire(t: string): Msg {
  const propre = (v: unknown, libre: boolean): unknown => { if (typeof v === 'string') return libre ? v : v.replace(/[<>"]/g, ''); if (!v || typeof v !== 'object') return v; const r = v as Record<string, unknown>; for (const k of Object.keys(r)) if (/[<>"]/.test(k)) delete r[k]; else r[k] = propre(r[k], LIBRE.has(k)); return v; };
  const o = JSON.parse(t); if (!o || typeof o !== 'object') throw new Error('Message illisible.'); return (/[<>]|\\["u]/.test(t) ? propre(o, false) : o) as Msg;
}
const LIBRE = new Set(['name', 'nom', 'who', 'msg', 'init', 'fiche', 'parle']);

/** Base commune : file d'attente avant le premier lecteur, fin annoncée une seule fois. */
export abstract class Fil implements Lien {
  private f: ((o: Msg) => void) | null = null; private file: Msg[] = []; private fins: (() => void)[] = []; private mort = false; private colle = new Recolle();
  protected abstract part(s: string): void; protected abstract coupeFil(): void; abstract readonly retard: number;
  get ouvert() { return !this.mort; }
  envoie(o: unknown) { if (this.mort) return; for (const b of coupe(JSON.stringify(o))) this.part(b); }
  ecoute(f: (o: Msg) => void) { this.f = f; const l = this.file; this.file = []; for (const o of l) f(o); }
  fin(f: () => void) { if (this.mort) f(); else this.fins.push(f); }
  protected recu(s: string) { if (this.mort) return; let o: Msg; try { const t = this.colle.prend(s); if (t === null) return; o = lire(t); } catch (e) { console.error(e); return this.ferme(); } if (this.f) this.f(o); else this.file.push(o); }
  ferme() { if (this.mort) return; this.mort = true; this.coupeFil(); for (const f of this.fins) f(); }
}
/** Deux bouts d'un même fil dans une même page, avec `delai` images de retard. `passe()` fait avancer d'une image. */
export function paire(delai = 0): { a: Fil; b: Fil; passe(): void; octets: number } {
  const o = { octets: 0 }; let t = 0; const file: { a: Bout; s: string; t: number }[] = [];
  class Bout extends Fil { autre!: Bout; retard = 0; protected part(s: string) { o.octets += s.length; file.push({ a: this.autre, s, t: t + delai }); } protected coupeFil() { this.autre.ferme(); } recoit(s: string) { this.recu(s); } }
  const a = new Bout(), b = new Bout(); a.autre = b; b.autre = a;
  return Object.assign(o, { a, b, passe() { t++; while (file.length && file[0].t < t) { const m = file.shift()!; m.a.recoit(m.s); } } });
}
