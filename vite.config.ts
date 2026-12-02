import fs from "node:fs";
import path from "node:path";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, type Plugin } from "vite";
import { viteSingleFile } from "vite-plugin-singlefile";

/**
 * PWA для сборки «всё в одном файле».
 *
 * vite-plugin-singlefile вставляет css/js прямо в index.html, но ссылку на
 * манифест оставляет отдельным запросом — в однофайловой сборке это даёт 404.
 * Поэтому здесь:
 *   1. manifest.webmanifest встраивается как data: URL (base64) — приложение
 *      остаётся устанавливаемым на домашний экран iPhone;
 *   2. service worker (public/sw.js) копируется как отдельный файл —
 *      без него офлайн-режим невозможен: он должен лежать рядом с index.html.
 */
function pwaInlineManifest(): Plugin {
  let root = process.cwd();
  let outDir = "dist";

  return {
    name: "pwa-inline-manifest",
    apply: "build",
    enforce: "post",
    configResolved(cfg) {
      root = cfg.root;
      outDir = cfg.build.outDir;
    },
    // HTML обрабатывается после singlefile, поэтому ссылка на манифест
    // гарантированно уже в документе
    transformIndexHtml: {
      order: "post",
      handler(html) {
        const manifestPath = path.join(root, "public", "manifest.webmanifest");
        if (!fs.existsSync(manifestPath)) return html;

        const raw = fs.readFileSync(manifestPath, "utf8");
        const b64 = Buffer.from(raw, "utf8").toString("base64");
        const dataUrl = "data:application/manifest+json;base64," + b64;

        let out = html.replace(
          /<link\b[^>]*rel="manifest"[^>]*>/i,
          `<link rel="manifest" href="${dataUrl}" />`
        );
        // если тега не было — добавим перед </head>
        if (!/rel="manifest"/i.test(out)) {
          out = out.replace("</head>", `  <link rel="manifest" href="${dataUrl}" />\n  </head>`);
        }
        return out;
      },
    },
    closeBundle() {
      // sw.js должен лежать рядом с index.html — его копирует public/ сам,
      // но проверим и, при необходимости, допишем.
      const target = path.resolve(root, outDir, "sw.js");
      const source = path.join(root, "public", "sw.js");
      if (fs.existsSync(source) && !fs.existsSync(target)) {
        fs.mkdirSync(path.dirname(target), { recursive: true });
        fs.copyFileSync(source, target);
      }
    },
  };
}

// https://vite.dev/config/
export default defineConfig({
  // на GitHub Pages сайт живёт в подпапке /tracker/, поэтому пути должны быть относительными
  base: "./",
  plugins: [react(), tailwindcss(), viteSingleFile(), pwaInlineManifest()],
  resolve: {
    alias: {
      "@": path.resolve(path.dirname(new URL(import.meta.url).pathname), "src"),
    },
  },
});
