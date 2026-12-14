import tailwindcss from "@tailwindcss/vite";
import { defineConfig } from "vitest/config";

export default defineConfig({
  plugins: [tailwindcss()],
  test: {
    include: ["*/src/**/*.test.{ts,tsx}"],
    pool: "forks",
    execArgv: ["--no-experimental-webstorage"],
    css: { include: [/\.css\?inline$/] },
  },
});
