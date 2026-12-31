/**
 * Emplacements de sauvegarde du navigateur : trois personnages, cinq mondes, rangés à part.
 * `segnou.perso.<id>`, `segnou.monde.<id>` ; `segnou.point.<id du personnage>` : sauvegarde demandée au menu, personnage et monde d'un même instant.
 */
import type { Content, PlayTime } from '../core/types';
import { loadGame } from '../sim';
import { enCours, joinSave, splitSave, type MondeDoc, type PersoDoc } from '../sim/docs';
import { START_HOUR, seasonOf } from '../sim/survival';

export const MAX_PERSOS = 3, MAX_MONDES = 5;
const P = 'segnou.perso.', M = 'segnou.monde.', POINT = 'segnou.point.', COURANT = 'segnou.courant', MIGRE = 'segnou.migre';
/** Emplacements d'avant la séparation : une partie entière chacun. Lus une fois, jamais effacés. */
const ANCIENS = ['segnou.auto', 'segnou.precedente', 'segnou.manuel'] as const;
/** Temps de jeu réel d'une carte ; `null` : jamais rejoué depuis que le jeu le compte. */
export interface Duree { s: number; depuis: number /* jour ou niveau d'où part le compte ; 0 : le début */ }
const duree = (o: PlayTime): Duree | null => (typeof o.played === 'number' ? { s: o.played, depuis: Number(o.playedFrom) || 0 } : null);
type Date_<T> = T & { maj?: number };
export interface PersoCard { id: string; nom: string; niveau: number; monde: string; lieu: string /* nom du monde où il se trouve */; quetes: number /* en cours */; point: number /* instant de la sauvegarde demandée ; 0 sans, 1 si la date est inconnue */; maj: number; duree: Duree | null }
export interface MondeCard { id: string; nom: string; graine: number; difficulte: string; jour: number; saison: string; batis: number; maj: number; duree: Duree | null }
export interface Store { get(k: string): string | null; set(k: string, v: string): boolean; del(k: string): void; keys(): string[] }

/** « Monde de Berthe », « Monde d'Aubin ». */
export const mondeDe = (nom: string) => `Monde ${/^[aeiouyhàâéèêëîïôöùûü]/i.test(nom) ? "d'" : 'de '}${nom}`;

