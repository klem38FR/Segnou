/** Aide à l'écran quand la manette sert : toutes les combinaisons possibles à cet instant. Tenir LT ou LB n'affiche que les siennes. */
import type { IGame } from '../core/types';
import { esc, slotLook } from './dom';
import { FENETRE, comboHtml, idsJeu, padBindOf, padHtml, reglages, split } from './manette';
import { actionLabel, slotName, slotOfAction } from './touches';
import type { Pris } from './navigation';

const COURT: Record<string, string> = { courir: 'Courir', roulade: 'Roulade', main1: 'Main 1', main2: 'Main 2', outil: "Changer d'outil", garde: 'Se garder', interagir: 'Interagir', gerer: 'Poste proche', pouvoir: "Capacité d'objet", pause: 'Pause active', attendre: 'Attendre 1 h', zoomPlus: 'Rapprocher', zoomMoins: 'Éloigner' };
/** Déjà écrites sur la barre et sur les boutons du bas. */
const AILLEURS = /^(case|inventaire|perso|competences|construction|artisanat|quetes|historique|domaine|menu)/;
const joy = (gauche: boolean) => `<i class="bt b-J">J${gauche !== reglages.inverse ? 'G' : 'D'}</i>`, ligne = (k: string, l: string, cls = '') => `<li class="${cls}"><span>${k}</span>${l}</li>`;

export function aideJeu(g: IGame, tenus: string[]): string {
  const R = idsJeu.flatMap(id => padBindOf(id).flatMap(c => (c ? [{ id, keys: split(c) }] : []))), mods = tenus.filter(k => R.some(r => r.keys.slice(0, -1).includes(k)));
  const nom = (id: string) => { const n = slotOfAction(id); if (!n) return esc(COURT[id] ?? actionLabel(id)); const b = g.state.player.bar[n], o = b && slotLook(g, b); return o ? esc(o.name) : `<em>${slotName(n)}, vide</em>`; };
  if (mods.length) { const l = R.filter(r => r.keys.length > mods.length && mods.every(k => r.keys.slice(0, -1).includes(k))); if (l.length) return `<h4>${comboHtml(mods.join('+'))} tenu, puis</h4><ul>${l.map(r => ligne(comboHtml(r.keys.filter(k => !mods.includes(k)).join('+')), nom(r.id))).join('')}</ul>`; }
  return `<ul>${ligne(joy(true), 'Marcher')}${ligne(joy(false), reglages.viseSeule ? 'Viser' : 'Viser et attaquer')}${R.filter(r => !AILLEURS.test(r.id)).map(r => ligne(comboHtml(r.keys.join('+')), nom(r.id))).join('')}</ul>`;
}
export function aideFenetre(cur: string | null, pris: Pris | null, onglets = true): string {
  const L = (ids: string[], t: string) => { const k = ids.map(padHtml).join(''); return k && ligne(k, t); };
  if (pris) return `<ul>${L(['f-valider'], 'Déposer ici')}${L(['f-retour'], 'Annuler')}</ul>`;
  if (!cur) return `<ul>${FENETRE.slice(0, 2).map(f => L([f.id], f.court)).join('')}${ligne(joy(true), 'Se déplacer')}</ul>`;
  return `<ul>${cur === 'carte' || cur === 'historique' ? '' : L(['f-valider'], cur === 'coffre' ? 'Toute la pile' : 'Choisir')}${L(['f-retour'], 'Fermer')}${{ inventaire: L(['f-second'], 'Équiper, utiliser') + L(['f-saisir'], 'Déplacer'), arsenal: L(['f-second'], 'Équiper'), coffre: L(['f-second'], 'Une unité') + L(['f-saisir'], 'Quantité'), competences: L(['f-second'], 'Apprendre') + L(['f-saisir'], 'Mettre dans la barre'), artisanat: L(['f-second'], 'Fabriquer'), construction: L(['f-second'], 'Poser'), pnj: L(['f-second'], 'Acheter, vendre'), marche: L(['f-second'], 'Acheter, vendre') }[cur] ?? ''}${cur !== 'carte' && !onglets ? '' : L(['f-tabG', 'f-tabD'], cur === 'carte' ? 'Zoom' : 'Onglets')}${['coffre', 'arsenal', 'pnj', 'doleances', 'marche', 'ouvrage', 'choix'].includes(cur) ? '' : L(['f-menuG', 'f-menuD'], 'Menus')}${ligne(joy(false), cur === 'carte' ? 'Glisser' : 'Défiler')}</ul>`;
}
