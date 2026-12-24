const CACHE_NAME = 'cyt-pwa-v7';
const APP_SHELL = [
  './',
  './index.html',
  './expense.html',
  './timetable.html',
  './manifest.webmanifest',
  './pwa.js',
  './icons/icon.svg',
  './icons/icon-180.png',
  './icons/icon-512.png',
  './todo/styles.css',
  './todo/app.js',
  './expense/styles.css',
  './expense/app.js',
  './timetable/styles.css',
  './timetable/schedule.js',
  './timetable/app.js',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith(
    fetch(event.request)
      .then((res) => {
        if (res.ok) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return res;
      })
      .catch(() => caches.match(event.request))
  );
});
