/** Facture : qualité d'artisanat choisie au moment de fabriquer, débloquée par la pratique. */
import type { AttrKey, ItemDef, StatMods } from './types';
export interface Grade { name: string; label: string; offset: number /* niveaux de pratique au-dessus de la recette */; power: number /* % dégâts et armure */; mat: number /* matériaux */ }
export const GRADES: Grade[] = [
  { name: '', label: 'Ordinaire', offset: 0, power: 0, mat: 1 }, { name: 'de bonne facture', label: 'Bonne facture', offset: 3, power: 8, mat: 1.5 },
  { name: 'de belle facture', label: 'Belle facture', offset: 6, power: 17, mat: 2 }, { name: 'de grande facture', label: 'Grande facture', offset: 10, power: 28, mat: 2.5 }, { name: 'de maître', label: 'Main de maître', offset: 15, power: 42, mat: 3 },
];
const PTS = [0, 1, 2, 3.5, 5];
/** Statistiques de base ajoutées par la facture, selon le palier de l'objet. */
export function gradeMods(d: ItemDef, grade: number, stat: AttrKey): StatMods {
  if (!grade) return {}; const n = Math.max(1, Math.round(PTS[grade] * (0.7 + d.tier * 0.35))), m: StatMods = {};
  m[d.weapon ? stat : 'vit'] = n; if (grade >= 3) m[d.weapon ? 'vit' : 'spi'] = Math.max(1, Math.round(n / 2)); if (grade >= 4) { if (d.weapon) m.critPct = 3; else m.hpMax = 8 + d.tier * 5; } return m;
}
