/**
 * Partitions de Sègnou : des données, rien d'autre. Compositions originales, écrites note à note ; musique.ts les joue.
 *
 * Mélodie : `note:durée` en croches, `-` pour un silence, `|` entre les mesures. Accords : un par mesure.
 * Motif (`pat`) : une mesure découpée en parts égales. Chiffre = note de l'accord (0 = la plus basse), `+` = ensemble, `.` = silence, `-` = tenue.
 * Pour une percussion, le chiffre est la force, de 1 à 9.
 */
export type Instr = 'flute' | 'hautbois' | 'vielle' | 'cordes' | 'choeur' | 'orgue' | 'cor' | 'archet' | 'luth' | 'harpe' | 'basse' | 'cloche' | 'pierre' | 'grave' | 'tambourin' | 'grelot' | 'cymbale' | 'cuivres' | 'taiko' | 'caisse';
export type Piste = 'jour' | 'nuit' | 'ville' | 'villeNuit' | 'grotte' | 'donjon' | 'combat' | 'combatSombre' | 'arene';
export interface Partie { i: Instr; v: number /* force */; pat?: string; base?: number /* note MIDI la plus basse du motif */; fond?: boolean /* part de la fondamentale */; mel?: string; oct?: number /* transposition de la mélodie, en octaves */; echo?: number /* reprise affaiblie, en croches */ }
export interface Section { ch: string; p: Partie[] }
export interface Morceau { bpm: number; temps: number /* par mesure */; vol: number; sections: Record<string, Section>; ordre: string[] /* joué en boucle */; entree?: string /* une seule fois, au début */; fin?: string /* accord de conclusion d'un combat */; annonce?: boolean /* l'entrée se rejoue à chaque retour, même si le morceau reprend sa phrase */ }

const P = (i: Instr, v: number, base: number, pat: string, fond = false): Partie => ({ i, v, base, pat, fond }), M = (i: Instr, v: number, mel: string, oct = 0, echo = 0): Partie => ({ i, v, mel, oct, echo }), D = (i: Instr, v: number, pat: string): Partie => ({ i, v, pat });

// ---- Campagne, jour : ternaire, sol mixolydien
const J = {
  a: 'D5:2 G5:3 A5:1 | G5:2 E5:4 | D5:2 B4:2 D5:2 | A4:6 | B4:2 E5:3 G5:1 | A5:2 G5:2 E5:2 | F5:3 E5:1 C5:2 | D5:6',
  a2: 'D5:2 G5:3 A5:1 | C6:2 B5:1 G5:3 | D5:2 G5:2 B5:2 | A5:4 F5:2 | G5:3 F5:1 E5:2 | F5:2 E5:1 D5:1 C5:2 | E5:2 D5:2 C5:2 | B4:2 G4:4',
  b: 'E5:3 D5:1 B4:2 | G4:2 B4:2 E5:2 | E5:3 D5:1 C5:2 | D5:4 B4:2 | C5:3 B4:1 A4:2 | F4:2 A4:2 C5:2 | D5:3 C5:1 A4:2 | B4:6',
  ca: 'G C G Dm Em C F G', ca2: 'G C G Dm Em F C G', cb: 'Em Em C G Am F Dm G',
};
const jHarpe = P('harpe', 0.5, 50, '0 2 3 4 3 2'), jNappe = P('cordes', 0.3, 55, '0+1+2 - -'), jBasse = P('basse', 0.5, 40, '0 . .', true), jLuth = P('luth', 0.42, 55, '. . 1 . 2 1');
const jour: Morceau = {
  bpm: 96, temps: 3, vol: 0.9, ordre: ['A', 'A2', 'R', 'B', 'A3', 'S', 'A4', 'B2', 'A5', 'S'], entree: 'I',
  sections: {
    I: { ch: 'G C G C', p: [jHarpe, { ...jNappe, v: 0.2 }] },
    A: { ch: J.ca, p: [M('flute', 0.62, J.a), jHarpe, jNappe] },
    A2: { ch: J.ca2, p: [M('flute', 0.66, J.a2), jHarpe, jNappe, jBasse] },
    R: { ch: 'G F C G', p: [jHarpe, jNappe, M('cloche', 0.2, '-:6 | C6:6 | -:6 | D6:6')] },
    B: { ch: J.cb, p: [M('vielle', 0.52, J.b), jHarpe, jNappe, jBasse, jLuth] },
    A3: { ch: J.ca2, p: [M('hautbois', 0.46, J.a2), jHarpe, jNappe, jBasse, jLuth] },
    S: { ch: 'G F C G Em F C G', p: [P('harpe', 0.36, 50, '0 . 2 . 3 .'), { ...jNappe, v: 0.24 }] },
    A4: { ch: J.ca, p: [M('luth', 0.8, J.a), jNappe, P('harpe', 0.34, 50, '0 . 2 3 . 2')] },
    B2: { ch: J.cb, p: [M('flute', 0.6, J.b), jHarpe, jNappe, jBasse, D('grelot', 0.2, '. . 3 . 4 .')] },
    A5: { ch: J.ca2, p: [M('flute', 0.6, J.a2), M('vielle', 0.3, J.a2, -1), jHarpe, jNappe, jBasse, jLuth] },
  },
};

