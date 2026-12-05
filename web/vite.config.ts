import { dirname, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import tailwindcss from "@tailwindcss/vite";
import react from "@vitejs/plugin-react";
import { defineConfig, loadEnv, type ProxyOptions } from "vite";
import { THEME_OPTIONS } from "./src/theme-options.ts";
import { themeBoot } from "./vendor/theme/theme-vite.js";

const REPO_ROOT = resolve(dirname(fileURLToPath(import.meta.url)), "..");

function devProxy(env: Record<string, string>): Record<string, ProxyOptions> {
  const publicOrigin = env.PUBLIC_ORIGIN || "http://localhost:5180";
  return {
    "/lantern-api": {
      target: `http://127.0.0.1:${env.PORT || 8810}`,
      rewrite: (url) => url.replace(/^\/lantern-api(?=\/|\?|$)/, "") || "/",
      configure: (proxy) => {
        proxy.on("proxyReq", (proxyReq, req) => {
          const { origin, host } = req.headers;
          if (typeof origin === "string" && typeof host === "string" && origin === `http://${host}`) {
            proxyReq.setHeader("origin", publicOrigin);
          }
        });
      },
    },
  };
}

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, REPO_ROOT, "");
  const rawBase = process.env.LANTERN_BASE || env.LANTERN_BASE || "/lantern/";
  const base = `${rawBase.replace(/\/+$/, "")}/`;

  return {
    base,
    plugins: [react(), tailwindcss(), themeBoot(THEME_OPTIONS)],
    server: { port: 5180, strictPort: true, proxy: devProxy(env) },
    preview: { port: 4180, strictPort: true, proxy: devProxy(env) },
  };
});
