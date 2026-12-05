# Brief 30: The theme store comes from the vendored theme library

**Depends on:** my-personal-skills task 59 (the `theme` library in the `libraries` repository, and Wicket's switch to
it).
**Builder:** Sonnet.
**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

Filed 2026-12-04 by my-personal-skills task 59.

## Context

The Light / Dark / System store and its boot script were copied into 16 web apps from the base-ui skill's theme
reference. The `libraries` repository now holds them as one library, `theme` 1.0.0 (its README there is the
contract): `createThemeStore(options)` with `getTheme`, `setTheme`, `subscribe`, `useTheme` and
`useResolvedTheme`, the ES5 boot script `themeBootScript(options)`, and `themeBoot(options)`, a Vite plugin that puts
that script in the page's `<head>`. With `themeColor` set, the store and the script set the first
`<meta name="theme-color">` to the dark colour while the theme in force is dark, and the store keeps it current while
System follows the operating system, as Lantern's store does today. Wicket switched first, with its unit test and
theme e2e spec passing unchanged.

Lantern's row in task 59's survey:

| Store file | Key today | Extra |
|---|---|---|
| `web/src/theme.ts` | `lantern.theme`, bare-key carry-over | `THEME_COLOR` `#eceef1` / `#111316` |

## Decisions

All settled. None of them is open.

- **The copy:** `npm run vendor -- theme lantern/web`, run from the libraries checkout, writes `web/vendor/theme/`.
  Never edit it; a newer version is vendored over it.
- **One place for the options:** a new `web/src/theme-options.ts`, with no imports, exports
  `THEME_COLOR = { light: "#eceef1", dark: "#111316" } as const` and
  `THEME_OPTIONS = { app: "lantern", themeColor: THEME_COLOR, carryOverBareKey: true }`. The store and the plugin both
  take `THEME_OPTIONS`, so the colours are written once, and `vite.config.ts` never loads React.
- **`web/src/theme.ts`** becomes `export const { setTheme, useTheme } = createThemeStore(THEME_OPTIONS)`
  from `../vendor/theme/theme.js`, plus `export type { Theme }` from the same file and `export { THEME_COLOR }` from
  `./theme-options`: the exports the switch and the tests use today, and no more (knip runs in the check).
  `ThemeSwitch.tsx` keeps its imports.
- **`web/vite.config.ts`** adds `themeBoot(THEME_OPTIONS)` from `./vendor/theme/theme-vite.js` to its plugins.
  **`web/index.html`** loses its inline script and keeps `<meta name="theme-color" content="#eceef1" />`, which the
  plugin's script, placed after it in `<head>`, updates.
- **`web/src/theme.test.ts`:** the store cases keep their `matchMedia` stub and re-imports. "The page colour, written
  three times" drops the read of the inline script, since the script now takes `THEME_COLOR` itself, and keeps the
  stylesheet and the meta checks against `THEME_COLOR`.
- Nothing else changes: the same key, the same switch and labels, light on a first visit, the bar colour following the
  theme in force.

## Files you OWN

- `web/vendor/theme/` (generated), `web/src/theme-options.ts` (new), `web/src/theme.ts`, `web/src/theme.test.ts`,
  `web/index.html`, `web/vite.config.ts`
- `corpus/wiki/status.md`, `corpus/log.md`, and the wiki page that says where the boot script lives, if one does

## Files you must NOT touch

- `web/src/ThemeSwitch.tsx` and every other source file, `web/e2e/`, the vendored copies, other repos.

## What to do

1. Vendor the library; write `theme-options.ts`; switch `theme.ts`, `vite.config.ts` and `index.html` as decided.
2. Trim the page-colour test as decided.
3. Build the web client and check that `web/dist/index.html` carries the boot script inside `<head>`, after the
   theme-color meta.

## Acceptance

- [ ] `npm run check` exits 0, the theme tests in `web/src/theme.test.ts` included.
- [ ] `web/e2e/theme.spec.ts` passes unchanged, run the way `docs/getting-started.md` runs the browser specs (a
      running page and a seeded scratch account).
- [ ] `web/index.html` has no inline script, and the built page has the boot script in `<head>`, after the
      theme-color meta.
- [ ] `bash corpus/lint.sh` passes.

## Owner steps

- `node cli.ts lantern deploy` from the vps-deploy checkout (the web build only).

## Owner decisions

- Asked 2026-12-02 (owner): shared code gathered as libraries in one repository and vendored as compiled copies.
  The theme library, its options and the five follow-up switches are task 54's and task 59's calls.

## Outcome

Built 2026-12-05 (`a9e5c8a`). `web/vendor/theme/` holds theme 1.0.0. `web/src/theme-options.ts`, with no imports,
exports `THEME_COLOR` and `THEME_OPTIONS`; `web/src/theme.ts` is `createThemeStore(THEME_OPTIONS)` with `setTheme`,
`useTheme`, `export type { Theme }` and `export { THEME_COLOR }`; `web/vite.config.ts` adds
`themeBoot(THEME_OPTIONS)`; `web/index.html` keeps `<meta name="theme-color" content="#eceef1" />` and has no inline
script. The page-colour test checks the stylesheet and the meta against `THEME_COLOR`. `ThemeSwitch.tsx` and
`web/e2e/` are unchanged. `wiki/web-app.md` says where the store and the boot script come from now.

- **Commits:** `a9e5c8a` (the code), then the closeout commit.
- **Checks run:** `npm run check` exit 0 (`theme.test.ts` 14 of 14). `npx tsc -b shared`, then
  `npm run build -w @lantern/web`: the built `<head>` holds the boot script after the theme-color meta.
  `web/e2e/theme.spec.ts` against `npm run dev` with a seeded scratch account (a scratch database in the session's
  scratch folder), as `docs/getting-started.md` runs it: **2 failed**, at the first page-colour check of each test.
  It fails the same way on `main` without this change: the spec expects the beige page from before brief 23
  (`rgb(246, 242, 236)`, `rgb(20, 17, 15)`) and the stylesheet is gray (`#eceef1`, `#111316`). A copy of the spec
  with only those four literals changed passed 2 of 2, so the switch, the reload and System all work on the library;
  the copy was deleted. `bash corpus/lint.sh` passed.
- **Checks skipped:** `brief-board` calls (not reachable from this session).
- **Acceptance not met as written:** "`web/e2e/theme.spec.ts` passes unchanged". `web/e2e/` is outside the brief's
  files, so the stale literals are [a todo](../../todos/the-theme-spec-reads-beige.md), not a change here.
- **Deviations:** the `libraries` repository is local to the owner's machine and was not reachable, so the copy was
  not written by `npm run vendor -- theme lantern/web`. It is wicket's vendored theme 1.0.0 (written by that script on
  2026-12-04), byte for byte, with the README's "Vendored with" line naming `lantern/web`, the one line the script
  writes per consumer.
- **Note:** Vite 8 warns, on every config load, that `import "./src/theme-options"` has no file extension, which its
  future `configLoader: 'native'` will need. Adding `.ts` needs `allowImportingTsExtensions` in the web tsconfig,
  outside this brief's files; the bundled config loader in use today reads it fine.
- **Owner steps:** from the libraries checkout, `npm run vendor -- theme lantern/web`, then
  `git diff --stat web/vendor/theme` here should be empty. Then `node cli.ts lantern deploy` from the vps-deploy
  checkout (the web build only).
