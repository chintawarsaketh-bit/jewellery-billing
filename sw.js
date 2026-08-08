/* Offline cache. Bump CACHE when any file below changes. */
var CACHE = 'jewel-v2';
var FILES = [
  './', './index.html',
  './css/app.css', './css/print.css',
  './js/lib/code128.js',
  './js/core/util.js', './js/core/db.js', './js/core/store.js', './js/core/ui.js', './js/core/scan.js', './js/core/print.js',
  './js/views/dashboard.js', './js/views/rates.js', './js/views/inventory.js', './js/views/purchase.js',
  './js/views/billing.js', './js/views/orders.js', './js/views/reports.js', './js/views/settings.js',
  './js/app.js', './manifest.webmanifest'
];

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) {
    return Promise.all(FILES.map(function (f) {
      return c.add(f).catch(function () { /* a missing optional file must not fail the install */ });
    }));
  }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.map(function (k) { return k === CACHE ? null : caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

/* network-first so an updated app file is picked up, cache as the offline fallback */
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(function (res) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(e.request, copy).catch(function () {}); });
      return res;
    }).catch(function () {
      return caches.match(e.request).then(function (hit) {
        return hit || caches.match('./index.html');
      });
    })
  );
});

