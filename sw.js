/* Kashvi's birthday shelf - offline support.
   The shelf, the kitchen, the photos and the fonts are precached so the whole gift
   keeps working with no signal. Stickers and other same-origin files are cached as
   they are visited.
   IMPORTANT: bump VERSION whenever a precached file changes - the old cache is
   deleted on activate and the new one is filled with fresh bytes. */
const VERSION = 'v1';
const CACHE = `kashvi-shelf-${VERSION}`;
const SHELL = './index.html';

const PRECACHE = [
  './',
  './index.html',
  './styles.css',
  './script.js',
  './kitchen.css',
  './kitchen.js',
  './manifest.webmanifest',
  './icon.svg',
  './icon-192.png',
  './icon-512.png',
  './icon-maskable-192.png',
  './icon-maskable-512.png',
  './apple-touch-icon.png',
  './fonts/fonts.css',
  './fonts/caveat-700-latin-ext.woff2',
  './fonts/caveat-700-latin.woff2',
  './fonts/fraunces-var-latin.woff2',
  './fonts/nunito-var-latin-ext.woff2',
  './fonts/nunito-var-latin.woff2',
  './photos/hero.jpg',
  './photos/exhibit-1.jpg',
  './photos/exhibit-2.jpg',
  './photos/exhibit-3.jpg',
  './photos/exhibit-4.jpg',
  './photos/exhibit-5.jpg',
  './photos/exhibit-6.jpg',
  './photos/exhibit-7.jpg',
  './photos/exhibit-8.jpg',
  './photos/letter-1.jpg',
  './photos/letter-2.jpg',
  './photos/letter-3.jpg',
  './stickers/',
  './stickers/index.html',
  './stickers/happy.png',
  './stickers/judging.png',
  './stickers/crying.png',
  './stickers/sunglasses.png',
  './stickers/chef.png',
  './stickers/sleepy.png',
  './stickers/angry.png',
  './stickers/love.png',
  './stickers/ig/happy-512.png',
  './stickers/ig/judging-512.png',
  './stickers/ig/crying-512.png',
  './stickers/ig/sunglasses-512.png',
  './stickers/ig/chef-512.png',
  './stickers/ig/sleepy-512.png',
  './stickers/ig/angry-512.png',
  './stickers/ig/love-512.png',
];

const SCOPE_PATH = new URL(self.registration.scope).pathname;

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    // cache: 'reload' bypasses the HTTP cache so a version bump really gets fresh bytes
    await cache.addAll(PRECACHE.map(url => new Request(url, { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(
      keys
        .filter(key => key.startsWith('kashvi-shelf-') && key !== CACHE)
        .map(key => caches.delete(key))
    );
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const req = event.request;
  if (req.method !== 'GET') return;

  let url;
  try {
    url = new URL(req.url);
  } catch (e) {
    return;
  }
  if (url.origin !== self.location.origin) return;
  if (!url.pathname.startsWith(SCOPE_PATH)) return;
  if (req.headers.has('range')) return;

  // Pages: try the network first so a new version lands right away; fall back to
  // the cached copy when the signal is gone or painfully slow.
  if (req.mode === 'navigate') {
    event.respondWith(navigationHandler(req));
    return;
  }

  // Everything else same-origin (css, js, fonts, photos, stickers): cache-first
  // with a quiet background refresh.
  event.respondWith(assetHandler(req));
});

function fetchWithTimeout(req, ms) {
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => reject(new Error('timeout')), ms);
    fetch(req).then(
      res => { clearTimeout(timer); resolve(res); },
      err => { clearTimeout(timer); reject(err); }
    );
  });
}

function candidateKeys(requestUrl) {
  const url = new URL(requestUrl);
  const keys = [];
  if (url.pathname.endsWith('/')) {
    keys.push(url.pathname + 'index.html');
  } else if (!/\.[a-z0-9]+$/i.test(url.pathname)) {
    keys.push(url.pathname + '/', url.pathname + '/index.html');
  }
  return keys.map(path => new URL(path + url.search, url.origin).href);
}

async function navigationHandler(req) {
  const cache = await caches.open(CACHE);
  try {
    const fresh = await fetchWithTimeout(req, 3500);
    if (fresh && fresh.ok) {
      const copy = fresh.clone();
      cache.put(req, copy).catch(() => {});
    }
    return fresh;
  } catch (err) {
    const direct = await cache.match(req);
    if (direct) return direct;

    // '/stickers' -> '/stickers/' -> cached index.html for that folder
    for (const key of candidateKeys(req.url)) {
      const hit = await cache.match(key);
      if (hit) return hit;
    }

    // last resort: any cached page beats a blank screen
    const shell = await cache.match(SHELL);
    if (shell) return shell;

    // nothing cached yet (first visit on a dead connection): let the browser show its own offline page
    return fetch(req);
  }
}

async function assetHandler(req) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(req);

  const network = fetch(req).then(res => {
    if (res && res.ok && res.type === 'basic') {
      cache.put(req, res.clone()).catch(() => {});
    }
    return res;
  });

  if (cached) {
    // quiet refresh: a failed background fetch must not surface as an error
    network.catch(() => {});
    return cached;
  }

  try {
    return await network;
  } catch (err) {
    return new Response('', { status: 504, statusText: 'Offline' });
  }
}
