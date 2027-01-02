// Keeps the site's files and photos on the visitor's phone so later visits open much faster.
const V = 'nj-site-1';
const PHOTOS = 'nj-photos-1';
const MAX_PHOTOS = 80;

self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', (e) => e.waitUntil(
  caches.keys().then((keys) => Promise.all(keys.filter((k) => k !== V && k !== PHOTOS).map((k) => caches.delete(k)))).then(() => self.clients.claim())));

async function trim(cache) {
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MAX_PHOTOS)).map((k) => cache.delete(k)));
}

// Show the saved copy at once, and fetch a fresh one for next time.
function savedFirst(e, name, request) {
  const opened = caches.open(name);
  const hit = opened.then((c) => c.match(request.url));
  const fresh = opened.then(async (c) => {
    const res = await fetch(request);
    if (res.ok) { await c.put(request.url, res.clone()); if (name === PHOTOS) await trim(c); }
    return res;
  });
  e.waitUntil(fresh.catch(() => {}));
  e.respondWith(hit.then((h) => h || fresh));
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (req.destination === 'image' && url.pathname.includes('/storage/v1/object/public/')) {
    savedFirst(e, PHOTOS, new Request(req.url, { mode: 'cors', credentials: 'omit' }));
  } else if (url.origin === location.origin) {
    if (req.mode === 'navigate') { // newest page when online, saved page when not
      e.respondWith(fetch(req).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(V).then((c) => c.put(req, copy)); }
        return res;
      }).catch(() => caches.match(req, { ignoreSearch: true }).then((h) => h || Response.error())));
    } else if (url.pathname.includes('/vendor/')) {
      savedFirst(e, V, req);
    }
  }
});