// ---- Campagne, nuit : lent, la éolien
const N = {
  a: 'A4:2 C5:2 E5:4 | D5:2 C5:2 A4:4 | G4:2 C5:2 E5:3 D5:1 | D5:6 B4:2 | C5:2 E5:2 A5:4 | A5:2 F5:2 C5:4 | B4:3 C5:1 B4:2 G4:2 | A4:8',
  b: 'F5:3 E5:1 D5:4 | E5:3 C5:1 A4:4 | A4:2 C5:2 F5:4 | E5:4 G5:4 | F5:2 E5:2 D5:2 A4:2 | C5:4 E5:4 | E5:2 B4:2 G4:4 | A4:8',
  ca: 'Am F C G Am F Em Am', cb: 'Dm Am F C Dm Am Em Am',
};
const nHarpe = P('harpe', 0.6, 45, '0 . 2 . 3 . 4 .'), nNappe = P('cordes', 0.3, 52, '0+1+2 - - -');
const nuit: Morceau = {
  bpm: 60, temps: 4, vol: 0.9, ordre: ['A', 'S', 'B', 'S2', 'A2', 'S'], entree: 'I',
  sections: {
    I: { ch: 'Am F', p: [nHarpe, nNappe] },
    A: { ch: N.ca, p: [M('flute', 0.5, N.a), nHarpe, nNappe] },
    S: { ch: 'Am F C G', p: [P('harpe', 0.36, 45, '0 . 2 . . 3 . .'), nNappe] },
    B: { ch: N.cb, p: [M('hautbois', 0.34, N.b), nHarpe, nNappe, P('basse', 0.4, 33, '0 . . .', true)] },
    S2: { ch: 'F C Dm Am', p: [nNappe, M('cloche', 0.24, '-:4 A5:4 | -:4 G5:4 | -:4 F5:4 | E5:8', 0, 3)] },
    A2: { ch: N.ca, p: [M('harpe', 0.85, N.a), nNappe, P('harpe', 0.3, 45, '0 . . . 2 . . .')] },
  },
};

