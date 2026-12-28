/** Orchestre de Sègnou : joue les partitions de partitions.ts en synthèse Web Audio et enchaîne les morceaux en douceur. */
import { MORCEAUX, accord, degre, melodie, type Instr, type Morceau, type Note, type Partie, type Piste } from './partitions';

const hz = (m: number) => 440 * 2 ** ((m - 69) / 12), AVANCE = 0.35 /* s de musique écrites d'avance */;
/** Niveau, place dans la stéréo et part de réverbération de chaque instrument. */
const MIX: Record<Instr, [number, number, number]> = {
  flute: [0.5, 0.15, 0.5], hautbois: [0.42, -0.2, 0.4], vielle: [0.47, 0.25, 0.4], cordes: [0.26, -0.1, 0.55], choeur: [0.42, 0, 0.8], orgue: [0.3, 0, 0.7], cor: [0.75, -0.25, 0.45], archet: [0.42, 0.3, 0.2],
  luth: [0.85, -0.3, 0.25], harpe: [0.8, 0.35, 0.4], basse: [0.95, 0, 0.12], cloche: [0.5, 0.3, 0.9], pierre: [1, -0.15, 0.85], grave: [0.95, 0, 0.3], tambourin: [1.7, 0.2, 0.2], grelot: [1.3, -0.35, 0.2], cymbale: [0.6, 0.1, 0.5],
  cuivres: [0.6, 0.12, 0.3], taiko: [1.25, 0, 0.22], caisse: [1.1, -0.08, 0.18],
};
const FRAPPES = new Set<Instr>(['grave', 'tambourin', 'grelot', 'cymbale', 'taiko', 'caisse']);
const estCombat = (p: Piste) => p === 'combat' || p === 'combatSombre' || p === 'arene';

interface Lecture { p: Partie; mel?: Note[][] }
interface Joueur { piste: Piste; m: Morceau; sec: GainNode /* son direct */; rev: GainNode; bus: Map<Instr, AudioNode>; debut: number; next: number /* date de la prochaine mesure */; rang: number /* -1 : entrée, sinon place dans l'ordre */; apres: number /* place jouée après l'entrée */; mes: number; jusqua: number /* plus de mesure après */; stopAt: number; fini: boolean }
export interface Musique { /** Morceau voulu ; sans effet s'il joue déjà. */ aller(p: Piste | null): void; /** À appeler souvent : écrit la suite. */ avancer(): void }