export class Saves {
  constructor(private s: Store, private c: Content) {}
  private read<T>(k: string): Date_<T> | null { const t = this.s.get(k); if (!t) return null; try { const o = JSON.parse(t); return o && typeof o === 'object' ? o : null; } catch { return null; } }
  private list<T>(pre: string): Date_<T>[] { return this.s.keys().filter(k => k.startsWith(pre)).map(k => this.read<T>(k)).filter((d): d is Date_<T> => !!d).sort((a, b) => (b.maj ?? 0) - (a.maj ?? 0)); }
  persos(): PersoCard[] {
    const noms = new Map(this.list<MondeDoc>(M).map(m => [m.id, m.nom]));
    return this.list<PersoDoc>(P).filter(d => d.jeu === 'segnou-perso').map(d => ({ id: d.id, nom: d.player.name, niveau: d.player.level, monde: noms.has(d.monde) ? d.monde : '', lieu: noms.get(d.monde) ?? '', quetes: enCours(d).length, point: this.read<object>(POINT + d.id)?.maj ?? 0, maj: d.maj ?? 0, duree: duree(d.player) }));
  }
  mondes(): MondeCard[] { return this.list<MondeDoc>(M).filter(d => d.jeu === 'segnou-monde').map(d => { const jour = Math.floor((d.state.time + START_HOUR) / 24) + 1; return { id: d.id, nom: d.nom, graine: d.state.seed, difficulte: d.state.difficulty, jour, saison: seasonOf(jour), batis: d.world.structs.length, maj: d.maj ?? 0, duree: duree(d.state) }; }); }
  get courant() { const id = this.s.get(COURANT), l = this.persos(); return l.find(p => p.id === id) ?? l[0] ?? null; }
  /** Range une partie en cours. Le monde d'abord, puis le personnage ; si le second ne passe pas, le premier est remis comme avant. */
  write(json: string, point = false): boolean {
    const { perso, monde } = splitSave(json), maj = Date.now(), km = M + monde.id, avant = this.s.get(km); if (!this.s.set(km, JSON.stringify({ ...monde, maj }))) return false;
    if (!this.s.set(P + perso.id, JSON.stringify({ ...perso, maj }))) { if (avant === null) this.s.del(km); else this.s.set(km, avant); return false; }
    this.s.set(COURANT, perso.id); return !point || this.s.set(POINT + perso.id, JSON.stringify({ ...JSON.parse(json), maj }));
  }
  /** Sauvegarde complète d'un personnage dans un monde ; sans précision, celui où il se trouve. */
  load(perso: string, monde?: string): string { const p = this.read<PersoDoc>(P + perso), m = this.read<MondeDoc>(M + (monde ?? p?.monde)); if (!p || !m) throw new Error('Emplacement introuvable.'); this.rang(m); return joinSave(p, m); }
  /** Fiche seule d'un personnage, telle qu'on la montre à un organisateur. */
  fiche(id: string): (PersoDoc & { rev?: string }) | null { return this.read<PersoDoc>(P + id); }
  /** Range une fiche seule : rendue par un organisateur, ou personnage neuf qui part chez un ami. */
  range(d: PersoDoc & { rev?: string }): boolean { if (d?.jeu !== 'segnou-perso' || !/^[a-z0-9]{6,40}$/i.test(d.id)) return false; const ok = this.s.set(P + d.id, JSON.stringify({ ...d, maj: Date.now() })); if (ok) this.s.set(COURANT, d.id); return ok; }
  /** Monde d'avant le rang commun : il prend celui de son dernier joueur. */
  private rang(m: MondeDoc) { if (typeof m.state.rang !== 'number') m.state.rang = this.read<PersoDoc>(P + m.hote)?.player.rank ?? 0; }
  /** Dépose un personnage neuf dans un monde existant. */
  drop(p: PersoDoc, monde: string): string { const m = this.read<MondeDoc>(M + monde); if (!m) throw new Error('Monde introuvable.'); this.rang(m); return joinSave(p, m); }
  /** Sauvegarde demandée au menu. Le temps passé depuis reste du temps joué : revenir en arrière ne l'efface pas. */
  point(perso: string): string | null {
    const t = this.s.get(POINT + perso), d = this.read<{ ids?: { monde: string }; state?: PlayTime; player?: PlayTime }>(POINT + perso); if (!d?.state || !d.player) return t;
    const garde = (a: PlayTime, b?: PlayTime) => { if (typeof b?.played === 'number' && b.played > (a.played ?? -1)) { a.played = b.played; a.playedFrom = b.playedFrom; } };
    garde(d.state, this.read<MondeDoc>(M + d.ids?.monde)?.state); garde(d.player, this.read<PersoDoc>(P + perso)?.player); return JSON.stringify(d);
  }
  addMonde(m: MondeDoc): boolean { return this.s.set(M + m.id, JSON.stringify({ ...m, maj: Date.now() })); }
  delPerso(id: string) { this.s.del(P + id); this.s.del(POINT + id); }
  /** Le monde disparaît avec ce qui y est bâti ; les personnages restent, sans le souvenir de leur passage. */
  delMonde(id: string) { this.s.del(M + id); for (const p of this.list<PersoDoc>(P)) if (p.sejours[id]) { delete p.sejours[id]; this.s.set(P + p.id, JSON.stringify(p)); } }
  /** Ce qu'une sauvegarde remplacerait ici, et si la place manque. */
  room(json: string): { remplace: string[]; plein: string } {
    const { perso, monde } = splitSave(json), ps = this.persos(), ms = this.mondes(), p = ps.find(x => x.id === perso.id), m = ms.find(x => x.id === monde.id);
    return { remplace: [p && `${p.nom}, niveau ${p.niveau}`, m && `le monde « ${m.nom} »`].filter((x): x is string => !!x), plein: !p && ps.length >= MAX_PERSOS ? `Il y a déjà ${MAX_PERSOS} personnages : supprimes-en un pour faire de la place.` : !m && ms.length >= MAX_MONDES ? `Il y a déjà ${MAX_MONDES} mondes : supprimes-en un pour faire de la place.` : '' };
  }
  /**
   * Première ouverture après la séparation : chaque ancienne partie devient un personnage et son monde. Renvoie ce qui n'a pas pu être repris.
   * L'ancienne sauvegarde demandée au menu devient celle du personnage s'il s'agit de la même partie, un personnage de plus sinon.
   */
  migrate(): string[] {
    if (this.s.get(MIGRE)) return []; const rates: string[] = [], faits: { nom: string; graine: number; json: string }[] = [];
    for (const k of ANCIENS) {
      const t = this.s.get(k); if (!t) continue;
      try {
        const g = loadGame(this.c, t); let json = g.save(); const nom = g.state.player.name, graine = g.state.seed, meme = k === 'segnou.manuel' ? faits.find(f => f.nom === nom && f.graine === graine) : undefined;
        if (meme) { const o = JSON.parse(json); o.ids = JSON.parse(meme.json).ids; o.maj = 1; /* date inconnue */ if (!this.s.set(POINT + o.ids.perso, JSON.stringify(o))) throw new Error('Place insuffisante.'); continue; }
        const o = JSON.parse(json); o.nom = this.libre(mondeDe(nom)); json = JSON.stringify(o); if (!this.write(json, k === 'segnou.manuel')) throw new Error('Place insuffisante.'); faits.push({ nom, graine, json });
      } catch (e) { console.error(e); rates.push(k); }
    }
    if (faits.length) this.s.set(COURANT, JSON.parse(faits[0].json).ids.perso); // la dernière partie jouée reste celle que « Continuer » reprend
    if (faits.length || !rates.length) this.s.set(MIGRE, '1'); return rates;
  }
  /** Nom de monde pas encore pris. */
  libre(nom: string): string { const l = new Set(this.mondes().map(m => m.nom)); if (!l.has(nom)) return nom; for (let i = 2; ; i++) if (!l.has(`${nom} ${i}`)) return `${nom} ${i}`; }
}
