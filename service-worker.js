const CACHE_NAME = "tarihte-bugun-shell-v16";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css?v=38-mobile",
  "./script.js?v=72-mobile",
  "./app-install.js?v=1",
  "./language-preview.js?v=4",
  "./content-translation.js?v=2",
  "./offline-edition.js?v=1",
  "./manifest.webmanifest",
  "./icons/tarihte-bugun.svg",
  "./icons/tarihte-bugun-192.png",
  "./icons/tarihte-bugun-512.png",
  "./icons/tarihte-bugun-maskable.svg",
  "./newspaper-clippings.svg"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL.map(url => new Request(new URL(url, self.registration.scope), {cache: "reload"}))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(
        keys.filter((key) => key.startsWith("tarihte-bugun-shell-") && key !== CACHE_NAME).map((key) => caches.delete(key))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  if (request.method !== "GET" || url.origin !== self.location.origin || !url.pathname.startsWith(new URL(self.registration.scope).pathname)) return;

  if (request.mode !== "navigate" && !APP_SHELL.some(asset => new URL(asset, self.registration.scope).href === url.href)) return;

  if (request.mode === "navigate") {
    const root = new URL("./", self.registration.scope).pathname;
    if (url.pathname !== root && url.pathname !== root + "index.html") return;
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put("./index.html", copy)));
          }
          return response;
        })
        .catch(async () => (await caches.match("./index.html")) || new Response("İnternet bağlantısı gerekli.", {status: 503, headers: {"Content-Type": "text/plain; charset=utf-8"}}))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok && response.type === "basic") {
          const copy = response.clone();
          event.waitUntil(caches.open(CACHE_NAME).then((cache) => cache.put(request, copy)));
        }
        return response;
      });
    })
  );
});
