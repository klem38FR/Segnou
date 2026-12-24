import type { CropDef, SeasonId } from '../core/types';
import { byId, costs } from './util';
const K = (id: string, name: string, days: number, y: string, s: string, color: string): CropDef => ({ id, name, days, yields: costs(y), seasons: s.split(' ') as SeasonId[], color });
/** Rendement par parcelle de 2x2 pour une graine semée ; chaque récolte rend au moins une graine. */
export const crops = byId<CropDef>([
  K('ble', 'Blé', 5, 'ble:8 graine_ble:2', 'printemps ete automne', '#d9b44a'),
  K('orge', 'Orge', 4, 'orge:7 graine_orge:2', 'printemps ete automne', '#bf9d4e'),
  K('navet', 'Navets', 3, 'navet:5 graine_navet:2', 'printemps ete automne', '#c9a0b8'),
  K('chou', 'Choux', 4, 'chou:4 graine_chou:2', 'printemps automne hiver', '#7fae5b'),
  K('oignon', 'Oignons', 3, 'oignon:5 graine_oignon:2', 'printemps ete', '#c98f4a'),
  K('courge', 'Courges', 6, 'courge:4 graine_courge:2', 'ete automne', '#dd8431'),
  K('lin', 'Lin', 4, 'lin:8 graine_lin:2', 'printemps ete', '#7f9fcb'),
]);
