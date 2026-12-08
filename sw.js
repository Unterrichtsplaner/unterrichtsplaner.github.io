const CACHE_NAME = 'lehrer-app-v623';
const ASSETS = [
  './',
  './index.html',
  './sync-merge.js?v=623',
  './js/grundlagen.js?v=623',
  './js/termine.js?v=623',
  './js/stundenplan.js?v=623',
  './js/stunde.js?v=623',
  './js/planung.js?v=623',
  './js/klassen.js?v=623',
  './js/noten.js?v=623',
  './js/leistung.js?v=623',
  './js/schueler-fenster.js?v=623',
  './js/sitzplan.js?v=623',
  './js/dashboard.js?v=623',
  './js/einstellungen.js?v=623',
  './js/bericht.js?v=623',
  './js/sync.js?v=623',
  './js/schuelerapp-planer.js?v=623',
  './js/scanner.js?v=623',
  './js/schuelerapp-hub.js?v=623',
  './js/start.js?v=623',
  './style.css?v=623',
  './manifest.json',
  './icon.svg',
  './icon-180.png',
  './icon-192.png',
  './icon-512.png',
  './lib/crypto-js.min.js',
  './crypto-helper.js?v=623',
  './lib/firebase-app-compat.js',
  './lib/firebase-auth-compat.js',
  './lib/firebase-firestore-compat.js',
  './firebase-config.js?v=623',
  './sync-manager.js?v=623',
  './lib/qrcode.js',
  './lib/jsQR.js',   // erst beim ersten Scannen geladen (Plus-Konto, AV1)
  './lib/fonts/inter-latin-wght.woff2',
  './lib/fonts/inter-latin-ext-wght.woff2',
  './student-share.js?v=623'
];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      // Use cache-busting on install so we don't accidentally cache old HTTP-cached files
      return Promise.all(
        ASSETS.map(url => {
          const bustUrl = url + (url.includes('?') ? '&' : '?') + 'buster=' + Date.now();
          return fetch(bustUrl).then(response => {
            if (!response.ok) throw new Error('Fetch failed for ' + url);
            return cache.put(url, response); // Save as original URL
          });
        })
      );
    })
  );
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys().then(keys => Promise.all(
      keys.filter(k => k !== CACHE_NAME).map(k => caches.delete(k))
    ))
  );
  self.clients.claim();
});

// Wie lange die Seite auf den Server wartet, bevor sie die gecachte Version zeigt (hängendes Schul-WLAN)
const NAVIGATION_TIMEOUT_MS = 3000;

// Die Seite selbst (index.html): zuerst aus dem Netz, damit ein Update schon beim ersten Öffnen ankommt;
// offline, bei Serverfehler oder hängendem Netz die gecachte Version (BUGS G2).
// Die frische index.html wird NICHT in den Cache gelegt: sie verweist auf neue ?v=-Dateien, die in diesem
// Cache fehlen – offline passte dann nichts mehr zusammen. Den neuen Stand cacht der neue Service Worker.
function networkFirstPage(request) {
  // Auf index.html zurückfallen nur für die App selbst. Die Schülerseite (schueler.html, AJ1) bekäme sonst offline die
  // Planer-App – in der Vorschau liefe dann eine zweite App in denselben Daten.
  const isApp = /\/(index\.html)?$/.test(new URL(request.url).pathname);
  const fromCache = () => caches.match(request).then(r => r || (isApp ? caches.match('./index.html') : undefined));
  return new Promise(resolve => {
    let done = false;
    const finish = (responsePromise) => { if (!done) { done = true; resolve(responsePromise); } };
    // Ohne gecachte Seite (noch nie installiert) weiter aufs Netz warten
    const timer = setTimeout(() => fromCache().then(cached => { if (cached) finish(cached); }), NAVIGATION_TIMEOUT_MS);
    fetch(request)
      .then(response => {
        clearTimeout(timer);
        if (response.ok) { finish(response); return; }
        // Serverfehler: lieber die gecachte Seite, und nur wenn es die nicht gibt, die Fehlerseite
        finish(fromCache().then(cached => cached || response));
      })
      .catch(() => { clearTimeout(timer); finish(fromCache().then(cached => cached || Response.error())); });
  });
}

self.addEventListener('fetch', event => {
  // Nur eigene Dateien abfangen. Firebase (Login, Firestore-Dauerverbindung) und andere Domains
  // gehen direkt ins Netz – sonst dreht der Lade-Kreisel endlos und „offline“ wird umgangen.
  if (event.request.method !== 'GET' || new URL(event.request.url).origin !== self.location.origin) return;
  if (event.request.mode === 'navigate') {
    event.respondWith(networkFirstPage(event.request));
    return;
  }
  // Alle anderen eigenen Dateien: cache-first (dank ?v=-Nummer passen sie immer zur Seite)
  event.respondWith(
    caches.match(event.request).then(cachedResponse => cachedResponse || fetch(event.request))
  );
});
