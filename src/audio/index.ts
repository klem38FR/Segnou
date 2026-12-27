/** Son de Sègnou : tout est synthétisé (Web Audio). Bruitages, musique modale générative, ambiances. */
import { T, type GameEvent, type IAudio, type IGame, type SfxId } from '../core/types';

type Mood = 'titre' | 'jour' | 'nuit' | 'ville' | 'grotte' | 'combat';
type Voice = 'luth' | 'flute' | 'vielle' | 'cloche';
interface Style {
  bpm: number; beats: number /* temps par mesure */; root: number /* note MIDI */; mode: number[]; chords: number[][] /* degrés par mesure, au choix par section */;
  lead: Voice; lead2: Voice; plucks: number[] /* arpège : indices de l'accord, -1 = silence, par demi-temps */; drone: number; density: number; drum: number[] /* force par demi-temps */; vol: number; rest: number /* mesures de silence après le couplet */; high: number;
}
const DOR = [0, 2, 3, 5, 7, 9, 10], MIX = [0, 2, 4, 5, 7, 9, 10], AEO = [0, 2, 3, 5, 7, 8, 10], PHR = [0, 1, 3, 5, 7, 8, 10];
const STYLES: Record<Mood, Style> = {
  titre: { bpm: 76, beats: 3, root: 50, mode: DOR, chords: [[0, 6, 3, 0, 0, 6, 4, 0], [2, 6, 3, 4, 2, 6, 4, 0]], lead: 'flute', lead2: 'vielle', plucks: [0, 2, 3, 1, 2, 3], drone: 0.5, density: 0.62, drum: [0, 0, 0, 0, 0, 0], vol: 0.95, rest: 1, high: 12 },
  jour: { bpm: 92, beats: 3, root: 55, mode: MIX, chords: [[0, 6, 3, 0, 0, 3, 6, 0], [3, 0, 6, 0, 3, 4, 6, 0]], lead: 'luth', lead2: 'flute', plucks: [0, -1, 2, 1, 3, 2], drone: 0.22, density: 0.6, drum: [0, 0, 0, 0, 0, 0], vol: 0.8, rest: 6, high: 12 },
  nuit: { bpm: 58, beats: 4, root: 50, mode: AEO, chords: [[0, 5, 3, 0, 0, 6, 4, 0], [5, 6, 0, 0, 3, 5, 4, 0]], lead: 'flute', lead2: 'luth', plucks: [0, -1, 2, -1, 3, -1, 1, -1], drone: 0.38, density: 0.34, drum: [0, 0, 0, 0, 0, 0, 0, 0], vol: 0.72, rest: 6, high: 7 },
  ville: { bpm: 118, beats: 4, root: 53, mode: MIX, chords: [[0, 0, 6, 3, 0, 3, 6, 0], [4, 3, 0, 6, 4, 3, 6, 0]], lead: 'vielle', lead2: 'flute', plucks: [0, 2, 1, 3, 0, 2, 3, 1], drone: 0.32, density: 0.78, drum: [0.8, 0, 0.35, 0.25, 0.6, 0, 0.4, 0.25], vol: 0.72, rest: 3, high: 12 },
  grotte: { bpm: 50, beats: 4, root: 43, mode: PHR, chords: [[0, 0, 1, 0, 0, 5, 1, 0], [3, 1, 0, 0, 5, 1, 0, 0]], lead: 'cloche', lead2: 'vielle', plucks: [0, -1, -1, -1, 2, -1, -1, -1], drone: 0.8, density: 0.2, drum: [0.35, 0, 0, 0, 0, 0, 0, 0], vol: 0.8, rest: 3, high: 19 },
  combat: { bpm: 138, beats: 4, root: 50, mode: DOR, chords: [[0, 0, 6, 0, 0, 3, 6, 4], [5, 6, 0, 0, 5, 6, 4, 4]], lead: 'vielle', lead2: 'vielle', plucks: [0, 0, 2, 0, 3, 0, 2, 1], drone: 0.6, density: 0.72, drum: [1, 0, 0.45, 0.6, 1, 0.3, 0.7, 0.45], vol: 0.85, rest: 0, high: 12 },
};
interface Player { mood: Mood; out: GainNode; next: number /* date audio de la prochaine mesure */; bar: number; motif: Motif[]; drone: OscillatorNode[]; stopAt: number; last: number }
interface Motif { t: number; d: number; s: number /* pas relatif */; acc: boolean }
const hz = (m: number) => 440 * 2 ** ((m - 69) / 12);

