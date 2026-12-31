import type { RankDef } from '../core/types';
export const ranks: RankDef[] = [
  { rank: 0, title: 'Sans-terre', desc: "Un baluchon, une arme qui a connu mieux, et personne à qui rendre des comptes.", needs: { prestige: 0, level: 1, villagers: 0 }, mods: {}, villagerCap: 0 },
  { rank: 1, title: 'Tenancier', desc: "Ton nom figure au registre du Gué-Perdu. En bas, mais il y figure.", needs: { prestige: 10, level: 5, villagers: 0, quest: 'q03' }, mods: { carry: 10, hpMax: 10 }, villagerCap: 3 },
  { rank: 2, title: 'Franc-tenancier', desc: "Tu ne dois plus rien à personne, et quelques-uns commencent à te devoir.", needs: { prestige: 45, level: 20, villagers: 2, quest: 'q05' }, mods: { carry: 20, hpMax: 20, pricePct: 3 }, villagerCap: 6 },
  { rank: 3, title: 'Maître du domaine', desc: "On demande ton avis sur les haies. C'est là que commence le pouvoir.", needs: { prestige: 100, level: 35, villagers: 4, quest: 'q06' }, mods: { carry: 30, hpMax: 35, pricePct: 5, harvestPct: 5 }, villagerCap: 10 },
  { rank: 4, title: 'Châtelain', desc: "Les brigands contournent tes terres. Les percepteurs aussi.", needs: { prestige: 170, level: 35 /* celui du rang précédent */, villagers: 7, quest: 'q08' }, mods: { carry: 40, hpMax: 50, pricePct: 8, harvestPct: 10, xpPct: 5 }, villagerCap: 14 },
  { rank: 5, title: 'Sègnou', desc: "La terre à qui la tient, la nourrit et la défend. Et te voilà.", needs: { prestige: 280, level: 50, villagers: 10, quest: 'q10' }, mods: { carry: 50, hpMax: 80, dmgPct: 8, pricePct: 12, harvestPct: 15, xpPct: 10 }, villagerCap: 24 },
];
