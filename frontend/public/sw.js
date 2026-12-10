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
const CACHE_NAME = 'edt-shell-v1';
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
        Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))),
      )
      .then(() => self.clients.claim()),
  );
});

const STATIC_EXTENSIONS = /\.(?:js|css|svg|png|jpg|jpeg|webp|woff2?|webmanifest)$/;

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
    event.respondWith(
      caches.match(request).then(
        (cached) =>
          cached ??
          fetch(request).then((response) => {
            if (response.ok) {
              const copy = response.clone();
              void caches.open(CACHE_NAME).then((cache) => cache.put(request, copy));
            }
            return response;
          }),
      ),
    );
  }
  // Everything else: default browser behaviour (network, no caching here).
});
