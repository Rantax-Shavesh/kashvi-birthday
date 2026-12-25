/* Kashvi's birthday shelf - offline support.
   The shelf, the kitchen, the photos and the fonts are precached so the whole gift
   keeps working with no signal. Stickers and other same-origin files are cached as
   they are visited.
   IMPORTANT: bump VERSION whenever a precached file changes - the old cache is
   deleted on activate and the new one is filled with fresh bytes. */
const VERSION = 'v10';
const CACHE = `kashvi-shelf-${VERSION}`;
// navigations live in their own runtime cache so they can be capped without
// ever touching the precached shell
const NAV_CACHE = `kashvi-nav-${VERSION}`;
const NAV_MAX = 24;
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
        .filter(key => (key.startsWith('kashvi-shelf-') || key.startsWith('kashvi-nav-'))
          && key !== CACHE && key !== NAV_CACHE)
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
  // abort the real fetch on timeout: a rejected promise alone leaves the
  // connection running in the background for nothing
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), ms);
  return fetch(req, { signal: controller.signal }).finally(() => clearTimeout(timer));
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

async function cacheNavigation(req, res) {
  const cache = await caches.open(NAV_CACHE);
  const url = new URL(req.url);
  // canonical, query-less key: tracking params cannot grow the cache forever
  await cache.put(url.origin + url.pathname, res);
  // FIFO trim (cache.keys() is insertion order) so old pages eventually fall out
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - NAV_MAX; i++) await cache.delete(keys[i]);
}

async function navigationHandler(req) {
  const cache = await caches.open(CACHE);
  // a cached page can be shown almost at once: when one exists, give the network
  // only ~1.2 s to prove it is fast before falling back (the old 3.5 s wait was
  // felt on hanging networks); uncached pages keep the patient timeout
  const cached = await hasCachedNavigation(req);
  try {
    const fresh = await fetchWithTimeout(req, cached ? 1200 : 3500);
    if (fresh && fresh.ok) {
      const copy = fresh.clone();
      cacheNavigation(req, copy).catch(() => {});
    }
    return fresh;
  } catch (err) {
    return offlineNavigation(req, cache);
  }
}

async function hasCachedNavigation(req) {
  const url = new URL(req.url);
  const cache = await caches.open(CACHE);
  if (await cache.match(req)) return true;
  const nav = await caches.open(NAV_CACHE);
  if (await nav.match(url.origin + url.pathname)) return true;
  for (const key of candidateKeys(req.url)) {
    if (await cache.match(key)) return true;
  }
  return false;
}

async function offlineNavigation(req, cache) {
  const url = new URL(req.url);
  const nav = await caches.open(NAV_CACHE);

  // '/stickers' served as the stickers document would resolve its relative
  // assets against the site root (and 404/504). Send the browser to the
  // canonical folder URL instead so the page loads from the right base.
  if (!url.pathname.endsWith('/') && !/\.[a-z0-9]+$/i.test(url.pathname)) {
    const folder = url.pathname + '/';
    const hasIndex = await cache.match(folder)
      || await cache.match(folder + 'index.html')
      || await nav.match(url.origin + folder);
    if (hasIndex) return Response.redirect(url.origin + folder + url.search, 302);
  }

  const direct = await cache.match(req);
  if (direct) return direct;

  // a page visited earlier online, stored under its query-less path
  const runtime = await nav.match(url.origin + url.pathname);
  if (runtime) return runtime;

  // '/stickers' -> '/stickers/' -> cached index.html for that folder
  for (const key of candidateKeys(req.url)) {
    const hit = await cache.match(key);
    if (hit) return hit;
  }

  // last resort: any cached page beats a blank screen - but the shell only works
  // under the scope root. Served at /foo/bar every relative asset resolves to
  // /foo/..., so send folder-like unknown paths to the root (which is cached)
  // instead of handing them a broken, unstyled shell.
  const shell = await cache.match(SHELL);
  if (shell) {
    const rest = url.pathname.slice(SCOPE_PATH.length);
    if (rest.includes('/') && !/\.[a-z0-9]+$/i.test(url.pathname)) {
      return Response.redirect(url.origin + SCOPE_PATH + url.search, 302);
    }
    return shell;
  }

  // nothing cached yet (first visit on a dead connection): let the browser show its own offline page
  return fetch(req);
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