export function createAudio(): IAudio {
  let ac: AudioContext | null = null, dead = false, game: IGame | null = null, off: (() => void) | null = null, forced: 'titre' | 'auto' = 'titre';
  const vol = { musique: 0.55, effets: 0.75 };
  let master!: GainNode, music!: GainNode, sfx!: GainNode, amb!: GainNode, wetM!: GainNode /* réverbération de la musique */, wetS!: GainNode /* des effets et ambiances */, noise!: AudioBuffer, players: Player[] = [];
  const lastPlay = new Map<SfxId, number>();
  let mood: Mood = 'titre', combatT = 0, scanT = 0, birdT = 3, cricketT = 1, dripT = 2, crackT = 0, waterT = 0, rainT = 0, gustT = 4, windy = 0; const near = { eau: 0, feu: 0 };

  function init() {
    if (ac || dead) return; const AC = (globalThis as any).AudioContext ?? (globalThis as any).webkitAudioContext; if (!AC) { dead = true; return; }
    try {
      ac = new AC() as AudioContext; const comp = ac.createDynamicsCompressor(); comp.threshold.value = -16; comp.ratio.value = 4; comp.connect(ac.destination); master = ac.createGain(); master.gain.value = 0.9; master.connect(comp);
      music = ac.createGain(); music.gain.value = vol.musique; music.connect(master); sfx = ac.createGain(); sfx.gain.value = vol.effets; sfx.connect(master); amb = ac.createGain(); amb.gain.value = vol.effets * 0.8; amb.connect(master);
      const n = ac.sampleRate, ir = ac.createBuffer(2, n * 1.9, n); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let lp = 0; for (let i = 0; i < d.length; i++) { const k = i / d.length; lp += (Math.random() * 2 - 1 - lp) * (0.55 - 0.4 * k); d[i] = lp * (1 - k) ** 2.6; } } const cv = ac.createConvolver(); cv.buffer = ir; wetM = ac.createGain(); wetM.gain.value = vol.musique; wetM.connect(cv); wetS = ac.createGain(); wetS.gain.value = vol.effets * 0.7; wetS.connect(cv); cv.connect(master);
      noise = ac.createBuffer(1, n * 2, n); const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    } catch { ac = null; dead = true; }
  }
  // ---- briques de synthèse
  const env = (g: GainNode, t: number, a: number, peak: number, d: number) => { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, peak), t + a); g.gain.exponentialRampToValueAtTime(0.0001, t + a + d); };
  function tone(type: OscillatorType, f0: number, f1: number, t: number, a: number, d: number, v: number, out: AudioNode = sfx, rev = 0) { const o = ac!.createOscillator(), g = ac!.createGain(); o.type = type; o.frequency.setValueAtTime(f0, t); if (f1 !== f0) o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + a + d); env(g, t, a, v, d); o.connect(g); g.connect(out); if (rev) send(g, rev, out); o.start(t); o.stop(t + a + d + 0.05); }
  function hiss(type: BiquadFilterType, f0: number, f1: number, q: number, t: number, a: number, d: number, v: number, out: AudioNode = sfx, rev = 0) { const s = ac!.createBufferSource(), f = ac!.createBiquadFilter(), g = ac!.createGain(); s.buffer = noise; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, t); f.frequency.exponentialRampToValueAtTime(Math.max(30, f1), t + a + d); env(g, t, a, v, d); s.connect(f); f.connect(g); g.connect(out); if (rev) send(g, rev, out); s.start(t, Math.random() * 1.5, a + d + 0.05); }
  /** Envoi vers la réverbération, soumis au même volume que le son direct : à 0 %, plus rien ne s'entend. */
  function send(n: AudioNode, k: number, out: AudioNode) { const g = ac!.createGain(); g.gain.value = k; n.connect(g); g.connect(players.some(p => p.out === out) ? wetM : wetS); }
  /** Corde pincée (Karplus-Strong) : une table par note, gardée en mémoire. */
  const strings = new Map<number, AudioBuffer>();
  function string(m: number): AudioBuffer {
    let b = strings.get(m); if (b) return b; const sr = ac!.sampleRate, f = hz(m), N = Math.max(2, Math.floor(sr / f - 0.5)), len = Math.floor(sr * 1.9), line = new Float32Array(N); b = ac!.createBuffer(1, len, sr); const d = b.getChannelData(0); let lp = 0; for (let i = 0; i < N; i++) { lp += (Math.random() * 2 - 1 - lp) * 0.55; line[i] = lp; } for (let i = N - 1, p = Math.floor(N * 0.18) || 1; i >= p; i--) line[i] -= line[i - p] * 0.7;
    const damp = 0.9965 - Math.min(0.012, f / 90000); let p = 0; for (let i = 0; i < len; i++) { const q = (p + 1) % N, v = line[p]; d[i] = v; line[p] = (v * 0.56 + line[q] * 0.44) * damp; p = q; } for (let i = 0; i < 2000; i++) d[len - 1 - i] *= i / 2000; if (strings.size > 60) strings.clear(); strings.set(m, b); return b;
  }
  function pluck(m: number, t: number, v: number, out: AudioNode, rev = 0.25) { const s = ac!.createBufferSource(), g = ac!.createGain(); s.buffer = string(m); s.playbackRate.value = hz(m) * (Math.max(2, Math.floor(ac!.sampleRate / hz(m) - 0.5)) + 0.44) / ac!.sampleRate * (1 + (Math.random() - 0.5) * 0.004); /* recale l'accord */  g.gain.value = v; s.connect(g); g.connect(out); send(g, rev, out); s.start(t); }
  function sing(kind: Voice, m: number, t: number, d: number, v: number, out: AudioNode) {
    if (kind === 'luth') { pluck(m, t, v * 1.15, out, 0.3); return; } const a = ac!, f = hz(m), g = a.createGain(), end = t + d;
    if (kind === 'cloche') { for (const [k, q, L] of [[1, 1, 2.6], [2.76, 0.35, 1.3], [5.4, 0.16, 0.6]]) { const o = a.createOscillator(), e = a.createGain(); o.frequency.value = f * k; env(e, t, 0.005, v * 0.5 * q, L); o.connect(e); e.connect(g); o.start(t); o.stop(t + L + 0.1); } g.connect(out); send(g, 0.9, out); return; }
    const lfo = a.createOscillator(), lg = a.createGain(); lfo.frequency.value = kind === 'flute' ? 5.1 : 5.7; lg.gain.setValueAtTime(0, t); lg.gain.linearRampToValueAtTime(f * (kind === 'flute' ? 0.0045 : 0.006), t + Math.min(d, 0.45)); lfo.connect(lg); lfo.start(t); lfo.stop(end + 0.2);
    const atk = kind === 'flute' ? 0.05 : 0.07; g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v, t + atk); g.gain.setValueAtTime(v, Math.max(t + atk, end - 0.09)); g.gain.linearRampToValueAtTime(0.0001, end + 0.07);
    if (kind === 'flute') { for (const [k, q] of [[1, 0.5], [2, 0.11], [3, 0.035]]) { const o = a.createOscillator(), e = a.createGain(); o.frequency.value = f * k; lg.connect(o.frequency); e.gain.value = q; o.connect(e); e.connect(g); o.start(t); o.stop(end + 0.12); } hiss('bandpass', f * 2, f * 2, 3, t, 0.03, Math.min(0.3, d), v * 0.1, out); }
    else { const lp = a.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = Math.min(3600, f * 5.5); lp.Q.value = 0.8; const body = a.createBiquadFilter(); body.type = 'peaking'; body.frequency.value = 520; body.gain.value = 5; for (const c of [-6, 5]) { const o = a.createOscillator(), e = a.createGain(); o.type = 'sawtooth'; o.frequency.value = f; o.detune.value = c; lg.connect(o.frequency); e.gain.value = 0.17; o.connect(e); e.connect(lp); o.start(t); o.stop(end + 0.12); } lp.connect(body); body.connect(g); }
    g.connect(out); send(g, 0.45, out);
  }
  function drum(t: number, v: number, out: AudioNode, low: boolean) { if (low) { tone('sine', 118, 52, t, 0.004, 0.24, v * 0.55, out, 0.12); hiss('lowpass', 420, 160, 0.6, t, 0.002, 0.07, v * 0.3, out); } else hiss('bandpass', 2300, 1700, 1.4, t, 0.002, 0.07, v * 0.22, out, 0.1); }

  // ---- composition : motif de deux mesures, varié selon la forme A A' B A''
  function motif(st: Style): Motif[] { const out: Motif[] = [], half = st.beats * 4, rhythm = st.beats === 3 ? [[2, 1, 3], [3, 1, 2], [2, 2, 2], [1, 1, 1, 3], [6]] : [[2, 2, 4], [3, 1, 2, 2], [2, 1, 1, 4], [4, 2, 2], [1, 1, 2, 4], [8]]; let t = 0; while (t < half) { const r = rhythm[Math.random() * rhythm.length | 0]; for (const d of r) { out.push({ t, d, s: [-2, -1, -1, 1, 1, 2, 0, 3, -3][Math.random() * 9 | 0], acc: t % st.beats === 0 }); t += d; } } return out; }
  const pitch = (st: Style, deg: number) => { const o = Math.floor(deg / 7); return st.root + o * 12 + st.mode[((deg % 7) + 7) % 7]; };
  function startMood(m: Mood) {
    const t = ac!.currentTime, fade = m === 'combat' ? 0.7 : 2.4; for (const p of players) if (!p.stopAt) { p.out.gain.cancelScheduledValues(t); p.out.gain.setTargetAtTime(0, t, fade / 3); p.stopAt = t + fade * 1.6; }
    const st = STYLES[m], out = ac!.createGain(); out.gain.setValueAtTime(0.0001, t); out.gain.linearRampToValueAtTime(st.vol, t + (m === 'combat' ? 0.5 : 3)); out.connect(music); const drone: OscillatorNode[] = [], lp = ac!.createBiquadFilter(), dg = ac!.createGain(); lp.type = 'lowpass'; lp.frequency.value = m === 'grotte' ? 230 : 420; dg.gain.value = st.drone * 0.11; lp.connect(dg); dg.connect(out);
    for (const [s, c] of [[-12, -4], [-12, 4], [-5, 0]]) { const o = ac!.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(st.root + s); o.detune.value = c; o.connect(lp); o.start(); drone.push(o); } const sw = ac!.createOscillator(), sg = ac!.createGain(); sw.frequency.value = 0.11; sg.gain.value = st.drone * 0.035; sw.connect(sg); sg.connect(dg.gain); sw.start(); drone.push(sw);
    players.push({ mood: m, out, next: t + (m === 'combat' ? 0.08 : 0.6), bar: 0, motif: motif(st), drone, stopAt: 0, last: 4 });
  }
  function bar(p: Player) {
    const st = STYLES[p.mood], half = 30 / st.bpm, n = st.beats * 2, form = 16 + st.rest, i = p.bar % form, t0 = p.next; if (i === 0) p.motif = motif(st);
    if (i < 16) {
      const sec = i >> 2, B = sec === 2, ch = st.chords[B ? 1 : 0][i % 8], tri = [ch, ch + 2, ch + 4, ch + 7], hum = () => (Math.random() - 0.5) * 0.014;
      st.plucks.forEach((k, j) => { if (k >= 0 && (Math.random() < 0.93 || j === 0)) pluck(pitch(st, tri[k]) + (k === 0 ? -12 : 0) + (st.root < 46 ? 12 : 0), t0 + j * half + Math.abs(hum()), (j === 0 ? 0.3 : 0.19) * (0.85 + Math.random() * 0.3), p.out); }); st.drum.forEach((v, j) => { if (v) drum(t0 + j * half + Math.abs(hum()) * 0.5, v * (0.8 + Math.random() * 0.25), p.out, j === 0 || v >= 0.8); });
      const voice = B ? st.lead2 : st.lead, odd = i % 2, lead = i >= (p.bar < form ? 2 : 0); if (lead) for (const e of p.motif) { if ((e.t >= n ? 1 : 0) !== odd) continue; const cad = i % 4 === 3 && e.t % n >= n - 2; if (!cad && !e.acc && Math.random() > st.density + 0.25) continue; if (Math.random() > st.density + 0.45) continue;
        let d = p.last + (sec === 1 && odd ? -e.s : e.s) + (B && !odd ? 1 : 0); if (e.acc || cad) { let best = d, bd = 9; for (const c of [0, 2, 4]) for (const o of [-7, 0, 7, 14]) { const q = ch % 7 + c + o; if (Math.abs(q - d) < bd) { bd = Math.abs(q - d); best = q; } } d = best; } if (i === 15 && cad) d = d > 5 ? 7 : 0; d = d > 10 ? d - 4 : d < -2 ? d + 4 : d; p.last = d;
        const len = Math.min(e.d, n - e.t % n) * half * 0.94, v = voice === 'vielle' ? 0.2 : voice === 'flute' ? 0.26 : voice === 'cloche' ? 0.2 : 0.42; sing(voice, pitch(st, d) + st.high, t0 + (e.t % n) * half + Math.abs(hum()), len, v, p.out); if (voice === 'luth' && e.d >= 3 && Math.random() < 0.4) pluck(pitch(st, d + 1) + st.high, t0 + (e.t % n) * half - 0.05, 0.13, p.out); }
    } p.bar++; p.next += n * half;
  }
  function wanted(dt: number): Mood {
    if (forced === 'titre' || !game) return 'titre'; const s = game.state, p = s.player, m = s.map; combatT -= dt; if (s.raidActive && m === s.world) combatT = Math.max(combatT, 1); for (const c of m.creatures) if (c.hp > 0 && !c.ally && (c.target != null || c.boss) && Math.hypot(c.x - p.x, c.y - p.y) < (c.boss ? 12 : 9)) { const ai = game.content.enemies[c.def]?.ai; if (ai && ai !== 'fuyard') { combatT = 5; break; } }
    if (combatT > 0 && p.hp > 0) return 'combat'; if (m.kind === 'grotte') return 'grotte'; for (const q of m.places) if ((q.kind === 'ville' || q.kind === 'comptoir') && Math.hypot(q.x - p.x, q.y - p.y) < q.r + 3) return 'ville'; const d = game.daylight(); return d < (mood === 'nuit' ? 0.45 : 0.3) ? 'nuit' : 'jour';
  }
  // ---- ambiances
  function ambience(dt: number) {
    const g = forced === 'auto' ? game : null; if (!g) return; const s = g.state, m = s.map, p = s.player, out = m.kind !== 'grotte', t = ac!.currentTime;
    if ((scanT -= dt) <= 0) { scanT = 0.6; let w = 99, f = 99; const px = p.x | 0, py = p.y | 0; for (let y = Math.max(0, py - 7); y <= Math.min(m.h - 1, py + 7); y++) for (let x = Math.max(0, px - 7); x <= Math.min(m.w - 1, px + 7); x++) { const k = m.tiles[y * m.w + x]; if (k === T.WATER || k === T.DEEP) w = Math.min(w, Math.hypot(x + 0.5 - p.x, y + 0.5 - p.y)); } for (const e of m.structs) { const d = g.content.builds[e.def]; if (d && (d.heat || d.sprite === 'campfire' || d.sprite === 'forge' || d.sprite === 'torchpost')) f = Math.min(f, Math.hypot(e.x + d.w / 2 - p.x, e.y + d.h / 2 - p.y)); } for (const d of m.decor) if (d.kind === 'torch') f = Math.min(f, Math.hypot(d.x - p.x, d.y - p.y) + 1.5); near.eau = Math.max(0, 1 - w / 8); near.feu = Math.max(0, 1 - f / 6);
      windy = out ? ((b => b === 'montagne' || b === 'neige')(g.biomeAt(px, py)) ? 1 : 0.35) * (s.weather === 'clair' ? 1 : 1.5) : 0; }
    const dl = g.daylight(), sea = g.season(), pan = (v: number) => { if (!ac!.createStereoPanner) return amb as AudioNode; const n = ac!.createStereoPanner(); n.pan.value = v; n.connect(amb); return n as AudioNode; };
    // Rien de continu : ni souffle ni bruit blanc en boucle, qui fatiguent l'oreille. L'eau et la pluie sont des gouttes isolées, rondes et graves, espacées au hasard.
    const drop = (f: number, v: number, d: number, rev = 0.12) => tone('sine', f, f * (1.25 + Math.random() * 0.5), t + Math.random() * 0.05, 0.012, d, v, pan(Math.random() * 1.4 - 0.7), rev);
    if (near.eau > 0.05 && (waterT -= dt) <= 0) { waterT = 0.16 + Math.random() * 0.5; const n = Math.random() < 0.3 ? 2 : 1; for (let i = 0; i < n; i++) drop(230 + Math.random() * 380, near.eau ** 1.5 * (0.02 + Math.random() * 0.025), 0.09 + Math.random() * 0.1); }
    if (out && s.weather === 'pluie' && (rainT -= dt) <= 0) { rainT = 0.07 + Math.random() * 0.22; drop(420 + Math.random() * 520, 0.007 + Math.random() * 0.011, 0.05 + Math.random() * 0.05, 0.08); }
    if (windy > 0 && (gustT -= dt) <= 0) { gustT = (9 + Math.random() * 14) / Math.max(0.5, windy); const f = 170 + Math.random() * 90, d = 2 + Math.random() * 2; tone('sine', f, f * (0.8 + Math.random() * 0.5), t, d * 0.45, d * 0.55, 0.018 * windy, pan(Math.random() - 0.5), 0.5); }
    if (near.feu > 0 && (crackT -= dt) <= 0) { crackT = 0.04 + Math.random() * 0.35; hiss('bandpass', 1500 + Math.random() * 2600, 900, 4, t, 0.001, 0.02 + Math.random() * 0.04, near.feu * (0.1 + Math.random() * 0.25), amb); }
    if (out && dl > 0.45 && s.weather !== 'pluie' && s.weather !== 'neige' && (birdT -= dt) <= 0) { birdT = (sea === 'hiver' ? 14 : 2.5) + Math.random() * 7; const o = pan(Math.random() * 1.6 - 0.8), f = 2300 + Math.random() * 1700, n = 2 + (Math.random() * 5 | 0), k = Math.random(), v = 0.018 + Math.random() * 0.025; for (let i = 0; i < n; i++) { const q = t + i * (0.09 + k * 0.1); tone('sine', f * (1 + (i % 2) * 0.14), f * (k > 0.5 ? 1.3 : 0.82), q, 0.012, 0.055 + k * 0.05, v, o, 0.25); } }
    if (out && dl < 0.3 && sea !== 'hiver' && s.weather !== 'pluie' && (cricketT -= dt) <= 0) { cricketT = 0.5 + Math.random() * 1.1; const o = pan(Math.random() * 1.8 - 0.9), f = 4100 + Math.random() * 500, v = 0.006 + Math.random() * 0.012; for (let i = 0; i < 3 + (Math.random() * 3 | 0); i++) tone('triangle', f, f, t + i * 0.055, 0.008, 0.028, v, o); if (Math.random() < 0.035) for (const [q, d] of [[0, 0.35], [0.6, 0.2], [0.85, 0.6]]) tone('sine', 430, 390, t + q, 0.06, d, 0.05, o, 0.8); }
    if (!out && (dripT -= dt) <= 0) { dripT = 1.5 + Math.random() * 5; const f = 900 + Math.random() * 900; tone('sine', f, f * 1.7, t, 0.003, 0.09, 0.05, pan(Math.random() * 1.8 - 0.9), 1.6); }
  }
  // ---- bruitages
  const R = () => 0.93 + Math.random() * 0.14;
  const SFX: Record<SfxId, (t: number, r: number) => void> = {
    swing: (t, r) => hiss('bandpass', 700 * r, 2400 * r, 1.1, t, 0.045, 0.12, 0.95), hit: (t, r) => { tone('sine', 190 * r, 60, t, 0.002, 0.13, 0.6); hiss('lowpass', 2600 * r, 400, 0.7, t, 0.001, 0.09, 0.5); }, hurt: (t, r) => { tone('sawtooth', 210 * r, 105, t, 0.01, 0.2, 0.16); tone('sine', 120, 55, t, 0.003, 0.18, 0.5); hiss('lowpass', 1100, 300, 0.7, t, 0.002, 0.1, 0.3); },
    chop: (t, r) => { tone('triangle', 330 * r, 120, t, 0.001, 0.09, 0.5); hiss('bandpass', 1300 * r, 600, 1.6, t, 0.001, 0.075, 0.6, sfx, 0.12); }, mine: (t, r) => { for (const [f, v] of [[2150, 0.12], [3370, 0.07], [5120, 0.04]]) tone('sine', f * r, f * r * 0.995, t, 0.001, 0.19, v, sfx, 0.3); hiss('highpass', 1900, 1200, 0.6, t, 0.001, 0.05, 0.42); tone('sine', 150, 80, t, 0.001, 0.07, 0.35); }, pick: (t, r) => { hiss('bandpass', 1900 * r, 3400, 1.2, t, 0.012, 0.08, 0.7); hiss('bandpass', 2600 * r, 1500, 1.2, t + 0.07, 0.01, 0.07, 0.6); },
    pickup: (t, r) => { pluck(76, t, 0.32 * r, sfx, 0.12); pluck(81, t + 0.055, 0.32, sfx, 0.12); }, eat: (t, r) => { for (let i = 0; i < 3; i++) hiss('bandpass', (850 + i * 130) * r, 480, 2, t + i * 0.13, 0.008, 0.06, 1.2); }, drink: (t, r) => { for (let i = 0; i < 3; i++) tone('sine', (300 + i * 45) * r, (520 + i * 50) * r, t + i * 0.15, 0.02, 0.08, 0.2); }, craft: (t, r) => { for (let i = 0; i < 2; i++) { hiss('bandpass', 1500 * r, 800, 2, t + i * 0.15, 0.001, 0.06, 0.4); tone('triangle', 420 * r, 230, t + i * 0.15, 0.001, 0.07, 0.3); } pluck(79, t + 0.32, 0.3, sfx, 0.3); },
    build: (t, r) => { for (const d of [0, 0.13, 0.25]) { tone('sine', 165 * r, 70, t + d, 0.001, 0.12, 0.5); hiss('lowpass', 1700, 500, 0.8, t + d, 0.001, 0.07, 0.38); } }, break: (t, r) => { hiss('lowpass', 3000 * r, 250, 0.6, t, 0.002, 0.38, 0.6); for (let i = 0; i < 5; i++) hiss('bandpass', 700 + Math.random() * 1700, 500, 3, t + Math.random() * 0.25, 0.001, 0.05, 0.35); tone('sine', 120, 42, t, 0.002, 0.28, 0.5); }, coin: (t, r) => { for (const [d, f] of [[0, 3100], [0.06, 4150], [0.13, 3650]]) { tone('sine', f * r, f * r, t + d, 0.001, 0.22, 0.09, sfx, 0.25); tone('sine', f * r * 1.51, f * r * 1.51, t + d, 0.001, 0.1, 0.04); } },
    quest: t => [62, 69, 74, 72, 74].forEach((n, i) => pluck(n + 7, t + i * 0.115, i === 4 ? 0.5 : 0.36, sfx, 0.6)), levelup: t => { [62, 66, 69, 74, 78].forEach((n, i) => { pluck(n, t + i * 0.085, 0.42, sfx, 0.6); if (i > 1) sing('flute', n, t + 0.34, 0.75, 0.13, sfx); }); hiss('highpass', 5000, 8000, 0.5, t + 0.3, 0.12, 0.7, 0.05, sfx, 0.6); }, open: (t, r) => { hiss('bandpass', 420 * r, 850, 3, t, 0.03, 0.13, 1.1); tone('triangle', 210, 260, t, 0.01, 0.09, 0.12); }, close: (t, r) => { tone('sine', 180 * r, 85, t, 0.002, 0.1, 0.35); hiss('lowpass', 900, 350, 0.8, t, 0.002, 0.07, 0.25); }, arrow: (t, r) => { pluck(50, t, 0.42 * r, sfx, 0.05); hiss('bandpass', 3100 * r, 1000, 1.4, t + 0.015, 0.01, 0.2, 0.25); },
    fire: (t, r) => { hiss('lowpass', 500, 2600 * r, 0.8, t, 0.08, 0.38, 0.95, sfx, 0.15); tone('sawtooth', 85, 48, t, 0.03, 0.35, 0.13); }, frost: (t, r) => { for (let i = 0; i < 5; i++) tone('sine', (2100 + i * 520) * r, (1900 + i * 500) * r, t + i * 0.035, 0.002, 0.28, 0.055, sfx, 0.7); hiss('highpass', 4200, 6500, 0.7, t, 0.02, 0.3, 0.14); }, holy: t => { for (const n of [74, 78, 81, 86]) tone('sine', hz(n), hz(n), t, 0.1, 1, 0.07, sfx, 0.8); }, death: (t, r) => { tone('sawtooth', 165 * r, 44, t, 0.01, 0.55, 0.16, sfx, 0.3); hiss('lowpass', 900, 130, 0.7, t, 0.01, 0.5, 0.4); }, horn: t => { for (const [d, L, n] of [[0, 0.55, 50], [0.62, 1.5, 57]]) for (const c of [-7, 6]) { const o = ac!.createOscillator(), f = ac!.createBiquadFilter(), g = ac!.createGain(), q = t + d; o.type = 'sawtooth'; o.frequency.setValueAtTime(hz(n) * 0.96, q); o.frequency.linearRampToValueAtTime(hz(n), q + 0.09); o.detune.value = c; f.type = 'lowpass'; f.frequency.setValueAtTime(260, q); f.frequency.linearRampToValueAtTime(1300, q + 0.22); g.gain.setValueAtTime(0.0001, q); g.gain.linearRampToValueAtTime(0.16, q + 0.08); g.gain.setValueAtTime(0.16, q + L * 0.7); g.gain.linearRampToValueAtTime(0.0001, q + L); o.connect(f); f.connect(g); g.connect(sfx); send(g, 0.7, sfx); o.start(q); o.stop(q + L + 0.05); } },
    splash: (t, r) => { hiss('bandpass', 700 * r, 2100, 0.7, t, 0.012, 0.28, 0.5, sfx, 0.15); for (let i = 0; i < 4; i++) tone('sine', 500 + Math.random() * 500, 1100, t + 0.06 + Math.random() * 0.2, 0.004, 0.06, 0.1); }, error: t => { pluck(48, t, 0.22, sfx, 0.05); pluck(47, t + 0.09, 0.22, sfx, 0.05); }, door: (t, r) => { tone('sawtooth', 145 * r, 235 * r, t, 0.05, 0.2, 0.05); hiss('bandpass', 520 * r, 760, 9, t, 0.04, 0.24, 0.5); tone('sine', 140, 65, t + 0.25, 0.002, 0.11, 0.45); }, click: t => { tone('triangle', 900, 620, t, 0.001, 0.035, 0.16); },
  };
  function play(id: SfxId) { if (!ac || ac.state !== 'running') return; const t = ac.currentTime; if (t - (lastPlay.get(id) ?? -1) < 0.045) return; lastPlay.set(id, t); try { SFX[id]?.(t + 0.004, R()); } catch { /* un son raté ne doit jamais bloquer le jeu */ } }
  return {
    unlock() { init(); if (ac && ac.state === 'suspended') void ac.resume().catch(() => { }); },
    attach(g) { off?.(); game = g; combatT = 0; off = g.on((e: GameEvent) => { if (e.type === 'sfx') play(e.id); }); },
    update(dt) {
      if (!ac || ac.state !== 'running') return; try {
        const t = ac.currentTime, w = wanted(dt), cur = players.find(p => !p.stopAt); if (!cur || cur.mood !== w) { mood = w; startMood(w); }
        for (const p of players) { if (p.stopAt && t > p.stopAt) { for (const o of p.drone) o.stop(); p.out.disconnect(); continue; } if (p.stopAt) continue; if (p.next < t - 0.2) p.next = t + 0.05; while (p.next < t + 0.35) bar(p); } players = players.filter(p => !(p.stopAt && t > p.stopAt)); ambience(dt);
      } catch { /* contexte fermé */ }
    },
    play, setVolume(k, v) { v = Math.max(0, Math.min(1, v)); vol[k] = v; if (!ac) return; const t = ac.currentTime; if (k === 'musique') { music.gain.setTargetAtTime(v, t, 0.05); wetM.gain.setTargetAtTime(v, t, 0.05); } else { sfx.gain.setTargetAtTime(v, t, 0.05); wetS.gain.setTargetAtTime(v * 0.7, t, 0.05); amb.gain.setTargetAtTime(v * 0.8, t, 0.05); } }, setMood(m) { forced = m; },
  };
}
