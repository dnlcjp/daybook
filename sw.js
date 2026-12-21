// Makes My Money open without internet.
// It keeps a copy of the app files on the phone. Your money data is not stored here.
const PREFIX = "my-money-files-";
const CACHE = PREFIX + "1";
const FILES = ["./", "index.html", "manifest.json", "icon.png"];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES.map(f => new Request(f, { cache: "reload" }))))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      // Only remove this app's old copies, not those of your other sites.
      .then(keys => Promise.all(keys.filter(k => k.startsWith(PREFIX) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Try the internet first (so updates arrive), but use the saved copy
// if there is no internet or it takes longer than 3 seconds.
self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(self.registration.scope)) return;

  const saved = () => caches.open(CACHE).then(c => c.match(req.mode === "navigate" ? "index.html" : req, { ignoreSearch: true }));
  const online = fetch(req).then(res => {
    if (res.ok) {
      const copy = res.clone();
      const key = req.mode === "navigate" ? "index.html" : req;
      event.waitUntil(caches.open(CACHE).then(c => c.put(key, copy)));
    }
    return res;
  });
  const slow = new Promise(resolve => setTimeout(resolve, 3000)).then(saved);

  event.respondWith(
    Promise.race([online, slow.then(r => r || online)])
      .then(res => (res.ok ? res : saved().then(r => r || res)))
      .catch(() => saved().then(r => r || Response.error()))
  );
});
