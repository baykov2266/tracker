// Service worker: офлайн-режим и мгновенный запуск с домашнего экрана iPhone.
//
// Сборка: index.html (в нём инлайн CSS + встроенный манифест) и файл
// assets/app-<hash>.js, имя которого меняется при каждой сборке, поэтому его
// можно кэшировать «навсегда». index.html и sw.js всегда проверяются по сети.

const CACHE = "schedule-widget-v1";
const PRECACHE = [
  "./",
  "./index.html",
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png",
  "./favicon.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(PRECACHE.map((u) => cache.add(u).catch(() => undefined)));
      await self.skipWaiting();
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      await self.clients.claim();
    })()
  );
});

self.addEventListener("message", (event) => {
  if (event.data === "skip-waiting") self.skipWaiting();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // чужие домены не трогаем

  // sw.js и index.html — всегда из сети, иначе не увидим обновление
  const networkFirst =
    url.pathname.endsWith("/sw.js") ||
    req.mode === "navigate" ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith("index.html");

  if (networkFirst) {
    event.respondWith(
      (async () => {
        try {
          const fresh = await fetch(req, { cache: "no-store" });
          const cache = await caches.open(CACHE);
          cache.put(req, fresh.clone());
          return fresh;
        } catch {
          const cached =
            (await caches.match(req, { ignoreSearch: true })) ||
            (req.mode === "navigate"
              ? await caches.match("./index.html", { ignoreSearch: true })
              : null);
          return (
            cached ||
            new Response("Офлайн: страница ещё не сохранена.", {
              status: 503,
              headers: { "Content-Type": "text/plain; charset=utf-8" },
            })
          );
        }
      })()
    );
    return;
  }

  // всё остальное (иконки, assets с хешем) — сначала кэш, потом сеть
  event.respondWith(
    (async () => {
      const cached = await caches.match(req);
      if (cached) return cached;
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) {
          const cache = await caches.open(CACHE);
          cache.put(req, fresh.clone());
        }
        return fresh;
      } catch {
        return new Response("Офлайн", { status: 503 });
      }
    })()
  );
});
