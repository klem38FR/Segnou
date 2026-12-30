/** Apparence du joueur : choisie à la création, refaite chez le barbier. */
import type { SpriteLook } from './types';
export const SKIN = ['#f0cfae', '#dcae84', '#b98258', '#7d5236'], HAIR = ['#2c211b', '#5d3a20', '#9a5a2b', '#c9a35a', '#8d8a85'], CLOTH = ['#8e3b2e', '#355f73', '#5f6b36', '#8a6a3a', '#5b4560', '#4a4640'];
export const LOOK_BASE: SpriteLook = { skin: SKIN[1], hair: HAIR[1], cloth: CLOTH[0], cloth2: '#3a2c20', cut: 'short', hat: 'none' };
/** Forme complète d'une apparence : les personnages d'avant le choix de la coiffure avaient les cheveux longs avec une robe. Deux apparences égales donnent le même texte JSON. */
export const fullLook = (l: SpriteLook): SpriteLook => ({ skin: l.skin, hair: l.hair, cloth: l.cloth, cloth2: l.cloth2, hat: l.hat ?? 'none', cut: l.cut ?? (l.dress ? 'long' : 'short'), ...(l.build ? { build: l.build } : {}), woman: !!l.woman, moustache: !!l.moustache, beard: !!l.beard, dress: !!l.dress });
/** Vrai si tout ce qui diffère de `from` vient des choix proposés. */
export function lookOk(l: SpriteLook, from: SpriteLook): boolean {
  const c = (k: 'skin' | 'hair' | 'cloth', a: string[]) => l[k] === from[k] || a.includes(l[k]);
  return c('skin', SKIN) && c('hair', HAIR) && c('cloth', CLOTH) && l.cloth2 === from.cloth2 && (l.hat ?? 'none') === (from.hat ?? 'none') && [undefined, 'short', 'long', 'bald'].includes(l.cut) && [undefined, 'thin', 'fat'].includes(l.build);
}
