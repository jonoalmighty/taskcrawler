/* Service worker: lets the app open with no internet connection.
   Strategy is "network first, fall back to cache": when online you
   always get the newest code; when offline you get the last saved copy. */
const CACHE = 'questlog-v30';
const ASSETS = ['./', './index.html', './style.css', './app.js', './cloud.js', './wordfilter.js', './leaderboard.js', './gate.js', './reminders.js', './updater.js', './firebase-config.js', './avatar.js', './gear-pack.js', './boss-art.js', './bosses.js', './manifest.json',
                './icon.svg', './icon-192.png', './icon-512.png'];

self.addEventListener('install', (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener('activate', (e) => {
  // Delete caches from older versions
  e.waitUntil(caches.keys().then((keys) =>
    Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)))));
  self.clients.claim();
});

self.addEventListener('fetch', (e) => {
  if (e.request.method !== 'GET') return;
  // Only the app's own files. Account sign-in and sync talk to Google's servers
  // and must never be cached (they are live connections).
  if (new URL(e.request.url).origin !== self.location.origin) return;
  e.respondWith(
    fetch(e.request)
      .then((res) => {
        // Only save real files (not "404 not found" answers for boss art you haven't added yet)
        if (res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy));
        }
        return res;
      })
      .catch(() => caches.match(e.request))
  );
});

// Tapping a deadline reminder: jump to the open app, or open it
self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  event.waitUntil((async () => {
    const wins = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    if (wins.length) return wins[0].focus();
    return self.clients.openWindow('./');
  })());
});
