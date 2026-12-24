import type { Cost } from '../core/types';
/** 'bois:3 pierre:2' -> [{id:'bois',qty:3},{id:'pierre',qty:2}] ; quantité 1 par défaut. */
export function costs(s: string): Cost[] {
  return s.trim().split(/\s+/).filter(Boolean).map(p => { const [id, q] = p.split(':'); return { id, qty: q ? Number(q) : 1 }; });
}
/** 'bois:1-3@50' -> butin de 1 à 3 à 50 % ; chance 100 % par défaut. */
export function drops(s: string): { id: string; min: number; max: number; chance: number }[] {
  return s.trim().split(/\s+/).filter(Boolean).map(p => {
    const [a, c] = p.split('@'); const [id, q = '1'] = a.split(':'); const [min, max = min] = q.split('-');
    return { id, min: Number(min), max: Number(max), chance: c ? Number(c) / 100 : 1 };
  });
}
export function byId<X extends { id: string }>(list: X[]): Record<string, X> {
  const r: Record<string, X> = {};
  for (const x of list) { if (r[x.id]) throw new Error('Identifiant en double : ' + x.id); r[x.id] = x; }
  return r;
}
