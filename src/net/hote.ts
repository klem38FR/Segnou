/**
 * L'organisateur : il fait tourner le monde pour tous. Chaque invité lui envoie ses gestes, il lui renvoie ce qu'il voit (vue.ts) et, régulièrement, sa fiche à garder chez lui.
 */
import type { Content, InputState, Result } from '../core/types';
import type { Sim } from '../sim/game';
import { join, leave, MAX_JOUEURS } from '../sim/multi';
import { splitSave, type PersoDoc } from '../sim/docs';
import { Vue } from './vue';
import { ACTIONS, type Action, type Ordre } from './replique';
import type { Lien, Msg } from './lien';

/** Une fiche rendue à son joueur ; `rev` la relie à cette partie tant qu'il n'a pas joué ailleurs. */
export type Fiche = PersoDoc & { rev?: string };
/** Secondes entre deux images envoyées, entre deux fiches, et sans nouvelles avant de tenir un invité pour parti. */
const IMAGE = 1 / 15, FICHE = 30, SILENCE = 12;
/** Même si rien ne change, l'invité apprend au moins à ce rythme que le temps passe ici (secondes). */
const RAPPEL = 0.25;
const PERMIS = new Set<string>(ACTIONS), REPOS: InputState = { mx: 0, my: 0, aimX: NaN, aimY: NaN, attack: false, sprint: false, block: false, dodge: false };
interface Invite { g: Sim; lien: Lien; vue: Vue; t: number; dt: number; fiche: number; jour: number; muet: number; /** Secondes de jeu écoulées depuis son entrée, et au dernier message. */ h: number; su: number }

/** Un argument reçu : rien qu'un nombre fini, un texte court, ou une petite liste de cela. */
const sain = (v: unknown, n = 0): boolean => v === null || v === undefined || typeof v === 'boolean' || (typeof v === 'number' && Number.isFinite(v)) || (typeof v === 'string' && v.length <= 320 && !/^(__proto__|constructor|prototype)$/.test(v)) || (n < 2 && typeof v === 'object' && Object.keys(v!).length <= 200 && Object.entries(v!).every(([k, q]) => k !== '__proto__' && sain(q, n + 1)));
const num = (v: unknown, d = 0) => (typeof v === 'number' && Number.isFinite(v) ? v : d);
const gestes = (i: Partial<InputState>, avant: InputState): InputState => ({ mx: num(i.mx), my: num(i.my), aimX: num(i.aimX, NaN), aimY: num(i.aimY, NaN), attack: !!i.attack, attack2: !!i.attack2, sprint: !!i.sprint, block: !!i.block, dodge: !!i.dodge || avant.dodge, interact: !!i.interact });

