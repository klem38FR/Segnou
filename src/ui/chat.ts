/** La boîte de conversation : les derniers messages, heure par heure, et une ligne pour écrire. Le jeu continue derrière. */
import type { IGame } from '../core/types';
import { $, esc, type App } from './dom';

const LIGNES = 60;
export class Chat {
  private f = $<HTMLFormElement>('#chat'); private i = $<HTMLInputElement>('#chat input'); private l = $('#chat ol');
  constructor(private app: App, private jeu: () => IGame | null, private rend: () => void) {
    this.f.onsubmit = e => { e.preventDefault(); const t = this.i.value.trim(); if (t) this.jeu()?.parle(t); this.i.value = ''; this.ferme(); this.rend(); };
    this.i.onkeydown = e => { e.stopPropagation(); if (e.key === 'Escape') { this.ferme(); this.rend(); } }; this.i.onkeyup = e => e.stopPropagation(); this.i.onblur = () => setTimeout(() => { if (document.activeElement !== this.i) this.ferme(); }, 0);
  }
  get ouvert() { return !this.f.hidden; }
  ouvre() { if (!this.jeu() || this.ouvert) return; this.f.hidden = false; document.body.classList.add('parle'); this.suit(); this.i.focus(); }
  ferme() { this.f.hidden = true; document.body.classList.remove('parle'); }
  /** Un message de plus : la liste reste sur le dernier. */
  suit() { if (!this.ouvert) return; this.l.innerHTML = this.app.notes.slice(-LIGNES).map(q => `<li class="${q.tone}"><time>${String(Math.floor(q.hour)).padStart(2, '0')} h ${String(Math.floor(q.hour % 1 * 60)).padStart(2, '0')}</time> ${esc(q.msg)}${q.n > 1 ? ` (x${q.n})` : ''}</li>`).join(''); this.l.scrollTop = this.l.scrollHeight; }
}
