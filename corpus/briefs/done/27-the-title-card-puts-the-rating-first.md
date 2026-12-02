# Brief 27: The title card puts the rating first and shrinks the other two actions

**Depends on:** 25 (the coloured rating bar), 26 (the `thumb` poster size).

**Builder:** Sonnet (one component and its two callers).

**Before you start:** run `brief-board guide` (the repo's `CLAUDE.md` says so).

After this task a title row has one primary control, the four-step rating, and "Want to watch" and "Not interested" are
small quiet buttons beside it instead of two big buttons under it.

## Context

On 2026-12-02 the owner said: "Want to watch and not interested are too big and under the option of seen. Maybe we can
restructure that card to a better design."

`TitleRow` ([TitleRow.tsx](../../../web/src/TitleRow.tsx)) is the card used on the Watchlist, Ratings and (until brief 29)
Suggestions pages: a 72 px poster (84 px on wide), the title, facts, genres, the IMDb score and a note, then
`StatePicker` ([StatePicker.tsx](../../../web/src/StatePicker.tsx)): the four-step bar (48 px high, 52 on wide) and, under
it, "Want to watch" and "Not interested" as two `actionButtonClass` buttons (48 px high, `flex-1` on a phone) with
icons. On a phone the card therefore reads as a poster, some text, and three full-width rows of controls, two of them
for the actions the owner uses least. The same `StatePicker` is the title page's picker (`fill` off).

## Decisions

All settled. None of them is open.

- **Rating first, as a captioned bar.** The four-step bar keeps its size and gets a muted caption above it, "Seen it? Rate
  it." (the words the Rate page already uses). Reason: the owner calls the bar "the option of seen"; the caption says so
  and keeps the card self-explanatory without a heading.
- **The two other states become small quiet buttons on one line under the bar:** ghost style (no fill, `text-small`,
  muted ink, 36 px high on wide and 40 px on a phone, a 16 px icon, "Want to watch" and "Not interested" kept as the
  labels). Hover or press shows the control fill; chosen shows the solid ink fill as today (`data-pressed`). They sit
  left-aligned with a 4 px gap between them, so they read as a footnote to the rating, not as peers. Reason: they must stay
  one tap and labelled (an icon alone is not clear for "Not interested"), but shrinking the box and the weight does
  what the owner asked. Controller's call (owner may overrule): the labels stay text, not icon-only.
- **Layout.** Phone: poster and text on the first row, then caption, bar and the quiet buttons across the card's full width.
  Wide (900 px and up): poster, text, then a 360 px column holding the caption, the bar and the quiet buttons stacked and
  vertically centred, as the column is today. Card surface, border and shadow stay (the card is an island).
- **Posters ask for `size="thumb"`** (from brief 26); nothing else about the poster changes.
- **The title page's picker** uses the same new arrangement with `fill` off (caption left, then the bar, then the quiet buttons).
  The Rate page keeps its own button row.
- **Behaviour is unchanged:** one state at a time, optimistic save, the "That didn’t save. Try again." line, the `onChange`
  callbacks, the roles and the group label ("Your verdict on <title>"). The Base UI `ToggleGroup` stays the one group around all three.
- **Update the design record:** `docs/design.md` (the title card paragraph) and note in
  `corpus/wiki/decisions-later.md` that the card's action sizing changed on 2026-12-02 by the owner's ask.

## Files you OWN

- [StatePicker.tsx](../../../web/src/StatePicker.tsx) (`actionButtonClass` stays exported for the Rate page; add a quiet
  variant), [TitleRow.tsx](../../../web/src/TitleRow.tsx), [TitlePage.tsx](../../../web/src/TitlePage.tsx) (only if the picker's wrapper needs it),
  the tests that touch them ([StatePicker.test.tsx](../../../web/src/StatePicker.test.tsx), [ToggleGroup.test.tsx](../../../web/src/components/ui/ToggleGroup.test.tsx) if affected)
- `docs/design.md`, `corpus/wiki/decisions-later.md`, the outcome, `log.md`

## Files you must NOT touch

- [RatePage.tsx](../../../web/src/RatePage.tsx), the rating colours (brief 25), the server.

## Steps

1. Before shots: a Watchlist row and the title page, 1280x800 light and 390x844 dark.
2. Add the quiet action style and re-lay the picker and the row as above.
3. Run the picker's tests; update the ones that pin classes.
4. After shots, same screens and sizes. Measure the row height on the phone and write before and after in the outcome.

## Acceptance

- [ ] The two secondary buttons are 40 px or less high on a phone and 36 px or less on wide; the rating bar is unchanged in size.
- [ ] A row on 390x844 is at least 40 px shorter than before (measured, in the outcome).
- [ ] Choosing, changing and clearing a state still works from the row and the title page, with the same save-failure line.
- [ ] The chosen secondary state is visibly solid; focus rings show on all three controls.
- [ ] Before and after shots are in `corpus/verify/2026-12-02-title-card/`.
- [ ] `npm run check` exits 0.

## Owner steps

- Look at the after shots.
- `node cli.ts lantern deploy` from the vps-deploy checkout (web only).

## Owner decisions

- Asked 2026-12-02 (owner): smaller Want to watch and Not interested, a better card. The caption, the ghost style and the
  text labels are the controller's calls (owner may overrule).

## Outcome

Built 2026-12-02 (commit e3f0061). `StatePicker` has a `quietButtonClass` (ghost, 40 px, 36 px from 900 px, 16 px icon,
chosen = solid ink), the caption "Seen it? Rate it." above the bar, and a 4 px gap between the two buttons; the `fill`
prop is gone because the row and the title page now share one arrangement. `TitleRow` already asked for `thumb`. The
Rate page and `actionButtonClass` are untouched. A test pins the quiet classes. `docs/design.md` and
`wiki/decisions-later.md` are updated. Shots (stubbed API, seeded scratch account, servers stopped) are in
`verify/2026-12-02-title-card/`.

Measured on 390 px, the Watchlist row: before 248 px, after 264 px. Buttons: 48 px to 40 px on a phone, 40 px to 36 px on
wide; the rating bar is 50 px on a phone and 52 px on wide, as before. **Not met:** "at least 40 px shorter". The bar plus
the caption plus a labelled button line cannot be shorter than the old bar plus two 48 px buttons on one line; the
caption adds a line and the buttons save only 8 px. The question is on the ticket (accept, drop the caption on rows, or
icon-only buttons beside the caption). Focus rings come from the global `:focus-visible` rule; `npm run check` exits 0.

**Follow-up 2026-12-02.** The owner chose "Icons beside the bar". `StatePicker` now has `iconButtonClass` (40 px square,
36 px from 900 px, 16 px icon) in place of `quietButtonClass`: Want to watch and Not interested are bookmark and block
buttons on the caption line, right-aligned, wrapped in `-my-2 -mr-2` on a phone so the 40 px targets do not grow the
line. `ToggleItem` takes an optional `label` that sets `aria-label` and `title`; the app has no tooltip wrapper, so the
tooltip is the native `title` (hover only). Row heights on 390 px, Watchlist, dark: 248 before brief 27, 264 as first
built, **224** now. That is 24 px under the original, not the 40 px the brief asked for; the controller ruled 224 px
accepted because the owner picked the layout and the 40 px figure was the brief's own target. After shots were retaken
in `verify/2026-12-02-title-card/`.
