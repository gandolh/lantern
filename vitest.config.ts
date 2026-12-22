import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [tailwindcss()],
  test: {
    include: ["*/src/**/*.test.{ts,tsx}"],
    pool: "forks",
    testTimeout: 30_000,
    hookTimeout: 30_000,
    execArgv: ["--no-experimental-webstorage"],
    css: { include: [/\.css\?inline$/] },
  },
});