// ---- Villes : danse de place, fa majeur ; la nuit, le même air au ralenti, sans percussion
const V = {
  a: 'C5:2 F5:2 G5:1 A5:3 | G5:2 E5:1 F5:1 G5:2 C5:2 | A5:2 F5:1 G5:1 A5:2 D5:2 | Bb5:3 A5:1 G5:2 F5:2 | C5:2 F5:2 G5:1 A5:3 | G5:2 C6:2 Bb5:1 A5:1 G5:2 | E5:1 F5:1 E5:1 D5:1 E5:2 G5:2 | F5:6 -:2',
  b: 'D5:2 F5:2 Bb5:3 A5:1 | A5:2 F5:2 C5:4 | D5:2 G5:2 Bb5:2 A5:1 G5:1 | G5:2 E5:2 C5:4 | F5:1 G5:1 F5:1 D5:1 Bb4:2 D5:2 | C5:2 A4:2 C5:2 F5:2 | G5:2 F5:1 D5:1 E5:2 C5:2 | F5:6 -:2',
  c: 'D5:2 A4:2 D5:2 E5:1 F5:1 | E5:3 C5:1 A4:4 | D5:2 Bb4:2 D5:1 F5:1 D5:2 | C5:6 A4:2 | A5:2 F5:2 D5:2 F5:2 | E5:2 C5:2 E5:3 D5:1 | D5:2 F5:2 Bb5:2 A5:1 G5:1 | G5:4 E5:4',
  ca: 'F C Dm Bb F C C F', cb: 'Bb F Gm C Bb F C F', cc: 'Dm Am Bb F Dm Am Bb C',
};
const vLuth = P('luth', 0.62, 53, '0 2 1 3 0 2 1 3'), vBasse = P('basse', 0.6, 36, '0 . 2 .', true), vNappe = P('cordes', 0.22, 55, '0+1+2 - - -'), vTamb = D('tambourin', 0.5, '7 . 3 4 6 . 4 3'), vGrelot = D('grelot', 0.22, '. . 5 . . . 5 3'), vGrave = D('grave', 0.24, '6 . . . 4 . . .');
const ville: Morceau = {
  bpm: 104, temps: 4, vol: 0.85, ordre: ['A', 'A2', 'B', 'R', 'C', 'A3', 'B2', 'R2'], entree: 'I',
  sections: {
    I: { ch: 'F C F C', p: [vLuth, { ...vTamb, v: 0.32 }] },
    A: { ch: V.ca, p: [M('hautbois', 0.44, V.a), vLuth, vBasse, vTamb] },
    A2: { ch: V.ca, p: [M('vielle', 0.5, V.a), M('flute', 0.26, V.a, 1), vLuth, vBasse, vTamb, vGrelot, vNappe] },
    B: { ch: V.cb, p: [M('flute', 0.6, V.b), vLuth, vBasse, vTamb, vGrelot, vNappe] },
    R: { ch: 'F Bb F C', p: [vLuth, vBasse, { ...vTamb, v: 0.34 }] },
    C: { ch: V.cc, p: [M('luth', 0.85, V.c), P('harpe', 0.3, 50, '0 . 2 . 1 . 3 .'), vNappe, P('basse', 0.45, 36, '0 . . .', true)] },
    A3: { ch: V.ca, p: [M('hautbois', 0.4, V.a), M('vielle', 0.3, V.a, -1), vLuth, vBasse, vTamb, vGrelot, vGrave, vNappe] },
    B2: { ch: V.cb, p: [M('vielle', 0.5, V.b), M('flute', 0.24, V.b, 1), vLuth, vBasse, vTamb, vGrelot, vGrave, vNappe] },
    R2: { ch: 'F Bb F C F Bb F C', p: [P('harpe', 0.42, 53, '0 . 2 . 1 . 3 .'), vNappe] },
  },
};
const vnHarpe = P('harpe', 0.6, 48, '0 . 2 . 3 . 2 .'), vnNappe = P('cordes', 0.28, 53, '0+1+2 - - -');
const villeNuit: Morceau = {
  bpm: 66, temps: 4, vol: 0.9, ordre: ['A', 'S', 'C', 'B', 'S'], entree: 'I',
  sections: {
    I: { ch: 'F C', p: [vnHarpe, vnNappe] },
    A: { ch: V.ca, p: [M('flute', 0.48, V.a), vnHarpe, vnNappe] },
    S: { ch: 'F Bb F C', p: [{ ...vnHarpe, v: 0.34 }, vnNappe] },
    C: { ch: V.cc, p: [M('luth', 0.7, V.c), vnHarpe, vnNappe] },
    B: { ch: V.cb, p: [M('vielle', 0.34, V.b, -1), vnHarpe, vnNappe, P('basse', 0.4, 36, '0 . . .', true)] },
  },
};

