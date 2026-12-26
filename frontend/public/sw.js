/*
 * Exam Document Toolkit service worker.
 *
 * Privacy rule (blueprint §9): this worker caches ONLY the static app shell
 * (the HTML entry, the manifest and the icon). It must NEVER cache:
 *  - API responses (exam specifications come from /api/… and may be updated
 *    or corrected at any time; they are always fetched from the network), or
 *  - applicant document data. The worker does not cache document data;
 *    explicitly saved drafts are stored separately by the app in IndexedDB.
 * Hashed JS/CSS bundles referenced by the shell are cached at runtime under
 * the same restriction: same-origin static assets only.
 */
const CACHE_NAME = 'edt-shell-v2';
const SHELL_ASSETS = ['/', '/index.html', '/manifest.webmanifest', '/icons/icon.svg'];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(SHELL_ASSETS))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(keys.filter((k) => k === 'edt-shell-v1').map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

const STATIC_EXTENSIONS = /\.(?:js|css|svg|png|jpg|jpeg|webp|woff2?|webmanifest)$/;

// The SPA fallback may return a successful HTML response for an old chunk URL.
// A browser cannot import that body, even after the connection recovers.
function usable(response, path) {
  if (!response || response.status !== 200) return false;
  const type = (response.headers.get('content-type') || '').split(';')[0].trim().toLowerCase();
  if (path.endsWith('.js')) return /^(?:text|application)\/(?:java|ecma)script$/.test(type);
  if (path.endsWith('.css')) return type === 'text/css';
  return type !== 'text/html';
}

async function staticAsset(request, path) {
  const cache = await caches.open(CACHE_NAME).catch(() => null);
  const cached = await cache?.match(request).catch(() => null);
  if (usable(cached, path)) return cached;
  if (cached) await cache.delete(request).catch(() => {});
  let response = await fetch(request);
  if (!usable(response, path) && response.ok && /\.(js|css)$/.test(path)) {
    response = await fetch(request, { cache: 'reload' });
  }
  if (cache && usable(response, path)) {
    await cache.put(request, response.clone()).catch(() => {});
  }
  return response;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  const url = new URL(request.url);

  // API traffic: network only, never cached, never intercepted.
  if (url.pathname.startsWith('/api/')) return;
  // Cross-origin traffic (including the API origin): hands off entirely.
  if (url.origin !== self.location.origin) return;

  // Page navigations: network first, fall back to the cached shell offline.
  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).catch(() => caches.match('/index.html')),
    );
    return;
  }

  // Same-origin static shell assets: cache first, then network (and cache
  // the fresh copy for next time).
  if (STATIC_EXTENSIONS.test(url.pathname)) {
    event.respondWith(staticAsset(request, url.pathname));
  }
  // Everything else: default browser behaviour (network, no caching here).
});
