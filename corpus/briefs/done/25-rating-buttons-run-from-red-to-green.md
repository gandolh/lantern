# Brief 25: The four rating buttons run from red to green

**Depends on:** nothing.

**Builder:** Sonnet.

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

After this task Awful, Meh, Good and Amazing show their colour all the time (red, orange, lime, green), not only when
chosen, and every text and icon on them meets its WCAG contrast in light and dark.

## Context

On 2026-12-02 the owner said: "The buttons for rating should be color coded, going from red of awful to amazing green."

Today the four steps have tokens in [index.css](../../../web/src/styles/index.css) (lines 48-55): `--color-awful`
(red `#b32228`), `--color-meh` (stone blue-grey), `--color-good` (green `#0b703f`) and `--color-amazing` (amber
`#9c5300`, the same hue as the app's accent), each with an `--color-on-*` text colour. `ratingStepClass` in
[StatePicker.tsx](../../../web/src/StatePicker.tsx) paints a step with its colour only when it is pressed
(`data-pressed:bg-(--rc)`); at rest all four are plain gray. The same class draws the bar on the Rate page
([RatePage.tsx](../../../web/src/RatePage.tsx) lines 210-225), the title rows and the title page (`StatePicker`).
`text-awful` also colours the left swipe stamp in [SwipeCard.tsx](../../../web/src/SwipeCard.tsx); `--color-ok` (green)
marks "done" lines.

Approved ruling this overrides: the redesign "Lamplight" (2026-11-13) moved meh from ochre to blue-grey because ochre sat
beside amazing's amber and the two blurred ([docs/design.md](../../../docs/design.md) lines 36-37,
[decisions-later.md](../../wiki/decisions-later.md), the board's `design/estate-redesign/README.md` ask 1). With amazing
now green that clash is gone, so the owner's ask of 2026-12-02 wins.

## Decisions

All settled. None of them is open.

- **The scale:** awful red, meh orange, good lime, amazing green, in that order, each a clear step from the next in
  hue (about 25°, 55°, 115°, 150° in OKLCH). Controller's call (owner may overrule): the exact values come from the
  builder's OKLCH pass, starting from awful `#b32228` (kept) and amazing near `#0b703f` (today's good green, which
  moves to amazing). The accent (amber) is not part of the scale and does not change.
- **Colour at rest, solid when chosen.** An unchosen step has a tinted fill (the step's colour mixed at about 14% into
  the control surface), the step's colour on the meter icon and a 2 px bottom edge in the step colour; ink text. The
  chosen step is the solid step colour with its `on-*` text, as today. Reason: all four stay readable and obviously
  different at rest, and "chosen" still reads as a different thing (solid vs tint), not as "slightly more red".
- **Colour is never the only cue:** the label and the one-to-four bar meter stay on every step, and the chosen step is
  solid. The red and green ends are still told apart by someone who can't see the hue.
- **Contrast, computed and written in the outcome:** ink on each tinted fill at least 4.5:1; the step colour on the tint
  (the meter and the bottom edge) at least 3:1; each `on-*` colour on its solid step at least 4.5:1; the four step
  colours against the page at least 3:1; all in light and dark. Where a pair fails, move that token, not the rule.
- **One class, three places.** The change is in `ratingStepClass` and the tokens, so the title rows, the title page and
  the Rate page all get it. The Rate page's layout, cards and behaviour do not change; only the four buttons' colour does.
  Controller's call (owner may overrule): the owner said the Rate page "stays as it is" about Suggestions, not about
  colour, and one bar with two looks would be wrong.
- **Other uses:** `text-awful` on the swipe stamp keeps its red. `--color-ok` stays. Anything else that read `--color-good`
  or `--color-amazing` (grep first; at the time of writing only `StatePicker.tsx` does) is moved to the nearest
  right token.
- **Update the design record:** `docs/design.md` (lines 36-37 and the token table), `corpus/wiki/web-app.md` line 63,
  and a new entry in `corpus/wiki/decisions-later.md` that says the owner overrode the Lamplight meh decision on
  2026-12-02 and why.