// ---- Grottes : mi phrygien, presque vide, des notes qui se répondent dans le noir
const gNappe = P('choeur', 0.2, 47, '0+1+2 - - -'), gFond = P('cordes', 0.26, 28, '0 - - -', true);
const grotte: Morceau = {
  bpm: 54, temps: 4, vol: 1, ordre: ['A', 'S', 'B', 'S2'], entree: 'I',
  sections: {
    I: { ch: 'Em F', p: [gFond, gNappe] },
    A: { ch: 'Em F Em Em Am F Em Em', p: [M('pierre', 0.6, 'B4:2 E5:2 G5:4 | -:2 A5:2 F5:4 | -:2 G5:2 E5:4 | -:4 B4:4 | C5:2 E5:2 A5:4 | -:2 A5:2 F5:2 C5:2 | E5:4 G5:2 D5:2 | E5:8', 0, 3), gFond, gNappe] },
    S: { ch: 'Em F Em Dm', p: [gFond, gNappe, D('grave', 0.4, '4 . . . . . . 2'), M('cloche', 0.22, '-:8 | -:4 C6:4 | -:8 | -:2 A5:6', 0, 3)] },
    B: { ch: 'Am Em F Em Dm Am F Em', p: [M('flute', 0.5, 'E5:6 C5:2 | B4:8 | A4:4 C5:4 | B4:6 G4:2 | A4:4 D5:4 | E5:6 C5:2 | C5:4 A4:4 | B4:8'), P('harpe', 0.34, 40, '0 . . 2 . . 3 .'), gFond, gNappe] },
    S2: { ch: 'Em Em F Em', p: [gFond, M('pierre', 0.42, '-:4 E5:4 | -:8 | -:2 F5:6 | -:4 B4:4', 0, 3)] },
  },
};

// ---- Donjons : ré mineur, orgue et choeur, pas lent et régulier
const O = {
  a: 'D4:4 F4:2 E4:2 | D4:6 A3:2 | Bb3:2 D4:2 F4:4 | E4:4 C#4:4 | D4:2 F4:2 A4:4 | Bb4:3 A4:1 G4:4 | A4:2 G4:2 E4:2 C#4:2 | D4:8',
  b: 'D5:6 C5:2 | C5:4 A4:4 | Bb4:4 D5:4 | A4:6 F4:2 | Bb4:2 C5:2 D5:4 | Eb5:4 Bb4:4 | C#5:4 E5:4 | D5:8',
  ca: 'Dm Dm Bb A Dm Gm A Dm', cb: 'Bb F Gm Dm Bb Eb A Dm',
};
const oOrgue = P('orgue', 0.3, 50, '0+1+2 - - -'), oPedale = P('orgue', 0.4, 26, '0 - - -', true), oPas = P('basse', 0.62, 33, '0 . 2 . 0 . 2 .', true), oTimb = D('grave', 0.5, '6 . . . 4 . . 2');
const donjon: Morceau = {
  bpm: 66, temps: 4, vol: 0.9, ordre: ['A', 'B', 'S', 'A2', 'B2', 'S2'], entree: 'I',
  sections: {
    I: { ch: 'Dm Dm', p: [oPedale, oPas, M('cloche', 0.34, 'D5:8 | -:8')] },
    A: { ch: O.ca, p: [M('vielle', 0.56, O.a), oOrgue, oPas] },
    B: { ch: O.cb, p: [M('choeur', 0.62, O.b), oOrgue, oPedale, oTimb] },
    S: { ch: 'Dm Dm Eb Dm', p: [oPas, oTimb, P('harpe', 0.4, 50, '0 1 2 3 2 1 0 .'), M('cloche', 0.3, 'D5:8 | -:8 | Bb5:8 | A5:8')] },
    A2: { ch: O.ca, p: [M('choeur', 0.5, O.a, 1), M('vielle', 0.4, O.a), oOrgue, oPedale, oPas, oTimb] },
    B2: { ch: O.cb, p: [M('hautbois', 0.34, O.b), P('harpe', 0.42, 50, '0 1 2 3 2 1 2 1'), P('cordes', 0.28, 50, '0+1+2 - - -'), oPas] },
    S2: { ch: 'Dm Eb Dm A', p: [oPedale, oPas, P('choeur', 0.3, 50, '0+1+2 - - -')] },
  },
};

