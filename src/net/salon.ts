/** Le salon, vu du navigateur : on s'y retrouve par un code, puis chacun se relie directement à l'organisateur par WebRTC. */
import { Fil } from './lien';

/** Le salon n'existe que là où Cloudflare sert le jeu. */
export const servi = () => /\.workers\.dev$|^localhost$|^127\.0\.0\.1$/.test(location.hostname) || !!(window as unknown as { SEGNOU_SALON?: boolean }).SEGNOU_SALON;
export const propre = (code: string) => code.toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 6);
export const lienInvite = (code: string) => `${location.origin}${location.pathname}#salon=${code}`;
/** Code porté par l'adresse de la page, ou vide. */
export const codeRecu = () => propre(/salon=([A-Za-z0-9]+)/.exec(location.hash)?.[1] ?? '');
const ws = (code: string) => new WebSocket(`${location.origin.replace(/^http/, 'ws')}/api/salon/${code}`);
async function glace(code: string): Promise<RTCConfiguration> { const l: RTCIceServer[] = (await fetch('/api/ice?code=' + code).then(r => (r.ok ? r.json() : { iceServers: [] })).catch(() => ({ iceServers: [] }))).iceServers; const relais = (window as unknown as { SEGNOU_RELAIS?: boolean }).SEGNOU_RELAIS; return { iceServers: l, ...(relais ? { iceTransportPolicy: 'relay' as const } : {}) }; }

