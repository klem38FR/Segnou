import type { Content } from '../core/types';
import { costs } from './util';
export const raids: Content['raids'] = [
  { minDay: 6, name: 'Les loups descendent', enemies: costs('loup:4') },
  { minDay: 12, name: 'La taxe de Gaspard', enemies: costs('detrousseur:4 archer_brigand:2') },
  { minDay: 20, name: 'Ceux qui dorment mal', enemies: costs('squelette:5 archer_squelette:2 goule:2') },
  { minDay: 30, name: 'Le grand pillage', enemies: costs('detrousseur:5 archer_brigand:4 brute:3') },
  { minDay: 42, name: 'La levée de Malebalme', enemies: costs('garde_creux:4 spectre:4 loup_spectral:3') },
];