// ---- Combat en campagne : reprend l'appel de l'air de jour, en ré dorien et en binaire
const C = {
  a: 'A4:2 D5:3 E5:1 F5:2 | E5:3 D5:1 C5:4 | D5:2 B4:2 D5:2 G5:2 | F5:2 E5:1 D5:5 | A4:2 D5:3 E5:1 F5:2 | A5:3 G5:1 F5:2 C5:2 | G5:2 E5:2 C5:2 E5:2 | A5:4 E5:4',
  b: 'C5:2 F5:2 A5:3 G5:1 | G5:4 E5:2 G5:2 | F5:3 E5:1 D5:2 F5:2 | E5:6 C5:2 | A5:2 F5:2 C6:3 A5:1 | G5:2 A5:1 G5:1 E5:4 | D5:2 G5:2 B5:3 A5:1 | A5:4 C#6:4',
  ca: 'Dm C G Dm Dm F C Am', cb: 'F C Dm Am F C G A',
};
const cArchet = P('archet', 0.46, 50, '0 0 2 0 1 0 2 1'), cBasse = P('archet', 0.62, 33, '0 . 0 0 . 0 2 .', true), cTamb = D('tambourin', 0.5, '. . 5 . . 3 6 .'), cGrave = D('grave', 0.66, '8 . . 5 . . 6 .'), cCordes = P('cordes', 0.3, 53, '0+1+2 - - -'), cElan = D('cymbale', 0.4, '. . . . . . . 5'), cGrelot = D('grelot', 0.2, '4 2 5 2 4 2 5 3');
const combat: Morceau = {
  bpm: 144, temps: 4, vol: 0.95, ordre: ['A', 'A2', 'B', 'P', 'A3', 'B2', 'P2'], entree: 'I', fin: 'Dm',
  sections: {
    I: { ch: 'Dm Dm', p: [cArchet, cBasse, { ...cGrave, v: 0.5 }] },
    A: { ch: C.ca, p: [M('cor', 0.6, C.a, -1), cArchet, cBasse, cGrave, cTamb] },
    A2: { ch: C.ca, p: [M('vielle', 0.52, C.a), M('cor', 0.36, C.a, -1), cArchet, cBasse, cGrave, cTamb, cGrelot] },
    B: { ch: C.cb, p: [M('vielle', 0.54, C.b), cCordes, cArchet, cBasse, cGrave, cTamb, cGrelot] },
    P: { ch: 'Dm Dm C Dm', p: [cArchet, cBasse, cGrave, cTamb, cElan] },
    A3: { ch: C.ca, p: [M('flute', 0.5, C.a), cCordes, cArchet, cBasse, cTamb, cGrave] },
    B2: { ch: C.cb, p: [M('cor', 0.56, C.b, -1), M('vielle', 0.36, C.b), cCordes, cArchet, cBasse, cGrave, cTamb, cGrelot] },
    P2: { ch: 'Dm C G Dm Dm C G A', p: [cArchet, cBasse, cGrave, { ...cCordes, v: 0.36 }] },
  },
};

