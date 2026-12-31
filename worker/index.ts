/**
 * Salon de Sègnou, sur Cloudflare. Il présente les joueurs l'un à l'autre, rien de plus : la partie passe ensuite directement de navigateur à navigateur (WebRTC).
 *  - POST /api/salon : ouvre un salon, renvoie son code et la clé de l'organisateur.
 *  - GET  /api/salon/CODE (WebSocket) : l'organisateur s'y présente avec sa clé, les invités avec le seul code.
 *  - GET  /api/ice?code=CODE : adresses pour se joindre, et relais TURN si ses clés sont posées en secrets.
 * Tout le reste est servi depuis dist/.
 */
interface Env { SALONS: DurableObjectNamespace; ASSETS: { fetch(r: Request): Promise<Response> }; TURN_KEY_ID?: string; TURN_KEY_API_TOKEN?: string }
interface DurableObjectNamespace { idFromName(n: string): unknown; get(id: unknown): { fetch(r: Request | string, i?: RequestInit): Promise<Response> } }
interface Prise { send(s: string): void; close(c?: number, r?: string): void; serializeAttachment(o: unknown): void; deserializeAttachment(): Qui | null }
interface Ctx { storage: { get<T>(k: string): Promise<T | undefined>; put(k: string, v: unknown): Promise<void>; deleteAll(): Promise<void>; setAlarm(t: number): Promise<void>; deleteAlarm(): Promise<void> }; acceptWebSocket(w: Prise): void; getWebSockets(): Prise[] }
interface Qui { role: '' | 'hote' | 'invite'; id: string }
declare const WebSocketPair: new () => { 0: Prise; 1: Prise };

/** Temps laissé à l'organisateur pour revenir, et longueur la plus grande d'un message. */
const ATTENTE = 5 * 60e3, LONG = 64e3, PLACES = 12;
/** Ni I, ni O, ni 0, ni 1 : le code se dicte. */
const LETTRES = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const alea = (n: number) => [...crypto.getRandomValues(new Uint8Array(n))].map(b => LETTRES[b % LETTRES.length]).join('');
const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store' } });
const CODE = /^[A-HJ-NP-Z2-9]{6}$/;

export default {
  async fetch(r: Request, env: Env): Promise<Response> {
    const u = new URL(r.url); if (!u.pathname.startsWith('/api/')) return env.ASSETS.fetch(r);
    const o = r.headers.get('origin'); if (o && o !== u.origin) return json({ erreur: 'Origine refusée.' }, 403); // seul le jeu servi ici s'en sert
    const salon = (code: string) => env.SALONS.get(env.SALONS.idFromName(code));
    if (u.pathname === '/api/salon' && r.method === 'POST') { for (let k = 0; k < 5; k++) { const code = alea(6), q = await salon(code).fetch('https://salon/ouvre', { method: 'POST' }); if (q.ok) return json({ code, cle: ((await q.json()) as { cle: string }).cle }); } return json({ erreur: 'Aucun code libre.' }, 503); }
    const m = u.pathname.match(/^\/api\/salon\/([^/]+)$/); if (m && r.headers.get('upgrade') === 'websocket') return CODE.test(m[1]) ? salon(m[1]).fetch(new Request('https://salon/prise', r)) : json({ erreur: 'Code inconnu.' }, 404);
    if (u.pathname === '/api/ice') { const c = u.searchParams.get('code') ?? ''; if (!CODE.test(c) || !(await salon(c).fetch('https://salon/la')).ok) return json({ erreur: 'Code inconnu.' }, 404); return json({ iceServers: await ice(env) }); }
    return json({ erreur: 'Rien ici.' }, 404);
  },
};
/** Sans relais, deux joueurs derrière des réseaux fermés ne se joignent pas ; avec, Cloudflare fait suivre. Les clés du relais ne sortent jamais d'ici : le jeu ne reçoit qu'un accès d'un jour. */
async function ice(env: Env): Promise<unknown[]> {
  const stun = [{ urls: ['stun:stun.cloudflare.com:3478'] }]; if (!env.TURN_KEY_ID || !env.TURN_KEY_API_TOKEN) return stun;
  try { const r = await fetch(`https://rtc.live.cloudflare.com/v1/turn/keys/${env.TURN_KEY_ID}/credentials/generate-ice-servers`, { method: 'POST', headers: { authorization: `Bearer ${env.TURN_KEY_API_TOKEN}`, 'content-type': 'application/json' }, body: '{"ttl":86400}' }); if (!r.ok) { console.error('TURN', r.status); return stun; } const d = (await r.json()) as { iceServers?: { urls: string | string[] }[] }, l = d.iceServers ? [d.iceServers].flat() : []; return l.length ? l.map(s => ({ ...s, urls: [s.urls].flat().filter(a => !/:53(\?|$)/.test(a)) /* port que les navigateurs refusent */ })) : stun; } catch (e) { console.error(e); return stun; }
}

