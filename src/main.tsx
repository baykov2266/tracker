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
// service worker работает только по https (или localhost) и только если файл
// sw.js реально отдаётся сервером — поэтому ошибки глушим молча.
if ("serviceWorker" in navigator && location.protocol === "https:") {
  window.addEventListener("load", () => {
    navigator.serviceWorker
      .register("./sw.js", { updateViaCache: "none" })
      .then((reg) => {
        // если ждёт новая версия — сразу активируем, чтобы обновления приходили
        reg.addEventListener("updatefound", () => {
          const worker = reg.installing;
          worker?.addEventListener("statechange", () => {
            if (worker.state === "installed" && navigator.serviceWorker.controller) {
              worker.postMessage("skip-waiting");
            }
          });
        });
      })
      .catch(() => {
        /* офлайн-режим недоступен — сайт всё равно работает */
      });
  });
}
