// Keeps the home page and one-phone and computer games working with no signal.
const CACHE = "cribbage-v3";
const PAGES = ["/", "/local", "/cpu"];
const IMAGES = ["/backs/dog.jpg"];

async function savePage(path) {
  const res = await fetch(path, { cache: "no-store" });
  if (!res.ok || res.redirected) return;
  const cache = await caches.open(CACHE);
  const html = await res.clone().text();
  const assets = [...new Set(html.match(/\/_next\/static\/[^"'\\\s)]+/g) ?? [])];
  // Assets first: a saved page is only useful if everything it loads is saved.
  await Promise.all(assets.map(async (a) => (await cache.match(a)) || cache.add(a)));
  await cache.put(path, res);
}

self.addEventListener("install", (e) => {
  self.skipWaiting();
  e.waitUntil(Promise.all([...PAGES.map(savePage), caches.open(CACHE).then((c) => c.addAll(IMAGES))]));
});
self.addEventListener("activate", (e) => e.waitUntil(
  caches.keys()
    .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
    .then(() => self.clients.claim()),
));

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (e.request.method !== "GET" || url.origin !== location.origin) return;

  if (url.pathname.startsWith("/_next/static/") || IMAGES.includes(url.pathname)) {
    e.respondWith(
      caches.match(e.request).then(
        (hit) =>
          hit ||
          fetch(e.request).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              e.waitUntil(caches.open(CACHE).then((c) => c.put(e.request, copy)));
            }
            return res;
          }),
      ),
    );
  } else if (e.request.mode === "navigate" && PAGES.includes(url.pathname)) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          e.waitUntil(savePage(url.pathname).catch(() => {}));
          return res;
        })
        .catch(async () => (await caches.match(url.pathname)) || Response.error()),
    );
  }
});
