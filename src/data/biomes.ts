import type { BiomeDef, BiomeId } from '../core/types';
const n = (s: string) => s.trim().split(/\s+/).map(p => { const [id, d] = p.split(':'); return { id, density: Number(d) }; });
const sp = (s: string) => s.trim().split(/\s+/).map(p => { const night = p.endsWith('*'); const [id, w] = p.replace('*', '').split(':'); return night ? { id, weight: Number(w), night: true } : { id, weight: Number(w) }; });
/** Densités = probabilité par tuile. banc_poissons se pose sur l'eau peu profonde voisine. '*' = nuit seulement. */
export const biomes: Record<BiomeId, BiomeDef> = {
  plaine: { id: 'plaine', name: 'Les Froides-Terres', danger: 1, warmth: 2, ambient: '#e8e2b8',
    nodes: n('buisson:0.014 cailloux:0.013 ortie:0.007 chene:0.009 bouleau:0.007 buisson_baies:0.006 arbre_mort:0.003 rocher:0.005 herbe_plaies:0.004 fleurs_lune:0.002 lin_sauvage:0.004 ble_sauvage:0.004 pommier:0.002 potager_abandonne:0.0012 filon_cuivre:0.0018 argiliere:0.001 souche:0.002'),
    spawns: sp('lapin:30 poule:10 renard:12 cerf:14 sanglier:10 loup:7 detrousseur:3 loup:14* squelette:5*') },
  foret: { id: 'foret', name: 'Le Bois-Chenu', danger: 2, warmth: 0, ambient: '#a9c79a',
    nodes: n('chene:0.055 bouleau:0.02 pin:0.02 vieux_chene:0.003 buisson:0.014 champignons:0.009 buisson_baies:0.007 souche:0.005 arbre_mort:0.004 cailloux:0.005 ortie:0.006 fleurs_lune:0.004 herbe_plaies:0.005 rocher:0.003 filon_charbon:0.0012 filon_fer:0.0008 toiles:0.0015'),
    spawns: sp('cerf:18 lapin:12 sanglier:18 loup:18 renard:8 ours:5 araignee:6 detrousseur:7 archer_brigand:5 loup:14* spectre:4* goule:4*') },
  marais: { id: 'marais', name: 'Les Paluds Dormants', danger: 3, warmth: -3, ambient: '#93a88b',
    nodes: n('roseliere:0.03 arbre_mort:0.014 argiliere:0.007 champignons:0.007 herbe_plaies:0.009 fleurs_lune:0.007 bois_flotte:0.005 ortie:0.008 toiles:0.003 tas_os:0.003 banc_poissons:0.006 filon_fer:0.0008'),
    spawns: sp('vipere:20 rat:12 araignee:16 drac:7 goule:6 cultiste:3 goule:16* spectre:10* squelette:8*') },
  montagne: { id: 'montagne', name: 'Les Aiguilles Rousses', danger: 4, warmth: -8, ambient: '#c3bfb6',
    nodes: n('rocher:0.028 cailloux:0.01 pin:0.014 filon_cuivre:0.006 filon_charbon:0.007 filon_fer:0.007 filon_argent:0.002 roche_sel:0.004 cristaux:0.0012 filon_or:0.0006 herbe_plaies:0.003 buisson:0.005 souche:0.002'),
    spawns: sp('loup:14 ours:12 sanglier:8 detrousseur:10 archer_brigand:8 brute:5 golem:4 troll:4 squelette:10* archer_squelette:8* loup_spectral:5*') },
  neige: { id: 'neige', name: 'Le Haut-Transi', danger: 5, warmth: -20, ambient: '#dfe9f2',
    nodes: n('pin:0.022 rocher:0.012 filon_argent:0.004 cristaux:0.004 filon_or:0.0018 filon_fer:0.003 filon_charbon:0.003 arbre_mort:0.004 tas_os:0.003 roche_sel:0.001 vieux_chene:0.0015'),
    spawns: sp('loup:12 loup_spectral:12 ours:12 cerf:8 troll:8 golem:5 wyverne:2 cultiste:4 spectre:12* loup_spectral:14* archer_squelette:8*') },
  rive: { id: 'rive', name: 'Les Grèves', danger: 1, warmth: 0, ambient: '#d8dcc0',
    nodes: n('roseliere:0.018 argiliere:0.012 bois_flotte:0.01 cailloux:0.012 banc_poissons:0.014 buisson:0.006 ortie:0.004 herbe_plaies:0.003 roche_sel:0.0012'),
    spawns: sp('lapin:14 cerf:8 vipere:10 renard:8 rat:8 drac:1 drac:7* loup:8*') },
};
