import { houseStyle } from "./vendor/house-style/eslint.config.js";

export default [
  ...houseStyle({
    root: import.meta.dirname,
    web: "web/src",
    tailwind: { css: "web/src/styles/index.css", order: true },
    server: "server/src",
    console: [
      "server/src/server.ts",
      "server/src/seed.ts",
      "server/src/features/sources/check.ts",
      "server/src/features/pool/cli.ts",
    ],
    tests: ["**/*.test.{ts,tsx}", "server/src/testing.ts", "server/src/features/sources/testing.ts"],
    playwright: ["web/e2e/**/*.spec.ts"],
    ignores: ["data/**"],
  }),
];
