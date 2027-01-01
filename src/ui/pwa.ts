/** Le jeu comme application : installation, copie hors connexion (src/sw.js) et annonce d'une nouvelle version. Sans effet quand la page est ouverte depuis un fichier. */
interface Invite extends Event { prompt(): Promise<unknown>; userChoice: Promise<{ outcome: string }> }
export interface PwaCb { /** Range la partie ; faux si elle n'a pas pu l'être. */ avant(): boolean; /** Vrai si d'autres joueurs doivent recharger aussi. */ plusieurs(): boolean; toast(m: string): void }
const web = /^https?:$/.test(location.protocol), installee = () => matchMedia('(display-mode:standalone)').matches || !!(navigator as unknown as { standalone?: boolean }).standalone;
const pomme = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1;
const MIENNE = document.querySelector<HTMLMetaElement>('meta[name=segnou-publication]')?.content ?? '';
let invite: Invite | null = null, cb: PwaCb | null = null, vue = '' /* version déjà annoncée */, dernier = -1e9;

export function pwa(c: PwaCb) {
  cb = c; if (!web) return;
  const l = document.createElement('link'); l.rel = 'manifest'; l.href = 'manifest.webmanifest'; document.head.append(l); // en dur, il ferait une erreur dans un fichier ouvert par double-clic
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); invite = e as Invite; bouton(); }); addEventListener('appinstalled', () => { invite = null; bouton(); });
  navigator.serviceWorker?.register('sw.js').catch(() => { /* page servie sans lui : le jeu marche, en ligne seulement */ });
  if (installee()) navigator.storage?.persist?.().catch(() => {}); // demande que les sauvegardes ne soient pas effacées faute de place
  void verifie(); addEventListener('online', () => void verifie()); document.addEventListener('visibilitychange', () => { if (!document.hidden) void verifie(); }); setInterval(() => void verifie(), 15 * 60e3);
}
/** Montre ou cache le bouton « Installer » de l'accueil, redessiné à chaque retour. */
export function bouton() {
  const b = document.querySelector<HTMLButtonElement>('#installer'); if (!b) return; b.hidden = !web || installee() || !invite && !pomme;
  b.onclick = async () => { if (!invite) return cb?.toast("Ouvre le menu Partager du navigateur, puis « Sur l'écran d'accueil »."); const i = invite; invite = null; await i.prompt(); await i.userChoice; bouton(); };
}
/** Compare la version ouverte à celle en ligne, une fois par minute au plus. `force` : tout de suite, et même si l'annonce a déjà été écartée, avant d'entrer dans un salon. */
export async function verifie(force = false) {
  if (!web || !MIENNE || !force && performance.now() - dernier < 60e3) return; dernier = performance.now();
  try { const r = await fetch('version.json', { cache: 'no-store' }); if (!r.ok) return; const v = ((await r.json()) as { version?: unknown }).version; if (typeof v === 'string' && v && v !== MIENNE && (force || v !== vue)) { vue = v; annonce(); } } catch { /* hors connexion, ou page servie sans ce fichier */ }
}
/** Bandeau de l'accueil et des fenêtres ; en plein jeu, un simple message pour ne rien cacher. */
function annonce() {
  document.querySelector('#maj')?.remove(); const d = document.createElement('div'); d.id = 'maj'; d.setAttribute('role', 'status');
  d.innerHTML = `<p><b>Nouvelle version du jeu.</b> ${cb!.plusieurs() ? 'Tous les joueurs doivent recharger pour continuer ensemble.' : 'Ta partie est enregistrée avant de recharger.'}</p><button class="fort">Recharger</button><button>Plus tard</button>`;
  const [oui, non] = d.querySelectorAll('button'); oui.onclick = () => { if (cb!.avant()) location.reload(); }; non.onclick = () => d.remove(); document.body.append(d);
  if (document.body.classList.contains('enjeu')) cb!.toast('Nouvelle version du jeu : ouvre le menu pour recharger.');
}
