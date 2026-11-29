# Brief 23: The page sits on gray, not beige

**Depends on:** nothing.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

## Context

On 2026-11-29 the owner said: "For my app backgrounds, i would like to have gray tones instead of beige." Lantern is one of
the five apps whose page sits on a warm ground today (Shelfmark, Lantern, Almanac, ro-housing and Atrium); the
estate's other apps are already gray, and Mercatus keeps its brand palette. Its tokens, in `web/src/styles/index.css`: `--color-page` `light-dark(#f6f2ec, #14110f)`, `--color-surface` `light-dark(#fffefc, #241f1b)`, `--color-surface-sunk` `light-dark(#efeae2, #0f0d0b)` and `--color-line` `light-dark(#e2dbd0, #36302b)`.

## Decisions

All settled. None of them is open.

- **The same neutral grays in all five apps**, slightly cool, like brief-board's, Satchel's and Gazette's grounds:

  | Role | Light | Dark |
  |---|---|---|
  | the page (ground, paper, page) | `#eceef1` | `#111316` |
  | a surface (cards, the table box, menus) | `#ffffff` | `#1d2024` |
  | a sunk fill (inputs, wells) | `#e2e5e9` | `#0b0c0e` |
  | the hairline | `#d5d9df` | `#34383e` |

  Map each of the app's tokens onto the role it plays; a token between two roles takes the nearer one, by OKLCH
  lightness.
- **The page and a surface stay clearly apart**: at least 5 points of OKLCH lightness in both modes (the table above gives 5.2 and 5.6),
  computed in the outcome. Every surface keeps its hairline edge.
- **Only the neutrals change.** Text, accent, state colours and the type stay. Every text and control pairing still
  meets its WCAG contrast after the change (4.5:1 body text, 3:1 large text and control edges): check each.
- **Overrides an approved palette:** the owner's ask wins over the warm ground of the approved design. Update the app's
  design record (`DESIGN.md` and the wiki page that lists the palette) to the new values, with the date and the reason.

## Files you OWN

- `web/src/styles/index.css` (the neutral tokens only), any test that pins their values
- the app's design record and `corpus/` pages for this brief: the outcome, `log.md`

## Files you must NOT touch

- Components, layout, type, the accent and state colours.

## Steps

1. Before shots: Rate, Suggestions, at 1280x800 light and 390x844 dark.
2. Change the tokens; fix any test that pinned them.
3. After shots, the same screens and sizes; the lightness gaps and the contrast pairs in the outcome.

## Acceptance

- [ ] No neutral token in `web/src/styles/index.css` keeps a warm hue (OKLCH hue between 30 and 110 with chroma over 0.005).
- [ ] The page to surface gap meets the numbers above, and every text pairing meets WCAG, as the outcome lists.
- [ ] Before and after shots are in the brief's verify folder.
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the before and after shots.
- `node cli.ts lantern deploy` from the vps-deploy checkout.

## Owner decisions

- Asked 2026-11-29 (owner): gray tones instead of beige for the app backgrounds. The exact grays, the gap rule and the
  five apps are the controller's calls, matching the estate's gray apps.

## Outcome

Built 2026-11-29, inline in the main session.

- **Tokens** (`web/src/styles/index.css`): page `#eceef1`/`#111316`, surface `#ffffff`/`#1d2024`, surface-sunk
  and poster-bg `#e2e5e9`/`#0b0c0e`, line `#d5d9df`/`#34383e`. The control tokens, outline and poster shadow
  sit between roles. Snapping them to the nearest role would have merged control and control-hover, so each
  became a gray (OKLCH chroma about 0.006, hue about 258) at its old WCAG luminance, on the side that never
  lowers contrast: control `#e3e6ea`/`#2a2b2e`, control-hover `#dcdee2`/`#323437`, control-raised
  `#ffffff`/`#3d3f43`, outline `#7a7c80`/`#828588`, poster shadow `#141619`/`#616367`. The theme-color in
  `web/index.html` and `THEME_COLOR` in `web/src/theme.ts` follow the page, and the stylesheet test pins the
  new page value. The favicon keeps its dark ground because it's the brand mark.
- **No warm neutral left:** every neutral token has chroma at or under 0.0093 and hue between 248 and 271.
- **Page to surface gap**, OKLCH lightness: light 94.8 → 100.0 (5.2), dark 18.6 → 24.2 (5.6).
- **Contrast** (new; anything under 4.5 on a ground is the same as before, within 0.02 or better):

  | Light | page | surface | sunk | control | control-hover |
  |---|---|---|---|---|---|
  | ink | 15.05 | 17.49 | 13.84 | 13.97 | 12.98 |
  | ink-muted | 5.56 | 6.46 | 5.11 | 5.16 | 4.79 |
  | accent | 4.95 | 5.75 | 4.55 | 4.59 | 4.27 (was 4.27) |
  | danger / awful | 5.69 | 6.61 | 5.23 | 5.28 | 4.91 |
  | ok / good | 5.31 | 6.17 | 4.88 | 4.93 | 4.58 |
  | focus | 6.28 | 7.30 | 5.78 | 5.83 | 5.42 |
  | outline (3:1) | 3.60 | 4.18 | 3.31 | 3.34 | 3.10 |

  | Dark | page | surface | sunk | control | control-hover | control-raised |
  |---|---|---|---|---|---|---|
  | ink | 16.13 | 14.18 | 16.96 | 12.27 | 10.82 | 9.15 |
  | ink-muted | 8.38 | 7.37 | 8.81 | 6.38 | 5.62 | 4.75 |
  | accent | 11.28 | 9.91 | 11.86 | 8.58 | 7.57 | 6.39 |
  | danger | 7.55 | 6.64 | 7.94 | 5.75 | 5.07 | 4.28 (was 4.25) |
  | ok | 9.79 | 8.60 | 10.29 | 7.45 | 6.57 | 5.55 |
  | focus | 10.70 | 9.40 | 11.26 | 8.14 | 7.18 | 6.07 |
  | outline (3:1) | 5.01 | 4.41 | 5.27 | 3.82 | 3.36 | 2.84 (was 2.82) |

  The light accent on control-hover (4.27) and the outline on dark control-raised (2.84) were already below
  the bar before this brief, at 4.27 and 2.82.
- **Shots:** `corpus/verify/2026-11-29-gray-not-beige/`, before and after for Suggestions and Rate at 1280x800
  light and 390x844 dark (full page, from `web/e2e/shots.spec.ts` against the dev server with a scratch
  account). A pixel sample of the ground reads `#f6f2ec` → `#eceef1` and `#14110f` → `#111316`.
- **Checks:** `npm run check` passed (typecheck, lint, format, conventions, tests). In both shot runs the four
  login specs failed (40 of 44 passed); they don't cover the screens this brief needed.
- **Left alone:** the redesign manifests under `design/estate-redesign/` record the approved design as it
  was. `docs/design.md` and `corpus/wiki/decisions.md` now say what changed.