## Files you OWN

- [index.css](../../../web/src/styles/index.css) (the eight step tokens only), [StatePicker.tsx](../../../web/src/StatePicker.tsx)
  (`ratingStepClass`, `RATING_BAR`), the tests that pin them ([StatePicker.test.tsx](../../../web/src/StatePicker.test.tsx))
- `docs/design.md`, `corpus/wiki/web-app.md`, `corpus/wiki/decisions-later.md`, the outcome, `log.md`

## Files you must NOT touch

- `RatePage.tsx`, the layout of `StatePicker`'s other buttons, the accent tokens.

## Steps

1. Before shots: a title row, the title page's picker and the Rate page's bar, at 1280x800 light and 390x844 dark.
2. Pick the four colours; compute the contrast pairs above for both modes into a table in the outcome.
3. Change the tokens and the class; fix the tests.
4. After shots, same screens and sizes, with one step chosen and none chosen.

## Acceptance

- [ ] All four steps show their colour with nothing chosen, in light and dark, in the title row, the title page and the Rate page.
- [ ] The contrast table is in the outcome and every pair meets the numbers above.
- [ ] The chosen step is visibly solid; label and meter are on every step.
- [ ] Before and after shots are in `corpus/verify/2026-12-02-rating-colours/`.
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the after shots.
- `node cli.ts lantern deploy` from the vps-deploy checkout (web only).

## Owner decisions

- Asked 2026-12-02 (owner): colour-coded rating buttons, red to green. The values, the tint-at-rest look and applying
  it on the Rate page are the controller's calls (owner may overrule).

## Outcome

Done 2026-12-02 (481c8ed, ea2032e). The four steps show their colour at rest (a 14% tint in the control surface, the
step colour on the meter, a 2 px bottom edge, ink text) and solid with `on-*` text when chosen, through
`ratingStepClass` and eight tokens, so the title rows, the title page and the Rate page share it. Meh is orange, good
lime, amazing green (the accent amber is no longer a rating colour); awful keeps `#b32228`. Shots (1280 light, 390 dark;
title page has Meh chosen, the Rate page and watchlist rows have none) are in
[corpus/verify/2026-12-02-rating-colours/](../../verify/2026-12-02-rating-colours/). The shots were taken before the
last class refactor (the tint mixes moved into `--tint*` custom properties for check-base-ui rule 6); the rendered
values are the same. `npm run check` exits 0.

Contrast (WCAG ratio, computed from the sRGB values; tint is the step at 14% in `control`; "page" is `page`):

| Step | Mode | Step colour | Ink on tint (>=4.5) | Step on tint (>=3) | `on-*` on solid (>=4.5) | Step on page (>=3) |
| --- | --- | --- | --- | --- | --- | --- |
| awful | light | `#b32228` | 11.20 | 4.24 | 6.50 | 5.69 |
| meh | light | `#b05a02` | 11.78 | 3.28 | 4.79 | 4.19 |
| good | light | `#707902` | 11.92 | 3.23 | 4.67 | 4.08 |
| amazing | light | `#0b703f` | 11.55 | 4.07 | 6.07 | 5.31 |
| awful | dark | `#f2716a` | 10.1 | 4.04 | 6.84 | 6.51 |
| meh | dark | `#ff9b52` | 9.38 | 5.18 | 9.37 | 8.92 |
| good | dark | `#c1d11d` | 8.96 | 6.10 | 11.56 | 10.99 |
| amazing | dark | `#4fce74` | 9.32 | 5.33 | 9.70 | 9.23 |

`on-*` is `#fdfdfd` in light and `#0c0c0c` in dark. The hover and pressed tints (14% in `control-hover` and
`control-raised`) keep the step colour at 3.03 or more in light and 3.10 or more in dark, and ink at 6.8 or more. Dark
awful moved from `#ea6a64` to `#f2716a` so its pressed tint passes 3:1. Oklch hues used: 25, 55, 115, 150. The Playwright
shots stub the API; the local API and page ran on a throwaway database and were stopped.