// ---- Combat en grotte ou en donjon : même élan, appui 3 + 3 + 2, choeur et harmonie du donjon
const X = {
  a: 'D4:3 F4:3 E4:2 | D4:3 A4:3 F4:2 | G4:3 Bb4:3 G4:2 | A4:6 F4:2 | D5:3 Bb4:3 F4:2 | G4:3 Bb4:3 D5:2 | C#5:3 E5:3 C#5:2 | A4:8',
  b: 'D5:8 | F5:6 D5:2 | D5:4 Bb4:4 | C#5:6 A4:2 | D5:4 F5:4 | F5:4 D5:4 | Eb5:4 G5:4 | E5:4 C#5:4',
  ca: 'Dm Dm Eb Dm Bb Gm A A', cb: 'Dm Bb Gm A Dm Bb Eb A',
};
const xArchet = P('archet', 0.46, 50, '0 1 2 0 1 2 0 1'), xBasse = P('archet', 0.66, 26, '0 . . 0 . . 0 0', true), xGrave = D('grave', 0.74, '9 . . 6 . . 7 .'), xTamb = D('tambourin', 0.42, '. 2 3 . 2 3 . 4'), xOrgue = P('orgue', 0.24, 50, '0+1+2 - - -');
const combatSombre: Morceau = {
  bpm: 132, temps: 4, vol: 0.85, ordre: ['A', 'B', 'P', 'A2', 'B2', 'P'], entree: 'I', fin: 'Dm',
  sections: {
    I: { ch: 'Dm Dm', p: [xBasse, xArchet, { ...xGrave, v: 0.55 }] },
    A: { ch: X.ca, p: [M('cor', 0.62, X.a), xArchet, xBasse, xGrave, xTamb] },
    B: { ch: X.cb, p: [M('choeur', 0.62, X.b), xOrgue, xArchet, xBasse, xGrave, xTamb] },
    P: { ch: 'Dm Eb Dm A', p: [xBasse, xArchet, xGrave, M('cloche', 0.36, 'D5:8 | Bb4:8 | D5:8 | C#5:8')] },
    A2: { ch: X.ca, p: [M('cor', 0.56, X.a), M('vielle', 0.38, X.a, 1), xOrgue, xArchet, xBasse, xGrave, xTamb] },
    B2: { ch: X.cb, p: [M('vielle', 0.46, X.b), M('choeur', 0.4, X.b, -1), xArchet, xBasse, xGrave, xTamb, cElan] },
  },
};

