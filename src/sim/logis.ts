/**
 * Intérieur du Logis : une carte à part, rattachée au personnage et non au monde. Elle le suit dans chacun de ses mondes.
 * Maison en L (aile de 60 sur 20, aile de 20 sur 20) autour d'un jardin clos. Vide à la livraison : tout ce qui se bâtit dehors se bâtit ici.
 */
import type { MapState, StructState } from '../core/types';
import { T } from '../core/types';

export const LOGIS_W = 64, LOGIS_H = 44, LOGIS_NAME = 'Logis';
/** Seuil, au bas de la petite aile : la sortie, et le point où l'on arrive. */
export const EXIT = { x: 11.5, y: 42.1 }, ENTRY = { x: 11.5, y: 41 };
/** Le seuil reste libre : sans lui, on ne pourrait ni entrer ni sortir. */
export const isDoorstep = (x: number, y: number) => x >= 10 && x <= 12 && y >= 39;
export type LogisData = { structs: StructState[]; plans: MapState['plans']; drops: MapState['drops'] };

export function makeLogis(d?: LogisData): MapState {
  const W = LOGIS_W, H = LOGIS_H, tiles = new Uint8Array(W * H).fill(T.VOID), fill = (x0: number, y0: number, x1: number, y1: number, t: number) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) tiles[y * W + x] = t; };
  fill(1, 1, 62, 42, T.HOUSEWALL); fill(2, 2, 61, 21, T.WOODFLOOR); fill(2, 22, 21, 41, T.WOODFLOOR); fill(23, 23, 61, 41, T.GRASS);
  fill(40, 22, 41, 22, T.WOODFLOOR); fill(22, 31, 22, 32, T.WOODFLOOR); // deux passages vers le jardin
  return { id: 'logis', kind: 'logis', name: LOGIS_NAME, w: W, h: H, tiles, explored: new Uint8Array(W * H).fill(1), dark: false, nodes: new Map(), creatures: [], npcs: [], villagers: [], structs: d?.structs ?? [], plans: d?.plans ?? [], drops: d?.drops ?? [], projectiles: [], places: [], decor: [], portals: [{ ...EXIT, kind: 'sortie', cave: '', floor: 0, label: 'Sortir du logis' }] };
}
