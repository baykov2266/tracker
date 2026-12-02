import fs from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";

/**
 * PWA + быстрая первая загрузка.
 *
 * Что делает плагин после сборки:
 *   1. манифест встраивается как data: URL — приложение остаётся устанавливаемым,
 *      но не делает отдельный (лишний) запрос за manifest.webmanifest;
 *   2. критичный CSS встраивается прямо в <head>: страница отрисовывается с
 *      первого пакета, без блокирующего запроса стилей (важно для мобильного);
 *   3. JS остаётся отдельным файлом с хешем в имени → кэшируется навсегда,
 *      при обновлении скачивается только index.html;
 *   4. sw.js копируется рядом с index.html (без него нет офлайн-режима).
 */
function pwa(): Plugin {
  // абсолютные пути, не зависящие от того, что Vite считает root
  let projectDir = process.cwd();
  let manifestPath = "";
  let swSource = "";
  let outDir = "dist";

  return {
    name: "pwa-optimize",
    apply: "build",
    enforce: "post",

    configResolved(cfg) {
      // configFile лежит в корне проекта — от него и считаем public/ и outDir
      projectDir = path.dirname(cfg.configFile || path.join(process.cwd(), "vite.config.ts"));
      manifestPath = path.join(projectDir, "public", "manifest.webmanifest");
      swSource = path.join(projectDir, "public", "sw.js");
      // outDir может быть относительным (и относительно cfg.root!) — приводим к абсолютному
      outDir = path.isAbsolute(cfg.build.outDir)
        ? cfg.build.outDir
        : path.resolve(cfg.root, cfg.build.outDir);
    },

    transformIndexHtml: {
      order: "post",
      handler(html) {
        if (!fs.existsSync(manifestPath)) return html;

        const b64 = Buffer.from(fs.readFileSync(manifestPath, "utf8"), "utf8").toString("base64");
        const dataUrl = "data:application/manifest+json;base64," + b64;

        // убираем ссылку на отдельный файл манифеста (он не нужен)
        let out = html.replace(/<link\b[^>]*rel="manifest"[^>]*>\s*/i, "");
        out = out.replace(
          "</head>",
          `  <link rel="manifest" href="${dataUrl}" />\n  </head>`
        );
        return out;
      },
    },

    closeBundle() {
      const dir = outDir;
      const htmlPath = path.join(dir, "index.html");
      if (!fs.existsSync(htmlPath)) return;

      // ---- критичный CSS: инлайн вместо отдельного запроса ----
      const assetsDir = path.join(dir, "assets");
      if (fs.existsSync(assetsDir)) {
        const cssFile = fs.readdirSync(assetsDir).find((f) => f.endsWith(".css"));
        if (cssFile) {
          const cssPath = path.join(assetsDir, cssFile);
          const css = fs.readFileSync(cssPath, "utf8");
          let html = fs.readFileSync(htmlPath, "utf8");
          const before = html;
          html = html.replace(
            new RegExp('<link\\b[^>]*href="[^"]*' + cssFile.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + '"[^>]*>', "i"),
            `<style>${css}</style>`
          );
          if (html !== before) {
            fs.writeFileSync(htmlPath, html);
            fs.unlinkSync(cssPath);
          }
        }
      }

      // ---- service worker рядом с index.html ----
      const swTarget = path.join(dir, "sw.js");
      if (fs.existsSync(swSource) && !fs.existsSync(swTarget)) {
        fs.copyFileSync(swSource, swTarget);
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  // на GitHub Pages сайт живёт в подпапке /tracker/, поэтому пути относительные
  base: "./",
  // HTML-вход приложения — в app/, а собранный сайт кладём в site/.
  // Так корень репозитория остаётся «чистым» (никаких исходников по URL),
  // а GitHub Pages раздаёт именно site/ — см. .github/workflows/deploy.yml
  root: "app",
  publicDir: path.resolve(path.dirname(new URL(import.meta.url).pathname), "public"),
  plugins: [react(), tailwindcss(), pwa()],
  build: {
    target: "es2019",
    cssCodeSplit: false,
    rollupOptions: {
      output: {
        entryFileNames: "assets/app-[hash].js",
        chunkFileNames: "assets/[name]-[hash].js",
        assetFileNames: "assets/[name]-[hash][extname]",
      },
    },
  },
  resolve: {
    alias: {
      "@": path.resolve(path.dirname(new URL(import.meta.url).pathname), "src"),
    },
  },
});
