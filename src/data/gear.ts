/**
 * Armures en trois types (tissu, cuir, plaque), boucliers en trois formes, outils : complète items.ts sur dix paliers.
 * Chaque type demande son attribut : Intelligence, Dextérité ou Force. Les pièces déjà décrites gardent leurs valeurs.
 */
import { GEAR_LEVEL, TIERS_N } from '../core/types';
import type { AttrKey, EquipSlot, IconShape, ItemDef, RecipeDef, StationId, ProfId, StatMods, ToolKind } from '../core/types';
import { costs } from './util';
import { HAUT, METAL } from './weapons';

const REQ = GEAR_LEVEL, ATT = [0, 5, 8, 13, 16, 23, 31, 40, 49, 58], AK = [0.35, 0.6, 1, 1.55, 2, 2.75, 3.6, 4.5, 5.4, 6.4], VAL = [8, 34, 90, 230, 360, 880, 1850, 3300, 5400, 8700], LV = [0, 3, 7, 12, 15, 19, 24, 26, 28, 30], TM = [7, 10, 14, 20, 26, 34, 44, 52, 60, 68], XP = [9, 15, 28, 50, 80, 160, 300, 450, 640, 850];
type Slot = 'tete' | 'torse' | 'jambes' | 'pieds'; const SLOTS: Slot[] = ['tete', 'torse', 'jambes', 'pieds'], PART: Record<Slot, number> = { tete: 0.45, torse: 1, jambes: 0.67, pieds: 0.34 };
const r1 = (v: number) => Math.round(v * 10) / 10;
interface Kit { id: string; attr: AttrKey; armor: number; weight: number; names: Record<Slot, [string, boolean /* pluriel */]>; shapes: Record<Slot, IconShape>; mats: string[]; colors: string[]; have: Partial<Record<Slot, (string | undefined)[]>>; mods(t: number, k: number): StatMods; ing(t: number, n: number): string; station(t: number): StationId; prof: (t: number) => ProfId; say: string }
const KITS: Kit[] = [
  { id: 'tissu', attr: 'int', armor: 12, weight: 0.8, names: { tete: ['Capuche', false], torse: ['Robe', false], jambes: ['Braies', true], pieds: ['Chaussons', true] }, shapes: { tete: 'hood', torse: 'robe', jambes: 'legs', pieds: 'boots' },
    mats: ['de toile', 'de lin', 'de lettré', 'de soie', "au fil d'argent", 'runique', 'des anciens', ...HAUT.mat], colors: ['#b6a884', '#8fa0b8', '#4a4f8c', '#6d3f96', '#8e97b0', '#3f55a8', '#8a6a2a', ...HAUT.color], have: { tete: ['capuche_toile', , 'chaperon_lettre'], torse: ['tunique_toile', , 'robe_lettre', 'robe_brodee'], jambes: ['braies_toile'], pieds: ['sabots'] },
    mods: (t, k) => ({ int: Math.round(k * t * 1.6), spellPct: r1(k * (1 + t * 2.4)), manaMax: Math.round(k * (6 + t * 9)), ...(t > 2 ? { manaRegen: r1(k * t * 0.22) } : {}), warmth: Math.round(3 + k * 5) }),
    ing: (t, n) => [`toile:${n}`, `toile:${n + 1} fibre:4`, `toile:${n + 2} fleur_lune:${n}`, `etoffe:${n} soie:${n}`, `etoffe:${n + 1} lingot_argent:1 essence:2`, `etoffe:${n + 2} eclat_rune:${n + 1} essence:4`, `etoffe:${n + 3} lingot_ancien:${Math.ceil(n / 2)} essence:6`][t] ?? `etoffe:${n + 3} ${HAUT.ingot[t - 7]}:${Math.ceil(n / 2)} essence:${t}`, station: () => 'metier', prof: () => 'couture', say: 'Léger, plein de poches, et cousu avec des intentions.' },
  { id: 'cuir', attr: 'dex', armor: 23, weight: 2.6, names: { tete: ['Coiffe', false], torse: ['Veste', false], jambes: ['Jambières', true], pieds: ['Bottes', true] }, shapes: { tete: 'helmet', torse: 'chest', jambes: 'legs', pieds: 'boots' },
    mats: ['de peau', 'de cuir', 'de cuir bouilli', 'à clous', "d'écailles", 'runique', 'des anciens', ...HAUT.mat], colors: ['#a47b55', '#8b5a33', '#5a3820', '#6b4a3a', '#4a7a6a', '#4a5a9a', '#9a7a3a', ...HAUT.color], have: { tete: [, 'coiffe_cuir'], torse: ['gilet_peau', 'veste_cuir'], jambes: [, 'jambieres_cuir'], pieds: [, 'bottes_cuir'] },
    mods: (t, k) => ({ dex: Math.round(k * t * 1.6), dodgePct: r1(k * (0.6 + t * 0.7)), staMax: Math.round(k * (3 + t * 4)), ...(t > 2 ? { critPct: r1(k * t * 0.6), moveSpeedPct: r1(k * t * 0.4) } : {}), warmth: Math.round(2 + k * 5) }),
    ing: (t, n) => [`peau:${n + 1} fibre:3`, `cuir:${n} fibre:3`, `cuir_bouilli:${n} cuir:1`, `cuir_bouilli:${n} clous:12 lingot_acier:1`, `cuir_bouilli:${n} ecaille:${n + 1} lingot_argent:1`, `cuir_bouilli:${n + 1} eclat_rune:${n + 1} ecaille:${n}`, `cuir_bouilli:${n + 2} lingot_ancien:${Math.ceil(n / 2)} ecaille:${n + 2}`][t] ?? `cuir_bouilli:${n + 2} ${HAUT.ingot[t - 7]}:${Math.ceil(n / 2)} ecaille:${n + 2}`, station: t => (t ? 'tannerie' : 'main'), prof: () => 'couture', say: 'Assez souple pour fuir, assez dur pour revenir.' },
  { id: 'plaque', attr: 'str', armor: 36, weight: 8, names: { tete: ['Casque', false], torse: ['Cuirasse', false], jambes: ['Chausses', true], pieds: ['Bottes ferrées', true] }, shapes: { tete: 'helmet', torse: 'chest', jambes: 'legs', pieds: 'boots' },
    mats: ['', 'de cuivre', 'de fer', "d'acier", "d'argent", 'runique', 'des anciens', ...HAUT.mat], colors: METAL, have: { tete: ['', , 'casque_fer', 'heaume_acier'], torse: ['', , 'cotte_mailles', 'plastron_acier'], jambes: ['', , 'chausses_mailles', 'greves_acier'], pieds: ['', , 'bottes_fer', 'solerets_acier'] },
    mods: (t, k) => ({ vit: Math.round(k * t * 1.6), hpMax: Math.round(k * t * 7), ...(t > 3 ? { resFeu: Math.round(k * t * 2) } : {}), warmth: 1 }),
    ing: (t, n) => ['', `lingot_cuivre:${n + 1} cuir:1`, `lingot_fer:${n + 1} cuir:1`, `lingot_acier:${n} cuir_bouilli:1`, `lingot_argent:${n} lingot_acier:2 essence:2`, `lingot_runique:${n} cuir_bouilli:2`, `lingot_ancien:${n} cuir_bouilli:3`][t] ?? `${HAUT.ingot[t - 7]}:${n} cuir_bouilli:4`, station: () => 'forge', prof: () => 'forge', say: 'Lourd à porter, plus lourd à regretter.' },
];
/** Armure d'une pièce ; le cuivre est relevé pour rester nettement au-dessus du cuir du même palier. */
const armorOf = (k: Kit, t: number, q: number) => Math.round(k.armor * (k.id === 'plaque' && t === 1 ? 0.8 : AK[t]) * q);
const N: Record<Slot, number> = { tete: 2, torse: 5, jambes: 4, pieds: 2 }, form = (t: number) => (t < 3 ? 0 : t < 5 ? 1 : 2) as 0 | 1 | 2;
const TOOLS: Record<ToolKind, { name: string; shape: IconShape; metal: number; has: number[] /* puissances déjà décrites */ }> = {
  hache: { name: 'Hache', shape: 'axe', metal: 3, has: [1, 2, 3, 4] }, pioche: { name: 'Pioche', shape: 'pickaxe', metal: 3, has: [1, 2, 3, 4] }, faucille: { name: 'Faucille', shape: 'sickle', metal: 2, has: [1, 3] }, marteau: { name: 'Marteau', shape: 'hammer', metal: 2, has: [1, 3] },
  houe: { name: 'Houe', shape: 'hoe', metal: 2, has: [1, 3] }, canne: { name: 'Canne à pêche', shape: 'fishingrod', metal: 1, has: [1] }, couteau: { name: 'Couteau', shape: 'knife', metal: 1, has: [1, 3] },
};
/** Outils : puissance 1 à 10. Le fer et au-delà demandent niveau et Force (Dextérité pour la canne). */
export const toolReq = (kind: ToolKind, power: number): ItemDef['req'] | undefined => power < 3 ? undefined : { level: [4, 9, 12, 19, 29, 39, 49, 59][power - 3], attr: { [kind === 'canne' || kind === 'couteau' ? 'dex' : 'str']: [7, 9, 11, 15, 20, 25, 30, 35][power - 3] } };

