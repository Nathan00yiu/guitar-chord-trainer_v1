const CACHE_NAME = "fretboard-studio-v2";

const APP_SHELL_ASSETS = [
  "./",
  "./index.html",
  "./site.webmanifest",
  "./favicon.ico",
  "./apple-touch-icon.png",
  "./web-app-manifest-192x192.png",
  "./web-app-manifest-512x512.png",
  "./css/styles.css",
  "./data/chords.js",
  "./js/app.js",
  "./js/audio.js",
  "./js/customChords.js",
  "./js/fretboard.js",
  "./js/trainer.js",
  "./assets/images/c_major.jpg",
  "./assets/images/g_major.jpg",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      await cache.addAll(APP_SHELL_ASSETS);
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((key) => key !== CACHE_NAME)
          .map((oldKey) => caches.delete(oldKey))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  if (url.origin !== self.location.origin) return;

  event.respondWith((async () => {
    const cached = await caches.match(event.request);
    if (cached) return cached;

    try {
      const response = await fetch(event.request);
      if (response && response.status === 200 && response.type === "basic") {
        const cache = await caches.open(CACHE_NAME);
        await cache.put(event.request, response.clone());
      }
      return response;
    } catch (error) {
      if (event.request.mode === "navigate") {
        const offlinePageUrl = new URL("./index.html", self.registration.scope).href;
        const offlinePage = await caches.match(offlinePageUrl);
        if (offlinePage) return offlinePage;
      }
      throw error;
    }
  })());
});
