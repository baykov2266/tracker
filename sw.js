// Service worker: офлайн-режим + защита от «залипания» старой версии сайта.
//
// ВАЖНО: index.html НЕ кэшируем. Именно закэшированная старая страница ломала
// обновления: после деплоя новый index.html ссылался на удалённые файлы старой
// сборки, и сайт выглядел «криво». Теперь страница всегда берётся из сети,
// а из кэша достаётся только если сети нет совсем.
//
// Ассеты с хешем в имени (assets/app-<hash>.js) — cache-first: они неизменяемы.

const CACHE = "schedule-widget-v2";
const OFFLINE_ASSETS = [
  "./icon-192.png",
  "./icon-512.png",
  "./icon-maskable-512.png",
  "./apple-touch-icon.png",
  "./favicon.png",
];

self.addEventListener("install", (event) => {
  // сразу активируемся, чтобы не ждать закрытия всех вкладок
  self.skipWaiting();
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);
      await Promise.all(OFFLINE_ASSETS.map((u) => cache.add(u).catch(() => undefined)));
    })()
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      // удаляем ВСЕ прежние кэши (в т.ч. старую версию с закэшированным html)
      const keys = await caches.keys();
      await Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k)));
      if (self.registration.navigationPreload) {
        await self.registration.navigationPreload.disable();
      }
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
  if (url.origin !== self.location.origin) return;

  // sw.js не должен никогда отдаваться из кэша
  if (url.pathname.endsWith("/sw.js")) return;

  // Навигация и html: СЕТЬ ВСЕГДА. Кэш — только когда сети физически нет.
  const isPage =
    req.mode === "navigate" ||
    url.pathname.endsWith("/") ||
    url.pathname.endsWith("index.html");

  if (isPage) {
    event.respondWith(
      (async () => {
        try {
          return await fetch(req, { cache: "no-store" });
        } catch {
          const cache = await caches.open(CACHE);
          const cached =
            (await cache.match(req, { ignoreSearch: true })) ||
            (await cache.match("./index.html", { ignoreSearch: true }));
          return (
            cached ||
            new Response(
              "<!doctype html><meta charset='utf-8'><body style='background:#07070a;color:#fff;font-family:system-ui;padding:24px'>Нет сети, а страница ещё не сохранена. Подключись к интернету и обнови.</body>",
              { status: 200, headers: { "Content-Type": "text/html; charset=utf-8" } }
            )
          );
        }
      })()
    );
    return;
  }

  // Остальное (JS/иконки с хешем) — сначала кэш, потом сеть.
  event.respondWith(
    (async () => {
      const cache = await caches.open(CACHE);
      const cached = await cache.match(req);
      if (cached) return cached;
      try {
        const fresh = await fetch(req);
        if (fresh && fresh.ok) cache.put(req, fresh.clone());
        return fresh;
      } catch {
        return new Response("Офлайн", { status: 503 });
      }
    })()
  );
});