/** Un salon : l'organisateur, ses invités, et les messages qu'ils se passent pour se joindre. */
export class Salon {
  constructor(private ctx: Ctx) {}
  async fetch(r: Request): Promise<Response> {
    const p = new URL(r.url).pathname, cle = await this.ctx.storage.get<string>('cle');
    if (p === '/ouvre') { if (cle) return json({}, 409); const k = alea(24); await this.ctx.storage.put('cle', k); await this.ctx.storage.setAlarm(Date.now() + ATTENTE); return json({ cle: k }); }
    if (!cle) return json({ erreur: 'Code inconnu.' }, 404); if (p === '/la') return json({}); if (this.ctx.getWebSockets().length >= PLACES) return json({ erreur: 'Salon plein.' }, 429);
    const w = new WebSocketPair(); w[1].serializeAttachment({ role: '', id: alea(8) } satisfies Qui); this.ctx.acceptWebSocket(w[1]); return new Response(null, { status: 101, webSocket: w[0] } as ResponseInit);
  }
  private qui(w: Prise): Qui { return w.deserializeAttachment() ?? { role: '', id: '' }; }
  private hote(sauf?: Prise) { return this.ctx.getWebSockets().find(w => w !== sauf && this.qui(w).role === 'hote'); }
  private dit(w: Prise | undefined, o: unknown) { try { w?.send(JSON.stringify(o)); } catch { /* déjà raccroché */ } }
  private invites() { return this.ctx.getWebSockets().filter(w => this.qui(w).role === 'invite'); }
  async webSocketMessage(w: Prise, t: string | ArrayBuffer) {
    if (typeof t !== 'string' || t.length > LONG) return w.close(1009, 'Message trop long.'); let m: { t?: string; cle?: string; a?: string; d?: unknown }; try { m = JSON.parse(t); } catch { return w.close(1007, 'Message illisible.'); } const q = this.qui(w);
    if (!q.role) {
      if (m.t === 'hote') { if (m.cle !== (await this.ctx.storage.get<string>('cle'))) return w.close(4003, 'Clé refusée.'); const vieux = this.hote(w); if (vieux) { vieux.serializeAttachment({ role: '', id: '' }); vieux.close(4009, 'Remplacé.'); } w.serializeAttachment({ ...q, role: 'hote' }); await this.ctx.storage.deleteAlarm(); this.dit(w, { t: 'ouvert' }); for (const i of this.invites()) this.dit(i, { t: 'hote', la: true }); }
      else if (m.t === 'invite') { w.serializeAttachment({ ...q, role: 'invite' }); this.dit(w, { t: 'hote', la: !!this.hote() }); } return;
    }
    if (q.role === 'hote') { if (m.t === 'ferme') return this.eteint(); const c = this.invites().find(i => this.qui(i).id === m.a); this.dit(c, { t: 'signal', d: m.d }); }
    else if (m.t === 'appel') this.dit(this.hote(), { t: 'appel', de: q.id }); else this.dit(this.hote(), { t: 'signal', de: q.id, d: m.d });
  }
  async webSocketClose(w: Prise) { const q = this.qui(w); try { w.close(1000); } catch { /* déjà fermé */ } if (q.role === 'hote' && !this.hote(w)) { for (const i of this.invites()) this.dit(i, { t: 'hote', la: false }); await this.ctx.storage.setAlarm(Date.now() + ATTENTE); } }
  webSocketError(w: Prise) { return this.webSocketClose(w); }
  /** L'organisateur n'est pas revenu. */
  async alarm() { if (!this.hote()) await this.eteint(); }
  private async eteint() { for (const w of this.ctx.getWebSockets()) { this.dit(w, { t: 'ferme' }); w.close(4000, 'Salon fermé.'); } await this.ctx.storage.deleteAlarm(); await this.ctx.storage.deleteAll(); }
}
