import type { IconSpec } from '../core/types';
export type NeedKey = 'hunger' | 'thirst' | 'warmth';
export const NEEDS: { k: NeedKey; label: string; icon: IconSpec }[] = [
  { k: 'hunger', label: 'Faim', icon: { shape: 'cookedmeat', color: '#b5673a', color2: '#efe0c2' } },
  { k: 'thirst', label: 'Soif', icon: { shape: 'waterskin', color: '#4d8fae', color2: '#6b4a2c' } },
  { k: 'warmth', label: 'Chaleur', icon: { shape: 'fire', color: '#d9582b', color2: '#f0b74a' } },
];
