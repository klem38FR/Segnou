/** Bannière du joueur : teintes du tissu et logos au choix. La sauvegarde n'en garde que les identifiants. */
export interface BannerLook { logo: string; color: string }
/** `ink` : teinte du logo et du galon, choisie pour rester lisible sur le tissu. */
export interface BannerColor { id: string; name: string; cloth: string; ink: string }
const LAITON = '#d9ad4e', LIN = '#f0e2bc', SOMBRE = '#3a2a2e';
export const BANNER_COLORS: BannerColor[] = [
  { id: 'garance', name: 'Garance', cloth: '#a63a2e', ink: LAITON }, { id: 'rouille', name: 'Rouille', cloth: '#c0683a', ink: LIN }, { id: 'ocre', name: 'Ocre', cloth: '#d09a3c', ink: SOMBRE },
  { id: 'foret', name: 'Forêt', cloth: '#4a6b38', ink: LAITON }, { id: 'sarcelle', name: 'Sarcelle', cloth: '#2f7472', ink: LIN }, { id: 'guede', name: 'Guède', cloth: '#3f5f82', ink: LAITON },
  { id: 'prune', name: 'Prune', cloth: '#6b4470', ink: LAITON }, { id: 'rose', name: 'Rose', cloth: '#c9808a', ink: SOMBRE }, { id: 'brun', name: 'Brun', cloth: '#6a452e', ink: LAITON },
  { id: 'lin', name: 'Lin', cloth: '#e6d8b8', ink: '#8f2f28' }, { id: 'fer', name: 'Fer', cloth: '#9aa3a8', ink: SOMBRE }, { id: 'charbon', name: 'Charbon', cloth: '#38332f', ink: LAITON },
];
export const BANNER_LOGOS: { id: string; name: string }[] = [
  { id: 'etoile', name: 'Étoile' }, { id: 'soleil', name: 'Soleil' }, { id: 'lune', name: 'Lune' }, { id: 'couronne', name: 'Couronne' }, { id: 'epees', name: 'Épées croisées' }, { id: 'tour', name: 'Tour' },
  { id: 'marteau', name: 'Marteau' }, { id: 'arbre', name: 'Arbre' }, { id: 'ble', name: 'Épi de blé' }, { id: 'lys', name: 'Lys' }, { id: 'loup', name: 'Loup' }, { id: 'flamme', name: 'Flamme' },
];
export const BANNER_BASE: BannerLook = { logo: 'etoile', color: 'garance' };
export const bannerColor = (id?: string) => BANNER_COLORS.find(c => c.id === id) ?? BANNER_COLORS[0];
/** Remplace ce qui est absent ou inconnu par l'aspect d'origine. */
export function bannerLook(b: unknown): BannerLook {
  const q = (b && typeof b === 'object' ? b : {}) as Partial<BannerLook>;
  return { logo: BANNER_LOGOS.some(l => l.id === q.logo) ? q.logo! : BANNER_BASE.logo, color: BANNER_COLORS.some(c => c.id === q.color) ? q.color! : BANNER_BASE.color };
}
