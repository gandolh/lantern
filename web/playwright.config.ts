import { defineConfig } from "@playwright/test";

export default defineConfig({
  testDir: "e2e",
  workers: 2,
  fullyParallel: false,
  retries: 0,
  reporter: "list",
  use: {
    baseURL: process.env.LANTERN_URL ?? "http://localhost:5180",
    browserName: "chromium",
    trace: "off",
  },
});