/** Un fil WebRTC : un seul canal, ordonné et fiable. */
class FilRtc extends Fil {
  private t = 0; constructor(private pc: RTCPeerConnection, private dc: RTCDataChannel) { super(); dc.onmessage = e => this.recu(String(e.data)); dc.onclose = () => this.ferme(); pc.onconnectionstatechange = () => { const s = pc.connectionState; clearTimeout(this.t); if (s === 'failed' || s === 'closed') this.ferme(); else if (s === 'disconnected') this.t = setTimeout(() => this.ferme(), 7000) as unknown as number; }; }
  get retard() { return this.dc.bufferedAmount; }
  protected part(s: string) { if (this.dc.readyState !== 'open') return; try { this.dc.send(s); } catch (e) { console.error(e); this.ferme(); } }
  protected coupeFil() { clearTimeout(this.t); try { this.dc.close(); this.pc.close(); } catch { /* déjà fermé */ } }
}
type Signal = { sdp?: RTCSessionDescriptionInit; ice?: RTCIceCandidateInit | null };
/** Échange offre, réponse et adresses ; garde de côté les adresses venues trop tôt. */
class Appel {
  pc: RTCPeerConnection; private tot: RTCIceCandidateInit[] = []; constructor(cfg: RTCConfiguration, private dit: (d: Signal) => void) { this.pc = new RTCPeerConnection(cfg); this.pc.onicecandidate = e => { if (e.candidate) dit({ ice: e.candidate.toJSON() }); }; }
  async offre() { await this.pc.setLocalDescription(await this.pc.createOffer()); this.dit({ sdp: this.pc.localDescription!.toJSON() }); }
  async recoit(d: Signal) { if (d.sdp) { await this.pc.setRemoteDescription(d.sdp); for (const c of this.tot) await this.pc.addIceCandidate(c).catch(() => {}); this.tot = []; if (d.sdp.type === 'offer') { await this.pc.setLocalDescription(await this.pc.createAnswer()); this.dit({ sdp: this.pc.localDescription!.toJSON() }); } } else if (d.ice) { if (this.pc.remoteDescription) await this.pc.addIceCandidate(d.ice).catch(() => {}); else this.tot.push(d.ice); } }
}
export interface Cle { code: string; cle: string }
/** Côté organisateur. */
export class SalonHote {
  private s: WebSocket | null = null; private appels = new Map<string, Appel>(); private fini = false; private essais = 0; cfg: RTCConfiguration = {};
  private constructor(readonly k: Cle, private lien: (l: Fil) => void, private etat: (e: 'ouvert' | 'coupe' | 'ferme') => void) {}
  /** Ouvre un salon neuf, ou reprend celui de `k` s'il existe encore. */
  static async ouvre(k: Cle | null, lien: (l: Fil) => void, etat: (e: 'ouvert' | 'coupe' | 'ferme') => void): Promise<SalonHote> {
    if (!k) { const r = await fetch('/api/salon', { method: 'POST' }).catch(() => null); if (!r?.ok) throw new Error('Le salon ne répond pas. Vérifie ta connexion, puis réessaie.'); k = (await r.json()) as Cle; } const o = new SalonHote(k, lien, etat); o.cfg = await glace(k.code); await o.branche(true); return o;
  }
  private branche(premier = false): Promise<void> {
    return new Promise((ok, non) => {
      const s = (this.s = ws(this.k.code)); let pret = false; s.onopen = () => s.send(JSON.stringify({ t: 'hote', cle: this.k.cle }));
      s.onmessage = e => { const m = JSON.parse(e.data) as { t: string; de?: string; d?: Signal }; if (m.t === 'ouvert') { pret = true; this.essais = 0; this.etat('ouvert'); ok(); } else if (m.t === 'appel' && m.de) void this.appelle(m.de); else if (m.t === 'signal' && m.de) this.appels.get(m.de)?.recoit(m.d ?? {}).catch(console.error); else if (m.t === 'ferme') this.fini = true; };
      s.onclose = () => { if (this.fini || this.s !== s) return; if (premier && !pret) { this.fini = true; return non(new Error("Ce salon n'existe plus.")); } this.etat('coupe'); if (++this.essais > 40) { this.fini = true; return this.etat('ferme'); } setTimeout(() => { if (!this.fini) void this.branche(); }, Math.min(8000, 1000 * this.essais)); };
    });
  }
  private async appelle(id: string) {
    this.appels.get(id)?.pc.close(); const a = new Appel(this.cfg, d => this.s?.readyState === 1 && this.s.send(JSON.stringify({ a: id, d }))), dc = a.pc.createDataChannel('jeu'); this.appels.set(id, a);
    dc.onopen = () => { this.lien(new FilRtc(a.pc, dc)); }; await a.offre().catch(console.error);
  }
  ferme() { if (this.fini) return; this.fini = true; if (this.s?.readyState === 1) this.s.send('{"t":"ferme"}'); setTimeout(() => this.s?.close(), 300); }
  /** Raccroche sans fermer le salon : l'organisateur peut revenir avec sa clé. */
  quitte() { this.fini = true; this.s?.close(); }
}
/** Côté invité : cherche l'organisateur, le rappelle tant qu'il n'est pas là. */
export class SalonInvite {
  private s: WebSocket | null = null; private a: Appel | null = null; private fini = false; private la = false; private relie = false; private t = 0; private essais = 0; private cfg: RTCConfiguration = {};
  constructor(readonly code: string, private lien: (l: Fil) => void, private dit: (e: 'attend' | 'cherche' | 'inconnu' | 'ferme') => void) { void glace(code).then(c => { this.cfg = c; if (!this.fini) this.branche(); }); }
  private branche() {
    const s = (this.s = ws(this.code)); let ouvert = false; s.onopen = () => { ouvert = true; this.essais = 0; s.send('{"t":"invite"}'); };
    s.onmessage = e => { const m = JSON.parse(e.data) as { t: string; la?: boolean; d?: Signal }; if (m.t === 'hote') { this.la = !!m.la; if (this.la) this.appelle(); else if (!this.relie) this.dit('attend'); } else if (m.t === 'signal') this.recoit(m.d ?? {}); else if (m.t === 'ferme') { this.fini = true; if (!this.relie) this.dit('ferme'); } };
    s.onclose = () => { if (this.fini || this.s !== s) return; if (!ouvert && ++this.essais > (this.relie ? 40 : 2)) { this.fini = true; if (!this.relie) this.dit('inconnu'); return; } setTimeout(() => { if (!this.fini) this.branche(); }, 1500); };
  }
  /** Demande une liaison ; redemande tant que rien ne vient. */
  private appelle() { clearTimeout(this.t); if (this.fini || this.relie || !this.la || this.s?.readyState !== 1) return; this.dit('cherche'); this.a?.pc.close(); this.a = null; this.s.send('{"t":"appel"}'); this.t = setTimeout(() => this.appelle(), 15000) as unknown as number; }
  private recoit(d: Signal) {
    if (d.sdp?.type === 'offer') { this.a?.pc.close(); const a = (this.a = new Appel(this.cfg, q => this.s?.readyState === 1 && this.s.send(JSON.stringify({ d: q })))); a.pc.ondatachannel = e => { const dc = e.channel, pret = () => { clearTimeout(this.t); if (this.a !== a || this.relie) return; this.relie = true; const f = new FilRtc(a.pc, dc); f.fin(() => { this.relie = false; if (!this.fini) this.dit(this.la ? 'cherche' : 'attend'); this.t = setTimeout(() => this.appelle(), 1000) as unknown as number; }); this.lien(f); }; if (dc.readyState === 'open') pret(); else dc.onopen = pret; }; }
    this.a?.recoit(d).catch(console.error);
  }
  ferme() { this.fini = true; clearTimeout(this.t); this.s?.close(); }
}
