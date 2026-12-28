/** Bannières du joueur : un logo et une couleur chacune (`StructState.banner`), gardés seulement s'ils diffèrent de l'aspect d'origine. */
import { BANNER_BASE, BANNER_COLORS, BANNER_LOGOS, bannerLook, type BannerLook } from '../core/banner';
import type { Result, StructState } from '../core/types';
import type { Sim } from './game';

const isBanner = (g: Sim, st: StructState) => g.content.builds[st.def]?.sprite === 'banner';
export const banners = (g: Sim) => [...g.state.world.structs, ...g.state.logis.structs].filter(s => isBanner(g, s));
/** Sert aussi au chargement : une valeur inconnue rend l'aspect d'origine. */
export function applyBanner(g: Sim, st: StructState, look: unknown) {
  const l = bannerLook(look); if (isBanner(g, st) && (l.logo !== BANNER_BASE.logo || l.color !== BANNER_BASE.color)) st.banner = l; else delete st.banner;
}
export function setBanner(g: Sim, sid: number, look: Partial<BannerLook>): Result {
  const st = banners(g).find(s => s.sid === sid); if (!st) return g.fail("Ce n'est pas une bannière.");
  if (look.logo !== undefined && !BANNER_LOGOS.some(l => l.id === look.logo) || look.color !== undefined && !BANNER_COLORS.some(c => c.id === look.color)) return g.fail('Ce motif n\'existe pas.');
  applyBanner(g, st, { ...bannerLook(st.banner), ...look }); g.changed(); return { ok: true };
}
export function copyBanner(g: Sim, sid: number): Result {
  const l = banners(g), st = l.find(s => s.sid === sid); if (!st) return g.fail("Ce n'est pas une bannière.");
  for (const s of l) applyBanner(g, s, st.banner); g.changed(); return { ok: true, msg: 'Toutes tes bannières portent les mêmes couleurs.' };
}
