/** Portée des lumières, en tuiles : la même pour le halo dessiné et pour savoir si un endroit est sombre. */
export const GLOW = 1.35;          // halo d'une construction ou d'un objet : `light` x GLOW
export const DECOR_GLOW: Record<string, number> = { torch: 5.6, candles: 3 };
export const HOUSE_GLOW = 2.4, ROOM_GLOW = 3.6, LAVA_GLOW = 2.6, CRYSTAL_GLOW = 2.4, CLUE_GLOW = 2.6, TOMBE_GLOW = 1.6;
export const FLICKER = 1.08;       // le plus large qu'atteint une flamme qui vacille
/** Lanterne du puits de mine, depuis le coin de la construction ; halo HOUSE_GLOW. */
export const LANTERNE: [number, number] = [2.0, 0.86];