/** Pièces écrites à la main : elles gardent leur nom et leurs particularités, mais jamais moins que la base de leur lignée. */
export function alignGear(items: Record<string, ItemDef>) {
  for (const k of KITS) for (const s of SLOTS) k.have[s]?.forEach((id, t) => { const e = id ? items[id]?.equip : undefined; if (!e) return; const q = PART[s], b: StatMods = clean({ armor: armorOf(k, t, q), ...k.mods(t, q) }); for (const m in b) if (m !== 'warmth') e.mods[m as 'str'] = Math.max(e.mods[m as 'str'] ?? 0, b[m as 'str']!); if (t && !e.reqAttr) e.reqAttr = { [k.attr]: ATT[t] }; });
}
const clean = (m: StatMods): StatMods => Object.fromEntries(Object.entries(m).filter(e => e[1])) as StatMods;
/** Bijoux : cinq pierres, une par attribut, sur les paliers 2 à 6. */
const GEMS: { id: string; name: string; color: string; attr: AttrKey; ring(t: number): StatMods; neck(t: number): StatMods }[] = [
  { id: 'rubis', name: 'au rubis', color: '#c2323a', attr: 'str', ring: t => ({ meleePct: 1 + t }), neck: t => ({ dmgPct: 1 + t * 0.7 }) }, { id: 'emeraude', name: "à l'émeraude", color: '#3f9a5a', attr: 'dex', ring: t => ({ critPct: 0.5 + t * 0.6 }), neck: t => ({ dodgePct: 0.5 + t * 0.5 }) },
  { id: 'saphir', name: 'au saphir', color: '#3f62c0', attr: 'int', ring: t => ({ spellPct: 1 + t }), neck: t => ({ manaMax: 6 + t * 7 }) }, { id: 'grenat', name: 'au grenat', color: '#7a2440', attr: 'vit', ring: t => ({ hpMax: 5 + t * 7 }), neck: t => ({ hpRegen: 0.3 + t * 0.3 }) },
  { id: 'opale', name: "à l'opale", color: '#e4dcf0', attr: 'spi', ring: t => ({ manaRegen: 0.2 + t * 0.3 }), neck: t => ({ soinPct: 2 + t * 2 }) },
];
export function completeGear(have: Record<string, ItemDef>): { items: ItemDef[]; recipes: RecipeDef[] } {
  const items: ItemDef[] = [], recipes: RecipeDef[] = [], add = (d: ItemDef, ing: string, station: StationId, prof: ProfId, t: number) => { if (have[d.id]) return; items.push(d); recipes.push({ id: d.id, out: { id: d.id, qty: 1 }, in: costs(ing), station, prof, profLevel: LV[t], time: TM[t], xp: XP[t], known: true }); };
  for (const k of KITS) for (const s of SLOTS) for (let t = 0; t < TIERS_N; t++) {
    if (k.have[s]?.[t] !== undefined || (k.id === 'plaque' && !t)) continue; const [n, pl] = k.names[s], q = PART[s], mat = k.mats[t] + (pl && ['runique', 'lunaire', 'solaire'].includes(k.mats[t]) ? 's' : '');
    add({ id: `${k.id}_${s}_${t}`, name: `${n} ${mat}`.trim(), desc: k.say, cat: 'armure', icon: { shape: k.shapes[s], color: k.colors[t], form: form(t), ...(t > 4 ? { color2: ['#c9d6ff', '#fff0b8', '#e8fbff', '#fff2a0', '#f0cc4a'][t - 5] } : {}) }, stack: 1, weight: r1(k.weight * q * (0.7 + t * 0.12)), value: Math.round(VAL[t] * (0.5 + q)), tier: t,
      equip: { slot: s, mods: clean({ armor: armorOf(k, t, q), ...k.mods(t, q) }), reqLevel: REQ[t], ...(t ? { reqAttr: { [k.attr]: ATT[t] } } : {}) }, durability: 140 + t * 90 }, k.ing(t, N[s]), k.station(t), k.prof(t), t);
  }
  // boucliers : écu (base), rondache légère, pavois lourd
  for (let t = 1; t < TIERS_N; t++) for (const f of [0, 1, 2] as const) {
    if (f === 0 && t < 5) continue; const nm = [['Écu', 'Rondelle', 'Pavois'][f], ['', 'de cuivre', 'de fer', "d'acier", "d'argent", 'runique', 'des anciens', ...HAUT.mat][t]].join(' '), kA = [1, 0.7, 1.35][f];
    const d: ItemDef = { id: `bouclier_${['ecu', 'rond', 'pavois'][f]}_${t}`, name: nm, desc: ["De la place pour des armoiries, et pour les coups.", 'Rond, vif, il va chercher le coup au lieu de l\'attendre.', "Un pan de mur avec une poignée. On ne court pas avec, on n'en a pas besoin."][f], cat: 'bouclier', icon: { shape: 'shield', color: METAL[t], color2: ['#8a2f2c', '#8a6238', '#2f4a6a'][f], form: f }, stack: 1, weight: r1([5, 3, 9][f] * (0.8 + t * 0.08)), value: Math.round(VAL[t] * kA), tier: t,
      equip: { slot: 'bouclier', mods: { armor: Math.round(20 * AK[t] * kA), blockPct: Math.round((10 + t * 3.4) * [1, 0.75, 1.3][f]), ...(f === 1 ? { dodgePct: r1(1 + t * 0.5), atkSpeedPct: t } : f === 2 ? { moveSpeedPct: -4, epines: 2 + t * 2 } : t > 4 ? { hpMax: t * 9 } : {}) }, reqLevel: REQ[t], reqAttr: f === 1 ? { dex: ATT[t] } : { str: ATT[t] + (f === 2 ? 3 : 0) } }, durability: 160 + t * 100 };
    add(d, [`lingot_cuivre:4 planche:3`, `lingot_fer:4 planche:4 clous:6`, `lingot_acier:4 bois_dur:2`, `lingot_argent:4 lingot_acier:2 essence:2`, `lingot_runique:4 bois_dur:2`, `lingot_ancien:4 bois_dur:3`][t - 1] ?? `${HAUT.ingot[t - 7]}:4 bois_dur:3`, 'forge', 'forge', t);
  }
  const JM = ['', '', 'de fer', "d'acier", "d'argent", 'runique', 'des anciens', ...HAUT.mat], ING = ['', '', 'lingot_fer:1 gemme:1', 'lingot_acier:1 gemme:1', 'lingot_argent:1 gemme:2', 'lingot_runique:1 gemme:2', 'lingot_ancien:1 gemme:3', ...HAUT.ingot.map(i => `${i}:1 gemme:3`)];
  for (const z of GEMS) for (const slot of ['anneau', 'amulette'] as const) for (let t = 2; t < TIERS_N; t++) {
    const n = slot === 'anneau' ? 'Anneau' : 'Amulette', x = slot === 'anneau' ? z.ring(t) : z.neck(t); for (const k in x) x[k as 'str'] = r1(x[k as 'str']!);
    add({ id: `${slot}_${z.id}_${t}`, name: `${n} ${JM[t]} ${z.name}`, desc: slot === 'anneau' ? 'La pierre tient chaud au doigt quand on a raison.' : 'On la porte sous la chemise, et on n\'en parle pas.', cat: 'bijou', icon: { shape: slot === 'anneau' ? 'ring' : 'amulet', color: METAL[t], color2: z.color }, stack: 1, weight: slot === 'anneau' ? 0.05 : 0.1, value: Math.round(VAL[t] * 0.8), tier: t, equip: { slot, mods: { [z.attr]: Math.round(1 + t * 1.3), ...x }, reqLevel: REQ[t] } }, ING[t], 'forge', 'forge', t);
  }
  const TM2 = ['', 'de cuivre', 'de fer', "d'acier", "d'argent", 'runique', 'des anciens', ...HAUT.mat];
  for (const kind of Object.keys(TOOLS) as ToolKind[]) for (let p = 2; p <= TIERS_N; p++) {
    const o = TOOLS[kind]; if (o.has.includes(p)) continue; const t = p - 1, wood = kind === 'canne';
    const d: ItemDef = { id: `${kind}_p${p}`, name: `${o.name} ${TM2[t]}`, desc: p > 5 ? 'Il travaille presque tout seul. Presque.' : 'Bon outil, bon ouvrage, mauvais dos.', cat: 'outil', icon: { shape: o.shape, color: METAL[t], color2: '#7a5230', form: form(t) }, stack: 1, weight: r1(1 + o.metal * 0.6), value: Math.round(VAL[t] * 0.75), tier: t, tool: { kind, power: p }, durability: [0, 60, 90, 160, 260, 420, 600, 800, 1000, 1250, 1500][p], ...(toolReq(kind, p) ? { req: toolReq(kind, p) } : {}) };
    add(d, [`lingot_cuivre:${o.metal} bois:1`, `lingot_fer:${o.metal} planche:1`, `lingot_acier:${o.metal} bois_dur:1`, `lingot_argent:${o.metal} bois_dur:1`, `lingot_runique:${o.metal} bois_dur:1`, `lingot_ancien:${o.metal} bois_dur:2`, ...HAUT.ingot.map(i => `${i}:${o.metal} bois_dur:2`)][t - 1] + (wood ? ' corde:2' : ''), 'forge', 'forge', t);
  }
  // sacs : sacoche (étoffe), besace (cuir), grand sac (Force : plus de cases, plus de charge, pas plus lourd)
  // allègement du contenu, en % : la besace plaque la charge au corps, le grand sac porte déjà plus ; ni qualité ni rareté ne le changent
  const ALLEGE = [(t: number) => 4 + 2 * t, (t: number) => Math.round(3 + 1.5 * t), (t: number) => 2 + t];
  const CASES = [4, 5, 6, 8, 10, 12, 14, 16, 18, 20], SM = ['de peau', 'de cuir', 'de cuir bouilli', 'à boucles', "d'écailles", 'runique', 'des anciens', ...HAUT.mat], SC = KITS[1].colors;
  for (let t = 0; t < TIERS_N; t++) for (const f of [0, 1, 2] as const) {
    if (!t && f) continue; const n = f === 2 ? 6 : 4, big = f === 2;
    add({ id: `sac_${['besace', 'sacoche', 'grand'][f]}_${t}`, name: `${['Besace', 'Sacoche', 'Grand sac'][f]} ${SM[t]}`, desc: ["Bat contre la hanche et ne pèse presque rien.", "Trois soufflets pour les fioles, un pour les secrets.", "On y mettrait un mouton. Quelqu'un l'a fait."][f], cat: 'armure', icon: { shape: 'backpack', color: SC[t], color2: t > 4 ? ['#c9d6ff', '#fff0b8', '#e8fbff', '#fff2a0', '#f0cc4a'][t - 5] : '#d8c08a', form: f }, stack: 1, weight: big ? 3 : 1.2, value: Math.round(VAL[t] * (big ? 1 : 0.75)), tier: t,
      equip: { slot: 'dos', reqLevel: REQ[t], ...(t ? { reqAttr: { [(['dex', 'int', 'str'] as const)[f]]: ATT[t] + (big ? 2 : 0) } } : {}),
        mods: clean(big ? { sac: Math.round(CASES[t] * 1.5), allegePct: ALLEGE[f](t), carry: 12 + t * 8, vit: Math.round(t * 0.7), moveSpeedPct: -2 } : f ? { sac: CASES[t], allegePct: ALLEGE[f](t), carry: 5 + t * 3, int: Math.round(t * 0.7), manaMax: 3 + t * 4 } : { sac: CASES[t], allegePct: ALLEGE[f](t), carry: 5 + t * 3, dex: Math.round(t * 0.7), staMax: 3 + t * 3, moveSpeedPct: r1(t * 0.3) }) } },
      [`peau:${n + 1} fibre:8`, `cuir:${n + 1} corde:2`, `cuir_bouilli:${n} corde:3`, `cuir_bouilli:${n + 1} lingot_acier:1 corde:3`, `cuir_bouilli:${n} ecaille:${n} lingot_argent:1`, `cuir_bouilli:${n + 1} eclat_rune:${n} corde:4`, `cuir_bouilli:${n + 2} lingot_ancien:${n / 2} corde:4`][t] ?? `cuir_bouilli:${n + 3} ${HAUT.ingot[t - 7]}:${n / 2} corde:5`, t ? 'tannerie' : 'main', 'couture', t);
  }
  return { items, recipes };
}
