import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import App from "./App";

createRoot(document.getElementById("root")!).render(
  <StrictMode>
    <App />
  </StrictMode>
);

// ---------- PWA: офлайн-режим и запуск с домашнего экрана ----------
// Регистрируем только по https/localhost: на http service worker недоступен.
// Ошибки глушим — без него сайт работает как обычная страница.
if ("serviceWorker" in navigator && location.protocol === "https:") {
  const RELOAD_FLAG = "sw-reloaded-once";

  // Если новая версия service worker'а перехватила управление — один раз
  // перезагружаем страницу, чтобы гарантированно получить свежие файлы.
  navigator.serviceWorker.addEventListener("controllerchange", () => {
    if (sessionStorage.getItem(RELOAD_FLAG)) return;
    try {
      sessionStorage.setItem(RELOAD_FLAG, "1");
    } catch {
      /* ignore */
    }
    window.location.reload();
  });

  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js", { updateViaCache: "none" })
      .then((reg) => {
        // проверяем обновление при каждом открытии страницы
        reg.update().catch(() => undefined);
        // и когда вкладка снова становится активной (возврат на сайт)
        document.addEventListener("visibilitychange", () => {
          if (document.visibilityState === "visible") reg.update().catch(() => undefined);
        });
      })
      .catch(() => {
        /* офлайн-режим недоступен — сайт всё равно работает */
      });
  });
}