export class Hote {
  invites: Invite[] = []; private gardees = new Map<string, { doc: PersoDoc; revs: Set<string> }>(); private n = 0; private cle = Math.random().toString(36).slice(2);
  constructor(public g: Sim, private content: Content, private version: string, private change: () => void = () => {}) {}
  /** Un joueur frappe à la porte : il montre sa fiche, il entre, ou il apprend pourquoi non. */
  accueille(lien: Lien) { lien.ecoute(m => { if (m.t === 'entre') this.entre(lien, m); }); }
  /** Vrai s'il est entré. */
  entre(lien: Lien, m: Msg): boolean {
    const non = (msg: string) => { lien.envoie({ t: 'non', msg }); setTimeout(() => lien.ferme(), 500); return false; };
    if (m.v !== this.version) return non('Vos deux versions du jeu diffèrent : rechargez la page tous les deux.'); if (this.g.peers.length >= MAX_JOUEURS) return non('La partie est complète.');
    let doc = m.fiche as Fiche; if (!doc || doc.jeu !== 'segnou-perso' || typeof doc.id !== 'string') return non('Cette fiche de personnage est illisible.'); const ici = this.invites.find(v => v.g.ids.perso === doc.id); if (ici) this.part(ici); // il revient avant qu'on l'ait su parti
    const g0 = this.gardees.get(doc.id); if (g0 && doc.rev && g0.revs.has(doc.rev)) doc = g0.doc; // la dernière fiche reçue a pu lui manquer : la nôtre est plus fraîche
    let g: Sim; try { g = join(this.g, this.content, doc); } catch (e) { console.error(e); return non(e instanceof Error ? e.message : 'Entrée impossible.'); }
    const v: Invite = { g, lien, vue: new Vue(g), t: 0, h: 0, su: 0, dt: 0, fiche: 5, jour: g.day(), muet: 0 }; g.input = REPOS; this.invites.push(v); this.dire(`${g.state.player.name} rejoint la partie.`, g);
    lien.envoie({ init: g.save(), monde: g.monde }); lien.ecoute(o => this.lit(v, o)); lien.fin(() => this.part(v)); this.change(); return true;
  }
  private dire(msg: string, sauf?: Sim) { for (const o of this.g.peers) if (o !== sauf) o.toast(msg, 'info'); }
  private lit(v: Invite, m: Msg) {
    const g = v.g; v.muet = 0; if (m.o) { const o = m.o as Ordre; g.input = gestes(o.i ?? {}, g.input); if (o.s === g.saut && Array.isArray(o.p)) g.loin = { x: num(o.p[0], g.state.player.x), y: num(o.p[1], g.state.player.y) }; }
    else if (typeof m.parle === 'string') g.parle(m.parle); else if (Array.isArray(m.a)) { const [a, args, n] = m.a as [Action, unknown[], number]; if (!PERMIS.has(a) || !Array.isArray(args) || args.length > 6 || !args.every(q => sain(q))) return; let r: Result | void; try { r = (g[a] as (...l: unknown[]) => Result | void)(...args.map(q => (q === null && a !== 'setBar' && a !== 'setGuard' && a !== 'assignVillager' ? undefined : q))); } catch (e) { console.error(e); r = { ok: false, msg: "Cette action n'a pas abouti." }; } if (r && (!r.ok || r.msg)) v.lien.envoie({ r: [n, { ok: r.ok, ...(r.msg ? { msg: r.msg } : {}) }] }); }
    else if (m.t === 'sauve') this.fiche(v, true); else if (m.t === 'quitte') { this.fiche(v); this.part(v); }
  }
  /** Envoie à un joueur sa fiche du moment. */
  private fiche(v: Invite, demande = false) { v.fiche = FICHE; try { const doc = splitSave(v.g.save()).perso, rev = `${this.cle}.${++this.n}`; let k = this.gardees.get(doc.id); if (!k) this.gardees.set(doc.id, (k = { doc, revs: new Set() })); k.doc = doc; k.revs.add(rev); v.lien.envoie({ fiche: { ...doc, rev }, demande }); } catch (e) { console.error(e); } }
  private part(v: Invite, muet = false) {
    const i = this.invites.indexOf(v); if (i < 0) return; this.invites.splice(i, 1); const g = v.g; if (muet) this.fiche(v); try { const doc = splitSave(g.save()).perso, k = this.gardees.get(doc.id); if (k) k.doc = doc; } catch (e) { console.error(e); }
    v.vue.ferme(); leave(g); if (!muet) this.dire(`${g.state.player.name} a quitté la partie.`); setTimeout(() => v.lien.ferme(), 300); this.change();
  }
  /** Le bouton Sauvegarder de l'organisateur vaut pour tous. */
  sauveTous() { for (const v of this.invites) this.fiche(v); }
  /** À appeler après chaque pas du monde. */
  tick(dt: number) {
    for (const v of [...this.invites]) {
      const g = v.g, p = g.state.player; p.played = (p.played ?? 0) + dt; v.muet += dt; if (v.muet > SILENCE) { v.lien.ferme(); this.part(v); continue; } if (v.muet > 1.5) g.input = REPOS;
      v.vue.avance(dt); v.dt += dt; v.h += dt; v.fiche -= dt; if (v.fiche <= 0 || v.jour !== g.day()) { v.jour = g.day(); this.fiche(v); }
      if (v.dt < IMAGE || v.lien.retard > 256e3) continue; let im; try { im = v.vue.image(v.dt); } catch (e) { console.error(e); } v.dt = 0; if (im || v.h - v.su > RAPPEL) { v.su = v.h; v.lien.envoie({ h: Math.round(v.h * 1000) / 1000, ...(im ? { im } : {}) }); }
    }
  }
  /** L'organisateur s'absente : les invités gardent leur fiche et l'attendent. */
  suspend() { for (const v of [...this.invites]) this.part(v, true); }
  /** L'organisateur s'en va : chacun repart avec sa fiche à jour. */
  ferme() { for (const v of [...this.invites]) { this.fiche(v); v.lien.envoie({ t: 'fin' }); v.vue.ferme(); leave(v.g); const l = v.lien; setTimeout(() => l.ferme(), 400); } this.invites = []; }
}