export function createMusique(ac: BaseAudioContext, sortie: AudioNode): Musique {
  const SR = 24000, joueurs: Joueur[] = [], reprise = new Map<Piste, { rang: number; mes: number; t: number }>(), cache = new Map<string, Lecture[]>();
  const hum = (x: number) => (Math.random() - 0.5) * 2 * x;
  // Salle : elle passe par la même sortie que le reste, donc sous le volume « musique ».
  const n = ac.sampleRate, ir = ac.createBuffer(2, Math.floor(n * 2.8), n); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c), pre = n * 0.018; let lp = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; lp += (Math.random() * 2 - 1 - lp) * (0.6 - 0.5 * k); d[i] = i < pre ? 0 : lp * (1 - k) ** 3; } }
  const salle = ac.createConvolver(); salle.buffer = ir; const retour = ac.createGain(); retour.gain.value = 0.7; salle.connect(retour); retour.connect(sortie);
  const bruit = ac.createBuffer(1, n * 2, n); { const d = bruit.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
  const onde = (h: number[]) => ac.createPeriodicWave(new Float32Array(h.length + 1), new Float32Array([0, ...h])), ONDES = {
    flute: onde([1, 0.32, 0.12, 0.04, 0.02]), hautbois: onde([0.55, 0.8, 1, 0.55, 0.4, 0.28, 0.16, 0.1, 0.05]), orgue: onde([1, 0.7, 0.3, 0.45, 0, 0.18, 0, 0.2]), riche: onde(Array.from({ length: 24 }, (_, i) => 1 / (i + 1) ** 1.15)),
  };

  function bus(j: Joueur, i: Instr): AudioNode {
    const b = j.bus.get(i); if (b) return b; const [niv, place, rev] = MIX[i], g = ac.createGain(); g.gain.value = niv; let q: AudioNode = g;
    const filtre = (type: BiquadFilterType, f: number, gain = 0, Q = 0.7) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.gain.value = gain; x.Q.value = Q; q.connect(x); q = x; };
    if (i === 'cordes') filtre('lowpass', 1900); if (i === 'vielle') { filtre('lowpass', 3200); filtre('peaking', 480, 5, 1); filtre('peaking', 1300, -4, 1); } if (i === 'choeur') { filtre('lowpass', 2600); filtre('peaking', 640, 9, 1.6); filtre('peaking', 1080, 7, 2); } if (i === 'hautbois') { filtre('lowpass', 3800); filtre('peaking', 1100, 4, 1.2); } if (i === 'orgue') filtre('lowpass', 2200);
    if (ac.createStereoPanner) { const p = ac.createStereoPanner(); p.pan.value = place; q.connect(p); q = p; } const s = ac.createGain(); s.gain.value = rev; q.connect(j.sec); q.connect(s); s.connect(j.rev); j.bus.set(i, g); return g;
  }
  /** Corde pincée (Karplus-Strong), une table par note : luth clair, harpe ronde, basse sourde. */
  const cordes = new Map<string, AudioBuffer>();
  function corde(i: 'luth' | 'harpe' | 'basse', m: number): AudioBuffer {
    const id = i + m; let b = cordes.get(id); if (b) return b; const f = hz(m), N = Math.max(2, Math.floor(SR / f - 0.5)), len = Math.floor(SR * (i === 'luth' ? 1.8 : 2.6)), l = new Float32Array(N), doux = i === 'luth' ? 0.6 : i === 'harpe' ? 0.3 : 0.2; b = ac.createBuffer(1, len, SR); const d = b.getChannelData(0);
    let lp = 0, moy = 0, max = 0; for (let k = 0; k < N; k++) { lp += (Math.random() * 2 - 1 - lp) * doux; l[k] = lp; } const pos = Math.floor(N * (i === 'luth' ? 0.16 : 0.38)) || 1; for (let k = N - 1; k >= pos; k--) l[k] -= l[k - pos] * 0.7; for (const v of l) moy += v / N; for (let k = 0; k < N; k++) { l[k] -= moy; max = Math.max(max, Math.abs(l[k])); } for (let k = 0; k < N; k++) l[k] *= 0.7 / (max || 1);
    const perte = 10 ** (-3 / (f * (i === 'luth' ? 2.2 : 4))); let p = 0; for (let k = 0; k < len; k++) { const q = (p + 1) % N, v = l[p]; d[k] = v; l[p] = (v * 0.56 + l[q] * 0.44) * perte; p = q; } for (let k = 0; k < 40; k++) d[k] *= k / 40; for (let k = 0; k < 3000; k++) d[len - 1 - k] *= k / 3000;
    if (cordes.size > 90) cordes.delete(cordes.keys().next().value!); cordes.set(id, b); return b;
  }
  const chute = (g: GainNode, t: number, a: number, v: number, d: number) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, v), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function souffle(type: BiquadFilterType, f: number, q: number, t: number, a: number, d: number, v: number, out: AudioNode) { const s = ac.createBufferSource(), x = ac.createBiquadFilter(), g = ac.createGain(); s.buffer = bruit; x.type = type; x.frequency.value = f; x.Q.value = q; chute(g, t, a, v, d); s.connect(x); x.connect(g); g.connect(out); s.start(t, Math.random(), a + d + 0.05); }
  function pur(f0: number, f1: number, t: number, a: number, d: number, v: number, out: AudioNode) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(f1, t + a + d * 0.6); chute(g, t, a, v, d); o.connect(g); g.connect(out); o.start(t); o.stop(t + a + d + 0.05); }
  /** Note tenue : une ou deux ondes, attaque et extinction arrondies, vibrato qui s'installe après l'attaque. */
  function tenue(w: PeriodicWave, desac: number[], m: number, t: number, d: number, v: number, a: number, r: number, vib: number, out: AudioNode) {
    const f = hz(m), g = ac.createGain(), fin = t + Math.max(d, a + 0.02); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v, t + a); g.gain.setTargetAtTime(0, fin, r / 4); g.connect(out);
    let lg: GainNode | null = null; if (vib && d > 0.35) { const l = ac.createOscillator(); lg = ac.createGain(); l.frequency.value = 4.9 + hum(0.4); lg.gain.setValueAtTime(0, t + 0.12); lg.gain.linearRampToValueAtTime(vib, t + 0.6); l.connect(lg); l.start(t); l.stop(fin + r); }
    for (const c of desac) { const o = ac.createOscillator(); o.setPeriodicWave(w); o.frequency.value = f; o.detune.value = c + hum(2); lg?.connect(o.detune); o.connect(g); o.start(t); o.stop(fin + r * 1.6); }
  }
  function note(i: Instr, m: number, t: number, d: number, v: number, out: AudioNode) {
    switch (i) {
      case 'luth': case 'harpe': case 'basse': { const s = ac.createBufferSource(), g = ac.createGain(), N = Math.max(2, Math.floor(SR / hz(m) - 0.5)); s.buffer = corde(i, m); s.playbackRate.value = hz(m) * (N + 0.44) / SR; /* recale l'accord */ g.gain.value = v; s.connect(g); g.connect(out); s.start(t); return; }
      case 'cloche': pur(hz(m), hz(m), t, 0.004, 3, v * 0.55, out); pur(hz(m) * 2.76, hz(m) * 2.76, t, 0.003, 1.3, v * 0.18, out); pur(hz(m) * 5.4, hz(m) * 5.4, t, 0.002, 0.5, v * 0.07, out); return;
      case 'pierre': pur(hz(m), hz(m), t, 0.004, 1.5, v * 0.7, out); pur(hz(m) * 3.93, hz(m) * 3.93, t, 0.002, 0.22, v * 0.16, out); return;
      case 'flute': tenue(ONDES.flute, [0], m, t, d, v * 0.55, 0.06, 0.16, 9, out); souffle('bandpass', hz(m) * 2, 3, t, 0.03, 0.14, v * 0.12, out); return;
      case 'hautbois': tenue(ONDES.hautbois, [0], m, t, d, v * 0.5, 0.045, 0.12, 8, out); return;
      case 'vielle': tenue(ONDES.riche, [-5, 5], m, t, d, v * 0.3, 0.075, 0.2, 10, out); return;
      case 'cordes': tenue(ONDES.riche, [-8, 7], m, t, d, v * 0.35, Math.min(0.7, d * 0.4), 0.9, 0, out); return;
      case 'choeur': tenue(ONDES.riche, [-9, 0, 8], m, t, d, v * 0.2, Math.min(0.32, d * 0.4), 0.7, 11, out); return;
      case 'orgue': tenue(ONDES.orgue, [0], m, t, d, v * 0.4, 0.09, 0.3, 0, out); return;
      case 'cor': case 'archet': { const o = ac.createOscillator(), x = ac.createBiquadFilter(), g = ac.createGain(), f = hz(m), long = i === 'cor', D = long ? d : Math.min(d, 0.16); o.setPeriodicWave(ONDES.riche); o.frequency.value = f; o.detune.value = hum(4); x.type = 'lowpass'; x.Q.value = 0.8; x.frequency.setValueAtTime(f * (long ? 1.5 : 7), t); if (long) { x.frequency.linearRampToValueAtTime(Math.min(3000, f * 5), t + 0.09); x.frequency.setTargetAtTime(f * 3, t + 0.12, 0.2); } else x.frequency.exponentialRampToValueAtTime(f * 2, t + D); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.5, t + (long ? 0.05 : 0.012)); g.gain.setTargetAtTime(0, t + D, long ? 0.05 : 0.035); o.connect(x); x.connect(g); g.connect(out); o.start(t); o.stop(t + D + 0.45); return; }
      case 'grave': pur(108, 46, t, 0.004, 0.42, v, out); souffle('lowpass', 380, 0.6, t, 0.002, 0.08, v * 0.45, out); return;
      case 'tambourin': pur(250, 175, t, 0.002, 0.11, v * 0.45, out); souffle('bandpass', 1900, 1.1, t, 0.001, 0.07, v * 0.55, out); return;
      // Tambour de guerre : une peau grave qui plonge, un corps médium et un claquement, pour s'entendre aussi sur de petits haut-parleurs
      case 'taiko': pur(170, 50, t, 0.002, 0.34, v, out); pur(340, 120, t, 0.001, 0.1, v * 0.45, out); souffle('bandpass', 1500, 0.8, t, 0.001, 0.045, v * 0.7, out); return;
      case 'caisse': pur(230, 165, t, 0.001, 0.1, v * 0.5, out); souffle('highpass', 1700, 0.6, t, 0.001, 0.13, v * 0.6, out); return;
      case 'cuivres': { const x = ac.createBiquadFilter(), g = ac.createGain(), f = hz(m), D = Math.max(d, 0.09); x.type = 'lowpass'; x.Q.value = 1; x.frequency.setValueAtTime(f * 2, t); x.frequency.linearRampToValueAtTime(Math.min(6500, f * 11), t + 0.035); x.frequency.setTargetAtTime(Math.min(3600, f * 5), t + 0.05, 0.12); g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * 0.5, t + 0.016); g.gain.setTargetAtTime(v * 0.32, t + 0.03, 0.1); g.gain.setTargetAtTime(0, t + D, 0.035); for (const c of [-7, 7]) { const o = ac.createOscillator(); o.setPeriodicWave(ONDES.riche); o.frequency.value = f; o.detune.value = c + hum(2); o.connect(x); o.start(t); o.stop(t + D + 0.3); } x.connect(g); g.connect(out); return; }
      case 'grelot': souffle('highpass', 6500, 0.7, t, 0.002, 0.055, v * 0.6, out); return;
      case 'cymbale': souffle('highpass', 3800, 0.5, t, 0.16, 1.1, v * 0.5, out); return;
    }
  }

  const lire = (piste: Piste, s: string): Lecture[] => { const id = piste + s; let l = cache.get(id); if (!l) cache.set(id, l = MORCEAUX[piste].sections[s].p.map(p => ({ p, mel: p.mel ? melodie(p.mel) : undefined }))); return l; };
  function mesure(j: Joueur) {
    const m = j.m, nom = j.rang < 0 ? m.entree! : m.ordre[j.rang], ch = m.sections[nom].ch.split(' '), c = accord(ch[j.mes]), croche = 30 / m.bpm, N = m.temps * 2, t0 = j.next;
    for (const { p, mel } of lire(j.piste, nom)) {
      const out = bus(j, p.i);
      if (mel) for (const e of mel[j.mes]) { const v = p.v * (e.t === 0 ? 1.06 : e.t % 2 ? 0.88 : 0.97) * (1 + hum(0.05)), t = t0 + e.t * croche + Math.abs(hum(0.01)), h = e.m + 12 * (p.oct ?? 0); note(p.i, h, t, e.d * croche * 0.95, v, out); if (p.echo) { note(p.i, h, t + p.echo * croche, e.d * croche, v * 0.4, out); note(p.i, h, t + 2 * p.echo * croche, e.d * croche, v * 0.16, out); } }
      else { const k = p.pat!.split(' '), pas = N * croche / k.length; k.forEach((s, q) => { if (s === '.' || s === '-') return; let L = 1; while (k[q + L] === '-') L++; const t = t0 + q * pas + Math.abs(hum(0.006)), v = p.v * (1 + hum(0.08)); if (FRAPPES.has(p.i)) note(p.i, 0, t, 0, v * +s / 9, out); else for (const a of s.split('+')) note(p.i, degre(c, +a, p.base!, p.fond), t, L * pas, v * (q === 0 ? 1.1 : 0.94), out); }); }
    }
    j.next += N * croche; if (++j.mes >= ch.length) { j.mes = 0; j.rang = j.rang < 0 ? j.apres : (j.rang + 1) % m.ordre.length; }
  }
  /** Fait entrer un morceau à la date `t`, en `tau` secondes de constante. Un morceau quitté depuis moins de deux minutes reprend sa phrase. */
  function entrer(piste: Piste, t: number, de: number, tau: number) {
    const m = MORCEAUX[piste], sec = ac.createGain(), rev = ac.createGain(), r = reprise.get(piste), suite = r && t - r.t < 120, entree = m.entree && (!suite || m.annonce); for (const g of [sec, rev]) { g.gain.value = 0; g.gain.setValueAtTime(m.vol * de, t); g.gain.setTargetAtTime(m.vol, t, tau); } sec.connect(sortie); rev.connect(salle);
    joueurs.push({ piste, m, sec, rev, bus: new Map(), debut: t, next: t, rang: entree ? -1 : suite ? r.rang : 0, apres: suite ? r.rang : 0, mes: suite && !entree ? r.mes : 0, jusqua: Infinity, stopAt: Infinity, fini: false });
  }
  function sortir(j: Joueur, t: number, tau: number, jusqua: number) {
    j.fini = true; if (j.rang >= 0) reprise.set(j.piste, { rang: j.rang, mes: j.mes - j.mes % 4, t }); j.jusqua = jusqua; j.stopAt = t + tau * 7;
    for (const g of [j.sec.gain, j.rev.gain]) { if (j.debut > ac.currentTime) g.cancelScheduledValues(ac.currentTime); g.setTargetAtTime(0, Math.max(t, ac.currentTime), tau); }
  }
  return {
    aller(p) {
      const t = ac.currentTime, j = joueurs.find(x => !x.fini); if ((j?.piste ?? null) === p) return;
      if (!j) { if (p) entrer(p, t + 0.1, 0, 0.8); return; } if (!p) { sortir(j, t, 0.5, t + 1.5); return; }
      if (estCombat(p) && !estCombat(j.piste)) { // Entrée au combat : sur le prochain temps du morceau calme, qui s'efface sous les premières frappes
        const temps = 60 / j.m.bpm, reste = (((j.next - t - 0.06) % temps) + temps) % temps, quand = t + 0.06 + reste; const net = !!MORCEAUX[p].annonce; sortir(j, quand, net ? 0.25 : 0.55, quand + (net ? 0.6 : 1.6)); entrer(p, quand, net ? 0.8 : 0.35, net ? 0.3 : 0.9);
      } else if (estCombat(j.piste) && !estCombat(p)) { // Sortie : la mesure se termine, un accord conclut, puis le calme revient
        const fin = Math.max(j.next, t + 0.05); if (j.m.fin && j.debut < t) { const c = accord(j.m.fin); note('grave', 0, fin, 0, 0.5, bus(j, 'grave')); note('basse', degre(c, 0, 36, true), fin, 1, 0.6, bus(j, 'basse')); for (const k of [0, 1, 2]) note('cordes', degre(c, k, 50), fin, 2.2, 0.42, bus(j, 'cordes')); }
        sortir(j, fin + 1.2, 0.8, fin); entrer(p, fin + 0.9, 0.1, 1.3);
      } else { sortir(j, t, 0.9, t + 2.7); entrer(p, t + 1, 0, 1.2); }
    },
    avancer() {
      const t = ac.currentTime;
      for (let k = joueurs.length - 1; k >= 0; k--) { const j = joueurs[k]; if (t > j.stopAt) { j.sec.disconnect(); j.rev.disconnect(); joueurs.splice(k, 1); continue; } if (j.next < t - 0.2 /* onglet resté en veille */) j.next = t + 0.05; while (j.next < Math.min(t + AVANCE, j.jusqua - 0.01)) mesure(j); }
    },
  };
}