// ---- Arène : ré mineur, galop de cordes graves, gros tambours et cuivres. L'entrée dure les trois secondes de l'annonce : le thème tombe avec les premiers adversaires
const Z = {
  a: 'D5:3 A4:1 D5:2 F5:2 | E5:1 F5:1 E5:1 D5:1 A4:4 | Bb4:3 D5:1 F5:2 D5:2 | E5:3 D5:1 C5:4 | D5:3 A4:1 D5:2 F5:2 | A5:3 G5:1 F5:2 C5:2 | Bb5:2 A5:1 G5:1 D5:2 G5:2 | A5:2 G5:1 E5:1 C#5:4',
  b: 'F5:6 D5:2 | G5:6 E5:2 | A5:3 F5:1 D5:2 A5:2 | A5:6 F5:2 | Bb5:3 A5:1 G5:2 D5:2 | F5:3 G5:1 F5:2 D5:2 | G5:3 F5:1 Eb5:2 G5:2 | E5:4 C#5:4',
  ca: 'Dm Dm Bb C Dm F Gm A', cb: 'Bb C Dm Dm Gm Bb Eb A',
};
const zGalop = P('archet', 0.72, 38, '0 . 0 0 0 . 0 0 0 . 0 0 2 . 1 .', true), zBasse = P('basse', 0.8, 26, '0 . 0 0 . 0 0 .', true), zArchet = P('archet', 0.4, 62, '0 2 1 2 0 2 1 2 0 2 1 2 0 2 1 2'), zCordes = P('cordes', 0.26, 53, '0+1+2 - - -');
const zTaiko = D('taiko', 0.85, '9 . . 6 . . 8 . . 6 8 . . . 5 6'), zCaisse = D('caisse', 0.6, '. . . . 8 . . 2 . . . . 9 . . 3'), zGrelot = D('grelot', 0.26, '5 3 5 3 5 3 5 3'), zFrappe = P('cuivres', 0.5, 50, '0+1+2 . . 0+1+2 . . 0+1+2 .');
const zRoule = D('taiko', 0.8, '9 . 5 5 8 . 5 5 9 5 6 6 8 7 8 9'), zAppel = D('cymbale', 0.6, '8 . . . . . . .');
const arene: Morceau = {
  bpm: 168, temps: 4, vol: 0.72, ordre: ['A', 'A2', 'B', 'P', 'A3', 'B2', 'P2'], entree: 'I', fin: 'Dm', annonce: true,
  sections: {
    I: { ch: 'Dm A', p: [zRoule, zGalop, D('caisse', 0.4, '. . . . 5 . . . 6 . 6 . 7 7 8 9')] },
    A: { ch: Z.ca, p: [M('cuivres', 0.72, Z.a, -1), zGalop, zBasse, zTaiko, zCaisse, zGrelot] },
    A2: { ch: Z.ca, p: [M('cuivres', 0.66, Z.a, -1), M('vielle', 0.5, Z.a), zArchet, zGalop, zBasse, zTaiko, zCaisse, zGrelot] },
    B: { ch: Z.cb, p: [M('vielle', 0.56, Z.b), M('choeur', 0.42, Z.b, -1), zFrappe, zGalop, zBasse, zTaiko, zCaisse, zGrelot] },
    P: { ch: 'Dm Dm Eb A', p: [zFrappe, zRoule, zCaisse, zBasse, zAppel] },
    A3: { ch: Z.ca, p: [M('cor', 0.6, Z.a, -1), M('cuivres', 0.5, Z.a, -1), M('hautbois', 0.34, Z.a), zCordes, zArchet, zGalop, zBasse, zTaiko, zCaisse, zGrelot] },
    B2: { ch: Z.cb, p: [M('cuivres', 0.66, Z.b, -1), M('vielle', 0.44, Z.b), zCordes, zArchet, zGalop, zBasse, zTaiko, zCaisse, zGrelot] },
    P2: { ch: 'Dm C Bb A', p: [zFrappe, zGalop, zTaiko, zCaisse, zBasse, zAppel] },
  },
};
export const MORCEAUX: Record<Piste, Morceau> = { jour, nuit, ville, villeNuit, grotte, donjon, combat, combatSombre, arene };

// ---- lecture
const NOTES: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }, ALT: Record<string, number> = { '': 0, '#': 1, b: -1 };
/** Do central = C4 = 60. */
export function midi(n: string): number { const m = /^([A-G])([#b]?)(\d)$/.exec(n); if (!m) throw new Error(`note illisible : ${n}`); return (+m[3] + 1) * 12 + NOTES[m[1]] + ALT[m[2]]; }
/** Les trois notes d'un accord, de 0 à 11, fondamentale en tête. */
export function accord(c: string): number[] { const m = /^([A-G])([#b]?)(m?)$/.exec(c); if (!m) throw new Error(`accord illisible : ${c}`); const r = (NOTES[m[1]] + ALT[m[2]] + 12) % 12; return [r, (r + (m[3] ? 3 : 4)) % 12, (r + 7) % 12]; }
export interface Note { t: number /* en croches */; d: number; m: number }
export const melodie = (s: string): Note[][] => s.split('|').map(b => { let t = 0; const out: Note[] = []; for (const k of b.trim().split(/\s+/)) { const [n, d] = k.split(':'); if (!(+d > 0)) throw new Error(`durée illisible : ${k}`); if (n !== '-') out.push({ t, d: +d, m: midi(n) }); t += +d; } return out; });
/** Note n° k de l'accord, empilée depuis `base`. `fond` : la première est la fondamentale. */
export function degre(c: number[], k: number, base: number, fond = false): number { const low = c.map(p => base + (((p - base) % 12) + 12) % 12); if (fond) { for (let i = 1; i < 3; i++) while (low[i] < low[0]) low[i] += 12; } else low.sort((a, b) => a - b); return low[k % 3] + 12 * Math.floor(k / 3); }
