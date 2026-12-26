import type { CaveDef } from '../core/types';
const n = (s: string) => s.trim().split(/\s+/).map(p => { const [id, d] = p.split(':'); return { id, density: Number(d) }; });
const w = (s: string) => s.trim().split(/\s+/).map(p => { const [id, d] = p.split(':'); return { id, weight: Number(d) }; });
export const caves: CaveDef[] = [
  { id: 'balme_renards', name: 'La Balme aux Renards', theme: 'grotte', level: 2, ring: 0.24, angle: 80, floors: 1, size: 34, boss: 'vieille_griffe', desc: "Une grotte basse dans la molasse. Ça sent le renard ancien et l'ours récent.",
    enemies: w('rat:10 chauve_souris:9 araignee:3'), nodes: n('rocher:0.012 filon_cuivre:0.014 filon_charbon:0.006 champignons:0.01 tas_os:0.006 toiles:0.004 coffre_ancien:0.0025') },
  { id: 'mine_sourde', guard: 'porion', name: 'La Mine Sourde', theme: 'mine', level: 5, ring: 0.42, angle: 255, floors: 2, size: 40, boss: 'contremaitre', desc: "Un puits fermé depuis trente ans. On y entend pourtant des pioches.",
    enemies: w('squelette:12 rat:5 chauve_souris:4 araignee:6 archer_squelette:3'), nodes: n('filon_fer:0.014 filon_charbon:0.014 filon_cuivre:0.008 roche_sel:0.004 rocher:0.01 tas_os:0.005 coffre_ancien:0.003') },
  { id: 'balme_coupejarrets', guard: 'tire_laine', name: 'La Balme aux Coupe-Jarrets', theme: 'antre', level: 7, ring: 0.5, angle: 150, floors: 2, size: 42, boss: 'gaspard', desc: "Des tonneaux, des lanternes volées, et des gens qui n'aiment pas les visites.",
    enemies: w('detrousseur:12 archer_brigand:9 brute:5'), nodes: n('coffre_ancien:0.006 rocher:0.008 filon_fer:0.004 filon_charbon:0.004 champignons:0.004') },
  { id: 'prieure_muet', guard: 'sacristain', name: 'La Crypte du Prieuré Muet', theme: 'crypte', level: 10, ring: 0.68, angle: 40, floors: 2, size: 44, boss: 'abbe_creux', desc: "Les moines avaient fait vœu de silence. Ils ne l'ont rompu qu'une fois morts.",
    enemies: w('squelette:7 archer_squelette:7 spectre:9 cultiste:8 goule:6'), nodes: n('tas_os:0.012 toiles:0.008 coffre_ancien:0.005 fleurs_lune:0.004 filon_argent:0.004') },
  { id: 'gouffre_drac', guard: 'drac_borgne', name: 'Le Gouffre du Drac', theme: 'grotte', level: 13, ring: 0.74, angle: 110, terrain: 'marais', floors: 3, size: 46, boss: 'grand_drac', desc: "L'eau y tombe sans bruit, ce qui n'est jamais bon signe.",
    enemies: w('drac:12 araignee:6 golem:4 spectre:4 vipere:4'), nodes: n('cristaux:0.01 filon_argent:0.009 filon_fer:0.006 filon_or:0.003 rocher:0.008 champignons:0.006 coffre_ancien:0.004') },
  { id: 'malebalme', guard: 'senechal', name: 'Malebalme', theme: 'crypte', level: 16, ring: 0.94, angle: 345, floors: 3, size: 48, boss: 'sire_guigard', reqItem: 'cle_malebalme', desc: "Un château bâti sur une grotte, ou une grotte qui a fini par avaler un château.",
    enemies: w('garde_creux:12 spectre:8 loup_spectral:6 cultiste:7 golem:2'), nodes: n('filon_argent:0.006 filon_or:0.006 cristaux:0.006 tas_os:0.01 coffre_ancien:0.006') },
];
