// Jeu installé : garde la page et les polices sur l'appareil, pour jouer sans connexion. Copié dans dist/ par build.mjs.
// En ligne, la page vient toujours du réseau : recharger donne donc la dernière version, comme sans ce fichier.
const CACHE = 'segnou-1', POLICES = 'https://fonts.googleapis.com/css2?family=Alegreya+Sans:wght@400;500;700;800&family=Grenze+Gotisch:wght@500;700&display=swap', DELAI = 6000; // au-delà, on ouvre la copie gardée
const BASE = new URL('./', self.location.href).pathname, HOTES = ['fonts.googleapis.com', 'fonts.gstatic.com'];

self.addEventListener('install', e => e.waitUntil((async () => {
  const c = await caches.open(CACHE); await c.add(new Request('./', { cache: 'no-cache' }));
  await polices(c).catch(() => { /* le jeu s'affiche avec une police de l'appareil */ }); await self.skipWaiting();
})()));
self.addEventListener('activate', e => e.waitUntil((async () => {
  for (const k of await caches.keys()) if (k.startsWith('segnou-') && k !== CACHE) await caches.delete(k); await self.clients.claim();
})()));
self.addEventListener('fetch', e => {
  const r = e.request, u = new URL(r.url); if (r.method !== 'GET') return;
  if (r.mode === 'navigate' && u.origin === self.location.origin && (u.pathname === BASE || u.pathname === BASE + 'index.html')) return page(e);
  if (HOTES.includes(u.hostname)) e.respondWith(police(r.url));
});

function page(e) {
  const garde = caches.open(CACHE).then(c => c.match('./')); let copie;
  const frais = fetch('./', { cache: 'no-cache' }).then(r => { if (!r.ok || r.redirected) throw new Error('page ' + r.status); copie = r.clone(); return r; });
  // la copie ne change que si la page a changé ; une page reçue à moitié ne remplace rien
  e.waitUntil(Promise.all([frais, garde]).then(async ([, g]) => { const t = copie.headers.get('etag'); if (g && t && t === g.headers.get('etag')) return copie.body?.cancel(); await (await caches.open(CACHE)).put('./', copie); }).catch(() => {}));
  e.respondWith((async () => { const g = await garde; if (!g) return frais; return Promise.race([frais.catch(() => g), new Promise(f => setTimeout(f, DELAI, g))]); })());
}
async function police(url) { const c = await caches.open(CACHE), g = await c.match(url); if (g) return g; const r = await fetch(url); if (r.ok) await c.put(url, r.clone()); return r; }
/** Seuls les signes latins sont pris d'avance : ce sont ceux du français. */
async function polices(c) { const r = await fetch(POLICES); if (!r.ok) return; const t = await r.clone().text(); await c.put(POLICES, r); const l = [...t.matchAll(/\/\* latin \*\/[^}]*?url\(([^)]+)\)/g)].map(m => m[1]); await c.addAll([...new Set(l)] /* un doublon ferait tout échouer */); }
