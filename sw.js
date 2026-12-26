// Service Worker：電波がなくてもアプリを開けるようにする
// まずネットから取り、だめならしまっておいたもの（キャッシュ）を使う。
// ファイルを足したら FILES に足し、CACHE の番号を1つ上げる。
const PREFIX = "okane-";
const CACHE = PREFIX + "v3";
const FILES = [
  "./", "index.html", "css/style.css", "manifest.webmanifest", "icons/icon-180.png", "icons/icon-512.png",
  "js/app.js", "js/dom.js", "js/form.js", "js/icons.js", "js/water.js", "js/calendar.js", "js/dates.js", "js/money.js", "js/model.js", "js/calc.js", "js/store.js",
  "js/views/home.js", "js/views/record.js", "js/views/quick.js", "js/views/setup.js", "js/views/budget.js", "js/views/plan.js", "js/views/settings.js",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES)));
  self.skipWaiting();
});

// 同じ住所にほかのアプリもあるので、このアプリの古いキャッシュだけを消す
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET" || new URL(req.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const res = await fetch(req);
      if (res.ok) event.waitUntil(cache.put(req, res.clone()));
      return res;
    } catch {
      return (await cache.match(req, { ignoreSearch: true })) ?? (req.mode === "navigate" ? await cache.match("index.html") : null) ?? Response.error();
    }
  })());
});
